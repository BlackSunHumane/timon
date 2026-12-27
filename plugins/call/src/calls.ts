/**
 * The calls in progress, one per person: which engine carries each, what was
 * asked of the agent during it, and what the agent wrote since. The engine only
 * listens and speaks. An answer goes to its daemon half first, which works with
 * the page frozen, and to the page when that half did not say it.
 */
import { randomUUID } from 'node:crypto';
import { lastEvent, turnAnswer, writtenSince, type EventRow } from './answer.js';
import { callInProgress, callNotFound } from './errors.js';
import type { Timon } from './timon.js';

type Voice = Timon['voice'];
type Utterance = Parameters<Voice['answer']>[1];

export type CallLimits = {
  /** How long a poll is held. Under the 8 s a relay to another machine allows. */
  pollWaitMs: number;
  /** A call whose page stopped polling for this long is ended. */
  idleMs: number;
  /** The same for a page that said it went to the background: a phone slows or freezes it. */
  hiddenIdleMs: number;
  sweepMs: number;
  /** How long an ended call still tells its page why. */
  retainMs: number;
};

const DEFAULT_LIMITS: CallLimits = {
  pollWaitMs: 5_000,
  idleMs: 45_000,
  hiddenIdleMs: 10 * 60_000,
  sweepMs: 5_000,
  retainMs: 60_000,
};

/** Requests waiting for their answer, per call, at most. */
const MAX_PENDING = 20;
/** The message of a request is not older than this before it was asked. */
const ASKED_SLACK_MS = 5_000;

/** A mission as the person of the call may read it: asked again each time, access may be withdrawn meanwhile. */
export type Conversation = { missionId: string; events: () => readonly EventRow[] | null };

export type Asked = {
  conversation: Conversation;
  text: string;
  /** Said when the agent wrote nothing, in the page's language. */
  fallback: string;
  askedAt: number;
};

export type StartCall = {
  engine: { pluginId: string; engineId: string };
  id?: string;
  /** Told, as notes, what its agent writes without being asked by voice. */
  conversation?: Conversation;
  /** Ends the person's call in progress instead of refusing the new one. */
  replace?: boolean;
};

export type CallEndReason = 'hung-up' | 'replaced' | 'expired' | 'stopped';
/** `said: false`: the engine's daemon half did not say it, the page does. */
export type CallEvent = { seq: number; type: 'utterance'; utterance: Utterance; said: boolean };
export type CallPoll = { events: CallEvent[]; ended: CallEndReason | null };

type Call = {
  id: string;
  userId: string;
  ended: CallEndReason | null;
  events: CallEvent[];
  pending: Map<string, Asked>;
  /** `taken`: said, or being said. `refused`: whoever took it could not say it, the page may. */
  answers: Map<string, 'taken' | 'refused'>;
  conversation: Conversation | null;
  /** Last event of that mission the voice knows of. */
  heard: number;
  notes: number;
  hidden: boolean;
  lastSeen: number;
  waiters: Set<() => void>;
};

export type Calls = ReturnType<typeof createCalls>;

export type CallsDeps = {
  voice: Voice;
  limits?: Partial<CallLimits>;
  /** `false`: the page tells the voice itself what no spoken request asked for. */
  notes?: boolean;
};

