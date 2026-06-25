import { type DragEvent } from "react";

export const CENTER_FILE_DRAG_MIME = "application/x-center-workspace-file-ids";
export const CENTER_ASSET_DRAG_MIME = "application/x-center-workspace-asset";
const REFERENCE_IMAGE_LIMIT = 4;

export type DraggedWorkspaceAssetData = {
  assetId: string;
  kind: "character" | "environment" | "object";
  name: string;
  description?: string;
  imageFileIds: string[];
  referenceImageFileIds?: string[];
};

export function setDraggedWorkspaceFileIds(
  event: DragEvent | globalThis.DragEvent,
  fileIds: string[],
  effectAllowed: DataTransfer["effectAllowed"] = "move",
): void {
  const dataTransfer = event.dataTransfer;
  if (!dataTransfer) {
    return;
  }
  const ids = [...new Set(fileIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) {
    return;
  }
  dataTransfer.setData(CENTER_FILE_DRAG_MIME, JSON.stringify(ids));
  dataTransfer.effectAllowed = effectAllowed;
}

export function setDraggedWorkspaceAssetData(
  event: DragEvent | globalThis.DragEvent,
  asset: DraggedWorkspaceAssetData,
  effectAllowed: DataTransfer["effectAllowed"] = "copyMove",
): void {
  const dataTransfer = event.dataTransfer;
  if (!dataTransfer) {
    return;
  }
  const imageFileIds = [...new Set(asset.imageFileIds.map((id) => id.trim()).filter(Boolean))];
  const referenceImageFileIds = [...new Set((asset.referenceImageFileIds ?? []).map((id) => id.trim()).filter(Boolean))]
    .filter((id) => imageFileIds.includes(id))
    .slice(0, REFERENCE_IMAGE_LIMIT);
  const assetId = asset.assetId.trim();
  if (!assetId) {
    return;
  }
  dataTransfer.setData(CENTER_ASSET_DRAG_MIME, JSON.stringify({
    assetId,
    kind: asset.kind,
    name: asset.name,
    description: asset.description ?? "",
    imageFileIds,
    referenceImageFileIds,
  }));
  if (imageFileIds.length > 0) {
    dataTransfer.setData(CENTER_FILE_DRAG_MIME, JSON.stringify(imageFileIds));
  }
  dataTransfer.effectAllowed = effectAllowed;
}

export function dataTransferHasDraggedWorkspaceFileIds(dataTransfer: DataTransfer | null): boolean {
  return dataTransfer?.types.includes(CENTER_FILE_DRAG_MIME) ?? false;
}

export function dataTransferHasDraggedWorkspaceAssetData(dataTransfer: DataTransfer | null): boolean {
  return dataTransfer?.types.includes(CENTER_ASSET_DRAG_MIME) ?? false;
}

export function hasDraggedWorkspaceFileIds(event: DragEvent | globalThis.DragEvent): boolean {
  return dataTransferHasDraggedWorkspaceFileIds(event.dataTransfer);
}

export function parseDraggedWorkspaceFileIdsFromDataTransfer(dataTransfer: DataTransfer | null): string[] {
  if (!dataTransferHasDraggedWorkspaceFileIds(dataTransfer)) {
    return [];
  }
  try {
    const value = JSON.parse(dataTransfer?.getData(CENTER_FILE_DRAG_MIME) ?? "[]") as unknown;
    if (!Array.isArray(value)) {
      return [];
    }
    return [...new Set(value.filter((item): item is string => typeof item === "string").map((id) => id.trim()).filter(Boolean))];
  } catch {
    return [];
  }
}

export function parseDraggedWorkspaceFileIds(event: DragEvent | globalThis.DragEvent): string[] {
  return parseDraggedWorkspaceFileIdsFromDataTransfer(event.dataTransfer);
}

export function parseDraggedWorkspaceAssetDataFromDataTransfer(
  dataTransfer: DataTransfer | null,
): DraggedWorkspaceAssetData | null {
  if (!dataTransfer || !dataTransferHasDraggedWorkspaceAssetData(dataTransfer)) {
    return null;
  }
  try {
    const value = JSON.parse(dataTransfer.getData(CENTER_ASSET_DRAG_MIME)) as unknown;
    if (!value || typeof value !== "object") {
      return null;
    }
    const raw = value as {
      assetId?: unknown;
      kind?: unknown;
      name?: unknown;
      description?: unknown;
      imageFileIds?: unknown;
      referenceImageFileIds?: unknown;
    };
    if (
      typeof raw.assetId !== "string" ||
      (raw.kind !== "character" && raw.kind !== "environment" && raw.kind !== "object") ||
      typeof raw.name !== "string"
    ) {
      return null;
    }
    const imageFileIds = Array.isArray(raw.imageFileIds)
      ? [...new Set(raw.imageFileIds.filter((item): item is string => typeof item === "string").map((id) => id.trim()).filter(Boolean))]
      : [];
    const referenceImageFileIds = Array.isArray(raw.referenceImageFileIds)
      ? [...new Set(raw.referenceImageFileIds.filter((item): item is string => typeof item === "string").map((id) => id.trim()).filter(Boolean))]
          .filter((id) => imageFileIds.includes(id))
          .slice(0, REFERENCE_IMAGE_LIMIT)
      : [];
    return {
      assetId: raw.assetId.trim(),
      kind: raw.kind,
      name: raw.name,
      description: typeof raw.description === "string" ? raw.description : "",
      imageFileIds,
      referenceImageFileIds,
    };
  } catch {
    return null;
  }
}

export function parseDraggedWorkspaceAssetData(
  event: DragEvent | globalThis.DragEvent,
): DraggedWorkspaceAssetData | null {
  return parseDraggedWorkspaceAssetDataFromDataTransfer(event.dataTransfer);
}
