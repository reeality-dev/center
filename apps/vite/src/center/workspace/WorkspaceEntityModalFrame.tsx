import type { CSSProperties, ReactNode } from "react";
import { FiChevronLeft, FiMinus } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import { type UseModalResult } from "./WorkspaceModalState.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import { WorkspaceColumnHeader, WorkspaceColumnView } from "./WorkspaceUiPrimitives.js";

export function WorkspaceEntityModalFrame({
  modal,
  title,
  leading,
  actions,
  ariaLabel,
  hideTitle = false,
  panelStyle,
  columnStyle,
  bodyStyle,
  children,
}: {
  modal: Pick<UseModalResult, "isOpen" | "close" | "canGoBack" | "back" | "minimize">;
  title: ReactNode;
  leading?: ReactNode;
  actions?: ReactNode;
  ariaLabel?: string;
  hideTitle?: boolean;
  panelStyle?: CSSProperties;
  columnStyle?: CSSProperties;
  bodyStyle?: CSSProperties;
  children: ReactNode;
}) {
  const modalActions =
    modal.canGoBack || actions || modal.minimize ? (
      <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
        {modal.canGoBack ? (
          <WorkspaceButton
            type="button"
            appearance="chrome"
            size="sm"
            onClick={modal.back}
            aria-label="Back to previous modal"
            title="Back"
          >
            <FiChevronLeft size={14} aria-hidden />
          </WorkspaceButton>
        ) : null}
        {modal.minimize ? (
          <WorkspaceButton
            type="button"
            appearance="chrome"
            size="sm"
            onClick={modal.minimize}
            aria-label="Minimize modal stack"
            title="Minimize"
          >
            <FiMinus size={14} aria-hidden />
          </WorkspaceButton>
        ) : null}
        {actions}
      </div>
    ) : null;

  return (
    <WorkspaceModalDialog
      open={modal.isOpen}
      onClose={modal.close}
      ariaLabel={ariaLabel ?? (typeof title === "string" ? title : "Entity")}
      panelStyle={{
        width: "min(92vw, 44rem)",
        maxWidth: "44rem",
        height: "min(48rem, calc(100vh - 2rem))",
        padding: 0,
        background: "transparent",
        border: "none",
        borderRadius: "1.25rem",
        boxShadow: "none",
        display: "flex",
        overflow: "hidden",
        ...panelStyle,
      }}
    >
      <WorkspaceColumnView
        style={{
          width: "100%",
          height: "100%",
          ...columnStyle,
        }}
      >
        <WorkspaceColumnHeader
          title={hideTitle ? null : title}
          leading={hideTitle ? undefined : leading}
          actions={modalActions}
        />
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            ...bodyStyle,
          }}
        >
          {children}
        </div>
      </WorkspaceColumnView>
    </WorkspaceModalDialog>
  );
}
