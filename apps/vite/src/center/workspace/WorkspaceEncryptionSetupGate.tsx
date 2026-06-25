import { useCallback, useEffect, useRef, useState } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";
import { WorkspaceTextInput } from "@/core/components/FormField.js";

import {
  fetchProtectedStorageBootstrapState,
  getLastProtectedStorageActionError,
  readStoredWorkspaceBackendGrantReceipt,
  readStoredWorkspaceRawKey,
  subscribeProtectedStorageAccessChanged,
  type ProtectedStorageBootstrapClientState,
} from "./protectedStorageBootstrapApi.js";
import {
  ensureProtectedStorageBrowserAccess,
  ensureProtectedStorageDeviceKey,
  finalizeProtectedStorageWorkspaceBootstrap,
  unlockProtectedStorageWithRecoveryPhrase,
  type ProtectedStorageBrowserAccessStatus,
} from "./protectedStorageBrowserAccess.js";
import {
  canAutoUnlockProtectedStorageForAgentBrowser,
  ensureProtectedStorageAgentBrowserAutoUnlock,
  type ProtectedStorageAgentBrowserAutoStatus,
} from "./protectedStorageAgentBrowserAutoUnlock.js";
import {
  createCenterWorkspaceStoredRecipientBootstrap,
  getCenterWorkspaceRecipientKeyId,
  hasCenterWorkspaceDeviceKeyCredential,
} from "./workspacePasskeyPrfUnlock.js";
import {
  clearPendingWorkspaceRecoveryBootstrapDraft,
  createPendingWorkspaceRecoveryBootstrapDraft,
  readPendingWorkspaceRecoveryBootstrapDraft,
  readPendingWorkspaceRecoveryPhrase,
  rememberPendingWorkspaceRecoveryBootstrapDraft,
  rememberPendingWorkspaceRecoveryPhrase,
  type PendingWorkspaceRecoveryBootstrapDraft,
  type PendingWorkspaceRecoveryPhrase,
} from "./workspaceRecoveryPhrase.js";

export type WorkspaceEncryptionGateStatus =
  | "checking"
  | "ready"
  | "not_enabled"
  | "needs_browser_passkey"
  | "needs_unlock"
  | "needs_recovery_phrase"
  | "waiting_for_workspace_key"
  | "confirm_recovery_phrase"
  | "working"
  | "error";

export type WorkspaceEncryptionGateState = {
  blocksPage: boolean;
  status: WorkspaceEncryptionGateStatus;
  title: string;
  detail: string;
  busyLabel: string;
  canSetUpBrowser: boolean;
  canUnlockWithDeviceKey: boolean;
  canUnlockWithRecoveryPhrase: boolean;
  isBusy: boolean;
  error: string | null;
  pendingRecoveryPhrase: string | null;
  refresh: () => Promise<void>;
  setUpBrowser: () => Promise<void>;
  unlockWithDeviceKey: () => Promise<void>;
  unlockWithRecoveryPhrase: (recoveryPhrase: string) => Promise<void>;
  acknowledgeRecoveryPhrase: () => void;
};

function browserAccessBusyLabel(status: ProtectedStorageBrowserAccessStatus | null): string {
  switch (status) {
    case "creating_browser_passkey":
      return "Setting up device key";
    case "creating_workspace_key":
      return "Creating workspace encryption";
    case "registering_browser":
      return "Registering browser";
    case "recovering_workspace_key":
      return "Looking for key grant";
    case "enrolling_browser":
      return "Connecting browser";
    case "unlocking":
      return "Unlocking";
    case "waiting_for_workspace_key":
      return "Waiting for workspace encryption";
    case "ready":
      return "Workspace encryption is ready";
    case "checking":
    default:
      return "Checking workspace encryption";
  }
}

