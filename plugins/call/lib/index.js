// src/timon.ts
var timon;
function schema(build) {
  let built = null;
  return () => (built ??= { value: build(timon.kit.z) }).value;
}
function useTimon(api) {
  timon = api;
}

// src/answer.ts
function followTurnEnds(voice) {
  const onEvent = (event) => {
    if (event.kind !== "turn_complete" || event.outcome === "cancelled") return;
    try {
      voice.turnEnded(event.missionId);
    } catch {
      console.warn("[call] an answer could not be read for the voice");
    }
  };
  timon.events.on(onEvent);
}
var MAX_SPOKEN_CHARS = 1400;
var CODE = " (code shown in the chat) ";
var ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", nbsp: " " };
function plain(markdown) {
  const spans = [];
  const text = markdown.replace(/^ {0,3}(```|~~~)[^\n]*(?:\n[\s\S]*?(?:^ {0,3}\1[^\n]*$|(?![\s\S])))/gm, CODE).replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, __, code) => `\0${spans.push(code) - 1}\0`).replace(/<!--[\s\S]*?-->/g, "").replace(/^ {0,3}\[[^\]]+\]:\s+\S.*$/gm, "").replace(/!\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])/g, "").replace(/\[([^\]]*)\](?:\((?:[^()]|\([^)]*\))*\)|\[[^\]]*\])/g, "$1").replace(/<((?:https?|mailto):[^>\s]+)>/g, "$1").replace(/<\/?[a-zA-Z][^>\n]*>/g, "").replace(/^[ \t]*\|?[ \t:]*-{3,}[-| \t:]*$/gm, "").replace(/^[ \t]*(?:=+|([-*_])(?:[ \t]*\1){2,})[ \t]*$/gm, "").replace(/^[ \t]*(?:>[ \t]?)+/gm, "").replace(/^ {0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/gm, "$1").replace(/^[ \t]*(?:[-*+]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/gm, "").replace(/^[ \t]*\|(.*)\|[ \t]*$/gm, (_, row) => row.replace(/\|/g, " ")).replace(/(\*\*|~~)(?=\S)([\s\S]*?\S)\1/g, "$2").replace(/(?<![\p{L}\p{N}])__(?=\S)([\s\S]*?\S)__(?![\p{L}\p{N}])/gu, "$1").replace(/(?<![\\*])\*(?=[^\s*])([^*\n]*?[^\s*\\])\*/g, "$1").replace(/(?<![\p{L}\p{N}\\])_(?=\S)([^\n]*?\S)_(?![\p{L}\p{N}])/gu, "$1").replace(/\\([\\`*_{}[\]()#+\-.!|>~])/g, "$1").replace(/&(amp|lt|gt|quot|apos|#39|nbsp);/g, (_, name) => ENTITIES[name]);
  return text.replace(/\u0000(\d+)\u0000/g, (_, index) => spans[Number(index)] ?? "");
}
function spokenMarkdown(markdown) {
  const text = plain(markdown).replace(/\s+/g, " ").trim();
  if (text.length <= MAX_SPOKEN_CHARS) return text;
  const cut2 = text.slice(0, MAX_SPOKEN_CHARS);
  const sentence = cut2.lastIndexOf(". ");
  return `${sentence > MAX_SPOKEN_CHARS / 2 ? cut2.slice(0, sentence + 1) : cut2}… (the rest is in the chat)`;
}
function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function payload(row) {
  try {
    return object(JSON.parse(row.payload));
  } catch {
    return {};
  }
}
function textBlocks(content) {
  if (typeof content === "string") return [content];
  if (!Array.isArray(content)) return [];
  return content.map(object).filter((block) => block.type === "text" && typeof block.text === "string").map((block) => block.text);
}
function turnAnswer(events, request, since) {
  const wanted = request.trim();
  let anchor = -1;
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const row = events[i];
    if (row.timestamp < since) break;
    if (row.type !== "user") continue;
    const p = payload(row);
    if (p.parent_tool_use_id) continue;
    if (textBlocks(object(p.message).content).join("\n").includes(wanted)) {
      anchor = i;
      break;
    }
  }
  if (anchor < 0) return null;
  const written = [];
  for (const row of events.slice(anchor + 1)) {
    if (row.type !== "assistant" && row.type !== "result") continue;
    const p = payload(row);
    if (p.parent_tool_use_id) continue;
    if (row.type === "result") {
      if (p.timon_retry !== void 0 && p.timon_retry !== null || p.timon_steered === true) continue;
      return { text: spokenMarkdown(written.join("\n")), over: true, last: row.id };
    }
    written.push(...agentTexts(p));
  }
  return { text: spokenMarkdown(written.join("\n")), over: false, last: lastEvent(events) };
}
function agentTexts(p) {
  return textBlocks(object(p.message).content).filter((text) => text.trim() !== "");
}
function lastEvent(events) {
  return events?.at(-1)?.id ?? 0;
}
function writtenSince(events, after) {
  return spokenMarkdown(events.filter((row) => row.id > after && row.type === "assistant").map(payload).filter((p) => !p.parent_tool_use_id).flatMap(agentTexts).join("\n"));
}

// src/calls.ts
import { randomUUID } from "node:crypto";

// src/errors.ts
var apiError = (...args) => timon.kit.apiError(...args);
var CallError = class extends Error {
  constructor(status, body) {
    super(body.error);
    this.status = status;
    this.body = body;
    this.name = "CallError";
  }
  status;
  body;
};
var callNotFound = () => new CallError(
  404,
  apiError("call_not_found", "no such voice call")
);
var callInProgress = () => new CallError(
  409,
  apiError("call_in_progress", "another voice call of yours is in progress")
);
var callInvalid = (what) => new CallError(
  400,
  apiError("call_invalid", what)
);
var callFailed = () => new CallError(
  500,
  apiError("call_failed", "the voice call did not work")
);
var missionNotFound = () => new CallError(
  404,
  apiError("mission_not_found", "mission not found")
);

// src/news.ts
var MAX_TITLE_CHARS = 120;
var MAX_SUMMARY_CHARS = 240;
var MAX_WAITING = 50;
var SEEN_SLACK_MS = 5e3;
var MIN_TOLD_LETTERS = 20;
var REPEAT_WORDS = 6;
var TECHNICAL = [
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
  /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/gi,
  /\bhttps?:\/\/\S+/gi,
  // A path starts at a root or ends on an extension: "Win/Mac/Linux" does neither.
  /(?:[~.]{0,2}\/)?(?:[\w@.-]+\/)+[\w@-]+\.[a-z]\w{0,5}\b/gi,
  /(?<![\w)])[~.]{0,2}\/[\w@.-]+(?:\/[\w@.-]*)*/gi,
  /\b(?:feat|fix|chore|docs|refactor|release|nightly|hotfix)\/[\w./-]+/gi,
  /\b(?!(?:node|next|nuxt|vue|three|express)\.js\b)[\w-]+\.(?:[cm]?[jt]sx?|json|md|css|html|py|rs|go|sh|ya?ml|toml|sql|swift|kt|java|rb|php)\b/gi,
  /\b[A-Z]{2,}-\d{3,}\b/g,
  /(?:\b(?:TODO|PR|issue|task)\s*)?#\d+\b/gi
];
function isTechnical(text) {
  return TECHNICAL.some((pattern) => {
    pattern.lastIndex = 0;
    return pattern.test(text);
  });
}
function cut(text, max) {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const space = head.lastIndexOf(" ");
  return `${(space > max / 2 ? head.slice(0, space) : head).replace(/[\s,;:–-]+$/, "")}…`;
}
function spokenTitle(title) {
  if (!title || /\s–\s#\d+$/.test(title)) return null;
  let text = spokenMarkdown(title).replace(/^[a-z]+(?:\([^)]*\))?!?:\s+/, "");
  for (const pattern of TECHNICAL) text = text.replace(pattern, " ");
  text = text.replace(/\(\s*\)|\[\s*\]/g, " ").replace(/\s+([,.;:!?])/g, "$1").replace(/\s+/g, " ").replace(/^[\s,.;:–—-]+|[\s,.;:–—-]+$/g, "");
  return /[\p{L}\p{N}]{2}/u.test(text) ? cut(text, MAX_TITLE_CHARS) : null;
}
function sentencesOf(text) {
  return text.split(/(?<=[.!?…])\s+|(?<=[。！？])/u).map((one) => one.trim()).filter(Boolean);
}
function spokenSummary(summary) {
  if (!summary) return null;
  const text = sentencesOf(spokenMarkdown(summary)).find((sentence) => !isTechnical(sentence));
  return text ? cut(text, MAX_SUMMARY_CHARS) : null;
}
function wordsOf(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}
function stem(word) {
  if (/\p{Script=Hangul}/u.test(word)) return word.length > 1 ? word.slice(0, 2) : null;
  return word.length > 3 ? word.slice(0, 5) : null;
}
var UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
function names(text, title) {
  if (UNSPACED.test(title)) return text.replace(/\s/g, "").includes(title.replace(/\s/g, ""));
  const words = wordsOf(text);
  const said = new Set(words.map(stem));
  const wanted = [...new Set(wordsOf(title).flatMap((word) => stem(word) ?? []))];
  if (wanted.length === 0) return ` ${words.join(" ")} `.includes(` ${wordsOf(title).join(" ")} `);
  const found = wanted.filter((one) => said.has(one)).length;
  return found >= Math.min(2, wanted.length) && found / wanted.length >= 0.4;
}
function onlyRepeats(text, titles) {
  return sentencesOf(text).every((sentence) => titles.some((title) => names(sentence, title) && wordsOf(sentence).length <= wordsOf(title).length + REPEAT_WORDS));
}
function about(rows, job) {
  return rows.filter((row) => row.timestamp >= job.at - SEEN_SLACK_MS && row.payload.includes(job.job.id));
}
function opened(rows, job) {
  return about(rows, job).some((row) => row.type === "user" && !row.payload.includes('"tool_result"'));
}
function createNews() {
  let waiting = [];
  const settled = /* @__PURE__ */ new Map();
  const announced = /* @__PURE__ */ new Map();
  let muted = false;
  let leadIn = "";
  return {
    /** Whether there is something new to say. */
    hear(job) {
      settled.set(job.job.id, job);
      if (muted) return false;
      waiting = [...waiting.filter((one) => one.job.id !== job.job.id), job].slice(-MAX_WAITING);
      return true;
    },
    /** What to say now: told once, whoever asks again. */
    take(again) {
      leadIn = again;
      const taken = waiting;
      waiting = [];
      for (const job of taken) announced.set(job.job.id, job);
      return taken.map(({ title, outcome, merged, summary }) => ({ title: spokenTitle(title), outcome, merged, summary: spokenSummary(summary) }));
    },
    mute() {
      muted = true;
      waiting = [];
    },
    /** The call moved to another conversation: what the first one did is no longer its news. */
    clear() {
      waiting = [];
      settled.clear();
      announced.clear();
    },
    /**
     * The agent is about to say `text`, written over `rows`: the news it tells
     * are not said a second time.
     */
    answered(text, rows) {
      const substantial = wordsOf(text).join("").length >= MIN_TOLD_LETTERS;
      waiting = waiting.filter((job) => {
        const told = job.title !== null && names(text, job.title) && about(rows, job).length > 0 || substantial && opened(rows, job);
        if (told) announced.set(job.job.id, job);
        return !told;
      });
    },
    /**
     * What is left to say of a text nobody asked for, when returns opened its
     * turn: nothing once the person wants no news, or when it only repeats what
     * the voice announced; otherwise the text, presented as more on it.
     */
    remainder(text, rows) {
      const returns = [...settled.values()].filter((job) => opened(rows, job));
      if (returns.length === 0) return text;
      if (muted) return "";
      const known = returns.filter((job) => announced.has(job.job.id));
      if (known.length < returns.length || known.length === 0) return text;
      if (onlyRepeats(text, known.flatMap((job) => job.title ?? []))) return "";
      return leadIn ? `${leadIn} ${text}` : text;
    }
  };
}

