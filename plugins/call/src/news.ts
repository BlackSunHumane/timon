/**
 * The jobs that settle during a call, for its voice to tell: what waits to be
 * said, what was, and what the agent said of it meanwhile. No agent is woken for
 * it. The page takes them at a silence, only it hears one: what it took counts
 * as announced.
 */
import { spokenMarkdown, type EventRow } from './answer.js';

/** `job_settled` as the public API gives it (`PluginJobSettledEvent`), what a call reads of it. */
export type JobSettled = Readonly<{
  missionId: string;
  job: Readonly<{ kind: 'task' | 'mission'; id: string }>;
  title: string | null;
  outcome: 'done' | 'blocked' | 'failed' | 'needs_decision' | 'needs_person';
  merged: boolean;
  summary: string | null;
  at: number;
}>;

/** One job as it is said. `title`: null when it has none that can be read aloud. */
export type News = { title: string | null; outcome: JobSettled['outcome']; merged: boolean; summary: string | null };

const MAX_TITLE_CHARS = 120;
const MAX_SUMMARY_CHARS = 240;
/** A call left alone does not pile them up. */
const MAX_WAITING = 50;
/** The return an agent reads can be written just before the job is announced. */
const SEEN_SLACK_MS = 5_000;
/** Shorter, an agent's text is an acknowledgement ("Noted."), not the news. */
const MIN_TOLD_LETTERS = 20;
/** Words a sentence may add to a title it repeats and still say nothing new. */
const REPEAT_WORDS = 6;

/** What nobody wants read aloud. Titles and summaries are an agent's: they name its branches, files and commits. */
const TECHNICAL = [
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
  /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/gi,
  /\bhttps?:\/\/\S+/gi,
  // A path starts at a root or ends on an extension: "Win/Mac/Linux" does neither.
  /(?:[~.]{0,2}\/)?(?:[\w@.-]+\/)+[\w@-]+\.[a-z]\w{0,5}\b/gi,
  /(?<![\w)])[~.]{0,2}\/[\w@.-]+(?:\/[\w@.-]*)*/gi,
  /\b(?:feat|fix|chore|docs|refactor|release|nightly|hotfix)\/[\w./-]+/gi,
  /\b(?!(?:node|next|nuxt|vue|three|express)\.js\b)[\w-]+\.(?:[cm]?[jt]sx?|json|md|css|html|py|rs|go|sh|ya?ml|toml|sql|swift|kt|java|rb|php)\b/gi,
  /\b[A-Z]{2,}-\d{3,}\b/g,
  /(?:\b(?:TODO|PR|issue|task)\s*)?#\d+\b/gi,
];

function isTechnical(text: string): boolean {
  return TECHNICAL.some((pattern) => { pattern.lastIndex = 0; return pattern.test(text); });
}

function cut(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const space = head.lastIndexOf(' ');
  return `${(space > max / 2 ? head.slice(0, space) : head).replace(/[\s,;:–-]+$/, '')}…`;
}

export function spokenTitle(title: string | null): string | null {
  // Named after the conversation that delegated it: it says nothing of the job.
  if (!title || /\s–\s#\d+$/.test(title)) return null;
  let text = spokenMarkdown(title).replace(/^[a-z]+(?:\([^)]*\))?!?:\s+/, '');
  for (const pattern of TECHNICAL) text = text.replace(pattern, ' ');
  text = text.replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/\s+/g, ' ')
    .replace(/^[\s,.;:–—-]+|[\s,.;:–—-]+$/g, '');
  return /[\p{L}\p{N}]{2}/u.test(text) ? cut(text, MAX_TITLE_CHARS) : null;
}

function sentencesOf(text: string): string[] {
  return text.split(/(?<=[.!?…])\s+|(?<=[。！？])/u).map((one) => one.trim()).filter(Boolean);
}

/** The first sentence a person can hear; the rest is in the chat. */
export function spokenSummary(summary: string | null): string | null {
  if (!summary) return null;
  const text = sentencesOf(spokenMarkdown(summary)).find((sentence) => !isTechnical(sentence));
  return text ? cut(text, MAX_SUMMARY_CHARS) : null;
}

