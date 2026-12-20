import { hostname } from "node:os";

function loadEnvFile(): void {
  const file = process.env.NODE_ENV === "test" ? ".env.test" : ".env";
  try {
    process.loadEnvFile(file);
  } catch {
    console.log(" No file (CI, containers): use real environment variables.");
  }
}

loadEnvFile();
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);

  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: required("DATABASE_URL"),
  serverName: process.env.SERVER_NAME || hostname(),
  trustProxy: Number(process.env.TRUST_PROXY ?? 0),
  directDatabaseUrl:
    process.env.DIRECT_DATABASE_URL || required("DATABASE_URL"),
  replicaDatabaseUrl: process.env.REPLICA_DATABASE_URL || null,
  baseUrl: required("BASE_URL"),
  idSecret: required("ID_SECRET"),
  redisUrl: required("REDIS_URL"),
};
if (env.idSecret.length < 32) {
  throw new Error("ID_SECRET must be at least 32 characters");
}
