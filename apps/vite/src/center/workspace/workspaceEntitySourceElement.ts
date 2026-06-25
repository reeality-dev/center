import type { WorkspaceEntityReference } from "./WorkspaceEntityBoundary.js";
import { normalizeWorkspaceEntityType } from "./workspaceEntityRegistry.js";

export const WORKSPACE_ENTITY_SOURCE_ATTR = "data-workspace-entity-source";
export const WORKSPACE_ENTITY_SOURCE_KEY_ATTR = "data-workspace-entity-source-key";

export type WorkspaceEntitySourceRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

function normalizeSourceEntityReference(entity: WorkspaceEntityReference): WorkspaceEntityReference {
  return {
    entityType: normalizeWorkspaceEntityType(entity.entityType),
    entityId: entity.entityId.trim(),
    revisionId: entity.revisionId?.trim() || undefined,
  };
}

type WorkspaceEntitySourceElementProps = {
  "data-workspace-entity-source": "true";
  "data-workspace-entity-source-key": string;
  "data-workspace-entity-source-type": string;
  "data-workspace-entity-source-id": string;
  "data-workspace-entity-source-revision-id"?: string;
};

function encodeSourcePart(value: string): string {
  return encodeURIComponent(value);
}

function cssString(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/["\\]/g, "\\$&");
}

export function workspaceEntitySourceKey(entity: WorkspaceEntityReference): string {
  const normalized = normalizeSourceEntityReference(entity);
  return [
    encodeSourcePart(normalized.entityType),
    encodeSourcePart(normalized.entityId),
    encodeSourcePart(normalized.revisionId ?? ""),
  ].join(":");
}

export function workspaceEntitySourceProps(
  entity: WorkspaceEntityReference,
): WorkspaceEntitySourceElementProps {
  const normalized = normalizeSourceEntityReference(entity);
  return {
    [WORKSPACE_ENTITY_SOURCE_ATTR]: "true",
    [WORKSPACE_ENTITY_SOURCE_KEY_ATTR]: workspaceEntitySourceKey(normalized),
    "data-workspace-entity-source-type": normalized.entityType,
    "data-workspace-entity-source-id": normalized.entityId,
    "data-workspace-entity-source-revision-id": normalized.revisionId,
  };
}

function isUsableSourceElement(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement)) {
    return false;
  }
  const rect = element.getBoundingClientRect();
  if (rect.width <= 1 || rect.height <= 1) {
    return false;
  }
  if (rect.right <= 0 || rect.bottom <= 0 || rect.left >= window.innerWidth || rect.top >= window.innerHeight) {
    return false;
  }
  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
}

function distanceFromViewportCenter(rect: DOMRect): number {
  const centerX = window.innerWidth / 2;
  const centerY = window.innerHeight / 2;
  const rectX = rect.left + rect.width / 2;
  const rectY = rect.top + rect.height / 2;
  return Math.hypot(rectX - centerX, rectY - centerY);
}

export function findWorkspaceEntitySourceElement(
  entity: WorkspaceEntityReference,
): HTMLElement | null {
  if (typeof document === "undefined") {
    return null;
  }
  const key = workspaceEntitySourceKey(entity);
  const selector = `[${WORKSPACE_ENTITY_SOURCE_KEY_ATTR}="${cssString(key)}"]`;
  const activeMatch = document.activeElement instanceof Element
    ? document.activeElement.closest<HTMLElement>(selector)
    : null;
  if (activeMatch && isUsableSourceElement(activeMatch)) {
    return activeMatch;
  }
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector))
    .filter(isUsableSourceElement)
    .sort((a, b) => {
      const aSelected = a.getAttribute("data-selected") === "true" ? 0 : 1;
      const bSelected = b.getAttribute("data-selected") === "true" ? 0 : 1;
      if (aSelected !== bSelected) {
        return aSelected - bSelected;
      }
      return distanceFromViewportCenter(a.getBoundingClientRect()) - distanceFromViewportCenter(b.getBoundingClientRect());
    });
  return candidates[0] ?? null;
}

export function readWorkspaceEntitySourceRect(
  entity: WorkspaceEntityReference,
): WorkspaceEntitySourceRect | null {
  const element = findWorkspaceEntitySourceElement(entity);
  if (!element) {
    return null;
  }
  const rect = element.getBoundingClientRect();
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  };
}
