import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";

import { WorkspaceButton } from "@/core/components/Button.js";

import { WORKSPACE_PORTAL_THEME, workspaceThemeVars } from "./workspaceChromeStyles.js";

export type WorkspaceAnchoredPosition = {
  x: number;
  y: number;
};

type MeasuredPosition = {
  left: number;
  top: number;
};

const VIEWPORT_MARGIN_PX = 8;
const OVERLAY_Z_INDEX = 10000;

const panelStyle: CSSProperties = {
  ...(workspaceThemeVars as CSSProperties),
  position: "fixed",
  zIndex: OVERLAY_Z_INDEX,
  minWidth: "12rem",
  padding: "0.75rem",
  background: WORKSPACE_PORTAL_THEME.panelBg,
  border: `1px solid ${WORKSPACE_PORTAL_THEME.borderStrong}`,
  borderRadius: "0.5rem",
  boxShadow: "0 28px 80px rgba(0, 0, 0, 0.45)",
  color: WORKSPACE_PORTAL_THEME.text,
  fontFamily: "var(--workspace-ui-font)",
};

function assignRef<T>(ref: RefObject<T | null>, value: T | null): void {
  (ref as { current: T | null }).current = value;
}

export function clampWorkspaceAnchoredPosition(
  anchor: WorkspaceAnchoredPosition,
  width: number,
  height: number,
  marginPx = VIEWPORT_MARGIN_PX,
): MeasuredPosition {
  if (typeof window === "undefined") {
    return { left: anchor.x, top: anchor.y };
  }
  const maxLeft = Math.max(marginPx, window.innerWidth - width - marginPx);
  const maxTop = Math.max(marginPx, window.innerHeight - height - marginPx);
  return {
    left: Math.min(Math.max(anchor.x, marginPx), maxLeft),
    top: Math.min(Math.max(anchor.y, marginPx), maxTop),
  };
}

export function useWorkspaceAnchoredOverlayDismiss(input: {
  open: boolean;
  overlayRef: RefObject<HTMLElement | null>;
  onDismiss: () => void;
}) {
  const { open, overlayRef, onDismiss } = input;
  useEffect(() => {
    if (!open || typeof document === "undefined") {
      return;
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) {
        return;
      }
      if (overlayRef.current?.contains(target)) {
        return;
      }
      onDismiss();
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  }, [onDismiss, open, overlayRef]);
}

