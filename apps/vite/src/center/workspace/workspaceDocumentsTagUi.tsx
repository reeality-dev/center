import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { FiPlus } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";
import { ContentContext, ContentContextItem } from "./WorkspaceUiPrimitives.js";
import {
  documentTagColor,
  normalizeDocumentTags,
  type WorkspaceDocument,
} from "./workspaceDocumentsModel.js";

const mutedTextStyle: CSSProperties = {
  color: "var(--workspace-text-muted)",
  fontSize: "0.78rem",
};

const inputStyle: CSSProperties = {
  boxSizing: "border-box",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.7rem",
  background: "var(--workspace-panel-soft)",
  color: "var(--workspace-text)",
  font: "inherit",
  outline: "none",
};

export function WorkspaceDocumentTagChip({ tag, compact = false }: { tag: string; compact?: boolean }) {
  const color = documentTagColor(tag);
  return (
    <span
      title={compact ? tag : undefined}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: compact ? "0.22rem" : "0.34rem",
        minHeight: compact ? undefined : "1.55rem",
        minWidth: 0,
        maxWidth: compact ? "6.5rem" : undefined,
        flexShrink: compact ? 1 : undefined,
        overflow: compact ? "hidden" : undefined,
        padding: compact ? "0.12rem 0.38rem" : "0.22rem 0.58rem",
        borderRadius: compact ? "0.38rem" : "0.5rem",
        color: "var(--workspace-text-muted)",
        fontSize: compact ? "0.68rem" : "0.74rem",
        fontWeight: compact ? 600 : 520,
        letterSpacing: "0.01em",
        whiteSpace: "nowrap",
        lineHeight: compact ? 1.2 : 1.25,
        border: `1px solid color-mix(in srgb, var(--workspace-border) 72%, ${color} 28%)`,
        background: `color-mix(in srgb, var(--workspace-panel-soft) 90%, ${color} 10%)`,
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
      }}
    >
      <span
        aria-hidden
        style={{
          width: compact ? "0.28rem" : "0.36rem",
          height: compact ? "0.28rem" : "0.36rem",
          flexShrink: 0,
          borderRadius: "999px",
          background: `color-mix(in srgb, ${color} 72%, var(--workspace-text-soft) 28%)`,
          opacity: 0.9,
        }}
      />
      <span
        style={
          compact
            ? { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }
            : undefined
        }
      >
        {tag}
      </span>
    </span>
  );
}

