import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { checkRateLimit, incrementUsage } from "@/lib/ratelimit";
import { translationQueue } from "@/lib/queue";
import { executeTranslation } from "@/lib/translation/engine";
import { z } from "zod";

// 初始化队列处理器（模块加载时执行一次）
translationQueue.setProcessor(executeTranslation);

const createTaskSchema = z.object({
  repositoryId: z.string().min(1),
  targetLanguages: z.array(z.string()).min(1),
  type: z.enum(["FULL", "INCREMENTAL"]).default("FULL"),
});

// POST /api/translations - 创建翻译任务
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { repositoryId, targetLanguages, type } = parsed.data;

  // 检查用户是否有自带的 API Key
  const hasOwnKey = await prisma.apiKey.findFirst({
    where: { userId: session.user.id, provider: "openrouter", isActive: true },
  });

  // 没有自带 Key 时，检查平台限流
  if (!hasOwnKey) {
    const { allowed, count, limit } = await checkRateLimit(session.user.id);
    if (!allowed) {
      return NextResponse.json(
        {
          error: `Daily limit exceeded (${count}/${limit}). Please try again tomorrow or add your own API key.`,
        },
        { status: 429 }
      );
    }
  }

  // 验证仓库归属
  const repository = await prisma.repository.findFirst({
    where: { id: repositoryId, userId: session.user.id },
  });
  if (!repository) {
    return NextResponse.json({ error: "Repository not found" }, { status: 404 });
  }

  // 检查是否有正在运行的任务
  const runningTask = await prisma.translationTask.findFirst({
    where: {
      repositoryId,
      status: { in: ["PENDING", "RUNNING"] },
    },
  });
  if (runningTask) {
    return NextResponse.json(
      { error: "A translation task is already running for this repository" },
      { status: 409 }
    );
  }

  const task = await prisma.translationTask.create({
    data: {
      userId: session.user.id,
      repositoryId,
      targetLanguages,
      type,
    },
  });

  // 使用平台 Key 时记录用量
  if (!hasOwnKey) await incrementUsage(session.user.id);

  await translationQueue.add({
    taskId: task.id,
    userId: session.user.id,
    repositoryId,
    targetLanguages,
  });

  return NextResponse.json({ success: true, taskId: task.id });
}
