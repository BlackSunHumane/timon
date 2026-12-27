/** The `call` package: a spoken conversation with a mission, and what it leaves there, whichever voice carries it. */
import { followTurnEnds } from './answer.js';
import { createCalls } from './calls.js';
import type { JobSettled } from './news.js';
import { registerRoutes } from './routes.js';
import { useTimon, type Timon } from './timon.js';

type Context = {
  timon: Timon;
  effect(run: () => () => void): unknown;
  events: { on(kind: 'job_settled', handler: (job: JobSettled) => void): unknown };
};

export function apply(ctx: Context): void {
  useTimon(ctx.timon);
  const calls = createCalls({ voice: ctx.timon.voice });
  registerRoutes(ctx.timon.http.router(), calls);
  // Package turned off or removed, daemon stopping: every engine is told its call is over.
  ctx.effect(() => () => calls.dispose());
  followTurnEnds(calls);
  // The public API, as any plugin has it: it hands over the jobs of an account in that account's name.
  ctx.events.on('job_settled', (job) => calls.jobSettled(job));
}
