import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getOctokitForUser, getRepoFileTree } from "@/lib/github/client";

// GET /api/repos/:id/files - 获取仓库文件树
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
  });
  if (!repository) {
    return NextResponse.json({ error: "Repository not found" }, { status: 404 });
  }

  try {
    const octokit = await getOctokitForUser(session.user.id);
    const tree = await getRepoFileTree(
      octokit,
      repository.owner,
      repository.name,
      repository.defaultBranch
    );

    return NextResponse.json({ tree });
  } catch (err) {
    console.error("Get file tree error:", err);
    return NextResponse.json({ error: "Failed to fetch repository files" }, { status: 500 });
  }
}
