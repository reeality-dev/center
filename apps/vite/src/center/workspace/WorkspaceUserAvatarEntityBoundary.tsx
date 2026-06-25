import { type CSSProperties, type ReactNode } from "react";

import { WorkspaceEntityBoundary } from "./WorkspaceEntityBoundary.js";

export function WorkspaceUserAvatarEntityBoundary({
  clerkUserId,
  displayName,
  source = "workspace.user-avatar",
  style,
  children,
}: {
  clerkUserId?: string | null;
  displayName: string;
  source?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const entityId = clerkUserId?.trim() ?? "";
  if (!entityId) {
    return <>{children}</>;
  }
  return (
    <WorkspaceEntityBoundary
      as="span"
      entity={{ entityType: "center.user", entityId }}
      label={displayName}
      source={source}
      style={{
        display: "inline-flex",
        flex: "0 0 auto",
        lineHeight: 0,
        ...style,
      }}
    >
      {children}
    </WorkspaceEntityBoundary>
  );
}
