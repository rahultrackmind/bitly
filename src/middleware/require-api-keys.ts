import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../lib/http-error";
import { findOwner } from "../modules/auth/api-keys";

export async function requireApiKey(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const header = req.get("authorization") ?? "";
  const key = header.startsWith("Bearer ")
    ? header.slice("Bearer ".length)
    : "";
  const ownerId = key ? await findOwner(key) : null;
  if (!ownerId)
    throw new HttpError(401, "Missing or invalid API key", "UNAUTHORIZED");
  res.locals.ownerId = ownerId;
  next();
}
