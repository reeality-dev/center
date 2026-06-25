import { useMemo } from "react";
import { useActionQuery, useActions } from "@center/center";

import { buildWorkspaceChatsPath, buildWorkspaceImpersonatePath } from "./parseWorkspacePath.js";
import { useOptionalWorkspaceNavigate } from "./WorkspaceNavigationContext.js";
import { normalizeWorkspaceEntityType } from "./workspaceEntityRegistry.js";
import type {
  WorkspaceEntityActionMenuItem,
  WorkspaceEntityActionSubject,
  WorkspaceEntityReference,
} from "./WorkspaceEntityBoundary.js";

export type EntityActionDescriptor = {
  id: string;
  label: string;
  tone?: "default" | "danger";
  available: boolean;
  disabledReason?: string;
  action?: {
    action: string;
    opts: unknown;
  };
};

type EntityActionsListPayload = {
  actions?: EntityActionDescriptor[];
};

type ChatLaunchResult = {
  threadId?: string;
  sid?: string;
  wsPath?: string;
};

type UseEntityActionsOptions = {
  enabled?: boolean;
  onActionComplete?: (
    action: EntityActionDescriptor,
    subjects: readonly WorkspaceEntityActionSubject[],
  ) => void | Promise<void>;
  onActionError?: (error: unknown, action: EntityActionDescriptor) => void;
};

function normalizeEntityReference(entity: WorkspaceEntityReference): WorkspaceEntityReference {
  return {
    ...entity,
    entityType: normalizeWorkspaceEntityType(entity.entityType),
    entityId: entity.entityId.trim(),
    revisionId: entity.revisionId?.trim() || undefined,
  };
}

function normalizeSubjects(subjects: readonly WorkspaceEntityActionSubject[]): WorkspaceEntityActionSubject[] {
  return subjects
    .map((subject) => ({
      ...subject,
      entity: normalizeEntityReference(subject.entity),
    }))
    .filter((subject) => subject.entity.entityId !== "");
}

export function useEntityActions(
  subjects: readonly WorkspaceEntityActionSubject[],
  options: UseEntityActionsOptions = {},
): {
  actions: WorkspaceEntityActionMenuItem[];
  isLoading: boolean;
  isPending: boolean;
  error: Error | null;
  refetch: () => Promise<unknown>;
} {
  const workspaceActions = useActions();
  const navigate = useOptionalWorkspaceNavigate();
  const normalizedSubjects = useMemo(() => normalizeSubjects(subjects), [subjects]);
  const queryOpts = useMemo(
    () =>
      normalizedSubjects.length > 0
        ? {
            entities: normalizedSubjects.map((subject) => subject.entity),
          }
        : undefined,
    [normalizedSubjects],
  );
  const query = useActionQuery<
    "center.workspace.entityActions.list",
    { entities: WorkspaceEntityReference[] } | undefined,
    EntityActionsListPayload
  >("center.workspace.entityActions.list", queryOpts, {
    enabled: options.enabled !== false && queryOpts != null,
  });

  const actions = useMemo<WorkspaceEntityActionMenuItem[]>(
    () => {
      const backendActions = (query.data?.actions ?? [])
        .filter((action) => action.available)
        .map((action) => ({
          id: action.id,
          label: action.label,
          tone: action.tone,
          disabled: workspaceActions.isPending || action.action == null,
          onSelect: async () => {
            if (action.action == null) {
              return;
            }
            try {
              const result = (await workspaceActions.run(action.action)) as ChatLaunchResult | undefined;
              await options.onActionComplete?.(action, normalizedSubjects);
              const threadId = result?.threadId?.trim();
              if (action.action.action === "center.workspace.collaboration.launchChat" && threadId) {
                const params = new URLSearchParams();
                const sid = result?.sid?.trim();
                if (sid) {
                  params.set("assistantSid", sid);
                }
                const wsPath = result?.wsPath?.trim();
                if (wsPath) {
                  params.set("assistantWsPath", wsPath);
                }
                if (action.id === "start_virtual_friend_chat" && !sid) {
                  params.set("assistantAutoStart", "1");
                }
                navigate?.(buildWorkspaceChatsPath(threadId), params.toString() || "");
              }
            } catch (error) {
              if (options.onActionError) {
                options.onActionError(error, action);
                return;
              }
              window.alert(error instanceof Error ? error.message : String(error));
            }
          },
        }));
      const subject = normalizedSubjects.length === 1 ? normalizedSubjects[0] : null;
      const shouldOfferDevImpersonation =
        import.meta.env.DEV &&
        subject?.entity.entityType === "center.user" &&
        subject.entity.entityId.trim() !== "" &&
        !backendActions.some((action) => action.id === "impersonate_user");
      if (!shouldOfferDevImpersonation || !subject) {
        return backendActions;
      }
      return [
        ...backendActions,
        {
          id: "impersonate_user",
          label: "Impersonate",
          disabled: false,
          onSelect: () => {
            navigate?.(buildWorkspaceImpersonatePath(subject.entity.entityId));
          },
        },
      ];
    },
    [
      normalizedSubjects,
      options.onActionComplete,
      options.onActionError,
      query.data?.actions,
      navigate,
      workspaceActions,
    ],
  );

  return {
    actions,
    isLoading: query.isPending,
    isPending: workspaceActions.isPending,
    error: query.error instanceof Error ? query.error : null,
    refetch: query.refetch,
  };
}
