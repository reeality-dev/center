import { useEffect, useMemo } from "react";

export type SurfacedCtxEntry<T> = {
  ctx: T;
  meta: {
    key: string;
    source?: string;
    pathname?: string;
    updatedAt: string;
  };
};

export type SurfacedCtxRegistry = Record<string, SurfacedCtxEntry<unknown>>;

export type UseSurfacedCtxOptions = {
  enabled?: boolean;
  source?: string;
};

declare global {
  interface Window {
    __surfacedCtx?: SurfacedCtxRegistry;
  }
}

function ensureSurfacedCtxRegistry(): SurfacedCtxRegistry {
  window.__surfacedCtx ??= {};
  return window.__surfacedCtx;
}

/**
 * Surfaces browser-readable state on `window.__surfacedCtx` for agent inspection.
 * React state/context remains the source of truth.
 */
export function useSurfacedCtx<T>(key: string, ctx: T, options: UseSurfacedCtxOptions = {}): void {
  const enabled = options.enabled ?? true;
  const source = options.source?.trim() || undefined;

  const entry = useMemo<SurfacedCtxEntry<T> | null>(() => {
    if (!enabled) return null;
    return {
      ctx,
      meta: {
        key,
        source,
        pathname: typeof window === "undefined" ? undefined : window.location.pathname,
        updatedAt: new Date().toISOString(),
      },
    };
  }, [ctx, enabled, key, source]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const registry = ensureSurfacedCtxRegistry();
    if (entry == null) {
      delete registry[key];
      return;
    }
    registry[key] = entry;
    return () => {
      if (window.__surfacedCtx?.[key] === entry) {
        delete window.__surfacedCtx[key];
      }
    };
  }, [entry, key]);
}
