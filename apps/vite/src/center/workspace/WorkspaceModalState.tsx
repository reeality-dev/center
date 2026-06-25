import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { FiX } from "react-icons/fi";

const WORKSPACE_MODAL_SEARCH_PARAM = "modal";
const WORKSPACE_MODAL_STACK_SEARCH_PARAM = "modalStack";
const WORKSPACE_MODAL_INDEX_SEARCH_PARAM = "modalIndex";
const WORKSPACE_MODAL_MINIMIZED_SEARCH_PARAM = "modalMinimized";
const EMPTY_MODAL_PARAM_KEYS: readonly string[] = [];

type WorkspaceModalParams = Record<string, string | number | boolean | null | undefined>;

type WorkspaceModalRenderer = () => ReactNode;

type WorkspaceModalStackEntry = {
  id: string;
  params: Record<string, string>;
};

type WorkspaceModalContextValue = {
  activeModalId: string | null;
  activeRenderer?: WorkspaceModalRenderer;
  activeStackEntry: WorkspaceModalStackEntry | null;
  activeModalIndex: number;
  modalStack: WorkspaceModalStackEntry[];
  isModalStackMinimized: boolean;
  searchParams: URLSearchParams;
  openModal: (id: string, params?: WorkspaceModalParams, clearParamKeys?: readonly string[]) => void;
  replaceModal: (id: string, params?: WorkspaceModalParams, clearParamKeys?: readonly string[]) => void;
  closeModal: (id?: string, clearParamKeys?: readonly string[]) => void;
  closeModalStack: () => void;
  backModal: () => void;
  selectModalIndex: (index: number) => void;
  minimizeModalStack: () => void;
  restoreModalStack: () => void;
  registerModalRenderer: (id: string, renderer: WorkspaceModalRenderer) => () => void;
  notifyRendererUpdated: () => void;
  subscribeRendererUpdates: (listener: () => void) => () => void;
};

type UseModalOptions = {
  clearParamKeys?: readonly string[];
};

export type UseModalResult = {
  isOpen: boolean;
  isActive: boolean;
  canGoBack: boolean;
  open: (params?: WorkspaceModalParams) => void;
  replace: (params?: WorkspaceModalParams) => void;
  close: () => void;
  back: () => void;
  minimize: () => void;
  restore: () => void;
  getParam: (key: string) => string | null;
};

const WorkspaceModalContext = createContext<WorkspaceModalContextValue | null>(null);

function normalizeSearch(search: string): string {
  if (!search) {
    return "";
  }
  return search.startsWith("?") ? search : `?${search}`;
}

function searchStringFromParams(params: URLSearchParams): string {
  const next = params.toString();
  return next ? `?${next}` : "";
}

function writeModalParams(params: URLSearchParams, nextParams?: WorkspaceModalParams) {
  if (!nextParams) {
    return;
  }
  for (const [key, value] of Object.entries(nextParams)) {
    if (value == null || value === "") {
      params.delete(key);
      continue;
    }
    params.set(key, String(value));
  }
}

function normalizeModalParams(nextParams?: WorkspaceModalParams): Record<string, string> {
  const normalized: Record<string, string> = {};
  if (!nextParams) {
    return normalized;
  }
  for (const [key, value] of Object.entries(nextParams)) {
    if (value == null || value === "") {
      continue;
    }
    normalized[key] = String(value);
  }
  return normalized;
}

