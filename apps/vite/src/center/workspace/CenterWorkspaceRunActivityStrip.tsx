import { useActionQuery } from "@center/center";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { FiActivity, FiArrowRight } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import { centerBrandSemanticColor } from "./centerBrandPalette.js";
import { buildWorkspaceRunPath, buildWorkspacePatchboardPath } from "./parseWorkspacePath.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";

type RunListEntry = {
  durableRunId: string;
  lifecycleStatus: string | null;
  phase: string | null;
  updatedAt: string | null;
  terminalAt: string | null;
  goal?: string;
};

type ListPayload = { runs: RunListEntry[] };

const rootStyle: CSSProperties = {
  position: "relative",
};

const mutedStyle: CSSProperties = {
  color: "#94a3b8",
  fontSize: "0.78rem",
  lineHeight: 1.35,
};

const panelStyle: CSSProperties = {
  position: "absolute",
  top: "calc(100% + 0.35rem)",
  right: 0,
  zIndex: 30,
  width: "min(26rem, calc(100vw - 5rem))",
  maxHeight: "min(28rem, calc(100vh - 7rem))",
  overflowY: "auto",
  border: "1px solid rgba(51, 65, 85, 0.95)",
  background: "#0f0f11",
  boxShadow: "0 14px 32px rgba(0, 0, 0, 0.35)",
  padding: "0.7rem 0.75rem",
  display: "grid",
  gap: "0.6rem",
};

const listStyle: CSSProperties = {
  listStyle: "none",
  margin: 0,
  padding: 0,
  display: "grid",
  gap: "0.35rem",
};

const emptyStateStyle: CSSProperties = {
  ...mutedStyle,
  margin: 0,
};

function lifecycleGroup(status: string | null): "active" | "failed" | "completed" {
  if (status === "failed" || status === "cancelled") {
    return "failed";
  }
  if (status === "completed") {
    return "completed";
  }
  return "active";
}

function lifecycleTone(status: string | null): string {
  switch (lifecycleGroup(status)) {
    case "active":
      return centerBrandSemanticColor("info");
    case "failed":
      return centerBrandSemanticColor("error");
    case "completed":
      return centerBrandSemanticColor("success");
  }
}

function sortRunPriority(a: RunListEntry, b: RunListEntry): number {
  const priority = { active: 0, failed: 1, completed: 2 } as const;
  const groupDiff =
    priority[lifecycleGroup(a.lifecycleStatus)] - priority[lifecycleGroup(b.lifecycleStatus)];
  if (groupDiff !== 0) {
    return groupDiff;
  }
  const aTime = Date.parse(a.updatedAt ?? a.terminalAt ?? "") || 0;
  const bTime = Date.parse(b.updatedAt ?? b.terminalAt ?? "") || 0;
  return bTime - aTime;
}

function summarizeRuns(runs: RunListEntry[]): string {
  const activeCount = runs.filter((run) => lifecycleGroup(run.lifecycleStatus) === "active").length;
  const failedCount = runs.filter((run) => lifecycleGroup(run.lifecycleStatus) === "failed").length;
  const completedCount = runs.filter((run) => lifecycleGroup(run.lifecycleStatus) === "completed").length;
  const parts = [
    activeCount > 0 ? `${activeCount} active` : null,
    failedCount > 0 ? `${failedCount} failed` : null,
    completedCount > 0 ? `${completedCount} recent complete` : null,
  ].filter((value): value is string => value != null);
  return parts.join(" · ");
}

function compactRunLabel(run: RunListEntry): string {
  const title = typeof run.goal === "string" && run.goal.trim() !== "" ? run.goal.trim() : run.durableRunId;
  return title.length > 56 ? `${title.slice(0, 53)}...` : title;
}

function activityTone(runs: RunListEntry[]): string {
  if (runs.some((run) => lifecycleGroup(run.lifecycleStatus) === "failed")) {
    return centerBrandSemanticColor("error");
  }
  if (runs.some((run) => lifecycleGroup(run.lifecycleStatus) === "active")) {
    return centerBrandSemanticColor("info");
  }
  if (runs.length > 0) {
    return centerBrandSemanticColor("success");
  }
  return "var(--workspace-text-subtle)";
}

