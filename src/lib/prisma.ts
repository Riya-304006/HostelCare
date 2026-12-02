import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import { createClient, type Client } from "@libsql/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  libsql: Client | undefined;
};

function createPrismaClient(): PrismaClient {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const tursoAuthToken = process.env.TURSO_AUTH_TOKEN?.trim();

  const logLevels: ("warn" | "error")[] =
    process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"];

  // 1. Turso Cloud Mode: Activated when TURSO_DATABASE_URL is provided
  if (tursoUrl) {
    if (!tursoUrl.startsWith("libsql://") && !tursoUrl.startsWith("https://")) {
      console.warn(
        "[HostelCare Database] Warning: TURSO_DATABASE_URL should typically start with 'libsql://' or 'https://'."
      );
    }

    // Reuse existing client in development to prevent duplicate connection instances during hot reloads
    const libsql =
      globalForPrisma.libsql ??
      createClient({
        url: tursoUrl,
        authToken: tursoAuthToken,
      });

    if (process.env.NODE_ENV !== "production") {
      globalForPrisma.libsql = libsql;
    }

    const adapter = new PrismaLibSQL(libsql);

    return new PrismaClient({
      adapter,
      log: logLevels,
    });
  }

  // 2. Local SQLite Mode: Default fallback using DATABASE_URL="file:./dev.db"
  return new PrismaClient({
    log: logLevels,
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
