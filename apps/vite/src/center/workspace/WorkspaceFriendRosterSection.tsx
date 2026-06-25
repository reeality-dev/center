import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { FiPlus, FiStar, FiUsers } from "react-icons/fi";

import { WorkspaceAvatar } from "./WorkspaceAvatar.js";
import { WorkspaceButton } from "@/core/components/Button.js";

import { buildWorkspaceFriendsPath } from "./parseWorkspacePath.js";
import {
  centerBrandRosterCardBackground,
  centerBrandRosterCardBorder,
  centerBrandRosterEmptySectionStyle,
  resolveCenterBrandAvatarColor,
} from "./centerBrandPalette.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { useCenterUIPaneVariant } from "./CenterUIContext.js";
import { WorkspaceEntityBoundary } from "./WorkspaceEntityBoundary.js";
import { WorkspaceFileTileVisual } from "./WorkspaceFileTileVisual.js";
import { WorkspaceCard, WorkspaceColumnEmptyState } from "./WorkspaceUiPrimitives.js";

export const FRIEND_ROSTER_GRID_MAX_INLINE_HEIGHT_PX = 240;
export const FRIEND_ROSTER_GRID_MAX_INSPECTOR_HEIGHT_PX = 112;

export type FriendRosterEntry = {
  id: string;
  kind: "human" | "virtual";
  clerkUserId?: string;
  username?: string;
  displayName: string;
  avatarColor: string;
  avatarUrl?: string;
  avatarFile?: {
    id: string;
    fileName: string;
    contentType: string;
    size: number;
  };
  status: "owner" | "friend" | "virtual_friend";
  centerRole?: "admin" | "user";
  model?: string;
  prompt?: string;
  note?: string;
  /** When set, used as the tile second line (e.g. chat handoff) instead of `rosterTileCaption`. */
  displayCaption?: string;
};

export type FriendRosterDensity = "default" | "compact" | "inspector";

type RosterStyleBundle = {
  sectionStyle: CSSProperties;
  sectionHeaderStyle: CSSProperties;
  sectionTitleStyle: CSSProperties;
  tileGridStyle: CSSProperties;
  tileBaseStyle: CSSProperties;
  tileButtonStyle: CSSProperties;
  tileNameStyle: CSSProperties;
  tileCaptionStyle: CSSProperties;
  tileBorderRadius: string;
  scrollableGridWrapStyle: CSSProperties;
  emptyStateStyle: CSSProperties;
};

const sectionSquareEmptyStateStyle: CSSProperties = centerBrandRosterEmptySectionStyle();

function rosterEmptyStateStyle(density: FriendRosterDensity): CSSProperties {
  if (density === "inspector") {
    return {
      minHeight: 0,
      flex: "0 0 auto",
      padding: 0,
    };
  }
  if (density === "compact") {
    return {
      minHeight: 0,
      flex: "0 1 auto",
      padding: "0.75rem 0.5rem",
    };
  }
  return {
    minHeight: 0,
    flex: "1 1 0%",
  };
}

