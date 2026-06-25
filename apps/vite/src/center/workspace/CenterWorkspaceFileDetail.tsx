import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import { useEffect, useState, type CSSProperties } from "react";

import { WorkspaceButton } from "@/core/components/Button.js";

import { buildWorkspaceFilesPath } from "./parseWorkspacePath.js";
import { useCenterSession } from "./CenterSessionContext.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import { WorkspaceEntityMetadataTable } from "./WorkspaceEntityMetadataTable.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";

type WorkspaceFileDetailPayload = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  uploaded: boolean;
  author: string;
  collaborationVisibility?: "private" | "public";
  collaborationReadOnly?: boolean;
  collaborationAudience?: "everyone";
  collaborationSharedAt?: string;
  entityMetadata?: unknown;
  canDelete?: boolean;
  canRename?: boolean;
};
type WorkspaceFileTextPreviewPayload = {
  contentType: string;
  text: string;
  truncated: boolean;
};

const muted: CSSProperties = { color: "#94a3b8", fontSize: "0.9rem" };

const boxStyle: CSSProperties = {
  border: "1px solid #252528",
  borderRadius: "0.4rem",
  background: "rgba(15, 23, 42, 0.6)",
  padding: "0.6rem 0.7rem",
};
const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "0.55rem 0.65rem",
  borderRadius: "0.375rem",
  border: "1px solid #252528",
  background: "rgba(15, 23, 42, 0.9)",
  color: "#e2e8f0",
  font: "inherit",
};
function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function splitFilePath(fileName: string): string[] {
  return fileName.split("/").filter(Boolean);
}

function supportsInlinePreview(contentType: string): boolean {
  return (
    contentType.startsWith("text/") ||
    contentType === "application/json" ||
    contentType === "application/markdown"
  );
}

