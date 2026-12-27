// src/timon.ts
var timon;
function schema(build) {
  let built = null;
  return () => (built ??= { value: build(timon.kit.z) }).value;
}
function useTimon(api) {
  timon = api;
}

// src/routes.ts
var GPT_LIVE_SETTING = "TIMON_GPT_LIVE_ENABLED";
var VOICE_TRANSCRIPT_EVENT = "voice_transcript";
var TimelineMs = schema((z) => z.number().int().min(0).max(24 * 36e5));
var VoiceTranscriptBody = schema((z) => z.object({
  /** `voice` is what GPT-Live actually said aloud (its output transcript). */
  role: z.enum(["user", "voice"]),
  text: z.string().trim().min(1).max(4e3),
  startMs: TimelineMs().optional(),
  endMs: TimelineMs().optional(),
  /** Browser-minted id of the bubble already on screen, so the echo coming
   *  back through the stream does not paint it a second time. */
  clientId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
  /** GPT-Live reading out an answer the agent already wrote in the thread:
   *  kept for the record, hidden from the thread so it is not shown twice. */
  relay: z.boolean().optional()
}));
function registerRoutes(router) {
  const { apiError } = timon.kit;
  const { settingBool } = timon.settings;
  const { rejectIfDenied, requireAuth, viewerFromRequest } = timon.identity;
  router.post("/api/missions/:id/voice-transcript", (req, res) => {
    if (!requireAuth(req, res)) return;
    if (rejectIfDenied(req, res, "missions:spawn")) return;
    const mission = timon.missions.get(viewerFromRequest(req), req.params.id);
    if (!mission) {
      res.status(404).json(apiError("mission_not_found", "mission not found"));
      return;
    }
    const parsed = VoiceTranscriptBody().safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json(apiError("gpt_live_transcript_invalid", "a role and a non-empty text (4000 characters max) are required"));
      return;
    }
    if (!settingBool(GPT_LIVE_SETTING)) {
      res.status(409).json(apiError("gpt_live_disabled", "GPT-Live is disabled"));
      return;
    }
    const { role, text, startMs, endMs, clientId, relay } = parsed.data;
    const payload = {
      type: VOICE_TRANSCRIPT_EVENT,
      role,
      text,
      start_ms: startMs ?? null,
      end_ms: endMs ?? null,
      client_id: clientId ?? null,
      ...relay && role === "voice" ? { relay: true } : {}
    };
    res.status(201).json(timon.missions.record(mission.id, VOICE_TRANSCRIPT_EVENT, payload));
  });
}

// src/index.ts
function apply(ctx) {
  useTimon(ctx.timon);
  registerRoutes(ctx.timon.http.router());
}
export {
  apply
};
