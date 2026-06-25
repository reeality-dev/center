export const INTERNAL_UI_READY_MESSAGE_TYPE = "center-internal-ui-preview-ready";
export const INTERNAL_UI_READY_ATTRIBUTE = "data-center-internal-ui-ready";
export const INTERNAL_UI_PENDING_ATTRIBUTE = "data-center-internal-ui-pending";
const INTERNAL_UI_PENDING_SELECTOR = `[${INTERNAL_UI_PENDING_ATTRIBUTE}="1"]`;

type WaitForInternalUiPreviewConditionArgs = {
  attributeFilter?: string[];
  characterData?: boolean;
  isReady: () => boolean;
  onReady: () => void;
};

export function waitForInternalUiPreviewSettle(callback: () => void) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  let cancelled = false;
  let firstFrame = 0;
  let secondFrame = 0;
  let fontTimeout = 0;

  const waitForFonts = async () => {
    if (!("fonts" in document) || !document.fonts?.ready) return;
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((resolve) => {
          fontTimeout = window.setTimeout(resolve, 2_000);
        }),
      ]);
    } catch {}
  };

  void waitForFonts().then(() => {
    if (cancelled) return;
    firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        if (cancelled) return;
        callback();
      });
    });
  });

  return () => {
    cancelled = true;
    window.cancelAnimationFrame(firstFrame);
    window.cancelAnimationFrame(secondFrame);
    window.clearTimeout(fontTimeout);
  };
}

function hasActiveInternalUiPreviewDescendantPendingState() {
  if (typeof document === "undefined") {
    return false;
  }

  const pendingNodes = Array.from(document.querySelectorAll(INTERNAL_UI_PENDING_SELECTOR));
  return pendingNodes.some(
    (node) => node !== document.documentElement && node !== document.body,
  );
}

export function waitForInternalUiPreviewCondition(
  args: WaitForInternalUiPreviewConditionArgs,
) {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  let cancelled = false;
  let observer: MutationObserver | null = null;
  let checkFrame = 0;
  let completed = false;

  const stopObserver = () => {
    observer?.disconnect();
    observer = null;
    window.cancelAnimationFrame(checkFrame);
    checkFrame = 0;
  };

  const finish = () => {
    if (cancelled || completed || !args.isReady()) return;
    completed = true;
    stopObserver();
    args.onReady();
  };

  const queueFinish = () => {
    if (checkFrame) {
      window.cancelAnimationFrame(checkFrame);
    }
    checkFrame = window.requestAnimationFrame(() => {
      checkFrame = 0;
      finish();
    });
  };

  const startObserver = () => {
    if (observer || !document.documentElement) return;
    observer = new MutationObserver(() => {
      queueFinish();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      childList: true,
      characterData: args.characterData ?? false,
      subtree: true,
      ...(args.attributeFilter ? { attributeFilter: args.attributeFilter } : {}),
    });
  };

  const settleCleanup = waitForInternalUiPreviewSettle(() => {
    if (args.isReady()) {
      finish();
      return;
    }
    startObserver();
    queueFinish();
  });

  return () => {
    cancelled = true;
    stopObserver();
    settleCleanup();
  };
}

export function waitForInternalUiPreviewReady(callback: () => void) {
  return waitForInternalUiPreviewCondition({
    attributeFilter: [INTERNAL_UI_PENDING_ATTRIBUTE],
    isReady: () => !hasActiveInternalUiPreviewDescendantPendingState(),
    onReady: callback,
  });
}
