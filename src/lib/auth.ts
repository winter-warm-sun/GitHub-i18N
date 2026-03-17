import { NextAuthOptions } from "next-auth";
import GithubProvider from "next-auth/providers/github";
import { prisma } from "./db";
import { encrypt } from "./crypto";

export const authOptions: NextAuthOptions = {
  providers: [
    GithubProvider({
      clientId: process.env.GITHUB_APP_CLIENT_ID!,
      clientSecret: process.env.GITHUB_APP_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: "read:user user:email repo",
        },
      },
    }),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (!profile || !account) return false;

      const githubProfile = profile as {
        id: number;
        login: string;
        name?: string;
        email?: string;
        avatar_url: string;
      };

      const accessToken = account.access_token ?? "";

      await prisma.user.upsert({
        where: { githubId: githubProfile.id },
        update: {
          login: githubProfile.login,
          name: githubProfile.name ?? null,
          email: githubProfile.email ?? null,
          avatarUrl: githubProfile.avatar_url,
          accessToken: encrypt(accessToken),
        },
        create: {
          githubId: githubProfile.id,
          login: githubProfile.login,
          name: githubProfile.name ?? null,
          email: githubProfile.email ?? null,
          avatarUrl: githubProfile.avatar_url,
          accessToken: encrypt(accessToken),
        },
      });

      return true;
    },

    async jwt({ token, profile }) {
      if (profile) {
        const githubProfile = profile as { id: number; login: string };
        token.githubId = githubProfile.id;
        token.login = githubProfile.login;
      }

      if (token.githubId && !token.dbUserId) {
        const user = await prisma.user.findUnique({
          where: { githubId: token.githubId },
          select: { id: true },
        });
        if (user) token.dbUserId = user.id;
      }

      return token;
    },

    async session({ session, token }) {
      session.user.id = token.dbUserId as string;
      session.user.login = token.login as string;
      return session;
    },

    async redirect({ url, baseUrl }) {
      // 登录成功后重定向到前端地址
      if (url.startsWith(baseUrl + "/api/auth/callback")) {
        return "http://localhost:3001";
      }
      return url;
    },
  },
  session: {
    strategy: "jwt",
  },
};
