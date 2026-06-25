import { useAuth } from "@clerk/clerk-react";
import { useActionQuery } from "@center/center";
import { describeProtectedStorageBootstrapForUi } from "@center/openclaw/features/storage/types/protected-storage-bootstrap";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";

import {
  fetchProtectedStorageBootstrapState,
  readStoredWorkspaceRawKey,
  subscribeProtectedStorageAccessChanged,
  type ProtectedStorageBootstrapClientState,
} from "./protectedStorageBootstrapApi.js";
import { getCenterProtectedStorageBootstrapState } from "./protectedStorageBootstrapLocal.js";
import { useCenterSession } from "./CenterSessionContext.js";
import {
  passkeySetupButtonLabel,
  passkeySetupProgressLabel,
} from "./workspacePasskeyCopy.js";
import {
  enableCenterDevelopmentPseudoPasskeyFallback,
  getCenterPasskeySetupMode,
  getCenterWorkspaceRecipientKeyId,
  hasCenterWorkspaceDeviceKeyCredential,
} from "./workspacePasskeyPrfUnlock.js";
import {
  ensureProtectedStorageBrowserAccess,
  ensureProtectedStorageDeviceKey,
  resetProtectedStorageWorkspaceKeyForCurrentBrowser,
  type ProtectedStorageBrowserAccessStatus,
} from "./protectedStorageBrowserAccess.js";
import {
  canAutoUnlockProtectedStorageForAgentBrowser,
  ensureProtectedStorageAgentBrowserAutoUnlock,
  type ProtectedStorageAgentBrowserAutoStatus,
} from "./protectedStorageAgentBrowserAutoUnlock.js";

const noticeStyle = {
  padding: "0.55rem 0.65rem",
  border: "1px solid color-mix(in srgb, var(--center-brand-gold) 45%, transparent)",
  borderRadius: "0.7rem",
  background: "var(--center-brand-gold-soft)",
  display: "grid",
  gap: "0.45rem",
  width: "100%",
  boxSizing: "border-box",
} as const;

const bannerTitleStyle = {
  margin: 0,
  fontWeight: 600,
  fontSize: "0.78rem",
  lineHeight: 1.25,
} as const;

const bannerDetailStyle = {
  margin: 0,
  color: "#94a3b8",
  fontSize: "0.72rem",
  lineHeight: 1.25,
} as const;

const bannerButtonWrapStyle = {
  display: "inline-flex",
  alignItems: "center",
} as const;

function formatAgentBrowserAutoStatus(status: ProtectedStorageAgentBrowserAutoStatus | null): string {
  switch (status) {
    case "bootstrapping":
      return "Creating workspace encryption...";
    case "recovering":
      return "Looking for an existing workspace-key grant...";
    case "enrolling":
      return "Connecting this browser to the workspace...";
    case "registering":
      return "Registering this browser with the workspace...";
    case "waiting_for_wrapped_key":
      return "Waiting for workspace access to attach to this browser...";
    case "unlocking":
      return "Unlocking workspace content for this browser...";
    case "ready":
      return "Workspace access is ready.";
    case "checking":
    default:
      return "Preparing workspace access...";
  }
}

function formatBrowserAccessStatus(status: ProtectedStorageBrowserAccessStatus | null): string {
  switch (status) {
    case "creating_browser_passkey":
      return "Setting up this device key...";
    case "creating_workspace_key":
      return "Creating selected workspace encryption...";
    case "registering_browser":
      return "Registering this device key with the selected workspace...";
    case "recovering_workspace_key":
      return "Looking for an available workspace-key grant...";
    case "enrolling_browser":
      return "Attaching the selected workspace key to this browser...";
    case "unlocking":
      return "Unlocking the selected workspace...";
    case "waiting_for_workspace_key":
      return "Waiting for the selected workspace key...";
    case "ready":
      return "Workspace access is ready.";
    case "checking":
    default:
      return "Checking selected workspace access...";
  }
}

export type CenterProtectedStorageNoticeRenderProps = {
  needsAttention: boolean;
  content: ReactNode | null;
};

export type CenterProtectedStorageBannerProps = {
  children?: (props: CenterProtectedStorageNoticeRenderProps) => ReactNode;
  onNeedsAttentionChange?: (needsAttention: boolean) => void;
};

type WorkspaceAllowedViewersPayload = {
  canResetWorkspaceKey?: boolean;
};

