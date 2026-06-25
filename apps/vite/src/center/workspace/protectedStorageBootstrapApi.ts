import { runAction } from "@center/center/action-client";
import type { ProtectedStorageBootstrapState } from "@center/openclaw/features/storage/types/protected-storage-bootstrap";
import { readCenterDevClerkUserId } from "./centerDevSession.js";

export type ProtectedStorageBootstrapPutBody = {
  wrappedContentKeyRef: string;
  userSecretFingerprint: string;
  establishedAtMs: number;
  wrappedWorkspaceKey: string;
  wrapIv: string;
  wrappingKeyId: string;
  wrappingKeyKind?: "passkey_prf" | "public_key";
  publicKeyJwk?: JsonWebKey;
  additionalWrappedKeys?: Array<{
    subjectId: string;
    kind: "passkey_prf" | "public_key" | "recovery_key" | "service_delegation";
    wrappingKeyId: string;
    wrappedWorkspaceKey: string;
    wrapIv: string;
  }>;
};

export type ProtectedStorageWrappedWorkspaceKey = {
  keyVersion: number;
  subjectId: string;
  kind: "passkey_prf" | "public_key" | "recovery_key" | "service_delegation";
  wrappingKeyId: string;
  wrappedKey: string;
  wrapIv: string;
  createdAt: number;
};

export type ProtectedStorageBootstrapClientState = ProtectedStorageBootstrapState & {
  hasWrappedWorkspaceKey?: boolean;
  wrappedWorkspaceKeys?: ProtectedStorageWrappedWorkspaceKey[];
};

export type ProtectedStoragePasskeyEnrollmentBody = {
  keyVersion: number;
  userSecretFingerprint: string;
  establishedAtMs: number;
  wrappedWorkspaceKey: string;
  wrapIv: string;
  wrappingKeyId: string;
  wrappingKeyKind?: "passkey_prf" | "public_key";
  publicKeyJwk?: JsonWebKey;
};

export type ProtectedStorageRecoveryKeyEnrollmentBody = {
  keyVersion: number;
  establishedAtMs: number;
  wrappedWorkspaceKey: string;
  wrapIv: string;
  wrappingKeyId: string;
};

export type ProtectedStorageRecipientPublicKeyRegistrationBody = {
  wrappingKeyId: string;
  publicKeyJwk: JsonWebKey;
  createdAt?: number;
};

export type WorkspaceAllowedViewer = {
  subjectId: string;
  displayName: string;
  isOwner: boolean;
  publicKeys: Array<{
    wrappingKeyId: string;
    publicKeyJwk: JsonWebKey;
    createdAt: number;
  }>;
};

export type WorkspaceBackendGrantReceipt = {
  workspaceId: string;
  keyVersion: number;
  grantId: string;
  subjectId: string;
  purpose: "document_read" | "document_write" | "file_read" | "file_write" | "runtime_work";
  issuedAt: number;
  expiresAt: number;
};

export type StoredWorkspaceRawKey = {
  workspaceId: string;
  keyVersion: number;
  subjectId?: string;
  rawWorkspaceKey: string;
  createdAt: number;
  expiresAt: number;
};

export const CENTER_WORKSPACE_BACKEND_GRANT_RECEIPT_KEY =
  "center.workspace.backendGrantReceipt.v1";
export const CENTER_WORKSPACE_RAW_KEY_STORAGE_KEY = "center.workspace.rawWorkspaceKey.v1";
export const CENTER_WORKSPACE_RAW_KEY_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const CENTER_PROTECTED_STORAGE_ACCESS_CHANGED_EVENT =
  "center:protected-storage-access-changed";

let lastProtectedStorageActionError: string | null = null;

