import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";
import {
  canUseCenterPasskeyPrfUnlock,
  createCenterPasskeyPrfCredential,
  deriveCenterPasskeyPrfWrappingKey,
  isCenterAgentBrowserPasskeyPrfMockEnabled,
  CENTER_PASSKEY_PRF_TEST_STORAGE_KEY,
} from "./workspacePasskeyPrfUnlock.js";
import {
  passkeyCredentialCreateFailedMessage,
  passkeyCredentialMissingMessage,
  passkeyVerificationLabel,
} from "./workspacePasskeyCopy.js";

type StoredPrfCredential = {
  credentialId: string;
  salt: string;
  wrappedContentKey: string;
  wrapIv: string;
  dataCiphertext?: string;
  dataIv?: string;
  plaintextPreview?: string;
};

type PublicKeyCredentialWithPrf = PublicKeyCredential & {
  getClientExtensionResults(): {
    prf?: {
      enabled?: boolean;
      results?: {
        first?: BufferSource;
      };
    };
  };
};

const STORAGE_KEY = CENTER_PASSKEY_PRF_TEST_STORAGE_KEY;
const DEFAULT_TEXT = "Center passkey PRF test payload";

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

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function readStoredCredential(): StoredPrfCredential | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredPrfCredential>;
    if (typeof parsed.credentialId === "string" && typeof parsed.salt === "string") {
      return {
        credentialId: parsed.credentialId,
        salt: parsed.salt,
        wrappedContentKey: typeof parsed.wrappedContentKey === "string" ? parsed.wrappedContentKey : "",
        wrapIv: typeof parsed.wrapIv === "string" ? parsed.wrapIv : "",
        dataCiphertext: typeof parsed.dataCiphertext === "string" ? parsed.dataCiphertext : undefined,
        dataIv: typeof parsed.dataIv === "string" ? parsed.dataIv : undefined,
        plaintextPreview: typeof parsed.plaintextPreview === "string" ? parsed.plaintextPreview : undefined,
      };
    }
  } catch {
    return null;
  }
  return null;
}

function writeStoredCredential(value: StoredPrfCredential | null): void {
  if (typeof localStorage === "undefined") return;
  if (value == null) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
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
  return crypto.subtle.importKey("raw", keyMaterial, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function exportAesKey(key: CryptoKey): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.exportKey("raw", key));
}

async function generateContentKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}

async function deriveWrappingKeyFromPasskey(input: {
  credentialId: string;
  salt: string;
}): Promise<CryptoKey> {
  if (isCenterAgentBrowserPasskeyPrfMockEnabled()) {
    return deriveCenterPasskeyPrfWrappingKey(input);
  }
  const credential = await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      allowCredentials: [
        {
          id: base64UrlToBytes(input.credentialId),
          type: "public-key",
          transports: ["internal"],
        },
      ],
      userVerification: "required",
      extensions: {
        prf: {
          eval: {
            first: base64UrlToBytes(input.salt),
          },
        },
      },
    } as PublicKeyCredentialRequestOptions,
  });
  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error(passkeyCredentialMissingMessage());
  }
  return importAesKey(requirePrfResult(credential));
}

async function createPrfCredential(): Promise<{
  credentialId: string;
  salt: string;
  wrappingKey: CryptoKey;
}> {
  if (isCenterAgentBrowserPasskeyPrfMockEnabled()) {
    return createCenterPasskeyPrfCredential();
  }
  const salt = randomBytes(32);
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: {
        name: "Center local PRF test",
      },
      user: {
        id: randomBytes(32),
        name: "center-passkey-prf-test",
        displayName: "Center PRF Test",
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
            first: salt,
          },
        },
      },
    } as PublicKeyCredentialCreationOptions,
  });
  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error(passkeyCredentialCreateFailedMessage());
  }
  const extensions = (credential as PublicKeyCredentialWithPrf).getClientExtensionResults();
  if (extensions.prf?.enabled !== true && !extensions.prf?.results?.first) {
    throw new Error("The created passkey did not report PRF support.");
  }
  return {
    credentialId: bytesToBase64Url(new Uint8Array(credential.rawId)),
    salt: bytesToBase64Url(salt),
    wrappingKey: await importAesKey(requirePrfResult(credential)),
  };
}

async function wrapContentKey(input: {
  contentKey: CryptoKey;
  wrappingKey: CryptoKey;
}): Promise<{ wrappedContentKey: string; wrapIv: string }> {
  const iv = randomBytes(12);
  const rawContentKey = await exportAesKey(input.contentKey);
  const wrapped = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, input.wrappingKey, rawContentKey);
  return {
    wrappedContentKey: bytesToBase64Url(new Uint8Array(wrapped)),
    wrapIv: bytesToBase64Url(iv),
  };
}

