# GPT-Live voice

Official Timon package: the voice engine that runs on OpenAI GPT-Live.

It ships with Timon and can be removed like any plugin. It needs the `call`
package, which follows the agent's answers and hands them over through
`ctx.voice`, page frozen or not. The button of the composer, the microphone, the
sound and the Voice settings are still part of the chat: without the package
they are not shown.

- `src/routes.ts`: `/api/gpt-live/*`, status and playback reports.
- `src/codex/routes.ts`: `/api/gpt-live/codex/*`, the call as the chat page
  drives it today, on a registry made of the `call` package's sources.
- `src/codex/engine-routes.ts`: `/api/plugins/gpt-live/*`, the same session for
  a call the `call` package keeps.
- `src/codex/calls.ts`: the session, one `codex app-server` process held for its length, on
  the ChatGPT sign-in the caller's Codex missions use. Its private folder,
  under `voice-runs` in the Timon home, is removed with the call.

It is built on the system API (`ctx.timon`), which only packages signed by
Timon receive: do not start a plugin of yours from it, see `examples/`.

`npm run build` writes `lib/`, which is committed. `npm run typecheck` checks
the sources.
