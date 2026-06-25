import {
  useCallback,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { FiX } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import { DevComponent } from "./DevComponent.js";

const WORKSPACE_PAGE_SPLIT_MIN_VIEW_WIDTH_PX = 28;
const WORKSPACE_PAGE_SPLIT_GUTTER_WIDTH_PX = 10;
export const WORKSPACE_PAGE_SPLIT_TAB_HEIGHT_PX = 24;

export type WorkspacePageSplitView = {
  id: string;
  title?: ReactNode;
  closeLabel?: string;
  onClose?: () => void;
  children: ReactNode;
};

function normalizeSizes(count: number, sizes: readonly number[] | undefined): number[] {
  if (count <= 0) {
    return [];
  }
  const fallback = 100 / count;
  const raw = Array.from({ length: count }, (_, index) => {
    const size = sizes?.[index];
    return typeof size === "number" && Number.isFinite(size) && size > 0 ? size : fallback;
  });
  const total = raw.reduce((sum, size) => sum + size, 0);
  return total > 0 ? raw.map((size) => (size / total) * 100) : raw.map(() => fallback);
}

export function equalWorkspacePageSplitSizes(count: number): number[] {
  return normalizeSizes(count, undefined);
}

export function WorkspacePageSplit({
  views,
  sizes,
  onSizesChange,
  minViewWidthPx = WORKSPACE_PAGE_SPLIT_MIN_VIEW_WIDTH_PX,
}: {
  views: readonly WorkspacePageSplitView[];
  sizes?: readonly number[];
  onSizesChange?: (sizes: number[]) => void;
  minViewWidthPx?: number;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dragSizes, setDragSizes] = useState<number[] | null>(null);
  const effectiveSizes = normalizeSizes(views.length, dragSizes ?? sizes);

  const startResize = useCallback(
    (index: number, event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) {
        return;
      }
      const container = containerRef.current;
      if (!container) {
        return;
      }
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) {
        return;
      }
      event.preventDefault();
      const startX = event.clientX;
      const startSizes = [...effectiveSizes];
      const gutterWidthPx = Math.max(0, views.length - 1) * WORKSPACE_PAGE_SPLIT_GUTTER_WIDTH_PX;
      const paneWidthPx = Math.max(1, rect.width - gutterWidthPx);
      const minPct = (Math.min(minViewWidthPx, paneWidthPx) / paneWidthPx) * 100;

      const onMove = (moveEvent: PointerEvent) => {
        const deltaPct = ((moveEvent.clientX - startX) / paneWidthPx) * 100;
        const leftStart = startSizes[index] ?? 0;
        const rightStart = startSizes[index + 1] ?? 0;
        const pairTotal = leftStart + rightStart;
        const pairMinPct = Math.min(minPct, pairTotal / 2);
        const nextLeft = Math.max(pairMinPct, Math.min(pairTotal - pairMinPct, leftStart + deltaPct));
        const nextRight = pairTotal - nextLeft;
        const next = [...startSizes];
        next[index] = nextLeft;
        next[index + 1] = nextRight;
        setDragSizes(normalizeSizes(views.length, next));
      };

      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        setDragSizes((current) => {
          if (current) {
            onSizesChange?.(normalizeSizes(views.length, current));
          }
          return null;
        });
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    },
    [effectiveSizes, minViewWidthPx, onSizesChange, views.length],
  );

  if (views.length === 0) {
    return null;
  }

  return (
    <DevComponent name="WorkspacePageSplit">
      <div ref={containerRef} className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
        {views.map((view, index) => (
          <div key={view.id} className="contents">
            <div
              className="relative flex min-h-0 min-w-0 flex-col overflow-hidden pt-6"
              style={{ flex: `${effectiveSizes[index] ?? 0} 1 0` }}
            >
              {view.title != null || view.onClose ? (
                <div
                  className="workspace-page-split__tab absolute left-3 top-0 z-10 inline-flex h-6 w-fit max-w-[calc(100%-1.5rem)] items-center rounded-t-[0.45rem] border border-b-0 border-[var(--workspace-border)] bg-[var(--workspace-panel)] px-2 shadow-[0_-4px_14px_rgba(0,0,0,0.18)]"
                >
                  <h2 className="min-w-0 truncate text-[0.69rem] font-semibold leading-none text-[var(--workspace-text-soft)]">
                    {view.title}
                  </h2>
                  {view.onClose ? (
                    <WorkspaceButton
                      type="button"
                      appearance="chrome"
                      aria-label={view.closeLabel ?? "Close split"}
                      title={view.closeLabel ?? "Close split"}
                      onClick={view.onClose}
                      className="workspace-page-split__tab-close"
                      style={{ width: "1.2rem", height: "1.2rem", minHeight: "1.2rem", padding: 0 }}
                    >
                      <FiX size={12} aria-hidden />
                    </WorkspaceButton>
                  ) : null}
                </div>
              ) : null}
              <div className="absolute inset-x-0 bottom-0 top-6 min-h-0 min-w-0 overflow-hidden">
                <div className="absolute inset-0 flex min-h-0 min-w-0 flex-col overflow-hidden">
                  {view.children}
                </div>
              </div>
            </div>
            {index < views.length - 1 ? (
              <div
                role="separator"
                aria-orientation="vertical"
                title="Drag to resize pages. Double-click to reset."
                className="relative shrink-0 cursor-col-resize before:absolute before:inset-y-0 before:left-1/2 before:w-px before:-translate-x-1/2 before:bg-transparent before:transition hover:before:w-0.5 hover:before:bg-[rgba(34,211,238,0.55)]"
                onPointerDown={(event) => startResize(index, event)}
                onDoubleClick={() => onSizesChange?.(equalWorkspacePageSplitSizes(views.length))}
                style={{ width: `${WORKSPACE_PAGE_SPLIT_GUTTER_WIDTH_PX}px` }}
              />
            ) : null}
          </div>
        ))}
      </div>
      <style>{`
        .workspace-page-split__tab-close {
          width: 0 !important;
          opacity: 0;
          overflow: hidden;
          pointer-events: none;
          transform: scale(0.82);
          margin-left: 0;
          transition: width 120ms ease, margin-left 120ms ease, opacity 120ms ease, transform 120ms ease;
        }
        .workspace-page-split__tab:hover .workspace-page-split__tab-close,
        .workspace-page-split__tab:focus-within .workspace-page-split__tab-close {
          width: 1.2rem !important;
          margin-left: 0.25rem;
          opacity: 1;
          pointer-events: auto;
          transform: scale(1);
        }
      `}</style>
    </DevComponent>
  );
}
