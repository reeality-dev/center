import { isDevelopmentAppEnv } from "../../appEnv.js";
import {
  describeDevelopmentPseudoPasskeySetupDetail,
  describeNativePasskeySetupDetail,
  passkeyCredentialCreateFailedMessage,
  passkeyCredentialMissingMessage,
} from "./workspacePasskeyCopy.js";
import {
  requestCenterPasskeySimulationPrompt,
  type CenterPasskeySimulationPromptIntent,
} from "./workspacePasskeySimulationPrompt.js";

export type StoredPrfCredential = {
  credentialId: string;
  salt: string;
  wrappedContentKey: string;
  wrapIv: string;
};

export type StoredRecipientCredential = {
  format: "center.workspace.recipient-key.v1";
  secretKind?: "passkey_prf" | "development_pseudo";
  credentialId: string;
  salt: string;
  recipientKeyId: string;
  publicKeyJwk: JsonWebKey;
  wrappedPrivateKeyJwk: string;
  privateKeyWrapIv: string;
};

type PublicKeyCredentialWithPrf = PublicKeyCredential & {
  getClientExtensionResults(): {
    prf?: {
      results?: {
        first?: BufferSource;
      };
    };
  };
};

export const CENTER_PASSKEY_PRF_TEST_STORAGE_KEY = "center.passkeyPrfTest.v1";
const CENTER_AGENT_BROWSER_PASSKEY_PRF_MOCK_DISABLE_KEY =
  "center.agentBrowserPasskeyPrfMock.disabled";
const CENTER_DEVELOPMENT_PSEUDO_PASSKEY_FORCE_KEY =
  "center.developmentPseudoPasskey.enabled";
const CENTER_DEVELOPMENT_PSEUDO_PASSKEY_KEY_PREFIX =
  "center-development-pseudo-passkey-v1";
const CENTER_DEVELOPMENT_NATIVE_PASSKEY_TIMEOUT_MS = 60_000;
const developmentPseudoSessionWrappingKeys = new Map<string, CryptoKey>();

export type CenterPasskeySetupMode =
  | { kind: "native"; isDevelopmentFallback: false }
  | { kind: "development_pseudo"; isDevelopmentFallback: true }
  | { kind: "unavailable"; isDevelopmentFallback: false };

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function pseudoPasskeyCacheKey(input: {
  credentialId: string;
  salt: string;
}): string {
  return `${input.credentialId}:${input.salt}`;
}

function readPseudoPasskeySessionWrappingKey(input: {
  credentialId: string;
  salt: string;
}): CryptoKey | null {
  return developmentPseudoSessionWrappingKeys.get(pseudoPasskeyCacheKey(input)) ?? null;
}

function rememberPseudoPasskeySessionWrappingKey(input: {
  credentialId: string;
  salt: string;
  wrappingKey: CryptoKey;
}): void {
  developmentPseudoSessionWrappingKeys.set(
    pseudoPasskeyCacheKey(input),
    input.wrappingKey,
  );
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

function readStoredPrfCredential(): StoredPrfCredential | null {
  if (typeof localStorage === "undefined") {
    return null;
  }
  const raw = localStorage.getItem(CENTER_PASSKEY_PRF_TEST_STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<StoredPrfCredential>;
    if (
      typeof parsed.credentialId === "string" &&
      typeof parsed.salt === "string" &&
      typeof parsed.wrappedContentKey === "string" &&
      typeof parsed.wrapIv === "string"
    ) {
      return {
        credentialId: parsed.credentialId,
        salt: parsed.salt,
        wrappedContentKey: parsed.wrappedContentKey,
        wrapIv: parsed.wrapIv,
      };
    }
  } catch {
    return null;
  }
  return null;
}

function readStoredRecipientCredential(): StoredRecipientCredential | null {
  if (typeof localStorage === "undefined") {
    return null;
  }
  const raw = localStorage.getItem(CENTER_PASSKEY_PRF_TEST_STORAGE_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<StoredRecipientCredential>;
    if (
      parsed.format === "center.workspace.recipient-key.v1" &&
      typeof parsed.credentialId === "string" &&
      typeof parsed.salt === "string" &&
      typeof parsed.recipientKeyId === "string" &&
      parsed.publicKeyJwk != null &&
      typeof parsed.publicKeyJwk === "object" &&
      typeof parsed.wrappedPrivateKeyJwk === "string" &&
      typeof parsed.privateKeyWrapIv === "string"
    ) {
      return {
        format: "center.workspace.recipient-key.v1",
        secretKind:
          parsed.secretKind === "development_pseudo" || parsed.secretKind === "passkey_prf"
            ? parsed.secretKind
            : undefined,
        credentialId: parsed.credentialId,
        salt: parsed.salt,
        recipientKeyId: parsed.recipientKeyId,
        publicKeyJwk: parsed.publicKeyJwk,
        wrappedPrivateKeyJwk: parsed.wrappedPrivateKeyJwk,
        privateKeyWrapIv: parsed.privateKeyWrapIv,
      };
    }
  } catch {
    return null;
  }
  return null;
}

function requirePrfResult(credential: PublicKeyCredential): ArrayBuffer {
  const extensions = (credential as PublicKeyCredentialWithPrf).getClientExtensionResults();
  const result = extensions.prf?.results?.first;
  if (!result) {
    throw new Error("This passkey did not return a PRF result.");
  }
  if (result instanceof ArrayBuffer) {
    return result;
  }
  const copy = new Uint8Array(result.byteLength);
  copy.set(new Uint8Array(result.buffer, result.byteOffset, result.byteLength));
  return copy.buffer;
}

async function importAesKey(keyMaterial: ArrayBuffer): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", keyMaterial, { name: "AES-GCM" }, false, ["decrypt"]);
}

