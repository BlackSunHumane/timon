/**
 * One call, outside React and outside any page: it goes on while the person
 * reads something else. The microphone, the sound and the strip that says so
 * are the core's (`callHost`); the engine only listens and speaks; this file
 * holds what is said, what is asked and what is answered.
 */
import { getLocale } from '@timon/ui';
import {
  callEngines, callHost, CallOpenError, chatHref, chooseAccount, chosenAccount, currentAccount, requestNavigation,
  type CallCommands, type CallControlEvent, type CallInterlocutor, type CallLease, type CallView,
  type VoiceEngineEvent, type VoiceEngineSession, type VoiceErrorCode, type VoiceUtterance,
} from '@timon/system';
import { firstReopening, planAccounts, whenText, type Attempt } from './accounts.js';
import {
  closeIdle, emptyTranscript, endRelay, flushAll, journalAnchored, startRelay, takeDelegation, TURN_GAP_MS, type Step, type VoiceTurn,
} from './bridge.js';
import {
  closeCall, expectAnswer, giveBackNews, muteNews, openCall, readHistory, takeNews, tellConversation, tellHidden, tellPlayback, watchCall,
  type CallEnd, type History, type Realtime,
} from './daemon.js';
import type { ChosenEngine } from './engine.js';
import { createHearing } from './hearing.js';
import { createCallNews } from './news.js';
import { createRequests } from './requests.js';
import { t } from './strings.js';
import { createThread, type Thread } from './thread.js';
import { bubbleTurns, liveTurns, NO_TURNS, turnsChange, type LiveTurns } from './turns.js';

/** How often silent turns are checked for closing. */
const IDLE_TICK_MS = 300;
/** The call does not wait longer for what was said before it. */
const HISTORY_MS = 3_000;
/** Left to the engine to say itself why the call is over, before the daemon's word is taken. */
const REASON_MS = 1_500;

/** How a voice behaves in Timon, for an engine that takes instructions. */
const BRIEF = [
  'You are the voice of a conversation between a person and an agent that works for them in writing.',
  'You listen and you speak. The agent does the work: pass on every request as the person said it, and never claim to have done something yourself.',
  'Until its answer reaches you, say only that it is on it. When it does, say it faithfully and briefly: the person has it in writing.',
  'Answer yourself only small talk, or a question about what was just said.',
  'You may also be given the news of a job that has just finished, stopped or waits for the person: say it in one short sentence, once.',
  'Asked what is finished or where the work stands, pass the question on: only the agent knows. Asked to stop telling such news, just agree: it is taken care of.',
].join('\n');

const newTurnId = (): string => `v_${crypto.randomUUID().replace(/-/g, '')}`;

export type SessionHost = {
  /** The state of the call, or the conversation it is with. */
  viewChanged(): void;
  turnsChanged(): void;
  event(event: CallControlEvent): void;
  /** The microphone is shut, everything is stopped. */
  over(): void;
  /** Opening or sending failed. The person may be away from the conversation. */
  failed(message: string): void;
  /** The call goes on, otherwise than the person expects. */
  told(message: string): void;
  restart(who: CallInterlocutor): void;
};

export type Session = {
  readonly thread: Thread;
  state(): 'connecting' | 'live' | 'reconnecting' | null;
  /** The turns the thread shows, those of a request that waits and those not written yet included. */
  turns(): readonly VoiceTurn[];
  /** To call in the click: takes the sound device before its first `await`. */
  open(): Promise<void>;
  /** Gives the call up while it opens. Once a microphone is held, the core hangs up. */
  cancel(): void;
  learn(who: CallInterlocutor): void;
};

