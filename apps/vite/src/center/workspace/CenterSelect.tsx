import type { ComponentProps } from "react";

import {
  CenterSelectStyle,
  type CenterSelectOption,
  type CenterSelectSize,
} from "@center/center/ui/inputs/select/CenterSelectStyle";

export type { CenterSelectOption, CenterSelectSize };

export type CenterSelectProps = ComponentProps<typeof CenterSelectStyle>;

export function CenterSelect(props: CenterSelectProps) {
  return <CenterSelectStyle {...props} />;
}
