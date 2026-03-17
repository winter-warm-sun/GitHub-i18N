"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Footer } from "@/components/layout/footer";
import {
  Globe,
  Github,
  Zap,
  Languages,
  GitPullRequest,
  Shield,
  ArrowRight,
  Check,
} from "lucide-react";

const features = [
  {
    icon: Zap,
    title: "即开即用",
    description: "无需配置 GitHub Actions、无需本地环境，在线操作即可完成翻译。",
  },
  {
    icon: Languages,
    title: "多语言支持",
    description: "支持 20+ 种语言翻译，通过 AI 模型实现高质量翻译。",
  },
  {
    icon: GitPullRequest,
    title: "自动提交 PR",
    description: "翻译完成后自动创建 Pull Request，您可以审查后合并。",
  },
  {
    icon: Shield,
    title: "安全可靠",
    description: "基于 GitHub App 细粒度权限控制，Token 自动过期，安全无忧。",
  },
];

const steps = [
  { step: "1", title: "登录", description: "使用 GitHub 账号一键登录" },
  { step: "2", title: "导入仓库", description: "选择需要翻译的仓库" },
  { step: "3", title: "配置语言", description: "选择目标翻译语言" },
  { step: "4", title: "开始翻译", description: "AI 自动翻译并提交 PR" },
];

export default function HomePage() {
  const { user, signIn } = useAuth();

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-red-50 to-white py-20 sm:py-32">
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)`,
          backgroundSize: "40px 40px",
        }} />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary shadow-lg shadow-primary/25">
            <Globe className="h-8 w-8 text-primary-foreground" />
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            让你的 GitHub 项目
            <br />
            <span className="text-primary">走向全球</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground leading-relaxed">
            零配置，一键翻译。GitHub Global
            帮助开源项目作者将文档自动翻译成多种语言，扩大国际影响力。
          </p>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            {user ? (
              <Link href="/dashboard">
                <Button
                  size="lg"
                  className="cursor-pointer gap-2 px-8 text-base shadow-lg shadow-primary/25"
                >
                  进入仪表盘
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <Button
                size="lg"
                onClick={signIn}
                className="cursor-pointer gap-2 px-8 text-base shadow-lg shadow-primary/25"
              >
                <Github className="h-5 w-5" />
                使用 GitHub 登录
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 sm:py-24 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              核心优势
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              相比现有方案，GitHub Global 提供更简单、更高效的翻译体验
            </p>
          </div>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="group rounded-xl border border-border bg-card p-6 transition-all duration-200 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 cursor-pointer"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 sm:py-24 bg-gradient-to-b from-white to-red-50/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              简单四步，开始翻译
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              从登录到翻译完成，只需几分钟
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((item, index) => (
              <div
                key={item.step}
                className="relative rounded-xl border border-border bg-card p-6 text-center"
              >
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground text-lg font-bold">
                  {item.step}
                </div>
                <h3 className="text-lg font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {item.description}
                </p>
                {index < steps.length - 1 && (
                  <ArrowRight className="absolute -right-3 top-1/2 hidden h-6 w-6 -translate-y-1/2 text-primary/40 lg:block" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Supported languages */}
      <section className="py-20 sm:py-24 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              支持 20+ 种语言
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              覆盖全球主要语言，让项目真正国际化
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {[
              "English", "简体中文", "繁體中文", "日本語", "한국어",
              "Español", "Français", "Deutsch", "Português", "Русский",
              "العربية", "हिन्दी", "Italiano", "Nederlands", "Polski",
              "Türkçe", "Tiếng Việt", "ไทย", "Indonesian", "Malay",
            ].map((lang) => (
              <span
                key={lang}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors duration-200 hover:border-primary/30 hover:bg-primary/5"
              >
                <Check className="h-3.5 w-3.5 text-primary" />
                {lang}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 sm:py-24 bg-primary">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold tracking-tight text-primary-foreground sm:text-4xl">
            准备好让项目走向全球了吗？
          </h2>
          <p className="mt-4 text-lg text-primary-foreground/80">
            立即开始，免费使用，无需信用卡
          </p>
          <div className="mt-8">
            {user ? (
              <Link href="/dashboard">
                <Button
                  size="lg"
                  variant="secondary"
                  className="cursor-pointer gap-2 px-8 text-base font-semibold"
                >
                  进入仪表盘
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <Button
                size="lg"
                variant="secondary"
                onClick={signIn}
                className="cursor-pointer gap-2 px-8 text-base font-semibold"
              >
                <Github className="h-5 w-5" />
                免费开始使用
              </Button>
            )}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
