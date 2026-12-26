/** Same turn-result contract as app channels, kept local because each ships independently. */
export type MissionReplySource = {
  status: string;
  /** Those of the turn being answered, when the mission holds several. */
  events: { type: string; payload: unknown }[];
  /** A question or a permission request holds the turn. */
  waiting?: boolean;
};
export type TurnResult = {
  text: string;
  status: 'done' | 'failed';
  /** `text` stands for an answer the agent did not write. */
  empty: boolean;
};

function lastWords(events: MissionReplySource['events']): string | undefined {
  for (const event of [...events].reverse()) {
    if (event.type !== 'assistant') continue;
    const payload = event.payload as { text?: unknown; message?: { content?: unknown } } | null;
    const content = payload?.message?.content;
    const text = Array.isArray(content) ? content.filter((block) => block?.type === 'text' && typeof block.text === 'string').map((block) => block.text).join('\n')
      : typeof content === 'string' ? content : typeof payload?.text === 'string' ? payload.text : '';
    if (text.trim()) return text.trim();
  }
  return undefined;
}

/** What the agent wrote last in a turn that goes on. */
export function turnSoFar(mission: MissionReplySource): string | null { return lastWords(mission.events) ?? null; }

export function turnResult(mission: MissionReplySource): TurnResult | undefined {
  const resultIndex = mission.events.findIndex((event) => event.type === 'result');
  const terminal = !['running', 'pending', 'waiting'].includes(mission.status);
  if (resultIndex < 0 && !terminal) return;
  const events = resultIndex < 0 ? mission.events : mission.events.slice(0, resultIndex + 1);
  const result = resultIndex < 0 ? undefined : mission.events[resultIndex]!.payload as { result?: unknown; is_error?: boolean } | null;
  // A result settles the turn, whatever became of the mission since.
  const failed = resultIndex < 0 ? ['failed', 'terminated', 'cancelled'].includes(mission.status) : result?.is_error === true;
  const status = failed ? 'failed' : 'done';
  const text = typeof result?.result === 'string' && result.result.trim() ? result.result.trim() : lastWords(events);
  if (text) return { text, status, empty: false };
  return result?.is_error || ['failed', 'terminated', 'cancelled'].includes(mission.status)
    ? { text: '(mission failed or stopped — no text output)', status: 'failed', empty: true }
    : { text: '(turn completed — no text output)', status, empty: true };
}

export function completedReply(mission: MissionReplySource): string | undefined { return turnResult(mission)?.text; }