async function unwrapContentKey(input: {
  wrappingKey: CryptoKey;
  wrappedContentKey: string;
  wrapIv: string;
}): Promise<CryptoKey> {
  const raw = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64UrlToBytes(input.wrapIv) },
    input.wrappingKey,
    base64UrlToBytes(input.wrappedContentKey),
  );
  return importAesKey(raw);
}

async function encryptText(input: {
  key: CryptoKey;
  text: string;
}): Promise<{ ciphertext: string; iv: string }> {
  const iv = randomBytes(12);
  const encoded = new TextEncoder().encode(input.text);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, input.key, encoded);
  return {
    ciphertext: bytesToBase64Url(new Uint8Array(ciphertext)),
    iv: bytesToBase64Url(iv),
  };
}

async function decryptText(input: {
  key: CryptoKey;
  ciphertext: string;
  iv: string;
}): Promise<string> {
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64UrlToBytes(input.iv) },
    input.key,
    base64UrlToBytes(input.ciphertext),
  );
  return new TextDecoder().decode(decrypted);
}

const panelStyle: CSSProperties = {
  border: "1px solid rgba(148, 163, 184, 0.18)",
  borderRadius: 8,
  background: "rgba(15, 23, 42, 0.54)",
  padding: "1rem",
};

const labelStyle: CSSProperties = {
  color: "#94a3b8",
  fontSize: "0.78rem",
  fontWeight: 700,
  textTransform: "uppercase",
};

const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  border: "1px solid rgba(148, 163, 184, 0.22)",
  borderRadius: 6,
  background: "rgba(2, 6, 23, 0.62)",
  color: "#e2e8f0",
  padding: "0.75rem",
  resize: "vertical",
  minHeight: "7rem",
};

