import { useActionQuery, useActions } from "@center/center";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { FiCpu, FiEdit2, FiMessageCircle, FiStar, FiTrash2, FiUsers } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";
import {
  WorkspaceFormField,
  WorkspaceTextarea,
  WorkspaceUsernameInput,
} from "@/core/components/FormField.js";

import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import { WorkspaceAvatarUpload, type WorkspaceAvatarFile } from "./WorkspaceAvatarUpload.js";
import { WorkspaceErrorToast, workspaceErrorMessage } from "./workspaceErrorToast.js";
import {
  prepareWorkspaceEncryptedUpload,
  putWorkspaceUpload,
  type WorkspaceEncryptedFileUploadPreparation,
} from "./workspaceEncryptedFileUploads.js";
import { WorkspaceFormDialog } from "./WorkspaceFormDialog.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import {
  type FriendRosterEntry,
  FriendSection,
  WorkspaceFriendAvatar,
} from "./WorkspaceFriendRosterSection.js";
import {
  CENTER_BRAND_AVATAR_DEFAULTS,
  centerBrandFriendRoleChipStyle,
  centerBrandIncomingRequestCardStyle,
  centerBrandPendingRequestCardStyle,
  centerBrandSemanticColor,
} from "./centerBrandPalette.js";
import { CenterSelect, WorkspaceCenteredLayout } from "./WorkspaceUiPrimitives.js";
import {
  DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL,
  WORKSPACE_AGENT_COMPOSER_MODELS,
} from "./WorkspaceAgentModels.js";
import { mutedStyle } from "./workspaceChromeStyles.js";
import { WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE } from "./workspaceInsets.js";
import { useModal, useWorkspaceModalRenderer } from "./WorkspaceModalState.js";
import { useWorkspaceFriendDisplayMode } from "./workspaceFriendDisplayMode.js";
import { useEntityActions } from "./useEntityActions.js";
import { buildWorkspaceChatsPath, buildWorkspaceFriendsPath } from "./parseWorkspacePath.js";
import { WorkspaceUserAvatarEntityBoundary } from "./WorkspaceUserAvatarEntityBoundary.js";
import { useOptionalWorkspaceNavigate } from "./WorkspaceNavigationContext.js";
import type {
  WorkspaceEntityActionMenuItem,
  WorkspaceEntityActionSubject,
} from "./WorkspaceEntityBoundary.js";

type WorkspaceFriendsPayload = {
  viewer?: {
    clerkUserId?: string;
    canManage?: boolean;
    centerRole?: "admin" | "user";
    username?: string;
  };
  friends?: Array<{
    id?: string;
    kind?: "human" | "virtual";
    clerkUserId?: string;
    username?: string;
    displayName?: string;
    avatarColor?: string;
    avatarUrl?: string;
    avatarFile?: {
      id: string;
      fileName: string;
      contentType: string;
      size: number;
    };
    status?: "owner" | "friend" | "virtual_friend";
    centerRole?: "admin" | "user";
    model?: string;
    prompt?: string;
    note?: string;
  }>;
  requests?: {
    incoming?: WorkspaceFriendRequest[];
    outgoing?: WorkspaceFriendRequest[];
  };
};

type WorkspaceFriendRequest = {
  id: string;
  workspaceId: string;
  workspaceName: string;
  requesterUserId: string;
  targetUserId: string;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
  updatedAt: string;
  requester?: {
    clerkUserId: string;
    username?: string;
    displayName: string;
    avatarColor: string;
    avatarUrl?: string;
  };
  target?: {
    clerkUserId: string;
    username?: string;
    displayName: string;
    avatarColor: string;
    avatarUrl?: string;
  };
};

const FRIEND_ID_MODAL_PARAM = "friendId";
const FRIEND_ID_MODAL_PARAM_KEYS = [FRIEND_ID_MODAL_PARAM] as const;

const sectionsContainerStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "2.5rem",
  width: "100%",
  flex: "1 1 0%",
  minHeight: 0,
  boxSizing: "border-box",
};

const inspectorSectionStyle: CSSProperties = {
  display: "grid",
  gap: "0.55rem",
};

const inspectorDividerStyle: CSSProperties = {
  height: 1,
  background: "var(--workspace-border)",
  border: 0,
  margin: "0.2rem 0",
};

const inspectorLabelStyle: CSSProperties = {
  fontSize: "0.68rem",
  fontWeight: 600,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: "var(--workspace-text-muted)",
};