function rosterStylesForDensity(density: FriendRosterDensity): RosterStyleBundle {
  if (density === "inspector") {
    return {
      sectionStyle: {
        display: "flex",
        flexDirection: "column",
        gap: "0.32rem",
        flex: "0 0 auto",
        minHeight: 0,
        minWidth: 0,
        width: "100%",
        boxSizing: "border-box",
      },
      sectionHeaderStyle: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.35rem",
        flexShrink: 0,
      },
      sectionTitleStyle: {
        margin: 0,
        fontSize: "0.68rem",
        fontWeight: 650,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        color: "var(--workspace-text-muted)",
        lineHeight: 1.25,
      },
      tileGridStyle: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(5.25rem, 1fr))",
        gap: "0.35rem",
      },
      tileBaseStyle: {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        gap: "0.24rem",
        padding: "0.42rem 0.32rem 0.38rem",
        textAlign: "center",
        minHeight: "3.65rem",
        boxSizing: "border-box",
      },
      tileButtonStyle: {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        gap: "0.24rem",
        padding: "0.42rem 0.32rem 0.38rem",
        textAlign: "center",
        minHeight: "3.65rem",
        boxSizing: "border-box",
        cursor: "pointer",
        font: "inherit",
        color: "inherit",
        width: "100%",
        transition: "transform 150ms ease, box-shadow 150ms ease, border-color 150ms ease",
      },
      tileNameStyle: {
        fontSize: "0.68rem",
        fontWeight: 600,
        color: "var(--workspace-text)",
        lineHeight: 1.15,
        maxWidth: "100%",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      },
      tileCaptionStyle: {
        fontSize: "0.58rem",
        color: "var(--workspace-text-muted)",
        maxWidth: "100%",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      },
      tileBorderRadius: "0.72rem",
      scrollableGridWrapStyle: {
        minHeight: 0,
        maxHeight: FRIEND_ROSTER_GRID_MAX_INSPECTOR_HEIGHT_PX,
        overflowY: "auto",
        width: "100%",
        boxSizing: "border-box",
      },
      emptyStateStyle: rosterEmptyStateStyle("inspector"),
    };
  }
  if (density === "compact") {
    return {
      sectionStyle: {
        display: "flex",
        flexDirection: "column",
        gap: "0.45rem",
        flex: "0 0 auto",
        minHeight: 0,
        minWidth: 0,
        width: "100%",
        boxSizing: "border-box",
      },
      sectionHeaderStyle: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.45rem",
        flexShrink: 0,
      },
      sectionTitleStyle: {
        margin: 0,
        fontSize: "0.88rem",
        fontWeight: 600,
        color: "var(--workspace-text)",
        lineHeight: 1.25,
      },
      tileGridStyle: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(8.5rem, 1fr))",
        gap: "0.5rem",
      },
      tileBaseStyle: {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        gap: "0.45rem",
        padding: "0.7rem 0.5rem 0.6rem",
        textAlign: "center",
        minHeight: "6.25rem",
        boxSizing: "border-box",
      },
      tileButtonStyle: {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        gap: "0.45rem",
        padding: "0.7rem 0.5rem 0.6rem",
        textAlign: "center",
        minHeight: "6.25rem",
        boxSizing: "border-box",
        cursor: "pointer",
        font: "inherit",
        color: "inherit",
        width: "100%",
        transition: "transform 150ms ease, box-shadow 150ms ease, border-color 150ms ease",
      },
      tileNameStyle: {
        fontSize: "0.82rem",
        fontWeight: 600,
        color: "var(--workspace-text)",
        lineHeight: 1.2,
        maxWidth: "100%",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        marginTop: "0.1rem",
      },
      tileCaptionStyle: {
        fontSize: "0.7rem",
        color: "var(--workspace-text-muted)",
        maxWidth: "100%",
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
      },
      scrollableGridWrapStyle: {
        minHeight: 0,
        maxHeight: FRIEND_ROSTER_GRID_MAX_INLINE_HEIGHT_PX,
        overflowY: "auto",
        width: "100%",
        boxSizing: "border-box",
      },
      tileBorderRadius: "1.1rem",
      emptyStateStyle: rosterEmptyStateStyle("compact"),
    };
  }
  return {
    sectionStyle: {
      display: "flex",
      flexDirection: "column",
      gap: "0.9rem",
      flex: "1 1 0%",
      minHeight: "12rem",
      minWidth: 0,
      width: "100%",
    },
    sectionHeaderStyle: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "0.6rem",
      flexShrink: 0,
    },
    sectionTitleStyle: {
      margin: 0,
      fontSize: "1.05rem",
      fontWeight: 600,
      color: "var(--workspace-text)",
    },
    tileGridStyle: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fill, minmax(10.5rem, 1fr))",
      gap: "0.75rem",
    },
    tileBaseStyle: {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: "0.72rem",
      padding: "1.55rem 1.1rem 1.35rem",
      textAlign: "center",
      minHeight: "10rem",
    },
    tileButtonStyle: {
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: "0.72rem",
      padding: "1.55rem 1.1rem 1.35rem",
      textAlign: "center",
      minHeight: "10rem",
      cursor: "pointer",
      font: "inherit",
      color: "inherit",
      width: "100%",
      transition: "transform 150ms ease, box-shadow 150ms ease, border-color 150ms ease",
    },
    tileCaptionStyle: {
      fontSize: "0.8rem",
      color: "var(--workspace-text-muted)",
      maxWidth: "100%",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
    },
    tileNameStyle: {
      fontSize: "1rem",
      fontWeight: 600,
      color: "var(--workspace-text)",
      lineHeight: 1.2,
      maxWidth: "100%",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      marginTop: "0.2rem",
    },
    scrollableGridWrapStyle: {
      minHeight: 0,
      overflow: "visible",
    },
    tileBorderRadius: "1.35rem",
    emptyStateStyle: rosterEmptyStateStyle("default"),
  };
}