// src/calls.ts
var DEFAULT_LIMITS = {
  pollWaitMs: 5e3,
  idleMs: 45e3,
  hiddenIdleMs: 10 * 6e4,
  sweepMs: 5e3,
  retainMs: 6e4
};
var MAX_PENDING = 20;
var ASKED_SLACK_MS = 5e3;
function createCalls(deps) {
  const limits = { ...DEFAULT_LIMITS, ...deps.limits };
  const calls = /* @__PURE__ */ new Map();
  const byUser = /* @__PURE__ */ new Map();
  function wake(call) {
    for (const resolve of [...call.waiters]) resolve();
  }
  function end(call, reason) {
    if (call.ended) return;
    call.ended = reason;
    if (byUser.get(call.userId) === call) byUser.delete(call.userId);
    call.pending.clear();
    deps.voice.end(call.id);
    wake(call);
    setTimeout(() => calls.delete(call.id), limits.retainMs).unref();
  }
  function start(request, userId, input) {
    const previous = byUser.get(userId);
    if (previous && !input.replace) throw callInProgress();
    const id = randomUUID();
    if (previous) end(previous, "replaced");
    if (!deps.voice.begin(request, id, input.engine.pluginId, input.engine.engineId)) throw new Error("the call could not begin");
    const call = {
      id,
      userId,
      ended: null,
      events: [],
      pending: /* @__PURE__ */ new Map(),
      answered: /* @__PURE__ */ new Map(),
      noted: /* @__PURE__ */ new Set(),
      conversation: null,
      heard: 0,
      news: createNews(),
      notes: 0,
      hidden: false,
      lastSeen: Date.now(),
      waiters: /* @__PURE__ */ new Set()
    };
    if (input.conversation) follow(call, input.conversation);
    calls.set(id, call);
    byUser.set(userId, call);
    return id;
  }
  function follow(call, conversation2) {
    if (call.conversation?.missionId !== conversation2.missionId) moveTo(call, conversation2, lastEvent(conversation2.events()));
    call.conversation = conversation2;
  }
  function moveTo(call, conversation2, heardUntil) {
    if (call.conversation) call.news.clear();
    call.conversation = conversation2;
    call.heard = heardUntil;
  }
  function join(userId, callId2, conversation2) {
    const call = liveCall(userId, callId2);
    if (call.conversation?.missionId === conversation2.missionId) return;
    moveTo(call, conversation2, 0);
    if (conversation2.events()?.some((event) => event.type === "result")) note(call, conversation2);
  }
  function owned(userId, callId2) {
    const call = calls.get(callId2);
    if (!call || call.userId !== userId) throw callNotFound();
    return call;
  }
  function liveCall(userId, callId2) {
    const call = owned(userId, callId2);
    if (call.ended) throw callNotFound();
    return call;
  }
  async function tell(call, utterance) {
    const said = await deps.voice.answer(call.id, utterance);
    if (call.ended) return said;
    call.events.push({ seq: call.events.length + 1, type: "utterance", utterance, said });
    wake(call);
    return said;
  }
  function deliver(call, requestId, asked, text) {
    call.pending.delete(requestId);
    call.answered.set(requestId, "answer");
    call.news.answered(text, asked.conversation.events() ?? []);
    void tell(call, { id: requestId, kind: "answer", text: text || asked.fallback }).then((said) => {
      if (said) console.info(`[call] answer sent to the voice by the daemon (page ${call.hidden ? "hidden" : "visible"})`);
    });
  }
  function read(asked) {
    const events = asked.conversation.events();
    return events && turnAnswer(events, asked.text, asked.askedAt - ASKED_SLACK_MS);
  }
  function expect(userId, callId2, requestId, asked) {
    const call = liveCall(userId, callId2);
    const previous = call.answered.get(requestId);
    if (previous) return previous;
    if (call.pending.has(requestId)) return "answer";
    const answer = read(asked);
    if (answer?.over && call.noted.has(answer.last)) {
      call.answered.set(requestId, "note");
      return "note";
    }
    follow(call, asked.conversation);
    if (call.pending.size >= MAX_PENDING) {
      call.pending.delete(call.pending.keys().next().value);
    }
    call.pending.set(requestId, asked);
    if (answer?.over) {
      heard(call, asked, answer.last);
      deliver(call, requestId, asked, answer.text);
    }
    return "answer";
  }
  function heard(call, asked, last) {
    if (call.conversation?.missionId === asked.conversation.missionId) call.heard = Math.max(call.heard, last);
  }
  function turnEnded(missionId) {
    for (const call of [...byUser.values()]) {
      const waiting = [...call.pending].filter(([, asked]) => asked.conversation.missionId === missionId);
      for (const [requestId, asked] of waiting) {
        const answer = read(asked);
        if (!answer) continue;
        heard(call, asked, answer.last);
        deliver(call, requestId, asked, answer.text);
        break;
      }
      if (waiting.length === 0 && call.conversation?.missionId === missionId) note(call, call.conversation);
    }
  }
  function note(call, conversation2) {
    const events = conversation2.events();
    if (!events) return;
    const text = writtenSince(events, call.heard);
    const rows = events.filter((row) => row.id > call.heard);
    call.heard = lastEvent(events);
    const left = text && call.news.remainder(text, rows);
    if (!left) return;
    for (const row of rows) if (row.type === "result") call.noted.add(row.id);
    call.news.answered(text, rows);
    void tell(call, { id: `note-${call.notes += 1}`, kind: "note", text: left });
  }
  function jobSettled(job) {
    for (const call of [...byUser.values()]) {
      const { conversation: conversation2 } = call;
      if (conversation2?.missionId !== job.missionId || conversation2.ownerId !== call.userId) continue;
      if (!conversation2.events() || !call.news.hear(job)) continue;
      call.events.push({ seq: call.events.length + 1, type: "news" });
      wake(call);
    }
  }
  function takeNews(userId, callId2, again) {
    return liveCall(userId, callId2).news.take(again);
  }
  function muteNews(userId, callId2) {
    liveCall(userId, callId2).news.mute();
  }
  async function poll(userId, callId2, after) {
    const call = owned(userId, callId2);
    call.lastSeen = Date.now();
    const fresh = () => call.events.filter((event) => event.seq > after);
    if (!call.ended && fresh().length === 0) {
      await new Promise((resolve) => {
        const done = () => {
          clearTimeout(timer);
          call.waiters.delete(done);
          resolve();
        };
        const timer = setTimeout(done, limits.pollWaitMs);
        call.waiters.add(done);
      });
    }
    return { events: fresh(), ended: call.ended };
  }
  function setHidden(userId, callId2, hidden) {
    const call = liveCall(userId, callId2);
    call.hidden = hidden;
    call.lastSeen = Date.now();
  }
  function stop(userId, callId2) {
    end(owned(userId, callId2), "hung-up");
  }
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const call of [...byUser.values()]) {
      if (now - call.lastSeen > (call.hidden ? limits.hiddenIdleMs : limits.idleMs)) end(call, "expired");
    }
  }, limits.sweepMs);
  sweep.unref();
  function dispose() {
    clearInterval(sweep);
    for (const call of [...byUser.values()]) end(call, "stopped");
  }
  return { start, join, expect, turnEnded, jobSettled, takeNews, muteNews, poll, setHidden, stop, dispose };
}