async function copyText(value: string): Promise<boolean> {
  if (!value.trim()) {
    return false;
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {}
  return false;
}

function FriendDetailDialog({
  entry,
  canManage,
  isBusy,
  copiedHandle,
  errorMessage,
  revealVirtualIdentity,
  chatAction,
  removalAction,
  onClose,
  onCopyHandle,
  onRequestEdit,
  onRequestRemoval,
}: {
  entry: FriendRosterEntry | null;
  canManage: boolean;
  isBusy: boolean;
  copiedHandle: boolean;
  errorMessage: string | null;
  revealVirtualIdentity: boolean;
  chatAction: WorkspaceEntityActionMenuItem | null;
  removalAction: WorkspaceEntityActionMenuItem | null;
  onClose: () => void;
  onCopyHandle: () => void | Promise<void>;
  onRequestEdit: () => void;
  onRequestRemoval: () => void;
}) {
  const canRemove = entry != null && canManage && removalAction != null;
  const hasPrompt = entry?.prompt?.trim().length ? true : false;
  const hasNote = entry?.note?.trim().length ? true : false;

  return (
    <WorkspaceModalDialog
      open={entry != null}
      onClose={onClose}
      title={entry?.displayName ?? ""}
      panelStyle={{ maxWidth: "26rem", gap: "0.9rem" }}
    >
      {entry ? (
        <>
          <section style={{ ...inspectorSectionStyle, alignItems: "center", textAlign: "center" }}>
            <div style={{ display: "grid", justifyItems: "center", gap: "0.6rem" }}>
              <WorkspaceUserAvatarEntityBoundary
                clerkUserId={entry.kind === "human" ? entry.clerkUserId : undefined}
                displayName={entry.displayName}
                source="workspace.friends.detail-avatar"
              >
                <WorkspaceFriendAvatar
                  entry={entry}
                  size="lg"
                  icon={entry.kind === "virtual" && revealVirtualIdentity ? <FiStar /> : undefined}
                  showPresence={entry.kind === "virtual"}
                />
              </WorkspaceUserAvatarEntityBoundary>
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", justifyContent: "center" }}>
                {entry.username ? (
                  <WorkspaceButton
                    type="button"
                    appearance="secondaryOutline"
                    size="sm"
                    onClick={() => void onCopyHandle()}
                    title="Copy username"
                  >
                    {copiedHandle ? "Copied" : `@${entry.username}`}
                  </WorkspaceButton>
                ) : null}
                {entry.status === "owner" ? (
                  <span style={centerBrandFriendRoleChipStyle("owner")}>Owner</span>
                ) : entry.kind === "human" && entry.centerRole === "admin" ? (
                  <span style={centerBrandFriendRoleChipStyle("admin")}>Admin</span>
                ) : null}
                {entry.kind === "virtual" && revealVirtualIdentity && entry.model?.trim() ? (
                  <span style={centerBrandFriendRoleChipStyle("model")}>{entry.model.trim()}</span>
                ) : null}
              </div>
            </div>
          </section>

          {entry.kind === "virtual" && revealVirtualIdentity && (hasPrompt || hasNote) ? (
            <>
              <hr style={inspectorDividerStyle} />
              <section style={inspectorSectionStyle}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <FiCpu size={13} />
                  <span style={inspectorLabelStyle}>Prompt</span>
                </div>
                {hasPrompt ? (
                  <p
                    style={{
                      margin: 0,
                      color: "var(--workspace-text-soft)",
                      whiteSpace: "pre-wrap",
                      fontSize: "0.88rem",
                      lineHeight: 1.5,
                    }}
                  >
                    {entry.prompt}
                  </p>
                ) : null}
                {hasNote ? (
                  <p style={{ ...mutedStyle(), margin: 0, marginTop: hasPrompt ? "0.1rem" : 0 }}>
                    {entry.note}
                  </p>
                ) : null}
              </section>
            </>
          ) : null}

          {errorMessage ? (
            <WorkspaceErrorToast actionName="workspace.friends.profile" message={errorMessage} />
          ) : null}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
            <WorkspaceButton type="button" appearance="secondaryOutline" onClick={onClose}>
              Close
            </WorkspaceButton>
            {chatAction ? (
              <WorkspaceButton
                type="button"
                appearance="primary"
                disabled={chatAction.disabled}
                icon={<FiMessageCircle size={14} />}
                onClick={() => void chatAction.onSelect()}
              >
                {chatAction.label}
              </WorkspaceButton>
            ) : null}
            {entry.kind === "virtual" && canManage ? (
              <WorkspaceButton
                type="button"
                appearance="secondaryOutline"
                disabled={isBusy}
                icon={<FiEdit2 size={14} />}
                onClick={onRequestEdit}
              >
                Edit
              </WorkspaceButton>
            ) : null}
            {canRemove ? (
              <WorkspaceButton
                type="button"
                appearance="fileFormDanger"
                disabled={isBusy || removalAction?.disabled}
                icon={<FiTrash2 size={14} />}
                onClick={onRequestRemoval}
              >
                {removalAction?.label ?? (entry.kind === "virtual" && revealVirtualIdentity ? "Delete" : "Remove")}
              </WorkspaceButton>
            ) : null}
          </div>
        </>
      ) : null}
    </WorkspaceModalDialog>
  );
}

function AddHumanFriendDialog({
  open,
  canManage,
  isBusy,
  errorMessage,
  onClose,
  onSubmit: onSubmitInvite,
}: {
  open: boolean;
  canManage: boolean;
  isBusy: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (username: string) => Promise<boolean>;
}) {
  const [username, setUsername] = useState("");

  useEffect(() => {
    if (!open) {
      setUsername("");
    }
  }, [open]);

  async function onFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const handle = username.trim().replace(/^@+/, "");
    const ok = await onSubmitInvite(handle);
    if (ok) {
      onClose();
    }
  }

  return (
    <WorkspaceFormDialog
      open={open}
      onClose={onClose}
      title="Add friend"
      description="Add a friend by their username to collaborate in this workspace."
      panelStyle={{ maxWidth: "26rem", gap: "0.9rem" }}
      onSubmit={(event) => void onFormSubmit(event)}
      submitLabel="Add friend"
      submitDisabled={isBusy || !canManage}
    >
      <WorkspaceFormField label="Username">
        <WorkspaceUsernameInput
          value={username}
          onChange={(event) => setUsername(event.currentTarget.value)}
          placeholder="friend_name"
          aria-label="Friend username"
          autoFocus
        />
      </WorkspaceFormField>

      {!canManage ? (
        <p style={{ ...mutedStyle(), margin: 0 }}>
          Only the workspace owner or an admin can invite people.
        </p>
      ) : null}
      {errorMessage ? (
        <p
          role="alert"
          style={{
            margin: 0,
            color: centerBrandSemanticColor("error"),
            fontSize: "0.78rem",
            lineHeight: 1.45,
          }}
        >
          {errorMessage}
        </p>
      ) : null}
    </WorkspaceFormDialog>
  );
}

