import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getOctokitForUser } from "@/lib/github/client";
import { z } from "zod";

// GET /api/repos - 获取用户仓库列表
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const repos = await prisma.repository.findMany({
    where: { userId: session.user.id },
    include: {
      config: {
        select: {
          baseLanguage: true,
          targetLanguages: true,
          aiModel: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    repos: repos.map((r) => ({
      id: r.id,
      githubRepoId: r.githubRepoId,
      owner: r.owner,
      name: r.name,
      fullName: r.fullName,
      description: r.description,
      defaultBranch: r.defaultBranch,
      isPrivate: r.isPrivate,
      lastSyncedAt: r.lastSyncedAt,
      config: r.config
        ? {
            baseLanguage: r.config.baseLanguage,
            targetLanguages: r.config.targetLanguages,
            aiModel: r.config.aiModel,
          }
        : null,
    })),
  });
}

const importSchema = z.object({
  repoUrl: z.string().url(),
});

// POST /api/repos - 导入仓库
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = importSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request: repoUrl is required (e.g. https://github.com/owner/repo)" },
      { status: 400 }
    );
  }

  const { repoUrl } = parsed.data;

  // 解析 owner/name
  let owner: string, name: string;
  try {
    const url = new URL(repoUrl);
    if (url.hostname !== "github.com") {
      return NextResponse.json({ error: "Only GitHub repositories are supported" }, { status: 400 });
    }
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length < 2) throw new Error("Invalid URL");
    [owner, name] = parts;
  } catch {
    return NextResponse.json({ error: "Invalid GitHub URL" }, { status: 400 });
  }

  // 用 GitHub API 验证仓库是否存在且可访问
  let repoData: Awaited<ReturnType<Awaited<ReturnType<typeof getOctokitForUser>>["rest"]["repos"]["get"]>>["data"];
  try {
    const octokit = await getOctokitForUser(session.user.id);
    const { data } = await octokit.rest.repos.get({ owner, repo: name });
    repoData = data;
  } catch {
    return NextResponse.json(
      { error: "Repository not found or you don't have access" },
      { status: 404 }
    );
  }

  // 检查是否已导入
  const existing = await prisma.repository.findUnique({
    where: { githubRepoId: repoData.id },
  });
  if (existing) {
    return NextResponse.json(
      { error: "Repository already imported" },
      { status: 409 }
    );
  }

  const repository = await prisma.repository.create({
    data: {
      userId: session.user.id,
      githubRepoId: repoData.id,
      owner: repoData.owner.login,
      name: repoData.name,
      fullName: repoData.full_name,
      description: repoData.description ?? null,
      defaultBranch: repoData.default_branch,
      isPrivate: repoData.private,
    },
  });

  return NextResponse.json({
    success: true,
    repository: {
      id: repository.id,
      fullName: repository.fullName,
      owner: repository.owner,
      name: repository.name,
    },
  });
}
