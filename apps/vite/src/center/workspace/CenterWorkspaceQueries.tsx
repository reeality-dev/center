import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import { centerQueryViewDataOutputSchema } from "@center/center/workspace/workspaceQueryViewData";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";

import { WorkspaceAgentSessionSummary, normalizeAgentSession, type WorkspaceAgentSession } from "./WorkspaceAgentSessionSummary.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { WorkspaceListDetailView } from "./WorkspaceListDetailView.js";
import { WorkspaceQueryViewDataRenderer } from "./WorkspaceQueryViewDataRenderer.js";
import { buildWorkspaceQueriesPath } from "./parseWorkspacePath.js";
import {
  ContentContext,
  ContentContextItem,
  ContentInnerContent,
  ContentView,
  DocumentView,
  WORKSPACE_COLUMN_BODY_INSET_STYLE,
  WorkspaceColumnContextRows,
  WorkspaceColumnHeader,
  WorkspaceListEmptyState,
  WorkspaceListErrorState,
  WorkspaceListDetailLoadingState,
  WorkspaceListRow,
  CenterSelect,
} from "./WorkspaceUiPrimitives.js";

type QueryStatus = "draft" | "active" | "paused" | "archived";
type QueryResultStatus = "running" | "complete" | "error";

type CenterSource = {
  kind: string;
  data?: Record<string, unknown>;
};

type WorkspaceQuery = {
  id: string;
  title: string;
  description: string;
  kind: string;
  data?: Record<string, unknown>;
  sources: CenterSource[];
  inputSchema?: unknown;
  outputSchema?: unknown;
  code: string;
  codeHash: string;
  revisionId: string;
  status: QueryStatus;
  createdAt: string;
  updatedAt: string;
  lastRunResultId?: string | null;
};

type WorkspaceQueryResult = {
  id: string;
  queryId: string;
  queryRevisionId: string;
  scopeKey: string;
  inputHash: string;
  sourceHash: string;
  input?: unknown;
  output?: unknown;
  status: QueryResultStatus;
  sources: CenterSource[];
  lastError?: string | null;
  createdAt: string;
  updatedAt: string;
};

type QueryLibraryResponse = {
  queries?: WorkspaceQuery[];
  results?: WorkspaceQueryResult[];
};

type QueryRunResponse = {
  result?: WorkspaceQueryResult;
  cached?: boolean;
  chatId?: string;
  chat?: unknown;
  error?: string | null;
};

const mutedStyle: CSSProperties = {
  color: "var(--workspace-text-muted)",
  fontSize: "0.78rem",
};

const fieldStyle: CSSProperties = {
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.55rem",
  background: "rgba(15, 23, 42, 0.45)",
  color: "var(--workspace-text)",
  padding: "0.55rem 0.65rem",
  font: "inherit",
  width: "100%",
  boxSizing: "border-box",
};

const codeFieldStyle: CSSProperties = {
  ...fieldStyle,
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  fontSize: "0.76rem",
  lineHeight: 1.55,
};

const labelStyle: CSSProperties = {
  display: "grid",
  gap: "0.28rem",
  color: "var(--workspace-text-soft)",
  fontSize: "0.78rem",
  fontWeight: 600,
};

const cardStyle: CSSProperties = {
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.75rem",
  background: "var(--workspace-panel-soft)",
  padding: "0.85rem",
  display: "grid",
  gap: "0.75rem",
};

const sectionTitleStyle: CSSProperties = {
  color: "var(--workspace-text)",
  fontSize: "0.82rem",
  fontWeight: 800,
};

const metaRowStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.4rem",
  alignItems: "center",
};

const codeBlockStyle: CSSProperties = {
  margin: 0,
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
  color: "var(--workspace-text-soft)",
  fontSize: "0.74rem",
  lineHeight: 1.6,
};

const helperTextStyle: CSSProperties = {
  ...mutedStyle,
  lineHeight: 1.5,
};

