import type { Request } from 'express';
import { isPersonAuth } from '../users/identity.js';
import { currentPluginUser, outsidePluginRequest, pluginCallByPerson } from './als.js';
import type { VoiceHostApi, VoiceUtterance } from './sdk-contract/voice.js';

type Speaker = Parameters<VoiceHostApi['onAnswer']>[1];
type Listener = Parameters<VoiceHostApi['onCallEnded']>[0];
type Call = { person: string; pluginId: string; engineId: string; answers: Map<string, Promise<boolean>> };
const calls = new Map<string, Call>();
const speakers = new Map<string, Speaker>();
const listeners = new Set<{ pluginId: string; listener: Listener }>();

function person(request: unknown) {
  const auth = (request as Request | null)?.auth;
  return isPersonAuth(auth) ? auth.user?.id : undefined;
}

export function voiceFor(pluginId: string, engines: readonly { id: string }[], unload: (dispose: () => void) => void): VoiceHostApi {
  const declares = (id: string) => engines.some(e => e.id === id);
  return {
    ownsCall(request, callId) {
      const call = calls.get(callId);
      return !!call && call.pluginId === pluginId && declares(call.engineId) && pluginCallByPerson()
        && currentPluginUser()?.id === call.person && person(request) === call.person;
    },
    onAnswer(engineId, say) {
      const key = pluginId + ':' + engineId;
      if (!declares(engineId) || typeof say !== 'function' || speakers.has(key)) throw new Error('Invalid or occupied voice engine');
      speakers.set(key, say);
      const dispose = () => { if (speakers.get(key) === say) speakers.delete(key); };
      unload(dispose);
      return dispose;
    },
    onCallEnded(listener) {
      if (typeof listener !== 'function') throw new TypeError('Expected a call listener');
      const entry = { pluginId, listener };
      listeners.add(entry);
      const dispose = () => { listeners.delete(entry); };
      unload(dispose);
      return dispose;
    },
  };
}

/** Only the trusted call host can create calls or deliver answers. */
export function callControl() {
  const owned = new Set<string>();
  function end(callId: string) {
    if (!owned.delete(callId)) return;
    const call = calls.get(callId);
    calls.delete(callId);
    for (const entry of [...listeners]) {
      if (entry.pluginId !== call?.pluginId) continue;
      try { outsidePluginRequest(() => Promise.resolve(entry.listener(callId)).catch(() => {})); }
      catch { /* The call has already ended. */ }
    }
  }
  return {
    begin(request: unknown, callId: string, pluginId: string, engineId: string) {
      const owner = person(request);
      if (!owner || !callId || calls.has(callId)) return false;
      calls.set(callId, { person: owner, pluginId, engineId, answers: new Map() });
      owned.add(callId);
      return true;
    },
    async answer(callId: string, utterance: VoiceUtterance): Promise<boolean> {
      const call = calls.get(callId);
      if (!call || !owned.has(callId)) return false;
      const prior = call.answers.get(utterance.id);
      if (prior) return prior;
      const say = speakers.get(call.pluginId + ':' + call.engineId);
      if (!say) return false;
      const result = outsidePluginRequest(async () => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const deadline = new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), 20_000); });
          return await Promise.race([say(callId, { ...utterance }), deadline]) === true;
        } catch { return false; }
        finally { clearTimeout(timer); }
      });
      call.answers.set(utterance.id, result);
      return result;
    },
    end,
    dispose() { for (const id of owned) end(id); },
  };
}
