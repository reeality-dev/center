/** Shared Cmd/Meta key state for workspace UI that needs held-modifier behavior. */

export type WorkspaceSelectionModifierEvent = {
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey?: boolean;
  button?: number;
  type?: string;
};

export type WorkspaceSelectionModifierIntent = {
  hasModifier: boolean;
  isRangeClick: boolean;
  isAdditiveClick: boolean;
};

let workspaceMetaHeld = false;
let workspaceAltHeld = false;
let workspaceDevComponentLabelsHeld = false;
let workspaceMetaPointerLastSeenAt = 0;
const listeners = new Set<(held: boolean) => void>();
const devComponentLabelListeners = new Set<(held: boolean) => void>();
let wired = false;
const WORKSPACE_META_POINTER_GRACE_MS = 700;
const WORKSPACE_SELECTION_DEBUG_PREFIX = "center-selection-debug";

function workspaceSelectionDebugEnabled(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.localStorage.getItem("center.workspace.selectionDebug") === "true";
  } catch {
    return false;
  }
}

export function workspaceSelectionDebugLog(label: string, detail: Record<string, unknown>): void {
  if (!workspaceSelectionDebugEnabled()) {
    return;
  }
  try {
    console.info(`${WORKSPACE_SELECTION_DEBUG_PREFIX}:${label}`, JSON.stringify(detail));
  } catch {
    console.info(`${WORKSPACE_SELECTION_DEBUG_PREFIX}:${label}`, detail);
  }
}

function emit() {
  for (const listener of listeners) {
    listener(workspaceMetaHeld);
  }
}

function emitDevComponentLabels() {
  for (const listener of devComponentLabelListeners) {
    listener(workspaceDevComponentLabelsHeld);
  }
}

function recomputeWorkspaceDevComponentLabelsHeld() {
  const held = workspaceMetaHeld && workspaceAltHeld;
  if (workspaceDevComponentLabelsHeld === held) {
    return;
  }
  workspaceDevComponentLabelsHeld = held;
  emitDevComponentLabels();
}

function setWorkspaceMetaHeld(held: boolean) {
  if (workspaceMetaHeld === held) {
    recomputeWorkspaceDevComponentLabelsHeld();
    return;
  }
  workspaceMetaHeld = held;
  workspaceSelectionDebugLog("meta-held-change", workspaceModifierDebugSnapshot());
  emit();
  recomputeWorkspaceDevComponentLabelsHeld();
}

function setWorkspaceAltHeld(held: boolean) {
  if (workspaceAltHeld === held) {
    recomputeWorkspaceDevComponentLabelsHeld();
    return;
  }
  workspaceAltHeld = held;
  recomputeWorkspaceDevComponentLabelsHeld();
}

function isWorkspaceMetaKey(event: KeyboardEvent) {
  return (
    event.key === "Meta" ||
    event.key === "OS" ||
    event.code === "MetaLeft" ||
    event.code === "MetaRight" ||
    event.code === "OSLeft" ||
    event.code === "OSRight"
  );
}

function isWorkspaceAltKey(event: KeyboardEvent) {
  return event.key === "Alt" || event.code === "AltLeft" || event.code === "AltRight";
}

function eventModifierState(event: WorkspaceSelectionModifierEvent, key: string): boolean | undefined {
  const getModifierState = (event as { getModifierState?: (modifierKey: string) => boolean }).getModifierState;
  return getModifierState?.call(event, key);
}

function eventReportsWorkspaceMeta(event: WorkspaceSelectionModifierEvent): boolean {
  return (
    event.metaKey ||
    eventModifierState(event, "Meta") === true ||
    eventModifierState(event, "OS") === true ||
    eventModifierState(event, "Accel") === true
  );
}

function notePointerMetaState(event: MouseEvent | PointerEvent) {
  if (eventReportsWorkspaceMeta(event)) {
    workspaceMetaPointerLastSeenAt = Date.now();
    workspaceSelectionDebugLog("pointer-meta-seen", workspaceModifierDebugSnapshot(event));
    return;
  }
  if (event.buttons === 0) {
    workspaceMetaPointerLastSeenAt = 0;
  }
}

function debugElementSummary(element: Element | null): Record<string, unknown> | null {
  if (!element) {
    return null;
  }
  const htmlElement = element instanceof HTMLElement ? element : null;
  return {
    tagName: element.tagName,
    id: htmlElement?.id || undefined,
    className: htmlElement?.className || undefined,
    role: element.getAttribute("role") || undefined,
    dataWorkspaceListSelectionKey:
      htmlElement?.dataset.workspaceListSelectionKey || undefined,
    dataSelectionIgnore: htmlElement?.dataset.selectionIgnore || undefined,
    text: htmlElement?.innerText?.trim().slice(0, 120) || undefined,
  };
}

function debugSelectionTarget(event: MouseEvent | PointerEvent) {
  if (!eventReportsWorkspaceMeta(event) && !workspaceMetaHeld) {
    return;
  }
  const target = event.target instanceof Element ? event.target : null;
  workspaceSelectionDebugLog("global-meta-pointer-target", {
    event: workspaceModifierDebugSnapshot(event),
    target: debugElementSummary(target),
    listItem: debugElementSummary(
      target?.closest("[data-workspace-list-selection-key]") ?? null,
    ),
    ignoreTarget: debugElementSummary(
      target?.closest("[data-selection-ignore]") ?? null,
    ),
  });
}

