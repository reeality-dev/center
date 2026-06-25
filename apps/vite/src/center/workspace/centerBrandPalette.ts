/**
 * Center brand color palette — gold and purple anchors from `/brand/center-logo.png`,
 * plus complementary neutrals and semantic accents for workspace chrome.
 *
 * Import `centerBrandPaletteCssVars` into shell styles; reference tokens via `var(--center-brand-*)`.
 */

import type { CSSProperties } from "react";

import {
  CENTER_BRAND_AVATAR_CSS_VAR_NAMES,
  centerBrandAvatarIndexForSeed,
  isLegacyAvatarColor,
} from "@center/center/workspace/centerBrandAvatarColors";

export type CenterBrandCssVar = keyof typeof centerBrandPaletteCssVars;

/** CSS vars that accept the brand chip fill pattern (brand + workspace tool accents). */
export type CenterBrandChipCssVar = CenterBrandCssVar | "--workspace-accent-cyan" | "--workspace-accent-pink";

export type CenterBrandColorSwatch = {
  name: string;
  cssVar: `--${string}`;
  hex: string;
  usage: string;
};

export type CenterBrandColorGroup = {
  id: string;
  title: string;
  description: string;
  swatches: CenterBrandColorSwatch[];
};

/** CSS custom properties for app-wide brand tokens. Merged into `workspaceThemeVars`. */
export const centerBrandPaletteCssVars = {
  "--center-brand-gold": "#D4AF37",
  "--center-brand-gold-bright": "#F5D061",
  "--center-brand-gold-muted": "#A8892A",
  "--center-brand-gold-soft": "rgba(212, 175, 55, 0.16)",
  "--center-brand-purple": "#9D4EDD",
  "--center-brand-purple-deep": "#5A189A",
  "--center-brand-purple-bright": "#C77DFF",
  "--center-brand-purple-soft": "rgba(157, 78, 221, 0.16)",
  "--center-brand-flame": "#FF8C00",
  "--center-brand-flame-soft": "rgba(255, 140, 0, 0.16)",
  "--center-brand-jade": "#10B981",
  "--center-brand-jade-soft": "rgba(16, 185, 129, 0.16)",
  "--center-brand-rose": "#FF6188",
  "--center-brand-rose-soft": "rgba(255, 97, 136, 0.16)",
} as const satisfies Record<string, string>;

