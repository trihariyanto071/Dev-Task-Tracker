// Board filter bar. Sits between the topbar and the column scroll area.
//
// At-rest (no filter applied): a single ghost "+ Filter" affordance.
// Active: chips per applied dimension + add-more "+" + match count + clear-all.
//
// Two interaction surfaces:
// (a) Per-chip: click chip body → multi-select picker for THAT dimension.
//     Click × → clear THAT dimension. Reuses FilterChip + OptionRow.
// (b) AddFilterMenu: "+ Filter" / "+" → two-level dropdown.
//     L1 = dimension list (only inactive dimensions); L2 = multi-select for
//     the chosen dimension, with a back button to return to L1.
//
// `f` opens AddFilterMenu when no input/modal is focused (BoardClient owns
// the global hotkey and dispatches "devtrack:open-filter").

"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronDown, Filter, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import {
  ME_SENTINEL,
  activeDimensionCount,
  isEmptyFilter,
  summariseValues,
  type BoardFilter,
} from "@/lib/board-filter";
import {
  PRIORITY_LABEL,
  TYPE_LABEL,
  type Priority,
  type TaskType,
} from "@/lib/types";

const PRIORITY_OPTIONS: Priority[] = ["URGENT", "HIGH", "MEDIUM", "LOW"];
const TYPE_OPTIONS: TaskType[] = ["BUG", "FEATURE", "CHORE", "REFACTOR"];
const UNASSIGNED_SENTINEL = "unassigned";

type Member = { id: string; name: string; initials: string; hue: number };

type Dimension = "assignee" | "priority" | "type" | "label";

const DIMENSION_LABEL: Record<Dimension, string> = {
  assignee: "Assignee",
  priority: "Priority",
  type: "Type",
  label: "Label",
};

const ALL_DIMENSIONS: Dimension[] = ["assignee", "priority", "type", "label"];

type Props = {
  filter: BoardFilter;
  onChange: (next: BoardFilter) => void;
  team: Member[];
  /** Labels currently used across the board's tasks. Sorted, deduped. */
  availableLabels: string[];
  totalCount: number;
  matchedCount: number;
  currentUserId: string | null;
};

