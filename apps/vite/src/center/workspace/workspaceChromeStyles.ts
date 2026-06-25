import type { CSSProperties } from "react";

import { CENTER_EDITOR_FONT_FAMILY, CENTER_UI_FONT_FAMILY } from "../fontStacks.js";
import { centerBrandChipStyle, centerBrandPaletteCssVars, type CenterBrandChipCssVar } from "./centerBrandPalette.js";
import type { WorkspaceChromeMode } from "./workspaceChromeMode.js";
import {
  WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VAR,
  WORKSPACE_COLUMN_CONTENT_Y_GAP,
  WORKSPACE_COLUMN_CONTENT_Y_GAP_CSS_VAR,
  WORKSPACE_COLUMN_SPLIT_GAP,
  WORKSPACE_COLUMN_SPLIT_GAP_CSS_VAR,
  WORKSPACE_INSPECTOR_HANDOFF_SECTION_Y_GAP,
  WORKSPACE_INSPECTOR_HANDOFF_SECTION_Y_GAP_CSS_VAR,
  WORKSPACE_X_INSET,
  WORKSPACE_X_INSET_CSS_VAR,
  WORKSPACE_X_INSET_CSS_VALUE,
} from "./workspaceInsets.js";

export const WORKSPACE_NAV_ISLAND_GAP = "1.15rem";

export function workspaceChromeImportanceValue(importance: number | undefined): number {
  if (typeof importance !== "number" || !Number.isFinite(importance)) {
    return 1;
  }
  return Math.min(1, Math.max(0, importance));
}

export function workspaceChromeImportanceStyle(importance: number | undefined): CSSProperties {
  const value = workspaceChromeImportanceValue(importance);
  if (value >= 0.995) {
    return {};
  }
  return {
    opacity: value,
    filter: `saturate(${0.45 + value * 0.55}) contrast(${0.9 + value * 0.1})`,
    pointerEvents: value <= 0 ? "none" : undefined,
    transition: "opacity 150ms ease, filter 150ms ease",
  };
}

/** Shared workspace chrome tokens: brand gold/purple, greys, cyan / pink / green accents. */
export const workspaceThemeVars = {
  ...centerBrandPaletteCssVars,
  "--workspace-bg": "#0a0a0b",
  "--workspace-bg-wash": "#07090c",
  "--workspace-surface": "#0f0f11",
  "--workspace-surface-elevated": "#121214",
  "--workspace-surface-strong": "#121214",
  "--workspace-surface-soft": "rgba(15, 15, 17, 0.92)",
  "--workspace-panel": "#0f0f11",
  "--workspace-panel-soft": "rgba(15, 15, 17, 0.95)",
  "--workspace-panel-quiet": "rgba(18, 18, 20, 0.88)",
  "--workspace-border": "#1a1a1c",
  "--workspace-border-strong": "#252528",
  "--workspace-border-soft": "rgba(37, 37, 40, 0.55)",
  "--workspace-text": "#e2e8f0",
  "--workspace-text-soft": "#cbd5e1",
  "--workspace-text-muted": "#94a3b8",
  "--workspace-text-subtle": "#64748b",
  "--workspace-accent-cyan": "#22d3ee",
  "--workspace-accent-cyan-soft": "rgba(34, 211, 238, 0.16)",
  /** Muted “selected tool” / pressed chrome: tinted fg + soft fill + subtle outline (not neon cyan). */
  "--workspace-tool-active-bg": "rgba(34, 211, 238, 0.12)",
  "--workspace-tool-active-fg": "#7aa7b8",
  "--workspace-tool-active-outline": "rgba(120, 140, 150, 0.45)",
  "--workspace-accent-green": centerBrandPaletteCssVars["--center-brand-jade"],
  "--workspace-accent-green-soft": centerBrandPaletteCssVars["--center-brand-jade-soft"],
  "--workspace-accent-purple": centerBrandPaletteCssVars["--center-brand-purple"],
  "--workspace-accent-purple-soft": centerBrandPaletteCssVars["--center-brand-purple-soft"],
  "--workspace-accent-pink": "#e066b8",
  "--workspace-accent-pink-soft": "rgba(224, 102, 184, 0.16)",
  "--workspace-accent-yellow": "#e2e8f0",
  "--workspace-accent-red": centerBrandPaletteCssVars["--center-brand-rose"],
  "--workspace-shadow": "0 16px 40px rgba(0, 0, 0, 0.45)",
  "--workspace-ui-font": CENTER_UI_FONT_FAMILY,
  "--workspace-editor-font": CENTER_EDITOR_FONT_FAMILY,
  [WORKSPACE_X_INSET_CSS_VAR]: WORKSPACE_X_INSET,
  /** Single horizontal inset for list/detail/inspector column inner padding (headers, rows, bodies); same px as `--workspace-x-inset`. */
  [WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VAR]: `var(${WORKSPACE_X_INSET_CSS_VAR})`,
  /** Vertical gap / padding for stacked column content sections (not list chrome or column title rows). */
  [WORKSPACE_COLUMN_CONTENT_Y_GAP_CSS_VAR]: WORKSPACE_COLUMN_CONTENT_Y_GAP,
  [WORKSPACE_COLUMN_SPLIT_GAP_CSS_VAR]: WORKSPACE_COLUMN_SPLIT_GAP,
  /** Inspector collaboration handoff pane — section-to-section rhythm. */
  [WORKSPACE_INSPECTOR_HANDOFF_SECTION_Y_GAP_CSS_VAR]: WORKSPACE_INSPECTOR_HANDOFF_SECTION_Y_GAP,
} satisfies Record<string, string>;

