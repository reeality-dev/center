import { SCHEDULE_DOCUMENT_TAG } from "@center/center/workspace/workspaceScheduleConstants";
import {
  normalizeWorkspaceDocumentEmbed,
  type WorkspaceDocumentEmbed,
} from "./WorkspaceDocumentEmbeds.js";
import {
  normalizeWorkspaceEntityReference,
  type WorkspaceEntityReference as WorkspaceBoundaryEntityReference,
} from "./WorkspaceEntityBoundary.js";
import { resolveWorkspaceDocumentTimeIso } from "./workspaceDocumentTime.js";
import {
  normalizeWorkspaceDockLayoutNode,
  type WorkspaceDockLayoutNode,
} from "./workspaceDockLayoutModel.js";
type WorkspaceTodo = {
  id: string;
  text: string;
  done: boolean;
};

type WorkspaceDocumentModelFormat = "zod" | "typescript" | "json-schema" | "freeform";

type WorkspaceDocumentModel = {
  definitionFormat: WorkspaceDocumentModelFormat;
  definitionSource: string;
  parserSource: string;
  extractionPrompt: string;
  inferenceModel: string;
};

type WorkspaceDocumentExtraction = {
  modelDocumentId?: string | null;
  extractedAt?: string | null;
  modelDocumentRevisionId?: string | null;
  sourceDocumentRevisionId?: string | null;
  output?: unknown;
  errorMessage?: string | null;
};

export type WorkspaceDocumentForm = {
  schema: Record<string, unknown>;
  submitTitleTemplate?: string;
  submitTags?: string[];
};

export type WorkspaceDocumentFormSubmission = {
  formDocumentId: string;
  formDocumentRevisionId?: string | null;
  submittedAt: string;
  rawJson: Record<string, unknown>;
};

export type WorkspaceScheduleSpec =
  | {
      version: 1;
      timezone: string;
      rules: Array<
        | { id: string; kind: "interval"; every: number; unit: "minutes" | "hours" | "days"; startAt?: string | null }
        | { id: string; kind: "daily"; times: string[] }
        | { id: string; kind: "weekly"; days: number[]; times: string[] }
      >;
    };

export type WorkspaceScheduleParticipant =
  | {
      kind: "human";
      clerkUserId: string;
      label?: string;
    }
  | {
      kind: "virtual";
      virtualFriendId?: string;
      label: string;
      model: string;
      prompt?: string;
      note?: string;
    };

export type WorkspaceDocumentSchedule = {
  enabled?: boolean;
  prompt?: string;
  spec?: WorkspaceScheduleSpec | null;
  participant?: WorkspaceScheduleParticipant | null;
  timezone?: string;
  parsedAt?: string | null;
  parseError?: string | null;
  lastTriggeredAt?: string | null;
  nextRunAt?: string | null;
};

export type WorkspaceScheduleParseResponse = {
  prompt: string;
  timezone: string;
  spec: WorkspaceScheduleSpec;
  nextRunAt: string | null;
  summary: string;
};

export type WorkspaceFriendRow = {
  id?: string;
  kind?: "human" | "virtual";
  clerkUserId?: string;
  username?: string;
  displayName?: string;
  avatarColor?: string;
  status?: "owner" | "friend" | "virtual_friend";
  centerRole?: "admin" | "user";
  model?: string;
  prompt?: string;
  note?: string;
};

export type WorkspaceFriendsPayload = {
  viewer?: {
    canManage?: boolean;
  };
  friends?: WorkspaceFriendRow[];
};

export type WorkspaceDocumentComment = {
  id: string;
  from: number;
  to: number;
  selectedText: string;
  body: string;
  createdAt: string;
};

export type WorkspaceDocumentConnection = {
  entity: WorkspaceBoundaryEntityReference;
  label?: string;
  path?: string;
  source?: string;
  connectedAt: string;
};

