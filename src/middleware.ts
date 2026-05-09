// Edge-runtime route guard. Uses the Edge-safe Auth.js config (no DB import)
// to verify JWT sessions on every request and redirect unauthenticated users
// to /login with the original path preserved as `?next=`.

import NextAuth from "next-auth";
import authConfig from "@/auth.config";
import { NextResponse } from "next/server";

const { auth } = NextAuth(authConfig);

const PUBLIC_PATHS = ["/login"];

export default auth((req) => {
  const { pathname, search } = req.nextUrl;

  if (PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  if (req.auth) return NextResponse.next();

  const next = pathname + (search || "");
  const loginUrl = new URL("/login", req.nextUrl);
  if (next && next !== "/") loginUrl.searchParams.set("next", next);
  return NextResponse.redirect(loginUrl);
});

export const config = {
  // Apply to everything except Next internals + static files + auth handlers.
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\..*).*)",
  ],
};
