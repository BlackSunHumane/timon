/** The `call` package: a spoken conversation with a mission, and what it leaves there, whichever voice carries it. */
import { followCards, followTurnEnds } from './answer.js';
import { createCalls } from './calls.js';
import { registerRoutes } from './routes.js';
import { useTimon, type Timon } from './timon.js';

export function apply(ctx: { timon: Timon; effect(run: () => () => void): unknown }): void {
  useTimon(ctx.timon);
  const calls = createCalls({ voice: ctx.timon.voice });
  registerRoutes(ctx.timon.http.router(), calls);
  // Package turned off or removed, daemon stopping: every engine is told its call is over.
  ctx.effect(() => () => calls.dispose());
  followTurnEnds(calls);
  followCards(calls);
}
