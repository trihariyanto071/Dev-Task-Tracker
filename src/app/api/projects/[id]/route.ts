// PATCH /api/projects/[id] — edit project metadata.
// Key is immutable (task IDs reference it). Name + description + URLs are editable.

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/auth";

// Empty string → null. Trim whitespace. URLs validated only when non-empty.
const trimmed = z
  .string()
  .max(2000)
  .transform((s) => s.trim());

const optionalUrl = trimmed
  .transform((s) => (s === "" ? null : s))
  .refine(
    (s) => s === null || /^https?:\/\/\S+$/i.test(s),
    { message: "Must be a valid http(s) URL" },
  );

const optionalText = trimmed.transform((s) => (s === "" ? null : s));

const PatchSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  description: optionalText.nullable().optional(),
  docsUrl: optionalUrl.nullable().optional(),
  githubUrl: optionalUrl.nullable().optional(),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const body = await req.json();
  const parsed = PatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Only include keys that were actually present in the body — undefined means
  // "don't touch", null means "clear it".
  const data: Record<string, unknown> = {};
  if (parsed.data.name !== undefined) data.name = parsed.data.name;
  if (parsed.data.description !== undefined) data.description = parsed.data.description;
  if (parsed.data.docsUrl !== undefined) data.docsUrl = parsed.data.docsUrl;
  if (parsed.data.githubUrl !== undefined) data.githubUrl = parsed.data.githubUrl;

  const project = await db.project.update({
    where: { id },
    data,
    select: {
      id: true,
      key: true,
      name: true,
      description: true,
      docsUrl: true,
      githubUrl: true,
    },
  });

  return NextResponse.json(project);
}
