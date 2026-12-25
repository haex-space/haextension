import { getTableColumns, getTableName } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "~/database/schemas";
import type { MessageEnvelope } from "@haex-space/vault-sdk";
import type { DatabaseSync } from "node:sqlite";
import { useMailRules } from "./rules";

// Loaded at run time: the bundler of the test runner does not know this built-in module.
const { DatabaseSync: Database } = process.getBuiltinModule("node:sqlite");

const createTable = (db: DatabaseSync, table: Parameters<typeof getTableColumns>[0]) =>
  db.exec(
    `create table "${getTableName(table)}" (${Object.values(getTableColumns(table))
      .map((c) => `"${c.name}"`)
      .join(", ")})`,
  );

describe("loadRecentInboxAsync", () => {
  let db: DatabaseSync;

  const addMailbox = (accountId: string, name: string, role: string | null) =>
    db
      .prepare(
        `insert into "${getTableName(schema.mailboxes)}" (id, account_id, name, role) values (?, ?, ?, ?)`,
      )
      .run(`${accountId}::${name}`, accountId, name, role);
  const addMail = (accountId: string, mailbox: string, uid: number) =>
    db
      .prepare(
        `insert into "${getTableName(schema.messages)}" (id, account_id, mailbox_name, uid, internal_date) values (?, ?, ?, ?, ?)`,
      )
      .run(`${accountId}::${mailbox}::${uid}`, accountId, mailbox, uid, uid);

  const recentUidsAsync = async (accountId: string | null) => {
    const rules = useMailRules({ setFlagForUidsAsync: vi.fn(), moveUidsAsync: vi.fn() });
    return (await rules.loadRecentInboxAsync(accountId)).map((m) => m.uid);
  };

  beforeEach(() => {
    db = new Database(":memory:");
    for (const table of [schema.messages, schema.mailboxes, schema.pendingMoves]) {
      createTable(db, table);
    }
    const orm = drizzle(
      async (query, params) => {
        const statement = db.prepare(query);
        statement.setReturnArrays(true);
        return { rows: statement.all(...(params as string[])) as unknown[] };
      },
      { schema },
    );
    vi.stubGlobal("useHaexVaultStore", () => ({ orm }));
    vi.stubGlobal("useAccountsStore", () => ({}));
    vi.stubGlobal("useFailureToast", () => vi.fn());
    vi.stubGlobal("useRulesStore", () => ({}));
    addMailbox("a", "INBOX", "inbox");
    addMailbox("a", "Trash", "trash");
    addMailbox("b", "Inbox", "inbox");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    db.close();
  });

  it("reads the inbox of every account, newest first, whatever its name is spelled like", async () => {
    addMail("a", "INBOX", 1);
    addMail("b", "Inbox", 3);
    addMail("a", "INBOX", 2);
    addMail("a", "Trash", 4);
    expect(await recentUidsAsync(null)).toEqual([3, 2, 1]);
    expect(await recentUidsAsync("a")).toEqual([2, 1]);
  });

  it("leaves out mails whose move away is still queued", async () => {
    addMail("a", "INBOX", 1);
    addMail("a", "INBOX", 2);
    db.prepare(`insert into "${getTableName(schema.pendingMoves)}" (message_id) values (?)`).run(
      "a::INBOX::2",
    );
    expect(await recentUidsAsync("a")).toEqual([1]);
  });

  it("stops at 50 mails", async () => {
    for (let uid = 1; uid <= 60; uid++) addMail("a", "INBOX", uid);
    const uids = await recentUidsAsync("a");
    expect(uids).toHaveLength(50);
    expect(uids[0]).toBe(60);
  });
});

