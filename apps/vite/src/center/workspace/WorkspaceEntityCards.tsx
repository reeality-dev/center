import {
  normalizeWorkspaceEntityReference,
  type WorkspaceEntityReference,
} from "./WorkspaceEntityBoundary.js";
import { WorkspaceEntityCardWidget } from "./WorkspaceEntityCardWidget.js";
import { useOptionalOpenWorkspaceEntityModal } from "./WorkspaceEntityModal.js";
import { buildWorkspaceFilePath } from "./parseWorkspacePath.js";

type WorkspaceEntityCard = {
  entity: WorkspaceEntityReference;
  rendererId: string;
  title: string;
  subtitle?: string;
  body?: string;
  status?: string;
  path?: string;
  data?: Record<string, unknown>;
};

type WorkspaceEntityCardOpenHandler = (card: WorkspaceEntityCard) => boolean;

type WorkspaceEntityCardsArtifact = {
  type: "entityCards";
  cards: WorkspaceEntityCard[];
};

export function normalizeWorkspaceEntityCardsArtifact(
  artifact: unknown,
): WorkspaceEntityCardsArtifact | null {
  if (!artifact || typeof artifact !== "object") {
    return null;
  }
  const raw = artifact as { type?: unknown; cards?: unknown };
  if (raw.type !== "entityCards" || !Array.isArray(raw.cards)) {
    return null;
  }
  const cards = raw.cards.flatMap((card): WorkspaceEntityCard[] => {
    if (!card || typeof card !== "object") {
      return [];
    }
    const rawCard = card as Record<string, unknown>;
    const rawEntity = rawCard.entity;
    if (!rawEntity || typeof rawEntity !== "object") {
      return [];
    }
    const entityRecord = rawEntity as Record<string, unknown>;
    const entityType = typeof entityRecord.entityType === "string" ? entityRecord.entityType : "";
    const entityId = typeof entityRecord.entityId === "string" ? entityRecord.entityId : "";
    const title = typeof rawCard.title === "string" ? rawCard.title : "";
    const rendererId = typeof rawCard.rendererId === "string" ? rawCard.rendererId : "";
    if (entityType.trim() === "" || entityId.trim() === "" || title.trim() === "") {
      return [];
    }
    return [
      {
        entity: normalizeWorkspaceEntityReference({
          entityType,
          entityId,
          revisionId:
            typeof entityRecord.revisionId === "string" ? entityRecord.revisionId : undefined,
        }),
        rendererId: rendererId || "center.entity.card",
        title,
        subtitle: typeof rawCard.subtitle === "string" ? rawCard.subtitle : undefined,
        body: typeof rawCard.body === "string" ? rawCard.body : undefined,
        status: typeof rawCard.status === "string" ? rawCard.status : undefined,
        path:
          typeof rawCard.path === "string"
            ? rawCard.path
            : entityType === "file" || entityType === "center.file"
              ? buildWorkspaceFilePath(entityId)
              : undefined,
        data:
          rawCard.data && typeof rawCard.data === "object" && !Array.isArray(rawCard.data)
            ? (rawCard.data as Record<string, unknown>)
            : undefined,
      },
    ];
  });
  if (cards.length === 0) {
    return null;
  }
  return {
    type: "entityCards",
    cards,
  };
}

export function WorkspaceEntityCardsArtifactView({
  artifact,
  navigate,
  onOpenCard,
}: {
  artifact: WorkspaceEntityCardsArtifact;
  navigate?: (path: string) => void;
  onOpenCard?: WorkspaceEntityCardOpenHandler;
}) {
  const openEntityModal = useOptionalOpenWorkspaceEntityModal();
  /** Tiles in conversation/docs: equal-width columns instead of one card per full row */
  const tileMin = "min(100%, 9.75rem)";
  function openCard(card: WorkspaceEntityCard, path?: string) {
    if (onOpenCard?.(card)) {
      return;
    }
    if (
      openEntityModal?.({
        entityType: card.entity.entityType,
        entityId: card.entity.entityId,
        revisionId: card.entity.revisionId,
      })
    ) {
      return;
    }
    if (!path) {
      return;
    }
    if (navigate) {
      navigate(path);
      return;
    }
    if (typeof window === "undefined") {
      return;
    }
    window.history.pushState({}, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }
  return (
    <div
      style={{
        display: "grid",
        width: "100%",
        minWidth: 0,
        gridTemplateColumns: `repeat(auto-fill, minmax(${tileMin}, 1fr))`,
        gap: "0.45rem",
        alignItems: "stretch",
      }}
    >
      {artifact.cards.map((card) => (
        <WorkspaceEntityCardWidget
          key={`${card.entity.entityType}:${card.entity.entityId}:${card.entity.revisionId ?? ""}`}
          entity={card.entity}
          rendererId={card.rendererId}
          title={card.title}
          subtitle={card.subtitle}
          body={card.body}
          status={card.status}
          path={card.path}
          data={card.data}
          onOpen={onOpenCard ? () => openCard(card, card.path) : undefined}
          onNavigate={navigate}
        />
      ))}
    </div>
  );
}
