import { app } from "./app";
import { env } from "./config/env";
import { pool } from "./db/pool";
import { closeReadPool } from "./db/read-pool";
import { redis } from "./cache/redis";
import { setDraining } from "./lifecycle";

const DRAIN_MS = Number(process.env.DRAIN_SECONDS ?? 5) * 1000;

const server = app.listen(env.port, () =>
  console.log(`${env.serverName}: listening on port ${env.port}`),
);

server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

let shuttingDown = false;

function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(
    `${env.serverName}: ${signal} received, saying "not ready" for ${DRAIN_MS / 1000}s`,
  );
  setDraining(true);
  setTimeout(() => process.exit(1), DRAIN_MS + 10_000).unref();

  setTimeout(() => {
    console.log(`${env.serverName}: finishing current visitors, then closing`);
    server.close(async () => {
      await pool.end();
      await closeReadPool();
      await redis.quit().catch(() => {});
      console.log(`${env.serverName}: gone home`);
      process.exit(0);
    });
    server.closeIdleConnections();
  }, DRAIN_MS);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
