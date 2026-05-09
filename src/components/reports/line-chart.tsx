// Line chart for sprint-over-sprint trends. Connects data points with a
// thin accent line, dot markers at each point. No fill area.
// Hover guide line + tooltip handled in client wrapper.

"use client";

import { useState } from "react";
import { ChartFrame, type ChartGeom } from "./chart-frame";

type Point = {
  label: string; // x-axis label (e.g. "Sprint 1")
  value: number; // y value
  display: string; // tooltip body (e.g. "2.4 days")
};

export function LineChart({
  points,
  yMax,
  yFormat,
  height = 180,
}: {
  points: Point[];
  yMax: number;
  yFormat?: "int" | "hours" | "days";
  height?: number;
}) {
  const [hovered, setHovered] = useState<number | null>(null);

  if (points.length === 0) {
    return (
      <div className="flex h-44 items-center justify-center text-xs text-text-faint">
        No data
      </div>
    );
  }

  const xLabels = points.map((p, i) => ({
    x: points.length === 1 ? 0.5 : i / (points.length - 1),
    label: p.label,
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
          const xs = points.map((_, i) =>
            g.scaleX(points.length === 1 ? 0.5 : i / (points.length - 1)),
          );
          const ys = points.map((p) => g.scaleY(p.value));
          const path = xs
            .map((x, i) => (i === 0 ? `M ${x} ${ys[i]}` : `L ${x} ${ys[i]}`))
            .join(" ");

          return (
            <>
              {/* Vertical guide line on hover */}
              {hovered !== null && (
                <line
                  x1={xs[hovered]}
                  x2={xs[hovered]}
                  y1={g.paddingY}
                  y2={g.paddingY + g.innerHeight}
                  className="stroke-border"
                  strokeDasharray="2 3"
                  strokeWidth={1}
                />
              )}

              {/* Trend line */}
              <path
                d={path}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />

              {/* Dot markers */}
              {points.map((p, i) => (
                <g key={i}>
                  <circle
                    cx={xs[i]}
                    cy={ys[i]}
                    r={hovered === i ? 4 : 3}
                    fill="var(--bg)"
                    stroke="currentColor"
                    strokeWidth={1.5}
                  />
                  {/* Hover hit area */}
                  <rect
                    x={xs[i] - 18}
                    y={g.paddingY}
                    width={36}
                    height={g.innerHeight}
                    fill="transparent"
                    onMouseEnter={() => setHovered(i)}
                    onMouseLeave={() => setHovered(null)}
                    style={{ cursor: "default" }}
                  />
                </g>
              ))}
            </>
          );
        }}
      </ChartFrame>

      {/* Tooltip */}
      {hovered !== null && (
        <Tooltip
          label={points[hovered].label}
          body={points[hovered].display}
          x={tooltipX(hovered, points.length)}
        />
      )}
    </div>
  );
}

function tooltipX(idx: number, total: number): string {
  if (total === 1) return "50%";
  return `${(idx / (total - 1)) * 100}%`;
}

function Tooltip({ label, body, x }: { label: string; body: string; x: string }) {
  return (
    <div
      className="pointer-events-none absolute -top-2 -translate-x-1/2 -translate-y-full rounded border border-border bg-surface px-2 py-1 text-2xs text-text whitespace-nowrap"
      style={{ left: x }}
    >
      <span className="font-medium">{label}</span>
      <span className="ml-1.5 text-text-muted nums">{body}</span>
    </div>
  );
}
