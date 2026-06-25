import {
  enrollProtectedStoragePasskey,
  fetchProtectedStorageBootstrapState,
  mintWorkspaceBackendGrant,
  putProtectedStorageBootstrapState,
  recoverWorkspaceBackendGrantForBrowserEnrollment,
  rememberWorkspaceBackendGrantReceipt,
  rememberWorkspaceRawKey,
  resetProtectedStorageBootstrapState,
  type ProtectedStorageBootstrapClientState,
} from "./protectedStorageBootstrapApi.js";
import {
  createCenterWorkspacePasskeyPrfBootstrap,
  createCenterWorkspacePasskeyPrfEnrollment,
  isCenterAgentBrowserPasskeyPrfMockEnabled,
  CENTER_PASSKEY_PRF_TEST_STORAGE_KEY,
  unlockCenterWorkspaceRecipientWrappedKey,
} from "./workspacePasskeyPrfUnlock.js";
import {
  createWorkspaceRecoveryWrappedKey,
  readPendingWorkspaceRecoveryPhrase,
  rememberPendingWorkspaceRecoveryPhrase,
  unlockWorkspaceWithRecoveryPhrase,
} from "./workspaceRecoveryPhrase.js";

export type CenterProtectedStorageAgentBrowserTestApi = {
  isEnabled: () => boolean;
  clearLocalCredential: () => void;
  readState: () => Promise<ProtectedStorageBootstrapClientState | null>;
  bootstrapWorkspace: () => Promise<{
    state: ProtectedStorageBootstrapClientState | null;
    rawWorkspaceKey: string;
    keyVersion: number;
    recoveryPhrase: string;
  }>;
  unlockWorkspace: () => Promise<{
    rawWorkspaceKey: string;
    keyVersion: number;
  }>;
  unlockWorkspaceWithRecoveryPhrase: (input: {
    recoveryPhrase: string;
  }) => Promise<{
    rawWorkspaceKey: string;
    keyVersion: number;
  }>;
  mintGrant: (input: {
    rawWorkspaceKey: string;
    keyVersion: number;
    ttlMs?: number;
  }) => Promise<boolean>;
  clearStoredWorkspaceAccess: () => void;
  readPendingRecoveryPhrase: () => string | null;
  setRawWorkspaceKeyForCurrentBrowser: (input: {
    rawWorkspaceKey: string;
    keyVersion?: number;
    ttlMs?: number;
  }) => Promise<{
    keyVersion: number;
    grantReady: boolean;
  }>;
  enrollCurrentBrowser: (input: {
    rawWorkspaceKey: string;
    keyVersion: number;
  }) => Promise<ProtectedStorageBootstrapClientState | null>;
  recoverCurrentBrowserFromBackendGrant: () => Promise<ProtectedStorageBootstrapClientState | null>;
  resetWorkspaceKey: () => Promise<{
    state: ProtectedStorageBootstrapClientState | null;
    rawWorkspaceKey: string;
    keyVersion: number;
    recoveryPhrase: string;
  }>;
};

type ProtectedStorageReadyClientState = ProtectedStorageBootstrapClientState & {
  phase: "ready";
  workspaceKeyVersion: number;
};

declare global {
  interface Window {
    __CENTER_PROTECTED_STORAGE_TEST__?: CenterProtectedStorageAgentBrowserTestApi;
  }
}

function requireAgentBrowserMock(): void {
  if (!isCenterAgentBrowserPasskeyPrfMockEnabled()) {
    throw new Error("Center protected-storage test helpers are only enabled for local Agent Browser sessions.");
  }
}

function currentWorkspaceId(): string | undefined {
  return new URLSearchParams(window.location.search).get("workspaceId") ?? undefined;
}

function isReadyStateWithWorkspaceKeyVersion(
  state: ProtectedStorageBootstrapClientState | null,
): state is ProtectedStorageReadyClientState {
  return state?.phase === "ready" && "workspaceKeyVersion" in state && typeof state.workspaceKeyVersion === "number";
}

async function requireReadyState(): Promise<ProtectedStorageReadyClientState> {
  const state = await fetchProtectedStorageBootstrapState();
  if (!isReadyStateWithWorkspaceKeyVersion(state)) {
    throw new Error("Workspace protected storage is not ready.");
  }
  return state;
}

