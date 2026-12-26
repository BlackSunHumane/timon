/**
 * One open connection: what arrives goes to Timon, what Timon does shows in the
 * chat. Who may talk to the agent is Timon's decision alone; this code never
 * makes it, it only avoids downloading the files of somebody Timon will refuse,
 * and saying more to them than Timon asks.
 */
import type {
  PluginConnectionAccess, PluginInboundAttachment, PluginJsonObject, PluginJsonValue, PluginLog, PluginReplyProgress, PluginReplyStatus,
  PluginTransportDelivery, PluginTransportPlaces, PluginTransportPost, PluginTransportPrompt, PluginTransportReply, PluginTransportSink,
} from '../../sdk/src/index.js';
import type { ChatText } from './chat-texts.js';
import type { Driver, InboundEvent, ReactionState, RemoteFile, Reply } from './driver.js';
import type { Prompts, PromptTurn } from './prompts.js';
import { messageKey, Voice } from './voice.js';

const MAX_FILES = 10;
const MAX_FILE_BYTES = 18 * 1024 * 1024;
/** The relay tells the person that Timon is offline after 60 seconds without an answer. */
const FILES_DEADLINE_MS = 45_000;
const TYPING_EVERY_MS = 4_500;
const REMEMBERED = 500;

/** `/new` is Timon's own. Some platforms keep `/` for themselves: `!` does the same. */
const STOP = /^\s*[/!]stop(?:@\w{1,64})?\s*$/i;
const NEW = /^\s*!new(?=\s|$)/i;

export type LiveOptions = {
  sink: PluginTransportSink;
  prompts: Prompts;
  text: ChatText;
  log: PluginLog;
  /** Aborts when the listener closes. */
  signal: AbortSignal;
  /** Reads who may talk, as the connection's owner. */
  access(): Promise<PluginConnectionAccess>;
  paceMs?: number;
};

/** What a hook shows of the turn it is about. */
type Turn = { waiting: number; told: boolean; typedAt: number };

export class Live {
  readonly #options: LiveOptions;
  readonly #turns = new Map<string, Turn>();
  /** Events already handled. Timon knows its messages; a button or a `/stop` would count twice. */
  readonly #handled = new Set<string>();
  readonly #handling = new Map<string, Promise<void>>();
  #voice: Voice | undefined;
  #open!: () => void;
  readonly #opened = new Promise<void>((resolve) => { this.#open = resolve; });

