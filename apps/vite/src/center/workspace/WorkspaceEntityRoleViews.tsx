import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { WorkspaceModalDialog } from "./WorkspaceModalDialog.js";
import { useModal, useWorkspaceModalRenderer } from "./WorkspaceModalState.js";
import {
  normalizeWorkspaceEntityReference,
  normalizeWorkspaceEntityType,
  type WorkspaceEntityReference,
} from "./WorkspaceEntityBoundary.js";
import {
  buildWorkspaceEntityPath,
  workspaceEntityTypeLabel,
} from "./workspaceEntityRegistry.js";

export type WorkspaceEntityViewRole =
  | "card"
  | "content"
  | "settings"
  | "modal"
  | "decorations";

export type WorkspaceEntityRoleViewEntity = WorkspaceEntityReference & {
  isNew?: boolean;
};

export type WorkspaceEntityRoleViewRenderContext<TContext extends object = object> = TContext & {
  role: WorkspaceEntityViewRole;
  entity: WorkspaceEntityRoleViewEntity;
  title: string;
  path: string | null;
  close: () => void;
  navigate: (pathname: string, search?: string) => void;
};

export type WorkspaceEntityRoleViewRenderer<TContext extends object = object> = (
  context: WorkspaceEntityRoleViewRenderContext<TContext>,
) => ReactNode | null | false;

export type WorkspaceEntityRoleViewRegistration<TContext extends object = object> = {
  id: string;
  role: WorkspaceEntityViewRole;
  entityTypes: readonly string[];
  order?: number;
  render: WorkspaceEntityRoleViewRenderer<TContext>;
};

type WorkspaceEntityRoleViewContextValue = {
  registerRoleView: (registration: WorkspaceEntityRoleViewRegistration) => () => void;
  renderRoleView: <TContext extends object>(
    input: WorkspaceEntityRoleViewRenderInput<TContext>,
  ) => ReactNode | null;
  hasRoleView: (input: WorkspaceEntityRoleViewAvailabilityInput) => boolean;
  openRoleView: (input: WorkspaceEntityRoleViewOpenInput) => boolean;
};

type WorkspaceEntityRoleViewRenderInput<TContext extends object> = {
  role: WorkspaceEntityViewRole;
  entity: WorkspaceEntityRoleViewEntity;
  context?: TContext;
  close?: () => void;
};

type WorkspaceEntityRoleViewAvailabilityInput = {
  role: WorkspaceEntityViewRole;
  entityType: string;
};

export type WorkspaceEntityRoleViewOpenInput = {
  role: WorkspaceEntityViewRole;
  entityType: string;
  entityId: string;
  revisionId?: string;
};

const WORKSPACE_ENTITY_ROLE_VIEW_MODAL_ID = "workspace.entity.roleView" as const;
const WORKSPACE_ENTITY_ROLE_VIEW_MODAL_ROLE_PARAM = "entityViewRole" as const;
const WORKSPACE_ENTITY_ROLE_VIEW_MODAL_TYPE_PARAM = "entityViewType" as const;
const WORKSPACE_ENTITY_ROLE_VIEW_MODAL_ID_PARAM = "entityViewId" as const;
const WORKSPACE_ENTITY_ROLE_VIEW_MODAL_REVISION_PARAM = "entityViewRevisionId" as const;
const WORKSPACE_ENTITY_ROLE_VIEW_MODAL_PARAM_KEYS = [
  WORKSPACE_ENTITY_ROLE_VIEW_MODAL_ROLE_PARAM,
  WORKSPACE_ENTITY_ROLE_VIEW_MODAL_TYPE_PARAM,
  WORKSPACE_ENTITY_ROLE_VIEW_MODAL_ID_PARAM,
  WORKSPACE_ENTITY_ROLE_VIEW_MODAL_REVISION_PARAM,
] as const;

const WorkspaceEntityRoleViewContext =
  createContext<WorkspaceEntityRoleViewContextValue | null>(null);

function supportsEntityType(entityTypes: readonly string[], entityType: string): boolean {
  return entityTypes.some((candidate) => {
    if (candidate === "*") {
      return true;
    }
    return normalizeWorkspaceEntityType(candidate) === entityType;
  });
}