export function resolveWorkspaceThemeVars(
  chromeMode: WorkspaceChromeMode = "default",
): Record<string, string> {
  void chromeMode;
  return workspaceThemeVars;
}

/**
 * Hex mirrors of key `--workspace-*` tokens for UI portaled to `document.body`, where inherited
 * workspace CSS variables from the app shell are not in scope.
 */
export const WORKSPACE_PORTAL_THEME = {
  panelBg: "#0f0f11",
  borderStrong: "#252528",
  inputBg: "#121214",
  text: "#e2e8f0",
  textMuted: "#94a3b8",
} as const;

export function resolveWorkspacePortalTheme(chromeMode: WorkspaceChromeMode = "default") {
  void chromeMode;
  return WORKSPACE_PORTAL_THEME;
}

/** Full-page chrome for sign-in, errors, and workspace page-level error fallback. */
export function shellStyle(): CSSProperties {
  return {
    ...(workspaceThemeVars as CSSProperties),
    minHeight: "100vh",
    boxSizing: "border-box",
    padding: "0.75rem clamp(0.5rem, 3vw, 1rem)",
    colorScheme: "dark",
    background: "var(--workspace-bg-wash)",
    color: "var(--workspace-text)",
    fontFamily: "var(--workspace-ui-font)",
    lineHeight: 1.45,
  };
}

export function mutedStyle(): CSSProperties {
  return { color: "var(--workspace-text-muted)", fontSize: "0.95rem", marginTop: "0.5rem" };
}

export function workspaceSelectStyle(): CSSProperties {
  return {
    minWidth: "12rem",
    maxWidth: "100%",
    padding: "0.3rem 0.5rem",
    borderRadius: "0.5rem",
    border: "1px solid var(--workspace-border-strong)",
    background: "var(--workspace-panel-soft)",
    color: "var(--workspace-text)",
    font: "inherit",
    fontSize: "0.82rem",
  };
}

export function workspaceAppShellStyle(options?: { chromeMode?: WorkspaceChromeMode }): CSSProperties {
  return {
    ...(resolveWorkspaceThemeVars(options?.chromeMode) as CSSProperties),
    height: "100vh",
    minHeight: "100vh",
    boxSizing: "border-box",
    padding: 0,
    colorScheme: "dark",
    background: "var(--workspace-bg-wash)",
    color: "var(--workspace-text)",
    fontFamily: "var(--workspace-ui-font)",
    overflow: "hidden",
  };
}

export function workspaceLayoutStyle(_options?: { chromeMode?: WorkspaceChromeMode }): CSSProperties {
  return {
    display: "grid",
    gridTemplateColumns: "3.25rem minmax(0, 1fr)",
    gridTemplateRows: "minmax(0, 1fr)",
    gap: 0,
    height: "100%",
    minHeight: 0,
  };
}

