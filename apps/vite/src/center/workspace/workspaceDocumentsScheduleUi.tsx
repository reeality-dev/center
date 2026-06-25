import { useCallback, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";

import { WorkspaceButton } from "@/core/components/Button.js";
import {
  WorkspaceFormField as WorkspaceFormFieldControl,
  WorkspaceTextInput,
  WorkspaceTextarea,
  WorkspaceUsernameInput,
} from "@/core/components/FormField.js";
import { WorkspaceFormDialog } from "./WorkspaceFormDialog.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { FriendSection, type FriendRosterEntry } from "./WorkspaceFriendRosterSection.js";
import {
  DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL,
  WORKSPACE_AGENT_COMPOSER_MODELS,
} from "./WorkspaceAgentModels.js";
import { ContentContext, ContentContextItem } from "./WorkspaceUiPrimitives.js";
import { formatWorkspaceDate } from "./workspaceDocumentTime.js";
import {
  nowIso,
  type WorkspaceDocumentSchedule,
  type WorkspaceFriendRow,
  type WorkspaceFriendsPayload,
  type WorkspaceScheduleParseResponse,
  type WorkspaceScheduleParticipant,
} from "./workspaceDocumentsModel.js";

const mutedTextStyle: CSSProperties = {
  color: "var(--workspace-text-muted)",
  fontSize: "0.78rem",
};

const inputStyle: CSSProperties = {
  boxSizing: "border-box",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.7rem",
  background: "var(--workspace-panel-soft)",
  color: "var(--workspace-text)",
  font: "inherit",
  outline: "none",
};

function scheduleParticipantKey(participant: WorkspaceScheduleParticipant | null | undefined): string {
  if (!participant) {
    return "";
  }
  return participant.kind === "human"
    ? `human:${participant.clerkUserId}`
    : `virtual:${participant.virtualFriendId ?? participant.label}`;
}

function friendRosterEntriesFromRows(rows: readonly WorkspaceFriendRow[] | undefined): FriendRosterEntry[] {
  return (rows ?? []).flatMap((row) =>
    row?.id && row.kind && row.displayName && row.avatarColor && row.status
      ? [
          {
            id: row.id,
            kind: row.kind,
            clerkUserId: row.clerkUserId,
            username: row.username,
            displayName: row.displayName,
            avatarColor: row.avatarColor,
            status: row.status,
            centerRole: row.centerRole,
            model: row.model,
            prompt: row.prompt,
            note: row.note,
          },
        ]
      : [],
  );
}

function scheduleParticipantFromFriend(row: FriendRosterEntry): WorkspaceScheduleParticipant | null {
  if (row.kind === "human" && row.clerkUserId && row.status === "friend") {
    return {
      kind: "human",
      clerkUserId: row.clerkUserId,
      label: row.displayName?.trim() || "Friend",
    };
  }
  if (row.kind === "virtual" && row.id) {
    return {
      kind: "virtual",
      virtualFriendId: row.id,
      label: row.displayName?.trim() || "Virtual friend",
      model: row.model?.trim() || "openai/gpt-5.4-mini",
      prompt: row.prompt?.trim() || undefined,
      note: row.note?.trim() || undefined,
    };
  }
  return null;
}

function formatScheduleSummary(schedule: WorkspaceDocumentSchedule): string {
  if (schedule.parseError) {
    return schedule.parseError;
  }
  if (!schedule.spec) {
    return "";
  }
  if (schedule.nextRunAt) {
    return `Next ${formatWorkspaceDate(schedule.nextRunAt)}`;
  }
  return "Schedule parsed";
}

type ScheduleVirtualFriendDraft = {
  username: string;
  model: string;
  prompt: string;
};

const EMPTY_SCHEDULE_VIRTUAL_FRIEND_DRAFT: ScheduleVirtualFriendDraft = {
  username: "",
  model: DEFAULT_WORKSPACE_AGENT_COMPOSER_MODEL,
  prompt: "",
};

function AddScheduleHumanFriendDialog({
  open,
  canManage,
  isBusy,
  errorMessage,
  onClose,
  onSubmit,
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
    const ok = await onSubmit(username.trim().replace(/^@+/, ""));
    if (ok) {
      onClose();
    }
  }

  return (
    <WorkspaceFormDialog
      open={open}
      onClose={onClose}
      title="Add friend"
      description="Add a friend by username."
      panelStyle={{ maxWidth: "26rem", gap: "0.9rem" }}
      onSubmit={(event) => void onFormSubmit(event)}
      submitLabel="Add friend"
      submitDisabled={isBusy || !canManage}
    >
      <WorkspaceFormFieldControl label="Username">
        <WorkspaceTextInput
          value={username}
          onChange={(event) => setUsername(event.currentTarget.value)}
          placeholder="friend_name"
          aria-label="Friend username"
          autoFocus
        />
      </WorkspaceFormFieldControl>
      {!canManage ? (
        <p style={{ ...mutedTextStyle, margin: 0 }}>Only the workspace owner or an admin can invite people.</p>
      ) : null}
      {errorMessage ? (
        <WorkspaceErrorToast actionName="workspace.documents.invite" message={errorMessage} />
      ) : null}
    </WorkspaceFormDialog>
  );
}

function AddScheduleVirtualFriendDialog({
  open,
  canManage,
  isBusy,
  errorMessage,
  onClose,
  onSubmit,
}: {
  open: boolean;
  canManage: boolean;
  isBusy: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSubmit: (draft: ScheduleVirtualFriendDraft) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<ScheduleVirtualFriendDraft>(EMPTY_SCHEDULE_VIRTUAL_FRIEND_DRAFT);

  useEffect(() => {
    if (!open) {
      setDraft(EMPTY_SCHEDULE_VIRTUAL_FRIEND_DRAFT);
    }
  }, [open]);

  async function onFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await onSubmit(draft);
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
      <WorkspaceFormFieldControl label="Username">
        <WorkspaceUsernameInput
          value={draft.username}
          onChange={(event) => setDraft((current) => ({ ...current, username: event.currentTarget.value }))}
          placeholder="research_buddy"
          aria-label="Virtual friend username"
          autoFocus
        />
      </WorkspaceFormFieldControl>
      <WorkspaceFormFieldControl label="Model">
        <select
          value={draft.model}
          onChange={(event) => setDraft((current) => ({ ...current, model: event.currentTarget.value }))}
          disabled={isBusy}
          className="w-full rounded-[0.45rem] border border-[var(--workspace-border)] bg-[var(--workspace-surface-strong)] px-2 py-1.5 text-[0.74rem] font-semibold text-[var(--workspace-text)] outline-none"
        >
          {WORKSPACE_AGENT_COMPOSER_MODELS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </WorkspaceFormFieldControl>
      <WorkspaceFormFieldControl label="Prompt" hint="Describe how this friend should help.">
        <WorkspaceTextarea
          value={draft.prompt}
          onChange={(event) => setDraft((current) => ({ ...current, prompt: event.currentTarget.value }))}
          placeholder="You are a concise research partner..."
        />
      </WorkspaceFormFieldControl>
      {!canManage ? (
        <p style={{ ...mutedTextStyle, margin: 0 }}>Only the workspace owner or an admin can create virtual friends.</p>
      ) : null}
      {errorMessage ? (
        <WorkspaceErrorToast actionName="workspace.documents.virtualFriend" message={errorMessage} />
      ) : null}
    </WorkspaceFormDialog>
  );
}

function ScheduleParticipantPickerModal({
  open,
  canManage,
  isBusy,
  rows,
  selectedKey,
  errorMessage,
  onClose,
  onSelect,
  onAddHuman,
  onAddVirtual,
}: {
  open: boolean;
  canManage: boolean;
  isBusy: boolean;
  rows: readonly WorkspaceFriendRow[] | undefined;
  selectedKey: string;
  errorMessage: string | null;
  onClose: () => void;
  onSelect: (entry: FriendRosterEntry) => void;
  onAddHuman: () => void;
  onAddVirtual: () => void;
}) {
  const friends = useMemo(() => friendRosterEntriesFromRows(rows), [rows]);
  const humanFriends = useMemo(
    () => friends.filter((entry) => entry.kind === "human" && entry.status === "friend"),
    [friends],
  );
  const virtualFriends = useMemo(
    () => friends.filter((entry) => entry.kind === "virtual"),
    [friends],
  );

  return (
    <WorkspaceModalDialog
      open={open}
      onClose={onClose}
      title="Choose person"
      panelStyle={{ maxWidth: "42rem", maxHeight: "min(42rem, calc(100vh - 2rem))", overflow: "auto" }}
      footer={
        <WorkspaceButton type="button" appearance="secondaryOutline" onClick={onClose}>
          Done
        </WorkspaceButton>
      }
    >
      {errorMessage ? (
        <WorkspaceErrorToast actionName="workspace.documents.members" message={errorMessage} />
      ) : null}
      <div style={{ display: "grid", gap: "1rem" }} aria-busy={isBusy}>
        <FriendSection
          title="Friends"
          friends={humanFriends}
          emptyLabel={canManage ? "Add a friend to schedule with them." : "No friends yet."}
          canManage={canManage}
          addTitle="Add friend"
          onAdd={onAddHuman}
          density="compact"
          constrainGrid
          selection={{
            selectedId: selectedKey,
            onSelect: (id) => {
              const entry = humanFriends.find((friend) => friend.id === id);
              if (entry) {
                onSelect(entry);
              }
            },
          }}
        />
        <FriendSection
          title="Virtual friends"
          friends={virtualFriends}
          emptyLabel={canManage ? "Create a virtual friend for scheduled work." : "No virtual friends yet."}
          canManage={canManage}
          addTitle="Add virtual friend"
          onAdd={onAddVirtual}
          density="compact"
          constrainGrid
          selection={{
            selectedId: selectedKey,
            onSelect: (id) => {
              const entry = virtualFriends.find((friend) => friend.id === id);
              if (entry) {
                onSelect(entry);
              }
            },
          }}
        />
      </div>
    </WorkspaceModalDialog>
  );
}

function WorkspaceEntitySlot({
  label,
  placeholder,
  disabled,
  onOpen,
}: {
  label: string | null | undefined;
  placeholder: string;
  disabled: boolean;
  onOpen: () => void;
}) {
  const hasValue = Boolean(label?.trim());
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onOpen}
      aria-label={placeholder}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.55rem",
        minWidth: "9.5rem",
        maxWidth: "15rem",
        padding: "0.28rem 0.5rem",
        borderRadius: "999px",
        border: "1px solid rgba(148, 163, 184, 0.24)",
        background: hasValue ? "rgba(34, 211, 238, 0.1)" : "rgba(15, 23, 42, 0.34)",
        color: hasValue ? "var(--workspace-text)" : "var(--workspace-text-muted)",
        cursor: disabled ? "not-allowed" : "pointer",
        font: "inherit",
        fontSize: "0.76rem",
        minHeight: "1.85rem",
      }}
    >
      <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {label?.trim() || placeholder}
      </span>
      <span aria-hidden style={{ color: "var(--workspace-text-muted)", fontSize: "0.7rem" }}>
        Pick
      </span>
    </button>
  );
}