async function importWrappingAesKey(keyMaterial: ArrayBuffer): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", keyMaterial, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function exportAesKey(key: CryptoKey): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.exportKey("raw", key));
}

async function generateWorkspaceKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

async function generateRecipientKeyPair(): Promise<CryptoKeyPair> {
  return crypto.subtle.generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"],
  );
}

async function importRecipientPublicKey(publicKeyJwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "jwk",
    publicKeyJwk,
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["encrypt"],
  );
}

async function importRecipientPrivateKey(privateKeyJwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "jwk",
    privateKeyJwk,
    { name: "RSA-OAEP", hash: "SHA-256" },
    false,
    ["decrypt"],
  );
}

async function sha256Base64Url(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return bytesToBase64Url(new Uint8Array(digest));
}

function isLocalBrowserTestOrigin(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname === "[::1]" ||
    window.location.hostname === "::1"
  );
}

function hasNativePasskeyPrfSurface(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof crypto !== "undefined" &&
    typeof crypto.subtle !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.credentials !== "undefined" &&
    typeof PublicKeyCredential !== "undefined"
  );
}

export function isCenterAgentBrowserPasskeyPrfMockEnabled(): boolean {
  if (!isDevelopmentAppEnv()) {
    return false;
  }
  if (
    typeof window === "undefined" ||
    typeof navigator === "undefined" ||
    typeof crypto === "undefined" ||
    typeof crypto.subtle === "undefined" ||
    !isLocalBrowserTestOrigin()
  ) {
    return false;
  }
  try {
    if (window.localStorage.getItem(CENTER_AGENT_BROWSER_PASSKEY_PRF_MOCK_DISABLE_KEY) === "1") {
      return false;
    }
  } catch {
    return false;
  }
  return navigator.webdriver === true;
}

export function isCenterDevelopmentPseudoPasskeyAvailable(): boolean {
  return (
    isDevelopmentAppEnv() &&
    typeof window !== "undefined" &&
    typeof crypto !== "undefined" &&
    typeof crypto.subtle !== "undefined" &&
    typeof localStorage !== "undefined" &&
    isLocalBrowserTestOrigin()
  );
}

export function isCenterDevelopmentPseudoPasskeyFallbackForced(): boolean {
  if (!isCenterDevelopmentPseudoPasskeyAvailable()) {
    return false;
  }
  try {
    return window.localStorage.getItem(CENTER_DEVELOPMENT_PSEUDO_PASSKEY_FORCE_KEY) === "1";
  } catch {
    return false;
  }
}

export function enableCenterDevelopmentPseudoPasskeyFallback(): boolean {
  if (!isCenterDevelopmentPseudoPasskeyAvailable()) {
    return false;
  }
  try {
    window.localStorage.setItem(CENTER_DEVELOPMENT_PSEUDO_PASSKEY_FORCE_KEY, "1");
    return true;
  } catch {
    return false;
  }
}

