import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiChevronDown } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import { DevComponent } from "./DevComponent.js";
import { WORKSPACE_PORTAL_THEME } from "./workspaceChromeStyles.js";
import {
  formatLocalDateYyyyMmDd,
  formatWorkspaceDocumentsYmdCompact,
} from "./workspaceDocumentTime.js";

function dateInputValueFromIso(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateInputToIso(value: string, endOfDay: boolean): string {
  const [yearRaw, monthRaw, dayRaw] = value.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  const day = Number(dayRaw);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    const fallback = new Date();
    return fallback.toISOString();
  }
  const date = new Date(year, month - 1, day);
  if (endOfDay) {
    date.setHours(23, 59, 59, 999);
  } else {
    date.setHours(0, 0, 0, 0);
  }
  return date.toISOString();
}

function isoToYmd(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return null;
  }
  return formatLocalDateYyyyMmDd(d);
}

export type WorkspaceTimeRangePopoverProps = {
  startIso: string;
  endIso: string;
  onRangeChange: (next: { startIso: string; endIso: string }) => void | Promise<void>;
  /** Accessible name for the trigger (e.g. “Dashboard date range”). */
  ariaLabel?: string;
};

/**
 * Compact **from → to** summary (same typography as `WorkspaceDocumentsDateFilter`); click opens a
 * fixed popover with start/end `type="date"` fields and Apply. Use for toolbars that should not
 * show two bare date inputs side by side.
 */
