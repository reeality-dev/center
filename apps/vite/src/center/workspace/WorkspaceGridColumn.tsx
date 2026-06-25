import type { ComponentProps } from "react";

import {
  WORKSPACE_GRID_COLUMN_RAIL_SNAP_TRIGGER_PX,
  WORKSPACE_GRID_COLUMN_RAIL_WIDTH_PX,
  WorkspaceGridColumnStyle,
} from "@center/center/ui/layout/split/WorkspaceGridColumnStyle";

import { DevComponent } from "./DevComponent.js";

export {
  WORKSPACE_GRID_COLUMN_RAIL_SNAP_TRIGGER_PX,
  WORKSPACE_GRID_COLUMN_RAIL_WIDTH_PX,
};

export type WorkspaceGridColumnProps = ComponentProps<
  typeof WorkspaceGridColumnStyle
>;

export function WorkspaceGridColumn(props: WorkspaceGridColumnProps) {
  return (
    <DevComponent name="WorkspaceGridColumn">
      <WorkspaceGridColumnStyle {...props} />
    </DevComponent>
  );
}