export type WorkspaceDocument = {
  id: string;
  title: string;
  bodyHtml: string;
  tags: string[];
  todos: WorkspaceTodo[];
  embeds: WorkspaceDocumentEmbed[];
  comments: WorkspaceDocumentComment[];
  connections: WorkspaceDocumentConnection[];
  archivedAt?: string | null;
  /** User-editable instant for timeline ordering (ISO). Distinct from revision metadata. */
  time?: string;
  updatedAt: string;
  currentRevisionId?: string | null;
  currentRevisionCreatedAt?: string | null;
  model?: WorkspaceDocumentModel;
  extraction?: WorkspaceDocumentExtraction;
  form?: WorkspaceDocumentForm;
  formSubmission?: WorkspaceDocumentFormSubmission;
  schedule?: WorkspaceDocumentSchedule;
};
export const DOCUMENTS_STORAGE_KEY = "openclaw.documents.route.v1";
export const DOCUMENTS_EDITOR_SCROLL_STORAGE_PREFIX = "openclaw.documents.editor-scroll.route.v1:";
export const DOCUMENT_COMPONENT_LINK_PREFIX = "#workspace-component:";
export const DOCUMENT_DOCUMENT_LINK_PREFIX = "#workspace-document:";
export const DOCUMENT_SEARCH_SESSION_LINK_PREFIX = "#workspace-search-session:";
export const ITEM_DOCUMENT_TAG = "item";
export const MODEL_DOCUMENT_TAG = "model";
export const FORM_DOCUMENT_TAG = "form";
export const FORM_RESPONSE_DOCUMENT_TAG = "form-response";
const DEFAULT_WORKSPACE_EXTRACTION_MODEL = "openai/gpt-5.4-mini";
const DEFAULT_MODEL_DEFINITION_SOURCE =
  'z.object({\n  summary: z.string(),\n  confidence: z.number().min(0).max(1),\n  signals: z.array(z.string()).default([]),\n})';
const DEFAULT_MODEL_EXTRACTION_PROMPT =
  "Extract grounded structured data from the source document. Keep the JSON concise and supported by the document.";

export const PERSIST_SAVE_DEBOUNCE_MS = 400;
export const PERSIST_SAVED_VISIBLE_MS = 2000;
export const DOCUMENT_REVISION_BATCH_SIZE = 80;

export type WorkspaceDocumentsActionResponse = {
  exists: boolean;
  documents: WorkspaceDocument[];
  layout?: WorkspaceDockLayoutNode<string> | null;
  updatedAt?: string;
  document?: WorkspaceDocument;
};

export type WorkspaceDocumentsRemoteChange = {
  documents: WorkspaceDocument[];
  layout: WorkspaceDockLayoutNode<string> | null;
  payloadJson: string;
  updatedAt?: string;
  detectedAt: string;
};

export type WorkspaceDocumentsInitialState = {
  documents: WorkspaceDocument[];
  layout: WorkspaceDockLayoutNode<string> | null;
  payloadJson: string;
  contentJson: string;
  updatedAt: string | null;
};

export type WorkspaceDocumentRevisionSummary = {
  id: string;
  documentId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  isCurrent: boolean;
};

export type WorkspaceDocumentRevisionsActionResponse = {
  documentId: string;
  revisions: WorkspaceDocumentRevisionSummary[];
};

export type WorkspaceDocumentBranch = {
  id: string;
  documentId: string;
  status: "draft" | "submitted" | "merged" | "rejected";
  proposerClerkUserId: string;
  reviewOwnerClerkUserId?: string | null;
  reviewerClerkUserId?: string | null;
  submittedAt?: string | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  mergeFailureReason?: string | null;
  createdAt: string;
  updatedAt: string;
  isStale: boolean;
  draftDocument: WorkspaceDocument;
};

export type WorkspaceDocumentBranchesActionResponse = {
  documentId: string;
  branches: WorkspaceDocumentBranch[];
};

export type WorkspaceDocumentRevisionActionResponse = {
  documentId: string;
  revisionId: string;
  createdAt: string;
  isCurrent: boolean;
  document: WorkspaceDocument;
};

export type WorkspaceDocumentsHistoryActionResponse = {
  headCommitId: string | null;
  canUndo: boolean;
  canRedo: boolean;
  redoDepth: number;
};