function shouldUseCenterDevelopmentPseudoPasskey(): boolean {
  return (
    isCenterDevelopmentPseudoPasskeyFallbackForced() ||
    (isCenterDevelopmentPseudoPasskeyAvailable() && !hasNativePasskeyPrfSurface())
  );
}

function shouldCreateCenterDevelopmentPseudoPasskey(): boolean {
  return isCenterAgentBrowserPasskeyPrfMockEnabled() || shouldUseCenterDevelopmentPseudoPasskey();
}

export function getCenterPasskeySetupMode(): CenterPasskeySetupMode {
  if (shouldCreateCenterDevelopmentPseudoPasskey()) {
    return { kind: "development_pseudo", isDevelopmentFallback: true };
  }
  if (hasNativePasskeyPrfSurface()) {
    return { kind: "native", isDevelopmentFallback: false };
  }
  if (isCenterDevelopmentPseudoPasskeyAvailable()) {
    return { kind: "development_pseudo", isDevelopmentFallback: true };
  }
  return { kind: "unavailable", isDevelopmentFallback: false };
}

export function describeCenterPasskeySetupMode(mode: CenterPasskeySetupMode): string {
  if (mode.kind === "development_pseudo") {
    return describeDevelopmentPseudoPasskeySetupDetail();
  }
  if (mode.kind === "unavailable") {
    return "This browser does not support workspace passkeys.";
  }
  return describeNativePasskeySetupDetail();
}

async function deriveDevelopmentPseudoWrappingKey(input: {
  credentialId: string;
  salt: string;
}): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(
      `${CENTER_DEVELOPMENT_PSEUDO_PASSKEY_KEY_PREFIX}:${input.credentialId}:${input.salt}`,
    ),
  );
  return importWrappingAesKey(digest);
}

async function withDevelopmentNativePasskeyTimeout<T>(operation: Promise<T>, label: string): Promise<T> {
  if (!isDevelopmentAppEnv() || !isCenterDevelopmentPseudoPasskeyAvailable()) {
    return operation;
  }
  return Promise.race([
    operation,
    new Promise<T>((_, reject) => {
      window.setTimeout(() => {
        reject(new Error(`${label} did not complete in this testing browser.`));
      }, CENTER_DEVELOPMENT_NATIVE_PASSKEY_TIMEOUT_MS);
    }),
  ]);
}

async function requestPseudoPasskeyPrompt(intent: CenterPasskeySimulationPromptIntent): Promise<void> {
  await requestCenterPasskeySimulationPrompt({ intent });
}

export async function deriveCenterPasskeyPrfWrappingKey(input: {
  credentialId: string;
  salt: string;
  secretKind?: StoredRecipientCredential["secretKind"];
}): Promise<CryptoKey> {
  if (input.secretKind === "development_pseudo") {
    if (!isCenterDevelopmentPseudoPasskeyAvailable()) {
      throw new Error("Development pseudo passkeys are only enabled in local development.");
    }
    const cached = readPseudoPasskeySessionWrappingKey(input);
    if (cached) {
      return cached;
    }
    await requestPseudoPasskeyPrompt("get");
    const wrappingKey = await deriveDevelopmentPseudoWrappingKey(input);
    rememberPseudoPasskeySessionWrappingKey({ ...input, wrappingKey });
    return wrappingKey;
  }
  if (isCenterAgentBrowserPasskeyPrfMockEnabled()) {
    const cached = readPseudoPasskeySessionWrappingKey(input);
    if (cached) {
      return cached;
    }
    await requestPseudoPasskeyPrompt("get");
    const wrappingKey = await deriveDevelopmentPseudoWrappingKey(input);
    rememberPseudoPasskeySessionWrappingKey({ ...input, wrappingKey });
    return wrappingKey;
  }
  const credential = await withDevelopmentNativePasskeyTimeout(
    navigator.credentials.get({
      publicKey: {
        challenge: randomBytes(32),
        allowCredentials: [
          {
            id: base64UrlToArrayBuffer(input.credentialId),
            type: "public-key",
            transports: ["internal"],
          },
        ],
        userVerification: "required",
        extensions: {
          prf: {
            eval: {
              first: base64UrlToArrayBuffer(input.salt),
            },
          },
        },
      } as PublicKeyCredentialRequestOptions,
    }),
    "Native passkey unlock",
  );
  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error(passkeyCredentialMissingMessage());
  }
  return importAesKey(requirePrfResult(credential));
}

