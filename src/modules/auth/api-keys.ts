import { createHash, randomBytes } from "node:crypto";
import { pool } from "../../db/pool";

export function fingerprint(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export async function createApiKey(
  name: string,
): Promise<{ id: string; key: string }> {
  const key = `snip_${randomBytes(24).toString("base64url")}`;
  const { rows } = await pool.query<{ id: string }>(
    "INSERT INTO api_keys (name, key_hash) VALUES ($1, $2) RETURNING id",
    [name, fingerprint(key)],
  );
  return { id: rows[0]!.id, key };
}

export async function findOwner(key: string): Promise<string | null> {
  const { rows } = await pool.query<{ id: string }>(
    "SELECT id FROM api_keys WHERE key_hash = $1 AND revoked_at IS NULL",
    [fingerprint(key)],
  );
  return rows[0]?.id ?? null;
}