export const DEFAULT_DOCUMENTS: WorkspaceDocument[] = [
  {
    id: "brief",
    title: "Project brief",
    bodyHtml:
      "<h1>Project brief</h1><p>Outline the main goal, the current constraints, and the next decisions to make.</p>",
    tags: ["brief"],
    todos: [
      { id: "brief-1", text: "Confirm the main goal", done: false },
      { id: "brief-2", text: "List current constraints", done: true },
    ],
    embeds: [],
    comments: [],
    connections: [],
    archivedAt: null,
    time: "2026-04-12T08:30:00.000Z",
    updatedAt: "2026-04-12T08:30:00.000Z",
  },
  {
    id: "notes",
    title: "Research notes",
    bodyHtml:
      "<h1>Research notes</h1><ul><li>Capture source links.</li><li>Mark weak assumptions.</li><li>Keep follow-up questions obvious.</li></ul>",
    tags: ["research"],
    todos: [{ id: "notes-1", text: "Add source links", done: false }],
    embeds: [],
    comments: [],
    connections: [],
    archivedAt: null,
    time: "2026-04-11T19:20:00.000Z",
    updatedAt: "2026-04-11T19:20:00.000Z",
  },
  {
    id: "draft",
    title: "Draft",
    bodyHtml:
      "<h1>Draft</h1><p>Use this space for the first pass. Tighten structure after the ideas are down.</p>",
    tags: ["draft"],
    todos: [],
    embeds: [],
    comments: [],
    connections: [],
    archivedAt: null,
    time: "2026-04-10T15:05:00.000Z",
    updatedAt: "2026-04-10T15:05:00.000Z",
  },
  {
    id: "summary-model",
    title: "Structured summary model",
    bodyHtml:
      "<h1>Structured summary model</h1><p>Use this model against another document to extract a concise grounded summary.</p>",
    tags: [MODEL_DOCUMENT_TAG],
    todos: [],
    embeds: [],
    comments: [],
    connections: [],
    archivedAt: null,
    time: "2026-04-13T09:00:00.000Z",
    updatedAt: "2026-04-13T09:00:00.000Z",
    model: {
      definitionFormat: "zod",
      definitionSource: DEFAULT_MODEL_DEFINITION_SOURCE,
      parserSource: DEFAULT_MODEL_DEFINITION_SOURCE,
      extractionPrompt: DEFAULT_MODEL_EXTRACTION_PROMPT,
      inferenceModel: DEFAULT_WORKSPACE_EXTRACTION_MODEL,
    },
  },
];
export function normalizeDocumentTags(tags: string[]): string[] {
  return [...new Set(tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
}

function hslChannelToHex(value: number): string {
  return Math.round(Math.max(0, Math.min(255, value)))
    .toString(16)
    .padStart(2, "0");
}

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const s = Math.max(0, Math.min(100, saturation)) / 100;
  const l = Math.max(0, Math.min(100, lightness)) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const h = (((hue % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((h % 2) - 1));
  let red = 0;
  let green = 0;
  let blue = 0;
  if (h >= 0 && h < 1) {
    red = c;
    green = x;
  } else if (h < 2) {
    red = x;
    green = c;
  } else if (h < 3) {
    green = c;
    blue = x;
  } else if (h < 4) {
    green = x;
    blue = c;
  } else if (h < 5) {
    red = x;
    blue = c;
  } else {
    red = c;
    blue = x;
  }
  const match = l - c / 2;
  return `#${hslChannelToHex((red + match) * 255)}${hslChannelToHex((green + match) * 255)}${hslChannelToHex((blue + match) * 255)}`;
}

export function documentTagColor(tag: string): string {
  let hash = 0;
  for (const char of tag) {
    hash = (hash * 31 + char.charCodeAt(0)) | 0;
  }
  const hue = Math.abs(hash) % 360;
  return hslToHex(hue, 72, 62);
}

export function isItemDocument(document: Pick<WorkspaceDocument, "tags">): boolean {
  return document.tags.includes(ITEM_DOCUMENT_TAG);
}

export function isModelDocument(document: Pick<WorkspaceDocument, "tags">): boolean {
  return document.tags.includes(MODEL_DOCUMENT_TAG);
}

export function isFormDocument(document: Pick<WorkspaceDocument, "form" | "tags">): boolean {
  return document.form != null || document.tags.includes(FORM_DOCUMENT_TAG);
}

export function isScheduleDocument(document: Pick<WorkspaceDocument, "schedule" | "tags">): boolean {
  return document.schedule != null || document.tags.includes(SCHEDULE_DOCUMENT_TAG);
}

const STRUCTURAL_LIST_ROW_TAG = new Set<string>([
  ITEM_DOCUMENT_TAG,
  MODEL_DOCUMENT_TAG,
  FORM_DOCUMENT_TAG,
  FORM_RESPONSE_DOCUMENT_TAG,
  SCHEDULE_DOCUMENT_TAG,
]);

export function displayableDocumentTags(document: WorkspaceDocument): string[] {
  const out: string[] = [];
  for (const raw of document.tags) {
    if (typeof raw !== "string") {
      continue;
    }
    const tag = raw.trim().toLowerCase();
    if (tag === "" || STRUCTURAL_LIST_ROW_TAG.has(tag)) {
      continue;
    }
    out.push(tag);
  }
  return out;
}

export function createDefaultWorkspaceDocumentModel(): WorkspaceDocumentModel {
  return {
    definitionFormat: "zod",
    definitionSource: DEFAULT_MODEL_DEFINITION_SOURCE,
    parserSource: DEFAULT_MODEL_DEFINITION_SOURCE,
    extractionPrompt: DEFAULT_MODEL_EXTRACTION_PROMPT,
    inferenceModel: DEFAULT_WORKSPACE_EXTRACTION_MODEL,
  };
}

export function createDefaultWorkspaceDocumentForm(title = "New form"): WorkspaceDocumentForm {
  return {
    schema: {
      type: "object",
      title,
      properties: {
        summary: {
          type: "string",
          title: "Summary",
        },
        notes: {
          type: "string",
          title: "Notes",
        },
      },
      required: ["summary"],
    },
    submitTitleTemplate: `${title} response`,
    submitTags: [FORM_RESPONSE_DOCUMENT_TAG],
  };
}

export function createDefaultWorkspaceDocumentSchedule(): WorkspaceDocumentSchedule {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  return {
    enabled: true,
    prompt: "",
    spec: null,
    participant: null,
    timezone,
    parsedAt: null,
    parseError: null,
    lastTriggeredAt: null,
    nextRunAt: null,
  };
}
export function isPlainJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value != null && !Array.isArray(value);
}
export type WorkspaceFormField = {
  key: string;
  title: string;
  description?: string;
  type: string;
  enumValues?: string[];
};

export function readWorkspaceFormTitle(form: WorkspaceDocumentForm, fallback: string): string {
  const title = form.schema.title;
  return typeof title === "string" && title.trim() !== "" ? title : fallback;
}

export function readWorkspaceFormRequiredKeys(form: WorkspaceDocumentForm): Set<string> {
  const required = form.schema.required;
  if (!Array.isArray(required)) {
    return new Set();
  }
  return new Set(required.filter((key): key is string => typeof key === "string"));
}

export function readWorkspaceFormFields(form: WorkspaceDocumentForm): WorkspaceFormField[] {
  const properties = form.schema.properties;
  if (!isPlainJsonObject(properties)) {
    return [];
  }
  return Object.entries(properties).flatMap(([key, rawProperty]) => {
    if (!isPlainJsonObject(rawProperty)) {
      return [];
    }
    const title = rawProperty.title;
    const description = rawProperty.description;
    const type = rawProperty.type;
    const enumValues = Array.isArray(rawProperty.enum)
      ? rawProperty.enum
          .map((value) => (typeof value === "string" ? value : String(value)))
          .filter(Boolean)
      : undefined;
    return [
      {
        key,
        title: typeof title === "string" && title.trim() !== "" ? title : key,
        description: typeof description === "string" ? description : undefined,
        type: typeof type === "string" ? type : enumValues ? "string" : "string",
        enumValues,
      },
    ];
  });
}
function normalizeWorkspaceDocumentModel(value: unknown): WorkspaceDocumentModel | null {
  if (typeof value !== "object" || value == null) {
    return null;
  }
  const model = value as {
    definitionFormat?: unknown;
    definitionSource?: unknown;
    parserSource?: unknown;
    extractionPrompt?: unknown;
    inferenceModel?: unknown;
  };
  if (
    (model.definitionFormat !== "zod" &&
      model.definitionFormat !== "typescript" &&
      model.definitionFormat !== "json-schema" &&
      model.definitionFormat !== "freeform") ||
    typeof model.definitionSource !== "string" ||
    typeof model.parserSource !== "string" ||
    typeof model.extractionPrompt !== "string" ||
    typeof model.inferenceModel !== "string"
  ) {
    return null;
  }
  return {
    definitionFormat: model.definitionFormat,
    definitionSource: model.definitionSource,
    parserSource: model.parserSource,
    extractionPrompt: model.extractionPrompt,
    inferenceModel: model.inferenceModel,
  };
}


function normalizeWorkspaceDocumentForm(value: unknown): WorkspaceDocumentForm | null {
  if (!isPlainJsonObject(value) || !isPlainJsonObject(value.schema)) {
    return null;
  }
  return {
    schema: value.schema,
    submitTitleTemplate:
      typeof value.submitTitleTemplate === "string" ? value.submitTitleTemplate : undefined,
    submitTags: Array.isArray(value.submitTags)
      ? normalizeDocumentTags(
          value.submitTags.filter((tag): tag is string => typeof tag === "string"),
        )
      : undefined,
  };
}

function normalizeWorkspaceDocumentFormSubmission(
  value: unknown,
): WorkspaceDocumentFormSubmission | null {
  if (!isPlainJsonObject(value)) {
    return null;
  }
  if (
    typeof value.formDocumentId !== "string" ||
    typeof value.submittedAt !== "string" ||
    !isPlainJsonObject(value.rawJson)
  ) {
    return null;
  }
  return {
    formDocumentId: value.formDocumentId,
    formDocumentRevisionId:
      typeof value.formDocumentRevisionId === "string" || value.formDocumentRevisionId == null
        ? value.formDocumentRevisionId ?? null
        : null,
    submittedAt: value.submittedAt,
    rawJson: value.rawJson,
  };
}

function normalizeWorkspaceScheduleSpec(value: unknown): WorkspaceScheduleSpec | null {
  if (!isPlainJsonObject(value) || value.version !== 1 || typeof value.timezone !== "string" || !Array.isArray(value.rules)) {
    return null;
  }
  const rules = value.rules.flatMap((rule): WorkspaceScheduleSpec["rules"] => {
    if (!isPlainJsonObject(rule) || typeof rule.id !== "string" || typeof rule.kind !== "string") {
      return [];
    }
    if (
      rule.kind === "interval" &&
      typeof rule.every === "number" &&
      Number.isInteger(rule.every) &&
      rule.every > 0 &&
      (rule.unit === "minutes" || rule.unit === "hours" || rule.unit === "days")
    ) {
      return [{
        id: rule.id,
        kind: "interval",
        every: rule.every,
        unit: rule.unit,
        startAt: typeof rule.startAt === "string" || rule.startAt == null ? rule.startAt ?? null : null,
      }];
    }
    if (rule.kind === "daily" && Array.isArray(rule.times)) {
      const times = rule.times.filter((time): time is string => typeof time === "string");
      return times.length > 0 ? [{ id: rule.id, kind: "daily", times }] : [];
    }
    if (rule.kind === "weekly" && Array.isArray(rule.days) && Array.isArray(rule.times)) {
      const days = rule.days.filter((day): day is number => Number.isInteger(day) && day >= 0 && day <= 6);
      const times = rule.times.filter((time): time is string => typeof time === "string");
      return days.length > 0 && times.length > 0 ? [{ id: rule.id, kind: "weekly", days, times }] : [];
    }
    return [];
  });
  return rules.length > 0 ? { version: 1, timezone: value.timezone, rules } : null;
}

function normalizeWorkspaceScheduleParticipant(value: unknown): WorkspaceScheduleParticipant | null {
  if (!isPlainJsonObject(value) || typeof value.kind !== "string") {
    return null;
  }
  if (value.kind === "human" && typeof value.clerkUserId === "string") {
    return {
      kind: "human",
      clerkUserId: value.clerkUserId,
      label: typeof value.label === "string" ? value.label : undefined,
    };
  }
  if (value.kind === "virtual" && typeof value.label === "string" && typeof value.model === "string") {
    return {
      kind: "virtual",
      label: value.label,
      model: value.model,
      virtualFriendId: typeof value.virtualFriendId === "string" ? value.virtualFriendId : undefined,
      prompt: typeof value.prompt === "string" ? value.prompt : undefined,
      note: typeof value.note === "string" ? value.note : undefined,
    };
  }
  return null;
}

function normalizeWorkspaceDocumentSchedule(value: unknown): WorkspaceDocumentSchedule | null {
  if (!isPlainJsonObject(value)) {
    return null;
  }
  return {
    enabled: typeof value.enabled === "boolean" ? value.enabled : true,
    prompt: typeof value.prompt === "string" ? value.prompt : "",
    spec: normalizeWorkspaceScheduleSpec(value.spec) ?? null,
    participant: normalizeWorkspaceScheduleParticipant(value.participant) ?? null,
    timezone: typeof value.timezone === "string" ? value.timezone : undefined,
    parsedAt: typeof value.parsedAt === "string" || value.parsedAt == null ? value.parsedAt ?? null : null,
    parseError: typeof value.parseError === "string" || value.parseError == null ? value.parseError ?? null : null,
    lastTriggeredAt: typeof value.lastTriggeredAt === "string" || value.lastTriggeredAt == null ? value.lastTriggeredAt ?? null : null,
    nextRunAt: typeof value.nextRunAt === "string" || value.nextRunAt == null ? value.nextRunAt ?? null : null,
  };
}

function normalizeWorkspaceDocumentExtraction(value: unknown): WorkspaceDocumentExtraction | null {
  if (typeof value !== "object" || value == null) {
    return null;
  }
  const extraction = value as {
    modelDocumentId?: unknown;
    extractedAt?: unknown;
    modelDocumentRevisionId?: unknown;
    sourceDocumentRevisionId?: unknown;
    output?: unknown;
    errorMessage?: unknown;
  };
  return {
    modelDocumentId:
      typeof extraction.modelDocumentId === "string" || extraction.modelDocumentId == null
        ? extraction.modelDocumentId ?? null
        : null,
    extractedAt:
      typeof extraction.extractedAt === "string" || extraction.extractedAt == null
        ? extraction.extractedAt ?? null
        : null,
    modelDocumentRevisionId:
      typeof extraction.modelDocumentRevisionId === "string" ||
      extraction.modelDocumentRevisionId == null
        ? extraction.modelDocumentRevisionId ?? null
        : null,
    sourceDocumentRevisionId:
      typeof extraction.sourceDocumentRevisionId === "string" ||
      extraction.sourceDocumentRevisionId == null
        ? extraction.sourceDocumentRevisionId ?? null
        : null,
    output: extraction.output,
    errorMessage:
      typeof extraction.errorMessage === "string" || extraction.errorMessage == null
        ? extraction.errorMessage ?? null
        : null,
  };
}
export function normalizeItemTitleSeed(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function summarizeDocumentBodyHtml(value: string, maxLength = 180): string {
  const plainText = value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (plainText.length <= maxLength) {
    return plainText;
  }
  return `${plainText.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

export function sanitizeWorkspaceDocumentBodyHtml(value: string): string {
  return value
    .replace(
      /<button[^>]*center-workspace-documents-inline-component-preview[^>]*>[\s\S]*?<\/button>/giu,
      "",
    )
    .replace(
      /<a([^>]*href="(?:#workspace-component:[^"]+|#workspace-document:[^"]+|#workspace-search-session:[^"]+)")([^>]*)\s+target="_blank"([^>]*)>/giu,
      "<a$1$2$3>",
    )
    .replace(
      /<a([^>]*href="(?:#workspace-component:[^"]+|#workspace-document:[^"]+|#workspace-search-session:[^"]+)")([^>]*)\s+rel="noopener noreferrer nofollow"([^>]*)>/giu,
      "<a$1$2$3>",
    )
    .replace(/(?:Body map[\p{L}]{3,} \d{1,2} · (?:No marks|\d+ areas?)){2,}/gu, "")
    .replace(/(?:Timeline\d+ steps?){2,}/g, "");
}

function normalizeWorkspaceTodo(value: unknown): WorkspaceTodo | null {
  if (typeof value !== "object" || value == null) {
    return null;
  }

  const todo = value as {
    id?: unknown;
    text?: unknown;
    done?: unknown;
  };

  if (
    typeof todo.id !== "string" ||
    typeof todo.text !== "string" ||
    typeof todo.done !== "boolean"
  ) {
    return null;
  }

  return {
    id: todo.id,
    text: todo.text,
    done: todo.done,
  };
}

function normalizeWorkspaceDocumentComment(value: unknown): WorkspaceDocumentComment | null {
  if (typeof value !== "object" || value == null) {
    return null;
  }
  const comment = value as {
    id?: unknown;
    from?: unknown;
    to?: unknown;
    selectedText?: unknown;
    body?: unknown;
    createdAt?: unknown;
  };
  if (
    typeof comment.id !== "string" ||
    typeof comment.from !== "number" ||
    typeof comment.to !== "number" ||
    typeof comment.selectedText !== "string" ||
    typeof comment.body !== "string" ||
    typeof comment.createdAt !== "string"
  ) {
    return null;
  }
  return {
    id: comment.id,
    from: Math.max(0, Math.floor(comment.from)),
    to: Math.max(0, Math.floor(comment.to)),
    selectedText: comment.selectedText,
    body: comment.body,
    createdAt: comment.createdAt,
  };
}

export function workspaceConnectionKey(entity: WorkspaceBoundaryEntityReference): string {
  const normalized = normalizeWorkspaceEntityReference(entity);
  return `${normalized.entityType}:${normalized.entityId}:${normalized.revisionId ?? ""}`;
}

function normalizeWorkspaceDocumentConnection(value: unknown): WorkspaceDocumentConnection | null {
  if (typeof value !== "object" || value == null) {
    return null;
  }
  const connection = value as {
    entity?: unknown;
    label?: unknown;
    path?: unknown;
    source?: unknown;
    connectedAt?: unknown;
  };
  if (typeof connection.entity !== "object" || connection.entity == null) {
    return null;
  }
  const entity = connection.entity as {
    entityType?: unknown;
    entityId?: unknown;
    revisionId?: unknown;
  };
  if (
    typeof entity.entityType !== "string" ||
    typeof entity.entityId !== "string" ||
    entity.entityId.trim() === ""
  ) {
    return null;
  }
  return {
    entity: normalizeWorkspaceEntityReference({
      entityType: entity.entityType,
      entityId: entity.entityId,
      revisionId: typeof entity.revisionId === "string" ? entity.revisionId : undefined,
    }),
    label: typeof connection.label === "string" && connection.label.trim()
      ? connection.label.trim()
      : undefined,
    path: typeof connection.path === "string" && connection.path.trim()
      ? connection.path.trim()
      : undefined,
    source: typeof connection.source === "string" && connection.source.trim()
      ? connection.source.trim()
      : undefined,
    connectedAt: typeof connection.connectedAt === "string" && connection.connectedAt.trim()
      ? connection.connectedAt
      : nowIso(),
  };
}

function normalizeWorkspaceDocumentConnections(value: unknown): WorkspaceDocumentConnection[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<string>();
  const connections: WorkspaceDocumentConnection[] = [];
  for (const entry of value) {
    const connection = normalizeWorkspaceDocumentConnection(entry);
    if (!connection) {
      continue;
    }
    const key = workspaceConnectionKey(connection.entity);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    connections.push(connection);
  }
  return connections;
}

export function normalizeWorkspaceDocument(value: unknown): WorkspaceDocument | null {
  if (typeof value !== "object" || value == null) {
    return null;
  }

  const document = value as {
    id?: unknown;
    title?: unknown;
    bodyHtml?: unknown;
    tags?: unknown;
    todos?: unknown;
    embeds?: unknown;
    comments?: unknown;
    connections?: unknown;
    archivedAt?: unknown;
    time?: unknown;
    updatedAt?: unknown;
    currentRevisionId?: unknown;
    currentRevisionCreatedAt?: unknown;
    model?: unknown;
    extraction?: unknown;
    form?: unknown;
    formSubmission?: unknown;
    schedule?: unknown;
  };

  if (
    typeof document.id !== "string" ||
    typeof document.title !== "string" ||
    typeof document.bodyHtml !== "string" ||
    typeof document.updatedAt !== "string"
  ) {
    return null;
  }

  const todos = Array.isArray(document.todos)
    ? document.todos
        .map((todo) => normalizeWorkspaceTodo(todo))
        .filter((todo): todo is WorkspaceTodo => todo != null)
    : [];
  const embeds = Array.isArray(document.embeds)
    ? document.embeds
        .map((embed) => normalizeWorkspaceDocumentEmbed(embed))
        .filter((embed): embed is WorkspaceDocumentEmbed => embed != null)
    : [];
  const comments = Array.isArray(document.comments)
    ? document.comments
        .map((comment) => normalizeWorkspaceDocumentComment(comment))
        .filter((comment): comment is WorkspaceDocumentComment => comment != null)
    : [];
  const normalizedTags = Array.isArray(document.tags)
    ? normalizeDocumentTags(document.tags.filter((tag): tag is string => typeof tag === "string"))
    : [];
  const normalizedModel = normalizeWorkspaceDocumentModel(document.model);
  const normalizedForm = normalizeWorkspaceDocumentForm(document.form);

  return {
    id: document.id,
    title: document.title,
    bodyHtml: sanitizeWorkspaceDocumentBodyHtml(document.bodyHtml),
    tags: normalizedTags,
    todos,
    embeds,
    comments,
    connections: normalizeWorkspaceDocumentConnections(document.connections),
    archivedAt:
      typeof document.archivedAt === "string" || document.archivedAt == null
        ? document.archivedAt ?? null
        : null,
    time: resolveWorkspaceDocumentTimeIso({
      time: typeof document.time === "string" ? document.time : undefined,
      updatedAt: document.updatedAt,
    }),
    updatedAt: document.updatedAt,
    currentRevisionId:
      typeof document.currentRevisionId === "string" || document.currentRevisionId == null
        ? document.currentRevisionId ?? null
        : null,
    currentRevisionCreatedAt:
      typeof document.currentRevisionCreatedAt === "string" ||
      document.currentRevisionCreatedAt == null
        ? document.currentRevisionCreatedAt ?? null
        : null,
    model:
      normalizedTags.includes(MODEL_DOCUMENT_TAG)
        ? normalizedModel ?? createDefaultWorkspaceDocumentModel()
        : normalizedModel ?? undefined,
    extraction: normalizeWorkspaceDocumentExtraction(document.extraction) ?? undefined,
    form:
      normalizedTags.includes(FORM_DOCUMENT_TAG)
        ? normalizedForm ?? createDefaultWorkspaceDocumentForm(document.title)
        : normalizedForm ?? undefined,
    formSubmission:
      normalizeWorkspaceDocumentFormSubmission(document.formSubmission) ?? undefined,
    schedule: normalizedTags.includes(SCHEDULE_DOCUMENT_TAG)
      ? normalizeWorkspaceDocumentSchedule(document.schedule) ?? createDefaultWorkspaceDocumentSchedule()
      : normalizeWorkspaceDocumentSchedule(document.schedule) ?? undefined,
  };
}

export function clearLegacyStoredDocumentsData(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(DOCUMENTS_STORAGE_KEY);
  } catch {
    // Ignore local storage write failures.
  }
}

export function normalizeWorkspaceDocumentsList(value: unknown): WorkspaceDocument[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .map((document) => normalizeWorkspaceDocument(document))
    .filter((document): document is WorkspaceDocument => document != null);
}

export function normalizeWorkspaceDocumentsLayout(
  value: unknown,
): WorkspaceDockLayoutNode<string> | null {
  return normalizeWorkspaceDockLayoutNode(value);
}

export function serializeWorkspaceDocumentsState(
  documents: WorkspaceDocument[],
  layout: WorkspaceDockLayoutNode<string> | null,
): string {
  return JSON.stringify({
    documents,
    layout,
  });
}

export function serializeWorkspaceDocumentsContent(documents: WorkspaceDocument[]): string {
  return JSON.stringify({ documents });
}

export function readCachedWorkspaceDocumentsInitialState(
  payload: WorkspaceDocumentsActionResponse | undefined,
): WorkspaceDocumentsInitialState | null {
  if (!payload?.exists) {
    return null;
  }
  const documents = normalizeWorkspaceDocumentsList(payload.documents);
  const layout = normalizeWorkspaceDocumentsLayout(payload.layout);
  return {
    documents,
    layout,
    payloadJson: serializeWorkspaceDocumentsState(documents, layout),
    contentJson: serializeWorkspaceDocumentsContent(documents),
    updatedAt: payload.updatedAt ?? null,
  };
}

export function nowIso(): string {
  return new Date().toISOString();
}
