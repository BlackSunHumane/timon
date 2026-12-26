import { closeSync } from 'node:fs';
import { buffer } from 'node:stream/consumers';
import { isStoredMediaFile, mediaStream, openGeneratedMedia } from '../chat-media.js';
import { MAX_INBOUND_ATTACHMENTS, MAX_INBOUND_ATTACHMENT_BYTES } from './integration-inbound.js';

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

/** Host-only progress, independent of the transport's text checkpoint. */
export type ReplyFiles = { pending: string[]; remaining: number; missed: boolean; textDone: boolean };
export const FILE_NOTICE = 'At least one file stayed in Timon because delivery could not be confirmed.';

export function replyFiles(events: MissionReplySource['events']): ReplyFiles | null {
  const pending: string[] = [];
  let missed = false;
  for (const { type, payload } of events) {
    if (type === 'result') break;
    if (type !== 'media') continue;
    const file = (payload as { file?: unknown } | null)?.file;
    if (!isStoredMediaFile(file) || pending.length >= MAX_INBOUND_ATTACHMENTS) missed = true;
    else pending.push(file);
  }
  return pending.length || missed ? { pending, remaining: MAX_INBOUND_ATTACHMENT_BYTES, missed, textDone: false } : null;
}

/** Read the chat's own descriptor, bounded even if the file grows during the read. */
export async function readReplyFile(missionId: string, file: string, remaining: number) {
  try {
    const opened = openGeneratedMedia(missionId, file);
    const { size, media, name } = opened;
    if (size > remaining) { closeSync(opened.fd); return; }
    const data = await buffer(mediaStream(opened, { start: 0, end: size - 1 }));
    if (data.length === size) return { name, mime: media.mime, size, data };
  } catch { /* a missing or unreadable copy gets the same notice as a refusal */ }
}
