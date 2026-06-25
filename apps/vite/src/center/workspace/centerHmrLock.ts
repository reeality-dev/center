import { useEffect, useState } from "react";

const CENTER_HMR_LOCK_STORAGE_KEY = "center.dev.hmrLock";
const CENTER_HMR_BLOCKED_UPDATES_STORAGE_KEY = "center.dev.hmrBlockedUpdatesWaiting";
const CENTER_HMR_LOCK_CHANGE_EVENT = "center:hmr-lock-change";
const CENTER_HMR_LOCK_NOTICE_MIN_INTERVAL_MS = 2_000;
const CENTER_HMR_INITIAL_LOAD_GRACE_MS = 10_000;

const centerHmrLockGlobal = globalThis as typeof globalThis & {
  __centerHmrLockLastNoticeAt?: number;
  __centerHmrLockGuardsInstalled?: boolean;
  __centerHmrLockReloadPatched?: boolean;
  __centerHmrLockOriginalReload?: (this: Location) => void;
  __centerHmrBlockedUpdatesWaiting?: boolean;
  __centerHmrLockPageLoadedAt?: number;
};

type CenterHmrLockStatus = {
  locked: boolean;
  blockedUpdatesWaiting: boolean;
};

function localStorageOrNull(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readCenterHmrLockStatus(): CenterHmrLockStatus {
  return {
    locked: readCenterHmrLockEnabled(),
    blockedUpdatesWaiting: readCenterHmrBlockedUpdatesWaiting(),
  };
}

function dispatchCenterHmrLockChange(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(
    new CustomEvent<CenterHmrLockStatus>(CENTER_HMR_LOCK_CHANGE_EVENT, {
      detail: readCenterHmrLockStatus(),
    }),
  );
}

function clearCenterHmrBlockedUpdatesWaiting(): void {
  centerHmrLockGlobal.__centerHmrBlockedUpdatesWaiting = false;
  localStorageOrNull()?.removeItem(CENTER_HMR_BLOCKED_UPDATES_STORAGE_KEY);
}

function markCenterHmrBlockedUpdatesWaiting(): void {
  if (readCenterHmrBlockedUpdatesWaiting()) {
    return;
  }
  centerHmrLockGlobal.__centerHmrBlockedUpdatesWaiting = true;
  localStorageOrNull()?.setItem(CENTER_HMR_BLOCKED_UPDATES_STORAGE_KEY, "1");
  dispatchCenterHmrLockChange();
}

function logCenterHmrLockNotice(message: string, force = false): void {
  const now = Date.now();
  if (
    !force &&
    centerHmrLockGlobal.__centerHmrLockLastNoticeAt != null &&
    now - centerHmrLockGlobal.__centerHmrLockLastNoticeAt < CENTER_HMR_LOCK_NOTICE_MIN_INTERVAL_MS
  ) {
    return;
  }
  centerHmrLockGlobal.__centerHmrLockLastNoticeAt = now;
  console.warn(
    `[center] ${message} If you're an agent, tell the human that the UI may be intentionally stale while the HMR lock is enabled.`,
  );
}

export function readCenterHmrLockEnabled(): boolean {
  return localStorageOrNull()?.getItem(CENTER_HMR_LOCK_STORAGE_KEY) === "1";
}

function readCenterHmrLockPageLoadedAt(): number {
  const existing = centerHmrLockGlobal.__centerHmrLockPageLoadedAt;
  if (typeof existing === "number") {
    return existing;
  }
  const now = Date.now();
  centerHmrLockGlobal.__centerHmrLockPageLoadedAt = now;
  return now;
}

function isCenterHmrLockInInitialLoadGracePeriod(): boolean {
  return Date.now() - readCenterHmrLockPageLoadedAt() < CENTER_HMR_INITIAL_LOAD_GRACE_MS;
}

function isCenterHmrLockActive(): boolean {
  return readCenterHmrLockEnabled() && !isCenterHmrLockInInitialLoadGracePeriod();
}

export function readCenterHmrBlockedUpdatesWaiting(): boolean {
  return (
    centerHmrLockGlobal.__centerHmrBlockedUpdatesWaiting === true ||
    localStorageOrNull()?.getItem(CENTER_HMR_BLOCKED_UPDATES_STORAGE_KEY) === "1"
  );
}

export function setCenterHmrLockEnabled(
  locked: boolean,
  options?: {
    announce?: boolean;
    reloadOnUnlock?: boolean;
  },
): boolean {
  const storage = localStorageOrNull();
  if (storage) {
    if (locked) {
      storage.setItem(CENTER_HMR_LOCK_STORAGE_KEY, "1");
    } else {
      storage.removeItem(CENTER_HMR_LOCK_STORAGE_KEY);
    }
  }

  clearCenterHmrBlockedUpdatesWaiting();
  dispatchCenterHmrLockChange();

  if (options?.announce !== false) {
    if (locked) {
      logCenterHmrLockNotice("HMR lock enabled. Hot module updates are being blocked.");
    } else {
      console.info("[center] HMR lock disabled. Hot module updates can apply again.");
    }
  }

  if (!locked && options?.reloadOnUnlock && typeof window !== "undefined") {
    window.setTimeout(() => {
      window.location.reload();
    }, 0);
  }

  return locked;
}

export function reloadCenterHmrPage(options?: {
  clearBlockedUpdatesWaiting?: boolean;
}): void {
  if (typeof window === "undefined") {
    return;
  }

  if (options?.clearBlockedUpdatesWaiting !== false) {
    clearCenterHmrBlockedUpdatesWaiting();
    dispatchCenterHmrLockChange();
  }

  const originalReload = centerHmrLockGlobal.__centerHmrLockOriginalReload;
  if (typeof originalReload === "function") {
    originalReload.call(window.location);
    return;
  }

  window.location.href = window.location.href;
}

export function blockCenterHmrUpdatePayload(payload: unknown): boolean {
  if (!isCenterHmrLockActive()) {
    return false;
  }
  if (typeof payload !== "object" || payload == null) {
    return false;
  }

  const updates = (payload as { updates?: unknown[] }).updates;
  if (Array.isArray(updates) && updates.length > 0) {
    updates.splice(0, updates.length);
    markCenterHmrBlockedUpdatesWaiting();
  }

  logCenterHmrLockNotice("Blocked a Vite hot update.");
  return true;
}

export function noteCenterHmrFullReloadBlocked(): void {
  markCenterHmrBlockedUpdatesWaiting();
  logCenterHmrLockNotice("Blocked a Vite full reload.");
}

export function subscribeCenterHmrLock(listener: (status: CenterHmrLockStatus) => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const notify = () => {
    listener(readCenterHmrLockStatus());
  };
  const onStorage = (event: StorageEvent) => {
    if (
      event.key != null &&
      event.key !== CENTER_HMR_LOCK_STORAGE_KEY &&
      event.key !== CENTER_HMR_BLOCKED_UPDATES_STORAGE_KEY
    ) {
      return;
    }
    notify();
  };
  const onChange = () => {
    notify();
  };

  window.addEventListener("storage", onStorage);
  window.addEventListener(CENTER_HMR_LOCK_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CENTER_HMR_LOCK_CHANGE_EVENT, onChange);
  };
}

