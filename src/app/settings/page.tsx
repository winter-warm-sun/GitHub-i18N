"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import type { UsageInfo } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Key,
  BarChart3,
  Shield,
  Eye,
  EyeOff,
  Globe,
} from "lucide-react";

export default function SettingsPage() {
  const { user } = useAuth();
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [loadingUsage, setLoadingUsage] = useState(true);

  useEffect(() => {
    if (!user) return;
    loadUsage();
  }, [user]);

  const loadUsage = async () => {
    try {
      const data = await api.settings.getUsage();
      setUsage(data);
    } catch {
      // ignore
    } finally {
      setLoadingUsage(false);
    }
  };

  const handleSaveKey = async () => {
    if (!apiKey.trim()) {
      toast.error("请输入 API Key");
      return;
    }
    setSaving(true);
    try {
      await api.settings.saveApiKey("openrouter", apiKey);
      toast.success("API Key 保存成功");
      setApiKey("");
      loadUsage();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <Globe className="mx-auto h-16 w-16 text-primary/30" />
          <h2 className="mt-4 text-2xl font-bold text-foreground">请先登录</h2>
          <p className="mt-2 text-muted-foreground">
            使用 GitHub 账号登录以管理设置
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          设置
        </h1>
        <p className="mt-1 text-muted-foreground">
          管理你的 API Key 和账户配置
        </p>
      </div>

      <div className="space-y-6">
        {/* API Key */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Key className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">OpenRouter API Key</CardTitle>
            </div>
            <CardDescription>
              配置你自己的 OpenRouter API Key，享受无限制的翻译服务。
              不配置则使用平台提供的免费额度。
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="api-key">API Key</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="api-key"
                    type={showKey ? "text" : "password"}
                    placeholder="sk-or-v1-..."
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <Button
                  onClick={handleSaveKey}
                  disabled={saving}
                  className="cursor-pointer"
                >
                  {saving ? "保存中..." : "保存"}
                </Button>
              </div>
            </div>
            {usage?.hasApiKey && (
              <div className="flex items-center gap-2">
                <Badge
                  variant="secondary"
                  className="bg-green-50 text-green-700 border-green-200"
                >
                  <Shield className="mr-1 h-3 w-3" />
                  已配置
                </Badge>
                <span className="text-sm text-muted-foreground">
                  使用自有 API Key，无平台限制
                </span>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              API Key 将使用 AES-256 加密存储。
              <a
                href="https://openrouter.ai/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline ml-1"
              >
                获取 OpenRouter API Key
              </a>
            </p>
          </CardContent>
        </Card>

        {/* Usage */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">今日使用量</CardTitle>
            </div>
            <CardDescription>
              免费用户每日限制 10 次翻译任务
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {loadingUsage ? (
              <div className="h-12 animate-pulse rounded bg-muted" />
            ) : usage ? (
              <>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    已使用 {usage.today.count} / {usage.today.limit} 次
                  </span>
                  <span className="font-medium text-foreground">
                    {Math.round(
                      (usage.today.count / usage.today.limit) * 100
                    )}
                    %
                  </span>
                </div>
                <Progress
                  value={
                    (usage.today.count / usage.today.limit) * 100
                  }
                  className="h-2"
                />
                {usage.today.count >= usage.today.limit && (
                  <p className="text-sm text-destructive">
                    今日额度已用完，请明天再试或配置自己的 API Key
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">暂无使用数据</p>
            )}
          </CardContent>
        </Card>

        <Separator />

        {/* Limits */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">平台限制说明</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-border p-4">
                <h4 className="font-medium text-foreground">免费用户</h4>
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  <li>每日翻译任务数: 10 次</li>
                  <li>每次最多翻译文件数: 5 个</li>
                  <li>每个文件最大字符数: 50,000</li>
                </ul>
              </div>
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
                <h4 className="font-medium text-primary">自带 API Key</h4>
                <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                  <li>无平台限制</li>
                  <li>仅受 OpenRouter 限制</li>
                  <li>支持更多 AI 模型</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
