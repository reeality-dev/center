import { useMemo, useState } from "react";
import {
  FiCpu,
  FiFilter,
  FiInfo,
  FiLayers,
  FiMessageSquare,
  FiPlus,
  FiSearch,
} from "react-icons/fi";
import { VscCode } from "react-icons/vsc";

import { WorkspaceFormField, WorkspaceTextarea } from "@/core/components/FormField.js";

import { WorkspaceTabButtonGroupStyle } from "@center/center/ui";

import { CenterUIContext } from "../workspace/CenterUIContext.js";
import {
  ConversationMessage,
  WorkspaceChatEvent,
} from "../workspace/CenterWorkspaceAgents.js";
import {
  RequestDetail,
  RequestListRow,
  type WorkspaceRequest,
} from "../workspace/CenterWorkspaceRequests.js";
import { WorkspaceAllowedViewersPanel } from "../workspace/CenterWorkspaceSettingsDialog.js";
import {
  WorkspaceChatHandoffFormView,
  WorkspaceHandoffSelectionPackage,
} from "../workspace/WorkspaceCollaborationLaunchButton.js";
import {
  WorkspaceEncryptionSetupGate,
  type WorkspaceEncryptionGateState,
} from "../workspace/WorkspaceEncryptionSetupGate.js";
import {
  type FriendRosterEntry,
} from "../workspace/WorkspaceFriendRosterSection.js";
import { WorkspaceFormDialog } from "../workspace/WorkspaceFormDialog.js";
import { WorkspaceListDetailView } from "../workspace/WorkspaceListDetailView.js";
import { WorkspaceButton } from "../workspace/WorkspaceButton.js";
import {
  ContentContext,
  ContentContextItem,
  ContentHeader,
  ContentInnerContent,
  ContentView,
  CenterSelect,
  DocumentColumnHost,
  DocumentInspectorColumnSection,
  DocumentView,
  DocumentsInspectorDockedChrome,
  DocumentsInspectorUtilityStack,
  ListItemCtxChip,
  WORKSPACE_GRID_COLUMN_RAIL_WIDTH_PX,
  WorkspaceColumnEmptyState,
  WorkspaceColumnHeader,
  WorkspaceColumnContextRows,
  WorkspaceColumnTabHeader,
  WorkspaceColumnView,
  WorkspaceGridColumn,
  WorkspaceInspectorLabel,
  WorkspaceInspectorSection,
  WorkspaceInspectorSectionContent,
  WorkspaceListItem,
  WorkspaceListLoadingState,
  WorkspaceListRow,
  WorkspaceListEmptyState,
  WorkspaceListSectionHeader,
  WorkspaceListSectionHeaderBlock,
  WorkspaceListView,
} from "../workspace/WorkspaceUiPrimitives.js";

export {
  ContentContext,
  ContentContextItem,
  ContentHeader,
  ContentInnerContent,
  ContentView,
  DocumentColumnHost,
  DocumentInspectorColumnSection,
  DocumentView,
  DocumentsInspectorDockedChrome,
  DocumentsInspectorUtilityStack,
  WORKSPACE_GRID_COLUMN_RAIL_WIDTH_PX,
  WorkspaceColumnEmptyState,
  WorkspaceColumnHeader,
  WorkspaceColumnContextRows,
  WorkspaceColumnTabHeader,
  WorkspaceColumnView,
  WorkspaceGridColumn,
  WorkspaceInspectorLabel,
  WorkspaceInspectorSection,
  WorkspaceInspectorSectionContent,
  WorkspaceListItem,
  WorkspaceListLoadingState,
  WorkspaceListRow,
  WorkspaceListEmptyState,
  WorkspaceListSectionHeader,
  WorkspaceListSectionHeaderBlock,
  WorkspaceListView,
} from "../workspace/WorkspaceUiPrimitives.js";

type PreviewListItem = {
  id: string;
  title: string;
  token: string;
  commentCount: number;
};

const PREVIEW_LIST_ITEMS: PreviewListItem[] = [
  { id: "briefing", title: "Morning brief", token: "Today", commentCount: 3 },
  { id: "handoff", title: "Design handoff", token: "Ready", commentCount: 1 },
  { id: "review", title: "Workspace review", token: "Queued", commentCount: 2 },
];

const PREVIEW_SELECTION_ITEMS = [
  {
    key: "document:launch-checklist",
    entityType: "document",
    entityId: "launch-checklist",
    label: "Launch checklist",
  },
  {
    key: "document:quarterly-plan",
    entityType: "document",
    entityId: "quarterly-plan",
    label: "Quarterly plan",
  },
  {
    key: "file:kickoff-notes",
    entityType: "file",
    entityId: "kickoff-notes",
    label: "kickoff-notes.pdf",
  },
] as const;

const PREVIEW_HUMAN_RECIPIENTS = [
  {
    id: "human:avery",
    kind: "human" as const,
    label: "Avery Stone",
    caption: "@avery",
    color: "var(--workspace-accent-purple)",
    clerkUserId: "clerk_avery",
    username: "avery",
  },
  {
    id: "human:jordan",
    kind: "human" as const,
    label: "Jordan Reed",
    caption: "Friend",
    color: "var(--workspace-accent-yellow)",
    clerkUserId: "clerk_jordan",
    username: "jordan",
  },
] as const;

const PREVIEW_VIRTUAL_RECIPIENTS = [
  {
    id: "virtual:research-helper",
    kind: "virtual" as const,
    label: "Research Helper",
    caption: "Virtual friend",
    color: "var(--workspace-accent-cyan)",
    virtualFriendId: "virtual_research_helper",
    model: "openai/gpt-5.4-mini",
    note: "Finds relevant context before drafting.",
  },
] as const;

const PREVIEW_MODEL_RECIPIENTS = [
  {
    id: "model:openai/gpt-5.4",
    kind: "model" as const,
    label: "GPT-5.4",
    caption: "Default model",
    color: "var(--workspace-accent-green)",
    model: "openai/gpt-5.4",
    icon: <FiCpu size={15} aria-hidden />,
  },
  {
    id: "model:openrouter/openai/gpt-5.1-codex",
    kind: "model" as const,
    label: "Codex",
    caption: "Coding helper",
    color: "var(--workspace-accent-purple)",
    model: "openrouter/openai/gpt-5.1-codex",
    icon: <VscCode size={15} aria-hidden />,
  },
] as const;

const PREVIEW_CONVERSATION_PARTICIPANTS = [
  { id: "viewer", kind: "human" as const, label: "You", clerkUserId: "user_viewer" },
  { id: "helper", kind: "ai" as const, label: "Center" },
];

const PREVIEW_ALLOWED_VIEWERS = [
  {
    subjectId: "owner",
    displayName: "Andrew",
    isOwner: true,
    publicKeys: [{ wrappingKeyId: "key_owner", createdAt: Date.now() }],
  },
  {
    subjectId: "viewer_mia",
    displayName: "Mia",
    isOwner: false,
    publicKeys: [{ wrappingKeyId: "key_mia", createdAt: Date.now() }],
  },
  {
    subjectId: "viewer_jordan",
    displayName: "Jordan",
    isOwner: false,
    publicKeys: [],
  },
];

