import { useActionQuery, useActions } from "@center/center";
import { useEffect, useState, type FormEvent } from "react";
import { FiKey, FiRefreshCw, FiShield, FiSliders, FiUser, FiUsers, FiX } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";
import {
  WorkspaceFormField,
  WorkspaceTextInput,
  WorkspaceUsernameInput,
} from "@/core/components/FormField.js";

import { CENTER_PROMISE_MODAL_ID } from "./CenterPromiseOnboardingDialog.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { useModal } from "./WorkspaceModalState.js";
import { WorkspaceTabButtonGroup, type WorkspaceTabButtonItem } from "./WorkspaceTabButtonGroup.js";
import { useCenterSession } from "./CenterSessionContext.js";
import {
  fetchProtectedStorageBootstrapState,
  getLastProtectedStorageActionError,
  mintWorkspaceBackendGrant,
  readStoredWorkspaceRawKey,
  rememberWorkspaceBackendGrantReceipt,
  rememberWorkspaceRawKey,
  resetProtectedStorageBootstrapState,
  type ProtectedStorageBootstrapClientState,
} from "./protectedStorageBootstrapApi.js";
import {
  createCenterWorkspacePasskeyPrfBootstrap,
  createCenterWorkspaceStoredRecipientBootstrap,
  describeCenterPasskeySetupMode,
  enableCenterDevelopmentPseudoPasskeyFallback,
  getCenterPasskeySetupMode,
  getCenterWorkspaceRecipientKeyId,
  hasCenterWorkspaceDeviceKeyCredential,
} from "./workspacePasskeyPrfUnlock.js";
import {
  ensureProtectedStorageBrowserAccess,
  ensureProtectedStorageDeviceKey,
} from "./protectedStorageBrowserAccess.js";
import {
  passkeyNeedsSetupStatusLabel,
  passkeySetupButtonLabel,
  passkeySetupProgressLabel,
  WORKSPACE_ENCRYPTION_EXPLAINER,
} from "./workspacePasskeyCopy.js";
import {
  WORKSPACE_FRIEND_DISPLAY_MODE_OPTIONS,
  useWorkspaceFriendDisplayModeControlsEnabled,
  useWorkspaceFriendDisplayMode,
  type WorkspaceFriendDisplayMode,
} from "./workspaceFriendDisplayMode.js";
import {
  WORKSPACE_VISUAL_APP_ENV_OPTIONS,
  WORKSPACE_VISUAL_ROLE_OPTIONS,
  useWorkspaceVisualOverrides,
  type WorkspaceVisualAppEnvOverride,
  type WorkspaceVisualRoleOverride,
} from "./workspaceVisualOverrides.js";
import { mutedStyle, settingsDialogStyle, settingsOverlayStyle } from "./workspaceChromeStyles.js";
import { OpenRouterTokenAdminPanel } from "./OpenRouterTokenAdminPanel.js";

type WorkspaceSettingsTab = "access" | "profile" | "providers" | "preferences";

type WorkspaceProfilePayload = {
  profile?: {
    clerkUserId?: string;
    username?: string;
    displayName?: string;
    avatarColor?: string;
    avatarUrl?: string;
  };
};

const workspaceSettingsTabItems: readonly WorkspaceTabButtonItem[] = [
  { id: "access", label: "Access", icon: <FiUsers size={14} /> },
  { id: "profile", label: "Profile", icon: <FiUser size={14} /> },
  { id: "providers", label: "AI", icon: <FiKey size={14} /> },
  { id: "preferences", label: "Preferences", icon: <FiSliders size={14} /> },
];

type WorkspaceAllowedViewersPayload = {
  currentSubjectId?: string;
  canResetWorkspaceKey?: boolean;
  viewers?: Array<{
    subjectId: string;
    displayName: string;
    isOwner?: boolean;
    publicKeys?: Array<{ wrappingKeyId: string; createdAt: number }>;
  }>;
};

export type WorkspaceAllowedViewer = NonNullable<
  WorkspaceAllowedViewersPayload["viewers"]
>[number];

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