describe("applyRulesToNewInboxAsync", () => {
  const INBOX_ID = "a::INBOX";
  const envelope = (uid: number) =>
    ({
      uid,
      flags: [],
      from: [{ email: uid % 2 ? "bot@example.org" : "friend@example.org" }],
      to: [],
      cc: [],
      subject: "Hello",
      references: [],
      hasAttachments: false,
    }) as unknown as MessageEnvelope;
  const range = (start: number, end: number) =>
    Array.from({ length: end - start + 1 }, (_, i) => start + i);

  let mark: number;
  const moveUidsAsync = vi.fn();
  const fetchEnvelopesAsync = vi.fn();
  const reportFailure = vi.fn();
  let mailboxes: { name: string; role: string }[];

  const setup = () => {
    const orm = {
      select: () => ({
        from: () => ({
          where: () => ({ limit: async () => [{ id: INBOX_ID, rulesUidThrough: mark, uidNext: 0 }] }),
        }),
      }),
      update: () => ({
        set: (values: { rulesUidThrough: number }) => ({
          where: async () => {
            mark = values.rulesUidThrough;
          },
        }),
      }),
    };
    vi.stubGlobal("useHaexVaultStore", () => ({ orm, client: { mail: { fetchEnvelopesAsync } } }));
    vi.stubGlobal("useFailureToast", () => reportFailure);
    vi.stubGlobal("useAccountsStore", () => ({
      getCredentialsCachedAsync: async () => ({ imap: {} }),
    }));
    vi.stubGlobal("useRulesStore", () => ({
      rules: [
        {
          id: "r",
          name: "Bot",
          accountId: null,
          enabled: true,
          origin: "user",
          createdAt: 0,
          conditions: [{ field: "from", contains: "bot@" }],
          actions: [{ type: "move", role: "trash" }],
        },
      ],
      loadRulesAsync: async () => {},
      loadRuleAccountsAsync: async () => [
        { id: "a", mailboxes },
      ],
    }));
    const rules = useMailRules({ setFlagForUidsAsync: vi.fn(), moveUidsAsync });
    return (uids: number[]) => rules.applyRulesToNewInboxAsync("a", "INBOX", uids.map(envelope));
  };
  const runAsync = (uids: number[]) => setup()(uids);
  const movedUids = () =>
    moveUidsAsync.mock.calls.flatMap((call) => call[2] as number[]).sort((a, b) => a - b);

  beforeEach(() => {
    mark = 100;
    mailboxes = [
      { name: "INBOX", role: "inbox" },
      { name: "Trash", role: "trash" },
    ];
    reportFailure.mockReset();
    moveUidsAsync.mockReset().mockResolvedValue(undefined);
    fetchEnvelopesAsync
      .mockReset()
      .mockImplementation(async (_imap, _mailbox, r: { start: number; end: number }) =>
        range(r.start, r.end).map(envelope),
      );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("also filters the new mails older than the fetched window", async () => {
    await runAsync(range(171, 220));
    expect(movedUids()).toEqual(range(101, 220).filter((uid) => uid % 2));
    expect(mark).toBe(220);
  });

  it("asks the server for nothing more when the window reaches back to the mark", async () => {
    await runAsync(range(95, 110));
    expect(fetchEnvelopesAsync).not.toHaveBeenCalled();
    expect(movedUids()).toEqual([101, 103, 105, 107, 109]);
  });

  it("keeps the mark when the older mails cannot be read, so the next refresh tries again", async () => {
    fetchEnvelopesAsync.mockRejectedValue(new Error("offline"));
    await runAsync(range(171, 220));
    expect(movedUids()).toEqual(range(171, 220).filter((uid) => uid % 2));
    expect(mark).toBe(100);
  });

  it("goes on after the last finished range when a later one fails", async () => {
    fetchEnvelopesAsync.mockImplementation(async (_imap, _mailbox, r: { start: number; end: number }) => {
      if (r.start > 101) throw new Error("timeout");
      return range(r.start, r.end).map(envelope);
    });
    await runAsync(range(700, 749));
    expect(mark).toBe(350);
  });

  it("does not move a mail twice when two runs overlap", async () => {
    const run = setup();
    await Promise.all([run(range(171, 220)), run(range(171, 220))]);
    expect(movedUids()).toEqual(range(101, 220).filter((uid) => uid % 2));
  });

  it("reports a move the server refuses", async () => {
    const refused = new Error("NO [CANNOT] move");
    moveUidsAsync.mockRejectedValue(refused);
    await runAsync([100, 101]);
    expect(reportFailure).toHaveBeenCalledExactlyOnceWith("rules", refused, { accountId: "a" });
    expect(mark).toBe(100);
  });

  it("reports a rule whose target folder is missing, once for all its mails", async () => {
    mailboxes = [{ name: "INBOX", role: "inbox" }];
    await runAsync([100, 101, 103]);
    expect(moveUidsAsync).not.toHaveBeenCalled();
    expect(reportFailure).toHaveBeenCalledExactlyOnceWith("ruleTarget", expect.anything(), {
      rule: "Bot",
      accountId: "a",
    });
  });

  it("reports nothing when all went well", async () => {
    await runAsync(range(171, 220));
    expect(reportFailure).not.toHaveBeenCalled();
  });
});
