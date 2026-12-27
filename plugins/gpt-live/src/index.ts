/**
 * The `gpt-live` package: OpenAI GPT-Live as a voice engine.
 *
 * GPT-Live only carries the spoken conversation. It runs in CLIENT delegation
 * mode: every time it needs an answer it hands the turn back to the browser,
 * which posts the user's words to the mission as an ordinary message. The
 * mission's own agent (its backend, tools, cwd, history) stays the brain; the
 * voice model never replaces it.
 *
 * The session is opened by the Codex CLI on the caller's ChatGPT sign-in
 * (`codex/`): the daemon holds one `codex app-server` process for the length of
 * the call and trades the browser's WebRTC offer for its answer. Audio then
 * flows browser ↔ OpenAI directly.
 *
 * The answers of the agent come from the call package, through `ctx.voice` as
 * for any engine, and reach the voice even with the page frozen.
 *
 * Experimental and off by default (`TIMON_GPT_LIVE_ENABLED`).
 */
import type { PluginContext } from '../../../orchestrator/src/plugins/context.js';
import { followTurnEnds } from '../../call/src/answer.js';
import { createCalls } from '../../call/src/calls.js';
import { useTimon as lendToCall } from '../../call/src/timon.js';
import { createCodexVoice, hostCodexLauncher } from './codex/calls.js';
import { registerEngineRoutes } from './codex/engine-routes.js';
import { codexAuthFile } from './codex/home.js';
import { ENGINE, registerCodexRoutes } from './codex/routes.js';
import { registerRoutes } from './routes.js';
import { useTimon, type Timon } from './timon.js';

type Context = Pick<PluginContext, 'router' | 'voice'> & { timon: Timon; effect(run: () => () => void): unknown };

export function apply(ctx: Context): void {
  useTimon(ctx.timon);
  lendToCall(ctx.timon);
  // The calls of the chat page as it is today: it polls this package, and tells
  // the voice itself what no delegation asked for.
  const calls = createCalls({
    voice: ctx.timon.voice, notes: false, limits: { idleMs: Infinity, hiddenIdleMs: Infinity },
  });
  const voice = createCodexVoice({
    launcher: hostCodexLauncher(),
    authFile: codexAuthFile,
    homeRoot: ctx.timon.host.homeFolder('voice-runs'),
    onEnded: calls.engineEnded,
  });
  const router = ctx.timon.http.router();
  registerRoutes(router);
  registerCodexRoutes(router, voice, calls);
  registerEngineRoutes(ctx.router(), voice, ctx.voice.ownsCall);
  ctx.voice.onAnswer(ENGINE.engineId, voice.say);
  ctx.voice.onCallEnded(voice.release);
  // Package turned off or removed, daemon stopping: no call keeps its process.
  ctx.effect(() => () => {
    calls.dispose();
    return voice.dispose();
  });
  // The end of a turn takes its answer to a voice call that waits for it.
  followTurnEnds(calls);
}
