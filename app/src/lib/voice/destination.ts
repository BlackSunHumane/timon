import { egressFingerprint, hostMatches } from '../audio/destination';
import { readCallDecl, type Declaration, type EngineKind, type EngineRef } from './declaration';

type Source = { id: string; state: string; client: unknown; voice?: unknown; speech?: unknown };
const declarations = new Map<string, Record<EngineKind, Declaration[]>>();
const listeners = new Set<() => void>();

export function recordCallDeclarations(plugins: readonly Source[]) {
  declarations.clear();
  for (const plugin of plugins) {
    if (plugin.state !== 'active' || !plugin.client) continue;
    declarations.set(plugin.id, {
      voice: readCallDecl('voice', plugin.voice),
      speech: readCallDecl('speech', plugin.speech),
    });
  }
  for (const listener of listeners) listener();
}

export function subscribeCallDeclarations(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function callDestination(kind: EngineKind, ref: EngineRef): Declaration | null {
  const entry = declarations.get(ref.pluginId)?.[kind].find(e => e.id === ref.engineId);
  return entry ? structuredClone(entry) : null;
}

export function fingerprint(decl: Declaration) {
  return JSON.stringify([decl.runtime, egressFingerprint(decl.egress), decl.webrtc, decl.context]);
}

export function callPluginDeclaringHost(host: string) {
  for (const [id, blocks] of declarations) {
    for (const engine of [...blocks.voice, ...blocks.speech]) {
      if (engine.runtime === 'page' && Array.isArray(engine.egress) && engine.egress.some(h => hostMatches(h, host))) return id;
    }
  }
  return null;
}