type VirtualFriendDraft = {
  username: string;
  avatarFileId: string;
  avatarFile?: WorkspaceAvatarFile;
  model: string;
  prompt: string;
};

const EMPTY_VIRTUAL_DRAFT: VirtualFriendDraft = {
  username: "",
  avatarFileId: "",
  avatarFile: undefined,
  model: DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL,
  prompt: "",
};

type WorkspaceCollaborationLaunchChatResponse = {
  threadId?: string;
  sid?: string;
  wsPath?: string;
};

function virtualAvatarUploadName(file: File): string {
  const safeName = file.name.trim().replace(/[/\\]/g, "-") || "avatar";
  return `avatars/${Date.now()}-${safeName}`;
}

function AddVirtualFriendDialog({
  open,
  canManage,
  isBusy,
  errorMessage,
  onClose,
  onAvatarUpload,
  onSubmit: onSubmitCreate,
}: {
  open: boolean;
  canManage: boolean;
  isBusy: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onAvatarUpload: (file: File) => Promise<WorkspaceAvatarFile>;
  onSubmit: (draft: VirtualFriendDraft) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<VirtualFriendDraft>(EMPTY_VIRTUAL_DRAFT);

  useEffect(() => {
    if (!open) {
      setDraft(EMPTY_VIRTUAL_DRAFT);
    }
  }, [open]);

  async function onFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await onSubmitCreate(draft);
    if (ok) {
      onClose();
    }
  }

  return (
    <WorkspaceFormDialog
      open={open}
      onClose={onClose}
      title="Add virtual friend"
      description="Create an AI friend for scheduled work."
      panelStyle={{ maxWidth: "30rem", gap: "0.9rem" }}
      onSubmit={(event) => void onFormSubmit(event)}
      submitLabel="Create virtual friend"
      submitDisabled={isBusy || !canManage}
      hideCancelAction
    >
      <WorkspaceFormField label="Username">
        <WorkspaceUsernameInput
          value={draft.username}
          onChange={(event) => {
            const value = (event.target as HTMLInputElement).value;
            setDraft((current) => ({ ...current, username: value }));
          }}
          placeholder="research_buddy"
          aria-label="Virtual friend username"
          autoFocus
        />
      </WorkspaceFormField>

      <WorkspaceFormField label="Avatar">
        <WorkspaceAvatarUpload
          avatarFile={draft.avatarFile}
          disabled={isBusy || !canManage}
          errorActionName="workspace.friends.avatar"
          onUploadFile={onAvatarUpload}
          onAvatarFileChange={(avatarFile) => {
            setDraft((current) => ({
              ...current,
              avatarFileId: avatarFile?.id ?? "",
              avatarFile: avatarFile ?? undefined,
            }));
          }}
          preview={
            draft.avatarFile ? (
              <WorkspaceFriendAvatar
                entry={{
                  displayName: draft.username || "Friend",
                  avatarColor: CENTER_BRAND_AVATAR_DEFAULTS.virtual,
                  avatarFile: draft.avatarFile,
                }}
                size="lg"
                showPresence
              />
            ) : null
          }
        />
      </WorkspaceFormField>

      <WorkspaceFormField label="Model">
        <CenterSelect
          value={draft.model}
          onChange={(value) => {
            setDraft((current) => ({ ...current, model: value }));
          }}
          disabled={isBusy}
          options={WORKSPACE_AGENT_COMPOSER_MODELS}
          ariaLabel="Friend model"
          fullWidth
        />
      </WorkspaceFormField>

      <WorkspaceFormField label="Prompt">
        <WorkspaceTextarea
          value={draft.prompt}
          onChange={(event) => {
            const value = (event.target as HTMLTextAreaElement).value;
            setDraft((current) => ({ ...current, prompt: value }));
          }}
          placeholder="You are a concise research partner..."
        />
      </WorkspaceFormField>

      {!canManage ? (
        <p style={{ ...mutedStyle(), margin: 0 }}>
          Only the workspace owner or an admin can invite people.
        </p>
      ) : null}
      {errorMessage ? (
        <WorkspaceErrorToast actionName="workspace.friends.create" message={errorMessage} />
      ) : null}
    </WorkspaceFormDialog>
  );
}

