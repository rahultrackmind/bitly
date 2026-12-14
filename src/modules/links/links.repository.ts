import { pool } from "../../db/pool";

export type LinkRow = {
  code: string;
  long_url: string;
  created_at: Date;
  expires_at: Date | null;
  disabled_at: Date | null;
};

export async function insertLink(link: {
  code: string;
  longUrl: string;
  expiresAt: Date | null;
}) {
  const { rows } = await pool.query<LinkRow>(
    `INSERT INTO links (code,long_url,expires_at) VALUES ($1, $2, $3) RETURNING code, long_url, created_at, expires_at, disabled_at`,
    [link.code, link.longUrl, link.expiresAt],
  );
  return rows[0]!;
}

export async function findLink(code: string): Promise<LinkRow | null> {
  const { rows } = await pool.query<LinkRow>(
    `SELECT code, long_url, created_at, expires_at, disabled_at FROM links WHERE code = $1`,
    [code],
  );
  return rows[0] ?? null;
}

export async function disableLink(code: string) {
  const r = await pool.query(
    `UPDATE links SET disabled_at = now() WHERE code = $1`,
    [code],
  );
  return r.rowCount == 1;
}
