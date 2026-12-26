import { listeners, known, type Listener, readAvailability } from '../audio/engines';
export { AVAILABILITY_DEADLINE_MS, knownAvailability, readAvailability } from '../audio/engines';

import type { ComponentType } from 'react';

import { clientPluginHolds, DICTATION_ENGINE_PERMISSION, subscribeClientPermissions } from '@/lib/plugin-host/plugin-permissions';
import { slotEntries, subscribeSlots } from '@/lib/plugin-host/slots';

import { DICTATION_ENGINE_SLOT, type DictationEngine } from './contract';

/**
 * The window's single view of the dictation engines (TODO #484): who is
 * registered in `dictation.engine`, and what each last said of its
 * availability. Generalizes the desktop-only store it replaces on the
 * product's side — the desktop's model state now belongs to the occupant
 * that wraps the desktop (`plugins-client/local-dictation`).
 *
 * An engine is a plugin's code: its availability is read through a guard and
 * a deadline, and an answer that fails either counts as unknown, which the
 * route treats as usable — the start answers it for real, the way an
 * unknown desktop state did before.
 */

/** `Panel`: the component registered with the engine, its settings panel (painted in Settings → Voice). */
export type RegisteredEngine = { pluginId: string; engine: DictationEngine; Panel: ComponentType };

/**
 * The engines the product may hand a microphone to, the product's own first,
 * then in registration order. One whose plugin no longer holds
 * `dictation:engine` is out at once, even before its entry is disposed.
 */
export function dictationEngines(): RegisteredEngine[] {
  const engines: RegisteredEngine[] = [];
  for (const entry of slotEntries(DICTATION_ENGINE_SLOT)) {
    if (!entry.dictation || !clientPluginHolds(entry.pluginId, DICTATION_ENGINE_PERMISSION)) continue;
    engines.push({ pluginId: entry.pluginId, engine: entry.dictation, Panel: entry.Component });
  }
  const product = (pluginId: string) => (pluginId.startsWith('@timon/') ? 0 : 1);
  return engines.sort((a, b) => product(a.pluginId) - product(b.pluginId));
}

export function dictationEngine(id: string): RegisteredEngine | null {
  return dictationEngines().find((entry) => entry.engine.id === id) ?? null;
}

/**
 * Repaints on a registration, a grant taken back, or a new availability.
 * Subscribing asks every engine not heard from yet: the route of a composer
 * on screen follows the engines that come and go.
 */
export function subscribeDictationEngines(listener: Listener): () => void {
  listeners.add(listener);
  const ask = () => {
    for (const { engine } of dictationEngines()) {
      if (!known.has(engine)) void readAvailability(engine);
    }
  };
  const onChange = () => { ask(); listener(); };
  const unsubscribeSlots = subscribeSlots(onChange);
  const unsubscribePermissions = subscribeClientPermissions(onChange);
  ask();
  return () => {
    listeners.delete(listener);
    unsubscribeSlots();
    unsubscribePermissions();
  };
}
