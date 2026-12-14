import express from "express";
import { pool } from "./db/pool";
import { errorHandler } from "./middleware/error-handler";
import { notFound } from "./middleware/not-found";
import { requestLogger } from "./middleware/request-logger";
import { linksRouter } from "./modules/links/links.routes";
import { redirectRouter } from "./modules/links/redirect.routes";

export function createApp() {
  const app = express();

  app.use(requestLogger); // 1. time every request
  app.use(express.json({ limit: "16kb" })); // 2. parse small JSON bodies

  app.get("/health", async (_req, res) => {
    // 3. fixed routes first
    await pool.query("SELECT 1");
    res.json({ ok: true });
  });
  app.use("/api/v1/links", linksRouter);
  app.use(redirectRouter); // 4. catch-all /:code after fixed routes

  app.use(notFound); // 5. nothing matched
  app.use(errorHandler); // 6. always last
  return app;
}
