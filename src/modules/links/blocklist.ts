import { pool } from "../../db/pool";
import { invalidate } from "./link-cache";

function websiteAndParents(host: string): string[] {
  const parts = host.toLowerCase().split(".");
  return parts.map((_, i) => parts.slice(i).join("."));
}

export async function isBlocked(url: string): Promise<boolean> {
  const { rows } = await pool.query(
    "SELECT 1 FROM blocked_domains WHERE domain = ANY($1) LIMIT 1",
    [websiteAndParents(new URL(url).hostname)],
  );
  return rows.length > 0;
}
const HOST_OF = `lower(substring(long_url from '^[A-Za-z]+://(?:[^/@]*@)?([^/:?#]+)'))`;

export async function blockDomain(
  domain: string,
  reason: string,
): Promise<string[]> {
  const d = domain.toLowerCase();
  await pool.query(
    "INSERT INTO blocked_domains (domain, reason) VALUES ($1, $2) ON CONFLICT (domain) DO NOTHING",
    [d, reason],
  );
  const { rows } = await pool.query<{ code: string }>(
    `UPDATE links SET disabled_at = now()
     WHERE disabled_at IS NULL AND (${HOST_OF} = $1 OR ${HOST_OF} LIKE ('%.' || $1))
     RETURNING code`,
    [d],
  );
  for (const { code } of rows) await invalidate(code);
  return rows.map((r) => r.code);
}
