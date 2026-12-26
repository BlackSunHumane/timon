import { consentKey, readRecords, writeRecords } from '../audio/consent';
import { machineKey } from '../machines/machine-storage';
import type { ConsentDecision } from '../dictation/consent';
import type { EngineKind, EngineRef } from './declaration';
import { callDestination, fingerprint } from './destination';

function key(userId: string, kind: EngineKind) {
  return 'timon.calls.' + kind + '.consent.' + encodeURIComponent(userId);
}

/** Keep the exact question across the async consent card, even if a manifest changes. */
export function consentRequest(userId: string, kind: EngineKind, ref: EngineRef) {
  const destination = callDestination(kind, ref);
  if (!destination || !userId.trim()) return null;
  const storage = key(userId, kind);
  const scope = machineKey(storage);
  const id = consentKey(ref.pluginId, ref.engineId);
  const egress = fingerprint(destination);
  const record = readRecords(storage)[id];
  const decision = record?.egress === egress ? record.decision : 'ask';
  return {
    destination, decision,
    decide(answer: ConsentDecision | null) {
      const current = callDestination(kind, ref);
      if (scope !== machineKey(storage) || !current || fingerprint(current) !== egress) return false;
      const records = readRecords(storage);
      if (answer === null) delete records[id];
      else records[id] = { decision: answer, egress };
      writeRecords(records, storage);
      return true;
    },
  };
}
