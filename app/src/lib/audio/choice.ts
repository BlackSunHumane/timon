import type { DictationChoice } from '../dictation/choice';

export const MAX_FIELD = 214;

export function text(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_FIELD ? value : null;
}

export function readChoice(value: unknown): DictationChoice | null {
  if (value === null || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (v.kind === 'auto' || v.kind === 'web-speech') return { kind: v.kind };
  if (v.kind !== 'engine') return null;
  const pluginId = text(v.pluginId);
  const engineId = text(v.engineId);
  const label = text(v.label);
  return pluginId && engineId && label ? { kind: 'engine', pluginId, engineId, label } : null;
}
