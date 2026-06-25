import { useMemo } from "react";
import {
  type CommandPromptOption,
  useMemoizedProviderCommands,
} from "@center/view-reactor";

import {
  ensureProtectedStorageBrowserAccess,
  ensureProtectedStorageDeviceKey,
  resetProtectedStorageWorkspaceKeyForCurrentBrowser,
  type ProtectedStorageBrowserAccessStatus,
} from "./protectedStorageBrowserAccess.js";
import {
  fetchProtectedStorageBootstrapState,
  readStoredWorkspaceBackendGrantReceiptForWorkspace,
  readStoredWorkspaceRawKey,
  rememberWorkspaceBackendGrantReceipt,
  rememberWorkspaceRawKey,
  type ProtectedStorageBootstrapClientState,
} from "./protectedStorageBootstrapApi.js";
import {
  getCenterPasskeySetupMode,
  hasCenterWorkspaceDeviceKeyCredential,
} from "./workspacePasskeyPrfUnlock.js";

type UseWorkspaceDevelopmentCommandsInput = {
  enabled: boolean;
  workspaceId?: string;
  workspaceName?: string;
};

type WorkspaceAccessSnapshot = {
  state: ProtectedStorageBootstrapClientState | null;
  keyVersion: number | null;
  hasDeviceKey: boolean;
  hasStoredRawKey: boolean;
  hasStoredGrant: boolean;
  storedGrantExpiresAt: number | null;
  passkeyMode: string;
};

type ResultTone = "info" | "success" | "warning" | "error";

function resultToneClassName(tone: ResultTone): string {
  switch (tone) {
    case "success":
      return "text-emerald-300";
    case "warning":
      return "text-amber-300";
    case "error":
      return "text-rose-300";
    default:
      return "text-sky-300";
  }
}

function createResult(input: {
  title: string;
  tone?: ResultTone;
  lines: string[];
}) {
  return {
    element: (
      <div className="p-4 space-y-3 text-sm">
        <h3 className={`text-base font-medium ${resultToneClassName(input.tone ?? "info")}`}>
          {input.title}
        </h3>
        <div className="space-y-1">
          {input.lines.map((line, index) => (
            <p key={`${input.title}:${index}`} className="m-0 text-slate-200 whitespace-pre-wrap">
              {line}
            </p>
          ))}
        </div>
      </div>
    ),
  };
}

function formatAccessStatus(status: ProtectedStorageBrowserAccessStatus): string {
  switch (status) {
    case "checking":
      return "Checking workspace access";
    case "creating_browser_passkey":
      return "Creating this browser's device key";
    case "creating_workspace_key":
      return "Creating or rotating the workspace key";
    case "registering_browser":
      return "Registering this browser with the workspace";
    case "recovering_workspace_key":
      return "Recovering the workspace key";
    case "enrolling_browser":
      return "Attaching the workspace key to this browser";
    case "unlocking":
      return "Unlocking workspace access";
    case "ready":
      return "Workspace access is ready";
    case "waiting_for_workspace_key":
      return "Waiting for the workspace key";
    default:
      return status;
  }
}

function formatStoredExpiry(timestamp: number | null): string {
  if (timestamp == null || !Number.isFinite(timestamp)) {
    return "none";
  }
  return new Date(timestamp).toLocaleString();
}

