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

type UndoValue =
  | { kind: "value"; value: string }
  | { kind: "checked"; checked: boolean }
  | { kind: "html"; html: string };

type NativeUndoState = {
  element: HTMLElement;
  label: string;
  undoStack: UndoValue[];
  redoStack: UndoValue[];
  lastValue: UndoValue;
};

export type WorkspaceUndoScope = {
  id: string;
  label: string;
  priority?: number;
  active?: boolean;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel?: string;
  redoLabel?: string;
  onUndo: () => void | Promise<void>;
  onRedo: () => void | Promise<void>;
  reveal?: () => void;
};

type WorkspaceUndoContextValue = {
  activeScope: WorkspaceUndoScope | null;
  canUndo: boolean;
  canRedo: boolean;
  undoLabel: string;
  redoLabel: string;
  undo: () => void;
  redo: () => void;
  registerScope: (scope: WorkspaceUndoScope) => () => void;
  updateScope: (scope: WorkspaceUndoScope) => void;
};

const WorkspaceUndoContext = createContext<WorkspaceUndoContextValue | null>(null);
const WORKSPACE_UNDO_CLEAR_EDITOR_SCOPES_EVENT = "workspace-undo-clear-editor-scopes";

export function clearWorkspaceEditorUndoScopes() {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new Event(WORKSPACE_UNDO_CLEAR_EDITOR_SCOPES_EVENT));
}

function scopeRenderStateEqual(left: WorkspaceUndoScope, right: WorkspaceUndoScope): boolean {
  return (
    left.id === right.id &&
    left.label === right.label &&
    left.priority === right.priority &&
    left.active === right.active &&
    left.canUndo === right.canUndo &&
    left.canRedo === right.canRedo &&
    left.undoLabel === right.undoLabel &&
    left.redoLabel === right.redoLabel
  );
}

function isEditableInput(element: Element): element is HTMLInputElement {
  if (!(element instanceof HTMLInputElement)) {
    return false;
  }
  return ![
    "button",
    "file",
    "hidden",
    "image",
    "reset",
    "submit",
  ].includes(element.type);
}

function isNativeUndoElement(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement)) {
    return false;
  }
  if (element.closest(".ProseMirror")) {
    return false;
  }
  return (
    isEditableInput(element) ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement ||
    element.isContentEditable
  );
}

function readUndoValue(element: HTMLElement): UndoValue {
  if (element instanceof HTMLInputElement && element.type === "checkbox") {
    return { kind: "checked", checked: element.checked };
  }
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) {
    return { kind: "value", value: element.value };
  }
  return { kind: "html", html: element.innerHTML };
}

function undoValuesEqual(left: UndoValue, right: UndoValue): boolean {
  if (left.kind !== right.kind) {
    return false;
  }
  if (left.kind === "checked" && right.kind === "checked") {
    return left.checked === right.checked;
  }
  if (left.kind === "html" && right.kind === "html") {
    return left.html === right.html;
  }
  return left.kind === "value" && right.kind === "value" && left.value === right.value;
}

function nativeSetter<T extends HTMLElement, K extends keyof T>(element: T, key: K, value: T[K]) {
  const prototype = Object.getPrototypeOf(element) as T | null;
  const descriptor = prototype ? Object.getOwnPropertyDescriptor(prototype, key) : undefined;
  if (descriptor?.set) {
    descriptor.set.call(element, value);
    return;
  }
  element[key] = value;
}

function writeUndoValue(element: HTMLElement, value: UndoValue) {
  if (value.kind === "checked" && element instanceof HTMLInputElement) {
    nativeSetter(element, "checked", value.checked);
    element.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }
  if (value.kind === "value") {
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) {
      nativeSetter(element, "value", value.value);
      element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
    }
    return;
  }
  if (value.kind === "html") {
    element.innerHTML = value.html;
    element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText" }));
  }
}

function labelForNativeElement(element: HTMLElement): string {
  const ariaLabel = element.getAttribute("aria-label")?.trim();
  if (ariaLabel) {
    return ariaLabel;
  }
  const id = element.getAttribute("id");
  if (id) {
    const label = document.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent?.trim();
    if (label) {
      return label;
    }
  }
  return element instanceof HTMLTextAreaElement ? "Text area" : "Text field";
}

