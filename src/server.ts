import { createApp } from "./app";
import { redis } from "./cache/redis";
import { env } from "./config/env";
import { pool } from "./db/pool";
import { closeReadPool } from "./db/read-pool";

const server = createApp().listen(env.port, () => {
  console.log(`Snip listening on ${env.port}`);
});

function shutdown(signal: string): void {
  console.log(`${signal} received, shutting down`);
  setTimeout(() => process.exit(1), 10_000).unref();
  server.close(async () => {
    await pool.end();
    await closeReadPool();
    await redis.quit().catch(() => {});
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