export const CENTER_BRAND_COLOR_GROUPS: CenterBrandColorGroup[] = [
  {
    id: "gold",
    title: "Gold (primary)",
    description:
      "Warm metallic accent from the logo base and cap. Use for brand emphasis, premium CTAs, and highlights that should feel luminous against dark surfaces.",
    swatches: [
      {
        name: "Gold",
        cssVar: "--center-brand-gold",
        hex: "#D4AF37",
        usage: "Primary brand gold — borders, icons, key labels.",
      },
      {
        name: "Gold bright",
        cssVar: "--center-brand-gold-bright",
        hex: "#F5D061",
        usage: "Specular highlights, hover states on gold elements.",
      },
      {
        name: "Gold muted",
        cssVar: "--center-brand-gold-muted",
        hex: "#A8892A",
        usage: "Secondary gold text, subdued badges.",
      },
      {
        name: "Gold soft",
        cssVar: "--center-brand-gold-soft",
        hex: "rgba(212, 175, 55, 0.16)",
        usage: "Tinted fills for chips, selected rows, subtle backgrounds.",
      },
    ],
  },
  {
    id: "purple",
    title: "Purple (primary)",
    description:
      "Amethyst crystal tones from the logo pyramid. Use for brand identity, selection chrome, and paired contrast with gold.",
    swatches: [
      {
        name: "Purple",
        cssVar: "--center-brand-purple",
        hex: "#9D4EDD",
        usage: "Primary brand purple — accents, links, brand chips.",
      },
      {
        name: "Purple deep",
        cssVar: "--center-brand-purple-deep",
        hex: "#5A189A",
        usage: "Shadows, deep fills, gradient stops.",
      },
      {
        name: "Purple bright",
        cssVar: "--center-brand-purple-bright",
        hex: "#C77DFF",
        usage: "Edge highlights on crystal surfaces, active purple text.",
      },
      {
        name: "Purple soft",
        cssVar: "--center-brand-purple-soft",
        hex: "rgba(157, 78, 221, 0.16)",
        usage: "Selection fills, inspector highlights (also `--workspace-accent-purple-soft`).",
      },
    ],
  },
  {
    id: "neutral",
    title: "Neutrals",
    description:
      "Dark workspace surfaces and text hierarchy. These existing `--workspace-*` tokens carry layout chrome; brand colors sit on top.",
    swatches: [
      {
        name: "Background wash",
        cssVar: "--workspace-bg-wash",
        hex: "#07090C",
        usage: "App shell backdrop.",
      },
      {
        name: "Surface",
        cssVar: "--workspace-surface",
        hex: "#0F0F11",
        usage: "Panels, cards, elevated regions.",
      },
      {
        name: "Border",
        cssVar: "--workspace-border-strong",
        hex: "#252528",
        usage: "Dividers, input outlines.",
      },
      {
        name: "Text",
        cssVar: "--workspace-text",
        hex: "#E2E8F0",
        usage: "Primary readable copy.",
      },
      {
        name: "Text muted",
        cssVar: "--workspace-text-muted",
        hex: "#94A3B8",
        usage: "Secondary labels, inactive chrome.",
      },
      {
        name: "Text subtle",
        cssVar: "--workspace-text-subtle",
        hex: "#64748B",
        usage: "Tertiary hints, breadcrumbs.",
      },
    ],
  },
  {
    id: "accent",
    title: "Complementary accents",
    description:
      "Supporting hues that harmonize with gold and purple without competing. Cyan remains the workspace tool accent; flame orange echoes the logo flame.",
    swatches: [
      {
        name: "Flame",
        cssVar: "--center-brand-flame",
        hex: "#FF8C00",
        usage: "Logo-flame reference — kitchen sink swatch only; prefer gold for product UI attention states.",
      },
      {
        name: "Flame soft",
        cssVar: "--center-brand-flame-soft",
        hex: "rgba(255, 140, 0, 0.16)",
        usage: "Warning chip backgrounds.",
      },
      {
        name: "Tool cyan",
        cssVar: "--workspace-accent-cyan",
        hex: "#22D3EE",
        usage: "Active tools and sliders (existing workspace accent).",
      },
      {
        name: "Pink",
        cssVar: "--workspace-accent-pink",
        hex: "#E066B8",
        usage: "Tag chips, secondary data accents.",
      },
    ],
  },
  {
    id: "semantic",
    title: "Semantic",
    description: "Status colors tuned for dark surfaces alongside the brand pair.",
    swatches: [
      {
        name: "Success",
        cssVar: "--center-brand-jade",
        hex: "#10B981",
        usage: "Confirmations, healthy states, primary actions.",
      },
      {
        name: "Success soft",
        cssVar: "--center-brand-jade-soft",
        hex: "rgba(16, 185, 129, 0.16)",
        usage: "Success chip backgrounds.",
      },
      {
        name: "Error",
        cssVar: "--center-brand-rose",
        hex: "#FF6188",
        usage: "Errors, destructive emphasis.",
      },
      {
        name: "Error soft",
        cssVar: "--center-brand-rose-soft",
        hex: "rgba(255, 97, 136, 0.16)",
        usage: "Error banner backgrounds.",
      },
    ],
  },
];

/** Brand token css vars used for pill chips in kitchen sink and workspace chrome. */
export const CENTER_BRAND_CHIP_CSS_VARS = [
  "--center-brand-gold",
  "--center-brand-purple",
  "--center-brand-flame",
  "--center-brand-jade",
  "--center-brand-rose",
] as const satisfies readonly CenterBrandCssVar[];

