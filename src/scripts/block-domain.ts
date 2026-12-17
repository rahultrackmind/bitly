import { redis } from "../cache/redis";
import { pool } from "../db/pool";
import { blockDomain } from "../modules/links/blocklist";

async function main() {
  const [domain, ...reason] = process.argv.slice(2);
  if (!domain)
    throw new Error("Usage: npm run domain:block -- <domain> [reason]");
  const codes = await blockDomain(domain, reason.join(" ") || "manual");
  console.log(`Blocked ${domain}. Disabled ${codes.length} existing link(s).`);
  await pool.end();
  await redis.quit();
}

main();
