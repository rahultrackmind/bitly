import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env";
import { CODE_RE } from "../../lib/base62";
import { parse } from "../../lib/validate";
import type { LinkRow } from "./links.repository";
import { createLink, disable, getLink } from "./links.service";

const ownHost = new URL(env.baseUrl).host;

const createSchema = z.object({
  url: z
    .url()
    .max(2048)
    .refine(
      (u) => ["http:", "https:"].includes(new URL(u).protocol),
      "Only http and https URLs are allowed",
    )
    .refine(
      (u) => new URL(u).host !== ownHost,
      "Cannot shorten links to this service",
    ),
  alias: z
    .string()
    .regex(CODE_RE, "3-32 characters: letters, digits, - and _")
    .optional(),
  expiresAt: z.coerce
    .date()
    .refine((d) => d > new Date(), "Must be in the future")
    .optional(),
});

const codeParam = z.object({ code: z.string().regex(CODE_RE) });

const toDto = (l: LinkRow) => ({
  code: l.code,
  shortUrl: `${env.baseUrl}/${l.code}`,
  url: l.long_url,
  createdAt: l.created_at,
  expiresAt: l.expires_at,
  disabled: l.disabled_at !== null,
});

export const linksRouter = Router();

linksRouter.post("/", async (req, res) => {
  const body = parse(createSchema, req.body);
  res.status(201).json(toDto(await createLink(body)));
});

linksRouter.get("/:code", async (req, res) => {
  const { code } = parse(codeParam, req.params);
  res.json(toDto(await getLink(code)));
});

linksRouter.delete("/:code", async (req, res) => {
  const { code } = parse(codeParam, req.params);
  await disable(code);
  res.status(204).end();
});