function statusSurfaceStyle(
  tone: "neutral" | "success" | "warning" | "danger",
): CSSProperties {
  const toneMap = {
    neutral: {
      background: "rgba(15, 23, 42, 0.38)",
      border: "rgba(148, 163, 184, 0.18)",
    },
    success: {
      background: "rgba(6, 78, 59, 0.22)",
      border: "rgba(16, 185, 129, 0.28)",
    },
    warning: {
      background: "color-mix(in srgb, var(--center-brand-gold-muted) 22%, transparent)",
      border: "color-mix(in srgb, var(--center-brand-gold) 28%, transparent)",
    },
    danger: {
      background: "rgba(127, 29, 29, 0.2)",
      border: "rgba(255, 97, 136, 0.28)",
    },
  } as const;
  const colors = toneMap[tone];
  return {
    border: `1px solid ${colors.border}`,
    borderRadius: "0.75rem",
    background: colors.background,
    padding: "0.75rem 0.85rem",
  };
}

const defaultQueryCode = `export async function run(input, center) {
  const documents = await center.documents.search({
    text: String(input.searchText ?? ""),
    limit: 25,
  });

  return {
    format: "center.query.view-data.v1",
    view: "list",
    title: "Document search",
    emptyMessage: "No documents matched this search.",
    items: documents.map((document) => ({
      id: document.id,
      title: document.title,
      subtitle: Array.isArray(document.tags) ? document.tags.join(", ") : "",
      text: document.text.slice(0, 280),
      entity: { entityType: "center.document", entityId: document.id },
      data: {
        tags: document.tags,
        updatedAt: document.updatedAt,
      },
    })),
  };
}`;

function stringifyJson(value: unknown): string {
  try {
    return JSON.stringify(value ?? {}, null, 2);
  } catch {
    return "{}";
  }
}

function parseJsonField(value: string): unknown {
  const trimmed = value.trim();
  return trimmed === "" ? {} : JSON.parse(trimmed);
}

function parseSourcesField(value: string): CenterSource[] {
  const parsed = parseJsonField(value);
  return Array.isArray(parsed) ? parsed as CenterSource[] : [];
}

function formatTimestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function compareIsoDescending(left: string, right: string): number {
  const leftTime = new Date(left).getTime();
  const rightTime = new Date(right).getTime();
  if (Number.isNaN(leftTime) || Number.isNaN(rightTime)) {
    return right.localeCompare(left);
  }
  return rightTime - leftTime;
}

function queryStatusLabel(status: QueryStatus): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "active":
      return "Active";
    case "paused":
      return "Paused";
    case "archived":
      return "Archived";
  }
}

function queryResultStatusLabel(status: QueryResultStatus): string {
  switch (status) {
    case "running":
      return "Running";
    case "complete":
      return "Ready";
    case "error":
      return "Error";
  }
}

function pillStyle(tone: "neutral" | "success" | "warning" | "danger"): CSSProperties {
  const toneMap = {
    neutral: {
      color: "var(--workspace-text-soft)",
      background: "rgba(148, 163, 184, 0.14)",
      border: "rgba(148, 163, 184, 0.22)",
    },
    success: {
      color: "#a7f3d0",
      background: "rgba(16, 185, 129, 0.12)",
      border: "rgba(16, 185, 129, 0.28)",
    },
    warning: {
      color: "color-mix(in srgb, var(--center-brand-gold-bright) 88%, white)",
      background: "var(--center-brand-gold-soft)",
      border: "color-mix(in srgb, var(--center-brand-gold) 28%, transparent)",
    },
    danger: {
      color: "var(--workspace-accent-red)",
      background: "rgba(255, 97, 136, 0.12)",
      border: "rgba(255, 97, 136, 0.28)",
    },
  } as const;
  const colors = toneMap[tone];
  return {
    display: "inline-flex",
    alignItems: "center",
    minHeight: "1.5rem",
    padding: "0.1rem 0.5rem",
    borderRadius: "999px",
    border: `1px solid ${colors.border}`,
    background: colors.background,
    color: colors.color,
    fontSize: "0.72rem",
    fontWeight: 700,
    lineHeight: 1,
  };
}

function queryStatusPillTone(status: QueryStatus): "neutral" | "success" | "warning" | "danger" {
  switch (status) {
    case "active":
      return "success";
    case "paused":
      return "warning";
    case "archived":
      return "danger";
    case "draft":
      return "neutral";
  }
}

function queryResultPillTone(status: QueryResultStatus): "neutral" | "success" | "warning" | "danger" {
  switch (status) {
    case "complete":
      return "success";
    case "running":
      return "warning";
    case "error":
      return "danger";
  }
}

