import { OffscreenMeasure } from "@center/view-reactor/misc/components/OffscreenMeasure";
import { useActionQuery } from "@center/center";
import { runAction } from "@center/center/action-client";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { FiPlus } from "react-icons/fi";

import { WorkspaceButton } from "@/core/components/Button.js";

import { FileBrowserIconGrid, IconGridCell } from "./IconGrid.js";
import { CenterWidget } from "./UserComponent.js";
import {
  WorkspaceAgentSessionSummary,
  normalizeAgentSession,
  normalizeAgentSessions,
  type WorkspaceAgentSession,
} from "./WorkspaceAgentSessionSummary.js";
import {
  buildWorkspaceChatsPath,
  buildWorkspaceDocumentsPath,
  buildWorkspaceFilePath,
  buildWorkspaceWidgetsPath,
  WORKSPACE_WIDGETS_TEMPLATE_SEARCH_PARAM,
} from "./parseWorkspacePath.js";
import { WorkspaceEntityBoundary } from "./WorkspaceEntityBoundary.js";
import { WorkspaceEntityCardWidget } from "./WorkspaceEntityCardWidget.js";
import { WorkspaceErrorToast } from "./workspaceErrorToast.js";
import {
  WorkspaceEntityContextRows,
  type WorkspaceEntityContextView,
} from "./WorkspaceEntityContextViews.js";
import {
  ContentContext,
  ContentContextItem,
  WorkspaceColumnHeader,
  WorkspaceColumnView,
  WorkspaceListEmptyState,
  WorkspaceListErrorState,
  WorkspaceListDetailLoadingState,
  WorkspaceMasterDetailSplit,
  CenterSelect,
} from "./WorkspaceUiPrimitives.js";
import { WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE } from "./workspaceInsets.js";

type WidgetComponentKind = "chart" | "metric_bar" | "metric_card" | "mini_bars" | "badge_list";
type WidgetStatus = "draft" | "active" | "archived";
type WidgetViewStatus = "draft" | "active" | "paused" | "archived";
type WidgetTargetSurface = string;

type WidgetTemplate = {
  id: string;
  name: string;
  displayName: string;
  description: string;
  componentKind: WidgetComponentKind;
  propsSchema?: unknown;
  defaultProps?: unknown;
  exampleProps?: unknown;
  status: WidgetStatus;
  createdAt: string;
  updatedAt: string;
};

type WidgetView = {
  id: string;
  name: string;
  title: string;
  targetSurface: WidgetTargetSurface;
  componentName: string;
  userQuery: string;
  model?: string;
  status: WidgetViewStatus;
  createdAt: string;
  updatedAt: string;
};

type WidgetCacheEntry = {
  id: string;
  viewId: string;
  componentName: string;
  targetSurface: string;
  scopeKey: string;
  status: "running" | "complete" | "error";
  props?: Record<string, unknown> | null;
  lastError?: string | null;
  updatedAt: string;
};

type WidgetTestGenerateResponse = {
  cacheEntry?: WidgetCacheEntry;
  cached?: boolean;
  chatId?: string;
  chat?: unknown;
  error?: string | null;
};

type WidgetLibraryResponse = {
  templates?: WidgetTemplate[];
  views?: WidgetView[];
  cacheEntries?: WidgetCacheEntry[];
};

type WorkspaceDocumentPreviewRecord = {
  id: string;
  title: string;
  bodyHtml?: string;
  tags?: string[];
  archivedAt?: string | null;
  updatedAt?: string;
};

type WorkspaceDocumentsPreviewResponse = {
  documents?: unknown;
};

type WorkspaceFilePreviewRecord = {
  id: string;
  fileName: string;
  contentType: string;
  size: number;
  uploaded: boolean;
  author?: string;
  updatedAt?: string;
};

type WorkspaceFilesPreviewResponse = {
  files?: unknown;
};

type WorkspaceAssetPreviewRecord = {
  id: string;
  name: string;
  kind: "character" | "environment" | "object";
  description: string;
  imageFileIds: string[];
  updatedAt?: string;
};

type WorkspaceAssetsPreviewResponse = {
  assets?: unknown;
};

type WorkspaceChatsPreviewResponse = {
  chats?: unknown;
};

type RenderedEntityCard = {
  entity: { entityType: string; entityId: string; revisionId?: string };
  rendererId: string;
  title: string;
  subtitle?: string;
  body?: string;
  status?: string;
  path?: string;
  data?: Record<string, unknown>;
};

type EntityCardRenderer = {
  id: string;
  title: string;
  description: string;
  entityTypes: string[];
};

type EntityRendererSection = {
  id: string;
  label: string;
  entityType: string;
  description: string;
  defaultRendererId: string;
  renderers: EntityCardRenderer[];
};

type EntityRendererPreviewExample = {
  id: string;
  label: string;
  props: Record<string, unknown>;
};

const ENTITY_RENDERER_SECTIONS: EntityRendererSection[] = [
  {
    id: "documents",
    label: "Documents",
    entityType: "center.document",
    description: "Documents, forms, and form results.",
    defaultRendererId: "builtin-entity-card-document",
    renderers: [
      {
        id: "builtin-entity-card-document",
        title: "Document card",
        description: "Title, document kind, tags, status, and body preview.",
        entityTypes: ["center.document", "center.form", "center.formSubmission"],
      },
    ],
  },
  {
    id: "files",
    label: "Files",
    entityType: "center.file",
    description: "Workspace files and folders.",
    defaultRendererId: "builtin-entity-card-file",
    renderers: [
      {
        id: "builtin-entity-card-file",
        title: "File card",
        description: "File or folder identity, location, and open target.",
        entityTypes: ["center.file", "center.folder"],
      },
    ],
  },
  {
    id: "assets",
    label: "Assets",
    entityType: "center.asset",
    description: "Workspace assets and their attached image thumbnails.",
    defaultRendererId: "builtin-entity-card-asset",
    renderers: [
      {
        id: "builtin-entity-card-asset",
        title: "Asset card",
        description: "Asset identity, description, status, and attached thumbnail grid.",
        entityTypes: ["center.asset"],
      },
    ],
  },
  {
    id: "chats",
    label: "Chats",
    entityType: "center.chat",
    description: "Workspace conversations and assistant turns.",
    defaultRendererId: "builtin-entity-card-chat",
    renderers: [
      {
        id: "builtin-entity-card-chat",
        title: "Chat card",
        description: "Conversation title, trigger, status, last message, and tools.",
        entityTypes: ["center.chat"],
      },
    ],
  },
  {
    id: "requests",
    label: "Requests",
    entityType: "center.request",
    description: "Help requests and collaboration handoffs.",
    defaultRendererId: "builtin-entity-card-request",
    renderers: [
      {
        id: "builtin-entity-card-request",
        title: "Request card",
        description: "Request text, audience, status, shared context, and chat target.",
        entityTypes: ["center.request"],
      },
    ],
  },
  {
    id: "queries",
    label: "Queries",
    entityType: "center.query",
    description: "Queries and query results.",
    defaultRendererId: "builtin-entity-card-query",
    renderers: [
      {
        id: "builtin-entity-card-query",
        title: "Query card",
        description: "Query description, run status, scope, and latest result.",
        entityTypes: ["center.query", "center.query.result"],
      },
    ],
  },
  {
    id: "widgets",
    label: "Widgets",
    entityType: "center.widget.template",
    description: "Widget templates, views, cache entries, and dashboards.",
    defaultRendererId: "builtin-entity-card-widget",
    renderers: [
      {
        id: "builtin-entity-card-widget",
        title: "Widget card",
        description: "Widget kind, target surface, prompt, cache scope, and status.",
        entityTypes: [
          "center.widget.template",
          "center.widget.view",
          "center.widget.cacheEntry",
          "center.widget.dashboard",
        ],
      },
    ],
  },
];

const mutedStyle: CSSProperties = {
  color: "var(--workspace-text-muted)",
  fontSize: "0.78rem",
};

const fieldStyle: CSSProperties = {
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.55rem",
  background: "rgba(15, 23, 42, 0.45)",
  color: "var(--workspace-text)",
  padding: "0.55rem 0.65rem",
  font: "inherit",
  width: "100%",
  boxSizing: "border-box" as const,
};

