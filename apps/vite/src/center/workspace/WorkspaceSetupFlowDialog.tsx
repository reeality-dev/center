import type { CSSProperties } from "react";
import { FiX } from "react-icons/fi";

import {
  CENTER_PROMISE_TITLE,
  CenterPromiseOnboardingContent,
} from "./CenterPromiseOnboardingDialog.js";
import { WorkspaceButton } from "@/core/components/Button.js";
import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import {
  WorkspaceEncryptionSetupContent,
  type WorkspaceEncryptionGateState,
} from "./WorkspaceEncryptionSetupGate.js";
import { settingsDialogStyle } from "./workspaceChromeStyles.js";

export const WORKSPACE_SETUP_FLOW_MODAL_ID = "workspace.setupFlow";

const setupFlowOverlayStyle: CSSProperties = {
  background: "rgba(2, 6, 23, 0.46)",
  backdropFilter: "none",
};

const workspaceSetupDialogStyle: CSSProperties = {
  ...settingsDialogStyle(),
  width: "min(36rem, calc(100vw - 2rem))",
  maxWidth: "36rem",
  marginTop: 0,
  borderRadius: "1rem",
  border: "1px solid rgba(148, 163, 184, 0.18)",
  borderRight: "1px solid rgba(148, 163, 184, 0.18)",
  background: "rgba(7, 10, 16, 0.96)",
  boxShadow: "0 24px 64px rgba(0, 0, 0, 0.48)",
  padding: "1.1rem",
  position: "relative",
};

type WorkspaceSetupFlowDialogProps = {
  open: boolean;
  gate: WorkspaceEncryptionGateState | null;
  showPromise: boolean;
  onClose: () => void;
  onDismissPromise: () => void;
  onCompletePromise: () => void;
};

export function WorkspaceSetupFlowDialog({
  open,
  gate,
  showPromise,
  onClose,
  onDismissPromise,
  onCompletePromise,
}: WorkspaceSetupFlowDialogProps) {
  const showingEncryption = gate?.blocksPage === true;
  const showingPromise = !showingEncryption && showPromise;
  const closeLabel = showingEncryption ? "Close workspace setup" : `Close ${CENTER_PROMISE_TITLE}`;

  if (!open || (!showingEncryption && !showingPromise)) {
    return null;
  }

  return (
    <WorkspaceModalDialog
      open={open}
      onClose={showingEncryption ? onClose : onDismissPromise}
      ariaLabel={showingEncryption ? "Workspace setup" : CENTER_PROMISE_TITLE}
      panelStyle={workspaceSetupDialogStyle}
      overlayStyle={setupFlowOverlayStyle}
    >
      <div style={{ position: "relative" }}>
        <WorkspaceButton
          type="button"
          appearance="chrome"
          size="sm"
          aria-label={closeLabel}
          title={closeLabel}
          onClick={showingEncryption ? onClose : onDismissPromise}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            zIndex: 1,
          }}
        >
          <FiX size={16} aria-hidden />
        </WorkspaceButton>
        <div style={{ paddingTop: "0.35rem" }}>
          {showingEncryption && gate ? (
            <WorkspaceEncryptionSetupContent gate={gate} />
          ) : (
            <CenterPromiseOnboardingContent open={open} onComplete={onCompletePromise} />
          )}
        </div>
      </div>
    </WorkspaceModalDialog>
  );
}
