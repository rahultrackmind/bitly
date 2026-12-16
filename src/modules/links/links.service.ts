import { HttpError } from "../../lib/http-error";
import { GENERATED_SHAPE, nextGeneratedCode } from "../../ids/code-generator";
import {
  disableLink,
  findLink,
  insertLink,
  type LinkRow,
} from "./links.repository";

const RESERVED = new Set([
  "api",
  "health",
  "metrics",
  "admin",
  "login",
  "static",
  "favicon.icon",
]);
const isUniqueViolation = (e: unknown) =>
  (e as { code?: string }).code === "23505";

export async function createLink(input: {
  url: string;
  alias?: string;
  expiresAt?: Date;
}): Promise<LinkRow> {
  const base = { longUrl: input.url, expiresAt: input.expiresAt ?? null };

  if (input.alias) {
    if (RESERVED.has(input.alias.toLocaleLowerCase())) {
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
      if (isUniqueViolation(e)) {
        throw new HttpError(409, "Alias already taken", "ALIAS_TAKEN");
      }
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

export async function resolve(code: string): Promise<string> {
  const link = await findLink(code);
  if (!link) {
    throw new HttpError(404, "Link not found", "NOT_FOUND");
  }
  const expired = link.expires_at !== null && link.expires_at <= new Date();
  if (link.disabled_at || expired) {
    throw new HttpError(410, "This link is no longer available", "GONE");
  }
  return link.long_url;
}

export async function getLink(code: string) {
  const link = await findLink(code);
  if (!link) {
    throw new HttpError(404, "Link not found", "NOT_FOUND");
  }
  return link;
}

export async function disable(code: string) {
  if (!(await disableLink(code)) && !(await findLink(code))) {
    throw new HttpError(404, "Link not found", "NOT_FOUND");
  }
}
