import type { ReactNode } from "react";

import { DevComponent } from "./DevComponent.js";

export type WorkspaceEntityDropPreviewContent = {
  title: ReactNode;
  description?: ReactNode;
  entityLabel?: ReactNode;
  icon?: ReactNode;
  tabLabel?: string;
  railLabel?: string;
};

export function WorkspaceEntityDropPreview({
  preview,
}: {
  preview: WorkspaceEntityDropPreviewContent;
}) {
  return (
    <DevComponent name="WorkspaceEntityDropPreview">
      <div className="pointer-events-none flex min-h-0 flex-1 items-center justify-center p-4">
        <div className="flex w-full max-w-[22rem] items-center gap-3 rounded-2xl border border-[rgba(34,211,238,0.72)] bg-[rgba(8,13,22,0.92)] px-4 py-3 text-left shadow-[0_18px_44px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.08)]">
          {preview.icon != null ? (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[rgba(34,211,238,0.14)] text-[var(--workspace-accent-cyan)]">
              {preview.icon}
            </div>
          ) : null}
          <div className="grid min-w-0 gap-1">
            <div className="text-[0.78rem] font-semibold text-[var(--workspace-text)]">
              {preview.title}
            </div>
            {preview.entityLabel != null ? (
              <div className="truncate text-[0.72rem] text-[var(--workspace-text-soft)]">
                {preview.entityLabel}
              </div>
            ) : null}
            {preview.description != null ? (
              <div className="text-[0.68rem] leading-snug text-[var(--workspace-text-muted)]">
                {preview.description}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </DevComponent>
  );
}
