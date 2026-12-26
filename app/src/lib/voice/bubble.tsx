'use client';

import React, { createContext, useContext, useSyncExternalStore } from 'react';
import { PluginBoundary } from '../plugin-host/plugin-boundary';
import { clientPermissionsVersion, clientPluginHolds, subscribeClientPermissions } from '../plugin-host/plugin-permissions';
import { useSlotEntries } from '../plugin-host/render';
import { CALL_BUBBLE_SLOT, type CallBubbleContext } from './contract';

const Bubble = createContext<CallBubbleContext | null>(null);

export function useCallBubble(): CallBubbleContext {
  const value = useContext(Bubble);
  if (!value) throw new Error('useCallBubble needs a call bubble');
  return value;
}

/** The boundary belongs to this call. Repainting its view must not retry a broken replacement. */
export function CallBubbleSlot({ callId, value }: { callId: string; value: CallBubbleContext }) {
  useSyncExternalStore(subscribeClientPermissions, clientPermissionsVersion, clientPermissionsVersion);
  const entries = useSlotEntries(CALL_BUBBLE_SLOT).filter(e => clientPluginHolds(e.pluginId, 'call:bubble'));
  const product = entries.find(e => e.fallback);
  const replacement = entries.find(e => !e.fallback);
  const fallback = product ? <PluginBoundary pluginId={product.pluginId}><product.Component /></PluginBoundary> : null;
  return (
    <Bubble.Provider value={value}>
      <PluginBoundary key={callId} pluginId={replacement?.pluginId ?? CALL_BUBBLE_SLOT} fallback={fallback}>
        {replacement ? <replacement.Component /> : fallback}
      </PluginBoundary>
    </Bubble.Provider>
  );
}