function agentBrowserBusyLabel(status: ProtectedStorageAgentBrowserAutoStatus | null): string {
  switch (status) {
    case "bootstrapping":
      return "Creating workspace encryption";
    case "registering":
      return "Registering browser";
    case "recovering":
      return "Looking for key grant";
    case "enrolling":
      return "Connecting browser";
    case "unlocking":
      return "Unlocking";
    case "waiting_for_wrapped_key":
      return "Waiting for workspace encryption";
    case "ready":
      return "Workspace encryption is ready";
    case "checking":
    default:
      return "Checking workspace encryption";
  }
}

function hasStoredWorkspaceAccess(input: {
  workspaceId?: string;
  state: ProtectedStorageBootstrapClientState;
}): boolean {
  if (input.state.phase !== "ready" || typeof input.state.workspaceKeyVersion !== "number") {
    return false;
  }
  const keyVersion = input.state.workspaceKeyVersion;
  return (
    readStoredWorkspaceRawKey({ workspaceId: input.workspaceId, keyVersion }) != null &&
    readStoredWorkspaceBackendGrantReceipt({ workspaceId: input.workspaceId, keyVersion }) != null
  );
}

function readyStateHasLocalWrappedKey(state: ProtectedStorageBootstrapClientState): boolean {
  if (state.phase !== "ready") {
    return false;
  }
  const wrappingKeyId = getCenterWorkspaceRecipientKeyId();
  if (!wrappingKeyId) {
    return false;
  }
  return state.wrappedWorkspaceKeys?.some(
    (key) => key.kind === "public_key" && key.wrappingKeyId === wrappingKeyId,
  ) === true;
}

function readyStateHasRecoveryKey(state: ProtectedStorageBootstrapClientState): boolean {
  return state.phase === "ready" && (state.wrappedWorkspaceKeys?.some((key) => key.kind === "recovery_key") ?? false);
}

function readPendingRecoveryRevealForState(input: {
  workspaceId?: string;
  state: ProtectedStorageBootstrapClientState | null;
}): PendingWorkspaceRecoveryPhrase | null {
  return readPendingWorkspaceRecoveryPhrase({
    workspaceId: input.workspaceId,
    keyVersion:
      input.state?.phase === "ready" && typeof input.state.workspaceKeyVersion === "number"
        ? input.state.workspaceKeyVersion
        : undefined,
  });
}

function readPendingRecoveryDraft(input: {
  workspaceId?: string;
}): PendingWorkspaceRecoveryBootstrapDraft | null {
  return readPendingWorkspaceRecoveryBootstrapDraft({
    workspaceId: input.workspaceId,
  });
}

function shouldAutoAttemptReadyUnlock(input: {
  state: ProtectedStorageBootstrapClientState;
  workspaceId?: string;
  pendingRecoveryPhrase: string | null;
}): boolean {
  if (input.state.phase !== "ready" || typeof input.state.workspaceKeyVersion !== "number") {
    return false;
  }
  if (input.pendingRecoveryPhrase) {
    return false;
  }
  if (hasStoredWorkspaceAccess({ workspaceId: input.workspaceId, state: input.state })) {
    return false;
  }
  if (readyStateHasLocalWrappedKey(input.state)) {
    return true;
  }
  if (hasCenterWorkspaceDeviceKeyCredential() && !readyStateHasRecoveryKey(input.state)) {
    return true;
  }
  return canAutoUnlockProtectedStorageForAgentBrowser();
}

function describeBlockingState(input: {
  state: ProtectedStorageBootstrapClientState | null;
  workspaceId?: string;
  pendingRecoveryPhrase: string | null;
  error: string | null;
  isBusy: boolean;
}): Omit<
  WorkspaceEncryptionGateState,
  | "refresh"
  | "setUpBrowser"
  | "unlockWithDeviceKey"
  | "unlockWithRecoveryPhrase"
  | "acknowledgeRecoveryPhrase"
