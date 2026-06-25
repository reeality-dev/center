import { useMemo } from "react";
import { useActionQuery } from "@center/center";

export type WorkspaceEntityKey = {
  type: string;
  id: string | null | undefined;
  revision?: string | null;
};

export type WorkspaceEntityRecord<T = unknown> = {
  type: string;
  id: string;
  revision?: string;
  content: T;
};

export type WorkspaceEntityGetResponse<T = unknown> = {
  entity?: WorkspaceEntityRecord<T>;
};

export type WorkspaceEntitiesGetResponse<T = unknown> = {
  entities?: WorkspaceEntityRecord<T>[];
};

function normalizeEntityKey(key: WorkspaceEntityKey | null | undefined) {
  const type = key?.type.trim() ?? "";
  const id = key?.id?.trim() ?? "";
  const revision = key?.revision?.trim() ?? "";
  if (!type || !id) {
    return null;
  }
  return {
    type,
    id,
    ...(revision ? { revision } : {}),
  };
}

export function useEntity<T = unknown>(key: WorkspaceEntityKey | null | undefined) {
  const entity = useMemo(() => normalizeEntityKey(key), [key?.id, key?.revision, key?.type]);
  const queryOpts = useMemo(
    () => ({
      entity: entity ?? { type: "__disabled__", id: "__disabled__" },
    }),
    [entity],
  );
  return useActionQuery<
    "center.workspace.entities.get",
    { entity: NonNullable<ReturnType<typeof normalizeEntityKey>> },
    WorkspaceEntityGetResponse<T>
  >(
    "center.workspace.entities.get",
    queryOpts,
    {
      enabled: entity != null,
    },
  );
}

export function useEntities<T = unknown>(keys: readonly WorkspaceEntityKey[]) {
  const entitiesSignature = JSON.stringify(
    keys.map((key) => normalizeEntityKey(key)),
  );
  const entities = useMemo(
    () => JSON.parse(entitiesSignature).filter((key: unknown) => key != null),
    [entitiesSignature],
  ) as NonNullable<ReturnType<typeof normalizeEntityKey>>[];
  const queryOpts = useMemo(() => ({ entities }), [entities]);
  return useActionQuery<
    "center.workspace.entities.getMany",
    { entities: NonNullable<ReturnType<typeof normalizeEntityKey>>[] },
    WorkspaceEntitiesGetResponse<T>
  >(
    "center.workspace.entities.getMany",
    queryOpts,
    {
      enabled: entities.length > 0,
    },
  );
}
