import type {
  ErrorRequestHandler,
  NextFunction,
  Request,
  Response,
} from "express";
import { HttpError } from "../lib/http-error";

export const errorHandler: ErrorRequestHandler = (
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, code: err.code });
  }
  if (err.expose && err.status) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error(err);
  res.status(500).json({ error: "Internal server error", code: "INTERNAL" });
};
