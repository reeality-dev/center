import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FiBell } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";
import { WorkspaceAvatar } from "./WorkspaceAvatar.js";
import {
  CENTER_BRAND_NOTIFICATION_ROW_HOVER_CLASS,
  CENTER_BRAND_NOTIFICATION_UNREAD_ROW_HOVER_CLASS,
  centerBrandAvatarColorForKey,
  centerBrandNotificationActionRowStyle,
  centerBrandNotificationBadgeStyle,
  centerBrandNotificationsPopoverStyle,
  centerBrandNotificationUnreadRowStyle,
} from "./centerBrandPalette.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { mutedStyle } from "./workspaceChromeStyles.js";
import { WorkspaceUserAvatarEntityBoundary } from "./WorkspaceUserAvatarEntityBoundary.js";
import type { CenterSessionViewerProfile } from "./types.js";

type WorkspaceNotification = {
  id: string;
  workspaceId?: string;
  type?: string;
  data?: Record<string, unknown>;
  title: string;
  body?: string;
  href?: string;
  readAt?: string | null;
  createdAt: string;
};

type WorkspaceNotificationProfile = {
  clerkUserId: string;
  displayName: string;
  username?: string;
  avatarColor?: string;
  avatarUrl?: string;
};

type WorkspaceNotificationsResponse = {
  notifications?: WorkspaceNotification[];
  profileByClerkUserId?: Record<string, WorkspaceNotificationProfile>;
};

