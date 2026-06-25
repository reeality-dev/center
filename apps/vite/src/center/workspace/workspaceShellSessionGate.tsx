import { SignInButton, useSignIn } from "@clerk/clerk-react";
import { runAction } from "@center/center/action-client";
import { useEffect, useState, type CSSProperties } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";

import { CENTER_PRODUCT_DISPLAY_NAMES } from "@center/center";

import { useApp } from "../../useApp.js";
import { buildCenterLegalPath } from "../legal/LegalDocuments.js";
import { assignWebAppLocation } from "../webAppBasePath.js";
import { buildWorkspaceAdminPath } from "./parseWorkspacePath.js";
import {
  clearCenterDevClerkUserId,
  writeCenterDevClerkUserId,
} from "./centerDevSession.js";
import { mutedStyle, shellStyle } from "./workspaceChromeStyles.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { CenterLogoLoader } from "./CenterLogoLoader.js";

function loadingPanelStyle(): CSSProperties {
  return {
    ...shellStyle(),
    position: "fixed",
    inset: 0,
    width: "100vw",
    height: "100dvh",
    minHeight: "100dvh",
    padding: 0,
    background: "transparent",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.45rem",
    textAlign: "center",
  };
}

export function WorkspaceSessionLoading() {
  return (
    <div role="status" aria-busy style={loadingPanelStyle()}>
      <CenterLogoLoader label="Loading workspace..." />
    </div>
  );
}

function WorkspaceSignedOutClerkActions({ showAdminShortcut }: { showAdminShortcut: boolean }) {
  const clerkSignIn = useSignIn();
  const [isAdminShortcutPending, setIsAdminShortcutPending] = useState(false);
  const [adminShortcutError, setAdminShortcutError] = useState<string | null>(null);

  async function onAdminShortcut() {
    if (isAdminShortcutPending || !clerkSignIn.isLoaded) {
      return;
    }
    setIsAdminShortcutPending(true);
    setAdminShortcutError(null);
    try {
      const result = (await runAction({
        action: "center.admin.devLogin.create",
        opts: {
          requestOrigin: window.location.origin,
        },
      })) as {
        devClerkUserId?: string | null;
        redirectUrl?: string | null;
        ticket?: string | null;
        userId?: string | null;
      };
      const ticket = result.ticket?.trim() ?? "";
      if (ticket) {
        clearCenterDevClerkUserId();
        const { signIn, setActive } = clerkSignIn;
        await signIn.create({ strategy: "ticket", ticket });
        const sessionId = signIn.createdSessionId?.trim() ?? "";
        if (sessionId === "") {
          throw new Error("Admin login did not create a Clerk session.");
        }
        await setActive({
          session: sessionId,
          redirectUrl: result.redirectUrl?.trim() || buildWorkspaceAdminPath(),
        });
        return;
      }
      const devClerkUserId = result.devClerkUserId?.trim() || result.userId?.trim() || "";
      if (devClerkUserId !== "") {
        writeCenterDevClerkUserId(devClerkUserId);
        assignWebAppLocation(result.redirectUrl?.trim() || buildWorkspaceAdminPath());
        return;
      }
      throw new Error("Admin login did not return a usable development session.");
    } catch (error) {
      setAdminShortcutError(
        error instanceof Error && error.message.trim() !== ""
          ? error.message
          : "Unable to start the admin login shortcut.",
      );
    } finally {
      setIsAdminShortcutPending(false);
    }
  }

  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
        <SignInButton mode="modal">
          <WorkspaceButton type="button" appearance="primary">
            Sign in
          </WorkspaceButton>
        </SignInButton>
        {showAdminShortcut ? (
          <WorkspaceButton
            type="button"
            appearance="primary"
            onClick={() => void onAdminShortcut()}
            disabled={isAdminShortcutPending || !clerkSignIn.isLoaded}
            style={{
              opacity: isAdminShortcutPending || !clerkSignIn.isLoaded ? 0.7 : 1,
              cursor: isAdminShortcutPending ? "wait" : "pointer",
            }}
          >
            {isAdminShortcutPending ? "Logging in..." : "Log in as admin"}
          </WorkspaceButton>
        ) : null}
      </div>
      <WorkspaceErrorToast actionName="workspace.adminShortcut" message={adminShortcutError} />
      {showAdminShortcut ? (
        <p style={{ ...mutedStyle(), maxWidth: "40rem" }}>
          Development-only shortcut into the normal Center admin shell without opening the Clerk
          modal first.
        </p>
      ) : null}
    </>
  );
}

export function WorkspaceDisabledFeatureRedirect({
  navigate,
  pathname,
  search,
}: {
  navigate: (pathname: string, search?: string) => void;
  pathname: string;
  search?: string;
}) {
  useEffect(() => {
    navigate(pathname, search);
  }, [navigate, pathname, search]);
  return null;
}