function resolveCurrentWorkspaceAccessSubjectId(): string | null {
  if (typeof window !== "undefined") {
    const surfacedSession = window.__surfacedCtx?.["center-session"]?.ctx as
      | {
          clerkUserId?: unknown;
          viewerProfile?: {
            clerkUserId?: unknown;
          } | null;
        }
      | undefined;
    const surfacedClerkUserId =
      typeof surfacedSession?.clerkUserId === "string" ? surfacedSession.clerkUserId.trim() : "";
    if (surfacedClerkUserId !== "") {
      return surfacedClerkUserId;
    }
    const viewerClerkUserId =
      typeof surfacedSession?.viewerProfile?.clerkUserId === "string"
        ? surfacedSession.viewerProfile.clerkUserId.trim()
        : "";
    if (viewerClerkUserId !== "") {
      return viewerClerkUserId;
    }
  }
  return readCenterDevClerkUserId();
}

function resolveWorkspaceAccessSubjectId(subjectId?: string): string | null {
  const explicit = subjectId?.trim() ?? "";
  if (explicit !== "") {
    return explicit;
  }
  return resolveCurrentWorkspaceAccessSubjectId();
}

function formatProtectedStorageActionError(error: unknown): string {
  const body = typeof error === "object" && error != null ? (error as { body?: unknown }).body : null;
  if (body != null && typeof body === "object") {
    const bodyError = (body as { error?: unknown }).error;
    const code = (body as { code?: unknown }).code;
    if (typeof bodyError === "string" && bodyError.trim()) {
      return typeof code === "string" && code.trim()
        ? `${bodyError.trim()} (${code.trim()})`
        : bodyError.trim();
    }
  }
  return error instanceof Error ? error.message : String(error);
}

function rememberProtectedStorageActionError(error: unknown): void {
  lastProtectedStorageActionError = formatProtectedStorageActionError(error);
}

function clearProtectedStorageActionError(): void {
  lastProtectedStorageActionError = null;
}

export function getLastProtectedStorageActionError(): string | null {
  return lastProtectedStorageActionError;
}

export function notifyProtectedStorageAccessChanged(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent(CENTER_PROTECTED_STORAGE_ACCESS_CHANGED_EVENT));
}

export function subscribeProtectedStorageAccessChanged(listener: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  window.addEventListener(CENTER_PROTECTED_STORAGE_ACCESS_CHANGED_EVENT, listener);
  return () => window.removeEventListener(CENTER_PROTECTED_STORAGE_ACCESS_CHANGED_EVENT, listener);
}

export function readStoredWorkspaceBackendGrantReceipt(input: {
  workspaceId?: string;
  keyVersion?: number;
  subjectId?: string;
}): WorkspaceBackendGrantReceipt | null {
  const subjectId = resolveWorkspaceAccessSubjectId(input.subjectId);
  if (
    typeof localStorage === "undefined" ||
    !input.workspaceId ||
    typeof input.keyVersion !== "number" ||
    !subjectId
  ) {
    return null;
  }
  try {
    const parsed = JSON.parse(localStorage.getItem(CENTER_WORKSPACE_BACKEND_GRANT_RECEIPT_KEY) ?? "null") as Partial<WorkspaceBackendGrantReceipt> | null;
    if (
      parsed?.workspaceId === input.workspaceId &&
      parsed.keyVersion === input.keyVersion &&
      parsed.subjectId === subjectId &&
      parsed.purpose === "runtime_work" &&
      typeof parsed.expiresAt === "number" &&
      parsed.expiresAt > Date.now() + 5_000
    ) {
      return parsed as WorkspaceBackendGrantReceipt;
    }
  } catch {}
  return null;
}