function useWorkspaceAnchoredOverlayEscape(input: {
  open: boolean;
  overlayRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  const { open, overlayRef, onClose } = input;
  useEffect(() => {
    if (!open || typeof document === "undefined") {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") {
        return;
      }
      const panel = overlayRef.current;
      if (!panel) {
        return;
      }
      const target = event.target;
      if (target instanceof Element && !panel.contains(target)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      onClose();
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [onClose, open, overlayRef]);
}

type WorkspaceAnchoredOverlayProps = {
  position: WorkspaceAnchoredPosition;
  escapeScope: string;
  ariaLabel: string;
  panelRef?: RefObject<HTMLDivElement | null>;
  minWidth?: CSSProperties["minWidth"];
  width?: CSSProperties["width"];
  testId?: string;
  onPointerDown?: (event: React.PointerEvent<HTMLDivElement>) => void;
  children: ReactNode;
};

export function WorkspaceAnchoredOverlay({
  position,
  escapeScope,
  ariaLabel,
  panelRef,
  minWidth,
  width,
  testId,
  onPointerDown,
  children,
}: WorkspaceAnchoredOverlayProps) {
  const internalRef = useRef<HTMLDivElement | null>(null);
  const resolvedRef = panelRef ?? internalRef;
  const [measuredPosition, setMeasuredPosition] = useState<MeasuredPosition | null>(null);

  useLayoutEffect(() => {
    const panel = resolvedRef.current;
    if (panel == null) {
      return;
    }
    const currentPanel = panel;
    function updatePosition() {
      const rect = currentPanel.getBoundingClientRect();
      setMeasuredPosition(clampWorkspaceAnchoredPosition(position, rect.width, rect.height));
    }
    updatePosition();
    window.addEventListener("resize", updatePosition);
    return () => window.removeEventListener("resize", updatePosition);
  }, [children, position, resolvedRef]);

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      ref={(node) => assignRef(resolvedRef, node)}
      role="dialog"
      aria-label={ariaLabel}
      data-workspace-escape-scope={escapeScope}
      data-testid={testId}
      style={{
        ...panelStyle,
        left: measuredPosition?.left ?? position.x,
        top: measuredPosition?.top ?? position.y,
        minWidth: minWidth ?? "12rem",
        width,
        visibility: measuredPosition == null ? "hidden" : undefined,
      }}
      onPointerDown={onPointerDown}
    >
      {children}
    </div>,
    document.body,
  );
}

type WorkspaceAnchoredInputOverlayProps = {
  open: boolean;
  position: WorkspaceAnchoredPosition;
  escapeScope: string;
  ariaLabel: string;
  title: ReactNode;
  subtitle?: ReactNode;
  value: string;
  placeholder?: string;
  hint?: ReactNode;
  error?: ReactNode;
  submitLabel?: ReactNode;
  cancelLabel?: ReactNode;
  inputRef?: RefObject<HTMLInputElement | null>;
  focusKey?: number;
  testId?: string;
  inputTestId?: string;
  onValueChange: (value: string) => void;
  onSubmit: () => void;
  onClose: () => void;
  onInputKeyDown?: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
};

export function WorkspaceAnchoredInputOverlay({
  open,
  position,
  escapeScope,
  ariaLabel,
  title,
  subtitle,
  value,
  placeholder,
  hint,
  error,
  submitLabel = "Apply",
  cancelLabel = "Cancel",
  inputRef,
  focusKey = 0,
  testId,
  inputTestId,
  onValueChange,
  onSubmit,
  onClose,
  onInputKeyDown,
}: WorkspaceAnchoredInputOverlayProps) {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const internalInputRef = useRef<HTMLInputElement | null>(null);
  const resolvedInputRef = inputRef ?? internalInputRef;

  useWorkspaceAnchoredOverlayDismiss({
    open,
    overlayRef,
    onDismiss: onClose,
  });
  useWorkspaceAnchoredOverlayEscape({
    open,
    overlayRef,
    onClose,
  });

  useEffect(() => {
    if (!open) {
      return;
    }
    const frameId = window.requestAnimationFrame(() => {
      resolvedInputRef.current?.focus();
      resolvedInputRef.current?.select();
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [focusKey, open, resolvedInputRef]);

  if (!open) {
    return null;
  }

  return (
    <WorkspaceAnchoredOverlay
      position={position}
      escapeScope={escapeScope}
      ariaLabel={ariaLabel}
      panelRef={overlayRef}
      minWidth="17rem"
      width="min(100vw - 1.5rem, 17rem)"
      testId={testId}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <form
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          onSubmit();
        }}
        style={{ display: "grid", gap: "0.55rem" }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: "0.72rem",
              fontWeight: 600,
              color: WORKSPACE_PORTAL_THEME.text,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {title}
          </div>
          {subtitle ? (
            <div style={{ marginTop: "0.2rem", fontSize: "0.66rem", color: WORKSPACE_PORTAL_THEME.textMuted }}>
              {subtitle}
            </div>
          ) : null}
        </div>
        <input
          ref={(node) => assignRef(resolvedInputRef, node)}
          data-testid={inputTestId}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onValueChange(event.currentTarget.value)}
          onKeyDown={onInputKeyDown}
          style={{
            width: "100%",
            boxSizing: "border-box",
            borderRadius: "0.4rem",
            border: `1px solid ${WORKSPACE_PORTAL_THEME.borderStrong}`,
            background: WORKSPACE_PORTAL_THEME.inputBg,
            color: WORKSPACE_PORTAL_THEME.text,
            padding: "0.5rem 0.6rem",
            fontFamily: "var(--workspace-editor-font, ui-monospace, monospace)",
            fontSize: "0.84rem",
            outline: "none",
          }}
        />
        {error ? (
          <div style={{ fontSize: "0.68rem", color: "#fda4af" }} role="alert">
            {error}
          </div>
        ) : hint ? (
          <div style={{ fontSize: "0.68rem", color: WORKSPACE_PORTAL_THEME.textMuted }}>{hint}</div>
        ) : null}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.45rem" }}>
          <WorkspaceButton type="button" appearance="chrome" size="sm" onClick={onClose}>
            {cancelLabel}
          </WorkspaceButton>
          <WorkspaceButton type="submit" appearance="primary" size="sm">
            {submitLabel}
          </WorkspaceButton>
        </div>
      </form>
    </WorkspaceAnchoredOverlay>
  );
}
