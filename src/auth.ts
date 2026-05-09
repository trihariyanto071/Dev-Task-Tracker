// Full Auth.js config. Extends the Edge-safe base in `auth.config.ts` with
// the `jwt` callback that touches the database. This module is loaded only
// in Node.js runtime (API route handlers + server components), never by
// middleware (which uses `auth.config.ts` directly).

import NextAuth from "next-auth";
import authConfig from "@/auth.config";
import { db } from "@/lib/db";

/** Initials from "Dheflo Wijaya" → "DW". Falls back to first 2 chars. */
function initialsFor(name: string | null | undefined): string {
  if (!name || !name.trim()) return "??";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/** Stable hue 0-360 from email hash. Same email → same color. */
function hueFor(email: string): number {
  let h = 0;
  for (let i = 0; i < email.length; i++) {
    h = (h * 31 + email.charCodeAt(i)) & 0xffffffff;
  }
  return Math.abs(h) % 360;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,

    /**
     * On first sign-in for a given email, link to existing seed user if one
     * exists; otherwise create a fresh User row. Either way, attach the
     * provider Account so future logins find the same user.
     *
     * Runs every JWT issuance. We only do upsert work when `profile` is
     * present (sign-in), not on plain token refresh.
     */
    async jwt({ token, profile, account }) {
      if (profile?.email && account) {
        const email = (profile.email as string).toLowerCase();
        const name = (profile.name as string | undefined) ?? email;
        const image =
          (profile.image ??
            (profile as Record<string, unknown>).picture ??
            null) as string | null;

        let user = await db.user.findUnique({ where: { email } });
        if (!user) {
          user = await db.user.create({
            data: {
              email,
              name,
              initials: initialsFor(name),
              hue: hueFor(email),
              image,
              emailVerified: new Date(),
            },
          });
        } else if (image && user.image !== image) {
          user = await db.user.update({
            where: { id: user.id },
            data: { image },
          });
        }

        await db.account.upsert({
          where: {
            provider_providerAccountId: {
              provider: account.provider,
              providerAccountId: account.providerAccountId,
            },
          },
          create: {
            userId: user.id,
            type: account.type,
            provider: account.provider,
            providerAccountId: account.providerAccountId,
            access_token: account.access_token,
            refresh_token: account.refresh_token,
            expires_at: account.expires_at,
            token_type: account.token_type,
            scope: account.scope,
            id_token: account.id_token,
            session_state: account.session_state as string | null,
          },
          update: {
            access_token: account.access_token,
            refresh_token: account.refresh_token,
            expires_at: account.expires_at,
            token_type: account.token_type,
            scope: account.scope,
            id_token: account.id_token,
          },
        });

        token.userId = user.id;
        token.initials = user.initials;
        token.hue = user.hue;
        token.image = user.image;
      }
      return token;
    },
  },
});