function WorkspaceDocumentTagPicker({
  availableTags,
  selectedTags,
  readOnly,
  onAddTag,
}: {
  availableTags: readonly string[];
  selectedTags: readonly string[];
  readOnly: boolean;
  onAddTag: (tag: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const normalizedQuery = normalizeDocumentTags([query])[0] ?? "";
  const suggestions = useMemo(
    () =>
      availableTags.filter(
        (tag) => !selectedTags.includes(tag) && (normalizedQuery === "" || tag.includes(normalizedQuery)),
      ),
    [availableTags, normalizedQuery, selectedTags],
  );
  const canCreate =
    normalizedQuery !== "" &&
    !selectedTags.includes(normalizedQuery) &&
    !availableTags.includes(normalizedQuery);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onDocMouseDown(event: Event) {
      if (rootRef.current?.contains(event.target as Node)) {
        return;
      }
      setOpen(false);
    }
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open]);

  function commitTag(tag: string) {
    const normalizedTag = normalizeDocumentTags([tag])[0];
    if (!normalizedTag || selectedTags.includes(normalizedTag)) {
      setOpen(false);
      setQuery("");
      return;
    }
    onAddTag(normalizedTag);
    setOpen(false);
    setQuery("");
  }

  return (
    <div ref={rootRef} style={{ position: "relative" }}>
      <WorkspaceButton
        type="button"
        appearance="chrome"
        size="xs"
        icon={<FiPlus aria-hidden />}
        title="Add tag"
        aria-label="Add tag"
        aria-expanded={open}
        aria-haspopup="dialog"
        disabled={readOnly}
        onClick={() => {
          if (readOnly) {
            return;
          }
          setOpen((current) => !current);
        }}
        style={
          readOnly
            ? { opacity: 0.55, cursor: "default" }
            : undefined
        }
      />
      {open ? (
        <div
          role="dialog"
          aria-label="Add document tag"
          style={{
            position: "absolute",
            top: "calc(100% + 0.3rem)",
            left: 0,
            zIndex: 10000,
            width: "min(18rem, calc(100vw - 2rem))",
            display: "grid",
            gap: "0.45rem",
            padding: "0.5rem",
            borderRadius: "0.55rem",
            border: "1px solid var(--workspace-border)",
            background: "var(--workspace-panel)",
            boxShadow: "var(--workspace-shadow)",
          }}
        >
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                setOpen(false);
                setQuery("");
                return;
              }
              if (event.key === "Enter") {
                event.preventDefault();
                if (normalizedQuery !== "") {
                  commitTag(normalizedQuery);
                }
              }
            }}
            placeholder="Type a tag"
            aria-label="Type a tag to add"
            style={{ ...inputStyle, width: "100%", padding: "0.45rem 0.6rem", fontSize: "0.82rem" }}
          />
          <div
            role="listbox"
            aria-label="Existing tags"
            style={{
              display: "grid",
              gap: "0.25rem",
              maxHeight: "12rem",
              overflowY: "auto",
            }}
          >
            {canCreate ? (
              <WorkspaceButton
                type="button"
                appearance="custom"
                icon={<WorkspaceDocumentTagChip tag={normalizedQuery} />}
                onClick={() => commitTag(normalizedQuery)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  width: "100%",
                  padding: "0.38rem 0.42rem",
                  borderRadius: "0.45rem",
                  color: "var(--workspace-text-soft)",
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <span style={{ ...mutedTextStyle, fontSize: "0.72rem" }}>Create new tag</span>
              </WorkspaceButton>
            ) : null}
            {suggestions.map((tag) => (
              <WorkspaceButton
                key={tag}
                type="button"
                appearance="custom"
                onClick={() => commitTag(tag)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.45rem",
                  width: "100%",
                  padding: "0.18rem 0.1rem",
                  borderRadius: "0.45rem",
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                <WorkspaceDocumentTagChip tag={tag} />
              </WorkspaceButton>
            ))}
            {suggestions.length === 0 && !canCreate ? (
              <span style={{ ...mutedTextStyle, fontSize: "0.74rem", padding: "0.15rem 0.1rem" }}>
                {availableTags.length === selectedTags.length
                  ? "No more existing tags to add."
                  : "No matching tags. Press Enter to create one."}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function WorkspaceDocumentContextToolbar({
  document,
  availableTags,
  readOnly,
  actions,
  tagRowEnd,
  onUpdateTags,
}: {
  document: WorkspaceDocument;
  availableTags: readonly string[];
  readOnly: boolean;
  actions?: ReactNode;
  /** Rendered in the same context row as tags, aligned to the end (e.g. form submit). */
  tagRowEnd?: ReactNode;
  onUpdateTags: (nextTags: string[]) => void;
}) {
  const tags = useMemo(() => normalizeDocumentTags(document.tags), [document.tags]);
  return (
    <div style={{ borderBottom: "1px solid var(--workspace-border)" }}>
      <ContentContext
        style={{
          borderBottom: actions ? "1px solid var(--workspace-border)" : 0,
          ...(tagRowEnd
            ? {
                alignItems: "center",
                rowGap: "0.5rem",
              }
            : undefined),
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "0.45rem",
            minWidth: 0,
            flex: "1 1 auto",
          }}
        >
          {tags.length > 0 ? (
            tags.map((tag) => <WorkspaceDocumentTagChip key={tag} tag={tag} />)
          ) : (
            <ContentContextItem
              style={{
                borderStyle: "dashed",
                color: "var(--workspace-text-muted)",
              }}
            >
              No tags
            </ContentContextItem>
          )}
          <WorkspaceDocumentTagPicker
            availableTags={availableTags}
            selectedTags={tags}
            readOnly={readOnly}
            onAddTag={(tag) => onUpdateTags(normalizeDocumentTags([...tags, tag]))}
          />
        </div>
        {tagRowEnd ? <div style={{ display: "flex", alignItems: "center", flexShrink: 0, marginLeft: "auto" }}>{tagRowEnd}</div> : null}
      </ContentContext>
      {actions ? (
        <ContentContext
          style={{
            background: "var(--workspace-panel-soft)",
            borderBottom: 0,
          }}
        >
          {actions}
        </ContentContext>
      ) : null}
    </div>
  );
}
