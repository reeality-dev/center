import { WORKSPACE_RECOVERY_SUBJECT_ID } from "@center/openclaw/features/storage/types/workspace-keyring";

import {
  notifyProtectedStorageAccessChanged,
  type ProtectedStorageBootstrapPutBody,
} from "./protectedStorageBootstrapApi.js";

const RECOVERY_WRAP_PREFIX = "recovery-pbkdf2-sha256";
const RECOVERY_WRAP_VERSION = "v1";
const RECOVERY_KDF_ITERATIONS = 210_000;
const RECOVERY_PHRASE_WORD_COUNT = 12;
const RECOVERY_PHRASE_WORDS = [
  "amber", "anchor", "april", "arrow", "atlas", "aurora", "bamboo", "beacon",
  "birch", "blade", "blossom", "bluejay", "branch", "breeze", "brook", "candle",
  "canyon", "caramel", "cedar", "chalk", "cinder", "circle", "cliff", "clover",
  "cobalt", "comet", "copper", "coral", "cotton", "crown", "crystal", "daisy",
  "delta", "dove", "drift", "dune", "ember", "falcon", "fern", "field",
  "finch", "flame", "flora", "forest", "frost", "garden", "glade", "glimmer",
  "granite", "grove", "harbor", "harvest", "hazel", "hearth", "heron", "honey",
  "horizon", "iris", "island", "jade", "juniper", "kernel", "lagoon", "lantern",
  "laurel", "leaf", "linen", "lilac", "lotus", "lumen", "maple", "meadow",
  "meridian", "meteor", "mist", "moon", "morning", "moss", "mountain", "nectar",
  "north", "oak", "oasis", "olive", "opal", "orbit", "orchard", "otter",
  "paddle", "paper", "pebble", "petal", "pine", "planet", "plum", "prairie",
  "quartz", "raven", "reef", "river", "robin", "rose", "saffron", "sail",
  "sage", "scarlet", "shore", "silver", "sky", "solstice", "sparrow", "spruce",
  "star", "stone", "summer", "sunrise", "thicket", "timber", "topaz", "torch",
  "valley", "velvet", "violet", "water", "willow", "wind", "winter", "zephyr",
] as const;

export type PendingWorkspaceRecoveryPhrase = {
  workspaceId: string;
  keyVersion: number;
  recoveryPhrase: string;
  createdAt: number;
};

type WorkspaceRecoveryBootstrapSource = {
  wrappedContentKeyRef: string;
  userSecretFingerprint: string;
  establishedAtMs: number;
  wrappedWorkspaceKey: string;
  wrapIv: string;
  wrappingKeyId: string;
  wrappingKeyKind?: "passkey_prf" | "public_key";
  publicKeyJwk?: JsonWebKey;
  rawWorkspaceKey: string;
};

export type PendingWorkspaceRecoveryBootstrapDraft = {
  workspaceId: string;
  mode: "bootstrap" | "reset";
  recoveryPhrase: string;
  rawWorkspaceKey: string;
  bootstrapBody: ProtectedStorageBootstrapPutBody;
  createdAt: number;
};