/**
 * Left rail: transparent track so the app shell shows through; the nav sits in
 * {@link workspaceNavDockStyle} as a floating pill (dock-like).
 */
export function workspaceSidebarStyle(): CSSProperties {
  return {
    display: "flex",
    flexDirection: "column",
    justifyContent: "flex-start",
    alignItems: "flex-start",
    gap: 0,
    padding: "3rem 0.35rem 0.5rem 0",
    borderRight: "none",
    background: "transparent",
    height: "100%",
    minHeight: 0,
    minWidth: 0,
    overflow: "hidden",
    position: "relative",
    zIndex: 20,
  };
}

/** Scroll host for public / development / admin nav islands when the rail is taller than the viewport. */
export function workspaceSidebarNavScrollStyle(): CSSProperties {
  return {
    flex: "1 1 0%",
    minHeight: 0,
    width: "100%",
    overflowX: "visible",
    overflowY: "auto",
    display: "flex",
    flexDirection: "column",
    justifyContent: "safe center",
    alignItems: "flex-start",
    gap: WORKSPACE_NAV_ISLAND_GAP,
    boxSizing: "border-box",
    scrollbarWidth: "none",
  };
}

/**
 * Column gap between multiple {@link workspaceNavDockStyle} groups (public / dev / admin
 * "islands") inside the workspace sidebar.
 */
export function workspaceNavIslandsStackStyle(): CSSProperties {
  return {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: WORKSPACE_NAV_ISLAND_GAP,
    width: "2.9rem",
    maxWidth: "100%",
    boxSizing: "border-box",
  };
}

/** Vertical icon stack: rounded floating panel, translucent + blur (macOS-dock–like). */
export function workspaceNavDockStyle(importance = 1): CSSProperties {
  const value = workspaceChromeImportanceValue(importance);
  const engaged = value >= 0.8;
  return {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "0.2rem",
    width: "2.9rem",
    maxWidth: "100%",
    boxSizing: "border-box",
    padding: "0.45rem 0.18rem 0.45rem 0.38rem",
    borderRadius: "0 1.15rem 1.15rem 0",
    background: engaged
      ? "linear-gradient(180deg, color-mix(in srgb, var(--workspace-surface-elevated) 96%, transparent), color-mix(in srgb, var(--workspace-bg) 90%, transparent))"
      : "linear-gradient(180deg, color-mix(in srgb, var(--workspace-surface-elevated) 20%, transparent), color-mix(in srgb, var(--workspace-bg) 8%, transparent))",
    backdropFilter: "saturate(1.1) blur(14px)",
    WebkitBackdropFilter: "saturate(1.1) blur(14px)",
    borderTop: engaged ? "1px solid var(--workspace-border-strong)" : "1px solid transparent",
    borderRight: engaged ? "1px solid var(--workspace-border-strong)" : "1px solid transparent",
    borderBottom: engaged ? "1px solid var(--workspace-border-strong)" : "1px solid transparent",
    borderLeft: 0,
    boxShadow: engaged
      ? "0 14px 34px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.06)"
      : "none",
    transition: "background 150ms ease, border-color 150ms ease, box-shadow 150ms ease",
  };
}

export function workspaceNavIconStyle(active: boolean): CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "1.44rem",
    height: "1.44rem",
    color: active ? "var(--workspace-tool-active-fg)" : "var(--workspace-text-muted)",
  };
}

export function workspaceMainColumnStyle(): CSSProperties {
  return {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    minHeight: 0,
    height: "100%",
    overflow: "hidden",
    gap: 0,
  };
}

/** Fills the main column and passes height into fixed header + scroll body (flex-col + min-h-0). */
export function workspaceMainColumnBodyStyle(): CSSProperties {
  return {
    ...({ [WORKSPACE_X_INSET_CSS_VAR]: WORKSPACE_X_INSET } as CSSProperties),
    display: "flex",
    flexDirection: "column",
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflow: "hidden",
  };
}

/** Shared outer height for workspace top bar controls (chips, chrome icon buttons, profile). */
export const workspaceTopBarControlMinHeight = "1.75rem";

/** Inner layout for paired top-bar context chips (viewing-as + workspace switcher). */
export const workspaceTopBarChipGap = "0.4rem";

