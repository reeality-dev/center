import { runAction } from "@center/center/action-client";
import { useActionQuery } from "@center/center";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { FiImage } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";
import { WorkspaceTextarea } from "@/core/components/FormField.js";

import { CenterSelect } from "./WorkspaceUiPrimitives.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import { mutedStyle } from "./workspaceChromeStyles.js";

export type WorkspaceAvatarFile = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
};

type FalImageModel = "fal-ai/nano-banana-pro" | "openai/gpt-image-2";

const FAL_IMAGE_MODEL_OPTIONS: Array<{ value: FalImageModel; label: string }> = [
  { value: "fal-ai/nano-banana-pro", label: "Nano Banana Pro" },
  { value: "openai/gpt-image-2", label: "GPT Image 2" },
];

const DEFAULT_GENERATE_PROMPT =
  "Square portrait avatar for a friendly virtual assistant. Clean background, centered face or character, crisp lighting.";

function avatarGenerationParams(model: FalImageModel): {
  aspectRatio?: "1:1";
  imageSize?: "square";
  quality?: "high";
  resolution?: "1K";
} {
  if (model === "openai/gpt-image-2") {
    return { imageSize: "square", quality: "high" };
  }
  return { aspectRatio: "1:1", resolution: "1K" };
}

export function WorkspaceAvatarUpload({
  avatarFile,
  onAvatarFileChange,
  onUploadFile,
  disabled = false,
  preview,
  defaultGeneratePrompt = DEFAULT_GENERATE_PROMPT,
  errorActionName = "workspace.avatar",
}: {
  avatarFile?: WorkspaceAvatarFile | null;
  onAvatarFileChange: (file: WorkspaceAvatarFile | null) => void;
  onUploadFile: (file: File) => Promise<WorkspaceAvatarFile>;
  disabled?: boolean;
  preview?: ReactNode;
  defaultGeneratePrompt?: string;
  errorActionName?: string;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [generatePrompt, setGeneratePrompt] = useState(defaultGeneratePrompt);
  const [imageModel, setImageModel] = useState<FalImageModel>("fal-ai/nano-banana-pro");

  const falSettingsQuery = useActionQuery<
    "center.workspace.falSettings.get",
    undefined,
    { imageModel?: FalImageModel }
  >("center.workspace.falSettings.get", undefined);

  useEffect(() => {
    const fromSettings = falSettingsQuery.data?.imageModel;
    if (fromSettings && FAL_IMAGE_MODEL_OPTIONS.some((option) => option.value === fromSettings)) {
      setImageModel(fromSettings);
    }
  }, [falSettingsQuery.data?.imageModel]);

  const busy = disabled || uploading || generating;

  const onUploadChange = useCallback(
    async (file: File | undefined) => {
      if (!file) {
        return;
      }
      setErrorMessage(null);
      if (!file.type.trim().toLowerCase().startsWith("image/")) {
        setErrorMessage("Choose an image file.");
        return;
      }
      setUploading(true);
      try {
        const uploaded = await onUploadFile(file);
        onAvatarFileChange(uploaded);
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : String(error));
      } finally {
        setUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    },
    [onAvatarFileChange, onUploadFile],
  );

  const onGenerate = useCallback(async () => {
    const prompt = generatePrompt.trim();
    if (!prompt) {
      setErrorMessage("Enter a prompt to generate an avatar.");
      return;
    }
    setErrorMessage(null);
    setGenerating(true);
    try {
      const model = imageModel;
      const result = (await runAction({
        action: "center.workspace.images.generate",
        opts: {
          prompt,
          provider: "fal",
          model,
          referenceFileIds: avatarFile?.id ? [avatarFile.id] : undefined,
          outputFormat: "png",
          ...avatarGenerationParams(model),
        },
      })) as {
        images?: WorkspaceAvatarFile[];
      };
      const generated = result.images?.[0];
      if (!generated?.id) {
        throw new Error("Image generation returned no file.");
      }
      onAvatarFileChange(generated);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setGenerating(false);
    }
  }, [avatarFile?.id, generatePrompt, imageModel, onAvatarFileChange]);

  return (
    <div style={{ display: "grid", gap: "0.75rem" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.7rem", flexWrap: "wrap" }}>
        {preview}
        <WorkspaceButton
          type="button"
          appearance="secondaryOutline"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? "Uploading..." : avatarFile ? "Replace image" : "Upload image"}
        </WorkspaceButton>
        {avatarFile ? (
          <WorkspaceButton
            type="button"
            appearance="secondaryOutline"
            disabled={busy}
            onClick={() => onAvatarFileChange(null)}
          >
            Clear
          </WorkspaceButton>
        ) : null}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={(event) => void onUploadChange(event.currentTarget.files?.[0])}
        />
      </div>

      <div
        style={{
          display: "grid",
          gap: "0.55rem",
          padding: "0.7rem 0.75rem",
          borderRadius: "0.55rem",
          border: "1px solid var(--workspace-border-soft)",
          background: "var(--workspace-panel-soft)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.5rem" }}>
          <span style={{ fontSize: "0.72rem", fontWeight: 650, color: "var(--workspace-text-soft)" }}>
            Generate avatar
          </span>
          <span style={{ ...mutedStyle(), margin: 0, fontSize: "0.68rem" }}>FAL · same models as chat</span>
        </div>
        <WorkspaceTextarea
          value={generatePrompt}
          onChange={(event) => setGeneratePrompt(event.currentTarget.value)}
          placeholder={defaultGeneratePrompt}
          disabled={busy}
          rows={3}
        />
        <CenterSelect
          value={imageModel}
          onChange={(value) => setImageModel(value as FalImageModel)}
          disabled={busy}
          options={FAL_IMAGE_MODEL_OPTIONS}
          ariaLabel="Image generation model"
          fullWidth
        />
        <WorkspaceButton
          type="button"
          appearance="secondaryOutline"
          disabled={busy}
          icon={<FiImage aria-hidden />}
          onClick={() => void onGenerate()}
          style={{ justifyContent: "center" }}
        >
          {generating ? "Generating..." : avatarFile ? "Regenerate avatar" : "Generate avatar"}
        </WorkspaceButton>
      </div>

      {errorMessage ? <WorkspaceErrorToast actionName={errorActionName} message={errorMessage} /> : null}
    </div>
  );
}
