import { useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { createPortal } from "react-dom";

import { WorkspaceEntityCardWidget } from "./WorkspaceEntityCardWidget.js";
import { type WorkspaceEntityReference as WorkspaceBoundaryEntityReference } from "./WorkspaceEntityBoundary.js";
import {
  workspaceConnectionKey,
  type WorkspaceDocumentConnection,
} from "./workspaceDocumentsModel.js";

function WorkspaceDocumentConnectionCard({
  connection,
  inferred,
  onRemove,
}: {
  connection: WorkspaceDocumentConnection;
  inferred?: boolean;
  onRemove?: (entity: WorkspaceBoundaryEntityReference) => void;
}) {
  const title =
    connection.label?.trim() ||
    connection.entity.entityId ||
    "Connected entity";
  const rootRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef(false);
  const [dragPreview, setDragPreview] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const cardStyle: CSSProperties = {
    display: "block",
    width: "min(100%, clamp(8rem, 15vw, 13rem))",
    height: "clamp(5.75rem, 12vw, 8rem)",
  };

  return (
    <div
      ref={rootRef}
      onClickCapture={(event) => {
        if (!suppressClickRef.current) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        suppressClickRef.current = false;
      }}
      onPointerDownCapture={(event: PointerEvent<HTMLDivElement>) => {
        if (inferred || !onRemove || event.button !== 0) {
          return;
        }
        const target = event.target;
        if (
          target instanceof Element &&
          target.closest("button, a, input, textarea, select, [contenteditable='true']")
        ) {
          return;
        }
        const root = rootRef.current;
        const panel = root?.closest('[aria-label="Document connections"]');
        const rect = root?.getBoundingClientRect();
        if (!root || !rect) {
          return;
        }
        const startX = event.clientX;
        const startY = event.clientY;
        const offsetX = startX - rect.left;
        const offsetY = startY - rect.top;
        let dragging = false;
        const cleanupPointerListeners = () => {
          window.removeEventListener("pointermove", handlePointerMove);
          window.removeEventListener("pointerup", handlePointerUp);
          window.removeEventListener("pointercancel", handlePointerCancel);
        };
        const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
          if (!dragging && Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) <= 6) {
            return;
          }
          suppressClickRef.current = true;
          dragging = true;
          moveEvent.preventDefault();
          setDragPreview({
            x: moveEvent.clientX,
            y: moveEvent.clientY,
            width: rect.width,
            height: rect.height,
            offsetX,
            offsetY,
          });
        };
        const handlePointerUp = (upEvent: globalThis.PointerEvent) => {
          cleanupPointerListeners();
          setDragPreview(null);
          if (!dragging) {
            suppressClickRef.current = false;
            return;
          }
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 0);
          const dropTarget = document.elementFromPoint(upEvent.clientX, upEvent.clientY);
          if (dropTarget && (root.contains(dropTarget) || panel?.contains(dropTarget))) {
            return;
          }
          onRemove(connection.entity);
        };
        const handlePointerCancel = () => {
          cleanupPointerListeners();
          setDragPreview(null);
          suppressClickRef.current = false;
        };
        window.addEventListener("pointermove", handlePointerMove);
        window.addEventListener("pointerup", handlePointerUp);
        window.addEventListener("pointercancel", handlePointerCancel);
      }}
      onDragStartCapture={(event) => {
        if (!event.altKey) {
          event.preventDefault();
        }
      }}
      style={{
        ...cardStyle,
        cursor: inferred || !onRemove ? undefined : dragPreview ? "grabbing" : "grab",
        opacity: dragPreview ? 0 : 1,
      }}
    >
      <WorkspaceEntityCardWidget
        entity={connection.entity}
        title={title}
        subtitle={inferred ? "Inferred" : "Manual"}
        path={connection.path}
        dragRequiresAlt
      />
      {dragPreview && typeof document !== "undefined"
        ? createPortal(
            <div
              aria-hidden
              data-workspace-document-connection-drag-preview="true"
              style={{
                ...cardStyle,
                position: "fixed",
                left: dragPreview.x - dragPreview.offsetX,
                top: dragPreview.y - dragPreview.offsetY,
                width: dragPreview.width,
                height: dragPreview.height,
                zIndex: 10000,
                pointerEvents: "none",
                cursor: "grabbing",
                opacity: 0.94,
                filter: "drop-shadow(0 18px 36px rgba(0, 0, 0, 0.42))",
              }}
            >
              <WorkspaceEntityCardWidget
                entity={connection.entity}
                title={title}
                subtitle={inferred ? "Inferred" : "Manual"}
                path={connection.path}
                interactive={false}
              />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

export function WorkspaceDocumentConnectionsPanel({
  manualConnections,
  inferredConnections,
  dropActive,
  editable,
  onRemoveConnection,
}: {
  manualConnections: WorkspaceDocumentConnection[];
  inferredConnections: WorkspaceDocumentConnection[];
  dropActive: boolean;
  editable: boolean;
  onRemoveConnection: (entity: WorkspaceBoundaryEntityReference) => void;
}) {
  const manualKeys = useMemo(
    () => new Set(manualConnections.map((connection) => workspaceConnectionKey(connection.entity))),
    [manualConnections],
  );
  const visibleInferredConnections = useMemo(
    () =>
      inferredConnections.filter(
        (connection) => !manualKeys.has(workspaceConnectionKey(connection.entity)),
      ),
    [inferredConnections, manualKeys],
  );
  const hasConnections = manualConnections.length > 0 || visibleInferredConnections.length > 0;
  const shouldRender = hasConnections || dropActive;

  if (!shouldRender) {
    return null;
  }

  return (
    <aside
      aria-label="Document connections"
      style={{
        display: "flex",
        flex: "0 1 clamp(8.75rem, 16vw, 14rem)",
        minWidth: "7.25rem",
        maxWidth: "14rem",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.75rem",
        background: "transparent",
        boxShadow: "none",
        padding: "1rem clamp(0.45rem, 0.9vw, 0.8rem)",
        pointerEvents: "auto",
        transition: "opacity 120ms ease, background 140ms ease, box-shadow 140ms ease",
        overflowY: "auto",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.7rem",
          minHeight: 0,
          width: "100%",
        }}
      >
        {manualConnections.map((connection) => (
          <WorkspaceDocumentConnectionCard
            key={workspaceConnectionKey(connection.entity)}
            connection={connection}
            onRemove={editable ? onRemoveConnection : undefined}
          />
        ))}
        {visibleInferredConnections.map((connection) => (
          <WorkspaceDocumentConnectionCard
            key={workspaceConnectionKey(connection.entity)}
            connection={connection}
            inferred
          />
        ))}
      </div>
    </aside>
  );
}
