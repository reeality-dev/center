import { ProcedureRoute } from "@center/nexus-go/procedure/ProcedureRoute";
import { resolveOpenclawApiUrl } from "../../phase1WebEnv.js";
import {
  replaceWebAppHistory,
  toWebAppPathname,
  toFreshSessionWebAppPathname,
} from "../webAppBasePath.js";

export function CenterInternalProcedureRoute({
  pathname,
  search,
}: {
  pathname: string;
  search: string;
}) {
  return (
    <ProcedureRoute
      pathname={pathname}
      search={search}
      adapter={{
        resolveApiUrl: resolveOpenclawApiUrl,
        canonicalizePathname: toFreshSessionWebAppPathname,
        replaceHistory: replaceWebAppHistory,
        toLinkHref: toWebAppPathname,
        internalProcedurePrefix: "/_internal/procedure",
      }}
    />
  );
}
