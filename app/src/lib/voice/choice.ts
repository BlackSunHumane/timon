import { readStoredChoice, storeChoice } from '../audio/choice';
import type { EngineKind, EngineRef } from './declaration';

type Choice = EngineRef & { label: string };
function key(userId: string, kind: EngineKind) {
  if (!userId.trim()) throw new Error('Missing account');
  return 'timon.calls.' + kind + '.choice.' + encodeURIComponent(userId);
}

export function chosenEngine(userId: string, kind: EngineKind): Choice | null {
  const choice = readStoredChoice(key(userId, kind))?.choice;
  return choice?.kind === 'engine' ? choice : null;
}

export function chooseEngine(userId: string, kind: EngineKind, choice: Choice | null) {
  storeChoice(key(userId, kind), { v: 1, choice: choice && { kind: 'engine', pluginId: choice.pluginId, engineId: choice.engineId, label: choice.label } });
}