function useReportProtectedStorageAttention(
  needsAttention: boolean,
  onNeedsAttentionChange: ((needsAttention: boolean) => void) | undefined,
) {
  useEffect(() => {
    onNeedsAttentionChange?.(needsAttention);
    return () => onNeedsAttentionChange?.(false);
  }, [needsAttention, onNeedsAttentionChange]);
}

function renderProtectedStorageNotice(
  children: CenterProtectedStorageBannerProps["children"],
  props: CenterProtectedStorageNoticeRenderProps,
) {
  if (children) {
    return <>{children(props)}</>;
  }
  return <>{props.content}</>;
}

function CenterProtectedStorageBannerLocalOnly({
  children,
  onNeedsAttentionChange,
}: CenterProtectedStorageBannerProps) {
  const state = getCenterProtectedStorageBootstrapState();
  const { headline, detail, isReady, status } = describeProtectedStorageBootstrapForUi(state);
  const needsAttention = !isReady && status !== "not_enabled";
  useReportProtectedStorageAttention(needsAttention, onNeedsAttentionChange);
  const content = needsAttention ? (
    <div role="status" style={noticeStyle}>
      <p style={bannerTitleStyle}>{headline}</p>
      <p style={bannerDetailStyle}>{detail}</p>
    </div>
  ) : null;
  return renderProtectedStorageNotice(children, { needsAttention, content });
}