> {
  if (input.state == null) {
    if (input.isBusy) {
      return {
        blocksPage: true,
        status: "checking",
        title: "Checking workspace setup",
        detail: "",
        busyLabel: "Checking workspace encryption",
        canSetUpBrowser: false,
        canUnlockWithDeviceKey: false,
        canUnlockWithRecoveryPhrase: false,
        isBusy: true,
        error: null,
        pendingRecoveryPhrase: null,
      };
    }
    return {
      blocksPage: true,
      status: "error",
      title: "Workspace setup unavailable",
      detail: input.error ?? "Could not load workspace encryption status.",
      busyLabel: "Checking workspace encryption",
      canSetUpBrowser: false,
      canUnlockWithDeviceKey: false,
      canUnlockWithRecoveryPhrase: false,
      isBusy: false,
      error: input.error,
      pendingRecoveryPhrase: null,
    };
  }
  if (input.state.phase === "not_enabled") {
    return {
      blocksPage: false,
      status: "not_enabled",
      title: "Workspace encryption is not enabled",
      detail: "",
      busyLabel: "Workspace encryption is not enabled",
      canSetUpBrowser: false,
      canUnlockWithDeviceKey: false,
      canUnlockWithRecoveryPhrase: false,
      isBusy: false,
      error: null,
      pendingRecoveryPhrase: null,
    };
  }
  if (input.pendingRecoveryPhrase) {
    return {
      blocksPage: true,
      status: "confirm_recovery_phrase",
      title: "Write down your recovery phrase",
      detail:
        "This phrase is the fallback if every device key is gone. Write it down now and store it offline. Center will not show it again.",
      busyLabel: "Waiting for recovery phrase confirmation",
      canSetUpBrowser: false,
      canUnlockWithDeviceKey: false,
      canUnlockWithRecoveryPhrase: false,
      isBusy: false,
      error: input.error,
      pendingRecoveryPhrase: input.pendingRecoveryPhrase,
    };
  }
  if (input.state.phase === "ready" && hasStoredWorkspaceAccess({ workspaceId: input.workspaceId, state: input.state })) {
    return {
      blocksPage: false,
      status: "ready",
      title: "Workspace encryption is ready",
      detail: "",
      busyLabel: "Workspace encryption is ready",
      canSetUpBrowser: false,
      canUnlockWithDeviceKey: false,
      canUnlockWithRecoveryPhrase: false,
      isBusy: false,
      error: null,
      pendingRecoveryPhrase: null,
    };
  }
  if (input.state.phase === "needs_user_secret") {
    if (!hasCenterWorkspaceDeviceKeyCredential()) {
      return {
        blocksPage: true,
        status: "needs_browser_passkey",
        title: "Set up this workspace",
        detail:
          "Center keeps this workspace private with a key that gets shared amongst any friends you add to this workspace. This browser needs its own passkey before it can open the workspace here. Set that up below.",
        busyLabel: "Waiting for device key setup",
        canSetUpBrowser: true,
        canUnlockWithDeviceKey: false,
        canUnlockWithRecoveryPhrase: false,
        isBusy: false,
        error: input.error,
        pendingRecoveryPhrase: null,
      };
    }
    return {
      blocksPage: true,
      status: "waiting_for_workspace_key",
      title: "Preparing workspace recovery",
      detail:
        input.error ??
        "Center is saving the recovery phrase and finishing setup. This should only take a moment.",
      busyLabel: "Creating workspace encryption",
      canSetUpBrowser: false,
      canUnlockWithDeviceKey: false,
      canUnlockWithRecoveryPhrase: false,
      isBusy: false,
      error: input.error,
      pendingRecoveryPhrase: null,
    };
  }
  const hasLocalWrappedKey = readyStateHasLocalWrappedKey(input.state);
  const hasRecoveryKey = readyStateHasRecoveryKey(input.state);
  const hasDeviceKey = hasCenterWorkspaceDeviceKeyCredential();
  if (hasLocalWrappedKey) {
    return {
      blocksPage: true,
      status: "needs_unlock",
      title: "Unlock this workspace",
      detail:
        input.error ??
        "Use this browser's passkey to open the workspace here.",
      busyLabel: "Unlocking workspace",
      canSetUpBrowser: false,
      canUnlockWithDeviceKey: true,
      canUnlockWithRecoveryPhrase: hasRecoveryKey,
      isBusy: false,
      error: input.error,
      pendingRecoveryPhrase: null,
    };
  }
  if (hasRecoveryKey) {
    return {
      blocksPage: true,
      status: "needs_recovery_phrase",
      title: "Unlock with recovery phrase",
      detail:
        hasDeviceKey
          ? input.error ??
            "This browser still needs access to the workspace. Enter the recovery phrase to open it here."
          : input.error ??
            "Enter the recovery phrase to open the workspace here.",
      busyLabel: "Unlocking workspace",
      canSetUpBrowser: false,
      canUnlockWithDeviceKey: false,
      canUnlockWithRecoveryPhrase: true,
      isBusy: false,
      error: input.error,
      pendingRecoveryPhrase: null,
    };
  }
  return {
    blocksPage: true,
    status: hasDeviceKey ? "waiting_for_workspace_key" : "needs_browser_passkey",
    title: "Open this workspace",
    detail: hasDeviceKey
      ? input.error ??
        "Center keeps workspaces private with a shared workspace key for friends added to this workspace. This workspace was already set up by another user, and this browser already has a passkey, but it still needs access to that shared key before it can open the workspace here."
      : input.error ??
        "Center keeps workspaces private with a shared workspace key for friends added to this workspace. This workspace was already set up by another user, but this browser needs its own passkey to gain access to that shared key. Please set that up below.",
    busyLabel: hasDeviceKey ? "Waiting for workspace access" : "Waiting for device key setup",
    canSetUpBrowser: !hasDeviceKey,
    canUnlockWithDeviceKey: false,
    canUnlockWithRecoveryPhrase: false,
    isBusy: false,
    error: input.error,
    pendingRecoveryPhrase: null,
  };
}