function normalizeRoleViewEntity(entity: WorkspaceEntityRoleViewEntity): WorkspaceEntityRoleViewEntity {
  const normalized = normalizeWorkspaceEntityReference(entity);
  return {
    ...normalized,
    isNew: entity.isNew ?? normalized.entityId === "",
  };
}

function entityRoleTitle(role: WorkspaceEntityViewRole, entityType: string): string {
  if (role === "settings") {
    return `${workspaceEntityTypeLabel(entityType)} settings`;
  }
  if (role === "content") {
    return workspaceEntityTypeLabel(entityType);
  }
  return workspaceEntityTypeLabel(entityType);
}

function WorkspaceEntityRoleViewModal({
  renderRoleView,
}: {
  renderRoleView: WorkspaceEntityRoleViewContextValue["renderRoleView"];
}) {
  const modal = useModal(WORKSPACE_ENTITY_ROLE_VIEW_MODAL_ID, {
    clearParamKeys: WORKSPACE_ENTITY_ROLE_VIEW_MODAL_PARAM_KEYS,
  });

  useWorkspaceModalRenderer(
    WORKSPACE_ENTITY_ROLE_VIEW_MODAL_ID,
    useCallback(() => {
      const role = modal.getParam(WORKSPACE_ENTITY_ROLE_VIEW_MODAL_ROLE_PARAM) as WorkspaceEntityViewRole | null;
      const entityType = normalizeWorkspaceEntityType(
        modal.getParam(WORKSPACE_ENTITY_ROLE_VIEW_MODAL_TYPE_PARAM) ?? "",
      );
      const entityId = modal.getParam(WORKSPACE_ENTITY_ROLE_VIEW_MODAL_ID_PARAM)?.trim() ?? "";
      if (!role || !entityType || !entityId) {
        return (
          <WorkspaceModalDialog
            open={modal.isOpen}
            onClose={modal.close}
            title="Entity view"
            ariaLabel="Entity view"
          >
            <p style={{ margin: 0, color: "var(--workspace-text-muted)", fontSize: "0.78rem" }}>
              No entity view is available.
            </p>
          </WorkspaceModalDialog>
        );
      }
      const entity = normalizeRoleViewEntity({
        entityType,
        entityId,
        revisionId: modal.getParam(WORKSPACE_ENTITY_ROLE_VIEW_MODAL_REVISION_PARAM)?.trim() || undefined,
      });
      const title = entityRoleTitle(role, entity.entityType);
      const body = renderRoleView({
        role,
        entity,
        close: modal.close,
      });
      return (
        <WorkspaceModalDialog
          open={modal.isOpen}
          onClose={modal.close}
          title={title}
          ariaLabel={title}
          panelStyle={{
            width: "min(100vw - 2rem, 30rem)",
            maxWidth: "30rem",
            height: "min(100vh - 4rem, 34rem)",
            padding: 0,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {body ?? (
            <p style={{ margin: 0, padding: "0.75rem", color: "var(--workspace-text-muted)", fontSize: "0.78rem" }}>
              No {role} view is registered for this entity.
            </p>
          )}
        </WorkspaceModalDialog>
      );
    }, [modal, renderRoleView]),
  );

  return null;
}

export function WorkspaceEntityRoleViewProvider({
  navigate,
  children,
}: {
  navigate: (pathname: string, search?: string) => void;
  children: ReactNode;
}) {
  const modal = useModal(WORKSPACE_ENTITY_ROLE_VIEW_MODAL_ID, {
    clearParamKeys: WORKSPACE_ENTITY_ROLE_VIEW_MODAL_PARAM_KEYS,
  });
  const [registrations, setRegistrations] = useState<WorkspaceEntityRoleViewRegistration[]>([]);

  const registerRoleView = useCallback((registration: WorkspaceEntityRoleViewRegistration) => {
    setRegistrations((current) => [
      registration,
      ...current.filter((entry) => entry.id !== registration.id),
    ]);
    return () => {
      setRegistrations((current) => current.filter((entry) => entry.id !== registration.id));
    };
  }, []);

  const hasRoleView = useCallback(
    ({ role, entityType }: WorkspaceEntityRoleViewAvailabilityInput) => {
      const normalizedEntityType = normalizeWorkspaceEntityType(entityType);
      return registrations.some(
        (registration) =>
          registration.role === role &&
          supportsEntityType(registration.entityTypes, normalizedEntityType),
      );
    },
    [registrations],
  );

  const renderRoleView = useCallback(
    <TContext extends object>({
      role,
      entity,
      context,
      close = () => {},
    }: WorkspaceEntityRoleViewRenderInput<TContext>) => {
      const normalizedEntity = normalizeRoleViewEntity(entity);
      const path = buildWorkspaceEntityPath(normalizedEntity);
      const title = entityRoleTitle(role, normalizedEntity.entityType);
      const renderContext = {
        ...(context ?? {}),
        role,
        entity: normalizedEntity,
        title,
        path,
        close,
        navigate,
      } as WorkspaceEntityRoleViewRenderContext<TContext>;
      for (const registration of [...registrations].sort((left, right) => (left.order ?? 0) - (right.order ?? 0))) {
        if (registration.role !== role) {
          continue;
        }
        if (!supportsEntityType(registration.entityTypes, normalizedEntity.entityType)) {
          continue;
        }
        const rendered = registration.render(renderContext);
        if (rendered) {
          return rendered;
        }
      }
      return null;
    },
    [navigate, registrations],
  );

  const openRoleView = useCallback(
    (input: WorkspaceEntityRoleViewOpenInput): boolean => {
      const entityType = normalizeWorkspaceEntityType(input.entityType);
      const entityId = input.entityId.trim();
      if (!entityType || !entityId || !hasRoleView({ role: input.role, entityType })) {
        return false;
      }
      modal.open({
        [WORKSPACE_ENTITY_ROLE_VIEW_MODAL_ROLE_PARAM]: input.role,
        [WORKSPACE_ENTITY_ROLE_VIEW_MODAL_TYPE_PARAM]: entityType,
        [WORKSPACE_ENTITY_ROLE_VIEW_MODAL_ID_PARAM]: entityId,
        [WORKSPACE_ENTITY_ROLE_VIEW_MODAL_REVISION_PARAM]: input.revisionId,
      });
      return true;
    },
    [hasRoleView, modal],
  );

  const value = useMemo<WorkspaceEntityRoleViewContextValue>(
    () => ({
      registerRoleView,
      renderRoleView,
      hasRoleView,
      openRoleView,
    }),
    [hasRoleView, openRoleView, registerRoleView, renderRoleView],
  );

  return (
    <WorkspaceEntityRoleViewContext.Provider value={value}>
      {children}
      <WorkspaceEntityRoleViewModal renderRoleView={renderRoleView} />
    </WorkspaceEntityRoleViewContext.Provider>
  );
}

export function WorkspaceEntityRoleView<TContext extends object>({
  role,
  entity,
  context,
  fallback = null,
}: {
  role: WorkspaceEntityViewRole;
  entity: WorkspaceEntityRoleViewEntity;
  context?: TContext;
  fallback?: ReactNode;
}) {
  const registry = useContext(WorkspaceEntityRoleViewContext);
  return (
    <>
      {registry?.renderRoleView({ role, entity, context }) ?? fallback}
    </>
  );
}

export function useWorkspaceEntityRoleViewRenderer<TContext extends object>(
  registration: WorkspaceEntityRoleViewRegistration<TContext>,
) {
  const registry = useContext(WorkspaceEntityRoleViewContext);
  const registerRoleView = registry?.registerRoleView;
  const registrationRef = useRef(registration);
  const entityTypesKey = registration.entityTypes.join("\u0000");
  useEffect(() => {
    registrationRef.current = registration;
  }, [registration]);
  useEffect(() => {
    if (!registerRoleView) {
      return;
    }
    return registerRoleView({
      ...registration,
      render: (context) => registrationRef.current.render(context as WorkspaceEntityRoleViewRenderContext<TContext>),
    });
  }, [
    registerRoleView,
    registration.id,
    registration.role,
    registration.order,
    entityTypesKey,
  ]);
}

export function useWorkspaceEntityRoleViewAvailable(
  input: WorkspaceEntityRoleViewAvailabilityInput,
): boolean {
  return useContext(WorkspaceEntityRoleViewContext)?.hasRoleView(input) ?? false;
}

export function useOpenWorkspaceEntityRoleView() {
  return useContext(WorkspaceEntityRoleViewContext)?.openRoleView ?? null;
}