function EditVirtualFriendDialog({
  entry,
  canManage,
  isBusy,
  errorMessage,
  onClose,
  onAvatarUpload,
  onSubmit: onSubmitEdit,
}: {
  entry: FriendRosterEntry | null;
  canManage: boolean;
  isBusy: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onAvatarUpload: (file: File) => Promise<WorkspaceAvatarFile>;
  onSubmit: (entry: FriendRosterEntry, draft: VirtualFriendDraft) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<VirtualFriendDraft>(EMPTY_VIRTUAL_DRAFT);

  useEffect(() => {
    if (!entry || entry.kind !== "virtual") {
      setDraft(EMPTY_VIRTUAL_DRAFT);
      return;
    }
    setDraft({
      username: entry.username ?? "",
      avatarFileId: entry.avatarFile?.id ?? "",
      avatarFile: entry.avatarFile,
      model: entry.model ?? DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL,
      prompt: entry.prompt ?? "",
    });
  }, [entry]);

  async function onFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!entry) {
      return;
    }
    const ok = await onSubmitEdit(entry, draft);
    if (ok) {
      onClose();
    }
  }

  return (
    <WorkspaceFormDialog
      open={entry != null}
      onClose={onClose}
      title="Edit friend"
      panelStyle={{ maxWidth: "30rem", gap: "0.9rem" }}
      onSubmit={(event) => void onFormSubmit(event)}
      submitLabel="Save friend"
      submitDisabled={isBusy || !canManage || !entry}
    >
      <WorkspaceFormField label="Username">
        <WorkspaceUsernameInput
          value={draft.username}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setDraft((current) => ({ ...current, username: value }));
          }}
          placeholder="research_buddy"
          aria-label="Friend username"
          autoFocus
        />
      </WorkspaceFormField>

      <WorkspaceFormField label="Avatar">
        <WorkspaceAvatarUpload
          avatarFile={draft.avatarFile}
          disabled={isBusy || !canManage}
          errorActionName="workspace.friends.avatar"
          onUploadFile={onAvatarUpload}
          onAvatarFileChange={(avatarFile) => {
            setDraft((current) => ({
              ...current,
              avatarFileId: avatarFile?.id ?? "",
              avatarFile: avatarFile ?? undefined,
            }));
          }}
          preview={
            draft.avatarFile ? (
              <WorkspaceFriendAvatar
                entry={{
                  displayName: draft.username || entry?.displayName || "Friend",
                  avatarColor: entry?.avatarColor || CENTER_BRAND_AVATAR_DEFAULTS.virtual,
                  avatarFile: draft.avatarFile,
                }}
                size="lg"
                showPresence
              />
            ) : null
          }
        />
      </WorkspaceFormField>

      <WorkspaceFormField label="Model">
        <CenterSelect
          value={draft.model}
          onChange={(value) => {
            setDraft((current) => ({ ...current, model: value }));
          }}
          disabled={isBusy}
          options={WORKSPACE_AGENT_COMPOSER_MODELS}
          ariaLabel="Friend model"
          fullWidth
        />
      </WorkspaceFormField>

      <WorkspaceFormField label="Prompt" hint="Describe how this friend should help.">
        <WorkspaceTextarea
          value={draft.prompt}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setDraft((current) => ({ ...current, prompt: value }));
          }}
          placeholder="You are a concise research partner..."
        />
      </WorkspaceFormField>

      {!canManage ? (
        <p style={{ ...mutedStyle(), margin: 0 }}>
          Only the workspace owner or an admin can edit friends.
        </p>
      ) : null}
      {errorMessage ? (
        <WorkspaceErrorToast actionName="workspace.friends.edit" message={errorMessage} />
      ) : null}
    </WorkspaceFormDialog>
  );
}

function ConfirmRemovalDialog({
  entry,
  action,
  isBusy,
  onCancel,
  onConfirm,
}: {
  entry: FriendRosterEntry | null;
  action: WorkspaceEntityActionMenuItem | null;
  isBusy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}): ReactNode {
  const isVirtual = entry?.kind === "virtual";
  return (
    <WorkspaceModalDialog
      open={entry != null}
      onClose={onCancel}
      title={isVirtual ? "Delete virtual friend?" : "Remove friend?"}
      description={
        entry
          ? isVirtual
            ? `${entry.displayName} will be deleted from this workspace.`
            : `${entry.displayName} will lose access to this workspace.`
          : undefined
      }
      footer={
        <>
          <WorkspaceButton type="button" appearance="secondaryOutline" onClick={onCancel}>
            Cancel
          </WorkspaceButton>
          <WorkspaceButton
            type="button"
            appearance="fileFormDanger"
            disabled={!entry || !action || isBusy}
            onClick={onConfirm}
          >
            Confirm
          </WorkspaceButton>
        </>
      }
    />
  );
}