export const workspaceTopBarChipTypography: CSSProperties = {
  fontSize: "0.8rem",
  fontWeight: 700,
  lineHeight: 1,
};

export function workspaceTopBarChipPaddingStyle(hasLeadingAvatar: boolean): Pick<CSSProperties, "padding"> {
  return {
    padding: hasLeadingAvatar ? "0 0.55rem 0 0.32rem" : "0 0.55rem",
  };
}

export function workspaceTopBarChipLayoutStyle(options?: { hasLeadingAvatar?: boolean }): CSSProperties {
  const hasLeadingAvatar = options?.hasLeadingAvatar ?? false;
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: workspaceTopBarChipGap,
    minHeight: workspaceTopBarControlMinHeight,
    height: workspaceTopBarControlMinHeight,
    maxWidth: "min(18rem, 40vw)",
    boxSizing: "border-box",
    whiteSpace: "nowrap",
    font: "inherit",
    ...workspaceTopBarChipTypography,
    ...workspaceTopBarChipPaddingStyle(hasLeadingAvatar),
  };
}

export function workspaceTopBarChipAvatarStyle(): CSSProperties {
  return {
    width: "1.125rem",
    height: "1.125rem",
    fontSize: "0.55rem",
  };
}

/** Circular chrome icon buttons in the top bar right cluster (match row / chip outer height). */
export const workspaceTopBarChromeIconControlSize = workspaceTopBarControlMinHeight;

/** Inner SVG glyph size for chrome icon-only top-bar buttons (shell stays 1.75rem / 28px). */
export const workspaceTopBarChromeIconGlyphSizePx = 14;

export function workspaceTopBarChromeIconButtonStyle(): Pick<
  CSSProperties,
  "minHeight" | "minWidth" | "height" | "width" | "padding"
> {
  return {
    minHeight: workspaceTopBarChromeIconControlSize,
    minWidth: workspaceTopBarChromeIconControlSize,
    height: workspaceTopBarChromeIconControlSize,
    width: workspaceTopBarChromeIconControlSize,
    padding: 0,
  };
}

/** Compact circular chrome icon buttons in workspace column headers (plus / add controls). */
export const workspaceColumnHeaderChromeIconControlSize = "1.25rem";

export function workspaceColumnHeaderChromeIconButtonStyle(): Pick<
  CSSProperties,
  "minHeight" | "minWidth" | "height" | "width" | "padding"
> {
  return {
    minHeight: workspaceColumnHeaderChromeIconControlSize,
    minWidth: workspaceColumnHeaderChromeIconControlSize,
    height: workspaceColumnHeaderChromeIconControlSize,
    width: workspaceColumnHeaderChromeIconControlSize,
    padding: 0,
  };
}

/** Fixed square shell for top-bar profile control (matches chrome icon buttons). */
export function workspaceTopBarProfileControlShellStyle(): CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    width: workspaceTopBarChromeIconControlSize,
    height: workspaceTopBarChromeIconControlSize,
    minWidth: workspaceTopBarChromeIconControlSize,
    minHeight: workspaceTopBarChromeIconControlSize,
    overflow: "hidden",
    borderRadius: "9999px",
  };
}

export function workspaceTopBarChipLabelStyle(): CSSProperties {
  return {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
  };
}

/** Shared horizontal inset for workspace chrome and page content. */
export const WORKSPACE_CHROME_INSET_X = WORKSPACE_X_INSET_CSS_VALUE;

/** Sticky top bar: page title, settings, profile. */
export function workspaceTopBarStyle(_options?: { chromeMode?: WorkspaceChromeMode }): CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "0.75rem",
    padding: `0.45rem ${WORKSPACE_CHROME_INSET_X}`,
    margin: 0,
    border: "none",
    borderRadius: 0,
    flexShrink: 0,
    background: "transparent",
    boxShadow: "none",
    backdropFilter: "none",
  };
}

/** Workspace switcher row under title bar (optional). */
export function workspaceHeaderControlRowStyle(): CSSProperties {
  return {
    flexShrink: 0,
    padding: `0 ${WORKSPACE_CHROME_INSET_X}`,
    border: "none",
    background: "transparent",
  };
}