export function FilterBar(props: Props) {
  const { filter, totalCount, matchedCount } = props;
  const empty = isEmptyFilter(filter);
  const dimCount = activeDimensionCount(filter);

  const activeDims: Dimension[] = ALL_DIMENSIONS.filter((d) =>
    isDimensionActive(filter, d, props.availableLabels.length),
  );
  const inactiveDims: Dimension[] = ALL_DIMENSIONS.filter(
    (d) => !isDimensionActive(filter, d, props.availableLabels.length),
  );

  function clearAll() {
    props.onChange({ assigneeIds: [], priorities: [], types: [], labels: [] });
  }

  return (
    <div
      className="flex min-h-9 flex-wrap items-center gap-1.5 border-b border-border-soft bg-bg px-3 py-1.5 sm:px-4"
      role="toolbar"
      aria-label="Board filters"
    >
      {/* Active chips first (only renders for active dimensions). */}
      {activeDims.map((d) => (
        <ActiveChip key={d} dim={d} {...props} />
      ))}

      {/* AddFilterMenu position is stable across empty↔active transitions —
          keeps its open/drill state intact while the user adds values. The
          `ghost` prop controls only the button styling. */}
      <AddFilterMenu
        inactiveDims={inactiveDims}
        {...props}
        ghost={empty}
      />

      {/* Right-aligned: match count + clear-all. Hidden when filter is empty
          (the bar is "+ Filter" only at rest, no need for the meta). */}
      {!empty && (
        <div className="ml-auto flex items-center gap-3 text-2xs nums">
          <span
            className={cn(
              matchedCount === 0 && totalCount > 0
                ? "text-priority-high"
                : "text-text-faint",
            )}
          >
            {matchedCount === totalCount ? (
              <>
                {totalCount} {totalCount === 1 ? "task" : "tasks"}
              </>
            ) : (
              <>
                {matchedCount} of {totalCount} match
              </>
            )}
          </span>
          {dimCount > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="text-text-muted underline-offset-2 transition-colors duration-120 ease-out-quart hover:text-text hover:underline"
            >
              Clear all
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function isDimensionActive(
  filter: BoardFilter,
  dim: Dimension,
  availableLabelCount: number,
): boolean {
  if (dim === "assignee") return filter.assigneeIds.length > 0;
  if (dim === "priority") return filter.priorities.length > 0;
  if (dim === "type") return filter.types.length > 0;
  if (dim === "label") return filter.labels.length > 0;
  return false;
  // availableLabelCount used by the AddFilterMenu to skip the label dimension
  // entirely when no labels exist on the board (don't dangle an unusable
  // option in the dropdown). Not needed here for active state.
  void availableLabelCount;
}

// ── Add-filter menu ──────────────────────────────────────────────────────
// Two-level dropdown: L1 = pick dimension, L2 = multi-select that dimension's
// values. The button (`+ Filter` ghost or `+` chip) opens it; back arrow
// returns to L1. Outside-click / Esc closes.

function AddFilterMenu({
  inactiveDims,
  filter,
  onChange,
  team,
  availableLabels,
  currentUserId,
  ghost,
}: Props & { inactiveDims: Dimension[]; ghost: boolean }) {
  const [open, setOpen] = useState(false);
  const [drillDim, setDrillDim] = useState<Dimension | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  // Outside-click / Esc close.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setDrillDim(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (drillDim) setDrillDim(null);
        else setOpen(false);
      }
    };
    const id = window.setTimeout(() => {
      window.addEventListener("click", onClick);
      window.addEventListener("keydown", onKey);
    }, 0);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, drillDim]);

  // Global `f` hotkey (BoardClient dispatches this via window event).
  useEffect(() => {
    const onOpen = () => {
      // Close any nested picker first; reset to L1.
      setDrillDim(null);
      setOpen(true);
    };
    window.addEventListener("devtrack:open-filter", onOpen);
    return () => window.removeEventListener("devtrack:open-filter", onOpen);
  }, []);

  // If user clears every dimension while at L2 of a now-active one, pop back.
  useEffect(() => {
    if (drillDim && !inactiveDims.includes(drillDim)) {
      // Dimension just got values OR was never inactive. Either way safe to L1.
      setDrillDim(null);
    }
  }, [drillDim, inactiveDims]);

  // Filter out the "label" dimension when there are no labels at all on the
  // board — better to hide than to dangle an unusable choice.
  const offered = inactiveDims.filter(
    (d) => d !== "label" || availableLabels.length > 0,
  );

  if (offered.length === 0 && !open) return null;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setDrillDim(null);
          setOpen((v) => !v);
        }}
        title={ghost ? "Filter board (F)" : "Add another filter (F)"}
        // Solid border + surface bg + text-muted. Earlier ghost variant
        // (border-dashed border-border-soft text-text-faint) overshot
        // "quiet by default" into invisible — users couldn't see the
        // entry point to the filter feature.
        className={cn(
          "inline-flex h-7 items-center gap-1.5 rounded border px-2 text-xs transition-colors duration-120 ease-out-quart",
          "border-border bg-surface text-text-muted hover:bg-surface-2 hover:text-text",
        )}
      >
        {ghost ? <Filter size={11} /> : <Plus size={11} />}
        <span>{ghost ? "Filter" : "Add filter"}</span>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 top-full z-30 mt-1 min-w-[14rem] overflow-hidden rounded-md border border-border bg-surface shadow-ambient animate-fade-in"
        >
          {drillDim ? (
            <DrilledPicker
              dim={drillDim}
              filter={filter}
              onChange={onChange}
              team={team}
              availableLabels={availableLabels}
              currentUserId={currentUserId}
              onBack={() => setDrillDim(null)}
            />
          ) : (
            <ul className="py-1">
              <li className="px-2.5 pb-1 pt-1.5 text-2xs font-medium text-text-faint">
                Filter by
              </li>
              {offered.map((d) => (
                <li key={d}>
                  <button
                    type="button"
                    role="option"
                    onClick={() => setDrillDim(d)}
                    className="flex w-full items-center px-2.5 py-1.5 text-left text-xs text-text hover:bg-surface-2"
                  >
                    {DIMENSION_LABEL[d]}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// L2 of the AddFilterMenu — picker body for the chosen dimension. Renders the
// same multi-select listbox used in chip pickers, prefixed with a back button.
function DrilledPicker({
  dim,
  filter,
  onChange,
  team,
  availableLabels,
  currentUserId,
  onBack,
}: {
  dim: Dimension;
  filter: BoardFilter;
  onChange: (next: BoardFilter) => void;
  team: Member[];
  availableLabels: string[];
  currentUserId: string | null;
  onBack: () => void;
}) {
  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        className="flex w-full items-center gap-1.5 border-b border-border-soft px-2.5 py-1.5 text-2xs font-medium text-text-muted hover:bg-surface-2 hover:text-text"
      >
        <ArrowLeft size={11} />
        <span>{DIMENSION_LABEL[dim]}</span>
      </button>
      <DimensionListbox
        dim={dim}
        filter={filter}
        onChange={onChange}
        team={team}
        availableLabels={availableLabels}
        currentUserId={currentUserId}
      />
    </div>
  );
}

// ── Active chip (per applied dimension) ──────────────────────────────────

function ActiveChip({
  dim,
  filter,
  onChange,
  team,
  availableLabels,
  currentUserId,
}: Props & { dim: Dimension }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const id = window.setTimeout(() => {
      window.addEventListener("click", onClick);
      window.addEventListener("keydown", onKey);
    }, 0);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function clear() {
    if (dim === "assignee") onChange({ ...filter, assigneeIds: [] });
    else if (dim === "priority") onChange({ ...filter, priorities: [] });
    else if (dim === "type") onChange({ ...filter, types: [] });
    else onChange({ ...filter, labels: [] });
    setOpen(false);
  }

  const summary = summariseFor(dim, filter, team, currentUserId);

  return (
    <div ref={wrapRef} className="relative">
      <div
        className={cn(
          "inline-flex h-7 items-center rounded border bg-surface text-xs transition-colors duration-120 ease-out-quart",
          // Tier 2 (popover anchor): subtle accent border + surface-2 bg.
          // The dropdown popover beneath does the heavy "I'm open" lifting;
          // the chip just needs to feel "stuck open" without competing with
          // Tier 1 (full border-accent-ring on cards / search / editing).
          open
            ? "border-accent-ring/30 bg-surface-2"
            : "border-border hover:bg-surface-2",
        )}
      >
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="listbox"
          className="inline-flex h-full items-center gap-1.5 pl-2 pr-1 text-text"
        >
          <span className="text-text-muted">{DIMENSION_LABEL[dim]}:</span>
          <span className="font-medium">{summary}</span>
          <ChevronDown size={11} className="text-text-faint" />
        </button>
        <button
          type="button"
          onClick={clear}
          aria-label={`Clear ${DIMENSION_LABEL[dim]} filter`}
          className="inline-flex h-full items-center pl-1 pr-1.5 text-text-faint hover:text-text"
        >
          <X size={11} />
        </button>
      </div>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 top-full z-30 mt-1 min-w-[14rem] max-w-[20rem] overflow-hidden rounded-md border border-border bg-surface shadow-ambient animate-fade-in"
        >
          <DimensionListbox
            dim={dim}
            filter={filter}
            onChange={onChange}
            team={team}
            availableLabels={availableLabels}
            currentUserId={currentUserId}
          />
        </div>
      )}
    </div>
  );
}

// ── Generic listbox per dimension ─────────────────────────────────────────

function DimensionListbox({
  dim,
  filter,
  onChange,
  team,
  availableLabels,
  currentUserId,
}: {
  dim: Dimension;
  filter: BoardFilter;
  onChange: (next: BoardFilter) => void;
  team: Member[];
  availableLabels: string[];
  currentUserId: string | null;
}) {
  if (dim === "assignee") {
    return (
      <AssigneeListbox
        filter={filter}
        onChange={onChange}
        team={team}
        currentUserId={currentUserId}
      />
    );
  }
  if (dim === "priority") {
    return <PriorityListbox filter={filter} onChange={onChange} />;
  }
  if (dim === "type") {
    return <TypeListbox filter={filter} onChange={onChange} />;
  }
  return (
    <LabelListbox
      filter={filter}
      onChange={onChange}
      availableLabels={availableLabels}
    />
  );
}

function AssigneeListbox({
  filter,
  onChange,
  team,
  currentUserId,
}: {
  filter: BoardFilter;
  onChange: (next: BoardFilter) => void;
  team: Member[];
  currentUserId: string | null;
}) {
  function toggle(value: string) {
    const has = filter.assigneeIds.includes(value);
    onChange({
      ...filter,
      assigneeIds: has
        ? filter.assigneeIds.filter((v) => v !== value)
        : [...filter.assigneeIds, value],
    });
  }

  return (
    <ul className="max-h-72 overflow-y-auto py-1">
      {currentUserId && (
        <li>
          <OptionRow
            selected={filter.assigneeIds.includes(ME_SENTINEL)}
            onClick={() => toggle(ME_SENTINEL)}
          >
            <span className="font-medium">Me</span>
          </OptionRow>
        </li>
      )}
      <li>
        <OptionRow
          selected={filter.assigneeIds.includes(UNASSIGNED_SENTINEL)}
          onClick={() => toggle(UNASSIGNED_SENTINEL)}
        >
          <span className="text-text-muted">Unassigned</span>
        </OptionRow>
      </li>
      <li className="my-1 h-px bg-border-soft" aria-hidden />
      {team.map((m) => (
        <li key={m.id}>
          <OptionRow
            selected={filter.assigneeIds.includes(m.id)}
            onClick={() => toggle(m.id)}
          >
            <span className="inline-flex items-center gap-1.5">
              <Avatar size="xs" initials={m.initials} hue={m.hue} />
              <span>{m.name}</span>
            </span>
          </OptionRow>
        </li>
      ))}
    </ul>
  );
}

function PriorityListbox({
  filter,
  onChange,
}: {
  filter: BoardFilter;
  onChange: (next: BoardFilter) => void;
}) {
  function toggle(p: Priority) {
    const has = filter.priorities.includes(p);
    onChange({
      ...filter,
      priorities: has
        ? filter.priorities.filter((v) => v !== p)
        : [...filter.priorities, p],
    });
  }
  return (
    <ul className="py-1">
      {PRIORITY_OPTIONS.map((p) => (
        <li key={p}>
          <OptionRow
            selected={filter.priorities.includes(p)}
            onClick={() => toggle(p)}
          >
            {PRIORITY_LABEL[p]}
          </OptionRow>
        </li>
      ))}
    </ul>
  );
}

function TypeListbox({
  filter,
  onChange,
}: {
  filter: BoardFilter;
  onChange: (next: BoardFilter) => void;
}) {
  function toggle(t: TaskType) {
    const has = filter.types.includes(t);
    onChange({
      ...filter,
      types: has ? filter.types.filter((v) => v !== t) : [...filter.types, t],
    });
  }
  return (
    <ul className="py-1">
      {TYPE_OPTIONS.map((t) => (
        <li key={t}>
          <OptionRow
            selected={filter.types.includes(t)}
            onClick={() => toggle(t)}
          >
            {TYPE_LABEL[t]}
          </OptionRow>
        </li>
      ))}
    </ul>
  );
}

function LabelListbox({
  filter,
  onChange,
  availableLabels,
}: {
  filter: BoardFilter;
  onChange: (next: BoardFilter) => void;
  availableLabels: string[];
}) {
  const [search, setSearch] = useState("");
  const filtered = search.trim()
    ? availableLabels.filter((l) =>
        l.toLowerCase().includes(search.toLowerCase()),
      )
    : availableLabels;

  function toggle(label: string) {
    const has = filter.labels.includes(label);
    onChange({
      ...filter,
      labels: has
        ? filter.labels.filter((v) => v !== label)
        : [...filter.labels, label],
    });
  }

  return (
    <div>
      <div className="border-b border-border-soft px-2 py-1.5">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search labels…"
          data-1p-ignore="true"
          data-gramm="false"
          className="h-6 w-full border-0 bg-transparent text-xs text-text placeholder:text-text-faint focus:outline-none"
        />
      </div>
      <ul className="max-h-60 overflow-y-auto py-1">
        {filtered.length === 0 ? (
          <li className="px-2.5 py-2 text-xs text-text-faint">
            No labels match.
          </li>
        ) : (
          filtered.map((l) => (
            <li key={l}>
              <OptionRow
                selected={filter.labels.includes(l)}
                onClick={() => toggle(l)}
              >
                <span className="font-mono text-2xs">{l}</span>
              </OptionRow>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}

// Reusable list-row (multi-select option). Checkbox-style tick.
function OptionRow({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onClick}
      className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs text-text hover:bg-surface-2"
    >
      <span
        aria-hidden
        className={cn(
          "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border",
          selected ? "border-accent bg-accent-soft" : "border-border-soft",
        )}
      >
        {selected && <Check size={9} className="text-accent" />}
      </span>
      <span className="flex-1 truncate">{children}</span>
    </button>
  );
}

// Per-dimension chip summary text.
function summariseFor(
  dim: Dimension,
  filter: BoardFilter,
  team: Member[],
  currentUserId: string | null,
): string {
  if (dim === "assignee") {
    const names = filter.assigneeIds.map((id) => {
      if (id === ME_SENTINEL) return "Me";
      if (id === UNASSIGNED_SENTINEL) return "Unassigned";
      if (id === currentUserId) return "Me";
      const m = team.find((x) => x.id === id);
      return m?.name ?? "Unknown";
    });
    return summariseValues(names);
  }
  if (dim === "priority") {
    return summariseValues(filter.priorities.map((p) => PRIORITY_LABEL[p]));
  }
  if (dim === "type") {
    return summariseValues(filter.types.map((t) => TYPE_LABEL[t]));
  }
  return summariseValues(filter.labels);
}
