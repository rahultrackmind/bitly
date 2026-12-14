import { createApp } from "./app";
import { env } from "./config/env";
import { pool } from "./db/pool";

const server = createApp().listen(env.port, () => {
  console.log(`Snip listening on ${env.port}`);
});

function shutdown(signal: string) {
  console.log(`${signal} received, finishing in-flight requests`);
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