// src/playback.ts
var AudioRoute = schema((z) => z.enum(["default", "speakerphone", "earpiece", "wired", "bluetooth", "usb", "other"]));
var SphereReport = schema((z) => z.object({
  images: z.number().int().min(0).max(1e8),
  fps: z.number().min(0).max(1e3),
  worstMs: z.number().min(0).max(864e5),
  slowShare: z.number().min(0).max(1),
  rung: z.number().int().min(0).max(20),
  targetFps: z.number().min(0).max(1e3),
  drawMs: z.number().min(0).max(864e5),
  longTasks: z.number().int().min(0).max(1e8).nullable(),
  longTaskMs: z.number().min(0).max(864e5).nullable()
}).strict());
var PlaybackReport = schema((z) => z.object({
  when: z.enum(["anomaly", "end"]),
  verdict: z.enum(["nothing_received", "received_not_played", "played"]),
  refusal: z.enum(["NotAllowedError", "NotSupportedError", "other"]).nullable(),
  attached: z.boolean(),
  paused: z.boolean(),
  muted: z.boolean(),
  silenced: z.boolean(),
  readyState: z.number().int().min(0).max(4),
  advancing: z.boolean(),
  trackMuted: z.boolean(),
  bytes: z.number().int().min(0).max(1e12),
  energy: z.number().min(0).max(1e9).nullable(),
  spoke: z.boolean(),
  blocked: z.boolean(),
  seconds: z.number().int().min(0).max(86400),
  mic: AudioRoute(),
  inputs: z.array(AudioRoute()).max(12),
  sink: z.enum(["default", "chosen"]),
  visibility: z.enum(["visible", "hidden"]),
  /** Null when the sphere never drew. */
  sphere: SphereReport().nullable(),
  /** What went on while the page was off screen, over all such periods. */
  hidden: z.object({
    periods: z.number().int().min(1).max(1e4),
    seconds: z.number().int().min(0).max(86400),
    /** Longest time the page ran nothing: large when the phone froze it. */
    longestGap: z.number().int().min(0).max(86400),
    /** Sound received from the network and played by the player meanwhile. */
    bytes: z.number().int().min(0).max(1e12),
    energy: z.number().min(0).max(1e9).nullable(),
    playedSeconds: z.number().int().min(0).max(86400),
    micMuted: z.boolean()
  }).strict().optional()
}).strict());
var REPORTS_PER_MINUTE = 10;
function createPlaybackLog() {
  const reports = /* @__PURE__ */ new Map();
  return (userId, report) => {
    const now = Date.now();
    const seen = reports.get(userId);
    const window = seen && now - seen.since < 6e4 ? seen : { since: now, count: 0 };
    window.count += 1;
    reports.set(userId, window);
    if (window.count <= REPORTS_PER_MINUTE) console.info(`[call] playback: ${JSON.stringify(report)}`);
  };
}

