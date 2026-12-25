import { getTableColumns, getTableName } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "~/database/schemas";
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