function rosterEmptyStateDensity(density: FriendRosterDensity): "default" | "compact" | "inspector" {
  if (density === "inspector") {
    return "inspector";
  }
  if (density === "compact") {
    return "compact";
  }
  return "default";
}

function rosterEmptyIconSize(density: FriendRosterDensity): number {
  if (density === "inspector") {
    return 14;
  }
  if (density === "compact") {
    return 18;
  }
  return 22;
}

function rosterAvatarSize(density: FriendRosterDensity): "sm" | "md" | "lg" {
  if (density === "inspector") {
    return "sm";
  }
  if (density === "compact") {
    return "md";
  }
  return "lg";
}

function rosterIconSize(density: FriendRosterDensity): number {
  if (density === "inspector") {
    return 11;
  }
  if (density === "compact") {
    return 13;
  }
  return 15;
}

/** Default (full Friends page) tile caption text style — e.g. detail dialog chips. */
export const FRIEND_ROSTER_DEFAULT_TILE_CAPTION_STYLE = rosterStylesForDensity("default").tileCaptionStyle;

export function rosterTileCaption(entry: FriendRosterEntry, revealVirtualIdentity = true): string | null {
  if (entry.kind === "virtual" && !revealVirtualIdentity) {
    return entry.username ? `@${entry.username}` : null;
  }
  if (entry.displayCaption?.trim()) {
    return entry.displayCaption.trim();
  }
  if (entry.status === "owner") {
    return "Owner";
  }
  if (entry.kind === "virtual" && revealVirtualIdentity) {
    return entry.model?.trim() || "Virtual friend";
  }
  if (entry.username) {
    return `@${entry.username}`;
  }
  if (entry.centerRole === "admin") {
    return "Admin";
  }
  return null;
}

type FriendTileBaseProps = {
  entry: FriendRosterEntry;
  density: FriendRosterDensity;
};

export function WorkspaceFriendAvatar({
  entry,
  size,
  icon,
  visualSizePx,
  style,
  title,
  showPresence = false,
}: {
  entry: Pick<FriendRosterEntry, "displayName" | "avatarColor" | "avatarUrl" | "avatarFile">;
  size: "sm" | "md" | "lg";
  icon?: ReactNode;
  visualSizePx?: number;
  style?: CSSProperties;
  title?: string;
  showPresence?: boolean;
}) {
  const session = useCenterSession();
  const sizeMap = {
    sm: "1.5rem",
    md: "2rem",
    lg: "2.5rem",
  };
  const sizePxMap = {
    sm: 24,
    md: 32,
    lg: 40,
  };
  const avatarFile = entry.avatarFile;
  const dimPx = visualSizePx ?? sizePxMap[size];
  const presenceSizePx = Math.max(7, Math.round(dimPx * 0.34));
  const visualStyle =
    visualSizePx != null
      ? {
          width: `${visualSizePx}px`,
          height: `${visualSizePx}px`,
          fontSize: `${Math.max(10, Math.round(visualSizePx * 0.42))}px`,
        }
      : null;
  if (!avatarFile) {
    return (
      <WorkspaceAvatarPresenceFrame showPresence={showPresence} sizePx={presenceSizePx}>
        <WorkspaceAvatar
          name={entry.displayName}
          color={entry.avatarColor}
          imageUrl={entry.avatarUrl}
          size={size}
          icon={icon}
          title={title}
          style={{ ...visualStyle, ...style }}
        />
      </WorkspaceAvatarPresenceFrame>
    );
  }
  const dim = visualSizePx != null ? `${visualSizePx}px` : sizeMap[size];
  return (
    <WorkspaceAvatarPresenceFrame showPresence={showPresence} sizePx={presenceSizePx}>
      <div
        aria-hidden="true"
        title={title ?? entry.displayName}
        style={{
          width: dim,
          height: dim,
          borderRadius: "50%",
          overflow: "hidden",
          flexShrink: 0,
          background: resolveCenterBrandAvatarColor({ name: entry.displayName, color: entry.avatarColor }),
          ...style,
        }}
      >
        <WorkspaceFileTileVisual
          fileId={avatarFile.id}
          contentType={avatarFile.contentType}
          fileName={avatarFile.fileName}
          size={avatarFile.size}
          iconScale={1}
          isAuthReady={session.isAuthReady}
          isAuthenticated={session.isAuthenticated}
          frame="bare"
          mediaFit="cover"
        />
      </div>
    </WorkspaceAvatarPresenceFrame>
  );
}

