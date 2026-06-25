import { useAuth, useClerk, useSession } from "@clerk/clerk-react";
import { sessionManager } from "@center/nexus-meta/browser/sessions";
import { actionQueryKeys } from "@center/center";
import { resolveCenterBrowserSessionState } from "@center/center/helpers/centerBrowserSessionState";
import { runAction, setActionCacheScope, setCenterActionRequestContextProvider } from "@center/center/action-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import type {
  CenterRole,
  CenterSessionCapabilities,
  CenterSessionAuthStatus,
  CenterSessionSnapshot,
  CenterSessionViewerProfile,
  CenterSessionWorkspace,
} from "./types.js";
import { useSurfacedCtx } from "../useSurfacedCtx.js";
import {
  CENTER_DEV_SESSION_CHANGE_EVENT,
  clearCenterDevClerkUserId,
  readCenterDevClerkOverride,
  readCenterDevClerkUserId,
  writeCenterDevClerkOverride,
  writeCenterDevClerkUserId,
} from "./centerDevSession.js";
import {
  canUseWorkspaceFriendDisplayModeControls,
  resolveWorkspaceFriendDisplayMode,
} from "./workspaceFriendDisplayModeLogic.js";
import {
  useWorkspaceVisualOverrides,
  type ResolvedWorkspaceVisualOverrides,
} from "./workspaceVisualOverrides.js";
import { installWorkspaceDocumentClientDecryptFetch } from "./workspaceDocumentClientDecryptFetch.js";
import {
  readStoredWorkspaceBackendGrantReceiptForWorkspace,
  subscribeProtectedStorageAccessChanged,
} from "./protectedStorageBootstrapApi.js";

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim() ?? "";

const CENTER_WORKSPACE_SESSION_QUERY_ROOT = ["center", "workspace", "session"] as const;
const CENTER_WORKSPACE_SESSION_MAX_RETRIES = 8;
const CENTER_WORKSPACE_SESSION_MAX_RETRY_DELAY_MS = 15_000;

type CenterWorkspaceSessionQueryData = {
  clerkUserId?: string;
  role: CenterRole;
  viewerProfile?: CenterSessionViewerProfile;
  workspace?: CenterSessionWorkspace;
  workspaces: CenterSessionWorkspace[];
  capabilities: CenterSessionCapabilities;
};

const DEFAULT_CENTER_SESSION_CAPABILITIES: CenterSessionCapabilities = {
  localRouteIslandsEnabled: false,
};

type BrowserSessionMetadataValue = string | number | boolean | null | undefined;

function setBrowserSessionMetadata(metadata: Record<string, BrowserSessionMetadataValue>): void {
  const metadataSessionManager = sessionManager as typeof sessionManager & {
    setMetadata?: (metadata: Record<string, BrowserSessionMetadataValue>) => void;
  };
  if (typeof metadataSessionManager.setMetadata !== "function") {
    return;
  }
  metadataSessionManager.setMetadata(metadata);
}

function centerWorkspaceSessionQueryKey(workspaceId: string, identityKey: string) {
  return [...CENTER_WORKSPACE_SESSION_QUERY_ROOT, workspaceId, identityKey] as const;
}

function readCenterDevClerkUserIdFromLocation(): string | null {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get("devClerkUserId")?.trim() ?? "";
  return value || null;
}

const CLERK_TERMINAL_SESSION_STATUSES = new Set([
  "abandoned",
  "ended",
  "expired",
  "removed",
  "replaced",
  "revoked",
]);

function getCenterWorkspaceSessionRetryDelay(failureCount: number): number {
  return Math.min(1_000 * 2 ** Math.max(0, failureCount - 1), CENTER_WORKSPACE_SESSION_MAX_RETRY_DELAY_MS);
}

function isLikelyAuthSessionFetchError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return /\b401\b|Unauthorized|Invalid session|invalid session|expired token|session token/i.test(msg);
}

