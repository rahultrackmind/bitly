import { Router } from "express";
import { CODE_RE } from "../../lib/base62";
import { HttpError } from "../../lib/http-error";
import { recordClick } from "../../analytics/click-stream";
import { resolve } from "./links.service";
import { rateLimit } from "../../rate-limit/rate-limit";

export const redirectRouter = Router();

redirectRouter.get(
  "/:code",
  rateLimit("redirect", (req) => req.ip ?? "unknown"),
  async (req, res) => {
    const { code } = req.params;
    if (!CODE_RE.test(code))
      throw new HttpError(404, "Link not found", "NOT_FOUND");
    const target = await resolve(code);
    recordClick(code, req.ip ?? "unknown");
    res.set("Cache-Control", "no-store");
    res.redirect(302, target);
  },
);
