/** The `call` package: what a spoken conversation leaves in a mission, whichever voice carries it. */
import { registerRoutes } from './routes.js';
import { useTimon, type Timon } from './timon.js';

export function apply(ctx: { timon: Timon }): void {
  useTimon(ctx.timon);
  registerRoutes(ctx.timon.http.router());
}
