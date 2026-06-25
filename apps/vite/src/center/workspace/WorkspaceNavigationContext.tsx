import { createContext, useContext, type ReactNode } from "react";

type WorkspaceNavigate = (pathname: string, search?: string) => void;
type WorkspaceOpenSplitPage = (pathname: string, title?: string) => void;

const WorkspaceNavigationContext = createContext<WorkspaceNavigate | null>(null);
const WorkspaceOpenSplitPageContext = createContext<WorkspaceOpenSplitPage | null>(null);

export function WorkspaceNavigationProvider({
  navigate,
  openSplitPage,
  children,
}: {
  navigate: WorkspaceNavigate;
  openSplitPage?: WorkspaceOpenSplitPage | undefined;
  children: ReactNode;
}) {
  return (
    <WorkspaceNavigationContext.Provider value={navigate}>
      <WorkspaceOpenSplitPageContext.Provider value={openSplitPage ?? null}>
        {children}
      </WorkspaceOpenSplitPageContext.Provider>
    </WorkspaceNavigationContext.Provider>
  );
}

export function useOptionalWorkspaceNavigate(): WorkspaceNavigate | null {
  return useContext(WorkspaceNavigationContext);
}

export function useOptionalWorkspaceOpenSplitPage(): WorkspaceOpenSplitPage | null {
  return useContext(WorkspaceOpenSplitPageContext);
}