export async function createCenterPasskeyPrfCredential(): Promise<{
  credentialId: string;
  salt: string;
  wrappingKey: CryptoKey;
}> {
  const salt = randomBytes(32);
  if (shouldCreateCenterDevelopmentPseudoPasskey()) {
    const credentialId = bytesToBase64Url(randomBytes(32));
    const encodedSalt = bytesToBase64Url(salt);
    await requestPseudoPasskeyPrompt("create");
    const wrappingKey = await deriveDevelopmentPseudoWrappingKey({
      credentialId,
      salt: encodedSalt,
    });
    rememberPseudoPasskeySessionWrappingKey({
      credentialId,
      salt: encodedSalt,
      wrappingKey,
    });
    return {
      credentialId,
      salt: encodedSalt,
      wrappingKey,
    };
  }
  const credential = await withDevelopmentNativePasskeyTimeout(
    navigator.credentials.create({
      publicKey: {
        challenge: randomBytes(32),
        rp: {
          name: "Center workspace",
        },
        user: {
          id: bytesToArrayBuffer(randomBytes(32)),
          name: "center-workspace-passkey",
          displayName: "Center Workspace",
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          residentKey: "required",
          requireResidentKey: true,
          userVerification: "required",
        },
        attestation: "none",
        extensions: {
          prf: {
            eval: {
              first: bytesToArrayBuffer(salt),
            },
          },
        },
      } as PublicKeyCredentialCreationOptions,
    }),
    "Native passkey setup",
  );
  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error(passkeyCredentialCreateFailedMessage());
  }
  const extensions = (credential as PublicKeyCredentialWithPrf).getClientExtensionResults();
  if (!extensions.prf?.results?.first) {
    throw new Error("The created passkey did not return a PRF result.");
  }
  return {
    credentialId: bytesToBase64Url(new Uint8Array(credential.rawId)),
    salt: bytesToBase64Url(salt),
    wrappingKey: await importWrappingAesKey(requirePrfResult(credential)),
  };
}

export async function wrapRawWorkspaceKeyForRecipientPublicKey(input: {
  rawWorkspaceKey: string;
  publicKeyJwk: JsonWebKey;
}): Promise<{ wrappedWorkspaceKey: string; wrapIv: string }> {
  const publicKey = await importRecipientPublicKey(input.publicKeyJwk);
  const wrapped = await crypto.subtle.encrypt(
    { name: "RSA-OAEP" },
    publicKey,
    base64UrlToArrayBuffer(input.rawWorkspaceKey),
  );
  return {
    wrappedWorkspaceKey: bytesToBase64Url(new Uint8Array(wrapped)),
    wrapIv: "rsa-oaep",
  };
}

async function wrapRecipientPrivateKey(input: {
  privateKeyJwk: JsonWebKey;
  wrappingKey: CryptoKey;
}): Promise<{ wrappedPrivateKeyJwk: string; privateKeyWrapIv: string }> {
  const iv = randomBytes(12);
  const encoded = new TextEncoder().encode(JSON.stringify(input.privateKeyJwk));
  const wrapped = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: bytesToArrayBuffer(iv) },
    input.wrappingKey,
    bytesToArrayBuffer(encoded),
  );
  return {
    wrappedPrivateKeyJwk: bytesToBase64Url(new Uint8Array(wrapped)),
    privateKeyWrapIv: bytesToBase64Url(iv),
  };
}

async function unwrapRecipientPrivateKey(input: {
  stored: StoredRecipientCredential;
  wrappingKey: CryptoKey;
}): Promise<CryptoKey> {
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64UrlToArrayBuffer(input.stored.privateKeyWrapIv) },
    input.wrappingKey,
    base64UrlToArrayBuffer(input.stored.wrappedPrivateKeyJwk),
  );
  return importRecipientPrivateKey(JSON.parse(new TextDecoder().decode(decrypted)) as JsonWebKey);
}

