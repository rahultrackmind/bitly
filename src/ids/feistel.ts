import { createHmac } from "node:crypto";

const HALF_BITS = 20;
const HALF = 2 ** HALF_BITS;
const MASK = HALF - 1;
const ROUNDS = 4;
export const DOMAIN = HALF * HALF;

function scramble(key: string, round: number, half: number): number {
  const digest = createHmac("sha256", key).update(`${round}:${half}`).digest();
  return digest.readUInt32BE(0) & MASK;
}

export function permute(n: number, key: string): number {
  if (!Number.isSafeInteger(n) || n < 0 || n >= DOMAIN) {
    throw new RangeError(`is out of range ${n}`);
  }
  let left = Math.floor(n / HALF);
  let right = n % HALF;
  for (let r = 0; r < ROUNDS; r++) {
    const mixed = (left ^ scramble(key, r, right)) & MASK;
    left = right;
    right = mixed;
  }
  return left * HALF + right;
}

export function unpermute(n: number, key: string): number {
  let left = Math.floor(n / HALF);
  let right = n % HALF;
  for (let r = ROUNDS - 1; r >= 0; r--) {
    const original = (right ^ scramble(key, r, left)) & MASK;
    right = left;
    left = original;
  }
  return left * HALF + right;
}
