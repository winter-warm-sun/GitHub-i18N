"use client";

import { useState, useEffect, useRef, use } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import type { TranslationTask, TranslatedFile, ProgressEvent } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  FileText,
  ExternalLink,
  Globe,
  Languages,
} from "lucide-react";

function fileStatusIcon(status: string) {
  switch (status) {
    case "COMPLETED":
      return <CheckCircle2 className="h-4 w-4 text-green-600" />;
    case "TRANSLATING":
      return <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />;
    case "FAILED":
      return <XCircle className="h-4 w-4 text-red-600" />;
    case "SKIPPED":
      return <Clock className="h-4 w-4 text-gray-400" />;
    default:
      return <Clock className="h-4 w-4 text-yellow-600" />;
  }
}

function fileStatusLabel(status: string) {
  const map: Record<string, string> = {
    PENDING: "等待中",
    TRANSLATING: "翻译中",
    COMPLETED: "已完成",
    FAILED: "失败",
    SKIPPED: "已跳过",
  };
  return map[status] || status;
}

function taskStatusConfig(status: string) {
  const map: Record<
    string,
    { label: string; className: string; bgClass: string }
  > = {
    PENDING: {
      label: "等待中",
      className: "bg-yellow-50 text-yellow-700 border-yellow-200",
      bgClass: "bg-yellow-50",
    },
    RUNNING: {
      label: "翻译中",
      className: "bg-blue-50 text-blue-700 border-blue-200",
      bgClass: "bg-blue-50",
    },
    COMPLETED: {
      label: "已完成",
      className: "bg-green-50 text-green-700 border-green-200",
      bgClass: "bg-green-50",
    },
    FAILED: {
      label: "失败",
      className: "bg-red-50 text-red-700 border-red-200",
      bgClass: "bg-red-50",
    },
    CANCELLED: {
      label: "已取消",
      className: "bg-gray-50 text-gray-700 border-gray-200",
      bgClass: "bg-gray-50",
    },
  };
  return (
    map[status] || { label: status, className: "", bgClass: "bg-muted" }
  );
}