export function readStoredWorkspaceBackendGrantReceiptForWorkspace(input: {
  workspaceId?: string;
  subjectId?: string;
}): WorkspaceBackendGrantReceipt | null {
  const workspaceId = input.workspaceId?.trim() ?? "";
  const subjectId = resolveWorkspaceAccessSubjectId(input.subjectId);
  if (typeof localStorage === "undefined" || !workspaceId || !subjectId) {
    return null;
  }
  try {
    const parsed = JSON.parse(localStorage.getItem(CENTER_WORKSPACE_BACKEND_GRANT_RECEIPT_KEY) ?? "null") as Partial<WorkspaceBackendGrantReceipt> | null;
    if (
      parsed?.workspaceId === workspaceId &&
      parsed.subjectId === subjectId &&
      parsed.purpose === "runtime_work" &&
      typeof parsed.grantId === "string" &&
      parsed.grantId.trim() &&
      typeof parsed.expiresAt === "number" &&
      parsed.expiresAt > Date.now() + 5_000
    ) {
      return parsed as WorkspaceBackendGrantReceipt;
    }
  } catch {}
  return null;
}

export function rememberWorkspaceBackendGrantReceipt(receipt: WorkspaceBackendGrantReceipt | null): void {
  if (typeof localStorage === "undefined") {
    return;
  }
  try {
    if (receipt == null) {
      localStorage.removeItem(CENTER_WORKSPACE_BACKEND_GRANT_RECEIPT_KEY);
    } else {
      localStorage.setItem(CENTER_WORKSPACE_BACKEND_GRANT_RECEIPT_KEY, JSON.stringify(receipt));
    }
    notifyProtectedStorageAccessChanged();
  } catch {}
}

export function readStoredWorkspaceRawKey(input: {
  workspaceId?: string;
  keyVersion?: number;
  subjectId?: string;
}): StoredWorkspaceRawKey | null {
  const subjectId = resolveWorkspaceAccessSubjectId(input.subjectId);
  if (
    typeof localStorage === "undefined" ||
    !input.workspaceId ||
    typeof input.keyVersion !== "number" ||
    !subjectId
  ) {
    return null;
  }
  try {
    const parsed = JSON.parse(localStorage.getItem(CENTER_WORKSPACE_RAW_KEY_STORAGE_KEY) ?? "null") as Partial<StoredWorkspaceRawKey> | null;
    if (
      parsed?.workspaceId === input.workspaceId &&
      parsed.keyVersion === input.keyVersion &&
      parsed.subjectId === subjectId &&
      typeof parsed.rawWorkspaceKey === "string" &&
      parsed.rawWorkspaceKey.trim() &&
      typeof parsed.createdAt === "number" &&
      typeof parsed.expiresAt === "number" &&
      parsed.expiresAt > Date.now() + 5_000
    ) {
      return parsed as StoredWorkspaceRawKey;
    }
  } catch {}
  return null;
}

export function rememberWorkspaceRawKey(input: {
  workspaceId?: string;
  keyVersion?: number;
  subjectId?: string;
  rawWorkspaceKey: string;
  ttlMs?: number;
} | null): void {
  if (typeof localStorage === "undefined") {
    return;
  }
  try {
    if (input == null) {
      localStorage.removeItem(CENTER_WORKSPACE_RAW_KEY_STORAGE_KEY);
      notifyProtectedStorageAccessChanged();
      return;
    }
    const subjectId = resolveWorkspaceAccessSubjectId(input.subjectId);
    if (
      !input.workspaceId ||
      typeof input.keyVersion !== "number" ||
      !input.rawWorkspaceKey.trim() ||
      !subjectId
    ) {
      return;
    }
    const ttlMs = Number.isFinite(input.ttlMs) && input.ttlMs! > 0
      ? Math.min(input.ttlMs!, CENTER_WORKSPACE_RAW_KEY_TTL_MS)
      : CENTER_WORKSPACE_RAW_KEY_TTL_MS;
    const createdAt = Date.now();
    const record: StoredWorkspaceRawKey = {
      workspaceId: input.workspaceId,
      keyVersion: input.keyVersion,
      subjectId,
      rawWorkspaceKey: input.rawWorkspaceKey,
      createdAt,
      expiresAt: createdAt + ttlMs,
    };
    localStorage.setItem(CENTER_WORKSPACE_RAW_KEY_STORAGE_KEY, JSON.stringify(record));
    notifyProtectedStorageAccessChanged();
  } catch {}
}