const PREVIEW_FRIENDS: FriendRosterEntry[] = [
  {
    id: "friend-avery",
    kind: "human",
    clerkUserId: "clerk_avery",
    username: "avery",
    displayName: "Avery Stone",
    avatarColor: "var(--workspace-accent-purple)",
    status: "friend",
  },
  {
    id: "friend-jordan",
    kind: "human",
    clerkUserId: "clerk_jordan",
    username: "jordan",
    displayName: "Jordan Reed",
    avatarColor: "var(--workspace-accent-yellow)",
    status: "friend",
  },
];

const PREVIEW_VIRTUAL_FRIENDS: FriendRosterEntry[] = [
  {
    id: "virtual-research-helper",
    kind: "virtual",
    displayName: "Research Helper",
    avatarColor: "var(--workspace-accent-cyan)",
    status: "virtual_friend",
    model: "openai/gpt-5.4-mini",
    note: "Finds context before drafting.",
  },
  {
    id: "virtual-editor",
    kind: "virtual",
    displayName: "Editorial Pass",
    avatarColor: "var(--workspace-accent-green)",
    status: "virtual_friend",
    model: "openai/gpt-5.4",
    note: "Tightens wording and structure.",
  },
];

const PREVIEW_REQUESTS: WorkspaceRequest[] = [
  {
    id: "request-open",
    workspaceId: "workspace-preview",
    content: "Tighten the launch checklist and flag anything risky.",
    audience: "everyone",
    status: "open",
    requesterClerkUserId: "owner",
    selection: [...PREVIEW_SELECTION_ITEMS],
    createdAt: "2026-06-11T08:00:00.000Z",
    updatedAt: "2026-06-11T08:00:00.000Z",
  },
  {
    id: "request-claimed",
    workspaceId: "workspace-preview",
    content: "Proofread the onboarding copy and send back a clean safe copy.",
    audience: "friend",
    status: "claimed",
    requesterClerkUserId: "owner",
    claimedByClerkUserId: "user_viewer",
    selection: [...PREVIEW_SELECTION_ITEMS],
    createdAt: "2026-06-11T07:40:00.000Z",
    updatedAt: "2026-06-11T07:55:00.000Z",
  },
  {
    id: "request-completed",
    workspaceId: "workspace-preview",
    content: "Summarize the customer notes for tomorrow's review.",
    audience: "everyone",
    status: "completed",
    requesterClerkUserId: "owner",
    claimedByClerkUserId: "clerk_avery",
    selection: PREVIEW_SELECTION_ITEMS.slice(0, 2),
    createdAt: "2026-06-10T17:30:00.000Z",
    updatedAt: "2026-06-10T18:10:00.000Z",
  },
];

type PreviewChatItem = {
  id: string;
  title: string;
  token: string;
  preview: string;
  unreadCount?: number;
};

const PREVIEW_CHAT_ITEMS: PreviewChatItem[] = [
  {
    id: "chat-avery",
    title: "Avery Stone",
    token: "Now",
    preview: "Proofread the onboarding copy and send back a clean safe copy.",
  },
  {
    id: "chat-research-helper",
    title: "Research Helper",
    token: "10m",
    preview: "I found three useful launch references and a clearer structure for the brief.",
    unreadCount: 1,
  },
  {
    id: "chat-jordan",
    title: "Jordan Reed",
    token: "Yesterday",
    preview: "Can you check the request queue before tomorrow's review?",
  },
];

const AGENT_CHAT_TRANSCRIPT_BACKGROUND =
  "linear-gradient(178deg, rgba(0, 0, 0, 0.26) 0%, rgba(0, 0, 0, 0.08) 42%, rgba(0, 0, 0, 0.24) 100%), linear-gradient(175deg, color-mix(in oklab, var(--workspace-bg) 68%, black) 0%, color-mix(in oklab, var(--workspace-bg-wash) 62%, black) 52%, color-mix(in oklab, var(--workspace-bg) 66%, black) 100%)";

const noopAsync = async (..._args: unknown[]) => undefined;
const noopSync = () => undefined;

function previewGateState(
  overrides: Partial<WorkspaceEncryptionGateState>,
): WorkspaceEncryptionGateState {
  return {
    blocksPage: true,
    status: "checking",
    title: "Checking workspace setup",
    detail: "",
    busyLabel: "Checking workspace encryption",
    canSetUpBrowser: false,
    canUnlockWithDeviceKey: false,
    canUnlockWithRecoveryPhrase: false,
    isBusy: false,
    error: null,
    pendingRecoveryPhrase: null,
    refresh: noopAsync,
    setUpBrowser: noopAsync,
    unlockWithDeviceKey: noopAsync,
    unlockWithRecoveryPhrase: noopAsync,
    acknowledgeRecoveryPhrase: noopSync,
    ...overrides,
  };
}

function previewListAccessory(count: number) {
  return (
    <ListItemCtxChip
      icon={<FiMessageSquare size={11} />}
      count={count}
      label="comment"
    />
  );
}

function renderPreviewListRow(item: PreviewListItem) {
  return (
    <WorkspaceListRow
      title={item.title}
      titleText={item.title}
      token={item.token}
      tokenTitle={item.token}
      accessory={previewListAccessory(item.commentCount)}
    />
  );
}

export function WorkspaceColumnHeaderPreview() {
  return (
    <WorkspaceColumnView grow padding="none" scroll="hidden">
      <WorkspaceColumnHeader
        title="Documents"
        leading={<FiLayers size={14} />}
        actions={
          <>
            <WorkspaceButton type="button" appearance="chrome" size="sm" icon={<FiFilter size={13} />}>
              Filter
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="primary" size="sm" icon={<FiPlus size={13} />}>
              New
            </WorkspaceButton>
          </>
        }
      />
      <div
        style={{
          padding: "0.9rem var(--workspace-column-content-x-inset)",
          color: "var(--workspace-text-muted)",
          fontSize: "0.8rem",
          lineHeight: 1.5,
        }}
      >
        Fixed-height column headers, muted leading icons, and route-level actions all route
        through the same workspace chrome.
      </div>
    </WorkspaceColumnView>
  );
}

export function WorkspaceEncryptionSetupPreview() {
  return (
    <WorkspaceEncryptionSetupGate
      gate={previewGateState({
        status: "needs_browser_passkey",
        title: "Set up this workspace",
        detail:
          "Center keeps this workspace private with a key that gets shared amongst any friends you add to this workspace. This browser needs its own passkey before it can open the workspace here. Set that up below.",
        busyLabel: "Waiting for device key setup",
        canSetUpBrowser: true,
      })}
    />
  );
}

export function WorkspaceEncryptionOpenExistingPreview() {
  return (
    <WorkspaceEncryptionSetupGate
      gate={previewGateState({
        status: "needs_browser_passkey",
        title: "Open this workspace",
        detail:
          "Center keeps workspaces private with a shared workspace key for friends added to this workspace. This workspace was already set up by another user, but this browser needs its own passkey to gain access to that shared key. Please set that up below.",
        busyLabel: "Waiting for device key setup",
        canSetUpBrowser: true,
      })}
    />
  );
}

export function WorkspaceEncryptionRecoveryPhrasePreview() {
  return (
    <WorkspaceEncryptionSetupGate
      gate={previewGateState({
        status: "confirm_recovery_phrase",
        title: "Write down your recovery phrase",
        detail:
          "This phrase is the fallback if every device key is gone. Write it down now and store it offline. Center will not show it again.",
        busyLabel: "Waiting for recovery phrase confirmation",
        pendingRecoveryPhrase:
          "ember harbor velvet orchard signal marble lemon copper lantern meadow silver canyon",
      })}
    />
  );
}

