import { and, desc, eq } from "drizzle-orm";
import * as schema from "~/database/schemas";
import { missedUidRanges, planActions, planRuleRun, resolveMoveTarget, type RuleDef } from "~/lib/rules";
import type { MessageEnvelope } from "@haex-space/vault-sdk";
import type { MessageChanges } from "./changes";
import { notPendingMove } from "./notPendingMove";

const INBOX = "INBOX";
/** The newest INBOX messages "apply to existing" looks at (the most one envelope fetch answers). */
const EXISTING_LIMIT = 1000;
/** The newest cached INBOX messages the rule dialog counts its matches in. */
const PREVIEW_LIMIT = 50;

/** Runs after the envelopes of a fetch were cached, before the list is shown again. */
export type AfterEnvelopesPersisted = (
  accountId: string,
  mailboxName: string,
  envelopes: MessageEnvelope[],
) => Promise<void>;

const isSeen = (flags: string[]) => flags.some((f) => f.toLowerCase().includes("seen"));
const isFlagged = (flags: string[]) => flags.some((f) => f.toLowerCase().includes("flagged"));

/**
 * Runs mail rules on INBOX messages: on new ones after each fetch (watch event or normal refresh),
 * and once on the existing ones when a rule asks for it. Rules only run while haex-mail runs.
 */
