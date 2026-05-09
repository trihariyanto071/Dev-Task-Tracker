// Sparkline for weekly throughput. No axis labels by default; just dots
// connected with a thin accent line. Optional dotted x-axis baseline.

"use client";

import { useState } from "react";

type Point = { label: string; value: number };

export function Sparkline({
  points,
  height = 80,
}: {
  points: Point[];
  height?: number;
}) {
  const [hovered, setHovered] = useState<number | null>(null);

  if (points.length === 0) return null;

  const width = 720;
  const padX = 8;
  const padY = 8;
  const innerWidth = width - padX * 2;
  const innerHeight = height - padY * 2;

  const yMax = Math.max(1, ...points.map((p) => p.value));
  const xs = points.map((_, i) =>
    points.length === 1 ? padX + innerWidth / 2 : padX + (i / (points.length - 1)) * innerWidth,
  );
  const ys = points.map((p) => padY + innerHeight - (p.value / yMax) * innerHeight);
  const path = xs.map((x, i) => (i === 0 ? `M ${x} ${ys[i]}` : `L ${x} ${ys[i]}`)).join(" ");

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full text-accent"
        style={{ height }}
        role="img"
      >
        {/* Baseline */}
        <line
          x1={padX}
          x2={width - padX}
          y1={padY + innerHeight}
          y2={padY + innerHeight}
          className="stroke-border-soft"
          strokeWidth={1}
          strokeDasharray="2 4"
        />

        {/* Trend line */}
        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Dots */}
        {points.map((_p, i) => (
          <g key={i}>
            <circle
              cx={xs[i]}
              cy={ys[i]}
              r={hovered === i ? 3.5 : 2}
              fill={points[i].value === 0 ? "var(--surface)" : "var(--bg)"}
              stroke="currentColor"
              strokeWidth={1.5}
            />
            <rect
              x={xs[i] - 12}
              y={padY}
              width={24}
              height={innerHeight}
              fill="transparent"
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
            />
          </g>
        ))}
      </svg>

      {hovered !== null && (
        <div
          className="pointer-events-none absolute -top-2 -translate-x-1/2 -translate-y-full rounded border border-border bg-surface px-2 py-1 text-2xs text-text whitespace-nowrap"
          style={{
            left:
              points.length === 1
                ? "50%"
                : `${(hovered / (points.length - 1)) * 100}%`,
          }}
        >
          <span className="font-medium">{points[hovered].label}</span>
          <span className="ml-1.5 text-text-muted nums">
            {points[hovered].value} {points[hovered].value === 1 ? "task" : "tasks"}
          </span>
        </div>
      )}
    </div>
  );
}
