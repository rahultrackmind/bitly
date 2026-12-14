import { Router } from "express";
import { CODE_RE } from "../../lib/base62";
import { HttpError } from "../../lib/http-error";
import { resolve } from "./links.service";

export const redirectRouter = Router();

redirectRouter.get("/:code", async (req, res) => {
  const { code } = req.params;
  if (!CODE_RE.test(code))
    throw new HttpError(404, "Link not found", "NOT_FOUND");
  res.redirect(302, await resolve(code));
});
