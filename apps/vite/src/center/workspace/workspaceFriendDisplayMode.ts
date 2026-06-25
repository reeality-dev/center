import { useCallback, useEffect, useMemo, useState } from "react";
import { useActions } from "@center/center";

import { useCenterSession } from "./CenterSessionContext.js";
import {
  canUseWorkspaceFriendDisplayModeControls,
  resolveWorkspaceFriendDisplayMode,
  type WorkspaceFriendDisplayMode,
} from "./workspaceFriendDisplayModeLogic.js";

export {
  canUseWorkspaceFriendDisplayModeControls,
  normalizeWorkspaceFriendDisplayMode,
  resolveWorkspaceFriendDisplayMode,
  type WorkspaceFriendDisplayMode,
} from "./workspaceFriendDisplayModeLogic.js";


const STORAGE_KEY = "center.workspace.friendDisplayMode.v1";
const CHANGE_EVENT = "center:workspace-friend-display-mode-change";

export const WORKSPACE_FRIEND_DISPLAY_MODE_OPTIONS: Array<{
  id: WorkspaceFriendDisplayMode;
  label: string;
}> = [
  { id: "human", label: "Human" },
  { id: "hybrid", label: "Hybrid" },
  { id: "ai", label: "AI only" },
];

function readStoredMode(controlsEnabled: boolean): WorkspaceFriendDisplayMode {
  if (typeof window === "undefined") {
    return "human";
  }
  try {
    return resolveWorkspaceFriendDisplayMode(window.localStorage.getItem(STORAGE_KEY), controlsEnabled);
  } catch {
    return "human";
  }
}

function writeStoredMode(mode: WorkspaceFriendDisplayMode) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {}
}

export function setWorkspaceFriendDisplayMode(mode: WorkspaceFriendDisplayMode) {
  writeStoredMode(mode);
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: mode }));
}

export function useWorkspaceFriendDisplayModeControlsEnabled(): boolean {
  const { capabilities } = useCenterSession();
  return useMemo(() => canUseWorkspaceFriendDisplayModeControls(capabilities), [capabilities]);
}

export function useWorkspaceFriendDisplayMode(): [
  WorkspaceFriendDisplayMode,
  (mode: WorkspaceFriendDisplayMode) => void,
] {
  const actions = useActions();
  const session = useCenterSession();
  const controlsEnabled = canUseWorkspaceFriendDisplayModeControls(session.capabilities);
  const [mode, setModeState] = useState<WorkspaceFriendDisplayMode>(() => readStoredMode(controlsEnabled));
  const persistedMode = session.viewerProfile
    ? resolveWorkspaceFriendDisplayMode(session.viewerProfile.friendDisplayMode, controlsEnabled)
    : null;

  useEffect(() => {
    const sync = () => setModeState(readStoredMode(controlsEnabled));
    window.addEventListener("storage", sync);
    window.addEventListener(CHANGE_EVENT, sync);
    sync();
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(CHANGE_EVENT, sync);
    };
  }, [controlsEnabled]);

  useEffect(() => {
    const nextMode = persistedMode ?? "human";
    setModeState(nextMode);
    writeStoredMode(nextMode);
  }, [persistedMode]);

  const setMode = useCallback(
    (nextMode: WorkspaceFriendDisplayMode) => {
      const resolvedMode = resolveWorkspaceFriendDisplayMode(nextMode, controlsEnabled);
      setModeState(resolvedMode);
      setWorkspaceFriendDisplayMode(resolvedMode);
      void actions.run({
        action: "center.workspace.profile.preferences.update",
        opts: { friendDisplayMode: resolvedMode },
      }).then(
        () => session.refreshSession(),
        () => session.refreshSession(),
      );
    },
    [actions, controlsEnabled, session],
  );

  return [mode, setMode];
}