function parseWorkspaceModalStack(searchParams: URLSearchParams): WorkspaceModalStackEntry[] {
  const encodedStack = searchParams.get(WORKSPACE_MODAL_STACK_SEARCH_PARAM);
  if (encodedStack) {
    try {
      const parsed = JSON.parse(encodedStack) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .map((entry): WorkspaceModalStackEntry | null => {
            if (!entry || typeof entry !== "object") {
              return null;
            }
            const record = entry as Record<string, unknown>;
            const id = typeof record.id === "string" ? record.id.trim() : "";
            if (!id) {
              return null;
            }
            const rawParams =
              record.params && typeof record.params === "object" && !Array.isArray(record.params)
                ? (record.params as Record<string, unknown>)
                : {};
            const params: Record<string, string> = {};
            for (const [key, value] of Object.entries(rawParams)) {
              if (typeof value === "string" && value.trim()) {
                params[key] = value;
              }
            }
            return { id, params };
          })
          .filter((entry): entry is WorkspaceModalStackEntry => entry != null);
      }
    } catch {
      // Fall through to the legacy single-modal URL shape.
    }
  }

  const legacyId = searchParams.get(WORKSPACE_MODAL_SEARCH_PARAM)?.trim();
  if (!legacyId) {
    return [];
  }
  return [{ id: legacyId, params: {} }];
}

function parseWorkspaceModalIndex(searchParams: URLSearchParams, stackLength: number): number {
  if (stackLength <= 0) {
    return -1;
  }
  const rawIndex = Number.parseInt(searchParams.get(WORKSPACE_MODAL_INDEX_SEARCH_PARAM) ?? "", 10);
  if (!Number.isFinite(rawIndex)) {
    return stackLength - 1;
  }
  return Math.min(Math.max(rawIndex, 0), stackLength - 1);
}

function writeWorkspaceModalStack(
  searchParams: URLSearchParams,
  stack: WorkspaceModalStackEntry[],
  options: {
    activeIndex?: number;
    minimized?: boolean;
    clearParamKeys?: readonly string[];
  } = {},
) {
  const keysToClear = new Set(options.clearParamKeys ?? []);
  for (const entry of parseWorkspaceModalStack(searchParams)) {
    for (const key of Object.keys(entry.params)) {
      keysToClear.add(key);
    }
  }
  for (const entry of stack) {
    for (const key of Object.keys(entry.params)) {
      keysToClear.add(key);
    }
  }
  for (const key of keysToClear) {
    searchParams.delete(key);
  }

  searchParams.delete(WORKSPACE_MODAL_SEARCH_PARAM);
  searchParams.delete(WORKSPACE_MODAL_STACK_SEARCH_PARAM);
  searchParams.delete(WORKSPACE_MODAL_INDEX_SEARCH_PARAM);
  searchParams.delete(WORKSPACE_MODAL_MINIMIZED_SEARCH_PARAM);

  const activeIndex =
    stack.length > 0
      ? Math.min(Math.max(options.activeIndex ?? stack.length - 1, 0), stack.length - 1)
      : -1;
  const activeEntry = activeIndex >= 0 ? stack[activeIndex] ?? null : null;
  if (!activeEntry) {
    return;
  }

  searchParams.set(WORKSPACE_MODAL_SEARCH_PARAM, activeEntry.id);
  writeModalParams(searchParams, activeEntry.params);
  if (stack.length > 1) {
    searchParams.set(WORKSPACE_MODAL_STACK_SEARCH_PARAM, JSON.stringify(stack));
    searchParams.set(WORKSPACE_MODAL_INDEX_SEARCH_PARAM, String(activeIndex));
  }
  if (options.minimized) {
    searchParams.set(WORKSPACE_MODAL_MINIMIZED_SEARCH_PARAM, "1");
  }
}

function modalEntriesEqual(left: WorkspaceModalStackEntry, right: WorkspaceModalStackEntry): boolean {
  if (left.id !== right.id) {
    return false;
  }
  const leftKeys = Object.keys(left.params);
  const rightKeys = Object.keys(right.params);
  if (leftKeys.length !== rightKeys.length) {
    return false;
  }
  return leftKeys.every((key) => left.params[key] === right.params[key]);
}

