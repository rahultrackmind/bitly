const file = process.env.NODE_ENV === "test" ? ".env.test" : ".env";
try {
  process.loadEnvFile(file);
} catch {
  console.log(" No file (CI, containers): use real environment variables.");
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  if (env.idSecret.length < 32) {
    throw new Error("ID_SECRET must be at least 32 characters");
  }
  return value;
}

export const env = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: required("DATABASE_URL"),
  baseUrl: required("BASE_URL"),
  idSecret: required("ID_SECRET"),
};
