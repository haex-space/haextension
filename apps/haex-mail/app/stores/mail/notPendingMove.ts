import { notInArray } from "drizzle-orm";
import * as schema from "~/database/schemas";
import type { SqliteRemoteDatabase } from "drizzle-orm/sqlite-proxy";

/** Messages the user already moved away whose server move is still to be done stay out of every list. */
export const notPendingMove = (orm: SqliteRemoteDatabase<typeof schema>) =>
  notInArray(
    schema.messages.id,
    orm.select({ id: schema.pendingMoves.messageId }).from(schema.pendingMoves),
  );
