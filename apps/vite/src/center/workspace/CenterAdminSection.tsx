import { useActionQuery, useActions } from "@center/center";
import { useCallback, useEffect, useState, type CSSProperties, type FormEvent, type MouseEvent } from "react";
import { FiUser, FiUsers } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";
import { WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE } from "./workspaceInsets.js";
import {
  DocumentColumnHost,
  WorkspaceColumnHeader,
  WorkspaceListEmptyState,
  WorkspaceListErrorState,
  WorkspaceListItem,
  WorkspaceListLoadingState,
  WorkspaceListRow,
  WorkspaceListView,
  WorkspaceMasterDetailSplit,
} from "./WorkspaceUiPrimitives.js";

import { OpenRouterTokenAdminPanel } from "./OpenRouterTokenAdminPanel.js";
import {
  buildWorkspaceAdminPath,
  buildWorkspaceAdminInvitesPath,
  buildWorkspaceAdminUserPath,
  buildWorkspaceAdminUsersPath,
  buildWorkspaceAdminWorkspacePath,
  buildWorkspaceAdminWorkspacesPath,
  type WorkspaceRoute,
} from "./parseWorkspacePath.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import {
  startWorkspaceImpersonation,
} from "./workspaceImpersonation.js";

const muted: CSSProperties = { color: "#94a3b8", fontSize: "0.9rem", marginTop: "0.35rem" };

const tableStyle: CSSProperties = {
  width: "100%",
  borderCollapse: "collapse" as const,
  fontSize: "0.9rem",
};

const thtd: CSSProperties = {
  textAlign: "left" as const,
  padding: "0.35rem 0.45rem",
  borderBottom: "1px solid #252528",
};

const inputStyle: CSSProperties = {
  width: "100%",
  padding: "0.45rem 0.55rem",
  borderRadius: "0.375rem",
  border: "1px solid #252528",
  background: "rgba(15, 23, 42, 0.9)",
  color: "#e2e8f0",
  fontSize: "0.9rem",
};

const cardStyle: CSSProperties = {
  border: "none",
  borderRadius: 0,
  padding: "0.45rem 0",
  background: "transparent",
  borderBottom: "1px solid #1a1a1c",
};

const adminContextMenuStyle: CSSProperties = {
  position: "fixed",
  zIndex: 10000,
  minWidth: "13.5rem",
  padding: "0.25rem 0",
  background: "var(--workspace-panel)",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.35rem",
  boxShadow: "var(--workspace-shadow)",
};

const WORKSPACE_ADMIN_JOBS_PATH = "/workspace/admin/jobs";

type AdminRoute =
  | { kind: "admin_home" }
  | { kind: "admin_workspaces" }
  | { kind: "admin_workspace"; workspaceId: string }
  | { kind: "admin_users" }
  | { kind: "admin_user"; clerkUserId: string }
  | { kind: "admin_invites" }
  | { kind: "admin_jobs" };

function isAdminRoute(r: WorkspaceRoute): r is AdminRoute {
  return (
    r.kind === "admin_home" ||
    r.kind === "admin_workspaces" ||
    r.kind === "admin_workspace" ||
    r.kind === "admin_users" ||
    r.kind === "admin_user" ||
    r.kind === "admin_invites" ||
    r.kind === "admin_jobs"
  );
}

type CenterAdminSectionProps = {
  route: AdminRoute;
  navigate: (pathname: string, search?: string) => void;
};

function AdminNav({ navigate }: { navigate: (p: string, search?: string) => void }) {
  return (
    <nav
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "0.35rem 0.5rem",
        marginBottom: "0.4rem",
        paddingBottom: "0.35rem",
        borderBottom: "1px solid #1a1a1c",
      }}
      aria-label="Admin sections"
    >
      <WorkspaceButton type="button" appearance="adminLink" onClick={() => navigate(buildWorkspaceAdminPath())}>
        Overview
      </WorkspaceButton>
      <WorkspaceButton type="button" appearance="adminLink" onClick={() => navigate(buildWorkspaceAdminWorkspacesPath())}>
        Workspaces
      </WorkspaceButton>
      <WorkspaceButton type="button" appearance="adminLink" onClick={() => navigate(buildWorkspaceAdminUsersPath())}>
        Users
      </WorkspaceButton>
      <WorkspaceButton type="button" appearance="adminLink" onClick={() => navigate(buildWorkspaceAdminInvitesPath())}>
        Invites
      </WorkspaceButton>
      <WorkspaceButton type="button" appearance="adminLink" onClick={() => navigate(WORKSPACE_ADMIN_JOBS_PATH)}>
        Jobs
      </WorkspaceButton>
    </nav>
  );
}

function ProviderTokenCollapsible() {
  const [open, setOpen] = useState(false);
  return (
    <section style={{ marginTop: "0.85rem", paddingTop: "0.65rem", borderTop: "1px solid #1a1a1c" }}>
      <WorkspaceButton
        type="button"
        appearance="adminDefault"
        onClick={() => setOpen((o) => !o)}
        style={{ marginBottom: open ? "0.5rem" : 0 }}
      >
        {open ? "▼" : "▶"} OpenRouter token
      </WorkspaceButton>
      {open ? <OpenRouterTokenAdminPanel /> : null}
    </section>
  );
}

type WsRow = {
  id: string;
  name: string;
  ownerClerkUserId: string;
  memberClerkUserIds?: string[];
  createdAt: string;
};

type UserRow = {
  id: string;
  clerkUserId: string;
  displayName?: string;
  username?: string;
  defaultWorkspaceId: string;
  createdAt: string;
  ownedWorkspaceIds: string[];
  linkedWorkspaceIds: string[];
  centerRole: "admin" | "user";
};

type InviteRow = {
  id: string;
  label?: string;
  codeHint: string;
  createdAt: string;
  createdByClerkUserId?: string;
  redeemedAt: string | null;
  redeemedByClerkUserId: string | null;
  pendingRedemptionExpiresAt: string | null;
  revokedAt: string | null;
  revokedByClerkUserId?: string | null;
  status: "active" | "pending" | "redeemed" | "revoked";
};

type UserDetailPayload = {
  profile?: {
    displayName?: string;
    username?: string;
  };
  centerRole?: "admin" | "user" | null;
  ownedWorkspaces?: { id: string; name: string }[];
  linkedWorkspaces?: { id: string; name: string }[];
};

function adminUserPrimaryLabel(user: Pick<UserRow, "displayName" | "username" | "clerkUserId">): string {
  const displayName = user.displayName?.trim();
  if (displayName) {
    return displayName;
  }
  const username = user.username?.trim();
  if (username) {
    return `@${username}`;
  }
  return user.clerkUserId;
}

function adminUserListTitleText(user: UserRow): string {
  const lines = [adminUserPrimaryLabel(user)];
  const username = user.username?.trim();
  if (user.displayName?.trim() && username) {
    lines.push(`@${username}`);
  }
  lines.push(user.clerkUserId);
  return lines.join("\n");
}

type WorkspaceDetailPayload = {
  workspace: WsRow & { memberClerkUserIds: string[] };
  members: { clerkUserId: string; role: string; centerRole: string; memberClerkUserIds: string[] }[];
};

