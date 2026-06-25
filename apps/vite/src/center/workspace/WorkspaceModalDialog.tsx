import type { ComponentProps } from "react";

import { WorkspaceModalDialogStyle } from "@center/center/ui/overlay/dialog/WorkspaceModalDialogStyle";

export type WorkspaceModalDialogProps = ComponentProps<
  typeof WorkspaceModalDialogStyle
>;

export function WorkspaceModalDialog(props: WorkspaceModalDialogProps) {
  return <WorkspaceModalDialogStyle {...props} />;
}
