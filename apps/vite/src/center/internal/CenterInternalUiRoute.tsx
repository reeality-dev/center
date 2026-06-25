import {
  Component,
  type ElementType,
  Fragment,
  createElement,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import {
  CenterStyledPaneStyle,
  CenterUIContextStyle,
  WorkspaceUiProviderStyle,
  centerUIPaneForStyledPaneVariant,
  workspaceThemeVars,
  type CenterBrandStyledPaneVariant,
} from "@center/center/ui";
import {
  INTERNAL_UI_PENDING_ATTRIBUTE,
  INTERNAL_UI_READY_ATTRIBUTE,
  INTERNAL_UI_READY_MESSAGE_TYPE,
  waitForInternalUiPreviewReady,
} from "./CenterInternalUiPreviewReady.js";
import {
  CenterInternalUiHandoffReadyBoundary,
  type CenterInternalUiReadyStrategy,
} from "./CenterInternalUiSessionReadyBoundary.js";

const INTERNAL_UI_PREFIX = "/_internal/ui";
const INTERNAL_UI_DEFAULT_MODULE = "center";
const INTERNAL_UI_DEFAULT_PLACEMENT_PATH = "internal.ui.preview";

type CenterInternalUiRouteProps = {
  pathname: string;
  search: string;
};

type ParsedInternalUiPath = {
  moduleName: string;
  pathSegments: string[];
  exportName: string | null;
};

type PreviewBindings = Record<string, PreviewBindingInput>;

type PreviewBindingInput =
  | string
  | {
      event: string;
      source?: PreviewBindingSource;
      value?: unknown;
    };

type PreviewBindingSource =
  | "auto"
  | "first-arg"
  | "currentTarget.value"
  | "currentTarget.checked"
  | "target.value"
  | "target.checked";

type ResolvedPreviewBinding = {
  stateProp: string;
  eventProp: string;
  source: PreviewBindingSource;
  hasFixedValue: boolean;
  fixedValue: unknown;
};

type ParsedSearchState = {
  appearance: "default" | "canvas";
  bindings: PreviewBindings;
  embed: boolean;
  paneVariant: CenterBrandStyledPaneVariant;
  placementPath: string;
  previewLayout: "fill" | "intrinsic";
  props: Record<string, unknown>;
  requestedExportName: string | null;
  wrap: "none" | "pane";
};

type ParsedSearchResult = {
  error: string | null;
  state: ParsedSearchState;
};

type UiModuleNamespace = Record<string, unknown>;

type UiModuleLoader = () => Promise<UiModuleNamespace>;

type UiComponentManifestEntry = {
  exportName: string;
  path: string;
  readyStrategy: CenterInternalUiReadyStrategy;
};

type UiModuleConfig = {
  label: string;
  load: UiModuleLoader;
  manifest: UiComponentManifestEntry[];
};

function sharedUiEntry(path: string, exportName: string): UiComponentManifestEntry {
  return { path, exportName, readyStrategy: "shared" };
}

function handoffUiEntry(path: string, exportName: string): UiComponentManifestEntry {
  return { path, exportName, readyStrategy: "handoff" };
}

const centerSharedUiManifest: UiComponentManifestEntry[] = [
  sharedUiEntry("core/brand/CenterStyledPaneStyle", "CenterStyledPaneStyle"),
  sharedUiEntry("core/brand/CenterUIContextStyle", "CenterUIContextStyle"),
  sharedUiEntry("core/settings/WorkspaceUiContextStyle", "WorkspaceUiProviderStyle"),
  sharedUiEntry("core/settings/WorkspaceUiContextStyle", "WorkspaceDefaultUiControlsStyle"),
  sharedUiEntry("feedback/empty/WorkspaceSurfacePlaceholderStyle", "WorkspaceSurfacePlaceholderStyle"),
  sharedUiEntry("feedback/loading/WorkspaceInlineLoadingStyle", "WorkspaceInlineLoadingStyle"),
  sharedUiEntry("identity/avatar/WorkspaceAvatarStyle", "WorkspaceAvatarStyle"),
  sharedUiEntry("inputs/buttons/WorkspaceButtonStyle", "WorkspaceButtonStyle"),
  sharedUiEntry("inputs/buttons/WorkspaceTabButtonGroupStyle", "WorkspaceTabButtonGroupStyle"),
  sharedUiEntry("inputs/buttons/WorkspaceTabButtonGroupStyle", "WorkspaceIconTabButtonGroupStyle"),
  sharedUiEntry("inputs/select/CenterSelectStyle", "CenterSelectStyle"),
  sharedUiEntry("inputs/slider/WorkspaceSliderStyle", "WorkspaceSliderStyle"),
  sharedUiEntry("layout/split/WorkspaceColumnSplitStyle", "WorkspaceColumnSplitStyle"),
  sharedUiEntry("layout/split/WorkspaceGridColumnStyle", "WorkspaceGridColumnStyle"),
  sharedUiEntry("layout/split/WorkspaceMasterDetailSplitStyle", "WorkspaceMasterDetailSplitStyle"),
  sharedUiEntry("layout/split/WorkspacePersistedColumnSplitStyle", "WorkspacePersistedColumnSplitStyle"),
  sharedUiEntry("overlay/dialog/WorkspaceModalDialogStyle", "WorkspaceModalDialogStyle"),
];

// Every workspace preview export must choose a readiness strategy here.
const centerWorkspacePreviewManifest: UiComponentManifestEntry[] = [
  sharedUiEntry("workspace/WorkspaceEncryptionSetupPreview", "WorkspaceEncryptionSetupPreview"),
  sharedUiEntry("workspace/WorkspaceEncryptionOpenExistingPreview", "WorkspaceEncryptionOpenExistingPreview"),
  sharedUiEntry("workspace/WorkspaceEncryptionRecoveryPhrasePreview", "WorkspaceEncryptionRecoveryPhrasePreview"),
  sharedUiEntry("workspace/WorkspaceEncryptionUnlockPreview", "WorkspaceEncryptionUnlockPreview"),
  sharedUiEntry("workspace/WorkspaceEncryptionRecoveryUnlockPreview", "WorkspaceEncryptionRecoveryUnlockPreview"),
  sharedUiEntry("workspace/WorkspaceAllowedViewersPreview", "WorkspaceAllowedViewersPreview"),
  sharedUiEntry("workspace/WorkspaceHomeQuickNotePreview", "WorkspaceHomeQuickNotePreview"),
  sharedUiEntry("workspace/WorkspaceFriendsOverviewPreview", "WorkspaceFriendsOverviewPreview"),
  sharedUiEntry("workspace/WorkspaceDocumentsOverviewPreview", "WorkspaceDocumentsOverviewPreview"),
  handoffUiEntry("workspace/WorkspaceHandoffDialogPreview", "WorkspaceHandoffDialogPreview"),
  handoffUiEntry("workspace/WorkspaceHandoffInlinePreview", "WorkspaceHandoffInlinePreview"),
  sharedUiEntry("workspace/WorkspaceRequestDialogPreview", "WorkspaceRequestDialogPreview"),
  sharedUiEntry("workspace/WorkspaceColumnHeaderPreview", "WorkspaceColumnHeaderPreview"),
  sharedUiEntry("workspace/WorkspaceColumnTabHeaderPreview", "WorkspaceColumnTabHeaderPreview"),
  sharedUiEntry("workspace/WorkspaceColumnEmptyStatePreview", "WorkspaceColumnEmptyStatePreview"),
  sharedUiEntry("workspace/WorkspaceColumnContextRowsPreview", "WorkspaceColumnContextRowsPreview"),
  sharedUiEntry("workspace/WorkspaceListItemPreview", "WorkspaceListItemPreview"),
  sharedUiEntry("workspace/WorkspaceListStatesPreview", "WorkspaceListStatesPreview"),
  sharedUiEntry("workspace/WorkspaceListColumnPreview", "WorkspaceListColumnPreview"),
  sharedUiEntry("workspace/WorkspaceListDetailViewPreview", "WorkspaceListDetailViewPreview"),
  sharedUiEntry("workspace/WorkspaceDocumentColumnPreview", "WorkspaceDocumentColumnPreview"),
  sharedUiEntry("workspace/WorkspaceDocumentInspectorPreview", "WorkspaceDocumentInspectorPreview"),
  sharedUiEntry("workspace/WorkspaceDocumentReviewPreview", "WorkspaceDocumentReviewPreview"),
  sharedUiEntry("workspace/WorkspaceRequestsRoutePreview", "WorkspaceRequestsRoutePreview"),
  sharedUiEntry("workspace/WorkspaceChatsOverviewPreview", "WorkspaceChatsOverviewPreview"),
  sharedUiEntry("workspace/WorkspaceGridColumnPreview", "WorkspaceGridColumnPreview"),
  sharedUiEntry("workspace/WorkspaceChatEventPreview", "WorkspaceChatEventPreview"),
  sharedUiEntry("workspace/WorkspaceConversationMessagesPreview", "WorkspaceConversationMessagesPreview"),
];

const centerUiManifest: UiComponentManifestEntry[] = [
  ...centerSharedUiManifest,
  ...centerWorkspacePreviewManifest,
];

const uiModuleRegistry = {
  center: {
    label: "Center",
    load: async () => {
      const [sharedUi, workspaceUi] = await Promise.all([
        import("@center/center/ui"),
        import("./CenterInternalUiWorkspaceModule.js"),
      ]);
      return {
        ...sharedUi,
        ...workspaceUi,
      };
    },
    manifest: centerUiManifest,
  },
} satisfies Record<string, UiModuleConfig>;

function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function isCenterInternalUiPathname(pathname: string): boolean {
  return pathname === INTERNAL_UI_PREFIX || pathname.startsWith(`${INTERNAL_UI_PREFIX}/`);
}

function parseCenterInternalUiPathname(pathname: string): ParsedInternalUiPath | null {
  if (!isCenterInternalUiPathname(pathname)) {
    return null;
  }

  const relative = pathname.slice(INTERNAL_UI_PREFIX.length).replace(/^\/+/, "");
  if (relative.length === 0) {
    return {
      moduleName: INTERNAL_UI_DEFAULT_MODULE,
      pathSegments: [],
      exportName: null,
    };
  }

  const segments = relative
    .split("/")
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment));
  const [moduleName = "", ...pathSegments] = segments;

  return {
    moduleName,
    pathSegments,
    exportName: componentExportNameFromPathSegments(pathSegments),
  };
}

