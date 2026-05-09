// Sprint capacity indicator. Single thin bar with neutral track + accent fill,
// caption underneath in plain English. No gradient, no rainbow segments.
//
// Bar visually clamps at 100%. Caption tells the truth ("over target by Xh").

import { cn } from "@/lib/utils";

export function CapacityBar({
  committedHours,
  targetHours,
  committedCount,
}: {
  committedHours: number;
  targetHours: number;
  committedCount: number;
}) {
  // No estimate data → fall back to count-only mode.
  if (committedHours === 0 && committedCount > 0) {
    return (
      <p className="text-2xs text-text-muted nums">
        {committedCount} {committedCount === 1 ? "task" : "tasks"} committed
      </p>
    );
  }

  if (targetHours <= 0) {
    return (
      <p className="text-2xs text-text-muted nums">
        {committedHours}h committed
      </p>
    );
  }

  const pct = Math.min(100, (committedHours / targetHours) * 100);
  const overBy = Math.max(0, committedHours - targetHours);

  return (
    <div>
      <div
        className="h-1 w-full rounded-full bg-surface-2 overflow-hidden"
        role="progressbar"
        aria-valuenow={committedHours}
        aria-valuemin={0}
        aria-valuemax={targetHours}
        aria-label={`Sprint capacity: ${committedHours}h of ${targetHours}h target`}
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-200 ease-out-quart",
            overBy > 0 ? "bg-priority-high" : "bg-accent",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-1.5 text-2xs text-text-muted nums">
        <span className="font-medium text-text">{committedHours}h</span>
        <span> committed of </span>
        <span>~{targetHours}h target</span>
        {overBy > 0 && (
          <span className="ml-1 text-priority-high">
            ({overBy}h over)
          </span>
        )}
      </p>
    </div>
  );
}
