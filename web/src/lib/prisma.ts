import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Server-only. Lazy: safe for `next build` without DATABASE_URL. */
export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is not set");
    }
    const adapter = new PrismaPg(url);
    globalForPrisma.prisma = new PrismaClient({ adapter });
  }
  return globalForPrisma.prisma;
}

/**
 * Same client as {@link getPrisma}, but the connection is deferred until a
 * property is read. Auth.js `PrismaAdapter` accepts a client at config time;
 * passing `getPrisma()` there runs during route-module import, and `next build`
 * page-data collection imports `/api/auth/[...nextauth]` with no database.
 */
export function lazyPrismaClient(): PrismaClient {
  return new Proxy({} as PrismaClient, {
    get(_target, prop) {
      const client = getPrisma();
      const value: unknown = Reflect.get(client, prop, client);
      if (typeof value === "function") {
        return (value as (...args: unknown[]) => unknown).bind(client);
      }
      return value;
    },
  });
}