function WorkspaceAvatarPresenceFrame({
  children,
  showPresence,
  sizePx,
}: {
  children: ReactNode;
  showPresence: boolean;
  sizePx: number;
}) {
  if (!showPresence) {
    return <>{children}</>;
  }
  return (
    <span
      style={{
        position: "relative",
        display: "inline-flex",
        flex: "0 0 auto",
        lineHeight: 0,
      }}
    >
      {children}
      <svg
        aria-hidden="true"
        viewBox="0 0 12 12"
        width={sizePx}
        height={sizePx}
        style={{
          position: "absolute",
          insetInlineEnd: -1,
          insetBlockEnd: -1,
          pointerEvents: "none",
        }}
      >
        <circle cx="6" cy="6" r="5" fill="var(--center-brand-jade)" stroke="var(--workspace-panel)" strokeWidth="2" />
      </svg>
    </span>
  );
}

export function FriendTile({
  entry,
  onOpen,
  density = "default",
  revealVirtualIdentity = true,
}: FriendTileBaseProps & { onOpen?: () => void; revealVirtualIdentity?: boolean }) {
  const paneVariant = useCenterUIPaneVariant();
  const styles = rosterStylesForDensity(density);
  const caption = rosterTileCaption(entry, revealVirtualIdentity);
  const avatarIcon =
    entry.kind === "virtual" && revealVirtualIdentity ? <FiStar size={rosterIconSize(density)} /> : undefined;
  const interactive = Boolean(onOpen);
  const avatarSize = rosterAvatarSize(density);
  const entityType = entry.kind === "virtual" ? "center.virtualFriend" : "center.user";
  const entityId = entry.kind === "virtual" ? entry.id : entry.clerkUserId ?? entry.id;
  const entityText = [entry.note, entry.prompt, entry.model].map((value) => value?.trim()).filter(Boolean).join("\n");
  const openFromKeyboard = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!onOpen) {
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpen();
    }
  };

  const tileBody = (
    <>
      <WorkspaceFriendAvatar
        entry={entry}
        size={avatarSize}
        icon={avatarIcon}
        showPresence={entry.kind === "virtual"}
      />
      <span style={styles.tileNameStyle}>{entry.displayName}</span>
      {caption ? <span style={styles.tileCaptionStyle}>{caption}</span> : null}
    </>
  );

  const tile = interactive && onOpen
    ? (
      <WorkspaceCard
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={openFromKeyboard}
        border={centerBrandRosterCardBorder({ interactive: true, variant: paneVariant })}
        borderRadius={styles.tileBorderRadius}
        background={centerBrandRosterCardBackground({ variant: paneVariant })}
        style={styles.tileButtonStyle}
      >
        {tileBody}
      </WorkspaceCard>
    )
    : (
      <WorkspaceCard
        border={centerBrandRosterCardBorder({ variant: paneVariant })}
        borderRadius={styles.tileBorderRadius}
        background={centerBrandRosterCardBackground({ variant: paneVariant })}
        style={styles.tileBaseStyle}
      >
        {tileBody}
      </WorkspaceCard>
    );

  return (
    <WorkspaceEntityBoundary
      entity={{ entityType, entityId }}
      label={entry.displayName}
      path={buildWorkspaceFriendsPath()}
      text={entityText || undefined}
      style={{ minWidth: 0 }}
    >
      {tile}
    </WorkspaceEntityBoundary>
  );
}

