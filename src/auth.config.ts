// Edge-safe Auth.js config. NO database imports. The middleware imports this
// module to verify JWT sessions on every request, and the Edge Runtime can't
// run Prisma (which uses node:crypto + pg's native bindings).
//
// The full config in `src/auth.ts` extends this one with the `jwt` callback
// that touches the DB. That config is only loaded by the API route handler
// and server components, both of which run in Node.js runtime.

import type { NextAuthConfig } from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";

/** Comma-separated email allowlist via env. Empty = block all (fail-safe).
 *  Pure function, no I/O, runs fine in Edge. */
function isAllowed(email: string | null | undefined): boolean {
  if (!email) return false;
  const raw = process.env.AUTH_ALLOWED_EMAILS ?? "";
  const list = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (list.length === 0) return false;
  return list.includes(email.toLowerCase());
}

export default {
  // Explicit secret reference makes the failure mode clearer if the env var
  // is missing — Auth.js's default error just says "MissingSecret".
  secret: process.env.AUTH_SECRET,

  session: { strategy: "jwt" },

  // `trustHost` is required when AUTH_URL isn't set in dev. Without it,
  // Auth.js refuses to handle requests behind certain proxies / non-localhost.
  trustHost: true,

  providers: [
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
    }),
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
  ],

  pages: {
    signIn: "/login",
    error: "/login",
  },

  callbacks: {
    /** Allowlist gate. No DB touched — env-only check, Edge-safe. */
    async signIn({ profile, account }) {
      const email = profile?.email as string | undefined;

      // Dev-time visibility: log what the provider returned so missing-email
      // / wrong-email cases are immediately diagnosable.
      if (process.env.NODE_ENV !== "production") {
        // eslint-disable-next-line no-console
        console.log(
          `[auth] sign-in attempt via ${account?.provider}: email=${email ?? "<null>"}`,
        );
      }

      if (!isAllowed(email)) {
        // Surface the rejected email so the user can immediately add it to
        // the allowlist without digging through dev logs.
        const rejected = email ? encodeURIComponent(email) : "no-email-returned";
        return `/login?error=NotAllowed&rejected=${rejected}`;
      }
      return true;
    },

    /** Pure token → session copy. No DB. */
    async session({ session, token }) {
      if (token.userId && session.user) {
        session.user.id = token.userId as string;
        session.user.initials = (token.initials as string) ?? "??";
        session.user.hue = (token.hue as number) ?? 245;
        session.user.image = (token.image as string | null) ?? session.user.image ?? null;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
