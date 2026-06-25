/** Visual gap between adjacent split columns (master/detail and attached collapsed rails). */
export const WORKSPACE_COLUMN_SPLIT_GAP = "0.65rem";

/**
 * Shared horizontal insets for workspace chrome and page edges — matches split column gap so outer
 * margins align with the space between master/detail columns.
 */
export const WORKSPACE_X_INSET = WORKSPACE_COLUMN_SPLIT_GAP;
export const WORKSPACE_X_INSET_CSS_VAR = "--workspace-x-inset";
export const WORKSPACE_X_INSET_CSS_VALUE = `var(${WORKSPACE_X_INSET_CSS_VAR})`;

/** Same px as `WORKSPACE_X_INSET` — use for padding inside list/detail/inspector column panels. */
export const WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VAR = "--workspace-column-content-x-inset";
export const WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE = `var(${WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VAR})`;

/**
 * Vertical gap / block padding between stacked **column content sections** (e.g. inspector handoff
 * rail, bordered strips, split body blocks). Does not replace `WorkspaceColumnHeader` / list chrome /
 * `DocumentInspectorColumnSection` title row spacing — use only for section-to-section rhythm.
 */
export const WORKSPACE_COLUMN_CONTENT_Y_GAP = "0.5rem";
export const WORKSPACE_COLUMN_CONTENT_Y_GAP_CSS_VAR = "--workspace-column-content-y-gap";
export const WORKSPACE_COLUMN_CONTENT_Y_GAP_CSS_VALUE = `var(${WORKSPACE_COLUMN_CONTENT_Y_GAP_CSS_VAR})`;
export const WORKSPACE_COLUMN_SPLIT_GAP_CSS_VAR = "--workspace-column-split-gap";
export const WORKSPACE_COLUMN_SPLIT_GAP_CSS_VALUE = `var(${WORKSPACE_COLUMN_SPLIT_GAP_CSS_VAR})`;

/**
 * Vertical gap between stacked sections in the inspector collaboration handoff pane
 * (scope tabs, prompt, WHO roster, Start chat).
 */
export const WORKSPACE_INSPECTOR_HANDOFF_SECTION_Y_GAP = "1.25rem";
export const WORKSPACE_INSPECTOR_HANDOFF_SECTION_Y_GAP_CSS_VAR =
  "--workspace-inspector-handoff-section-y-gap";
export const WORKSPACE_INSPECTOR_HANDOFF_SECTION_Y_GAP_CSS_VALUE = `var(${WORKSPACE_INSPECTOR_HANDOFF_SECTION_Y_GAP_CSS_VAR})`;

/** Shared max width for agent/human chat transcript + composer so both stay centered and aligned. */
export const WORKSPACE_AGENT_CHAT_CONTENT_MAX_WIDTH_PX = 900;
