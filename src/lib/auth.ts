import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { z } from "zod";
import type { NextAuthConfig } from "next-auth";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";

/** NextAuth crashes on `new URL("-")` if AUTH_URL is a placeholder in Vercel. */
function sanitizeAuthUrlEnv() {
  for (const key of ["AUTH_URL", "NEXTAUTH_URL"] as const) {
    const value = process.env[key]?.trim();
    if (!value) continue;
    try {
      new URL(value);
    } catch {
      delete process.env[key];
    }
  }
}

sanitizeAuthUrlEnv();

async function requestOrigin(fallback: string) {
  try {
    const headerStore = await headers();
    const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
    if (!host) return fallback;

    const protocol = (
      headerStore.get("x-forwarded-proto") ??
      new URL(fallback).protocol.replace(":", "")
    )
      .split(",")[0]
      ?.trim();
    const hostname = host.split(",")[0]?.trim();
    if (!protocol || !hostname) return fallback;

    return `${protocol}://${hostname}`;
  } catch {
    return fallback;
  }
}

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const providers: NextAuthConfig["providers"] = [
  Credentials({
    credentials: {
      email: { type: "email" },
      password: { type: "password" },
    },
    async authorize(credentials) {
      const parsed = credentialsSchema.safeParse(credentials);
      if (!parsed.success) return null;

      const user = await prisma.user.findUnique({
        where: { email: parsed.data.email },
      });

      if (!user?.passwordHash) return null;

      const valid = await bcrypt.compare(
        parsed.data.password,
        user.passwordHash,
      );
      if (!valid) return null;

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
      };
    },
  }),
];

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.unshift(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers,
  callbacks: {
    async redirect({ url, baseUrl }) {
      // Keep the post-login hop on the host that just received the session
      // cookie. AUTH_URL can otherwise rewrite 127.0.0.1 logins onto localhost
      // (or the reverse), which drops the cookie and shows the public landing page.
      const origin = await requestOrigin(baseUrl);

      if (url.startsWith("/")) return `${origin}${url}`;
      try {
        const target = new URL(url);
        if (
          target.origin === new URL(baseUrl).origin ||
          target.origin === origin
        ) {
          return `${origin}${target.pathname}${target.search}${target.hash}`;
        }
      } catch {
        return origin;
      }
      return origin;
    },
    async jwt({ token, user, trigger, session }) {
      if (user?.id) {
        token.sub = user.id;
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
        token.picture = user.image;
      }
      if (trigger === "update" && session) {
        const patch = session as {
          name?: string | null;
          email?: string;
          image?: string | null;
        };
        if (patch.name !== undefined) token.name = patch.name;
        if (patch.email !== undefined) token.email = patch.email;
        if (patch.image !== undefined) token.picture = patch.image ?? undefined;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string) ?? token.sub ?? "";
        if (token.email) session.user.email = token.email as string;
        if (token.name) session.user.name = token.name as string;
        if (token.picture) session.user.image = token.picture as string;
      }
      return session;
    },
  },
});
