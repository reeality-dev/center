import { runAction } from "@center/center/action-client";
import { useEffect, useState, type CSSProperties } from "react";
import { useCenterSession } from "./CenterSessionContext.js";
import { workspaceTopBarControlMinHeight } from "./workspaceChromeStyles.js";

type UsagePayload = {
  bytesStored: number;
  bytesTransferredIn: number;
  bytesTransferredOut: number;
  capBytes: number | null;
  percentUsed: number | null;
};

/** Matches the compact chip style used by top bar controls. */
const chipShellStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.35rem",
  padding: "0 0.42rem",
  minHeight: workspaceTopBarControlMinHeight,
  boxSizing: "border-box",
  borderRadius: "0.375rem",
  border: "1px solid var(--workspace-border-strong)",
  background: "var(--workspace-panel-soft)",
  color: "var(--workspace-text-muted)",
  font: "inherit",
  fontSize: "0.78rem",
  flexShrink: 0,
  minWidth: 0,
};

const labelStyle: CSSProperties = {
  fontSize: "0.78rem",
  color: "var(--workspace-text-muted)",
  flexShrink: 0,
};

/** When the backend has no quota, bar fill is relative to this (tooltip explains). */
const DISPLAY_REFERENCE_BYTES = 1024 * 1024;

const barTrackStyle: CSSProperties = {
  width: "5.5rem",
  height: 6,
  flexShrink: 0,
  borderRadius: 1,
  background: "var(--workspace-panel-quiet)",
  border: "1px solid var(--workspace-border)",
  overflow: "hidden",
  boxSizing: "border-box",
};

function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) {
    return "—";
  }
  if (n < 1024) {
    return `${Math.round(n)} B`;
  }
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}

function formatDetailTitle(data: UsagePayload): string {
  const stored = formatBytes(data.bytesStored);
  const inn = formatBytes(data.bytesTransferredIn);
  const out = formatBytes(data.bytesTransferredOut);
  if (data.capBytes != null && data.capBytes > 0) {
    const cap = formatBytes(data.capBytes);
    const pct =
      data.percentUsed != null
        ? `${data.percentUsed}%`
        : `${Math.round(Math.min(100, (data.bytesStored / data.capBytes) * 100))}%`;
    return `${stored} of ${cap} (${pct}) · ${inn} in / ${out} out`;
  }
  return `${stored} stored · ${inn} in / ${out} out`;
}

function usedPercent(data: UsagePayload): number | null {
  if (data.capBytes == null || data.capBytes <= 0) {
    return null;
  }
  if (data.percentUsed != null && Number.isFinite(data.percentUsed)) {
    return Math.min(100, Math.max(0, data.percentUsed));
  }
  return Math.min(100, Math.max(0, (data.bytesStored / data.capBytes) * 100));
}

/** Bar fill 0–100: real quota when present, else relative to DISPLAY_REFERENCE_BYTES. */
function barFillPercent(data: UsagePayload): number {
  const quota = usedPercent(data);
  if (quota != null) {
    return quota;
  }
  return Math.min(100, Math.max(0, (data.bytesStored / DISPLAY_REFERENCE_BYTES) * 100));
}

function hasQuotaCap(data: UsagePayload): boolean {
  return usedPercent(data) != null;
}

/**
 * Owner-facing TRF-027: loads measured workspace storage usage from the configured API boundary.
 * Requires Clerk (`VITE_CLERK_PUBLISHABLE_KEY`) and a signed-in session.
 */
export function CenterWorkspaceStorageUsageStrip() {
  const hasClerk = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim());
  if (!hasClerk) {
    return null;
  }
  return <CenterWorkspaceStorageUsageStripInner />;
}

function CenterWorkspaceStorageUsageStripInner() {
  const { workspace, isAuthReady, isAuthenticated } = useCenterSession();
  const [state, setState] = useState<
    | { kind: "idle" }
    | { kind: "loading" }
    | { kind: "error"; message: string }
    | { kind: "ok"; data: UsagePayload }
  >({ kind: "idle" });

  useEffect(() => {
    if (!isAuthReady || !isAuthenticated) {
      return;
    }
    let cancelled = false;
    setState({ kind: "loading" });
    void (async () => {
      try {
        const raw = (await runAction({
          action: "center.workspace.storageUsage.get",
        })) as UsagePayload;
        if (!cancelled) {
          setState({
            kind: "ok",
            data: {
              bytesStored: raw.bytesStored,
              bytesTransferredIn: raw.bytesTransferredIn,
              bytesTransferredOut: raw.bytesTransferredOut,
              capBytes: raw.capBytes,
              percentUsed: raw.percentUsed,
            },
          });
        }
      } catch (e) {
        if (!cancelled) {
          setState({ kind: "error", message: e instanceof Error ? e.message : String(e) });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthReady, isAuthenticated, workspace?.id]);

  if (!isAuthReady) {
    return null;
  }
  if (!isAuthenticated) {
    return null;
  }

  if (state.kind === "idle" || state.kind === "loading") {
    return (
      <div style={chipShellStyle} aria-live="polite" role="status">
        <span style={labelStyle}>Disk</span>
        <div style={barTrackStyle} aria-hidden>
          <div
            style={{
              width: "28%",
              height: "100%",
              background: "rgba(148, 163, 184, 0.4)",
            }}
          />
        </div>
      </div>
    );
  }
  if (state.kind === "error") {
    return (
      <div style={chipShellStyle} role="status" title={state.message}>
        <span style={labelStyle}>Disk</span>
        <span style={{ fontSize: "0.78rem", color: "var(--workspace-text-muted)" }}>—</span>
      </div>
    );
  }

  const data = state.data;
  const fillPct = barFillPercent(data);
  const quotaPct = usedPercent(data);
  const capLabel = data.capBytes != null && data.capBytes > 0 ? formatBytes(data.capBytes) : null;
  const title = formatDetailTitle(data);
  const quotaTitle = hasQuotaCap(data)
    ? title
    : `${title} · Bar fill vs ${formatBytes(DISPLAY_REFERENCE_BYTES)} reference (no quota cap).`;

  return (
    <div style={chipShellStyle} title={quotaTitle}>
      <span style={labelStyle}>Disk</span>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fillPct)}
        aria-label={
          quotaPct != null && capLabel != null
            ? `${formatBytes(data.bytesStored)} of ${capLabel} used`
            : `${formatBytes(data.bytesStored)} used; bar shows share of ${formatBytes(DISPLAY_REFERENCE_BYTES)} (no quota cap)`
        }
        style={barTrackStyle}
      >
        <div
          style={{
            width: `${fillPct}%`,
            height: "100%",
            minWidth: fillPct > 0 ? 2 : 0,
            background:
              quotaPct != null && quotaPct >= 90
                ? "rgba(248, 113, 113, 0.9)"
                : "rgba(56, 189, 248, 0.9)",
            transition: "width 0.2s ease-out",
          }}
        />
      </div>
    </div>
  );
}
