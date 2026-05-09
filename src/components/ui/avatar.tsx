// Monogram avatar. No photos (per anti-cute rule); tinted bg by user hue.
// Two letter initials over a low-chroma oklch fill, light text.

import { cn } from "@/lib/utils";

type Size = "xs" | "sm" | "md" | "lg";

const sizeClass: Record<Size, string> = {
  xs: "h-5 w-5 text-[10px]",
  sm: "h-6 w-6 text-[11px]",
  md: "h-7 w-7 text-xs",
  lg: "h-9 w-9 text-sm",
};

export function Avatar({
  initials,
  hue,
  size = "sm",
  title,
  className,
}: {
  initials: string;
  hue: number;
  size?: Size;
  title?: string;
  className?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center rounded-full font-medium tracking-wide",
        sizeClass[size],
        className,
      )}
      style={{
        background: `oklch(28% 0.04 ${hue})`,
        color: `oklch(88% 0.06 ${hue})`,
      }}
    >
      {initials.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function AvatarStack({
  users,
  max = 4,
}: {
  users: { name: string; initials: string; hue: number }[];
  max?: number;
}) {
  const visible = users.slice(0, max);
  const overflow = Math.max(0, users.length - max);
  return (
    <div className="flex items-center -space-x-1.5">
      {visible.map((u) => (
        <Avatar
          key={u.name}
          initials={u.initials}
          hue={u.hue}
          title={u.name}
          className="ring-2 ring-bg"
        />
      ))}
      {overflow > 0 && (
        <span className="ring-2 ring-bg flex h-6 w-6 items-center justify-center rounded-full bg-surface-2 text-[10px] font-medium text-text-muted nums">
          +{overflow}
        </span>
      )}
    </div>
  );
}