function componentExportNameFromPathSegments(pathSegments: string[]): string | null {
  const basename = pathSegments[pathSegments.length - 1];
  if (!basename) {
    return null;
  }
  const stripped = basename.replace(/\.(?:[cm]?[jt]sx?)$/i, "").trim();
  return stripped.length > 0 ? stripped : null;
}

function decodeBase64UrlJson(value: string): string {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function parseQueryRecordParam(
  searchParams: URLSearchParams,
  key: string,
): { error: string | null; value: Record<string, unknown> } {
  const direct = searchParams.get(key);
  const encoded = searchParams.get(`${key}64`);
  try {
    const raw = encoded ? decodeBase64UrlJson(encoded) : direct;
    if (!raw) {
      return { error: null, value: {} };
    }
    const parsed = JSON.parse(raw) as unknown;
    if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        error: `Expected \`${key}\` to decode to a JSON object.`,
        value: {},
      };
    }
    return { error: null, value: parsed as Record<string, unknown> };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? `Invalid \`${key}\` JSON: ${error.message}`
          : `Invalid \`${key}\` JSON.`,
      value: {},
    };
  }
}

function parseSearchState(search: string): ParsedSearchResult {
  const searchParams = new URLSearchParams(search);
  const propsResult = parseQueryRecordParam(searchParams, "props");
  const bindingsResult = parseQueryRecordParam(searchParams, "bindings");
  const appearanceRaw = searchParams.get("appearance");
  const layoutRaw = searchParams.get("layout");
  const paneRaw = searchParams.get("pane");
  const wrapRaw = searchParams.get("wrap");
  const placementPath =
    searchParams.get("placementPath")?.trim() || INTERNAL_UI_DEFAULT_PLACEMENT_PATH;

  const errors = [propsResult.error, bindingsResult.error].filter(Boolean);

  return {
    error: errors.length > 0 ? errors.join(" ") : null,
    state: {
      appearance: appearanceRaw === "canvas" ? "canvas" : "default",
      bindings: bindingsResult.value as PreviewBindings,
      embed:
        searchParams.get("embed") === "1" ||
        searchParams.get("embed") === "true",
      paneVariant: paneRaw === "gold" ? "gold" : "purple",
      placementPath,
      previewLayout: layoutRaw === "fill" ? "fill" : "intrinsic",
      props: propsResult.value,
      requestedExportName: searchParams.get("export")?.trim() || null,
      wrap: wrapRaw === "none" ? "none" : "pane",
    },
  };
}

