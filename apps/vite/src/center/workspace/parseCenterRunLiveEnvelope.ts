import type { CenterRuntimeRunMessage } from "@center/openclaw/features/core/types/center-api-runtime-run";
import { CENTER_RUNTIME_RUN_LIVE_ENVELOPE_VERSION } from "@center/openclaw/features/core/types/center-api-runtime-run";

const KNOWN_KINDS = new Set<string>([
  "acknowledge",
  "reject",
  "start",
  "progress",
  "assistant",
  "complete",
  "fail",
  "cancel",
  "event",
  "tool",
  "artifact",
]);

export type CenterRunLiveWireOk = {
  v: typeof CENTER_RUNTIME_RUN_LIVE_ENVELOPE_VERSION;
  seq: number;
  event: CenterRuntimeRunMessage;
};

/**
 * Parse ActionStream `d` for center-run live tail. Returns null for unknown versions, malformed payloads,
 * or unknown `event.kind` (forward-compatible).
 */
export function parseCenterRunLiveWirePayload(raw: unknown): CenterRunLiveWireOk | null {
  if (raw == null || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (o.v !== CENTER_RUNTIME_RUN_LIVE_ENVELOPE_VERSION) return null;
  const seq = o.seq;
  if (typeof seq !== "number" || !Number.isFinite(seq) || seq < 1) return null;
  const ev = o.event;
  if (ev == null || typeof ev !== "object") return null;
  const kind = (ev as { kind?: unknown }).kind;
  if (typeof kind !== "string" || !KNOWN_KINDS.has(kind)) return null;
  return {
    v: CENTER_RUNTIME_RUN_LIVE_ENVELOPE_VERSION,
    seq,
    event: ev as CenterRuntimeRunMessage,
  };
}
