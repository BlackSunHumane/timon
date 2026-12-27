# Voice calls

Official Timon package: a spoken conversation with an agent, whichever voice
engine carries it.

It ships with Timon and can be removed like any plugin. An engine (the
`gpt-live` package is one) only listens and speaks; without this package it does
not run, and the chat has no conversation button and no call settings.

Browser half, `src/client.tsx`:

- `client/control.ts`: what the chat drives, the engine chosen and one session.
- `client/session.ts`: a call from its opening to its end. It lives outside
  React, so a page that changes does not end it.
- `client/accounts.ts`: on which of an engine's accounts a call opens, and which
  one takes over if its limit is reached before the call is live.
- `client/requests.ts`: what is spoken to the agent, one request at a time, and
  its answer said once, by the daemon or by the page.
- `client/form-dialogue.ts`: a question form of the agent gone through aloud,
  one question at a time, ticked in the form the chat shows and sent after a
  spoken yes. `client/form-reader.ts` says what an answer means, or that it is
  not clear; the words it knows are the `hear` lists of `locales/`. A card that
  asks for a go-ahead is announced only.
- `client/transcript.ts`, `client/journal.ts`: the spoken turns, on screen then
  in the mission's history.
- `client/bubble.tsx`, `client/settings.tsx`: the call on screen (slot
  `call.bubble`, which another plugin may take) and its settings.

The microphone, the sound, the consent and the strip that shows the microphone
is open are Timon's own: neither this package nor an engine holds them.

Daemon half, `src/index.ts`:

- `src/calls.ts`: the calls in progress, one per person, and who says an answer.
- `src/answer.ts`: the written answer of a turn, as a voice is to say it.
- `src/routes.ts`: `/api/call/*`, and the spoken turns written into a mission.

A request spoken during a call is posted to the mission by the page, as any
message. The page then names it here, and the answer goes to the engine at the
end of the turn, even with the page frozen. When the engine's daemon half does
not say it, the page is told to.

If the send acknowledgement is lost, the page looks for a matching message
after the last event it saw before sending. It never resends on uncertainty.
Only the separate answer registration can be retried after a lost response,
with the same request ID. If the reply already went out as a note, the daemon
acknowledges it and the page stops waiting.

It is built on the system API (`ctx.timon`), which only packages signed by
Timon receive: do not start a plugin of yours from it, see `examples/`.

`npm run build` writes `lib/`, which is committed. `npm run typecheck` checks
the sources.