export function parseProtectedStorageBootstrapPayload(
  raw: unknown,
): ProtectedStorageBootstrapClientState | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const o = raw as Record<string, unknown>;
  if (o.error != null && typeof o.error === "string") {
    return null;
  }
  if (o.phase === "not_enabled") {
    return { phase: "not_enabled" };
  }
  if (o.phase === "needs_user_secret") {
    return { phase: "needs_user_secret" };
  }
  if (
    o.phase === "ready" &&
    typeof o.wrappedContentKeyRef === "string" &&
    typeof o.userSecretFingerprint === "string" &&
    typeof o.establishedAtMs === "number"
  ) {
    const wrappedWorkspaceKeys = Array.isArray(o.wrappedWorkspaceKeys)
      ? o.wrappedWorkspaceKeys.flatMap((value): ProtectedStorageWrappedWorkspaceKey[] => {
          if (!value || typeof value !== "object") {
            return [];
          }
          const key = value as Record<string, unknown>;
          if (
            typeof key.keyVersion === "number" &&
            typeof key.subjectId === "string" &&
            (key.kind === "passkey_prf" || key.kind === "public_key" || key.kind === "recovery_key" || key.kind === "service_delegation") &&
            typeof key.wrappingKeyId === "string" &&
            typeof key.wrappedKey === "string" &&
            typeof key.wrapIv === "string" &&
            typeof key.createdAt === "number"
          ) {
            return [{
              keyVersion: key.keyVersion,
              subjectId: key.subjectId,
              kind: key.kind,
              wrappingKeyId: key.wrappingKeyId,
              wrappedKey: key.wrappedKey,
              wrapIv: key.wrapIv,
              createdAt: key.createdAt,
            }];
          }
          return [];
        })
      : undefined;
    return {
      phase: "ready",
      wrappedContentKeyRef: o.wrappedContentKeyRef,
      userSecretFingerprint: o.userSecretFingerprint,
      establishedAtMs: o.establishedAtMs,
      workspaceKeyVersion: typeof o.workspaceKeyVersion === "number" ? o.workspaceKeyVersion : undefined,
      wrappingKeyId: typeof o.wrappingKeyId === "string" ? o.wrappingKeyId : undefined,
      hasWrappedWorkspaceKey: typeof o.hasWrappedWorkspaceKey === "boolean" ? o.hasWrappedWorkspaceKey : undefined,
      wrappedWorkspaceKeys,
    };
  }
  return null;
}

export function readStoredWorkspaceRawKeyForWorkspace(input: {
  workspaceId?: string;
  subjectId?: string;
}): StoredWorkspaceRawKey | null {
  const workspaceId = input.workspaceId?.trim() ?? "";
  const subjectId = resolveWorkspaceAccessSubjectId(input.subjectId);
  if (typeof localStorage === "undefined" || !workspaceId || !subjectId) {
    return null;
  }
  try {
    const parsed = JSON.parse(localStorage.getItem(CENTER_WORKSPACE_RAW_KEY_STORAGE_KEY) ?? "null") as Partial<StoredWorkspaceRawKey> | null;
    if (
      parsed?.workspaceId === workspaceId &&
      parsed.subjectId === subjectId &&
      typeof parsed.rawWorkspaceKey === "string" &&
      parsed.rawWorkspaceKey.trim() &&
      typeof parsed.expiresAt === "number" &&
      parsed.expiresAt > Date.now() + 5_000
    ) {
      return parsed as StoredWorkspaceRawKey;
    }
  } catch {}
  return null;
}

/**
 * Loads bootstrap state through the shared action client.
 * Returns `null` when the request should fall back to session-local state.
 */