async function fetchCenterWorkspaceSession(): Promise<CenterWorkspaceSessionQueryData> {
  const json = (await runAction({
    action: "center.workspace.session.get",
  })) as {
    clerkUserId?: string;
    role?: CenterRole;
    viewerProfile?: Partial<CenterSessionViewerProfile>;
    workspace?: Partial<CenterSessionWorkspace>;
    workspaces?: Partial<CenterSessionWorkspace>[];
    capabilities?: Partial<CenterSessionCapabilities>;
  };
  const capabilities = {
    localRouteIslandsEnabled: json.capabilities?.localRouteIslandsEnabled === true,
  };
  const friendDisplayModeControlsEnabled = canUseWorkspaceFriendDisplayModeControls(capabilities);
  const viewerProfile =
    typeof json.viewerProfile?.clerkUserId === "string" &&
    typeof json.viewerProfile?.displayName === "string"
      ? {
          clerkUserId: json.viewerProfile.clerkUserId.trim(),
          displayName: json.viewerProfile.displayName.trim() || json.viewerProfile.clerkUserId.trim(),
          username:
            typeof json.viewerProfile.username === "string" && json.viewerProfile.username.trim()
              ? json.viewerProfile.username.trim()
              : undefined,
          avatarColor:
            typeof json.viewerProfile.avatarColor === "string" && json.viewerProfile.avatarColor.trim()
              ? json.viewerProfile.avatarColor.trim()
              : undefined,
          avatarUrl:
            typeof json.viewerProfile.avatarUrl === "string" && json.viewerProfile.avatarUrl.trim()
              ? json.viewerProfile.avatarUrl.trim()
              : undefined,
          friendDisplayMode: resolveWorkspaceFriendDisplayMode(
            json.viewerProfile.friendDisplayMode,
            friendDisplayModeControlsEnabled,
          ),
          onboarded: json.viewerProfile.onboarded === true,
          aiPreference: json.viewerProfile.aiPreference === "disabled" ? ("disabled" as const) : ("enabled" as const),
        }
      : undefined;
  const workspace =
    typeof json.workspace?.id === "string" &&
    typeof json.workspace?.name === "string" &&
    typeof json.workspace?.isDefault === "boolean"
      ? {
          id: json.workspace.id,
          name: json.workspace.name,
          isDefault: json.workspace.isDefault,
        }
      : undefined;
  const workspaces = Array.isArray(json.workspaces)
    ? json.workspaces.flatMap((row) =>
        typeof row?.id === "string" &&
        typeof row?.name === "string" &&
        typeof row?.isDefault === "boolean"
          ? [
              {
                id: row.id,
                name: row.name,
                isDefault: row.isDefault,
              } satisfies CenterSessionWorkspace,
            ]
          : []
      )
    : [];
  const sessionData: CenterWorkspaceSessionQueryData = {
    clerkUserId: typeof json.clerkUserId === "string" ? json.clerkUserId.trim() || undefined : undefined,
    role: json.role === "admin" ? "admin" : "user",
    viewerProfile,
    workspace,
    workspaces,
    capabilities,
  };
  setBrowserSessionMetadata({
    userId: sessionData.clerkUserId ?? viewerProfile?.clerkUserId ?? null,
    clerkUserId: sessionData.clerkUserId ?? null,
    role: sessionData.role,
    actualRole: sessionData.role,
    workspaceId: workspace?.id ?? null,
    workspaceName: workspace?.name ?? null,
    viewerDisplayName: viewerProfile?.displayName ?? null,
    viewerUsername: viewerProfile?.username ?? null,
  });
  return sessionData;
}

export type CenterSessionContextValue = CenterSessionSnapshot & {
  authStatus: CenterSessionAuthStatus;
  authStatusMessage?: string;
  isAuthReady: boolean;
  hasClerkSession: boolean;
  isUsingDevSession: boolean;
  isViewingAsOtherUser: boolean;
  actualRole: CenterRole;
  visualOverrides: ResolvedWorkspaceVisualOverrides;
  refreshSession: () => void;
  signIn: () => void;
  signOut: () => Promise<void>;
};