export function CenterWorkspaceNotificationsBell({
  navigate,
  viewerProfile,
}: {
  navigate: (pathname: string, search?: string) => void;
  viewerProfile?: CenterSessionViewerProfile;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [requestActionBusyId, setRequestActionBusyId] = useState<string | null>(null);
  const [requestActionError, setRequestActionError] = useState<string | null>(null);
  const query = useActionQuery<
    "center.workspace.notifications.list",
    undefined,
    WorkspaceNotificationsResponse
  >("center.workspace.notifications.list", undefined);
  const notifications = query.data?.notifications ?? [];
  const unreadCount = notifications.filter((notification) => !notification.readAt).length;
  const profileByClerkUserId = query.data?.profileByClerkUserId ?? {};

  const friendRequestIdForNotification = useCallback((notification: WorkspaceNotification): string => {
    const raw = notification.data?.friendRequestId;
    return typeof raw === "string" ? raw.trim() : "";
  }, []);

  const avatarUserIdForNotification = useCallback((notification: WorkspaceNotification): string => {
    const explicitUserIds = notification.data?.userIds;
    if (Array.isArray(explicitUserIds)) {
      const first = explicitUserIds.find((value) => typeof value === "string" && value.trim() !== "");
      if (typeof first === "string") {
        return first.trim();
      }
    }
    const explicitClerkUserIds = notification.data?.clerkUserIds;
    if (Array.isArray(explicitClerkUserIds)) {
      const first = explicitClerkUserIds.find((value) => typeof value === "string" && value.trim() !== "");
      if (typeof first === "string") {
        return first.trim();
      }
    }
    return "";
  }, []);

  const profileForNotification = useCallback(
    (notification: WorkspaceNotification): WorkspaceNotificationProfile => {
      const clerkUserId = avatarUserIdForNotification(notification);
      const viewerClerkUserId = viewerProfile?.clerkUserId?.trim() || "";
      if (clerkUserId === viewerClerkUserId && viewerProfile) {
        return {
          clerkUserId,
          displayName: viewerProfile.displayName?.trim() || viewerProfile.username?.trim() || clerkUserId,
          username: viewerProfile.username,
          avatarColor: viewerProfile.avatarColor,
          avatarUrl: viewerProfile.avatarUrl,
        };
      }
      const profile = profileByClerkUserId[clerkUserId];
      if (profile) {
        return profile;
      }
      return {
        clerkUserId,
        displayName: clerkUserId || "User",
        avatarColor: centerBrandAvatarColorForKey(clerkUserId),
      };
    },
    [avatarUserIdForNotification, profileByClerkUserId, viewerProfile],
  );

  const openNotification = useCallback(
    async (notification: WorkspaceNotification) => {
      if (notification.type === "friend_request.received" && !notification.readAt) {
        return;
      }
      try {
        await runAction({
          action: "center.workspace.notifications.markRead",
          opts: { notificationId: notification.id },
        });
        void query.refetch();
      } catch {
        // Opening the linked workspace item is still useful if marking read fails.
      }
      setOpen(false);
      if (notification.href?.startsWith("/workspace")) {
        const [pathnamePart, searchPart] = notification.href.split("?", 2);
        const params = new URLSearchParams(searchPart ?? "");
        const notificationWorkspaceId = notification.workspaceId?.trim();
        if (notificationWorkspaceId && !params.has("workspaceId")) {
          params.set("workspaceId", notificationWorkspaceId);
        }
        navigate(pathnamePart || "/workspace", params.toString());
      }
    },
    [navigate, query],
  );

  const resolveFriendRequest = useCallback(
    async (notification: WorkspaceNotification, decision: "accept_request" | "reject_request") => {
      const requestId = friendRequestIdForNotification(notification);
      if (!requestId) {
        return;
      }
      setRequestActionError(null);
      setRequestActionBusyId(requestId);
      try {
        await runAction({
          action: "center.workspace.friends.update",
          opts: { intent: decision, requestId },
        });
        await query.refetch();
      } catch (error) {
        setRequestActionError(error instanceof Error ? error.message : String(error));
      } finally {
        setRequestActionBusyId(null);
      }
    },
    [friendRequestIdForNotification, query],
  );

  const closeNotifications = useCallback(() => {
    setOpen(false);
  }, []);

  const toggleNotifications = useCallback(() => {
    setOpen((current) => {
      const next = !current;
      if (next) {
        void query.refetch();
        setRequestActionError(null);
      }
      return next;
    });
  }, [query]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeNotifications();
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
      closeNotifications();
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [closeNotifications, open]);

  return (
    <div ref={containerRef} style={{ position: "relative", display: "inline-flex" }}>
      <WorkspaceButton
        type="button"
        appearance="chrome"
        size="sm"
        active={open}
        aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : "Notifications"}
        title="Notifications"
        onClick={toggleNotifications}
        icon={
          <span style={{ position: "relative", display: "inline-flex", lineHeight: 0 }}>
            <FiBell size={14} />
            {unreadCount > 0 ? (
              <span
                aria-hidden
                style={{
                  position: "absolute",
                  top: "-0.35rem",
                  right: "-0.45rem",
                  minWidth: "0.85rem",
                  height: "0.85rem",
                  padding: "0 0.18rem",
                  borderRadius: "999px",
                  fontSize: "0.58rem",
                  lineHeight: "0.85rem",
                  textAlign: "center",
                  ...centerBrandNotificationBadgeStyle(),
                }}
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : null}
          </span>
        }
      />
      {open ? (
        <div
          style={{
            position: "fixed",
            zIndex: 10000,
            pointerEvents: "auto",
            top: "calc(env(safe-area-inset-top, 0px) + 3rem)",
            right: "max(0.5rem, env(safe-area-inset-right, 0px))",
            width: "min(24rem, calc(100vw - 1rem))",
            maxHeight: "calc(100dvh - 4rem)",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            padding: "0.3rem",
            borderRadius: "0.65rem",
            ...centerBrandNotificationsPopoverStyle(),
          }}
        >
          <WorkspaceErrorToast actionName="workspace.notifications" message={requestActionError} />
          {notifications.length === 0 ? (
            <div style={{ ...mutedStyle(), padding: "0.55rem" }}>No notifications</div>
          ) : (
            <div
              style={{
                display: "grid",
                gap: "0.45rem",
                overflowY: "auto",
                minHeight: 0,
                padding: "0.15rem",
              }}
            >
              {notifications.map((notification) => {
                const requestId = friendRequestIdForNotification(notification);
                const canResolveRequest = notification.type === "friend_request.received" && !notification.readAt && requestId;
                const notificationProfile = profileForNotification(notification);
                const avatar = (
                  <WorkspaceUserAvatarEntityBoundary
                    clerkUserId={notificationProfile.clerkUserId}
                    displayName={notificationProfile.displayName}
                    source="workspace.notifications.avatar"
                    style={{ alignSelf: "start", marginTop: "0.02rem" }}
                  >
                    <WorkspaceAvatar
                      name={notificationProfile.displayName}
                      color={notificationProfile.avatarColor}
                      imageUrl={notificationProfile.avatarUrl}
                      size="sm"
                      title={notificationProfile.displayName}
                      style={{
                        width: "1.75rem",
                        height: "1.75rem",
                        fontSize: "0.72rem",
                      }}
                    />
                  </WorkspaceUserAvatarEntityBoundary>
                );
                if (canResolveRequest) {
                  const busy = requestActionBusyId === requestId;
                  return (
                    <div
                      key={notification.id}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1.75rem minmax(0, 1fr)",
                        columnGap: "0.58rem",
                        padding: "0.7rem 0.58rem",
                        borderRadius: "0.35rem",
                        color: "var(--workspace-text)",
                        ...centerBrandNotificationActionRowStyle(),
                      }}
                    >
                      {avatar}
                      <div style={{ display: "grid", gap: "0.5rem", minWidth: 0 }}>
                        <div style={{ display: "grid", gap: "0.15rem", minWidth: 0 }}>
                          <span style={{ fontSize: "0.8rem", fontWeight: 650, lineHeight: 1.25 }}>{notification.title}</span>
                          {notification.body ? (
                            <span
                              style={{
                                ...mutedStyle(),
                                display: "-webkit-box",
                                overflow: "hidden",
                                WebkitBoxOrient: "vertical",
                                WebkitLineClamp: 1,
                                fontSize: "0.72rem",
                                lineHeight: 1.3,
                                wordBreak: "break-word",
                              }}
                            >
                              {notification.body}
                            </span>
                          ) : null}
                        </div>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.35rem", flexWrap: "wrap" }}>
                          <WorkspaceButton
                            type="button"
                            appearance="secondaryOutline"
                            size="sm"
                            disabled={busy}
                            onClick={() => void resolveFriendRequest(notification, "reject_request")}
                          >
                            Reject
                          </WorkspaceButton>
                          <WorkspaceButton
                            type="button"
                            appearance="primary"
                            size="sm"
                            disabled={busy}
                            onClick={() => void resolveFriendRequest(notification, "accept_request")}
                          >
                            Accept
                          </WorkspaceButton>
                        </div>
                      </div>
                    </div>
                  );
                }
                return (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => void openNotification(notification)}
                    className={`w-full text-left ${notification.readAt ? CENTER_BRAND_NOTIFICATION_ROW_HOVER_CLASS : CENTER_BRAND_NOTIFICATION_UNREAD_ROW_HOVER_CLASS}`}
                    style={{
                      width: "100%",
                      display: "grid",
                      gridTemplateColumns: "1.75rem minmax(0, 1fr)",
                      columnGap: "0.58rem",
                      padding: "0.7rem 0.58rem",
                      borderRadius: "0.35rem",
                      border: notification.readAt ? "1px solid transparent" : undefined,
                      background: notification.readAt ? "transparent" : undefined,
                      color: "var(--workspace-text)",
                      font: "inherit",
                      textAlign: "left",
                      cursor: "pointer",
                      minWidth: 0,
                      ...(notification.readAt ? {} : centerBrandNotificationUnreadRowStyle()),
                    }}
                  >
                    {avatar}
                    <span style={{ display: "grid", gap: "0.22rem", minWidth: 0 }}>
                      <span style={{ fontSize: "0.8rem", fontWeight: 650, lineHeight: 1.25 }}>{notification.title}</span>
                      {notification.body ? (
                        <span
                          style={{
                            ...mutedStyle(),
                            display: "-webkit-box",
                            overflow: "hidden",
                            WebkitBoxOrient: "vertical",
                            WebkitLineClamp: 1,
                            fontSize: "0.72rem",
                            lineHeight: 1.3,
                            wordBreak: "break-word",
                          }}
                        >
                          {notification.body}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