/** Deterministic avatar fills drawn from brand identity hues (no tool accents). */
export const CENTER_BRAND_AVATAR_CSS_VARS = CENTER_BRAND_AVATAR_CSS_VAR_NAMES;

export const CENTER_BRAND_AVATAR_DEFAULTS = {
  human: "var(--center-brand-purple)",
  virtual: "var(--center-brand-purple-bright)",
  ai: "var(--center-brand-jade)",
  self: "var(--center-brand-gold)",
} as const;

export function centerBrandColorCssVar(cssVar: CenterBrandCssVar): string {
  return `var(${cssVar})`;
}

/** Pill chip pattern from the kitchen sink — soft fill + tinted border/text. */
export function centerBrandChipStyle(cssVar: CenterBrandChipCssVar, overrides?: CSSProperties): CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    padding: "0.18rem 0.6rem",
    borderRadius: "9999px",
    border: `1px solid color-mix(in srgb, var(${cssVar}) 55%, transparent)`,
    background: `color-mix(in srgb, var(${cssVar}) 18%, transparent)`,
    color: `color-mix(in srgb, var(${cssVar}) 72%, white)`,
    fontSize: "0.76rem",
    fontWeight: 600,
    letterSpacing: "0.02em",
    ...overrides,
  };
}

/** Compact brand chip for list-row status tokens (e.g. revision "Current"). */
export function centerBrandChipStyleCompact(cssVar: CenterBrandChipCssVar, overrides?: CSSProperties): CSSProperties {
  return centerBrandChipStyle(cssVar, {
    padding: "0.2rem 0.55rem",
    fontSize: "0.68rem",
    lineHeight: 1.2,
    whiteSpace: "nowrap",
    ...overrides,
  });
}

/** Top-bar context chips — border/fill/glow from a resolved CSS color (hex or var()). */
export function centerBrandTopBarChipStyleFromColor(
  color: string,
  options?: { gradient?: boolean },
): CSSProperties {
  const border = `1px solid color-mix(in srgb, ${color} 55%, transparent)`;
  if (options?.gradient) {
    return {
      border,
      borderRadius: "9999px",
      background: `linear-gradient(180deg, color-mix(in srgb, ${color} 22%, transparent), color-mix(in srgb, var(--workspace-surface) 78%, transparent))`,
      boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 8px 18px rgba(0, 0, 0, 0.22)",
      color: "var(--workspace-text-soft)",
    };
  }
  return {
    border,
    borderRadius: "9999px",
    background: `color-mix(in srgb, ${color} 18%, transparent)`,
    boxShadow: `0 0 0 2px color-mix(in srgb, ${color} 16%, transparent)`,
    color: "var(--workspace-text)",
  };
}

/** Top-bar viewing-as chip — harmonizes with the avatar's brand hue. */
export function centerBrandTopBarChipStyleFromAvatarColor(
  input: { color?: string; name?: string; seed?: string },
  options?: { gradient?: boolean },
): CSSProperties {
  return centerBrandTopBarChipStyleFromColor(resolveCenterBrandAvatarColor(input), options);
}

/** Top-bar context chips (viewing-as, workspace switcher). */
export function centerBrandTopBarChipStyle(
  cssVar: CenterBrandCssVar,
  options?: { gradient?: boolean },
): CSSProperties {
  return centerBrandTopBarChipStyleFromColor(`var(${cssVar})`, options);
}

export function centerBrandAvatarColorForKey(key: string): string {
  const normalized = key.trim();
  if (!normalized) {
    return CENTER_BRAND_AVATAR_DEFAULTS.human;
  }
  const cssVar = CENTER_BRAND_AVATAR_CSS_VARS[centerBrandAvatarIndexForSeed(normalized)]!;
  return centerBrandColorCssVar(cssVar as CenterBrandCssVar);
}

