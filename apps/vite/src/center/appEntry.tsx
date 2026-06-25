import {
  Suspense,
  StrictMode,
  lazy,
  useState,
  useCallback,
  useEffect,
} from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./tailwind-base.css";
import { isDevelopmentAppEnv, isNonProductionAppEnv } from "../appEnv.js";
import {
  buildWorkspaceHomePath,
  buildLegacyWorkspaceListingsRedirectPath,
  isLegacyWorkspaceListingsPathname,
  isWorkspacePathname,
} from "./workspace/parseWorkspacePath.js";
import { installCenterHmrLockGuards } from "./workspace/centerHmrLock.js";
import {
  installWebAppHistoryBasePathGuards,
  pushWebAppHistory,
  replaceWebAppHistory,
  stripWebAppBaseFromPathname,
  toWebAppPathname,
} from "./webAppBasePath.js";

const appGlobals = globalThis as typeof globalThis & {
  __openclawViteQueryClient?: QueryClient;
  __openclawViteRoot?: ReturnType<typeof createRoot>;
};

const CENTER_WORKSPACE_BG_WASH = "#07090c";
const REACT_LOOP_HARD_STOP_TEST_PATH = "/__react-loop-hard-stop";
const INTERNAL_UI_PREFIX = "/_internal/ui";
const INTERNAL_PROCEDURE_PREFIX = "/_internal/procedure";
const LOGOUT_PATH = "/logout";

type CenterLegalDocumentKind = "privacy" | "terms";

const LazyCenterInternalUiRoute = lazy(async () => {
  const mod = await import("./internal/CenterInternalUiRoute.js");
  return { default: mod.CenterInternalUiRoute };
});

const LazyCenterInternalProcedureRoute = lazy(async () => {
  const mod = await import("./internal/CenterInternalProcedureRoute.js");
  return { default: mod.CenterInternalProcedureRoute };
});

const LazyLegalDocumentRoute = lazy(async () => {
  const mod = await import("./legal/LegalDocuments.js");
  return { default: mod.LegalDocumentRoute };
});

const LazyCenterWorkspaceRoute = lazy(async () => {
  const mod = await import("./workspace/CenterWorkspaceRoute.js");
  return { default: mod.CenterWorkspaceRoute };
});

const LazyCenterLogoutRoute = lazy(async () => {
  const mod = await import("./auth/CenterLogoutRoute.js");
  return { default: mod.CenterLogoutRoute };
});

const LazyREEAppWrapper = lazy(async () => {
  const mod = await import("@center/view-reactor/core/components/REEAppWrapper");
  return { default: mod.default };
});

const queryClient =
  appGlobals.__openclawViteQueryClient ??
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30 * 1000,
      },
    },
  });

appGlobals.__openclawViteQueryClient = queryClient;
let sessionLoggingConfigured = false;
let workspaceBrowserHelpersInstallPromise: Promise<void> | null = null;

function parseCenterLegalPathname(pathname: string): CenterLegalDocumentKind | null {
  switch (pathname.replace(/\/+$/, "")) {
    case "/privacy":
    case "/legal/privacy":
      return "privacy";
    case "/terms":
    case "/legal/terms":
      return "terms";
    default:
      return null;
  }
}

function isCenterLegalPathname(pathname: string): boolean {
  return parseCenterLegalPathname(pathname) != null;
}

function isCenterInternalUiPathname(pathname: string): boolean {
  return pathname === INTERNAL_UI_PREFIX || pathname.startsWith(`${INTERNAL_UI_PREFIX}/`);
}

function isCenterInternalProcedurePathname(pathname: string): boolean {
  return (
    pathname === INTERNAL_PROCEDURE_PREFIX ||
    pathname.startsWith(`${INTERNAL_PROCEDURE_PREFIX}/`)
  );
}

function isCenterLogoutPathname(pathname: string): boolean {
  return pathname.replace(/\/+$/, "") === LOGOUT_PATH;
}