export function WorkspaceModalProvider({
  pathname,
  search,
  navigate,
  children,
}: {
  pathname?: string;
  search?: string;
  navigate: (pathname: string, search?: string) => void;
  children: ReactNode;
}) {
  const resolvedPathname =
    pathname ?? (typeof window === "undefined" ? "/workspace" : window.location.pathname);
  const resolvedSearch =
    search ?? (typeof window === "undefined" ? "" : window.location.search);
  const searchParams = useMemo(() => new URLSearchParams(normalizeSearch(resolvedSearch)), [resolvedSearch]);
  const modalStack = useMemo(() => parseWorkspaceModalStack(searchParams), [searchParams]);
  const activeModalIndex = parseWorkspaceModalIndex(searchParams, modalStack.length);
  const activeStackEntry = activeModalIndex >= 0 ? modalStack[activeModalIndex] ?? null : null;
  const isModalStackMinimized =
    activeStackEntry != null && searchParams.get(WORKSPACE_MODAL_MINIMIZED_SEARCH_PARAM) === "1";
  const activeModalId = isModalStackMinimized ? null : activeStackEntry?.id ?? null;
  const [renderers, setRenderers] = useState<Record<string, WorkspaceModalRenderer>>({});
  const rendererUpdateListenersRef = useRef(new Set<() => void>());

  const navigateWithParams = useCallback(
    (params: URLSearchParams) => {
      navigate(resolvedPathname, searchStringFromParams(params));
    },
    [navigate, resolvedPathname],
  );

  const openModal = useCallback(
    (id: string, params?: WorkspaceModalParams, clearParamKeys?: readonly string[]) => {
      const nextParams = new URLSearchParams(normalizeSearch(resolvedSearch));
      const currentStack = parseWorkspaceModalStack(nextParams);
      const currentIndex = parseWorkspaceModalIndex(nextParams, currentStack.length);
      const nextEntry = { id, params: normalizeModalParams(params) };
      const activeEntry = currentIndex >= 0 ? currentStack[currentIndex] ?? null : null;
      const parentStack = currentIndex >= 0 ? currentStack.slice(0, currentIndex + 1) : currentStack;
      const nextStack =
        activeEntry && modalEntriesEqual(activeEntry, nextEntry)
          ? [...parentStack.slice(0, -1), nextEntry]
          : [...parentStack, nextEntry];
      writeWorkspaceModalStack(nextParams, nextStack, {
        activeIndex: nextStack.length - 1,
        clearParamKeys,
      });
      navigateWithParams(nextParams);
    },
    [navigateWithParams, resolvedSearch],
  );

  const replaceModal = useCallback(
    (id: string, params?: WorkspaceModalParams, clearParamKeys?: readonly string[]) => {
      const nextParams = new URLSearchParams(normalizeSearch(resolvedSearch));
      const currentStack = parseWorkspaceModalStack(nextParams);
      const currentIndex = parseWorkspaceModalIndex(nextParams, currentStack.length);
      const nextEntry = { id, params: normalizeModalParams(params) };
      const nextStack =
        currentIndex >= 0 && currentStack[currentIndex]?.id === id
          ? currentStack.map((entry, index) => (index === currentIndex ? nextEntry : entry))
          : [...currentStack.slice(0, Math.max(0, currentIndex + 1)), nextEntry];
      writeWorkspaceModalStack(nextParams, nextStack, {
        activeIndex: nextStack.length > 0 && currentIndex >= 0 ? currentIndex : nextStack.length - 1,
        clearParamKeys,
      });
      navigateWithParams(nextParams);
    },
    [navigateWithParams, resolvedSearch],
  );

  const closeModal = useCallback(
    (id?: string, clearParamKeys?: readonly string[]) => {
      const nextParams = new URLSearchParams(normalizeSearch(resolvedSearch));
      const currentStack = parseWorkspaceModalStack(nextParams);
      const currentIndex = parseWorkspaceModalIndex(nextParams, currentStack.length);
      const currentEntry = currentIndex >= 0 ? currentStack[currentIndex] ?? null : null;
      if (id && currentEntry?.id !== id) {
        return;
      }
      const nextStack = currentStack.slice(0, Math.max(0, currentIndex));
      writeWorkspaceModalStack(nextParams, nextStack, {
        activeIndex: nextStack.length - 1,
        clearParamKeys,
      });
      navigateWithParams(nextParams);
    },
    [navigateWithParams, resolvedSearch],
  );

  const closeModalStack = useCallback(() => {
    const nextParams = new URLSearchParams(normalizeSearch(resolvedSearch));
    writeWorkspaceModalStack(nextParams, []);
    navigateWithParams(nextParams);
  }, [navigateWithParams, resolvedSearch]);

  const backModal = useCallback(() => {
    const nextParams = new URLSearchParams(normalizeSearch(resolvedSearch));
    const currentStack = parseWorkspaceModalStack(nextParams);
    const currentIndex = parseWorkspaceModalIndex(nextParams, currentStack.length);
    if (currentIndex <= 0) {
      return;
    }
    writeWorkspaceModalStack(nextParams, currentStack, { activeIndex: currentIndex - 1 });
    navigateWithParams(nextParams);
  }, [navigateWithParams, resolvedSearch]);

  const selectModalIndex = useCallback((index: number) => {
    const nextParams = new URLSearchParams(normalizeSearch(resolvedSearch));
    const currentStack = parseWorkspaceModalStack(nextParams);
    if (currentStack.length === 0) {
      return;
    }
    writeWorkspaceModalStack(nextParams, currentStack, { activeIndex: index });
    navigateWithParams(nextParams);
  }, [navigateWithParams, resolvedSearch]);

  const minimizeModalStack = useCallback(() => {
    const nextParams = new URLSearchParams(normalizeSearch(resolvedSearch));
    const currentStack = parseWorkspaceModalStack(nextParams);
    const currentIndex = parseWorkspaceModalIndex(nextParams, currentStack.length);
    if (currentStack.length === 0) {
      return;
    }
    writeWorkspaceModalStack(nextParams, currentStack, {
      activeIndex: currentIndex,
      minimized: true,
    });
    navigateWithParams(nextParams);
  }, [navigateWithParams, resolvedSearch]);

  const restoreModalStack = useCallback(() => {
    const nextParams = new URLSearchParams(normalizeSearch(resolvedSearch));
    const currentStack = parseWorkspaceModalStack(nextParams);
    const currentIndex = parseWorkspaceModalIndex(nextParams, currentStack.length);
    if (currentStack.length === 0) {
      return;
    }
    writeWorkspaceModalStack(nextParams, currentStack, { activeIndex: currentIndex });
    navigateWithParams(nextParams);
  }, [navigateWithParams, resolvedSearch]);

  const registerModalRenderer = useCallback((id: string, renderer: WorkspaceModalRenderer) => {
    setRenderers((current) => ({ ...current, [id]: renderer }));
    return () => {
      setRenderers((current) => {
        if (current[id] !== renderer) {
          return current;
        }
        const rest = { ...current };
        delete rest[id];
        return rest;
      });
    };
  }, []);
  const notifyRendererUpdated = useCallback(() => {
    for (const listener of rendererUpdateListenersRef.current) {
      listener();
    }
  }, []);
  const subscribeRendererUpdates = useCallback((listener: () => void) => {
    rendererUpdateListenersRef.current.add(listener);
    return () => {
      rendererUpdateListenersRef.current.delete(listener);
    };
  }, []);

  const activeRenderer = activeModalId ? renderers[activeModalId] : undefined;

  const value = useMemo<WorkspaceModalContextValue>(
    () => ({
      activeModalId,
      activeRenderer,
      activeStackEntry,
      activeModalIndex,
      modalStack,
      isModalStackMinimized,
      searchParams,
      openModal,
      replaceModal,
      closeModal,
      closeModalStack,
      backModal,
      selectModalIndex,
      minimizeModalStack,
      restoreModalStack,
      registerModalRenderer,
      notifyRendererUpdated,
      subscribeRendererUpdates,
    }),
    [
      activeModalId,
      activeRenderer,
      activeModalIndex,
      activeStackEntry,
      backModal,
      closeModal,
      closeModalStack,
      isModalStackMinimized,
      minimizeModalStack,
      modalStack,
      notifyRendererUpdated,
      openModal,
      replaceModal,
      registerModalRenderer,
      restoreModalStack,
      selectModalIndex,
      searchParams,
      subscribeRendererUpdates,
    ],
  );

  return (
    <WorkspaceModalContext.Provider value={value}>
      {children}
    </WorkspaceModalContext.Provider>
  );
}

