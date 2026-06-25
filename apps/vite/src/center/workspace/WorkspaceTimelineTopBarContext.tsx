import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type WorkspaceTimelineTopBarContextValue = {
  topBarSlot: ReactNode | null;
  /** Renders in `WorkspaceLayout` `headerActions` (timeline route). */
  setTopBarSlot: (node: ReactNode | null) => void;
};

const WorkspaceTimelineTopBarContext =
  createContext<WorkspaceTimelineTopBarContextValue | null>(null);

export function WorkspaceTimelineTopBarProvider({ children }: { children: ReactNode }) {
  const [topBarSlot, setTopBarSlotState] = useState<ReactNode | null>(null);
  const setTopBarSlot = useCallback((node: ReactNode | null) => {
    setTopBarSlotState(node);
  }, []);
  const value = useMemo(() => ({ setTopBarSlot, topBarSlot }), [setTopBarSlot, topBarSlot]);
  return (
    <WorkspaceTimelineTopBarContext.Provider value={value}>{children}</WorkspaceTimelineTopBarContext.Provider>
  );
}

export function WorkspaceTimelineTopBarSlot() {
  const ctx = useContext(WorkspaceTimelineTopBarContext);
  return ctx?.topBarSlot ?? null;
}

export function useWorkspaceTimelineTopBar() {
  const ctx = useContext(WorkspaceTimelineTopBarContext);
  if (!ctx) {
    throw new Error("useWorkspaceTimelineTopBar must be used within WorkspaceTimelineTopBarProvider");
  }
  return ctx;
}
