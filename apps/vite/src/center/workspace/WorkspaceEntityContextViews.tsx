import { Fragment, type ReactNode } from "react";

import { normalizeWorkspaceEntityType } from "./WorkspaceEntityBoundary.js";
import { WorkspaceColumnContextRows } from "./WorkspaceUiPrimitives.js";

export type WorkspaceEntityContextView<TContext extends object> = {
  id: string;
  entityTypes: readonly string[];
  order?: number;
  render: (context: TContext & { entityType: string }) => ReactNode | null | false;
};

export type WorkspaceEntityContextRowsProps<TContext extends object> = {
  entityType: string;
  context: TContext;
  views: readonly WorkspaceEntityContextView<TContext>[];
};

function supportsEntityType(
  entityTypes: readonly string[],
  entityType: string,
): boolean {
  return entityTypes.some((viewEntityType) => {
    if (viewEntityType === "*") {
      return true;
    }
    return normalizeWorkspaceEntityType(viewEntityType) === entityType;
  });
}

export function resolveWorkspaceEntityContextViews<TContext extends object>({
  entityType,
  views,
}: {
  entityType: string;
  views: readonly WorkspaceEntityContextView<TContext>[];
}): WorkspaceEntityContextView<TContext>[] {
  const normalizedEntityType = normalizeWorkspaceEntityType(entityType);
  return [...views]
    .filter((view) => supportsEntityType(view.entityTypes, normalizedEntityType))
    .sort((left, right) => (left.order ?? 0) - (right.order ?? 0));
}

export function WorkspaceEntityContextRows<TContext extends object>({
  entityType,
  context,
  views,
}: WorkspaceEntityContextRowsProps<TContext>) {
  const normalizedEntityType = normalizeWorkspaceEntityType(entityType);
  const rows = resolveWorkspaceEntityContextViews({ entityType: normalizedEntityType, views })
    .map((view) => ({
      id: view.id,
      node: view.render({ ...context, entityType: normalizedEntityType }),
    }))
    .filter((row): row is { id: string; node: ReactNode } => Boolean(row.node));

  if (rows.length === 0) {
    return null;
  }

  return (
    <WorkspaceColumnContextRows>
      {rows.map((row) => <Fragment key={row.id}>{row.node}</Fragment>)}
    </WorkspaceColumnContextRows>
  );
}