function applyDefaultDarkTheme() {
  if (typeof document === "undefined") return;
  const { documentElement, body } = document;
  documentElement.classList.add("dark");
  body.classList.add("dark");
  documentElement.style.colorScheme = "dark";
  documentElement.style.backgroundColor = CENTER_WORKSPACE_BG_WASH;
  documentElement.style.setProperty("--ree-app-bg", CENTER_WORKSPACE_BG_WASH);
  body.style.backgroundColor = CENTER_WORKSPACE_BG_WASH;
}

function ensureBrowserSessionLoggingConfigured() {
  if (sessionLoggingConfigured) return;
  if (!isNonProductionAppEnv()) return;
  void Promise.all([
    import("@center/nexus-meta/session-logging"),
    import("../phase1WebEnv.js"),
  ])
    .then(([loggingMod, envMod]) => {
      if (sessionLoggingConfigured) return;
      loggingMod.configureSessionLogging({
        timeoutMinutes: 30,
        serverUrl: isDevelopmentAppEnv()
          ? "/center.api/api/session-logs"
          : envMod.resolveOpenclawApiUrl("/api/session-logs"),
      });
      sessionLoggingConfigured = true;
    })
    .catch((error) => {
      console.warn("[audio-session] browser session logging was not configured", error);
    });
}

function ensureWorkspaceBrowserHelpersInstalled() {
  if (workspaceBrowserHelpersInstallPromise != null) {
    return;
  }
  workspaceBrowserHelpersInstallPromise = Promise.all([
    import("./workspace/centerAgentBrowserCollaborationProbe.js"),
    import("./workspace/protectedStorageAgentBrowserTest.js"),
  ])
    .then(([collaborationProbeMod, protectedStorageTestMod]) => {
      collaborationProbeMod.installCenterAgentBrowserCollaborationProbe();
      protectedStorageTestMod.installCenterProtectedStorageAgentBrowserTestApi();
    })
    .catch((error) => {
      workspaceBrowserHelpersInstallPromise = null;
      console.warn("[center-workspace] browser helper installation failed", error);
    });
}

function readLocation(): { pathname: string; search: string } {
  if (typeof window === "undefined") return { pathname: "/", search: "" };
  return { pathname: stripWebAppBaseFromPathname(window.location.pathname), search: window.location.search };
}

function normalizeLocation(): { pathname: string; search: string } {
  const location = readLocation();
  if (typeof window === "undefined") {
    return location;
  }

  if (import.meta.env.DEV && location.pathname === REACT_LOOP_HARD_STOP_TEST_PATH) {
    return location;
  }

  if (toWebAppPathname(location.pathname) !== window.location.pathname) {
    replaceWebAppHistory(location.pathname, location.search);
    return readLocation();
  }

  if (location.pathname === "/workspace/research" || location.pathname === "/workspace/research/") {
    replaceWebAppHistory(buildWorkspaceHomePath(), location.search);
    return readLocation();
  }

  if (isLegacyWorkspaceListingsPathname(location.pathname)) {
    replaceWebAppHistory(buildLegacyWorkspaceListingsRedirectPath(location.search), "");
    return readLocation();
  }

  if (isCenterLegalPathname(location.pathname)) {
    return location;
  }

  if (isCenterInternalUiPathname(location.pathname)) {
    return location;
  }

  if (isCenterInternalProcedurePathname(location.pathname)) {
    return location;
  }

  if (isCenterLogoutPathname(location.pathname)) {
    return location;
  }

  if (!isWorkspacePathname(location.pathname)) {
    replaceWebAppHistory(buildWorkspaceHomePath());
    return readLocation();
  }

  return location;
}

function ReactLoopHardStopTestRoute() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount((current) => current + 1);
  });

  return (
    <main data-testid="react-loop-test-route">
      This should be replaced by the REEAppWrapper hard stop. Render count: {count}
    </main>
  );
}