function normalizeManifestPath(path: string): string {
  return path
    .trim()
    .replace(/^\/+/, "")
    .replace(/\/+$/, "")
    .replace(/\.(?:[cm]?[jt]sx?)$/i, "");
}

function manifestHref(moduleName: string, entry: UiComponentManifestEntry): string {
  const needsExportParam =
    componentExportNameFromPathSegments(entry.path.split("/")) !== entry.exportName;
  const query = needsExportParam
    ? `?export=${encodeURIComponent(entry.exportName)}`
    : "";
  return `${INTERNAL_UI_PREFIX}/${encodeURIComponent(moduleName)}/${entry.path}${query}`;
}

function findManifestEntry(
  manifest: UiComponentManifestEntry[],
  pathSegments: string[],
  requestedExportName: string | null,
): UiComponentManifestEntry | null {
  const requestedPath = normalizeManifestPath(pathSegments.join("/"));
  if (!requestedPath) {
    return null;
  }

  const exactEntry = manifest.find((entry) => {
    return (
      normalizeManifestPath(entry.path) === requestedPath &&
      (requestedExportName == null || entry.exportName === requestedExportName)
    );
  });
  if (exactEntry) {
    return exactEntry;
  }

  if (requestedExportName) {
    const explicitExportEntry = manifest.find(
      (entry) => entry.exportName === requestedExportName,
    );
    if (explicitExportEntry) {
      return explicitExportEntry;
    }
  }

  const basenameExportName = componentExportNameFromPathSegments(pathSegments);
  if (!basenameExportName) {
    return null;
  }
  return manifest.find((entry) => entry.exportName === basenameExportName) ?? null;
}

function reviveSerializedUiValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => reviveSerializedUiValue(entry));
  }
  if (value == null || typeof value !== "object") {
    return value;
  }

  const record = value as Record<string, unknown>;
  const elementType = record.__moduleUiType;
  if (typeof elementType === "string") {
    const rawProps =
      record.props && typeof record.props === "object" && !Array.isArray(record.props)
        ? (record.props as Record<string, unknown>)
        : undefined;
    const revivedProps = reviveSerializedUiProps(rawProps);
    const rawChildren =
      "children" in record ? record.children : revivedProps.children;
    const childValue = reviveSerializedUiValue(rawChildren);
    const childArray =
      childValue == null ? [] : Array.isArray(childValue) ? childValue : [childValue];
    const propsWithoutChildren = { ...revivedProps };
    delete propsWithoutChildren.children;
    return createElement(
      elementType === "fragment" ? Fragment : elementType,
      propsWithoutChildren,
      ...childArray,
    );
  }

  return reviveSerializedUiProps(record);
}

function reviveSerializedUiProps(
  value: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!value) {
    return {};
  }
  const next: Record<string, unknown> = {};
  Object.entries(value).forEach(([key, entryValue]) => {
    next[key] = reviveSerializedUiValue(entryValue);
  });
  return next;
}

function normalizeBindings(bindings: PreviewBindings): ResolvedPreviewBinding[] {
  return Object.entries(bindings).flatMap(([stateProp, rawConfig]) => {
    if (typeof rawConfig === "string") {
      const eventProp = rawConfig.trim();
      return eventProp
        ? [
            {
              stateProp,
              eventProp,
              source: "auto" as const,
              hasFixedValue: false,
              fixedValue: undefined,
            },
          ]
        : [];
    }
    if (!rawConfig || typeof rawConfig !== "object") {
      return [];
    }
    const eventProp =
      typeof rawConfig.event === "string" ? rawConfig.event.trim() : "";
    if (!eventProp) {
      return [];
    }
    return [
      {
        stateProp,
        eventProp,
        source: rawConfig.source ?? "auto",
        hasFixedValue: "value" in rawConfig,
        fixedValue: rawConfig.value,
      },
    ];
  });
}

function valueFromEventSource(
  args: unknown[],
  source: PreviewBindingSource,
): unknown {
  const firstArg = args[0];
  const eventTarget =
    firstArg && typeof firstArg === "object" && "target" in firstArg
      ? (firstArg as { target?: unknown }).target
      : null;
  const currentTarget =
    firstArg && typeof firstArg === "object" && "currentTarget" in firstArg
      ? (firstArg as { currentTarget?: unknown }).currentTarget
      : null;

  function readTargetValue(
    candidate: unknown,
    key: "value" | "checked",
  ): unknown {
    if (!candidate || typeof candidate !== "object" || !(key in candidate)) {
      return undefined;
    }
    return (candidate as Record<"value" | "checked", unknown>)[key];
  }

  switch (source) {
    case "first-arg":
      return firstArg;
    case "currentTarget.value":
      return readTargetValue(currentTarget, "value");
    case "currentTarget.checked":
      return readTargetValue(currentTarget, "checked");
    case "target.value":
      return readTargetValue(eventTarget, "value");
    case "target.checked":
      return readTargetValue(eventTarget, "checked");
    case "auto":
    default: {
      const currentChecked = readTargetValue(currentTarget, "checked");
      if (typeof currentChecked === "boolean") {
        return currentChecked;
      }
      const targetChecked = readTargetValue(eventTarget, "checked");
      if (typeof targetChecked === "boolean") {
        return targetChecked;
      }
      const currentValue = readTargetValue(currentTarget, "value");
      if (currentValue !== undefined) {
        return currentValue;
      }
      const targetValue = readTargetValue(eventTarget, "value");
      if (targetValue !== undefined) {
        return targetValue;
      }
      return firstArg;
    }
  }
}

