// Preferences form. Client-only — reads/writes localStorage on mount and on
// each change. No Save button: all settings apply immediately.
//
// Three settings:
//   1. Theme: system / light / dark
//   2. Reduce motion: boolean (overrides system preference when on)
//   3. Default page: board / inbox / reports

"use client";

import { useEffect, useState } from "react";
import { RadioGroup } from "@/components/ui/radio-group";
import { Toggle } from "@/components/ui/toggle";

type Theme = "system" | "light" | "dark";
type DefaultPage = "board" | "inbox" | "reports";

const THEME_KEY = "devtrack-theme";
const MOTION_KEY = "devtrack-reduce-motion";
const PAGE_KEY = "devtrack-default-page";

export function PreferencesForm() {
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<Theme>("system");
  const [reduceMotion, setReduceMotion] = useState(false);
  const [defaultPage, setDefaultPage] = useState<DefaultPage>("board");
  const [persistFailed, setPersistFailed] = useState(false);

  // Hydrate from localStorage on first mount.
  useEffect(() => {
    try {
      const t = localStorage.getItem(THEME_KEY);
      if (t === "light" || t === "dark") setTheme(t);
      else setTheme("system");

      setReduceMotion(localStorage.getItem(MOTION_KEY) === "true");

      const p = localStorage.getItem(PAGE_KEY);
      if (p === "inbox" || p === "reports" || p === "board") setDefaultPage(p);
      else setDefaultPage("board");
    } catch {
      setPersistFailed(true);
    }
    setMounted(true);
  }, []);

  // ── Theme: apply + persist on change. Subscribe to system pref while on "system". ──
  useEffect(() => {
    if (!mounted) return;
    const root = document.documentElement;

    function applyResolved(resolved: "light" | "dark") {
      if (resolved === "dark") root.classList.add("dark");
      else root.classList.remove("dark");
    }

    if (theme === "light") {
      applyResolved("light");
    } else if (theme === "dark") {
      applyResolved("dark");
    } else {
      // 'system' — follow media query and stay subscribed.
      const mql = window.matchMedia("(prefers-color-scheme: dark)");
      applyResolved(mql.matches ? "dark" : "light");
      const onChange = (e: MediaQueryListEvent) =>
        applyResolved(e.matches ? "dark" : "light");
      mql.addEventListener("change", onChange);
      // Persist current choice and clean up on unmount/change.
      try {
        // Remove the key so the inline script's "no value" branch picks system.
        localStorage.removeItem(THEME_KEY);
      } catch {
        setPersistFailed(true);
      }
      return () => mql.removeEventListener("change", onChange);
    }

    // Explicit theme: persist.
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      setPersistFailed(true);
    }
  }, [theme, mounted]);

  // ── Reduce motion: apply data attribute + persist. ─────────────────────────
  useEffect(() => {
    if (!mounted) return;
    const root = document.documentElement;
    if (reduceMotion) root.setAttribute("data-reduce-motion", "true");
    else root.removeAttribute("data-reduce-motion");
    try {
      localStorage.setItem(MOTION_KEY, String(reduceMotion));
    } catch {
      setPersistFailed(true);
    }
  }, [reduceMotion, mounted]);

  // ── Default page: persist only (effect on next visit to '/'). ──────────────
  useEffect(() => {
    if (!mounted) return;
    try {
      localStorage.setItem(PAGE_KEY, defaultPage);
    } catch {
      setPersistFailed(true);
    }
  }, [defaultPage, mounted]);

  return (
    <section>
      <header className="mb-6 flex items-center gap-3">
        <h2 className="text-base font-semibold text-text">Preferences</h2>
        <span className="h-px flex-1 bg-border-soft" aria-hidden />
      </header>

      {persistFailed && (
        <p className="mb-6 text-2xs text-text-faint">
          Private browsing — preferences won&apos;t persist between sessions.
        </p>
      )}

      <div className="space-y-8">
        <Setting
          label="Theme"
          description="Match your system, or override."
        >
          <RadioGroup
            ariaLabel="Theme"
            value={theme}
            onChange={(v) => setTheme(v)}
            options={[
              { value: "system", label: "System" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </Setting>

        <Setting
          label="Reduce motion"
          description="Override your system preference and minimize animations."
          right={
            <Toggle
              ariaLabel="Reduce motion"
              checked={reduceMotion}
              onChange={(v) => setReduceMotion(v)}
            />
          }
        />

        <Setting
          label="Default page"
          description="Where to land when you open DevTrack."
        >
          <RadioGroup
            ariaLabel="Default page"
            value={defaultPage}
            onChange={(v) => setDefaultPage(v)}
            options={[
              { value: "board", label: "Board" },
              { value: "inbox", label: "Inbox" },
              { value: "reports", label: "Reports" },
            ]}
          />
        </Setting>
      </div>
    </section>
  );
}

function Setting({
  label,
  description,
  children,
  right,
}: {
  label: string;
  description: string;
  children?: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-start sm:gap-6">
      <div>
        <h3 className="text-sm font-medium text-text">{label}</h3>
        <p className="mt-0.5 max-w-[50ch] text-xs text-text-muted">{description}</p>
      </div>
      <div className="sm:justify-self-end">
        {right ?? children}
      </div>
      {children && right && (
        <div className="col-span-2 sm:col-start-1">{children}</div>
      )}
    </div>
  );
}