function parseSavedQueryId(value: unknown): string | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as { id?: unknown; query?: unknown };
  if (typeof record.id === "string" && record.id.trim() !== "") {
    return record.id;
  }
  if (record.query && typeof record.query === "object") {
    const nested = record.query as { id?: unknown };
    if (typeof nested.id === "string" && nested.id.trim() !== "") {
      return nested.id;
    }
  }
  return null;
}

function normalizeQueries(value: unknown): WorkspaceQuery[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const raw = entry as Partial<WorkspaceQuery>;
    if (
      typeof raw.id !== "string" ||
      typeof raw.title !== "string" ||
      typeof raw.description !== "string" ||
      typeof raw.kind !== "string" ||
      typeof raw.codeHash !== "string" ||
      typeof raw.revisionId !== "string" ||
      typeof raw.status !== "string" ||
      typeof raw.createdAt !== "string" ||
      typeof raw.updatedAt !== "string"
    ) {
      return [];
    }
    return [
      {
        ...raw,
        code: typeof raw.code === "string" ? raw.code : "",
        sources: Array.isArray(raw.sources) ? raw.sources : [],
      } as WorkspaceQuery,
    ];
  });
}

function normalizeResults(value: unknown): WorkspaceQueryResult[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const raw = entry as Partial<WorkspaceQueryResult>;
    if (
      typeof raw.id !== "string" ||
      typeof raw.queryId !== "string" ||
      typeof raw.queryRevisionId !== "string" ||
      typeof raw.scopeKey !== "string" ||
      typeof raw.inputHash !== "string" ||
      typeof raw.sourceHash !== "string" ||
      typeof raw.status !== "string" ||
      typeof raw.createdAt !== "string" ||
      typeof raw.updatedAt !== "string"
    ) {
      return [];
    }
    return [
      {
        ...raw,
        sources: Array.isArray(raw.sources) ? raw.sources : [],
      } as WorkspaceQueryResult,
    ];
  });
}

function newQuery(): WorkspaceQuery {
  const now = new Date().toISOString();
  return {
    id: "",
    title: "Document search",
    description: "Search workspace documents and return structured results.",
    kind: "workspace-query",
    sources: [{ kind: "manual", data: { surface: "workspace.queries" } }],
    inputSchema: {
      type: "object",
      properties: {
        searchText: { type: "string" },
      },
    },
    outputSchema: centerQueryViewDataOutputSchema,
    code: defaultQueryCode,
    codeHash: "",
    revisionId: "",
    status: "draft",
    createdAt: now,
    updatedAt: now,
  };
}

function queryResultLabel(result: WorkspaceQueryResult): string {
  return `${queryResultStatusLabel(result.status)} · ${result.scopeKey} · ${formatTimestamp(result.updatedAt)}`;
}