export async function fetchProtectedStorageBootstrapState(): Promise<ProtectedStorageBootstrapClientState | null> {
  try {
    const raw = await runAction({
      action: "center.workspace.protectedStorageBootstrap.get",
    }, { suppressErrorToast: true });
    clearProtectedStorageActionError();
    return parseProtectedStorageBootstrapPayload(raw);
  } catch (error) {
    rememberProtectedStorageActionError(error);
    return null;
  }
}

/**
 * Persists completed bootstrap metadata through the shared action client.
 */
export async function putProtectedStorageBootstrapState(opts: {
  body: ProtectedStorageBootstrapPutBody;
}): Promise<ProtectedStorageBootstrapClientState | null> {
  try {
    const raw = await runAction({
      action: "center.workspace.protectedStorageBootstrap.put",
      opts: opts.body,
    }, { suppressErrorToast: true });
    clearProtectedStorageActionError();
    return parseProtectedStorageBootstrapPayload(raw);
  } catch (error) {
    rememberProtectedStorageActionError(error);
    return null;
  }
}

export async function resetProtectedStorageBootstrapState(opts: {
  body: ProtectedStorageBootstrapPutBody;
}): Promise<ProtectedStorageBootstrapClientState | null> {
  try {
    const raw = await runAction({
      action: "center.workspace.protectedStorageBootstrap.reset",
      opts: opts.body,
    }, { suppressErrorToast: true });
    clearProtectedStorageActionError();
    return parseProtectedStorageBootstrapPayload(raw);
  } catch (error) {
    rememberProtectedStorageActionError(error);
    return null;
  }
}

export async function enrollProtectedStoragePasskey(opts: {
  body: ProtectedStoragePasskeyEnrollmentBody;
}): Promise<boolean> {
  try {
    await runAction({
      action: "center.workspace.protectedStorageBootstrap.enrollPasskey",
      opts: opts.body,
    }, { suppressErrorToast: true });
    clearProtectedStorageActionError();
    return true;
  } catch (error) {
    rememberProtectedStorageActionError(error);
    return false;
  }
}

export async function enrollProtectedStorageRecoveryKey(opts: {
  body: ProtectedStorageRecoveryKeyEnrollmentBody;
}): Promise<boolean> {
  try {
    await runAction({
      action: "center.workspace.protectedStorageBootstrap.enrollRecoveryKey",
      opts: opts.body,
    }, { suppressErrorToast: true });
    clearProtectedStorageActionError();
    return true;
  } catch (error) {
    rememberProtectedStorageActionError(error);
    return false;
  }
}

export async function registerProtectedStorageRecipientPublicKey(opts: {
  body: ProtectedStorageRecipientPublicKeyRegistrationBody;
}): Promise<boolean> {
  try {
    await runAction({
      action: "center.workspace.keyring.recipientPublicKey.register",
      opts: opts.body,
    }, { suppressErrorToast: true });
    clearProtectedStorageActionError();
    return true;
  } catch (error) {
    rememberProtectedStorageActionError(error);
    return false;
  }
}

export async function mintWorkspaceBackendGrant(opts: {
  keyVersion: number;
  rawWorkspaceKey: string;
  purpose?: "document_read" | "document_write" | "file_read" | "file_write" | "runtime_work";
  ttlMs?: number;
}): Promise<WorkspaceBackendGrantReceipt | null> {
  try {
    const raw = await runAction({
      action: "center.workspace.keyring.backendGrant.mint",
      opts: {
        keyVersion: opts.keyVersion,
        rawWorkspaceKey: opts.rawWorkspaceKey,
        purpose: opts.purpose ?? "runtime_work",
        ttlMs: opts.ttlMs,
      },
    }, { suppressErrorToast: true });
    if (!raw || typeof raw !== "object") {
      return null;
    }
    const row = raw as Record<string, unknown>;
    if (
      typeof row.workspaceId === "string" &&
      typeof row.keyVersion === "number" &&
      typeof row.grantId === "string" &&
      typeof row.subjectId === "string" &&
      (row.purpose === "document_read" ||
        row.purpose === "document_write" ||
        row.purpose === "file_read" ||
        row.purpose === "file_write" ||
        row.purpose === "runtime_work") &&
      typeof row.issuedAt === "number" &&
      typeof row.expiresAt === "number"
    ) {
      clearProtectedStorageActionError();
      return {
        workspaceId: row.workspaceId,
        keyVersion: row.keyVersion,
        grantId: row.grantId,
        subjectId: row.subjectId,
        purpose: row.purpose,
        issuedAt: row.issuedAt,
        expiresAt: row.expiresAt,
      };
    }
    return null;
  } catch (error) {
    rememberProtectedStorageActionError(error);
    return null;
  }
}

