import { runAction } from "@center/center/action-client";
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

import { useCenterSession } from "./CenterSessionContext.js";
import { useWorkspaceProtectedAccessState } from "./workspaceProtectedAccess.js";
import { useSurfacedCtx } from "../useSurfacedCtx.js";

export type WorkspaceVisibleEntity = {
  entityType: string;
  entityId: string;
};

export type WorkspaceSelectionItem = {
  key: string;
  entityType: string;
  entityId: string;
  label?: string;
  path?: string;
  source?: string;
  text?: string;
  selectedAt?: string;
  meta?: Record<string, unknown>;
};

export type WorkspaceAssistantScreenColumn = {
  page: string;
  entityId?: string | null;
  title?: string;
};

export type WorkspaceAssistantScreenContext = {
  route: {
    kind: string;
    title?: string;
    pathname?: string;
    search?: string;
  };
  activeEntity?: WorkspaceVisibleEntity;
  layout?: {
    mode: "single" | "split";
    columns: WorkspaceAssistantScreenColumn[];
  };
};

export type WorkspaceAssistantContextSnapshot = WorkspaceAssistantScreenContext & {
  visibleEntities: WorkspaceVisibleEntity[];
  selectedEntities: WorkspaceSelectionItem[];
};

type WorkspaceAssistantContextValue = {
  visibleEntities: WorkspaceVisibleEntity[];
  selectedEntities: WorkspaceSelectionItem[];
  workspaceContext: WorkspaceAssistantContextSnapshot | null;
  registerVisibleEntities: (entries: WorkspaceVisibleEntity[]) => () => void;
  registerScreenContext: (context: WorkspaceAssistantScreenContext | null) => () => void;
  replaceSelectionSource: (source: string, entries: WorkspaceSelectionItem[]) => void;
  clearSelectionSource: (source: string) => void;
  removeSelectionEntities: (entities: WorkspaceVisibleEntity[]) => void;
  clearSelection: () => void;
};

const WorkspaceAssistantContext = createContext<WorkspaceAssistantContextValue | null>(null);

function normalizeVisibleEntities(entries: WorkspaceVisibleEntity[]): WorkspaceVisibleEntity[] {
  const deduped = new Map<string, WorkspaceVisibleEntity>();
  for (const entry of entries) {
    const entityType = entry.entityType.trim();
    const entityId = entry.entityId.trim();
    if (entityType === "" || entityId === "") {
      continue;
    }
    deduped.set(`${entityType}:${entityId}`, {
      entityType,
      entityId,
    });
  }
  return [...deduped.values()];
}

function normalizeSelectionItems(entries: WorkspaceSelectionItem[]): WorkspaceSelectionItem[] {
  const deduped = new Map<string, WorkspaceSelectionItem>();
  for (const entry of entries) {
    const entityType = entry.entityType.trim();
    const entityId = entry.entityId.trim();
    const key = entry.key.trim() || `${entityType}:${entityId}`;
    if (entityType === "" || entityId === "" || key === "") {
      continue;
    }
    deduped.set(key, {
      ...entry,
      key,
      entityType,
      entityId,
      label: entry.label?.trim() || undefined,
      path: entry.path?.trim() || undefined,
      source: entry.source?.trim() || undefined,
      text: entry.text?.trim() || undefined,
      selectedAt: entry.selectedAt ?? new Date().toISOString(),
    });
  }
  return [...deduped.values()].slice(0, 100);
}

