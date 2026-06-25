import {
  initialProtectedStorageBootstrapState,
  type ProtectedStorageBootstrapState,
} from "@center/openclaw/features/storage/types/protected-storage-bootstrap";

const SESSION_KEY = "center.protectedStorage.bootstrap.v1";

/**
 * Session-local fallback for TRF-022 when the workspace API is unavailable or Clerk is off.
 * `CenterProtectedStorageBanner` loads server state first when Clerk is configured.
 */
export function getCenterProtectedStorageBootstrapState(): ProtectedStorageBootstrapState {
  if (typeof sessionStorage === "undefined") {
    return initialProtectedStorageBootstrapState();
  }
  const raw = sessionStorage.getItem(SESSION_KEY);
  if (!raw) {
    return initialProtectedStorageBootstrapState();
  }
  try {
    const parsed = JSON.parse(raw) as ProtectedStorageBootstrapState;
    if (parsed.phase === "not_enabled") {
      return parsed;
    }
    if (parsed.phase === "needs_user_secret") {
      return parsed;
    }
    if (
      parsed.phase === "ready" &&
      typeof parsed.wrappedContentKeyRef === "string" &&
      typeof parsed.userSecretFingerprint === "string" &&
      typeof parsed.establishedAtMs === "number"
    ) {
      return parsed;
    }
  } catch {
    // ignore malformed
  }
  return initialProtectedStorageBootstrapState();
}

/** Persist bootstrap completion for this browser tab (mock / dev seam only). */
export function setCenterProtectedStorageBootstrapState(state: ProtectedStorageBootstrapState): void {
  if (typeof sessionStorage === "undefined") {
    return;
  }
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
}
