import type { ComponentProps } from "react";

import { CenterStyledPaneStyle } from "@center/center/ui/core/brand/CenterStyledPaneStyle";

export type CenterStyledPaneVariant = ComponentProps<
  typeof CenterStyledPaneStyle
>["variant"];

export type CenterStyledPaneProps = ComponentProps<typeof CenterStyledPaneStyle>;

export function CenterStyledPane(props: CenterStyledPaneProps) {
  return <CenterStyledPaneStyle {...props} />;
}