export function WorkspaceAssistantProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { isAuthenticated, isAuthReady, workspace } = useCenterSession();
  const workspaceProtectedAccess = useWorkspaceProtectedAccessState({
    enabled: isAuthReady && isAuthenticated,
    workspaceId: workspace?.id,
  });
  const canUseProtectedSelection =
    isAuthReady &&
    isAuthenticated &&
    typeof workspace?.id === "string" &&
    workspace.id.trim() !== "" &&
    workspaceProtectedAccess.hasBackendGrant;
  const [registrations, setRegistrations] = useState<Record<string, WorkspaceVisibleEntity[]>>({});
  const [screenRegistrations, setScreenRegistrations] = useState<Record<string, WorkspaceAssistantScreenContext>>({});
  const [selectedEntities, setSelectedEntities] = useState<WorkspaceSelectionItem[]>([]);
  const hasLoadedSelectionRef = useRef(false);
  const selectionPersistTimerRef = useRef<number | null>(null);

  const registerVisibleEntities = useCallback((entries: WorkspaceVisibleEntity[]) => {
    const normalizedEntries = normalizeVisibleEntities(entries);
    const registrationId = crypto.randomUUID();
    setRegistrations((current) => ({
      ...current,
      [registrationId]: normalizedEntries,
    }));
    return () => {
      setRegistrations((current) => {
        const next = { ...current };
        delete next[registrationId];
        return next;
      });
    };
  }, []);

  const visibleEntities = useMemo(
    () => normalizeVisibleEntities(Object.values(registrations).flat()),
    [registrations],
  );

  const registerScreenContext = useCallback((context: WorkspaceAssistantScreenContext | null) => {
    const registrationId = crypto.randomUUID();
    if (context) {
      setScreenRegistrations((current) => ({
        ...current,
        [registrationId]: context,
      }));
    }
    return () => {
      setScreenRegistrations((current) => {
        const next = { ...current };
        delete next[registrationId];
        return next;
      });
    };
  }, []);

  const activeScreenContext = useMemo(() => {
    const entries = Object.values(screenRegistrations);
    return entries.at(-1) ?? null;
  }, [screenRegistrations]);

  const workspaceContext = useMemo<WorkspaceAssistantContextSnapshot | null>(() => {
    if (!activeScreenContext) {
      return null;
    }
    return {
      ...activeScreenContext,
      visibleEntities,
      selectedEntities,
    };
  }, [activeScreenContext, selectedEntities, visibleEntities]);

  const replaceSelectionSource = useCallback((source: string, entries: WorkspaceSelectionItem[]) => {
    const normalizedSource = source.trim();
    if (normalizedSource === "") {
      return;
    }
    const normalizedEntries = normalizeSelectionItems(
      entries.map((entry) => ({ ...entry, source: entry.source ?? normalizedSource })),
    );
    setSelectedEntities((current) =>
      normalizeSelectionItems([
        ...current.filter((entry) => entry.source !== normalizedSource),
        ...normalizedEntries,
      ]),
    );
  }, []);

  const clearSelectionSource = useCallback((source: string) => {
    const normalizedSource = source.trim();
    if (normalizedSource === "") {
      return;
    }
    setSelectedEntities((current) => current.filter((entry) => entry.source !== normalizedSource));
  }, []);

  const removeSelectionEntities = useCallback((entities: WorkspaceVisibleEntity[]) => {
    const normalizedEntities = normalizeVisibleEntities(entities);
    if (normalizedEntities.length === 0) {
      return;
    }
    const removedEntityKeys = new Set(
      normalizedEntities.map((entry) => `${entry.entityType}:${entry.entityId}`),
    );
    setSelectedEntities((current) =>
      current.filter((entry) => !removedEntityKeys.has(`${entry.entityType}:${entry.entityId}`)),
    );
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedEntities([]);
  }, []);

  useEffect(() => {
    if (!canUseProtectedSelection) {
      hasLoadedSelectionRef.current = false;
      setSelectedEntities([]);
      return;
    }
    let cancelled = false;
    hasLoadedSelectionRef.current = false;
    void runAction({
      action: "center.workspace.selection.get",
    } as never, { suppressErrorToast: true })
      .then((result) => {
        if (cancelled) return;
        const items = Array.isArray((result as { items?: unknown }).items)
          ? ((result as { items: WorkspaceSelectionItem[] }).items)
          : [];
        setSelectedEntities(normalizeSelectionItems(items));
        hasLoadedSelectionRef.current = true;
      })
      .catch(() => {
        if (!cancelled) {
          hasLoadedSelectionRef.current = true;
        }
      });
    return () => {
      cancelled = true;
    };
  }, [canUseProtectedSelection, workspace?.id]);

  useEffect(() => {
    if (!canUseProtectedSelection || !hasLoadedSelectionRef.current) {
      return;
    }
    if (selectionPersistTimerRef.current != null) {
      window.clearTimeout(selectionPersistTimerRef.current);
    }
    const items = normalizeSelectionItems(selectedEntities);
    selectionPersistTimerRef.current = window.setTimeout(() => {
      selectionPersistTimerRef.current = null;
      void runAction({
        action: "center.workspace.selection.put",
        opts: { items },
      } as never, { suppressErrorToast: true }).catch(() => {
        // Selection context is helpful for agents but should never interrupt workspace use.
      });
    }, 350);
    return () => {
      if (selectionPersistTimerRef.current != null) {
        window.clearTimeout(selectionPersistTimerRef.current);
        selectionPersistTimerRef.current = null;
      }
    };
  }, [canUseProtectedSelection, selectedEntities]);

  const surfacedSelection = useMemo(
    () => ({
      selectedEntities,
      visibleEntities,
      workspaceContext,
      read: () => selectedEntities,
      clear: clearSelection,
      replaceSource: replaceSelectionSource,
      removeEntities: removeSelectionEntities,
    }),
    [
      clearSelection,
      removeSelectionEntities,
      replaceSelectionSource,
      selectedEntities,
      visibleEntities,
      workspaceContext,
    ],
  );

  useSurfacedCtx("center.workspace.selection", surfacedSelection, {
    source: "WorkspaceAssistantProvider",
  });

  const value = useMemo<WorkspaceAssistantContextValue>(
    () => ({
      visibleEntities,
      selectedEntities,
      workspaceContext,
      registerVisibleEntities,
      registerScreenContext,
      replaceSelectionSource,
      clearSelectionSource,
      removeSelectionEntities,
      clearSelection,
    }),
    [
      clearSelection,
      clearSelectionSource,
      removeSelectionEntities,
      registerScreenContext,
      registerVisibleEntities,
      replaceSelectionSource,
      selectedEntities,
      visibleEntities,
      workspaceContext,
    ],
  );

  return (
    <WorkspaceAssistantContext.Provider value={value}>
      {children}
    </WorkspaceAssistantContext.Provider>
  );
}

