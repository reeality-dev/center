import { type CSSProperties } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";

import { WORKSPACE_NAV_LINK_CLASS } from "./WorkspaceButton.js";
import { mutedStyle } from "./workspaceChromeStyles.js";

const frameShellStyle: CSSProperties = {
  border: "1px solid rgba(148, 163, 184, 0.22)",
  background: "rgba(15, 23, 42, 0.45)",
  display: "grid",
  gap: "0.65rem",
  minHeight: "32rem",
  padding: "0.65rem",
};

const iframeStyle: CSSProperties = {
  width: "100%",
  minHeight: "70vh",
  border: "1px solid rgba(148, 163, 184, 0.16)",
  background: "#ffffff",
};

const addressBarStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr) auto",
  gap: "0.5rem",
  alignItems: "center",
  padding: "0.4rem 0.5rem",
  border: "1px solid rgba(148, 163, 184, 0.22)",
  background: "rgba(2, 6, 23, 0.65)",
};

const addressInputStyle: CSSProperties = {
  width: "100%",
  minWidth: 0,
  border: "1px solid rgba(148, 163, 184, 0.18)",
  background: "rgba(15, 23, 42, 0.85)",
  color: "#e2e8f0",
  font: "inherit",
  fontSize: "0.82rem",
  padding: "0.3rem 0.45rem",
};

const previewContentLayoutStyle: CSSProperties = {
  display: "grid",
  gap: "0.65rem",
  gridTemplateColumns: "repeat(auto-fit, minmax(18rem, 1fr))",
  alignItems: "start",
};

const previewFrameColumnStyle: CSSProperties = {
  minWidth: 0,
  display: "grid",
  gap: "0.65rem",
};

const previewInspectorStyle: CSSProperties = {
  border: "1px solid rgba(148, 163, 184, 0.18)",
  background: "rgba(2, 6, 23, 0.55)",
  minWidth: 0,
  padding: "0.65rem",
  display: "grid",
  gap: "0.55rem",
};

const fileLinkRowStyle: CSSProperties = {
  border: "1px solid rgba(148, 163, 184, 0.16)",
  background: "rgba(15, 23, 42, 0.58)",
  padding: "0.5rem",
  display: "grid",
  gap: "0.35rem",
};

const fileLinkCodeStyle: CSSProperties = {
  color: "#e2e8f0",
  fontSize: "0.78rem",
  lineHeight: 1.4,
  wordBreak: "break-word",
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
};

export function CenterWorkspacePreviewSurface({
  previewTarget,
  onOpenFiles,
  onOpenFileLink,
  onOpenRuns,
}: {
  previewTarget?: { previewUrl?: string; label?: string; fileLinks?: string[] } | null;
  onOpenFiles: () => void;
  onOpenFileLink?: (fileLink: string) => void;
  onOpenRuns: () => void;
}) {
  const previewUrl = previewTarget?.previewUrl?.trim() || "";
  const fileLinks = previewTarget?.fileLinks ?? [];

  if (previewUrl !== "") {
    return (
      <section aria-label="Workspace preview surface" style={frameShellStyle}>
        <div style={previewContentLayoutStyle}>
          <div style={previewFrameColumnStyle}>
            <div style={addressBarStyle}>
              <span style={{ ...mutedStyle(), margin: 0, fontSize: "0.78rem" }}>Preview</span>
              <input
                aria-label="Preview address"
                readOnly
                value={previewUrl}
                style={addressInputStyle}
              />
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`${WORKSPACE_NAV_LINK_CLASS} no-underline`}
              >
                Open in tab
              </a>
            </div>
            {previewTarget?.label ? (
              <p style={{ ...mutedStyle(), margin: 0, fontSize: "0.82rem" }}>
                {previewTarget.label}
              </p>
            ) : null}
            <p style={{ ...mutedStyle(), margin: 0, maxWidth: "56rem" }}>
              Host Center chrome stays outside this frame. The workspace preview is isolated behind
              the iframe boundary below.
            </p>
            <iframe
              key={previewUrl}
              title="Workspace preview"
              src={previewUrl}
              sandbox="allow-downloads allow-forms allow-modals allow-popups allow-same-origin allow-scripts"
              style={iframeStyle}
            />
          </div>
          {fileLinks.length > 0 ? (
            <aside aria-label="Underlying files" style={previewInspectorStyle}>
              <div style={{ display: "grid", gap: "0.2rem" }}>
                <strong style={{ color: "#e2e8f0", fontSize: "0.86rem" }}>Files</strong>
                <p style={{ ...mutedStyle(), margin: 0, fontSize: "0.82rem" }}>
                  Underlying generated-file paths carried with this preview target.
                </p>
              </div>
              {fileLinks.map((fileLink) => (
                <div key={fileLink} style={fileLinkRowStyle}>
                  <code style={fileLinkCodeStyle}>{fileLink}</code>
                  {onOpenFileLink ? (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                      <WorkspaceButton type="button" appearance="primary" onClick={() => onOpenFileLink(fileLink)}>
                        Open folder
                      </WorkspaceButton>
                    </div>
                  ) : null}
                </div>
              ))}
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                <WorkspaceButton type="button" appearance="primary" onClick={onOpenFiles}>
                  Open Files
                </WorkspaceButton>
              </div>
            </aside>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section aria-label="Workspace preview surface" style={frameShellStyle}>
      <div style={{ display: "grid", gap: "0.35rem" }}>
        <strong style={{ color: "#e2e8f0", fontSize: "0.95rem" }}>No preview selected yet.</strong>
        <p style={{ ...mutedStyle(), margin: 0, maxWidth: "44rem" }}>
          Open a previewable run output or choose files to inspect.
        </p>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.55rem" }}>
        <WorkspaceButton type="button" appearance="primary" onClick={onOpenFiles}>
          Open Files
        </WorkspaceButton>
        <WorkspaceButton type="button" appearance="primary" onClick={onOpenRuns}>
          Open patchboard
        </WorkspaceButton>
      </div>
    </section>
  );
}
