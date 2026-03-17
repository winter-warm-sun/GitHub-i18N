import { App } from "@octokit/app";
import type { Octokit } from "@octokit/rest";
import { prisma } from "../db";
import { decrypt } from "../crypto";

let app: App | null = null;

/** Octokit 实例类型（与 @octokit/rest 兼容，供 getRepoFileTree 等使用） */
export type OctokitInstance = Octokit;

function getApp(): App {
  if (!app) {
    const privateKey = process.env.GITHUB_APP_PRIVATE_KEY;
    const appId = process.env.GITHUB_APP_ID;
    if (!privateKey || !appId) {
      throw new Error("GITHUB_APP_PRIVATE_KEY or GITHUB_APP_ID is not set");
    }
    // 私钥可能是带换行符的，需要处理
    const formattedKey = privateKey.replace(/\\n/g, "\n");
    app = new App({
      appId,
      privateKey: formattedKey,
    });
  }
  return app;
}

/**
 * 根据用户 ID 获取 Octokit 实例
 * 优先使用用户的 OAuth Token（MVP 阶段）
 */
export async function getOctokitForUser(userId: string): Promise<OctokitInstance> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { accessToken: true },
  });

  if (!user) throw new Error("User not found");

  // 使用用户的 OAuth Token
  const accessToken = decrypt(user.accessToken);
  return new (await import("@octokit/rest")).Octokit({ auth: accessToken }) as OctokitInstance;
}

/**
 * 根据 installationId 获取 Octokit 实例
 */
export async function getOctokitForInstallation(installationId: number) {
  const githubApp = getApp();
  return githubApp.getInstallationOctokit(installationId);
}

export interface FileTreeNode {
  name: string;
  path: string;
  type: "file" | "dir";
  isMarkdown?: boolean;
  children?: FileTreeNode[];
}

/**
 * 获取仓库文件树（使用 git.getTree 递归获取，一次 API 调用）
 */
export async function getRepoFileTree(
  octokit: OctokitInstance,
  owner: string,
  repo: string,
  branch: string
): Promise<FileTreeNode[]> {
  const { data: refData } = await octokit.rest.git.getRef({
    owner,
    repo,
    ref: `heads/${branch}`,
  });
  const treeSha = refData.object.sha;

  const { data: treeData } = await octokit.rest.git.getTree({
    owner,
    repo,
    tree_sha: treeSha,
    recursive: "1",
  });

  // 过滤掉不需要的目录
  const SKIP_DIRS = new Set([
    "node_modules",
    ".git",
    "dist",
    "build",
    ".next",
    "vendor",
    "__pycache__",
    "translations",
  ]);

  const validItems = (treeData.tree ?? []).filter((item) => {
    if (!item.path) return false;
    const parts = item.path.split("/");
    return !parts.some((p) => SKIP_DIRS.has(p));
  });

  return buildTree(validItems);
}

function buildTree(
  items: Array<{ path?: string; type?: string }>
): FileTreeNode[] {
  const root: FileTreeNode[] = [];
  const dirMap = new Map<string, FileTreeNode>();

  // 先创建所有目录节点
  for (const item of items) {
    if (!item.path || item.type !== "tree") continue;
    const parts = item.path.split("/");
    const name = parts[parts.length - 1];
    const node: FileTreeNode = { name, path: item.path, type: "dir", children: [] };
    dirMap.set(item.path, node);
  }

  // 再处理文件和目录的归属
  for (const item of items) {
    if (!item.path) continue;

    const parts = item.path.split("/");
    const name = parts[parts.length - 1];
    const parentPath = parts.slice(0, -1).join("/");

    let node: FileTreeNode;

    if (item.type === "tree") {
      node = dirMap.get(item.path)!;
    } else {
      node = {
        name,
        path: item.path,
        type: "file",
        isMarkdown: name.endsWith(".md") || name.endsWith(".mdx"),
      };
    }

    if (parentPath === "") {
      root.push(node);
    } else {
      const parent = dirMap.get(parentPath);
      if (parent?.children) parent.children.push(node);
    }
  }

  return sortTree(root);
}

function sortTree(nodes: FileTreeNode[]): FileTreeNode[] {
  return nodes
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
      return a.name.localeCompare(b.name);
    })
    .map((n) =>
      n.children ? { ...n, children: sortTree(n.children) } : n
    );
}

/**
 * 获取文件内容（base64 解码）
 */
export async function getFileContent(
  octokit: OctokitInstance,
  owner: string,
  repo: string,
  path: string,
  ref?: string
): Promise<{ content: string; sha: string }> {
  const { data } = await octokit.rest.repos.getContent({
    owner,
    repo,
    path,
    ...(ref ? { ref } : {}),
  });

  if (Array.isArray(data) || data.type !== "file") {
    throw new Error(`${path} is not a file`);
  }

  return {
    content: Buffer.from(data.content, "base64").toString("utf-8"),
    sha: data.sha,
  };
}

/**
 * 创建或更新仓库文件
 */
export async function createOrUpdateFile(
  octokit: OctokitInstance,
  owner: string,
  repo: string,
  path: string,
  content: string,
  message: string,
  branch: string,
  sha?: string
): Promise<void> {
  await octokit.rest.repos.createOrUpdateFileContents({
    owner,
    repo,
    path,
    message,
    content: Buffer.from(content).toString("base64"),
    branch,
    ...(sha ? { sha } : {}),
  });
}

/**
 * 创建分支
 */
export async function createBranch(
  octokit: OctokitInstance,
  owner: string,
  repo: string,
  branchName: string,
  baseBranch: string
): Promise<void> {
  const { data: refData } = await octokit.rest.git.getRef({
    owner,
    repo,
    ref: `heads/${baseBranch}`,
  });

  await octokit.rest.git.createRef({
    owner,
    repo,
    ref: `refs/heads/${branchName}`,
    sha: refData.object.sha,
  });
}

/**
 * 创建 Pull Request
 */
export async function createPullRequest(
  octokit: OctokitInstance,
  owner: string,
  repo: string,
  title: string,
  body: string,
  head: string,
  base: string
): Promise<{ html_url: string; number: number }> {
  const { data } = await octokit.rest.pulls.create({
    owner,
    repo,
    title,
    body,
    head,
    base,
  });

  return { html_url: data.html_url, number: data.number };
}

/**
 * 获取 commits 之间的变更文件列表（用于增量翻译）
 */
export async function getChangedFiles(
  octokit: OctokitInstance,
  owner: string,
  repo: string,
  base: string,
  head: string
): Promise<string[]> {
  const { data } = await octokit.rest.repos.compareCommitsWithBasehead({
    owner,
    repo,
    basehead: `${base}...${head}`,
  });

  return (data.files ?? [])
    .filter((f) => f.filename.endsWith(".md") || f.filename.endsWith(".mdx"))
    .map((f) => f.filename);
}

/**
 * 处理 GitHub App Webhook 事件，安装/更新 App
 */
export async function handleInstallationEvent(
  action: string,
  installation: { id: number; account: { login: string } }
): Promise<void> {
  if (action === "created" || action === "activated") {
    console.log(`App installed for account: ${installation.account.login}, installationId: ${installation.id}`);
    // 后续可以在这里关联用户和 installationId
  } else if (action === "deleted" || action === "deactivated") {
    console.log(`App uninstalled for account: ${installation.account.login}, installationId: ${installation.id}`);
  }
}