/** Resolve avatar fill for display — ignores legacy hsl() profile colors. */
export function resolveCenterBrandAvatarColor(input: {
  name?: string;
  color?: string;
  seed?: string;
}): string {
  const trimmed = input.color?.trim();
  if (trimmed && !isLegacyAvatarColor(trimmed)) {
    return trimmed;
  }
  const seed = input.seed?.trim() || input.name?.trim() || "";
  return centerBrandAvatarColorForKey(seed);
}

export function centerBrandSemanticColor(tone: "success" | "error" | "warning" | "info" | "neutral"): string {
  switch (tone) {
    case "success":
      return centerBrandColorCssVar("--center-brand-jade");
    case "error":
      return centerBrandColorCssVar("--center-brand-rose");
    case "warning":
      return centerBrandColorCssVar("--center-brand-gold-bright");
    case "info":
      return "var(--workspace-accent-cyan)";
    default:
      return "var(--workspace-text-muted)";
  }
}

export function centerBrandAgentChipStatusColor(status?: string): string {
  switch (status) {
    case "running":
      return centerBrandColorCssVar("--center-brand-purple-bright");
    case "error":
      return centerBrandColorCssVar("--center-brand-rose");
    case "complete":
      return centerBrandColorCssVar("--center-brand-jade");
    default:
      return "var(--workspace-text-muted)";
  }
}

type CenterBrandPaneTint = "purple" | "gold";

function centerBrandPaneTintVars(variant: CenterBrandPaneTint = "purple"): {
  accentCssVar: CenterBrandCssVar;
  softCssVar: CenterBrandCssVar;
  deepCssVar: CenterBrandCssVar;
} {
  return variant === "gold"
    ? {
        accentCssVar: "--center-brand-gold",
        softCssVar: "--center-brand-gold-soft",
        deepCssVar: "--center-brand-gold-muted",
      }
    : {
        accentCssVar: "--center-brand-purple",
        softCssVar: "--center-brand-purple-soft",
        deepCssVar: "--center-brand-purple-deep",
      };
}

/** Friend roster tile border — brand pane accent for interactive/selected states. */
export function centerBrandRosterCardBorder(options?: {
  interactive?: boolean;
  selected?: boolean;
  variant?: CenterBrandPaneTint;
}): string {
  const { accentCssVar } = centerBrandPaneTintVars(options?.variant);
  if (options?.selected) {
    return `1px solid color-mix(in srgb, var(${accentCssVar}) 72%, transparent)`;
  }
  if (options?.interactive) {
    return `1px solid color-mix(in srgb, var(${accentCssVar}) 28%, transparent)`;
  }
  return "1px solid color-mix(in srgb, var(--workspace-border-strong) 88%, transparent)";
}

/** Friend roster tile fill — deep brand-pane surface gradient. */
export function centerBrandRosterCardBackground(options?: {
  selected?: boolean;
  variant?: CenterBrandPaneTint;
}): string {
  const { softCssVar, deepCssVar } = centerBrandPaneTintVars(options?.variant);
  if (options?.selected) {
    return `color-mix(in srgb, var(${softCssVar}) 55%, var(--workspace-surface))`;
  }
  return `linear-gradient(180deg, color-mix(in srgb, var(${deepCssVar}) 14%, var(--workspace-surface-elevated)), color-mix(in srgb, var(--workspace-surface) 92%, black))`;
}

/** Large empty-state panel on the Friends page sections. */
export function centerBrandRosterEmptySectionStyle(): CSSProperties {
  return {
    alignSelf: "stretch",
    width: "100%",
    minHeight: "18rem",
    flex: "1 1 0%",
    boxSizing: "border-box",
    border: "1px solid color-mix(in srgb, var(--center-brand-purple) 22%, transparent)",
    borderRadius: "0.5rem",
    background:
      "linear-gradient(180deg, color-mix(in srgb, var(--center-brand-purple-deep) 18%, var(--workspace-surface)), color-mix(in srgb, var(--workspace-surface) 88%, black))",
  };
}