export function useWorkspaceEncryptionSetupGate(input: {
  enabled: boolean;
  workspaceId?: string;
}): WorkspaceEncryptionGateState {
  type RefreshOptions = {
    preserveDisplayStateOnNull?: boolean;
  };
  const [state, setState] = useState<ProtectedStorageBootstrapClientState | null>(null);
  const [busyLabel, setBusyLabel] = useState("Checking workspace encryption");
  const [isBusy, setIsBusy] = useState(input.enabled);
  const [error, setError] = useState<string | null>(null);
  const [pendingRecoveryDraft, setPendingRecoveryDraft] = useState<PendingWorkspaceRecoveryBootstrapDraft | null>(null);
  const [pendingRecoveryReveal, setPendingRecoveryReveal] = useState<PendingWorkspaceRecoveryPhrase | null>(null);
  const refreshIdRef = useRef(0);

  const syncPendingRecoveryState = useCallback((nextState: ProtectedStorageBootstrapClientState | null) => {
    setPendingRecoveryDraft(readPendingRecoveryDraft({ workspaceId: input.workspaceId }));
    setPendingRecoveryReveal(
      readPendingRecoveryRevealForState({ workspaceId: input.workspaceId, state: nextState }),
    );
  }, [input.workspaceId]);
  const prepareRecoveryDraft = useCallback(async () => {
    const workspaceId = input.workspaceId?.trim();
    if (!workspaceId) {
      throw new Error("Could not determine which workspace is being prepared.");
    }
    const bootstrap = await createCenterWorkspaceStoredRecipientBootstrap();
    const draft = await createPendingWorkspaceRecoveryBootstrapDraft({
      workspaceId,
      bootstrap,
    });
    rememberPendingWorkspaceRecoveryBootstrapDraft(draft);
    return draft;
  }, [input.workspaceId]);
  const canRunAgentBrowserAutoUnlock =
    canAutoUnlockProtectedStorageForAgentBrowser() &&
    typeof input.workspaceId === "string" &&
    input.workspaceId.trim() !== "";

  const refreshState = useCallback(async (options: RefreshOptions = {}) => {
    if (!input.enabled) {
      setState(null);
      setPendingRecoveryDraft(null);
      setPendingRecoveryReveal(null);
      setIsBusy(false);
      setError(null);
      return;
    }
    const refreshId = refreshIdRef.current + 1;
    refreshIdRef.current = refreshId;
    setIsBusy(true);
    setBusyLabel("Checking workspace encryption");
    const nextState = await fetchProtectedStorageBootstrapState();
    if (refreshIdRef.current !== refreshId) {
      return;
    }
    if (nextState == null) {
      if (!options.preserveDisplayStateOnNull) {
        setState(null);
        setPendingRecoveryDraft(null);
        setPendingRecoveryReveal(null);
      }
      setError(getLastProtectedStorageActionError());
      setIsBusy(false);
      return;
    }
    setState(nextState);
    syncPendingRecoveryState(nextState);
    setError(null);
    if (nextState.phase === "not_enabled") {
      setIsBusy(false);
      return;
    }
    const pendingRecoveryReveal = readPendingRecoveryRevealForState({
      workspaceId: input.workspaceId,
      state: nextState,
    });
    if (pendingRecoveryReveal != null) {
      setPendingRecoveryReveal(pendingRecoveryReveal);
      setPendingRecoveryDraft(null);
      setIsBusy(false);
      return;
    }
    const existingDraft = readPendingRecoveryDraft({
      workspaceId: input.workspaceId,
    });
    if (existingDraft != null) {
      setPendingRecoveryDraft(existingDraft);
      setPendingRecoveryReveal(null);
      setIsBusy(false);
      return;
    }
    if (nextState.phase === "needs_user_secret" && hasCenterWorkspaceDeviceKeyCredential()) {
      setBusyLabel("Preparing workspace recovery");
      try {
        const draft = await prepareRecoveryDraft();
        if (refreshIdRef.current !== refreshId) {
          return;
        }
        setPendingRecoveryDraft(draft);
        setPendingRecoveryReveal(null);
        setError(null);
      } catch (nextError) {
        if (refreshIdRef.current !== refreshId) {
          return;
        }
        clearPendingWorkspaceRecoveryBootstrapDraft({ workspaceId: input.workspaceId });
        setPendingRecoveryDraft(null);
        setError(nextError instanceof Error ? nextError.message : String(nextError));
      }
      setIsBusy(false);
      return;
    }
    if (hasStoredWorkspaceAccess({ workspaceId: input.workspaceId, state: nextState })) {
      setIsBusy(false);
      return;
    }
    if (canRunAgentBrowserAutoUnlock && nextState.phase !== "needs_user_secret") {
      const result = await ensureProtectedStorageAgentBrowserAutoUnlock({
        workspaceId: input.workspaceId,
        onStatus: (status) => setBusyLabel(agentBrowserBusyLabel(status)),
      });
      if (refreshIdRef.current !== refreshId) {
        return;
      }
      const resolvedState = result.state ?? nextState;
      setState(resolvedState);
      syncPendingRecoveryState(resolvedState);
      setError(result.ok ? null : result.reason);
      setIsBusy(false);
      return;
    }
    if (shouldAutoAttemptReadyUnlock({
      state: nextState,
      workspaceId: input.workspaceId,
      pendingRecoveryPhrase: null,
    })) {
      const result = await ensureProtectedStorageBrowserAccess({
        workspaceId: input.workspaceId,
        state: nextState,
        createBrowserPasskey: false,
        bootstrapWorkspaceIfNeeded: false,
        onStatus: (status) => setBusyLabel(browserAccessBusyLabel(status)),
      });
      if (refreshIdRef.current !== refreshId) {
        return;
      }
      const resolvedState = result.state ?? nextState;
      setState(resolvedState);
      syncPendingRecoveryState(resolvedState);
      setError(result.ok ? null : result.reason);
    }
    setIsBusy(false);
  }, [
    canRunAgentBrowserAutoUnlock,
    input.enabled,
    input.workspaceId,
    prepareRecoveryDraft,
    syncPendingRecoveryState,
  ]);
  const refresh = useCallback(() => refreshState(), [refreshState]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!input.enabled) {
      return;
    }
    return subscribeProtectedStorageAccessChanged(() => {
      void refresh();
    });
  }, [input.enabled, refresh]);

  const setUpBrowser = useCallback(async () => {
    setIsBusy(true);
    try {
      const result = await ensureProtectedStorageDeviceKey({
        workspaceId: input.workspaceId,
        state,
        onStatus: (status) => setBusyLabel(browserAccessBusyLabel(status)),
      });
      if (result.state != null) {
        setState(result.state);
        syncPendingRecoveryState(result.state);
      }
      setError(result.ok ? null : result.reason);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
    await refreshState({ preserveDisplayStateOnNull: true });
  }, [input.workspaceId, refreshState, state, syncPendingRecoveryState]);

  const unlockWithDeviceKey = useCallback(async () => {
    setIsBusy(true);
    try {
      const result = await ensureProtectedStorageBrowserAccess({
        workspaceId: input.workspaceId,
        state,
        createBrowserPasskey: false,
        bootstrapWorkspaceIfNeeded: false,
        onStatus: (status) => setBusyLabel(browserAccessBusyLabel(status)),
      });
      if (result.state != null) {
        setState(result.state);
        syncPendingRecoveryState(result.state);
      }
      setError(result.ok ? null : result.reason);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
    await refreshState({ preserveDisplayStateOnNull: true });
  }, [input.workspaceId, refreshState, state, syncPendingRecoveryState]);

  const unlockWithRecoveryPhraseAction = useCallback(async (recoveryPhrase: string) => {
    setIsBusy(true);
    setBusyLabel("Unlocking workspace");
    try {
      const result = await unlockProtectedStorageWithRecoveryPhrase({
        workspaceId: input.workspaceId,
        state,
        recoveryPhrase,
      });
      if (result.state != null) {
        setState(result.state);
        syncPendingRecoveryState(result.state);
      }
      setError(result.ok ? null : result.reason);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : String(nextError));
    }
    await refreshState({ preserveDisplayStateOnNull: true });
  }, [input.workspaceId, refreshState, state, syncPendingRecoveryState]);

  const acknowledgeRecoveryPhrase = useCallback(async () => {
    if (pendingRecoveryDraft == null) {
      rememberPendingWorkspaceRecoveryPhrase(null);
      setPendingRecoveryReveal(null);
      setError(null);
      return;
    }
    setIsBusy(true);
    setBusyLabel("Creating workspace encryption");
    try {
      const result = await finalizeProtectedStorageWorkspaceBootstrap({
        workspaceId: input.workspaceId,
        draft: pendingRecoveryDraft,
        onStatus: (status) => setBusyLabel(browserAccessBusyLabel(status)),
      });
      clearPendingWorkspaceRecoveryBootstrapDraft({ workspaceId: input.workspaceId });
      rememberPendingWorkspaceRecoveryPhrase(null);
      setPendingRecoveryDraft(null);
      setPendingRecoveryReveal(null);
      if (result.state != null) {
        setState(result.state);
      }
      if (result.ok) {
        setError(null);
        await refreshState({ preserveDisplayStateOnNull: true });
        return;
      }
      setError(result.reason);
      if (result.state?.phase === "needs_user_secret" && hasCenterWorkspaceDeviceKeyCredential()) {
        const nextDraft = await prepareRecoveryDraft();
        setPendingRecoveryDraft(nextDraft);
        setError(`${result.reason} Center generated a new recovery phrase. Write down the new phrase before continuing.`);
      }
    } catch (nextError) {
      clearPendingWorkspaceRecoveryBootstrapDraft({ workspaceId: input.workspaceId });
      setPendingRecoveryDraft(null);
      setPendingRecoveryReveal(null);
      const message = nextError instanceof Error ? nextError.message : String(nextError);
      setError(message);
      if (state?.phase === "needs_user_secret" && hasCenterWorkspaceDeviceKeyCredential()) {
        const nextDraft = await prepareRecoveryDraft();
        setPendingRecoveryDraft(nextDraft);
        setError(`${message} Center generated a new recovery phrase. Write down the new phrase before continuing.`);
      }
    } finally {
      setIsBusy(false);
    }
  }, [input.workspaceId, pendingRecoveryDraft, prepareRecoveryDraft, refreshState, state]);

  if (!input.enabled) {
    return {
      blocksPage: false,
      status: "not_enabled",
      title: "Workspace encryption is not enabled",
      detail: "",
      busyLabel: "Workspace encryption is not enabled",
      canSetUpBrowser: false,
      canUnlockWithDeviceKey: false,
      canUnlockWithRecoveryPhrase: false,
      isBusy: false,
      error: null,
      pendingRecoveryPhrase: null,
      refresh,
      setUpBrowser,
      unlockWithDeviceKey,
      unlockWithRecoveryPhrase: unlockWithRecoveryPhraseAction,
      acknowledgeRecoveryPhrase,
    };
  }

  const pendingRecoveryPhrase =
    pendingRecoveryDraft?.recoveryPhrase ??
    pendingRecoveryReveal?.recoveryPhrase ??
    null;
  const described = describeBlockingState({
    state,
    workspaceId: input.workspaceId,
    pendingRecoveryPhrase,
    error,
    isBusy,
  });
  return {
    ...described,
    status: described.status === "checking" ? "checking" : isBusy ? "working" : described.status,
    isBusy,
    busyLabel,
    refresh,
    setUpBrowser,
    unlockWithDeviceKey,
    unlockWithRecoveryPhrase: unlockWithRecoveryPhraseAction,
    acknowledgeRecoveryPhrase,
  };
}