export default function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user } = useAuth();

  const [task, setTask] = useState<TranslationTask | null>(null);
  const [loading, setLoading] = useState(true);
  const [files, setFiles] = useState<TranslatedFile[]>([]);
  const [progress, setProgress] = useState(0);
  const [liveStatus, setLiveStatus] = useState<string>("");
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!user) return;
    loadTask();
    return () => {
      eventSourceRef.current?.close();
    };
  }, [user, id]);

  const loadTask = async () => {
    try {
      const data = await api.translations.get(id);
      setTask(data);
      setProgress(data.progress);
      setLiveStatus(data.status);
      if (data.translatedFiles) {
        setFiles(data.translatedFiles);
      }

      if (data.status === "PENDING" || data.status === "RUNNING") {
        subscribeToProgress();
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const subscribeToProgress = () => {
    eventSourceRef.current?.close();
    const es = api.translations.subscribeProgress(
      id,
      (data) => {
        const event = data as ProgressEvent;
        setProgress(event.progress);
        setLiveStatus(event.status);
        if (event.files) {
          setFiles(event.files);
        }
        setTask((prev) =>
          prev
            ? {
                ...prev,
                status: event.status,
                progress: event.progress,
                completedFiles: event.completedFiles,
                totalFiles: event.totalFiles,
                failedFiles: event.failedFiles,
                pullRequestUrl: event.pullRequestUrl || prev.pullRequestUrl,
              }
            : prev
        );

        if (["COMPLETED", "FAILED", "CANCELLED"].includes(event.status)) {
          es.close();
        }
      },
      () => {
        es.close();
      }
    );
    eventSourceRef.current = es;
  };

  const currentStatus = liveStatus || task?.status || "PENDING";
  const sc = taskStatusConfig(currentStatus);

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
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <Skeleton className="mb-6 h-8 w-64" />
        <div className="space-y-6">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <XCircle className="mx-auto h-16 w-16 text-destructive/30" />
          <h2 className="mt-4 text-2xl font-bold text-foreground">
            任务未找到
          </h2>
          <Link href="/dashboard">
            <Button variant="outline" className="mt-4 cursor-pointer">
              返回仪表盘
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const completedCount = task.completedFiles;
  const failedCount = task.failedFiles;
  const totalCount = task.totalFiles;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Back */}
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer mb-6"
      >
        <ArrowLeft className="h-4 w-4" />
        返回仪表盘
      </Link>

      {/* Header */}
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            翻译任务详情
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            任务 ID: {task.id}
          </p>
        </div>
        <Badge variant="outline" className={sc.className}>
          {currentStatus === "RUNNING" && (
            <Loader2 className="mr-1 h-3 w-3 animate-spin" />
          )}
          {sc.label}
        </Badge>
      </div>

      <div className="space-y-6">
        {/* Progress Card */}
        <Card className={sc.bgClass}>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">翻译进度</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {completedCount} / {totalCount} 文件完成
                {failedCount > 0 && (
                  <span className="text-destructive ml-2">
                    ({failedCount} 失败)
                  </span>
                )}
              </span>
              <span className="font-semibold text-foreground">
                {Math.round(progress)}%
              </span>
            </div>
            <Progress value={progress} className="h-3" />

            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="text-center">
                <div className="text-2xl font-bold text-foreground">
                  {totalCount}
                </div>
                <div className="text-xs text-muted-foreground">总文件数</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {completedCount}
                </div>
                <div className="text-xs text-muted-foreground">已完成</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {failedCount}
                </div>
                <div className="text-xs text-muted-foreground">失败</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">任务信息</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label className="text-xs text-muted-foreground">
                  翻译类型
                </Label>
                <p className="text-sm font-medium text-foreground">
                  {task.type === "FULL" ? "全量翻译" : "增量翻译"}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">
                  创建时间
                </Label>
                <p className="text-sm font-medium text-foreground">
                  {new Date(task.createdAt).toLocaleString("zh-CN")}
                </p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">
                  目标语言
                </Label>
                <div className="mt-1 flex flex-wrap gap-1">
                  {(task.targetLanguages as string[]).map((lang: string) => (
                    <Badge key={lang} variant="outline" className="text-xs">
                      {lang}
                    </Badge>
                  ))}
                </div>
              </div>
              {task.pullRequestUrl && (
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Pull Request
                  </Label>
                  <a
                    href={task.pullRequestUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 flex items-center gap-1 text-sm text-primary hover:underline cursor-pointer"
                  >
                    查看 PR <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* File List */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              <CardTitle className="text-base">翻译文件列表</CardTitle>
            </div>
            <CardDescription>
              各文件的翻译状态
            </CardDescription>
          </CardHeader>
          <CardContent>
            {files.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                <Languages className="mx-auto h-12 w-12 text-muted-foreground/30" />
                <p className="mt-4">等待翻译开始...</p>
              </div>
            ) : (
              <ScrollArea className="h-[400px]">
                <div className="space-y-1">
                  {files.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between rounded-md border border-border px-3 py-2.5 transition-colors duration-150 hover:bg-muted/50"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {fileStatusIcon(file.status)}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {file.sourcePath}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            &rarr; {file.targetPath}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-4">
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          {file.targetLanguage}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {fileStatusLabel(file.status)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Completed Action */}
        {currentStatus === "COMPLETED" && task.pullRequestUrl && (
          <Card className="border-green-200 bg-green-50">
            <CardContent className="flex items-center justify-between py-6">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-6 w-6 text-green-600" />
                <div>
                  <p className="font-semibold text-foreground">翻译完成!</p>
                  <p className="text-sm text-muted-foreground">
                    Pull Request 已创建，请前往 GitHub 查看并合并
                  </p>
                </div>
              </div>
              <a
                href={task.pullRequestUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button className="cursor-pointer gap-2">
                  查看 PR <ExternalLink className="h-4 w-4" />
                </Button>
              </a>
            </CardContent>
          </Card>
        )}

        {currentStatus === "FAILED" && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="flex items-center gap-3 py-6">
              <XCircle className="h-6 w-6 text-red-600" />
              <div>
                <p className="font-semibold text-foreground">翻译失败</p>
                <p className="text-sm text-muted-foreground">
                  部分文件翻译失败，请检查配置后重试
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function Label({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <p className={className}>{children}</p>;
}
