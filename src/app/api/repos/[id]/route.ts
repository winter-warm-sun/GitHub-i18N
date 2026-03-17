import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

// GET /api/repos/:id - 获取仓库详情
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const repository = await prisma.repository.findFirst({
    where: { id, userId: session.user.id },
    include: {
      config: true,
      translationTasks: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          status: true,
          type: true,
          targetLanguages: true,
          progress: true,
          totalFiles: true,
          completedFiles: true,
          failedFiles: true,
          pullRequestUrl: true,
          pullRequestNumber: true,
          createdAt: true,
          completedAt: true,
        },
      },
    },
  });

  if (!repository) {
    return NextResponse.json({ error: "Repository not found" }, { status: 404 });
  }

  return NextResponse.json({
    id: repository.id,
    githubRepoId: repository.githubRepoId,
    owner: repository.owner,
    name: repository.name,
    fullName: repository.fullName,
    description: repository.description,
    defaultBranch: repository.defaultBranch,
    isPrivate: repository.isPrivate,
    lastSyncedAt: repository.lastSyncedAt,
    config: repository.config
      ? {
          baseLanguage: repository.config.baseLanguage,
          targetLanguages: repository.config.targetLanguages,
          includePaths: repository.config.includePaths,
          excludePaths: repository.config.excludePaths,
          aiModel: repository.config.aiModel,
        }
      : null,
    translationTasks: repository.translationTasks,
  });
}
