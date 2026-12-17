import type Redis from "ioredis";
import { pool } from "../db/pool";
import { CLICK_STREAM } from "./click-stream";

export const GROUP = "counters";
const HANDFUL = 500;

export async function ensureGroup(r: Redis): Promise<void> {
  try {
    await r.xgroup("CREATE", CLICK_STREAM, GROUP, "0", "MKSTREAM");
  } catch (e) {
    if (!(e as Error).message.includes("BUSYGROUP")) throw e;
  }
}
type Slip = [id: string, fields: string[] | null];

async function takeHandful(
  r: Redis,
  helper: string,
  from: "0" | ">",
  waitMs?: number,
): Promise<Slip[]> {
  const args: (string | number)[] = ["GROUP", GROUP, helper, "COUNT", HANDFUL];
  if (waitMs !== undefined) args.push("BLOCK", waitMs);
  args.push("STREAMS", CLICK_STREAM, from);
  const reply = (await r.call("XREADGROUP", ...args)) as
    | [string, Slip[]][]
    | null;
  return reply?.[0]?.[1] ?? [];
}
function toFields(list: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < list.length; i += 2) out[list[i]!] = list[i + 1]!;
  return out;
}

function summarise(slips: Slip[]) {
  const clicks = new Map<string, number>();
  const people = new Map<string, string[]>();
  for (const [, raw] of slips) {
    const f = toFields(raw ?? []);
    if (!f.c || !f.t) continue;
    const minute = new Date(
      Math.floor(Number(f.t) / 60_000) * 60_000,
    ).toISOString();
    const line = `${f.c}|${minute}`;
    clicks.set(line, (clicks.get(line) ?? 0) + 1);
    if (f.v) people.set(f.c, [...(people.get(f.c) ?? []), f.v]);
  }
  return { clicks, people };
}
export async function processBatch(
  r: Redis,
  helper: string,
  from: "0" | ">",
  waitMs?: number,
): Promise<number> {
  const slips = await takeHandful(r, helper, from, waitMs);
  if (slips.length === 0) return 0;

  const { clicks, people } = summarise(slips);

  if (clicks.size > 0) {
    const codes: string[] = [],
      minutes: string[] = [],
      counts: number[] = [];
    for (const [line, n] of clicks) {
      const [code, minute] = line.split("|");
      codes.push(code!);
      minutes.push(minute!);
      counts.push(n);
    }
    await pool.query(
      `INSERT INTO click_counts (code, minute, clicks)
       SELECT * FROM unnest($1::text[], $2::timestamptz[], $3::int[])
       ON CONFLICT (code, minute) DO UPDATE SET clicks = click_counts.clicks + EXCLUDED.clicks`,
      [codes, minutes, counts],
    );
  }

  const pipe = r.pipeline();
  for (const [code, visitors] of people) pipe.pfadd(`uv:${code}`, ...visitors);
  await pipe.exec();

  await r.xack(CLICK_STREAM, GROUP, ...slips.map(([id]) => id));
  return slips.length;
}
