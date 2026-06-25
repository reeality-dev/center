import type {
  CenterUIContextStyleValue,
  CenterUIFormFieldStyles as CenterUIFormFieldStylesStyle,
  CenterUIPane as CenterUIPaneStyle,
  CenterUIPaneAccentColors as CenterUIPaneAccentColorsStyle,
} from "@center/center/ui/core/brand/CenterUIContextStyle";
import type { WorkspaceButtonAppearance } from "@center/center/ui/inputs/buttons/WorkspaceButtonStyle";

export {
  CenterUIContextStyle as CenterUIContext,
  centerUIPaneAccentColorsForVariant,
  centerUIPaneForStyledPaneVariant,
  centerUIStyledPaneVariantForPane,
  useCenterUIContextStyle as useCenterUIContext,
  useCenterUIFormFieldStylesStyle as useCenterUIFormFieldStyles,
  useCenterUIFormFieldVariantStyle as useCenterUIFormFieldVariant,
  useCenterUIPaneAccentColorsStyle as useCenterUIPaneAccentColors,
  useCenterUIPaneVariantStyle as useCenterUIPaneVariant,
} from "@center/center/ui/core/brand/CenterUIContextStyle";

export type CenterUIPane = CenterUIPaneStyle;
export type CenterUIContextValue = CenterUIContextStyleValue;
export type CenterUIPaneAccentColors = CenterUIPaneAccentColorsStyle;
export type CenterUIFormFieldStyles = CenterUIFormFieldStylesStyle;
export type CenterUIFormFieldVariant = CenterUIFormFieldStyles["variant"];

export function resolveContextualWorkspaceButtonAppearance(
  appearance: WorkspaceButtonAppearance,
  pane: CenterUIPane | undefined,
): WorkspaceButtonAppearance {
  if (pane !== "gold-pane") {
    return appearance;
  }
  switch (appearance) {
    case "primary":
      return "secondary";
    case "secondary":
      return "primary";
    case "primaryOutline":
      return "secondaryOutline";
    case "secondaryOutline":
      return "primaryOutline";
    default:
      return appearance;
  }
}
