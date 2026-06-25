import type { ComponentProps } from "react";

import { WorkspaceSliderStyle } from "@center/center/ui/inputs/slider/WorkspaceSliderStyle";

import { DevComponent } from "./DevComponent.js";

export type WorkspaceSliderProps = ComponentProps<typeof WorkspaceSliderStyle> & {
  devFrame?: boolean;
};

export function WorkspaceSlider({
  devFrame = true,
  ...props
}: WorkspaceSliderProps) {
  const slider = <WorkspaceSliderStyle {...props} />;
  if (!devFrame) {
    return slider;
  }
  return (
    <DevComponent name="WorkspaceSlider" layout="shrink">
      {slider}
    </DevComponent>
  );
}