let pendingWorkspaceRecoveryPhraseRecord: PendingWorkspaceRecoveryPhrase | null = null;
const pendingWorkspaceRecoveryDrafts = new Map<string, PendingWorkspaceRecoveryBootstrapDraft>();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(value: string): Uint8Array {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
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

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function buildRecoveryWrappingKeyId(fingerprint: string): string {
  return `recovery-phrase-v1:${fingerprint}`;
}

function buildRecoveryWrapIv(input: {
  iterations: number;
  salt: string;
  iv: string;
}): string {
  return `${RECOVERY_WRAP_PREFIX}:${RECOVERY_WRAP_VERSION}:${input.iterations}:${input.salt}:${input.iv}`;
}

function parseRecoveryWrapIv(value: string): {
  iterations: number;
  salt: string;
  iv: string;
} | null {
  const [prefix, version, iterationsRaw, salt, iv] = value.trim().split(":");
  const iterations = Number(iterationsRaw);
  if (
    prefix !== RECOVERY_WRAP_PREFIX ||
    version !== RECOVERY_WRAP_VERSION ||
    !Number.isInteger(iterations) ||
    iterations < 10_000 ||
    !salt?.trim() ||
    !iv?.trim()
  ) {
    return null;
  }
  return {
    iterations,
    salt: salt.trim(),
    iv: iv.trim(),
  };
}

async function sha256Base64Url(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return bytesToBase64Url(new Uint8Array(digest));
}

async function deriveRecoveryWrappingKey(input: {
  recoveryPhrase: string;
  salt: string;
  iterations: number;
}): Promise<CryptoKey> {
  const normalizedPhrase = normalizeWorkspaceRecoveryPhrase(input.recoveryPhrase);
  if (!normalizedPhrase) {
    throw new Error("Enter the recovery phrase for this workspace.");
  }
  const baseKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(normalizedPhrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: base64UrlToArrayBuffer(input.salt),
      iterations: input.iterations,
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export function normalizeWorkspaceRecoveryPhrase(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]+/g, " ")
    .replace(/[-_]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
}

export function generateWorkspaceRecoveryPhrase(): string {
  const words: string[] = [];
  for (let index = 0; index < RECOVERY_PHRASE_WORD_COUNT; index += 1) {
    const wordIndex = crypto.getRandomValues(new Uint32Array(1))[0] % RECOVERY_PHRASE_WORDS.length;
    words.push(RECOVERY_PHRASE_WORDS[wordIndex]!);
  }
  return words.join(" ");
}

export async function createWorkspaceRecoveryWrappedKey(input: {
  rawWorkspaceKey: string;
  recoveryPhrase?: string;
}): Promise<{
  recoveryPhrase: string;
  subjectId: typeof WORKSPACE_RECOVERY_SUBJECT_ID;
  kind: "recovery_key";
  wrappingKeyId: string;
  wrappedWorkspaceKey: string;
  wrapIv: string;
}> {
  const recoveryPhrase = normalizeWorkspaceRecoveryPhrase(
    input.recoveryPhrase?.trim() || generateWorkspaceRecoveryPhrase(),
  );
  const salt = bytesToBase64Url(randomBytes(16));
  const iv = bytesToBase64Url(randomBytes(12));
  const wrappingKey = await deriveRecoveryWrappingKey({
    recoveryPhrase,
    salt,
    iterations: RECOVERY_KDF_ITERATIONS,
  });
  const wrappedWorkspaceKey = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: base64UrlToArrayBuffer(iv) },
    wrappingKey,
    base64UrlToArrayBuffer(input.rawWorkspaceKey),
  );
  const fingerprint = await sha256Base64Url(`${salt}:${recoveryPhrase}`);
  return {
    recoveryPhrase,
    subjectId: WORKSPACE_RECOVERY_SUBJECT_ID,
    kind: "recovery_key",
    wrappingKeyId: buildRecoveryWrappingKeyId(fingerprint),
    wrappedWorkspaceKey: bytesToBase64Url(new Uint8Array(wrappedWorkspaceKey)),
    wrapIv: buildRecoveryWrapIv({
      iterations: RECOVERY_KDF_ITERATIONS,
      salt,
      iv,
    }),
  };
}

export async function unlockWorkspaceWithRecoveryPhrase(input: {
  recoveryPhrase: string;
  wrappedWorkspaceKeys: Array<{
    kind: string;
    wrappingKeyId: string;
    wrappedKey: string;
    wrapIv: string;
  }>;
}): Promise<string> {
  const recoveryPhrase = normalizeWorkspaceRecoveryPhrase(input.recoveryPhrase);
  if (!recoveryPhrase) {
    throw new Error("Enter the recovery phrase for this workspace.");
  }
  const recoveryKeys = input.wrappedWorkspaceKeys.filter((key) => key.kind === "recovery_key");
  if (recoveryKeys.length === 0) {
    throw new Error("This workspace does not have a recovery phrase available.");
  }
  for (const recoveryKey of recoveryKeys) {
    const metadata = parseRecoveryWrapIv(recoveryKey.wrapIv);
    if (metadata == null) {
      continue;
    }
    const fingerprint = await sha256Base64Url(`${metadata.salt}:${recoveryPhrase}`);
    if (recoveryKey.wrappingKeyId !== buildRecoveryWrappingKeyId(fingerprint)) {
      continue;
    }
    const wrappingKey = await deriveRecoveryWrappingKey({
      recoveryPhrase,
      salt: metadata.salt,
      iterations: metadata.iterations,
    });
    try {
      const rawWorkspaceKey = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: base64UrlToArrayBuffer(metadata.iv) },
        wrappingKey,
        base64UrlToArrayBuffer(recoveryKey.wrappedKey),
      );
      return bytesToBase64Url(new Uint8Array(rawWorkspaceKey));
    } catch {
      break;
    }
  }
  throw new Error("That recovery phrase does not match this workspace.");
}