export function workspaceModifierDebugSnapshot(event?: WorkspaceSelectionModifierEvent): Record<string, unknown> {
  const pointerAgeMs = workspaceMetaPointerLastSeenAt > 0
    ? Date.now() - workspaceMetaPointerLastSeenAt
    : null;
  return {
    eventType: event?.type,
    eventMetaKey: event?.metaKey,
    eventCtrlKey: event?.ctrlKey,
    eventShiftKey: event?.shiftKey,
    eventAltKey: event?.altKey,
    eventButton: event?.button,
    eventModifierMeta: event ? eventModifierState(event, "Meta") : undefined,
    eventModifierOS: event ? eventModifierState(event, "OS") : undefined,
    eventModifierAccel: event ? eventModifierState(event, "Accel") : undefined,
    workspaceMetaHeld,
    workspaceAltHeld,
    workspaceDevComponentLabelsHeld,
    workspaceMetaPointerLastSeenAt,
    workspaceMetaPointerAgeMs: pointerAgeMs,
    workspaceMetaPointerWithinGrace:
      pointerAgeMs != null && pointerAgeMs <= WORKSPACE_META_POINTER_GRACE_MS,
  };
}

export function ensureWorkspaceMetaHeldTracking(): void {
  if (typeof window === "undefined") {
    return;
  }
  if (!wired) {
    wired = true;
    const onDown = (event: KeyboardEvent) => {
      setWorkspaceAltHeld(event.altKey || isWorkspaceAltKey(event));
      if (isWorkspaceMetaKey(event)) {
        workspaceSelectionDebugLog("meta-keydown", {
          ...workspaceModifierDebugSnapshot(event),
          key: event.key,
          code: event.code,
        });
        setWorkspaceMetaHeld(true);
      }
    };
    const onUp = (event: KeyboardEvent) => {
      setWorkspaceAltHeld(event.altKey && !isWorkspaceAltKey(event));
      if (isWorkspaceMetaKey(event)) {
        workspaceMetaPointerLastSeenAt = 0;
        workspaceSelectionDebugLog("meta-keyup", {
          ...workspaceModifierDebugSnapshot(event),
          key: event.key,
          code: event.code,
        });
        setWorkspaceMetaHeld(false);
      }
    };
    const onBlur = () => {
      workspaceSelectionDebugLog("meta-blur-clear", workspaceModifierDebugSnapshot());
      setWorkspaceMetaHeld(false);
      setWorkspaceAltHeld(false);
      workspaceMetaPointerLastSeenAt = 0;
    };
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") {
        onBlur();
      }
    };
    window.addEventListener("keydown", onDown, true);
    window.addEventListener("keyup", onUp, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("pagehide", onBlur);
    window.addEventListener("pointerdown", debugSelectionTarget, true);
    window.addEventListener("mousedown", debugSelectionTarget, true);
    window.addEventListener("click", debugSelectionTarget, true);
    window.addEventListener("pointermove", notePointerMetaState, true);
    window.addEventListener("mousemove", notePointerMetaState, true);
    document.addEventListener("keydown", onDown, true);
    document.addEventListener("keyup", onUp, true);
    document.addEventListener("visibilitychange", onVisibilityChange);
  }
}

export function subscribeWorkspaceMetaHeld(listener: (held: boolean) => void): () => void {
  ensureWorkspaceMetaHeldTracking();
  listeners.add(listener);
  listener(workspaceMetaHeld);
  return () => {
    listeners.delete(listener);
  };
}

export function subscribeWorkspaceDevComponentLabelsHeld(listener: (held: boolean) => void): () => void {
  ensureWorkspaceMetaHeldTracking();
  devComponentLabelListeners.add(listener);
  listener(workspaceDevComponentLabelsHeld);
  return () => {
    devComponentLabelListeners.delete(listener);
  };
}

export function isWorkspaceMetaHeld(): boolean {
  ensureWorkspaceMetaHeldTracking();
  return workspaceMetaHeld;
}

export function workspaceEventHasMetaModifier(event: WorkspaceSelectionModifierEvent): boolean {
  ensureWorkspaceMetaHeldTracking();
  if (eventReportsWorkspaceMeta(event)) {
    if (event.type === "pointerdown" || event.type === "mousedown" || event.type === "click") {
      workspaceSelectionDebugLog("event-meta-true", workspaceModifierDebugSnapshot(event));
    }
    return true;
  }
  const result =
    isWorkspaceMetaHeld() ||
    (workspaceMetaPointerLastSeenAt > 0 &&
      Date.now() - workspaceMetaPointerLastSeenAt <= WORKSPACE_META_POINTER_GRACE_MS);
  if (event.type === "pointerdown" || event.type === "mousedown" || event.type === "click") {
    workspaceSelectionDebugLog("event-meta-derived", {
      ...workspaceModifierDebugSnapshot(event),
      result,
    });
  }
  return result;
}

export function workspaceSelectionModifierIntent(
  event: WorkspaceSelectionModifierEvent,
): WorkspaceSelectionModifierIntent {
  const hasAdditiveModifier = workspaceEventHasMetaModifier(event) || event.ctrlKey;
  return {
    hasModifier: hasAdditiveModifier || event.shiftKey,
    isRangeClick: event.shiftKey,
    isAdditiveClick: hasAdditiveModifier,
  };
}
