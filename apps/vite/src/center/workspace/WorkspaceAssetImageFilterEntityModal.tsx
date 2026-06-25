import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { FiExternalLink, FiRefreshCw, FiSave, FiTrash2, FiX } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import {
  type WorkspaceEntityModalEntity,
  useWorkspaceEntityModalRenderer,
} from "./WorkspaceEntityModal.js";
import { WorkspaceInlineLoading } from "./WorkspaceInlineLoading.js";
import {
  WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE,
  parseWorkspaceAssetImageFilterEntityId,
} from "./workspaceAssetImageFilterEntities.js";
import { type WorkspaceAssetImageFilterPlacement } from "./WorkspaceAssetImageFilters.js";
import { buildWorkspaceQueriesPath } from "./parseWorkspacePath.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";

type WorkspaceAssetKind = "character" | "environment" | "object";

type WorkspaceAsset = {
  id: string;
  kind: WorkspaceAssetKind;
  name: string;
  imageFileIds: string[];
  imageFilterPlacements?: WorkspaceAssetImageFilterPlacement[];
};

type WorkspaceAssetsPayload = {
  assets?: WorkspaceAsset[];
};

const modalBodyStyle: CSSProperties = {
  display: "flex",
  flex: 1,
  minHeight: 0,
  flexDirection: "column",
  gap: "0.75rem",
  overflowY: "auto",
  padding: "0.75rem",
};

const fieldLabelStyle: CSSProperties = {
  display: "flex",
  minWidth: 0,
  flexDirection: "column",
  gap: "0.35rem",
  color: "var(--workspace-text-muted)",
  fontSize: "0.72rem",
  fontWeight: 700,
  textTransform: "uppercase",
};

const fieldControlStyle: CSSProperties = {
  boxSizing: "border-box",
  width: "100%",
  minWidth: 0,
  padding: "0.55rem 0.65rem",
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.55rem",
  background: "var(--workspace-panel-soft)",
  color: "var(--workspace-text)",
  font: "inherit",
  fontSize: "0.86rem",
  outline: "none",
};

const metaTextStyle: CSSProperties = {
  margin: 0,
  color: "var(--workspace-text-muted)",
  fontSize: "0.78rem",
};

function assetLabel(asset: WorkspaceAsset): string {
  return asset.name.trim() || asset.kind;
}

function findAssetImageFilter(input: {
  entity: WorkspaceEntityModalEntity;
  assets: readonly WorkspaceAsset[];
}): { asset: WorkspaceAsset; placement: WorkspaceAssetImageFilterPlacement } | null {
  const parts = parseWorkspaceAssetImageFilterEntityId(input.entity.entityId);
  if (!parts) {
    return null;
  }
  const asset = input.assets.find((entry) => entry.id === parts.assetId);
  const placement = asset?.imageFilterPlacements?.find((entry) => entry.id === parts.placementId);
  return asset && placement ? { asset, placement } : null;
}

