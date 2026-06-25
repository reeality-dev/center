import { useCallback, useState } from "react";
import type { MouseEvent } from "react";
import { FiChevronDown, FiX } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import {
  formatWorkspaceDocumentsYmdCompact,
  formatWorkspaceDocumentsYmdExpanded,
} from "./workspaceDocumentTime.js";

export type WorkspaceDocumentsDateFilterProps = {
  dateFrom: string | null;
  dateTo: string | null;
  onClear: () => void;
};

export function WorkspaceDocumentsDateFilter({
  dateFrom,
  dateTo,
  onClear,
}: WorkspaceDocumentsDateFilterProps) {
  const [expanded, setExpanded] = useState(false);

  const fromC = formatWorkspaceDocumentsYmdCompact(dateFrom);
  const toC = formatWorkspaceDocumentsYmdCompact(dateTo);
  const fromE = formatWorkspaceDocumentsYmdExpanded(dateFrom);
  const toE = formatWorkspaceDocumentsYmdExpanded(dateTo);

  const sameDay = dateFrom != null && dateTo != null && dateFrom === dateTo;

  const toggleExpanded = useCallback(() => {
    setExpanded((v) => !v);
  }, []);

  const onClearClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      onClear();
    },
    [onClear],
  );

  return (
    <div className="flex min-w-0 shrink-0 flex-col overflow-hidden rounded-[0.45rem] border border-[var(--workspace-border)] bg-[rgba(34,211,238,0.05)]">
      <div className="flex min-w-0 items-center gap-0.5 pr-0.5">
        <WorkspaceButton
          appearance="custom"
          type="button"
          aria-expanded={expanded}
          aria-label={expanded ? "Hide date filter details" : "Show date filter details"}
          onClick={toggleExpanded}
          className="flex min-h-8 min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-l-[0.35rem] border-0 bg-transparent py-0.5 pl-1.5 pr-0.5 text-left outline-none transition hover:bg-[rgba(34,211,238,0.08)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--workspace-tool-active-outline)]"
          icon={
            <FiChevronDown
              size={14}
              aria-hidden
              className={`shrink-0 text-[var(--workspace-text-muted)] transition-transform duration-150 ease-out ${
                expanded ? "rotate-180" : ""
              }`}
            />
          }
        >
          <div className="min-w-0 flex-1">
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
          </div>
        </WorkspaceButton>
        <WorkspaceButton
          type="button"
          appearance="chrome"
          title="Clear date filter"
          aria-label="Clear date filter"
          onClick={onClearClick}
          icon={<FiX size={14} aria-hidden />}
        />
      </div>
      {expanded ? (
        <div
          className="border-t border-[var(--workspace-border)] bg-[rgba(12,14,18,0.35)] px-2.5 py-2 text-[0.72rem] leading-snug"
          role="region"
          aria-label="Date filter details"
        >
          {dateFrom != null && fromE ? (
            <div>
              <div className="text-[0.58rem] font-semibold text-[var(--workspace-text-muted)]">
                From
              </div>
              <div className="text-[var(--workspace-text-soft)]">{fromE}</div>
            </div>
          ) : null}
          {dateTo != null && toE ? (
            <div className={dateFrom != null ? "mt-2" : ""}>
              <div className="text-[0.58rem] font-semibold text-[var(--workspace-text-muted)]">
                To
              </div>
              <div className="text-[var(--workspace-text-soft)]">{toE}</div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
