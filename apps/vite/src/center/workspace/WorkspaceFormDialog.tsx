import { type CSSProperties, type FormEvent, type ReactNode, type RefObject } from "react";

import { WorkspaceButton, type WorkspaceButtonAppearance } from "@/core/components/Button.js";

import { WORKSPACE_PORTAL_THEME } from "./workspaceChromeStyles.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";

const defaultPanelStyle: CSSProperties = {
  maxWidth: "32rem",
  background: WORKSPACE_PORTAL_THEME.panelBg,
  border: `1px solid ${WORKSPACE_PORTAL_THEME.borderStrong}`,
  borderRadius: "0.7rem",
  color: WORKSPACE_PORTAL_THEME.text,
  boxShadow: "0 28px 80px rgba(0, 0, 0, 0.45)",
  gap: "0.9rem",
};

const defaultFormStyle: CSSProperties = {
  display: "grid",
  gap: "0.9rem",
};

type WorkspaceFormDialogProps = {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  submitLabel?: ReactNode;
  submitAppearance?: WorkspaceButtonAppearance;
  submitDisabled?: boolean;
  cancelLabel?: ReactNode;
  hideCancelAction?: boolean;
  hideDefaultActions?: boolean;
  footerStart?: ReactNode;
  footerEnd?: ReactNode;
  panelStyle?: CSSProperties;
  formStyle?: CSSProperties;
  overlayStyle?: CSSProperties;
  defaultFocusRef?: RefObject<HTMLElement | null>;
  headerEnd?: ReactNode;
};

export function WorkspaceFormDialog({
  open,
  onClose,
  title,
  description,
  children,
  onSubmit,
  submitLabel = "Save",
  submitAppearance = "primary",
  submitDisabled = false,
  cancelLabel = "Cancel",
  hideCancelAction = false,
  hideDefaultActions = false,
  footerStart,
  footerEnd,
  panelStyle,
  formStyle,
  overlayStyle,
  defaultFocusRef,
  headerEnd,
}: WorkspaceFormDialogProps) {
  return (
    <WorkspaceModalDialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      panelStyle={{ ...defaultPanelStyle, ...panelStyle }}
      overlayStyle={overlayStyle}
      defaultFocusRef={defaultFocusRef}
      headerEnd={headerEnd}
    >
      <form onSubmit={onSubmit} style={{ ...defaultFormStyle, ...formStyle }}>
        {children}
        {!hideDefaultActions || footerStart || footerEnd ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.75rem",
              width: "100%",
            }}
          >
            <div style={{ minWidth: 0 }}>{footerStart}</div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.65rem" }}>
              {!hideDefaultActions ? (
                <>
                  {!hideCancelAction ? (
                    <WorkspaceButton type="button" appearance="secondaryOutline" onClick={onClose}>
                      {cancelLabel}
                    </WorkspaceButton>
                  ) : null}
                  <WorkspaceButton
                    type="submit"
                    appearance={submitAppearance}
                    disabled={submitDisabled}
                  >
                    {submitLabel}
                  </WorkspaceButton>
                </>
              ) : null}
              {footerEnd}
            </div>
          </div>
        ) : null}
      </form>
    </WorkspaceModalDialog>
  );
}