/** Only the Latin accents come off: a Korean syllable is no accented letter. */
function wordsOf(text: string): string[] {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** What a word keeps whatever its ending in the sentence; `null` for one that names nothing ("the", "for"). */
function stem(word: string): string | null {
  if (/\p{Script=Hangul}/u.test(word)) return word.length > 1 ? word.slice(0, 2) : null;
  return word.length > 3 ? word.slice(0, 5) : null;
}

/** A language that puts no space between words is compared as it is written. */
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

/** Does `text` speak of the job called `title`? An agent rarely quotes a title word for word. */
export function names(text: string, title: string): boolean {
  if (UNSPACED.test(title)) return text.replace(/\s/g, '').includes(title.replace(/\s/g, ''));
  const words = wordsOf(text);
  const said = new Set(words.map(stem));
  const wanted = [...new Set(wordsOf(title).flatMap((word) => stem(word) ?? []))];
  if (wanted.length === 0) return ` ${words.join(' ')} `.includes(` ${wordsOf(title).join(' ')} `);
  const found = wanted.filter((one) => said.has(one)).length;
  return found >= Math.min(2, wanted.length) && found / wanted.length >= 0.4;
}

/** Whether every sentence of `text` only says again that one of `titles` is over. */
function onlyRepeats(text: string, titles: readonly string[]): boolean {
  return sentencesOf(text).every((sentence) => titles.some((title) =>
    names(sentence, title) && wordsOf(sentence).length <= wordsOf(title).length + REPEAT_WORDS));
}

/** The rows where the agent had `job` before its eyes, once it had settled. */
function about(rows: readonly EventRow[], job: JobSettled): EventRow[] {
  return rows.filter((row) => row.timestamp >= job.at - SEEN_SLACK_MS && row.payload.includes(job.job.id));
}

/** Was the turn opened by the return of `job`? A tool result is a `user` row too. */
function opened(rows: readonly EventRow[], job: JobSettled): boolean {
  return about(rows, job).some((row) => row.type === 'user' && !row.payload.includes('"tool_result"'));
}

export type CallNews = ReturnType<typeof createNews>;

export function createNews() {
  let waiting: JobSettled[] = [];
  /** Every job that settled during the call, said or not. */
  const settled = new Map<string, JobSettled>();
  const announced = new Map<string, JobSettled>();
  let muted = false;
  /** Said before what the agent adds on a job already announced, in the page's language. */
  let leadIn = '';

  return {
    /** Whether there is something new to say. */
    hear(job: JobSettled): boolean {
      settled.set(job.job.id, job);
      if (muted) return false;
      // Its last word is the only one worth saying.
      waiting = [...waiting.filter((one) => one.job.id !== job.job.id), job].slice(-MAX_WAITING);
      return true;
    },
    /** What to say now: told once, whoever asks again. */
    take(again: string): News[] {
      leadIn = again;
      const taken = waiting;
      waiting = [];
      for (const job of taken) announced.set(job.job.id, job);
      return taken.map(({ title, outcome, merged, summary }) =>
        ({ title: spokenTitle(title), outcome, merged, summary: spokenSummary(summary) }));
    },
    mute(): void {
      muted = true;
      waiting = [];
    },
    /** The call moved to another conversation: what the first one did is no longer its news. */
    clear(): void {
      waiting = [];
      settled.clear();
      announced.clear();
    },
    /**
     * The agent is about to say `text`, written over `rows`: the news it tells
     * are not said a second time.
     */
    answered(text: string, rows: readonly EventRow[]): void {
      const substantial = wordsOf(text).join('').length >= MIN_TOLD_LETTERS;
      waiting = waiting.filter((job) => {
        const told = (job.title !== null && names(text, job.title) && about(rows, job).length > 0) || (substantial && opened(rows, job));
        if (told) announced.set(job.job.id, job);
        return !told;
      });
    },
    /**
     * What is left to say of a text nobody asked for, when returns opened its
     * turn: nothing once the person wants no news, or when it only repeats what
     * the voice announced; otherwise the text, presented as more on it.
     */
    remainder(text: string, rows: readonly EventRow[]): string {
      const returns = [...settled.values()].filter((job) => opened(rows, job));
      if (returns.length === 0) return text;
      if (muted) return '';
      const known = returns.filter((job) => announced.has(job.job.id));
      if (known.length < returns.length || known.length === 0) return text;
      if (onlyRepeats(text, known.flatMap((job) => job.title ?? []))) return '';
      return leadIn ? `${leadIn} ${text}` : text;
    },
  };
}
