import { HttpError } from "../../lib/http-error";
import { GENERATED_SHAPE, nextGeneratedCode } from "../../ids/code-generator";
import { SingleFlight } from "../../cache/single-flight";
import {
  disableLink,
  findLink,
  insertLink,
  type LinkRow,
} from "./links.repository";
import {
  invalidate,
  readCache,
  writeCache,
  type CachedLink,
} from "./link-cache";
import { isBlocked } from "./blocklist";

const RESERVED = new Set([
  "api",
  "health",
  "metrics",
  "admin",
  "login",
  "static",
  "favicon.ico",
]);

export type CreateInput = {
  url: string;
  alias?: string;
  expiresAt?: Date;
  ownerId: string;
};

function isUniqueViolation(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    (e as { code?: string }).code === "23505"
  );
}

async function createLinkRow(input: CreateInput): Promise<LinkRow> {
  if (await isBlocked(input.url)) {
    // Day 4: banned list
    throw new HttpError(
      422,
      "Links to this website are not allowed",
      "URL_BLOCKED",
    );
  }
  const base = {
    longUrl: input.url,
    expiresAt: input.expiresAt ?? null,
    ownerId: input.ownerId,
  }; // Day 4: owner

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

export async function getLink(code: string, ownerId: string): Promise<LinkRow> {
  const row = await findLink(code);
  if (!row || row.owner_id !== ownerId) {
    // Day 4: only your own
    throw new HttpError(404, "Link not found", "NOT_FOUND");
  }
  return row;
}

export async function disable(code: string, ownerId: string): Promise<void> {
  await getLink(code, ownerId); // Day 4: only your own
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
