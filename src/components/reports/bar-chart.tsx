// Vertical bar chart for velocity per sprint. Single accent color,
// minimal gap, value labels on top of each bar (toggle).

"use client";

import { useState } from "react";
import { ChartFrame } from "./chart-frame";

type Bar = {
  label: string;
  value: number;
  display: string;
};

export function BarChart({
  bars,
  yMax,
  yFormat,
  height = 180,
}: {
  bars: Bar[];
  yMax: number;
  yFormat?: "int" | "hours" | "days";
  height?: number;
}) {
  const [hovered, setHovered] = useState<number | null>(null);

  if (bars.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center text-xs text-text-faint">
        No data
      </div>
    );
  }

  const xLabels = bars.map((b, i) => ({
    x: (i + 0.5) / bars.length,
    label: b.label,
  }));

  return (
    <div className="relative">
      <ChartFrame
        width={720}
        height={height}
        yMax={yMax}
        yFormat={yFormat}
        xLabels={xLabels}
      >
        {(g) => {
          const slot = g.innerWidth / bars.length;
          const barWidth = slot * 0.55;

          return (
            <>
              {bars.map((b, i) => {
                const cx = g.paddingX + slot * (i + 0.5);
                const x = cx - barWidth / 2;
                const y = g.scaleY(b.value);
                const barHeight = g.paddingY + g.innerHeight - y;
                return (
                  <g key={i}>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx={2}
                      fill="currentColor"
                      className={
                        hovered === i ? "opacity-100" : "opacity-90"
                      }
                    />
                    {/* Hit area */}
                    <rect
                      x={cx - slot / 2}
                      y={g.paddingY}
                      width={slot}
                      height={g.innerHeight}
                      fill="transparent"
                      onMouseEnter={() => setHovered(i)}
                      onMouseLeave={() => setHovered(null)}
                    />
                  </g>
                );
              })}
            </>
          );
        }}
      </ChartFrame>

      {hovered !== null && (
        <div
          className="pointer-events-none absolute -top-2 -translate-x-1/2 -translate-y-full rounded border border-border bg-surface px-2 py-1 text-2xs text-text whitespace-nowrap"
          style={{ left: `${((hovered + 0.5) / bars.length) * 100}%` }}
        >
          <span className="font-medium">{bars[hovered].label}</span>
          <span className="ml-1.5 text-text-muted nums">{bars[hovered].display}</span>
        </div>
      )}
    </div>
  );
}