export const useMailRules = (
  changes: Pick<MessageChanges, "setFlagForUidsAsync" | "moveUidsAsync">,
) => {
  const haexVault = useHaexVaultStore();
  const reportFailure = useFailureToast();
  const accountsStore = useAccountsStore();
  const rulesStore = useRulesStore();

  /** Plans every envelope against `rules` and carries the plans out; returns how many messages a rule touched. */
  const applyToEnvelopesAsync = async (
    rules: RuleDef[],
    accountId: string,
    envelopes: MessageEnvelope[],
  ): Promise<number> => {
    const account = (await rulesStore.loadRuleAccountsAsync()).find((a) => a.id === accountId);
    if (!account) return 0;
    const read: number[] = [];
    const flagged: number[] = [];
    const moves = new Map<string, number[]>();
    let touched = 0;
    const withoutTarget = new Set<string>();
    for (const envelope of envelopes) {
      const plan = planActions(
        rules,
        {
          accountId,
          mailboxName: INBOX,
          uid: envelope.uid,
          fromJson: envelope.from,
          toJson: envelope.to,
          ccJson: envelope.cc,
          subject: envelope.subject ?? null,
          hasAttachments: envelope.hasAttachments,
        },
        (_accountId, action) => resolveMoveTarget(account, action),
      );
      for (const { ruleId } of plan.skipped) withoutTarget.add(ruleId);
      if (plan.applied.length === 0) continue;
      touched++;
      if (plan.markRead && !isSeen(envelope.flags)) read.push(envelope.uid);
      if (plan.flag && !isFlagged(envelope.flags)) flagged.push(envelope.uid);
      if (plan.moveTo) moves.set(plan.moveTo, [...(moves.get(plan.moveTo) ?? []), envelope.uid]);
    }
    for (const { id, name } of rules) {
      if (withoutTarget.has(id)) {
        reportFailure("ruleTarget", "target folder missing", { rule: name, accountId });
      }
    }
    // Flags first, so a message that is also moved carries them to its new folder.
    if (read.length > 0) await changes.setFlagForUidsAsync(accountId, INBOX, read, "\\Seen", true);
    if (flagged.length > 0) {
      await changes.setFlagForUidsAsync(accountId, INBOX, flagged, "\\Flagged", true);
    }
    for (const [destination, uids] of moves) {
      await changes.moveUidsAsync(accountId, INBOX, uids, destination);
    }
    return touched;
  };

  const saveMarkAsync = async (mailboxId: string, rulesUidThrough: number) => {
    await haexVault
      .orm!.update(schema.mailboxes)
      .set({ rulesUidThrough })
      .where(eq(schema.mailboxes.id, mailboxId));
  };

  /**
   * Runs `rules` on new messages the fetched window did not reach back to. The mark follows each
   * range, so a run that breaks off goes on from there the next time.
   */
  const applyToMissedAsync = async (
    rules: RuleDef[],
    accountId: string,
    mailboxName: string,
    ranges: { start: number; end: number }[],
  ) => {
    if (ranges.length === 0) return;
    const account = await accountsStore.getCredentialsCachedAsync(accountId);
    if (!account) throw new Error("no credentials");
    for (const range of ranges) {
      const envelopes = await haexVault.client.mail.fetchEnvelopesAsync(account.imap, mailboxName, {
        type: "uidRange",
        ...range,
      });
      await applyToEnvelopesAsync(rules, accountId, envelopes);
      await saveMarkAsync(`${accountId}::${mailboxName}`, range.end);
    }
  };

  /**
   * Runs the active rules for INBOX messages the rules have not seen. Never throws: a failed run
   * leaves the mark at what it finished, so the next fetch tries the rest again (the actions are
   * idempotent).
   */
  const runOnNewInboxAsync: AfterEnvelopesPersisted = async (
    accountId,
    mailboxName,
    envelopes,
  ) => {
    if (!haexVault.orm || mailboxName.toUpperCase() !== INBOX) return;
    try {
      const mailboxId = `${accountId}::${mailboxName}`;
      const mailbox = (
        await haexVault.orm
          .select()
          .from(schema.mailboxes)
          .where(eq(schema.mailboxes.id, mailboxId))
          .limit(1)
      )[0];
      if (!mailbox) return;
      const uids = envelopes.map((e) => e.uid);
      const { run, nextThrough } = planRuleRun(mailbox.rulesUidThrough, uids, mailbox.uidNext);
      if (run.length > 0) {
        await rulesStore.loadRulesAsync();
        const active = rulesStore.rules.filter((r) => r.enabled);
        const fresh = new Set(run);
        if (active.length > 0) {
          await applyToEnvelopesAsync(
            active,
            accountId,
            envelopes.filter((e) => fresh.has(e.uid)),
          );
          await applyToMissedAsync(
            active,
            accountId,
            mailboxName,
            missedUidRanges(mailbox.rulesUidThrough, uids),
          );
        }
      }
      if (nextThrough !== mailbox.rulesUidThrough) {
        await saveMarkAsync(mailboxId, nextThrough);
      }
    } catch (err) {
      reportFailure("rules", err, { accountId });
    }
  };

  // A refresh and a new-mail event can overlap. One run at a time per account: the second one then
  // reads the mark the first one left and does not move the same messages again.
  const lastRun = new Map<string, Promise<void>>();
  const applyRulesToNewInboxAsync: AfterEnvelopesPersisted = (accountId, mailboxName, envelopes) => {
    const run = (lastRun.get(accountId) ?? Promise.resolve()).then(() =>
      runOnNewInboxAsync(accountId, mailboxName, envelopes),
    );
    lastRun.set(accountId, run);
    return run;
  };

  /**
   * Runs one rule once over the newest INBOX messages of the accounts it covers. Returns how many
   * messages it touched and whether an INBOX had more messages than were looked at.
   */
  const applyRuleToExistingAsync = async (
    rule: RuleDef,
  ): Promise<{ applied: number; limited: boolean }> => {
    const accountIds =
      rule.accountId === null ? accountsStore.accounts.map((a) => a.id) : [rule.accountId];
    let applied = 0;
    let limited = false;
    for (const accountId of accountIds) {
      const account = await accountsStore.getCredentialsCachedAsync(accountId);
      if (!account) continue;
      const envelopes = await haexVault.client.mail.fetchEnvelopesAsync(account.imap, INBOX, {
        type: "latest",
        count: EXISTING_LIMIT,
      });
      limited ||= envelopes.length >= EXISTING_LIMIT;
      applied += await applyToEnvelopesAsync([{ ...rule, enabled: true }], accountId, envelopes);
    }
    return { applied, limited };
  };

  /** The newest cached INBOX messages of one account, or of all with `null`; asks no server. */
  const loadRecentInboxAsync = async (accountId: string | null): Promise<schema.SelectMessage[]> => {
    if (!haexVault.orm) return [];
    // By role, not by name: a server may list the inbox as "Inbox" and the cache keeps that name.
    const rows = await haexVault.orm
      .select({ message: schema.messages })
      .from(schema.messages)
      .innerJoin(
        schema.mailboxes,
        and(
          eq(schema.mailboxes.accountId, schema.messages.accountId),
          eq(schema.mailboxes.name, schema.messages.mailboxName),
        ),
      )
      .where(
        and(
          eq(schema.mailboxes.role, "inbox"),
          accountId === null ? undefined : eq(schema.messages.accountId, accountId),
          notPendingMove(haexVault.orm),
        ),
      )
      .orderBy(desc(schema.messages.internalDate))
      .limit(PREVIEW_LIMIT);
    return rows.map((r) => r.message);
  };

  return { applyRulesToNewInboxAsync, applyRuleToExistingAsync, loadRecentInboxAsync };
};
