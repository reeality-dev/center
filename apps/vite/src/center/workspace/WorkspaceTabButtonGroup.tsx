import type { ReactElement } from "react";

import {
  WorkspaceIconTabButtonGroupStyle,
  WorkspaceTabButtonGroupStyle,
  type WorkspaceIconTabButtonGroupStyleProps,
  type WorkspaceIconTabButtonItem,
  type WorkspaceTabButtonGroupStyleProps,
  type WorkspaceTabButtonItem,
} from "@center/center/ui/inputs/buttons/WorkspaceTabButtonGroupStyle";

import { DevComponent } from "./DevComponent.js";

export type { WorkspaceIconTabButtonItem, WorkspaceTabButtonItem };

export type WorkspaceTabButtonGroupProps = Omit<
  WorkspaceTabButtonGroupStyleProps,
  "pane"
>;

export type WorkspaceIconTabButtonGroupProps =
  WorkspaceIconTabButtonGroupStyleProps;

export function WorkspaceTabButtonGroup(
  props: WorkspaceTabButtonGroupProps,
): ReactElement | null {
  return (
    <DevComponent name="WorkspaceTabButtonGroup" layout="shrink">
      <WorkspaceTabButtonGroupStyle {...props} />
    </DevComponent>
  );
}

export function WorkspaceIconTabButtonGroup(
  props: WorkspaceIconTabButtonGroupProps,
): ReactElement | null {
  return (
    <DevComponent name="WorkspaceIconTabButtonGroup" layout="shrink">
      <WorkspaceIconTabButtonGroupStyle {...props} />
    </DevComponent>
  );
}