function WorkspaceAssetImageFilterEntityModalBody({
  entity,
  close,
}: {
  entity: WorkspaceEntityModalEntity;
  close: () => void;
}) {
  const assetsQuery = useActionQuery<"center.workspace.assets.list", Record<string, never>, WorkspaceAssetsPayload>(
    "center.workspace.assets.list",
    {},
  );
  const assets = useMemo(
    () => (Array.isArray(assetsQuery.data?.assets) ? assetsQuery.data.assets : []),
    [assetsQuery.data?.assets],
  );
  const resolved = useMemo(() => findAssetImageFilter({ entity, assets }), [assets, entity]);
  const placement = resolved?.placement ?? null;
  const asset = resolved?.asset ?? null;
  const [draftLabel, setDraftLabel] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isWorking, setIsWorking] = useState(false);

  useEffect(() => {
    setDraftLabel(placement?.label ?? "");
    setStatus(null);
    setError(null);
  }, [placement?.id, placement?.label]);

  async function refreshAssets() {
    await assetsQuery.refetch();
  }

  async function renameFilter() {
    if (!asset || !placement || isWorking) {
      return;
    }
    const label = draftLabel.trim();
    if (!label) {
      setError("Name required.");
      return;
    }
    setIsWorking(true);
    setError(null);
    setStatus("Saving name...");
    try {
      await runAction({
        action: "center.workspace.assets.imageFilters.update",
        opts: {
          assetId: asset.id,
          placementId: placement.id,
          patch: { label },
        },
      });
      await refreshAssets();
      setStatus("Name saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus(null);
    } finally {
      setIsWorking(false);
    }
  }

  async function rerunFilter() {
    if (!asset || !placement || isWorking) {
      return;
    }
    setIsWorking(true);
    setError(null);
    setStatus("Rerunning filter...");
    try {
      await runAction({
        action: "center.workspace.assets.imageFilters.run",
        opts: {
          assetId: asset.id,
          placementId: placement.id,
          force: true,
        },
      });
      await refreshAssets();
      setStatus("Filter rerun.");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus(null);
    } finally {
      setIsWorking(false);
    }
  }

  async function deleteFilter() {
    if (!asset || !placement || isWorking) {
      return;
    }
    setIsWorking(true);
    setError(null);
    setStatus("Deleting filter...");
    try {
      await runAction({
        action: "center.workspace.assets.imageFilters.delete",
        opts: {
          assetId: asset.id,
          placementId: placement.id,
        },
      });
      await refreshAssets();
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatus(null);
    } finally {
      setIsWorking(false);
    }
  }

  if (assetsQuery.isLoading && !assetsQuery.data) {
    return (
      <div style={modalBodyStyle}>
        <WorkspaceInlineLoading label="Loading filter" />
      </div>
    );
  }

  if (!asset || !placement) {
    return (
      <div style={modalBodyStyle}>
        <p style={metaTextStyle}>Filter not found.</p>
      </div>
    );
  }

  return (
    <div style={modalBodyStyle}>
      <p style={metaTextStyle}>{assetLabel(asset)}</p>
      <label style={fieldLabelStyle}>
        Name
        <input
          value={draftLabel}
          disabled={isWorking}
          onChange={(event) => setDraftLabel(event.currentTarget.value)}
          style={fieldControlStyle}
        />
      </label>
      <label style={fieldLabelStyle}>
        Prompt
        <div style={{ ...fieldControlStyle, minHeight: "5.5rem", lineHeight: 1.45, whiteSpace: "pre-wrap" }}>
          {placement.prompt}
        </div>
      </label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
        <WorkspaceButton
          type="button"
          appearance="primary"
          size="sm"
          icon={<FiSave aria-hidden />}
          disabled={isWorking || !draftLabel.trim()}
          onClick={() => void renameFilter()}
        >
          Rename
        </WorkspaceButton>
        <WorkspaceButton
          type="button"
          appearance="chrome"
          size="sm"
          icon={<FiRefreshCw aria-hidden />}
          disabled={isWorking}
          onClick={() => void rerunFilter()}
        >
          Rerun
        </WorkspaceButton>
        <WorkspaceButton
          type="button"
          appearance="chrome"
          size="sm"
          icon={<FiTrash2 aria-hidden />}
          disabled={isWorking}
          onClick={() => void deleteFilter()}
        >
          Delete
        </WorkspaceButton>
      </div>
      {isWorking ? <WorkspaceInlineLoading label={status ?? "Working..."} /> : status ? <p style={metaTextStyle}>{status}</p> : null}
      {error ? <WorkspaceErrorToast actionName="workspace.assetImageFilter" message={error} /> : null}
    </div>
  );
}

function WorkspaceAssetImageFilterEntityModalActions({
  entity,
  navigate,
  close,
}: {
  entity: WorkspaceEntityModalEntity;
  navigate: (pathname: string, search?: string) => void;
  close: () => void;
}) {
  const [isOpeningQuery, setIsOpeningQuery] = useState(false);

  async function openUnderlyingQuery() {
    if (isOpeningQuery) {
      return;
    }
    setIsOpeningQuery(true);
    try {
      const payload = await runAction({
        action: "center.workspace.assets.list",
        opts: {},
      }) as WorkspaceAssetsPayload;
      const assets = Array.isArray(payload.assets) ? payload.assets : [];
      const resolved = findAssetImageFilter({ entity, assets });
      const queryId = resolved?.placement.queryId.trim() ?? "";
      if (queryId) {
        navigate(buildWorkspaceQueriesPath(queryId), "");
      }
    } finally {
      setIsOpeningQuery(false);
    }
  }

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
      <WorkspaceButton
        type="button"
        appearance="chrome"
        size="sm"
        disabled={isOpeningQuery}
        onClick={() => void openUnderlyingQuery()}
        title="Open underlying query"
        aria-label="Open underlying query"
      >
        <FiExternalLink size={14} aria-hidden />
      </WorkspaceButton>
      <WorkspaceButton
        type="button"
        appearance="chrome"
        size="sm"
        onClick={close}
        title="Close image filter"
        aria-label="Close image filter"
      >
        <FiX size={14} aria-hidden />
      </WorkspaceButton>
    </div>
  );
}

export function WorkspaceAssetImageFilterEntityModalRenderer() {
  useWorkspaceEntityModalRenderer(
    WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE,
    useCallback(
      (context) => {
        if (context.entity.entityType !== WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE) {
          return null;
        }
        return {
          title: "Image Filter",
          ariaLabel: "Image Filter",
          body: (
            <WorkspaceAssetImageFilterEntityModalBody
              entity={context.entity}
              close={context.close}
            />
          ),
          actions: (
            <WorkspaceAssetImageFilterEntityModalActions
              entity={context.entity}
              navigate={context.navigate}
              close={context.close}
            />
          ),
        };
      },
      [],
    ),
  );
  return null;
}
