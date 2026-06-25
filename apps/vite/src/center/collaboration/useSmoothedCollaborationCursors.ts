import { useEffect, useRef, useState } from "react";

import type { CollaborationPresenceCursor } from "./collaborationCursorTypes.js";
import { mapHostCursorToLocalRect } from "./collaborationCursorTracking.js";

export type SmoothedCollaborationCursorTarget = {
  sessionId: string;
  cursor: CollaborationPresenceCursor;
  hostWidth?: number;
  hostHeight?: number;
};

export type SmoothedCollaborationCursorPosition = {
  sessionId: string;
  x: number;
  y: number;
};

const JITTER_SMOOTHING_HALF_LIFE_MS = 20;
const SNAP_DISTANCE_PX = 1.5;
const JUMP_SNAP_DISTANCE_PX = 40;

function lerp(current: number, target: number, alpha: number): number {
  return current + (target - current) * alpha;
}

function alphaForDeltaMs(deltaMs: number): number {
  return 1 - Math.exp(-deltaMs / JITTER_SMOOTHING_HALF_LIFE_MS);
}

function smoothToward(
  current: { x: number; y: number },
  target: { x: number; y: number },
  alpha: number,
): { x: number; y: number } {
  const dx = target.x - current.x;
  const dy = target.y - current.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= SNAP_DISTANCE_PX || distance >= JUMP_SNAP_DISTANCE_PX) {
    return target;
  }
  return {
    x: lerp(current.x, target.x, alpha),
    y: lerp(current.y, target.y, alpha),
  };
}

export function useSmoothedCollaborationCursors(
  targets: SmoothedCollaborationCursorTarget[],
): SmoothedCollaborationCursorPosition[] {
  const positionsRef = useRef(new Map<string, { x: number; y: number }>());
  const modesRef = useRef(new Map<string, CollaborationPresenceCursor["mode"]>());
  const [rendered, setRendered] = useState<SmoothedCollaborationCursorPosition[]>([]);

  useEffect(() => {
    let rafId = 0;
    let lastFrameMs = performance.now();

    const tick = (nowMs: number) => {
      rafId = requestAnimationFrame(tick);
      const deltaMs = Math.max(1, nowMs - lastFrameMs);
      lastFrameMs = nowMs;
      const alpha = alphaForDeltaMs(deltaMs);
      const nextPositions = new Map(positionsRef.current);
      const nextModes = new Map(modesRef.current);
      let changed = false;

      for (const target of targets) {
        const mapped = target.cursor.mode === "host"
          ? mapHostCursorToLocalRect(target.cursor, target.hostWidth ?? target.cursor.hostWidth ?? 1, target.hostHeight ?? target.cursor.hostHeight ?? 1)
          : { x: target.cursor.pageX, y: target.cursor.pageY };
        const priorMode = nextModes.get(target.sessionId);
        if (priorMode !== target.cursor.mode) {
          nextModes.set(target.sessionId, target.cursor.mode);
          nextPositions.set(target.sessionId, mapped);
          changed = true;
          continue;
        }
        const current = nextPositions.get(target.sessionId) ?? mapped;
        const next = smoothToward(current, mapped, alpha);
        if (Math.abs(next.x - current.x) > 0.01 || Math.abs(next.y - current.y) > 0.01) {
          changed = true;
        }
        nextPositions.set(target.sessionId, next);
      }

      for (const sessionId of [...nextPositions.keys()]) {
        if (!targets.some((target) => target.sessionId === sessionId)) {
          nextPositions.delete(sessionId);
          nextModes.delete(sessionId);
          changed = true;
        }
      }

      positionsRef.current = nextPositions;
      modesRef.current = nextModes;
      if (changed) {
        setRendered(
          targets.map((target) => {
            const position = nextPositions.get(target.sessionId) ?? { x: target.cursor.pageX, y: target.cursor.pageY };
            return {
              sessionId: target.sessionId,
              x: position.x,
              y: position.y,
            };
          }),
        );
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targets]);

  useEffect(() => {
    const nextModes = new Map(modesRef.current);
    const nextPositions = new Map(positionsRef.current);
    for (const target of targets) {
      const mapped = target.cursor.mode === "host"
        ? { x: target.cursor.x, y: target.cursor.y }
        : { x: target.cursor.pageX, y: target.cursor.pageY };
      if (nextModes.get(target.sessionId) !== target.cursor.mode) {
        nextModes.set(target.sessionId, target.cursor.mode);
        nextPositions.set(target.sessionId, mapped);
      }
    }
    modesRef.current = nextModes;
    positionsRef.current = nextPositions;
    setRendered(
      targets.map((target) => {
        const position = nextPositions.get(target.sessionId) ?? {
          x: target.cursor.mode === "host" ? target.cursor.x : target.cursor.pageX,
          y: target.cursor.mode === "host" ? target.cursor.y : target.cursor.pageY,
        };
        return {
          sessionId: target.sessionId,
          x: position.x,
          y: position.y,
        };
      }),
    );
  }, [targets]);

  return rendered;
}
