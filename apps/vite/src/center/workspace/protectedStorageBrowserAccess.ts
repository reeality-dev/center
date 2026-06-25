import {
  enrollProtectedStoragePasskey,
  fetchProtectedStorageBootstrapState,
  getLastProtectedStorageActionError,
  mintWorkspaceBackendGrant,
  putProtectedStorageBootstrapState,
  readStoredWorkspaceBackendGrantReceipt,
  readStoredWorkspaceRawKey,
  recoverWorkspaceBackendGrantForBrowserEnrollment,
  registerProtectedStorageRecipientPublicKey,
  rememberWorkspaceBackendGrantReceipt,
  rememberWorkspaceRawKey,
  resetProtectedStorageBootstrapState,
  type ProtectedStorageBootstrapClientState,
} from "./protectedStorageBootstrapApi.js";
import {
  createCenterWorkspacePasskeyPrfBootstrap,
  createCenterWorkspaceRecipientPublicKeyEnrollment,
  createCenterWorkspaceStoredRecipientBootstrap,
  createCenterWorkspaceStoredRecipientKeyEnrollment,
  getCenterWorkspaceRecipientKeyId,
  hasCenterPasskeyPrfCredential,
  hasCenterWorkspaceDeviceKeyCredential,
  unlockCenterWorkspaceRecipientWrappedKey,
} from "./workspacePasskeyPrfUnlock.js";
import {
  createWorkspaceRecoveryWrappedKey,
  type PendingWorkspaceRecoveryBootstrapDraft,
  rememberPendingWorkspaceRecoveryPhrase,
  unlockWorkspaceWithRecoveryPhrase,
} from "./workspaceRecoveryPhrase.js";

export type ProtectedStorageBrowserAccessStatus =
  | "checking"
  | "creating_browser_passkey"
  | "creating_workspace_key"
  | "registering_browser"
  | "recovering_workspace_key"
  | "enrolling_browser"
  | "unlocking"
  | "ready"
  | "waiting_for_workspace_key";

export type ProtectedStorageBrowserAccessResult =
  | {
      ok: true;
      state: ProtectedStorageBootstrapClientState;
      keyVersion: number;
      rawWorkspaceKey?: string;
    }
  | {
      ok: false;
      state: ProtectedStorageBootstrapClientState | null;
      reason: string;
      status?: ProtectedStorageBrowserAccessStatus;
    };

export type ProtectedStorageDeviceKeyResult =
  | {
      ok: true;
      state: ProtectedStorageBootstrapClientState | null;
    }
  | {
      ok: false;
      state: ProtectedStorageBootstrapClientState | null;
      reason: string;
    };

export type ProtectedStorageWorkspaceKeyResetResult =
  | {
      ok: true;
      state: ProtectedStorageBootstrapClientState;
      keyVersion: number;
      rawWorkspaceKey: string;
    }
  | {
      ok: false;
      state: ProtectedStorageBootstrapClientState | null;
      reason: string;
    };

type ReadyProtectedStorageState = ProtectedStorageBootstrapClientState & {
  phase: "ready";
  workspaceKeyVersion: number;
};

function isReadyState(
  state: ProtectedStorageBootstrapClientState | null,
): state is ReadyProtectedStorageState {
  return state?.phase === "ready" && typeof state.workspaceKeyVersion === "number";
}

