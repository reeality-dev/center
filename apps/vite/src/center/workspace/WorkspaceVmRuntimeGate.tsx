import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import { useCallback, useEffect, useMemo, useState } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";

type WorkspaceVmRuntimeStatus = "absent" | "queued" | "provisioning" | "ready" | "failed";

type WorkspaceVmRuntimeQueryPayload = {
  workspaceVmRuntime?: {
    status?: WorkspaceVmRuntimeStatus;
    provisioningStage?: string;
    lastError?: string;
    instanceName?: string;
  };
  launchSupport?: {
    supported?: boolean;
    reason?: string;
    plan?: {
      instanceName?: string;
      machineType?: string;
      zone?: string;
      dataDiskSizeGb?: number;
    };
  };
};

export type WorkspaceVmRuntimeGateState = {
  blocksPage: boolean;
  status: "checking" | "requesting" | "provisioning" | "failed" | "ready";
  title: string;
  detail: string;
  isBusy: boolean;
  canRetry: boolean;
  refresh: () => Promise<void>;
  retry: () => Promise<void>;
};

const WORKSPACE_VM_RUNTIME_POLL_MS = 4_000;

function runtimeDetailFromQuery(data: WorkspaceVmRuntimeQueryPayload | undefined): string {
  const provisioningStage = data?.workspaceVmRuntime?.provisioningStage?.trim();
  const instanceName =
    data?.workspaceVmRuntime?.instanceName?.trim() ||
    data?.launchSupport?.plan?.instanceName?.trim() ||
    "the workspace VM";
  if (provisioningStage) {
    return `${instanceName} is provisioning (${provisioningStage}). Center will open the workspace once the filesystem is attached and ready.`;
  }
  return `${instanceName} is provisioning. Center will open the workspace once the filesystem is attached and ready.`;
}

export function useWorkspaceVmRuntimeGate(input: {
  enabled: boolean;
}): WorkspaceVmRuntimeGateState {
  const [requestState, setRequestState] = useState<"idle" | "requesting">("idle");
  const [requestError, setRequestError] = useState<string | null>(null);
  const query = useActionQuery<
    "center.workspace.vmRuntime.get",
    undefined,
    WorkspaceVmRuntimeQueryPayload
  >("center.workspace.vmRuntime.get", undefined, {
    enabled: input.enabled,
    retry: false,
  });

  const runtimeStatus = query.data?.workspaceVmRuntime?.status ?? "absent";
  const canLaunchRuntime = query.data?.launchSupport?.supported === true;

  const refresh = useCallback(async () => {
    await query.refetch();
  }, [query]);

  const retry = useCallback(async () => {
    if (!input.enabled) {
      return;
    }
    setRequestState("requesting");
    setRequestError(null);
    try {
      await runAction(
        {
          action: "center.workspace.vmRuntime.request",
          opts: {},
        },
        { suppressErrorToast: true },
      );
      await query.refetch();
    } catch (error) {
      setRequestError(error instanceof Error ? error.message : String(error));
    } finally {
      setRequestState("idle");
    }
  }, [input.enabled, query]);

  useEffect(() => {
    setRequestState("idle");
    setRequestError(null);
  }, [input.enabled]);

  useEffect(() => {
    if (!input.enabled || query.isPending || query.isFetching || query.data == null) {
      return;
    }
    if (runtimeStatus !== "absent" || !canLaunchRuntime || requestState !== "idle") {
      return;
    }
    void retry();
  }, [
    canLaunchRuntime,
    input.enabled,
    query.data,
    query.isFetching,
    query.isPending,
    requestState,
    retry,
    runtimeStatus,
  ]);

  useEffect(() => {
    if (!input.enabled) {
      return;
    }
    if (runtimeStatus !== "queued" && runtimeStatus !== "provisioning") {
      return;
    }
    const timer = window.setTimeout(() => {
      void query.refetch();
    }, WORKSPACE_VM_RUNTIME_POLL_MS);
    return () => window.clearTimeout(timer);
  }, [input.enabled, query, runtimeStatus]);

  return useMemo(() => {
    if (!input.enabled) {
      return {
        blocksPage: false,
        status: "ready" as const,
        title: "Workspace filesystem is ready",
        detail: "",
        isBusy: false,
        canRetry: false,
        refresh,
        retry,
      };
    }
    if (query.isPending && query.data == null) {
      return {
        blocksPage: true,
        status: "checking" as const,
        title: "Checking workspace filesystem",
        detail: "",
        isBusy: true,
        canRetry: false,
        refresh,
        retry,
      };
    }
    if (requestState === "requesting" && runtimeStatus === "absent") {
      return {
        blocksPage: true,
        status: "requesting" as const,
        title: "Starting workspace filesystem",
        detail:
          "Center is requesting the workspace VM and attached disk for this workspace.",
        isBusy: true,
        canRetry: false,
        refresh,
        retry,
      };
    }
    if (runtimeStatus === "queued" || runtimeStatus === "provisioning") {
      return {
        blocksPage: true,
        status: "provisioning" as const,
        title: "Preparing workspace filesystem",
        detail: runtimeDetailFromQuery(query.data),
        isBusy: true,
        canRetry: false,
        refresh,
        retry,
      };
    }
    if (runtimeStatus === "ready") {
      return {
        blocksPage: false,
        status: "ready" as const,
        title: "Workspace filesystem is ready",
        detail: "",
        isBusy: false,
        canRetry: false,
        refresh,
        retry,
      };
    }
    return {
      blocksPage: true,
      status: "failed" as const,
      title: "Workspace filesystem unavailable",
      detail:
        requestError?.trim() ||
        query.data?.workspaceVmRuntime?.lastError?.trim() ||
        query.data?.launchSupport?.reason?.trim() ||
        "Center could not prepare the workspace filesystem for this workspace.",
      isBusy: false,
      canRetry: canLaunchRuntime,
      refresh,
      retry,
    };
  }, [
    canLaunchRuntime,
    input.enabled,
    query.data,
    query.isPending,
    refresh,
    requestError,
    requestState,
    retry,
    runtimeStatus,
  ]);
}