export function WorkspaceTimeRangePopover({
  startIso,
  endIso,
  onRangeChange,
  ariaLabel = "Date range",
}: WorkspaceTimeRangePopoverProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(() => dateInputValueFromIso(startIso));
  const [draftEnd, setDraftEnd] = useState(() => dateInputValueFromIso(endIso));
  const [panelStyle, setPanelStyle] = useState<{
    top: number;
    left: number;
    minWidth: number;
  } | null>(null);

  const labelId = useId();

  const startYmd = isoToYmd(startIso);
  const endYmd = isoToYmd(endIso);
  const fromC = formatWorkspaceDocumentsYmdCompact(startYmd);
  const toC = formatWorkspaceDocumentsYmdCompact(endYmd);
  const sameDay = startYmd != null && endYmd != null && startYmd === endYmd;

  const syncDraftFromProps = useCallback(() => {
    setDraftStart(dateInputValueFromIso(startIso));
    setDraftEnd(dateInputValueFromIso(endIso));
  }, [startIso, endIso]);

  useEffect(() => {
    if (open) {
      syncDraftFromProps();
    }
  }, [open, syncDraftFromProps]);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) {
      setPanelStyle(null);
      return;
    }
    const el = triggerRef.current;
    const r = el.getBoundingClientRect();
    const minW = Math.max(r.width, 260);
    let left = r.left;
    const top = r.bottom + 6;
    const pad = 8;
    if (left + minW > window.innerWidth - pad) {
      left = Math.max(pad, window.innerWidth - pad - minW);
    }
    setPanelStyle({ top, left, minWidth: minW });
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    function onScroll() {
      setOpen(false);
    }
    function onResize() {
      setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onPointerDown(event: PointerEvent) {
      const t = event.target as Node;
      if (triggerRef.current?.contains(t)) {
        return;
      }
      if (panelRef.current?.contains(t)) {
        return;
      }
      setOpen(false);
    }
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  async function apply() {
    let a = draftStart;
    let b = draftEnd;
    if (a > b) {
      [a, b] = [b, a];
    }
    const nextStart = dateInputToIso(a, false);
    const nextEnd = dateInputToIso(b, true);
    await onRangeChange({ startIso: nextStart, endIso: nextEnd });
    setOpen(false);
  }

  /** Portaled under `document.body`: avoid `var(--workspace-*)` — those vars live on the workspace shell. */
  const portalFieldClass =
    "w-full box-border rounded-[0.4rem] border px-2 py-2 text-[0.86rem] outline-none";

  return (
    <DevComponent name="WorkspaceTimeRangePopover" layout="shrink">
      <div className="relative flex min-w-0 shrink-0 flex-col overflow-visible rounded-[0.45rem] border border-[var(--workspace-border)] bg-[rgba(34,211,238,0.05)]">
        <WorkspaceButton
          appearance="custom"
          ref={triggerRef}
          type="button"
          id={labelId}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={ariaLabel}
          onClick={() => setOpen((v) => !v)}
          icon={
            <FiChevronDown
              size={14}
              aria-hidden
              className={`shrink-0 text-[var(--workspace-text-muted)] transition-transform duration-150 ease-out ${
                open ? "rotate-180" : ""
              }`}
            />
          }
          className="flex min-h-8 min-w-0 w-full cursor-pointer items-center gap-1 rounded-[0.35rem] border-0 bg-transparent py-0.5 pl-1.5 pr-1.5 text-left outline-none transition hover:bg-[rgba(34,211,238,0.08)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--workspace-tool-active-outline)]"
        >
          <span className="block min-w-0 flex-1">
            {sameDay && fromC ? (
              <span className="block truncate font-medium tabular-nums text-[0.72rem] leading-none text-[var(--workspace-text)]">
                {fromC}
              </span>
            ) : (
              <span className="flex min-w-0 items-baseline gap-1 font-medium tabular-nums text-[0.72rem] leading-none">
                <span className="min-w-0 truncate text-[var(--workspace-text)]">{fromC ?? "…"}</span>
                <span
                  className="shrink-0 px-px text-[0.62rem] font-semibold text-[var(--workspace-text-subtle)]"
                  aria-hidden
                >
                  →
                </span>
                <span className="min-w-0 truncate text-[var(--workspace-text)]">{toC ?? "…"}</span>
              </span>
            )}
          </span>
        </WorkspaceButton>

        {open && panelStyle
          ? createPortal(
              <div
                ref={panelRef}
                role="dialog"
                aria-labelledby={labelId}
                className="fixed z-[1000] flex flex-col gap-3 rounded-[0.45rem] p-3 shadow-[0_12px_40px_rgba(0,0,0,0.45)]"
                style={{
                  top: panelStyle.top,
                  left: panelStyle.left,
                  minWidth: panelStyle.minWidth,
                  backgroundColor: WORKSPACE_PORTAL_THEME.panelBg,
                  border: `1px solid ${WORKSPACE_PORTAL_THEME.borderStrong}`,
                }}
              >
                <div className="grid gap-2 sm:grid-cols-2">
                  <label
                    className="grid gap-1 text-[0.72rem]"
                    style={{ color: WORKSPACE_PORTAL_THEME.textMuted }}
                  >
                    Start
                    <input
                      type="date"
                      value={draftStart}
                      onChange={(event) => setDraftStart(event.currentTarget.value)}
                      className={portalFieldClass}
                      style={{
                        borderColor: WORKSPACE_PORTAL_THEME.borderStrong,
                        backgroundColor: WORKSPACE_PORTAL_THEME.inputBg,
                        color: WORKSPACE_PORTAL_THEME.text,
                      }}
                    />
                  </label>
                  <label
                    className="grid gap-1 text-[0.72rem]"
                    style={{ color: WORKSPACE_PORTAL_THEME.textMuted }}
                  >
                    End
                    <input
                      type="date"
                      value={draftEnd}
                      onChange={(event) => setDraftEnd(event.currentTarget.value)}
                      className={portalFieldClass}
                      style={{
                        borderColor: WORKSPACE_PORTAL_THEME.borderStrong,
                        backgroundColor: WORKSPACE_PORTAL_THEME.inputBg,
                        color: WORKSPACE_PORTAL_THEME.text,
                      }}
                    />
                  </label>
                </div>
                <div className="flex justify-end gap-2">
                  <WorkspaceButton type="button" appearance="chrome" onClick={() => setOpen(false)}>
                    Cancel
                  </WorkspaceButton>
                  <WorkspaceButton type="button" appearance="formPrimaryAction" onClick={() => void apply()}>
                    Apply
                  </WorkspaceButton>
                </div>
              </div>,
              document.body,
            )
          : null}
      </div>
    </DevComponent>
  );
}
