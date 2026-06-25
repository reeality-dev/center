import { useCallback, useEffect, useMemo, useState } from "react";

import { resolveAppEnv, type AppEnv } from "../../appEnv.js";
import type { CenterRole } from "./types.js";

export type WorkspaceVisualAppEnvOverride = "actual" | "development" | "production";
export type WorkspaceVisualRoleOverride = "actual" | CenterRole;

export type WorkspaceVisualOverrideConfig = {
  appEnv: WorkspaceVisualAppEnvOverride;
  role: WorkspaceVisualRoleOverride;
};

export type ResolvedWorkspaceVisualOverrides = WorkspaceVisualOverrideConfig & {
  actualAppEnv: AppEnv;
  effectiveAppEnv: AppEnv;
  actualRole: CenterRole;
  effectiveRole: CenterRole;
  hasOverride: boolean;
};

export const WORKSPACE_VISUAL_APP_ENV_OPTIONS: readonly { id: WorkspaceVisualAppEnvOverride; label: string }[] = [
  { id: "actual", label: "Actual" },
  { id: "development", label: "Development" },
  { id: "production", label: "Production" },
];

export const WORKSPACE_VISUAL_ROLE_OPTIONS: readonly { id: WorkspaceVisualRoleOverride; label: string }[] = [
  { id: "actual", label: "Actual" },
  { id: "admin", label: "Admin" },
  { id: "user", label: "User" },
];

const STORAGE_KEY = "center.workspace.visualOverrides";
const CHANGE_EVENT = "center:workspace-visual-overrides-change";
const DEFAULT_CONFIG: WorkspaceVisualOverrideConfig = { appEnv: "actual", role: "actual" };

function normalizeAppEnvOverride(value: unknown): WorkspaceVisualAppEnvOverride {
  return value === "development" || value === "production"
    ? value
    : "actual";
}

function normalizeRoleOverride(value: unknown): WorkspaceVisualRoleOverride {
  return value === "admin" || value === "user" ? value : "actual";
}

export function readWorkspaceVisualOverrideConfig(): WorkspaceVisualOverrideConfig {
  if (typeof window === "undefined") {
    return DEFAULT_CONFIG;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) as Partial<WorkspaceVisualOverrideConfig> : null;
    return {
      appEnv: normalizeAppEnvOverride(parsed?.appEnv),
      role: normalizeRoleOverride(parsed?.role),
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function writeWorkspaceVisualOverrideConfig(config: WorkspaceVisualOverrideConfig): void {
  if (typeof window === "undefined") {
    return;
  }
  const next: WorkspaceVisualOverrideConfig = {
    appEnv: normalizeAppEnvOverride(config.appEnv),
    role: normalizeRoleOverride(config.role),
  };
  if (next.appEnv === "actual" && next.role === "actual") {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: next }));
}

export function resolveWorkspaceVisualOverrides(
  actualRole: CenterRole,
  config: WorkspaceVisualOverrideConfig = readWorkspaceVisualOverrideConfig(),
): ResolvedWorkspaceVisualOverrides {
  const actualAppEnv = resolveAppEnv();
  const appEnv = normalizeAppEnvOverride(config.appEnv);
  const role = normalizeRoleOverride(config.role);
  return {
    appEnv,
    role,
    actualAppEnv,
    effectiveAppEnv: appEnv === "actual" ? actualAppEnv : appEnv,
    actualRole,
    effectiveRole: role === "actual" ? actualRole : role,
    hasOverride: appEnv !== "actual" || role !== "actual",
  };
}

export function useWorkspaceVisualOverrides(
  actualRole: CenterRole,
): [ResolvedWorkspaceVisualOverrides, (config: WorkspaceVisualOverrideConfig) => void] {
  const [config, setConfig] = useState<WorkspaceVisualOverrideConfig>(() => readWorkspaceVisualOverrideConfig());

  useEffect(() => {
    const onChange = () => setConfig(readWorkspaceVisualOverrideConfig());
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, []);

  const writeConfig = useCallback((next: WorkspaceVisualOverrideConfig) => {
    writeWorkspaceVisualOverrideConfig(next);
  }, []);

  return [
    useMemo(() => resolveWorkspaceVisualOverrides(actualRole, config), [actualRole, config]),
    writeConfig,
  ];
}
