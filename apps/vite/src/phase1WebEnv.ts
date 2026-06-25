import {
  openclawApiOriginFromActionUrl as parseOpenclawApiOriginFromActionUrl,
  openclawApiUrlFromActionUrl as parseOpenclawApiUrlFromActionUrl,
  openclawStreamsWsUrlFromActionUrl as parseOpenclawStreamsWsUrlFromActionUrl,
} from "@center/openclaw/webApiBoundary";
import {
  type CenterProductMode,
} from "@center/center";

import {
  isDevelopmentAppEnv,
  isNonProductionAppEnv,
  isProductionAppEnv,
  resolveAppEnv,
  type AppEnv,
} from "./appEnv.js";

const ENV_VAR = "VITE_OPENCLAW_API_ACTION_URL";

export type Phase1AppEnv = AppEnv;
export {
  CENTER_PRODUCT_MODE_VALUES,
  normalizeCenterProductMode,
  type CenterProductMode,
} from "@center/center";

export { resolveAppEnv, isDevelopmentAppEnv, isNonProductionAppEnv, isProductionAppEnv, type AppEnv };

export function resolvePhase1AppEnv(): Phase1AppEnv {
  return resolveAppEnv();
}

export function isPhase1DevelopmentAppEnv(): boolean {
  return isDevelopmentAppEnv();
}

export function resolveCenterProductMode(): CenterProductMode {
  return "center";
}

export function resolvePhase1ActionEndpointUrl(): string {
  // Local UI is supposed to talk to the OS proxy origin (see `docs/public/center/local-dev-proxy.mdx`).
  // Baking an absolute API port from secrets breaks `fetch` with cross-origin + CORS
  // ("Failed to fetch"). A same-origin absolute proxy URL also keeps older optimized
  // stream clients that call `new URL(apiUrl)` directly from rejecting the route.
  if (isDevelopmentAppEnv()) {
    const proxyActionPath = "/center.api/action";
    if (typeof window === "undefined") {
      return proxyActionPath;
    }
    return new URL(proxyActionPath, window.location.origin).toString();
  }

  const raw = import.meta.env.VITE_OPENCLAW_API_ACTION_URL;
  if (typeof raw !== "string" || raw.trim() === "") {
    throw new Error(
      `${ENV_VAR} must be set to the API action endpoint, for example /center.api/action.`
    );
  }
  const trimmed = raw.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed, typeof window === "undefined" ? "http://localhost" : window.location.origin);
  } catch {
    throw new Error(`${ENV_VAR} must be a valid URL path or absolute URL; got: ${JSON.stringify(raw)}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      `${ENV_VAR} must use http or https; got protocol ${JSON.stringify(parsed.protocol)}`
    );
  }
  return trimmed.startsWith("/") ? parsed.toString() : trimmed;
}

function currentBrowserResolveBase(): string | undefined {
  return typeof window === "undefined" ? undefined : window.location.href;
}

/** Same route as `VITE_OPENCLAW_API_ACTION_URL` for admin JSON and other API paths. */
export function resolveOpenclawApiOriginFromActionUrl(): string {
  return parseOpenclawApiOriginFromActionUrl(
    resolvePhase1ActionEndpointUrl(),
    currentBrowserResolveBase(),
  );
}

export function openclawApiUrlFromActionUrl(actionUrl: string, path: string): string {
  return parseOpenclawApiUrlFromActionUrl(actionUrl, path, currentBrowserResolveBase());
}

export function openclawStreamsWsUrlFromActionUrl(actionUrl: string): string {
  return parseOpenclawStreamsWsUrlFromActionUrl(actionUrl, currentBrowserResolveBase());
}

/** Resolve an absolute API URL from the configured action endpoint host. */
export function resolveOpenclawApiUrl(path: string): string {
  return openclawApiUrlFromActionUrl(resolvePhase1ActionEndpointUrl(), path);
}
