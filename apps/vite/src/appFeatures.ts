/** Build-time feature gates for app-level UI surfaces. */
export const APP_FEATURE_KEYS = ["widgets", "workspaceNav"] as const;

export type AppFeatureKey = (typeof APP_FEATURE_KEYS)[number];

export type AppFeatures = Record<AppFeatureKey, boolean>;

export type AppFeatureDefinition = {
  enabled: boolean;
  label: string;
  description: string;
  /** Human-readable surfaces gated when this feature is disabled. */
  surfaces: readonly string[];
};

export type AppFeatureMap = Record<AppFeatureKey, AppFeatureDefinition>;

const APP_FEATURE_CATALOG: Record<
  AppFeatureKey,
  Omit<AppFeatureDefinition, "enabled">
> = {
  widgets: {
    label: "Widgets",
    description: "Dashboard stats, the widgets workspace page, and workspace widget templates rendered through built-in widget renderers.",
    surfaces: [
      "Home dashboard stats",
      "Widgets nav item",
      "/workspace/widgets route",
      "Split-layout widgets column",
      "CenterWidget chart and widget renderers",
    ],
  },
  workspaceNav: {
    label: "Workspace navigation",
    description: "Full Center workspace sidebar and multi-page navigation chrome.",
    surfaces: [
      "Workspace sidebar nav items",
      "Home, documents, canvas, and widgets routes",
      "Split-layout workspace pages",
    ],
  },
};

/** Disabled by default until the widgets product slice is ready. */
export function readAppFeatures(): Readonly<AppFeatures> {
  return {
    widgets: false,
    workspaceNav: true,
  };
}

const BUILD_TIME_APP_FEATURES = readAppFeatures();

export function readAppFeatureMap(features: Readonly<AppFeatures>): AppFeatureMap {
  return Object.fromEntries(
    APP_FEATURE_KEYS.map((key) => [
      key,
      {
        ...APP_FEATURE_CATALOG[key],
        enabled: features[key] === true,
      },
    ]),
  ) as AppFeatureMap;
}

export function isAppFeatureEnabled(
  feature: AppFeatureKey,
  features: Readonly<AppFeatures> = BUILD_TIME_APP_FEATURES,
): boolean {
  return features[feature] === true;
}

export function isWorkspacePageFeatureEnabled(
  page: string,
  features: Readonly<AppFeatures> = BUILD_TIME_APP_FEATURES,
): boolean {
  if (page === "widgets") {
    return isAppFeatureEnabled("widgets", features);
  }
  return true;
}

/** Workspace widget renderers, excluding built-in entity card renderers. */
export function isWidgetLibraryComponentName(name: string): boolean {
  const normalized = name.trim();
  return normalized !== "entity-card" && !normalized.startsWith("builtin-entity-card");
}