export function WorkspaceVmRuntimeGate({
  gate,
}: {
  gate: WorkspaceVmRuntimeGateState;
}) {
  return (
    <div
      style={{
        minHeight: "100%",
        width: "100%",
        display: "grid",
        placeItems: "center",
        padding: "2rem 1.25rem",
        background: "linear-gradient(180deg, #05070b 0%, #0b1118 100%)",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          width: "min(38rem, 100%)",
          padding: "1.1rem",
          borderRadius: "1rem",
          border: "1px solid rgba(148, 163, 184, 0.16)",
          background: "rgba(7, 10, 16, 0.94)",
          boxShadow: "0 20px 52px rgba(0, 0, 0, 0.32)",
          display: "grid",
          gap: "0.9rem",
        }}
      >
        <div style={{ display: "grid", gap: "0.45rem", textAlign: "center", justifyItems: "center" }}>
          <h2
            style={{
              margin: 0,
              color: "rgba(255, 250, 238, 0.96)",
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: "1.24rem",
              fontWeight: 500,
              lineHeight: 1.12,
            }}
          >
            {gate.title}
          </h2>
          {gate.detail ? (
            <p
              style={{
                margin: 0,
                maxWidth: "29rem",
                color: "rgba(239, 234, 222, 0.82)",
                fontSize: "0.92rem",
                lineHeight: 1.65,
              }}
            >
              {gate.detail}
            </p>
          ) : null}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.7rem" }}>
          {gate.canRetry ? (
            <WorkspaceButton type="button" appearance="primary" autoLoading onClick={gate.retry} disabled={gate.isBusy}>
              Retry VM bootstrap
            </WorkspaceButton>
          ) : null}
          <WorkspaceButton type="button" appearance="secondaryOutline" autoLoading onClick={gate.refresh} disabled={gate.isBusy}>
            Refresh
          </WorkspaceButton>
        </div>
      </div>
    </div>
  );
}
