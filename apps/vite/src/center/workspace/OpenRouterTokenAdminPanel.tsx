import { runAction } from "@center/center/action-client";
import { useCallback, useEffect, useState, type CSSProperties } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";

import { useCenterSession } from "./CenterSessionContext.js";

const muted: CSSProperties = {
  color: "#94a3b8",
  fontSize: "0.9rem",
  marginTop: "0.35rem",
};

const labelStyle: CSSProperties = {
  display: "block",
  fontSize: "0.8rem",
  fontWeight: 600,
  color: "#cbd5e1",
  marginBottom: "0.35rem",
};

const inputStyle: CSSProperties = {
  width: "min(100%, 28rem)",
  boxSizing: "border-box",
  padding: "0.45rem 0.6rem",
  borderRadius: "0.375rem",
  border: "1px solid #252528",
  background: "rgba(15, 23, 42, 0.9)",
  color: "#e2e8f0",
};

type OpenRouterUsageState = {
  settings?: {
    openRouterCreditLimitUsd?: number | null;
    conversationLimitUsd?: number | null;
  };
  totals?: {
    estimatedCostUsd?: number;
    providerCallCount?: number;
    cacheHitCount?: number;
    recordedTurnCount?: number;
    promptTokens?: number;
    uncachedPromptTokens?: number;
    cachedPromptTokens?: number;
    completionTokens?: number;
    cachedOutputTokens?: number;
  };
  conversations?: Array<{
    conversationId: string;
    title: string;
    estimatedCostUsd?: number;
    providerCallCount?: number;
    cacheHitCount?: number;
    recordedTurnCount?: number;
    turns?: Array<{
      turnId: string;
      model: string;
      promptTokens: number;
      uncachedPromptTokens: number;
      cachedPromptTokens: number;
      completionTokens: number;
      cachedOutputTokens: number;
      estimatedCostUsd: number;
      providerCallCount: number;
      cacheHit: boolean;
    }>;
  }>;
};

type FalSettingsState = {
  configured?: boolean;
  last4?: string;
  imageModel?: "fal-ai/nano-banana-pro" | "openai/gpt-image-2";
};

const falImageModelOptions: Array<{ value: NonNullable<FalSettingsState["imageModel"]>; label: string }> = [
  { value: "fal-ai/nano-banana-pro", label: "Nano Banana Pro" },
  { value: "openai/gpt-image-2", label: "GPT Image 2" },
];

function formatUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "No limit";
  }
  return `$${value.toFixed(value >= 1 ? 2 : 4)}`;
}

