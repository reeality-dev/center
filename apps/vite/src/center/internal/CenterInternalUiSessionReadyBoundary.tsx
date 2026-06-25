import { type ReactNode, useEffect, useState } from "react";
import { ClerkProvider } from "@clerk/clerk-react";

import { CenterSessionProvider } from "../workspace/CenterSessionContext.js";
import { waitForInternalUiPreviewCondition } from "./CenterInternalUiPreviewReady.js";

export type CenterInternalUiReadyStrategy = "shared" | "handoff";

function handoffPreviewDomReady() {
  if (typeof document === "undefined") {
    return false;
  }

  const bodyText = String(document.body?.innerText || document.body?.textContent || "");
  const hasPromptEditor = Array.from(document.querySelectorAll(`[contenteditable="true"]`)).some(
    (node) => String((node as HTMLElement).innerText || node.textContent || "").trim().length > 0,
  );

  return (
    hasPromptEditor &&
    bodyText.includes("What do you need help with?") &&
    bodyText.includes("Avery Stone")
  );
}

export function CenterInternalUiSessionReadyBoundary({
  children,
  isReady = () => true,
}: {
  children: ReactNode;
  isReady?: () => boolean;
}) {
  const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim() ?? "";
  const [previewSettled, setPreviewSettled] = useState(false);
  const pendingState = previewSettled ? undefined : "1";
  const previewTree = (
    <CenterSessionProvider requestedWorkspaceId="workspace-preview">
      {children}
    </CenterSessionProvider>
  );

  useEffect(() => {
    setPreviewSettled(false);
    return waitForInternalUiPreviewCondition({
      characterData: true,
      isReady,
      onReady: () => {
        setPreviewSettled(true);
      },
    });
  }, [clerkPublishableKey, isReady]);

  if (clerkPublishableKey !== "") {
    return (
      <div data-center-internal-ui-pending={pendingState}>
        <ClerkProvider publishableKey={clerkPublishableKey}>{previewTree}</ClerkProvider>
      </div>
    );
  }

  return <div data-center-internal-ui-pending={pendingState}>{previewTree}</div>;
}

export function CenterInternalUiHandoffReadyBoundary({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <CenterInternalUiSessionReadyBoundary isReady={handoffPreviewDomReady}>
      {children}
    </CenterInternalUiSessionReadyBoundary>
  );
}
