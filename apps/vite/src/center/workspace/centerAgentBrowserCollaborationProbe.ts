import { runAction } from "@center/center/action-client";

import {
  fetchProtectedStorageBootstrapState,
  readStoredWorkspaceBackendGrantReceipt,
  readStoredWorkspaceRawKey,
  type ProtectedStorageBootstrapClientState,
} from "./protectedStorageBootstrapApi.js";
import {
  ensureProtectedStorageBrowserAccess,
  ensureProtectedStorageDeviceKey,
  finalizeProtectedStorageWorkspaceBootstrap,
} from "./protectedStorageBrowserAccess.js";
import {
  buildWorkspaceImpersonatePath,
} from "./parseWorkspacePath.js";
import { createCenterWorkspaceStoredRecipientBootstrap } from "./workspacePasskeyPrfUnlock.js";
import {
  clearPendingWorkspaceRecoveryBootstrapDraft,
  createPendingWorkspaceRecoveryBootstrapDraft,
  rememberPendingWorkspaceRecoveryBootstrapDraft,
  rememberPendingWorkspaceRecoveryPhrase,
} from "./workspaceRecoveryPhrase.js";
import type { CenterProtectedStorageAgentBrowserTestApi } from "./protectedStorageAgentBrowserTest.js";
import type { SurfacedCtxRegistry } from "../useSurfacedCtx.js";

type CollaborationBootstrapWorkspace = {
  id: string;
  name: string;
};

type CollaborationBootstrapTarget = {
  clerkUserId: string;
  key: string;
  label: string;
  targetWorkspaceId: string;
};

type CollaborationBootstrapResult = {
  targets: CollaborationBootstrapTarget[];
  workspace: CollaborationBootstrapWorkspace | null;
};

type SurfaceAssertionInput = {
  allowSubpath?: boolean;
  heading?: string;
  pathIncludes?: string;
  requireNoDialogs?: boolean;
  roleLabelRequired?: boolean;
};

type SurfaceState = {
  dialogTitles: string[];
  heading: string | null;
  pathname: string;
  roleLabel: string | null;
  url: string;
  viewerClerkUserId: string | null;
  workspaceId: string | null;
};

type RoleScenarioKey = "admin" | "owner" | "friend" | "helper";

type RoleRouteCheck = {
  allowSubpath?: boolean;
  heading?: string;
  label: string;
  path: string;
  pathIncludes: string;
};

type RoleRunReport = {
  finalSurface: SurfaceState;
  handledDialogs: string[];
  key: RoleScenarioKey;
  routeStates: Array<{
    route: RoleRouteCheck;
    surface: SurfaceState;
  }>;
  roleLabel: string | null;
};

type RoleMatrixReport = {
  adminSurface: SurfaceState;
  roles: RoleRunReport[];
  workspace: CollaborationBootstrapWorkspace;
};

export type CenterAgentBrowserCollaborationProbeApi = {
  assertSurface: (input?: SurfaceAssertionInput) => SurfaceState;
  bootstrapTargets: (input?: {
    sourceWorkspaceId?: string | null;
  }) => Promise<CollaborationBootstrapResult>;
  buildTargetUrl: (input: {
    clerkUserId?: string;
    key?: string;
    workspaceId?: string | null;
  }) => string;
  ensureWorkspaceAccess: () => Promise<{
    handledDialogs: string[];
  }>;
  getLastBootstrapResult: () => CollaborationBootstrapResult | null;
  getLastRoleMatrixReport: () => RoleMatrixReport | null;
  readSurface: () => SurfaceState;
  runRoleMatrix: () => Promise<never>;
};

type RawBootstrapPayload = {
  targets?: Array<{
    clerkUserId?: string;
    key?: string;
    label?: string;
    targetWorkspaceId?: string;
  }>;
  workspace?: {
    id?: string;
    name?: string;
  } | null;
};

declare global {
  interface Window {
    __CENTER_COLLABORATION_PROBE__?: CenterAgentBrowserCollaborationProbeApi;
    __CENTER_PROTECTED_STORAGE_TEST__?: CenterProtectedStorageAgentBrowserTestApi;
    __surfacedCtx?: SurfacedCtxRegistry;
  }
}

const STEP_WAIT_MS = 100;