/** Role/status chips in friend detail dialogs and roster captions. */
export function centerBrandFriendRoleChipStyle(role: "owner" | "admin" | "model" | "pending"): CSSProperties {
  switch (role) {
    case "owner":
      return centerBrandChipStyle("--center-brand-gold");
    case "admin":
      return centerBrandChipStyle("--center-brand-purple");
    case "model":
      return centerBrandChipStyle("--center-brand-jade");
    case "pending":
      return centerBrandChipStyle("--center-brand-gold-muted");
  }
}

/** Incoming friend request row on the Friends page. */
export function centerBrandIncomingRequestCardStyle(): CSSProperties {
  return {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: "0.65rem",
    alignItems: "center",
    padding: "0.65rem 0.75rem",
    border: "1px solid color-mix(in srgb, var(--center-brand-purple) 24%, transparent)",
    borderRadius: "0.65rem",
    background: "color-mix(in srgb, var(--center-brand-purple-soft) 45%, var(--workspace-panel))",
  };
}

/** Outgoing pending friend request row on the Friends page. */
export function centerBrandPendingRequestCardStyle(): CSSProperties {
  return {
    display: "grid",
    gap: "0.12rem",
    padding: "0.65rem 0.75rem",
    border: "1px solid color-mix(in srgb, var(--center-brand-gold) 28%, transparent)",
    borderRadius: "0.65rem",
    background: "color-mix(in srgb, var(--center-brand-gold-soft) 70%, var(--workspace-panel))",
  };
}

/** Top-bar notifications popover panel shell. */
export function centerBrandNotificationsPopoverStyle(): CSSProperties {
  return {
    border: "1px solid color-mix(in srgb, var(--center-brand-purple) 28%, var(--workspace-border-strong))",
    background:
      "linear-gradient(180deg, color-mix(in srgb, var(--center-brand-purple-deep) 14%, var(--workspace-panel)), color-mix(in srgb, var(--workspace-panel) 96%, black))",
    boxShadow: "var(--workspace-shadow)",
  };
}

/** Unread notification row in the top-bar dropdown. */
export function centerBrandNotificationUnreadRowStyle(): CSSProperties {
  return {
    border: "1px solid color-mix(in srgb, var(--center-brand-purple) 24%, transparent)",
    borderLeft: "2px solid color-mix(in srgb, var(--center-brand-gold) 72%, transparent)",
    background: "color-mix(in srgb, var(--center-brand-purple-soft) 55%, var(--workspace-panel))",
  };
}

/** Actionable friend-request row (accept/reject) in the notifications dropdown. */
export function centerBrandNotificationActionRowStyle(): CSSProperties {
  return {
    border: "1px solid color-mix(in srgb, var(--center-brand-gold) 30%, transparent)",
    borderLeft: "2px solid color-mix(in srgb, var(--center-brand-gold-bright) 78%, transparent)",
    background: "color-mix(in srgb, var(--center-brand-gold-soft) 65%, var(--workspace-panel))",
  };
}

/** Unread count badge on the notifications bell icon. */
export function centerBrandNotificationBadgeStyle(): CSSProperties {
  return {
    background: "var(--center-brand-rose)",
    color: "white",
  };
}

/** Hover class for read notification rows in the dropdown. */
export const CENTER_BRAND_NOTIFICATION_ROW_HOVER_CLASS =
  "hover:border-[color-mix(in_srgb,var(--center-brand-purple)_22%,transparent)] hover:bg-[color-mix(in_srgb,var(--center-brand-purple-soft)_35%,transparent)]";

/** Hover class for unread notification rows in the dropdown. */
export const CENTER_BRAND_NOTIFICATION_UNREAD_ROW_HOVER_CLASS =
  "hover:border-[color-mix(in_srgb,var(--center-brand-purple)_38%,transparent)] hover:bg-[color-mix(in_srgb,var(--center-brand-purple-soft)_72%,var(--workspace-panel))]";

export type CenterBrandStyledPaneVariant = "purple" | "gold";