export function WorkspaceDocumentScheduleRow({
  schedule,
  readOnly,
  onUpdateSchedule,
}: {
  schedule: WorkspaceDocumentSchedule;
  readOnly: boolean;
  onUpdateSchedule: (schedule: WorkspaceDocumentSchedule) => void;
}) {
  const [draftPrompt, setDraftPrompt] = useState(schedule.prompt ?? "");
  const [isParsing, setIsParsing] = useState(false);
  const [participantModalOpen, setParticipantModalOpen] = useState(false);
  const [humanDialogOpen, setHumanDialogOpen] = useState(false);
  const [virtualDialogOpen, setVirtualDialogOpen] = useState(false);
  const [friendActionError, setFriendActionError] = useState<string | null>(null);
  const [friendActionBusy, setFriendActionBusy] = useState(false);
  const friendsQuery = useActionQuery<"center.workspace.friends.get", undefined, WorkspaceFriendsPayload>(
    "center.workspace.friends.get",
    undefined,
    { enabled: !readOnly },
  );
  const rosterEntries = useMemo(
    () => friendRosterEntriesFromRows(friendsQuery.data?.friends),
    [friendsQuery.data?.friends],
  );
  const selectedRosterId = useMemo(() => {
    const key = scheduleParticipantKey(schedule.participant);
    if (!key) {
      return "";
    }
    return rosterEntries.find((entry) => scheduleParticipantKey(scheduleParticipantFromFriend(entry)) === key)?.id ?? "";
  }, [rosterEntries, schedule.participant]);
  const scheduleSummary = isParsing ? "Parsing..." : formatScheduleSummary(schedule);
  const canManageFriends = friendsQuery.data?.viewer?.canManage === true;

  useEffect(() => {
    setDraftPrompt(schedule.prompt ?? "");
  }, [schedule.prompt]);

  const parseSchedule = useCallback(async () => {
    const prompt = draftPrompt.trim();
    if (readOnly || prompt === "" || prompt === (schedule.prompt ?? "").trim()) {
      return;
    }
    setIsParsing(true);
    try {
      const result = (await runAction({
        action: "center.workspace.schedules.parse",
        opts: {
          prompt,
          timezone: schedule.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
      })) as WorkspaceScheduleParseResponse;
      onUpdateSchedule({
        ...schedule,
        enabled: schedule.enabled ?? true,
        prompt: result.prompt,
        timezone: result.timezone,
        spec: result.spec,
        nextRunAt: result.nextRunAt,
        parsedAt: nowIso(),
        parseError: null,
      });
    } catch (error) {
      onUpdateSchedule({
        ...schedule,
        prompt,
        parseError: error instanceof Error ? error.message : "Unable to parse schedule.",
      });
    } finally {
      setIsParsing(false);
    }
  }, [draftPrompt, onUpdateSchedule, readOnly, schedule]);

  async function runFriendUpdate(
    opts:
      | { intent: "invite_human"; username: string }
      | {
          intent: "create_virtual";
          name: string;
          username?: string;
          model?: string;
          prompt?: string;
          note?: string;
        },
  ): Promise<boolean> {
    setFriendActionError(null);
    setFriendActionBusy(true);
    try {
      await runAction({ action: "center.workspace.friends.update", opts });
      await friendsQuery.refetch();
      return true;
    } catch (error) {
      setFriendActionError(error instanceof Error ? error.message : String(error));
      return false;
    } finally {
      setFriendActionBusy(false);
    }
  }

  async function onInviteHuman(username: string): Promise<boolean> {
    if (!username) {
      setFriendActionError("Enter the username of the friend you want to add.");
      return false;
    }
    return runFriendUpdate({ intent: "invite_human", username });
  }

  async function onCreateVirtual(draft: ScheduleVirtualFriendDraft): Promise<boolean> {
    const username = draft.username.trim().replace(/^@+/, "");
    if (!username) {
      setFriendActionError("Enter a username for the virtual friend.");
      return false;
    }
    return runFriendUpdate({
      intent: "create_virtual",
      name: username,
      username,
      model: draft.model.trim() || undefined,
      prompt: draft.prompt.trim() || undefined,
    });
  }

  function onSelectParticipant(entry: FriendRosterEntry) {
    const participant = scheduleParticipantFromFriend(entry);
    if (!participant) {
      return;
    }
    onUpdateSchedule({ ...schedule, participant });
    setParticipantModalOpen(false);
  }

  return (
    <>
      <ContentContext style={{ background: "var(--workspace-panel-soft)", borderBottom: "1px solid var(--workspace-border)" }}>
        <ContentContextItem accent="cyan">Schedule</ContentContextItem>
        <input
          type="text"
          aria-label="Schedule"
          placeholder="Every weekday at 9am, or every 2 hours"
          value={draftPrompt}
          readOnly={readOnly}
          onChange={(event) => setDraftPrompt(event.currentTarget.value)}
          onBlur={() => void parseSchedule()}
          style={{
            ...inputStyle,
            flex: "1 1 18rem",
            minWidth: "12rem",
            padding: "0.35rem 0.5rem",
            fontSize: "0.78rem",
          }}
        />
        <WorkspaceEntitySlot
          label={schedule.participant?.label}
          placeholder="Choose person"
          disabled={readOnly}
          onOpen={() => {
            setFriendActionError(null);
            setParticipantModalOpen(true);
          }}
        />
        <label style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", ...mutedTextStyle }}>
          <input
            type="checkbox"
            checked={schedule.enabled ?? true}
            disabled={readOnly}
            onChange={(event) => onUpdateSchedule({ ...schedule, enabled: event.currentTarget.checked })}
          />
          On
        </label>
        {scheduleSummary ? (
          <span aria-live="polite" style={{ ...mutedTextStyle, color: schedule.parseError ? "var(--workspace-accent-red)" : "var(--workspace-text-muted)" }}>
            {scheduleSummary}
          </span>
        ) : null}
      </ContentContext>
      <ScheduleParticipantPickerModal
        open={participantModalOpen}
        canManage={canManageFriends}
        isBusy={friendActionBusy || friendsQuery.isPending}
        rows={friendsQuery.data?.friends}
        selectedKey={selectedRosterId}
        errorMessage={friendActionError}
        onClose={() => setParticipantModalOpen(false)}
        onSelect={onSelectParticipant}
        onAddHuman={() => {
          setFriendActionError(null);
          setHumanDialogOpen(true);
        }}
        onAddVirtual={() => {
          setFriendActionError(null);
          setVirtualDialogOpen(true);
        }}
      />
      <AddScheduleHumanFriendDialog
        open={humanDialogOpen}
        canManage={canManageFriends}
        isBusy={friendActionBusy}
        errorMessage={friendActionError}
        onClose={() => setHumanDialogOpen(false)}
        onSubmit={onInviteHuman}
      />
      <AddScheduleVirtualFriendDialog
        open={virtualDialogOpen}
        canManage={canManageFriends}
        isBusy={friendActionBusy}
        errorMessage={friendActionError}
        onClose={() => setVirtualDialogOpen(false)}
        onSubmit={onCreateVirtual}
      />
    </>
  );
}
