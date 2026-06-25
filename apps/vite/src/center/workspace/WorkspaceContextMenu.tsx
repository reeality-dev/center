import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

import { workspaceThemeVars } from "./workspaceChromeStyles.js";

export type WorkspaceContextMenuPosition = {
  x: number;
  y: number;
};

type MeasuredPosition = {
  left: number;
  top: number;
};

type WorkspaceContextMenuProps = {
  position: WorkspaceContextMenuPosition;
  children: ReactNode;
  minWidth?: CSSProperties["minWidth"];
  panelRef?: RefObject<HTMLDivElement | null>;
  onClick?: (event: MouseEvent<HTMLDivElement>) => void;
};

const VIEWPORT_MARGIN_PX = 8;

const contextMenuStyle: CSSProperties = {
  ...(workspaceThemeVars as CSSProperties),
  position: "fixed",
  zIndex: 10000,
  minWidth: "12rem",
  padding: "0.25rem 0",
  background: "var(--workspace-panel)",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.35rem",
  boxShadow: "var(--workspace-shadow)",
};

function assignRef<T>(ref: RefObject<T | null>, value: T | null): void {
  (ref as { current: T | null }).current = value;
}

function clampPosition(
  anchor: WorkspaceContextMenuPosition,
  width: number,
  height: number,
): MeasuredPosition {
  if (typeof window === "undefined") {
    return { left: anchor.x, top: anchor.y };
  }
  const maxLeft = Math.max(VIEWPORT_MARGIN_PX, window.innerWidth - width - VIEWPORT_MARGIN_PX);
  const maxTop = Math.max(VIEWPORT_MARGIN_PX, window.innerHeight - height - VIEWPORT_MARGIN_PX);
  return {
    left: Math.min(Math.max(anchor.x, VIEWPORT_MARGIN_PX), maxLeft),
    top: Math.min(Math.max(anchor.y, VIEWPORT_MARGIN_PX), maxTop),
  };
}

export function WorkspaceContextMenu({
  position,
  children,
  minWidth,
  panelRef,
  onClick,
}: WorkspaceContextMenuProps) {
  const internalMenuRef = useRef<HTMLDivElement | null>(null);
  const menuRef = panelRef ?? internalMenuRef;
  const [measuredPosition, setMeasuredPosition] = useState<MeasuredPosition | null>(null);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (menu == null) {
      return;
    }
    const currentMenu = menu;

    function updatePosition() {
      const rect = currentMenu.getBoundingClientRect();
      setMeasuredPosition(clampPosition(position, rect.width, rect.height));
    }

    updatePosition();
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("resize", updatePosition);
    };
  }, [children, position]);

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      ref={(node) => assignRef(menuRef, node)}
      role="menu"
      style={{
        ...contextMenuStyle,
        minWidth: minWidth ?? contextMenuStyle.minWidth,
        left: measuredPosition?.left ?? position.x,
        top: measuredPosition?.top ?? position.y,
        visibility: measuredPosition == null ? "hidden" : undefined,
      }}
      onClick={onClick}
    >
      {children}
    </div>,
    document.body,
  );
}