export function createCalls(deps: CallsDeps) {
  const limits: CallLimits = { ...DEFAULT_LIMITS, ...deps.limits };
  const calls = new Map<string, Call>();
  const byUser = new Map<string, Call>();

  function wake(call: Call): void {
    for (const resolve of [...call.waiters]) resolve();
  }

  /** Ends a call once, whoever asks first. */
  function end(call: Call, reason: CallEndReason): void {
    if (call.ended) return;
    call.ended = reason;
    if (byUser.get(call.userId) === call) byUser.delete(call.userId);
    call.pending.clear();
    deps.voice.end(call.id);
    wake(call);
    setTimeout(() => calls.delete(call.id), limits.retainMs).unref();
  }

  /** One call per person, on every window and device of theirs. */
  function start(request: unknown, userId: string, input: StartCall): string {
    const previous = byUser.get(userId);
    if (previous && !input.replace) throw callInProgress();
    const id = input.id ?? randomUUID();
    if (previous) end(previous, 'replaced');
    if (!deps.voice.begin(request, id, input.engine.pluginId, input.engine.engineId)) throw new Error('the call could not begin');
    const call: Call = {
      id, userId, ended: null, events: [], pending: new Map(), answers: new Map(), conversation: null, heard: 0,
      notes: 0, hidden: false, lastSeen: Date.now(), waiters: new Set(),
    };
    if (input.conversation) follow(call, input.conversation);
    calls.set(id, call);
    byUser.set(userId, call);
    return id;
  }

  function follow(call: Call, conversation: Conversation): void {
    if (deps.notes === false) return;
    if (call.conversation?.missionId !== conversation.missionId) call.heard = lastEvent(conversation.events());
    call.conversation = conversation;
  }

  /**
   * The thread of the call became a mission without a spoken request: a message
   * was typed in it. Nothing it holds was heard, a turn already over included.
   */
  function join(userId: string, callId: string, conversation: Conversation): void {
    const call = liveCall(userId, callId);
    if (deps.notes === false || call.conversation?.missionId === conversation.missionId) return;
    call.conversation = conversation;
    call.heard = 0;
    if (conversation.events()?.some((event) => event.type === 'result')) note(call, conversation);
  }

  /** The call, for its owner alone: another person's looks like none. */
  function owned(userId: string, callId: string): Call {
    const call = calls.get(callId);
    if (!call || call.userId !== userId) throw callNotFound();
    return call;
  }

  function liveCall(userId: string, callId: string): Call {
    const call = owned(userId, callId);
    if (call.ended) throw callNotFound();
    return call;
  }

  /** Whether the engine said it. The page is told either way, once that is known. */
  async function tell(call: Call, utterance: Utterance): Promise<boolean> {
    const said = await deps.voice.answer(call.id, utterance);
    if (call.ended) return said;
    call.events.push({ seq: call.events.length + 1, type: 'utterance', utterance, said });
    wake(call);
    return said;
  }

  function deliver(call: Call, requestId: string, asked: Asked, text: string): void {
    call.pending.delete(requestId);
    call.answers.set(requestId, 'taken');
    void tell(call, { id: requestId, kind: 'answer', text: text || asked.fallback }).then((said) => {
      if (said) console.info(`[call] answer sent to the voice by the daemon (page ${call.hidden ? 'hidden' : 'visible'})`);
      else call.answers.set(requestId, 'refused');
    });
  }

  function read(asked: Asked): ReturnType<typeof turnAnswer> {
    const events = asked.conversation.events();
    return events && turnAnswer(events, asked.text, asked.askedAt - ASKED_SLACK_MS);
  }

  /** The page names the mission working on a request: its answer goes to the voice at the end of the turn. */
  function expect(userId: string, callId: string, requestId: string, asked: Asked): void {
    const call = liveCall(userId, callId);
    if (call.answers.has(requestId)) return;
    follow(call, asked.conversation);
    if (!call.pending.has(requestId) && call.pending.size >= MAX_PENDING) {
      call.pending.delete(call.pending.keys().next().value!);
    }
    call.pending.set(requestId, asked);
    // A turn already over when the page names it: no end of turn is coming.
    const answer = read(asked);
    if (answer?.over) {
      heard(call, asked, answer.last);
      deliver(call, requestId, asked, answer.text);
    }
  }

  function heard(call: Call, asked: Asked, last: number): void {
    if (call.conversation?.missionId === asked.conversation.missionId) call.heard = Math.max(call.heard, last);
  }

  /** An answer the page brings itself, through `say`: nothing when the daemon has it already. */
  async function bring(userId: string, callId: string, requestId: string, say: () => Promise<void>): Promise<void> {
    const call = liveCall(userId, callId);
    if (call.answers.get(requestId) === 'taken') return;
    call.answers.set(requestId, 'taken');
    call.pending.delete(requestId);
    try {
      await say();
    } catch (error) {
      call.answers.set(requestId, 'refused');
      throw error;
    }
  }

  /** A turn of `missionId` ended: it answers the oldest request it holds, one per turn, else it is a note. */
  function turnEnded(missionId: string): void {
    for (const call of [...byUser.values()]) {
      const waiting = [...call.pending].filter(([, asked]) => asked.conversation.missionId === missionId);
      for (const [requestId, asked] of waiting) {
        const answer = read(asked);
        if (!answer) continue;
        heard(call, asked, answer.last);
        deliver(call, requestId, asked, answer.text);
        break;
      }
      // While a request waits, a turn that ends may be the start of its answer.
      if (waiting.length === 0 && call.conversation?.missionId === missionId) note(call, call.conversation);
    }
  }

  /** What the agent wrote without a spoken request: a typed message, a routine, a wake-up. */
  function note(call: Call, conversation: Conversation): void {
    const events = conversation.events();
    if (!events) return;
    const text = writtenSince(events, call.heard);
    call.heard = lastEvent(events);
    if (text) void tell(call, { id: `note-${call.notes += 1}`, kind: 'note', text });
  }

  /** What happened since `after`, held a moment when nothing did. Also the heartbeat. */
  async function poll(userId: string, callId: string, after: number): Promise<CallPoll> {
    const call = owned(userId, callId);
    call.lastSeen = Date.now();
    const fresh = (): CallEvent[] => call.events.filter((event) => event.seq > after);
    if (!call.ended && fresh().length === 0) {
      await new Promise<void>((resolve) => {
        const done = (): void => {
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

  /** The page says it leaves the screen, or comes back. */
  function setHidden(userId: string, callId: string, hidden: boolean): void {
    const call = liveCall(userId, callId);
    call.hidden = hidden;
    call.lastSeen = Date.now();
  }

  function stop(userId: string, callId: string): void {
    end(owned(userId, callId), 'hung-up');
  }

  /** The engine ended the call by itself. */
  function engineEnded(callId: string): void {
    const call = calls.get(callId);
    if (call) end(call, 'stopped');
  }

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const call of [...byUser.values()]) {
      if (now - call.lastSeen > (call.hidden ? limits.hiddenIdleMs : limits.idleMs)) end(call, 'expired');
    }
  }, limits.sweepMs);
  sweep.unref();

  function dispose(): void {
    clearInterval(sweep);
    for (const call of [...byUser.values()]) end(call, 'stopped');
  }

  return { start, join, expect, bring, turnEnded, poll, setHidden, stop, engineEnded, dispose };
}