type SelectableRosterCardProps = {
  name: string;
  color: string;
  caption: string;
  title?: string;
  selected: boolean;
  onSelect: () => void;
  density: FriendRosterDensity;
  icon?: ReactNode;
  imageUrl?: string;
  avatarFile?: FriendRosterEntry["avatarFile"];
  showPresence?: boolean;
};

/**
 * Picker-style tile: same card treatment as `FriendTile` (interactive) but for single-choice selection.
 */
export function SelectableRosterCard({
  name,
  color,
  caption,
  title: captionTitle,
  selected,
  onSelect,
  density,
  icon,
  imageUrl,
  avatarFile,
  showPresence = false,
}: SelectableRosterCardProps) {
  const paneVariant = useCenterUIPaneVariant();
  const styles = rosterStylesForDensity(density);
  const avatarSize = rosterAvatarSize(density);
  const selectedAccentCssVar = paneVariant === "gold" ? "--center-brand-gold" : "--center-brand-purple";
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className="min-w-0"
      style={{
        ...styles.tileButtonStyle,
        border: centerBrandRosterCardBorder({ interactive: true, selected, variant: paneVariant }),
        background: centerBrandRosterCardBackground({ selected, variant: paneVariant }),
        boxShadow: selected
          ? `0 0 0 1px color-mix(in srgb, var(${selectedAccentCssVar}) 18%, transparent)`
          : "none",
        borderRadius: styles.tileBorderRadius,
        boxSizing: "border-box",
      }}
    >
      <WorkspaceFriendAvatar
        entry={{
          displayName: name,
          avatarColor: color,
          avatarUrl: imageUrl,
          avatarFile,
        }}
        size={avatarSize}
        icon={icon}
        showPresence={showPresence}
      />
      <span style={styles.tileNameStyle}>{name}</span>
      <span style={styles.tileCaptionStyle} title={captionTitle ?? caption}>
        {caption}
      </span>
    </button>
  );
}

export type RosterModelPickerItem = {
  id: string;
  label: string;
  caption: string;
  color: string;
  imageUrl?: string;
  icon: ReactNode;
};

export function RosterModelPickerSection({
  title,
  items,
  selectedId,
  onSelect,
  density = "default",
  constrainGrid = false,
}: {
  title: string;
  items: readonly RosterModelPickerItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  density?: FriendRosterDensity;
  /** When true, inner grid scrolls after `FRIEND_ROSTER_GRID_MAX_INLINE_HEIGHT_PX` (e.g. handoff). */
  constrainGrid?: boolean;
}) {
  const styles = rosterStylesForDensity(density);
  const grid = (
    <div style={styles.tileGridStyle}>
      {items.map((item) => (
        <SelectableRosterCard
          key={item.id}
          name={item.label}
          color={item.color}
          imageUrl={item.imageUrl}
          caption={item.caption}
          title={item.caption}
          selected={item.id === selectedId}
          onSelect={() => onSelect(item.id)}
          density={density}
          icon={item.icon}
        />
      ))}
    </div>
  );
  return (
    <section style={styles.sectionStyle} className="min-h-0 min-w-0">
      <header style={styles.sectionHeaderStyle}>
        <h2 style={styles.sectionTitleStyle}>{title}</h2>
      </header>
      {constrainGrid ? <div className="min-h-0 w-full" style={styles.scrollableGridWrapStyle}>{grid}</div> : grid}
    </section>
  );
}