function useBoundPreviewProps(
  baseProps: Record<string, unknown>,
  bindings: ResolvedPreviewBinding[],
  resetKey: string,
): Record<string, unknown> {
  const initialState = useMemo(() => {
    const next: Record<string, unknown> = {};
    bindings.forEach((binding) => {
      next[binding.stateProp] = baseProps[binding.stateProp];
    });
    return next;
  }, [baseProps, bindings]);

  const [boundState, setBoundState] = useState<Record<string, unknown>>(initialState);

  useEffect(() => {
    setBoundState(initialState);
  }, [initialState, resetKey]);

  return useMemo(() => {
    const mergedProps: Record<string, unknown> = { ...baseProps };

    bindings.forEach((binding) => {
      mergedProps[binding.stateProp] = boundState[binding.stateProp];
      mergedProps[binding.eventProp] = (...args: unknown[]) => {
        setBoundState((current) => ({
          ...current,
          [binding.stateProp]: binding.hasFixedValue
            ? binding.fixedValue
            : valueFromEventSource(args, binding.source),
        }));
      };
    });

    return mergedProps;
  }, [baseProps, bindings, boundState]);
}

function InternalUiPage({
  children,
  embed,
  heading,
  subheading,
}: {
  children: ReactNode;
  embed: boolean;
  heading: string;
  subheading?: string;
}) {
  return (
    <main
      data-testid="center-internal-ui-route"
      style={{
        ...(workspaceThemeVars as CSSProperties),
        minHeight: "100vh",
        background:
          "radial-gradient(circle at top, rgba(157, 78, 221, 0.12), transparent 36%), var(--workspace-bg-wash)",
        color: "var(--workspace-text)",
        fontFamily: "var(--workspace-ui-font)",
        padding: embed ? 0 : "1rem",
        boxSizing: "border-box",
      }}
    >
      {embed ? null : (
        <header
          style={{
            display: "grid",
            gap: "0.25rem",
            margin: "0 auto 1rem",
            maxWidth: "72rem",
          }}
        >
          <div
            style={{
              color: "var(--workspace-text-subtle)",
              fontSize: "0.72rem",
              fontWeight: 700,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
            }}
          >
            Internal UI Host
          </div>
          <h1
            style={{
              margin: 0,
              color: "var(--workspace-text)",
              fontSize: "1.1rem",
              lineHeight: 1.25,
            }}
          >
            {heading}
          </h1>
          {subheading ? (
            <p
              style={{
                margin: 0,
                color: "var(--workspace-text-muted)",
                fontSize: "0.82rem",
                lineHeight: 1.5,
              }}
            >
              {subheading}
            </p>
          ) : null}
        </header>
      )}
      <div style={{ margin: "0 auto", maxWidth: embed ? "none" : "72rem" }}>
        {children}
      </div>
    </main>
  );
}

function InlineMessage({
  tone = "default",
  children,
}: {
  tone?: "default" | "error";
  children: ReactNode;
}) {
  const color =
    tone === "error" ? "var(--center-brand-rose)" : "var(--workspace-text-muted)";
  const borderColor =
    tone === "error"
      ? "color-mix(in srgb, var(--center-brand-rose) 30%, var(--workspace-border-strong))"
      : "var(--workspace-border-strong)";

  return (
    <div
      style={{
        border: `1px solid ${borderColor}`,
        borderRadius: "0.9rem",
        background: "rgba(15, 15, 17, 0.82)",
        color,
        padding: "0.9rem 1rem",
        lineHeight: 1.5,
      }}
    >
      {children}
    </div>
  );
}

function signalInternalUiReady(args: {
  exportName: string | null;
  placementPath: string;
  resetKey: string;
}) {
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute(INTERNAL_UI_READY_ATTRIBUTE, "1");
    document.body?.setAttribute(INTERNAL_UI_READY_ATTRIBUTE, "1");
    document.documentElement.removeAttribute(INTERNAL_UI_PENDING_ATTRIBUTE);
    document.body?.removeAttribute(INTERNAL_UI_PENDING_ATTRIBUTE);
  }
  if (typeof window === "undefined" || window.parent === window) return;
  window.parent.postMessage(
    {
      type: INTERNAL_UI_READY_MESSAGE_TYPE,
      exportName: args.exportName,
      placementPath: args.placementPath,
      resetKey: args.resetKey,
    },
    window.location.origin,
  );
}

function InternalUiReadySignal({
  exportName,
  placementPath,
  resetKey,
}: {
  exportName: string | null;
  placementPath: string;
  resetKey: string;
}) {
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const cleanup = waitForInternalUiPreviewReady(() => {
      signalInternalUiReady({ exportName, placementPath, resetKey });
    });

    return () => {
      cleanup();
    };
  }, [exportName, placementPath, resetKey]);

  return null;
}