const CENTER_BRAND_STYLED_PANE_VARIANTS = {
  purple: centerBrandPaneTintVars("purple"),
  gold: centerBrandPaneTintVars("gold"),
} as const satisfies Record<
  CenterBrandStyledPaneVariant,
  { accentCssVar: CenterBrandCssVar; softCssVar: CenterBrandCssVar; deepCssVar: CenterBrandCssVar }
>;

/** Brand-tinted pane surface — subtle top border + soft fill/gradient per variant. */
export function centerBrandStyledPaneStyle(variant: CenterBrandStyledPaneVariant = "purple"): CSSProperties {
  const tokens = CENTER_BRAND_STYLED_PANE_VARIANTS[variant];
  return {
    borderTop: `1px solid color-mix(in srgb, var(${tokens.accentCssVar}) 12%, var(--workspace-border-soft))`,
    background: `linear-gradient(180deg, color-mix(in srgb, var(${tokens.deepCssVar}) 10%, var(--workspace-panel)), color-mix(in srgb, var(${tokens.softCssVar}) 32%, var(--workspace-panel)))`,
  };
}

/** Segmented tab shell — brand purple tint for handoff scope controls on dialog surfaces. */
export const CENTER_BRAND_SEGMENTED_TAB_SHELL_CLASS =
  "border-[color-mix(in_srgb,var(--center-brand-purple)_30%,var(--workspace-border-strong))] bg-[color-mix(in_srgb,var(--center-brand-purple-deep)_12%,var(--workspace-panel-quiet))]";

export const CENTER_BRAND_SEGMENTED_TAB_DIVIDER_CLASS =
  "divide-[color-mix(in_srgb,var(--center-brand-purple)_24%,var(--workspace-border-strong))]";

/** Active tab — soft purple fill + bright purple label (matches kitchen-sink chip pattern). */
export const CENTER_BRAND_SEGMENTED_TAB_ACTIVE_CLASS =
  "rounded-none bg-[var(--center-brand-purple-soft)] text-[var(--center-brand-purple-bright)]";

/** Inactive tab — transparent with purple-deep muted label. */
export const CENTER_BRAND_SEGMENTED_TAB_INACTIVE_CLASS =
  "rounded-none bg-transparent text-[color-mix(in_srgb,var(--center-brand-purple-deep)_42%,var(--workspace-text-muted))] hover:bg-[color-mix(in_srgb,var(--center-brand-purple)_8%,transparent)] hover:text-[var(--workspace-text-soft)]";

export const CENTER_BRAND_SEGMENTED_TAB_FOCUS_RING_CLASS =
  "focus-visible:ring-[color-mix(in_srgb,var(--center-brand-purple)_48%,transparent)]";

/** Segmented tab shell — brand gold tint for inspector handoff scope controls. */
export const CENTER_BRAND_GOLD_SEGMENTED_TAB_SHELL_CLASS =
  "border-[color-mix(in_srgb,var(--center-brand-gold)_30%,var(--workspace-border-strong))] bg-[color-mix(in_srgb,var(--center-brand-gold-muted)_12%,var(--workspace-panel-quiet))]";

export const CENTER_BRAND_GOLD_SEGMENTED_TAB_DIVIDER_CLASS =
  "divide-[color-mix(in_srgb,var(--center-brand-gold)_24%,var(--workspace-border-strong))]";

/** Active tab — soft gold fill + bright gold label (matches kitchen-sink chip pattern). */
export const CENTER_BRAND_GOLD_SEGMENTED_TAB_ACTIVE_CLASS =
  "rounded-none bg-[var(--center-brand-gold-soft)] text-[var(--center-brand-gold-bright)]";

/** Inactive tab — transparent with gold-muted subdued label. */
export const CENTER_BRAND_GOLD_SEGMENTED_TAB_INACTIVE_CLASS =
  "rounded-none bg-transparent text-[color-mix(in_srgb,var(--center-brand-gold-muted)_42%,var(--workspace-text-muted))] hover:bg-[color-mix(in_srgb,var(--center-brand-gold)_8%,transparent)] hover:text-[var(--workspace-text-soft)]";

