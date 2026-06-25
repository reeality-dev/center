export type WorkspaceChromeMode = "default";

export function readWorkspaceChromeModeFromSearch(search: string): WorkspaceChromeMode {
  void search;
  return "default";
}

export function shouldUseMinimalWorkspaceChrome(mode: WorkspaceChromeMode): boolean {
  void mode;
  return false;
}

export function readPersistedWorkspaceChromeMode(): WorkspaceChromeMode | null {
  return null;
}
