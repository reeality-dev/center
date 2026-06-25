import {
  DOCUMENT_COMPONENT_LINK_PREFIX,
  DOCUMENT_DOCUMENT_LINK_PREFIX,
  DOCUMENT_SEARCH_SESSION_LINK_PREFIX,
} from "./workspaceDocumentsModel.js";

export function buildDocumentComponentHref(componentId: string): string {
  return `${DOCUMENT_COMPONENT_LINK_PREFIX}${componentId}`;
}

export function buildDocumentDocumentHref(targetDocumentId: string): string {
  return `${DOCUMENT_DOCUMENT_LINK_PREFIX}${targetDocumentId}`;
}

export function buildDocumentSearchSessionHref(sessionId: string): string {
  return `${DOCUMENT_SEARCH_SESSION_LINK_PREFIX}${sessionId}`;
}

export function parseDocumentComponentHref(href: string | null | undefined): string | null {
  if (!href) {
    return null;
  }
  const normalized = href.trim();
  if (!normalized.startsWith(DOCUMENT_COMPONENT_LINK_PREFIX)) {
    return null;
  }
  const componentId = normalized.slice(DOCUMENT_COMPONENT_LINK_PREFIX.length).trim();
  return componentId || null;
}

export function parseDocumentDocumentHref(href: string | null | undefined): string | null {
  if (!href) {
    return null;
  }
  const normalized = href.trim();
  if (!normalized.startsWith(DOCUMENT_DOCUMENT_LINK_PREFIX)) {
    return null;
  }
  const targetDocumentId = normalized.slice(DOCUMENT_DOCUMENT_LINK_PREFIX.length).trim();
  return targetDocumentId || null;
}

export function parseDocumentSearchSessionHref(href: string | null | undefined): string | null {
  if (!href) {
    return null;
  }
  const normalized = href.trim();
  if (!normalized.startsWith(DOCUMENT_SEARCH_SESSION_LINK_PREFIX)) {
    return null;
  }
  const sessionId = normalized.slice(DOCUMENT_SEARCH_SESSION_LINK_PREFIX.length).trim();
  return sessionId || null;
}
