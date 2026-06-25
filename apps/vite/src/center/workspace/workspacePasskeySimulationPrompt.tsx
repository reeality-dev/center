import { useEffect, useState } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";

import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import { passkeyVerificationLabel } from "./workspacePasskeyCopy.js";

export type CenterPasskeySimulationPromptIntent = "create" | "get";

type CenterPasskeySimulationPromptRequest = {
  id: number;
  intent: CenterPasskeySimulationPromptIntent;
  resolve: (approved: boolean) => void;
};

let nextRequestId = 1;
let activeRequest: CenterPasskeySimulationPromptRequest | null = null;
const queuedRequests: CenterPasskeySimulationPromptRequest[] = [];
const listeners = new Set<(request: CenterPasskeySimulationPromptRequest | null) => void>();

function publishActiveRequest(): void {
  for (const listener of listeners) {
    listener(activeRequest);
  }
}

function activateNextPrompt(): void {
  activeRequest = queuedRequests.shift() ?? null;
  publishActiveRequest();
}

function settleActivePrompt(approved: boolean): void {
  const request = activeRequest;
  if (request == null) {
    return;
  }
  activeRequest = null;
  publishActiveRequest();
  request.resolve(approved);
  if (queuedRequests.length > 0) {
    activateNextPrompt();
  }
}

function enqueuePrompt(request: CenterPasskeySimulationPromptRequest): void {
  if (activeRequest == null) {
    activeRequest = request;
    publishActiveRequest();
    return;
  }
  queuedRequests.push(request);
}

export function requestCenterPasskeySimulationPrompt(input: {
  intent: CenterPasskeySimulationPromptIntent;
}): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.resolve();
  }
  return new Promise<void>((resolve, reject) => {
    enqueuePrompt({
      id: nextRequestId,
      intent: input.intent,
      resolve: (approved) => {
        if (!approved) {
          reject(
            new Error(
              input.intent === "create"
                ? "Device key setup was cancelled."
                : "Workspace unlock was cancelled.",
            ),
          );
          return;
        }
        resolve();
      },
    });
    nextRequestId += 1;
  });
}

function subscribeToCenterPasskeySimulationPrompt(
  listener: (request: CenterPasskeySimulationPromptRequest | null) => void,
): () => void {
  listeners.add(listener);
  listener(activeRequest);
  return () => {
    listeners.delete(listener);
  };
}

export function CenterPasskeySimulationPromptHost() {
  const { workspace } = useCenterSession();
  const [request, setRequest] = useState<CenterPasskeySimulationPromptRequest | null>(null);

  useEffect(() => subscribeToCenterPasskeySimulationPrompt(setRequest), []);

  const workspaceName = workspace?.name?.trim() || "Center workspace";
  const verification = passkeyVerificationLabel();
  const requestTitle =
    request?.intent === "create"
      ? `Create a passkey for ${workspaceName}`
      : `Use the passkey for ${workspaceName}`;
  const originLabel =
    typeof window === "undefined"
      ? "localhost"
      : window.location.host || window.location.hostname || "localhost";

  return (
    <WorkspaceModalDialog
      open={request != null}
      onClose={() => settleActivePrompt(false)}
      title=""
      description=""
      overlayStyle={{
        zIndex: 10031,
      }}
      panelStyle={{
        width: "min(22rem, calc(100vw - 2rem))",
        maxWidth: "22rem",
        borderRadius: "1rem",
        border: "1px solid rgba(148, 163, 184, 0.26)",
        background: "rgba(255, 255, 255, 0.99)",
        boxShadow: "0 28px 72px rgba(15, 23, 42, 0.24)",
        gap: "0.9rem",
        padding: "1rem",
      }}
      footer={
        <WorkspaceButton type="button" appearance="primary" onClick={() => settleActivePrompt(true)}>
          Okay, I understand
        </WorkspaceButton>
      }
    >
      <div style={{ display: "grid", gap: "0.7rem" }}>
        <span
          style={{
            color: "#64748b",
            fontSize: "0.7rem",
            fontWeight: 700,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          Simulated passkey sheet
        </span>

        <div style={{ display: "grid", gap: "0.18rem" }}>
          <strong style={{ color: "#0f172a", fontSize: "1rem", lineHeight: 1.3 }}>
            {requestTitle}
          </strong>
          <span style={{ color: "#64748b", fontSize: "0.82rem", lineHeight: 1.4 }}>
            {originLabel}
          </span>
        </div>

        <p style={{ margin: 0, color: "#334155", fontSize: "0.88rem", lineHeight: 1.55 }}>
          Chrome would normally ask for {verification}.
        </p>

        <p style={{ margin: 0, color: "#92400e", fontSize: "0.84rem", lineHeight: 1.55 }}>
          Agent Browser fallback, not the native Chrome sheet.
        </p>
      </div>
    </WorkspaceModalDialog>
  );
}
