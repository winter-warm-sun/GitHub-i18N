import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { z } from "zod";

const configSchema = z.object({
  baseLanguage: z.string().optional(),
  targetLanguages: z.array(z.string()).min(1).optional(),
  includePaths: z.array(z.string()).nullable().optional(),
  excludePaths: z.array(z.string()).nullable().optional(),
  aiModel: z.string().nullable().optional(),
});

// PUT /api/repos/:id/config - 更新仓库翻译配置
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const repository = await prisma.repository.findFirst({
    where: { id, userId: session.user.id },
  });
  if (!repository) {
    return NextResponse.json({ error: "Repository not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = configSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid config", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const data = parsed.data;

  const jsonNull = Prisma.JsonNull;
  const config = await prisma.repoConfig.upsert({
    where: { repositoryId: id },
    update: {
      ...(data.baseLanguage !== undefined && { baseLanguage: data.baseLanguage }),
      ...(data.targetLanguages !== undefined && { targetLanguages: data.targetLanguages }),
      ...(data.includePaths !== undefined && {
        includePaths: data.includePaths === null ? jsonNull : data.includePaths,
      }),
      ...(data.excludePaths !== undefined && {
        excludePaths: data.excludePaths === null ? jsonNull : data.excludePaths,
      }),
      ...(data.aiModel !== undefined && { aiModel: data.aiModel }),
    },
    create: {
      repositoryId: id,
      baseLanguage: data.baseLanguage ?? "zh-CN",
      targetLanguages: data.targetLanguages ?? [],
      includePaths: data.includePaths ?? undefined,
      excludePaths: data.excludePaths ?? undefined,
      aiModel: data.aiModel ?? null,
    },
  });

  return NextResponse.json({
    success: true,
    config: {
      baseLanguage: config.baseLanguage,
      targetLanguages: config.targetLanguages,
      includePaths: config.includePaths,
      excludePaths: config.excludePaths,
      aiModel: config.aiModel,
    },
  });
}
