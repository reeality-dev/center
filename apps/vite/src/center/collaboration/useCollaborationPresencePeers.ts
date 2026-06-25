import { useCallback, useEffect, useRef, useState } from "react";

import { COLLABORATION_PRESENCE_POLL_MS } from "./collaborationCursorTypes.js";
import type { CollaborationPresencePeer } from "./collaborationCursorTypes.js";

export function useCollaborationPresencePeers(input: {
  enabled: boolean;
  projectId: string | null;
  fetchPresence: () => Promise<CollaborationPresencePeer[]>;
  pollIntervalMs?: number;
}): {
  presence: CollaborationPresencePeer[];
  applyPresence: (peers: CollaborationPresencePeer[]) => void;
} {
  const [presence, setPresence] = useState<CollaborationPresencePeer[]>([]);
  const fetchRef = useRef(input.fetchPresence);
  fetchRef.current = input.fetchPresence;

  const applyPresence = useCallback((peers: CollaborationPresencePeer[]) => {
    setPresence(peers);
  }, []);

  useEffect(() => {
    if (!input.enabled || !input.projectId) {
      setPresence([]);
      return;
    }
    let stopped = false;
    let inFlight = false;
    let pending = false;

    const poll = async () => {
      if (stopped) return;
      if (inFlight) {
        pending = true;
        return;
      }
      inFlight = true;
      pending = false;
      try {
        const peers = await fetchRef.current();
        if (!stopped) setPresence(peers);
      } catch {
        // Presence poll failures should not interrupt editing.
      } finally {
        inFlight = false;
        if (!stopped && pending) void poll();
      }
    };

    void poll();
    const interval = window.setInterval(() => {
      void poll();
    }, input.pollIntervalMs ?? COLLABORATION_PRESENCE_POLL_MS);
    return () => {
      stopped = true;
      window.clearInterval(interval);
    };
  }, [input.enabled, input.pollIntervalMs, input.projectId]);

  return { presence, applyPresence };
}
