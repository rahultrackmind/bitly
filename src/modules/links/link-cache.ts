import { randomInt } from "node:crypto";
import { redis } from "../../cache/redis";
import { LocalCache } from "../../cache/local-cache";

export type CachedLink = {
  url: string;
  expiresAt: number | null;
  disabled: boolean;
} | null;

const POSITIVE_TTL_S = 3600;
const JITTER_S = 600;
const NEGATIVE_TTL_S = 60;
const local = new LocalCache<CachedLink>(10_000, 5_000);

const key = (code: string) => `link:${code}`;

export async function readCache(code: string): Promise<CachedLink | undefined> {
  const fromLocal = local.get(code);
  if (fromLocal !== undefined) return fromLocal;
  try {
    const raw = await redis.get(key(code));
    if (raw === null) return undefined;
    const value = JSON.parse(raw) as CachedLink;
    local.set(code, value);
    return value;
  } catch {
    return undefined;
  }
}

export async function writeCache(
  code: string,
  value: CachedLink,
): Promise<void> {
  local.set(code, value);
  const ttl =
    value === null ? NEGATIVE_TTL_S : POSITIVE_TTL_S + randomInt(0, JITTER_S);
  try {
    await redis.set(key(code), JSON.stringify(value), "EX", ttl);
  } catch {
    console.warn(`could not cache ${code}`);
  }
}

export async function invalidate(code: string): Promise<void> {
  local.delete(code);
  await redis.del(key(code));
}

export function resetLocalCache(): void {
  local.clear();
}
