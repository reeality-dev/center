import { useEffect, useMemo, useState } from "react";

import {
  readStoredWorkspaceBackendGrantReceiptForWorkspace,
  readStoredWorkspaceRawKeyForWorkspace,
  subscribeProtectedStorageAccessChanged,
} from "./protectedStorageBootstrapApi.js";

export type WorkspaceProtectedAccessState = {
  hasBackendGrant: boolean;
  hasRawWorkspaceKey: boolean;
  isReady: boolean;
};

const WORKSPACE_PROTECTED_ACCESS_UNAVAILABLE: WorkspaceProtectedAccessState = {
  hasBackendGrant: false,
  hasRawWorkspaceKey: false,
  isReady: false,
};

function readWorkspaceProtectedAccessState(workspaceId?: string): WorkspaceProtectedAccessState {
  const normalizedWorkspaceId = workspaceId?.trim() ?? "";
  if (!normalizedWorkspaceId) {
    return WORKSPACE_PROTECTED_ACCESS_UNAVAILABLE;
  }
  const hasBackendGrant =
    readStoredWorkspaceBackendGrantReceiptForWorkspace({
      workspaceId: normalizedWorkspaceId,
    }) != null;
  const hasRawWorkspaceKey =
    readStoredWorkspaceRawKeyForWorkspace({
      workspaceId: normalizedWorkspaceId,
    }) != null;
  return {
    hasBackendGrant,
    hasRawWorkspaceKey,
    isReady: hasBackendGrant && hasRawWorkspaceKey,
  };
}

export function useWorkspaceProtectedAccessState(input: {
  workspaceId?: string;
  enabled?: boolean;
}): WorkspaceProtectedAccessState {
  const enabled = input.enabled !== false;
  const workspaceId = input.workspaceId?.trim() || undefined;
  const [state, setState] = useState<WorkspaceProtectedAccessState>(() =>
    enabled ? readWorkspaceProtectedAccessState(workspaceId) : WORKSPACE_PROTECTED_ACCESS_UNAVAILABLE,
  );

  useEffect(() => {
    if (!enabled) {
      setState(WORKSPACE_PROTECTED_ACCESS_UNAVAILABLE);
      return;
    }
    const sync = () => {
      setState(readWorkspaceProtectedAccessState(workspaceId));
    };
    sync();
    const unsubscribe = subscribeProtectedStorageAccessChanged(sync);
    window.addEventListener("storage", sync);
    return () => {
      unsubscribe();
      window.removeEventListener("storage", sync);
    };
  }, [enabled, workspaceId]);

  return useMemo(
    () => (enabled ? state : WORKSPACE_PROTECTED_ACCESS_UNAVAILABLE),
    [enabled, state],
  );
}
