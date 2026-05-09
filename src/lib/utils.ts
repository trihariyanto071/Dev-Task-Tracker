import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

// Tinted bg for monogram avatars: oklch with the user's hue, low chroma.
// Uses CSS color-mix where supported, falls back to oklch directly.
export function avatarBgStyle(hue: number): React.CSSProperties {
  return {
    background: `oklch(28% 0.04 ${hue})`,
    color: `oklch(88% 0.06 ${hue})`,
  };
}

// Format a date as "2m ago", "3h ago", "Yesterday", "Mar 14".
// Internal-tool friendly: relative for recent, absolute when relevance fades.
export function relativeTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  const min = Math.floor(diff / 60_000);

  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day === 1) return "Yesterday";
  if (day < 7) return `${day}d ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// Branch name suggestion: "feature/DTR-42-implement-oauth"
export function suggestBranch(
  type: "feature" | "fix" | "chore" | "refactor",
  taskCode: string,
  title: string,
): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 6)
    .join("-");
  return `${type}/${taskCode}-${slug}`;
}

// Map TaskType to branch type prefix.
export function branchTypeFor(type: "BUG" | "FEATURE" | "CHORE" | "REFACTOR"): "feature" | "fix" | "chore" | "refactor" {
  switch (type) {
    case "BUG": return "fix";
    case "FEATURE": return "feature";
    case "CHORE": return "chore";
    case "REFACTOR": return "refactor";
  }
}