function CenterProtectedStorageBannerClerk({
  children,
  onNeedsAttentionChange,
}: CenterProtectedStorageBannerProps) {
  const { workspace, isAuthenticated, isAuthReady } = useCenterSession();
  const { isLoaded: isClerkLoaded, isSignedIn } = useAuth();
  const allowedViewersQuery = useActionQuery<"center.workspace.keyring.allowedViewers", undefined, WorkspaceAllowedViewersPayload>(
    "center.workspace.keyring.allowedViewers",
    undefined,
  );
  const isSessionLoaded = isClerkLoaded && isAuthReady;
  const isWorkspaceSignedIn = isSignedIn || isAuthenticated;
  const [state, setState] = useState<ProtectedStorageBootstrapClientState>(() =>
    getCenterProtectedStorageBootstrapState(),
  );
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteErrorState] = useState<string | null>(null);
  const setCompleteError = (message: string | null) => {
    setCompleteErrorState(message);
  };
  const [grantReady, setGrantReady] = useState(false);
  const [hasLocalPasskey, setHasLocalPasskey] = useState(() => hasCenterWorkspaceDeviceKeyCredential());
  const [registeringBrowser, setRegisteringBrowser] = useState(false);
  const [browserAccessStatus, setBrowserAccessStatus] =
    useState<ProtectedStorageBrowserAccessStatus | null>(null);
  const [agentBrowserAutoStatus, setAgentBrowserAutoStatus] =
    useState<ProtectedStorageAgentBrowserAutoStatus | null>(null);
  const [workspaceAccessBlocked, setWorkspaceAccessBlocked] = useState(false);
  const agentBrowserAutoAttemptKeyRef = useRef<string | null>(null);
  const browserAutoAttachAttemptKeyRef = useRef<string | null>(null);
  const [, setSetupModeVersion] = useState(0);

  useEffect(() => {
    if (!isSessionLoaded || !isWorkspaceSignedIn) {
      setState(getCenterProtectedStorageBootstrapState());
      return;
    }
    const autoAttemptKey = [
      workspace?.id ?? "",
      state.phase,
      "workspaceKeyVersion" in state ? state.workspaceKeyVersion ?? "" : "",
      grantReady ? "grant" : "no-grant",
      hasLocalPasskey ? "device-key" : "no-device-key",
    ].join(":");
    if (agentBrowserAutoAttemptKeyRef.current === autoAttemptKey) {
      return;
    }
    agentBrowserAutoAttemptKeyRef.current = autoAttemptKey;
    let cancelled = false;
    void (async () => {
      const fromApi = await fetchProtectedStorageBootstrapState();
      if (cancelled) {
        return;
      }
      if (fromApi != null) {
        setState(fromApi);
        if (fromApi.phase === "ready" && typeof fromApi.workspaceKeyVersion === "number") {
          const storedRawKey = readStoredWorkspaceRawKey({
            workspaceId: workspace?.id,
            keyVersion: fromApi.workspaceKeyVersion,
          });
          setGrantReady(storedRawKey != null);
        } else {
          setGrantReady(false);
        }
        setHasLocalPasskey(hasCenterWorkspaceDeviceKeyCredential());
      } else {
        setState(getCenterProtectedStorageBootstrapState());
        setGrantReady(false);
        setHasLocalPasskey(hasCenterWorkspaceDeviceKeyCredential());
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isSessionLoaded, isWorkspaceSignedIn, workspace?.id]);

  useEffect(() => {
    if (!isSessionLoaded || !isWorkspaceSignedIn) {
      return;
    }
    let cancelled = false;
    const unsubscribe = subscribeProtectedStorageAccessChanged(() => {
      void (async () => {
        const fromApi = await fetchProtectedStorageBootstrapState();
        if (cancelled || fromApi == null) {
          return;
        }
        setState(fromApi);
        if (fromApi.phase === "ready" && typeof fromApi.workspaceKeyVersion === "number") {
          setGrantReady(
            readStoredWorkspaceRawKey({
              workspaceId: workspace?.id,
              keyVersion: fromApi.workspaceKeyVersion,
            }) != null,
          );
        }
        setHasLocalPasskey(hasCenterWorkspaceDeviceKeyCredential());
      })();
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [isSessionLoaded, isWorkspaceSignedIn, workspace?.id]);

  useEffect(() => {
    if (
      !isSessionLoaded ||
      !isWorkspaceSignedIn ||
      state.phase !== "ready" ||
      grantReady ||
      !hasLocalPasskey ||
      state.hasWrappedWorkspaceKey !== false
    ) {
      return;
    }
    let cancelled = false;
    const refresh = async () => {
      const fromApi = await fetchProtectedStorageBootstrapState();
      if (cancelled || fromApi == null) {
        return;
      }
      setState(fromApi);
    };
    const interval = window.setInterval(() => {
      void refresh();
    }, 3_000);
    void refresh();
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [grantReady, hasLocalPasskey, isSessionLoaded, isWorkspaceSignedIn, state]);

  const { headline, detail, isReady, status } = describeProtectedStorageBootstrapForUi(state);
  const needsAttention = !((isReady && grantReady) || status === "not_enabled");
  useReportProtectedStorageAttention(needsAttention, onNeedsAttentionChange);

  useEffect(() => {
    if (
      !isSessionLoaded ||
      !isWorkspaceSignedIn ||
      !needsAttention ||
      state.phase === "needs_user_secret" ||
      completing ||
      registeringBrowser ||
      !canAutoUnlockProtectedStorageForAgentBrowser()
    ) {
      return;
    }
    let cancelled = false;
    setAgentBrowserAutoStatus("checking");
    void ensureProtectedStorageAgentBrowserAutoUnlock({
      workspaceId: workspace?.id,
      onStatus: (nextStatus) => {
        if (!cancelled) setAgentBrowserAutoStatus(nextStatus);
      },
    }).then(async (result) => {
      if (cancelled) return;
      if (result.ok) {
        setGrantReady(true);
        setWorkspaceAccessBlocked(false);
        setHasLocalPasskey(hasCenterWorkspaceDeviceKeyCredential());
        const fromApi = await fetchProtectedStorageBootstrapState();
        if (!cancelled && fromApi != null) {
          setState(fromApi);
        }
        if (!cancelled) {
          setCompleteError(null);
          setAgentBrowserAutoStatus(null);
        }
        return;
      }
      setHasLocalPasskey(hasCenterWorkspaceDeviceKeyCredential());
      if (result.state != null) {
        setState(result.state);
      }
      setWorkspaceAccessBlocked(true);
      setCompleteError(result.reason);
      setAgentBrowserAutoStatus(null);
    }).catch((err) => {
      if (cancelled) return;
      setWorkspaceAccessBlocked(true);
      setAgentBrowserAutoStatus(null);
      setCompleteError(err instanceof Error ? err.message : String(err));
    });
    return () => {
      cancelled = true;
    };
  }, [
    completing,
    grantReady,
    isSessionLoaded,
    isWorkspaceSignedIn,
    needsAttention,
    registeringBrowser,
    state,
    workspace?.id,
  ]);

  const agentBrowserAutoActive = agentBrowserAutoStatus != null;
  const autoBootstrappingWorkspace =
    state.phase === "needs_user_secret" &&
    isSessionLoaded &&
    isWorkspaceSignedIn &&
    hasLocalPasskey;
  const showComplete =
    state.phase === "needs_user_secret" &&
    isSessionLoaded &&
    isWorkspaceSignedIn &&
    !hasLocalPasskey &&
    !completing &&
    !registeringBrowser &&
    !agentBrowserAutoActive;
  const passkeySetupMode = getCenterPasskeySetupMode();
  const setupButtonLabel = passkeySetupButtonLabel({
    developmentPseudo: passkeySetupMode.kind === "development_pseudo",
  });
  const setupProgress = passkeySetupProgressLabel({
    developmentPseudo: passkeySetupMode.kind === "development_pseudo",
  });
  const canSetupLocalPasskey = passkeySetupMode.kind !== "unavailable";
  const canResetWorkspaceKey = allowedViewersQuery.data?.canResetWorkspaceKey === true;
  const switchToPseudoPasskeyFallback = () => {
    if (passkeySetupMode.kind !== "native" || !enableCenterDevelopmentPseudoPasskeyFallback()) {
      return false;
    }
    setCompleteError(null);
    setSetupModeVersion((version) => version + 1);
    return true;
  };
  const localWrappingKeyId = getCenterWorkspaceRecipientKeyId();
  const hasWrappedKeyForLocalPasskey =
    localWrappingKeyId != null &&
    (state.wrappedWorkspaceKeys?.some(
      (key) => key.kind === "public_key" && key.wrappingKeyId === localWrappingKeyId,
    ) ?? false);
  const readyWithoutLocalPasskey =
    state.phase === "ready" && isSessionLoaded && isWorkspaceSignedIn && !grantReady && !hasLocalPasskey;
  const waitingForWrappedKey =
    state.phase === "ready" &&
    isSessionLoaded &&
    isWorkspaceSignedIn &&
    !grantReady &&
    hasLocalPasskey &&
    !hasWrappedKeyForLocalPasskey &&
    !completing;
  const showUnlock =
    state.phase === "ready" &&
    isSessionLoaded &&
    isWorkspaceSignedIn &&
    !grantReady &&
    hasLocalPasskey &&
    hasWrappedKeyForLocalPasskey &&
    !completing &&
    !agentBrowserAutoActive;
  const showResetWorkspaceKey =
    waitingForWrappedKey &&
    workspaceAccessBlocked &&
    canResetWorkspaceKey &&
    hasLocalPasskey &&
    !completing &&
    !registeringBrowser &&
    !agentBrowserAutoActive;
  const setupDeviceKeyDetail =
    "Set up this browser's device key once. Center will connect the selected workspace automatically after that.";

  async function runBrowserAccess(input: {
    createBrowserPasskey: boolean;
    bootstrapWorkspaceIfNeeded: boolean;
    pending: "completing" | "registering";
  }) {
    if (input.pending === "completing") {
      setCompleting(true);
    } else {
      setRegisteringBrowser(true);
    }
    setBrowserAccessStatus("checking");
    try {
      const result = await ensureProtectedStorageBrowserAccess({
        workspaceId: workspace?.id,
        state,
        createBrowserPasskey: input.createBrowserPasskey,
        bootstrapWorkspaceIfNeeded: input.bootstrapWorkspaceIfNeeded,
        onStatus: setBrowserAccessStatus,
      });
      if (result.state != null) {
        setState(result.state);
      }
      setHasLocalPasskey(hasCenterWorkspaceDeviceKeyCredential());
      setGrantReady(result.ok);
      setWorkspaceAccessBlocked(!result.ok);
      if (!result.ok) {
        setCompleteError(result.reason);
      }
    } catch (err) {
      if (switchToPseudoPasskeyFallback()) {
        return;
      }
      setWorkspaceAccessBlocked(true);
      setCompleteError(err instanceof Error ? err.message : String(err));
    } finally {
      setBrowserAccessStatus(null);
      setCompleting(false);
      setRegisteringBrowser(false);
    }
  }

  useEffect(() => {
    if (
      !isSessionLoaded ||
      !isWorkspaceSignedIn ||
      state.phase !== "ready" ||
      typeof state.workspaceKeyVersion !== "number" ||
      grantReady ||
      !hasLocalPasskey ||
      hasWrappedKeyForLocalPasskey ||
      completing ||
      registeringBrowser ||
      agentBrowserAutoActive
    ) {
      return;
    }
    const attemptKey = `${workspace?.id ?? ""}:${state.workspaceKeyVersion}`;
    if (browserAutoAttachAttemptKeyRef.current === attemptKey) {
      return;
    }
    browserAutoAttachAttemptKeyRef.current = attemptKey;
    setCompleteError(null);
    setWorkspaceAccessBlocked(false);
    void runBrowserAccess({
      createBrowserPasskey: false,
      bootstrapWorkspaceIfNeeded: false,
      pending: "registering",
    });
  }, [
    agentBrowserAutoActive,
    completing,
    grantReady,
    hasLocalPasskey,
    hasWrappedKeyForLocalPasskey,
    isSessionLoaded,
    isWorkspaceSignedIn,
    registeringBrowser,
    state,
    workspace?.id,
  ]);

  useEffect(() => {
    if (
      !isSessionLoaded ||
      !isWorkspaceSignedIn ||
      state.phase !== "needs_user_secret" ||
      !hasLocalPasskey ||
      completing ||
      registeringBrowser ||
      agentBrowserAutoActive
    ) {
      return;
    }
    const attemptKey = `${workspace?.id ?? ""}:initial`;
    if (browserAutoAttachAttemptKeyRef.current === attemptKey) {
      return;
    }
    browserAutoAttachAttemptKeyRef.current = attemptKey;
    setCompleteError(null);
    setWorkspaceAccessBlocked(false);
    void runBrowserAccess({
      createBrowserPasskey: false,
      bootstrapWorkspaceIfNeeded: true,
      pending: "registering",
    });
  }, [
    agentBrowserAutoActive,
    completing,
    hasLocalPasskey,
    isSessionLoaded,
    isWorkspaceSignedIn,
    registeringBrowser,
    state.phase,
    workspace?.id,
  ]);

  const onCompleteBootstrap = () => {
    setCompleteError(null);
    setWorkspaceAccessBlocked(false);
    setCompleting(true);
    setBrowserAccessStatus("creating_browser_passkey");
    void ensureProtectedStorageDeviceKey({
      workspaceId: workspace?.id,
      state,
      onStatus: setBrowserAccessStatus,
    }).then((result) => {
      if (result.state != null) {
        setState(result.state);
      }
      setHasLocalPasskey(hasCenterWorkspaceDeviceKeyCredential());
      setWorkspaceAccessBlocked(!result.ok);
      if (!result.ok) {
        setCompleteError(result.reason);
      }
    }).catch((err) => {
      if (switchToPseudoPasskeyFallback()) {
        return;
      }
      setWorkspaceAccessBlocked(true);
      setCompleteError(err instanceof Error ? err.message : String(err));
    }).finally(() => {
      setBrowserAccessStatus(null);
      setCompleting(false);
    });
  };

  const onUnlockWorkspace = () => {
    if (state.phase !== "ready" || typeof state.workspaceKeyVersion !== "number") {
      return;
    }
    if (!hasCenterWorkspaceDeviceKeyCredential()) {
      setHasLocalPasskey(false);
      setCompleteError("Set up this device key before connecting this browser to workspace encryption.");
      return;
    }
    setCompleteError(null);
    setWorkspaceAccessBlocked(false);
    void runBrowserAccess({
      createBrowserPasskey: false,
      bootstrapWorkspaceIfNeeded: false,
      pending: "completing",
    });
  };

  const onRegisterBrowser = () => {
    if (state.phase !== "ready") {
      return;
    }
    setCompleteError(null);
    setWorkspaceAccessBlocked(false);
    void runBrowserAccess({
      createBrowserPasskey: true,
      bootstrapWorkspaceIfNeeded: false,
      pending: "registering",
    });
  };

  const onResetWorkspaceKey = () => {
    if (completing || registeringBrowser || !canResetWorkspaceKey) {
      return;
    }
    const confirmed = window.confirm(
      "Reset the workspace key for this workspace? Existing encrypted document data must be reimported or rewritten under the new key.",
    );
    if (!confirmed) {
      return;
    }
    setCompleteError(null);
    setWorkspaceAccessBlocked(false);
    setCompleting(true);
    setBrowserAccessStatus("creating_workspace_key");
    void resetProtectedStorageWorkspaceKeyForCurrentBrowser({
      workspaceId: workspace?.id,
      onStatus: setBrowserAccessStatus,
    }).then((result) => {
      if (result.state != null) {
        setState(result.state);
      }
      setHasLocalPasskey(hasCenterWorkspaceDeviceKeyCredential());
      setGrantReady(result.ok);
      setWorkspaceAccessBlocked(!result.ok);
      setCompleteError(result.ok ? null : result.reason);
    }).catch((err) => {
      setWorkspaceAccessBlocked(true);
      setCompleteError(err instanceof Error ? err.message : String(err));
    }).finally(() => {
      setBrowserAccessStatus(null);
      setCompleting(false);
    });
  };

  const noticeTitle = autoBootstrappingWorkspace
    ? agentBrowserAutoActive
      ? "Connecting workspace access"
      : "Setting up workspace encryption"
    : readyWithoutLocalPasskey || showComplete
      ? agentBrowserAutoActive
        ? "Connecting workspace access"
        : "Set up this device key"
      : waitingForWrappedKey
        ? agentBrowserAutoActive
          ? "Connecting workspace access"
          : workspaceAccessBlocked
            ? "Workspace access needed"
            : "Connecting to workspace"
        : headline;
  const noticeDetail = autoBootstrappingWorkspace
    ? agentBrowserAutoActive
      ? formatAgentBrowserAutoStatus(agentBrowserAutoStatus)
      : "This device key is ready. Center is connecting the selected workspace automatically."
    : readyWithoutLocalPasskey || showComplete
      ? agentBrowserAutoActive
        ? formatAgentBrowserAutoStatus(agentBrowserAutoStatus)
        : setupDeviceKeyDetail
      : waitingForWrappedKey
        ? agentBrowserAutoActive
          ? formatAgentBrowserAutoStatus(agentBrowserAutoStatus)
          : workspaceAccessBlocked
            ? "This browser has a device key but cannot read the workspace key yet."
            : "Waiting for this browser to receive workspace key access…"
        : detail;

  if (!needsAttention) {
    return renderProtectedStorageNotice(children, { needsAttention, content: null });
  }

  const content = (
    <div role="status" style={noticeStyle}>
      <p style={bannerTitleStyle}>{noticeTitle}</p>
      <p style={bannerDetailStyle}>{noticeDetail}</p>
      {showComplete && canSetupLocalPasskey && !agentBrowserAutoActive ? (
        <div style={bannerButtonWrapStyle}>
          <WorkspaceButton type="button" appearance="primary" onClick={onCompleteBootstrap}>
            {setupButtonLabel}
          </WorkspaceButton>
        </div>
      ) : null}
      {showUnlock ? (
        <div style={bannerButtonWrapStyle}>
          <WorkspaceButton type="button" appearance="primary" onClick={onUnlockWorkspace}>
            Unlock workspace
          </WorkspaceButton>
        </div>
      ) : null}
      {showResetWorkspaceKey ? (
        <div style={bannerButtonWrapStyle}>
          <WorkspaceButton type="button" appearance="primary" onClick={onResetWorkspaceKey}>
            Reset workspace key
          </WorkspaceButton>
        </div>
      ) : null}
      {readyWithoutLocalPasskey && !registeringBrowser && canSetupLocalPasskey && !agentBrowserAutoActive ? (
        <div style={bannerButtonWrapStyle}>
          <WorkspaceButton type="button" appearance="primary" onClick={onRegisterBrowser}>
            {setupButtonLabel}
          </WorkspaceButton>
        </div>
      ) : null}
      {completing ? (
        <p style={bannerDetailStyle}>{formatBrowserAccessStatus(browserAccessStatus)}</p>
      ) : null}
      {registeringBrowser ? (
        <p style={bannerDetailStyle}>{browserAccessStatus ? formatBrowserAccessStatus(browserAccessStatus) : setupProgress}</p>
      ) : null}
      {agentBrowserAutoActive ? (
        <p style={bannerDetailStyle}>Preparing workspace access automatically...</p>
      ) : null}
      {completeError ? (
        <p style={{ ...bannerDetailStyle, color: "var(--center-brand-gold-bright)" }}>
          {completeError}
        </p>
      ) : null}
    </div>
  );
  return renderProtectedStorageNotice(children, { needsAttention, content });
}

/**
 * TRF-022: prefer server-persisted bootstrap metadata when Clerk is active; fall back to
 * sessionStorage for offline / dev without breaking local mocks.
 */
export function CenterProtectedStorageBanner(props: CenterProtectedStorageBannerProps) {
  const hasClerk = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim());
  if (!hasClerk) {
    return <CenterProtectedStorageBannerLocalOnly {...props} />;
  }
  return <CenterProtectedStorageBannerClerk {...props} />;
}
