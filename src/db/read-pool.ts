import { Pool, type QueryResult, type QueryResultRow } from "pg";
import { env } from "../config/env";
import { pool } from "./pool";

const replica = env.replicaDatabaseUrl
  ? new Pool({
      connectionString: env.replicaDatabaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    })
  : null;

replica?.on("error", (e) => console.error("replica pool error:", e.message));

export async function readQuery<T extends QueryResultRow>(
  sql: string,
  params: unknown[] = [],
): Promise<QueryResult<T>> {
  if (!replica) return pool.query<T>(sql, params);
  try {
    return await replica.query<T>(sql, params);
  } catch (e) {
    console.warn(
      "replica unavailable, asking the primary instead:",
      (e as Error).message,
    );
    return pool.query<T>(sql, params);
  }
}

export async function closeReadPool(): Promise<void> {
  await replica?.end();
}
