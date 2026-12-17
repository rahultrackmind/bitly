import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../lib/http-error";
import { takeToken } from "../rate-limit/token-bucket";
import { LIMITS } from "./limit";

type WhoIs = (req: Request, res: Response) => string;

export function rateLimit(name: keyof typeof LIMITS, whoIs: WhoIs) {
  return async (req: Request, res: Response, next: NextFunction) => {
    let result;
    try {
      result = await takeToken(`rl:${name}:${whoIs(req, res)}`, LIMITS[name]);
    } catch {
      return next();
    }

    if (!result.allowed) {
      const seconds = Math.max(1, Math.ceil(result.retryAfterMs / 1000));
      res.set("Retry-After", String(seconds));
      return next(
        new HttpError(
          429,
          `Too many requests. Try again in ${seconds} s.`,
          "RATE_LIMITED",
        ),
      );
    }
    next();
  };
}