type CollaborationBootstrapPayload = {
  secretCopy?: {
    sourceWorkspaceId?: string;
    openRouterTokenCopied: boolean;
    falKeyCopied: boolean;
    falImageModelCopied: boolean;
  };
  workspace?: {
    id: string;
    name: string;
    ownerClerkUserId: string;
    memberClerkUserIds: string[];
  };
  targets?: Array<{
    key: string;
    label: string;
    clerkUserId: string;
    defaultWorkspaceId: string;
    targetWorkspaceId: string;
    impersonationPath: string;
  }>;
};

type BackgroundJobRunRow = {
  runId: string;
  status: "idle" | "running" | "succeeded" | "failed";
  reason: string;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
  counts?: Record<string, number>;
  error?: string;
  logs?: string[];
};

type BackgroundJobRow = {
  id: string;
  entityType: "center.backgroundJob";
  name: string;
  description: string;
  lockKey: string;
  status: "idle" | "running" | "succeeded" | "failed";
  runCount: number;
  successCount: number;
  failureCount: number;
  lastStartedAt?: string;
  lastFinishedAt?: string;
  lastSuccessAt?: string;
  lastFailureAt?: string;
  lastRunReason?: string;
  lastError?: string;
  updatedAt: string;
  recentRuns: BackgroundJobRunRow[];
};

type WorkspaceVmRuntimePlanRow = {
  projectId: string;
  zone: string;
  machineType: string;
  bootDiskSizeGb: number;
  dataDiskSizeGb: number;
  instanceName: string;
  dataDiskName: string;
  sshUsername: string;
  filesystemRoot: string;
};

type WorkspaceVmRuntimeRow = {
  workspaceId: string;
  status: "absent" | "queued" | "provisioning" | "ready" | "failed";
  requestedAt?: string;
  requestedByClerkUserId?: string;
  claimedAt?: string;
  provisionedAt?: string;
  lastFailureAt?: string;
  lastError?: string;
  runnerKind?: string;
  runnerHandle?: string;
  processId?: number;
  provisioningStage?: string;
  gcpProjectId?: string;
  gcpZone?: string;
  machineType?: string;
  bootDiskSizeGb?: number;
  dataDiskSizeGb?: number;
  instanceName?: string;
  instanceSelfLink?: string;
  instanceStatus?: string;
  dataDiskName?: string;
  dataDiskSelfLink?: string;
  publicIp?: string;
  sshUsername?: string;
  sshPublicKey?: string;
  hostFingerprint?: string;
  filesystemRoot?: string;
  startupScriptSha256?: string;
  secretsConfigured: boolean;
};

type WorkspaceVmRuntimeSupport = {
  supported: boolean;
  reason?: string;
  plan: WorkspaceVmRuntimePlanRow;
  backendGrantWrappingConfigured: boolean;
  workspaceKeyAvailable: boolean;
  backendGrantAvailable: boolean;
  activeWorkspaceKeyVersion?: number;
  backendGrantKeyVersion?: number;
  backendGrantExpiresAt?: string;
};

type WorkspaceVmRuntimeQueryPayload = {
  workspaceVmRuntime?: WorkspaceVmRuntimeRow;
  launchSupport?: WorkspaceVmRuntimeSupport;
};

type AdminUserMenuState = {
  clerkUserId: string;
  defaultWorkspaceId?: string | null;
  x: number;
  y: number;
};

function clampMenuPoint(x: number, y: number) {
  if (typeof window === "undefined") {
    return { left: x, top: y };
  }
  return {
    left: Math.max(8, Math.min(x, window.innerWidth - 240)),
    top: Math.max(8, Math.min(y, window.innerHeight - 190)),
  };
}

function AdminUserContextMenu({
  menu,
  busy,
  onClose,
  onOpenUser,
  onImpersonate,
  onCopyClerkUserId,
}: {
  menu: AdminUserMenuState;
  busy: boolean;
  onClose: () => void;
  onOpenUser: (clerkUserId: string) => void;
  onImpersonate: (clerkUserId: string, workspaceId?: string | null) => void;
  onCopyClerkUserId: (clerkUserId: string) => void;
}) {
  const point = clampMenuPoint(menu.x, menu.y);
  return (
    <div
      role="menu"
      style={{
        ...adminContextMenuStyle,
        left: point.left,
        top: point.top,
      }}
      onClick={(event) => event.stopPropagation()}
    >
      <WorkspaceButton
        type="button"
        appearance="fileBrowserContextMenuItem"
        role="menuitem"
        onClick={() => {
          onClose();
          onOpenUser(menu.clerkUserId);
        }}
      >
        Open user
      </WorkspaceButton>
      <WorkspaceButton
        type="button"
        appearance="fileBrowserContextMenuItem"
        role="menuitem"
        disabled={busy}
        onClick={() => {
          onClose();
          onImpersonate(menu.clerkUserId);
        }}
      >
        Impersonate user
      </WorkspaceButton>
      {menu.defaultWorkspaceId ? (
        <WorkspaceButton
          type="button"
          appearance="fileBrowserContextMenuItem"
          role="menuitem"
          disabled={busy}
          onClick={() => {
            onClose();
            onImpersonate(menu.clerkUserId, menu.defaultWorkspaceId);
          }}
        >
          Impersonate default workspace
        </WorkspaceButton>
      ) : null}
      <WorkspaceButton
        type="button"
        appearance="fileBrowserContextMenuItem"
        role="menuitem"
        onClick={() => {
          onClose();
          onCopyClerkUserId(menu.clerkUserId);
        }}
      >
        Copy Clerk ID
      </WorkspaceButton>
    </div>
  );
}

