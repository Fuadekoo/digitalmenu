import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcryptjs from "bcryptjs";
import prisma from "./db";
import authConfig from "./auth.config";
import { loginSchema } from "./zodSchema";

class InvalidCredentials extends CredentialsSignin {
  code = "invalid_credentials";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        phone: { label: "Phone" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) throw new InvalidCredentials();

        const user = await prisma.user.findUnique({
          where: { phone: parsed.data.phone },
          select: {
            id: true,
            role: true,
            username: true,
            password: true,
            isActive: true,
          },
        });

        // Use the same error for every failure so we don't leak which part was wrong.
        if (!user || !user.isActive || !user.password) throw new InvalidCredentials();
        const valid = await bcryptjs.compare(parsed.data.password, user.password);
        if (!valid) throw new InvalidCredentials();

        return { id: user.id, role: user.role, name: user.username };
      },
    }),
  ],
});
