import { cn } from "@/lib/utils";

// Skeleton: tinted rectangle, no shimmer. Per "Restrained motion" rule.
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded bg-surface-2", className)} />;
}