async function decryptRecipientWrappedWorkspaceKey(input: {
  privateKey: CryptoKey;
  wrappedWorkspaceKey: string;
}): Promise<string> {
  const rawWorkspaceKey = await crypto.subtle.decrypt(
    { name: "RSA-OAEP" },
    input.privateKey,
    base64UrlToArrayBuffer(input.wrappedWorkspaceKey),
  );
  return bytesToBase64Url(new Uint8Array(rawWorkspaceKey));
}

async function verifyWrappedContentKey(input: {
  wrappingKey: CryptoKey;
  wrappedContentKey: string;
  wrapIv: string;
}): Promise<void> {
  await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64UrlToArrayBuffer(input.wrapIv) },
    input.wrappingKey,
    base64UrlToArrayBuffer(input.wrappedContentKey),
  );
}

export function canUseCenterPasskeyPrfUnlock(): boolean {
  if (isCenterAgentBrowserPasskeyPrfMockEnabled() || shouldUseCenterDevelopmentPseudoPasskey()) {
    return true;
  }
  return hasNativePasskeyPrfSurface();
}

export function hasCenterPasskeyPrfCredential(): boolean {
  return readStoredRecipientCredential() != null || readStoredPrfCredential() != null;
}

export function hasCenterWorkspaceDeviceKeyCredential(): boolean {
  return readStoredRecipientCredential() != null;
}

export function getCenterWorkspaceRecipientKeyId(): string | null {
  return readStoredRecipientCredential()?.recipientKeyId ?? null;
}

export async function createCenterWorkspacePasskeyPrfBootstrap(): Promise<{
  wrappedContentKeyRef: string;
  userSecretFingerprint: string;
  establishedAtMs: number;
  wrappedWorkspaceKey: string;
  wrapIv: string;
  wrappingKeyId: string;
  wrappingKeyKind: "public_key";
  publicKeyJwk: JsonWebKey;
  rawWorkspaceKey: string;
}> {
  if (!canUseCenterPasskeyPrfUnlock()) {
    throw new Error("This browser does not expose WebAuthn PRF support.");
  }
  const usingDevelopmentPseudoPasskey = shouldCreateCenterDevelopmentPseudoPasskey();
  if (!usingDevelopmentPseudoPasskey && !window.isSecureContext) {
    throw new Error("Workspace passkey bootstrap needs HTTPS or localhost.");
  }
  if (!usingDevelopmentPseudoPasskey && window.location.hostname === "127.0.0.1") {
    throw new Error("Passkey PRF needs localhost rather than 127.0.0.1.");
  }
  const passkey = await createCenterPasskeyPrfCredential();
  const workspaceKey = await generateWorkspaceKey();
  const rawWorkspaceKey = bytesToBase64Url(await exportAesKey(workspaceKey));
  const recipientKeyPair = await generateRecipientKeyPair();
  const publicKeyJwk = await crypto.subtle.exportKey("jwk", recipientKeyPair.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey("jwk", recipientKeyPair.privateKey);
  const fingerprint = await sha256Base64Url(`${passkey.credentialId}:${passkey.salt}`);
  const wrappingKeyId = `recipient-rsa-oaep:${fingerprint}`;
  const wrapped = await wrapRawWorkspaceKeyForRecipientPublicKey({
    rawWorkspaceKey,
    publicKeyJwk,
  });
  const wrappedPrivateKey = await wrapRecipientPrivateKey({
    privateKeyJwk,
    wrappingKey: passkey.wrappingKey,
  });
  const stored: StoredRecipientCredential = {
    format: "center.workspace.recipient-key.v1",
    secretKind: shouldCreateCenterDevelopmentPseudoPasskey() ? "development_pseudo" : "passkey_prf",
    credentialId: passkey.credentialId,
    salt: passkey.salt,
    recipientKeyId: wrappingKeyId,
    publicKeyJwk,
    wrappedPrivateKeyJwk: wrappedPrivateKey.wrappedPrivateKeyJwk,
    privateKeyWrapIv: wrappedPrivateKey.privateKeyWrapIv,
  };
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(CENTER_PASSKEY_PRF_TEST_STORAGE_KEY, JSON.stringify(stored));
  }
  return {
    wrappedContentKeyRef: wrappingKeyId,
    userSecretFingerprint: fingerprint,
    establishedAtMs: Date.now(),
    wrappedWorkspaceKey: wrapped.wrappedWorkspaceKey,
    wrapIv: wrapped.wrapIv,
    wrappingKeyId,
    wrappingKeyKind: "public_key",
    publicKeyJwk,
    rawWorkspaceKey,
  };
}

