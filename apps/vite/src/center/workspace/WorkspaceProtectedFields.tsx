import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  findCenterProtectedFieldDefinition,
  type CenterProtectedFieldRef,
} from "@center/center/workspace/workspaceProtectedFields";

import {
  canUseCenterPasskeyPrfUnlock,
  hasCenterPasskeyPrfCredential,
  verifyCenterPasskeyPrfUnlock,
} from "./workspacePasskeyPrfUnlock.js";

const WORKSPACE_PROTECTED_FIELDS_UNLOCK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const WORKSPACE_PROTECTED_FIELDS_LOCAL_GRANT_KEY = "center.protectedFields.unlockGrant.v1";

type WorkspaceProtectedFieldsLocalGrant = {
  version: 1;
  credentialId: string;
  issuedAt: number;
  expiresAt: number;
};

type WorkspaceProtectedFieldsContextValue = {
  unlocked: boolean;
  unlockExpiresAt: number | null;
  unlockError: string | null;
  unlocking: boolean;
  canUsePasskeyUnlock: boolean;
  hasPasskeyCredential: boolean;
  unlock: () => Promise<boolean>;
  lock: () => void;
  navigate: (pathname: string, search?: string) => void;
};

const WorkspaceProtectedFieldsContext =
  createContext<WorkspaceProtectedFieldsContextValue | null>(null);

function protectedFieldErrorMessage(error: unknown): string {
  return error instanceof Error && error.message.trim() !== ""
    ? error.message
    : "Unable to unlock protected fields.";
}

function readLocalUnlockGrant(): WorkspaceProtectedFieldsLocalGrant | null {
  if (typeof localStorage === "undefined") {
    return null;
  }
  try {
    const raw = localStorage.getItem(WORKSPACE_PROTECTED_FIELDS_LOCAL_GRANT_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<WorkspaceProtectedFieldsLocalGrant>;
    if (
      parsed.version === 1 &&
      typeof parsed.credentialId === "string" &&
      typeof parsed.issuedAt === "number" &&
      typeof parsed.expiresAt === "number" &&
      Number.isFinite(parsed.issuedAt) &&
      Number.isFinite(parsed.expiresAt) &&
      parsed.expiresAt > Date.now()
    ) {
      return {
        version: 1,
        credentialId: parsed.credentialId,
        issuedAt: parsed.issuedAt,
        expiresAt: parsed.expiresAt,
      };
    }
  } catch {
    // Ignore malformed local grant records.
  }
  try {
    localStorage.removeItem(WORKSPACE_PROTECTED_FIELDS_LOCAL_GRANT_KEY);
  } catch {
    // Ignore localStorage write failures.
  }
  return null;
}

function writeLocalUnlockGrant(grant: WorkspaceProtectedFieldsLocalGrant | null): void {
  if (typeof localStorage === "undefined") {
    return;
  }
  try {
    if (grant == null) {
      localStorage.removeItem(WORKSPACE_PROTECTED_FIELDS_LOCAL_GRANT_KEY);
      return;
    }
    localStorage.setItem(WORKSPACE_PROTECTED_FIELDS_LOCAL_GRANT_KEY, JSON.stringify(grant));
  } catch {
    // Ignore localStorage write failures. The in-memory unlock still works for this tab.
  }
}

export function WorkspaceProtectedFieldsProvider({
  navigate,
  children,
}: {
  navigate: (pathname: string, search?: string) => void;
  children: ReactNode;
}) {
  const [unlockExpiresAt, setUnlockExpiresAt] = useState<number | null>(
    () => readLocalUnlockGrant()?.expiresAt ?? null,
  );
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);
  const [credentialRevision, setCredentialRevision] = useState(0);
  const now = Date.now();
  const unlocked = unlockExpiresAt != null && unlockExpiresAt > now;

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const refreshCredentialState = () => {
      setUnlockExpiresAt(readLocalUnlockGrant()?.expiresAt ?? null);
      setCredentialRevision((current) => current + 1);
    };
    window.addEventListener("focus", refreshCredentialState);
    window.addEventListener("storage", refreshCredentialState);
    return () => {
      window.removeEventListener("focus", refreshCredentialState);
      window.removeEventListener("storage", refreshCredentialState);
    };
  }, []);

  useEffect(() => {
    if (unlockExpiresAt == null) {
      return;
    }
    const delay = Math.max(0, unlockExpiresAt - Date.now());
    const timer = window.setTimeout(() => {
      setUnlockExpiresAt((current) => {
        if (current !== unlockExpiresAt) {
          return current;
        }
        writeLocalUnlockGrant(null);
        return null;
      });
    }, delay);
    return () => window.clearTimeout(timer);
  }, [unlockExpiresAt]);

  const unlock = useCallback(async () => {
    setUnlockError(null);
    setUnlocking(true);
    try {
      const verified = await verifyCenterPasskeyPrfUnlock();
      const issuedAt = Date.now();
      const expiresAt = issuedAt + WORKSPACE_PROTECTED_FIELDS_UNLOCK_TTL_MS;
      writeLocalUnlockGrant({
        version: 1,
        credentialId: verified.credentialId,
        issuedAt,
        expiresAt,
      });
      setUnlockExpiresAt(expiresAt);
      setCredentialRevision((current) => current + 1);
      return true;
    } catch (error) {
      setUnlockError(protectedFieldErrorMessage(error));
      setCredentialRevision((current) => current + 1);
      return false;
    } finally {
      setUnlocking(false);
    }
  }, []);

  const lock = useCallback(() => {
    writeLocalUnlockGrant(null);
    setUnlockExpiresAt(null);
    setUnlockError(null);
  }, []);

  const value = useMemo<WorkspaceProtectedFieldsContextValue>(
    () => ({
      unlocked,
      unlockExpiresAt: unlocked ? unlockExpiresAt : null,
      unlockError,
      unlocking,
      canUsePasskeyUnlock: canUseCenterPasskeyPrfUnlock(),
      hasPasskeyCredential: hasCenterPasskeyPrfCredential(),
      unlock,
      lock,
      navigate,
    }),
    [credentialRevision, lock, navigate, unlock, unlockError, unlockExpiresAt, unlocked, unlocking],
  );

  return (
    <WorkspaceProtectedFieldsContext.Provider value={value}>
      {children}
    </WorkspaceProtectedFieldsContext.Provider>
  );
}

export function useWorkspaceProtectedFields(): WorkspaceProtectedFieldsContextValue {
  const value = useContext(WorkspaceProtectedFieldsContext);
  if (!value) {
    throw new Error("useWorkspaceProtectedFields must be used inside WorkspaceProtectedFieldsProvider.");
  }
  return value;
}

export function useWorkspaceProtectedFieldAccess(field: CenterProtectedFieldRef): {
  isProtected: boolean;
  canRead: boolean;
  label: string;
  unlock: WorkspaceProtectedFieldsContextValue["unlock"];
  unlocking: boolean;
  unlockError: string | null;
} {
  const protectedFields = useWorkspaceProtectedFields();
  const definition = findCenterProtectedFieldDefinition(field);
  return {
    isProtected: definition != null,
    // Temporary UI bypass: keep protected-field metadata intact, but show content directly.
    canRead: true,
    label: definition?.label ?? "Protected field",
    unlock: protectedFields.unlock,
    unlocking: protectedFields.unlocking,
    unlockError: protectedFields.unlockError,
  };
}

export function WorkspaceProtectedFieldGate({
  children,
}: {
  field: CenterProtectedFieldRef;
  children: ReactNode;
}) {
  return <>{children}</>;
}