export function useWorkspaceAssistantContext(): WorkspaceAssistantContextValue {
  const value = useContext(WorkspaceAssistantContext);
  if (value == null) {
    throw new Error("WorkspaceAssistantContext is missing.");
  }
  return value;
}

export function useOptionalWorkspaceAssistantContext(): WorkspaceAssistantContextValue | null {
  return useContext(WorkspaceAssistantContext);
}

export function useRegisterWorkspaceVisibleEntities(entries: WorkspaceVisibleEntity[]): void {
  const { registerVisibleEntities } = useWorkspaceAssistantContext();
  // Serialize by content so inline `entries={[...]}` at call sites does not change identity every render
  // and retrigger registration (which would setState in the provider and loop).
  const serializedEntries = useMemo(
    () => JSON.stringify(normalizeVisibleEntities(entries)),
    [entries],
  );
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    cleanupRef.current?.();
    const parsed = JSON.parse(serializedEntries) as WorkspaceVisibleEntity[];
    cleanupRef.current = registerVisibleEntities(normalizeVisibleEntities(parsed));
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, [registerVisibleEntities, serializedEntries]);
}

export function useRegisterWorkspaceAssistantScreenContext(context: WorkspaceAssistantScreenContext | null): void {
  const { registerScreenContext } = useWorkspaceAssistantContext();
  const serializedContext = useMemo(() => JSON.stringify(context), [context]);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    cleanupRef.current?.();
    const parsed = JSON.parse(serializedContext) as WorkspaceAssistantScreenContext | null;
    cleanupRef.current = registerScreenContext(parsed);
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, [registerScreenContext, serializedContext]);
}

export function WorkspaceVisibleEntitiesRegistrar({
  entries,
}: {
  entries: WorkspaceVisibleEntity[];
}) {
  useRegisterWorkspaceVisibleEntities(entries);
  return null;
}
