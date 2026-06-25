import { ClerkProvider } from "@clerk/clerk-react";
import {
  configureActionEndpoint,
  ensureCenterWebActionEnvironment,
} from "@center/center/entry/web";

import { resolvePhase1ActionEndpointUrl } from "../../phase1WebEnv.js";
import { CenterSessionProvider } from "./CenterSessionContext.js";
import { CenterWorkspaceShell } from "./CenterWorkspaceShell.js";
import { parseWorkspacePath } from "./parseWorkspacePath.js";
import { parseWorkspaceIdFromSearch } from "./workspaceSelection.js";

let actionEndpointConfigured = false;

function ensureWorkspaceActionEndpointConfigured() {
  if (actionEndpointConfigured) return;
  ensureCenterWebActionEnvironment();
  configureActionEndpoint(resolvePhase1ActionEndpointUrl());
  actionEndpointConfigured = true;
}

export function CenterWorkspaceRoute({
  pathname,
  search,
  navigate,
}: {
  pathname: string;
  search: string;
  navigate: (pathname: string, search?: string) => void;
}) {
  ensureWorkspaceActionEndpointConfigured();
  const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim() ?? "";
  const workspaceRoute = parseWorkspacePath(pathname);
  const requestedWorkspaceId =
    workspaceRoute?.kind === "impersonate"
      ? undefined
      : parseWorkspaceIdFromSearch(search);
  const workspaceTree = (
    <CenterSessionProvider requestedWorkspaceId={requestedWorkspaceId}>
      <CenterWorkspaceShell pathname={pathname} search={search} navigate={navigate} />
    </CenterSessionProvider>
  );

  if (clerkPublishableKey !== "") {
    return <ClerkProvider publishableKey={clerkPublishableKey}>{workspaceTree}</ClerkProvider>;
  }

  return workspaceTree;
}
