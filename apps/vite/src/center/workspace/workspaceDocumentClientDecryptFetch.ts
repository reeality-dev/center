import { ensureProtectedStorageAgentBrowserAutoUnlock } from "./protectedStorageAgentBrowserAutoUnlock.js";

const RAW_WORKSPACE_KEY_STORAGE_KEY = "center.workspace.rawWorkspaceKey.v1";
const ACTION_PATH_SUFFIX = "/action";
const DOCUMENTS_GET_ACTION = "center.workspace.documents.get";
const DOCUMENTS_ENCRYPTED_GET_ACTION = "center.workspace.documents.encrypted.get";
const WORKSPACE_HEADER = "x-center-workspace-id";

type InstalledFetchState = {
  originalFetch: typeof fetch;
};

type EncryptedDocumentEnvelope = {
  version?: unknown;
  kind?: unknown;
  algorithm?: unknown;
  keyVersion?: unknown;
  iv?: unknown;
  ciphertext?: unknown;
};

type EncryptedDocumentRecord = {
  revisionId?: unknown;
  revisionCreatedAt?: unknown;
  envelope?: unknown;
};

const globals = globalThis as typeof globalThis & {
  __centerWorkspaceDocumentClientDecryptFetch?: InstalledFetchState;
};

function base64UrlToBytes(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function base64UrlToArrayBuffer(value: string): ArrayBuffer {
  return bytesToArrayBuffer(base64UrlToBytes(value));
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

function requestMethod(input: RequestInfo | URL, init?: RequestInit): string {
  return (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
}

function requestHeaders(input: RequestInfo | URL, init?: RequestInit): Headers {
  const headers = new Headers(typeof input === "object" && "headers" in input ? input.headers : undefined);
  new Headers(init?.headers).forEach((value, key) => {
    headers.set(key, value);
  });
  return headers;
}

function isActionRequest(input: RequestInfo | URL, init?: RequestInit): boolean {
  if (requestMethod(input, init) !== "POST") return false;
  try {
    return new URL(requestUrl(input), window.location.href).pathname.endsWith(ACTION_PATH_SUFFIX);
  } catch {
    return false;
  }
}

function readStringBody(init?: RequestInit): string | null {
  return typeof init?.body === "string" ? init.body : null;
}

function readRawWorkspaceKey(input: {
  workspaceId: string | null;
  keyVersion: number;
}): string | null {
  const workspaceId = input.workspaceId?.trim() ?? "";
  if (!workspaceId) return null;
  try {
    const parsed = JSON.parse(localStorage.getItem(RAW_WORKSPACE_KEY_STORAGE_KEY) ?? "null") as
      | {
          workspaceId?: unknown;
          keyVersion?: unknown;
          rawWorkspaceKey?: unknown;
          expiresAt?: unknown;
        }
      | null;
    if (
      parsed?.workspaceId === workspaceId &&
      parsed.keyVersion === input.keyVersion &&
      typeof parsed.rawWorkspaceKey === "string" &&
      parsed.rawWorkspaceKey.trim() &&
      typeof parsed.expiresAt === "number" &&
      parsed.expiresAt > Date.now() + 5_000
    ) {
      return parsed.rawWorkspaceKey;
    }
  } catch {}
  return null;
}

async function decryptDocumentSnapshot(input: {
  workspaceId: string | null;
  envelope: EncryptedDocumentEnvelope;
}): Promise<Record<string, unknown>> {
  const envelope = input.envelope;
  if (
    envelope.version !== 1 ||
    envelope.kind !== "center.workspace.document.encrypted.v1" ||
    envelope.algorithm !== "AES-GCM-256" ||
    typeof envelope.keyVersion !== "number" ||
    typeof envelope.iv !== "string" ||
    typeof envelope.ciphertext !== "string"
  ) {
    throw new Error("Invalid encrypted document envelope.");
  }
  const rawWorkspaceKey = readRawWorkspaceKey({
    workspaceId: input.workspaceId,
    keyVersion: envelope.keyVersion,
  });
  if (rawWorkspaceKey == null) {
    throw new Error("Workspace key is not unlocked in this browser.");
  }
  const key = await crypto.subtle.importKey(
    "raw",
    base64UrlToArrayBuffer(rawWorkspaceKey),
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64UrlToArrayBuffer(envelope.iv) },
    key,
    base64UrlToArrayBuffer(envelope.ciphertext),
  );
  const decoded = new TextDecoder().decode(plaintext);
  const snapshot = JSON.parse(decoded) as unknown;
  if (snapshot == null || typeof snapshot !== "object") {
    throw new Error("Invalid decrypted document snapshot.");
  }
  return snapshot as Record<string, unknown>;
}

async function decryptDocumentsResult(input: {
  workspaceId: string | null;
  result: unknown;
}): Promise<Record<string, unknown>> {
  if (input.result == null || typeof input.result !== "object") {
    throw new Error("Invalid encrypted documents response.");
  }
  const result = input.result as Record<string, unknown>;
  const encryptedDocuments = Array.isArray(result.documents) ? result.documents : [];
  const documents = await Promise.all(
    encryptedDocuments.map(async (value) => {
      if (value == null || typeof value !== "object") {
        throw new Error("Invalid encrypted document record.");
      }
      const record = value as EncryptedDocumentRecord;
      if (record.envelope == null || typeof record.envelope !== "object") {
        throw new Error("Invalid encrypted document record.");
      }
      const snapshot = await decryptDocumentSnapshot({
        workspaceId: input.workspaceId,
        envelope: record.envelope as EncryptedDocumentEnvelope,
      });
      return {
        ...snapshot,
        currentRevisionId: typeof record.revisionId === "string" ? record.revisionId : null,
        currentRevisionCreatedAt:
          typeof record.revisionCreatedAt === "string" ? record.revisionCreatedAt : null,
      };
    }),
  );
  return {
    exists: result.exists === true,
    documents,
    layout: result.layout ?? null,
    ...(typeof result.updatedAt === "string" ? { updatedAt: result.updatedAt } : {}),
  };
}

function jsonResponse(payload: Record<string, unknown>, init: ResponseInit): Response {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.delete("Content-Length");
  return new Response(JSON.stringify(payload), {
    ...init,
    headers,
  });
}

export function installWorkspaceDocumentClientDecryptFetch(): () => void {
  if (
    typeof window === "undefined" ||
    typeof localStorage === "undefined" ||
    crypto.subtle == null
  ) {
    return () => {};
  }
  if (globals.__centerWorkspaceDocumentClientDecryptFetch != null) {
    return () => {};
  }
  const originalFetch = window.fetch.bind(window);
  globals.__centerWorkspaceDocumentClientDecryptFetch = { originalFetch };
  window.fetch = async (input, init) => {
    if (!isActionRequest(input, init)) {
      return originalFetch(input, init);
    }
    const body = readStringBody(init);
    if (body == null) {
      return originalFetch(input, init);
    }
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(body) as Record<string, unknown>;
    } catch {
      return originalFetch(input, init);
    }
    if (payload.action !== DOCUMENTS_GET_ACTION) {
      return originalFetch(input, init);
    }
    const headers = requestHeaders(input, init);
    const requestId = headers.get("x-request-id") ?? headers.get("x-correlation-id") ?? "";
    const encryptedPayload = JSON.stringify({
      ...payload,
      action: DOCUMENTS_ENCRYPTED_GET_ACTION,
    });
    const encryptedResponse = await originalFetch(input, {
      ...init,
      body: encryptedPayload,
    });
    if (!encryptedResponse.ok) {
      return encryptedResponse;
    }
    try {
      const encryptedResult = await encryptedResponse.clone().json();
      const workspaceId = headers.get(WORKSPACE_HEADER);
      try {
        const decrypted = await decryptDocumentsResult({
          workspaceId,
          result: encryptedResult,
        });
        return jsonResponse(decrypted, {
          status: encryptedResponse.status,
          statusText: encryptedResponse.statusText,
          headers: encryptedResponse.headers,
        });
      } catch (firstDecryptError) {
        const ensured = await ensureProtectedStorageAgentBrowserAutoUnlock({
          workspaceId: workspaceId ?? undefined,
        });
        if (ensured.ok) {
          const decrypted = await decryptDocumentsResult({
            workspaceId,
            result: encryptedResult,
          });
          return jsonResponse(decrypted, {
            status: encryptedResponse.status,
            statusText: encryptedResponse.statusText,
            headers: encryptedResponse.headers,
          });
        }
        throw firstDecryptError;
      }
    } catch (error) {
      return jsonResponse(
        {
          error: error instanceof Error ? error.message : String(error),
          code: "WORKSPACE_KEY_NOT_UNLOCKED",
          requestId,
          action: DOCUMENTS_GET_ACTION,
        },
        {
          status: 403,
          statusText: "Forbidden",
          headers: encryptedResponse.headers,
        },
      );
    }
  };
  return () => {
    if (globals.__centerWorkspaceDocumentClientDecryptFetch?.originalFetch === originalFetch) {
      window.fetch = originalFetch;
      delete globals.__centerWorkspaceDocumentClientDecryptFetch;
    }
  };
}
