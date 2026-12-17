import { pool } from "../db/pool";
import { createApiKey } from "../modules/auth/api-keys";

async function main() {
  const name = process.argv[2] ?? "dev";
  const { id, key } = await createApiKey(name);
  console.log(`Created API key "${name}" (id ${id})`);
  console.log(`Key (shown only once, save it now): ${key}`);
  await pool.end();
}

main();
