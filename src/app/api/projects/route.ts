// POST /api/projects — create a new project.
// Body: { name: string, key: string }
// Validation: name 1-80 chars, key 2-5 uppercase letters, key unique.

import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { auth } from "@/auth";

const CreateSchema = z.object({
  name: z.string().min(1).max(80),
  key: z
    .string()
    .regex(/^[A-Z]{2,5}$/, "Key must be 2-5 uppercase letters"),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Uniqueness check.
  const existing = await db.project.findUnique({
    where: { key: parsed.data.key },
  });
  if (existing) {
    return NextResponse.json(
      { error: { fieldErrors: { key: [`Key "${parsed.data.key}" is already taken.`] } } },
      { status: 409 },
    );
  }

  const project = await db.project.create({
    data: {
      name: parsed.data.name,
      key: parsed.data.key,
    },
    select: { id: true, key: true, name: true },
  });

  return NextResponse.json(project, { status: 201 });
}