function FriendRequestsPanel({
  incoming,
  outgoing,
  isBusy,
  errorMessage,
  onAccept,
  onReject,
}: {
  incoming: WorkspaceFriendRequest[];
  outgoing: WorkspaceFriendRequest[];
  isBusy: boolean;
  errorMessage: string | null;
  onAccept: (request: WorkspaceFriendRequest) => void;
  onReject: (request: WorkspaceFriendRequest) => void;
}) {
  if (incoming.length === 0 && outgoing.length === 0) {
    return null;
  }
  return (
    <section style={{ display: "grid", gap: "0.75rem" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.6rem" }}>
        <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 600, color: "var(--workspace-text)" }}>
          Requests
        </h2>
      </div>
      {errorMessage ? (
        <WorkspaceErrorToast actionName="workspace.friends.requests" message={errorMessage} />
      ) : null}
      <div style={{ display: "grid", gap: "0.45rem" }}>
        {incoming.map((request) => {
          const requester = request.requester?.displayName?.trim() || "Someone";
          return (
            <div key={request.id} style={centerBrandIncomingRequestCardStyle()}>
              <div style={{ display: "grid", gap: "0.12rem", minWidth: 0 }}>
                <span style={{ fontSize: "0.88rem", fontWeight: 650, color: "var(--workspace-text)" }}>
                  {requester}
                </span>
                <span style={{ ...mutedStyle(), fontSize: "0.74rem" }}>
                  {request.workspaceName}
                </span>
              </div>
              <div style={{ display: "flex", gap: "0.35rem" }}>
                <WorkspaceButton
                  type="button"
                  appearance="secondaryOutline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => onReject(request)}
                >
                  Reject
                </WorkspaceButton>
                <WorkspaceButton
                  type="button"
                  appearance="primary"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => onAccept(request)}
                >
                  Accept
                </WorkspaceButton>
              </div>
            </div>
          );
        })}
        {outgoing.map((request) => {
          const target = request.target?.displayName?.trim() || "Friend";
          return (
            <div key={request.id} style={centerBrandPendingRequestCardStyle()}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                <span style={{ fontSize: "0.88rem", fontWeight: 650, color: "var(--workspace-text)" }}>
                  {target}
                </span>
                <span style={centerBrandFriendRoleChipStyle("pending")}>Pending</span>
              </div>
              <span style={{ ...mutedStyle(), fontSize: "0.74rem" }}>{request.workspaceName}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function CenterWorkspaceFriends() {
  const actions = useActions();
  const navigate = useOptionalWorkspaceNavigate();
  const [friendDisplayMode] = useWorkspaceFriendDisplayMode();
  const humanDialog = useModal("workspace.friends.add-human");
  const virtualDialog = useModal("workspace.friends.add-virtual");
  const virtualEditDialog = useModal("workspace.friends.edit-virtual", {
    clearParamKeys: FRIEND_ID_MODAL_PARAM_KEYS,
  });
  const detailDialog = useModal("workspace.friends.detail", {
    clearParamKeys: FRIEND_ID_MODAL_PARAM_KEYS,
  });
  const removalDialog = useModal("workspace.friends.remove", {
    clearParamKeys: FRIEND_ID_MODAL_PARAM_KEYS,
  });
  const [humanAddError, setHumanAddError] = useState<string | null>(null);
  const [virtualAddError, setVirtualAddError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [copiedHandle, setCopiedHandle] = useState(false);

  const query = useActionQuery<"center.workspace.friends.get", undefined, WorkspaceFriendsPayload>(
    "center.workspace.friends.get",
    undefined,
  );

  const friends = useMemo(
    (): FriendRosterEntry[] =>
      query.data?.friends?.flatMap((row) =>
        row?.id && row.kind && row.displayName && row.avatarColor && row.status
          ? [
              {
                id: row.id,
                kind: row.kind,
                clerkUserId: row.clerkUserId,
                username: row.username,
                displayName: row.displayName,
                avatarColor: row.avatarColor,
                avatarUrl: row.avatarUrl,
                avatarFile: row.avatarFile,
                status: row.status,
                centerRole: row.centerRole,
                model: row.model,
                prompt: row.prompt,
                note: row.note,
              },
            ]
          : [],
      ) ?? [],
    [query.data?.friends],
  );

  const humanFriends = useMemo(
    () => friends.filter((entry) => entry.kind === "human" && entry.status === "friend"),
    [friends],
  );
  const virtualFriends = useMemo(
    () => friends.filter((entry) => entry.kind === "virtual"),
    [friends],
  );
  const incomingRequests = query.data?.requests?.incoming ?? [];
  const outgoingRequests = query.data?.requests?.outgoing ?? [];
  const visibleFriends = useMemo(
    () =>
      friendDisplayMode === "ai"
        ? virtualFriends
        : friendDisplayMode === "human"
          ? [...humanFriends, ...virtualFriends]
          : humanFriends,
    [friendDisplayMode, humanFriends, virtualFriends],
  );
  const revealVirtualIdentity = friendDisplayMode !== "human";

  const canManage = query.data?.viewer?.canManage === true;
  const openFriendId = detailDialog.getParam(FRIEND_ID_MODAL_PARAM);
  const editFriendId = virtualEditDialog.getParam(FRIEND_ID_MODAL_PARAM);
  const removalFriendId = removalDialog.getParam(FRIEND_ID_MODAL_PARAM);
  const openFriend = openFriendId ? friends.find((entry) => entry.id === openFriendId) ?? null : null;
  const editFriend = editFriendId
    ? friends.find((entry) => entry.id === editFriendId && entry.kind === "virtual") ?? null
    : null;
  const confirmRemoval = removalFriendId
    ? friends.find((entry) => entry.id === removalFriendId) ?? null
    : null;
  const activeRemovalFriend = confirmRemoval ?? openFriend;
  const activeRemovalSubjects = useMemo<WorkspaceEntityActionSubject[]>(() => {
    if (!activeRemovalFriend) {
      return [];
    }
    const entity =
      activeRemovalFriend.kind === "virtual"
        ? { entityType: "center.virtualFriend", entityId: activeRemovalFriend.id }
        : { entityType: "center.user", entityId: activeRemovalFriend.clerkUserId ?? "" };
    return [
      {
        entity,
        label: activeRemovalFriend.displayName,
        path: buildWorkspaceFriendsPath(),
        text: [activeRemovalFriend.note, activeRemovalFriend.prompt, activeRemovalFriend.model]
          .map((value) => value?.trim())
          .filter(Boolean)
          .join("\n") || undefined,
        source: "workspace.friends.detail",
      },
    ];
  }, [activeRemovalFriend]);
  const entityRemovalActions = useEntityActions(activeRemovalSubjects, {
    enabled: activeRemovalSubjects.length > 0,
    onActionComplete: () => {
      setDetailError(null);
      removalDialog.close();
      detailDialog.close();
    },
    onActionError: (error) => {
      setDetailError(error instanceof Error ? error.message : String(error));
    },
  });
  const removalEntityAction = useMemo(
    () =>
      entityRemovalActions.actions.find(
        (action) => action.id === "remove_friend" || action.id === "delete_virtual_friend",
      ) ?? null,
    [entityRemovalActions.actions],
  );
  const localStartChatAction = useMemo<WorkspaceEntityActionMenuItem | null>(() => {
    if (!openFriend) {
      return null;
    }
    if (openFriend.kind === "human" && !openFriend.clerkUserId?.trim()) {
      return null;
    }
    return {
      id: openFriend.kind === "virtual" ? "start_virtual_friend_chat" : "start_friend_chat",
      label: "Start chat",
      disabled: actions.isPending,
      onSelect: async () => {
        try {
          const result = (await actions.run({
            action: "center.workspace.collaboration.launchChat",
            opts: openFriend.kind === "human"
              ? {
                  audience: "friend",
                  friendClerkUserId: openFriend.clerkUserId,
                  emptyChat: true,
                }
              : {
                  audience: "ai",
                  model: openFriend.model?.trim() || undefined,
                  assistantProfile: {
                    id: openFriend.id,
                    kind: "virtual",
                    label: openFriend.displayName,
                    prompt: openFriend.prompt?.trim() || undefined,
                    note: openFriend.note?.trim() || undefined,
                    avatarFile: openFriend.avatarFile,
                  },
                  emptyChat: true,
                },
          })) as WorkspaceCollaborationLaunchChatResponse;
          const threadId = result.threadId?.trim();
          if (!threadId) {
            throw new Error("Couldn't open the chat.");
          }
          const params = new URLSearchParams();
          const sid = result.sid?.trim();
          if (sid) {
            params.set("assistantSid", sid);
          }
          const wsPath = result.wsPath?.trim();
          if (wsPath) {
            params.set("assistantWsPath", wsPath);
          }
          if (openFriend.kind === "virtual" && !sid) {
            params.set("assistantAutoStart", "1");
          }
          navigate?.(buildWorkspaceChatsPath(threadId), params.toString() || "");
        } catch (error) {
          setDetailError(error instanceof Error ? error.message : String(error));
        }
      },
    };
  }, [actions, navigate, openFriend]);
  const chatEntityAction = useMemo(
    () =>
      entityRemovalActions.actions.find(
        (action) => action.id === "start_friend_chat" || action.id === "start_virtual_friend_chat",
      ) ?? localStartChatAction,
    [entityRemovalActions.actions, localStartChatAction],
  );
  const isRemovalActionBusy = entityRemovalActions.isPending || entityRemovalActions.isLoading;

  const closeHumanDialog = useCallback(() => {
    humanDialog.close();
    setHumanAddError(null);
  }, [humanDialog.close]);

  const closeVirtualDialog = useCallback(() => {
    virtualDialog.close();
    setVirtualAddError(null);
  }, [virtualDialog.close]);

  useEffect(() => {
    if (openFriendId && !friends.some((entry) => entry.id === openFriendId)) {
      detailDialog.close();
    }
  }, [detailDialog.close, friends, openFriendId]);

  useEffect(() => {
    if (removalFriendId && !friends.some((entry) => entry.id === removalFriendId)) {
      removalDialog.close();
    }
  }, [friends, removalDialog.close, removalFriendId]);

  useEffect(() => {
    if (editFriendId && !friends.some((entry) => entry.id === editFriendId && entry.kind === "virtual")) {
      virtualEditDialog.close();
    }
  }, [editFriendId, friends, virtualEditDialog.close]);

  useEffect(() => {
    setCopiedHandle(false);
    setDetailError(null);
  }, [openFriendId]);

  async function runRosterUpdate(
    intent:
      | { intent: "invite_human"; username: string }
      | { intent: "revoke_human"; clerkUserId: string }
      | { intent: "accept_request"; requestId: string }
      | { intent: "reject_request"; requestId: string }
      | {
          intent: "create_virtual";
          name: string;
          username?: string;
          avatarFileId?: string;
          model?: string;
          prompt?: string;
          note?: string;
        }
      | {
          intent: "update_virtual";
          virtualFriendId: string;
          name: string;
          username?: string;
          avatarFileId?: string;
          model?: string;
          prompt?: string;
          note?: string;
        }
      | { intent: "delete_virtual"; virtualFriendId: string },
    target: "human" | "virtual" | "detail",
  ): Promise<boolean> {
    if (target === "human") {
      setHumanAddError(null);
    } else if (target === "virtual") {
      setVirtualAddError(null);
    } else {
      setDetailError(null);
    }
    try {
      await actions.run({
        action: "center.workspace.friends.update",
        opts: intent,
      });
      removalDialog.close();
      return true;
    } catch (error) {
      const message = workspaceErrorMessage(error, "Unable to update friends.");
      if (target === "human") {
        setHumanAddError(message);
      } else if (target === "virtual") {
        setVirtualAddError(message);
      } else {
        setDetailError(message);
      }
      return false;
    }
  }

  async function onInviteHuman(username: string): Promise<boolean> {
    if (!username) {
      setHumanAddError("Enter the username of the friend you want to add.");
      return false;
    }
    return runRosterUpdate({ intent: "invite_human", username }, "human");
  }

  function onAcceptRequest(request: WorkspaceFriendRequest) {
    void runRosterUpdate({ intent: "accept_request", requestId: request.id }, "detail");
  }

  function onRejectRequest(request: WorkspaceFriendRequest) {
    void runRosterUpdate({ intent: "reject_request", requestId: request.id }, "detail");
  }

  async function onCreateVirtual(draft: VirtualFriendDraft): Promise<boolean> {
    const username = draft.username.trim().replace(/^@+/, "");
    if (!username) {
      setVirtualAddError("Enter a username for the virtual friend.");
      return false;
    }
    return runRosterUpdate(
      {
        intent: "create_virtual",
        name: username,
        username,
        avatarFileId: draft.avatarFileId.trim() || undefined,
        model: draft.model.trim() || undefined,
        prompt: draft.prompt.trim() || undefined,
      },
      "virtual",
    );
  }

  async function onEditVirtual(entry: FriendRosterEntry, draft: VirtualFriendDraft): Promise<boolean> {
    const username = draft.username.trim().replace(/^@+/, "");
    if (!username) {
      setDetailError("Enter a username for the friend.");
      return false;
    }
    return runRosterUpdate(
      {
        intent: "update_virtual",
        virtualFriendId: entry.id,
        name: username,
        username,
        avatarFileId: draft.avatarFileId.trim() || undefined,
        model: draft.model.trim() || undefined,
        prompt: draft.prompt.trim() || undefined,
      },
      "detail",
    );
  }

  async function onUploadVirtualAvatar(file: File): Promise<WorkspaceAvatarFile> {
    const contentType = file.type || "application/octet-stream";
    const prep = (await actions.run({
      action: "center.workspace.files.prepareUpload",
      opts: {
        fileName: virtualAvatarUploadName(file),
        size: file.size,
        contentType,
      },
    })) as WorkspaceEncryptedFileUploadPreparation;
    const upload = await prepareWorkspaceEncryptedUpload({
      blob: file,
      preparation: prep,
    });
    await putWorkspaceUpload(prep.uploadUrl, upload.body, upload.contentType);
    await actions.run({
      action: "center.workspace.files.completeUpload",
      opts: upload.encryption
        ? { fileId: prep.fileId, encryption: upload.encryption }
        : { fileId: prep.fileId },
    });
    return {
      id: prep.fileId,
      fileName: prep.fileName,
      contentType: prep.contentType,
      size: prep.size,
    };
  }

  async function onCopyHandle() {
    if (!openFriend?.username) {
      return;
    }
    const copied = await copyText(`@${openFriend.username}`);
    if (copied) {
      setCopiedHandle(true);
      window.setTimeout(() => setCopiedHandle(false), 1400);
    }
  }

  useWorkspaceModalRenderer(
    "workspace.friends.add-human",
    useCallback(
      () => (
        <AddHumanFriendDialog
          open={humanDialog.isOpen}
          canManage={canManage}
          isBusy={actions.isPending}
          errorMessage={humanAddError}
          onClose={closeHumanDialog}
          onSubmit={onInviteHuman}
        />
      ),
      [actions.isPending, canManage, closeHumanDialog, humanAddError, humanDialog.isOpen, onInviteHuman],
    ),
  );

  useWorkspaceModalRenderer(
    "workspace.friends.add-virtual",
    useCallback(
      () => (
        <AddVirtualFriendDialog
          open={virtualDialog.isOpen}
          canManage={canManage}
          isBusy={actions.isPending}
          errorMessage={virtualAddError}
          onClose={closeVirtualDialog}
          onAvatarUpload={onUploadVirtualAvatar}
          onSubmit={onCreateVirtual}
        />
      ),
      [
        actions.isPending,
        canManage,
        closeVirtualDialog,
        onCreateVirtual,
        onUploadVirtualAvatar,
        virtualAddError,
        virtualDialog.isOpen,
      ],
    ),
  );

  useWorkspaceModalRenderer(
    "workspace.friends.detail",
    useCallback(
      () => (
        <FriendDetailDialog
          entry={openFriend}
          canManage={canManage}
          isBusy={actions.isPending || isRemovalActionBusy}
          copiedHandle={copiedHandle}
          errorMessage={detailError}
          revealVirtualIdentity={revealVirtualIdentity}
          chatAction={chatEntityAction}
          removalAction={removalEntityAction}
          onClose={detailDialog.close}
          onCopyHandle={onCopyHandle}
          onRequestEdit={() => {
            if (openFriend?.kind === "virtual") {
              virtualEditDialog.open({ [FRIEND_ID_MODAL_PARAM]: openFriend.id });
            }
          }}
          onRequestRemoval={() => {
            if (openFriend) {
              removalDialog.open({ [FRIEND_ID_MODAL_PARAM]: openFriend.id });
            }
          }}
        />
      ),
      [
        actions.isPending,
        canManage,
        copiedHandle,
        detailDialog.close,
        detailError,
        chatEntityAction,
        isRemovalActionBusy,
        removalEntityAction,
        onCopyHandle,
        openFriend,
        revealVirtualIdentity,
        removalDialog.open,
        virtualEditDialog.open,
      ],
    ),
  );

  useWorkspaceModalRenderer(
    "workspace.friends.edit-virtual",
    useCallback(
      () => (
        <EditVirtualFriendDialog
          entry={editFriend}
          canManage={canManage}
          isBusy={actions.isPending}
          errorMessage={detailError}
          onClose={virtualEditDialog.close}
          onAvatarUpload={onUploadVirtualAvatar}
          onSubmit={onEditVirtual}
        />
      ),
      [
        actions.isPending,
        canManage,
        detailError,
        editFriend,
        onEditVirtual,
        onUploadVirtualAvatar,
        virtualEditDialog.close,
      ],
    ),
  );

  useWorkspaceModalRenderer(
    "workspace.friends.remove",
    useCallback(
      () => (
        <ConfirmRemovalDialog
          entry={confirmRemoval}
          action={removalEntityAction}
          isBusy={actions.isPending || isRemovalActionBusy}
          onCancel={removalDialog.close}
          onConfirm={() => {
            if (!confirmRemoval || !removalEntityAction) {
              return;
            }
            void removalEntityAction.onSelect();
          }}
        />
      ),
      [actions.isPending, confirmRemoval, isRemovalActionBusy, removalDialog.close, removalEntityAction],
    ),
  );

  if (query.isPending && !query.data) {
    return <WorkspaceInlineLoading label="Loading friends" />;
  }

  if (query.error) {
    return (
      <WorkspaceErrorToast
        actionName="workspace.friends"
        message={query.error instanceof Error ? query.error.message : "Unable to load friends."}
      />
    );
  }

  return (
    <>
      <WorkspaceCenteredLayout
        maxWidth="44rem"
        style={{
          flex: "1 1 0%",
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
          justifyContent: "flex-start",
          alignSelf: "stretch",
          width: "100%",
          padding: `1.5rem ${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE}`,
        }}
      >
        <div style={sectionsContainerStyle}>
          <FriendRequestsPanel
            incoming={incomingRequests}
            outgoing={outgoingRequests}
            isBusy={actions.isPending}
            errorMessage={detailError}
            onAccept={onAcceptRequest}
            onReject={onRejectRequest}
          />
          <FriendSection
            title="Friends"
            friends={visibleFriends}
            emptyLabel={
              canManage
                ? friendDisplayMode === "ai"
                  ? "No AI friends yet. Create one to help you with tasks."
                  : "It's just you right now. Add a friend to collaborate with."
                : "It's just you right now."
            }
            canManage={canManage}
            addTitle={friendDisplayMode === "ai" ? "Add friend" : "Add friend"}
            onAdd={() => {
              if (friendDisplayMode === "ai") {
                setVirtualAddError(null);
                virtualDialog.open();
              } else {
                setHumanAddError(null);
                humanDialog.open();
              }
            }}
            onOpen={(entry) => detailDialog.open({ [FRIEND_ID_MODAL_PARAM]: entry.id })}
            revealVirtualIdentity={revealVirtualIdentity}
            emptyStateVariant="sectionSquare"
            emptyIcon={
              friendDisplayMode === "ai" ? (
                <FiStar size={22} aria-hidden />
              ) : (
                <FiUsers size={22} aria-hidden />
              )
            }
          />

          {friendDisplayMode === "hybrid" ? (
            <FriendSection
              title="Virtual friends"
              friends={virtualFriends}
              emptyLabel={
                canManage
                  ? "No virtual friends yet. Create one to help you with tasks."
                  : "No virtual friends yet."
              }
              canManage={canManage}
              addTitle="Add virtual friend"
              onAdd={() => {
                setVirtualAddError(null);
                virtualDialog.open();
              }}
              onOpen={(entry) => detailDialog.open({ [FRIEND_ID_MODAL_PARAM]: entry.id })}
              emptyStateVariant="sectionSquare"
              emptyIcon={<FiStar size={22} aria-hidden />}
            />
          ) : null}
        </div>
      </WorkspaceCenteredLayout>
    </>
  );
}
