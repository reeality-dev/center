import {
  enrollProtectedStoragePasskey,
  fetchProtectedStorageBootstrapState,
  getLastProtectedStorageActionError,
  mintWorkspaceBackendGrant,
  recoverWorkspaceBackendGrantForBrowserEnrollment,
  readStoredWorkspaceBackendGrantReceipt,
  readStoredWorkspaceRawKey,
  registerProtectedStorageRecipientPublicKey,
  rememberWorkspaceBackendGrantReceipt,
  rememberWorkspaceRawKey,
  type ProtectedStorageBootstrapClientState,
} from "./protectedStorageBootstrapApi.js";
import {
  createCenterWorkspaceRecipientPublicKeyEnrollment,
  createCenterWorkspaceStoredRecipientKeyEnrollment,
  getCenterWorkspaceRecipientKeyId,
  hasCenterPasskeyPrfCredential,
  isCenterAgentBrowserPasskeyPrfMockEnabled,
  unlockCenterWorkspaceRecipientWrappedKey,
} from "./workspacePasskeyPrfUnlock.js";

export type ProtectedStorageAgentBrowserAutoStatus =
  | "checking"
  | "bootstrapping"
  | "recovering"
  | "enrolling"
  | "registering"
  | "waiting_for_wrapped_key"
  | "unlocking"
  | "ready";

export type ProtectedStorageAgentBrowserAutoResult =
  | { ok: true; state: ProtectedStorageBootstrapClientState | null; keyVersion: number }
  | { ok: false; reason: string; state: ProtectedStorageBootstrapClientState | null };

type ProtectedStorageReadyClientState = ProtectedStorageBootstrapClientState & {
  phase: "ready";
  workspaceKeyVersion: number;
};

const inflightByWorkspace = new Map<string, Promise<ProtectedStorageAgentBrowserAutoResult>>();

function isReadyStateWithWorkspaceKeyVersion(
  state: ProtectedStorageBootstrapClientState | null,
): state is ProtectedStorageReadyClientState {
  return state?.phase === "ready" && typeof state.workspaceKeyVersion === "number";
}

function hasStoredWorkspaceAccess(input: {
  workspaceId?: string;
  keyVersion: number;
}): boolean {
  return (
    readStoredWorkspaceRawKey(input) != null &&
    readStoredWorkspaceBackendGrantReceipt(input) != null
  );
}

function wrappedKeysForUnlock(state: ProtectedStorageReadyClientState) {
  return state.wrappedWorkspaceKeys?.map((key) => ({
    wrappingKeyId: key.wrappingKeyId,
    wrappedKey: key.wrappedKey,
    kind: key.kind,
  })) ?? [];
}

function hasWrappedKeyForLocalPasskey(state: ProtectedStorageReadyClientState): boolean {
  const wrappingKeyId = getCenterWorkspaceRecipientKeyId();
  if (!wrappingKeyId) return false;
  return state.wrappedWorkspaceKeys?.some(
    (key) => key.kind === "public_key" && key.wrappingKeyId === wrappingKeyId,
  ) === true;
}

async function rememberUnlockedWorkspace(input: {
  workspaceId?: string;
  keyVersion: number;
  rawWorkspaceKey: string;
}): Promise<{ ok: true } | { ok: false; reason: string }> {
  const receipt = await mintWorkspaceBackendGrant({
    keyVersion: input.keyVersion,
    rawWorkspaceKey: input.rawWorkspaceKey,
    purpose: "runtime_work",
  });
  if (receipt == null) {
    return {
      ok: false,
      reason:
        getLastProtectedStorageActionError() ??
        "could not mint a backend grant for the workspace key",
    };
  }
  rememberWorkspaceRawKey({
    workspaceId: input.workspaceId,
    keyVersion: input.keyVersion,
    subjectId: receipt.subjectId,
    rawWorkspaceKey: input.rawWorkspaceKey,
  });
  rememberWorkspaceBackendGrantReceipt(receipt);
  return { ok: true };
}

async function unlockReadyState(input: {
  workspaceId?: string;
  state: ProtectedStorageReadyClientState;
  onStatus?: (status: ProtectedStorageAgentBrowserAutoStatus) => void;
}): Promise<ProtectedStorageAgentBrowserAutoResult> {
  input.onStatus?.("unlocking");
  const rawWorkspaceKey = await unlockCenterWorkspaceRecipientWrappedKey({
    wrappedWorkspaceKeys: wrappedKeysForUnlock(input.state),
  });
  const remembered = await rememberUnlockedWorkspace({
    workspaceId: input.workspaceId,
    keyVersion: input.state.workspaceKeyVersion,
    rawWorkspaceKey,
  });
  if (!remembered.ok) {
    return { ok: false, reason: remembered.reason, state: input.state };
  }
  input.onStatus?.("ready");
  return { ok: true, state: input.state, keyVersion: input.state.workspaceKeyVersion };
}

