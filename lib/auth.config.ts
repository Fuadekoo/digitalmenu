import type { NextAuthConfig } from "next-auth";
import type { DefaultJWT } from "next-auth/jwt";

declare module "next-auth" {
  interface User {
    role?: string;
  }
  interface Session {
    user: {
      id: string;
      role: string;
      name?: string | null;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id: string;
    role: string;
  }
}

/**
 * Edge-safe Auth.js configuration (no database access). It is shared by the
 * middleware and by the full configuration in `lib/auth.ts`.
 */
const authConfig = {
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/en/signin" },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role ?? "unauthorized";
        token.name = user.name;
      }
      return token;
    },
    session({ session, token }) {
      session.user = {
        ...session.user,
        id: token.id,
        role: token.role,
        name: token.name,
      };
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;

export default authConfig;
