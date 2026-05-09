// Auth-related server actions. Importable into both server and client
// components; invocation runs server-side.

"use server";

import { signOut } from "@/auth";

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}