  constructor(options: LiveOptions) { this.#options = options; }

  async attach(driver: Driver): Promise<void> {
    const { prompts, text, sink, signal, paceMs, log } = this.#options;
    const voice = new Voice(driver, signal, paceMs);
    this.#voice = voice;
    prompts.attach({
      voice, text, answer: (id, choice, sender) => sink.answer(id, choice, sender),
      isOwner: async (id) => (await this.#options.access()).owner?.id === id,
    }).catch(() => { log.warn('an earlier question kept its buttons'); });
    this.#open();
      mayTalk: async (event) => mayTalk(await this.#options.access(), event),
  }

  /** Throws while the connection opens: Timon tries again. */
  get #speaking(): Voice {
    if (!this.#voice) throw new Error('The connection is still opening');
    return this.#voice;
  }

  // --- From the platform ------------------------------------------------------

  /** See `DriverSession.receive`. */
  receive(event: InboundEvent): Promise<void> {
    if (event.sender.isBot || (event.kind === 'message' && !event.addressed) || this.#handled.has(event.externalId)) return Promise.resolve();
    // Offered again while its files still download: one treatment, one answer to both.
    const known = this.#handling.get(event.externalId);
    if (known) return known;
    const handling = this.#handle(event).finally(() => { this.#handling.delete(event.externalId); });
    this.#handling.set(event.externalId, handling);
    return handling;
  }

  async #handle(event: InboundEvent): Promise<void> {
    // What cannot be answered yet waits: a driver may hear before it finished opening.
    await this.#opened;
    try { await (event.kind === 'action' ? this.#options.prompts.press(event) : this.#message(event)); }
    catch (error) {
      if (codeOf(error) !== 'invalid') throw error;
      // It would be refused again for ever.
      this.#options.log.warn('a message Timon cannot take was skipped');
    }
    this.#handled.add(event.externalId);
    for (const oldest of this.#handled) { if (this.#handled.size <= REMEMBERED) break; this.#handled.delete(oldest); }
  }

  async #message(event: InboundEvent): Promise<void> {
    const { sink, prompts, text } = this.#options;
    const here = { reply: event.reply, place: event.place.id };
    if (STOP.test(event.text)) {
      if (await sink.stop(event.conversation, event.sender.id)) return;
      if (mayTalk(await this.#options.access(), event)) { await this.#say(here, text('nothingToStop')); return; }
      // Somebody unknown: Timon hears about them, and answers once a day.
    }
    if (await prompts.typed(event)) return;
    const known = !event.files?.length || mayTalk(await this.#options.access(), event);
    const { attachments, skipped } = known ? await this.#download(event.files ?? []) : { attachments: [], skipped: [] };
    if (skipped.length) await this.#say(here, text('filesSkipped', { names: skipped.join(', ') }));
    const words = event.text.replace(NEW, '/new');
    if (known && !words.trim() && !attachments.length) return;
    const result = await sink.message({
      externalId: event.externalId, text: words.trim() || attachments.length ? words : '(file)', conversationKey: event.conversation,
      sender: { id: event.sender.id, ...(event.sender.name ? { name: event.sender.name } : {}) }, place: event.place,
      replyContext: { reply: event.reply, place: event.place.id, sender: event.sender.id, event: event.externalId },
      ...(attachments.length ? { attachments } : {}),
    });
    // From here on Timon holds the message: a notice that fails must not bring it back.
    if (result.status === 'claimed') await this.#say(here, text('claimed'));
    else if (result.status === 'refused' && result.notify) await this.#say(here, text('requested'));
    else if (result.status === 'accepted') await prompts.answeredInWords(event).catch(() => undefined);
  }

  async #say(to: { reply: Reply; place: string }, words: string): Promise<void> {
    await this.#speaking.say(to, words).catch(() => { this.#options.log.warn('a notice could not be sent'); });
  }

  async #download(files: readonly RemoteFile[]): Promise<{ attachments: PluginInboundAttachment[]; skipped: string[] }> {
    const { driver } = this.#speaking;
    const signal = AbortSignal.any([this.#options.signal, AbortSignal.timeout(FILES_DEADLINE_MS)]);
    const attachments: PluginInboundAttachment[] = [];
    const skipped: string[] = [];
    let left = MAX_FILE_BYTES;
    for (const file of files) {
      const data = attachments.length < MAX_FILES && file.size <= left && driver.getFile
        ? await driver.getFile(file, signal).catch(() => null)
        : null;
      // The announced size is the sender's word.
      if (!data || data.byteLength > left) { skipped.push(file.name); continue; }
      left -= data.byteLength;
      attachments.push({ name: file.name, mime: file.mime, data });
    }
    return { attachments, skipped };
  }

  // --- From Timon -------------------------------------------------------------

  /** One piece per step: Timon records it before it asks for the next. */
  async send(reply: PluginTransportReply): Promise<PluginTransportDelivery> {
    const pieces = this.#speaking.pieces(reply.text);
    const next = isCheckpoint(reply.checkpoint) ? reply.checkpoint.next : 0;
    const piece = pieces[next];
    if (piece === undefined) return { done: true, checkpoint: { next } };
    await this.#speaking.send(turnOf(reply.replyContext), piece, messageKey(reply.idempotencyKey, next));
    return { done: next + 1 >= pieces.length, checkpoint: { next: next + 1 } };
  }

  async accepted(context: PluginJsonValue): Promise<void> {
    const turn = turnOf(context);
    await Promise.all([this.#react(turn, 'seen'), this.#type(turn)]);
  }

  async progress({ replyContext, state }: PluginReplyProgress): Promise<void> {
    const { prompts, text } = this.#options;
    const turn = turnOf(replyContext);
    const seen = this.#turn(turn.key);
    if (state === 'working') {
      seen.waiting = 0;
      await Promise.all([this.#type(turn), prompts.working(turn.key)]);
      return;
    }
    // A question carried to this chat makes the agent wait too, and may still be on its way here.
    if (prompts.waiting(turn.key)) { seen.waiting = 0; return; }
    seen.waiting += 1;
    if (seen.waiting < 2 || seen.told) return;
    seen.told = true;
    await this.#say(turn, text('needsTimon'));
  }

  async finished(context: PluginJsonValue, status: PluginReplyStatus): Promise<void> {
    const turn = turnOf(context);
    this.#turns.delete(turn.key);
    await this.#options.prompts.finished(turn.key);
    if (this.#speaking.driver.react) await this.#react(turn, status);
    else if (status === 'failed') await this.#say(turn, this.#options.text('failed'));
  }

  ask(prompt: PluginTransportPrompt): Promise<void> { return this.#options.prompts.ask(prompt, turnOf(prompt.replyContext)); }

  async places(cursor?: string): Promise<PluginTransportPlaces> {
    return await this.#speaking.driver.places?.(cursor) ?? { places: [] };
  }

  async post({ placeId, text, idempotencyKey }: PluginTransportPost): Promise<{ messageId?: string }> {
    let id = '';
    for (const [index, piece] of this.#speaking.pieces(text).entries()) id = await this.#speaking.send({ post: placeId }, piece, messageKey(idempotencyKey, index));
    return id ? { messageId: id } : {};
  }

  async #react(turn: PromptTurn, state: ReactionState): Promise<void> { await this.#speaking.driver.react?.(turn.reply, state); }

  async #type(turn: PromptTurn): Promise<void> {
    const seen = this.#turn(turn.key);
    if (Date.now() - seen.typedAt < TYPING_EVERY_MS) return;
    seen.typedAt = Date.now();
    await this.#speaking.driver.typing?.(turn.reply);
  }

  #turn(key: string): Turn {
    const known = this.#turns.get(key);
    if (known) return known;
    const turn = { waiting: 0, told: false, typedAt: 0 };
    this.#turns.set(key, turn);
    for (const oldest of this.#turns.keys()) { if (this.#turns.size <= REMEMBERED) break; this.#turns.delete(oldest); }
    return turn;
  }
}

/** What `Live` wrote in `replyContext`, read back from disk. */
function turnOf(context: PluginJsonValue): PromptTurn {
  const { reply, place, sender, event } = (context ?? {}) as PluginJsonObject;
  if (typeof reply !== 'object' || reply === null || typeof place !== 'string' || typeof sender !== 'string' || typeof event !== 'string') throw new Error('The message to answer is unknown');
  return { reply: reply as Reply, place, author: sender, key: event };
}

const isCheckpoint = (value: PluginJsonValue): value is { next: number } =>
  typeof value === 'object' && value !== null && !Array.isArray(value) && Number.isSafeInteger(value.next) && Number(value.next) >= 0;

const codeOf = (error: unknown): unknown => (error instanceof Error && 'code' in error ? error.code : undefined);

/** Timon's own rule, read from what it says. Used to spare a stranger's files, never to let anybody in. */
export function mayTalk(access: PluginConnectionAccess, { sender, place }: Pick<InboundEvent, 'sender' | 'place'>): boolean {
  return access.owner?.id === sender.id
    || access.people.some((person) => person.id === sender.id && person.place.id === place.id)
    || (place.kind === 'group' && !access.refused.some((person) => person.id === sender.id && person.place.id === place.id)
      && access.places.some((open) => open.id === place.id && open.members === 'everyone'));
}
