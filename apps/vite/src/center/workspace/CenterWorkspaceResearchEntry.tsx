import { CenterWorkspaceDashboard } from "./CenterWorkspaceDashboard.js";

const shellStyle = {
  flex: 1,
  minHeight: 0,
  width: "100%",
  display: "flex",
  flexDirection: "column" as const,
  alignItems: "center",
  justifyContent: "flex-start",
  padding: "clamp(0.5rem, 2vw, 1rem)",
  boxSizing: "border-box" as const,
  overflowY: "auto" as const,
  gap: "0.85rem",
};

export function CenterWorkspaceResearchEntry({
  navigate,
}: {
  navigate?: (pathname: string, search?: string) => void;
}) {
  return (
    <div style={shellStyle}>
      <CenterWorkspaceDashboard onNavigateToWidget={navigate} />
    </div>
  );
}