export function WorkspaceEncryptionUnlockPreview() {
  return (
    <WorkspaceEncryptionSetupGate
      gate={previewGateState({
        status: "needs_unlock",
        title: "Unlock this workspace",
        detail: "Use this browser's passkey to open the workspace here.",
        busyLabel: "Unlocking workspace",
        canUnlockWithDeviceKey: true,
        canUnlockWithRecoveryPhrase: true,
      })}
    />
  );
}

export function WorkspaceEncryptionRecoveryUnlockPreview() {
  return (
    <WorkspaceEncryptionSetupGate
      gate={previewGateState({
        status: "needs_recovery_phrase",
        title: "Unlock with recovery phrase",
        detail: "Enter the recovery phrase to open the workspace here.",
        busyLabel: "Unlocking workspace",
        canUnlockWithRecoveryPhrase: true,
      })}
    />
  );
}

export function WorkspaceAllowedViewersPreview() {
  return (
    <WorkspaceColumnView grow padding="none" scroll="hidden">
      <div
        style={{
          padding: "0.9rem var(--workspace-column-content-x-inset)",
          display: "grid",
          gap: "0.75rem",
        }}
      >
        <WorkspaceAllowedViewersPanel viewers={PREVIEW_ALLOWED_VIEWERS} />
      </div>
    </WorkspaceColumnView>
  );
}

export function WorkspaceHomeQuickNotePreview() {
  return (
    <CenterUIContext pane="gold-pane">
      <div
        style={{
          minHeight: "100%",
          padding: "1.15rem",
          boxSizing: "border-box",
          display: "grid",
          gap: "0.9rem",
          background:
            "linear-gradient(180deg, color-mix(in srgb, var(--center-brand-gold-soft) 22%, var(--workspace-bg-wash)), color-mix(in srgb, var(--workspace-bg) 96%, black))",
        }}
      >
        <div
          style={{
            display: "grid",
            gap: "0.18rem",
          }}
        >
          <strong style={{ color: "var(--workspace-text)", fontSize: "0.92rem", fontWeight: 600 }}>
            Quick note
          </strong>
          <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.74rem" }}>Saved</span>
        </div>
        <div
          style={{
            minHeight: "22rem",
            borderRadius: "1.1rem",
            border: "1px solid color-mix(in srgb, var(--center-brand-gold) 26%, var(--workspace-border-strong))",
            background:
              "linear-gradient(180deg, color-mix(in srgb, var(--center-brand-gold-soft) 18%, var(--workspace-panel-soft)), color-mix(in srgb, var(--workspace-panel) 96%, black))",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
            padding: "1rem 1.05rem",
            display: "grid",
            alignContent: "start",
            gap: "0.8rem",
          }}
        >
          <p
            style={{
              margin: 0,
              color: "var(--workspace-text-soft)",
              fontSize: "0.9rem",
              lineHeight: 1.6,
            }}
          >
            Capture an idea, a checklist, or rough notes here. When it turns into something you
            want to keep, file it into Documents.
          </p>
          <div
            style={{
              display: "grid",
              gap: "0.55rem",
              color: "var(--workspace-text)",
              fontSize: "0.95rem",
              lineHeight: 1.65,
            }}
          >
            <p style={{ margin: 0, fontWeight: 600 }}>Launch checklist</p>
            <p style={{ margin: 0 }}>- Confirm workspace access for the reviewer</p>
            <p style={{ margin: 0 }}>- Tighten the opening summary</p>
            <p style={{ margin: 0 }}>- Ask Avery for a final copy edit</p>
          </div>
          <p
            style={{
              margin: 0,
              color: "var(--workspace-text-muted)",
              fontSize: "0.74rem",
              lineHeight: 1.5,
            }}
          >
            Use Cmd+Enter or Cmd/Ctrl+S to file the note into Documents.
          </p>
        </div>
      </div>
    </CenterUIContext>
  );
}