export function WorkspaceSignedOut() {
  const { isDevelopment } = useApp();
  const hasClerk = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim());
  const showAdminShortcut = hasClerk && isDevelopment;
  const productName = CENTER_PRODUCT_DISPLAY_NAMES.center;
  const workspaceLabel = "Workspace";

  return (
    <div style={shellStyle()}>
      <header style={{ marginBottom: "0.5rem" }}>
        <p style={{ ...mutedStyle(), marginTop: 0 }}>{productName}</p>
        <h1 style={{ fontSize: "1.15rem", fontWeight: 600, margin: 0 }}>Sign in required</h1>
      </header>
      <p style={{ margin: "0 0 0.5rem", maxWidth: "40rem" }}>
        You need to be signed in to use the {workspaceLabel.toLowerCase()}.
      </p>
      {hasClerk ? (
        <WorkspaceSignedOutClerkActions showAdminShortcut={showAdminShortcut} />
      ) : (
        <p style={{ ...mutedStyle(), marginTop: 0, maxWidth: "40rem" }}>
          Configure <code style={{ color: "#cbd5e1" }}>VITE_CLERK_PUBLISHABLE_KEY</code> to open
          the Clerk-backed {workspaceLabel.toLowerCase()}.
        </p>
      )}
      <p style={{ ...mutedStyle(), marginTop: "1rem", maxWidth: "40rem" }}>
        <a href={buildCenterLegalPath("terms")} style={{ color: "#93c5fd" }}>
          Terms
        </a>
        {" · "}
        <a href={buildCenterLegalPath("privacy")} style={{ color: "#93c5fd" }}>
          Privacy
        </a>
      </p>
    </div>
  );
}

function useMetaDetailReveal(): boolean {
  const { isDevelopment } = useApp();
  const [showDetail, setShowDetail] = useState(false);

  useEffect(() => {
    if (!isDevelopment) {
      setShowDetail(false);
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey) {
        setShowDetail(true);
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (!event.metaKey) {
        setShowDetail(false);
      }
    };
    const onBlur = () => {
      setShowDetail(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [isDevelopment]);

  return showDetail;
}

export function WorkspaceSessionUnavailable({
  detail,
  onRetry,
  onSignOut,
}: {
  detail?: string;
  onRetry: () => void;
  onSignOut: () => void;
}) {
  const { isDevelopment } = useApp();
  const showDebugDetail = useMetaDetailReveal();
  const debugDetail = detail?.trim() ?? "";
  const showDebugHint = isDevelopment && debugDetail !== "";
  return (
    <div style={shellStyle()}>
      <header style={{ marginBottom: "0.5rem" }}>
        <p style={{ ...mutedStyle(), marginTop: 0 }}>Center workspace</p>
        <h1 style={{ fontSize: "1.15rem", fontWeight: 600, margin: 0 }}>
          Workspace session unavailable
        </h1>
      </header>
      <p style={{ margin: "0 0 0.4rem", maxWidth: "40rem" }}>
        Center could not finish restoring your workspace session yet.
      </p>
      <p style={{ ...mutedStyle(), marginTop: 0, marginBottom: "0.5rem", maxWidth: "40rem" }}>
        It will retry automatically. Sign out if it persists after the API is up.
      </p>
      {showDebugHint && !showDebugDetail ? (
        <p style={{ ...mutedStyle(), marginTop: 0, marginBottom: "0.5rem", maxWidth: "40rem" }}>
          Hold Meta to reveal development detail.
        </p>
      ) : null}
      {showDebugDetail && debugDetail !== "" ? (
        <p style={{ ...mutedStyle(), marginTop: 0, marginBottom: "0.5rem", maxWidth: "40rem" }}>
          Last error: <code style={{ color: "#cbd5e1" }}>{debugDetail}</code>
        </p>
      ) : null}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
        <WorkspaceButton type="button" appearance="primary" onClick={onRetry}>
          Retry workspace session
        </WorkspaceButton>
        <WorkspaceButton type="button" appearance="primary" onClick={onSignOut}>
          Sign out
        </WorkspaceButton>
      </div>
    </div>
  );
}

export function AccessDenied({
  detail,
  onBackToWorkspace,
}: {
  detail: string;
  onBackToWorkspace: () => void;
}) {
  return (
    <div style={shellStyle()}>
      <header style={{ marginBottom: "0.5rem" }}>
        <p style={{ ...mutedStyle(), marginTop: 0 }}>Center workspace</p>
        <h1 style={{ fontSize: "1.15rem", fontWeight: 600, margin: 0 }}>Access denied</h1>
      </header>
      <p style={{ margin: "0 0 0.5rem", maxWidth: "40rem" }}>
        {detail}
      </p>
      <WorkspaceButton type="button" appearance="primary" onClick={onBackToWorkspace}>
        Back to workspace home
      </WorkspaceButton>
    </div>
  );
}
