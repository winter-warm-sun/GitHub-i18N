import { prisma } from "./db";

const FREE_USER_DAILY_LIMIT = 10;

function today(): string {
  return new Date().toISOString().split("T")[0];
}

export async function checkRateLimit(userId: string): Promise<{ allowed: boolean; count: number; limit: number }> {
  const usage = await prisma.userUsage.findUnique({
    where: { userId_date: { userId, date: today() } },
  });

  const count = usage?.count ?? 0;
  return {
    allowed: count < FREE_USER_DAILY_LIMIT,
    count,
    limit: FREE_USER_DAILY_LIMIT,
  };
}

export async function incrementUsage(userId: string): Promise<void> {
  await prisma.userUsage.upsert({
    where: { userId_date: { userId, date: today() } },
    update: { count: { increment: 1 } },
    create: { userId, date: today(), count: 1 },
  });
}

export async function getUsage(userId: string): Promise<{ date: string; count: number; limit: number }> {
  const usage = await prisma.userUsage.findUnique({
    where: { userId_date: { userId, date: today() } },
  });

  return {
    date: today(),
    count: usage?.count ?? 0,
    limit: FREE_USER_DAILY_LIMIT,
  };
}
