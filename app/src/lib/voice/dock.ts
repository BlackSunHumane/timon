'use client';

import { useEffect, useState, type RefCallback } from 'react';

/**
 * Where a page offers to hold the call of its own conversation. The frame lays
 * itself over the anchor: it is never moved into it, which would mount the
 * bubble again and lose what it was showing.
 */
export type DockConversation = { readonly missionId: string | null; readonly draftKey: string | null };

const anchors = new Map<HTMLElement, DockConversation>();
const listeners = new Set<() => void>();

function publish(): void {
  for (const listener of [...listeners]) listener();
}

export function subscribeCallDock(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** The anchor of this conversation, the last one put on screen. Another conversation's never answers. */
export function callDock({ missionId, draftKey }: DockConversation): HTMLElement | null {
  let found: HTMLElement | null = null;
  for (const [node, at] of anchors) {
    if ((missionId !== null && at.missionId === missionId) || (draftKey !== null && at.draftKey === draftKey)) found = node;
  }
  return found;
}

/** A ref for the element the call of this conversation may cover. */
export function useCallDock({ missionId, draftKey }: DockConversation): RefCallback<HTMLElement> {
  const [node, setNode] = useState<HTMLElement | null>(null);
  useEffect(() => {
    if (!node) return;
    anchors.set(node, { missionId, draftKey });
    publish();
    return () => { anchors.delete(node); publish(); };
  }, [node, missionId, draftKey]);
  return setNode;
}