export function FriendSection({
  title,
  friends,
  emptyLabel,
  canManage,
  addTitle,
  onAdd,
  onOpen,
  density = "default",
  emptyIcon,
  /** When set, pick selection instead of open-for-detail. */
  selection,
  /**
   * When true (e.g. compact handoff), the **inner grid** scrolls and caps at
   * `FRIEND_ROSTER_GRID_MAX_INLINE_HEIGHT_PX` — not the full inspector.
   */
  constrainGrid = false,
  revealVirtualIdentity = true,
  emptyStateVariant = "plain",
}: {
  title: string;
  friends: readonly FriendRosterEntry[];
  emptyLabel: string;
  canManage: boolean;
  addTitle: string;
  onAdd?: () => void;
  onOpen?: (entry: FriendRosterEntry) => void;
  density?: FriendRosterDensity;
  emptyIcon?: ReactNode;
  selection?: { selectedId: string; onSelect: (id: string) => void };
  constrainGrid?: boolean;
  revealVirtualIdentity?: boolean;
  emptyStateVariant?: "plain" | "sectionSquare";
}) {
  const onAddAction = onAdd ?? (() => {});
  const onOpenAction = onOpen ?? ((_entry: FriendRosterEntry) => {});
  const styles = rosterStylesForDensity(density);
  /** Header + control uses compact `WorkspaceButton` icon sizing; SVG cap comes from `size="sm"`. */
  const iconSize = rosterIconSize(density);
  const emptyStateStyle =
    emptyStateVariant === "sectionSquare" && density === "default"
      ? sectionSquareEmptyStateStyle
      : constrainGrid
        ? styles.emptyStateStyle
        : undefined;
  const gridContent =
    friends.length === 0 ? (
      <WorkspaceColumnEmptyState
        density={rosterEmptyStateDensity(density)}
        icon={
          emptyIcon ??
          (density === "inspector"
            ? title.toLowerCase().includes("virtual") ? (
                <FiStar size={rosterEmptyIconSize(density)} aria-hidden />
              ) : (
                <FiUsers size={rosterEmptyIconSize(density)} aria-hidden />
              )
            : undefined)
        }
        style={emptyStateStyle}
      >
        {emptyLabel}
      </WorkspaceColumnEmptyState>
    ) : (
      <div style={styles.tileGridStyle}>
        {friends.map((entry) =>
          selection ? (
            <SelectableRosterCard
              key={entry.id}
              name={entry.displayName}
              color={entry.avatarColor}
              imageUrl={entry.avatarUrl}
              avatarFile={entry.avatarFile}
              caption={rosterTileCaption(entry, revealVirtualIdentity) ?? "—"}
              title={rosterTileCaption(entry, revealVirtualIdentity) ?? entry.displayName}
              selected={entry.id === selection.selectedId}
              onSelect={() => selection.onSelect(entry.id)}
              density={density}
              icon={entry.kind === "virtual" && revealVirtualIdentity ? <FiStar size={iconSize} /> : undefined}
              showPresence={entry.kind === "virtual"}
            />
          ) : (
            <FriendTile
              key={entry.id}
              entry={entry}
              onOpen={onOpen ? () => onOpenAction(entry) : undefined}
              density={density}
              revealVirtualIdentity={revealVirtualIdentity}
            />
          ),
        )}
      </div>
    );
  return (
    <section style={styles.sectionStyle} className="min-h-0 min-w-0">
      <header style={styles.sectionHeaderStyle}>
        <h2 style={styles.sectionTitleStyle}>{title}</h2>
        {canManage ? (
          <WorkspaceButton
            type="button"
            appearance="secondaryOutline"
            size="xs"
            onClick={onAddAction}
            icon={<FiPlus aria-hidden />}
            title={addTitle}
            aria-label={addTitle}
          />
        ) : null}
      </header>
      {constrainGrid && friends.length > 0 ? (
        <div className="min-h-0 w-full" style={styles.scrollableGridWrapStyle}>
          {gridContent}
        </div>
      ) : (
        gridContent
      )}
    </section>
  );
}
