// Horizontal radio group. Single-accent dot on selected, neutral border
// otherwise. Keyboard nav via arrow keys (left/right). One Tab stop for the
// whole group; arrow keys cycle within.

"use client";

import { useId, useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

type Option<T extends string> = {
  value: T;
  label: string;
  description?: string; // optional small caption inside the option
};

export function RadioGroup<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  const groupId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const idx = options.findIndex((o) => o.value === value);
    if (idx === -1) return;
    let next = idx;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      next = (idx + 1) % options.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      next = (idx - 1 + options.length) % options.length;
    } else {
      return;
    }
    e.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className="inline-flex items-stretch gap-1.5"
    >
      {options.map((opt, i) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`${groupId}-${opt.value}`}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(opt.value)}
            className={cn(
              "inline-flex items-center gap-2 rounded border px-3 py-1.5 text-xs font-medium transition-colors duration-120 ease-out-quart",
              selected
                ? "border-accent-ring bg-accent-soft text-text"
                : "border-border bg-surface text-text-muted hover:bg-surface-2 hover:text-text",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "flex h-3 w-3 items-center justify-center rounded-full border transition-colors duration-120 ease-out-quart",
                selected ? "border-accent" : "border-border",
              )}
            >
              {selected && (
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              )}
            </span>
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
