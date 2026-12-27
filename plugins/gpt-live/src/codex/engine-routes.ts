/**
 * `/api/plugins/gpt-live/*` — what the browser half of the engine asks for a
 * call the call package keeps: the session itself, what the voice delegates, and
 * the words the page brings. Who asked for what, the answers of the agent and
 * the end of the call are that package's.
 *
 * Every route wants a signed-in person holding `missions:spawn`, and each one on
 * a call wants its owner.
 */
import type { Request, Response, Router } from 'express';
import type { Timon } from '../timon.js';
import { schema, timon } from '../timon.js';
import { GPT_LIVE_SETTING, SessionBody, voicePace, voicePrompt } from '../routes.js';
import { MIN_CODEX_VERSION, type CodexVoice } from './calls.js';
import { callNotFound } from './errors.js';
import { caller, callId, EventsQuery, refuse } from './routes.js';

/** `ctx.voice.ownsCall`: the call is live, this engine's, and the caller's. */
type OwnsCall = (request: Request, callId: string) => boolean;
type ApiError = Timon['kit']['apiError'];

const SayBody = schema((z) => z.object({
  text: z.string().trim().min(1).max(4_000),
  kind: z.enum(['answer', 'note', 'notice']),
}).strict());

export function registerEngineRoutes(router: Router, voice: CodexVoice, ownsCall: OwnsCall): void {
  const apiError: ApiError = timon.kit.apiError;

  /** The caller and their call, or `null` once the refusal is sent. */
  function owner(req: Request, res: Response): { userId: string; id: string } | null {
    const userId = caller(req, res);
    if (!userId) return null;
    const id = callId(req, res);
    if (!id) return null;
    if (ownsCall(req, id)) return { userId, id };
    refuse(res, callNotFound());
    return null;
  }

  router.get('/status', async (req: Request, res: Response) => {
    const userId = caller(req, res);
    if (!userId) return;
    try {
      res.json({
        ...await voice.status(userId), required: MIN_CODEX_VERSION,
        enabled: timon.settings.settingBool(GPT_LIVE_SETTING), pace: voicePace(),
      });
    } catch (error) {
      refuse(res, error);
    }
  });

  router.post('/calls/:id', async (req: Request, res: Response) => {
    const call = owner(req, res);
    if (!call) return;
    const parsed = SessionBody().safeParse(req.body ?? {});
    if (!parsed.success) { res.status(400).json(apiError('gpt_live_session_invalid', 'an SDP offer is required, with at most 40 history messages')); return; }
    if (!timon.settings.settingBool(GPT_LIVE_SETTING)) { res.status(409).json(apiError('gpt_live_disabled', 'GPT-Live is disabled')); return; }
    const { sdp, instructions, history = [] } = parsed.data;
    try {
      const started = await voice.start(call.userId, { sdp, prompt: voicePrompt(instructions), history }, { callId: call.id, watched: false });
      res.status(201).json({ sdp: started.sdp });
    } catch (error) {
      refuse(res, error);
    }
  });

  // Held for a few seconds when nothing happened.
  router.get('/calls/:id/events', async (req: Request, res: Response) => {
    const call = owner(req, res);
    if (!call) return;
    const query = EventsQuery().safeParse(req.query);
    if (!query.success) { res.status(400).json(apiError('gpt_live_session_invalid', 'after must be a positive integer')); return; }
    try {
      res.json(await voice.poll(call.userId, call.id, query.data.after));
    } catch (error) {
      refuse(res, error);
    }
  });

  router.post('/calls/:id/say', async (req: Request, res: Response) => {
    const call = owner(req, res);
    if (!call) return;
    const parsed = SayBody().safeParse(req.body ?? {});
    if (!parsed.success) { res.status(400).json(apiError('gpt_live_session_invalid', 'a text (4000 characters max) and a kind are required')); return; }
    try {
      // Every kind is said, as when the daemon brings it (`calls.ts`, `say`).
      await voice.speak(call.userId, call.id, parsed.data.text, 'answer');
      res.status(204).end();
    } catch (error) {
      refuse(res, error);
    }
  });

  router.delete('/calls/:id', (req: Request, res: Response) => {
    const call = owner(req, res);
    if (!call) return;
    try {
      voice.stop(call.userId, call.id);
      res.status(204).end();
    } catch (error) {
      refuse(res, error);
    }
  });
}
