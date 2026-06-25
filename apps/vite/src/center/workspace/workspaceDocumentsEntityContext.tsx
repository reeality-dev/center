import type { ReactNode } from "react";
import { FiCheck } from "react-icons/fi";

import { ContentContext } from "./WorkspaceUiPrimitives.js";
import {
  datetimeLocalValueToIsoString,
  formatWorkspaceDate,
  isoStringToDatetimeLocalValue,
  resolveWorkspaceDocumentTimeIso,
} from "./workspaceDocumentTime.js";
import {
  isFormDocument,
  type WorkspaceDocument,
  type WorkspaceDocumentSchedule,
} from "./workspaceDocumentsModel.js";

const mutedTextStyle = {
  color: "var(--workspace-text-muted)",
  fontSize: "0.78rem",
} as const;

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function formatLastUpdatedLabel(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Last updated —";
  }
  const now = Date.now();
  const ageMs = now - date.getTime();
  if (ageMs >= 0 && ageMs < SEVEN_DAYS_MS) {
    const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
    const diffSec = Math.round((date.getTime() - now) / 1000);
    const diffMin = Math.round(diffSec / 60);
    const diffHr = Math.round(diffMin / 60);
    const diffDay = Math.round(diffHr / 24);
    let relative: string;
    if (Math.abs(diffSec) < 60) {
      relative = rtf.format(diffSec, "second");
    } else if (Math.abs(diffMin) < 60) {
      relative = rtf.format(diffMin, "minute");
    } else if (Math.abs(diffHr) < 24) {
      relative = rtf.format(diffHr, "hour");
    } else {
      relative = rtf.format(diffDay, "day");
    }
    return `Last updated ${relative}`;
  }
  const absolute = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
  return `Last updated ${absolute}`;
}

export type WorkspaceDocumentEntityContext = {
  document: WorkspaceDocument;
  availableTags: readonly string[];
  isActive: boolean;
  isPreviewingRevision: boolean;
  isReadOnly: boolean;
  persistUi: "idle" | "saving" | "saved";
  branchActionRow: ReactNode;
  tagRowEnd?: ReactNode;
  onUpdateTime: (timeIso: string) => void;
  onUpdateTags: (nextTags: string[]) => void;
  onUpdateSchedule: (schedule: WorkspaceDocumentSchedule) => void;
};

export function workspaceDocumentEntityType(document: WorkspaceDocument): string {
  if (document.formSubmission) {
    return "center.formSubmission";
  }
  if (isFormDocument(document)) {
    return "center.form";
  }
  return "center.document";
}

export function WorkspaceDocumentHeaderMetaContextRow({
  document,
  isActive,
  isPreviewingRevision,
  isReadOnly,
  persistUi,
  onUpdateTime,
}: WorkspaceDocumentEntityContext) {
  return (
    <ContentContext style={{ background: "var(--workspace-panel)" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "0.4rem",
          rowGap: "0.35rem",
          width: "100%",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.4rem",
            alignItems: "center",
            minWidth: 0,
          }}
        >
          <span style={{ ...mutedTextStyle, fontSize: "0.72rem" }}>
            {isPreviewingRevision && isActive ? "Previewing revision" : formatLastUpdatedLabel(document.updatedAt)}
          </span>
          {isActive && persistUi === "saving" ? (
            <span
              aria-live="polite"
              aria-label="Saving"
              title="Saving..."
              style={{
                display: "inline-flex",
                alignItems: "center",
                color: "var(--workspace-text-muted)",
              }}
            >
              <svg
                className="center-workspace-persist-spin"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="9"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray="14 46"
                />
              </svg>
            </span>
          ) : null}
          {isActive && persistUi === "saved" ? (
            <span
              aria-live="polite"
              aria-label="Saved"
              title="Saved"
              style={{
                display: "inline-flex",
                alignItems: "center",
                color: "var(--workspace-accent-green)",
              }}
            >
              <FiCheck aria-hidden size={14} strokeWidth={2.5} />
            </span>
          ) : null}
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.4rem",
            alignItems: "center",
            flexShrink: 0,
            marginLeft: "auto",
          }}
        >
          <span style={{ ...mutedTextStyle, fontSize: "0.72rem" }}>Time</span>
          {isActive && !isReadOnly ? (
            <input
              type="datetime-local"
              aria-label="Document timeline time"
              title="When this document appears on the workspace timeline (separate from last edited)"
              value={isoStringToDatetimeLocalValue(resolveWorkspaceDocumentTimeIso(document))}
              onChange={(event) => onUpdateTime(datetimeLocalValueToIsoString(event.currentTarget.value))}
              style={{
                fontSize: "0.72rem",
                padding: "0.12rem 0.28rem",
                borderRadius: "0.25rem",
                border: "1px solid var(--workspace-border)",
                background: "var(--workspace-panel-quiet)",
                color: "var(--workspace-text)",
                maxWidth: "100%",
              }}
            />
          ) : (
            <span style={{ ...mutedTextStyle, fontSize: "0.72rem" }}>
              {formatWorkspaceDate(resolveWorkspaceDocumentTimeIso(document))}
            </span>
          )}
        </div>
      </div>
    </ContentContext>
  );
}