export function WorkspaceUndoProvider({ children }: { children: ReactNode }) {
  const scopesRef = useRef(new Map<string, WorkspaceUndoScope>());
  const nativeStatesRef = useRef(new WeakMap<HTMLElement, NativeUndoState>());
  const activeNativeRef = useRef<NativeUndoState | null>(null);
  const applyingNativeUndoRef = useRef(false);
  const [version, bumpVersion] = useState(0);
  const [lastUndoScopeId, setLastUndoScopeId] = useState<string | null>(null);

  const notifyChanged = useCallback(() => bumpVersion((version) => version + 1), []);

  const registerScope = useCallback(
    (scope: WorkspaceUndoScope) => {
      scopesRef.current.set(scope.id, scope);
      notifyChanged();
      return () => {
        const current = scopesRef.current.get(scope.id);
        if (current === scope) {
          scopesRef.current.delete(scope.id);
          notifyChanged();
        }
      };
    },
    [notifyChanged],
  );

  const updateScope = useCallback(
    (scope: WorkspaceUndoScope) => {
      const current = scopesRef.current.get(scope.id);
      if (!current) {
        scopesRef.current.set(scope.id, scope);
        notifyChanged();
        return;
      }
      const shouldNotify = !scopeRenderStateEqual(current, scope);
      Object.assign(current, scope);
      if (shouldNotify) {
        notifyChanged();
      }
    },
    [notifyChanged],
  );

  useEffect(() => {
    const ensureNativeState = (element: HTMLElement, syncCurrentValue = false) => {
      const existing = nativeStatesRef.current.get(element);
      if (existing) {
        existing.label = labelForNativeElement(element);
        if (syncCurrentValue) {
          existing.lastValue = readUndoValue(element);
        }
        return existing;
      }
      const state: NativeUndoState = {
        element,
        label: labelForNativeElement(element),
        undoStack: [],
        redoStack: [],
        lastValue: readUndoValue(element),
      };
      nativeStatesRef.current.set(element, state);
      return state;
    };

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!isNativeUndoElement(target)) {
        activeNativeRef.current = null;
        notifyChanged();
        return;
      }
      activeNativeRef.current = ensureNativeState(target, true);
      notifyChanged();
    };
    const onInput = (event: Event) => {
      if (applyingNativeUndoRef.current) {
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      if (!isNativeUndoElement(target)) {
        return;
      }
      const state = ensureNativeState(target);
      const nextValue = readUndoValue(target);
      if (undoValuesEqual(state.lastValue, nextValue)) {
        return;
      }
      state.undoStack.push(state.lastValue);
      state.redoStack = [];
      state.lastValue = nextValue;
      activeNativeRef.current = state;
      notifyChanged();
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target || target.closest("[data-workspace-undo-control]")) {
        return;
      }
      if (!isNativeUndoElement(target)) {
        activeNativeRef.current = null;
        notifyChanged();
      }
      if (!target.closest(".ProseMirror")) {
        window.dispatchEvent(new Event(WORKSPACE_UNDO_CLEAR_EDITOR_SCOPES_EVENT));
      }
    };

    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("input", onInput, true);
    document.addEventListener("change", onInput, true);
    return () => {
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("change", onInput, true);
    };
  }, [notifyChanged]);

  const nativeScope = useMemo<WorkspaceUndoScope | null>(() => {
    const state = activeNativeRef.current;
    if (!state) {
      return null;
    }
    return {
      id: "workspace.native-edit",
      label: state.label,
      priority: 100,
      active: true,
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
      undoLabel: `Undo ${state.label}`,
      redoLabel: `Redo ${state.label}`,
      onUndo: () => {
        const previous = state.undoStack.pop();
        if (!previous) {
          return;
        }
        const current = readUndoValue(state.element);
        state.redoStack.push(current);
        applyingNativeUndoRef.current = true;
        try {
          writeUndoValue(state.element, previous);
        } finally {
          applyingNativeUndoRef.current = false;
        }
        state.lastValue = previous;
        state.element.focus();
        notifyChanged();
      },
      onRedo: () => {
        const next = state.redoStack.pop();
        if (!next) {
          return;
        }
        const current = readUndoValue(state.element);
        state.undoStack.push(current);
        applyingNativeUndoRef.current = true;
        try {
          writeUndoValue(state.element, next);
        } finally {
          applyingNativeUndoRef.current = false;
        }
        state.lastValue = next;
        state.element.focus();
        notifyChanged();
      },
      reveal: () => state.element.focus(),
    };
  }, [notifyChanged, version]);

  const activeScope = useMemo(() => {
    const registered = [...scopesRef.current.values()]
      .filter((scope) => scope.active !== false)
      .sort((left, right) => (right.priority ?? 0) - (left.priority ?? 0))[0] ?? null;
    if (registered && nativeScope) {
      return (registered.priority ?? 0) >= (nativeScope.priority ?? 0) ? registered : nativeScope;
    }
    return registered ?? nativeScope;
  }, [nativeScope, version]);

  const runScopeAction = useCallback(
    (direction: "undo" | "redo") => {
      const scope = activeScope;
      if (!scope) {
        return;
      }
      const canRedoFromLastUndo = direction === "redo" && lastUndoScopeId === scope.id;
      if (direction === "undo" && !scope.canUndo) {
        return;
      }
      if (direction === "redo" && !scope.canRedo && !canRedoFromLastUndo) {
        return;
      }
      scope.reveal?.();
      void (direction === "undo" ? scope.onUndo() : scope.onRedo());
      setLastUndoScopeId(direction === "undo" ? scope.id : null);
      notifyChanged();
    },
    [activeScope, lastUndoScopeId, notifyChanged],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || (!event.metaKey && !event.ctrlKey)) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") {
        return;
      }
      const direction = key === "y" || event.shiftKey ? "redo" : "undo";
      const scope = activeScope;
      const canRedoFromLastUndo = direction === "redo" && lastUndoScopeId === scope?.id;
      if (!scope || (direction === "undo" ? !scope.canUndo : !scope.canRedo && !canRedoFromLastUndo)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      runScopeAction(direction);
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [activeScope, lastUndoScopeId, runScopeAction]);

  const value = useMemo<WorkspaceUndoContextValue>(() => ({
    activeScope,
    canUndo: Boolean(activeScope?.canUndo),
    canRedo: Boolean(activeScope?.canRedo || (activeScope && lastUndoScopeId === activeScope.id)),
    undoLabel: activeScope?.undoLabel ?? "Undo",
    redoLabel: activeScope?.redoLabel ?? "Redo",
    undo: () => runScopeAction("undo"),
    redo: () => runScopeAction("redo"),
    registerScope,
    updateScope,
  }), [activeScope, lastUndoScopeId, registerScope, runScopeAction, updateScope]);

  return <WorkspaceUndoContext.Provider value={value}>{children}</WorkspaceUndoContext.Provider>;
}

