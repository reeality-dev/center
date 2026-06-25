type ProxyRouteInfo = {
  prefix?: unknown;
};

const webAppBasePathGlobals = globalThis as typeof globalThis & {
  __bbuildOsProxyCurrentRoute?: ProxyRouteInfo;
  __openclawWebAppHistoryBasePathGuardsInstalled?: boolean;
};

const LOCAL_DEV_PROXY_WEBAPP_PREFIX = "/center.webapp";

function normalizePathname(pathname: string): string {
  return pathname.startsWith("/") ? pathname : `/${pathname}`;
}

function normalizeBasePath(pathname: string): string {
  const normalized = normalizePathname(pathname.trim()).replace(/\/+$/, "");
  return normalized === "" || normalized === "/" ? "" : normalized;
}

function isLoopbackHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function readProxyWebAppBasePath(): string {
  const prefix = webAppBasePathGlobals.__bbuildOsProxyCurrentRoute?.prefix;
  return typeof prefix === "string" ? normalizeBasePath(prefix) : "";
}

function inferBasePathFromPathname(pathname: string): string {
  const normalized = normalizePathname(pathname);
  const [firstSegment = ""] = normalized.replace(/^\/+/, "").split("/");
  return firstSegment.includes(".") ? normalizeBasePath(`/${firstSegment}`) : "";
}

function resolveWebAppBasePath(pathname?: string): string {
  const proxiedBasePath = readProxyWebAppBasePath();
  if (proxiedBasePath) {
    return proxiedBasePath;
  }

  if (pathname) {
    return inferBasePathFromPathname(pathname);
  }

  if (typeof window === "undefined") {
    return "";
  }

  return inferBasePathFromPathname(window.location.pathname);
}

function toBasePathAwareBrowserUrl(url: string | URL | null | undefined): string | null | undefined {
  if (typeof window === "undefined" || url == null) {
    return url instanceof URL ? url.toString() : url;
  }

  const currentUrl = new URL(window.location.href);
  const raw = url instanceof URL ? url.toString() : String(url);
  const trimmed = raw.trim();

  if (!trimmed) {
    return url instanceof URL ? url.toString() : url;
  }

  if (trimmed.startsWith("?") || trimmed.startsWith("#")) {
    const next = new URL(currentUrl.toString());
    next.pathname = toWebAppPathname(stripWebAppBaseFromPathname(currentUrl.pathname));
    if (trimmed.startsWith("?")) {
      next.search = trimmed;
    } else {
      next.hash = trimmed;
    }
    return `${next.pathname}${next.search}${next.hash}`;
  }

  try {
    const next = new URL(trimmed, currentUrl.origin);
    if (next.origin !== currentUrl.origin) {
      return url instanceof URL ? url.toString() : url;
    }
    next.pathname = toWebAppPathname(next.pathname);
    const isAbsoluteInput = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) || trimmed.startsWith("//");
    return isAbsoluteInput
      ? next.toString()
      : `${next.pathname}${next.search}${next.hash}`;
  } catch {
    return url instanceof URL ? url.toString() : url;
  }
}

export function configuredWebAppBasePath(): string {
  return resolveWebAppBasePath(typeof window === "undefined" ? undefined : window.location.pathname);
}

export function stripWebAppBaseFromPathname(pathname: string): string {
  const normalizedPathname = normalizePathname(pathname);
  const basePath = resolveWebAppBasePath(normalizedPathname);
  if (!basePath) {
    return normalizedPathname;
  }
  if (normalizedPathname === basePath) {
    return "/";
  }
  if (normalizedPathname.startsWith(`${basePath}/`)) {
    return normalizedPathname.slice(basePath.length) || "/";
  }
  return normalizedPathname;
}

export function isWebAppBasePathActive(): boolean {
  return configuredWebAppBasePath() !== "";
}

export function toWebAppPathname(pathname: string): string {
  const normalizedPathname = normalizePathname(pathname);
  const basePath = configuredWebAppBasePath();
  if (!basePath) {
    return normalizedPathname;
  }
  if (
    normalizedPathname === basePath ||
    normalizedPathname.startsWith(`${basePath}/`)
  ) {
    return normalizedPathname;
  }
  return normalizedPathname === "/" ? basePath : `${basePath}${normalizedPathname}`;
}

export function toWebAppUrl(pathname: string, search = "", hash = ""): string {
  return `${toWebAppPathname(pathname)}${search}${hash}`;
}

export function toFreshSessionWebAppPathname(pathname: string): string {
  const normalizedPathname = normalizePathname(pathname);
  if (
    normalizedPathname.startsWith(`${LOCAL_DEV_PROXY_WEBAPP_PREFIX}/`) ||
    normalizedPathname === LOCAL_DEV_PROXY_WEBAPP_PREFIX
  ) {
    return normalizedPathname;
  }
  if (
    typeof window !== "undefined" &&
    isLoopbackHostname(window.location.hostname) &&
    window.location.port === "3333"
  ) {
    return `${LOCAL_DEV_PROXY_WEBAPP_PREFIX}${normalizedPathname}`;
  }
  return normalizedPathname;
}

export function pushWebAppHistory(pathname: string, search = "", hash = ""): void {
  if (typeof window === "undefined") return;
  window.history.pushState({}, "", toWebAppUrl(pathname, search, hash));
}

export function replaceWebAppHistory(pathname: string, search = "", hash = ""): void {
  if (typeof window === "undefined") return;
  window.history.replaceState({}, "", toWebAppUrl(pathname, search, hash));
}

export function assignWebAppLocation(url: string): void {
  if (typeof window === "undefined") return;
  window.location.assign(toBasePathAwareBrowserUrl(url) ?? url);
}

export function installWebAppHistoryBasePathGuards(): void {
  if (typeof window === "undefined") {
    return;
  }
  if (webAppBasePathGlobals.__openclawWebAppHistoryBasePathGuardsInstalled) {
    return;
  }

  const originalPushState = window.history.pushState.bind(window.history);
  const originalReplaceState = window.history.replaceState.bind(window.history);

  window.history.pushState = ((data, unused, url) =>
    originalPushState(data, unused, toBasePathAwareBrowserUrl(url))) as History["pushState"];
  window.history.replaceState = ((data, unused, url) =>
    originalReplaceState(data, unused, toBasePathAwareBrowserUrl(url))) as History["replaceState"];

  webAppBasePathGlobals.__openclawWebAppHistoryBasePathGuardsInstalled = true;
}
