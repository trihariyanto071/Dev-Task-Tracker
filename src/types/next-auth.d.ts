// Module augmentation for next-auth so session.user carries our custom fields
// (id, initials, hue) without casting at every use site.

import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      initials: string;
      hue: number;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    userId?: string;
    initials?: string;
    hue?: number;
    image?: string | null;
  }
}
