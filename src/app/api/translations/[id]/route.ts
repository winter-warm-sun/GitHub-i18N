import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

// GET /api/translations/:id - 获取翻译任务详情
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const task = await prisma.translationTask.findFirst({
    where: { id, userId: session.user.id },
    include: {
      translatedFiles: {
        select: {
          id: true,
          sourcePath: true,
          targetPath: true,
          targetLanguage: true,
          status: true,
          errorMessage: true,
        },
      },
    },
  });

  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  return NextResponse.json({
    id: task.id,
    status: task.status,
    type: task.type,
    targetLanguages: task.targetLanguages,
    totalFiles: task.totalFiles,
    completedFiles: task.completedFiles,
    failedFiles: task.failedFiles,
    progress: task.progress,
    errorMessage: task.errorMessage,
    pullRequestUrl: task.pullRequestUrl,
    pullRequestNumber: task.pullRequestNumber,
    startedAt: task.startedAt,
    completedAt: task.completedAt,
    createdAt: task.createdAt,
    translatedFiles: task.translatedFiles,
  });
}