export function CenterPasskeyPrfTest() {
  const [stored, setStored] = useState<StoredPrfCredential | null>(() => readStoredCredential());
  const [contentKey, setContentKey] = useState<CryptoKey | null>(null);
  const [plainText, setPlainText] = useState(DEFAULT_TEXT);
  const [decryptedText, setDecryptedText] = useState("");
  const [status, setStatus] = useState("Ready");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canUsePrf = useMemo(() => (
    canUseCenterPasskeyPrfUnlock() &&
    typeof crypto?.subtle?.encrypt === "function"
  ), []);
  const isIpLoopback = typeof window !== "undefined" && window.location.hostname === "127.0.0.1";
  const localhostHref = typeof window !== "undefined"
    ? `${window.location.protocol}//localhost:${window.location.port}${window.location.pathname}${window.location.search}`
    : "";
  const hasStoredEnvelope = Boolean(stored?.wrappedContentKey && stored.wrapIv);

  useEffect(() => {
    writeStoredCredential(stored);
  }, [stored]);

  const run = useCallback(async (label: string, fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setStatus(label);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus("Failed");
    } finally {
      setBusy(false);
    }
  }, []);

  const createPasskey = useCallback(() => run("Creating passkey", async () => {
    if (!canUsePrf) {
      throw new Error("This page needs a secure browser context with WebAuthn and WebCrypto.");
    }
    if (isIpLoopback && !isCenterAgentBrowserPasskeyPrfMockEnabled()) {
      throw new Error("Passkey PRF needs a domain RP ID. Open this page on localhost, not 127.0.0.1.");
    }
    const passkey = await createPrfCredential();
    const nextContentKey = await generateContentKey();
    const wrapped = await wrapContentKey({
      contentKey: nextContentKey,
      wrappingKey: passkey.wrappingKey,
    });
    setStored({
      credentialId: passkey.credentialId,
      salt: passkey.salt,
      ...wrapped,
    });
    setContentKey(nextContentKey);
    setDecryptedText("");
    setStatus("Setup complete; content key is unlocked");
  }), [canUsePrf, isIpLoopback, run]);

  const unlock = useCallback(() => run(`Unlocking with ${passkeyVerificationLabel()}`, async () => {
    if (!stored?.wrappedContentKey || !stored.wrapIv) {
      throw new Error("Create a protected content key first.");
    }
    const wrappingKey = await deriveWrappingKeyFromPasskey(stored);
    const nextContentKey = await unwrapContentKey({
      wrappingKey,
      wrappedContentKey: stored.wrappedContentKey,
      wrapIv: stored.wrapIv,
    });
    setContentKey(nextContentKey);
    setStatus("Content key unlocked");
  }), [run, stored]);

  const lock = useCallback(() => {
    setContentKey(null);
    setDecryptedText("");
    setStatus("Locked");
  }, []);

  const encrypt = useCallback(() => run("Encrypting with in-memory key", async () => {
    if (!stored || !contentKey) {
      throw new Error("Unlock the content key first.");
    }
    const encrypted = await encryptText({ key: contentKey, text: plainText });
    setStored({
      ...stored,
      dataCiphertext: encrypted.ciphertext,
      dataIv: encrypted.iv,
      plaintextPreview: plainText.slice(0, 80),
    });
    setDecryptedText("");
    setStatus("Encrypted");
  }), [contentKey, plainText, run, stored]);

  const decrypt = useCallback(() => run("Decrypting with in-memory key", async () => {
    if (!contentKey) {
      throw new Error("Unlock the content key first.");
    }
    if (!stored?.dataCiphertext || !stored.dataIv) {
      throw new Error("Encrypt sample text first.");
    }
    const next = await decryptText({
      key: contentKey,
      ciphertext: stored.dataCiphertext,
      iv: stored.dataIv,
    });
    setDecryptedText(next);
    setStatus("Decrypted");
  }), [contentKey, run, stored]);

  const reset = useCallback(() => {
    setStored(null);
    setContentKey(null);
    setPlainText(DEFAULT_TEXT);
    setDecryptedText("");
    setError(null);
    setStatus("Reset");
  }, []);

  return (
    <div style={{ flex: 1, minHeight: 0, overflow: "auto", padding: "1rem" }}>
      <div style={{ maxWidth: 980, display: "grid", gap: "1rem" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
          <div>
            <h2 style={{ margin: 0, color: "#f8fafc", fontSize: "1.15rem" }}>Passkey Key Wrap</h2>
            <p style={{ margin: "0.35rem 0 0", color: "#94a3b8" }}>
              Passkey unlock ({passkeyVerificationLabel()}) unwraps the content key. Saves use the in-memory key.
            </p>
          </div>
          <div style={{ color: error ? "#fca5a5" : "#cbd5e1", fontSize: "0.86rem" }}>{error ?? status}</div>
        </div>

        <div style={{ ...panelStyle, display: "grid", gap: "0.85rem" }}>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            <WorkspaceButton type="button" appearance="primary" onClick={createPasskey} disabled={busy || !canUsePrf}>
              Setup
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="chrome" onClick={unlock} disabled={busy || !hasStoredEnvelope || contentKey != null}>
              Unlock
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="chrome" onClick={lock} disabled={busy || contentKey == null}>
              Lock
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="chrome" onClick={encrypt} disabled={busy || !contentKey}>
              Encrypt
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="chrome" onClick={decrypt} disabled={busy || !contentKey || !stored?.dataCiphertext}>
              Decrypt
            </WorkspaceButton>
            <WorkspaceButton type="button" appearance="chrome" onClick={reset} disabled={busy}>
              Reset
            </WorkspaceButton>
          </div>
          {!canUsePrf ? (
            <p style={{ margin: 0, color: "#fca5a5" }}>
              WebAuthn PRF needs HTTPS or localhost plus a browser/authenticator that supports PRF.
            </p>
          ) : null}
          {isIpLoopback && !isCenterAgentBrowserPasskeyPrfMockEnabled() ? (
            <p style={{ margin: 0, color: "#fca5a5" }}>
              127.0.0.1 is not a valid passkey RP domain. Open{" "}
              <a href={localhostHref} style={{ color: "#93c5fd" }}>localhost</a>.
            </p>
          ) : null}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "1rem" }}>
          <label style={{ ...panelStyle, display: "grid", gap: "0.5rem" }}>
            <span style={labelStyle}>Plaintext</span>
            <textarea
              value={plainText}
              onChange={(event) => setPlainText(event.target.value)}
              spellCheck={false}
              style={inputStyle}
            />
          </label>

          <div style={{ ...panelStyle, display: "grid", gap: "0.5rem", minWidth: 0 }}>
            <span style={labelStyle}>Ciphertext</span>
            <pre style={{ margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-all", color: "#cbd5e1", fontSize: "0.8rem" }}>
              {stored?.dataCiphertext ?? "No ciphertext yet"}
            </pre>
          </div>
        </div>

        <div style={{ ...panelStyle, display: "grid", gap: "0.5rem" }}>
          <span style={labelStyle}>Decrypted</span>
          <pre style={{ margin: 0, whiteSpace: "pre-wrap", color: "#e2e8f0" }}>
            {decryptedText || "Nothing decrypted yet"}
          </pre>
        </div>

        <div style={{ ...panelStyle, display: "grid", gap: "0.35rem", color: "#94a3b8", fontSize: "0.82rem" }}>
          <div>Credential: {stored?.credentialId ? `${stored.credentialId.slice(0, 18)}...` : "none"}</div>
          <div>Salt: {stored?.salt ? `${stored.salt.slice(0, 18)}...` : "none"}</div>
          <div>Wrapped key: {stored?.wrappedContentKey ? `${stored.wrappedContentKey.slice(0, 18)}...` : "none"}</div>
          <div>Content key: {contentKey ? "unlocked in memory" : "locked"}</div>
          <div>Preview: {stored?.plaintextPreview ?? "none"}</div>
        </div>
      </div>
    </div>
  );
}