export async function createCenterWorkspaceStoredRecipientBootstrap(): Promise<{
  wrappedContentKeyRef: string;
  userSecretFingerprint: string;
  establishedAtMs: number;
  wrappedWorkspaceKey: string;
  wrapIv: string;
  wrappingKeyId: string;
  wrappingKeyKind: "public_key";
  publicKeyJwk: JsonWebKey;
  rawWorkspaceKey: string;
}> {
  const stored = readStoredRecipientCredential();
  if (stored == null) {
    throw new Error("Set up this device key before creating workspace encryption.");
  }
  const workspaceKey = await generateWorkspaceKey();
  const rawWorkspaceKey = bytesToBase64Url(await exportAesKey(workspaceKey));
  const wrapped = await wrapRawWorkspaceKeyForRecipientPublicKey({
    rawWorkspaceKey,
    publicKeyJwk: stored.publicKeyJwk,
  });
  const fingerprint = await sha256Base64Url(`${stored.credentialId}:${stored.salt}`);
  return {
    wrappedContentKeyRef: stored.recipientKeyId,
    userSecretFingerprint: fingerprint,
    establishedAtMs: Date.now(),
    wrappedWorkspaceKey: wrapped.wrappedWorkspaceKey,
    wrapIv: wrapped.wrapIv,
    wrappingKeyId: stored.recipientKeyId,
    wrappingKeyKind: "public_key",
    publicKeyJwk: stored.publicKeyJwk,
    rawWorkspaceKey,
  };
}

export async function createCenterWorkspacePasskeyPrfEnrollment(input: {
  rawWorkspaceKey: string;
  keyVersion: number;
}): Promise<{
  keyVersion: number;
  userSecretFingerprint: string;
  establishedAtMs: number;
  wrappedWorkspaceKey: string;
  wrapIv: string;
  wrappingKeyId: string;
  wrappingKeyKind: "public_key";
  publicKeyJwk: JsonWebKey;
}> {
  if (!Number.isInteger(input.keyVersion) || input.keyVersion < 1) {
    throw new Error("Workspace key version is required before enrolling another passkey.");
  }
  if (!input.rawWorkspaceKey.trim()) {
    throw new Error("An unlocked workspace key is required before enrolling another passkey.");
  }
  if (!canUseCenterPasskeyPrfUnlock()) {
    throw new Error("This browser does not expose WebAuthn PRF support.");
  }
  const usingDevelopmentPseudoPasskey = shouldCreateCenterDevelopmentPseudoPasskey();
  if (!usingDevelopmentPseudoPasskey && !window.isSecureContext) {
    throw new Error("Workspace passkey enrollment needs HTTPS or localhost.");
  }
  if (!usingDevelopmentPseudoPasskey && window.location.hostname === "127.0.0.1") {
    throw new Error("Passkey PRF needs localhost rather than 127.0.0.1.");
  }

  const passkey = await createCenterPasskeyPrfCredential();
  const recipientKeyPair = await generateRecipientKeyPair();
  const publicKeyJwk = await crypto.subtle.exportKey("jwk", recipientKeyPair.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey("jwk", recipientKeyPair.privateKey);
  const wrapped = await wrapRawWorkspaceKeyForRecipientPublicKey({
    rawWorkspaceKey: input.rawWorkspaceKey,
    publicKeyJwk,
  });
  const fingerprint = await sha256Base64Url(`${passkey.credentialId}:${passkey.salt}`);
  const wrappingKeyId = `recipient-rsa-oaep:${fingerprint}`;
  const wrappedPrivateKey = await wrapRecipientPrivateKey({
    privateKeyJwk,
    wrappingKey: passkey.wrappingKey,
  });
  const stored: StoredRecipientCredential = {
    format: "center.workspace.recipient-key.v1",
    secretKind: shouldCreateCenterDevelopmentPseudoPasskey() ? "development_pseudo" : "passkey_prf",
    credentialId: passkey.credentialId,
    salt: passkey.salt,
    recipientKeyId: wrappingKeyId,
    publicKeyJwk,
    wrappedPrivateKeyJwk: wrappedPrivateKey.wrappedPrivateKeyJwk,
    privateKeyWrapIv: wrappedPrivateKey.privateKeyWrapIv,
  };
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(CENTER_PASSKEY_PRF_TEST_STORAGE_KEY, JSON.stringify(stored));
  }
  return {
    keyVersion: input.keyVersion,
    userSecretFingerprint: fingerprint,
    establishedAtMs: Date.now(),
    wrappedWorkspaceKey: wrapped.wrappedWorkspaceKey,
    wrapIv: wrapped.wrapIv,
    wrappingKeyId,
    wrappingKeyKind: "public_key",
    publicKeyJwk,
  };
}

