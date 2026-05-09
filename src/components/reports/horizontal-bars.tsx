// Horizontal bar component for "by stage" cycle-time breakdown.
// Each row: label + bar + numeric value. Single accent shared across rows;
// length encodes time. NOT a full chart with grid; rendered as a tight list.

import { cn } from "@/lib/utils";

type Row = {
  label: string;
  hours: number;
  /** Optional max for normalizing across rows; defaults to row max in set. */
  max?: number;
};

export function HorizontalBars({ rows }: { rows: Row[] }) {
  const inferredMax = Math.max(0.1, ...rows.map((r) => r.hours));
  const max = rows[0]?.max ?? inferredMax;

  return (
    <ul className="space-y-2">
      {rows.map((row) => {
        const pct = Math.min(100, (row.hours / max) * 100);
        return (
          <li key={row.label} className="grid grid-cols-[8rem_1fr_4rem] items-center gap-3">
            <span className="text-xs text-text-muted">{row.label}</span>
            <div
              role="presentation"
              className="relative h-2 rounded-sm bg-surface-2/60 overflow-hidden"
            >
              <span
                className={cn("absolute inset-y-0 left-0 rounded-sm bg-accent")}
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="justify-self-end text-xs text-text nums">
              {formatHours(row.hours)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function formatHours(h: number): string {
  if (h < 1) return `${Math.round(h * 60)}m`;
  if (h < 24) return `${h.toFixed(1)}h`;
  return `${(h / 24).toFixed(1)}d`;
}