const labelStyle: CSSProperties = {
  display: "grid",
  gap: "0.28rem",
  color: "var(--workspace-text-soft)",
  fontSize: "0.78rem",
  fontWeight: 600,
};

const summaryValueStyle: CSSProperties = {
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.55rem",
  background: "rgba(15, 23, 42, 0.35)",
  color: "var(--workspace-text)",
  padding: "0.55rem 0.65rem",
  minWidth: 0,
  minHeight: "2.35rem",
  display: "flex",
  alignItems: "center",
  overflowWrap: "anywhere",
};

const cardStyle: CSSProperties = {
  border: "1px solid var(--workspace-border)",
  borderRadius: "0.75rem",
  background: "var(--workspace-panel-soft)",
  padding: "0.85rem",
  display: "grid",
  gap: "0.75rem",
};

const sectionTitleStyle: CSSProperties = {
  color: "var(--workspace-text)",
  fontSize: "0.82rem",
  fontWeight: 800,
};

const WIDGET_LIBRARY_CELL_HEIGHT = "11.8rem";
const WIDGET_LIBRARY_CELL_MIN_WIDTH = "8.75rem";
const WIDGET_LIBRARY_PREVIEW_HEIGHT = "7.35rem";
const WIDGET_LIBRARY_PREVIEW_PADDING_PX = 8;
const WIDGET_LIBRARY_PREVIEW_SOURCE_WIDTH_PX = 320;
const WIDGET_LIBRARY_PREVIEW_SOURCE_HEIGHT_PX = 150;

const WIDGET_STATUS_ORDER: WidgetStatus[] = ["active", "draft", "archived"];

function widgetStatusSectionLabel(status: WidgetStatus): string {
  switch (status) {
    case "active":
      return "Active";
    case "draft":
      return "Draft";
    case "archived":
      return "Archived";
  }
}

/** Matches `workspaceWidgetLibraryStore`: seeded templates use `builtin-…` ids. */
function isBuiltinWidgetTemplate(template: WidgetTemplate): boolean {
  return template.id.startsWith("builtin-");
}

type WidgetTemplateStatusGroup = {
  status: WidgetStatus;
  label: string;
  items: WidgetTemplate[];
};

function groupWidgetTemplatesByStatus(templateList: WidgetTemplate[]): WidgetTemplateStatusGroup[] {
  const byStatus = new Map<WidgetStatus, WidgetTemplate[]>();
  for (const template of templateList) {
    const list = byStatus.get(template.status) ?? [];
    list.push(template);
    byStatus.set(template.status, list);
  }
  return WIDGET_STATUS_ORDER.filter((status) => (byStatus.get(status)?.length ?? 0) > 0).map((status) => ({
    status,
    label: widgetStatusSectionLabel(status),
    items: byStatus.get(status) ?? [],
  }));
}

function widgetTemplatePreviewProps(template: WidgetTemplate): Record<string, unknown> {
  const ex = template.exampleProps;
  if (ex && typeof ex === "object" && !Array.isArray(ex)) {
    return ex as Record<string, unknown>;
  }
  const d = template.defaultProps;
  if (d && typeof d === "object" && !Array.isArray(d)) {
    return d as Record<string, unknown>;
  }
  return {};
}

function targetSurfaceLabel(surface: WidgetTargetSurface): string {
  if (surface.startsWith("dashboard.widgets.")) {
    return `Dashboard stat ${surface.slice("dashboard.widgets.".length)}`;
  }
  if (surface === "timeline.day") {
    return "Timeline days";
  }
  if (surface === "timeline.month") {
    return "Timeline months";
  }
  if (surface === "timeline.week") {
    return "Timeline weeks";
  }
  return "Generic workspace view";
}

function formatWidgetUpdatedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Updated unknown";
  }
  return `Updated ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date)}`;
}

type WorkspaceWidgetTemplateEntityContext = {
  template: WidgetTemplate;
  views: readonly WidgetView[];
  cacheEntries: readonly WidgetCacheEntry[];
};

const WORKSPACE_WIDGET_TEMPLATE_ENTITY_CONTEXT_VIEWS: WorkspaceEntityContextView<WorkspaceWidgetTemplateEntityContext>[] = [
  {
    id: "widget-template.summary",
    entityTypes: ["center.widget.template"],
    order: 10,
    render: ({ template, views, cacheEntries }) => (
      <ContentContext>
        <ContentContextItem accent={template.status === "active" ? "green" : "default"}>
          {template.status}
        </ContentContextItem>
        <ContentContextItem>{template.componentKind.replaceAll("_", " ")}</ContentContextItem>
        <ContentContextItem>
          {views.length} active placement{views.length === 1 ? "" : "s"}
        </ContentContextItem>
        <ContentContextItem>
          {cacheEntries.length} cache entr{cacheEntries.length === 1 ? "y" : "ies"}
        </ContentContextItem>
        <ContentContextItem>{formatWidgetUpdatedAt(template.updatedAt)}</ContentContextItem>
      </ContentContext>
    ),
  },
];

function normalizeTemplates(value: unknown): WidgetTemplate[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const raw = entry as Partial<WidgetTemplate>;
    if (
      typeof raw.id !== "string" ||
      typeof raw.name !== "string" ||
      typeof raw.displayName !== "string" ||
      typeof raw.description !== "string" ||
      typeof raw.componentKind !== "string" ||
      typeof raw.status !== "string" ||
      typeof raw.createdAt !== "string" ||
      typeof raw.updatedAt !== "string"
    ) {
      return [];
    }
    return [raw as WidgetTemplate];
  });
}

function normalizeViews(value: unknown): WidgetView[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const raw = entry as Partial<WidgetView>;
    if (
      typeof raw.id !== "string" ||
      typeof raw.name !== "string" ||
      typeof raw.title !== "string" ||
      typeof raw.targetSurface !== "string" ||
      typeof raw.componentName !== "string" ||
      typeof raw.userQuery !== "string" ||
      typeof raw.status !== "string" ||
      typeof raw.createdAt !== "string" ||
      typeof raw.updatedAt !== "string"
    ) {
      return [];
    }
    return [raw as WidgetView];
  });
}

function normalizeCacheEntries(value: unknown): WidgetCacheEntry[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const raw = entry as Partial<WidgetCacheEntry>;
    if (
      typeof raw.id !== "string" ||
      typeof raw.viewId !== "string" ||
      typeof raw.componentName !== "string" ||
      typeof raw.targetSurface !== "string" ||
      typeof raw.scopeKey !== "string" ||
      typeof raw.status !== "string" ||
      typeof raw.updatedAt !== "string"
    ) {
      return [];
    }
    return [raw as WidgetCacheEntry];
  });
}

function normalizeCacheEntry(value: unknown): WidgetCacheEntry | null {
  return normalizeCacheEntries([value])[0] ?? null;
}

function normalizeWorkspaceDocumentPreviews(value: unknown): WorkspaceDocumentPreviewRecord[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const raw = entry as Partial<WorkspaceDocumentPreviewRecord>;
    if (typeof raw.id !== "string" || typeof raw.title !== "string") {
      return [];
    }
    return [
      {
        id: raw.id,
        title: raw.title,
        bodyHtml: typeof raw.bodyHtml === "string" ? raw.bodyHtml : "",
        tags: Array.isArray(raw.tags) ? raw.tags.filter((tag): tag is string => typeof tag === "string") : [],
        archivedAt: typeof raw.archivedAt === "string" || raw.archivedAt == null ? (raw.archivedAt ?? null) : null,
        updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
      },
    ];
  });
}

function normalizeWorkspaceFilePreviews(value: unknown): WorkspaceFilePreviewRecord[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const raw = entry as Partial<WorkspaceFilePreviewRecord>;
    if (
      typeof raw.id !== "string" ||
      typeof raw.fileName !== "string" ||
      typeof raw.contentType !== "string" ||
      typeof raw.size !== "number"
    ) {
      return [];
    }
    return [
      {
        id: raw.id,
        fileName: raw.fileName,
        contentType: raw.contentType,
        size: raw.size,
        uploaded: typeof raw.uploaded === "boolean" ? raw.uploaded : true,
        author: typeof raw.author === "string" ? raw.author : undefined,
        updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
      },
    ];
  });
}

