import type { ActionPayload } from "@center/center/action-client";

import { assignWebAppLocation } from "../webAppBasePath.js";
import { writeCenterDevClerkUserId } from "./centerDevSession.js";

type RunAction = (input: ActionPayload<string, unknown>) => Promise<unknown>;

export function shouldUseLocalWorkspaceImpersonation(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const host = window.location.hostname.toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

export type StartWorkspaceImpersonationOptions = {
  run: RunAction;
  clerkUserId: string;
  workspaceId?: string | null;
  requestOrigin?: string;
  onStatus?: (message: string) => void;
};

export async function startWorkspaceImpersonation({
  run,
  clerkUserId,
  workspaceId,
  requestOrigin,
  onStatus,
}: StartWorkspaceImpersonationOptions): Promise<void> {
  const trimmedClerkUserId = clerkUserId.trim();
  const trimmedWorkspaceId = workspaceId?.trim() || undefined;
  const origin = requestOrigin ?? window.location.origin;

  if (!trimmedClerkUserId) {
    throw new Error("Choose a user to impersonate.");
  }

  onStatus?.(`Preparing impersonation for ${trimmedClerkUserId}...`);

  if (shouldUseLocalWorkspaceImpersonation()) {
    const result = (await run({
      action: "center.admin.devImpersonation.create",
      opts: {
        userId: trimmedClerkUserId,
        workspaceId: trimmedWorkspaceId,
        requestOrigin: origin,
      },
    })) as { devClerkUserId?: string; redirectUrl?: string };
    const nextDevClerkUserId = result.devClerkUserId?.trim() || "";
    const redirectUrl = result.redirectUrl?.trim() || "";
    if (nextDevClerkUserId === "" || redirectUrl === "") {
      throw new Error("Impersonation route did not return a usable redirect.");
    }
    onStatus?.(`Switching into ${nextDevClerkUserId}...`);
    writeCenterDevClerkUserId(nextDevClerkUserId);
    const nextUrl = new URL(redirectUrl);
    nextUrl.searchParams.delete("devClerkUserId");
    assignWebAppLocation(nextUrl.toString());
    return;
  }

  const result = (await run({
    action: "center.admin.impersonation.create",
    opts: {
      userId: trimmedClerkUserId,
      workspaceId: trimmedWorkspaceId,
      requestOrigin: origin,
    },
  })) as { url?: string };
  const url = result.url?.trim() || "";
  if (url === "") {
    throw new Error("Impersonation route did not return a Clerk actor-token URL.");
  }
  onStatus?.(`Opening ${trimmedClerkUserId}...`);
  assignWebAppLocation(url);
}