function hasWrappedKeyForLocalPasskey(state: ReadyProtectedStorageState): boolean {
  const wrappingKeyId = getCenterWorkspaceRecipientKeyId();
  if (!wrappingKeyId) return false;
  return state.wrappedWorkspaceKeys?.some(
    (key) => key.kind === "public_key" && key.wrappingKeyId === wrappingKeyId,
  ) === true;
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
        "Could not mint a backend grant for the selected workspace key.",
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

function rememberWorkspaceRecoveryPhrase(input: {
  workspaceId?: string;
  keyVersion: number;
  recoveryPhrase: string;
}): void {
  const workspaceId = input.workspaceId?.trim() ?? "";
  if (!workspaceId) {
    return;
  }
  rememberPendingWorkspaceRecoveryPhrase({
    workspaceId,
    keyVersion: input.keyVersion,
    recoveryPhrase: input.recoveryPhrase,
    createdAt: Date.now(),
  });
}

export async function finalizeProtectedStorageWorkspaceBootstrap(input: {
  workspaceId?: string;
  draft: PendingWorkspaceRecoveryBootstrapDraft;
  onStatus?: (status: ProtectedStorageBrowserAccessStatus) => void;
}): Promise<ProtectedStorageBrowserAccessResult> {
  input.onStatus?.("creating_workspace_key");
  const committedState =
    input.draft.mode === "reset"
      ? await resetProtectedStorageBootstrapState({ body: input.draft.bootstrapBody })
      : await putProtectedStorageBootstrapState({ body: input.draft.bootstrapBody });
  const readyState = isReadyState(committedState)
    ? committedState
    : await fetchProtectedStorageBootstrapState();
  if (!isReadyState(readyState)) {
    return {
      ok: false,
      state: readyState ?? committedState,
      reason:
        getLastProtectedStorageActionError() ??
        (input.draft.mode === "reset"
          ? "Could not reset the selected workspace encryption key."
          : "Could not create the selected workspace encryption key."),
    };
  }
  const remembered = await rememberUnlockedWorkspace({
    workspaceId: input.workspaceId,
    keyVersion: readyState.workspaceKeyVersion,
    rawWorkspaceKey: input.draft.rawWorkspaceKey,
  });
  if (!remembered.ok) {
    return {
      ok: false,
      state: readyState,
      reason: remembered.reason,
    };
  }
  input.onStatus?.("ready");
  return {
    ok: true,
    state: readyState,
    keyVersion: readyState.workspaceKeyVersion,
    rawWorkspaceKey: input.draft.rawWorkspaceKey,
  };
}

async function unlockReadyState(input: {
  workspaceId?: string;
  state: ReadyProtectedStorageState;
  onStatus?: (status: ProtectedStorageBrowserAccessStatus) => void;
}): Promise<ProtectedStorageBrowserAccessResult> {
  input.onStatus?.("unlocking");
  const rawWorkspaceKey = await unlockCenterWorkspaceRecipientWrappedKey({
    wrappedWorkspaceKeys: input.state.wrappedWorkspaceKeys?.map((key) => ({
      wrappingKeyId: key.wrappingKeyId,
      wrappedKey: key.wrappedKey,
      kind: key.kind,
    })) ?? [],
  });
  const remembered = await rememberUnlockedWorkspace({
    workspaceId: input.workspaceId,
    keyVersion: input.state.workspaceKeyVersion,
    rawWorkspaceKey,
  });
  if (!remembered.ok) {
    return {
      ok: false,
      state: input.state,
      reason: remembered.reason,
    };
  }
  input.onStatus?.("ready");
  return {
    ok: true,
    state: input.state,
    keyVersion: input.state.workspaceKeyVersion,
    rawWorkspaceKey,
  };
}

export async function ensureProtectedStorageDeviceKey(input: {
  workspaceId?: string;
  state?: ProtectedStorageBootstrapClientState | null;
  onStatus?: (status: ProtectedStorageBrowserAccessStatus) => void;
} = {}): Promise<ProtectedStorageDeviceKeyResult> {
  input.onStatus?.("checking");
  let state = input.state ?? await fetchProtectedStorageBootstrapState();
  if (state == null) {
    return {
      ok: false,
      state,
      reason:
        getLastProtectedStorageActionError() ??
        "Could not load protected-storage status for the selected workspace.",
    };
  }
  if (!hasCenterWorkspaceDeviceKeyCredential()) {
    input.onStatus?.("creating_browser_passkey");
    const body = await createCenterWorkspaceRecipientPublicKeyEnrollment();
    input.onStatus?.("registering_browser");
    const registered = await registerProtectedStorageRecipientPublicKey({
      body: {
        wrappingKeyId: body.wrappingKeyId,
        publicKeyJwk: body.publicKeyJwk,
        createdAt: body.establishedAtMs,
      },
    });
    if (!registered) {
      return {
        ok: false,
        state,
        reason:
          getLastProtectedStorageActionError() ??
          "This device key was created, but Center could not register it with the selected workspace.",
      };
    }
    state = await fetchProtectedStorageBootstrapState() ?? state;
  }
  return { ok: true, state };
}

export async function ensureProtectedStorageBrowserAccess(input: {
  workspaceId?: string;
  state?: ProtectedStorageBootstrapClientState | null;
  createBrowserPasskey?: boolean;
  bootstrapWorkspaceIfNeeded?: boolean;
  onStatus?: (status: ProtectedStorageBrowserAccessStatus) => void;
} = {}): Promise<ProtectedStorageBrowserAccessResult> {
  input.onStatus?.("checking");
  let state = input.state ?? await fetchProtectedStorageBootstrapState();
  if (state == null || state.phase === "not_enabled") {
    return {
      ok: false,
      state,
      reason: "Protected workspace access is not available for the selected workspace.",
    };
  }

  if (state.phase === "needs_user_secret") {
    if (!input.bootstrapWorkspaceIfNeeded) {
      return {
        ok: false,
        state,
        reason: "This workspace does not have an encryption key yet.",
      };
    }
    input.onStatus?.("creating_workspace_key");
    const body = hasCenterWorkspaceDeviceKeyCredential()
      ? await createCenterWorkspaceStoredRecipientBootstrap()
      : input.createBrowserPasskey
        ? await createCenterWorkspacePasskeyPrfBootstrap()
        : null;
    if (body == null) {
      return {
        ok: false,
        state,
        status: "creating_browser_passkey",
        reason: "Set up this device key before Center creates workspace encryption automatically.",
      };
    }
    const recoveryKey = await createWorkspaceRecoveryWrappedKey({
      rawWorkspaceKey: body.rawWorkspaceKey,
    });
    state = await putProtectedStorageBootstrapState({
      body: {
        ...body,
        additionalWrappedKeys: [recoveryKey],
      },
    });
    if (!isReadyState(state)) {
      const latest = await fetchProtectedStorageBootstrapState();
      if (isReadyState(latest)) {
        if (hasStoredWorkspaceAccess({
          workspaceId: input.workspaceId,
          keyVersion: latest.workspaceKeyVersion,
        })) {
          input.onStatus?.("ready");
          return { ok: true, state: latest, keyVersion: latest.workspaceKeyVersion };
        }
        if (hasWrappedKeyForLocalPasskey(latest)) {
          return unlockReadyState({
            workspaceId: input.workspaceId,
            state: latest,
            onStatus: input.onStatus,
          });
        }
      }
      return {
        ok: false,
        state: latest ?? state,
        reason:
          getLastProtectedStorageActionError() ??
          "Could not create the selected workspace encryption key.",
      };
    }
    const remembered = await rememberUnlockedWorkspace({
      workspaceId: input.workspaceId,
      keyVersion: state.workspaceKeyVersion,
      rawWorkspaceKey: body.rawWorkspaceKey,
    });
    if (!remembered.ok) {
      return {
        ok: false,
        state,
        reason: remembered.reason,
      };
    }
    rememberWorkspaceRecoveryPhrase({
      workspaceId: input.workspaceId,
      keyVersion: state.workspaceKeyVersion,
      recoveryPhrase: recoveryKey.recoveryPhrase,
    });
    input.onStatus?.("ready");
    return {
      ok: true,
      state,
      keyVersion: state.workspaceKeyVersion,
      rawWorkspaceKey: body.rawWorkspaceKey,
    };
  }

  if (!isReadyState(state)) {
    return {
      ok: false,
      state,
      reason: "Workspace protected storage is not ready.",
    };
  }

  if (hasStoredWorkspaceAccess({
    workspaceId: input.workspaceId,
    keyVersion: state.workspaceKeyVersion,
  })) {
    input.onStatus?.("ready");
    return { ok: true, state, keyVersion: state.workspaceKeyVersion };
  }

  if (hasCenterPasskeyPrfCredential() && hasWrappedKeyForLocalPasskey(state)) {
    return unlockReadyState({ workspaceId: input.workspaceId, state, onStatus: input.onStatus });
  }

  if (!hasCenterPasskeyPrfCredential()) {
    if (!input.createBrowserPasskey) {
      return {
        ok: false,
        state,
        status: "creating_browser_passkey",
        reason: "Set up this device key before connecting this browser to workspace encryption.",
      };
    }
    input.onStatus?.("creating_browser_passkey");
    const body = await createCenterWorkspaceRecipientPublicKeyEnrollment();
    input.onStatus?.("registering_browser");
    const registered = await registerProtectedStorageRecipientPublicKey({
      body: {
        wrappingKeyId: body.wrappingKeyId,
        publicKeyJwk: body.publicKeyJwk,
        createdAt: body.establishedAtMs,
      },
    });
    if (!registered) {
      return {
        ok: false,
        state,
        reason:
          getLastProtectedStorageActionError() ??
          "Could not register this device key with the selected workspace.",
      };
    }
  }

  input.onStatus?.("recovering_workspace_key");
  const recovered = await recoverWorkspaceBackendGrantForBrowserEnrollment();
  if (recovered != null) {
    input.onStatus?.("enrolling_browser");
    const enrollment = await createCenterWorkspaceStoredRecipientKeyEnrollment({
      keyVersion: recovered.keyVersion,
      rawWorkspaceKey: recovered.rawWorkspaceKey,
    });
    const enrolled = await enrollProtectedStoragePasskey({ body: enrollment });
    if (!enrolled) {
      return {
        ok: false,
        state,
        reason:
          getLastProtectedStorageActionError() ??
          "Could not attach the selected workspace key to this browser.",
      };
    }
    const remembered = await rememberUnlockedWorkspace({
      workspaceId: input.workspaceId,
      keyVersion: recovered.keyVersion,
      rawWorkspaceKey: recovered.rawWorkspaceKey,
    });
    if (!remembered.ok) {
      return {
        ok: false,
        state,
        reason: remembered.reason,
      };
    }
    const nextState = await fetchProtectedStorageBootstrapState();
    const readyState = isReadyState(nextState) ? nextState : state;
    input.onStatus?.("ready");
    return {
      ok: true,
      state: readyState,
      keyVersion: recovered.keyVersion,
      rawWorkspaceKey: recovered.rawWorkspaceKey,
    };
  }

  const latest = await fetchProtectedStorageBootstrapState();
  if (isReadyState(latest) && hasWrappedKeyForLocalPasskey(latest)) {
    return unlockReadyState({ workspaceId: input.workspaceId, state: latest, onStatus: input.onStatus });
  }

  input.onStatus?.("waiting_for_workspace_key");
  return {
    ok: false,
    state: latest ?? state,
    status: "waiting_for_workspace_key",
    reason:
      getLastProtectedStorageActionError() ??
      "This device key is set up, but the selected workspace key is not available for it yet. Unlock the workspace from a browser that already has access, or ask an owner/admin to reset or attach the workspace key.",
  };
}

export async function unlockProtectedStorageWithRecoveryPhrase(input: {
  workspaceId?: string;
  state?: ProtectedStorageBootstrapClientState | null;
  recoveryPhrase: string;
}): Promise<ProtectedStorageBrowserAccessResult> {
  const state = input.state ?? await fetchProtectedStorageBootstrapState();
  if (!isReadyState(state)) {
    return {
      ok: false,
      state,
      reason: "Workspace protected storage is not ready.",
    };
  }
  const rawWorkspaceKey = await unlockWorkspaceWithRecoveryPhrase({
    recoveryPhrase: input.recoveryPhrase,
    wrappedWorkspaceKeys: state.wrappedWorkspaceKeys?.map((key) => ({
      kind: key.kind,
      wrappingKeyId: key.wrappingKeyId,
      wrappedKey: key.wrappedKey,
      wrapIv: key.wrapIv,
    })) ?? [],
  });
  const remembered = await rememberUnlockedWorkspace({
    workspaceId: input.workspaceId,
    keyVersion: state.workspaceKeyVersion,
    rawWorkspaceKey,
  });
  if (!remembered.ok) {
    return {
      ok: false,
      state,
      reason: remembered.reason,
    };
  }
  return {
    ok: true,
    state,
    keyVersion: state.workspaceKeyVersion,
    rawWorkspaceKey,
  };
}

export async function resetProtectedStorageWorkspaceKeyForCurrentBrowser(input: {
  workspaceId?: string;
  onStatus?: (status: ProtectedStorageBrowserAccessStatus) => void;
} = {}): Promise<ProtectedStorageWorkspaceKeyResetResult> {
  input.onStatus?.("checking");
  if (!hasCenterWorkspaceDeviceKeyCredential()) {
    return {
      ok: false,
      state: await fetchProtectedStorageBootstrapState(),
      reason: "Set up this device key before resetting workspace encryption.",
    };
  }
  input.onStatus?.("creating_workspace_key");
  const body = await createCenterWorkspaceStoredRecipientBootstrap();
  const recoveryKey = await createWorkspaceRecoveryWrappedKey({
    rawWorkspaceKey: body.rawWorkspaceKey,
  });
  const state = await resetProtectedStorageBootstrapState({
    body: {
      ...body,
      additionalWrappedKeys: [recoveryKey],
    },
  });
  if (!isReadyState(state)) {
    return {
      ok: false,
      state,
      reason:
        getLastProtectedStorageActionError() ??
        "Could not reset the selected workspace encryption key.",
    };
  }
  const remembered = await rememberUnlockedWorkspace({
    workspaceId: input.workspaceId,
    keyVersion: state.workspaceKeyVersion,
    rawWorkspaceKey: body.rawWorkspaceKey,
  });
  if (!remembered.ok) {
    return {
      ok: false,
      state,
      reason: remembered.reason,
    };
  }
  rememberWorkspaceRecoveryPhrase({
    workspaceId: input.workspaceId,
    keyVersion: state.workspaceKeyVersion,
    recoveryPhrase: recoveryKey.recoveryPhrase,
  });
  input.onStatus?.("ready");
  return {
    ok: true,
    state,
    keyVersion: state.workspaceKeyVersion,
    rawWorkspaceKey: body.rawWorkspaceKey,
  };
}
