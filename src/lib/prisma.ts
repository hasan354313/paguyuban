import { Prisma, PrismaClient } from "@prisma/client";

const schemaSignature = Object.keys(Prisma.InventoryLoanScalarFieldEnum).join(",");

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaSchemaSig: string | undefined;
};

export const prisma =
  globalForPrisma.prisma && globalForPrisma.prismaSchemaSig === schemaSignature
    ? globalForPrisma.prisma
    : new PrismaClient({
        log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
      });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaSchemaSig = schemaSignature;
}