// src/routes.ts
var GPT_LIVE_SETTING = "TIMON_GPT_LIVE_ENABLED";
var GPT_LIVE = { pluginId: "gpt-live", engineId: "gpt-live" };
var VOICE_TRANSCRIPT_EVENT = "voice_transcript";
var TimelineMs = schema((z) => z.number().int().min(0).max(24 * 36e5));
var VoiceTranscriptBody = schema((z) => z.object({
  /** `voice` is what the engine actually said aloud (its output transcript). */
  role: z.enum(["user", "voice"]),
  text: z.string().trim().min(1).max(4e3),
  startMs: TimelineMs().optional(),
  endMs: TimelineMs().optional(),
  /** Browser-minted id of the bubble already on screen, so the echo coming
   *  back through the stream does not paint it a second time. */
  clientId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).optional(),
  /** The voice reading out an answer the agent already wrote in the thread:
   *  kept for the record, hidden from the thread so it is not shown twice. */
  relay: z.boolean().optional(),
  /** The name shown for the voice. */
  engine: z.string().trim().min(1).max(80)
}));
var CallId = schema((z) => z.string().uuid());
var MissionId = schema((z) => z.string().min(1).max(100));
var EngineName = schema((z) => z.string().min(1).max(100));
var StartBody = schema((z) => z.object({
  engine: z.object({ pluginId: EngineName(), engineId: EngineName() }).strict(),
  missionId: MissionId().optional(),
  /** The person agreed to end their call in progress. */
  replace: z.boolean().optional()
}).strict());
var ConversationBody = schema((z) => z.object({ missionId: MissionId() }).strict());
var RequestBody = schema((z) => z.object({
  requestId: z.string().min(1).max(200),
  missionId: MissionId(),
  text: z.string().trim().min(1).max(2e4),
  fallback: z.string().trim().min(1).max(500),
  /** Since the page posted the message: its clock may not be the daemon's. */
  askedMsAgo: z.number().int().min(0).max(36e5).default(0)
}).strict());
var EventsQuery = schema((z) => z.object({ after: z.coerce.number().int().min(0).max(1e6).default(0) }));
var NewsBody = schema((z) => z.object({ again: z.string().trim().min(1).max(200) }).strict());
var VisibilityBody = schema((z) => z.object({ hidden: z.boolean() }).strict());
function caller(req, res) {
  const { forbidden, isPersonAuth, rejectIfDenied, requireAuth } = timon.identity;
  if (!requireAuth(req, res)) return null;
  if (!isPersonAuth(req.auth) || !req.auth.user) {
    forbidden(req, res, { kind: "account_required", reason: "a voice call is for a signed-in person" });
    return null;
  }
  if (rejectIfDenied(req, res, "missions:spawn")) return null;
  return req.auth.user.id;
}
function valid(result, what) {
  if (!result.success) throw callInvalid(what);
  return result.data;
}
function callId(req) {
  const id = CallId().safeParse(req.params.id);
  if (!id.success) throw callNotFound();
  return id.data;
}
function conversation(req, missionId) {
  const viewer = timon.identity.viewerFromRequest(req);
  const mission = timon.missions.get(viewer, missionId);
  if (!mission) throw missionNotFound();
  return { missionId, ownerId: mission.owner_user_id, events: () => timon.missions.events(viewer, missionId) };
}
function guarded(run) {
  return async (req, res) => {
    const userId = caller(req, res);
    if (!userId) return;
    try {
      await run(req, res, userId);
    } catch (error) {
      if (!(error instanceof CallError)) console.warn(`[call] route failed: ${error instanceof Error ? error.name : "error"}`);
      const refusal = error instanceof CallError ? error : callFailed();
      res.status(refusal.status).json(refusal.body);
    }
  };
}
function registerRoutes(router, calls) {
  const { apiError: apiError2 } = timon.kit;
  const { settingBool } = timon.settings;
  const { rejectIfDenied, requireAuth, viewerFromRequest } = timon.identity;
  router.get("/api/call/status", guarded((_req, res) => {
    const chosen = settingBool(GPT_LIVE_SETTING) && timon.kit.moduleActive("@timon/gpt-live");
    res.json({ engine: chosen ? GPT_LIVE : null });
  }));
  router.post("/api/call", guarded((req, res, userId) => {
    const { engine, missionId, replace } = valid(StartBody().safeParse(req.body ?? {}), "a voice engine is required");
    const id = calls.start(req, userId, {
      engine,
      replace,
      ...missionId === void 0 ? {} : { conversation: conversation(req, missionId) }
    });
    res.status(201).json({ callId: id });
  }));
  router.post("/api/call/:id/conversation", guarded((req, res, userId) => {
    const id = callId(req);
    calls.join(userId, id, conversation(req, valid(ConversationBody().safeParse(req.body ?? {}), "a mission is required").missionId));
    res.status(204).end();
  }));
  router.post("/api/call/:id/requests", guarded((req, res, userId) => {
    const id = callId(req);
    const { requestId, missionId, text, fallback, askedMsAgo } = valid(
      RequestBody().safeParse(req.body ?? {}),
      "a request, its mission, its text and a fallback text are required"
    );
    const kind = calls.expect(userId, id, requestId, { conversation: conversation(req, missionId), text, fallback, askedAt: Date.now() - askedMsAgo });
    if (kind === "note") res.json({ noted: true });
    else res.status(204).end();
  }));
  router.get("/api/call/:id/events", guarded(async (req, res, userId) => {
    const id = callId(req);
    const { after } = valid(EventsQuery().safeParse(req.query), "after must be a positive integer");
    res.json(await calls.poll(userId, id, after));
  }));
  router.post("/api/call/:id/news", guarded((req, res, userId) => {
    const id = callId(req);
    const { again } = valid(NewsBody().safeParse(req.body ?? {}), "again must be a short text");
    res.json({ news: calls.takeNews(userId, id, again) });
  }));
  router.delete("/api/call/:id/news", guarded((req, res, userId) => {
    calls.muteNews(userId, callId(req));
    res.status(204).end();
  }));
  router.post("/api/call/:id/visibility", guarded((req, res, userId) => {
    const id = callId(req);
    calls.setHidden(userId, id, valid(VisibilityBody().safeParse(req.body ?? {}), "hidden must be a boolean").hidden);
    res.status(204).end();
  }));
  router.delete("/api/call/:id", guarded((req, res, userId) => {
    calls.stop(userId, callId(req));
    res.status(204).end();
  }));
  const logPlayback = createPlaybackLog();
  router.post("/api/call/diagnostics", guarded((req, res, userId) => {
    logPlayback(userId, valid(PlaybackReport().safeParse(req.body ?? {}), "not a playback report"));
    res.status(204).end();
  }));
  router.post("/api/missions/:id/voice-transcript", (req, res) => {
    if (!requireAuth(req, res)) return;
    if (rejectIfDenied(req, res, "missions:spawn")) return;
    const mission = timon.missions.get(viewerFromRequest(req), req.params.id);
    if (!mission) {
      res.status(404).json(apiError2("mission_not_found", "mission not found"));
      return;
    }
    const parsed = VoiceTranscriptBody().safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json(apiError2("gpt_live_transcript_invalid", "a role, a non-empty text (4000 characters max) and the name of the engine are required"));
      return;
    }
    const { role, text, startMs, endMs, clientId, relay, engine } = parsed.data;
    const payload2 = {
      type: VOICE_TRANSCRIPT_EVENT,
      role,
      text,
      start_ms: startMs ?? null,
      end_ms: endMs ?? null,
      client_id: clientId ?? null,
      ...relay && role === "voice" ? { relay: true } : {},
      engine
    };
    res.status(201).json(timon.missions.record(mission.id, VOICE_TRANSCRIPT_EVENT, payload2));
  });
}

// src/index.ts
function apply(ctx) {
  useTimon(ctx.timon);
  const calls = createCalls({ voice: ctx.timon.voice });
  registerRoutes(ctx.timon.http.router(), calls);
  ctx.effect(() => () => calls.dispose());
  followTurnEnds(calls);
  ctx.events.on("job_settled", (job) => calls.jobSettled(job));
}
export {
  apply
};
