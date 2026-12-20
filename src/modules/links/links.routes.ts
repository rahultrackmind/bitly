import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env";
import { CODE_RE } from "../../lib/base62";
import { parse } from "../../lib/validate";
import { getStats } from "../../analytics/stats";
import { createLink, disable, getLink } from "./links.service";
import { listLinksByOwner, type LinkRow } from "./links.repository";
import { requireApiKey } from "../../middleware/require-api-keys";
import { rateLimit } from "../../rate-limit/rate-limit";

const ownHost = new URL(env.baseUrl).host;

const createSchema = z.object({
  url: z
    .url()
    .max(2048)
    .refine(
      (u) => ["http:", "https:"].includes(new URL(u).protocol),
      "Only http and https links are allowed",
    )
    .refine(
      (u) => new URL(u).host !== ownHost,
      "You cannot shorten a Snip link",
    ),
  alias: z.string().regex(CODE_RE).optional(),
  expiresAt: z.coerce
    .date()
    .refine((d) => d > new Date(), "expiresAt must be in the future")
    .optional(),
});

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().regex(CODE_RE).optional(),
});

const codeParam = z.object({ code: z.string().regex(CODE_RE) });

function toDto(row: LinkRow) {
  return {
    code: row.code,
    shortUrl: `${env.baseUrl}/${row.code}`,
    url: row.long_url,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    disabled: row.disabled_at !== null,
  };
}

export const linksRouter = Router();

linksRouter.use(requireApiKey);
linksRouter.use(rateLimit("api", (_req, res) => res.locals.ownerId as string));

linksRouter.get("/", async (req, res) => {
  const { limit, cursor } = parse(listQuery, req.query);
  const rows = await listLinksByOwner(
    res.locals.ownerId as string,
    limit,
    cursor,
  );
  const last = rows.at(-1);
  res.json({
    links: rows.map(toDto),
    nextCursor: rows.length === limit && last ? last.code : null,
  });
});

linksRouter.post("/", async (req, res) => {
  const input = parse(createSchema, req.body);
  const row = await createLink({
    ...input,
    ownerId: res.locals.ownerId as string,
  });
  res.status(201).json(toDto(row));
});

linksRouter.get("/:code", async (req, res) => {
  const { code } = parse(codeParam, req.params);
  res.json(toDto(await getLink(code, res.locals.ownerId as string)));
});

linksRouter.get("/:code/stats", async (req, res) => {
  const { code } = parse(codeParam, req.params);
  await getLink(code, res.locals.ownerId as string);
  res.json(await getStats(code));
});

linksRouter.delete("/:code", async (req, res) => {
  const { code } = parse(codeParam, req.params);
  await disable(code, res.locals.ownerId as string);
  res.status(204).end();
});