function normalizeWorkspaceAssetPreviews(value: unknown): WorkspaceAssetPreviewRecord[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") {
      return [];
    }
    const raw = entry as Partial<WorkspaceAssetPreviewRecord>;
    if (
      typeof raw.id !== "string" ||
      typeof raw.name !== "string" ||
      typeof raw.kind !== "string" ||
      typeof raw.description !== "string" ||
      !Array.isArray(raw.imageFileIds)
    ) {
      return [];
    }
    if (raw.kind !== "character" && raw.kind !== "environment" && raw.kind !== "object") {
      return [];
    }
    return [
      {
        id: raw.id,
        name: raw.name,
        kind: raw.kind,
        description: raw.description,
        imageFileIds: raw.imageFileIds.filter((id): id is string => typeof id === "string"),
        updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
      },
    ];
  });
}

function normalizeTestGenerateResponse(value: unknown): WidgetTestGenerateResponse {
  if (!value || typeof value !== "object") {
    return {};
  }
  const raw = value as {
    cacheEntry?: unknown;
    cached?: unknown;
    chatId?: unknown;
    chat?: unknown;
    error?: unknown;
  };
  return {
    cacheEntry: normalizeCacheEntry(raw.cacheEntry) ?? undefined,
    cached: typeof raw.cached === "boolean" ? raw.cached : undefined,
    chatId: typeof raw.chatId === "string" ? raw.chatId : undefined,
    chat: raw.chat,
    error: typeof raw.error === "string" || raw.error == null ? (raw.error ?? null) : null,
  };
}

function normalizeRenderedEntityCard(value: unknown): RenderedEntityCard | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const raw = value as Record<string, unknown>;
  const entity = raw.entity;
  if (!entity || typeof entity !== "object") {
    return null;
  }
  const rawEntity = entity as Record<string, unknown>;
  const entityType = typeof rawEntity.entityType === "string" ? rawEntity.entityType : "";
  const entityId = typeof rawEntity.entityId === "string" ? rawEntity.entityId : "";
  const title = typeof raw.title === "string" ? raw.title : "";
  const rendererId = typeof raw.rendererId === "string" ? raw.rendererId : "";
  if (!entityType || !entityId || !title || !rendererId) {
    return null;
  }
  return {
    entity: {
      entityType,
      entityId,
      revisionId: typeof rawEntity.revisionId === "string" ? rawEntity.revisionId : undefined,
    },
    rendererId,
    title,
    subtitle: typeof raw.subtitle === "string" ? raw.subtitle : undefined,
    body: typeof raw.body === "string" ? raw.body : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
    path: typeof raw.path === "string" ? raw.path : undefined,
    data: raw.data && typeof raw.data === "object" && !Array.isArray(raw.data)
      ? (raw.data as Record<string, unknown>)
      : undefined,
  };
}

function stringifyJson(value: unknown): string {
  try {
    return JSON.stringify(value ?? {}, null, 2);
  } catch {
    return "{}";
  }
}

function parseJsonField(value: string): unknown {
  const trimmed = value.trim();
  return trimmed === "" ? {} : JSON.parse(trimmed);
}

