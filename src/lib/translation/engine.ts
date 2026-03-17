import { prisma } from "../db";
import { getOctokitForUser, getRepoFileTree, getFileContent, createOrUpdateFile, createBranch, createPullRequest } from "../github/client";
import { translateMarkdown, resolveApiKey } from "../openrouter/client";
import { insertLanguageLinks } from "./readme-updater";
import { TranslationStatus, FileStatus } from "@prisma/client";
import type { TranslationJobData } from "../queue";

// minimatch-like 路径匹配（简化版，支持 ** 和 * 通配符）
function matchesPattern(filePath: string, pattern: string): boolean {
  const regexStr = pattern
    .replace(/\./g, "\\.")
    .replace(/\*\*/g, "__DOUBLE__")
    .replace(/\*/g, "[^/]*")
    .replace(/__DOUBLE__/g, ".*");
  return new RegExp(`^${regexStr}$`).test(filePath);
}

function shouldIncludeFile(
  filePath: string,
  includePaths: string[] | null,
  excludePaths: string[] | null
): boolean {
  // 排除规则优先
  if (excludePaths?.some((p) => matchesPattern(filePath, p))) return false;
  // 有包含规则时，只翻译匹配的文件
  if (includePaths && includePaths.length > 0) {
    return includePaths.some((p) => matchesPattern(filePath, p));
  }
  return true;
}

export async function executeTranslation(job: TranslationJobData): Promise<void> {
  const { taskId, userId, repositoryId, targetLanguages } = job;

  await prisma.translationTask.update({
    where: { id: taskId },
    data: { status: TranslationStatus.RUNNING, startedAt: new Date() },
  });

  try {
    const repository = await prisma.repository.findUnique({
      where: { id: repositoryId },
      include: { config: true },
    });
    if (!repository) throw new Error("Repository not found");

    const config = repository.config;
    const baseLanguage = config?.baseLanguage ?? "zh-CN";
    const preferredModel = config?.aiModel ?? undefined;
    const includePaths = config?.includePaths ? (config.includePaths as string[]) : null;
    const excludePaths = config?.excludePaths ? (config.excludePaths as string[]) : null;

    const apiKey = await resolveApiKey(userId);
    const octokit = await getOctokitForUser(userId);

    // 获取所有 Markdown 文件
    const fileTree = await getRepoFileTree(
      octokit,
      repository.owner,
      repository.name,
      repository.defaultBranch
    );

    const allMarkdownFiles = flattenMarkdownFiles(fileTree);

    const filesToTranslate = allMarkdownFiles.filter((f) =>
      shouldIncludeFile(f, includePaths, excludePaths)
    );

    const totalFiles = filesToTranslate.length * targetLanguages.length;

    await prisma.translationTask.update({
      where: { id: taskId },
      data: { totalFiles },
    });

    // 创建翻译分支
    const branchName = `github-global/translations-${Date.now()}`;
    await createBranch(
      octokit,
      repository.owner,
      repository.name,
      branchName,
      repository.defaultBranch
    );

    let completedFiles = 0;
    let failedFiles = 0;

    for (const filePath of filesToTranslate) {
      let sourceContent: string;
      try {
        const result = await getFileContent(
          octokit,
          repository.owner,
          repository.name,
          filePath
        );
        sourceContent = result.content;
      } catch {
        // 源文件读取失败，跳过整个文件
        failedFiles += targetLanguages.length;
        await updateProgress(taskId, completedFiles, failedFiles, totalFiles);
        continue;
      }

      for (const targetLang of targetLanguages) {
        const targetPath = `translations/${targetLang}/${filePath}`;

        const translatedFileRecord = await prisma.translatedFile.create({
          data: {
            translationTaskId: taskId,
            sourcePath: filePath,
            targetPath,
            targetLanguage: targetLang,
            status: FileStatus.TRANSLATING,
          },
        });

        try {
          const translated = await translateMarkdown(
            sourceContent,
            baseLanguage,
            targetLang,
            apiKey,
            preferredModel
          );

          // 检查目标文件是否已存在（需要提供 sha）
          let existingSha: string | undefined;
          try {
            const existing = await getFileContent(
              octokit,
              repository.owner,
              repository.name,
              targetPath,
              branchName
            );
            existingSha = existing.sha;
          } catch {
            // 文件不存在，不需要 sha
          }

          await createOrUpdateFile(
            octokit,
            repository.owner,
            repository.name,
            targetPath,
            translated,
            `[GitHub Global] Translate ${filePath} to ${targetLang}`,
            branchName,
            existingSha
          );

          await prisma.translatedFile.update({
            where: { id: translatedFileRecord.id },
            data: { status: FileStatus.COMPLETED },
          });

          completedFiles++;
        } catch (err) {
          await prisma.translatedFile.update({
            where: { id: translatedFileRecord.id },
            data: {
              status: FileStatus.FAILED,
              errorMessage: (err as Error).message,
            },
          });
          failedFiles++;
        }

        await updateProgress(taskId, completedFiles, failedFiles, totalFiles);
      }
    }

    // 更新 README 多语言链接
    try {
      await updateReadmeLinks(
        octokit,
        repository.owner,
        repository.name,
        targetLanguages,
        branchName
      );
    } catch {
      // README 更新失败不影响主流程
    }

    // 创建 PR
    const pr = await createPullRequest(
      octokit,
      repository.owner,
      repository.name,
      `[GitHub Global] Add translations for ${targetLanguages.join(", ")}`,
      buildPRBody(targetLanguages, completedFiles, failedFiles),
      branchName,
      repository.defaultBranch
    );

    await prisma.translationTask.update({
      where: { id: taskId },
      data: {
        status: TranslationStatus.COMPLETED,
        completedAt: new Date(),
        pullRequestUrl: pr.html_url,
        pullRequestNumber: pr.number,
      },
    });
  } catch (err) {
    await prisma.translationTask.update({
      where: { id: taskId },
      data: {
        status: TranslationStatus.FAILED,
        completedAt: new Date(),
        errorMessage: (err as Error).message,
      },
    });
    throw err;
  }
}

