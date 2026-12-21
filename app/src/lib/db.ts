import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { env } from "./env";

// Prisma connects with a privileged role, which skips row-level security.
// So the app never queries through `prisma` directly for tenant data. It goes
// through asTenant(), which opens a transaction, drops to Supabase's
// `authenticated` role and sets the JWT claims that auth.uid() reads. Postgres
// then enforces the policies in prisma/migrations on every statement.

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const adapter = new PrismaPg({ connectionString: env().DATABASE_URL });
  return new PrismaClient({ adapter });
}

const prisma = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Run queries as one user. Postgres row-level security limits them to that user's brands. */
export async function asTenant<T>(
  userId: string,
  fn: (tx: Tx) => Promise<T>,
  opts: { timeout?: number } = {},
): Promise<T> {
  if (!UUID.test(userId)) throw new Error("Invalid user id");
  const claims = JSON.stringify({ sub: userId, role: "authenticated" });
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`select set_config('request.jwt.claims', ${claims}, true)`;
      await tx.$executeRawUnsafe("set local role authenticated");
      return fn(tx);
    },
    { timeout: opts.timeout ?? 15_000, maxWait: 10_000 },
  );
}

/**
 * Narrow system access for the scheduler only: it lists which brands are due
 * and who owns them. Everything after that runs through asTenant().
 */
export const system = {
  async brandsForScheduledScan() {
    return prisma.brand.findMany({ select: { id: true, ownerId: true } });
  },
  async ownerOf(brandId: string) {
    const b = await prisma.brand.findUnique({ where: { id: brandId }, select: { ownerId: true } });
    return b?.ownerId ?? null;
  },
};
