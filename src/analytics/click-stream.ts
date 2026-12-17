import { createHash } from "node:crypto";
import { redis } from "../cache/redis";

export const CLICK_STREAM = "clicks";
const MAX_SLIPS = 1_000_000;

export function visitorId(ip: string): string {
  return createHash("sha256").update(ip).digest("hex").slice(0, 16);
}

export function recordClick(code: string, ip: string): void {
  redis
    .xadd(
      CLICK_STREAM,
      "MAXLEN",
      "~",
      MAX_SLIPS,
      "*",
      "c",
      code,
      "v",
      visitorId(ip),
      "t",
      String(Date.now()),
    )
    .catch(() => {});
}
