import type { Bucket } from "./token-bucket";

export const LIMITS: Record<"redirect" | "api", Bucket> = {
  redirect: { capacity: 100, perSecond: 20 }, // opening links, per internet address
  api: { capacity: 20, perSecond: 1 }, // creating/managing links, per ID card
};