export async function createPendingWorkspaceRecoveryBootstrapDraft(input: {
  workspaceId: string;
  mode?: "bootstrap" | "reset";
  bootstrap: WorkspaceRecoveryBootstrapSource;
}): Promise<PendingWorkspaceRecoveryBootstrapDraft> {
  const workspaceId = input.workspaceId.trim();
  if (!workspaceId) {
    throw new Error("A workspace id is required before preparing recovery setup.");
  }
  const recoveryKey = await createWorkspaceRecoveryWrappedKey({
    rawWorkspaceKey: input.bootstrap.rawWorkspaceKey,
  });
  return {
    workspaceId,
    mode: input.mode ?? "bootstrap",
    recoveryPhrase: recoveryKey.recoveryPhrase,
    rawWorkspaceKey: input.bootstrap.rawWorkspaceKey,
    bootstrapBody: {
      wrappedContentKeyRef: input.bootstrap.wrappedContentKeyRef,
      userSecretFingerprint: input.bootstrap.userSecretFingerprint,
      establishedAtMs: input.bootstrap.establishedAtMs,
      wrappedWorkspaceKey: input.bootstrap.wrappedWorkspaceKey,
      wrapIv: input.bootstrap.wrapIv,
      wrappingKeyId: input.bootstrap.wrappingKeyId,
      wrappingKeyKind: input.bootstrap.wrappingKeyKind,
      publicKeyJwk: input.bootstrap.publicKeyJwk,
      additionalWrappedKeys: [recoveryKey],
    },
    createdAt: Date.now(),
  };
}

export function readPendingWorkspaceRecoveryBootstrapDraft(input: {
  workspaceId?: string;
}): PendingWorkspaceRecoveryBootstrapDraft | null {
  const workspaceId = input.workspaceId?.trim() ?? "";
  if (!workspaceId) {
    return null;
  }
  return pendingWorkspaceRecoveryDrafts.get(workspaceId) ?? null;
}

export function rememberPendingWorkspaceRecoveryBootstrapDraft(
  draft: PendingWorkspaceRecoveryBootstrapDraft,
): void {
  pendingWorkspaceRecoveryDrafts.set(draft.workspaceId, draft);
}

export function clearPendingWorkspaceRecoveryBootstrapDraft(input: {
  workspaceId?: string;
}): void {
  const workspaceId = input.workspaceId?.trim() ?? "";
  if (!workspaceId) {
    return;
  }
  pendingWorkspaceRecoveryDrafts.delete(workspaceId);
}

export function readPendingWorkspaceRecoveryPhrase(input: {
  workspaceId?: string;
  keyVersion?: number;
}): PendingWorkspaceRecoveryPhrase | null {
  const workspaceId = input.workspaceId?.trim() ?? "";
  if (!workspaceId) {
    return null;
  }
  const record = pendingWorkspaceRecoveryPhraseRecord;
  if (
    record?.workspaceId !== workspaceId ||
    (typeof input.keyVersion === "number" && record.keyVersion !== input.keyVersion)
  ) {
    return null;
  }
  return record;
}

export function rememberPendingWorkspaceRecoveryPhrase(
  record: PendingWorkspaceRecoveryPhrase | null,
): void {
  pendingWorkspaceRecoveryPhraseRecord = record;
  notifyProtectedStorageAccessChanged();
}
