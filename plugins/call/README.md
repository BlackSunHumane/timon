# Voice calls

Official Timon package: a spoken conversation with an agent, whichever voice
engine carries it.

It ships with Timon and can be removed like any plugin. An engine (the
`gpt-live` package is one) only listens and speaks; without this package it does
not run.

- `src/answer.ts`: the written answer of a turn, as a voice is to say it.
- `src/routes.ts`: the spoken turns written into a mission.

It is built on the system API (`ctx.timon`), which only packages signed by
Timon receive: do not start a plugin of yours from it, see `examples/`.

`npm run build` writes `lib/`, which is committed. `npm run typecheck` checks
the sources.
