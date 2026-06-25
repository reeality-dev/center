import { forwardRef } from "react";

import {
  WORKSPACE_FILE_BROWSER_TOOLBAR_BUTTON_CLASS,
  WORKSPACE_NAV_LINK_CLASS,
  WorkspaceButtonStyle,
  type WorkspaceButtonAppearance,
  type WorkspaceButtonSize,
  type WorkspaceButtonStyleProps,
} from "@center/center/ui/inputs/buttons/WorkspaceButtonStyle";

export {
  WORKSPACE_FILE_BROWSER_TOOLBAR_BUTTON_CLASS,
  WORKSPACE_NAV_LINK_CLASS,
};

export type { WorkspaceButtonAppearance, WorkspaceButtonSize };

export type WorkspaceButtonProps = Omit<WorkspaceButtonStyleProps, "pane">;

export const WorkspaceButton = forwardRef<HTMLButtonElement, WorkspaceButtonProps>(
  function WorkspaceButton(props, ref) {
    return <WorkspaceButtonStyle ref={ref} {...props} />;
  },
);