const WORKSPACE_SETUP_DIALOG_TITLES = new Set([
  "Set up this workspace",
  "Write down your recovery phrase",
  "Preparing workspace recovery",
  "Unlock this workspace",
  "Unlock with recovery phrase",
  "Open this workspace",
]);

function normalizeText(value: string | null | undefined): string {
  return value?.replace(/\s+/g, " ").trim() ?? "";
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function waitFor(
  predicate: () => boolean | Promise<boolean>,
  input: {
    description: string;
    timeoutMs?: number;
  },
): Promise<void> {
  const timeoutMs = input.timeoutMs ?? 10_000;
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (await predicate()) {
      return;
    }
    await delay(STEP_WAIT_MS);
  }
  throw new Error(`[center-collaboration-probe] Timed out waiting for ${input.description}.`);
}

function readDialogTitles(): string[] {
  const dialogs = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"]'));
  const headingSelectors = "h1, h2, h3";
  const titles = dialogs.flatMap((dialog) => {
    const headingTitles = Array.from(dialog.querySelectorAll<HTMLElement>(headingSelectors))
      .map((element) => normalizeText(element.textContent))
      .filter(Boolean);
    const ariaLabel = normalizeText(dialog.getAttribute("aria-label"));
    return ariaLabel ? [...headingTitles, ariaLabel] : headingTitles;
  });
  return Array.from(new Set(titles));
}

function readHeadingText(): string | null {
  const heading = document.querySelector<HTMLElement>("h1");
  const text = normalizeText(heading?.textContent);
  return text || null;
}

function readRoleLabel(): string | null {
  const button = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find(
    (candidate) => normalizeText(candidate.textContent).includes("Viewing as "),
  );
  if (!button) {
    return null;
  }
  const raw = normalizeText(button.textContent);
  const match = raw.match(/Viewing as\s+(.+)$/);
  return match?.[1]?.trim() || null;
}

function readCurrentViewerClerkUserId(): string | null {
  const surfaced = window.__surfacedCtx?.["center-session"]?.ctx as
    | {
        clerkUserId?: unknown;
        viewerProfile?: {
          clerkUserId?: unknown;
        } | null;
      }
    | undefined;
  const viewerClerkUserId =
    typeof surfaced?.viewerProfile?.clerkUserId === "string"
      ? surfaced.viewerProfile.clerkUserId.trim()
      : "";
  if (viewerClerkUserId) {
    return viewerClerkUserId;
  }
  const clerkUserId =
    typeof surfaced?.clerkUserId === "string" ? surfaced.clerkUserId.trim() : "";
  return clerkUserId || null;
}

function currentWorkspaceId(): string | null {
  return new URLSearchParams(window.location.search).get("workspaceId");
}

function readSurface(): SurfaceState {
  return {
    dialogTitles: readDialogTitles(),
    heading: readHeadingText(),
    pathname: window.location.pathname,
    roleLabel: readRoleLabel(),
    url: window.location.href,
    viewerClerkUserId: readCurrentViewerClerkUserId(),
    workspaceId: currentWorkspaceId(),
  };
}

function findButton(label: string): HTMLButtonElement | null {
  return (
    Array.from(document.querySelectorAll<HTMLButtonElement>("button")).find((candidate) => {
      return !candidate.disabled && normalizeText(candidate.textContent) === label;
    }) ?? null
  );
}

async function clickButton(label: string): Promise<boolean> {
  const button = findButton(label);
  if (!button) {
    return false;
  }
  button.click();
  await delay(150);
  return true;
}

async function awaitWithSimulatedPasskeyApproval<T>(input: {
  handled: string[];
  handledLabel: string;
  operation: Promise<T>;
}): Promise<T> {
  let settled = false;
  let resolved: T | undefined;
  let rejected: unknown;

  input.operation
    .then((value) => {
      settled = true;
      resolved = value;
    })
    .catch((error) => {
      settled = true;
      rejected = error;
    });

  while (!settled) {
    if (await clickButton("Okay, I understand")) {
      input.handled.push(input.handledLabel);
    }
    await delay(100);
  }

  if (rejected != null) {
    throw rejected;
  }

  return resolved as T;
}

