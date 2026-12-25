import type { MessageEnvelope } from "@haex-space/vault-sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";
import type { AccountWithCredentials } from "../accounts";
import type { AfterEnvelopesPersisted } from "./rules";
import { useMailSync } from "./sync";

/** A query that takes every builder call and answers no rows; `onRun` sees each query that is awaited. */
const emptyQuery = (onRun: () => void): unknown =>
  new Proxy(() => undefined, {
    get: (_target, key) => {
      if (key !== "then") return () => emptyQuery(onRun);
      return (resolve: (rows: unknown[]) => void) => {
        onRun();
        resolve([]);
      };
    },
  });

const account = (id: string) =>
  ({ account: { id, email: `${id}@example.org` }, imap: { id } }) as unknown as AccountWithCredentials;

const envelope = (uid: number): MessageEnvelope => ({
  uid,
  flags: ["\\Seen"],
  subject: "Hello",
  from: [],
  to: [],
  cc: [],
  references: [],
  hasAttachments: false,
}) as unknown as MessageEnvelope;

const setup = (afterEnvelopesPersisted: AfterEnvelopesPersisted) =>
  useMailSync(
    {
      selectedAccountId: ref("__all__"),
      selectedMailboxName: ref(null),
      selectedRole: ref("inbox"),
      isUnifiedView: computed(() => true),
      mailboxes: ref([]),
      messageList: ref([]),
      isLoadingMailboxes: ref(false),
      isLoadingMessages: ref(false),
    },
    afterEnvelopesPersisted,
  );

describe("refreshUnifiedAsync", () => {
  const log: string[] = [];

  beforeEach(() => {
    log.length = 0;
    vi.stubGlobal("useAccountsStore", () => ({}));
    vi.stubGlobal("useHaexVaultStore", () => ({
      orm: {
        select: () => emptyQuery(() => log.push("read")),
        insert: () => emptyQuery(() => log.push("write")),
        update: () => emptyQuery(() => log.push("write")),
        delete: () => emptyQuery(() => log.push("write")),
      },
      client: {
        mail: {
          listMailboxesAsync: async () => [{ name: "INBOX", flags: [] }],
          fetchEnvelopesAsync: async (imap: { id: string }) => [envelope(imap.id === "a" ? 1 : 2)],
          searchMessagesAsync: async () => ({ uids: [] }),
        },
      },
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("hands the fetched envelopes of every account to the rules, before the list is read again", async () => {
    const seen: [string, string, number[]][] = [];
    const sync = setup(async (accountId, mailboxName, envelopes) => {
      seen.push([accountId, mailboxName, envelopes.map((e) => e.uid)]);
      log.push("rules");
    });

    await sync.refreshUnifiedAsync("inbox", [account("a"), account("b")]);

    expect(seen.sort()).toEqual([
      ["a", "INBOX", [1]],
      ["b", "INBOX", [2]],
    ]);
    const lastRules = log.lastIndexOf("rules");
    expect(log.indexOf("write")).toBeLessThan(log.indexOf("rules"));
    expect(log.slice(lastRules)).toContain("read");
  });
});
