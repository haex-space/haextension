import type { MessageEnvelope } from "@haex-space/vault-sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { computed, ref } from "vue";
import * as schema from "~/database/schemas";
import type { AccountWithCredentials } from "../accounts";
import type { AfterEnvelopesPersisted } from "./rules";
import { useMailSync } from "./sync";

/** A query that takes every builder call and answers no rows; `onRun` gets the calls once it is awaited. */
const emptyQuery = (onRun: (calls: string[]) => void, calls: string[] = []): unknown =>
  new Proxy(() => undefined, {
    get: (_target, key) => {
      if (key !== "then") return () => emptyQuery(onRun, [...calls, String(key)]);
      return (resolve: (rows: unknown[]) => void) => {
        onRun(calls);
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
    vi.stubGlobal("useFailureToast", () => vi.fn());
    vi.stubGlobal("useHaexVaultStore", () => ({
      orm: {
        // Only the query of the unified list joins the mailboxes.
        select: () => emptyQuery((calls) => calls.includes("innerJoin") && log.push("list read")),
        insert: (table: unknown) =>
          emptyQuery(() => table === schema.messages && log.push("mails saved")),
        update: () => emptyQuery(() => {}),
        delete: () => emptyQuery(() => {}),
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

  it("hands the fetched envelopes of every account to the rules", async () => {
    const seen: [string, string, number[]][] = [];
    const sync = setup(async (accountId, mailboxName, envelopes) => {
      seen.push([accountId, mailboxName, envelopes.map((e) => e.uid)]);
    });

    await sync.refreshUnifiedAsync("inbox", [account("a"), account("b")]);
    expect(seen.sort()).toEqual([
      ["a", "INBOX", [1]],
      ["b", "INBOX", [2]],
    ]);
  });

  it("runs the rules after the mails are saved and before the list is read again", async () => {
    const sync = setup(async () => {
      log.push("rules");
    });

    await sync.refreshUnifiedAsync("inbox", [account("a")]);

    // The first read shows the cache while the refresh runs.
    expect(log).toEqual(["list read", "mails saved", "rules", "list read"]);
  });
});
