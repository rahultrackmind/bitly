import { HttpError } from "../../lib/http-error";
import { GENERATED_SHAPE, nextGeneratedCode } from "../../ids/code-generator";
import {
  disableLink,
  findLink,
  insertLink,
  type LinkRow,
} from "./links.repository";
import { CachedLink, invalidate, readCache, writeCache } from "./link-cache";
import { SingleFlight } from "../../cache/single-flight";

const RESERVED = new Set([
  "api",
  "health",
  "metrics",
  "admin",
  "login",
  "static",
  "favicon.ico",
]);

function isUniqueViolation(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    (e as { code?: string }).code === "23505"
  );
}
export type CreateInput = { url: string; alias?: string; expiresAt?: Date };

export async function createLinkRow(input: CreateInput): Promise<LinkRow> {
  const base = { longUrl: input.url, expiresAt: input.expiresAt ?? null };

  if (input.alias) {
    if (RESERVED.has(input.alias.toLowerCase())) {
      throw new HttpError(400, "This alias is reserved", "ALIAS_RESERVED");
    }
    if (GENERATED_SHAPE.test(input.alias)) {
      throw new HttpError(
        400,
        "Custom aliases cannot be exactly 7 letters and digits. Add a hyphen or use another length.",
        "ALIAS_SHAPE",
      );
    }
    try {
      return await insertLink({ ...base, code: input.alias });
    } catch (e) {
      if (isUniqueViolation(e))
        throw new HttpError(409, "This alias is already taken", "ALIAS_TAKEN");
      throw e;
    }
  }

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await insertLink({ ...base, code: await nextGeneratedCode() });
    } catch (e) {
      if (!isUniqueViolation(e) || attempt === 3) throw e;
      console.warn(
        "Generated code collided: check ID_SECRET has not changed and aliases follow the shape rule",
      );
    }
  }
  throw new Error("unreachable");
}
export async function createLink(input: CreateInput): Promise<LinkRow> {
  const row = await createLinkRow(input);
  await invalidate(row.code).catch(() =>
    console.warn(`could not clear cached "not found" for ${row.code}`),
  );
  return row;
}
export async function resolve(code: string): Promise<string> {
  let link = await readCache(code);
  if (link === undefined) {
    link = await loads.do(code, () => loadFromDb(code));
  }
  if (link === null) throw new HttpError(404, "Link not found", "NOT_FOUND");
  const expired = link.expiresAt !== null && link.expiresAt <= Date.now();
  if (link.disabled || expired)
    throw new HttpError(410, "Link is no longer available", "GONE");
  return link.url;
}

export async function getLink(code: string) {
  const link = await findLink(code);
  if (!link) {
    throw new HttpError(404, "Link not found", "NOT_FOUND");
  }
  return link;
}

export async function disable(code: string): Promise<void> {
  await getLink(code);
  await disableLink(code);
  await invalidate(code);
}
const loads = new SingleFlight<CachedLink>();

async function loadFromDb(code: string): Promise<CachedLink> {
  const row = await findLink(code);
  const value: CachedLink = row
    ? {
        url: row.long_url,
        expiresAt: row.expires_at?.getTime() ?? null,
        disabled: row.disabled_at !== null,
      }
    : null;
  await writeCache(code, value);
  return value;
}
