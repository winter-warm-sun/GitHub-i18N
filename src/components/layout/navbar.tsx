"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Globe,
  LayoutDashboard,
  Settings,
  LogOut,
  Github,
} from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const { user, signIn, signOut } = useAuth();

  const isLanding = pathname === "/";

  return (
    <header
      className={`sticky top-0 z-50 w-full border-b transition-colors duration-200 ${
        isLanding
          ? "bg-white/80 backdrop-blur-md border-transparent"
          : "bg-card border-border"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 cursor-pointer"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
            <Globe className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold tracking-tight text-foreground">
            GitHub Global
          </span>
        </Link>

        <nav className="flex items-center gap-2">
          {user ? (
            <>
              <Link href="/dashboard">
                <Button
                  variant={pathname === "/dashboard" ? "secondary" : "ghost"}
                  size="sm"
                  className="cursor-pointer gap-2"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span className="hidden sm:inline">仪表盘</span>
                </Button>
              </Link>
              <Link href="/settings">
                <Button
                  variant={pathname === "/settings" ? "secondary" : "ghost"}
                  size="sm"
                  className="cursor-pointer gap-2"
                >
                  <Settings className="h-4 w-4" />
                  <span className="hidden sm:inline">设置</span>
                </Button>
              </Link>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="sm"
                      className="cursor-pointer gap-2 pl-2"
                    />
                  }
                >
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={user.avatarUrl} alt={user.login} />
                    <AvatarFallback className="bg-primary/10 text-primary text-xs">
                      {user.login?.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline text-sm">
                    {user.login}
                  </span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <div className="px-2 py-1.5 text-sm font-medium">
                    {user.name || user.login}
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer"
                    render={<Link href="/dashboard" />}
                  >
                    <LayoutDashboard className="mr-2 h-4 w-4" />
                    仪表盘
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer"
                    render={<Link href="/settings" />}
                  >
                    <Settings className="mr-2 h-4 w-4" />
                    设置
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={signOut}
                    className="cursor-pointer text-destructive focus:text-destructive"
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    退出登录
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <Button
              onClick={signIn}
              className="cursor-pointer gap-2 bg-primary hover:bg-primary/90"
            >
              <Github className="h-4 w-4" />
              GitHub 登录
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}