function App() {
  const [loc, setLoc] = useState<{ pathname: string; search: string }>(() => normalizeLocation());

  useEffect(() => {
    const onPop = () => setLoc(normalizeLocation());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((pathname: string, search = "") => {
    pushWebAppHistory(pathname, search);
    setLoc({ pathname, search });
  }, []);

  useEffect(() => {
    const onDocumentClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(target instanceof HTMLAnchorElement) || target.target || target.download) return;
      const url = new URL(target.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const pathname = stripWebAppBaseFromPathname(url.pathname);
      if (
        !isWorkspacePathname(pathname) &&
        !isCenterLegalPathname(pathname) &&
        !isCenterInternalUiPathname(pathname) &&
        !isCenterInternalProcedurePathname(pathname) &&
        !isCenterLogoutPathname(pathname)
      ) {
        return;
      }
      event.preventDefault();
      navigate(pathname, url.search);
      if (url.hash) {
        window.location.hash = url.hash;
      }
    };
    document.addEventListener("click", onDocumentClick);
    return () => document.removeEventListener("click", onDocumentClick);
  }, [navigate]);

  useEffect(() => {
    if (!isWorkspacePathname(loc.pathname)) {
      return;
    }
    ensureWorkspaceBrowserHelpersInstalled();
  }, [loc.pathname]);

  if (import.meta.env.DEV && loc.pathname === REACT_LOOP_HARD_STOP_TEST_PATH) {
    return <ReactLoopHardStopTestRoute />;
  }

  if (isCenterInternalUiPathname(loc.pathname)) {
    return (
      <Suspense fallback={null}>
        <LazyCenterInternalUiRoute pathname={loc.pathname} search={loc.search} />
      </Suspense>
    );
  }

  if (isCenterInternalProcedurePathname(loc.pathname)) {
    return (
      <Suspense fallback={null}>
        <LazyCenterInternalProcedureRoute
          pathname={loc.pathname}
          search={loc.search}
        />
      </Suspense>
    );
  }

  const legalKind = parseCenterLegalPathname(loc.pathname);
  if (legalKind != null) {
    return (
      <Suspense fallback={null}>
        <LazyLegalDocumentRoute kind={legalKind} search={loc.search} />
      </Suspense>
    );
  }

  if (isCenterLogoutPathname(loc.pathname)) {
    return (
      <Suspense fallback={null}>
        <LazyCenterLogoutRoute navigate={navigate} />
      </Suspense>
    );
  }

  if (isWorkspacePathname(loc.pathname)) {
    return (
      <Suspense fallback={null}>
        <LazyCenterWorkspaceRoute
          pathname={loc.pathname}
          search={loc.search}
          navigate={navigate}
        />
      </Suspense>
    );
  }

  return null;
}

export function mountApp() {
  applyDefaultDarkTheme();
  installCenterHmrLockGuards();
  installWebAppHistoryBasePathGuards();
  ensureBrowserSessionLoggingConfigured();

  const rootEl = document.getElementById("root");
  if (!rootEl) return;

  rootEl.style.backgroundColor = CENTER_WORKSPACE_BG_WASH;
  const root = appGlobals.__openclawViteRoot ?? createRoot(rootEl);
  appGlobals.__openclawViteRoot = root;
  const initialLocation = normalizeLocation();
  const appTree = <App />;
  root.render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        {isCenterInternalUiPathname(initialLocation.pathname) ||
        isCenterInternalProcedurePathname(initialLocation.pathname) ? (
          appTree
        ) : (
          <Suspense fallback={null}>
            <LazyREEAppWrapper
              opts={{
                commandPrompt: isDevelopmentAppEnv(),
                devtoolsAvailable: isDevelopmentAppEnv(),
                useNewDevtools: isDevelopmentAppEnv(),
              }}
            >
              {appTree}
            </LazyREEAppWrapper>
          </Suspense>
        )}
      </QueryClientProvider>
    </StrictMode>
  );
}
