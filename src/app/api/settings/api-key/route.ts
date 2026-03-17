import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { encrypt } from "@/lib/crypto";
import { z } from "zod";

const saveKeySchema = z.object({
  provider: z.string().default("openrouter"),
  apiKey: z.string().min(10),
});

// POST /api/settings/api-key - 保存 API Key
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = saveKeySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 400 });
  }

  const { provider, apiKey } = parsed.data;

  // 先将旧的同 provider key 设为不活跃
  await prisma.apiKey.updateMany({
    where: { userId: session.user.id, provider },
    data: { isActive: false },
  });

  const created = await prisma.apiKey.create({
    data: {
      userId: session.user.id,
      provider,
      encryptedKey: encrypt(apiKey),
      isActive: true,
    },
  });

  return NextResponse.json({
    success: true,
    id: created.id,
    message: "API Key saved successfully",
  });
}