export function useWorkspaceUndo() {
  const context = useContext(WorkspaceUndoContext);
  if (!context) {
    return {
      activeScope: null,
      canUndo: false,
      canRedo: false,
      undoLabel: "Undo",
      redoLabel: "Redo",
      undo: () => {},
      redo: () => {},
      registerScope: () => () => {},
      updateScope: () => {},
    } satisfies WorkspaceUndoContextValue;
  }
  return context;
}

export function useWorkspaceUndoScope(scope: WorkspaceUndoScope | null) {
  const { registerScope, updateScope } = useWorkspaceUndo();
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    cleanupRef.current?.();
    cleanupRef.current = null;
    if (!scope) {
      return;
    }
    cleanupRef.current = registerScope({ ...scope });
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, [registerScope, scope?.id]);

  useEffect(() => {
    if (scope) {
      updateScope(scope);
    }
  }, [scope, updateScope]);
}

type WorkspaceUndoableEditor = {
  isFocused: boolean;
  can: () => {
    undo?: () => boolean;
    redo?: () => boolean;
    chain?: () => {
      focus?: () => {
        undo?: () => { run?: () => boolean };
        redo?: () => { run?: () => boolean };
      };
      undo?: () => { run?: () => boolean };
      redo?: () => { run?: () => boolean };
    };
  };
  commands: {
    undo: () => boolean;
    redo: () => boolean;
    focus?: () => boolean;
  };
  on?: (eventName: "transaction" | "focus" | "blur", callback: () => void) => void;
  off?: (eventName: "transaction" | "focus" | "blur", callback: () => void) => void;
};