function parseLimitInput(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * Minimal workspace UI for TRF-002 (workspace OpenRouter token).
 * Uses the shared action client while the API resolves the local Center request context.
 */
export function OpenRouterTokenAdminPanel({
  compact = false,
  autoRefresh = true,
  idPrefix = "workspace-provider-panel",
}: {
  compact?: boolean;
  autoRefresh?: boolean;
  idPrefix?: string;
}) {
  const { workspace } = useCenterSession();
  const [token, setToken] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ configured: boolean; last4?: string } | null>(null);
  const [usage, setUsage] = useState<OpenRouterUsageState | null>(null);
  const [workspaceLimit, setWorkspaceLimit] = useState("");
  const [conversationLimit, setConversationLimit] = useState("");
  const [falToken, setFalToken] = useState("");
  const [falSettings, setFalSettings] = useState<FalSettingsState | null>(null);
  const [falImageModel, setFalImageModel] = useState<NonNullable<FalSettingsState["imageModel"]>>(
    "fal-ai/nano-banana-pro",
  );
  const workspaceId = workspace?.id?.trim() ?? "";
  const openRouterTokenInputId = `${idPrefix}-or-token`;
  const falTokenInputId = `${idPrefix}-fal-token`;
  const falImageModelInputId = `${idPrefix}-fal-image-model`;
  const workspaceLimitInputId = `${idPrefix}-workspace-limit`;
  const conversationLimitInputId = `${idPrefix}-conversation-limit`;

  const refresh = useCallback(async () => {
    if (!workspaceId.trim()) {
      setNotice("Workspace context is not available for this session.");
      setMeta(null);
      return;
    }
    setNotice(null);
    try {
      const data = (await runAction({
        action: "center.workspace.openrouterToken.get",
      })) as { configured?: boolean; last4?: string };
      setMeta({ configured: !!data.configured, last4: data.last4 });
      const usageData = (await runAction({
        action: "center.workspace.openrouterUsage.get",
      })) as OpenRouterUsageState;
      setUsage(usageData);
      const nextWorkspaceLimit = usageData.settings?.openRouterCreditLimitUsd;
      const nextConversationLimit = usageData.settings?.conversationLimitUsd;
      setWorkspaceLimit(nextWorkspaceLimit == null ? "" : String(nextWorkspaceLimit));
      setConversationLimit(nextConversationLimit == null ? "" : String(nextConversationLimit));
      const falData = (await runAction({
        action: "center.workspace.falSettings.get",
      })) as FalSettingsState;
      setFalSettings(falData);
      setFalImageModel(falData.imageModel ?? "fal-ai/nano-banana-pro");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
      setMeta(null);
      setUsage(null);
      setFalSettings(null);
    }
  }, [workspaceId]);

  useEffect(() => {
    if (!autoRefresh) return;
    void refresh();
  }, [autoRefresh, refresh]);

  async function saveToken() {
    if (!workspaceId.trim()) {
      setNotice("Workspace context is not available for this session.");
      return;
    }
    setNotice(null);
    try {
      await runAction({
        action: "center.workspace.openrouterToken.save",
        opts: { token: token.trim() },
      });
      setToken("");
      setNotice("Token saved.");
      await refresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    }
  }

  async function removeToken() {
    if (!workspaceId.trim()) {
      setNotice("Workspace context is not available for this session.");
      return;
    }
    setNotice(null);
    try {
      await runAction({
        action: "center.workspace.openrouterToken.delete",
      });
      setNotice("Token removed.");
      await refresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    }
  }

  async function saveFalToken() {
    if (!workspaceId.trim()) {
      setNotice("Workspace context is not available for this session.");
      return;
    }
    setNotice(null);
    try {
      await runAction({
        action: "center.workspace.falSettings.saveKey",
        opts: { token: falToken.trim() },
      });
      setFalToken("");
      setNotice("FAL key saved.");
      await refresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    }
  }

  async function removeFalToken() {
    if (!workspaceId.trim()) {
      setNotice("Workspace context is not available for this session.");
      return;
    }
    setNotice(null);
    try {
      await runAction({
        action: "center.workspace.falSettings.deleteKey",
      });
      setNotice("FAL key removed.");
      await refresh();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    }
  }

  async function saveFalSettings() {
    if (!workspaceId.trim()) {
      setNotice("Workspace context is not available for this session.");
      return;
    }
    setNotice(null);
    try {
      const data = (await runAction({
        action: "center.workspace.falSettings.update",
        opts: { imageModel: falImageModel },
      })) as FalSettingsState;
      setFalSettings(data);
      setNotice("Image model saved.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    }
  }

  async function saveUsageSettings() {
    if (!workspaceId.trim()) {
      setNotice("Workspace context is not available for this session.");
      return;
    }
    setNotice(null);
    try {
      const nextUsage = (await runAction({
        action: "center.workspace.openrouterUsage.settings.update",
        opts: {
          openRouterCreditLimitUsd: parseLimitInput(workspaceLimit),
          conversationLimitUsd: parseLimitInput(conversationLimit),
        },
      })) as OpenRouterUsageState;
      setUsage(nextUsage);
      setNotice("Limits saved.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <div style={{ maxWidth: compact ? "100%" : "40rem", display: "flex", flexDirection: "column", gap: "0.65rem" }}>
      {!compact ? (
        <p style={{ ...muted, marginTop: 0, marginBottom: 0 }}>
          OpenRouter key (encrypted when server key is set). Prefix{" "}
          <code style={{ color: "#cbd5e1" }}>sk-or-</code>.
        </p>
      ) : (
        <p style={{ ...muted, marginTop: 0, marginBottom: 0, fontSize: "0.82rem" }}>
          Prefix <code style={{ color: "#cbd5e1" }}>sk-or-</code>
        </p>
      )}

      {!compact ? (
        <div style={inputStyle}>
          <div style={{ fontSize: "0.9rem" }}>{workspace?.name ?? "—"}</div>
          <div style={{ ...muted, marginTop: "0.15rem", fontFamily: "ui-monospace, monospace", fontSize: "0.78rem" }}>
            {workspaceId || "—"}
          </div>
        </div>
      ) : null}

      <div>
        <label htmlFor={openRouterTokenInputId} style={labelStyle}>
          OpenRouter token
        </label>
        <input
          id={openRouterTokenInputId}
          name={openRouterTokenInputId}
          type="password"
          autoComplete="off"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="sk-or-v1-…"
          style={inputStyle}
        />
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
        <WorkspaceButton type="button" appearance="openRouterPanel" onClick={() => void refresh()}>
          Refresh
        </WorkspaceButton>
        <WorkspaceButton type="button" appearance="openRouterPanel" onClick={() => void saveToken()}>
          Save
        </WorkspaceButton>
        <WorkspaceButton type="button" appearance="openRouterPanel" onClick={() => void removeToken()}>
          Remove
        </WorkspaceButton>
      </div>

      {notice != null && notice !== "" ? (
        <p style={{ ...muted, color: "#e2e8f0", margin: 0 }} role="status">
          {notice}
        </p>
      ) : null}

      {meta != null ? (
        <p style={{ ...muted, color: "var(--center-brand-jade)", margin: 0, fontSize: compact ? "0.82rem" : undefined }}>
          {meta.configured ? `OK · …${meta.last4 ?? "?"}` : "Not set"}
        </p>
      ) : null}

      <div style={{ borderTop: "1px solid rgba(148, 163, 184, 0.16)", paddingTop: "0.65rem", display: "grid", gap: "0.55rem" }}>
        <div>
          <label htmlFor={falTokenInputId} style={labelStyle}>
            FAL_KEY
          </label>
          <input
            id={falTokenInputId}
            name={falTokenInputId}
            type="password"
            autoComplete="off"
            value={falToken}
            onChange={(e) => setFalToken(e.target.value)}
            placeholder="key_id:key_secret"
            style={inputStyle}
          />
        </div>
        <div>
          <label htmlFor={falImageModelInputId} style={labelStyle}>
            Image model
          </label>
          <select
            id={falImageModelInputId}
            name={falImageModelInputId}
            value={falImageModel}
            onChange={(e) => setFalImageModel(e.target.value as NonNullable<FalSettingsState["imageModel"]>)}
            style={inputStyle}
          >
            {falImageModelOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
          <WorkspaceButton type="button" appearance="openRouterPanel" onClick={() => void saveFalToken()}>
            Save FAL_KEY
          </WorkspaceButton>
          <WorkspaceButton type="button" appearance="openRouterPanel" onClick={() => void removeFalToken()}>
            Remove
          </WorkspaceButton>
          <WorkspaceButton type="button" appearance="openRouterPanel" onClick={() => void saveFalSettings()}>
            Save model
          </WorkspaceButton>
        </div>
        {falSettings != null ? (
          <p style={{ ...muted, color: "var(--center-brand-jade)", margin: 0, fontSize: compact ? "0.82rem" : undefined }}>
            {falSettings.configured ? `FAL OK · …${falSettings.last4 ?? "?"}` : "FAL not set"} ·{" "}
            {falImageModelOptions.find((option) => option.value === (falSettings.imageModel ?? falImageModel))?.label ??
              "Nano Banana Pro"}
          </p>
        ) : null}
      </div>

      <div style={{ display: "grid", gap: "0.55rem", marginTop: compact ? "0.1rem" : "0.35rem" }}>
        <div style={{ display: "grid", gap: "0.2rem" }}>
          <span style={labelStyle}>Usage</span>
          <span style={{ ...muted, marginTop: 0 }}>
            {formatUsd(usage?.totals?.estimatedCostUsd)} used ·{" "}
            {usage?.totals?.providerCallCount ?? 0} provider calls ·{" "}
            {usage?.totals?.cacheHitCount ?? 0} cache hits
          </span>
          {!compact ? (
            <span style={{ ...muted, marginTop: 0, fontSize: "0.78rem" }}>
              {(usage?.totals?.promptTokens ?? 0).toLocaleString()} in ·{" "}
              {(usage?.totals?.cachedPromptTokens ?? 0).toLocaleString()} cached in ·{" "}
              {(usage?.totals?.completionTokens ?? 0).toLocaleString()} out ·{" "}
              {(usage?.totals?.cachedOutputTokens ?? 0).toLocaleString()} cached out ·{" "}
              {usage?.totals?.recordedTurnCount ?? 0} turns
            </span>
          ) : null}
        </div>

        {!compact && usage?.conversations?.length ? (
          <div style={{ display: "grid", gap: "0.35rem" }}>
            <span style={labelStyle}>Chats</span>
            {usage.conversations.slice(0, 6).map((conversation) => {
              const latestTurn = conversation.turns?.[0];
              return (
                <div
                  key={conversation.conversationId}
                  style={{
                    display: "grid",
                    gap: "0.15rem",
                    padding: "0.4rem 0",
                    borderTop: "1px solid rgba(148, 163, 184, 0.12)",
                  }}
                >
                  <div style={{ display: "flex", gap: "0.45rem", justifyContent: "space-between", minWidth: 0 }}>
                    <span style={{ color: "#e2e8f0", fontSize: "0.84rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {conversation.title || conversation.conversationId}
                    </span>
                    <span style={{ ...muted, marginTop: 0, fontSize: "0.76rem", whiteSpace: "nowrap" }}>
                      {formatUsd(conversation.estimatedCostUsd)} · {conversation.recordedTurnCount ?? 0} turns
                    </span>
                  </div>
                  <span style={{ ...muted, marginTop: 0, fontSize: "0.76rem" }}>
                    {latestTurn?.model ?? "—"} · {(latestTurn?.promptTokens ?? 0).toLocaleString()} in ·{" "}
                    {(latestTurn?.cachedPromptTokens ?? 0).toLocaleString()} cached in ·{" "}
                    {(latestTurn?.completionTokens ?? 0).toLocaleString()} out ·{" "}
                    {(latestTurn?.cachedOutputTokens ?? 0).toLocaleString()} cached out ·{" "}
                    {latestTurn?.cacheHit ? "cache hit" : `${latestTurn?.providerCallCount ?? 0} provider calls`}
                  </span>
                </div>
              );
            })}
          </div>
        ) : null}

        <div style={{ display: "grid", gap: "0.45rem" }}>
          <label htmlFor={workspaceLimitInputId} style={labelStyle}>
            Workspace credit limit
          </label>
          <input
            id={workspaceLimitInputId}
            name={workspaceLimitInputId}
            inputMode="decimal"
            value={workspaceLimit}
            onChange={(e) => setWorkspaceLimit(e.target.value)}
            placeholder="No limit"
            style={inputStyle}
          />
          <label htmlFor={conversationLimitInputId} style={labelStyle}>
            Conversation limit
          </label>
          <input
            id={conversationLimitInputId}
            name={conversationLimitInputId}
            inputMode="decimal"
            value={conversationLimit}
            onChange={(e) => setConversationLimit(e.target.value)}
            placeholder="No limit"
            style={inputStyle}
          />
          <WorkspaceButton type="button" appearance="openRouterPanel" onClick={() => void saveUsageSettings()}>
            Save limits
          </WorkspaceButton>
        </div>
      </div>
    </div>
  );
}