export const CENTER_BRAND_GOLD_SEGMENTED_TAB_FOCUS_RING_CLASS =
  "focus-visible:ring-[color-mix(in_srgb,var(--center-brand-gold)_48%,transparent)]";

export type CenterBrandFormFieldVariant = CenterBrandStyledPaneVariant | "neutral";

type CenterBrandFormFieldTokens = {
  accentCssVar: CenterBrandCssVar;
  softCssVar: CenterBrandCssVar;
};

function centerBrandFormFieldTokens(variant: CenterBrandFormFieldVariant): CenterBrandFormFieldTokens | null {
  if (variant === "gold") {
    return {
      accentCssVar: "--center-brand-gold",
      softCssVar: "--center-brand-gold-soft",
    };
  }
  if (variant === "purple") {
    return {
      accentCssVar: "--center-brand-purple",
      softCssVar: "--center-brand-purple-soft",
    };
  }
  return null;
}

const CENTER_BRAND_NEUTRAL_FORM_FIELD_STYLE: CSSProperties = {
  border: "1px solid var(--workspace-border)",
  background: "rgb(11, 12, 14)",
  boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.015)",
};

/** Shared input/textarea shell — subtle brand tint when variant is gold or purple. */
export function centerBrandFormFieldStyle(variant: CenterBrandFormFieldVariant = "neutral"): CSSProperties {
  const tokens = centerBrandFormFieldTokens(variant);
  if (!tokens) {
    return { ...CENTER_BRAND_NEUTRAL_FORM_FIELD_STYLE };
  }
  return {
    border: `1px solid color-mix(in srgb, var(${tokens.accentCssVar}) 28%, var(--workspace-border-strong))`,
    background: `color-mix(in srgb, var(${tokens.softCssVar}) 20%, rgb(11, 12, 14))`,
    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.015)",
  };
}

/** Focused input/textarea shell — brand accent ring matching kitchen-sink segmented tabs. */
export function centerBrandFormFieldFocusedStyle(variant: CenterBrandFormFieldVariant = "neutral"): CSSProperties {
  const tokens = centerBrandFormFieldTokens(variant);
  if (!tokens) {
    return {
      background: "rgb(9, 10, 12)",
      borderColor: "var(--workspace-border-strong)",
      boxShadow: "0 0 0 1px rgba(34, 211, 238, 0.16), 0 16px 38px rgba(0, 0, 0, 0.3)",
    };
  }
  return {
    background: `color-mix(in srgb, var(${tokens.softCssVar}) 26%, rgb(9, 10, 12))`,
    borderColor: `color-mix(in srgb, var(${tokens.accentCssVar}) 55%, var(--workspace-border-strong))`,
    boxShadow: `0 0 0 1px color-mix(in srgb, var(${tokens.accentCssVar}) 38%, transparent), 0 16px 38px rgba(0, 0, 0, 0.3)`,
  };
}

/** Keyboard focus ring for inputs and textareas. */
export function centerBrandFormFieldFocusClassName(variant: CenterBrandFormFieldVariant = "neutral"): string {
  const ringOffset =
    "focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--workspace-bg-wash)] outline-none focus-visible:ring-2";
  if (variant === "gold") {
    return `${ringOffset} focus-visible:ring-[color-mix(in_srgb,var(--center-brand-gold)_48%,transparent)]`;
  }
  if (variant === "purple") {
    return `${ringOffset} focus-visible:ring-[color-mix(in_srgb,var(--center-brand-purple)_48%,transparent)]`;
  }
  return `${ringOffset} focus-visible:ring-[rgba(34,211,238,0.3)]`;
}

/** Handoff ProseMirror editor frame — base class plus optional brand modifier. */
export function centerBrandFormFieldFrameClassName(variant: CenterBrandFormFieldVariant = "neutral"): string {
  if (variant === "neutral") {
    return "center-workspace-handoff-editor-frame";
  }
  return `center-workspace-handoff-editor-frame center-workspace-handoff-editor-frame--${variant}`;
}
