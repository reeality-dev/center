import type { ComponentProps } from "react";

import {
  WORKSPACE_UI_PLACEMENTS,
  WorkspaceDefaultUiControlsStyle,
  WorkspaceUiProviderStyle,
  type WorkspaceUiContextStyleValue,
  type WorkspaceUiNumberSetting,
  type WorkspaceUiPlacementPath,
  useWorkspaceUiContextStyle,
  useWorkspaceUiThumbnailSizeStyle,
  workspaceThumbnailGridMinColumnWidthStyle,
} from "@center/center/ui/core/settings/WorkspaceUiContextStyle";

import { DevComponent } from "./DevComponent.js";

export { WORKSPACE_UI_PLACEMENTS };

export type { WorkspaceUiNumberSetting, WorkspaceUiPlacementPath };

export type WorkspaceUiContextValue = WorkspaceUiContextStyleValue;

export const workspaceThumbnailGridMinColumnWidth =
  workspaceThumbnailGridMinColumnWidthStyle;

export const WorkspaceUiProvider = WorkspaceUiProviderStyle;

export const useWorkspaceUiContext = useWorkspaceUiContextStyle;

export const useWorkspaceUiThumbnailSize = useWorkspaceUiThumbnailSizeStyle;

export type WorkspaceDefaultUiControlsProps = ComponentProps<
  typeof WorkspaceDefaultUiControlsStyle
>;

export function WorkspaceDefaultUiControls({
  className,
  ...props
}: WorkspaceDefaultUiControlsProps) {
  const context = useWorkspaceUiContext();
  const controls = (
    <WorkspaceDefaultUiControlsStyle
      {...props}
      className={[
        className,
        context?.appearance === "canvas" ? "nodrag nopan" : undefined,
      ]
        .filter(Boolean)
        .join(" ")}
    />
  );

  if (!context?.thumbnailSize) {
    return null;
  }
  if (context.appearance === "canvas") {
    return controls;
  }
  return (
    <DevComponent name="WorkspaceDefaultUiControls" layout="shrink">
      {controls}
    </DevComponent>
  );
}
