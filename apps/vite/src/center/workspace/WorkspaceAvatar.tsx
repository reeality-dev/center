import type { ComponentProps } from "react";

import { WorkspaceAvatarStyle } from "@center/center/ui/identity/avatar/WorkspaceAvatarStyle";

export type WorkspaceAvatarProps = ComponentProps<typeof WorkspaceAvatarStyle>;

export function WorkspaceAvatar(props: WorkspaceAvatarProps) {
  return <WorkspaceAvatarStyle {...props} />;
}
