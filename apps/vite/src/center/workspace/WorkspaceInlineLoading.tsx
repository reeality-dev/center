import type { ComponentProps } from "react";

import { WorkspaceInlineLoadingStyle } from "@center/center/ui/feedback/loading/WorkspaceInlineLoadingStyle";

export type WorkspaceInlineLoadingProps = ComponentProps<
  typeof WorkspaceInlineLoadingStyle
>;

export function WorkspaceInlineLoading(props: WorkspaceInlineLoadingProps) {
  return <WorkspaceInlineLoadingStyle {...props} />;
}
