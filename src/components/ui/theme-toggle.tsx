// Theme toggle. Reads class from <html>, toggles, persists to localStorage.
// The inline script in layout.tsx already set the correct class pre-paint,
// so this component just mirrors it after mount.

"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<"light" | "dark" | null>(null);

  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    if (next === "dark") document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
    try {
      localStorage.setItem("devtrack-theme", next);
    } catch {
      /* private mode etc — fail silent */
    }
  }

  // First render before mount: render a placeholder so the dimensions match.
  // (Avoids layout shift; the icon flashes once into the right state.)
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      className={cn(
        "inline-flex h-7 w-7 items-center justify-center rounded text-text-muted hover:bg-surface-2 hover:text-text transition-colors duration-120 ease-out-quart",
        className,
      )}
    >
      {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
    </button>
  );
}