type SurfacedCenterSessionContextValue = Omit<CenterSessionContextValue, "refreshSession" | "signIn" | "signOut">;

const centerSessionContextGlobal = globalThis as typeof globalThis & {
  __openclawCenterSessionContext?: ReturnType<typeof createContext<CenterSessionContextValue | null>>;
};

const CenterSessionContext =
  centerSessionContextGlobal.__openclawCenterSessionContext ??
  createContext<CenterSessionContextValue | null>(null);

centerSessionContextGlobal.__openclawCenterSessionContext = CenterSessionContext;

function CenterSessionClerkInner({
  children,
  requestedWorkspaceId,
}: {
  children: ReactNode;
  requestedWorkspaceId?: string;
}) {
  const { isSignedIn, isLoaded, getToken, userId } = useAuth();
  const { session: clerkSession } = useSession();
  const clerk = useClerk();
  const queryClient = useQueryClient();
  const locationDevClerkUserId = readCenterDevClerkUserIdFromLocation();
  const [devClerkUserId, setDevClerkUserId] = useState<string | null>(
    () => locationDevClerkUserId ?? readCenterDevClerkUserId()
  );
  const [devOverridesClerkSession, setDevOverridesClerkSession] = useState<boolean>(
    () => Boolean(locationDevClerkUserId) || readCenterDevClerkOverride()
  );
  const [actionContextReady, setActionContextReady] = useState(false);

  const trimmedWorkspaceId = requestedWorkspaceId?.trim() ?? "";
  const hasStoredDevSession = Boolean(devClerkUserId?.trim());
  const hasDevSession = hasStoredDevSession && (!isSignedIn || devOverridesClerkSession);
  const clerkActorSub =
    typeof (clerkSession as unknown as { actor?: { sub?: unknown } | null } | null)?.actor?.sub === "string"
      ? ((clerkSession as unknown as { actor?: { sub?: string } | null }).actor?.sub?.trim() ?? "")
      : "";
  const isClerkActorSession = clerkActorSub !== "";
  const getTokenRef = useRef(getToken);
  const devClerkUserIdRef = useRef<string | null>(devClerkUserId);
  const hasDevSessionRef = useRef(hasDevSession);
  const isSignedInRef = useRef(Boolean(isSignedIn));
  const workspaceIdRef = useRef(trimmedWorkspaceId);
  const resolvedWorkspaceIdRef = useRef(trimmedWorkspaceId);
  const sessionQueryEnabled = actionContextReady && isLoaded && (hasDevSession || isSignedIn);
  const identityKey = hasDevSession
    ? `dev:${devClerkUserId!.trim()}`
    : isSignedIn
      ? `clerk:${userId?.trim() ?? ""}`
      : "none";

  const workspaceSessionQuery = useQuery({
    queryKey: centerWorkspaceSessionQueryKey(trimmedWorkspaceId, identityKey),
    queryFn: fetchCenterWorkspaceSession,
    enabled: sessionQueryEnabled,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: (failureCount, error) => {
      if (isLikelyAuthSessionFetchError(error)) {
        return false;
      }
      return failureCount < CENTER_WORKSPACE_SESSION_MAX_RETRIES;
    },
    retryDelay: getCenterWorkspaceSessionRetryDelay,
  });

  useEffect(() => {
    getTokenRef.current = getToken;
    devClerkUserIdRef.current = devClerkUserId;
    hasDevSessionRef.current = hasDevSession;
    isSignedInRef.current = Boolean(isSignedIn);
    workspaceIdRef.current = trimmedWorkspaceId;
  }, [devClerkUserId, getToken, hasDevSession, isSignedIn, trimmedWorkspaceId]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !hasStoredDevSession || devOverridesClerkSession) {
      return;
    }
    if (readCenterDevClerkOverride()) {
      setDevOverridesClerkSession(true);
      return;
    }
    setDevOverridesClerkSession(true);
    writeCenterDevClerkOverride(true);
  }, [devOverridesClerkSession, hasStoredDevSession, isLoaded, isSignedIn]);

  useEffect(() => {
    const uninstallDocumentDecryptFetch = installWorkspaceDocumentClientDecryptFetch();
    setCenterActionRequestContextProvider(async () => {
      const activeDevClerkUserId = hasDevSessionRef.current ? devClerkUserIdRef.current?.trim() || null : null;
      const bearerToken = activeDevClerkUserId ? null : await getTokenRef.current();
      const workspaceId =
        (workspaceIdRef.current || resolvedWorkspaceIdRef.current)?.trim() || null;
      const workspaceBackendGrantId =
        workspaceId == null
          ? null
          : readStoredWorkspaceBackendGrantReceiptForWorkspace({
              workspaceId,
              subjectId: activeDevClerkUserId ?? undefined,
            })?.grantId ?? null;
      return {
        bearerToken,
        devClerkUserId: activeDevClerkUserId,
        workspaceId,
        workspaceBackendGrantId,
      };
    });
    setActionContextReady(true);
    return () => {
      setActionContextReady(false);
      setCenterActionRequestContextProvider(null);
      uninstallDocumentDecryptFetch();
    };
  }, []);

  useEffect(() => {
    if (!actionContextReady) {
      return;
    }
    return subscribeProtectedStorageAccessChanged(() => {
      void queryClient.invalidateQueries({ queryKey: actionQueryKeys.all });
    });
  }, [actionContextReady, queryClient]);

  useEffect(() => {
    const syncDevSession = () => {
      setDevClerkUserId(readCenterDevClerkUserId());
      setDevOverridesClerkSession(readCenterDevClerkOverride());
    };
    window.addEventListener(CENTER_DEV_SESSION_CHANGE_EVENT, syncDevSession);
    window.addEventListener("storage", syncDevSession);
    return () => {
      window.removeEventListener(CENTER_DEV_SESSION_CHANGE_EVENT, syncDevSession);
      window.removeEventListener("storage", syncDevSession);
    };
  }, []);

  useEffect(() => {
    const locationDevClerkUserId = readCenterDevClerkUserIdFromLocation();
    if (locationDevClerkUserId && locationDevClerkUserId !== devClerkUserId) {
      writeCenterDevClerkUserId(locationDevClerkUserId);
      writeCenterDevClerkOverride(true);
      setDevClerkUserId(locationDevClerkUserId);
      setDevOverridesClerkSession(true);
      return;
    }
    if (!locationDevClerkUserId || locationDevClerkUserId !== devClerkUserId) {
      return;
    }
    writeCenterDevClerkUserId(locationDevClerkUserId);
    writeCenterDevClerkOverride(true);
    setDevOverridesClerkSession(true);
    const params = new URLSearchParams(window.location.search);
    params.delete("devClerkUserId");
    const nextSearch = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}`);
  }, [devClerkUserId]);

  useEffect(() => {
    if (isLoaded && !isSignedIn && !hasDevSession) {
      queryClient.removeQueries({ queryKey: [...CENTER_WORKSPACE_SESSION_QUERY_ROOT] });
    }
  }, [hasDevSession, isLoaded, isSignedIn, queryClient]);

  const resolvedSession: CenterWorkspaceSessionQueryData =
    sessionQueryEnabled && workspaceSessionQuery.data
      ? workspaceSessionQuery.data
      : { role: "user", workspaces: [], capabilities: DEFAULT_CENTER_SESSION_CAPABILITIES };
  useEffect(() => {
    resolvedWorkspaceIdRef.current = resolvedSession.workspace?.id?.trim() || trimmedWorkspaceId;
  }, [resolvedSession.workspace?.id, trimmedWorkspaceId]);
  useEffect(() => {
    const workspaceScope = resolvedSession.workspace?.id?.trim() || trimmedWorkspaceId || "none";
    setActionCacheScope(`${identityKey}:workspace:${workspaceScope}`);
  }, [identityKey, resolvedSession.workspace?.id, trimmedWorkspaceId]);
  const [visualOverrides] = useWorkspaceVisualOverrides(resolvedSession.role);
  const hasResolvedLocalSession = sessionQueryEnabled && workspaceSessionQuery.data != null;
  const localSessionErrorMessage =
    sessionQueryEnabled && workspaceSessionQuery.isError && workspaceSessionQuery.data == null
      ? workspaceSessionQuery.error instanceof Error
        ? workspaceSessionQuery.error.message.trim() !== ""
          ? workspaceSessionQuery.error.message
          : "Unable to load your Center workspace session."
        : "Unable to load your Center workspace session."
      : null;
  const isResolvingLocalSession =
    sessionQueryEnabled &&
    workspaceSessionQuery.data == null &&
    (workspaceSessionQuery.isPending || workspaceSessionQuery.isFetching);

  const refreshSession = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: [...CENTER_WORKSPACE_SESSION_QUERY_ROOT] });
  }, [queryClient]);

  const browserSessionState = useMemo(
    () =>
      resolveCenterBrowserSessionState({
        isClerkLoaded: isLoaded,
        isClerkSignedIn: Boolean(isSignedIn || devClerkUserId),
        isResolvingLocalSession,
        hasResolvedLocalSession,
        localSessionErrorMessage,
      }),
    [devClerkUserId, hasResolvedLocalSession, isLoaded, isResolvingLocalSession, isSignedIn, localSessionErrorMessage]
  );

  const snapshot = useMemo((): CenterSessionSnapshot => {
    if (!browserSessionState.isAuthenticated) {
      return {
        isAuthenticated: false,
        role: "user",
        workspaces: [],
        capabilities: DEFAULT_CENTER_SESSION_CAPABILITIES,
      };
    }
    return {
      isAuthenticated: true,
      clerkUserId: resolvedSession.clerkUserId,
      role: resolvedSession.role,
      viewerProfile: resolvedSession.viewerProfile,
      workspace: resolvedSession.workspace,
      workspaces: resolvedSession.workspaces,
      capabilities: resolvedSession.capabilities,
    };
  }, [browserSessionState.isAuthenticated, resolvedSession]);

  const signIn = useCallback(() => {
    clerk.redirectToSignIn();
  }, [clerk]);

  const signOut = useCallback(async () => {
    clearCenterDevClerkUserId();
    devClerkUserIdRef.current = null;
    hasDevSessionRef.current = false;
    setDevClerkUserId(null);
    setDevOverridesClerkSession(false);
    queryClient.removeQueries({ queryKey: [...CENTER_WORKSPACE_SESSION_QUERY_ROOT] });
    if (hasDevSession && isSignedIn) {
      return;
    }
    if (isSignedIn) {
      await clerk.signOut();
      return;
    }
  }, [clerk, hasDevSession, isSignedIn, queryClient]);

  const sessionAutoSignOutGuardRef = useRef(false);
  useEffect(() => {
    sessionAutoSignOutGuardRef.current = false;
  }, [identityKey]);

  useEffect(() => {
    if (!isLoaded || hasDevSession) return;
    if (!isSignedIn) return;
    if (clerkSession == null) return;
    const status = clerkSession.status;
    if (status === "active" || status === "pending") return;
    if (!CLERK_TERMINAL_SESSION_STATUSES.has(status)) return;
    if (sessionAutoSignOutGuardRef.current) return;
    sessionAutoSignOutGuardRef.current = true;
    void signOut();
  }, [clerkSession, hasDevSession, isLoaded, isSignedIn, signOut]);

  useEffect(() => {
    if (hasDevSession) return;
    if (!workspaceSessionQuery.isError) return;
    if (!sessionQueryEnabled) return;
    if (!isLikelyAuthSessionFetchError(workspaceSessionQuery.error)) return;
    if (sessionAutoSignOutGuardRef.current) return;
    sessionAutoSignOutGuardRef.current = true;
    void signOut();
  }, [hasDevSession, sessionQueryEnabled, signOut, workspaceSessionQuery.error, workspaceSessionQuery.isError]);

  const surfacedSession = useMemo<SurfacedCenterSessionContextValue>(
    () => ({
      ...snapshot,
      role: snapshot.isAuthenticated ? visualOverrides.effectiveRole : snapshot.role,
      authStatus: browserSessionState.authStatus,
      authStatusMessage:
        browserSessionState.authStatus === "session_error" ? localSessionErrorMessage ?? undefined : undefined,
      isAuthReady: browserSessionState.isAuthReady,
      hasClerkSession: Boolean(isSignedIn),
      isUsingDevSession: hasDevSession,
      isViewingAsOtherUser: hasDevSession || isClerkActorSession,
      actualRole: resolvedSession.role,
      visualOverrides,
    }),
    [snapshot, browserSessionState, hasDevSession, isClerkActorSession, isSignedIn, localSessionErrorMessage, resolvedSession.role, visualOverrides]
  );

  const value = useMemo<CenterSessionContextValue>(
    () => ({
      ...surfacedSession,
      refreshSession,
      signIn,
      signOut,
    }),
    [refreshSession, signIn, signOut, surfacedSession]
  );

  useSurfacedCtx("center-session", surfacedSession, {
    source: "CenterSessionProvider",
  });

  return <CenterSessionContext.Provider value={value}>{children}</CenterSessionContext.Provider>;
}

function CenterSessionOfflineInner({ children }: { children: ReactNode }) {
  useEffect(() => {
    setCenterActionRequestContextProvider(null);
    setBrowserSessionMetadata({
      userId: null,
      clerkUserId: null,
      role: "user",
      actualRole: "user",
      authStatus: "signed_out",
      workspaceId: null,
      workspaceName: null,
      hasClerkSession: false,
      isUsingDevSession: false,
      isViewingAsOtherUser: false,
    });
  }, []);
  const snapshot: CenterSessionSnapshot = {
    isAuthenticated: false,
    role: "user",
    workspaces: [],
    capabilities: DEFAULT_CENTER_SESSION_CAPABILITIES,
  };
  const [visualOverrides] = useWorkspaceVisualOverrides("user");
  const signIn = useCallback(() => {}, []);
  const signOut = useCallback(async () => {}, []);
  const surfacedSession = useMemo<SurfacedCenterSessionContextValue>(
    () => ({
      ...snapshot,
      authStatus: "signed_out",
      isAuthReady: true,
      hasClerkSession: false,
      isUsingDevSession: false,
      isViewingAsOtherUser: false,
      actualRole: "user",
      visualOverrides,
    }),
    [snapshot, visualOverrides]
  );

  const value = useMemo<CenterSessionContextValue>(
    () => ({
      ...surfacedSession,
      refreshSession: () => {},
      signIn,
      signOut,
    }),
    [signIn, signOut, surfacedSession]
  );

  useSurfacedCtx("center-session", surfacedSession, {
    source: "CenterSessionProvider",
  });

  return <CenterSessionContext.Provider value={value}>{children}</CenterSessionContext.Provider>;
}

export function CenterSessionProvider({
  children,
  requestedWorkspaceId,
}: {
  children: ReactNode;
  requestedWorkspaceId?: string;
}) {
  if (CLERK_PUBLISHABLE_KEY !== "") {
    return (
      <CenterSessionClerkInner requestedWorkspaceId={requestedWorkspaceId}>
        {children}
      </CenterSessionClerkInner>
    );
  }

  return <CenterSessionOfflineInner>{children}</CenterSessionOfflineInner>;
}

export function useOptionalCenterSession(): CenterSessionContextValue | null {
  return useContext(CenterSessionContext);
}

export function useCenterSession(): CenterSessionContextValue {
  const ctx = useOptionalCenterSession();
  if (ctx == null) {
    throw new Error("useCenterSession must be used within CenterSessionProvider");
  }
  return ctx;
}
