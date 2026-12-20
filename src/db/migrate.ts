import { readdir, readFile } from "node:fs/promises";
import path from "path";
import { Pool } from "pg";
import { env } from "../config/env";

const pool = new Pool({ connectionString: env.directDatabaseUrl, max: 1 });
const DIR = path.join(process.cwd(), "migrations");
const LOCK_ID = 4_242_001;

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock($1)", [LOCK_ID]);
    if (process.argv.includes("--fresh")) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("Refusing to run --fresh in production");
      }
      await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    }
    await client.query(`
            CREATE TABLE IF NOT EXISTS schema_migrations(
                name text PRIMARY KEY,
                applied_at timestamptz NOT NULL DEFAULT now()
            )`);

    const { rows } = await client.query<{ name: string }>(
      "SELECT name FROM schema_migrations",
    );
    const applied = new Set(rows.map((r) => r.name));
    const files = (await readdir(DIR)).filter((f) => f.endsWith(".sql")).sort();

    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = await readFile(path.join(DIR, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [
          file,
        ]);
        await client.query("COMMIT");
        console.log(`Applied ${file}`);
      } catch (err) {
        await client.query("ROLLBACK");
        throw new Error(`Migration ${file} failed: ${(err as Error).message}`);
      }
    }
  } finally {
    await client
      .query("SELECT pg_advisory_unlock($1)", [LOCK_ID])
      .catch(() => {});
    client.release();
    await pool.end();
  }
}

migrate().catch((err) => {
  console.error(err);
  process.exit(1);
});