function stripHtmlPreview(html: string | undefined): string {
  const source = html?.trim() ?? "";
  if (!source) {
    return "";
  }
  if (typeof window !== "undefined" && typeof window.document !== "undefined") {
    const element = window.document.createElement("div");
    element.innerHTML = source;
    return (element.textContent ?? "").replace(/\s+/g, " ").trim();
  }
  return source.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) {
    return `${Math.max(0, Math.round(bytes || 0))} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileBaseName(fileName: string): string {
  return fileName.split("/").filter(Boolean).at(-1) ?? fileName;
}

function latestChatMessagePreview(session: WorkspaceAgentSession): string {
  const message = [...session.messages].reverse().find((item) => item.role !== "system" && item.text.trim() !== "");
  return message?.text.trim() || session.trigger.label || "No messages yet.";
}

function newTemplate(seed?: Partial<Pick<WidgetTemplate, "name" | "displayName" | "description" | "defaultProps" | "exampleProps">>): WidgetTemplate {
  const now = new Date().toISOString();
  return {
    id: "",
    name: seed?.name ?? "custom-widget",
    displayName: seed?.displayName ?? "Custom widget",
    description: seed?.description ?? "Describe what this component renders.",
    componentKind: "metric_card",
    propsSchema: {},
    defaultProps: seed?.defaultProps ?? { label: "Metric", value: "0" },
    exampleProps: seed?.exampleProps ?? { label: "Metric", value: "42", note: "Example" },
    status: "draft",
    createdAt: now,
    updatedAt: now,
  };
}

function entityTemplateSeed(section: EntityRendererSection): Partial<WidgetTemplate> {
  const noun = section.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return {
    name: `${noun || "entity"}-card`,
    displayName: `${section.label} card`,
    description: `Render ${section.description.toLowerCase()} as a workspace entity widget.`,
    defaultProps: {
      title: section.label,
      subtitle: section.entityType,
      note: section.description,
    },
    exampleProps: {
      title: `${section.label} preview`,
      subtitle: section.entityType,
      note: section.renderers[0]?.description ?? section.description,
    },
  };
}

function entityRendererPreviewProps(
  section: EntityRendererSection,
  renderer: EntityCardRenderer,
): Record<string, unknown> {
  return {
    entityType: section.entityType,
    entityId: `preview-${section.id}`,
    title: `${section.label} preview`,
    subtitle: section.entityType,
    body: renderer.description,
    status: "built-in",
  };
}

function buildEntityRendererExamples(input: {
  section: EntityRendererSection;
  documents: WorkspaceDocumentPreviewRecord[];
  files: WorkspaceFilePreviewRecord[];
  assets: WorkspaceAssetPreviewRecord[];
  sessions: WorkspaceAgentSession[];
}): EntityRendererPreviewExample[] {
  if (input.section.id === "documents") {
    return input.documents.slice(0, 6).map((document) => {
      const preview = stripHtmlPreview(document.bodyHtml).slice(0, 260);
      const tags = document.tags?.filter(Boolean).slice(0, 3) ?? [];
      return {
        id: document.id,
        label: document.title.trim() || "Untitled document",
        props: {
          entityType: "center.document",
          entityId: document.id,
          title: document.title.trim() || "Untitled document",
          subtitle: tags.length ? tags.join(", ") : "Document",
          body: preview || "No body preview available.",
          status: document.archivedAt ? "archived" : "document",
          path: buildWorkspaceDocumentsPath(document.id),
        },
      };
    });
  }

  if (input.section.id === "files") {
    return input.files.slice(0, 6).map((file) => {
      const title = fileBaseName(file.fileName).trim() || file.fileName;
      const folder = file.fileName.includes("/") ? file.fileName.split("/").slice(0, -1).join("/") : "Root";
      return {
        id: file.id,
        label: title,
        props: {
          entityType: "center.file",
          entityId: file.id,
          title,
          subtitle: file.contentType || "File",
          body: `${folder} - ${formatBytes(file.size)}`,
          status: file.uploaded ? "uploaded" : "pending",
          path: buildWorkspaceFilePath(file.id),
          data: {
            fileName: file.fileName,
            contentType: file.contentType,
            size: file.size,
          },
        },
      };
    });
  }

  if (input.section.id === "assets") {
    return input.assets.slice(0, 6).map((asset) => ({
      id: asset.id,
      label: asset.name.trim() || "Untitled asset",
      props: {
        entityType: "center.asset",
        entityId: asset.id,
        title: asset.name.trim() || "Untitled asset",
        subtitle: asset.kind === "character" ? "Character" : asset.kind === "environment" ? "Environment" : "Asset",
        body: asset.description,
        status: "asset",
      },
    }));
  }

  if (input.section.id === "chats") {
    return input.sessions.slice(0, 6).map((session) => ({
      id: session.id,
      label: session.title.trim() || "Untitled chat",
      props: {
        entityType: "center.chat",
        entityId: session.id,
        title: session.title.trim() || "Untitled chat",
        subtitle: session.trigger.label || session.model || "Workspace chat",
        body: latestChatMessagePreview(session).slice(0, 260),
        status: session.status,
        path: buildWorkspaceChatsPath(session.id),
      },
    }));
  }

  return [];
}

function previewEntityReference(props: Record<string, unknown>): { entityType: string; entityId: string } | null {
  const entityType = typeof props.entityType === "string" ? props.entityType.trim() : "";
  const entityId = typeof props.entityId === "string" ? props.entityId.trim() : "";
  if (!entityType || !entityId || entityId.startsWith("preview-")) {
    return null;
  }
  return { entityType, entityId };
}

function EntityRendererPreview({
  section,
  renderer,
  example,
}: {
  section: EntityRendererSection;
  renderer: EntityCardRenderer;
  example?: EntityRendererPreviewExample | null;
}) {
  const props = example?.props ?? entityRendererPreviewProps(section, renderer);
  const entity = previewEntityReference(props);
  const [card, setCard] = useState<RenderedEntityCard | null>(null);

  useEffect(() => {
    if (!entity) {
      setCard(null);
      return;
    }
    let cancelled = false;
    setCard(null);
    void runAction<
      string,
      { entities: Array<{ entityType: string; entityId: string }> },
      { cards?: unknown[] }
    >({
      action: "center.workspace.entityReferences.renderCards",
      opts: {
        entities: [entity],
      },
    })
      .then((artifact) => {
        if (!cancelled) {
          setCard(normalizeRenderedEntityCard(artifact.cards?.[0]));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCard(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [entity?.entityType, entity?.entityId]);

  if (card) {
    return (
      <WorkspaceEntityCardWidget
        entity={card.entity}
        rendererId={card.rendererId}
        title={card.title}
        subtitle={card.subtitle}
        body={card.body}
        status={card.status}
        path={card.path}
        data={card.data}
        interactive={false}
      />
    );
  }

  return <CenterWidget name={renderer.id} {...props} />;
}

function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }
    const update = (width = node.clientWidth, height = node.clientHeight) => {
      setSize((current) =>
        Math.abs(current.width - width) < 0.5 && Math.abs(current.height - height) < 0.5
          ? current
          : { width, height },
      );
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (!box) {
        update();
        return;
      }
      update(box.width, box.height);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return [ref, size] as const;
}

function WidgetLibraryThumbFrame({
  measurementKey,
  renderContent,
}: {
  measurementKey: string;
  renderContent: () => ReactNode;
}) {
  const [frameRef, frameSize] = useElementSize<HTMLDivElement>();
  const innerWidth = Math.max(1, frameSize.width - WIDGET_LIBRARY_PREVIEW_PADDING_PX * 2);
  const innerHeight = Math.max(1, frameSize.height - WIDGET_LIBRARY_PREVIEW_PADDING_PX * 2);
  const sourceWidth = Math.max(innerWidth, WIDGET_LIBRARY_PREVIEW_SOURCE_WIDTH_PX);
  const sourceHeight = Math.max(innerHeight, WIDGET_LIBRARY_PREVIEW_SOURCE_HEIGHT_PX);
  const resolvedMeasurementKey = `${measurementKey}:${Math.round(sourceWidth)}:${Math.round(sourceHeight)}`;

  return (
    <div
      ref={frameRef}
      style={{
        width: "100%",
        height: WIDGET_LIBRARY_PREVIEW_HEIGHT,
        borderRadius: "0.35rem",
        overflow: "hidden",
        background: "rgba(15, 23, 42, 0.55)",
        position: "relative",
        display: "grid",
        placeItems: "center",
        padding: `${WIDGET_LIBRARY_PREVIEW_PADDING_PX}px`,
        boxSizing: "border-box",
      }}
    >
      <OffscreenMeasure
        measurementKey={resolvedMeasurementKey}
        preservePreviousMeasurements
        renderMeasure={({ registerMeasurement }) => (
          <div
            ref={registerMeasurement("content")}
            style={{
              width: `${sourceWidth}px`,
              maxWidth: `${sourceWidth}px`,
              height: `${sourceHeight}px`,
              minWidth: 0,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {renderContent()}
          </div>
        )}
      >
        {({ measurements }) => {
          const measured = measurements?.content;
          const measuredWidth = Math.max(1, measured?.width ?? sourceWidth);
          const measuredHeight = Math.max(1, measured?.height ?? sourceHeight);
          const scale = Math.min(1, innerWidth / measuredWidth, innerHeight / measuredHeight);
          const scaledWidth = measuredWidth * scale;
          const scaledHeight = measuredHeight * scale;
          return (
            <div
              style={{
                position: "absolute",
                left: `${WIDGET_LIBRARY_PREVIEW_PADDING_PX + Math.max(0, (innerWidth - scaledWidth) / 2)}px`,
                top: `${WIDGET_LIBRARY_PREVIEW_PADDING_PX + Math.max(0, (innerHeight - scaledHeight) / 2)}px`,
                width: `${measuredWidth}px`,
                maxWidth: `${measuredWidth}px`,
                height: `${measuredHeight}px`,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
                pointerEvents: "none",
                minWidth: 0,
                minHeight: 0,
                display: "flex",
                flexDirection: "column",
              }}
            >
              {renderContent()}
            </div>
          );
        }}
      </OffscreenMeasure>
    </div>
  );
}

function WidgetTemplateThumb({ template }: { template: WidgetTemplate }) {
  return (
    <WidgetLibraryThumbFrame
      measurementKey={`template:${template.id}:${template.updatedAt}`}
      renderContent={() => <CenterWidget name={template.name} {...widgetTemplatePreviewProps(template)} />}
    />
  );
}

function EntityRendererThumb({
  section,
  renderer,
  example,
}: {
  section: EntityRendererSection;
  renderer: EntityCardRenderer;
  example?: EntityRendererPreviewExample | null;
}) {
  return (
    <WidgetLibraryThumbFrame
      measurementKey={`entity:${section.id}:${renderer.id}:${example?.id ?? "default"}`}
      renderContent={() => (
        <EntityRendererPreview section={section} renderer={renderer} example={example} />
      )}
    />
  );
}

function WidgetLibraryMajorSectionHeader({ label, count, first }: { label: string; count: number; first?: boolean }) {
  return (
    <div
      style={{
        marginTop: first ? 0 : "1.35rem",
        marginBottom: "0.25rem",
        paddingLeft: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
        paddingRight: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.5rem",
        borderBottom: "1px solid var(--workspace-border)",
        paddingBottom: "0.45rem",
      }}
    >
      <span style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--workspace-text)", letterSpacing: "0.01em" }}>
        {label}
      </span>
      <span style={{ fontSize: "0.65rem", color: "var(--workspace-text-muted)", flexShrink: 0 }}>{count}</span>
    </div>
  );
}

function WidgetLibrarySectionHeader({ label, count, first }: { label: string; count: number; first?: boolean }) {
  return (
    <div
      style={{
        marginTop: first ? 0 : "1rem",
        marginBottom: "0.45rem",
        paddingLeft: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
        paddingRight: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "0.5rem",
        borderBottom: "1px solid var(--workspace-border)",
        paddingBottom: "0.35rem",
      }}
    >
      <span
        style={{
          fontSize: "0.72rem",
          fontWeight: 700,
          letterSpacing: "0.04em",
          textTransform: "uppercase",
          color: "var(--workspace-text-soft)",
        }}
      >
        {label}
      </span>
      <span style={{ fontSize: "0.62rem", color: "var(--workspace-text-muted)", flexShrink: 0 }}>{count}</span>
    </div>
  );
}

function EntityRendererSectionHeader({
  section,
  selectedRendererId,
  onAdd,
}: {
  section: EntityRendererSection;
  selectedRendererId: string;
  onAdd: (section: EntityRendererSection) => void;
}) {
  return (
    <div
      style={{
        marginTop: "1rem",
        marginBottom: "0.45rem",
        paddingLeft: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
        paddingRight: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) auto",
        alignItems: "center",
        gap: "0.55rem",
        borderBottom: "1px solid var(--workspace-border)",
        paddingBottom: "0.4rem",
      }}
    >
      <div style={{ display: "grid", gap: "0.12rem", minWidth: 0 }}>
        <span style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--workspace-text)" }}>
          {section.label}
        </span>
        <span style={{ ...mutedStyle, fontSize: "0.66rem", overflowWrap: "anywhere" }}>
          Default: {selectedRendererId}
        </span>
      </div>
      <WorkspaceButton
        type="button"
        appearance="chrome"
        size="xs"
        icon={<FiPlus aria-hidden />}
        aria-label={`Add ${section.label} widget`}
        title={`Add ${section.label} widget`}
        onClick={() => onAdd(section)}
      />
    </div>
  );
}

function getTodayRange(): { startIso: string; endIso: string } {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setHours(23, 59, 59, 999);
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

function TemplateEditor({
  template,
  onSaved,
}: {
  template: WidgetTemplate;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(template);
  const [schemaText, setSchemaText] = useState(stringifyJson(template.propsSchema));
  const [defaultPropsText, setDefaultPropsText] = useState(stringifyJson(template.defaultProps));
  const [examplePropsText, setExamplePropsText] = useState(stringifyJson(template.exampleProps));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(template);
    setSchemaText(stringifyJson(template.propsSchema));
    setDefaultPropsText(stringifyJson(template.defaultProps));
    setExamplePropsText(stringifyJson(template.exampleProps));
    setError(null);
  }, [template]);

  async function save() {
    try {
      setSaving(true);
      setError(null);
      await runAction({
        action: "center.workspace.widgets.templates.upsert",
        opts: {
          template: {
            id: draft.id || undefined,
            name: draft.name,
            displayName: draft.displayName,
            description: draft.description,
            componentKind: draft.componentKind,
            propsSchema: parseJsonField(schemaText),
            defaultProps: parseJsonField(defaultPropsText),
            exampleProps: parseJsonField(examplePropsText),
            status: draft.status,
          },
        },
      });
      onSaved();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to save widget template.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section style={cardStyle}>
      <div style={{ display: "grid", gap: "0.2rem" }}>
        <strong style={sectionTitleStyle}>Component</strong>
        <span style={mutedStyle}>Name the component and keep its preview data tidy.</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: "0.65rem" }}>
        <label style={labelStyle}>
          Component key
          <input
            value={draft.name}
            onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
            style={fieldStyle}
          />
        </label>
        <label style={labelStyle}>
          Display name
          <input
            value={draft.displayName}
            onChange={(event) => setDraft((current) => ({ ...current, displayName: event.target.value }))}
            style={fieldStyle}
          />
        </label>
      </div>
      <label style={labelStyle}>
        Description
        <textarea
          value={draft.description}
          onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
          rows={2}
          style={fieldStyle}
        />
      </label>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "0.65rem" }}>
        <div style={labelStyle}>
          <span>Status</span>
          <CenterSelect
            value={draft.status}
            onChange={(value) => setDraft((current) => ({ ...current, status: value as WidgetStatus }))}
            ariaLabel="Widget status"
            options={[
              { value: "draft", label: "draft" },
              { value: "active", label: "active" },
              { value: "archived", label: "archived" },
            ]}
            fullWidth
          />
        </div>
      </div>
      <details>
        <summary style={{ ...mutedStyle, cursor: "pointer" }}>Advanced data contract</summary>
        <div style={{ display: "grid", gap: "0.65rem", marginTop: "0.65rem" }}>
          <label style={labelStyle}>
            Props schema
            <textarea value={schemaText} onChange={(event) => setSchemaText(event.target.value)} rows={7} style={fieldStyle} />
          </label>
          <label style={labelStyle}>
            Default preview data
            <textarea
              value={defaultPropsText}
              onChange={(event) => setDefaultPropsText(event.target.value)}
              rows={5}
              style={fieldStyle}
            />
          </label>
          <label style={labelStyle}>
            Example preview data
            <textarea
              value={examplePropsText}
              onChange={(event) => setExamplePropsText(event.target.value)}
              rows={5}
              style={fieldStyle}
            />
          </label>
        </div>
      </details>
      {error ? <WorkspaceErrorToast actionName="workspace.widgets" message={error} /> : null}
      <WorkspaceButton type="button" appearance="secondaryOutline" onClick={save} disabled={saving}>
        {saving ? "Saving" : "Save component"}
      </WorkspaceButton>
    </section>
  );
}

function EntityRendererDetailColumn({
  section,
  renderer,
  selectedRendererId,
  examples,
  onChangeDefaultRenderer,
  onAdd,
}: {
  section: EntityRendererSection;
  renderer: EntityCardRenderer;
  selectedRendererId: string;
  examples: EntityRendererPreviewExample[];
  onChangeDefaultRenderer: (rendererId: string) => void;
  onAdd: (section: EntityRendererSection) => void;
}) {
  const [selectedExampleId, setSelectedExampleId] = useState<string | null>(null);
  const activeExample = examples.find((example) => example.id === selectedExampleId) ?? examples[0] ?? null;

  useEffect(() => {
    setSelectedExampleId((current) => {
      if (current && examples.some((example) => example.id === current)) {
        return current;
      }
      return examples[0]?.id ?? null;
    });
  }, [examples]);

  return (
    <div style={{ display: "grid", gap: "1rem", minWidth: 0 }}>
      <section style={cardStyle}>
        <div style={{ display: "grid", gap: "0.25rem" }}>
          <strong style={{ color: "var(--workspace-text)", fontSize: "1rem" }}>{renderer.title}</strong>
          <span style={mutedStyle}>{section.label} entity renderer</span>
        </div>
        <p style={{ ...mutedStyle, margin: 0, lineHeight: 1.55 }}>{renderer.description}</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.35rem" }}>
          {renderer.entityTypes.map((entityType) => (
            <span
              key={entityType}
              style={{
                border: "1px solid var(--workspace-border)",
                borderRadius: "999px",
                color: "var(--workspace-text-soft)",
                fontSize: "0.68rem",
                padding: "0.16rem 0.45rem",
              }}
            >
              {entityType}
            </span>
          ))}
        </div>
      </section>

      <section style={cardStyle}>
        <div style={{ display: "grid", gap: "0.2rem" }}>
          <strong style={sectionTitleStyle}>Default renderer</strong>
          <span style={mutedStyle}>Choose the card used when this entity type is shown from workspace context.</span>
        </div>
        <div style={labelStyle}>
          <span>{section.label}</span>
          <CenterSelect
            value={selectedRendererId}
            onChange={onChangeDefaultRenderer}
            ariaLabel={`${section.label} default renderer`}
            options={section.renderers.map((item) => ({ value: item.id, label: item.title }))}
            fullWidth
          />
        </div>
      </section>

      <section style={cardStyle}>
        <div style={{ display: "grid", gap: "0.2rem" }}>
          <strong style={sectionTitleStyle}>Built-in entity widget</strong>
          <span style={mutedStyle}>
            {activeExample
              ? `Previewing ${section.label.toLowerCase()} already in this workspace.`
              : "No existing workspace examples found, so this is the default preview."}
          </span>
        </div>
        {examples.length > 1 ? (
          <div style={{ display: "flex", gap: "0.35rem", overflowX: "auto", paddingBottom: "0.1rem" }}>
            {examples.map((example) => {
              const selected = activeExample?.id === example.id;
              return (
                <WorkspaceButton
                  key={example.id}
                  type="button"
                  appearance={selected ? "primaryOutline" : "chrome"}
                  onClick={() => setSelectedExampleId(example.id)}
                  style={{
                    minHeight: "1.8rem",
                    maxWidth: "11rem",
                    padding: "0 0.55rem",
                    fontSize: "0.7rem",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                  title={example.label}
                >
                  {example.label}
                </WorkspaceButton>
              );
            })}
          </div>
        ) : null}
        <div
          style={{
            border: "1px solid var(--workspace-border)",
            borderRadius: "0.75rem",
            background: "var(--workspace-panel-soft)",
            padding: "0.75rem",
            minWidth: 0,
          }}
        >
          <EntityRendererPreview section={section} renderer={renderer} example={activeExample} />
        </div>
      </section>

      <section style={cardStyle}>
        <div style={{ display: "grid", gap: "0.2rem" }}>
          <strong style={sectionTitleStyle}>Custom variant</strong>
          <span style={mutedStyle}>Start a widget template scoped to {section.label.toLowerCase()}.</span>
        </div>
        <WorkspaceButton type="button" appearance="chrome" size="xs" onClick={() => onAdd(section)} icon={<FiPlus aria-hidden />}>
          Add {section.label} widget
        </WorkspaceButton>
      </section>
    </div>
  );
}


function PlacementUsageSummary({ view }: { view: WidgetView }) {
  return (
    <section style={cardStyle}>
      <div style={{ display: "grid", gap: "0.2rem" }}>
        <strong style={sectionTitleStyle}>{view.title}</strong>
        <span style={mutedStyle}>Used in {targetSurfaceLabel(view.targetSurface)}</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: "0.65rem" }}>
        <div style={labelStyle}>
          Placement key
          <div style={summaryValueStyle}>{view.name}</div>
        </div>
        <div style={labelStyle}>
          Status
          <div style={summaryValueStyle}>{view.status}</div>
        </div>
      </div>
      <div style={labelStyle}>
        What it shows
        <div style={{ ...summaryValueStyle, display: "block", lineHeight: 1.45, whiteSpace: "pre-wrap" }}>
          {view.userQuery.trim() || "No usage summary provided."}
        </div>
      </div>
      {view.model?.trim() ? (
        <span style={mutedStyle}>Model: {view.model}</span>
      ) : null}
    </section>
  );
}

function useWidgetPromptGeneration(template: WidgetTemplate, onGenerated: () => void) {
  const [prompt, setPrompt] = useState(
    "Create demo props that show how this component should look with useful data.",
  );
  const [generatedProps, setGeneratedProps] = useState<Record<string, unknown> | null>(null);
  const [agentSession, setAgentSession] = useState<WorkspaceAgentSession | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setGeneratedProps(null);
    setAgentSession(null);
    setError(null);
    setPrompt("Create demo props that show how this component should look with useful data.");
  }, [template.id]);

  async function runTest() {
    try {
      setRunning(true);
      setError(null);
      const { startIso, endIso } = getTodayRange();
      const result = normalizeTestGenerateResponse(
        await runAction({
          action: "center.workspace.widgets.testProps.generate",
          opts: {
            componentName: template.name,
            userQuery: prompt,
            scopeKey: `widget-screen-test:${Date.now().toString(36)}`,
            startIso,
            endIso,
            model: "openai/gpt-5.4-mini",
            force: true,
          },
        }),
      );
      const props =
        result.cacheEntry?.props && typeof result.cacheEntry.props === "object"
          ? result.cacheEntry.props
          : null;
      const session = normalizeAgentSession(result.chat);
      setGeneratedProps(props);
      setAgentSession(session);
      if (result.error) {
        setError(result.error);
      }
      onGenerated();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to run widget test.");
    } finally {
      setRunning(false);
    }
  }

  const previewProps =
    generatedProps ??
    (template.exampleProps && typeof template.exampleProps === "object"
      ? (template.exampleProps as Record<string, unknown>)
      : {});

  return {
    prompt,
    setPrompt,
    generatedProps,
    agentSession,
    running,
    error,
    runTest,
    previewProps,
  };
}

const WIDGET_DETAIL_PREVIEW_MAX_WIDTH = "34rem";

function WidgetTemplateDetailColumn({
  template,
  views,
  cacheEntries,
  onSaved,
  onPromptGenerated,
}: {
  template: WidgetTemplate;
  views: WidgetView[];
  cacheEntries: WidgetCacheEntry[];
  onSaved: () => void;
  onPromptGenerated: () => void;
}) {
  const { prompt, setPrompt, generatedProps, agentSession, running, error, runTest, previewProps } =
    useWidgetPromptGeneration(template, onPromptGenerated);

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        minWidth: 0,
        overflowY: "auto",
        overflowX: "hidden",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div
        style={{
          flex: "0 0 auto",
          minHeight: "clamp(20rem, 68vh, 38rem)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          boxSizing: "border-box",
          padding: "1.25rem 1rem 1.5rem",
        }}
      >
        <div style={{ width: "100%", maxWidth: WIDGET_DETAIL_PREVIEW_MAX_WIDTH, minWidth: 0 }}>
          <header style={{ display: "grid", gap: "0.2rem", minWidth: 0, marginBottom: "0.85rem" }}>
            <h2 style={{ margin: 0, color: "var(--workspace-text)", fontSize: "1rem" }}>{template.displayName}</h2>
            <span style={mutedStyle}>{template.status}</span>
          </header>
          <div style={{ marginBottom: "0.85rem", border: "1px solid var(--workspace-border)", borderRadius: "0.75rem", overflow: "hidden" }}>
            <WorkspaceEntityContextRows
              entityType="center.widget.template"
              context={{ template, views, cacheEntries }}
              views={WORKSPACE_WIDGET_TEMPLATE_ENTITY_CONTEXT_VIEWS}
            />
          </div>
          <div
            style={{
              border: "1px solid var(--workspace-border)",
              borderRadius: "0.75rem",
              background: "var(--workspace-panel-soft)",
              padding: "1rem",
              minWidth: 0,
              maxHeight: "min(52vh, 28rem)",
              overflowY: "auto",
            }}
          >
            <CenterWidget name={template.name} {...previewProps} />
          </div>
        </div>
      </div>

      <div
        style={{
          flex: "0 0 auto",
          borderTop: "1px solid var(--workspace-border)",
          padding: "1rem 1rem 1.5rem",
          display: "grid",
          gap: "0.75rem",
          width: "100%",
          minWidth: 0,
          boxSizing: "border-box",
        }}
      >
        <section style={cardStyle}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem", alignItems: "flex-start" }}>
            <strong style={sectionTitleStyle}>Prompt</strong>
            <WorkspaceButton type="button" appearance="secondaryOutline" onClick={runTest} disabled={running || prompt.trim() === ""}>
              {running ? "Generating" : "Generate preview"}
            </WorkspaceButton>
          </div>
          <label style={labelStyle}>
            What should this component show?
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              rows={3}
              style={fieldStyle}
              placeholder="e.g. Search my sleep documents and show hours slept as a bar."
            />
          </label>
          {error ? <WorkspaceErrorToast actionName="workspace.widgets" message={error} /> : null}
        </section>

        <details style={{ ...cardStyle, padding: "0.65rem 0.85rem" }}>
          <summary style={{ ...sectionTitleStyle, cursor: "pointer", listStylePosition: "outside" }}>
            Details & debug
          </summary>
          <div style={{ display: "grid", gap: "0.75rem", marginTop: "0.75rem", paddingTop: "0.35rem" }}>
            <TemplateEditor template={template} onSaved={onSaved} />

            <div style={{ display: "grid", gap: "0.5rem" }}>
              <strong style={sectionTitleStyle}>Used in</strong>
              {views.length ? (
                views.map((view) => <PlacementUsageSummary key={view.id} view={view} />)
              ) : (
                <span style={mutedStyle}>This component is not used in any active views yet.</span>
              )}
            </div>

            <div style={{ display: "grid", gap: "0.35rem" }}>
              <strong style={sectionTitleStyle}>Recent generated data</strong>
              {cacheEntries.length ? (
                cacheEntries.map((entry) => (
                  <div key={entry.id} style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                    <span style={mutedStyle}>{entry.scopeKey}</span>
                    <span style={mutedStyle}>{entry.status}</span>
                  </div>
                ))
              ) : (
                <span style={mutedStyle}>No generated data yet.</span>
              )}
            </div>

            {generatedProps || agentSession ? (
              <div style={{ display: "grid", gap: "0.65rem" }}>
                <strong style={sectionTitleStyle}>Last prompt run</strong>
                {generatedProps ? (
                  <pre
                    style={{
                      margin: 0,
                      whiteSpace: "pre-wrap",
                      color: "var(--workspace-text-soft)",
                      fontSize: "0.74rem",
                    }}
                  >
                    {stringifyJson(generatedProps)}
                  </pre>
                ) : null}
                {agentSession ? <WorkspaceAgentSessionSummary session={agentSession} /> : null}
              </div>
            ) : null}
          </div>
        </details>
      </div>
    </div>
  );
}

export function CenterWorkspaceWidgets({
  templateId,
  navigate,
}: {
  templateId?: string;
  navigate: (pathname: string, search?: string) => void;
}) {
  const listQuery = useActionQuery<"center.workspace.widgets.list", undefined, WidgetLibraryResponse>(
    "center.workspace.widgets.list",
    undefined,
  );
  const documentsQuery = useActionQuery<"center.workspace.documents.get", undefined, WorkspaceDocumentsPreviewResponse>(
    "center.workspace.documents.get",
    undefined,
  );
  const filesQuery = useActionQuery<"center.workspace.files.list", undefined, WorkspaceFilesPreviewResponse>(
    "center.workspace.files.list",
    undefined,
  );
  const assetsQuery = useActionQuery<"center.workspace.assets.list", Record<string, never>, WorkspaceAssetsPreviewResponse>(
    "center.workspace.assets.list",
    {},
  );
  const sessionsQuery = useActionQuery<
    "center.workspace.chats.list",
    undefined,
    WorkspaceChatsPreviewResponse
  >("center.workspace.chats.list", undefined);
  const templates = useMemo(() => normalizeTemplates(listQuery.data?.templates), [listQuery.data?.templates]);
  const views = useMemo(() => normalizeViews(listQuery.data?.views), [listQuery.data?.views]);
  const cacheEntries = useMemo(
    () => normalizeCacheEntries(listQuery.data?.cacheEntries),
    [listQuery.data?.cacheEntries],
  );
  const documentExamples = useMemo(
    () => normalizeWorkspaceDocumentPreviews(documentsQuery.data?.documents),
    [documentsQuery.data?.documents],
  );
  const fileExamples = useMemo(
    () => normalizeWorkspaceFilePreviews(filesQuery.data?.files),
    [filesQuery.data?.files],
  );
  const assetExamples = useMemo(
    () => normalizeWorkspaceAssetPreviews(assetsQuery.data?.assets),
    [assetsQuery.data?.assets],
  );
  const chatExamples = useMemo(
    () => normalizeAgentSessions(sessionsQuery.data?.chats),
    [sessionsQuery.data?.chats],
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [selectedEntityRendererId, setSelectedEntityRendererId] = useState<string | null>(null);
  const [entityRendererDefaults, setEntityRendererDefaults] = useState<Record<string, string>>(() =>
    Object.fromEntries(ENTITY_RENDERER_SECTIONS.map((section) => [section.id, section.defaultRendererId])),
  );
  const [newTemplateSeed, setNewTemplateSeed] = useState<Partial<WidgetTemplate> | null>(null);
  const [editingNewTemplate, setEditingNewTemplate] = useState(false);
  const routeTemplateId = templateId?.trim() || null;

  const openNewComponent = useCallback(() => {
    setNewTemplateSeed(null);
    setEditingNewTemplate(true);
    setSelectedEntityRendererId(null);
    navigate(buildWorkspaceWidgetsPath());
  }, [navigate]);

  const openNewEntityWidget = useCallback(
    (section: EntityRendererSection) => {
      setNewTemplateSeed(entityTemplateSeed(section));
      setEditingNewTemplate(true);
      setSelectedEntityRendererId(null);
      navigate(buildWorkspaceWidgetsPath());
    },
    [navigate],
  );

  useEffect(() => {
    setSelectedTemplateId((current) => {
      if (routeTemplateId && templates.some((template) => template.id === routeTemplateId)) {
        return routeTemplateId;
      }
      if (current && templates.some((template) => template.id === current)) {
        return current;
      }
      return templates[0]?.id ?? null;
    });
  }, [routeTemplateId, templates]);

  useEffect(() => {
    if (typeof window === "undefined" || templates.length === 0) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get(WORKSPACE_WIDGETS_TEMPLATE_SEARCH_PARAM)?.trim();
    if (!fromUrl) {
      return;
    }
    const match = templates.find((template) => template.id === fromUrl);
    if (!match) {
      return;
    }
    setEditingNewTemplate(false);
    setNewTemplateSeed(null);
    setSelectedEntityRendererId(null);
    setSelectedTemplateId(fromUrl);
    navigate(buildWorkspaceWidgetsPath(fromUrl));
  }, [navigate, templates]);

  useEffect(() => {
    if (editingNewTemplate || selectedEntityRendererId || templates.length === 0) {
      return;
    }
    const canonicalTemplateId =
      routeTemplateId && templates.some((template) => template.id === routeTemplateId)
        ? routeTemplateId
        : selectedTemplateId && templates.some((template) => template.id === selectedTemplateId)
          ? selectedTemplateId
          : templates[0]?.id ?? null;
    if (canonicalTemplateId && canonicalTemplateId !== routeTemplateId) {
      navigate(buildWorkspaceWidgetsPath(canonicalTemplateId));
    }
  }, [editingNewTemplate, navigate, routeTemplateId, selectedEntityRendererId, selectedTemplateId, templates]);

  const selectedTemplate = editingNewTemplate
    ? newTemplate(newTemplateSeed ?? undefined)
    : selectedEntityRendererId
      ? null
      : templates.find((template) => template.id === selectedTemplateId) ?? null;
  const selectedEntityRenderer = useMemo(() => {
    if (!selectedEntityRendererId) {
      return null;
    }
    for (const section of ENTITY_RENDERER_SECTIONS) {
      const renderer = section.renderers.find((item) => item.id === selectedEntityRendererId);
      if (renderer) {
        return { section, renderer };
      }
    }
    return null;
  }, [selectedEntityRendererId]);
  const selectedEntityRendererExamples = useMemo(
    () =>
      selectedEntityRenderer
        ? buildEntityRendererExamples({
            section: selectedEntityRenderer.section,
            documents: documentExamples,
            files: fileExamples,
            assets: assetExamples,
            sessions: chatExamples,
          })
        : [],
    [assetExamples, chatExamples, documentExamples, fileExamples, selectedEntityRenderer],
  );
  const activeViews = views.filter((view) => view.status !== "archived");
  const selectedTemplateViews = selectedTemplate
    ? activeViews.filter((view) => view.componentName === selectedTemplate.name)
    : [];
  const selectedCacheEntries = selectedTemplate
    ? cacheEntries.filter((entry) => entry.componentName === selectedTemplate.name).slice(0, 8)
    : [];

  const widgetLibraryMajorSections = useMemo(() => {
    const builtins = templates.filter(isBuiltinWidgetTemplate);
    const custom = templates.filter((template) => !isBuiltinWidgetTemplate(template));
    const sections: Array<{ kind: "builtin" | "custom"; groups: WidgetTemplateStatusGroup[] }> = [];
    if (builtins.length > 0) {
      sections.push({ kind: "builtin", groups: groupWidgetTemplatesByStatus(builtins) });
    }
    if (custom.length > 0) {
      sections.push({ kind: "custom", groups: groupWidgetTemplatesByStatus(custom) });
    }
    return sections;
  }, [templates]);

  if (listQuery.isPending) {
    return (
      <WorkspaceListDetailLoadingState
        storageKey="widgets"
        initialSizes={[30, 70]}
        minWidths={[230, 420]}
        listTitle="Library"
        detailTitle="Widget preview"
        label="Loading widget library."
      />
    );
  }

  if (listQuery.isError) {
    return (
      <WorkspaceListErrorState>
        {listQuery.error instanceof Error ? listQuery.error.message : "Unable to load widget library."}
      </WorkspaceListErrorState>
    );
  }

  const libraryPanel = (
    <WorkspaceColumnView grow padding="none" scroll="hidden">
      <WorkspaceColumnHeader
        title="Library"
        splitColumnSide="left"
        actions={
          <>
            <span style={{ ...mutedStyle, fontSize: "0.68rem" }}>{templates.length}</span>
            <WorkspaceButton
              type="button"
              appearance="chrome"
              size="xs"
              aria-label="New component"
              title="New component"
              onClick={openNewComponent}
              icon={<FiPlus aria-hidden />}
            />
          </>
        }
      />
      <div
        style={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          overflowX: "hidden",
          overflowY: "auto",
          padding: "0.5rem 0 0.65rem",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "grid", gap: "0.45rem", minWidth: 0, width: "100%" }}>
          {templates.length === 0 ? (
            <WorkspaceListEmptyState>No UI components yet.</WorkspaceListEmptyState>
          ) : (
            widgetLibraryMajorSections.map((major, majorIndex) => {
              const majorLabel = major.kind === "builtin" ? "Built-in" : "Your components";
              const majorCount = major.groups.reduce((sum, group) => sum + group.items.length, 0);
              return (
                <div key={major.kind}>
                  <WidgetLibraryMajorSectionHeader label={majorLabel} count={majorCount} first={majorIndex === 0} />
                  {major.groups.map((group, groupIndex) => (
                    <section key={`${major.kind}-${group.status}`}>
                      <WidgetLibrarySectionHeader
                        label={group.label}
                        count={group.items.length}
                        first={groupIndex === 0}
                      />
                      <FileBrowserIconGrid
                        iconScale={1}
                        gap="0.65rem"
                        minColumnWidth={WIDGET_LIBRARY_CELL_MIN_WIDTH}
                        style={{
                          paddingLeft: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
                          paddingRight: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
                          boxSizing: "border-box",
                        }}
                      >
                        {group.items.map((template) => {
                          const itemId = template.id;
                          const isSelected =
                            !editingNewTemplate && !selectedEntityRendererId && selectedTemplateId === itemId;
                          return (
                            <WorkspaceEntityBoundary
                              key={itemId}
                              entity={{ entityType: "center.widget.template", entityId: itemId }}
                              label={template.displayName}
                              path={buildWorkspaceWidgetsPath(itemId)}
                              text={template.description}
                              style={{ minWidth: 0 }}
                            >
                              <IconGridCell
                                variant="fileBrowser"
                                type="button"
                                selected={isSelected}
                                style={{
                                  width: "100%",
                                  minWidth: 0,
                                  height: WIDGET_LIBRARY_CELL_HEIGHT,
                                  minHeight: WIDGET_LIBRARY_CELL_HEIGHT,
                                  overflow: "hidden",
                                }}
                                onClick={() => {
                                  setEditingNewTemplate(false);
                                  setNewTemplateSeed(null);
                                  setSelectedEntityRendererId(null);
                                  setSelectedTemplateId(itemId);
                                  navigate(buildWorkspaceWidgetsPath(itemId));
                                }}
                              >
                                <WidgetTemplateThumb template={template} />
                                <span
                                  style={{
                                    fontSize: "0.78rem",
                                    lineHeight: 1.25,
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                    maxWidth: "100%",
                                    fontWeight: 600,
                                    color: "var(--workspace-text)",
                                  }}
                                  title={template.displayName}
                                >
                                  {template.displayName}
                                </span>
                                <span
                                  style={{
                                    fontSize: "0.65rem",
                                    color: "var(--workspace-text-muted)",
                                    marginTop: "-0.05rem",
                                    maxWidth: "100%",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {template.name}
                                </span>
                              </IconGridCell>
                            </WorkspaceEntityBoundary>
                          );
                        })}
                      </FileBrowserIconGrid>
                    </section>
                  ))}
                </div>
              );
            })
          )}
          <div>
            <WidgetLibraryMajorSectionHeader
              label="Built-in entity widgets"
              count={ENTITY_RENDERER_SECTIONS.reduce((sum, section) => sum + section.renderers.length, 0)}
            />
            {ENTITY_RENDERER_SECTIONS.map((section) => {
              const selectedDefaultRendererId = entityRendererDefaults[section.id] ?? section.defaultRendererId;
              const sectionExamples = buildEntityRendererExamples({
                section,
                documents: documentExamples,
                files: fileExamples,
                assets: assetExamples,
                sessions: chatExamples,
              });
              return (
                <section key={section.id}>
                  <EntityRendererSectionHeader
                    section={section}
                    selectedRendererId={selectedDefaultRendererId}
                    onAdd={openNewEntityWidget}
                  />
                  <FileBrowserIconGrid
                    iconScale={1}
                    gap="0.65rem"
                    minColumnWidth={WIDGET_LIBRARY_CELL_MIN_WIDTH}
                    style={{
                      paddingLeft: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
                      paddingRight: WORKSPACE_COLUMN_CONTENT_X_INSET_CSS_VALUE,
                      boxSizing: "border-box",
                    }}
                  >
                    {section.renderers.map((renderer) => {
                      const isSelected = selectedEntityRendererId === renderer.id;
                      return (
                        <WorkspaceEntityBoundary
                          key={renderer.id}
                          entity={{ entityType: "center.entityRenderer", entityId: renderer.id }}
                          label={renderer.title}
                          text={renderer.description}
                          style={{ minWidth: 0 }}
                        >
                          <IconGridCell
                            variant="fileBrowser"
                            type="button"
                            selected={isSelected}
                            style={{
                              width: "100%",
                              minWidth: 0,
                              height: WIDGET_LIBRARY_CELL_HEIGHT,
                              minHeight: WIDGET_LIBRARY_CELL_HEIGHT,
                              overflow: "hidden",
                            }}
                            onClick={() => {
                              setEditingNewTemplate(false);
                              setNewTemplateSeed(null);
                              setSelectedEntityRendererId(renderer.id);
                            }}
                          >
                            <EntityRendererThumb section={section} renderer={renderer} example={sectionExamples[0]} />
                            <span
                              style={{
                                fontSize: "0.78rem",
                                lineHeight: 1.25,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                                maxWidth: "100%",
                                fontWeight: 600,
                                color: "var(--workspace-text)",
                              }}
                              title={renderer.title}
                            >
                              {renderer.title}
                            </span>
                            <span
                              style={{
                                fontSize: "0.65rem",
                                color: "var(--workspace-text-muted)",
                                marginTop: "-0.05rem",
                                maxWidth: "100%",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {section.entityType}
                            </span>
                          </IconGridCell>
                        </WorkspaceEntityBoundary>
                      );
                    })}
                  </FileBrowserIconGrid>
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </WorkspaceColumnView>
  );

  const detailTitle = selectedTemplate
    ? selectedTemplate.displayName
    : selectedEntityRenderer
      ? selectedEntityRenderer.renderer.title
      : "Details";

  const detailPanel = (
    <WorkspaceColumnView grow padding="none" scroll="hidden">
      <WorkspaceColumnHeader title={detailTitle} splitColumnSide="right" />
      {selectedTemplate ? (
        <WidgetTemplateDetailColumn
          template={selectedTemplate}
          views={selectedTemplateViews}
          cacheEntries={selectedCacheEntries}
          onSaved={() => {
            setEditingNewTemplate(false);
            setNewTemplateSeed(null);
            void listQuery.refetch();
          }}
          onPromptGenerated={() => {
            void listQuery.refetch();
          }}
        />
      ) : selectedEntityRenderer ? (
        <div
          style={{
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            overflowX: "hidden",
            overflowY: "auto",
            padding: "0.65rem",
            boxSizing: "border-box",
          }}
        >
          <EntityRendererDetailColumn
            section={selectedEntityRenderer.section}
            renderer={selectedEntityRenderer.renderer}
            selectedRendererId={
              entityRendererDefaults[selectedEntityRenderer.section.id] ??
              selectedEntityRenderer.section.defaultRendererId
            }
            examples={selectedEntityRendererExamples}
            onChangeDefaultRenderer={(rendererId) => {
              setEntityRendererDefaults((current) => ({
                ...current,
                [selectedEntityRenderer.section.id]: rendererId,
              }));
            }}
            onAdd={openNewEntityWidget}
          />
        </div>
      ) : (
        <WorkspaceListEmptyState>Select a UI component.</WorkspaceListEmptyState>
      )}
    </WorkspaceColumnView>
  );

  return (
    <WorkspaceMasterDetailSplit
      storageKey="widgets"
      initialSizes={[30, 70]}
      minWidths={[230, 420]}
      leftPanelOverflow="hidden"
      rightPanelOverflow="hidden"
      leftPanel={libraryPanel}
      rightEmpty={<WorkspaceListEmptyState>Select a UI component.</WorkspaceListEmptyState>}
      rightPanel={detailPanel}
    />
  );
}
