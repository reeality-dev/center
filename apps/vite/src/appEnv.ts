/** Build-time `APP_ENV` baked from `process.env.APP_ENV` (same resolution as backend). */
const APP_ENV_VALUES = ["development", "staging", "production", "test"] as const;

export type AppEnv = (typeof APP_ENV_VALUES)[number];

function normalizeAppEnv(raw: string | undefined): AppEnv | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return APP_ENV_VALUES.includes(trimmed as AppEnv) ? (trimmed as AppEnv) : null;
}

/** Frozen at build time via Vite `define` — matches backend `resolveAppEnv()`. */
export function resolveAppEnv(): AppEnv {
  return normalizeAppEnv(__CENTER_APP_ENV__) ?? "production";
}

export function isDevelopmentAppEnv(): boolean {
  return resolveAppEnv() === "development";
}

export function isProductionAppEnv(): boolean {
  return resolveAppEnv() === "production";
}

export function isNonProductionAppEnv(): boolean {
  return resolveAppEnv() !== "production";
}
