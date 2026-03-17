"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { SUPPORTED_LANGUAGES, AI_MODELS } from "@/lib/constants";
import type {
  Repository,
  FileTreeNode,
  TranslationTask,
} from "@/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import {
  ArrowLeft,
  GitBranch,
  Languages,
  Settings,
  Play,
  FileText,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Globe,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  ExternalLink,
  RefreshCw,
} from "lucide-react";

function statusBadge(status: string) {
  const map: Record<string, { label: string; className: string }> = {
    PENDING: { label: "等待中", className: "bg-yellow-50 text-yellow-700 border-yellow-200" },
    RUNNING: { label: "运行中", className: "bg-blue-50 text-blue-700 border-blue-200" },
    COMPLETED: { label: "已完成", className: "bg-green-50 text-green-700 border-green-200" },
    FAILED: { label: "失败", className: "bg-red-50 text-red-700 border-red-200" },
    CANCELLED: { label: "已取消", className: "bg-gray-50 text-gray-700 border-gray-200" },
  };
  const s = map[status] || { label: status, className: "" };
  return <Badge variant="outline" className={s.className}>{s.label}</Badge>;
}

function statusIcon(status: string) {
  switch (status) {
    case "COMPLETED": return <CheckCircle2 className="h-4 w-4 text-green-600" />;
    case "RUNNING": return <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />;
    case "FAILED": return <XCircle className="h-4 w-4 text-red-600" />;
    default: return <Clock className="h-4 w-4 text-yellow-600" />;
  }
}

interface FileTreeProps {
  nodes: FileTreeNode[];
  selectedPaths: string[];
  onToggle: (path: string) => void;
  level?: number;
}