async function runProtectedStorageAgentBrowserAutoUnlock(input: {
  workspaceId?: string;
  onStatus?: (status: ProtectedStorageAgentBrowserAutoStatus) => void;
}): Promise<ProtectedStorageAgentBrowserAutoResult> {
  if (!isCenterAgentBrowserPasskeyPrfMockEnabled()) {
    return { ok: false, reason: "agent-browser mock is not enabled", state: null };
  }

  input.onStatus?.("checking");
  let state = await fetchProtectedStorageBootstrapState();
  if (state == null || state.phase === "not_enabled") {
    return { ok: false, reason: "protected storage is not enabled", state };
  }

  if (state.phase === "needs_user_secret") {
    return {
      ok: false,
      reason: "Workspace setup requires recovery phrase confirmation before encryption is created.",
      state,
    };
  }

  if (!isReadyStateWithWorkspaceKeyVersion(state)) {
    return { ok: false, reason: "workspace protected storage is not ready", state };
  }
  if (hasStoredWorkspaceAccess({ workspaceId: input.workspaceId, keyVersion: state.workspaceKeyVersion })) {
    input.onStatus?.("ready");
    return { ok: true, state, keyVersion: state.workspaceKeyVersion };
  }
  if (hasCenterPasskeyPrfCredential() && hasWrappedKeyForLocalPasskey(state)) {
    return unlockReadyState({ workspaceId: input.workspaceId, state, onStatus: input.onStatus });
  }

  if (!hasCenterPasskeyPrfCredential()) {
    input.onStatus?.("registering");
    const body = await createCenterWorkspaceRecipientPublicKeyEnrollment();
    const registered = await registerProtectedStorageRecipientPublicKey({
      body: {
        wrappingKeyId: body.wrappingKeyId,
        publicKeyJwk: body.publicKeyJwk,
        createdAt: body.establishedAtMs,
      },
    });
    if (!registered) {
      return { ok: false, reason: "could not register current browser", state };
    }
  }

  input.onStatus?.("recovering");
  const recovered = await recoverWorkspaceBackendGrantForBrowserEnrollment();
  if (recovered != null) {
    input.onStatus?.("enrolling");
    const body = await createCenterWorkspaceStoredRecipientKeyEnrollment({
      keyVersion: recovered.keyVersion,
      rawWorkspaceKey: recovered.rawWorkspaceKey,
    });
    const enrolled = await enrollProtectedStoragePasskey({ body });
    if (!enrolled) {
      return { ok: false, reason: "could not enroll current browser", state };
    }
    const remembered = await rememberUnlockedWorkspace({
      workspaceId: input.workspaceId,
      keyVersion: recovered.keyVersion,
      rawWorkspaceKey: recovered.rawWorkspaceKey,
    });
    if (!remembered.ok) {
      return { ok: false, reason: remembered.reason, state };
    }
    const nextState = await fetchProtectedStorageBootstrapState();
    input.onStatus?.("ready");
    return { ok: true, state: nextState ?? state, keyVersion: recovered.keyVersion };
  }

  return {
    ok: false,
    reason:
      "No live workspace-key grant is available. Unlock this workspace in another browser, or reset the workspace key from settings.",
    state,
  };
}

export function canAutoUnlockProtectedStorageForAgentBrowser(): boolean {
  return isCenterAgentBrowserPasskeyPrfMockEnabled();
}

export function ensureProtectedStorageAgentBrowserAutoUnlock(input: {
  workspaceId?: string;
  onStatus?: (status: ProtectedStorageAgentBrowserAutoStatus) => void;
} = {}): Promise<ProtectedStorageAgentBrowserAutoResult> {
  const workspaceKey = input.workspaceId?.trim() || "__current__";
  const existing = inflightByWorkspace.get(workspaceKey);
  if (existing) return existing;
  const promise = runProtectedStorageAgentBrowserAutoUnlock(input).finally(() => {
    if (inflightByWorkspace.get(workspaceKey) === promise) {
      inflightByWorkspace.delete(workspaceKey);
    }
  });
  inflightByWorkspace.set(workspaceKey, promise);
  return promise;
}