async function updateProgress(
  taskId: string,
  completedFiles: number,
  failedFiles: number,
  totalFiles: number
): Promise<void> {
  const progress = totalFiles > 0 ? ((completedFiles + failedFiles) / totalFiles) * 100 : 0;
  await prisma.translationTask.update({
    where: { id: taskId },
    data: { completedFiles, failedFiles, progress },
  });
}

async function updateReadmeLinks(
  octokit: Parameters<typeof getFileContent>[0],
  owner: string,
  repo: string,
  targetLanguages: string[],
  branch: string
): Promise<void> {
  let readmeSha: string | undefined;
  let originalContent: string;

  try {
    const result = await getFileContent(octokit, owner, repo, "README.md", branch);
    originalContent = result.content;
    readmeSha = result.sha;
  } catch {
    return;
  }

  const updatedContent = insertLanguageLinks(originalContent, targetLanguages);

  if (updatedContent !== originalContent) {
    await createOrUpdateFile(
      octokit,
      owner,
      repo,
      "README.md",
      updatedContent,
      "[GitHub Global] Update README with translation links",
      branch,
      readmeSha
    );
  }
}

function flattenMarkdownFiles(
  nodes: Array<{ path: string; type: string; isMarkdown?: boolean; children?: typeof nodes }>
): string[] {
  const result: string[] = [];
  for (const node of nodes) {
    if (node.type === "file" && node.isMarkdown) {
      result.push(node.path);
    } else if (node.type === "dir" && node.children) {
      result.push(...flattenMarkdownFiles(node.children));
    }
  }
  return result;
}

function buildPRBody(languages: string[], completed: number, failed: number): string {
  return `## 🌐 GitHub Global - Translation PR

This PR was automatically created by [GitHub Global](https://github.com/github-global).

### Translation Summary
- **Target languages**: ${languages.join(", ")}
- **Completed files**: ${completed}
- **Failed files**: ${failed}

### File Structure
Translated files are located in the \`translations/\` directory:
\`\`\`
translations/
${languages.map((l) => `├── ${l}/`).join("\n")}
\`\`\`

Please review the translations before merging.`;
}