/** Banners / usage strips: fixed under header, not in a scroll column. */
export function workspaceStickyBandsStyle(): CSSProperties {
  return {
    flexShrink: 0,
    minWidth: 0,
  };
}

/** Shared x inset for top chrome and the main workspace surface. */
export const WORKSPACE_SCROLL_COLUMN_PADDING_X = WORKSPACE_X_INSET_CSS_VALUE;

/** Primary page content: flex column grow region. Default scrolls; use `overflowY: "hidden"` for split views so inner columns own scroll. */
export function workspaceScrollColumnStyle(options?: {
  overflowY?: "auto" | "hidden";
  chromeMode?: WorkspaceChromeMode;
}): CSSProperties {
  return {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    overflowX: "hidden",
    overflowY: options?.overflowY ?? "auto",
    display: "flex",
    flexDirection: "column",
    gap: "0.35rem",
    padding: `0 ${WORKSPACE_SCROLL_COLUMN_PADDING_X} 0.65rem`,
    WebkitOverflowScrolling: "touch",
  };
}

/** Error-boundary fallback surface (non-scroll flex column). */
export function workspaceSurfaceStyle(): CSSProperties {
  return {
    padding: "0.4rem 0 0.65rem",
    minWidth: 0,
    flex: 1,
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
    gap: "0.35rem",
    overflowY: "auto",
    background: "var(--workspace-panel-quiet)",
  };
}

export function settingsOverlayStyle(): CSSProperties {
  return {
    position: "fixed",
    inset: 0,
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "flex-end",
    padding: "1rem",
    background: "rgba(10, 11, 16, 0.72)",
    zIndex: 40,
  };
}

export function settingsDialogStyle(): CSSProperties {
  return {
    width: "min(100%, 32rem)",
    marginTop: "2.5rem",
    borderRadius: 0,
    border: "1px solid var(--workspace-border)",
    borderRight: "none",
    background: "var(--workspace-panel)",
    boxShadow: "-12px 0 28px rgba(0, 0, 0, 0.42)",
    padding: "0.65rem 0.75rem",
  };
}

export function workspaceBreadcrumbBarStyle(): CSSProperties {
  return {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "0.25rem 0.35rem",
    fontSize: "0.78rem",
    color: "var(--workspace-text-subtle)",
    marginBottom: "0.15rem",
    lineHeight: 1.35,
  };
}

export function workspaceBreadcrumbSepStyle(): CSSProperties {
  return { color: "var(--workspace-text-subtle)", userSelect: "none" as const };
}

export function workspaceBreadcrumbCurrentStyle(): CSSProperties {
  return { color: "var(--workspace-text)", fontWeight: 500 };
}

/** Pill-shaped tag chips: cyan, pink, and jade brand families. */
const DOCUMENT_TAG_CHIP_PALETTE: ReadonlyArray<{
  cssVar: CenterBrandChipCssVar;
}> = [
  { cssVar: "--workspace-accent-cyan" },
  { cssVar: "--workspace-accent-pink" },
  { cssVar: "--center-brand-jade" },
];

function hashWorkspaceDocumentTag(tag: string): number {
  let h = 0;
  for (let i = 0; i < tag.length; i++) {
    h = (Math.imul(31, h) + tag.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function workspaceDocumentTagChipButtonStyle(tag: string, active: boolean): CSSProperties {
  const entry = DOCUMENT_TAG_CHIP_PALETTE[hashWorkspaceDocumentTag(tag) % DOCUMENT_TAG_CHIP_PALETTE.length]!;
  const cssVar = entry.cssVar;
  return {
    ...centerBrandChipStyle(cssVar, {
      cursor: "pointer",
      font: "inherit",
      maxWidth: "100%",
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      boxShadow: active ? `0 0 0 1px color-mix(in srgb, var(${cssVar}) 20%, transparent)` : "none",
    }),
    ...(active
      ? {
          border: `1px solid color-mix(in srgb, var(${cssVar}) 72%, transparent)`,
          background: `color-mix(in srgb, var(${cssVar}) 22%, transparent)`,
          color: `color-mix(in srgb, var(${cssVar}) 82%, white)`,
        }
      : {}),
  };
}