export function CenterWorkspaceRunActivityStrip({
  navigate,
}: {
  navigate: (pathname: string, search?: string) => void;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const query = useActionQuery<"center.workspace.runs.list", { limit: number }, ListPayload>(
    "center.workspace.runs.list",
    { limit: 6 },
    {
      enabled: isAuthReady && isAuthenticated,
    },
  );

  if (!isAuthReady || !isAuthenticated) {
    return null;
  }

  const runs = useMemo(
    () => (Array.isArray(query.data?.runs) ? [...query.data.runs].sort(sortRunPriority) : []),
    [query.data?.runs],
  );
  const summary = summarizeRuns(runs);
  const tone = activityTone(runs);

  useEffect(() => {
    if (!open) {
      return;
    }

    function closePanel() {
      setOpen(false);
    }

    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node | null;
      if (rootRef.current != null && target != null && !rootRef.current.contains(target)) {
        closePanel();
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closePanel();
      }
    }

    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const openRun = (runId: string) => {
    setOpen(false);
    navigate(buildWorkspaceRunPath(runId), "");
  };

  const openRuns = () => {
    setOpen(false);
    navigate(buildWorkspacePatchboardPath(), "");
  };

  return (
    <div ref={rootRef} style={rootStyle}>
      <WorkspaceButton
        type="button"
        appearance="activityToggle"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Run activity"
        title={summary || "Run activity"}
        onClick={() => setOpen((current) => !current)}
        icon={<FiActivity size={15} aria-hidden />}
      >
        <span>Activity</span>
        <span
          aria-hidden
          style={{
            width: "0.42rem",
            height: "0.42rem",
            borderRadius: "999px",
            background: tone,
            flexShrink: 0,
          }}
        />
      </WorkspaceButton>
      {open ? (
        <div aria-label="Run activity" aria-modal="false" role="dialog" style={panelStyle}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "0.6rem" }}>
            <strong style={{ color: "#e2e8f0", fontSize: "0.84rem" }}>Run activity</strong>
            {summary ? <span style={mutedStyle}>{summary}</span> : null}
          </div>
          {query.isLoading ? (
            <WorkspaceInlineLoading label="Loading activity" style={{ margin: 0, fontSize: "0.78rem" }} />
          ) : query.error ? (
            <>
              <p style={{ ...emptyStateStyle, color: centerBrandSemanticColor("error") }}>Activity unavailable.</p>
              <div>
                <WorkspaceButton type="button" appearance="navLink" onClick={openRuns}>
                  Open patchboard
                </WorkspaceButton>
              </div>
            </>
          ) : runs.length === 0 ? (
            <>
              <p style={emptyStateStyle}>No recent background tasks yet.</p>
              <div>
                <WorkspaceButton type="button" appearance="navLink" onClick={openRuns}>
                  Open patchboard
                </WorkspaceButton>
              </div>
            </>
          ) : (
            <>
              <ul style={listStyle}>
                {runs.map((run) => (
                  <li key={run.durableRunId}>
                    <WorkspaceButton
                      type="button"
                      appearance="runActivityRow"
                      icon={
                        <span
                          aria-hidden
                          style={{
                            display: "inline-block",
                            width: "0.45rem",
                            height: "0.45rem",
                            borderRadius: "999px",
                            background: lifecycleTone(run.lifecycleStatus),
                            flexShrink: 0,
                          }}
                        />
                      }
                      onClick={() => openRun(run.durableRunId)}
                      title={compactRunLabel(run)}
                    >
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
                        {compactRunLabel(run)}
                      </span>
                      <FiArrowRight size={13} aria-hidden style={{ flexShrink: 0, color: "#64748b" }} />
                    </WorkspaceButton>
                  </li>
                ))}
              </ul>
              <div>
                <WorkspaceButton type="button" appearance="navLink" onClick={openRuns}>
                  Open patchboard
                </WorkspaceButton>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