export async function createCenterWorkspaceStoredRecipientKeyEnrollment(input: {
  rawWorkspaceKey: string;
  keyVersion: number;
}): Promise<{
  keyVersion: number;
  userSecretFingerprint: string;
  establishedAtMs: number;
  wrappedWorkspaceKey: string;
  wrapIv: string;
  wrappingKeyId: string;
  wrappingKeyKind: "public_key";
  publicKeyJwk: JsonWebKey;
}> {
  if (!Number.isInteger(input.keyVersion) || input.keyVersion < 1) {
    throw new Error("Workspace key version is required before enrolling this browser.");
  }
  if (!input.rawWorkspaceKey.trim()) {
    throw new Error("An unlocked workspace key is required before enrolling this browser.");
  }
  const stored = readStoredRecipientCredential();
  if (stored == null) {
    throw new Error("Set up this browser passkey before connecting it to a workspace.");
  }
  const wrapped = await wrapRawWorkspaceKeyForRecipientPublicKey({
    rawWorkspaceKey: input.rawWorkspaceKey,
    publicKeyJwk: stored.publicKeyJwk,
  });
  const fingerprint = await sha256Base64Url(`${stored.credentialId}:${stored.salt}`);
  return {
    keyVersion: input.keyVersion,
    userSecretFingerprint: fingerprint,
    establishedAtMs: Date.now(),
    wrappedWorkspaceKey: wrapped.wrappedWorkspaceKey,
    wrapIv: wrapped.wrapIv,
    wrappingKeyId: stored.recipientKeyId,
    wrappingKeyKind: "public_key",
    publicKeyJwk: stored.publicKeyJwk,
  };
}

export async function createCenterWorkspaceRecipientPublicKeyEnrollment(): Promise<{
  userSecretFingerprint: string;
  establishedAtMs: number;
  wrappingKeyId: string;
  wrappingKeyKind: "public_key";
  publicKeyJwk: JsonWebKey;
}> {
  if (!canUseCenterPasskeyPrfUnlock()) {
    throw new Error("This browser does not expose WebAuthn PRF support.");
  }
  const usingDevelopmentPseudoPasskey = shouldCreateCenterDevelopmentPseudoPasskey();
  if (!usingDevelopmentPseudoPasskey && !window.isSecureContext) {
    throw new Error("Workspace passkey enrollment needs HTTPS or localhost.");
  }
  if (!usingDevelopmentPseudoPasskey && window.location.hostname === "127.0.0.1") {
    throw new Error("Passkey PRF needs localhost rather than 127.0.0.1.");
  }

  const passkey = await createCenterPasskeyPrfCredential();
  const recipientKeyPair = await generateRecipientKeyPair();
  const publicKeyJwk = await crypto.subtle.exportKey("jwk", recipientKeyPair.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey("jwk", recipientKeyPair.privateKey);
  const fingerprint = await sha256Base64Url(`${passkey.credentialId}:${passkey.salt}`);
  const wrappingKeyId = `recipient-rsa-oaep:${fingerprint}`;
  const wrappedPrivateKey = await wrapRecipientPrivateKey({
    privateKeyJwk,
    wrappingKey: passkey.wrappingKey,
  });
  const stored: StoredRecipientCredential = {
    format: "center.workspace.recipient-key.v1",
    secretKind: shouldCreateCenterDevelopmentPseudoPasskey() ? "development_pseudo" : "passkey_prf",
    credentialId: passkey.credentialId,
    salt: passkey.salt,
    recipientKeyId: wrappingKeyId,
    publicKeyJwk,
    wrappedPrivateKeyJwk: wrappedPrivateKey.wrappedPrivateKeyJwk,
    privateKeyWrapIv: wrappedPrivateKey.privateKeyWrapIv,
  };
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(CENTER_PASSKEY_PRF_TEST_STORAGE_KEY, JSON.stringify(stored));
  }
  return {
    userSecretFingerprint: fingerprint,
    establishedAtMs: Date.now(),
    wrappingKeyId,
    wrappingKeyKind: "public_key",
    publicKeyJwk,
  };
}

