import * as z from '../../../orchestrator/node_modules/zod/mini/index.js';
import type { InboundEvent } from '../../../packages/messaging-kit/src/index.js';
import { id, timestamp, type Bot } from './api.js';

const file = z.object({
  id, name: z.string(), mimetype: z.optional(z.string()), size: z.int().check(z.minimum(0)),
});
const message = z.object({
  team_id: id, api_app_id: id,
  event: z.object({
    type: z.enum(['message', 'app_mention']), subtype: z.optional(z.enum(['file_share', 'thread_broadcast', 'me_message'])),
    user: id, bot_id: z.optional(z.never()), bot_profile: z.optional(z.never()),
    channel: id, ts: timestamp, thread_ts: z.optional(timestamp), parent_user_id: z.optional(id),
    text: z.optional(z.string()), files: z.optional(z.array(z.unknown())),
  }),
});
const click = z.object({
  type: z.literal('block_actions'), api_app_id: id, team: z.object({ id }), user: z.object({ id }),
  channel: z.object({ id }), message: z.object({ ts: timestamp, thread_ts: z.optional(timestamp) }),
  actions: z.array(z.object({ type: z.literal('button'), action_id: z.string(), value: z.string(), action_ts: timestamp })),
});

function target(channel: string, root: string, ts: string, user: string) {
  const direct = channel.startsWith('D');
  return {
    conversation: direct ? channel : `${channel}:${root}`,
    place: { id: channel, kind: direct ? 'direct' as const : 'group' as const },
    sender: { id: user, isBot: false }, reply: { channel, thread: root, ts },
  };
}

/** Both event subscriptions can describe the very same message, under different event ids. */
export class SlackEvents {
  readonly #threads = new Set<string>();
  constructor(private readonly bot: Bot) {}

  follow(channel: string, root: string): void {
    const key = `${channel}:${root}`;
    this.#threads.delete(key);
    this.#threads.add(key);
    if (this.#threads.size > 4096) this.#threads.delete(this.#threads.values().next().value!);
  }

  parse(type: string, payload: unknown): InboundEvent | undefined {
    if (type === 'interactive') {
      const parsed = click.safeParse(payload);
      if (!parsed.success) return;
      const { api_app_id, team, user, channel, message: source, actions } = parsed.data;
      const button = actions[0];
      if (!button || api_app_id !== this.bot.app || team.id !== this.bot.team || user.id === this.bot.user) return;
      return {
        ...target(channel.id, source.thread_ts ?? source.ts, source.ts, user.id),
        externalId: `click:${channel.id}:${user.id}:${button.action_ts}`, kind: 'action', addressed: true, text: '',
        action: { id: button.action_id, value: button.value }, at: Math.floor(Number(button.action_ts) * 1000),
      };
    }
    if (type !== 'events_api') return;
    const parsed = message.safeParse(payload);
    if (!parsed.success) return;
    const { api_app_id, team_id, event } = parsed.data;
    const { user, channel, ts, thread_ts, text = '' } = event;
    if (api_app_id !== this.bot.app || team_id !== this.bot.team || user === this.bot.user) return;
    const root = thread_ts ?? ts;
    const to = target(channel, root, ts, user);
    const mention = `<@${this.bot.user}>`;
    const addressed = to.place.kind === 'direct' || event.type === 'app_mention' || text.includes(mention)
      || Boolean(thread_ts && (event.parent_user_id === this.bot.user || this.#threads.has(to.conversation)));
    if (!addressed) return;
    if (to.place.kind === 'group') this.follow(channel, root);
    const files = event.files?.slice(0, 10).flatMap((raw) => {
      const checked = file.safeParse(raw);
      return checked.success ? [{ id: checked.data.id, name: checked.data.name, mime: checked.data.mimetype ?? 'application/octet-stream', size: checked.data.size }] : [];
    });
    return {
      ...to, externalId: `${channel}:${ts}`, kind: 'message', addressed,
      text: text.replaceAll(mention, '').trim().replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'),
      ...(files?.length ? { files } : {}), at: Math.floor(Number(ts) * 1000),
    };
  }
}
