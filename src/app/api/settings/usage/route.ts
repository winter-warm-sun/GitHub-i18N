import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getUsage } from "@/lib/ratelimit";

// GET /api/settings/usage - 获取用户使用量
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [usage, apiKey] = await Promise.all([
    getUsage(session.user.id),
    prisma.apiKey.findFirst({
      where: { userId: session.user.id, provider: "openrouter", isActive: true },
      select: { id: true, provider: true, createdAt: true },
    }),
  ]);

  return NextResponse.json({
    today: {
      date: usage.date,
      count: usage.count,
      limit: usage.limit,
    },
    hasApiKey: !!apiKey,
    apiKey: apiKey
      ? { id: apiKey.id, provider: apiKey.provider, createdAt: apiKey.createdAt }
      : null,
  });
}
