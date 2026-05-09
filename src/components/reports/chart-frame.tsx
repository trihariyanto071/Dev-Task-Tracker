// Shared chart frame: viewBox-based SVG with inner padding, neutral grid,
// hairline axis, tabular-nums labels. Charts compose inside via children.
//
// Visual rules baked in:
//   - Single accent color (inherits via currentColor or token classes)
//   - No drop shadows (Flat-At-Rest)
//   - Hairline borders only
//   - Grid lines: 4 horizontal lines at quartile marks, very low opacity

import { cn } from "@/lib/utils";

export type ChartFrameProps = {
  width: number; // px (used for viewBox aspect; chart is responsive)
  height: number;
  paddingX?: number;
  paddingY?: number;
  gridLines?: number; // number of horizontal grid lines (default 4)
  yMax?: number;
  // String discriminator instead of a formatter function so this prop is
  // serializable across the server→client boundary (RSC).
  yFormat?: "int" | "hours" | "days";
  xLabels?: { x: number; label: string }[]; // x in [0..1]
  className?: string;
  children: (geom: ChartGeom) => React.ReactNode;
};

export type ChartGeom = {
  width: number;
  height: number;
  innerWidth: number;
  innerHeight: number;
  paddingX: number;
  paddingY: number;
  yMax: number;
  /** Map a value in [0..yMax] to SVG y. */
  scaleY: (value: number) => number;
  /** Map a normalized x in [0..1] to SVG x. */
  scaleX: (norm: number) => number;
};

export function ChartFrame({
  width,
  height,
  paddingX = 32,
  paddingY = 16,
  gridLines = 4,
  yMax,
  yFormat = "int",
  xLabels = [],
  className,
  children,
}: ChartFrameProps) {
  const innerWidth = width - paddingX * 2;
  const innerHeight = height - paddingY * 2 - 20; // leave room for x-axis labels
  const effectiveYMax = yMax && yMax > 0 ? yMax : 1;

  const scaleY = (value: number) =>
    paddingY + innerHeight - (value / effectiveYMax) * innerHeight;
  const scaleX = (norm: number) => paddingX + norm * innerWidth;

  const geom: ChartGeom = {
    width,
    height,
    innerWidth,
    innerHeight,
    paddingX,
    paddingY,
    yMax: effectiveYMax,
    scaleY,
    scaleX,
  };

  // Y-axis grid line values (top-down).
  const gridValues = Array.from({ length: gridLines }, (_, i) => {
    return effectiveYMax * (i / (gridLines - 1));
  }).reverse();

  const yLabel = (v: number) => {
    if (yFormat === "days") return `${(v / 24).toFixed(1)}d`;
    if (yFormat === "hours") return `${Math.round(v)}h`;
    return String(Math.round(v));
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={cn("w-full text-accent", className)}
      style={{ height }}
      role="img"
    >
      {/* Horizontal grid lines */}
      {gridValues.map((v, i) => {
        const y = scaleY(v);
        return (
          <g key={i}>
            <line
              x1={paddingX}
              x2={width - paddingX}
              y1={y}
              y2={y}
              className="stroke-border-soft"
              strokeWidth={1}
              shapeRendering="crispEdges"
            />
            {/* Y-axis label, left */}
            <text
              x={paddingX - 6}
              y={y}
              dy="0.32em"
              textAnchor="end"
              className="fill-text-faint text-[10px] tabular-nums"
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {yLabel(v)}
            </text>
          </g>
        );
      })}

      {/* Chart payload */}
      {children(geom)}

      {/* X-axis labels, bottom */}
      {xLabels.map((l, i) => (
        <text
          key={i}
          x={scaleX(l.x)}
          y={height - 4}
          textAnchor="middle"
          className="fill-text-faint text-[10px] tabular-nums"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          {l.label}
        </text>
      ))}
    </svg>
  );
}
