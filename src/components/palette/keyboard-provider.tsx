// Mounts the global keyboard surfaces:
//   1. Cmd+K       → command palette (cmdk-driven, navigation scope)
//   2. ?           → shortcut cheat sheet
//   3. Cmd+Shift+N → quick capture modal (task creation)
//   4. g [key]     → vim-style page nav (g i / g b / g s / g r / g t)
//   5. /           → focus search input (window event 'devtrack:focus-search')
//   6. Esc         → close topmost modal (consumed locally by each modal)
//
// Surfaces are stacked: any modal > everything else. While any modal is open,
// the page's own hotkeys (n / j / k / etc.) suspend.

"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { CommandPalette } from "./command-palette";
import { ShortcutOverlay } from "./shortcut-overlay";
import { ShortcutHint } from "./shortcut-hint";
import { QuickCapture } from "./quick-capture";
import { ToastProvider } from "@/components/ui/toast";
import { useGlobalHotkey, useKeySequence, usePendingPrefix } from "@/hooks/use-global-hotkey";

type Project = { id: string; name: string; key: string } | null;
type CurrentUser = { id: string } | null;
type ProjectListItem = { id: string; key: string; name: string };

type KeyboardCtx = {
  paletteOpen: boolean;
  sheetOpen: boolean;
  captureOpen: boolean;
  openPalette: () => void;
  openSheet: () => void;
  openCapture: () => void;
  /** True when *any* keyboard surface is on top — page hotkeys should suspend. */
  surfaceOpen: boolean;
};

const Ctx = createContext<KeyboardCtx | null>(null);

export function useKeyboard() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useKeyboard must be used inside <KeyboardProvider>");
  return ctx;
}

export function KeyboardProvider({
  children,
  currentUser = null,
  currentProject = null,
  projects = [],
}: {
  children: React.ReactNode;
  /** Current user, used by Quick Capture for authorId. Optional — if missing,
   *  Quick Capture renders disabled state. */
  currentUser?: CurrentUser;
  /** Current project, used by Quick Capture default selection. */
  currentProject?: Project;
  /** All projects user can choose from in Quick Capture. */
  projects?: ProjectListItem[];
}) {
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  // Has the cheatsheet been opened at least once this session? Used to
  // auto-dismiss the ShortcutHint pill (discovery achieved → no more nag).
  const [sheetEverOpened, setSheetEverOpened] = useState(false);

  // Use Next router for sequence nav so we don't full-reload the page.
  // Falls back to location.assign for routes that genuinely need a refresh
  // (rare); keep that escape hatch in `navigateHard` below.
  const navigate = useCallback(
    (path: string) => router.push(path as never),
    [router],
  );

  const openPalette = useCallback(() => {
    setSheetOpen(false);
    setCaptureOpen(false);
    setPaletteOpen(true);
  }, []);
  const openSheet = useCallback(() => {
    setPaletteOpen(false);
    setCaptureOpen(false);
    setSheetOpen(true);
    setSheetEverOpened(true);
  }, []);
  const openCapture = useCallback(() => {
    setPaletteOpen(false);
    setSheetOpen(false);
    setCaptureOpen(true);
  }, []);

  // Cmd+K opens palette from anywhere, even inside inputs.
  useGlobalHotkey("k", openPalette, { mod: "cmd", allowInInput: true });
  // Cmd+Shift+N opens quick capture from anywhere.
  useGlobalHotkey("n", openCapture, { mod: "cmd", allowInInput: true });
  // ? opens cheat sheet. Shift+/ produces "?" — we match the printable char.
  useGlobalHotkey("?", openSheet, {});
  // / on its own focuses the topbar search. Done via a window event so
  // KeyboardProvider doesn't need a ref into TopBar.
  useGlobalHotkey(
    "/",
    () => {
      window.dispatchEvent(new CustomEvent("devtrack:focus-search"));
    },
    {},
  );

  const surfaceOpen = paletteOpen || sheetOpen || captureOpen;

  // Vim-style page-nav sequences.
  //   - g i (inbox), g s (sprints), g r (reports), g t (settings) → global
  //   - g b (board) → active project (project-scoped)
  const projKey = currentProject?.key;
  useKeySequence("g", "i", () => navigate("/inbox"), { enabled: !surfaceOpen });
  useKeySequence(
    "g",
    "b",
    () => projKey && navigate(`/p/${projKey}/board`),
    { enabled: !surfaceOpen && !!projKey },
  );
  useKeySequence("g", "s", () => navigate("/sprints"), { enabled: !surfaceOpen });
  useKeySequence("g", "r", () => navigate("/reports"), { enabled: !surfaceOpen });
  useKeySequence("g", "t", () => navigate("/settings"), { enabled: !surfaceOpen });

  const sequencePending = usePendingPrefix("g", { enabled: !surfaceOpen });

  return (
    <Ctx.Provider
      value={{
        paletteOpen,
        sheetOpen,
        captureOpen,
        openPalette,
        openSheet,
        openCapture,
        surfaceOpen,
      }}
    >
      <ToastProvider>
        {children}
        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          onShowShortcuts={openSheet}
          onNewTask={openCapture}
        />
        <ShortcutOverlay open={sheetOpen} onOpenChange={setSheetOpen} />
        <QuickCapture
          open={captureOpen}
          onOpenChange={setCaptureOpen}
          authorId={currentUser?.id ?? null}
          project={currentProject}
          projects={projects}
        />
        {sequencePending && <SequenceChip />}
        <ShortcutHint
          onOpenSheet={openSheet}
          surfaceOpen={surfaceOpen}
          sequencePending={sequencePending}
          sheetEverOpened={sheetEverOpened}
        />
      </ToastProvider>
    </Ctx.Provider>
  );
}

function SequenceChip() {
  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-[60] inline-flex items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-text-muted shadow-ambient animate-fade-in nums"
      role="status"
      aria-live="polite"
    >
      <span className="font-mono text-text">G</span>
      <span className="text-text-faint">…</span>
      <span className="text-2xs text-text-faint">i b s r t</span>
    </div>
  );
}