function InternalUiPendingSignal({ resetKey }: { resetKey: string }) {
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.removeAttribute(INTERNAL_UI_READY_ATTRIBUTE);
    document.body?.removeAttribute(INTERNAL_UI_READY_ATTRIBUTE);
    document.documentElement.setAttribute(INTERNAL_UI_PENDING_ATTRIBUTE, "1");
    document.body?.setAttribute(INTERNAL_UI_PENDING_ATTRIBUTE, "1");

    return () => {
      document.documentElement.removeAttribute(INTERNAL_UI_PENDING_ATTRIBUTE);
      document.body?.removeAttribute(INTERNAL_UI_PENDING_ATTRIBUTE);
      document.documentElement.removeAttribute(INTERNAL_UI_READY_ATTRIBUTE);
      document.body?.removeAttribute(INTERNAL_UI_READY_ATTRIBUTE);
    };
  }, [resetKey]);

  return null;
}

function ExportList({
  entries,
  moduleName,
}: {
  entries: UiComponentManifestEntry[];
  moduleName: string;
}) {
  if (entries.length === 0) {
    return <InlineMessage>No exported UI components were found for `{moduleName}`.</InlineMessage>;
  }

  return (
    <div
      style={{
        display: "grid",
        gap: "0.6rem",
        gridTemplateColumns: "repeat(auto-fit, minmax(18rem, 1fr))",
      }}
    >
      {entries.map((entry) => (
        <a
          key={`${entry.path}:${entry.exportName}`}
          href={manifestHref(moduleName, entry)}
          style={{
            border: "1px solid var(--workspace-border-strong)",
            borderRadius: "0.9rem",
            background: "rgba(15, 15, 17, 0.82)",
            color: "var(--workspace-text)",
            display: "grid",
            gap: "0.2rem",
            padding: "0.9rem 1rem",
            textDecoration: "none",
          }}
        >
          <strong style={{ fontSize: "0.88rem" }}>{entry.exportName}</strong>
          <span style={{ color: "var(--workspace-text-subtle)", fontSize: "0.76rem" }}>
            {INTERNAL_UI_PREFIX}/{moduleName}/{entry.path}
          </span>
        </a>
      ))}
    </div>
  );
}

class InternalUiErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidUpdate(prevProps: Readonly<{ children: ReactNode }>) {
    if (prevProps.children !== this.props.children && this.state.error) {
      this.setState({ error: null });
    }
  }

  override render() {
    if (this.state.error) {
      return (
        <InlineMessage tone="error">
          Render failed: {this.state.error.message}
        </InlineMessage>
      );
    }
    return this.props.children;
  }
}

function CenterInternalUiPreview({
  component,
  parsedSearch,
  readyStrategy,
  resetKey,
}: {
  component: unknown;
  parsedSearch: ParsedSearchResult;
  readyStrategy: CenterInternalUiReadyStrategy;
  resetKey: string;
}) {
  const ResolvedComponent = component as ElementType;
  const revivedBaseProps = useMemo(
    () => reviveSerializedUiProps(parsedSearch.state.props),
    [parsedSearch.state.props],
  );
  const resolvedBindings = useMemo(
    () => normalizeBindings(parsedSearch.state.bindings),
    [parsedSearch.state.bindings],
  );
  const resolvedProps = useBoundPreviewProps(
    revivedBaseProps,
    resolvedBindings,
    resetKey,
  );
  const isFillPreview = parsedSearch.state.previewLayout === "fill";
  const stageSize = parsedSearch.state.embed ? "100vh" : "calc(100vh - 8rem)";
  const intrinsicInset = parsedSearch.state.embed ? "0.85rem" : "1rem";
  const stagePadding =
    !isFillPreview &&
    (parsedSearch.state.wrap === "none" || parsedSearch.state.embed)
      ? intrinsicInset
      : 0;
  const previewChildStyle = isFillPreview
    ? {
        display: "flex",
        flexDirection: "column",
        alignItems: "stretch",
        justifyContent: "stretch",
        width: "100%",
        minWidth: 0,
        height: "100%",
        minHeight: "100%",
      }
    : {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        maxWidth: "100%",
        minWidth: 0,
      };
  const readySignal = (
    <InternalUiReadySignal
      exportName={parsedSearch.state.requestedExportName}
      placementPath={parsedSearch.state.placementPath}
      resetKey={resetKey}
    />
  );
  const resolvedPreview =
    readyStrategy === "handoff" ? (
      <CenterInternalUiHandoffReadyBoundary>
        <ResolvedComponent {...resolvedProps} />
      </CenterInternalUiHandoffReadyBoundary>
    ) : (
      <ResolvedComponent {...resolvedProps} />
    );

  const previewSurface = (
    <div
      className={cn(
        "center-internal-ui-preview-stage",
        parsedSearch.state.embed && "center-internal-ui-preview-stage--embed",
      )}
      style={{
        ...(parsedSearch.state.embed
          ? { height: stageSize, minHeight: stageSize }
          : { minHeight: stageSize }),
        width: "100%",
        boxSizing: "border-box",
        display: "grid",
        alignItems: "stretch",
        justifyItems: "stretch",
        padding: stagePadding,
      }}
    >
      <div style={previewChildStyle}>
        <InternalUiErrorBoundary>{resolvedPreview}</InternalUiErrorBoundary>
        {readySignal}
      </div>
    </div>
  );

  if (parsedSearch.state.wrap === "pane") {
    return (
      <WorkspaceUiProviderStyle
        placementPath={parsedSearch.state.placementPath}
        appearance={parsedSearch.state.appearance}
      >
        <CenterStyledPaneStyle
          variant={parsedSearch.state.paneVariant}
          padding={
            isFillPreview
              ? (parsedSearch.state.embed ? 0 : "1rem")
              : (parsedSearch.state.embed ? 0 : intrinsicInset)
          }
          style={{
            ...(parsedSearch.state.embed
              ? { height: stageSize, minHeight: stageSize }
              : { minHeight: stageSize }),
            boxSizing: "border-box",
            borderRadius: parsedSearch.state.embed ? 0 : "1rem",
            overflow: "hidden",
          }}
        >
          {previewSurface}
        </CenterStyledPaneStyle>
      </WorkspaceUiProviderStyle>
    );
  }

  return (
    <WorkspaceUiProviderStyle
      placementPath={parsedSearch.state.placementPath}
      appearance={parsedSearch.state.appearance}
    >
      <CenterUIContextStyle
        pane={centerUIPaneForStyledPaneVariant(parsedSearch.state.paneVariant)}
      >
        {previewSurface}
      </CenterUIContextStyle>
    </WorkspaceUiProviderStyle>
  );
}

