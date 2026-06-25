import { Component, type ErrorInfo, type ReactNode } from "react";

import { showWorkspaceErrorToast } from "./workspaceErrorToast.js";

export type WorkspaceChromeErrorBoundaryProps = {
  surfaceTitle: string;
  onBackToWorkspace: () => void;
  fallbackKind?: "surface" | "page";
  children: ReactNode;
};

type WorkspaceChromeErrorBoundaryState = {
  errorName: string | null;
  errorMessage: string | null;
  errorStack: string | null;
  componentStack: string | null;
};

function buildWorkspaceRenderErrorState(error: unknown): WorkspaceChromeErrorBoundaryState {
  if (error instanceof Error) {
    const trimmedMessage = error.message.trim();
    const trimmedName = error.name.trim();
    const trimmedStack = error.stack?.trim() ?? "";
    return {
      errorName: trimmedName !== "" ? trimmedName : "Error",
      errorMessage: trimmedMessage !== "" ? trimmedMessage : "Unexpected workspace render failure.",
      errorStack: trimmedStack !== "" ? trimmedStack : null,
      componentStack: null,
    };
  }

  if (typeof error === "string") {
    const trimmedMessage = error.trim();
    return {
      errorName: "Error",
      errorMessage: trimmedMessage !== "" ? trimmedMessage : "Unexpected workspace render failure.",
      errorStack: null,
      componentStack: null,
    };
  }

  return {
    errorName: "Error",
    errorMessage: "Unexpected workspace render failure.",
    errorStack: null,
    componentStack: null,
  };
}

export class WorkspaceChromeErrorBoundary extends Component<
  WorkspaceChromeErrorBoundaryProps,
  WorkspaceChromeErrorBoundaryState
> {
  state: WorkspaceChromeErrorBoundaryState = {
    errorName: null,
    errorMessage: null,
    errorStack: null,
    componentStack: null,
  };

  static getDerivedStateFromError(error: unknown): WorkspaceChromeErrorBoundaryState {
    return buildWorkspaceRenderErrorState(error);
  }

  componentDidCatch(error: unknown, errorInfo: ErrorInfo) {
    const componentStack = errorInfo.componentStack.trim();
    console.error("[CenterWorkspaceShell] workspace surface render failure", {
      surfaceTitle: this.props.surfaceTitle,
      error,
      componentStack,
    });
    if (componentStack !== "") {
      this.setState((prev) =>
        prev.componentStack === componentStack
          ? null
          : {
              componentStack,
            },
      );
    }
    const errorState = buildWorkspaceRenderErrorState(error);
    showWorkspaceErrorToast(
      errorState.errorName != null && errorState.errorName !== ""
        ? `${errorState.errorName}: ${errorState.errorMessage}`
        : errorState.errorMessage ?? "Unexpected workspace render failure.",
      "workspace.render",
    );
  }

  render() {
    if (this.state.errorMessage != null) {
      const isPageFallback = this.props.fallbackKind === "page";
      return (
        <div
          style={{
            display: "flex",
            flex: "1 1 0%",
            minHeight: 0,
            minWidth: 0,
            alignItems: "center",
            justifyContent: "center",
            padding: isPageFallback ? "1.5rem" : "1rem",
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              display: "grid",
              gap: "0.75rem",
              width: "min(100%, 42rem)",
              padding: "1.1rem 1.15rem",
              borderRadius: "1rem",
              border: "1px solid var(--workspace-border, rgba(148, 163, 184, 0.22))",
              background: "var(--workspace-panel, rgba(15, 15, 17, 0.96))",
              color: "var(--workspace-text, #e2e8f0)",
              boxShadow:
                "0 20px 44px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.04)",
            }}
          >
            <div style={{ display: "grid", gap: "0.35rem" }}>
              <strong style={{ fontSize: "0.95rem", lineHeight: 1.35 }}>
                Could not render {this.props.surfaceTitle}
              </strong>
              <span
                style={{
                  color: "var(--workspace-text-soft, #cbd5e1)",
                  fontSize: "0.84rem",
                  lineHeight: 1.5,
                }}
              >
                {this.state.errorName != null && this.state.errorName !== ""
                  ? `${this.state.errorName}: ${this.state.errorMessage}`
                  : this.state.errorMessage}
              </span>
            </div>
            <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={this.props.onBackToWorkspace}
                style={{
                  border: "1px solid var(--workspace-border-strong, rgba(148, 163, 184, 0.35))",
                  borderRadius: "999px",
                  padding: "0.5rem 0.9rem",
                  background: "var(--workspace-surface-strong, rgba(22, 24, 29, 0.96))",
                  color: "var(--workspace-text, #e2e8f0)",
                  cursor: "pointer",
                  font: "inherit",
                }}
              >
                Back to workspace
              </button>
            </div>
            {this.state.componentStack != null || this.state.errorStack != null ? (
              <details>
                <summary
                  style={{
                    cursor: "pointer",
                    color: "var(--workspace-text-muted, #94a3b8)",
                    fontSize: "0.78rem",
                  }}
                >
                  Error details
                </summary>
                <pre
                  style={{
                    margin: "0.65rem 0 0",
                    padding: "0.85rem",
                    borderRadius: "0.8rem",
                    overflowX: "auto",
                    background: "rgba(0, 0, 0, 0.24)",
                    color: "var(--workspace-text-soft, #cbd5e1)",
                    fontSize: "0.74rem",
                    lineHeight: 1.45,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {[this.state.errorStack, this.state.componentStack].filter(Boolean).join("\n\n")}
                </pre>
              </details>
            ) : null}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
