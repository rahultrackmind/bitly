import { env } from "../config/env";
import { pool } from "../db/pool";
import { encodeBase62 } from "../lib/base62";
import { permute } from "./feistel";
import { IdAllocator } from "./id-allocator";

const BLOCK_SIZE = 1000; // must match INCREMENT BY in migration 002

async function fetchBlockStart(): Promise<number> {
  const { rows } = await pool.query<{ start: string }>(
    `SELECT nextval('link_id_block_seq') AS start`,
  );
  return Number(rows[0]!.start);
}

const allocator = new IdAllocator(fetchBlockStart, BLOCK_SIZE);

export async function nextGeneratedCode(): Promise<string> {
  return encodeBase62(permute(await allocator.take(), env.idSecret));
}

export const GENERATED_SHAPE = /^[0-9A-Za-z]{7}$/;
