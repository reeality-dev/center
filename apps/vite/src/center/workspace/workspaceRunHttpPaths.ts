import { resolveOpenclawApiUrl } from "../../phase1WebEnv.js";

/** Browser-safe copies of the stable workspace run HTTP paths through the configured API origin. */
export const CENTER_WORKSPACE_RUNS_LIST_PATH = resolveOpenclawApiUrl("/api/center/workspace/runs");

export const CENTER_WORKSPACE_RUN_DETAIL_PATH_PREFIX = resolveOpenclawApiUrl(
  "/api/center/workspace/runs/",
);
