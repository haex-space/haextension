/**
 * One statement that writes a row and names every column, so the sync keeps the later record whole
 * (FR-021, FR-022). Written by hand: drizzle qualifies the conflict column, which haex-vault's SQL
 * parser refuses.
 */
export function upsert(table: string, row: { id: string } & Record<string, unknown>): [sql: string, params: unknown[]] {
  const columns = Object.keys(row);
  const changes = columns.filter((column) => column !== "id").map((column) => `${column} = excluded.${column}`);
  return [
    `INSERT INTO "${table}" (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")}) ON CONFLICT (id) DO UPDATE SET ${changes.join(", ")}`,
    Object.values(row),
  ];
}
