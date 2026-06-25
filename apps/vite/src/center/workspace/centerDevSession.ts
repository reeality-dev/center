const CENTER_DEV_CLERK_USER_STORAGE_KEY = "center.dev.clerkUserId";
const CENTER_DEV_CLERK_OVERRIDE_STORAGE_KEY = "center.dev.overrideClerkSession";
export const CENTER_DEV_SESSION_CHANGE_EVENT = "center:dev-session-change";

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

function sessionStorageOrNull(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function notifyCenterDevSessionChanged(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new Event(CENTER_DEV_SESSION_CHANGE_EVENT));
}

export function readCenterDevClerkUserId(): string | null {
  const sessionValue = sessionStorageOrNull()?.getItem(CENTER_DEV_CLERK_USER_STORAGE_KEY)?.trim() ?? "";
  if (sessionValue) {
    return sessionValue;
  }
  const localValue = localStorageOrNull()?.getItem(CENTER_DEV_CLERK_USER_STORAGE_KEY)?.trim() ?? "";
  return localValue || null;
}

export function writeCenterDevClerkUserId(clerkUserId: string): void {
  const trimmed = clerkUserId.trim();
  const sessionStorage = sessionStorageOrNull();
  const localStorage = localStorageOrNull();
  if (!sessionStorage && !localStorage) {
    return;
  }
  if (trimmed === "") {
    sessionStorage?.removeItem(CENTER_DEV_CLERK_USER_STORAGE_KEY);
    localStorage?.removeItem(CENTER_DEV_CLERK_USER_STORAGE_KEY);
    notifyCenterDevSessionChanged();
    return;
  }
  sessionStorage?.setItem(CENTER_DEV_CLERK_USER_STORAGE_KEY, trimmed);
  localStorage?.setItem(CENTER_DEV_CLERK_USER_STORAGE_KEY, trimmed);
  notifyCenterDevSessionChanged();
}

export function readCenterDevClerkOverride(): boolean {
  return (
    sessionStorageOrNull()?.getItem(CENTER_DEV_CLERK_OVERRIDE_STORAGE_KEY) === "1" ||
    localStorageOrNull()?.getItem(CENTER_DEV_CLERK_OVERRIDE_STORAGE_KEY) === "1"
  );
}

export function writeCenterDevClerkOverride(enabled: boolean): void {
  const sessionStorage = sessionStorageOrNull();
  const localStorage = localStorageOrNull();
  if (!sessionStorage && !localStorage) {
    return;
  }
  if (enabled) {
    sessionStorage?.setItem(CENTER_DEV_CLERK_OVERRIDE_STORAGE_KEY, "1");
    localStorage?.setItem(CENTER_DEV_CLERK_OVERRIDE_STORAGE_KEY, "1");
    notifyCenterDevSessionChanged();
    return;
  }
  sessionStorage?.removeItem(CENTER_DEV_CLERK_OVERRIDE_STORAGE_KEY);
  localStorage?.removeItem(CENTER_DEV_CLERK_OVERRIDE_STORAGE_KEY);
  notifyCenterDevSessionChanged();
}

export function clearCenterDevClerkUserId(): void {
  const sessionStorage = sessionStorageOrNull();
  sessionStorage?.removeItem(CENTER_DEV_CLERK_USER_STORAGE_KEY);
  sessionStorage?.removeItem(CENTER_DEV_CLERK_OVERRIDE_STORAGE_KEY);
  const localStorage = localStorageOrNull();
  localStorage?.removeItem(CENTER_DEV_CLERK_USER_STORAGE_KEY);
  localStorage?.removeItem(CENTER_DEV_CLERK_OVERRIDE_STORAGE_KEY);
  notifyCenterDevSessionChanged();
}
