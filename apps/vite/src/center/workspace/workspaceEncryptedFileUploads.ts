import type {
  CenterWorkspaceFileUploadCompletionEncryption,
  CenterWorkspaceFileUploadEncryptionRequirement,
} from "@center/center/workspace/workspaceFileEncryption";
import { getActionRequestHeadersProvider } from "@center/center/action-client";
import { readStoredWorkspaceRawKey } from "./protectedStorageBootstrapApi.js";
import { resolveWorkspaceHttpUrl } from "./workspaceHttpUrl.js";

export type WorkspaceEncryptedFileUploadPreparation = {
  fileId: string;
  fileName: string;
  contentType: string;
  size: number;
  uploadUrl: string;
  uploadContentType?: string;
  encryption?: CenterWorkspaceFileUploadEncryptionRequirement;
};

export type WorkspaceEncryptedUploadPayload = {
  body: Blob;
  contentType: string;
  encryption?: CenterWorkspaceFileUploadCompletionEncryption;
};

async function applyWorkspaceUploadRequestHeaders(
  apply: (key: string, value: string) => void,
): Promise<void> {
  const provided = await getActionRequestHeadersProvider()?.();
  if (provided == null) {
    return;
  }
  const headers = new Headers(provided);
  headers.forEach((value, key) => {
    apply(key, value);
  });
}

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

async function encryptBlobForWorkspaceUpload(input: {
  blob: Blob;
  encryption: CenterWorkspaceFileUploadEncryptionRequirement;
}): Promise<WorkspaceEncryptedUploadPayload> {
  const rawWorkspaceKey = readStoredWorkspaceRawKey({
    workspaceId: input.encryption.workspaceId,
    keyVersion: input.encryption.keyVersion,
  });
  if (rawWorkspaceKey == null) {
    throw new Error("Workspace key is not unlocked in this browser.");
  }
  const key = await crypto.subtle.importKey(
    "raw",
    bytesToArrayBuffer(base64UrlToBytes(rawWorkspaceKey.rawWorkspaceKey)),
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: bytesToArrayBuffer(iv) },
    key,
    await input.blob.arrayBuffer(),
  );
  const body = new Blob([ciphertext], {
    type: input.encryption.objectContentType,
  });
  return {
    body,
    contentType: input.encryption.objectContentType,
    encryption: {
      version: input.encryption.version,
      kind: input.encryption.kind,
      algorithm: input.encryption.algorithm,
      keyVersion: input.encryption.keyVersion,
      iv: btoa(String.fromCharCode(...iv))
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/g, ""),
      storedSize: body.size,
    },
  };
}

export async function prepareWorkspaceEncryptedUpload(input: {
  blob: Blob;
  preparation: WorkspaceEncryptedFileUploadPreparation;
}): Promise<WorkspaceEncryptedUploadPayload> {
  if (input.preparation.encryption?.required) {
    return await encryptBlobForWorkspaceUpload({
      blob: input.blob,
      encryption: input.preparation.encryption,
    });
  }
  return {
    body: input.blob,
    contentType: input.preparation.uploadContentType ?? input.preparation.contentType,
  };
}

export function putWorkspaceUploadWithProgress(
  url: string,
  body: Blob,
  contentType: string,
  onProgress: (fraction: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    void (async () => {
      xhr.open("PUT", resolveWorkspaceHttpUrl(url));
      xhr.setRequestHeader("Content-Type", contentType);
      await applyWorkspaceUploadRequestHeaders((key, value) => {
        xhr.setRequestHeader(key, value);
      });
      xhr.upload.onloadstart = () => onProgress(0);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(event.loaded / event.total);
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress(1);
          resolve();
        } else {
          reject(new Error(`Upload failed (${xhr.status}).`));
        }
      };
      xhr.onerror = () => reject(new Error("Upload failed (network)."));
      xhr.send(body);
    })().catch(reject);
  });
}

export async function putWorkspaceUpload(
  url: string,
  body: Blob,
  contentType: string,
): Promise<void> {
  const headers = new Headers({ "Content-Type": contentType });
  await applyWorkspaceUploadRequestHeaders((key, value) => {
    headers.set(key, value);
  });
  const response = await fetch(resolveWorkspaceHttpUrl(url), {
    method: "PUT",
    headers,
    body,
  });
  if (!response.ok) {
    throw new Error(`Upload failed (${response.status}).`);
  }
}