export function WorkspaceFriendsOverviewPreview() {
  return (
    <CenterUIContext pane="purple-pane">
      <div
        style={{
          minHeight: "100%",
          padding: "1.15rem",
          boxSizing: "border-box",
          display: "grid",
          gap: "1rem",
          alignContent: "start",
        }}
      >
        <section style={{ display: "grid", gap: "0.55rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.6rem" }}>
            <h2 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 600, color: "var(--workspace-text)" }}>
              Requests
            </h2>
          </div>
          <div style={{ display: "grid", gap: "0.45rem" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.7rem",
                padding: "0.9rem 1rem",
                borderRadius: "0.95rem",
                border: "1px solid rgba(148, 163, 184, 0.18)",
                background: "rgba(15, 17, 21, 0.9)",
              }}
            >
              <div style={{ display: "grid", gap: "0.15rem", minWidth: 0 }}>
                <span style={{ fontSize: "0.88rem", fontWeight: 650, color: "var(--workspace-text)" }}>
                  Avery Stone
                </span>
                <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.74rem" }}>
                  Brand launch workspace
                </span>
              </div>
              <div style={{ display: "flex", gap: "0.35rem" }}>
                <WorkspaceButton type="button" appearance="secondaryOutline" size="sm">
                  Reject
                </WorkspaceButton>
                <WorkspaceButton type="button" appearance="primary" size="sm">
                  Accept
                </WorkspaceButton>
              </div>
            </div>
            <div
              style={{
                display: "grid",
                gap: "0.2rem",
                padding: "0.9rem 1rem",
                borderRadius: "0.95rem",
                border: "1px solid rgba(148, 163, 184, 0.14)",
                background: "rgba(15, 17, 21, 0.82)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
                <span style={{ fontSize: "0.88rem", fontWeight: 650, color: "var(--workspace-text)" }}>
                  Jordan Reed
                </span>
                <span
                  style={{
                    fontSize: "0.68rem",
                    fontWeight: 650,
                    letterSpacing: "0.05em",
                    textTransform: "uppercase",
                    color: "var(--workspace-text-muted)",
                  }}
                >
                  Pending
                </span>
              </div>
              <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.74rem" }}>
                Product review workspace
              </span>
            </div>
          </div>
        </section>
        <section style={{ display: "grid", gap: "0.55rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.6rem" }}>
            <h2 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 600, color: "var(--workspace-text)" }}>
              Friends
            </h2>
            <WorkspaceButton type="button" appearance="secondaryOutline" size="sm">
              Add friend
            </WorkspaceButton>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: "0.55rem",
            }}
          >
            {PREVIEW_FRIENDS.map((friend) => (
              <div
                key={friend.id}
                style={{
                  display: "grid",
                  gap: "0.42rem",
                  padding: "0.9rem",
                  borderRadius: "1rem",
                  border: "1px solid rgba(148, 163, 184, 0.16)",
                  background: "rgba(15, 17, 21, 0.9)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                  <div
                    style={{
                      width: "2.15rem",
                      height: "2.15rem",
                      borderRadius: "999px",
                      background: friend.avatarColor,
                      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.16)",
                    }}
                  />
                  <div style={{ display: "grid", gap: "0.1rem", minWidth: 0 }}>
                    <span style={{ color: "var(--workspace-text)", fontSize: "0.86rem", fontWeight: 650 }}>
                      {friend.displayName}
                    </span>
                    <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.72rem" }}>
                      {friend.username ? `@${friend.username}` : "Friend"}
                    </span>
                  </div>
                </div>
                <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.72rem", lineHeight: 1.45 }}>
                  Trusted collaborator with direct workspace chat access.
                </span>
              </div>
            ))}
          </div>
        </section>
        <section style={{ display: "grid", gap: "0.55rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.6rem" }}>
            <h2 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 600, color: "var(--workspace-text)" }}>
              Virtual friends
            </h2>
            <WorkspaceButton type="button" appearance="secondaryOutline" size="sm">
              Add virtual friend
            </WorkspaceButton>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: "0.55rem",
            }}
          >
            {PREVIEW_VIRTUAL_FRIENDS.map((friend) => (
              <div
                key={friend.id}
                style={{
                  display: "grid",
                  gap: "0.42rem",
                  padding: "0.9rem",
                  borderRadius: "1rem",
                  border: "1px solid rgba(148, 163, 184, 0.16)",
                  background:
                    "linear-gradient(180deg, rgba(20, 24, 34, 0.96), rgba(15, 17, 21, 0.9))",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                  <div
                    style={{
                      width: "2.15rem",
                      height: "2.15rem",
                      borderRadius: "999px",
                      background: friend.avatarColor,
                      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.16)",
                    }}
                  />
                  <div style={{ display: "grid", gap: "0.1rem", minWidth: 0 }}>
                    <span style={{ color: "var(--workspace-text)", fontSize: "0.86rem", fontWeight: 650 }}>
                      {friend.displayName}
                    </span>
                    <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.72rem" }}>
                      {friend.model ?? "Virtual friend"}
                    </span>
                  </div>
                </div>
                <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.72rem", lineHeight: 1.45 }}>
                  {friend.note}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </CenterUIContext>
  );
}

export function WorkspaceDocumentsOverviewPreview() {
  return (
    <CenterUIContext pane="purple-pane">
      <div
        style={{
          minHeight: "100%",
          padding: "0.95rem",
          boxSizing: "border-box",
          display: "grid",
          gap: "0.75rem",
          background:
            "linear-gradient(180deg, rgba(18, 19, 24, 0.98), rgba(10, 11, 15, 0.98))",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.7rem" }}>
          <div style={{ display: "grid", gap: "0.12rem" }}>
            <strong style={{ color: "var(--workspace-text)", fontSize: "0.95rem", fontWeight: 650 }}>
              Documents
            </strong>
            <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.72rem" }}>
              Durable notes, drafts, and returned work
            </span>
          </div>
          <WorkspaceButton type="button" appearance="primary" size="sm">
            New document
          </WorkspaceButton>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "11rem minmax(0, 1fr) 10rem",
            gap: "0.65rem",
            minHeight: "20rem",
          }}
        >
          <div
            style={{
              display: "grid",
              gap: "0.45rem",
              padding: "0.6rem",
              borderRadius: "1rem",
              border: "1px solid rgba(148, 163, 184, 0.14)",
              background: "rgba(15, 17, 21, 0.88)",
              alignContent: "start",
            }}
          >
            {[
              { title: "Launch checklist", token: "Today", selected: true },
              { title: "Quarterly plan", token: "Review" },
              { title: "Brand notes", token: "Draft" },
            ].map((item) => (
              <div
                key={item.title}
                style={{
                  display: "grid",
                  gap: "0.12rem",
                  padding: "0.62rem 0.72rem",
                  borderRadius: "0.82rem",
                  border: item.selected
                    ? "1px solid rgba(199, 125, 255, 0.34)"
                    : "1px solid rgba(148, 163, 184, 0.1)",
                  background: item.selected
                    ? "linear-gradient(180deg, rgba(78, 34, 103, 0.34), rgba(20, 18, 28, 0.96))"
                    : "rgba(16, 18, 24, 0.82)",
                }}
              >
                <span style={{ color: "var(--workspace-text)", fontSize: "0.8rem", fontWeight: 620 }}>
                  {item.title}
                </span>
                <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.68rem" }}>
                  {item.token}
                </span>
              </div>
            ))}
          </div>
          <div
            style={{
              display: "grid",
              gap: "0.65rem",
              padding: "0.9rem 0.95rem",
              borderRadius: "1rem",
              border: "1px solid rgba(148, 163, 184, 0.14)",
              background: "rgba(15, 17, 21, 0.92)",
              alignContent: "start",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.6rem" }}>
              <div style={{ display: "grid", gap: "0.12rem" }}>
                <strong style={{ color: "var(--workspace-text)", fontSize: "0.9rem", fontWeight: 650 }}>
                  Launch checklist
                </strong>
                <span style={{ color: "var(--workspace-text-muted)", fontSize: "0.7rem" }}>
                  Edited 2 minutes ago
                </span>
              </div>
              <WorkspaceButton type="button" appearance="chrome" size="sm">
                Share
              </WorkspaceButton>
            </div>
            <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
              <span
                style={{
                  padding: "0.22rem 0.48rem",
                  borderRadius: "999px",
                  border: "1px solid rgba(34, 211, 238, 0.28)",
                  color: "var(--workspace-text-soft)",
                  fontSize: "0.68rem",
                }}
              >
                Strategy
              </span>
              <span
                style={{
                  padding: "0.22rem 0.48rem",
                  borderRadius: "999px",
                  border: "1px solid rgba(245, 208, 97, 0.26)",
                  color: "var(--workspace-text-soft)",
                  fontSize: "0.68rem",
                }}
              >
                Ready to share
              </span>
            </div>
            <div style={{ display: "grid", gap: "0.5rem", color: "var(--workspace-text-soft)", fontSize: "0.8rem", lineHeight: 1.6 }}>
              <p style={{ margin: 0 }}>
                Confirm access for the reviewer, tighten the opening summary, and attach the final
                comparison notes before sharing this draft.
              </p>
              <p style={{ margin: 0 }}>
                Keep the working copy here. Returned edits come back as a separate safe copy until
                you merge them.
              </p>
            </div>
          </div>
          <div
            style={{
              display: "grid",
              gap: "0.55rem",
              padding: "0.85rem",
              borderRadius: "1rem",
              border: "1px solid rgba(148, 163, 184, 0.14)",
              background: "rgba(14, 16, 22, 0.9)",
              alignContent: "start",
            }}
          >
            <strong style={{ color: "var(--workspace-text)", fontSize: "0.78rem", fontWeight: 650 }}>
              Details
            </strong>
            <div style={{ display: "grid", gap: "0.4rem", color: "var(--workspace-text-muted)", fontSize: "0.7rem" }}>
              <span>Owner: Maya</span>
              <span>2 linked files</span>
              <span>1 safe copy waiting</span>
              <span>Last shared today</span>
            </div>
          </div>
        </div>
      </div>
    </CenterUIContext>
  );
}

export function WorkspaceHandoffDialogPreview() {
  const [accessMode, setAccessMode] = useState<"selection" | "workspace">("selection");
  const [selectedRecipientId, setSelectedRecipientId] = useState(
    PREVIEW_HUMAN_RECIPIENTS[0]?.id ?? PREVIEW_MODEL_RECIPIENTS[0]?.id ?? "",
  );
  const [note, setNote] = useState(
    "Please tighten the launch checklist, flag missing approvals, and send back a clean safe copy.",
  );
  return (
    <WorkspaceFormDialog
      open
      onClose={noopSync}
      title="Handoff"
      panelStyle={{ maxWidth: "44rem", gap: "1rem" }}
      formStyle={{ gap: "1.05rem" }}
      submitLabel="Start chat"
      submitAppearance="primary"
    >
      <WorkspaceChatHandoffFormView
        layout="dialog"
        humanRecipients={[...PREVIEW_HUMAN_RECIPIENTS]}
        virtualRecipients={[...PREVIEW_VIRTUAL_RECIPIENTS]}
        modelRecipients={[...PREVIEW_MODEL_RECIPIENTS]}
        accessMode={accessMode}
        onAccessModeChange={setAccessMode}
        note={note}
        onNoteChange={setNote}
        onSelectRecipient={setSelectedRecipientId}
        errorMessage={null}
        selectedRecipientId={selectedRecipientId}
        selectionItems={[...PREVIEW_SELECTION_ITEMS]}
        submitButton="hidden"
        isBusy={false}
        friendDisplayMode="hybrid"
      />
    </WorkspaceFormDialog>
  );
}

export function WorkspaceHandoffInlinePreview() {
  const [accessMode, setAccessMode] = useState<"selection" | "workspace">("selection");
  const [selectedRecipientId, setSelectedRecipientId] = useState(
    PREVIEW_HUMAN_RECIPIENTS[0]?.id ?? PREVIEW_MODEL_RECIPIENTS[0]?.id ?? "",
  );
  const [note, setNote] = useState(
    "Please tighten the launch checklist, flag missing approvals, and send back a clean safe copy.",
  );

  return (
    <CenterUIContext pane="gold-pane">
      <WorkspaceColumnView grow padding="none" scroll="hidden">
        <div
          style={{
            display: "grid",
            gap: "0.95rem",
            minHeight: "100%",
            padding: "1.15rem var(--workspace-column-content-x-inset)",
            boxSizing: "border-box",
          }}
        >
          <WorkspaceHandoffSelectionPackage items={[...PREVIEW_SELECTION_ITEMS]} />
          <div
            style={{
              display: "grid",
              gap: "0.95rem",
              padding: "1rem",
              borderRadius: "1.05rem",
              border:
                "1px solid color-mix(in srgb, var(--center-brand-gold) 22%, var(--workspace-border-strong))",
              background:
                "linear-gradient(180deg, color-mix(in srgb, var(--center-brand-gold-soft) 28%, var(--workspace-panel-soft)), color-mix(in srgb, var(--workspace-panel) 96%, black))",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,0.04)",
            }}
          >
            <WorkspaceChatHandoffFormView
              layout="inline"
              humanRecipients={[...PREVIEW_HUMAN_RECIPIENTS]}
              virtualRecipients={[...PREVIEW_VIRTUAL_RECIPIENTS]}
              modelRecipients={[...PREVIEW_MODEL_RECIPIENTS]}
              accessMode={accessMode}
              onAccessModeChange={setAccessMode}
              note={note}
              onNoteChange={setNote}
              onSelectRecipient={setSelectedRecipientId}
              errorMessage={null}
              selectedRecipientId={selectedRecipientId}
              selectionItems={[...PREVIEW_SELECTION_ITEMS]}
              submitButton="inline"
              onSubmit={noopAsync}
              isBusy={false}
              friendDisplayMode="hybrid"
            />
          </div>
        </div>
      </WorkspaceColumnView>
    </CenterUIContext>
  );
}

export function WorkspaceRequestDialogPreview() {
  const [audience, setAudience] = useState<"friend" | "everyone">("everyone");
  const [requestNote, setRequestNote] = useState(
    "Clean up this doc, tighten the wording, sort the notes, and send back a safe copy for review.",
  );
  const selectedFiles = PREVIEW_SELECTION_ITEMS.filter((item) => item.entityType === "file");

  return (
    <WorkspaceFormDialog
      open
      onClose={noopSync}
      title="Make a request"
      description="Choose what to share, then add it to the Requests section in Chats."
      panelStyle={{
        maxWidth: "42rem",
        background: "rgb(15, 17, 21)",
        border: "1px solid var(--workspace-border-strong)",
        boxShadow: "0 32px 96px rgba(0, 0, 0, 0.62)",
      }}
      overlayStyle={{ background: "rgba(0, 0, 0, 0.68)" }}
      submitLabel="Create request"
    >
      <CenterUIContext pane="purple-pane">
        <div style={{ display: "grid", gap: "0.9rem" }}>
          <WorkspaceHandoffSelectionPackage items={[...PREVIEW_SELECTION_ITEMS]} />
          <WorkspaceFormField label="Who should help?">
            <CenterSelect
              value={audience}
              onChange={(value) => setAudience(value as "friend" | "everyone")}
              ariaLabel="Who should help?"
              options={[
                { value: "friend", label: "Ask a friend" },
                { value: "everyone", label: "Open request" },
              ]}
              fullWidth
            />
          </WorkspaceFormField>
          <WorkspaceFormField label="What needs doing?">
            <WorkspaceTextarea
              value={requestNote}
              onChange={(event) => setRequestNote(event.currentTarget.value)}
              placeholder="Clean up this doc, tighten the wording, sort the notes..."
              style={{ minHeight: "9rem" }}
            />
          </WorkspaceFormField>
          {audience === "everyone" && selectedFiles.length > 0 ? (
            <div
              style={{
                display: "grid",
                gap: "0.65rem",
                padding: "0.95rem",
                borderRadius: "0.95rem",
                border: "1px solid rgba(248, 113, 113, 0.28)",
                background: "rgba(127, 29, 29, 0.12)",
              }}
            >
              <strong style={{ fontSize: "0.82rem", color: "var(--workspace-text)" }}>
                Sharing files publicly
              </strong>
              <span
                style={{
                  color: "var(--workspace-text-muted)",
                  fontSize: "0.82rem",
                  lineHeight: 1.5,
                }}
              >
                You selected {selectedFiles.length} workspace file
                {selectedFiles.length === 1 ? "" : "s"}. Posting this request for everyone will
                make those files public and read-only while people help.
              </span>
              <span
                style={{
                  color: "var(--workspace-text-muted)",
                  fontSize: "0.8rem",
                  lineHeight: 1.5,
                }}
              >
                Selected files: {selectedFiles.map((file) => file.label).join(", ")}
              </span>
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.55rem",
                  color: "var(--workspace-text-soft)",
                  fontSize: "0.82rem",
                }}
              >
                <input type="checkbox" checked readOnly />
                <span>I understand these files will be shared publicly as read-only files.</span>
              </label>
            </div>
          ) : null}
        </div>
      </CenterUIContext>
    </WorkspaceFormDialog>
  );
}

export function WorkspaceColumnTabHeaderPreview() {
  const [value, setValue] = useState("overview");

  return (
    <WorkspaceColumnView grow padding="none" scroll="hidden">
      <WorkspaceColumnTabHeader>
        <WorkspaceTabButtonGroupStyle
          ariaLabel="Inspector sections"
          value={value}
          items={[
            { id: "overview", label: "Overview" },
            { id: "history", label: "History" },
            { id: "settings", label: "Settings" },
          ]}
          onChange={setValue}
        />
      </WorkspaceColumnTabHeader>
      <div
        style={{
          padding: "0.9rem var(--workspace-column-content-x-inset)",
          color: "var(--workspace-text-muted)",
          fontSize: "0.8rem",
          lineHeight: 1.5,
        }}
      >
        Tab groups live inside the shared column header slot rather than inventing route-local
        toolbar chrome.
      </div>
    </WorkspaceColumnView>
  );
}

export function WorkspaceColumnEmptyStatePreview() {
  return (
    <WorkspaceColumnView grow padding="none" scroll="hidden">
      <WorkspaceColumnHeader title="Inspector" leading={<FiSearch size={14} />} />
      <WorkspaceColumnEmptyState
        icon={<FiInfo size={18} />}
        title="Nothing selected"
      >
        Pick a document, friend, or chat to reveal detail state in this column.
      </WorkspaceColumnEmptyState>
    </WorkspaceColumnView>
  );
}

export function WorkspaceColumnContextRowsPreview() {
  return (
    <WorkspaceColumnView grow padding="none" scroll="hidden">
      <WorkspaceColumnHeader title="Documents" leading={<FiLayers size={14} />} />
      <WorkspaceColumnContextRows defaultExpanded toggleLabel="document filters">
        <ContentContext>
          <ContentContextItem accent="cyan">All owners</ContentContextItem>
          <ContentContextItem>Updated today</ContentContextItem>
          <ContentContextItem accent="green">Ready</ContentContextItem>
        </ContentContext>
      </WorkspaceColumnContextRows>
      <div
        style={{
          padding: "0.9rem var(--workspace-column-content-x-inset)",
          color: "var(--workspace-text-muted)",
          fontSize: "0.8rem",
          lineHeight: 1.5,
        }}
      >
        Collapsible filter and context rows stay attached to the shared header slot instead of
        route-local wrappers.
      </div>
    </WorkspaceColumnView>
  );
}

export function WorkspaceListItemPreview() {
  return (
    <WorkspaceColumnView grow padding="none" scroll="hidden">
      <WorkspaceColumnHeader title="Rows" leading={<FiLayers size={14} />} />
      <div style={{ flex: "1 1 0%", minHeight: 0, overflowY: "auto" }}>
        <WorkspaceListView>
          <WorkspaceListSectionHeader label="Recent" first />
          {PREVIEW_LIST_ITEMS.slice(0, 2).map((item, index) => (
            <WorkspaceListItem key={item.id} selected={index === 0}>
              <WorkspaceButton
                type="button"
                appearance="documentListItem"
                selected={index === 0}
                style={{ width: "100%" }}
              >
                {renderPreviewListRow(item)}
              </WorkspaceButton>
            </WorkspaceListItem>
          ))}
        </WorkspaceListView>
      </div>
    </WorkspaceColumnView>
  );
}

export function WorkspaceListStatesPreview() {
  return (
    <WorkspaceColumnView grow padding="none" scroll="hidden">
      <WorkspaceColumnHeader title="Queue" leading={<FiLayers size={14} />} />
      <div
        style={{
          display: "grid",
          gridTemplateRows: "1fr 1fr",
          minHeight: 0,
          flex: "1 1 0%",
        }}
      >
        <WorkspaceListEmptyState title="No queued items">
          Drag a document into the queue or start a new request to populate this list.
        </WorkspaceListEmptyState>
        <div
          style={{
            display: "flex",
            minHeight: 0,
            borderTop: "1px solid var(--workspace-border)",
          }}
        >
          <WorkspaceListLoadingState label="Loading queue" />
        </div>
      </div>
    </WorkspaceColumnView>
  );
}

export function WorkspaceListColumnPreview() {
  return (
    <WorkspaceColumnView grow padding="none" scroll="hidden">
      <WorkspaceColumnHeader
        title="Assets"
        leading={<FiLayers size={14} />}
        actions={
          <WorkspaceButton type="button" appearance="chrome" size="sm" icon={<FiFilter size={13} />}>
            Sort
          </WorkspaceButton>
        }
      />
      <div style={{ flex: "1 1 0%", minHeight: 0, overflowY: "auto" }}>
        <WorkspaceListSectionHeaderBlock
          label="Pinned"
          description="Single-row items with only the identifying token."
          first
        />
        <WorkspaceListView>
          <WorkspaceListItem selected>
            <WorkspaceButton
              type="button"
              appearance="documentListItem"
              selected
              style={{ width: "100%" }}
            >
              {renderPreviewListRow(PREVIEW_LIST_ITEMS[0]!)}
            </WorkspaceButton>
          </WorkspaceListItem>
          <WorkspaceListSectionHeader label="Recent" />
          {PREVIEW_LIST_ITEMS.slice(1).map((item) => (
            <WorkspaceListItem key={item.id}>
              <WorkspaceButton
                type="button"
                appearance="documentListItem"
                style={{ width: "100%" }}
              >
                {renderPreviewListRow(item)}
              </WorkspaceButton>
            </WorkspaceListItem>
          ))}
        </WorkspaceListView>
      </div>
    </WorkspaceColumnView>
  );
}

export function WorkspaceDocumentColumnPreview() {
  return (
    <DocumentColumnHost>
      <DocumentView isActive>
        <ContentView>
          <ContentHeader>
            <div style={{ flex: "1 1 0%", minWidth: 0 }}>
              <div
                style={{
                  color: "var(--workspace-text-soft)",
                  fontSize: "0.84rem",
                  fontWeight: 650,
                }}
              >
                Product brief
              </div>
              <div
                style={{
                  color: "var(--workspace-text-subtle)",
                  fontSize: "0.72rem",
                  marginTop: "0.08rem",
                }}
              >
                Edited 2 minutes ago
              </div>
            </div>
            <WorkspaceButton type="button" appearance="chrome" size="sm">
              Share
            </WorkspaceButton>
          </ContentHeader>
          <ContentContext>
            <ContentContextItem accent="cyan">Strategy</ContentContextItem>
            <ContentContextItem>Owner: Maya</ContentContextItem>
            <ContentContextItem accent="green">Synced</ContentContextItem>
          </ContentContext>
          <ContentInnerContent>
            <div
              style={{
                padding: "0.9rem var(--workspace-column-content-x-inset) 0.55rem",
                display: "grid",
                gap: "0.65rem",
                color: "var(--workspace-text-muted)",
                fontSize: "0.8rem",
                lineHeight: 1.55,
              }}
            >
              <div
                style={{
                  color: "var(--workspace-text)",
                  fontSize: "0.92rem",
                  fontWeight: 650,
                }}
              >
                Document shells reuse the same header, chip row, and body stack everywhere.
              </div>
              <div>
                Route code should swap only the editor or detail body, not the surrounding document
                chrome.
              </div>
            </div>
          </ContentInnerContent>
        </ContentView>
      </DocumentView>
    </DocumentColumnHost>
  );
}

export function WorkspaceDocumentInspectorPreview() {
  return (
    <DocumentsInspectorDockedChrome>
      <DocumentsInspectorUtilityStack>
        <DocumentInspectorColumnSection
          title="Web search"
          headerEnd={
            <WorkspaceButton type="button" appearance="chrome" size="sm">
              Run
            </WorkspaceButton>
          }
        >
          <WorkspaceListEmptyState title="No sources yet">
            Start a search from the document toolbar to populate this inspector column.
          </WorkspaceListEmptyState>
        </DocumentInspectorColumnSection>
        <DocumentInspectorColumnSection title="Inspector" bodyOverflow="auto">
          <div style={{ display: "grid", gap: "0.75rem" }}>
            <WorkspaceInspectorSection>
              <WorkspaceInspectorLabel>Status</WorkspaceInspectorLabel>
              <WorkspaceInspectorSectionContent>
                <div
                  style={{
                    color: "var(--workspace-text-soft)",
                    fontSize: "0.8rem",
                    lineHeight: 1.45,
                  }}
                >
                  Ready to review
                </div>
              </WorkspaceInspectorSectionContent>
            </WorkspaceInspectorSection>
            <WorkspaceInspectorSection>
              <WorkspaceInspectorLabel>Connected</WorkspaceInspectorLabel>
              <WorkspaceInspectorSectionContent>
                <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                  <ContentContextItem accent="cyan">2 files</ContentContextItem>
                  <ContentContextItem>1 canvas</ContentContextItem>
                </div>
              </WorkspaceInspectorSectionContent>
            </WorkspaceInspectorSection>
          </div>
        </DocumentInspectorColumnSection>
      </DocumentsInspectorUtilityStack>
    </DocumentsInspectorDockedChrome>
  );
}

export function WorkspaceDocumentReviewPreview() {
  return (
    <DocumentColumnHost>
      <DocumentView isActive>
        <ContentView>
          <ContentHeader>
            <div style={{ flex: "1 1 0%", minWidth: 0 }}>
              <div
                style={{
                  color: "var(--workspace-text-soft)",
                  fontSize: "0.84rem",
                  fontWeight: 650,
                }}
              >
                Quarterly plan
              </div>
              <div
                style={{
                  color: "var(--workspace-text-subtle)",
                  fontSize: "0.72rem",
                  marginTop: "0.08rem",
                }}
              >
                Safe copy review
              </div>
            </div>
          </ContentHeader>
          <ContentContext>
            <ContentContextItem
              style={{
                borderColor:
                  "color-mix(in srgb, var(--workspace-accent-yellow) 58%, var(--workspace-border))",
              }}
            >
              Safe copy · Sent for review
            </ContentContextItem>
            <WorkspaceButton type="button" appearance="secondaryOutline" size="sm">
              Merge
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="chrome" size="sm">
              Reject
            </WorkspaceButton>
          </ContentContext>
          <ContentInnerContent>
            <div
              style={{
                padding: "0.9rem var(--workspace-column-content-x-inset) 0.55rem",
                display: "grid",
                gap: "0.55rem",
                color: "var(--workspace-text-muted)",
                fontSize: "0.8rem",
                lineHeight: 1.55,
              }}
            >
              <div
                style={{
                  color: "var(--workspace-text)",
                  fontSize: "0.9rem",
                  fontWeight: 650,
                }}
              >
                Returned work stays separate until the owner reviews it here.
              </div>
              <div>
                The canonical document does not change until Merge. Reject leaves the owner copy
                untouched.
              </div>
            </div>
          </ContentInnerContent>
        </ContentView>
      </DocumentView>
    </DocumentColumnHost>
  );
}

export function WorkspaceRequestsRoutePreview() {
  const [selectedRequestId, setSelectedRequestId] = useState<string>(
    PREVIEW_REQUESTS[1]?.id ?? PREVIEW_REQUESTS[0]?.id ?? "",
  );
  const selectedRequest = useMemo(
    () => PREVIEW_REQUESTS.find((request) => request.id === selectedRequestId) ?? PREVIEW_REQUESTS[0] ?? null,
    [selectedRequestId],
  );

  return (
    <div
      style={{
        display: "flex",
        flex: "1 1 auto",
        flexDirection: "column",
        minHeight: 0,
        minWidth: 0,
      }}
    >
      <WorkspaceListDetailView
        items={PREVIEW_REQUESTS}
        getItemId={(request) => request.id}
        selectedItemId={selectedRequest?.id ?? null}
        onSelectItem={(id) => setSelectedRequestId(id)}
        renderListItem={(request) => (
          <RequestListRow request={request} viewerClerkUserId="user_viewer" />
        )}
        listHeader={
          <WorkspaceListSectionHeaderBlock
            label="Requests"
            description="Requests live in Chats until a helper claims them and opens the collaboration thread."
            first
          />
        }
        rightPanel={
          selectedRequest ? (
            <RequestDetail
              request={selectedRequest}
              viewerClerkUserId="user_viewer"
              busyAction={null}
              actionError={null}
              onClaim={noopSync}
              onOpenChat={noopSync}
              onOpenCopy={noopSync}
            />
          ) : null
        }
        rightEmpty={
          <WorkspaceColumnView grow padding="none" scroll="hidden">
            <WorkspaceColumnHeader title="Request details" leading={<FiInfo size={14} />} />
            <WorkspaceColumnEmptyState
              icon={<FiMessageSquare size={18} />}
              title="Choose a request"
            >
              Open details to claim work, chat with the requester, or prepare an editable copy.
            </WorkspaceColumnEmptyState>
          </WorkspaceColumnView>
        }
        storageKey="workspace-requests-preview"
        initialSizes={[34, 66]}
        minWidths={[280, 360]}
        collapseSupportingBelowPx={0}
      />
    </div>
  );
}

export function WorkspaceChatsOverviewPreview() {
  const [selectedChatId, setSelectedChatId] = useState<string>(
    PREVIEW_CHAT_ITEMS[0]?.id ?? "",
  );
  const selectedChat = useMemo(
    () => PREVIEW_CHAT_ITEMS.find((item) => item.id === selectedChatId) ?? PREVIEW_CHAT_ITEMS[0] ?? null,
    [selectedChatId],
  );
  const messages = [
    {
      id: "assistant",
      role: "assistant" as const,
      text: "I checked the onboarding copy. The opening is doing too much work at once.",
      createdAt: "2026-06-11T10:00:00.000Z",
      participantId: "helper",
      participantKind: "ai" as const,
    },
    {
      id: "viewer",
      role: "user" as const,
      text: "Tighten it, keep the tone plain, and send back a safe copy for review.",
      createdAt: "2026-06-11T10:01:00.000Z",
      participantId: "viewer",
      participantKind: "human" as const,
    },
    {
      id: "assistant-2",
      role: "assistant" as const,
      text: "Done. I attached the revised copy and kept the original document unchanged.",
      createdAt: "2026-06-11T10:04:00.000Z",
      participantId: "helper",
      participantKind: "ai" as const,
    },
  ];

  return (
    <WorkspaceListDetailView
      items={PREVIEW_CHAT_ITEMS}
      getItemId={(item) => item.id}
      selectedItemId={selectedChat?.id ?? null}
      onSelectItem={(id) => setSelectedChatId(id)}
      renderListItem={(item) => (
        <div
          style={{
            display: "grid",
            gap: "0.22rem",
            minWidth: 0,
            width: "100%",
            textAlign: "left",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              minWidth: 0,
            }}
          >
            <span
              style={{
                color: "inherit",
                fontSize: "0.89rem",
                fontWeight: 560,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {item.title}
            </span>
            {item.unreadCount ? (
              <ListItemCtxChip
                icon={<FiMessageSquare size={11} />}
                count={item.unreadCount}
                label="unread"
              />
            ) : null}
            <span
              style={{
                marginLeft: "auto",
                flexShrink: 0,
                color: "var(--workspace-text-muted)",
                fontSize: "0.68rem",
              }}
            >
              {item.token}
            </span>
          </div>
          <span
            style={{
              color: "var(--workspace-text-muted)",
              fontSize: "0.72rem",
              lineHeight: 1.4,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {item.preview}
          </span>
        </div>
      )}
      listHeader={
        <WorkspaceListSectionHeaderBlock
          label="Chats"
          description="Open active conversations, follow returned work, and pick up where a request left off."
          first
        />
      }
      rightPanel={
        selectedChat ? (
          <WorkspaceColumnView grow padding="none" scroll="hidden">
            <WorkspaceColumnHeader title={selectedChat.title} leading={<FiMessageSquare size={14} />} />
            <div
              style={{
                flex: "1 1 0%",
                minHeight: 0,
                overflowY: "auto",
                padding: "1rem var(--workspace-column-content-x-inset)",
                boxSizing: "border-box",
                display: "flex",
                flexDirection: "column",
                gap: "0.95rem",
                background: AGENT_CHAT_TRANSCRIPT_BACKGROUND,
              }}
            >
              <WorkspaceChatEvent
                title="Shared for this chat"
                detail="Launch checklist and kickoff notes are attached so the helper can stay focused."
              >
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  <WorkspaceButton type="button" appearance="chrome" size="sm">
                    Open shared docs
                  </WorkspaceButton>
                  <WorkspaceButton type="button" appearance="chrome" size="sm">
                    Open safe copy
                  </WorkspaceButton>
                </div>
              </WorkspaceChatEvent>
              {messages.map((message) => (
                <ConversationMessage
                  key={message.id}
                  message={message}
                  viewerId="viewer"
                  participants={PREVIEW_CONVERSATION_PARTICIPANTS}
                />
              ))}
            </div>
          </WorkspaceColumnView>
        ) : null
      }
      rightEmpty={
        <WorkspaceColumnView grow padding="none" scroll="hidden">
          <WorkspaceColumnHeader title="Conversation" leading={<FiMessageSquare size={14} />} />
          <WorkspaceColumnEmptyState
            icon={<FiMessageSquare size={18} />}
            title="Choose a chat"
          >
            Open a conversation to keep working, review a safe copy, or reply to a helper.
          </WorkspaceColumnEmptyState>
        </WorkspaceColumnView>
      }
      storageKey="workspace-chats-preview"
      initialSizes={[34, 66]}
      minWidths={[280, 420]}
      collapseSupportingBelowPx={0}
    />
  );
}

export function WorkspaceListDetailViewPreview() {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(PREVIEW_LIST_ITEMS[0]?.id ?? null);
  const selectedItem = useMemo(
    () => PREVIEW_LIST_ITEMS.find((item) => item.id === selectedItemId) ?? null,
    [selectedItemId],
  );

  return (
    <WorkspaceListDetailView
      items={PREVIEW_LIST_ITEMS}
      getItemId={(item) => item.id}
      selectedItemId={selectedItemId}
      onSelectItem={(id) => setSelectedItemId(id)}
      renderListItem={renderPreviewListRow}
      collapseSupportingBelowPx={0}
      listHeader={
        <WorkspaceListSectionHeaderBlock
          label="Documents"
          description="List/detail routes reuse the same split, list header, and row building blocks."
          first
        />
      }
      rightPanel={
        selectedItem ? (
          <WorkspaceColumnView grow padding="none" scroll="hidden">
            <WorkspaceColumnHeader
              title={selectedItem.title}
              leading={<FiInfo size={14} />}
              actions={
                <WorkspaceButton type="button" appearance="chrome" size="sm">
                  Inspect
                </WorkspaceButton>
              }
            />
            <div
              style={{
                padding: "0.95rem var(--workspace-column-content-x-inset)",
                color: "var(--workspace-text-muted)",
                fontSize: "0.8rem",
                lineHeight: 1.55,
              }}
            >
              Detail content stays visually quieter than the selected list row chrome while using
              the same shared column surface.
            </div>
          </WorkspaceColumnView>
        ) : null
      }
      rightEmpty={
        <WorkspaceColumnView grow padding="none" scroll="hidden">
          <WorkspaceColumnHeader title="Details" leading={<FiSearch size={14} />} />
          <WorkspaceColumnEmptyState
            icon={<FiMessageSquare size={18} />}
            title="No selection"
          >
            Choose an item from the list to populate the detail panel.
          </WorkspaceColumnEmptyState>
        </WorkspaceColumnView>
      }
    />
  );
}

export function WorkspaceGridColumnPreview() {
  const railWidth = `${WORKSPACE_GRID_COLUMN_RAIL_WIDTH_PX}px`;

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `${railWidth} minmax(0, 1fr) ${railWidth}`,
        gap: "0.65rem",
        minHeight: "100%",
        height: "100%",
      }}
    >
      <div style={{ minHeight: 0 }}>
        <WorkspaceGridColumn
          side="left"
          label="List"
          onExpand={() => undefined}
          expandAriaLabel="Expand list rail"
        />
      </div>
      <WorkspaceColumnView grow padding="none" scroll="hidden">
        <WorkspaceColumnHeader title="Content" leading={<FiInfo size={14} />} />
        <WorkspaceColumnEmptyState
          icon={<FiLayers size={18} />}
          title="Support columns collapsed"
        >
          Collapsed rails use the shared workspace primitive instead of one-off vertical strips.
        </WorkspaceColumnEmptyState>
      </WorkspaceColumnView>
      <div style={{ minHeight: 0 }}>
        <WorkspaceGridColumn
          side="right"
          label="Inspector"
          onExpand={() => undefined}
          expandAriaLabel="Expand inspector rail"
        />
      </div>
    </div>
  );
}

export function WorkspaceChatEventPreview() {
  return (
    <div
      style={{
        minHeight: "100%",
        padding: "1rem var(--workspace-column-content-x-inset)",
        boxSizing: "border-box",
        background: AGENT_CHAT_TRANSCRIPT_BACKGROUND,
      }}
    >
      <WorkspaceChatEvent
        title="Shared for this request"
        detail="Two documents and a canvas snapshot are attached before the handoff starts."
      >
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          <WorkspaceButton type="button" appearance="chrome" size="sm">
            Open shared docs
          </WorkspaceButton>
          <WorkspaceButton type="button" appearance="chrome" size="sm">
            Open safe copy
          </WorkspaceButton>
        </div>
      </WorkspaceChatEvent>
    </div>
  );
}

export function WorkspaceConversationMessagesPreview() {
  const messages = [
    {
      id: "assistant",
      role: "assistant" as const,
      text: "I checked the layout primitives. The list and detail columns are already reusable.",
      createdAt: "2026-06-11T10:00:00.000Z",
      participantId: "helper",
      participantKind: "ai" as const,
    },
    {
      id: "viewer",
      role: "user" as const,
      text: "Good. Make the style guide show the actual surfaces instead of fake cards.",
      createdAt: "2026-06-11T10:01:00.000Z",
      participantId: "viewer",
      participantKind: "human" as const,
    },
  ];

  return (
    <div
      style={{
        minHeight: "100%",
        padding: "1rem var(--workspace-column-content-x-inset)",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap: "0.95rem",
        background: AGENT_CHAT_TRANSCRIPT_BACKGROUND,
      }}
    >
      {messages.map((message) => (
        <ConversationMessage
          key={message.id}
          message={message}
          participants={[...PREVIEW_CONVERSATION_PARTICIPANTS]}
          showAvatars={false}
          viewerClerkUserId="user_viewer"
          viewerDisplayName="You"
        />
      ))}
    </div>
  );
}
