import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { CenterProtectedStorageBanner } from "./CenterProtectedStorageBanner.js";
import { WorkspaceAvatar } from "./WorkspaceAvatar.js";
import { WorkspaceUserAvatarEntityBoundary } from "./WorkspaceUserAvatarEntityBoundary.js";
import { CenterSelect } from "./WorkspaceUiPrimitives.js";
import { centerBrandTopBarChipStyle } from "./centerBrandPalette.js";
import {
  workspaceTopBarChipAvatarStyle,
  workspaceTopBarChipLabelStyle,
  workspaceTopBarChipLayoutStyle,
} from "./workspaceChromeStyles.js";
import type { CenterSessionViewerProfile } from "./types.js";

export type ShellWorkspace = {
  id: string;
  name: string;
  isDefault: boolean;
};

export function WorkspaceSwitcherControl({
  workspace,
  workspaces,
  viewerProfile,
  isViewingAsOtherUser,
  showProtectedStorageNotice,
  onProtectedStorageAttentionChange,
  onChangeWorkspace,
}: {
  workspace: ShellWorkspace;
  workspaces: ShellWorkspace[];
  viewerProfile?: CenterSessionViewerProfile;
  isViewingAsOtherUser: boolean;
  showProtectedStorageNotice: boolean;
  onProtectedStorageAttentionChange: (needsAttention: boolean) => void;
  onChangeWorkspace: (workspaceId: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [hoverInside, setHoverInside] = useState(false);
  const popoverVisible = open || hoverInside;
  const closePopover = useCallback(() => {
    setOpen(false);
    setHoverInside(false);
  }, []);

  useEffect(() => {
    if (!popoverVisible) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closePopover();
      }
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (containerRef.current?.contains(target)) {
        return;
      }
      closePopover();
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [closePopover, popoverVisible]);
  const canSwitch = workspaces.length > 1;
  const selectableWorkspaces = workspaces.length > 0 ? workspaces : [workspace];
  const workspaceOwnerName =
    viewerProfile?.displayName || viewerProfile?.username || viewerProfile?.clerkUserId || workspace.name;
  const workspaceContextLabel = workspace.name.trim() || "Workspace";
  const renderControl = (protectedStorage: { needsAttention: boolean; content: ReactNode | null }) => (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        display: "inline-flex",
        minWidth: 0,
      }}
      onPointerEnter={() => setHoverInside(true)}
      onPointerLeave={() => setHoverInside(false)}
    >
      <button
        type="button"
        aria-expanded={popoverVisible}
        aria-haspopup="dialog"
        aria-label="Workspace context"
        onClick={() => setOpen((current) => !current)}
        style={{
          ...workspaceTopBarChipLayoutStyle({ hasLeadingAvatar: isViewingAsOtherUser }),
          ...centerBrandTopBarChipStyle("--center-brand-purple", { gradient: true }),
          minWidth: 0,
          cursor: "pointer",
        }}
      >
        {isViewingAsOtherUser ? (
          <WorkspaceUserAvatarEntityBoundary
            clerkUserId={viewerProfile?.clerkUserId}
            displayName={workspaceOwnerName}
            source="workspace.switcher.avatar"
          >
            <WorkspaceAvatar
              name={workspaceOwnerName}
              color={viewerProfile?.avatarColor}
              imageUrl={viewerProfile?.avatarUrl}
              size="sm"
              title={workspaceOwnerName}
              style={workspaceTopBarChipAvatarStyle()}
            />
          </WorkspaceUserAvatarEntityBoundary>
        ) : null}
        <span style={workspaceTopBarChipLabelStyle()}>{workspaceContextLabel}</span>
      </button>
      {popoverVisible ? (
        <div
          style={{
            position: "absolute",
            top: "100%",
            right: 0,
            zIndex: 50,
            paddingTop: "0.45rem",
            width: "min(22rem, calc(100vw - 2rem))",
            boxSizing: "border-box",
          }}
        >
          <div
            role="dialog"
            aria-label="Workspace details"
            style={{
              display: "grid",
              gap: "0.65rem",
              width: "100%",
              padding: "0.7rem",
              border: "1px solid var(--workspace-border-strong)",
              borderRadius: "0.5rem",
              background: "var(--workspace-panel)",
              boxShadow: "var(--workspace-shadow)",
            }}
          >
            {protectedStorage.needsAttention && protectedStorage.content ? protectedStorage.content : null}
            <CenterSelect
              ariaLabel="Switch workspace"
              value={workspace.id}
              disabled={!canSwitch}
              onChange={(value) => {
                closePopover();
                onChangeWorkspace(value);
              }}
              options={selectableWorkspaces.map((row) => ({
                value: row.id,
                label: `${row.name}${row.isDefault ? " · default" : ""}`,
              }))}
              fullWidth
            />
            <p style={{ color: "var(--workspace-text-muted)", fontSize: "0.78rem", lineHeight: 1.45, margin: 0 }}>
              This view is scoped to content saved in this workspace.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
  if (showProtectedStorageNotice) {
    return (
      <CenterProtectedStorageBanner onNeedsAttentionChange={onProtectedStorageAttentionChange}>
        {renderControl}
      </CenterProtectedStorageBanner>
    );
  }
  return renderControl({ needsAttention: false, content: null });
}