export function createSession(engine: ChosenEngine, start: CallInterlocutor, host: SessionHost, realtime: Realtime): Session {
  const { pluginId, engineId, label } = engine;
  let state: 'connecting' | 'live' | 'reconnecting' | null = 'connecting';
  let transcript = emptyTranscript();
  let hear = createHearing(newTurnId);
  let onScreen: LiveTurns = NO_TURNS;
  let bubble: CallView['turns'] = [];
  let frame: number | null = null;
  let lease: CallLease | null = null;
  let session: VoiceEngineSession | null = null;
  let callId: string | null = null;
  let startedAt: number | null = null;
  /** The name of the account the call runs on, when the person has several. */
  let account: string | null = null;
  let problem: CallView['problem'] = null;
  let requestProblem: { id: string; problem: CallView['problem'] } | null = null;
  let notices = 0;
  /** What an engine says of who is talking. Without it, the words say it. */
  let person: boolean | null = null;
  let voice: boolean | null = null;
  let heardAt = 0;
  const seen = new Set<string>();
  /** Asked, and not answered yet: what is said for one the agent wrote nothing to. */
  const pending = new Map<string, string>();
  /** To say once the engine is ready. */
  let early: VoiceUtterance[] = [];
  const watching = new AbortController();
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const over = () => state === null;
  const thread = createThread(start, label, () => { host.turnsChanged(); });

  // ── What is on screen ─────────────────────────────────────────────────────
  const activity = (): CallView['activity'] => {
    if (person ?? Date.now() - heardAt <= TURN_GAP_MS) return 'hearing';
    if (voice ?? onScreen.speaking) return 'speaking';
    return pending.size > 0 ? 'working' : 'listening';
  };
  let painted: CallView | null = null;
  const paint = () => {
    const { agent, label: name, missionId, draftKey } = thread.who();
    bubble = bubbleTurns(bubble, transcript);
    const next: CallView = {
      phase: state ?? 'ended', activity: activity(), muted: false, startedAt,
      interlocutor: { agent, label: name, missionId }, engine: { id: engineId, label, account },
      turns: bubble, pendingRequests: pending.size, problem: problem ?? requestProblem?.problem ?? null,
    };
    // `turns` keeps its identity while no word changed.
    const same = painted && painted.phase === next.phase && painted.activity === next.activity && painted.startedAt === startedAt
      && painted.interlocutor.missionId === missionId && painted.interlocutor.label === name && painted.turns === next.turns
      && painted.engine.account === account
      && painted.pendingRequests === next.pendingRequests && painted.problem === next.problem;
    if (same || !lease) return;
    painted = next;
    lease.publish(next, commands, draftKey);
  };
  const show = (next: LiveTurns) => {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    const change = turnsChange(onScreen.visible, next.visible);
    onScreen = next;
    if (change !== 'none') host.turnsChanged();
    paint();
  };
  /** Shows at once the words waiting for their frame. */
  const flushScreen = () => { if (frame !== null) show(liveTurns(transcript)); };
  /**
   * A new state of what is said: settled turns out, screen refreshed. A turn that
   * starts or ends shows at once, after the last words of the previous state;
   * more words in the same turns show with the next picture, however many
   * fragments bring them.
   */
  const apply = (step: Step) => {
    const next = liveTurns(step.state);
    const change = turnsChange(onScreen.visible, next.visible);
    if (change === 'turns') flushScreen();
    transcript = step.state;
    if (step.journal.length > 0) thread.write(step.journal);
    if (change === 'turns' || next.speaking !== onScreen.speaking) show(next);
    else frame ??= requestAnimationFrame(() => show(liveTurns(transcript)));
  };

  // ── What is asked, and answered ───────────────────────────────────────────
  /** Never waited for: an engine may answer at the end of the reading, or not at all. */
  const say = (utterance: VoiceUtterance) => {
    if (over()) return;
    if (!session) { early.push(utterance); return; }
    news.speaking();
    void session.say(utterance).catch(() => { console.warn('[call] the engine could not say what it was given'); });
  };
  const notice = (text: string) => { say({ id: `notice-${notices += 1}`, kind: 'notice', text }); };
  const news = createCallNews({
    busy: () => state !== 'live' || !session || ['hearing', 'speaking'].includes(activity()),
    answering: () => pending.size > 0,
    take: async () => (callId ? takeNews(callId, t('news.again')) : []),
    giveBack: async () => (callId ? giveBackNews(callId) : false),
    mute: () => { if (callId) muteNews(callId); },
    say(text) {
      apply(endRelay(transcript));
      say({ id: `news-${notices += 1}`, kind: 'note', text });
    },
    muted: () => host.told(t('news.muted')),
  });
  const requests = createRequests(thread, {
    delegated: (ids) => host.event({ type: 'delegated', ids }),
    changed: () => host.turnsChanged(),
    sent(asked, missionId, sentAt) {
      const fallback = pending.get(asked.id);
      if (callId && !over() && fallback !== undefined) {
        const registration = { requestId: asked.id, missionId, text: asked.text, fallback };
        const waiting = () => !over() && pending.has(asked.id);
        void expectAnswer(callId, registration, sentAt, waiting).catch(() => null).then((kind) => {
          // A reply may have beaten both acknowledgements back to this page.
          if (kind === 'answer' || over() || !pending.delete(asked.id)) return;
          if (kind === 'note') { paint(); return; }
          const message = t('answerUnconfirmed');
          requestProblem = { id: asked.id, problem: { code: 'network', message } };
          paint();
          host.failed(message);
        });
      }
      host.viewChanged();
      host.event({ type: 'sent', missionId, draftKey: thread.who().draftKey });
      if (over()) return;
      apply(journalAnchored(transcript));
      paint();
    },
    failed(asked, why) {
      pending.delete(asked.id);
      // Some engines provide the words only with the request.
      thread.write(asked.consumed.length ? asked.consumed : [{
        id: newTurnId(), speaker: 'user', text: asked.text, lastAt: Date.now(), startMs: null, endMs: null,
      }]);
      host.turnsChanged();
      host.failed(why);
      if (over()) return;
      apply(journalAnchored(transcript));
      notice(why);
      paint();
    },
  });
  const ask = (id: string, announced: string | null) => {
    if (seen.has(id)) return;
    seen.add(id);
    const { state: next, request, context, consumed, over: said } = takeDelegation(transcript, announced ?? '');
    const settled = !!request && news.settles(request);
    if (request && !settled) {
      requestProblem = null;
      pending.set(id, t('noWrittenAnswer'));
    }
    // Out of the words being said before their bubbles go: they would come back.
    apply({ state: next, journal: [] });
    flushScreen();
    if (!request) {
      notice(t('didNotCatch'));
      return;
    }
    if (!settled && requests.add({ id, text: request, context, consumed, over: said })) return;
    pending.delete(id);
    thread.write(consumed);
    apply(journalAnchored(transcript));
    host.turnsChanged();
    notice(t(settled ? 'news.muted' : 'tooMany'));
    paint();
  };
  const answered = (utterance: VoiceUtterance, said: boolean) => {
    const written = utterance.text !== pending.get(utterance.id);
    pending.delete(utterance.id);
    if (requestProblem?.id === utterance.id) requestProblem = null;
    // What the voice says next is the agent's text read aloud: the thread has it already.
    if (written) apply(startRelay(transcript));
    news.speaking();
    if (!said) say(utterance);
    paint();
  };

  // ── What the engine tells ─────────────────────────────────────────────────
  const registered = () => callEngines('voice').find((one) => one.pluginId === pluginId && one.engineId === engineId);
  /** The engine knows more than its code: what is missing, in the person's words, or when a limit ends. */
  const detail = async (code: VoiceErrorCode): Promise<string | null> => {
    if (code === 'needs-setup') return (await registered()?.availability())?.reason ?? null;
    if (code !== 'quota') return null;
    const at = firstReopening(await registered()?.accounts() ?? null);
    return at === null ? null : t('quotaUntil', { when: whenText(at) });
  };
  const fail = (code: VoiceErrorCode, message = t(`problem.${code}`)) => {
    const said = { code, message };
    problem = said;
    paint();
    void detail(code).then((more) => {
      if (!more || problem !== said) return;
      problem = { code, message: more };
      paint();
    });
  };
  const onEvent = (event: VoiceEngineEvent) => {
    if (over()) return;
    switch (event.type) {
      case 'heard':
        heardAt = Date.now();
        news.heard(event.turnId, event.text);
        apply(hear(transcript, event));
        return;
      case 'spoken':
        apply(hear(transcript, event));
        return;
      case 'request':
        ask(event.requestId, event.text);
        return;
      case 'person-speaking': person = event.active; paint(); return;
      case 'voice-speaking': voice = event.active; paint(); return;
      case 'interrupted': voice = voice === null ? null : false; paint(); return;
      case 'reconnecting': setState('reconnecting'); return;
      case 'connected':
        problem = null;
        setState('live');
        return;
      case 'error':
        console.warn(`[call] ${engineId}: ${event.message}`);
        fail(event.code);
        if (event.fatal) after(REASON_MS, () => lease?.release());
        return;
      case 'ended':
        // The engine is done, the call is not: only this ends it, and frees the microphone.
        if (event.reason === 'limit') fail('unavailable', t('endedLimit'));
        else if (!problem) fail('network', t('dropped'));
        lease?.release();
    }
  };
  const setState = (next: 'live' | 'reconnecting') => {
    if (over() || state === next) return;
    state = next;
    if (next === 'live') startedAt ??= Date.now();
    paint();
    host.viewChanged();
  };
  const after = (ms: number, run: () => void) => {
    const timer = setTimeout(() => { timers.delete(timer); run(); }, ms);
    timers.add(timer);
  };
  const daemonEnded = (reason: CallEnd) => {
    if (reason === 'hung-up') { lease?.release(); return; }
    // The engine may know better: it gets the time to say it.
    after(reason === 'stopped' ? REASON_MS : 0, () => {
      if (!problem) fail('network', t(reason === 'replaced' ? 'replaced' : 'dropped'));
      lease?.release();
    });
  };

  // ── Its life ──────────────────────────────────────────────────────────────
  const onVisibility = () => {
    const hidden = document.visibilityState === 'hidden';
    if (callId) tellHidden(callId, hidden);
    session?.setHidden?.(hidden);
  };
  const tick = () => {
    const now = Date.now();
    const step = closeIdle(transcript, now);
    // The voice's turn stays open through its pauses: it must still stop
    // "speaking" when the sound does.
    if (step.state !== transcript) apply(step);
    else if (liveTurns(transcript, now).speaking !== onScreen.speaking) show(liveTurns(transcript, now));
    else paint();
    news.tick();
  };
  const finish = () => {
    if (over()) return;
    flushScreen();
    if (callId) closeCall(callId);
    watching.abort();
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    document.removeEventListener('visibilitychange', onVisibility);
    // Whatever was said and not yet settled still belongs to the conversation.
    const rest = flushAll(transcript);
    bubble = bubbleTurns(bubble, transcript);
    transcript = rest.state;
    onScreen = NO_TURNS;
    state = null;
    early = [];
    try { session?.stop(); } catch { console.warn('[call] the engine did not stop cleanly'); }
    session = null;
    thread.write(rest.journal);
    host.turnsChanged();
    paint();
    host.over();
  };

  const commands: CallCommands = {
    // The core hangs up and mutes itself.
    hangUp() {}, setMuted() {},
    interrupt() { session?.interrupt(); },
    restart() { host.restart(thread.who()); },
    openConversation() {
      const { agent, missionId } = thread.who();
      requestNavigation(chatHref(agent, missionId));
    },
  };

  /**
   * Opens the engine on the first account that takes the call, each tried once.
   * An account refused before the call is live is no failure while another is
   * left: what the engine said of it is kept back. `null`: none took it, and why
   * is on screen.
   */
  async function connect(
    attempts: readonly Attempt[], open: (id: string | null, listener: (event: VoiceEngineEvent) => void) => Promise<VoiceEngineSession>,
  ): Promise<VoiceEngineSession | null> {
    const connecting = () => state === 'connecting';
    let limited = false;
    for (const [index, attempt] of attempts.entries()) {
      const left = index < attempts.length - 1;
      const kept: VoiceEngineEvent[] = [];
      let starting = true;
      account = attempt.label;
      paint();
      try {
        const ready = await open(attempt.id, (event) => {
          const refusal = event.type === 'error' && event.fatal && (event.code === 'quota' || event.code === 'account');
          if (refusal && event.code === 'quota') limited = true;
          if (starting && left && connecting() && (refusal || kept.length > 0)) kept.push(event);
          else onEvent(event);
        });
        starting = false;
        for (const event of kept) onEvent(event);
        return ready;
      } catch {
        if (over()) return null;
        if (kept.length > 0) continue;
        // One of them only waits for its limit to end: that is what the person can count on.
        if (limited && problem?.code === 'account') fail('quota');
        else if (!problem) fail('crashed');
        return null;
      }
    }
    return null;
  }

  async function run(held: CallLease): Promise<void> {
    lease = held;
    held.onEnd((reason) => {
      if (reason === 'microphone-lost') fail('unavailable', t('microphoneLost'));
      finish();
    });
    held.onPlayback(tellPlayback);
    paint();
    const { missionId } = thread.who();
    const history = missionId
      ? Promise.race([readHistory(missionId), new Promise<History>((resolve) => { after(HISTORY_MS, () => resolve([])); })])
      : Promise.resolve<History>([]);
    const user = currentAccount();
    // Read at each call: an account may have reached its limit, or been withdrawn, since the last one.
    const planned = Promise.resolve(held.engine.accounts?.() ?? null).catch(() => null)
      .then((listed) => planAccounts(listed, user ? chosenAccount(user, engine) : null));
    const opened = await openCall(engine, missionId);
    if (over()) { if (opened) closeCall(opened); return; }
    if (!opened) { fail('unavailable', t('notOpened')); held.release(); return; }
    callId = opened;
    void watchCall(realtime, opened, {
      event: (event) => { if (event.type === 'news') news.arrived(); else answered(event.utterance, event.said); },
      ended: daemonEnded,
    }, watching.signal);
    document.addEventListener('visibilitychange', onVisibility);
    // Locked while the call was opening.
    if (document.visibilityState === 'hidden') tellHidden(opened, true);
    // Given its mission meanwhile.
    const now = thread.who().missionId;
    if (now && now !== missionId) tellConversation(opened, now);
    const said = await history;
    if (over()) return;
    const { label: agent, backend, model } = thread.who();
    hear = createHearing(newTurnId);
    const plan = await planned;
    if (over()) return;
    if (plan.gone && user) {
      chooseAccount(user, engine, null);
      host.told(t('accountGone', { account: plan.gone.label }));
    }
    const ready = await connect(plan.attempts, (id, listener) => held.engine.start({
      callId: opened, account: id, language: getLocale(), microphone: held.microphone, output: held.output, brief: BRIEF,
      context: { history: said, facts: { agent, ...(backend ? { backend } : {}), ...(model ? { model } : {}) } },
      signal: held.signal, onEvent: listener,
    }));
    if (over()) { ready?.stop(); return; }
    if (!ready) { held.release(); return; }
    session = ready;
    const { expected } = plan;
    if (account && expected.label && account !== expected.label) host.told(t('accountSwitched', { from: expected.label, to: account }));
    const idle = setInterval(tick, IDLE_TICK_MS);
    held.signal.addEventListener('abort', () => clearInterval(idle), { once: true });
    setState('live');
    for (const utterance of early.splice(0)) say(utterance);
  }

  return {
    thread,
    state: () => state,
    turns: () => [...thread.waiting(), ...requests.waiting(), ...onScreen.visible],
    async open() {
      let held: CallLease | null = null;
      try {
        held = await callHost.open({ engine: { pluginId, engineId } });
      } catch (error) {
        if (over()) return;
        const code = error instanceof CallOpenError ? error.code : 'unavailable';
        const reason = code === 'needs-setup'
          ? (await registered()?.availability())?.reason
          : undefined;
        host.failed(reason ?? t(`problem.${code}`));
      }
      if (!held || over()) {
        held?.release();
        finish();
        return;
      }
      await run(held);
    },
    cancel: finish,
    learn(who) {
      const given = thread.learn(who);
      const { missionId } = thread.who();
      if (given && callId && missionId) tellConversation(callId, missionId);
      if (over()) return;
      if (given) host.viewChanged();
      paint();
    },
  };
}
