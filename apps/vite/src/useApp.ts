import { useMemo } from "react";
import {
  isCenterProductMode,
  resolveCenterProductDisplayName,
  type CenterProductMode,
} from "@center/center";

import { resolveAppEnv, type AppEnv } from "./appEnv.js";
import {
  isAppFeatureEnabled,
  readAppFeatureMap,
  readAppFeatures,
  type AppFeatureKey,
  type AppFeatureMap,
  type AppFeatures,
} from "./appFeatures.js";
import { useOptionalCenterSession } from "./center/workspace/CenterSessionContext.js";
import { resolveCenterProductMode } from "./phase1WebEnv.js";

/** UI-facing AI preference. Defaults to human-first when profile is absent or AI is disabled. */
export type AppAiPreference = "human" | "ai";

export type AppContextValue = {
  APP_ENV: AppEnv;
  aiPreference: AppAiPreference;
  /** Boolean feature flags keyed by feature id. */
  features: Readonly<AppFeatures>;
  /** Feature catalog with enabled state, labels, and gated surfaces. */
  featureMap: AppFeatureMap;
  isDevelopment: boolean;
  isProduction: boolean;
  isNonProduction: boolean;
  isAiEnabled: boolean;
  isFeatureEnabled: (feature: AppFeatureKey) => boolean;
  productMode: CenterProductMode;
  productDisplayName: string;
  isCenterProduct: boolean;
};

function resolveAppAiPreference(stored: "enabled" | "disabled" | undefined): AppAiPreference {
  if (stored === "enabled") {
    return "ai";
  }
  return "human";
}

const BUILD_TIME_APP_ENV = resolveAppEnv();
const BUILD_TIME_PRODUCT_MODE = resolveCenterProductMode();
const BUILD_TIME_FEATURES = readAppFeatures();
const BUILD_TIME_FEATURE_MAP = readAppFeatureMap(BUILD_TIME_FEATURES);

/**
 * Single source of truth for app-level UI decisions: build-time `APP_ENV`, product
 * mode, feature gates, and session-backed AI preference (human-first by default).
 */
export function useApp(): AppContextValue {
  const session = useOptionalCenterSession();
  const storedAiPreference = session?.viewerProfile?.aiPreference;

  return useMemo(() => {
    const aiPreference = resolveAppAiPreference(storedAiPreference);
    return {
      APP_ENV: BUILD_TIME_APP_ENV,
      aiPreference,
      features: BUILD_TIME_FEATURES,
      featureMap: BUILD_TIME_FEATURE_MAP,
      isDevelopment: BUILD_TIME_APP_ENV === "development",
      isProduction: BUILD_TIME_APP_ENV === "production",
      isNonProduction: BUILD_TIME_APP_ENV !== "production",
      isAiEnabled: aiPreference === "ai",
      isFeatureEnabled: (feature) => isAppFeatureEnabled(feature, BUILD_TIME_FEATURES),
      productMode: BUILD_TIME_PRODUCT_MODE,
      productDisplayName: resolveCenterProductDisplayName(BUILD_TIME_PRODUCT_MODE),
      isCenterProduct: isCenterProductMode(BUILD_TIME_PRODUCT_MODE),
    };
  }, [storedAiPreference]);
}

export type { AppFeatureKey, AppFeatureMap, AppFeatures } from "./appFeatures.js";
