import { useActionQuery } from "@center/center";
import { useState, type CSSProperties } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";

import { centerBrandSemanticColor } from "./centerBrandPalette.js";
import { buildWorkspaceRunPath } from "./parseWorkspacePath.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import { WorkspaceListItem, WorkspaceListView } from "./WorkspaceUiPrimitives.js";

type RunListEntry = {
  durableRunId: string;
  lifecycleStatus: string | null;
  phase: string | null;
  terminalAt: string | null;
  updatedAt: string | null;
  goal?: string;
  artifacts?: unknown[];
};

type ListPayload = { runs: RunListEntry[] };

const boxStyle: CSSProperties = {
  marginTop: 0,
  maxWidth: "100%",
};

const muted: CSSProperties = { color: "#94a3b8", fontSize: "0.9rem" };

type RunBucketKey = "active" | "completed" | "ended";

type RunBucket = {
  key: RunBucketKey;
  title: string;
  rows: RunListEntry[];
};

const DEFAULT_VISIBLE_ROWS: Record<RunBucketKey, number> = {
  active: 6,
  completed: 6,
  ended: 6,
};

function lifecycleTone(status: string | null): string {
  switch (status) {
    case "active":
      return centerBrandSemanticColor("info");
    case "completed":
      return centerBrandSemanticColor("success");
    case "failed":
      return centerBrandSemanticColor("error");
    case "cancelled":
      return "var(--workspace-accent-pink)";
    default:
      return centerBrandSemanticColor("neutral");
  }
}

function classifyRunBucket(run: RunListEntry): RunBucketKey {
  switch (run.lifecycleStatus) {
    case "completed":
      return "completed";
    case "failed":
    case "cancelled":
      return "ended";
    case "active":
    default:
      return "active";
  }
}

function sortRunsNewestFirst(rows: RunListEntry[]): RunListEntry[] {
  return [...rows].sort((a, b) => {
    const aTime = Date.parse(a.updatedAt ?? a.terminalAt ?? "");
    const bTime = Date.parse(b.updatedAt ?? b.terminalAt ?? "");
    return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0);
  });
}

function formatRelativeTime(value: string | null | undefined): string | null {
  if (typeof value !== "string" || value.trim() === "") {
    return null;
  }
  const time = Date.parse(value);
  if (!Number.isFinite(time)) {
    return null;
  }
  const diffMs = Date.now() - time;
  const absMs = Math.abs(diffMs);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (absMs < hour) {
    const minutes = Math.max(1, Math.round(absMs / minute));
    return `${minutes}m ago`;
  }
  if (absMs < day) {
    const hours = Math.max(1, Math.round(absMs / hour));
    return `${hours}h ago`;
  }
  const days = Math.max(1, Math.round(absMs / day));
  return `${days}d ago`;
}

function formatRunToken(run: RunListEntry): string {
  const status = run.lifecycleStatus?.trim();
  const relative = formatRelativeTime(run.updatedAt ?? run.terminalAt ?? null);
  if (status && relative) {
    return `${status} · ${relative}`;
  }
  if (status) {
    return status;
  }
  if (relative) {
    return relative;
  }
  return "recent";
}

function groupRuns(runs: RunListEntry[]): RunBucket[] {
  const buckets: Record<RunBucketKey, RunBucket> = {
    active: {
      key: "active",
      title: "In progress",
      rows: [],
    },
    completed: {
      key: "completed",
      title: "Ready to review",
      rows: [],
    },
    ended: {
      key: "ended",
      title: "Needs attention",
      rows: [],
    },
  };

  for (const run of runs) {
    buckets[classifyRunBucket(run)].rows.push(run);
  }

  return (["active", "completed", "ended"] as const)
    .map((key) => ({
      ...buckets[key],
      title: `${buckets[key].title} · ${buckets[key].rows.length}`,
      rows: sortRunsNewestFirst(buckets[key].rows),
    }))
    .filter((bucket) => bucket.rows.length > 0);
}

/**
 * TRF-030/031: recent runs for the default (or header-selected) workspace from the configured API boundary.
 */
export function CenterWorkspaceRunHistoryList({
  navigate,
  selectedRunId,
  onSelectRun,
}: {
  navigate: (pathname: string, search?: string) => void;
  selectedRunId?: string;
  onSelectRun?: (runId: string) => void;
}) {
  const hasClerk = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim());
  if (!hasClerk) {
    return null;
  }
  return <CenterWorkspaceRunHistoryListInner navigate={navigate} selectedRunId={selectedRunId} onSelectRun={onSelectRun} />;
}

