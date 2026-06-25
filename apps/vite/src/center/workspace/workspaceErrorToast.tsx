import { useEffect } from "react";

function readBrowserSessionDebugInfo(): {
  sessionId: string | null;
  sessionLogPath: string | null;
  sessionMetadata: Record<string, unknown>;
  route: string | null;
  url: string | null;
} {
  if (typeof window === "undefined") {
    return {
      sessionId: null,
      sessionLogPath: null,
      sessionMetadata: {},
      route: null,
      url: null,
    };
  }

  const sessionInfo =
    typeof (window as any).__sessionInfo === "function"
      ? (window as any).__sessionInfo()
      : null;
  const sessionId =
    typeof sessionInfo?.sessionId === "string" && sessionInfo.sessionId.trim() !== ""
      ? sessionInfo.sessionId.trim()
      : null;
  const sessionLogPath =
    typeof sessionInfo?.logPath === "string" && sessionInfo.logPath.trim() !== ""
      ? sessionInfo.logPath.trim()
      : sessionId
        ? `.universe/logs/sessions/${sessionId}.jsonl`
        : null;
  const sessionMetadata =
    sessionInfo?.metadata != null &&
    typeof sessionInfo.metadata === "object" &&
    !Array.isArray(sessionInfo.metadata)
      ? { ...(sessionInfo.metadata as Record<string, unknown>) }
      : {};

  return {
    sessionId,
    sessionLogPath,
    sessionMetadata,
    route: window.location.pathname,
    url: window.location.href,
  };
}

export function workspaceErrorMessage(error: unknown, fallback: string): string {
  if (error != null && typeof error === "object") {
    const record = error as { message?: unknown; body?: unknown };
    if (record.body != null && typeof record.body === "object") {
      const nested = (record.body as { error?: unknown }).error;
      if (typeof nested === "string" && nested.trim() !== "") {
        return nested.trim();
      }
    }
  }
  if (error instanceof Error && error.message.trim() !== "") {
    return error.message.trim();
  }
  if (typeof error === "string" && error.trim() !== "") {
    return error.trim();
  }
  return fallback;
}

function shouldSuppressWorkspaceErrorToast(message: string): boolean {
  return (
    /Workspace filesystem VM is still provisioning/i.test(message) ||
    /Workspace filesystem VM is unavailable/i.test(message)
  );
}

export function showWorkspaceErrorToast(message: string, actionName = "workspace.ui"): void {
  const trimmedMessage = message.trim();
  if (
    trimmedMessage === "" ||
    shouldSuppressWorkspaceErrorToast(trimmedMessage) ||
    typeof window === "undefined"
  ) {
    return;
  }
  const sessionDebugInfo = readBrowserSessionDebugInfo();
  window.dispatchEvent(
    new CustomEvent("center:action-error", {
      detail: {
        actionName,
        errorMessage: trimmedMessage,
        correlationId: `${actionName.replace(/[^a-z0-9]+/gi, "-")}-${Date.now().toString(36)}`,
        ...sessionDebugInfo,
      },
    }),
  );
}

export function WorkspaceErrorToast({
  actionName = "workspace.ui",
  message,
}: {
  actionName?: string;
  message: string | null | undefined;
}) {
  useEffect(() => {
    if (message) {
      showWorkspaceErrorToast(message, actionName);
    }
  }, [actionName, message]);
  return null;
}