export async function recoverWorkspaceBackendGrantForBrowserEnrollment(opts: {
  purpose?: "document_read" | "document_write" | "file_read" | "file_write" | "runtime_work";
} = {}): Promise<{
  keyVersion: number;
  rawWorkspaceKey: string;
  expiresAt: number;
} | null> {
  try {
    const raw = await runAction({
      action: "center.workspace.keyring.backendGrant.recoverBrowserEnrollment",
      opts: {
        purpose: opts.purpose ?? "runtime_work",
      },
    }, { suppressErrorToast: true });
    if (
      raw &&
      typeof raw === "object" &&
      typeof (raw as { keyVersion?: unknown }).keyVersion === "number" &&
      typeof (raw as { rawWorkspaceKey?: unknown }).rawWorkspaceKey === "string" &&
      typeof (raw as { expiresAt?: unknown }).expiresAt === "number"
    ) {
      clearProtectedStorageActionError();
      return {
        keyVersion: (raw as { keyVersion: number }).keyVersion,
        rawWorkspaceKey: (raw as { rawWorkspaceKey: string }).rawWorkspaceKey,
        expiresAt: (raw as { expiresAt: number }).expiresAt,
      };
    }
  } catch (error) {
    rememberProtectedStorageActionError(error);
    return null;
  }
  return null;
}

export async function fetchWorkspaceAllowedViewers(): Promise<WorkspaceAllowedViewer[]> {
  try {
    const raw = await runAction({
      action: "center.workspace.keyring.allowedViewers",
      opts: {},
    }, { suppressErrorToast: true });
    if (!raw || typeof raw !== "object" || !Array.isArray((raw as { viewers?: unknown }).viewers)) {
      return [];
    }
    clearProtectedStorageActionError();
    return (raw as { viewers: unknown[] }).viewers.flatMap((viewer): WorkspaceAllowedViewer[] => {
      if (!viewer || typeof viewer !== "object") {
        return [];
      }
      const row = viewer as Record<string, unknown>;
      if (typeof row.subjectId !== "string" || typeof row.displayName !== "string") {
        return [];
      }
      const publicKeys = Array.isArray(row.publicKeys)
        ? row.publicKeys.flatMap((key): WorkspaceAllowedViewer["publicKeys"] => {
            if (!key || typeof key !== "object") {
              return [];
            }
            const record = key as Record<string, unknown>;
            if (
              typeof record.wrappingKeyId === "string" &&
              record.publicKeyJwk != null &&
              typeof record.publicKeyJwk === "object" &&
              typeof record.createdAt === "number"
            ) {
              return [{
                wrappingKeyId: record.wrappingKeyId,
                publicKeyJwk: record.publicKeyJwk as JsonWebKey,
                createdAt: record.createdAt,
              }];
            }
            return [];
          })
        : [];
      return [{
        subjectId: row.subjectId,
        displayName: row.displayName,
        isOwner: row.isOwner === true,
        publicKeys,
      }];
    });
  } catch (error) {
    rememberProtectedStorageActionError(error);
    return [];
  }
}
