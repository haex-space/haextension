import { getTableColumns, getTableName } from "drizzle-orm";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "vue-sonner";
import * as schema from "~/database/schemas";
import type { DatabaseSync } from "node:sqlite";
import { useMoveOutbox } from "./outbox";

vi.mock("vue-sonner", () => ({ toast: { error: vi.fn(), info: vi.fn() } }));
vi.mock("../accounts", () => ({
  useAccountsStore: () => ({ getCredentialsCachedAsync: async () => ({ imap: {} }) }),
}));

// Loaded at run time: the bundler of the test runner does not know this built-in module.
const { DatabaseSync: Database } = process.getBuiltinModule("node:sqlite");

describe("flushPendingMovesAsync", () => {
  let db: DatabaseSync;
  const moveUidsAsync = vi.fn();
  const sync = {
    reloadCurrentListAsync: vi.fn(),
    refreshMailboxesAsync: vi.fn(async () => [{ name: "INBOX", uidValidity: 1 }] as never),
  };

  const queue = (uid: number, attempts: number, nextAttemptAt = 0) =>
    db
      .prepare(
        `insert into "${getTableName(schema.pendingMoves)}" (message_id, account_id, mailbox_name, uid, destination_name, attempts, next_attempt_at) values (?, 'a', 'INBOX', ?, 'Trash', ?, ?)`,
      )
      .run(`a::INBOX::${uid}`, uid, attempts, nextAttemptAt);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(toast.error).mockReset();
    vi.mocked(toast.info).mockReset();
    moveUidsAsync.mockReset().mockRejectedValue(new Error("move refused"));
    db = new Database(":memory:");
    for (const table of [schema.mailboxes, schema.pendingMoves]) {
      const columns = Object.values(getTableColumns(table)).map((c) => `"${c.name}"`);
      db.exec(`create table "${getTableName(table)}" (${columns.join(", ")})`);
    }
    db.exec(
      `insert into "${getTableName(schema.mailboxes)}" (id, uid_validity) values ('a::INBOX', 1)`,
    );
    const orm = drizzle(
      async (query, params) => {
        const statement = db.prepare(query);
        statement.setReturnArrays(true);
        return { rows: statement.all(...(params as string[])) as unknown[] };
      },
      { schema },
    );
    vi.stubGlobal("useHaexVaultStore", () => ({ orm }));
    vi.stubGlobal("useFailureToast", () => vi.fn());
    vi.stubGlobal("useNuxtApp", () => ({
      $i18n: { t: (key: string, params: object) => `${key} ${JSON.stringify(params)}` },
    }));
  });
  afterEach(() => {
    db.close();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows why a move did not work, once and not per retry", async () => {
    queue(1, 0);
    const outbox = useMoveOutbox(sync, { moveUidsAsync });
    await outbox.flushPendingMovesAsync(true);
    await outbox.flushPendingMovesAsync(true);
    expect(moveUidsAsync).toHaveBeenCalledTimes(2);
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      'mail.pendingMoves.retrying {"count":1,"reason":"move refused"}',
    );
  });

  it("shows the failure even after the hint that moves are waiting", async () => {
    queue(1, 1, Date.now() + 60_000);
    const outbox = useMoveOutbox(sync, { moveUidsAsync });
    await outbox.flushPendingMovesAsync();
    expect(toast.info).toHaveBeenCalledOnce();
    expect(toast.error).not.toHaveBeenCalled();
    await outbox.flushPendingMovesAsync(true);
    expect(toast.error).toHaveBeenCalledOnce();
  });

  it("does not call a move failed that was queued meanwhile and not tried", async () => {
    queue(1, 4);
    moveUidsAsync.mockImplementation(async () => {
      queue(2, 0);
      throw new Error("move refused");
    });
    await useMoveOutbox(sync, { moveUidsAsync }).flushPendingMovesAsync(true);
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      'mail.errors.moveFailed {"count":1,"reason":"move refused"}',
    );
  });
});