function useWorkspaceModalContext(): WorkspaceModalContextValue {
  const context = useContext(WorkspaceModalContext);
  if (!context) {
    throw new Error("useModal must be used inside WorkspaceModalProvider.");
  }
  return context;
}

function useOptionalWorkspaceModalContext(): WorkspaceModalContextValue | null {
  return useContext(WorkspaceModalContext);
}

export function useWorkspaceActiveModalId(): string | null {
  const { activeModalId } = useWorkspaceModalContext();
  return activeModalId;
}

export function WorkspaceModalOutlet() {
  const {
    activeRenderer,
    activeStackEntry,
    activeModalIndex,
    isModalStackMinimized,
    modalStack,
    closeModalStack,
    selectModalIndex,
    subscribeRendererUpdates,
  } = useWorkspaceModalContext();
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);
  const [, setRendererRevision] = useState(0);

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }
    setPortalRoot(document.body);
  }, []);
  useEffect(
    () => subscribeRendererUpdates(() => setRendererRevision((current) => current + 1)),
    [subscribeRendererUpdates],
  );

  const activeModal = activeRenderer && !isModalStackMinimized ? activeRenderer() : null;
  const hasActiveModal =
    activeModal !== null && activeModal !== undefined && activeModal !== false;
  const showStackStrip =
    activeStackEntry != null &&
    (modalStack.length > 1 || isModalStackMinimized) &&
    (hasActiveModal || isModalStackMinimized);
  const stackStrip = showStackStrip ? (
    <div
      aria-label="Modal stack"
      style={{
        position: "fixed",
        left: "50%",
        bottom: "0.85rem",
        zIndex: 10030,
        display: "flex",
        maxWidth: "min(30rem, calc(100vw - 2rem))",
        transform: "translateX(-50%)",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.4rem",
          maxWidth: "100%",
          padding: "0.4rem",
          border: "1px solid rgba(148, 163, 184, 0.24)",
          borderRadius: "0.75rem",
          background: "rgba(10, 10, 11, 0.76)",
          boxShadow: "0 16px 40px rgba(0, 0, 0, 0.42)",
          backdropFilter: "blur(14px) saturate(1.12)",
          pointerEvents: "auto",
          overflowX: "auto",
        }}
      >
        {modalStack.map((entry, index) => {
          const active = index === activeModalIndex;
          const beforeActive = index < activeModalIndex;
          return (
            <button
              key={`${entry.id}:${index}`}
              type="button"
              onClick={() => selectModalIndex(index)}
              aria-current={active ? "page" : undefined}
              aria-label={`${active ? "Current modal" : beforeActive ? "Previous modal" : "Next modal"} ${index + 1}`}
              title={entry.id}
              style={{
                display: "grid",
                gridTemplateRows: "0.42rem minmax(0, 1fr)",
                gap: "0.32rem",
                width: active ? "3.6rem" : "2.8rem",
                height: active ? "2.45rem" : "2rem",
                minWidth: active ? "3.6rem" : "2.8rem",
                padding: "0.34rem",
                border: active
                  ? "1px solid rgba(34, 211, 238, 0.82)"
                  : "1px solid rgba(148, 163, 184, 0.24)",
                borderRadius: "0.55rem",
                background: active
                  ? "linear-gradient(180deg, rgba(22, 78, 99, 0.68), rgba(15, 23, 42, 0.9))"
                  : beforeActive
                    ? "linear-gradient(180deg, rgba(51, 65, 85, 0.62), rgba(15, 23, 42, 0.82))"
                    : "linear-gradient(180deg, rgba(30, 41, 59, 0.54), rgba(10, 10, 11, 0.82))",
                boxShadow: active ? "0 0 0 2px rgba(34, 211, 238, 0.14)" : "none",
                color: "var(--workspace-text)",
                cursor: "pointer",
                opacity: isModalStackMinimized && !active ? 0.78 : 1,
                transition: "width 140ms ease, height 140ms ease, border-color 140ms ease, opacity 140ms ease",
              }}
            >
              <span
                aria-hidden
                style={{
                  width: active ? "72%" : "58%",
                  height: "0.26rem",
                  borderRadius: "999px",
                  background: active ? "var(--workspace-accent-cyan)" : "rgba(148, 163, 184, 0.52)",
                }}
              />
              <span
                aria-hidden
                style={{
                  display: "grid",
                  gridTemplateRows: "1fr 1fr",
                  gap: "0.18rem",
                  minWidth: 0,
                }}
              >
                <span
                  style={{
                    width: "100%",
                    height: "0.28rem",
                    borderRadius: "999px",
                    background: "rgba(226, 232, 240, 0.34)",
                  }}
                />
                <span
                  style={{
                    width: index % 2 === 0 ? "70%" : "46%",
                    height: "0.28rem",
                    borderRadius: "999px",
                    background: "rgba(148, 163, 184, 0.28)",
                  }}
                />
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={closeModalStack}
          aria-label="Close modal stack"
          title="Close"
          style={{
            display: "inline-flex",
            width: "2rem",
            height: "2rem",
            minWidth: "2rem",
            alignItems: "center",
            justifyContent: "center",
            border: "1px solid rgba(148, 163, 184, 0.24)",
            borderRadius: "0.55rem",
            background: "linear-gradient(180deg, rgba(30, 41, 59, 0.54), rgba(10, 10, 11, 0.82))",
            color: "rgba(226, 232, 240, 0.78)",
            cursor: "pointer",
          }}
        >
          <FiX size={14} aria-hidden />
        </button>
      </div>
    </div>
  ) : null;
  const outlet = (
    <>
      {activeModal}
      {stackStrip}
    </>
  );
  return portalRoot && (activeModal || stackStrip) ? createPortal(outlet, portalRoot) : outlet;
}

export function useModal(id: string, options: UseModalOptions = {}): UseModalResult {
  const {
    activeModalId,
    activeStackEntry,
    backModal,
    isModalStackMinimized,
    modalStack,
    minimizeModalStack,
    openModal,
    replaceModal,
    closeModal,
    restoreModalStack,
    searchParams,
  } = useWorkspaceModalContext();
  const clearParamKeys = options.clearParamKeys ?? EMPTY_MODAL_PARAM_KEYS;
  const isActive = activeStackEntry?.id === id;
  const isOpen = activeModalId === id && !isModalStackMinimized;
  const canGoBack = isActive && modalStack.length > 1;

  const open = useCallback(
    (params?: WorkspaceModalParams) => openModal(id, params, clearParamKeys),
    [clearParamKeys, id, openModal],
  );

  const replace = useCallback(
    (params?: WorkspaceModalParams) => replaceModal(id, params, clearParamKeys),
    [clearParamKeys, id, replaceModal],
  );

  const close = useCallback(
    () => closeModal(id, clearParamKeys),
    [clearParamKeys, closeModal, id],
  );

  const getParam = useCallback(
    (key: string) => {
      if (activeStackEntry?.id === id && activeStackEntry.params[key] != null) {
        return activeStackEntry.params[key]!;
      }
      const stackEntry = [...modalStack].reverse().find((entry) => entry.id === id);
      if (stackEntry?.params[key] != null) {
        return stackEntry.params[key]!;
      }
      return searchParams.get(key);
    },
    [activeStackEntry, id, modalStack, searchParams],
  );

  return {
    isOpen,
    isActive,
    canGoBack,
    open,
    replace,
    close,
    back: backModal,
    minimize: minimizeModalStack,
    restore: restoreModalStack,
    getParam,
  };
}

export function useOptionalModal(id: string, options: UseModalOptions = {}): UseModalResult | null {
  const context = useOptionalWorkspaceModalContext();
  const clearParamKeys = options.clearParamKeys ?? EMPTY_MODAL_PARAM_KEYS;
  const isActive = context?.activeStackEntry?.id === id;
  const isOpen = context?.activeModalId === id && !context.isModalStackMinimized;
  const canGoBack = Boolean(isActive && context && context.modalStack.length > 1);

  const open = useCallback(
    (params?: WorkspaceModalParams) => {
      context?.openModal(id, params, clearParamKeys);
    },
    [clearParamKeys, context, id],
  );

  const replace = useCallback(
    (params?: WorkspaceModalParams) => {
      context?.replaceModal(id, params, clearParamKeys);
    },
    [clearParamKeys, context, id],
  );

  const close = useCallback(
    () => {
      context?.closeModal(id, clearParamKeys);
    },
    [clearParamKeys, context, id],
  );

  const getParam = useCallback(
    (key: string) => {
      if (!context) {
        return null;
      }
      if (context.activeStackEntry?.id === id && context.activeStackEntry.params[key] != null) {
        return context.activeStackEntry.params[key]!;
      }
      const stackEntry = [...context.modalStack].reverse().find((entry) => entry.id === id);
      if (stackEntry?.params[key] != null) {
        return stackEntry.params[key]!;
      }
      return context.searchParams.get(key);
    },
    [context, id],
  );

  if (!context) {
    return null;
  }

  return {
    isOpen,
    isActive,
    canGoBack,
    open,
    replace,
    close,
    back: context.backModal,
    minimize: context.minimizeModalStack,
    restore: context.restoreModalStack,
    getParam,
  };
}

export function useWorkspaceModalRenderer(id: string, renderer: WorkspaceModalRenderer) {
  const { notifyRendererUpdated, registerModalRenderer } = useWorkspaceModalContext();
  const rendererRef = useRef(renderer);
  useEffect(() => {
    rendererRef.current = renderer;
    notifyRendererUpdated();
  }, [notifyRendererUpdated, renderer]);
  const registeredRenderer = useCallback<WorkspaceModalRenderer>(
    () => rendererRef.current(),
    [],
  );
  useEffect(
    () => registerModalRenderer(id, registeredRenderer),
    [id, registerModalRenderer, registeredRenderer],
  );
}

export function useOptionalWorkspaceModalRenderer(id: string, renderer: WorkspaceModalRenderer): boolean {
  const context = useOptionalWorkspaceModalContext();
  const registerModalRenderer = context?.registerModalRenderer;
  const notifyRendererUpdated = context?.notifyRendererUpdated;
  const rendererRef = useRef(renderer);
  useEffect(() => {
    rendererRef.current = renderer;
    notifyRendererUpdated?.();
  }, [notifyRendererUpdated, renderer]);
  const registeredRenderer = useCallback<WorkspaceModalRenderer>(
    () => rendererRef.current(),
    [],
  );
  useEffect(
    () => {
      if (!registerModalRenderer) {
        return;
      }
      return registerModalRenderer(id, registeredRenderer);
    },
    [id, registerModalRenderer, registeredRenderer],
  );
  return context != null;
}
