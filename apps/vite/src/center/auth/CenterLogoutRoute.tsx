import { ClerkProvider, useAuth, useClerk } from "@clerk/clerk-react";
import { useEffect, useRef, useState } from "react";

import { clearCenterDevClerkUserId } from "../workspace/centerDevSession.js";
import { buildWorkspaceHomePath } from "../workspace/parseWorkspacePath.js";

type CenterLogoutRouteProps = {
  navigate: (pathname: string, search?: string) => void;
};

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim() ?? "";

function LogoutRouteStatus({
  title,
  detail,
}: {
  title: string;
  detail: string;
}) {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem",
        background: "#07090c",
        color: "#e5e7eb",
      }}
    >
      <section
        style={{
          width: "min(100%, 26rem)",
          display: "grid",
          gap: "0.75rem",
          textAlign: "center",
        }}
      >
        <h1 style={{ margin: 0, fontSize: "1.5rem", lineHeight: 1.1 }}>{title}</h1>
        <p style={{ margin: 0, color: "#9ca3af", lineHeight: 1.5 }}>{detail}</p>
      </section>
    </main>
  );
}

function CenterLogoutRouteWithoutClerk({ navigate }: CenterLogoutRouteProps) {
  const redirectedRef = useRef(false);

  useEffect(() => {
    if (redirectedRef.current) {
      return;
    }
    redirectedRef.current = true;
    clearCenterDevClerkUserId();
    navigate(buildWorkspaceHomePath());
  }, [navigate]);

  return <LogoutRouteStatus title="Signing out" detail="Redirecting back to Center." />;
}

function CenterLogoutRouteWithClerk({ navigate }: CenterLogoutRouteProps) {
  const { isLoaded, isSignedIn } = useAuth();
  const clerk = useClerk();
  const attemptedRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded || attemptedRef.current) {
      return;
    }
    attemptedRef.current = true;
    void (async () => {
      try {
        clearCenterDevClerkUserId();
        if (isSignedIn) {
          await clerk.signOut();
        }
        navigate(buildWorkspaceHomePath());
      } catch (error) {
        attemptedRef.current = false;
        setErrorMessage(error instanceof Error && error.message.trim() !== "" ? error.message : "Unable to sign out.");
      }
    })();
  }, [clerk, isLoaded, isSignedIn, navigate]);

  if (errorMessage) {
    return <LogoutRouteStatus title="Sign-out failed" detail={errorMessage} />;
  }

  return <LogoutRouteStatus title="Signing out" detail="Clearing your session and returning to Center." />;
}

export function CenterLogoutRoute(props: CenterLogoutRouteProps) {
  if (CLERK_PUBLISHABLE_KEY === "") {
    return <CenterLogoutRouteWithoutClerk {...props} />;
  }

  return (
    <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY}>
      <CenterLogoutRouteWithClerk {...props} />
    </ClerkProvider>
  );
}