function CreateUserCard({
  navigate,
}: {
  navigate: (p: string, search?: string) => void;
}) {
  const actions = useActions();
  const [emailAddress, setEmailAddress] = useState("");
  const [password, setPassword] = useState("center-test-password-123");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [role, setRole] = useState<"admin" | "user">("user");
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErr(null);
    try {
      const result = (await actions.run({
        action: "center.admin.users.create",
        opts: {
          emailAddress,
          password,
          firstName: firstName.trim() || undefined,
          lastName: lastName.trim() || undefined,
          role,
        },
      })) as { user?: { clerkUserId?: string } };
      const clerkUserId = result.user?.clerkUserId;
      if (clerkUserId) {
        navigate(buildWorkspaceAdminUserPath(clerkUserId));
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <section style={cardStyle}>
      <h3 style={{ fontSize: "0.95rem", margin: "0 0 0.5rem" }}>Create test user</h3>
      <form onSubmit={(event) => void onSubmit(event)}>
        <div style={{ display: "grid", gap: "0.5rem", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <label style={{ display: "grid", gap: "0.3rem" }}>
            <span>Email</span>
            <input value={emailAddress} onChange={(event) => setEmailAddress(event.target.value)} style={inputStyle} />
          </label>
          <label style={{ display: "grid", gap: "0.3rem" }}>
            <span>Password</span>
            <input value={password} onChange={(event) => setPassword(event.target.value)} style={inputStyle} />
          </label>
          <label style={{ display: "grid", gap: "0.3rem" }}>
            <span>First name</span>
            <input value={firstName} onChange={(event) => setFirstName(event.target.value)} style={inputStyle} />
          </label>
          <label style={{ display: "grid", gap: "0.3rem" }}>
            <span>Last name</span>
            <input value={lastName} onChange={(event) => setLastName(event.target.value)} style={inputStyle} />
          </label>
          <label style={{ display: "grid", gap: "0.3rem" }}>
            <span>Local role</span>
            <select value={role} onChange={(event) => setRole(event.target.value as "admin" | "user")} style={inputStyle}>
              <option value="user">user</option>
              <option value="admin">admin</option>
            </select>
          </label>
        </div>
        {err ? (
          <WorkspaceErrorToast actionName="workspace.admin.createUser" message={err} />
        ) : (
          <p style={muted}>Creates the Clerk user and seeds the matching local Center profile plus default workspace immediately.</p>
        )}
        <WorkspaceButton type="submit" appearance="adminDefault" disabled={actions.isPending}>
          {actions.isPending ? "Creating…" : "Create user"}
        </WorkspaceButton>
      </form>
    </section>
  );
}

function CreateWorkspaceCard({
  navigate,
}: {
  navigate: (p: string, search?: string) => void;
}) {
  const actions = useActions();
  const [name, setName] = useState("");
  const [ownerClerkUserId, setOwnerClerkUserId] = useState("");
  const [memberClerkUserIdsText, setMemberClerkUserIdsText] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErr(null);
    try {
      const result = (await actions.run({
        action: "center.admin.workspaces.create",
        opts: {
          name,
          ownerClerkUserId,
          memberClerkUserIds: memberClerkUserIdsText
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean),
        },
      })) as { workspace?: { id?: string } };
      const workspaceId = result.workspace?.id;
      if (workspaceId) {
        navigate(buildWorkspaceAdminWorkspacePath(workspaceId));
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <section style={cardStyle}>
      <h3 style={{ fontSize: "0.95rem", margin: "0 0 0.5rem" }}>Create workspace</h3>
      <form onSubmit={(event) => void onSubmit(event)}>
        <div style={{ display: "grid", gap: "0.5rem", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          <label style={{ display: "grid", gap: "0.3rem" }}>
            <span>Name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} style={inputStyle} />
          </label>
          <label style={{ display: "grid", gap: "0.3rem" }}>
            <span>Owner Clerk user id</span>
            <input value={ownerClerkUserId} onChange={(event) => setOwnerClerkUserId(event.target.value)} style={inputStyle} />
          </label>
          <label style={{ display: "grid", gap: "0.3rem" }}>
            <span>Extra member Clerk ids</span>
            <input
              value={memberClerkUserIdsText}
              onChange={(event) => setMemberClerkUserIdsText(event.target.value)}
              placeholder="user_a, user_b"
              style={inputStyle}
            />
          </label>
        </div>
        {err ? (
          <WorkspaceErrorToast actionName="workspace.admin.createWorkspace" message={err} />
        ) : (
          <p style={muted}>Owner and members must already exist as Center-local users. The owner is always added as a member.</p>
        )}
        <WorkspaceButton type="submit" appearance="adminDefault" disabled={actions.isPending}>
          {actions.isPending ? "Creating…" : "Create workspace"}
        </WorkspaceButton>
      </form>
    </section>
  );
}

function CollaborationBootstrapCard({
  navigate,
}: {
  navigate: (p: string, search?: string) => void;
}) {
  const actions = useActions();
  const session = useCenterSession();
  const [result, setResult] = useState<CollaborationBootstrapPayload | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function onBootstrap() {
    setErr(null);
    try {
      const next = (await actions.run({
        action: "center.admin.collaborationTestBootstrap",
        opts: {
          sourceWorkspaceId: session.workspace?.id,
        },
      })) as CollaborationBootstrapPayload;
      setResult(next);
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  async function impersonateBootstrapTarget(target: {
    clerkUserId: string;
    targetWorkspaceId: string;
  }) {
    setErr(null);
    try {
      await startWorkspaceImpersonation({
        run: actions.run,
        clerkUserId: target.clerkUserId,
        workspaceId: target.targetWorkspaceId,
      });
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <section style={cardStyle}>
      <h3 style={{ fontSize: "0.95rem", margin: "0 0 0.5rem" }}>Collaboration test bootstrap</h3>
      <p style={{ ...muted, marginBottom: "0.65rem" }}>
        Finds or creates the reusable human-collaboration test users, ensures the shared workspace
        membership is correct, copies provider credentials from the current workspace when present,
        and gives you direct impersonation routes for browser testing.
      </p>
      <WorkspaceButton type="button" appearance="adminDefault" disabled={actions.isPending} onClick={() => void onBootstrap()}>
        {actions.isPending ? "Preparing…" : "Prepare collaboration targets"}
      </WorkspaceButton>
      {err ? (
        <WorkspaceErrorToast actionName="workspace.admin.collaborationBootstrap" message={err} />
      ) : null}
      {result?.workspace ? (
        <div style={{ marginTop: "0.75rem", display: "grid", gap: "0.35rem" }}>
          <p style={{ margin: 0, fontSize: "0.88rem" }}>
            <strong>Workspace:</strong>{" "}
            <WorkspaceButton
              type="button"
              appearance="adminLink"
              onClick={() => navigate(buildWorkspaceAdminWorkspacePath(result.workspace!.id))}
            >
              {result.workspace.name}
            </WorkspaceButton>
          </p>
          {result.secretCopy?.sourceWorkspaceId ? (
            <p style={{ ...muted, margin: "0.2rem 0 0" }}>
              Copied from current workspace:{" "}
              {[
                result.secretCopy.openRouterTokenCopied ? "OpenRouter key" : null,
                result.secretCopy.falKeyCopied ? "FAL key" : null,
                result.secretCopy.falImageModelCopied ? "image model" : null,
              ]
                .filter(Boolean)
                .join(", ") || "no provider credentials found"}
              .
            </p>
          ) : null}
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thtd}>Target</th>
                <th style={thtd}>Clerk user</th>
                <th style={thtd}>Route</th>
              </tr>
            </thead>
            <tbody>
              {result.targets?.map((target) => (
                <tr key={target.key}>
                  <td style={thtd}>{target.label}</td>
                  <td style={thtd}>
                    <WorkspaceButton
                      type="button"
                      appearance="adminLink"
                      onClick={() => navigate(buildWorkspaceAdminUserPath(target.clerkUserId))}
                    >
                      {target.clerkUserId}
                    </WorkspaceButton>
                  </td>
                  <td style={thtd}>
                    <WorkspaceButton
                      type="button"
                      appearance="adminDefault"
                      disabled={actions.isPending}
                      onClick={() => void impersonateBootstrapTarget(target)}
                    >
                      View as
                    </WorkspaceButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

function inviteStatusStyle(status: InviteRow["status"]): CSSProperties {
  const color =
    status === "active"
      ? "#34d399"
      : status === "pending"
        ? "#38bdf8"
        : status === "redeemed"
          ? "#94a3b8"
          : "#fb7185";
  return {
    color,
    fontWeight: 700,
    textTransform: "capitalize",
  };
}

function formatAdminDate(value: string | null | undefined): string {
  if (!value) {
    return "-";
  }
  const time = Date.parse(value);
  if (!Number.isFinite(time)) {
    return value;
  }
  return new Date(time).toLocaleString();
}

function CreateInviteCard({ onCreated }: { onCreated: () => void }) {
  const actions = useActions();
  const [label, setLabel] = useState("");
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErr(null);
    setCreatedCode(null);
    try {
      const result = (await actions.run({
        action: "center.admin.signupInvites.create",
        opts: {
          label: label.trim() || undefined,
        },
      })) as { invite?: { code?: string } };
      const code = result.invite?.code?.trim() ?? "";
      if (code) {
        setCreatedCode(code);
        setLabel("");
        onCreated();
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  function copyCreatedCode() {
    if (createdCode) {
      void navigator.clipboard?.writeText(createdCode);
    }
  }

  return (
    <section style={cardStyle}>
      <h3 style={{ fontSize: "0.95rem", margin: "0 0 0.5rem" }}>Create invite code</h3>
      <form onSubmit={(event) => void onSubmit(event)}>
        <div style={{ display: "grid", gap: "0.5rem", gridTemplateColumns: "minmax(220px, 1fr) auto", alignItems: "end" }}>
          <label style={{ display: "grid", gap: "0.3rem" }}>
            <span>Label</span>
            <input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Friend, tester, launch cohort…"
              style={inputStyle}
            />
          </label>
          <WorkspaceButton type="submit" appearance="adminDefault" disabled={actions.isPending}>
            {actions.isPending ? "Creating…" : "Create invite"}
          </WorkspaceButton>
        </div>
      </form>
      {err ? (
        <WorkspaceErrorToast actionName="workspace.admin.invites.create" message={err} />
      ) : createdCode ? (
        <div style={{ marginTop: "0.65rem", display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
          <code style={{ fontFamily: "ui-monospace, monospace", fontSize: "0.9rem" }}>{createdCode}</code>
          <WorkspaceButton type="button" appearance="adminDefault" onClick={copyCreatedCode}>
            Copy
          </WorkspaceButton>
          <span style={muted}>Copy now; the full code is only shown once.</span>
        </div>
      ) : (
        <p style={muted}>Creates a single-use signup code for the Center registration flow.</p>
      )}
    </section>
  );
}

function AdminInvitesSection({
  navigate,
}: {
  navigate: (p: string, search?: string) => void;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const actions = useActions();
  const [err, setErr] = useState<string | null>(null);
  const query = useActionQuery<"center.admin.signupInvites.list", undefined, { invites?: InviteRow[] }>(
    "center.admin.signupInvites.list",
    undefined,
    { enabled: isAuthReady && isAuthenticated }
  );

  if (!isAuthReady || !isAuthenticated) {
    return null;
  }

  const invites = query.data?.invites ?? [];
  const resolvedErr = err ?? query.error?.message ?? null;

  async function revokeInvite(inviteId: string) {
    setErr(null);
    try {
      await actions.run({
        action: "center.admin.signupInvites.revoke",
        opts: { inviteId },
      });
      await query.refetch();
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <div>
      <AdminNav navigate={navigate} />
      <WorkspaceColumnHeader title="Invite codes" />
      <CreateInviteCard onCreated={() => void query.refetch()} />
      {resolvedErr ? (
        <WorkspaceErrorToast actionName="workspace.admin.invites" message={resolvedErr} />
      ) : query.isLoading ? (
        <WorkspaceListLoadingState label="Loading invites" />
      ) : invites.length === 0 ? (
        <WorkspaceListEmptyState>No invite codes.</WorkspaceListEmptyState>
      ) : (
        <table style={{ ...tableStyle, marginTop: "0.65rem" }}>
          <thead>
            <tr>
              <th style={thtd}>Label</th>
              <th style={thtd}>Hint</th>
              <th style={thtd}>Status</th>
              <th style={thtd}>Created</th>
              <th style={thtd}>Redeemed by</th>
              <th style={thtd} />
            </tr>
          </thead>
          <tbody>
            {invites.map((invite) => {
              const canRevoke = invite.status === "active" || invite.status === "pending";
              return (
                <tr key={invite.id}>
                  <td style={thtd}>{invite.label?.trim() || "Untitled"}</td>
                  <td style={{ ...thtd, fontFamily: "ui-monospace, monospace" }}>…{invite.codeHint}</td>
                  <td style={{ ...thtd, ...inviteStatusStyle(invite.status) }}>{invite.status}</td>
                  <td style={thtd}>{formatAdminDate(invite.createdAt)}</td>
                  <td style={thtd}>{invite.redeemedByClerkUserId ?? "-"}</td>
                  <td style={thtd}>
                    <WorkspaceButton
                      type="button"
                      appearance="adminDefault"
                      disabled={!canRevoke || actions.isPending}
                      title={
                        invite.status === "pending" && invite.pendingRedemptionExpiresAt
                          ? `Pending until ${formatAdminDate(invite.pendingRedemptionExpiresAt)}`
                          : undefined
                      }
                      onClick={() => void revokeInvite(invite.id)}
                    >
                      Revoke
                    </WorkspaceButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

function AdminHome({
  navigate,
}: {
  navigate: (p: string, search?: string) => void;
}) {
  return (
    <div>
      <AdminNav navigate={navigate} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem 0.85rem" }}>
        <WorkspaceButton type="button" appearance="adminLink" onClick={() => navigate(buildWorkspaceAdminWorkspacesPath())}>
          Workspaces
        </WorkspaceButton>
        <WorkspaceButton type="button" appearance="adminLink" onClick={() => navigate(buildWorkspaceAdminUsersPath())}>
          Users
        </WorkspaceButton>
        <WorkspaceButton type="button" appearance="adminLink" onClick={() => navigate(buildWorkspaceAdminInvitesPath())}>
          Invites
        </WorkspaceButton>
        <WorkspaceButton type="button" appearance="adminLink" onClick={() => navigate(WORKSPACE_ADMIN_JOBS_PATH)}>
          Jobs
        </WorkspaceButton>
      </div>
      <div style={{ display: "grid", gap: "0.75rem", marginTop: "0.85rem" }}>
        <CollaborationBootstrapCard navigate={navigate} />
        <CreateUserCard navigate={navigate} />
        <CreateWorkspaceCard navigate={navigate} />
      </div>
      <ProviderTokenCollapsible />
    </div>
  );
}

function formatJobDate(value: string | undefined): string {
  if (!value) {
    return "Never";
  }
  const time = Date.parse(value);
  if (!Number.isFinite(time)) {
    return value;
  }
  return new Date(time).toLocaleString();
}

function formatJobCounts(counts: Record<string, number> | undefined): string {
  const entries = Object.entries(counts ?? {}).filter(([, value]) => Number.isFinite(value));
  if (entries.length === 0) {
    return "-";
  }
  return entries.map(([key, value]) => `${key}: ${value}`).join(", ");
}

function statusStyle(status: BackgroundJobRow["status"]): CSSProperties {
  const color =
    status === "running"
      ? "#38bdf8"
      : status === "failed"
        ? "#fb7185"
        : status === "succeeded"
          ? "#34d399"
          : "#94a3b8";
  return {
    color,
    fontWeight: 700,
    textTransform: "capitalize",
  };
}

function workspaceVmRuntimeStatusStyle(
  status: WorkspaceVmRuntimeRow["status"],
): CSSProperties {
  const color =
    status === "ready"
      ? "#34d399"
      : status === "queued" || status === "provisioning"
        ? "#38bdf8"
        : status === "failed"
          ? "#fb7185"
          : "#94a3b8";
  return {
    color,
    fontWeight: 700,
    textTransform: "capitalize",
  };
}

function WorkspaceVmRuntimeCard() {
  const actions = useActions();
  const session = useCenterSession();
  const [err, setErr] = useState<string | null>(null);
  const query = useActionQuery<
    "center.workspace.vmRuntime.get",
    undefined,
    WorkspaceVmRuntimeQueryPayload
  >("center.workspace.vmRuntime.get", undefined, {
    enabled: !!session.workspace?.id,
    refetchInterval: 15_000,
  });

  const workspaceVmRuntime = query.data?.workspaceVmRuntime;
  const launchSupport = query.data?.launchSupport;
  const status = workspaceVmRuntime?.status ?? "absent";
  const requestDisabled =
    !launchSupport?.supported ||
    actions.isPending ||
    status === "queued" ||
    status === "provisioning" ||
    status === "ready";
  const buttonLabel =
    status === "ready"
      ? "Provisioned"
      : status === "failed"
        ? "Retry bootstrap"
        : status === "queued" || status === "provisioning"
          ? "Provisioning…"
          : "Request current workspace VM";

  async function onRequestBootstrap() {
    setErr(null);
    try {
      await actions.run({
        action: "center.workspace.vmRuntime.request",
        opts: {},
      });
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <section style={cardStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "baseline" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1rem" }}>Current workspace filesystem VM</h3>
          <p style={{ ...muted, marginTop: "0.2rem" }}>
            This provisions the VM and attached data disk that back the durable workspace filesystem for the active workspace. Center can request this automatically when protected document or file access needs the workspace filesystem; this control exists to inspect status and retry failures explicitly.
          </p>
        </div>
        <span style={workspaceVmRuntimeStatusStyle(status)}>{status}</span>
      </div>
      {query.error?.message ? (
        <WorkspaceListErrorState>{query.error.message}</WorkspaceListErrorState>
      ) : null}
      <table style={{ ...tableStyle, marginTop: "0.55rem" }}>
        <tbody>
          <tr>
            <th style={thtd}>Workspace</th>
            <td style={thtd}>{session.workspace?.id ?? "-"}</td>
            <th style={thtd}>Support</th>
            <td style={{ ...thtd, color: launchSupport?.supported ? "#34d399" : "#fb7185" }}>
              {launchSupport?.supported ? "ready to request" : launchSupport?.reason ?? "-"}
            </td>
          </tr>
          <tr>
            <th style={thtd}>Plan</th>
            <td style={thtd}>
              {launchSupport?.plan.machineType ?? "-"} in {launchSupport?.plan.zone ?? "-"}
            </td>
            <th style={thtd}>Project</th>
            <td style={thtd}>{launchSupport?.plan.projectId ?? workspaceVmRuntime?.gcpProjectId ?? "-"}</td>
          </tr>
          <tr>
            <th style={thtd}>Disk</th>
            <td style={thtd}>
              {launchSupport?.plan.dataDiskSizeGb ?? workspaceVmRuntime?.dataDiskSizeGb ?? 0}GB
            </td>
            <th style={thtd}>Provisioning stage</th>
            <td style={thtd}>{workspaceVmRuntime?.provisioningStage ?? "-"}</td>
          </tr>
          <tr>
            <th style={thtd}>Requested</th>
            <td style={thtd}>{formatJobDate(workspaceVmRuntime?.requestedAt)}</td>
            <th style={thtd}>Provisioned</th>
            <td style={thtd}>{formatJobDate(workspaceVmRuntime?.provisionedAt)}</td>
          </tr>
          <tr>
            <th style={thtd}>Instance</th>
            <td style={thtd}>{workspaceVmRuntime?.instanceName ?? launchSupport?.plan.instanceName ?? "-"}</td>
            <th style={thtd}>Instance status</th>
            <td style={thtd}>{workspaceVmRuntime?.instanceStatus ?? "-"}</td>
          </tr>
          <tr>
            <th style={thtd}>Disk name</th>
            <td style={thtd}>{workspaceVmRuntime?.dataDiskName ?? launchSupport?.plan.dataDiskName ?? "-"}</td>
            <th style={thtd}>SSH + disk unlock secrets</th>
            <td style={thtd}>
              {workspaceVmRuntime?.secretsConfigured ? "wrapped by workspace key" : "not generated yet"}
            </td>
          </tr>
          <tr>
            <th style={thtd}>Workspace key</th>
            <td style={thtd}>
              {launchSupport?.workspaceKeyAvailable
                ? `active v${launchSupport.activeWorkspaceKeyVersion ?? "?"}`
                : "locked / unavailable"}
            </td>
            <th style={thtd}>Public IP</th>
            <td style={thtd}>{workspaceVmRuntime?.publicIp ?? "-"}</td>
          </tr>
          <tr>
            <th style={thtd}>Unlock grant</th>
            <td style={thtd}>
              {launchSupport?.backendGrantAvailable
                ? `runtime_work${launchSupport.backendGrantExpiresAt ? ` until ${formatJobDate(launchSupport.backendGrantExpiresAt)}` : ""}`
                : "missing"}
            </td>
            <th style={thtd}>Grant wrapping</th>
            <td style={thtd}>
              {launchSupport?.backendGrantWrappingConfigured ? "configured" : "missing"}
            </td>
          </tr>
          <tr>
            <th style={thtd}>Failure</th>
            <td style={{ ...thtd, color: workspaceVmRuntime?.lastError ? "#fb7185" : undefined }}>
              {workspaceVmRuntime?.lastError ?? "-"}
            </td>
            <th style={thtd}>Runner</th>
            <td style={thtd}>{workspaceVmRuntime?.runnerHandle ?? "-"}</td>
          </tr>
        </tbody>
      </table>
      {err ? (
        <WorkspaceErrorToast actionName="workspace.admin.vmRuntime.request" message={err} />
      ) : null}
      <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", marginTop: "0.65rem" }}>
        <WorkspaceButton
          type="button"
          appearance="adminDefault"
          disabled={requestDisabled}
          onClick={() => void onRequestBootstrap()}
        >
          {buttonLabel}
        </WorkspaceButton>
        {workspaceVmRuntime?.hostFingerprint ? (
          <span style={muted}>Host key: {workspaceVmRuntime.hostFingerprint}</span>
        ) : null}
      </div>
    </section>
  );
}

function BackgroundJobsSection({
  navigate,
}: {
  navigate: (p: string, search?: string) => void;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const query = useActionQuery<"center.admin.backgroundJobs.list", undefined, { jobs?: BackgroundJobRow[] }>(
    "center.admin.backgroundJobs.list",
    undefined,
    {
      enabled: isAuthReady && isAuthenticated,
      refetchInterval: 15_000,
    },
  );

  if (!isAuthReady || !isAuthenticated) {
    return null;
  }

  const jobs = query.data?.jobs ?? [];
  const err = query.error?.message ?? null;

  return (
    <div>
      <AdminNav navigate={navigate} />
      <WorkspaceColumnHeader title="Background jobs" />
      {err ? (
        <WorkspaceListErrorState>{err}</WorkspaceListErrorState>
      ) : query.isLoading ? (
        <WorkspaceListLoadingState label="Loading" />
      ) : jobs.length === 0 ? (
        <div style={{ display: "grid", gap: "0.8rem", paddingTop: "0.4rem" }}>
          <WorkspaceVmRuntimeCard />
          <WorkspaceListEmptyState>No background jobs.</WorkspaceListEmptyState>
        </div>
      ) : (
        <div style={{ display: "grid", gap: "0.8rem", paddingTop: "0.4rem" }}>
          <WorkspaceVmRuntimeCard />
          {jobs.map((job) => {
            const latestRuns = job.recentRuns.slice(0, 5);
            return (
              <section key={job.id} style={cardStyle}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "baseline" }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: "1rem" }}>{job.name}</h3>
                    <p style={{ ...muted, marginTop: "0.2rem" }}>{job.description}</p>
                  </div>
                  <span style={statusStyle(job.status)}>{job.status}</span>
                </div>
                <table style={{ ...tableStyle, marginTop: "0.55rem" }}>
                  <tbody>
                    <tr>
                      <th style={thtd}>Entity</th>
                      <td style={thtd}>{job.entityType}</td>
                      <th style={thtd}>Lock</th>
                      <td style={thtd}>{job.lockKey}</td>
                    </tr>
                    <tr>
                      <th style={thtd}>Runs</th>
                      <td style={thtd}>{job.runCount}</td>
                      <th style={thtd}>Success / failure</th>
                      <td style={thtd}>{job.successCount} / {job.failureCount}</td>
                    </tr>
                    <tr>
                      <th style={thtd}>Last started</th>
                      <td style={thtd}>{formatJobDate(job.lastStartedAt)}</td>
                      <th style={thtd}>Last finished</th>
                      <td style={thtd}>{formatJobDate(job.lastFinishedAt)}</td>
                    </tr>
                    <tr>
                      <th style={thtd}>Reason</th>
                      <td style={thtd}>{job.lastRunReason ?? "-"}</td>
                      <th style={thtd}>Last error</th>
                      <td style={{ ...thtd, color: job.lastError ? "#fb7185" : undefined }}>{job.lastError ?? "-"}</td>
                    </tr>
                  </tbody>
                </table>
                {latestRuns.length > 0 ? (
                  <div style={{ marginTop: "0.55rem" }}>
                    <h4 style={{ margin: "0 0 0.3rem", fontSize: "0.85rem" }}>Recent runs</h4>
                    <table style={tableStyle}>
                      <thead>
                        <tr>
                          <th style={thtd}>Started</th>
                          <th style={thtd}>Status</th>
                          <th style={thtd}>Reason</th>
                          <th style={thtd}>Counts</th>
                          <th style={thtd}>Error</th>
                        </tr>
                      </thead>
                      <tbody>
                        {latestRuns.map((run) => (
                          <tr key={run.runId}>
                            <td style={thtd}>{formatJobDate(run.startedAt)}</td>
                            <td style={{ ...thtd, ...statusStyle(run.status) }}>{run.status}</td>
                            <td style={thtd}>{run.reason}</td>
                            <td style={thtd}>{formatJobCounts(run.counts)}</td>
                            <td style={{ ...thtd, color: run.error ? "#fb7185" : undefined }}>{run.error ?? "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function WorkspaceDetailContent({
  workspaceId,
  navigate,
}: {
  workspaceId: string;
  navigate: (p: string, search?: string) => void;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const actions = useActions();
  const [impersonationErr, setImpersonationErr] = useState<string | null>(null);
  const query = useActionQuery<"center.admin.workspaces.get", { workspaceId: string }, WorkspaceDetailPayload>(
    "center.admin.workspaces.get",
    { workspaceId },
    { enabled: isAuthReady && isAuthenticated }
  );

  if (!isAuthReady || !isAuthenticated) {
    return null;
  }

  const data = query.data ?? null;
  const err = impersonationErr ?? query.error?.message ?? null;

  async function impersonate(clerkUserId: string) {
    setImpersonationErr(null);
    try {
      await startWorkspaceImpersonation({
        run: actions.run,
        clerkUserId,
        workspaceId,
      });
    } catch (error) {
      setImpersonationErr(error instanceof Error ? error.message : String(error));
    }
  }

  if (err) {
    return <WorkspaceErrorToast actionName="workspace.admin.workspace" message={err} />;
  }
  if (query.isLoading) {
    return <WorkspaceListLoadingState label="Loading workspace" />;
  }
  if (!data) {
    return <p style={muted}>Workspace not available.</p>;
  }

  return (
    <>
      <p style={{ margin: "0 0 0.25rem" }}>
        <strong>{data.workspace.name}</strong>
      </p>
      <p style={{ ...muted, fontFamily: "ui-monospace, monospace", fontSize: "0.78rem" }}>{data.workspace.id}</p>
      <h3 style={{ fontSize: "0.88rem", margin: "0.65rem 0 0.35rem" }}>Members</h3>
      <table style={tableStyle}>
        <thead>
          <tr>
            <th style={thtd}>Clerk user</th>
            <th style={thtd}>Role</th>
            <th style={thtd}>Center role</th>
            <th style={thtd} />
          </tr>
        </thead>
        <tbody>
          {data.members.map((m) => (
            <tr key={m.clerkUserId}>
              <td style={thtd}>
                <WorkspaceButton
                  type="button"
                  appearance="adminLink"
                  onClick={() => navigate(buildWorkspaceAdminUserPath(m.clerkUserId))}
                >
                  {m.clerkUserId}
                </WorkspaceButton>
              </td>
              <td style={thtd}>{m.role}</td>
              <td style={thtd}>{m.centerRole}</td>
              <td style={thtd}>
                <WorkspaceButton
                  type="button"
                  appearance="adminDefault"
                  disabled={actions.isPending}
                  onClick={() => void impersonate(m.clerkUserId)}
                >
                  View as
                </WorkspaceButton>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function WorkspacesSection({
  selectedWorkspaceId,
  navigate,
}: {
  selectedWorkspaceId?: string;
  navigate: (p: string, search?: string) => void;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const query = useActionQuery<"center.admin.workspaces.list", undefined, { workspaces?: WsRow[] }>(
    "center.admin.workspaces.list",
    undefined,
    { enabled: isAuthReady && isAuthenticated }
  );

  if (!isAuthReady || !isAuthenticated) {
    return null;
  }

  const rows = query.data?.workspaces ?? [];
  const listErr = query.error?.message ?? null;

  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <WorkspaceMasterDetailSplit
        storageKey="admin-workspaces"
        initialSizes={[32, 68]}
        minWidths={[160, 280]}
        leftPanelOverflow="hidden"
        leftPanel={
          <div
            style={{
              display: "flex",
              flex: "1 1 0%",
              flexDirection: "column",
              minHeight: 0,
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            <WorkspaceColumnHeader title="Workspaces" />
            <div style={{ flex: "1 1 0%", minHeight: 0, minWidth: 0, overflowX: "hidden", overflowY: "auto" }}>
              {listErr ? (
                <WorkspaceListErrorState>{listErr}</WorkspaceListErrorState>
              ) : query.isLoading ? (
                <WorkspaceListLoadingState label="Loading" />
              ) : rows.length === 0 ? (
                <WorkspaceListEmptyState>No workspaces.</WorkspaceListEmptyState>
              ) : (
                <WorkspaceListView selectionSource="workspace.admin.workspaces">
                  {rows.map((w) => {
                    const createdLabel = new Date(w.createdAt).toLocaleDateString();
                    return (
                      <WorkspaceListItem
                        key={w.id}
                        selectionEntity={{
                          entityType: "center.workspace",
                          entityId: w.id,
                          label: w.name,
                          path: buildWorkspaceAdminWorkspacePath(w.id),
                        }}
                      >
                        <WorkspaceButton
                          type="button"
                          appearance="adminListItem"
                          selected={selectedWorkspaceId === w.id}
                          onClick={() => navigate(buildWorkspaceAdminWorkspacePath(w.id))}
                        >
                          <WorkspaceListRow
                            title={w.name}
                            titleText={w.name}
                            token={createdLabel}
                            tokenTitle={createdLabel}
                          />
                        </WorkspaceButton>
                      </WorkspaceListItem>
                    );
                  })}
                </WorkspaceListView>
              )}
            </div>
            <div
              style={{
                flex: "0 0 auto",
                borderTop: "1px solid var(--workspace-border)",
                padding: `0.65rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}`,
              }}
            >
              <CreateWorkspaceCard navigate={navigate} />
            </div>
          </div>
        }
        rightPanel={
          selectedWorkspaceId ? (
            <DocumentColumnHost>
              <WorkspaceColumnHeader title="Workspace" />
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowX: "hidden",
                  overflowY: "auto",
                  padding: `0.5rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE} 0.75rem`,
                }}
              >
                <WorkspaceDetailContent workspaceId={selectedWorkspaceId} navigate={navigate} />
              </div>
            </DocumentColumnHost>
          ) : null
        }
        rightEmpty={
          <DocumentColumnHost>
            <WorkspaceColumnHeader title="Details" />
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowX: "hidden",
                overflowY: "auto",
                padding: `0.75rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}`,
              }}
            >
              <p style={{ ...muted, margin: 0 }}>Select a workspace to view details.</p>
            </div>
          </DocumentColumnHost>
        }
      />
    </div>
  );
}

function UserDetailContent({
  clerkUserId,
  navigate,
}: {
  clerkUserId: string;
  navigate: (p: string, search?: string) => void;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const actions = useActions();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const query = useActionQuery<"center.admin.users.get", { clerkUserId: string }, UserDetailPayload>(
    "center.admin.users.get",
    { clerkUserId },
    { enabled: isAuthReady && isAuthenticated }
  );

  if (!isAuthReady || !isAuthenticated) {
    return null;
  }

  const centerRole = query.data?.centerRole ?? null;
  const profileDisplayName = query.data?.profile?.displayName?.trim() ?? "";
  const profileUsername = query.data?.profile?.username?.trim() ?? "";
  const owned = query.data?.ownedWorkspaces?.map((w) => ({ id: w.id, name: w.name })) ?? null;
  const linked = query.data?.linkedWorkspaces?.map((w) => ({ id: w.id, name: w.name })) ?? null;
  const resolvedErr = err ?? query.error?.message ?? null;

  async function setRole(next: "admin" | "user") {
    setBusy(true);
    setErr(null);
    try {
      await actions.run({
        action: "center.admin.users.setRole",
        opts: { clerkUserId, role: next },
      });
      await query.refetch();
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  }

  async function impersonate() {
    setErr(null);
    try {
      await startWorkspaceImpersonation({
        run: actions.run,
        clerkUserId,
      });
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <>
      {profileDisplayName ? (
        <p style={{ margin: "0 0 0.35rem", fontSize: "1rem", fontWeight: 600 }}>
          {profileDisplayName}
        </p>
      ) : null}
      {profileUsername ? (
        <p style={{ ...muted, margin: "0 0 0.35rem", fontSize: "0.84rem" }}>@{profileUsername}</p>
      ) : null}
      <p style={{ fontFamily: "ui-monospace, monospace", fontSize: "0.82rem", wordBreak: "break-all", margin: "0 0 0.5rem" }}>
        {clerkUserId}
      </p>
      {resolvedErr ? (
        <WorkspaceErrorToast actionName="workspace.admin.user" message={resolvedErr} />
      ) : null}
      <p style={{ margin: "0 0 0.65rem", fontSize: "0.88rem" }}>
        <strong>Center role:</strong> {centerRole == null ? "…" : centerRole}
      </p>
      <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", marginBottom: "0.85rem" }}>
        <WorkspaceButton type="button" appearance="adminDefault" disabled={busy || actions.isPending} onClick={() => void setRole("admin")}>
          Promote to admin
        </WorkspaceButton>
        <WorkspaceButton type="button" appearance="adminDefault" disabled={busy || actions.isPending} onClick={() => void setRole("user")}>
          Demote to user
        </WorkspaceButton>
        <WorkspaceButton type="button" appearance="adminPrimaryOutline" disabled={busy || actions.isPending} onClick={() => void impersonate()}>
          View as
        </WorkspaceButton>
      </div>
      <h3 style={{ fontSize: "0.88rem", margin: "0.65rem 0 0.3rem" }}>Linked workspaces</h3>
      {query.isLoading ? (
        <WorkspaceInlineLoading label="Loading" style={muted} />
      ) : !linked || linked.length === 0 ? (
        <p style={muted}>None</p>
      ) : (
        <ul style={{ margin: 0, paddingLeft: "1.25rem" }}>
          {linked.map((w) => (
            <li key={`linked-${w.id}`}>
              <WorkspaceButton type="button" appearance="adminLink" onClick={() => navigate(buildWorkspaceAdminWorkspacePath(w.id))}>
                {w.name}
              </WorkspaceButton>
            </li>
          ))}
        </ul>
      )}
      <h3 style={{ fontSize: "0.88rem", margin: "0.65rem 0 0.3rem" }}>Owned workspaces</h3>
      {query.isLoading ? (
        <WorkspaceInlineLoading label="Loading" style={muted} />
      ) : !owned || owned.length === 0 ? (
        <p style={muted}>None</p>
      ) : (
        <ul style={{ margin: 0, paddingLeft: "1.25rem" }}>
          {owned.map((w) => (
            <li key={w.id}>
              <WorkspaceButton type="button" appearance="adminLink" onClick={() => navigate(buildWorkspaceAdminWorkspacePath(w.id))}>
                {w.name}
              </WorkspaceButton>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function UsersSection({
  selectedUserId,
  navigate,
}: {
  selectedUserId?: string;
  navigate: (p: string, search?: string) => void;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const actions = useActions();
  const [contextMenu, setContextMenu] = useState<AdminUserMenuState | null>(null);
  const [impersonationErr, setImpersonationErr] = useState<string | null>(null);
  const query = useActionQuery<"center.admin.users.list", undefined, { users?: UserRow[] }>(
    "center.admin.users.list",
    undefined,
    { enabled: isAuthReady && isAuthenticated }
  );

  useEffect(() => {
    if (contextMenu == null) {
      return;
    }
    const close = () => setContextMenu(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      }
    };
    window.addEventListener("click", close);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [contextMenu]);

  if (!isAuthReady || !isAuthenticated) {
    return null;
  }

  const rows = query.data?.users ?? [];
  const listErr = impersonationErr ?? query.error?.message ?? null;

  function openUserMenu(user: UserRow, event: MouseEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({
      clerkUserId: user.clerkUserId,
      defaultWorkspaceId: user.defaultWorkspaceId,
      x: event.clientX,
      y: event.clientY,
    });
  }

  function openUserMenuFromButton(user: UserRow, event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    setContextMenu({
      clerkUserId: user.clerkUserId,
      defaultWorkspaceId: user.defaultWorkspaceId,
      x: rect.left,
      y: rect.bottom + 4,
    });
  }

  async function impersonate(clerkUserId: string, workspaceId?: string | null) {
    setImpersonationErr(null);
    try {
      await startWorkspaceImpersonation({
        run: actions.run,
        clerkUserId,
        workspaceId,
      });
    } catch (error) {
      setImpersonationErr(error instanceof Error ? error.message : String(error));
    }
  }

  function copyClerkUserId(clerkUserId: string) {
    void navigator.clipboard?.writeText(clerkUserId);
  }

  const listColumnStyle: CSSProperties = {
    display: "flex",
    flex: "1 1 0%",
    flexDirection: "column",
    minHeight: 0,
    minWidth: 0,
    overflow: "hidden",
  };

  const listScrollStyle: CSSProperties = {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  };

  const listBodyScrollStyle: CSSProperties = {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    maxWidth: "100%",
    overflowX: "hidden",
    overflowY: "auto",
  };

  return (
    <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
      <WorkspaceMasterDetailSplit
        storageKey="admin-users"
        initialSizes={[32, 68]}
        minWidths={[160, 280]}
        leftPanelOverflow="hidden"
        rightPanelOverflow="hidden"
        leftPanel={
          <div style={listColumnStyle}>
            <WorkspaceColumnHeader title="Users" leading={<FiUsers size={17} aria-hidden />} />
            <div style={listScrollStyle}>
              <div style={listBodyScrollStyle}>
                {listErr ? (
                  <WorkspaceErrorToast actionName="workspace.admin.list" message={listErr} />
                ) : query.isLoading ? (
                  <WorkspaceListLoadingState label="Loading" />
                ) : rows.length === 0 ? (
                  <p
                    style={{
                      ...muted,
                      margin: 0,
                      padding: `0.55rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}`,
                    }}
                  >
                    No users.
                  </p>
                ) : (
                  <WorkspaceListView selectionSource="workspace.admin.users">
                    {rows.map((u) => {
                      const primaryLabel = adminUserPrimaryLabel(u);
                      return (
                      <WorkspaceListItem
                        key={u.clerkUserId}
                        selectionEntity={{
                          entityType: "center.user",
                          entityId: u.clerkUserId,
                          label: primaryLabel,
                          path: buildWorkspaceAdminUserPath(u.clerkUserId),
                          text: u.centerRole,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "stretch",
                            minWidth: 0,
                            maxWidth: "100%",
                            width: "100%",
                          }}
                          onContextMenu={(event) => openUserMenu(u, event)}
                        >
                          <WorkspaceButton
                            type="button"
                            appearance="adminListItem"
                            selected={selectedUserId === u.clerkUserId}
                            onClick={() => {
                              setContextMenu(null);
                              navigate(buildWorkspaceAdminUserPath(u.clerkUserId));
                            }}
                            style={{ flex: "1 1 0%", minWidth: 0, maxWidth: "100%" }}
                          >
                            <WorkspaceListRow
                              title={primaryLabel}
                              titleText={adminUserListTitleText(u)}
                              token={u.centerRole}
                              tokenTitle={u.centerRole}
                            />
                          </WorkspaceButton>
                          <WorkspaceButton
                            type="button"
                            appearance="adminDefault"
                            aria-label={`Actions for ${primaryLabel}`}
                            title="User actions"
                            disabled={actions.isPending}
                            onClick={(event) => openUserMenuFromButton(u, event)}
                            style={{
                              alignSelf: "center",
                              flexShrink: 0,
                              marginTop: "0.25rem",
                              marginBottom: "0.25rem",
                              marginLeft: 0,
                              marginRight: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
                              minWidth: "2rem",
                              padding: "0.2rem 0.45rem",
                            }}
                          >
                            ⋯
                          </WorkspaceButton>
                        </div>
                      </WorkspaceListItem>
                      );
                    })}
                  </WorkspaceListView>
                )}
              </div>
              <div
                style={{
                  flexShrink: 0,
                  borderTop: "1px solid var(--workspace-border)",
                  padding: `0.65rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE} 0.35rem`,
                }}
              >
                <CreateUserCard navigate={navigate} />
              </div>
            </div>
          </div>
        }
        rightPanel={
          selectedUserId ? (
            <DocumentColumnHost>
              <WorkspaceColumnHeader title="User" leading={<FiUser size={17} aria-hidden />} />
              <div
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowX: "hidden",
                  overflowY: "auto",
                  padding: `0.5rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE} 0.75rem`,
                }}
              >
                <UserDetailContent clerkUserId={selectedUserId} navigate={navigate} />
              </div>
            </DocumentColumnHost>
          ) : null
        }
        rightEmpty={
          <DocumentColumnHost>
            <WorkspaceColumnHeader title="Details" leading={<FiUsers size={17} aria-hidden />} />
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowX: "hidden",
                overflowY: "auto",
                padding: `0.75rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}`,
              }}
            >
              <p style={{ ...muted, margin: 0 }}>Select a user to view details.</p>
            </div>
          </DocumentColumnHost>
        }
      />
      {contextMenu ? (
        <AdminUserContextMenu
          menu={contextMenu}
          busy={actions.isPending}
          onClose={() => setContextMenu(null)}
          onOpenUser={(clerkUserId) => navigate(buildWorkspaceAdminUserPath(clerkUserId))}
          onImpersonate={(clerkUserId, workspaceId) => void impersonate(clerkUserId, workspaceId)}
          onCopyClerkUserId={copyClerkUserId}
        />
      ) : null}
    </div>
  );
}

export function CenterAdminSection(props: { route: WorkspaceRoute; navigate: (pathname: string, search?: string) => void }) {
  const { route, navigate } = props;
  const nav = useCallback((pathname: string, search?: string) => navigate(pathname, search), [navigate]);

  if (!isAdminRoute(route)) {
    return null;
  }
  return <CenterAdminSectionInner route={route} navigate={nav} />;
}

function CenterAdminSectionInner({ route, navigate }: CenterAdminSectionProps) {
  switch (route.kind) {
    case "admin_home":
      return <AdminHome navigate={navigate} />;
    case "admin_workspaces":
      return <WorkspacesSection selectedWorkspaceId={undefined} navigate={navigate} />;
    case "admin_workspace":
      return <WorkspacesSection selectedWorkspaceId={route.workspaceId} navigate={navigate} />;
    case "admin_users":
      return <UsersSection selectedUserId={undefined} navigate={navigate} />;
    case "admin_user":
      return <UsersSection selectedUserId={route.clerkUserId} navigate={navigate} />;
    case "admin_invites":
      return <AdminInvitesSection navigate={navigate} />;
    case "admin_jobs":
      return <BackgroundJobsSection navigate={navigate} />;
    default:
      return null;
  }
}
