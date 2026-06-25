export const WORKSPACE_ASSET_IMAGE_FILTER_ENTITY_TYPE = "center.asset.imageFilter" as const;

export type WorkspaceAssetImageFilterEntityParts = {
  assetId: string;
  placementId: string;
};

export function buildWorkspaceAssetImageFilterEntityId(input: WorkspaceAssetImageFilterEntityParts): string {
  return `${encodeURIComponent(input.assetId.trim())}:${encodeURIComponent(input.placementId.trim())}`;
}

export function parseWorkspaceAssetImageFilterEntityId(
  entityId: string | undefined,
): WorkspaceAssetImageFilterEntityParts | null {
  const [rawAssetId, rawPlacementId] = (entityId ?? "").split(":");
  if (!rawAssetId || !rawPlacementId) {
    return null;
  }
  const assetId = decodeURIComponent(rawAssetId).trim();
  const placementId = decodeURIComponent(rawPlacementId).trim();
  return assetId && placementId ? { assetId, placementId } : null;
}