export async function verifyCenterPasskeyPrfUnlock(): Promise<{ credentialId: string }> {
  if (!canUseCenterPasskeyPrfUnlock()) {
    throw new Error("This browser does not expose WebAuthn PRF unlock support.");
  }
  const recipientStored = readStoredRecipientCredential();
  if (recipientStored) {
    const wrappingKey = await deriveCenterPasskeyPrfWrappingKey(recipientStored);
    await unwrapRecipientPrivateKey({
      stored: recipientStored,
      wrappingKey,
    });
    return { credentialId: bytesToBase64Url(base64UrlToBytes(recipientStored.credentialId)) };
  }
  const stored = readStoredPrfCredential();
  if (!stored) {
    throw new Error("Create a PRF test passkey before unlocking protected fields.");
  }
  const wrappingKey = await deriveCenterPasskeyPrfWrappingKey(stored);
  await verifyWrappedContentKey({
    wrappingKey,
    wrappedContentKey: stored.wrappedContentKey,
    wrapIv: stored.wrapIv,
  });
  return { credentialId: bytesToBase64Url(base64UrlToBytes(stored.credentialId)) };
}

export async function unlockCenterWorkspacePasskeyPrfRawKey(): Promise<{
  credentialId: string;
  rawWorkspaceKey: string;
}> {
  if (!canUseCenterPasskeyPrfUnlock()) {
    throw new Error("This browser does not expose WebAuthn PRF unlock support.");
  }
  const recipientStored = readStoredRecipientCredential();
  if (recipientStored) {
    const wrappingKey = await deriveCenterPasskeyPrfWrappingKey(recipientStored);
    const privateKey = await unwrapRecipientPrivateKey({
      stored: recipientStored,
      wrappingKey,
    });
    return {
      credentialId: bytesToBase64Url(base64UrlToBytes(recipientStored.credentialId)),
      rawWorkspaceKey: await unlockCenterWorkspaceRecipientWrappedKey({ privateKey }),
    };
  }
  const stored = readStoredPrfCredential();
  if (!stored) {
    throw new Error("Create a workspace passkey before minting a backend grant.");
  }
  const wrappingKey = await deriveCenterPasskeyPrfWrappingKey(stored);
  const rawWorkspaceKey = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64UrlToArrayBuffer(stored.wrapIv) },
    wrappingKey,
    base64UrlToArrayBuffer(stored.wrappedContentKey),
  );
  return {
    credentialId: bytesToBase64Url(base64UrlToBytes(stored.credentialId)),
    rawWorkspaceKey: bytesToBase64Url(new Uint8Array(rawWorkspaceKey)),
  };
}

export async function unlockCenterWorkspaceRecipientWrappedKey(input: {
  privateKey?: CryptoKey;
  wrappedWorkspaceKeys?: Array<{
    wrappingKeyId: string;
    wrappedKey: string;
    kind: string;
  }>;
} = {}): Promise<string> {
  const stored = readStoredRecipientCredential();
  if (!stored) {
    throw new Error("Create a workspace passkey before unlocking this workspace.");
  }
  const privateKey =
    input.privateKey ??
    (await unwrapRecipientPrivateKey({
      stored,
      wrappingKey: await deriveCenterPasskeyPrfWrappingKey(stored),
    }));
  const wrapped = (input.wrappedWorkspaceKeys ?? []).find(
    (key) => key.kind === "public_key" && key.wrappingKeyId === stored.recipientKeyId,
  );
  if (!wrapped) {
    throw new Error("This browser does not have a wrapped workspace key for the current workspace.");
  }
  return decryptRecipientWrappedWorkspaceKey({
    privateKey,
    wrappedWorkspaceKey: wrapped.wrappedKey,
  });
}
