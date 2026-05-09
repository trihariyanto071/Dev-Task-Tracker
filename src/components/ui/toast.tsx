// Toast layer. Single-slot top-right, fixed positioning, ambient shadow,
// dismissible. Used for transient cross-page feedback (drag failure, comment
// post failure, etc). For inline contextual feedback (e.g. Quick Capture's
// "Created DTR-X"), keep that inline — toast is for events that occur
// outside the user's current focus.

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastKind = "error" | "info";
type ToastItem = {
  id: number;
  message: string;
  kind: ToastKind;
};

type ToastCtx = {
  show: (args: { message: string; kind?: ToastKind; duration?: number }) => void;
};

const Ctx = createContext<ToastCtx | null>(null);

export function useToast(): ToastCtx {
  const ctx = useContext(Ctx);
  if (!ctx) {
    // Soft-fail: outside of provider, return a no-op. Avoids crashing pages
    // that don't mount the provider.
    return { show: () => {} };
  }
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idCounter = useRef(0);
  const timers = useRef<Map<number, number>>(new Map());

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const tid = timers.current.get(id);
    if (tid !== undefined) {
      window.clearTimeout(tid);
      timers.current.delete(id);
    }
  }, []);

  const show = useCallback<ToastCtx["show"]>(
    ({ message, kind = "info", duration = 4000 }) => {
      idCounter.current += 1;
      const id = idCounter.current;
      setToasts((prev) => [...prev, { id, message, kind }]);
      const tid = window.setTimeout(() => dismiss(id), duration);
      timers.current.set(id, tid);
    },
    [dismiss],
  );

  // Cleanup all timers on unmount.
  useEffect(() => {
    const map = timers.current;
    return () => {
      for (const tid of map.values()) window.clearTimeout(tid);
      map.clear();
    };
  }, []);

  return (
    <Ctx.Provider value={{ show }}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </Ctx.Provider>
  );
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  // Render only after mount (portal target needs document).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      className="pointer-events-none fixed right-4 top-4 z-[70] flex flex-col gap-2"
    >
      {toasts.map((t) => (
        <Toast key={t.id} item={t} onDismiss={() => onDismiss(t.id)} />
      ))}
    </div>,
    document.body,
  );
}

function Toast({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  return (
    <div
      role="status"
      className={cn(
        "pointer-events-auto inline-flex items-center gap-2 rounded-md border bg-surface px-3 py-2 text-xs shadow-ambient animate-fade-in",
        item.kind === "error" ? "border-priority-high/40" : "border-border",
      )}
    >
      {item.kind === "error" && (
        <span
          aria-hidden
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-priority-high"
        />
      )}
      <span className="text-text">{item.message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="ml-1 rounded text-text-faint hover:text-text"
      >
        <X size={12} />
      </button>
    </div>
  );
}