export function CenterWorkspaceFileDetail({
  fileId,
  contractSessionId,
  currentFolder,
  navigate,
}: {
  fileId: string;
  contractSessionId?: string | null;
  currentFolder?: string;
  navigate?: (pathname: string, search?: string) => void;
}) {
  const { isAuthReady, isAuthenticated } = useCenterSession();
  const [editablePath, setEditablePath] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<"idle" | "saving" | "deleting">("idle");
  const query = useActionQuery<
    "center.workspace.files.get",
    { fileId: string; contractSessionId?: string },
    WorkspaceFileDetailPayload
  >(
    "center.workspace.files.get",
    { fileId, contractSessionId: contractSessionId ?? undefined },
    {
      enabled: isAuthReady && isAuthenticated && fileId.trim() !== "",
    },
  );
  const previewQuery = useActionQuery<
    "center.workspace.files.previewText",
    { fileId: string; contractSessionId?: string },
    WorkspaceFileTextPreviewPayload
  >(
    "center.workspace.files.previewText",
    { fileId, contractSessionId: contractSessionId ?? undefined },
    {
      enabled:
        isAuthReady &&
        isAuthenticated &&
        fileId.trim() !== "" &&
        query.data != null &&
        supportsInlinePreview(query.data.contentType),
    },
  );

  useEffect(() => {
    setEditablePath(query.data?.fileName ?? "");
  }, [query.data?.fileName, fileId]);

  if (!isAuthReady) {
    return <WorkspaceInlineLoading label="Loading session" style={{ margin: 0 }} />;
  }
  if (!isAuthenticated) {
    return null;
  }
  if (query.isLoading) {
    return <WorkspaceInlineLoading label="Loading file" style={{ margin: 0 }} />;
  }
  if (query.error) {
    return <WorkspaceErrorToast actionName="workspace.files.detail" message={query.error.message} />;
  }
  if (query.data == null) {
    return <WorkspaceErrorToast actionName="workspace.files.detail" message="File not found." />;
  }

  const file = query.data;
  const pathSegments = splitFilePath(file.fileName);

  async function savePath() {
    setBusy("saving");
    setNotice(null);
    try {
      const updated = (await runAction({
        action: "center.workspace.files.update",
        opts: {
          fileId,
          fileName: editablePath,
        },
      })) as WorkspaceFileDetailPayload;
      setEditablePath(updated.fileName);
      setNotice(`Saved ${updated.fileName}.`);
      await query.refetch();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy("idle");
    }
  }

  async function deleteCurrentFile() {
    if (!window.confirm(`Delete ${file.fileName}?`)) {
      return;
    }
    setBusy("deleting");
    setNotice(null);
    try {
      await runAction({
        action: "center.workspace.files.delete",
        opts: {
          fileId,
        },
      });
      navigate?.(buildWorkspaceFilesPath(currentFolder));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
      setBusy("idle");
    }
  }

  return (
    <div style={{ maxWidth: "48rem", display: "flex", flexDirection: "column", gap: "0.65rem" }}>
      <div>
        <h2 style={{ fontSize: "1.05rem", fontWeight: 600, margin: 0 }}>
          {pathSegments[pathSegments.length - 1] ?? file.fileName}
        </h2>
        <p
          style={{
            ...muted,
            margin: "0.25rem 0 0",
            fontSize: "0.82rem",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
            wordBreak: "break-all",
          }}
        >
          {file.fileName}
        </p>
      </div>

      <dl
        style={{
          display: "grid",
          gridTemplateColumns: "auto 1fr",
          gap: "0.25rem 0.85rem",
          margin: 0,
          fontSize: "0.92rem",
        }}
      >
        <dt style={muted}>Type</dt>
        <dd style={{ margin: 0 }}>{file.contentType || "unknown"}</dd>
        <dt style={muted}>Size</dt>
        <dd style={{ margin: 0 }}>{formatBytes(file.size)}</dd>
        <dt style={muted}>Author</dt>
        <dd style={{ margin: 0 }}>{file.author}</dd>
        <dt style={muted}>Visibility</dt>
        <dd style={{ margin: 0 }}>
          {file.collaborationVisibility === "public" ? "Public collaboration file" : "Private workspace file"}
        </dd>
        {file.collaborationVisibility === "public" ? (
          <>
            <dt style={muted}>Access</dt>
            <dd style={{ margin: 0 }}>
              {file.collaborationReadOnly ? "Read-only public file" : "Public"}
            </dd>
          </>
        ) : null}
      </dl>

      {file.entityMetadata ? <WorkspaceEntityMetadataTable metadata={file.entityMetadata} /> : null}

      {file.collaborationVisibility === "public" ? (
        <div style={boxStyle}>
          <strong style={{ color: "#e2e8f0", fontSize: "0.9rem" }}>Public collaboration warning</strong>
          <p style={{ ...muted, margin: "0.35rem 0 0" }}>
            This file was shared into an `everyone` collaboration flow, so it now stays public and read-only.
            {file.canDelete === true
              ? " You can still delete it because you created the public share."
              : " Only the user who shared it publicly can delete it."}
          </p>
        </div>
      ) : null}

      <div style={boxStyle}>
        <label htmlFor="center-file-path" style={{ ...muted, display: "block", marginBottom: "0.3rem", fontSize: "0.78rem" }}>
          Path
        </label>
        <input
          id="center-file-path"
          value={editablePath}
          onChange={(event) => setEditablePath(event.currentTarget.value)}
          style={{ ...inputStyle, marginBottom: "0.5rem" }}
          disabled={file.canRename === false}
        />
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
          <WorkspaceButton
            type="button"
            appearance={busy === "idle" ? "fileFormPrimary" : "fileFormSecondary"}
            onClick={() => void savePath()}
            disabled={busy !== "idle" || file.canRename === false}
          >
            {busy === "saving" ? "Saving…" : "Save"}
          </WorkspaceButton>
          <WorkspaceButton
            type="button"
            appearance={busy === "idle" ? "fileFormDanger" : "fileFormSecondary"}
            onClick={() => void deleteCurrentFile()}
            disabled={busy !== "idle" || file.canDelete === false}
          >
            {busy === "deleting" ? "Deleting…" : "Delete"}
          </WorkspaceButton>
        </div>
        {notice ? (
          <p
            style={{
              marginBottom: 0,
              color: notice.startsWith("Saved ") ? "var(--center-brand-jade)" : "var(--center-brand-rose)",
            }}
            role="status"
          >
            {notice}
          </p>
        ) : null}
      </div>

      <div style={boxStyle}>
        <div style={{ ...muted, marginBottom: "0.3rem", fontSize: "0.78rem" }}>Preview</div>
        {supportsInlinePreview(file.contentType) ? (
          previewQuery.isLoading ? (
            <p style={{ margin: 0, color: "#e2e8f0" }}>Loading preview…</p>
          ) : previewQuery.error ? (
            <WorkspaceErrorToast actionName="workspace.files.preview" message={previewQuery.error.message} />
          ) : (
            <div>
              <pre
                style={{
                  margin: 0,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                  fontSize: "0.84rem",
                  color: "#e2e8f0",
                }}
              >
                {previewQuery.data?.text ?? ""}
              </pre>
              {previewQuery.data?.truncated ? (
                <p style={{ ...muted, marginBottom: 0, fontSize: "0.78rem" }}>Truncated.</p>
              ) : null}
            </div>
          )
        ) : (
          <p style={{ margin: 0, color: "#64748b", fontSize: "0.88rem" }}>Not previewable.</p>
        )}
      </div>
    </div>
  );
}
