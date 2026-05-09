// GET /api/tasks/by-code/DTR/42 → fetch task detail by display code.

import { NextResponse } from "next/server";
import { getTaskDetail } from "@/lib/data";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ projectKey: string; number: string }> },
) {
  const { projectKey, number } = await ctx.params;
  const n = Number(number);
  if (!Number.isFinite(n)) {
    return NextResponse.json({ error: "invalid number" }, { status: 400 });
  }
  const detail = await getTaskDetail(projectKey, n);
  if (!detail) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(detail);
}