function CenterWorkspaceRunHistoryListInner({
  navigate,
  selectedRunId,
  onSelectRun,
}: {
  navigate: (pathname: string, search?: string) => void;
  selectedRunId?: string;
  onSelectRun?: (runId: string) => void;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const [expandedBuckets, setExpandedBuckets] = useState<Record<RunBucketKey, boolean>>({
    active: false,
    completed: false,
    ended: false,
  });
  const query = useActionQuery<"center.workspace.runs.list", undefined, ListPayload>(
    "center.workspace.runs.list",
    undefined,
    {
      enabled: isAuthReady && isAuthenticated,
    }
  );

  if (!isAuthReady || !isAuthenticated) {
    return null;
  }

  if (query.isLoading) {
    return (
      <div style={boxStyle} aria-live="polite">
        <div style={{ ...muted, marginBottom: "0.25rem", fontSize: "0.82rem" }}>Recent runs</div>
        <WorkspaceInlineLoading label="Loading runs" style={{ margin: 0 }} />
      </div>
    );
  }

  if (query.error) {
    return <WorkspaceErrorToast actionName="workspace.runs.history" message={query.error.message} />;
  }

  const runs = Array.isArray(query.data?.runs) ? query.data.runs : [];
  const groupedRuns = groupRuns(runs);

  return (
    <div style={boxStyle}>
      <div style={{ ...muted, marginBottom: "0.35rem", fontSize: "0.82rem" }}>Recent runs</div>
      {runs.length === 0 ? (
        <p style={{ ...muted, margin: 0, fontSize: "0.88rem" }}>No runs yet.</p>
      ) : (
        <div style={{ display: "grid", gap: "0.45rem" }}>
          {groupedRuns.map((bucket) => (
            <section key={bucket.key}>
              <div style={{ ...muted, marginBottom: "0.15rem", fontSize: "0.78rem" }}>
                {bucket.title}
              </div>
              <WorkspaceListView selectionSource={`workspace.run-history.${bucket.key}`}>
                {(expandedBuckets[bucket.key]
                  ? bucket.rows
                  : bucket.rows.slice(0, DEFAULT_VISIBLE_ROWS[bucket.key])).map((r) => {
                  const title =
                    typeof r.goal === "string" && r.goal.trim()
                      ? r.goal
                      : r.durableRunId;
                  return (
                    <WorkspaceListItem
                      key={r.durableRunId}
                      selectionEntity={{
                        entityType: "center.run",
                        entityId: r.durableRunId,
                        label: title,
                        path: buildWorkspaceRunPath(r.durableRunId),
                        text: formatRunToken(r),
                      }}
                    >
                      <WorkspaceButton
                        appearance="runHistoryRow"
                        selected={selectedRunId === r.durableRunId}
                        onClick={() => {
                          if (onSelectRun) {
                            onSelectRun(r.durableRunId);
                          } else {
                            navigate(buildWorkspaceRunPath(r.durableRunId), "");
                          }
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem" }}>
                          <span
                            style={{
                              flex: 1,
                              minWidth: 0,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                              fontSize: "0.85rem",
                            }}
                          >
                            {title}
                          </span>
                          <span
                            style={{
                              flexShrink: 0,
                              color: lifecycleTone(r.lifecycleStatus),
                              fontSize: "0.72rem",
                              textTransform: "none" as const,
                              letterSpacing: "0.04em",
                            }}
                          >
                            {formatRunToken(r)}
                          </span>
                        </div>
                      </WorkspaceButton>
                    </WorkspaceListItem>
                  );
                })}
              </WorkspaceListView>
              {bucket.rows.length > DEFAULT_VISIBLE_ROWS[bucket.key] ? (
                <WorkspaceButton
                  appearance="runHistoryRow"
                  selected={false}
                  onClick={() =>
                    setExpandedBuckets((current) => ({
                      ...current,
                      [bucket.key]: !current[bucket.key],
                    }))
                  }
                  style={{
                    width: "fit-content",
                    padding: "0.35rem 0.2rem 0",
                    color: "#94a3b8",
                    fontSize: "0.76rem",
                  }}
                >
                  {expandedBuckets[bucket.key]
                    ? "Show fewer"
                    : `Show ${bucket.rows.length - DEFAULT_VISIBLE_ROWS[bucket.key]} more`}
                </WorkspaceButton>
              ) : null}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
