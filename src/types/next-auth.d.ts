import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      login: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }

  interface Profile {
    id: number;
    login: string;
    avatar_url: string;
    name?: string;
    email?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    githubId?: number;
    login?: string;
    dbUserId?: string;
  }
}
