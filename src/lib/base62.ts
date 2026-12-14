import { randomInt } from "node:crypto";

export const BASE62 =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const CODE_RE = /^[0-9A-Za-z_-]{3,32}$/;

export function randomCode(length = 7): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += BASE62[randomInt(62)];
  }
  return out;
}