function WorkspaceEncryptionExplainer() {
  return (
    <div
      style={{
        display: "grid",
        gap: "0.45rem",
        padding: "0.75rem 0.85rem",
        border: "1px solid var(--workspace-border)",
        borderRadius: "0.65rem",
        background: "rgba(255,255,255,0.02)",
      }}
    >
      <strong style={{ color: "var(--workspace-text)", fontSize: "0.92rem" }}>
        {WORKSPACE_ENCRYPTION_EXPLAINER.title}
      </strong>
      <ol
        style={{
          margin: 0,
          paddingLeft: "1.15rem",
          color: "var(--workspace-muted)",
          fontSize: "0.82rem",
          lineHeight: 1.45,
          display: "grid",
          gap: "0.35rem",
        }}
      >
        {WORKSPACE_ENCRYPTION_EXPLAINER.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </div>
  );
}

export function WorkspaceAllowedViewersPanel({
  viewers,
  title = "Allowed viewers",
  detail = "Workspace members with a device key can unlock this workspace.",
}: {
  viewers: readonly WorkspaceAllowedViewer[];
  title?: string;
  detail?: string;
}) {
  return (
    <>
      <div style={{ display: "grid", gap: "0.35rem" }}>
        <strong style={{ color: "var(--workspace-text)", fontSize: "0.98rem" }}>{title}</strong>
        <p style={{ ...mutedStyle(), margin: 0 }}>
          {detail}
        </p>
      </div>

      <div style={{ display: "grid", gap: "0.4rem" }}>
        {viewers.map((viewer) => {
          const hasDeviceKey = (viewer.publicKeys?.length ?? 0) > 0;
          return (
            <div
              key={viewer.subjectId}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.75rem",
                minHeight: "2.25rem",
                borderTop: "1px solid var(--workspace-border)",
                paddingTop: "0.45rem",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ color: "var(--workspace-text)", fontSize: "0.88rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {viewer.displayName || viewer.subjectId}
                </div>
                <div style={{ ...mutedStyle(), fontSize: "0.72rem" }}>
                  {viewer.isOwner ? "Owner" : "Viewer"}
                </div>
              </div>
              <span
                style={{
                  color: hasDeviceKey ? "var(--workspace-accent-green, #34d399)" : "var(--center-brand-gold-bright)",
                  fontSize: "0.76rem",
                  whiteSpace: "nowrap",
                }}
              >
                {hasDeviceKey ? "Ready" : "Needs unlock"}
              </span>
            </div>
          );
        })}
      </div>
    </>
  );
}

function AccessSettingsPanel() {
  const { workspace } = useCenterSession();
  const query = useActionQuery<"center.workspace.keyring.allowedViewers", undefined, WorkspaceAllowedViewersPayload>(
    "center.workspace.keyring.allowedViewers",
    undefined,
  );
  const viewers = query.data?.viewers ?? [];
  const [bootstrapState, setBootstrapState] = useState<ProtectedStorageBootstrapClientState | null>(null);
  const [accessStatus, setAccessStatus] = useState<"checking" | "ready" | "needs_passkey" | "waiting_key" | "needs_unlock" | "not_ready">("checking");
  const [resetting, setResetting] = useState(false);
  const [settingUpPasskey, setSettingUpPasskey] = useState(false);
  const [, setSetupModeVersion] = useState(0);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [rawWorkspaceKeyMessage, setRawWorkspaceKeyMessage] = useState<string | null>(null);

  const resolveAccessStatus = (state: ProtectedStorageBootstrapClientState | null) => {
    if (state?.phase === "needs_user_secret") {
      return hasCenterWorkspaceDeviceKeyCredential() ? "not_ready" : "needs_passkey";
    }
    if (state?.phase !== "ready" || typeof state.workspaceKeyVersion !== "number") {
      return "not_ready" as const;
    }
    const storedRawKey = readStoredWorkspaceRawKey({
      workspaceId: workspace?.id,
      keyVersion: state.workspaceKeyVersion,
    });
    if (storedRawKey != null) {
      return "ready" as const;
    }
    if (!hasCenterWorkspaceDeviceKeyCredential()) {
      return "needs_passkey" as const;
    }
    const localWrappingKeyId = getCenterWorkspaceRecipientKeyId();
    const hasWrappedKeyForLocalPasskey =
      localWrappingKeyId != null &&
      (state.wrappedWorkspaceKeys?.some(
        (key) => key.kind === "public_key" && key.wrappingKeyId === localWrappingKeyId,
      ) ?? false);
    if (!hasWrappedKeyForLocalPasskey) {
      return "waiting_key" as const;
    }
    return "needs_unlock" as const;
  };

  async function unlockWorkspaceFromBootstrapState(state: ProtectedStorageBootstrapClientState | null) {
    const result = await ensureProtectedStorageBrowserAccess({
      workspaceId: workspace?.id,
      state,
      createBrowserPasskey: false,
      bootstrapWorkspaceIfNeeded: false,
    });
    if (result.state != null) {
      setBootstrapState(result.state);
      setAccessStatus(result.ok ? "ready" : resolveAccessStatus(result.state));
    }
    if (!result.ok && result.status !== "waiting_for_workspace_key") {
      setResetMessage(result.reason);
    }
    return result.ok;
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const state = await fetchProtectedStorageBootstrapState();
      if (cancelled) {
        return;
      }
      setBootstrapState(state);
      setAccessStatus(resolveAccessStatus(state));
    })();
    return () => {
      cancelled = true;
    };
  }, [workspace?.id]);

  useEffect(() => {
    if (accessStatus !== "waiting_key") {
      return;
    }
    let cancelled = false;
    const interval = window.setInterval(() => {
      void (async () => {
        const state = await fetchProtectedStorageBootstrapState();
        if (cancelled) {
          return;
        }
        if (await unlockWorkspaceFromBootstrapState(state)) {
          return;
        }
        setBootstrapState(state);
        setAccessStatus(resolveAccessStatus(state));
      })();
    }, 3_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [accessStatus, workspace?.id]);

  const canResetWorkspaceKey = query.data?.canResetWorkspaceKey === true;
  const canShowDevRawWorkspaceKey =
    import.meta.env.DEV &&
    bootstrapState?.phase === "ready" &&
    typeof bootstrapState.workspaceKeyVersion === "number";
  const devStoredRawWorkspaceKey = canShowDevRawWorkspaceKey
    ? readStoredWorkspaceRawKey({
        workspaceId: workspace?.id,
        keyVersion: bootstrapState.workspaceKeyVersion,
      })
    : null;
  const passkeySetupMode = getCenterPasskeySetupMode();
  const setupButtonLabel = passkeySetupButtonLabel({
    developmentPseudo: passkeySetupMode.kind === "development_pseudo",
  });
  const setupDetail = describeCenterPasskeySetupMode(passkeySetupMode);
  const setupProgress = passkeySetupProgressLabel({
    developmentPseudo: passkeySetupMode.kind === "development_pseudo",
  });
  const canSetupLocalPasskey = passkeySetupMode.kind !== "unavailable";
  const switchToPseudoPasskeyFallback = () => {
    if (passkeySetupMode.kind !== "native" || !enableCenterDevelopmentPseudoPasskeyFallback()) {
      return false;
    }
    setResetMessage(null);
    setSetupModeVersion((version) => version + 1);
    return true;
  };

  async function onCopyRawWorkspaceKey() {
    if (!devStoredRawWorkspaceKey?.rawWorkspaceKey) {
      return;
    }
    setRawWorkspaceKeyMessage((await copyText(devStoredRawWorkspaceKey.rawWorkspaceKey)) ? "Copied raw workspace key." : "Could not copy raw workspace key.");
  }

  function onSetupPasskey() {
    if (settingUpPasskey) {
      return;
    }
    setSettingUpPasskey(true);
    setResetMessage(null);
    void (async () => {
      try {
        const deviceKey = await ensureProtectedStorageDeviceKey({
          workspaceId: workspace?.id,
          state: bootstrapState,
        });
        const nextState = deviceKey.state ?? bootstrapState;
        if (nextState != null) {
          setBootstrapState(nextState);
          setAccessStatus(resolveAccessStatus(nextState));
        }
        if (!deviceKey.ok) {
          setResetMessage(deviceKey.reason);
          return;
        }
        const result = await ensureProtectedStorageBrowserAccess({
          workspaceId: workspace?.id,
          state: nextState,
          createBrowserPasskey: false,
          bootstrapWorkspaceIfNeeded: true,
        });
        if (result.state != null) {
          setBootstrapState(result.state);
          setAccessStatus(resolveAccessStatus(result.state));
        }
        if (!result.ok) {
          setResetMessage(result.reason);
        } else {
          setAccessStatus("ready");
        }
      } catch (error) {
        if (switchToPseudoPasskeyFallback()) {
          return;
        }
        setResetMessage(error instanceof Error ? error.message : String(error));
      } finally {
        setSettingUpPasskey(false);
      }
    })();
  }

  function onResetWorkspaceKey() {
    if (resetting || !canResetWorkspaceKey) {
      return;
    }
    const confirmed = window.confirm(
      "Reset the workspace key for this workspace? Existing encrypted document data must be reimported or rewritten under the new key.",
    );
    if (!confirmed) {
      return;
    }
    setResetting(true);
    setResetMessage(null);
    void (async () => {
      try {
        const body = hasCenterWorkspaceDeviceKeyCredential()
          ? await createCenterWorkspaceStoredRecipientBootstrap()
          : await createCenterWorkspacePasskeyPrfBootstrap();
        const next = await resetProtectedStorageBootstrapState({ body });
        if (next?.phase !== "ready" || typeof next.workspaceKeyVersion !== "number") {
          setResetMessage("Could not reset the workspace key.");
          setResetting(false);
          return;
        }
        const grantReady = await mintWorkspaceBackendGrant({
          keyVersion: next.workspaceKeyVersion,
          rawWorkspaceKey: body.rawWorkspaceKey,
          purpose: "runtime_work",
        });
        rememberWorkspaceRawKey({
          workspaceId: workspace?.id,
          keyVersion: next.workspaceKeyVersion,
          rawWorkspaceKey: body.rawWorkspaceKey,
        });
        rememberWorkspaceBackendGrantReceipt(grantReady);
        setRawWorkspaceKeyMessage(null);
        setBootstrapState(next);
        setAccessStatus(grantReady ? "ready" : "needs_unlock");
        setResetMessage(
          grantReady
            ? "Workspace key reset. This browser can import now."
            : getLastProtectedStorageActionError() ??
              "Workspace key reset, but this browser could not mint a workspace access grant.",
        );
      } catch (error) {
        if (switchToPseudoPasskeyFallback()) {
          setResetting(false);
          return;
        }
        setResetMessage(error instanceof Error ? error.message : String(error));
      }
      setResetting(false);
    })();
  }

  if (query.isPending && !query.data) {
    return <p style={{ ...mutedStyle(), margin: 0 }}>Loading access…</p>;
  }

  const statusText =
    accessStatus === "ready"
      ? "Ready"
      : accessStatus === "needs_passkey"
        ? passkeyNeedsSetupStatusLabel({
            developmentPseudo: passkeySetupMode.kind === "development_pseudo",
          })
        : accessStatus === "waiting_key"
          ? "Connecting"
        : accessStatus === "needs_unlock"
          ? "Needs unlock"
          : accessStatus === "not_ready"
            ? "Not set up"
            : "Checking";
  const statusColor =
    accessStatus === "ready"
      ? "var(--workspace-accent-green, #34d399)"
      : accessStatus === "checking"
        ? "var(--workspace-muted)"
        : "var(--center-brand-gold-bright)";

  return (
    <section style={{ display: "grid", gap: "0.75rem" }}>
      <WorkspaceEncryptionExplainer />
      <div
        style={{
          display: "grid",
          gap: "0.55rem",
          borderBottom: "1px solid var(--workspace-border)",
          paddingBottom: "0.8rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem" }}>
          <div style={{ minWidth: 0 }}>
            <strong style={{ color: "var(--workspace-text)", fontSize: "0.98rem" }}>Device key access</strong>
            <p style={{ ...mutedStyle(), margin: "0.25rem 0 0" }}>
              {bootstrapState?.phase === "ready" && typeof bootstrapState.workspaceKeyVersion === "number"
                ? `Workspace key version ${bootstrapState.workspaceKeyVersion}. Unlock with this browser's device key.`
                : "Set up this browser's device key before reading encrypted documents."}
            </p>
          </div>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              color: statusColor,
              fontSize: "0.78rem",
              whiteSpace: "nowrap",
            }}
          >
            <FiKey size={13} />
            {statusText}
          </span>
        </div>

        {accessStatus === "needs_passkey" ? (
          <div style={{ display: "grid", gap: "0.45rem", alignItems: "start" }}>
            <p style={{ ...mutedStyle(), margin: 0 }}>{setupDetail}</p>
            <div>
              <WorkspaceButton
                type="button"
                appearance="primary"
                onClick={onSetupPasskey}
                disabled={settingUpPasskey || !canSetupLocalPasskey}
              >
                {settingUpPasskey ? setupProgress : setupButtonLabel}
              </WorkspaceButton>
            </div>
          </div>
        ) : null}

        {accessStatus === "waiting_key" ? (
          <p role="status" style={{ ...mutedStyle(), margin: 0 }}>
            Device key set up. Waiting for this browser to receive workspace key access…
          </p>
        ) : null}

        {canResetWorkspaceKey ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", alignItems: "center" }}>
            <WorkspaceButton
              type="button"
              appearance="secondaryOutline"
              icon={<FiRefreshCw size={14} />}
              onClick={onResetWorkspaceKey}
              disabled={resetting}
            >
              {resetting ? "Resetting" : "Reset key"}
            </WorkspaceButton>
            <p style={{ ...mutedStyle(), margin: 0 }}>
              Reset before importing a backup into this workspace.
            </p>
          </div>
        ) : null}

        {resetMessage ? (
          <p
            role="status"
            style={{
              ...mutedStyle(),
              margin: 0,
              color: resetMessage.includes("Could not") ? "var(--workspace-accent-red)" : "var(--workspace-text)",
            }}
          >
            {resetMessage}
          </p>
        ) : null}

        {canShowDevRawWorkspaceKey ? (
          <div
            style={{
              display: "grid",
              gap: "0.45rem",
              borderTop: "1px dashed var(--workspace-border)",
              paddingTop: "0.6rem",
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem", alignItems: "center" }}>
              {devStoredRawWorkspaceKey ? (
                <WorkspaceButton type="button" appearance="secondaryOutline" onClick={onCopyRawWorkspaceKey}>
                  Copy key
                </WorkspaceButton>
              ) : null}
              <p style={{ ...mutedStyle(), margin: 0 }}>
                Development only. Reads this browser's cached key for import testing.
              </p>
            </div>
            {devStoredRawWorkspaceKey ? (
              <code
                style={{
                  display: "block",
                  maxWidth: "100%",
                  overflowWrap: "anywhere",
                  border: "1px solid var(--workspace-border)",
                  borderRadius: 6,
                  padding: "0.45rem 0.55rem",
                  color: "var(--workspace-text)",
                  background: "rgba(255,255,255,0.035)",
                  fontSize: "0.76rem",
                  lineHeight: 1.4,
                }}
              >
                {devStoredRawWorkspaceKey.rawWorkspaceKey}
              </code>
            ) : (
              <p style={{ ...mutedStyle(), margin: 0 }}>
                No cached raw key for this workspace/version in this browser.
              </p>
            )}
            {devStoredRawWorkspaceKey ? (
              <p style={{ ...mutedStyle(), margin: 0 }}>
                Expires {new Date(devStoredRawWorkspaceKey.expiresAt).toLocaleString()}
              </p>
            ) : null}
            {rawWorkspaceKeyMessage ? (
              <p style={{ ...mutedStyle(), margin: 0 }}>
                {rawWorkspaceKeyMessage}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <WorkspaceAllowedViewersPanel viewers={viewers} />
    </section>
  );
}

function PreferencesSettingsPanel() {
  const { actualRole } = useCenterSession();
  const [mode, setMode] = useWorkspaceFriendDisplayMode();
  const modeControlsEnabled = useWorkspaceFriendDisplayModeControlsEnabled();
  const [visualOverrides, setVisualOverrides] = useWorkspaceVisualOverrides(actualRole);
  const promiseModal = useModal(CENTER_PROMISE_MODAL_ID);
  const showVisualOverrideWarning = visualOverrides.hasOverride;

  return (
    <section style={{ display: "grid", gap: "1rem" }}>
      {modeControlsEnabled ? (
        <div
          style={{
            display: "grid",
            gap: "0.45rem",
          }}
        >
          <div style={{ display: "grid", gap: "0.35rem" }}>
            <strong style={{ color: "var(--workspace-text)", fontSize: "0.98rem" }}>People mode</strong>
            <p style={{ ...mutedStyle(), margin: 0 }}>
              Choose how people and AI helpers appear in collaboration surfaces.
            </p>
          </div>

          <WorkspaceTabButtonGroup
            idPrefix="workspace-friend-display-mode"
            ariaLabel="People display mode"
            items={WORKSPACE_FRIEND_DISPLAY_MODE_OPTIONS}
            value={mode}
            onChange={(id) => setMode(id as WorkspaceFriendDisplayMode)}
            align="start"
          />
        </div>
      ) : null}

      <div style={{ borderTop: "1px solid var(--workspace-border)", paddingTop: "0.85rem", display: "grid", gap: "0.65rem" }}>
        <div style={{ display: "grid", gap: "0.35rem" }}>
          <strong style={{ color: "var(--workspace-text)", fontSize: "0.98rem" }}>Center Promise</strong>
          <p style={{ ...mutedStyle(), margin: 0 }}>
            Revisit the privacy promise and update your AI setting.
          </p>
        </div>
        <WorkspaceButton
          type="button"
          appearance="primary"
          icon={<FiShield size={15} />}
          onClick={() => promiseModal.open()}
        >
          Review promise
        </WorkspaceButton>
      </div>

      <div style={{ borderTop: "1px solid var(--workspace-border)", paddingTop: "0.85rem", display: "grid", gap: "0.75rem" }}>
        <div style={{ display: "grid", gap: "0.35rem" }}>
          <strong style={{ color: "var(--workspace-text)", fontSize: "0.98rem" }}>Visual overrides</strong>
          <p style={{ ...mutedStyle(), margin: 0 }}>
            Preview workspace chrome as another environment or role.
          </p>
        </div>

        <WorkspaceFormField
          label="Environment"
          hint={`Actual: ${visualOverrides.actualAppEnv}`}
        >
          <WorkspaceTabButtonGroup
            idPrefix="workspace-visual-environment"
            ariaLabel="Visual environment override"
            items={WORKSPACE_VISUAL_APP_ENV_OPTIONS}
            value={visualOverrides.appEnv}
            onChange={(id) =>
              setVisualOverrides({
                appEnv: id as WorkspaceVisualAppEnvOverride,
                role: visualOverrides.role,
              })
            }
            align="start"
          />
        </WorkspaceFormField>

        <WorkspaceFormField
          label="Role"
          hint={`Actual: ${visualOverrides.actualRole}`}
        >
          <WorkspaceTabButtonGroup
            idPrefix="workspace-visual-role"
            ariaLabel="Visual role override"
            items={WORKSPACE_VISUAL_ROLE_OPTIONS}
            value={visualOverrides.role}
            onChange={(id) =>
              setVisualOverrides({
                appEnv: visualOverrides.appEnv,
                role: id as WorkspaceVisualRoleOverride,
              })
            }
            align="start"
          />
        </WorkspaceFormField>

        {showVisualOverrideWarning ? (
          <p style={{ ...mutedStyle(), margin: 0, color: "var(--center-brand-gold-bright)" }} role="note">
            Visual overrides can make the app behave weirdly or inconsistently. They only change frontend presentation and access chrome.
          </p>
        ) : null}
      </div>
    </section>
  );
}

function ProviderSettingsPanel() {
  return (
    <section style={{ display: "grid", gap: "0.85rem" }}>
      <div style={{ display: "grid", gap: "0.35rem" }}>
        <strong style={{ color: "var(--workspace-text)", fontSize: "0.98rem" }}>Workspace AI providers</strong>
        <p style={{ ...mutedStyle(), margin: 0 }}>
          Shared OpenRouter and FAL keys for this workspace.
        </p>
      </div>
      <OpenRouterTokenAdminPanel compact idPrefix="workspace-settings-provider" />
    </section>
  );
}

function ProfileSettingsPanel() {
  const actions = useActions();
  const profileQuery = useActionQuery<"center.workspace.profile.get", undefined, WorkspaceProfilePayload>(
    "center.workspace.profile.get",
    undefined,
  );
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [copyState, setCopyState] = useState<"idle" | "copied">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!profileQuery.data?.profile) {
      return;
    }
    setUsername(profileQuery.data.profile.username?.trim() || "");
    setDisplayName(profileQuery.data.profile.displayName?.trim() || "");
    setAvatarUrl(profileQuery.data.profile.avatarUrl?.trim() || "");
  }, [profileQuery.data?.profile]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    const nextUsername = username.trim().replace(/^@+/, "").toLowerCase();
    if (!nextUsername) {
      setErrorMessage("Set a username so people can add you by username.");
      return;
    }
    try {
      await actions.run({
        action: "center.workspace.profile.update",
        opts: {
          username: nextUsername,
          displayName: displayName.trim() || undefined,
          avatarUrl: avatarUrl.trim(),
        },
      });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function onCopyUsername() {
    const currentUsername = profileQuery.data?.profile?.username?.trim() || "";
    const copied = await copyText(currentUsername ? `@${currentUsername}` : "");
    if (!copied) {
      return;
    }
    setCopyState("copied");
    window.setTimeout(() => setCopyState("idle"), 1400);
  }

  if (profileQuery.isPending && !profileQuery.data) {
    return <p style={{ ...mutedStyle(), margin: 0 }}>Loading profile…</p>;
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} style={{ display: "grid", gap: "0.9rem" }}>
      <div style={{ display: "grid", gap: "0.35rem" }}>
        <strong style={{ color: "var(--workspace-text)", fontSize: "0.98rem" }}>Profile</strong>
        <p style={{ ...mutedStyle(), margin: 0 }}>
          Set the username people can use to add you from the friends screen.
        </p>
      </div>

      <WorkspaceFormField label="Username">
        <WorkspaceUsernameInput
          value={username}
          onChange={(event) => setUsername(event.currentTarget.value)}
          placeholder="your_name"
        />
      </WorkspaceFormField>

      <WorkspaceFormField label="Display name">
        <WorkspaceTextInput
          value={displayName}
          onChange={(event) => setDisplayName(event.currentTarget.value)}
          placeholder="Your name"
        />
      </WorkspaceFormField>

      <WorkspaceFormField label="Profile picture URL">
        <WorkspaceTextInput
          value={avatarUrl}
          onChange={(event) => setAvatarUrl(event.currentTarget.value)}
          placeholder="https://example.com/avatar.png"
        />
      </WorkspaceFormField>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem" }}>
        <WorkspaceButton type="submit" appearance="primary" disabled={actions.isPending}>
          Save profile
        </WorkspaceButton>
        <WorkspaceButton
          type="button"
          appearance="secondaryOutline"
          onClick={() => void onCopyUsername()}
          disabled={!profileQuery.data?.profile?.username}
        >
          {copyState === "copied"
            ? "Copied"
            : profileQuery.data?.profile?.username
              ? `Copy @${profileQuery.data.profile.username}`
              : "Copy username"}
        </WorkspaceButton>
      </div>

      {profileQuery.data?.profile?.clerkUserId ? (
        <p style={{ ...mutedStyle(), margin: 0 }}>Account: {profileQuery.data.profile.clerkUserId}</p>
      ) : null}
      {errorMessage ? (
        <WorkspaceErrorToast actionName="workspace.settings.profile" message={errorMessage} />
      ) : null}
    </form>
  );
}

export function CenterWorkspaceSettingsDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<WorkspaceSettingsTab>("access");

  useEffect(() => {
    if (!open) {
      setTab("access");
    }
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <WorkspaceModalDialog
      open={open}
      onClose={onClose}
      title="Settings"
      overlayStyle={settingsOverlayStyle()}
      panelStyle={settingsDialogStyle()}
      headerEnd={
        <WorkspaceButton aria-label="Close settings" onClick={onClose} appearance="chrome" type="button">
          <FiX size={16} />
        </WorkspaceButton>
      }
    >
      {workspaceSettingsTabItems.length > 1 ? (
        <WorkspaceTabButtonGroup
          idPrefix="workspace-settings"
          ariaLabel="Settings sections"
          items={workspaceSettingsTabItems}
          value={tab}
          onChange={(id) => setTab(id as WorkspaceSettingsTab)}
          align="start"
        />
      ) : null}

      {tab === "access" ? (
        <AccessSettingsPanel />
      ) : tab === "profile" ? (
        <ProfileSettingsPanel />
      ) : tab === "providers" ? (
        <ProviderSettingsPanel />
      ) : (
        <PreferencesSettingsPanel />
      )}
    </WorkspaceModalDialog>
  );
}