function canRunEditorCommand(editor: WorkspaceUndoableEditor, command: "undo" | "redo"): boolean {
  const can = editor.can();
  const chain = can.chain?.();
  const focusedChain = chain?.focus?.();
  const chainedCommand = focusedChain?.[command] ?? chain?.[command];
  const chainedResult = chainedCommand?.()?.run?.();
  if (typeof chainedResult === "boolean") {
    return chainedResult;
  }
  return can[command]?.() ?? false;
}

export function useWorkspaceEditorUndoScope(input: {
  id: string;
  label: string;
  editor: WorkspaceUndoableEditor | null | undefined;
  active?: boolean;
  readOnly?: boolean;
  priority?: number;
}) {
  const [version, setVersion] = useState(0);
  const [lastFocusedAt, setLastFocusedAt] = useState(0);
  const [observedHistory, setObservedHistory] = useState({ canUndo: false, canRedo: false });
  const suppressedEditorTransactionCountRef = useRef(0);

  useEffect(() => {
    const editor = input.editor;
    if (!editor?.on || !editor.off) {
      return;
    }
    const refresh = () => setVersion((current) => current + 1);
    const refreshTransaction = () => {
      if (suppressedEditorTransactionCountRef.current > 0) {
        suppressedEditorTransactionCountRef.current -= 1;
        setVersion((current) => current + 1);
        return;
      }
      if (editor.isFocused) {
        setObservedHistory({ canUndo: true, canRedo: false });
      }
      setVersion((current) => current + 1);
    };
    const refreshFocus = () => {
      setLastFocusedAt(Date.now());
      refresh();
    };
    editor.on("transaction", refreshTransaction);
    editor.on("focus", refreshFocus);
    editor.on("blur", refresh);
    return () => {
      editor.off?.("transaction", refreshTransaction);
      editor.off?.("focus", refreshFocus);
      editor.off?.("blur", refresh);
    };
  }, [input.editor]);

  useEffect(() => {
    const clear = () => {
      setLastFocusedAt(0);
      setObservedHistory({ canUndo: false, canRedo: false });
      setVersion((current) => current + 1);
    };
    window.addEventListener(WORKSPACE_UNDO_CLEAR_EDITOR_SCOPES_EVENT, clear);
    return () => window.removeEventListener(WORKSPACE_UNDO_CLEAR_EDITOR_SCOPES_EVENT, clear);
  }, []);

  const scope = useMemo<WorkspaceUndoScope | null>(() => {
    const editor = input.editor;
    if (!editor || input.readOnly) {
      return null;
    }
    return {
      id: input.id,
      label: input.label,
      priority: (input.priority ?? 120) + lastFocusedAt / 1_000_000_000_000_000,
      active: input.active !== false && lastFocusedAt > 0,
      canUndo: observedHistory.canUndo || canRunEditorCommand(editor, "undo"),
      canRedo: observedHistory.canRedo || canRunEditorCommand(editor, "redo"),
      undoLabel: `Undo ${input.label}`,
      redoLabel: `Redo ${input.label}`,
      onUndo: () => {
        editor.commands.focus?.();
        suppressedEditorTransactionCountRef.current += 1;
        editor.commands.undo();
        setObservedHistory({ canUndo: false, canRedo: true });
      },
      onRedo: () => {
        editor.commands.focus?.();
        suppressedEditorTransactionCountRef.current += 1;
        editor.commands.redo();
        setObservedHistory({ canUndo: true, canRedo: false });
      },
    };
  }, [input.active, input.editor, input.id, input.label, input.priority, input.readOnly, lastFocusedAt, observedHistory, version]);

  useWorkspaceUndoScope(scope);
}
