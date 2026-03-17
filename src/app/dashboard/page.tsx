"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import type { Repository } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  Plus,
  GitBranch,
  Lock,
  Globe,
  Languages,
  ArrowRight,
  Search,
  FolderGit2,
} from "lucide-react";

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [repos, setRepos] = useState<Repository[]>([]);
  const [loading, setLoading] = useState(true);
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    if (authLoading || !user) return;
    loadRepos();
  }, [authLoading, user]);

  const loadRepos = async () => {
    try {
      const data = await api.repos.list();
      setRepos(data.repos);
    } catch {
      toast.error("加载仓库列表失败");
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    if (!importUrl.trim()) {
      toast.error("请输入仓库 URL");
      return;
    }
    setImporting(true);
    try {
      const result = await api.repos.import(importUrl);
      toast.success(`成功导入仓库 ${result.repository.fullName}`);
      setImportUrl("");
      setDialogOpen(false);
      loadRepos();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "导入失败");
    } finally {
      setImporting(false);
    }
  };

  const filteredRepos = repos.filter(
    (repo) =>
      repo.fullName.toLowerCase().includes(search.toLowerCase()) ||
      repo.description?.toLowerCase().includes(search.toLowerCase())
  );

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <Skeleton className="h-10 w-48" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-48 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <Globe className="mx-auto h-16 w-16 text-primary/30" />
          <h2 className="mt-4 text-2xl font-bold text-foreground">
            请先登录
          </h2>
          <p className="mt-2 text-muted-foreground">
            使用 GitHub 账号登录以管理你的仓库
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              我的仓库
            </h1>
            <p className="mt-1 text-muted-foreground">
              管理你已导入的 GitHub 仓库，配置翻译任务
            </p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger
              render={
                <Button className="cursor-pointer gap-2 self-start" />
              }
            >
              <Plus className="h-4 w-4" />
              导入仓库
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>导入 GitHub 仓库</DialogTitle>
                <DialogDescription>
                  输入 GitHub 仓库的 URL 来导入仓库
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="repo-url">仓库 URL</Label>
                  <Input
                    id="repo-url"
                    placeholder="https://github.com/username/repo-name"
                    value={importUrl}
                    onChange={(e) => setImportUrl(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === "Enter" && handleImport()
                    }
                  />
                </div>
              </div>
              <DialogFooter>
                <DialogClose
                  render={
                    <Button variant="outline" className="cursor-pointer" />
                  }
                >
                  取消
                </DialogClose>
                <Button
                  onClick={handleImport}
                  disabled={importing}
                  className="cursor-pointer"
                >
                  {importing ? "导入中..." : "导入"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search */}
        {repos.length > 0 && (
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="搜索仓库..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        )}

        {/* Repo list */}
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-48 rounded-xl" />
            ))}
          </div>
        ) : filteredRepos.length === 0 ? (
          <Card className="py-16">
            <CardContent className="flex flex-col items-center text-center">
              <FolderGit2 className="h-16 w-16 text-muted-foreground/30" />
              <h3 className="mt-4 text-lg font-semibold text-foreground">
                {repos.length === 0 ? "还没有导入仓库" : "没有匹配的仓库"}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {repos.length === 0
                  ? "点击「导入仓库」按钮开始添加你的第一个仓库"
                  : "尝试修改搜索条件"}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRepos.map((repo) => (
              <Link key={repo.id} href={`/repo/${repo.id}`}>
                <Card className="group h-full cursor-pointer transition-all duration-200 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <GitBranch className="h-4 w-4 shrink-0 text-primary" />
                        <CardTitle className="truncate text-base">
                          {repo.fullName}
                        </CardTitle>
                      </div>
                      {repo.isPrivate ? (
                        <Lock className="h-4 w-4 shrink-0 text-muted-foreground" />
                      ) : (
                        <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                    </div>
                    {repo.description && (
                      <CardDescription className="line-clamp-2">
                        {repo.description}
                      </CardDescription>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap items-center gap-2">
                      {repo.config?.targetLanguages?.length ? (
                        <>
                          <Languages className="h-3.5 w-3.5 text-muted-foreground" />
                          {(repo.config.targetLanguages as string[])
                            .slice(0, 3)
                            .map((lang: string) => (
                              <Badge
                                key={lang}
                                variant="secondary"
                                className="text-xs"
                              >
                                {lang}
                              </Badge>
                            ))}
                          {(repo.config.targetLanguages as string[]).length >
                            3 && (
                            <Badge variant="outline" className="text-xs">
                              +
                              {(repo.config.targetLanguages as string[])
                                .length - 3}
                            </Badge>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          尚未配置翻译
                        </span>
                      )}
                    </div>
                    <div className="mt-4 flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">
                        {repo.defaultBranch}
                      </span>
                      <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
