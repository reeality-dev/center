import type { ComponentProps } from "react";

import { WorkspaceSurfacePlaceholderStyle } from "@center/center/ui/feedback/empty/WorkspaceSurfacePlaceholderStyle";

export type WorkspaceSurfacePlaceholderProps = ComponentProps<
  typeof WorkspaceSurfacePlaceholderStyle
>;

export function WorkspaceSurfacePlaceholder(
  props: WorkspaceSurfacePlaceholderProps,
) {
  return <WorkspaceSurfacePlaceholderStyle {...props} />;
}
