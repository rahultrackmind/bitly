import Redis from "ioredis";
import { env } from "../config/env";
import { pool } from "../db/pool";
import { ensureGroup, processBatch } from "../analytics/click-worker";

const helper = process.env.WORKER_NAME ?? "worker-1";
const HOUR = 60 * 60 * 1000;

const r = new Redis(env.redisUrl, { maxRetriesPerRequest: null });
r.on("error", (e) => console.warn("redis error:", e.message));

let stopping = false;
process.on("SIGTERM", () => {
  stopping = true;
});
process.on("SIGINT", () => {
  stopping = true;
});

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

let lastVolumeCheck = 0;
async function ensureVolumes() {
  if (Date.now() - lastVolumeCheck < HOUR) return;
  await pool.query("SELECT ensure_click_partitions(3)");
  lastVolumeCheck = Date.now();
}

async function main() {
  await ensureGroup(r);
  let from: "0" | ">" = "0";
  console.log(`${helper}: finishing leftover slips first`);

  while (!stopping) {
    try {
      await ensureVolumes();
      const n = await processBatch(
        r,
        helper,
        from,
        from === ">" ? 2000 : undefined,
      );
      if (n > 0) console.log(`${helper}: counted ${n} clicks`);
      if (from === "0" && n === 0) {
        from = ">";
        console.log(`${helper}: caught up, waiting for new clicks`);
      }
    } catch (e) {
      console.error(
        `${helper}: handful failed, retrying in 1 s:`,
        (e as Error).message,
      );
      from = "0";
      await sleep(1000);
    }
  }

  await r.quit();
  await pool.end();
  console.log(`${helper}: stopped`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
