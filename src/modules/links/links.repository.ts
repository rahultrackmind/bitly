import { pool } from "../../db/pool";

export type LinkRow = {
  code: string;
  long_url: string;
  owner_id: string | null;
  created_at: Date;
  expires_at: Date | null;
  disabled_at: Date | null;
};

export async function insertLink(link: {
  code: string;
  longUrl: string;
  expiresAt: Date | null;
  ownerId: string;
}): Promise<LinkRow> {
  const { rows } = await pool.query<LinkRow>(
    `INSERT INTO links (code, long_url, expires_at, owner_id) VALUES ($1, $2, $3, $4) RETURNING *`,
    [link.code, link.longUrl, link.expiresAt, link.ownerId],
  );
  return rows[0]!;
}

export async function findLink(code: string): Promise<LinkRow | null> {
  const { rows } = await pool.query<LinkRow>(
    `SELECT * FROM links WHERE code = $1`,
    [code],
  );
  return rows[0] ?? null;
}

export async function disableLink(code: string): Promise<void> {
  await pool.query(
    `UPDATE links SET disabled_at = now() WHERE code = $1 AND disabled_at IS NULL`,
    [code],
  );
}