function QueryEditor({
  query,
  results,
  onSaved,
  onRan,
}: {
  query: WorkspaceQuery;
  results: WorkspaceQueryResult[];
  onSaved: (queryId: string) => Promise<void> | void;
  onRan: () => void;
}) {
  const [draft, setDraft] = useState(query);
  const [inputSchemaText, setInputSchemaText] = useState(stringifyJson(query.inputSchema));
  const [outputSchemaText, setOutputSchemaText] = useState(stringifyJson(query.outputSchema));
  const [sourcesText, setSourcesText] = useState(stringifyJson(query.sources));
  const [runInputText, setRunInputText] = useState("{\n  \"searchText\": \"sleep\"\n}");
  const [scopeKey, setScopeKey] = useState("manual-run");
  const [transientResult, setTransientResult] = useState<WorkspaceQueryResult | null>(null);
  const initialSelectedResultId =
    (query.lastRunResultId && results.find((result) => result.id === query.lastRunResultId)?.id) ??
    results[0]?.id ??
    null;
  const [selectedResultId, setSelectedResultId] = useState<string | null>(initialSelectedResultId);
  const [agentSession, setAgentSession] = useState<WorkspaceAgentSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [runNotice, setRunNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const outputSectionRef = useRef<HTMLElement | null>(null);

  const storedLatestResult = useMemo(() => {
    if (query.lastRunResultId) {
      const matched = results.find((result) => result.id === query.lastRunResultId);
      if (matched) {
        return matched;
      }
    }
    return results[0] ?? null;
  }, [query.lastRunResultId, results]);

  const recentResults = useMemo(() => {
    const combined =
      transientResult && transientResult.queryId === query.id && !results.some((result) => result.id === transientResult.id)
        ? [transientResult, ...results]
        : results;
    const deduped: WorkspaceQueryResult[] = [];
    const seen = new Set<string>();
    for (const result of combined) {
      if (seen.has(result.id)) {
        continue;
      }
      seen.add(result.id);
      deduped.push(result);
    }
    return deduped.slice(0, 6);
  }, [query.id, results, transientResult]);

  const latestResult =
    transientResult && transientResult.queryId === query.id
      ? transientResult
      : storedLatestResult;

  const displayedResult =
    (selectedResultId
      ? recentResults.find((result) => result.id === selectedResultId) ?? null
      : null) ??
    latestResult;

  useEffect(() => {
    setSelectedResultId((current) => {
      if (current && recentResults.some((result) => result.id === current)) {
        return current;
      }
      return latestResult?.id ?? null;
    });
  }, [latestResult?.id, recentResults]);

  async function save() {
    try {
      setSaving(true);
      setError(null);
      const response = await runAction({
        action: "center.workspace.queries.upsert",
        opts: {
          query: {
            id: draft.id || undefined,
            title: draft.title,
            description: draft.description,
            kind: draft.kind || "workspace-query",
            data: draft.data,
            sources: parseSourcesField(sourcesText),
            inputSchema: parseJsonField(inputSchemaText),
            outputSchema: parseJsonField(outputSchemaText),
            code: draft.code,
            status: draft.status,
          },
        },
      });
      const savedId = parseSavedQueryId(response) ?? draft.id;
      if (!savedId) {
        throw new Error("Saved query is missing an id.");
      }
      await onSaved(savedId);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to save query.");
    } finally {
      setSaving(false);
    }
  }

  async function runQuery() {
    if (!draft.id) {
      setError("Save the query before running it.");
      return;
    }
    try {
      setRunning(true);
      setError(null);
      setRunNotice("Running against current workspace data...");
      const response = (await runAction({
        action: "center.workspace.queries.run",
        opts: {
          queryId: draft.id,
          input: parseJsonField(runInputText),
          scopeKey: scopeKey.trim() || undefined,
          force: true,
        },
      })) as QueryRunResponse;
      setTransientResult(response.result ?? null);
      setSelectedResultId(response.result?.id ?? null);
      setAgentSession(normalizeAgentSession(response.chat));
      if (response.error) {
        setError(response.error);
        setRunNotice("The latest run failed.");
      } else if (response.result) {
        setRunNotice(
          response.cached
            ? "Showing the latest matching cached result."
            : "Run finished. Latest output updated.",
        );
      } else {
        setRunNotice("Run finished, but no result payload was returned.");
      }
      requestAnimationFrame(() => {
        outputSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
      onRan();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to run query.");
      setRunNotice("Unable to run this query.");
    } finally {
      setRunning(false);
    }
  }

  const latestResultSummary = latestResult
    ? `Last run ${formatTimestamp(latestResult.updatedAt)}`
    : "No runs yet";
  const saveLabel = saving ? "Saving" : draft.id ? "Save" : "Create query";
  const runLabel = !draft.id ? "Save before run" : running ? "Running" : "Run";
  const runStateTone: "neutral" | "success" | "warning" | "danger" = error
    ? "danger"
    : running
      ? "warning"
      : displayedResult
        ? queryResultPillTone(displayedResult.status)
        : "neutral";
  const runStateLabel = running
    ? "Running..."
    : error
      ? "Run failed"
      : displayedResult
        ? displayedResult.status === "complete"
          ? "Run complete"
          : displayedResult.status === "error"
            ? "Run failed"
            : "Run recorded"
        : "No runs yet";
  const runStateText = error
    ? error
    : running
      ? "Refreshing this query against the current workspace."
      : runNotice ??
        (displayedResult
          ? displayedResult.lastError ?? `Latest output updated ${formatTimestamp(displayedResult.updatedAt)}.`
          : "Use Run to refresh this agent-authored query against current workspace data.");

  return (
    <DocumentView isActive style={{ height: "100%" }}>
      <ContentView>
        <WorkspaceColumnHeader
          title={draft.title.trim() || "Untitled query"}
          splitColumnSide="right"
          actions={
            <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
              <WorkspaceButton type="button" appearance={draft.id ? "secondaryOutline" : "primary"} onClick={save} disabled={saving}>
                {saveLabel}
              </WorkspaceButton>
              <WorkspaceButton type="button" appearance={draft.id ? "primary" : "secondaryOutline"} onClick={runQuery} disabled={running || !draft.id}>
                {runLabel}
              </WorkspaceButton>
            </div>
          }
        />
        <WorkspaceColumnContextRows>
          <ContentContext>
            <ContentContextItem accent={queryStatusPillTone(draft.status) === "success" ? "green" : "default"}>
              {queryStatusLabel(draft.status)}
            </ContentContextItem>
            {latestResult ? (
              <ContentContextItem accent={queryResultPillTone(latestResult.status) === "success" ? "green" : "default"}>
                {queryResultStatusLabel(latestResult.status)}
              </ContentContextItem>
            ) : null}
            <ContentContextItem>Agent-authored</ContentContextItem>
            <ContentContextItem>{latestResultSummary}</ContentContextItem>
          </ContentContext>
        </WorkspaceColumnContextRows>
        <ContentInnerContent style={{ padding: 0, overflow: "hidden" }}>
          <div
            style={{
              flex: 1,
              minHeight: 0,
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "0.65rem",
              ...WORKSPACE_COLUMN_BODY_INSET_STYLE,
            }}
          >
            <details style={{ ...cardStyle, flexShrink: 0, padding: "0.65rem 0.85rem" }}>
              <summary style={{ ...sectionTitleStyle, cursor: "pointer", listStylePosition: "outside" }}>
                Definition
              </summary>
              <div style={{ display: "grid", gap: "0.65rem", marginTop: "0.75rem" }}>
                <span style={helperTextStyle}>
                  {draft.description.trim() || "Inspect or override the agent-authored query definition."}
                </span>
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 0.45fr)", gap: "0.65rem" }}>
                  <label style={labelStyle}>
                    Title
                    <input
                      value={draft.title}
                      onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
                      style={fieldStyle}
                    />
                  </label>
                  <div style={labelStyle}>
                    <span>Status</span>
                    <CenterSelect
                      value={draft.status}
                      onChange={(value) => setDraft((current) => ({ ...current, status: value as QueryStatus }))}
                      ariaLabel="Query status"
                      options={[
                        { value: "draft", label: "draft" },
                        { value: "active", label: "active" },
                        { value: "paused", label: "paused" },
                        { value: "archived", label: "archived" },
                      ]}
                      fullWidth
                    />
                  </div>
                </div>
                <label style={labelStyle}>
                  Description
                  <textarea
                    value={draft.description}
                    onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
                    rows={2}
                    style={fieldStyle}
                  />
                </label>
                <label style={labelStyle}>
                  Code
                  <textarea
                    value={draft.code}
                    onChange={(event) => setDraft((current) => ({ ...current, code: event.target.value }))}
                    rows={16}
                    spellCheck={false}
                    style={codeFieldStyle}
                  />
                </label>
                <details>
                  <summary style={{ ...mutedStyle, cursor: "pointer" }}>Schemas and sources</summary>
                  <div style={{ display: "grid", gap: "0.65rem", marginTop: "0.75rem" }}>
                    <label style={labelStyle}>
                      Sources
                      <textarea value={sourcesText} onChange={(event) => setSourcesText(event.target.value)} rows={5} style={codeFieldStyle} />
                    </label>
                    <label style={labelStyle}>
                      Input schema
                      <textarea value={inputSchemaText} onChange={(event) => setInputSchemaText(event.target.value)} rows={5} style={codeFieldStyle} />
                    </label>
                    <label style={labelStyle}>
                      Output schema
                      <textarea value={outputSchemaText} onChange={(event) => setOutputSchemaText(event.target.value)} rows={5} style={codeFieldStyle} />
                    </label>
                  </div>
                </details>
              </div>
            </details>

            <section style={{ ...cardStyle, flexShrink: 0 }}>
              <strong style={sectionTitleStyle}>Run</strong>
              <div style={statusSurfaceStyle(runStateTone)}>
                <div style={{ display: "grid", gap: "0.35rem" }}>
                  <div style={metaRowStyle}>
                    <span style={pillStyle(runStateTone)}>{runStateLabel}</span>
                    {displayedResult ? <span style={mutedStyle}>{formatTimestamp(displayedResult.updatedAt)}</span> : null}
                    {displayedResult?.scopeKey ? <span style={mutedStyle}>Scope {displayedResult.scopeKey}</span> : null}
                  </div>
                  <span style={{ color: "var(--workspace-text-soft)", lineHeight: 1.5 }}>
                    {runStateText}
                  </span>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 0.35fr) minmax(0, 1fr)", gap: "0.65rem" }}>
                <label style={labelStyle}>
                  Scope
                  <input value={scopeKey} onChange={(event) => setScopeKey(event.target.value)} style={fieldStyle} />
                </label>
                <label style={labelStyle}>
                  Input
                  <textarea
                    value={runInputText}
                    onChange={(event) => setRunInputText(event.target.value)}
                    rows={4}
                    spellCheck={false}
                    style={codeFieldStyle}
                  />
                </label>
              </div>
              {error ? <WorkspaceErrorToast actionName="workspace.queries" message={error} /> : null}
            </section>

            {recentResults.length > 1 ? (
              <section style={{ ...cardStyle, flexShrink: 0, padding: "0.65rem 0.85rem" }}>
                <strong style={sectionTitleStyle}>Recent runs</strong>
                <div style={{ display: "flex", gap: "0.35rem", overflowX: "auto", paddingBottom: "0.1rem" }}>
                  {recentResults.map((result) => (
                    <WorkspaceButton
                      key={result.id}
                      type="button"
                      appearance="chrome"
                      active={displayedResult?.id === result.id}
                      onClick={() => setSelectedResultId(result.id)}
                      title={queryResultLabel(result)}
                      style={{
                        flex: "0 0 auto",
                        maxWidth: "12rem",
                        minWidth: 0,
                        overflow: "hidden",
                      }}
                    >
                      <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {queryResultStatusLabel(result.status)} · {result.scopeKey}
                      </span>
                    </WorkspaceButton>
                  ))}
                </div>
              </section>
            ) : null}

            <section
              ref={outputSectionRef}
              style={{
                ...cardStyle,
                display: "flex",
                flexDirection: "column",
                flex: 1,
                minHeight: "14rem",
                overflow: "hidden",
                scrollMarginTop: "8rem",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.65rem", flexWrap: "wrap" }}>
                <strong style={sectionTitleStyle}>Result data</strong>
                {displayedResult ? (
                  <div style={metaRowStyle}>
                    <span style={pillStyle(queryResultPillTone(displayedResult.status))}>
                      {queryResultStatusLabel(displayedResult.status)}
                    </span>
                    <span style={mutedStyle}>{queryResultLabel(displayedResult)}</span>
                    {latestResult?.id === displayedResult.id ? <span style={mutedStyle}>Latest</span> : null}
                  </div>
                ) : null}
              </div>
              <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "grid", gap: "0.55rem", paddingRight: "0.2rem" }}>
                {displayedResult ? (
                  <>
                    {displayedResult.lastError ? (
                      <p style={{ margin: 0, color: "var(--workspace-accent-red)" }}>{displayedResult.lastError}</p>
                    ) : null}
                    <WorkspaceQueryViewDataRenderer value={displayedResult.output} />
                    <pre style={codeBlockStyle}>{stringifyJson(displayedResult.output)}</pre>
                  </>
                ) : (
                  <span style={mutedStyle}>Run this query to preview its cached output.</span>
                )}
                {agentSession ? <WorkspaceAgentSessionSummary session={agentSession} /> : null}
              </div>
            </section>
          </div>
        </ContentInnerContent>
      </ContentView>
    </DocumentView>
  );
}

export function CenterWorkspaceQueries({
  queryId,
  navigate,
}: {
  queryId?: string;
  navigate: (pathname: string, search?: string) => void;
}) {
  const listQuery = useActionQuery<"center.workspace.queries.list", undefined, QueryLibraryResponse>(
    "center.workspace.queries.list",
    undefined,
  );
  const queries = useMemo(
    () =>
      normalizeQueries(listQuery.data?.queries).sort((left, right) => {
        const updatedCompare = compareIsoDescending(left.updatedAt, right.updatedAt);
        if (updatedCompare !== 0) {
          return updatedCompare;
        }
        return left.title.localeCompare(right.title);
      }),
    [listQuery.data?.queries],
  );
  const results = useMemo(
    () =>
      normalizeResults(listQuery.data?.results).sort((left, right) => {
        const updatedCompare = compareIsoDescending(left.updatedAt, right.updatedAt);
        if (updatedCompare !== 0) {
          return updatedCompare;
        }
        return left.id.localeCompare(right.id);
      }),
    [listQuery.data?.results],
  );
  const latestResultByQueryId = useMemo(() => {
    const map = new Map<string, WorkspaceQueryResult>();
    for (const result of results) {
      if (!map.has(result.queryId)) {
        map.set(result.queryId, result);
      }
    }
    return map;
  }, [results]);
  const [selectedQueryId, setSelectedQueryId] = useState<string | null>(null);
  const routeQueryId = queryId?.trim() || null;
  const creatingNewQuery = routeQueryId === "new";

  useEffect(() => {
    setSelectedQueryId((current) => {
      if (routeQueryId && routeQueryId !== "new" && queries.some((query) => query.id === routeQueryId)) {
        return routeQueryId;
      }
      if (current && queries.some((query) => query.id === current)) {
        return current;
      }
      return queries[0]?.id ?? null;
    });
  }, [queries, routeQueryId]);

  useEffect(() => {
    if (creatingNewQuery || queries.length === 0) {
      return;
    }
    const canonicalQueryId =
      routeQueryId && routeQueryId !== "new" && queries.some((query) => query.id === routeQueryId)
        ? routeQueryId
        : selectedQueryId && queries.some((query) => query.id === selectedQueryId)
          ? selectedQueryId
          : queries[0]?.id ?? null;
    if (canonicalQueryId && canonicalQueryId !== routeQueryId) {
      navigate(buildWorkspaceQueriesPath(canonicalQueryId));
    }
  }, [creatingNewQuery, navigate, queries, routeQueryId, selectedQueryId]);

  const showNewQueryEditor = creatingNewQuery || (queries.length === 0 && routeQueryId == null);
  const newQueryDraft = useMemo(() => newQuery(), [showNewQueryEditor]);
  const selectedQuery = showNewQueryEditor
    ? newQueryDraft
    : queries.find((query) => query.id === selectedQueryId) ?? null;
  const selectedResults = selectedQuery
    ? results.filter((result) => result.queryId === selectedQuery.id)
    : [];

  if (listQuery.isPending) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey="queries"
        initialSizes={[30, 70]}
        minWidths={[230, 440]}
        listTitle="Agent queries"
        detailTitle="Query editor"
        label="Loading queries."
      />
    );
  }

  if (listQuery.isError) {
    return (
      <WorkspaceListErrorState>
        {listQuery.error instanceof Error ? listQuery.error.message : "Unable to load queries."}
      </WorkspaceListErrorState>
    );
  }

  return (
    <WorkspaceListDetailView
      storageKey="queries"
      initialSizes={[30, 70]}
      minWidths={[230, 440]}
      items={queries}
      getItemId={(query) => query.id}
      getItemEntity={(query) => ({ entityType: "center.query", entityId: query.id })}
      getItemEntityLabel={(query) => query.title}
      getItemEntityPath={(query) => buildWorkspaceQueriesPath(query.id)}
      getItemEntityText={(query) => query.description}
      selectedItemId={showNewQueryEditor ? null : selectedQueryId}
      onSelectItem={(id) => {
        setSelectedQueryId(id);
        navigate(buildWorkspaceQueriesPath(id));
      }}
      listHeader={
        <WorkspaceColumnHeader title="Agent queries" splitColumnSide="left" />
      }
      listEmpty={<WorkspaceListEmptyState>Agents have not created any queries yet.</WorkspaceListEmptyState>}
      renderListItem={(query) => {
        const latestResult =
          (query.lastRunResultId
            ? results.find((result) => result.id === query.lastRunResultId) ?? null
            : null) ?? latestResultByQueryId.get(query.id) ?? null;
        const rowStatus = latestResult ? queryResultStatusLabel(latestResult.status) : queryStatusLabel(query.status);
        return (
          <WorkspaceListRow
            title={query.title}
            titleText={query.title}
            token={rowStatus}
            tokenTitle={rowStatus}
          />
        );
      }}
      rightEmpty={<WorkspaceListEmptyState>Select a query.</WorkspaceListEmptyState>}
      rightPanel={
        selectedQuery ? (
          <QueryEditor
            key={selectedQuery.id || "query:new"}
            query={selectedQuery}
            results={selectedResults}
            onSaved={async (savedQueryId) => {
              await listQuery.refetch();
              setSelectedQueryId(savedQueryId);
              navigate(buildWorkspaceQueriesPath(savedQueryId));
            }}
            onRan={() => {
              void listQuery.refetch();
            }}
          />
        ) : null
      }
    />
  );
}
