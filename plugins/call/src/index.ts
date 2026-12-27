/** The `call` package: a spoken conversation with a mission, and what it leaves there, whichever voice carries it. */
import type { PluginContext } from '../../../orchestrator/src/plugins/context.js';
import { followCards, followTurnEnds } from './answer.js';
import { createCalls } from './calls.js';
import { registerRoutes } from './routes.js';
import { useTimon, type Timon } from './timon.js';

export function apply(ctx: Pick<PluginContext, 'realtime'> & { timon: Timon; effect(run: () => () => void): unknown }): void {
  useTimon(ctx.timon);
  const calls = createCalls({
    voice: ctx.timon.voice,
    changed: (ownerUserId, callId) => {
      // Refused, or the package is going: the page asks again by itself a few seconds later.
      try { ctx.realtime.publish('changed', { callId }, { ownerUserId }); } catch { console.warn('[call] the page could not be told'); }
    },
  });
  registerRoutes(ctx.timon.http.router(), calls);
  // Package turned off or removed, daemon stopping: every engine is told its call is over.
  ctx.effect(() => () => calls.dispose());
  followTurnEnds(calls);
  followCards(calls);
}