function CenterInternalUiModuleScreen({
  moduleConfig,
  moduleName,
  pathSegments,
  exportName,
  parsedSearch,
  resetKey,
}: {
  moduleConfig: UiModuleConfig;
  moduleName: string;
  pathSegments: string[];
  exportName: string | null;
  parsedSearch: ParsedSearchResult;
  resetKey: string;
}) {
  const [moduleNamespace, setModuleNamespace] = useState<UiModuleNamespace | null>(null);
  const [moduleError, setModuleError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setModuleNamespace(null);
    setModuleError(null);
    moduleConfig
      .load()
      .then((namespace) => {
        if (!cancelled) {
          setModuleNamespace(namespace);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setModuleError(
            error instanceof Error ? error.message : "Failed to load UI module.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [moduleConfig, resetKey]);

  const manifestEntries = moduleConfig.manifest;
  const manifestEntry = findManifestEntry(
    manifestEntries,
    pathSegments,
    parsedSearch.state.requestedExportName,
  );
  const resolvedExportName =
    parsedSearch.state.requestedExportName ??
    manifestEntry?.exportName ??
    exportName;
  const resolvedComponent =
    resolvedExportName && moduleNamespace
      ? moduleNamespace[resolvedExportName]
      : null;

  if (moduleError) {
    return (
      <InternalUiPage
        embed={parsedSearch.state.embed}
        heading={`${moduleConfig.label} UI`}
        subheading={`Module load failed for \`${moduleName}\`.`}
      >
        <InlineMessage tone="error">{moduleError}</InlineMessage>
      </InternalUiPage>
    );
  }

  if (!moduleNamespace) {
    return (
      <InternalUiPage
        embed={parsedSearch.state.embed}
        heading={`${moduleConfig.label} UI`}
        subheading={`Loading compiled UI bundle for \`${moduleName}\`.`}
      >
        <InlineMessage>Loading UI bundle…</InlineMessage>
      </InternalUiPage>
    );
  }

  if (parsedSearch.error) {
    return (
      <InternalUiPage
        embed={parsedSearch.state.embed}
        heading={`${moduleConfig.label} UI`}
        subheading={`Query parsing failed for \`${moduleName}\`.`}
      >
        <InlineMessage tone="error">{parsedSearch.error}</InlineMessage>
      </InternalUiPage>
    );
  }

  if (pathSegments.length === 0 || !resolvedExportName) {
    return (
      <InternalUiPage
        embed={parsedSearch.state.embed}
        heading={`${moduleConfig.label} UI`}
        subheading={`Available presentational exports from \`${moduleName}\`.`}
      >
        <ExportList entries={manifestEntries} moduleName={moduleName} />
      </InternalUiPage>
    );
  }

  if (!manifestEntry) {
    return (
      <InternalUiPage
        embed={parsedSearch.state.embed}
        heading={`${moduleConfig.label} UI / ${resolvedExportName}`}
        subheading={`No readiness strategy is registered for \`${pathSegments.join("/")}\`.`}
      >
        <div style={{ display: "grid", gap: "1rem" }}>
          <InlineMessage tone="error">
            Internal UI export `{resolvedExportName}` must be added to the manifest with an
            explicit ready strategy before it can render in docs previews.
          </InlineMessage>
          <ExportList entries={manifestEntries} moduleName={moduleName} />
        </div>
      </InternalUiPage>
    );
  }

  if (!resolvedComponent) {
    return (
      <InternalUiPage
        embed={parsedSearch.state.embed}
        heading={`${moduleConfig.label} UI`}
        subheading={`No compiled export named \`${resolvedExportName}\` was found for \`${pathSegments.join("/")}\`.`}
      >
        <div style={{ display: "grid", gap: "1rem" }}>
          <InlineMessage tone="error">
            Unknown UI export `{resolvedExportName}`.
          </InlineMessage>
          <ExportList entries={manifestEntries} moduleName={moduleName} />
        </div>
      </InternalUiPage>
    );
  }

  return (
    <InternalUiPage
      embed={parsedSearch.state.embed}
      heading={`${moduleConfig.label} UI / ${resolvedExportName}`}
      subheading={`${INTERNAL_UI_PREFIX}/${moduleName}/${pathSegments.join("/")}`}
    >
      <CenterInternalUiPreview
        component={resolvedComponent}
        parsedSearch={parsedSearch}
        readyStrategy={manifestEntry.readyStrategy}
        resetKey={`${moduleName}:${pathSegments.join("/")}:${resetKey}`}
      />
    </InternalUiPage>
  );
}

function UnsupportedModuleScreen({
  embed,
  moduleName,
}: {
  embed: boolean;
  moduleName: string;
}) {
  const supportedModules = Object.entries(uiModuleRegistry);

  return (
    <InternalUiPage
      embed={embed}
      heading="Unsupported UI Module"
      subheading={`No internal UI host is registered for \`${moduleName || "(empty)"}\`.`}
    >
      <div style={{ display: "grid", gap: "1rem" }}>
        <InlineMessage tone="error">
          Supported modules: {supportedModules.map(([key]) => key).join(", ")}.
        </InlineMessage>
        <div
          style={{
            display: "grid",
            gap: "0.6rem",
            gridTemplateColumns: "repeat(auto-fit, minmax(14rem, 1fr))",
          }}
        >
          {supportedModules.map(([key, config]) => (
            <a
              key={key}
              href={`${INTERNAL_UI_PREFIX}/${encodeURIComponent(key)}`}
              style={{
                border: "1px solid var(--workspace-border-strong)",
                borderRadius: "0.9rem",
                background: "rgba(15, 15, 17, 0.82)",
                color: "var(--workspace-text)",
                display: "grid",
                gap: "0.25rem",
                padding: "0.9rem 1rem",
                textDecoration: "none",
              }}
            >
              <strong>{config.label}</strong>
              <span style={{ color: "var(--workspace-text-subtle)", fontSize: "0.76rem" }}>
                {INTERNAL_UI_PREFIX}/{key}
              </span>
            </a>
          ))}
        </div>
      </div>
    </InternalUiPage>
  );
}

export function CenterInternalUiRoute({
  pathname,
  search,
}: CenterInternalUiRouteProps) {
  const parsedPath = useMemo(
    () => parseCenterInternalUiPathname(pathname),
    [pathname],
  );
  const parsedSearch = useMemo(() => parseSearchState(search), [search]);

  if (!parsedPath) {
    return (
      <InternalUiPage
        embed={parsedSearch.state.embed}
        heading="Internal UI Host"
        subheading="The requested pathname does not match the internal UI route contract."
      >
        <InlineMessage tone="error">Invalid internal UI route.</InlineMessage>
      </InternalUiPage>
    );
  }

  const previewSignal =
    parsedPath.pathSegments.length > 0 ? (
      <InternalUiPendingSignal resetKey={`${pathname}:${search}`} />
    ) : null;
  const moduleConfig = uiModuleRegistry[parsedPath.moduleName as keyof typeof uiModuleRegistry];
  if (!moduleConfig) {
    return (
      <>
        {previewSignal}
        <UnsupportedModuleScreen
          embed={parsedSearch.state.embed}
          moduleName={parsedPath.moduleName}
        />
      </>
    );
  }

  return (
    <>
      {previewSignal}
      <CenterInternalUiModuleScreen
        moduleConfig={moduleConfig}
        moduleName={parsedPath.moduleName}
        pathSegments={parsedPath.pathSegments}
        exportName={parsedPath.exportName}
        parsedSearch={parsedSearch}
        resetKey={search}
      />
    </>
  );
}
