import { type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";

import {
  WorkspaceEntityBoundary,
  normalizeWorkspaceEntityReference,
  type WorkspaceEntityReference,
} from "./WorkspaceEntityBoundary.js";
import { workspaceEntityTypeLabel } from "./workspaceEntityRegistry.js";

type WorkspaceEntityListItemAdapterProps = {
  entity: WorkspaceEntityReference;
  title: string;
  subtitle?: string;
  text?: string;
  path?: string;
  typeLabel?: string;
  leading?: ReactNode;
  selected?: boolean;
  height?: CSSProperties["height"];
  subtitleLineClamp?: number;
  source?: string;
  onDoubleClick?: (event: ReactMouseEvent<HTMLElement>) => void;
};

const ENTITY_LIST_ITEM_HEIGHT = "3.75rem";

function entityAccentColor(entityType: string): string {
  const normalized = entityType.toLowerCase();
  if (normalized.includes("document") || normalized.includes("form")) return "56, 189, 248";
  if (normalized.includes("file") || normalized.includes("folder")) return "167, 139, 250";
  if (normalized.includes("asset")) return "34, 211, 238";
  if (normalized.includes("chat") || normalized.includes("agent")) return "52, 211, 153";
  if (normalized.includes("request")) return "251, 191, 36";
  if (normalized.includes("query")) return "45, 212, 191";
  if (normalized.includes("widget")) return "244, 114, 182";
  if (normalized.includes("canvas")) return "96, 165, 250";
  return "148, 163, 184";
}

function compactLineStyle(lineCount: number): CSSProperties {
  return {
    minWidth: 0,
    overflow: "hidden",
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: lineCount,
    overflowWrap: "anywhere",
  };
}

export function WorkspaceEntityListItemAdapter({
  entity,
  title,
  subtitle,
  text,
  path,
  typeLabel,
  leading,
  selected = false,
  height = ENTITY_LIST_ITEM_HEIGHT,
  subtitleLineClamp = 1,
  source = "workspace.entity-list-item",
  onDoubleClick,
}: WorkspaceEntityListItemAdapterProps) {
  const normalizedEntity = normalizeWorkspaceEntityReference(entity);
  const accent = entityAccentColor(normalizedEntity.entityType);
  const resolvedTypeLabel = typeLabel?.trim() || workspaceEntityTypeLabel(normalizedEntity.entityType);
  const resolvedTitle = title.trim() || normalizedEntity.entityId;
  const resolvedSubtitle = subtitle?.trim() || text?.trim() || "";

  return (
    <WorkspaceEntityBoundary
      entity={normalizedEntity}
      label={resolvedTitle}
      path={path}
      text={text}
      source={source}
      onDoubleClick={
        onDoubleClick
          ? (event) => {
              event.preventDefault();
              event.stopPropagation();
              onDoubleClick(event);
            }
          : undefined
      }
      style={{
        height,
        minHeight: height,
        maxHeight: height,
        width: "100%",
        minWidth: 0,
        display: "grid",
        gridTemplateColumns: "auto minmax(0, 1fr) auto",
        alignItems: "center",
        gap: "0.65rem",
        padding: "0.52rem 0.62rem",
        borderRadius: "6px",
        border: selected
          ? `1px solid rgba(${accent}, 0.55)`
          : "1px solid rgba(148, 163, 184, 0.16)",
        background: selected ? `rgba(${accent}, 0.12)` : "rgba(15, 23, 42, 0.24)",
        boxSizing: "border-box",
        overflow: "hidden",
      }}
    >
      <span
        aria-hidden
        style={{
          width: "1.8rem",
          height: "1.8rem",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "0.48rem",
          background: `rgba(${accent}, 0.14)`,
          color: `rgb(${accent})`,
          fontSize: "0.72rem",
          fontWeight: 800,
          flex: "0 0 auto",
        }}
      >
        {leading ?? resolvedTypeLabel.slice(0, 1).toUpperCase()}
      </span>
      <span style={{ minWidth: 0, display: "grid", gap: "0.12rem" }}>
        <span
          title={resolvedTitle}
          style={{
            ...compactLineStyle(1),
            color: "var(--workspace-text)",
            fontSize: "0.78rem",
            fontWeight: 750,
            lineHeight: 1.25,
          }}
        >
          {resolvedTitle}
        </span>
        {resolvedSubtitle ? (
          <span
            title={resolvedSubtitle}
            style={{
              ...compactLineStyle(subtitleLineClamp),
              color: "var(--workspace-text-muted)",
              fontSize: "0.68rem",
              lineHeight: 1.25,
            }}
          >
            {resolvedSubtitle}
          </span>
        ) : null}
      </span>
      <span
        title={resolvedTypeLabel}
        style={{
          maxWidth: "7.2rem",
          minWidth: 0,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          border: `1px solid rgba(${accent}, 0.32)`,
          borderRadius: "999px",
          color: "var(--workspace-text-soft)",
          background: `rgba(${accent}, 0.1)`,
          padding: "0.14rem 0.42rem",
          fontSize: "0.62rem",
          fontWeight: 750,
          lineHeight: 1.2,
        }}
      >
        {resolvedTypeLabel}
      </span>
    </WorkspaceEntityBoundary>
  );
}
