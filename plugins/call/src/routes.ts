/** `POST /api/missions/:id/voice-transcript`: the spoken turns written into a mission. */
import type { Request, Response, Router } from 'express';
import { schema, timon } from './timon.js';

const GPT_LIVE_SETTING = 'TIMON_GPT_LIVE_ENABLED';
/** Event type of a spoken turn in a mission's history. Its own type, not a
 *  fake `user` event: those feed resumes, backend switches and summaries as
 *  if the agent had been told them, and a voice-only exchange never was. */
export const VOICE_TRANSCRIPT_EVENT = 'voice_transcript';

const TimelineMs = schema((z) => z.number().int().min(0).max(24 * 3_600_000));

const VoiceTranscriptBody = schema((z) => z.object({
  /** `voice` is what GPT-Live actually said aloud (its output transcript). */
  role: z.enum(['user', 'voice']),
  text: z.string().trim().min(1).max(4_000),
  startMs: TimelineMs().optional(),
  endMs: TimelineMs().optional(),
  /** Browser-minted id of the bubble already on screen, so the echo coming
   *  back through the stream does not paint it a second time. */
  clientId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
  /** GPT-Live reading out an answer the agent already wrote in the thread:
   *  kept for the record, hidden from the thread so it is not shown twice. */
  relay: z.boolean().optional(),
}));

export function registerRoutes(router: Router): void {
  const { apiError } = timon.kit;
  const { settingBool } = timon.settings;
  const { rejectIfDenied, requireAuth, viewerFromRequest } = timon.identity;

  // The spoken exchange is written into the mission's history, never sent to
  // its agent: GPT-Live answered those turns itself, and the ones it delegated
  // reach the agent as ordinary messages through `/api/agents/:id/send`.
  router.post('/api/missions/:id/voice-transcript', (req: Request, res: Response) => {
    if (!requireAuth(req, res)) return;
    if (rejectIfDenied(req, res, 'missions:spawn')) return;
    const mission = timon.missions.get(viewerFromRequest(req), req.params.id as string);
    // Someone else's mission and a missing one get the same answer.
    if (!mission) { res.status(404).json(apiError('mission_not_found', 'mission not found')); return; }
    const parsed = VoiceTranscriptBody().safeParse(req.body ?? {});
    if (!parsed.success) { res.status(400).json(apiError('gpt_live_transcript_invalid', 'a role and a non-empty text (4000 characters max) are required')); return; }
    if (!settingBool(GPT_LIVE_SETTING)) { res.status(409).json(apiError('gpt_live_disabled', 'GPT-Live is disabled')); return; }
    const { role, text, startMs, endMs, clientId, relay } = parsed.data;
    const payload = {
      type: VOICE_TRANSCRIPT_EVENT,
      role,
      text,
      start_ms: startMs ?? null,
      end_ms: endMs ?? null,
      client_id: clientId ?? null,
      ...(relay && role === 'voice' ? { relay: true } : {}),
    };
    res.status(201).json(timon.missions.record(mission.id, VOICE_TRANSCRIPT_EVENT, payload));
  });
}