export function WorkspaceEncryptionSetupContent({
  gate,
}: {
  gate: WorkspaceEncryptionGateState;
}) {
  const [recoveryPhraseInput, setRecoveryPhraseInput] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setRecoveryPhraseInput("");
    setCopied(false);
  }, [gate.status, gate.pendingRecoveryPhrase]);

  const showPendingRecoveryPhrase = Boolean(gate.pendingRecoveryPhrase);
  const showRecoveryUnlock =
    !showPendingRecoveryPhrase && gate.canUnlockWithRecoveryPhrase && gate.status !== "working";

  async function copyRecoveryPhrase() {
    if (!gate.pendingRecoveryPhrase?.trim()) {
      return;
    }
    try {
      await navigator.clipboard.writeText(gate.pendingRecoveryPhrase);
      setCopied(true);
    } catch {}
  }

  return (
    <section style={{ display: "grid", gap: "0.95rem" }}>
      <div style={{ display: "grid", gap: "0.55rem", justifyItems: "center", textAlign: "center" }}>
        <h2
          style={{
            margin: 0,
            maxWidth: "24rem",
            color: "rgba(255, 250, 238, 0.96)",
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: "1.24rem",
            fontWeight: 500,
            lineHeight: 1.12,
            textAlign: "center",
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
              textAlign: "center",
            }}
          >
            {gate.detail}
          </p>
        ) : null}
      </div>

      <div
        style={{
          display: "grid",
          gap: "0.85rem",
          paddingTop: "0.15rem",
        }}
      >
        {showPendingRecoveryPhrase ? (
          <div
            style={{
              display: "grid",
              gap: "0.65rem",
            }}
          >
            <div
              style={{
                padding: "0.9rem 1rem",
                borderRadius: "0.85rem",
                border: "1px solid rgba(148, 163, 184, 0.18)",
                background: "rgba(15, 23, 42, 0.34)",
                color: "rgba(248, 250, 252, 0.98)",
                fontSize: "1.06rem",
                lineHeight: 1.7,
                letterSpacing: "0.04em",
                textTransform: "lowercase",
                overflowWrap: "anywhere",
              }}
            >
              {gate.pendingRecoveryPhrase}
            </div>
            <p style={{ margin: 0, color: "#cbd5e1", fontSize: "0.88rem", lineHeight: 1.55 }}>
              Shown once. Store it offline.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.7rem" }}>
              <WorkspaceButton type="button" appearance="secondaryOutline" onClick={() => void copyRecoveryPhrase()}>
                {copied ? "Copied" : "Copy"}
              </WorkspaceButton>
              <WorkspaceButton type="button" appearance="primary" autoLoading onClick={gate.acknowledgeRecoveryPhrase}>
                I wrote it down
              </WorkspaceButton>
            </div>
          </div>
        ) : (
          <div style={{ display: "grid", gap: "0.85rem" }}>
            {gate.canSetUpBrowser ? (
              <div style={{ display: "flex", justifyContent: "center" }}>
                <WorkspaceButton type="button" appearance="primary" autoLoading onClick={gate.setUpBrowser} disabled={gate.isBusy}>
                  Set up passkey
                </WorkspaceButton>
              </div>
            ) : null}

            {gate.canUnlockWithDeviceKey ? (
              <div style={{ display: "flex", justifyContent: "center" }}>
                <WorkspaceButton type="button" appearance="primary" autoLoading onClick={gate.unlockWithDeviceKey} disabled={gate.isBusy}>
                  Use passkey
                </WorkspaceButton>
              </div>
            ) : null}

            {showRecoveryUnlock ? (
              <div
                style={{
                  display: "grid",
                  gap: "0.55rem",
                  paddingTop: "0.15rem",
                  borderTop: "1px solid rgba(148, 163, 184, 0.14)",
                }}
              >
                <div style={{ color: "#cbd5e1", fontSize: "0.82rem", fontWeight: 600 }}>Recovery phrase</div>
                <div style={{ display: "grid", gap: "0.6rem" }}>
                  <WorkspaceTextInput
                    value={recoveryPhraseInput}
                    onChange={(event) => setRecoveryPhraseInput(event.currentTarget.value)}
                    placeholder="twelve words separated by spaces"
                    autoComplete="off"
                    spellCheck={false}
                    disabled={gate.isBusy}
                  />
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.7rem", alignItems: "center" }}>
                    <WorkspaceButton
                      type="button"
                      appearance="primary"
                      autoLoading
                      onClick={() => gate.unlockWithRecoveryPhrase(recoveryPhraseInput)}
                      disabled={gate.isBusy || !recoveryPhraseInput.trim()}
                    >
                      Unlock with recovery phrase
                    </WorkspaceButton>
                    <WorkspaceButton type="button" appearance="secondaryOutline" autoLoading onClick={gate.refresh} disabled={gate.isBusy}>
                      Refresh
                    </WorkspaceButton>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {gate.error ? (
          <p style={{ margin: 0, color: "#fca5a5", fontSize: "0.88rem", lineHeight: 1.55 }}>{gate.error}</p>
        ) : null}
      </div>
    </section>
  );
}

export function WorkspaceEncryptionSetupGate({
  gate,
}: {
  gate: WorkspaceEncryptionGateState;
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
        }}
      >
        <WorkspaceEncryptionSetupContent gate={gate} />
      </div>
    </div>
  );
}