export function installCenterProtectedStorageAgentBrowserTestApi(): void {
  if (typeof window === "undefined" || !import.meta.env.DEV) {
    return;
  }

  window.__CENTER_PROTECTED_STORAGE_TEST__ = {
    isEnabled: isCenterAgentBrowserPasskeyPrfMockEnabled,
    clearLocalCredential: () => {
      requireAgentBrowserMock();
      window.localStorage.removeItem(CENTER_PASSKEY_PRF_TEST_STORAGE_KEY);
    },
    readState: async () => {
      requireAgentBrowserMock();
      return fetchProtectedStorageBootstrapState();
    },
    bootstrapWorkspace: async () => {
      requireAgentBrowserMock();
      const body = await createCenterWorkspacePasskeyPrfBootstrap();
      const recoveryKey = await createWorkspaceRecoveryWrappedKey({
        rawWorkspaceKey: body.rawWorkspaceKey,
      });
      const state = await putProtectedStorageBootstrapState({
        body: {
          ...body,
          additionalWrappedKeys: [recoveryKey],
        },
      });
      if (!isReadyStateWithWorkspaceKeyVersion(state)) {
        throw new Error("Bootstrap did not return a workspace key version.");
      }
      const minted = await mintWorkspaceBackendGrant({
        keyVersion: state.workspaceKeyVersion,
        rawWorkspaceKey: body.rawWorkspaceKey,
        purpose: "runtime_work",
      });
      if (!minted) {
        throw new Error("Bootstrap completed but backend workspace-key grant minting failed.");
      }
      rememberWorkspaceRawKey({
        workspaceId: currentWorkspaceId(),
        keyVersion: state.workspaceKeyVersion,
        rawWorkspaceKey: body.rawWorkspaceKey,
      });
      rememberWorkspaceBackendGrantReceipt(minted);
      if (currentWorkspaceId()) {
        rememberPendingWorkspaceRecoveryPhrase({
          workspaceId: currentWorkspaceId()!,
          keyVersion: state.workspaceKeyVersion,
          recoveryPhrase: recoveryKey.recoveryPhrase,
          createdAt: Date.now(),
        });
      }
      return {
        state,
        rawWorkspaceKey: body.rawWorkspaceKey,
        keyVersion: state.workspaceKeyVersion,
        recoveryPhrase: recoveryKey.recoveryPhrase,
      };
    },
    unlockWorkspace: async () => {
      requireAgentBrowserMock();
      const state = await requireReadyState();
      const rawWorkspaceKey = await unlockCenterWorkspaceRecipientWrappedKey({
        wrappedWorkspaceKeys: state.wrappedWorkspaceKeys?.map((key) => ({
          wrappingKeyId: key.wrappingKeyId,
          wrappedKey: key.wrappedKey,
          kind: key.kind,
        })) ?? [],
      });
      const minted = await mintWorkspaceBackendGrant({
        keyVersion: state.workspaceKeyVersion,
        rawWorkspaceKey,
        purpose: "runtime_work",
      });
      if (!minted) {
        throw new Error("Workspace unlocked but backend workspace-key grant minting failed.");
      }
      rememberWorkspaceRawKey({
        workspaceId: currentWorkspaceId(),
        keyVersion: state.workspaceKeyVersion,
        rawWorkspaceKey,
      });
      rememberWorkspaceBackendGrantReceipt(minted);
      return {
        rawWorkspaceKey,
        keyVersion: state.workspaceKeyVersion,
      };
    },
    unlockWorkspaceWithRecoveryPhrase: async (input) => {
      requireAgentBrowserMock();
      const state = await requireReadyState();
      const rawWorkspaceKey = await unlockWorkspaceWithRecoveryPhrase({
        recoveryPhrase: input.recoveryPhrase,
        wrappedWorkspaceKeys: state.wrappedWorkspaceKeys?.map((key) => ({
          kind: key.kind,
          wrappingKeyId: key.wrappingKeyId,
          wrappedKey: key.wrappedKey,
          wrapIv: key.wrapIv,
        })) ?? [],
      });
      const minted = await mintWorkspaceBackendGrant({
        keyVersion: state.workspaceKeyVersion,
        rawWorkspaceKey,
        purpose: "runtime_work",
      });
      if (!minted) {
        throw new Error("Recovery phrase unlocked the workspace, but backend grant minting failed.");
      }
      rememberWorkspaceRawKey({
        workspaceId: currentWorkspaceId(),
        keyVersion: state.workspaceKeyVersion,
        rawWorkspaceKey,
      });
      rememberWorkspaceBackendGrantReceipt(minted);
      return {
        rawWorkspaceKey,
        keyVersion: state.workspaceKeyVersion,
      };
    },
    mintGrant: async (input) => {
      requireAgentBrowserMock();
      const minted = await mintWorkspaceBackendGrant({
        keyVersion: input.keyVersion,
        rawWorkspaceKey: input.rawWorkspaceKey,
        purpose: "runtime_work",
        ttlMs: input.ttlMs,
      });
      if (minted != null) {
        rememberWorkspaceRawKey({
          workspaceId: currentWorkspaceId(),
          keyVersion: input.keyVersion,
          rawWorkspaceKey: input.rawWorkspaceKey,
        });
        rememberWorkspaceBackendGrantReceipt(minted);
      }
      return minted != null;
    },
    clearStoredWorkspaceAccess: () => {
      requireAgentBrowserMock();
      rememberWorkspaceRawKey(null);
      rememberWorkspaceBackendGrantReceipt(null);
    },
    readPendingRecoveryPhrase: () => {
      requireAgentBrowserMock();
      const currentState = readPendingWorkspaceRecoveryPhrase({
        workspaceId: currentWorkspaceId(),
      });
      return currentState?.recoveryPhrase ?? null;
    },
    setRawWorkspaceKeyForCurrentBrowser: async (input) => {
      requireAgentBrowserMock();
      const state = await requireReadyState();
      const keyVersion = input.keyVersion ?? state.workspaceKeyVersion;
      const minted = await mintWorkspaceBackendGrant({
        keyVersion,
        rawWorkspaceKey: input.rawWorkspaceKey,
        purpose: "runtime_work",
        ttlMs: input.ttlMs,
      });
      rememberWorkspaceRawKey({
        workspaceId: currentWorkspaceId(),
        keyVersion,
        rawWorkspaceKey: input.rawWorkspaceKey,
        ttlMs: input.ttlMs,
      });
      rememberWorkspaceBackendGrantReceipt(minted);
      return {
        keyVersion,
        grantReady: minted != null,
      };
    },
    enrollCurrentBrowser: async (input) => {
      requireAgentBrowserMock();
      const body = await createCenterWorkspacePasskeyPrfEnrollment({
        keyVersion: input.keyVersion,
        rawWorkspaceKey: input.rawWorkspaceKey,
      });
      const ok = await enrollProtectedStoragePasskey({ body });
      if (!ok) {
        throw new Error("Could not enroll current browser passkey.");
      }
      const minted = await mintWorkspaceBackendGrant({
        keyVersion: input.keyVersion,
        rawWorkspaceKey: input.rawWorkspaceKey,
        purpose: "runtime_work",
      });
      if (!minted) {
        throw new Error("Passkey enrolled but backend workspace-key grant minting failed.");
      }
      rememberWorkspaceRawKey({
        workspaceId: currentWorkspaceId(),
        keyVersion: input.keyVersion,
        rawWorkspaceKey: input.rawWorkspaceKey,
      });
      rememberWorkspaceBackendGrantReceipt(minted);
      return fetchProtectedStorageBootstrapState();
    },
    recoverCurrentBrowserFromBackendGrant: async () => {
      requireAgentBrowserMock();
      const recovered = await recoverWorkspaceBackendGrantForBrowserEnrollment();
      if (recovered == null) {
        throw new Error("No live backend workspace-key grant is available.");
      }
      return window.__CENTER_PROTECTED_STORAGE_TEST__!.enrollCurrentBrowser({
        keyVersion: recovered.keyVersion,
        rawWorkspaceKey: recovered.rawWorkspaceKey,
      });
    },
    resetWorkspaceKey: async () => {
      requireAgentBrowserMock();
      const body = await createCenterWorkspacePasskeyPrfBootstrap();
      const recoveryKey = await createWorkspaceRecoveryWrappedKey({
        rawWorkspaceKey: body.rawWorkspaceKey,
      });
      const state = await resetProtectedStorageBootstrapState({
        body: {
          ...body,
          additionalWrappedKeys: [recoveryKey],
        },
      });
      if (!isReadyStateWithWorkspaceKeyVersion(state)) {
        throw new Error("Reset did not return a workspace key version.");
      }
      const minted = await mintWorkspaceBackendGrant({
        keyVersion: state.workspaceKeyVersion,
        rawWorkspaceKey: body.rawWorkspaceKey,
        purpose: "runtime_work",
      });
      if (!minted) {
        throw new Error("Reset completed but backend workspace-key grant minting failed.");
      }
      rememberWorkspaceRawKey({
        workspaceId: currentWorkspaceId(),
        keyVersion: state.workspaceKeyVersion,
        rawWorkspaceKey: body.rawWorkspaceKey,
      });
      rememberWorkspaceBackendGrantReceipt(minted);
      if (currentWorkspaceId()) {
        rememberPendingWorkspaceRecoveryPhrase({
          workspaceId: currentWorkspaceId()!,
          keyVersion: state.workspaceKeyVersion,
          recoveryPhrase: recoveryKey.recoveryPhrase,
          createdAt: Date.now(),
        });
      }
      return {
        state,
        rawWorkspaceKey: body.rawWorkspaceKey,
        keyVersion: state.workspaceKeyVersion,
        recoveryPhrase: recoveryKey.recoveryPhrase,
      };
    },
  };
}