function hasStoredWorkspaceAccess(input: {
  workspaceId?: string | null;
  state: ProtectedStorageBootstrapClientState;
}): boolean {
  if (input.state.phase !== "ready" || typeof input.state.workspaceKeyVersion !== "number") {
    return false;
  }
  return (
    readStoredWorkspaceRawKey({
      workspaceId: input.workspaceId ?? undefined,
      keyVersion: input.state.workspaceKeyVersion,
    }) != null &&
    readStoredWorkspaceBackendGrantReceipt({
      workspaceId: input.workspaceId ?? undefined,
      keyVersion: input.state.workspaceKeyVersion,
    }) != null
  );
}

function normalizePath(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function pathnameMatches(
  pathname: string,
  expectedPath: string,
  input: {
    allowSubpath?: boolean;
  } = {},
): boolean {
  const normalizedPath = normalizePath(pathname);
  const normalizedExpectedPath = normalizePath(expectedPath);
  if (
    normalizedPath === normalizedExpectedPath ||
    normalizedPath.endsWith(normalizedExpectedPath)
  ) {
    return true;
  }
  if (input.allowSubpath !== true) {
    return false;
  }
  return normalizedPath.startsWith(`${normalizedExpectedPath}/`);
}

function isAdminPath(pathname: string): boolean {
  return pathnameMatches(pathname, "/workspace/admin") || pathname.includes("/workspace/admin/");
}

function hasBlockingWorkspaceDialog(): boolean {
  return readDialogTitles().some((title) => WORKSPACE_SETUP_DIALOG_TITLES.has(title));
}

function hasCenterPromiseDialog(): boolean {
  if (readDialogTitles().includes("Center Promise")) {
    return true;
  }
  return document.querySelector('[data-testid="workspace-button-close-Center-promise"]') != null;
}

function buildAgentBrowserWorkspaceUrl(pathname: string): URL {
  const normalizedPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (window.location.origin === "http://localhost:3333") {
    return new URL(`/center.webapp${normalizedPath}`, window.location.origin);
  }
  return new URL(normalizedPath, window.location.origin);
}

async function completeCenterPromise(): Promise<string[]> {
  if (!hasCenterPromiseDialog()) {
    return [];
  }

  const handled: string[] = [];

  if (await clickButton("Continue")) {
    handled.push("Center:continue");
    await waitFor(
      () => hasCenterPromiseDialog() && findButton("Finish setup") != null,
      {
        description: "Center Promise options",
      },
    );
  }

  if (findButton("Finish setup") == null) {
    if (await clickButton("No AI")) {
      handled.push("Center:no-ai");
      await delay(200);
    } else if (await clickButton("AI")) {
      handled.push("Center:ai");
      await delay(200);
    }
  }

  if (await clickButton("Finish setup")) {
    handled.push("Center:finish");
  }

  await waitFor(
    () => !hasCenterPromiseDialog(),
    {
      description: "Center Promise to close",
      timeoutMs: 15_000,
    },
  );

  return handled;
}

async function dismissWorkspaceSetupDialogs(): Promise<string[]> {
  const handled: string[] = [];

  if (await clickButton("Okay, I understand")) {
    handled.push("workspace-setup:acknowledge-simulated-passkey");
    await delay(150);
  }

  if (await clickButton("I wrote it down")) {
    handled.push("workspace-setup:confirm-recovery-phrase");
    await delay(150);
  }

  if (await clickButton("Close workspace setup")) {
    handled.push("workspace-setup:close-dialog");
    await delay(150);
  }

  return handled;
}

async function ensureProtectedStorageAccess(): Promise<string[]> {
  const workspaceId = currentWorkspaceId()?.trim() ?? "";
  if (!workspaceId) {
    return [];
  }

  const handled: string[] = [];
  let state = await fetchProtectedStorageBootstrapState();
  if (state == null || state.phase === "not_enabled") {
    return handled;
  }

  const deviceResult = await awaitWithSimulatedPasskeyApproval({
    handled,
    handledLabel: "workspace-setup:acknowledge-simulated-passkey",
    operation: ensureProtectedStorageDeviceKey({
      workspaceId,
      state,
    }),
  });
  if (!deviceResult.ok) {
    throw new Error(deviceResult.reason);
  }
  if (deviceResult.state != null && deviceResult.state !== state) {
    handled.push("workspace-setup:ensure-device-key");
    state = deviceResult.state;
  }

  if (state.phase === "needs_user_secret") {
    const bootstrap = await createCenterWorkspaceStoredRecipientBootstrap();
    const draft = await createPendingWorkspaceRecoveryBootstrapDraft({
      workspaceId,
      bootstrap,
    });
    rememberPendingWorkspaceRecoveryBootstrapDraft(draft);
    handled.push("workspace-setup:prepare-bootstrap-draft");
    const finalized = await finalizeProtectedStorageWorkspaceBootstrap({
      workspaceId,
      draft,
    });
    clearPendingWorkspaceRecoveryBootstrapDraft({ workspaceId });
    rememberPendingWorkspaceRecoveryPhrase(null);
    if (!finalized.ok) {
      throw new Error(finalized.reason);
    }
    handled.push("workspace-setup:finalize-bootstrap");
    state = finalized.state;
  }

  if (state.phase === "ready" && !hasStoredWorkspaceAccess({ workspaceId, state })) {
    const unlocked = await awaitWithSimulatedPasskeyApproval({
      handled,
      handledLabel: "workspace-setup:acknowledge-simulated-passkey",
      operation: ensureProtectedStorageBrowserAccess({
        workspaceId,
        state,
        createBrowserPasskey: false,
        bootstrapWorkspaceIfNeeded: false,
      }),
    });
    if (!unlocked.ok) {
      if (
        unlocked.status === "waiting_for_workspace_key" &&
        window.__CENTER_PROTECTED_STORAGE_TEST__?.isEnabled?.() === true &&
        window.__CENTER_PROTECTED_STORAGE_TEST__?.recoverCurrentBrowserFromBackendGrant != null
      ) {
        await window.__CENTER_PROTECTED_STORAGE_TEST__.recoverCurrentBrowserFromBackendGrant();
        handled.push("workspace-setup:recover-browser-from-backend-grant");
      } else {
        throw new Error(unlocked.reason);
      }
    } else {
      handled.push("workspace-setup:unlock-existing-key");
      state = unlocked.state;
    }
  }

  await waitFor(
    async () => {
      const nextState = await fetchProtectedStorageBootstrapState();
      return (
        nextState?.phase === "ready" &&
        hasStoredWorkspaceAccess({
          workspaceId,
          state: nextState,
        })
      );
    },
    {
      description: "protected storage access to become ready",
      timeoutMs: 15_000,
    },
  );

  return handled;
}

function normalizeBootstrapPayload(
  payload: RawBootstrapPayload,
): CollaborationBootstrapResult {
  const workspaceId = payload.workspace?.id?.trim() ?? "";
  const workspaceName = payload.workspace?.name?.trim() ?? "";
  const targets = (payload.targets ?? [])
    .map((target) => ({
      clerkUserId: target.clerkUserId?.trim() ?? "",
      key: target.key?.trim() as RoleScenarioKey | "",
      label: target.label?.trim() ?? "",
      targetWorkspaceId: target.targetWorkspaceId?.trim() ?? "",
    }))
    .filter((target) => {
      return (
        target.clerkUserId !== "" &&
        target.key !== "" &&
        target.label !== "" &&
        target.targetWorkspaceId !== ""
      );
    });

  return {
    targets,
    workspace:
      workspaceId !== "" && workspaceName !== ""
        ? {
            id: workspaceId,
            name: workspaceName,
          }
        : null,
  };
}

function assertSurface(input: SurfaceAssertionInput = {}): SurfaceState {
  const state = readSurface();

  if (input.roleLabelRequired && !state.roleLabel?.trim()) {
    throw new Error("[center-collaboration-probe] Expected an active impersonation role label.");
  }

  if (input.heading && state.heading !== input.heading) {
    throw new Error(
      `[center-collaboration-probe] Expected heading "${input.heading}", got "${state.heading ?? "none"}".`,
    );
  }

  if (input.pathIncludes) {
    const matches = pathnameMatches(state.pathname, input.pathIncludes, {
      allowSubpath: input.allowSubpath,
    });
    if (!matches) {
      throw new Error(
        `[center-collaboration-probe] Expected path including "${input.pathIncludes}", got "${state.pathname}".`,
      );
    }
  }

  if ((input.requireNoDialogs ?? true) && state.dialogTitles.length > 0) {
    throw new Error(
      `[center-collaboration-probe] Expected no blocking dialogs, saw: ${state.dialogTitles.join(", ")}.`,
    );
  }

  return state;
}

async function ensureWorkspaceAccess(): Promise<{
  handledDialogs: string[];
}> {
  const handledDialogs: string[] = [];
  const workspaceId = currentWorkspaceId();
  const surface = readSurface();

  handledDialogs.push(...(await completeCenterPromise()));

  const protectedStorageState = await fetchProtectedStorageBootstrapState();
  const needsProtectedStorageAccess =
    workspaceId != null &&
    !isAdminPath(surface.pathname) &&
    protectedStorageState != null &&
    protectedStorageState.phase !== "not_enabled" &&
    (
      protectedStorageState.phase === "needs_user_secret" ||
      (
        protectedStorageState.phase === "ready" &&
        !hasStoredWorkspaceAccess({
          workspaceId,
          state: protectedStorageState,
        })
      )
    );

  if (hasBlockingWorkspaceDialog() || needsProtectedStorageAccess) {
    handledDialogs.push(...(await ensureProtectedStorageAccess()));
    handledDialogs.push(...(await dismissWorkspaceSetupDialogs()));
  }

  handledDialogs.push(...(await completeCenterPromise()));
  handledDialogs.push(...(await dismissWorkspaceSetupDialogs()));

  await waitFor(
    () => !hasBlockingWorkspaceDialog() && !hasCenterPromiseDialog(),
    {
      description: "workspace dialogs to clear",
      timeoutMs: 15_000,
    },
  );

  await delay(250);

  return {
    handledDialogs,
  };
}

export function installCenterAgentBrowserCollaborationProbe(): void {
  if (typeof window === "undefined" || !import.meta.env.DEV) {
    return;
  }

  let lastBootstrapResult: CollaborationBootstrapResult | null = null;
  let lastRoleMatrixReport: RoleMatrixReport | null = null;

  const api: CenterAgentBrowserCollaborationProbeApi = {
    assertSurface,

    async bootstrapTargets(input = {}) {
      const payload = (await runAction({
        action: "center.admin.collaborationTestBootstrap",
        opts: {
          sourceWorkspaceId:
            input.sourceWorkspaceId?.trim() || currentWorkspaceId() || undefined,
        },
      })) as RawBootstrapPayload;

      const normalized = normalizeBootstrapPayload(payload);
      if (normalized.workspace == null) {
        throw new Error("[center-collaboration-probe] Bootstrap did not return a workspace.");
      }
      if (normalized.targets.length === 0) {
        throw new Error("[center-collaboration-probe] Bootstrap did not return any targets.");
      }

      lastBootstrapResult = normalized;
      return normalized;
    },

    buildTargetUrl(input) {
      const workspaceId =
        input.workspaceId?.trim() ||
        lastBootstrapResult?.workspace?.id ||
        currentWorkspaceId() ||
        "";
      const clerkUserId =
        input.clerkUserId?.trim() ||
        lastBootstrapResult?.targets.find((target) => target.key === input.key)
          ?.clerkUserId ||
        "";

      if (workspaceId === "" || clerkUserId === "") {
        throw new Error(
          "[center-collaboration-probe] buildTargetUrl requires a workspaceId and clerkUserId or a previously bootstrapped target key.",
        );
      }

      const nextUrl = buildAgentBrowserWorkspaceUrl(
        buildWorkspaceImpersonatePath(clerkUserId),
      );
      nextUrl.searchParams.set("workspaceId", workspaceId);
      return nextUrl.toString();
    },

    ensureWorkspaceAccess,

    getLastBootstrapResult() {
      return lastBootstrapResult;
    },

    getLastRoleMatrixReport() {
      return lastRoleMatrixReport;
    },

    readSurface,

    async runRoleMatrix() {
      throw new Error(
        "[center-collaboration-probe] Use scripts/center-collaboration-role-smoke.sh or drive bootstrapTargets/buildTargetUrl/ensureWorkspaceAccess/assertSurface stepwise from agent-browser. Full in-page runRoleMatrix is not reliable because dev impersonation changes browser session state across page navigations.",
      );
    },
  };

  window.__CENTER_COLLABORATION_PROBE__ = api;
}