export function useCenterHmrLockEnabled(): boolean {
  const [locked, setLocked] = useState<boolean>(() => readCenterHmrLockEnabled());

  useEffect(() => subscribeCenterHmrLock((status) => setLocked(status.locked)), []);

  return locked;
}

export function useCenterHmrBlockedUpdatesWaiting(): boolean {
  const [blockedUpdatesWaiting, setBlockedUpdatesWaiting] = useState<boolean>(() =>
    readCenterHmrBlockedUpdatesWaiting(),
  );

  useEffect(
    () => subscribeCenterHmrLock((status) => setBlockedUpdatesWaiting(status.blockedUpdatesWaiting)),
    [],
  );

  return blockedUpdatesWaiting;
}

export function installCenterHmrLockGuards(): void {
  if (!import.meta.hot || centerHmrLockGlobal.__centerHmrLockGuardsInstalled) {
    return;
  }

  if (typeof window !== "undefined" && !centerHmrLockGlobal.__centerHmrLockReloadPatched) {
    const locationProto = Object.getPrototypeOf(window.location) as {
      reload?: (this: Location) => void;
    };
    const originalReload = locationProto.reload;
    if (typeof originalReload === "function") {
      centerHmrLockGlobal.__centerHmrLockOriginalReload = originalReload;
      const patchedReload = function patchedCenterLocationReload(this: Location): void {
        if (isCenterHmrLockActive()) {
          noteCenterHmrFullReloadBlocked();
          return;
        }
        originalReload.call(this);
      };
      try {
        Object.defineProperty(locationProto, "reload", {
          configurable: true,
          value: patchedReload,
        });
        centerHmrLockGlobal.__centerHmrLockReloadPatched = true;
      } catch {
        try {
          locationProto.reload = patchedReload;
          centerHmrLockGlobal.__centerHmrLockReloadPatched = true;
        } catch {
          // Ignore if the browser locks down Location.prototype.reload.
        }
      }
    }
  }

  centerHmrLockGlobal.__centerHmrLockGuardsInstalled = true;

  import.meta.hot.on("vite:beforeUpdate", (payload) => {
    blockCenterHmrUpdatePayload(payload);
  });
  import.meta.hot.on("vite:beforeFullReload", () => {
    if (isCenterHmrLockActive()) {
      noteCenterHmrFullReloadBlocked();
    }
  });

  if (readCenterHmrLockEnabled()) {
    logCenterHmrLockNotice(
      isCenterHmrLockInInitialLoadGracePeriod()
        ? "HMR lock restored from localStorage. Hot module updates stay allowed for the first 5 seconds after load."
        : "HMR lock restored from localStorage. Hot module updates are being blocked.",
      true,
    );
  }
}
