import type { CSSProperties } from "react";

export type WorkspaceDocumentEmbedType = "link" | "artifact" | "note";

export type WorkspaceDocumentEmbed = {
  id: string;
  type: WorkspaceDocumentEmbedType;
  label?: string;
  text?: string;
  href?: string;
};

export function createWorkspaceDocumentEmbed(partial?: Partial<WorkspaceDocumentEmbed>): WorkspaceDocumentEmbed {
  return {
    id: partial?.id ?? `embed-${Math.random().toString(36).slice(2, 10)}`,
    type: partial?.type ?? "note",
    label: partial?.label,
    text: partial?.text,
    href: partial?.href,
  };
}

export function normalizeWorkspaceDocumentEmbed(value: unknown): WorkspaceDocumentEmbed | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const raw = value as Record<string, unknown>;
  const type = raw.type;
  if (type !== "link" && type !== "artifact" && type !== "note") {
    return null;
  }
  return {
    id: typeof raw.id === "string" && raw.id.trim() !== "" ? raw.id : `embed-${Math.random().toString(36).slice(2, 10)}`,
    type,
    label: typeof raw.label === "string" ? raw.label : undefined,
    text: typeof raw.text === "string" ? raw.text : undefined,
    href: typeof raw.href === "string" ? raw.href : undefined,
  };
}

const previewStyle: CSSProperties = {
  display: "grid",
  gap: "0.3rem",
  padding: "0.75rem",
  borderRadius: "0.75rem",
  border: "1px solid var(--workspace-border)",
  background: "var(--workspace-panel-soft)",
};

export function WorkspaceDocumentEmbedPreview({ embed }: { embed: WorkspaceDocumentEmbed }) {
  return (
    <div style={previewStyle}>
      <strong style={{ color: "var(--workspace-text)", fontSize: "0.82rem" }}>
        {embed.label?.trim() || "Embedded item"}
      </strong>
      <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.76rem" }}>
        {embed.text?.trim() || embed.href?.trim() || embed.type}
      </span>
    </div>
  );
}

export function WorkspaceDocumentEmbedInspector({
  embed,
}: {
  embed: WorkspaceDocumentEmbed;
  documents?: readonly unknown[];
  currentDocumentId?: string | null;
  onBack?: () => void;
  onUpdateEmbed?: (nextEmbed: WorkspaceDocumentEmbed) => void;
  onOpenEmbed?: (sourceDocumentId: string, embedId: string) => void;
}) {
  return <WorkspaceDocumentEmbedPreview embed={embed} />;
}

export function WorkspaceDocumentEmbedLibrary(_props: {
  selectionText?: string;
  onBack?: () => void;
  onSelectType?: (type: WorkspaceDocumentEmbedType) => void;
}) {
  return (
    <div style={previewStyle}>
      <strong style={{ color: "var(--workspace-text)", fontSize: "0.82rem" }}>Component library unavailable</strong>
      <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.76rem" }}>
        This module was truncated and is running with a temporary fallback.
      </span>
    </div>
  );
}