async function copyText(value: string): Promise<boolean> {
  if (!value.trim()) {
    return false;
  }
  try {
    if (!navigator.clipboard?.writeText) {
      return false;
    }
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

export function useWorkspaceDevelopmentCommands(
  input: UseWorkspaceDevelopmentCommandsInput,
): void {
  const commands = useMemo<CommandPromptOption[]>(() => {
    const workspaceId = input.workspaceId?.trim() ?? "";
    const workspaceName = input.workspaceName?.trim() || "Current workspace";

    if (!input.enabled || workspaceId === "") {
      return [];
    }

    const describeSnapshot = async (): Promise<WorkspaceAccessSnapshot> => {
      const state = await fetchProtectedStorageBootstrapState();
      const keyVersion =
        state?.phase === "ready" && typeof state.workspaceKeyVersion === "number"
          ? state.workspaceKeyVersion
          : null;
      const storedRawKey =
        keyVersion == null
          ? null
          : readStoredWorkspaceRawKey({
              workspaceId,
              keyVersion,
            });
      const storedGrant = readStoredWorkspaceBackendGrantReceiptForWorkspace({
        workspaceId,
      });
      return {
        state,
        keyVersion,
        hasDeviceKey: hasCenterWorkspaceDeviceKeyCredential(),
        hasStoredRawKey: storedRawKey != null,
        hasStoredGrant: storedGrant != null,
        storedGrantExpiresAt: storedGrant?.expiresAt ?? null,
        passkeyMode: getCenterPasskeySetupMode().kind,
      };
    };

    const snapshotLines = (snapshot: WorkspaceAccessSnapshot): string[] => [
      `Workspace: ${workspaceName}`,
      `Workspace id: ${workspaceId}`,
      `Bootstrap phase: ${snapshot.state?.phase ?? "unavailable"}`,
      `Workspace key version: ${snapshot.keyVersion ?? "none"}`,
      `Device key ready: ${snapshot.hasDeviceKey ? "yes" : "no"}`,
      `Passkey mode: ${snapshot.passkeyMode}`,
      `Stored raw key: ${snapshot.hasStoredRawKey ? "yes" : "no"}`,
      `Stored backend grant: ${snapshot.hasStoredGrant ? "yes" : "no"}`,
      `Stored backend grant expiry: ${formatStoredExpiry(snapshot.storedGrantExpiresAt)}`,
    ];

    const logStatus = (
      context: { log?: ((message: string) => void) | undefined } | undefined,
      status: ProtectedStorageBrowserAccessStatus,
    ) => {
      context?.log?.(formatAccessStatus(status));
    };

    return [
      {
        id: "center.workspace.dev.showWorkspaceEncryptionStatus",
        label: "Show current workspace encryption status",
        priority: 50,
        action: async () => {
          const snapshot = await describeSnapshot();
          return createResult({
            title: "Current workspace encryption status",
            lines: snapshotLines(snapshot),
          });
        },
      },
      {
        id: "center.workspace.dev.ensureWorkspaceEncryptionAccess",
        label: "Set up or unlock current workspace encryption",
        priority: 40,
        action: async (context) => {
          logStatus(context, "checking");
          const deviceKey = await ensureProtectedStorageDeviceKey({
            workspaceId,
            onStatus: (status) => logStatus(context, status),
          });
          if (!deviceKey.ok) {
            return createResult({
              title: "Could not prepare workspace access",
              tone: "error",
              lines: [deviceKey.reason],
            });
          }
          const result = await ensureProtectedStorageBrowserAccess({
            workspaceId,
            state: deviceKey.state,
            createBrowserPasskey: false,
            bootstrapWorkspaceIfNeeded: true,
            onStatus: (status) => logStatus(context, status),
          });
          if (!result.ok) {
            return createResult({
              title: "Could not unlock workspace access",
              tone: "error",
              lines: [result.reason],
            });
          }
          const snapshot = await describeSnapshot();
          return createResult({
            title: "Workspace access is ready",
            tone: "success",
            lines: snapshotLines(snapshot),
          });
        },
      },
      {
        id: "center.workspace.dev.resetWorkspaceEncryptionKey",
        label: "Reset current workspace encryption key",
        priority: 30,
        action: async (context) => {
          const confirmed = window.confirm(
            `Reset the workspace encryption key for ${workspaceName}? Existing encrypted document data must be reimported or rewritten under the new key.`,
          );
          if (!confirmed) {
            return createResult({
              title: "Workspace key reset cancelled",
              tone: "warning",
              lines: [`No changes were made to ${workspaceName}.`],
            });
          }
          const result = await resetProtectedStorageWorkspaceKeyForCurrentBrowser({
            workspaceId,
            onStatus: (status) => logStatus(context, status),
          });
          if (!result.ok) {
            return createResult({
              title: "Could not reset the workspace key",
              tone: "error",
              lines: [result.reason],
            });
          }
          const snapshot = await describeSnapshot();
          return createResult({
            title: "Workspace key reset complete",
            tone: "success",
            lines: [
              `Workspace key version ${result.keyVersion} is now active for ${workspaceName}.`,
              ...snapshotLines(snapshot),
            ],
          });
        },
      },
      {
        id: "center.workspace.dev.copyStoredWorkspaceRawKey",
        label: "Copy current workspace raw key",
        priority: 20,
        action: async () => {
          const snapshot = await describeSnapshot();
          if (snapshot.keyVersion == null) {
            return createResult({
              title: "No workspace key is active",
              tone: "warning",
              lines: [
                `This workspace does not have an active key version yet.`,
                ...snapshotLines(snapshot),
              ],
            });
          }
          const storedRawKey = readStoredWorkspaceRawKey({
            workspaceId,
            keyVersion: snapshot.keyVersion,
          });
          if (storedRawKey == null) {
            return createResult({
              title: "No raw key is cached in this browser",
              tone: "warning",
              lines: [
                "Unlock or reset the workspace first, then try again.",
                ...snapshotLines(snapshot),
              ],
            });
          }
          const copied = await copyText(storedRawKey.rawWorkspaceKey);
          return createResult({
            title: copied ? "Raw workspace key copied" : "Could not copy raw workspace key",
            tone: copied ? "success" : "error",
            lines: snapshotLines(snapshot),
          });
        },
      },
      {
        id: "center.workspace.dev.clearBrowserWorkspaceAccessCache",
        label: "Clear current browser workspace access cache",
        priority: 10,
        action: async () => {
          const confirmed = window.confirm(
            `Clear this browser's cached workspace key and backend grant for ${workspaceName}?`,
          );
          if (!confirmed) {
            return createResult({
              title: "Workspace access cache clear cancelled",
              tone: "warning",
              lines: [`No local browser state was cleared for ${workspaceName}.`],
            });
          }
          rememberWorkspaceRawKey(null);
          rememberWorkspaceBackendGrantReceipt(null);
          const snapshot = await describeSnapshot();
          return createResult({
            title: "Workspace access cache cleared",
            tone: "success",
            lines: snapshotLines(snapshot),
          });
        },
      },
    ];
  }, [input.enabled, input.workspaceId, input.workspaceName]);

  useMemoizedProviderCommands(
    () => commands,
    {
      id: "center-workspace-dev",
      label: "Workspace (Dev)",
    },
    [commands],
  );
}