function FileTree({ nodes, selectedPaths, onToggle, level = 0 }: FileTreeProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  return (
    <div className="space-y-0.5">
      {nodes.map((node) => (
        <div key={node.path}>
          <div
            className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/50 transition-colors duration-150"
            style={{ paddingLeft: `${level * 20 + 8}px` }}
          >
            {node.type === "dir" ? (
              <button
                type="button"
                className="cursor-pointer p-0.5"
                onClick={() =>
                  setExpanded((prev) => ({
                    ...prev,
                    [node.path]: !prev[node.path],
                  }))
                }
              >
                {expanded[node.path] ? (
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </button>
            ) : (
              <span className="w-[18px]" />
            )}
            {node.type === "dir" ? (
              <FolderOpen className="h-4 w-4 text-primary/70" />
            ) : (
              <FileText
                className={`h-4 w-4 ${
                  node.isMarkdown ? "text-primary" : "text-muted-foreground"
                }`}
              />
            )}
            <Checkbox
              id={node.path}
              checked={selectedPaths.includes(node.path)}
              onCheckedChange={() => onToggle(node.path)}
              className="cursor-pointer"
            />
            <Label
              htmlFor={node.path}
              className="cursor-pointer text-sm font-normal"
            >
              {node.name}
            </Label>
            {node.isMarkdown && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                MD
              </Badge>
            )}
          </div>
          {node.type === "dir" && expanded[node.path] && node.children && (
            <FileTree
              nodes={node.children}
              selectedPaths={selectedPaths}
              onToggle={onToggle}
              level={level + 1}
            />
          )}
        </div>
      ))}
    </div>
  );
}

export default function RepoDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();

  const [repo, setRepo] = useState<Repository | null>(null);
  const [loading, setLoading] = useState(true);
  const [fileTree, setFileTree] = useState<FileTreeNode[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);

  const [baseLanguage, setBaseLanguage] = useState("zh-CN");
  const [targetLanguages, setTargetLanguages] = useState<string[]>([]);
  const [aiModel, setAiModel] = useState("anthropic/claude-3.5-sonnet");
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);

  const [savingConfig, setSavingConfig] = useState(false);
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    if (!user) return;
    loadRepo();
  }, [user, id]);

  const loadRepo = async () => {
    try {
      const data = await api.repos.get(id);
      setRepo(data);
      if (data.config) {
        setBaseLanguage(data.config.baseLanguage || "zh-CN");
        setTargetLanguages(data.config.targetLanguages || []);
        if (data.config.aiModel) setAiModel(data.config.aiModel);
        if (data.config.includePaths) setSelectedPaths(data.config.includePaths);
      }
    } catch {
      toast.error("加载仓库信息失败");
    } finally {
      setLoading(false);
    }
  };

  const loadFiles = async () => {
    setLoadingFiles(true);
    try {
      const data = await api.repos.getFiles(id);
      setFileTree(data.tree);
    } catch {
      toast.error("加载文件列表失败");
    } finally {
      setLoadingFiles(false);
    }
  };

  const toggleLanguage = (code: string) => {
    setTargetLanguages((prev) =>
      prev.includes(code) ? prev.filter((l) => l !== code) : [...prev, code]
    );
  };

  const togglePath = (path: string) => {
    setSelectedPaths((prev) =>
      prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
    );
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    try {
      await api.repos.updateConfig(id, {
        baseLanguage,
        targetLanguages,
        includePaths: selectedPaths.length > 0 ? selectedPaths : undefined,
        aiModel,
      });
      toast.success("配置已保存");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSavingConfig(false);
    }
  };

  const handleStartTranslation = async (type: "FULL" | "INCREMENTAL") => {
    if (targetLanguages.length === 0) {
      toast.error("请至少选择一种目标语言");
      return;
    }
    setTranslating(true);
    try {
      const result = await api.translations.create({
        repositoryId: id,
        targetLanguages,
        type,
      });
      toast.success("翻译任务已创建");
      router.push(`/task/${result.taskId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "创建翻译任务失败");
    } finally {
      setTranslating(false);
    }
  };

  if (!user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <Globe className="mx-auto h-16 w-16 text-primary/30" />
          <h2 className="mt-4 text-2xl font-bold text-foreground">请先登录</h2>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="mb-6 h-8 w-64" />
        <div className="space-y-6">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!repo) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <XCircle className="mx-auto h-16 w-16 text-destructive/30" />
          <h2 className="mt-4 text-2xl font-bold text-foreground">仓库未找到</h2>
          <Link href="/dashboard">
            <Button variant="outline" className="mt-4 cursor-pointer">
              返回仪表盘
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Back + Header */}
      <div className="mb-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          返回仪表盘
        </Link>
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <GitBranch className="h-5 w-5 text-primary" />
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {repo.fullName}
              </h1>
            </div>
            {repo.description && (
              <p className="mt-1 text-muted-foreground">{repo.description}</p>
            )}
          </div>
          <Badge variant="outline" className="text-xs">
            {repo.defaultBranch}
          </Badge>
        </div>
      </div>

      <Tabs defaultValue="config" className="space-y-6">
        <TabsList>
          <TabsTrigger value="config" className="cursor-pointer gap-2">
            <Settings className="h-4 w-4" />
            翻译配置
          </TabsTrigger>
          <TabsTrigger value="files" className="cursor-pointer gap-2" onClick={loadFiles}>
            <FileText className="h-4 w-4" />
            文件选择
          </TabsTrigger>
          <TabsTrigger value="history" className="cursor-pointer gap-2">
            <Clock className="h-4 w-4" />
            翻译历史
          </TabsTrigger>
        </TabsList>

        {/* Config Tab */}
        <TabsContent value="config" className="space-y-6">
          {/* Base language */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">基准语言</CardTitle>
              <CardDescription>选择仓库文档的原始语言</CardDescription>
            </CardHeader>
            <CardContent>
              <Select value={baseLanguage} onValueChange={(v) => v && setBaseLanguage(v)}>
                <SelectTrigger className="max-w-xs cursor-pointer">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <SelectItem
                      key={lang.code}
                      value={lang.code}
                      className="cursor-pointer"
                    >
                      {lang.name} ({lang.nativeName})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* Target languages */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Languages className="h-5 w-5 text-primary" />
                <CardTitle className="text-base">目标语言</CardTitle>
              </div>
              <CardDescription>
                选择要翻译的目标语言（已选 {targetLanguages.length} 种）
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {SUPPORTED_LANGUAGES.filter((l) => l.code !== baseLanguage).map(
                  (lang) => {
                    const selected = targetLanguages.includes(lang.code);
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => toggleLanguage(lang.code)}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm transition-all duration-150 cursor-pointer ${
                          selected
                            ? "border-primary bg-primary/5 text-foreground"
                            : "border-border bg-card text-muted-foreground hover:border-primary/30"
                        }`}
                      >
                        <Checkbox
                          checked={selected}
                          className="pointer-events-none"
                        />
                        <div>
                          <div className="font-medium">{lang.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {lang.nativeName}
                          </div>
                        </div>
                      </button>
                    );
                  }
                )}
              </div>
            </CardContent>
          </Card>

          {/* AI Model */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">AI 翻译模型</CardTitle>
              <CardDescription>
                选择用于翻译的 AI 模型（通过 OpenRouter 接入）
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Select value={aiModel} onValueChange={(v) => v && setAiModel(v)}>
                <SelectTrigger className="max-w-md cursor-pointer">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AI_MODELS.map((model) => (
                    <SelectItem
                      key={model.id}
                      value={model.id}
                      className="cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span>{model.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {model.provider}
                        </span>
                        {model.recommended && (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                            推荐
                          </Badge>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              onClick={handleSaveConfig}
              disabled={savingConfig}
              variant="outline"
              className="cursor-pointer gap-2"
            >
              {savingConfig ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Settings className="h-4 w-4" />
              )}
              保存配置
            </Button>
            <Button
              onClick={() => handleStartTranslation("FULL")}
              disabled={translating || targetLanguages.length === 0}
              className="cursor-pointer gap-2"
            >
              {translating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              全量翻译
            </Button>
            <Button
              onClick={() => handleStartTranslation("INCREMENTAL")}
              disabled={translating || targetLanguages.length === 0}
              variant="secondary"
              className="cursor-pointer gap-2"
            >
              {translating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              增量翻译
            </Button>
          </div>
        </TabsContent>

        {/* Files Tab */}
        <TabsContent value="files">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">翻译范围选择</CardTitle>
              <CardDescription>
                选择需要翻译的文件和目录，仅翻译 Markdown 文件
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loadingFiles ? (
                <div className="space-y-2">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-8" />
                  ))}
                </div>
              ) : fileTree.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  <FileText className="mx-auto h-12 w-12 text-muted-foreground/30" />
                  <p className="mt-4">点击"文件选择"标签加载文件列表</p>
                </div>
              ) : (
                <ScrollArea className="h-[400px]">
                  <FileTree
                    nodes={fileTree}
                    selectedPaths={selectedPaths}
                    onToggle={togglePath}
                  />
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">翻译任务历史</CardTitle>
              <CardDescription>查看历史翻译任务和状态</CardDescription>
            </CardHeader>
            <CardContent>
              {repo.translationTasks && repo.translationTasks.length > 0 ? (
                <div className="space-y-3">
                  {repo.translationTasks.map((task: TranslationTask) => (
                    <Link
                      key={task.id}
                      href={`/task/${task.id}`}
                      className="block"
                    >
                      <div className="flex items-center justify-between rounded-lg border border-border p-4 transition-all duration-150 hover:border-primary/30 hover:shadow-sm cursor-pointer">
                        <div className="flex items-center gap-3">
                          {statusIcon(task.status)}
                          <div>
                            <div className="flex items-center gap-2">
                              {statusBadge(task.status)}
                              <span className="text-xs text-muted-foreground">
                                {task.type === "FULL" ? "全量翻译" : "增量翻译"}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap gap-1">
                              {(task.targetLanguages as string[]).map(
                                (lang: string) => (
                                  <Badge
                                    key={lang}
                                    variant="outline"
                                    className="text-[10px] px-1.5 py-0"
                                  >
                                    {lang}
                                  </Badge>
                                )
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          {task.pullRequestUrl && (
                            <a
                              href={task.pullRequestUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-primary hover:underline text-xs flex items-center gap-1"
                            >
                              PR <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          <span className="text-xs text-muted-foreground">
                            {new Date(task.createdAt).toLocaleDateString("zh-CN")}
                          </span>
                          <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-muted-foreground">
                  <Clock className="mx-auto h-12 w-12 text-muted-foreground/30" />
                  <p className="mt-4">暂无翻译任务</p>
                  <p className="text-sm">配置翻译后开始第一次翻译</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
