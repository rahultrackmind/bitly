import express from "express";
import { env } from "./config/env";
import { pool } from "./db/pool";
import { isDraining } from "./lifecycle";
import { requestLogger } from "./middleware/request-logger";
import { notFound } from "./middleware/not-found";
import { errorHandler } from "./middleware/error-handler";
import { linksRouter } from "./modules/links/links.routes";
import { redirectRouter } from "./modules/links/redirect.routes";

export const app = express();

app.set("trust proxy", env.trustProxy);
app.disable("x-powered-by");

app.use((_req, res, next) => {
  res.set("X-Served-By", env.serverName);
  if (isDraining()) res.set("Connection", "close");
  next();
});

app.get("/health/live", (_req, res) => {
  res.json({ status: "alive", server: env.serverName });
});

app.get(["/health", "/health/ready"], async (_req, res) => {
  if (isDraining()) {
    res.status(503).json({ status: "draining", server: env.serverName });
    return;
  }
  try {
    await Promise.race([
      pool.query("SELECT 1"),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), 1000),
      ),
    ]);
    res.json({ status: "ready", server: env.serverName });
  } catch {
    res
      .status(503)
      .json({ status: "database unreachable", server: env.serverName });
  }
});

app.use(requestLogger);
app.use(express.json({ limit: "16kb" }));

app.use("/api/v1/links", linksRouter);
app.use(redirectRouter);
app.use(notFound);
app.use(errorHandler);
