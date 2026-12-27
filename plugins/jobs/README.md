# Jobs

Official, removable host package. Enable **Jobs** and attach **timon_jobs**
to an orchestrator to give it the read-only `job_status` tool. The package
starts no missions and adds no screen. It is off by default.

The public SDK (API 40) supplies the work and the caller's scope. No system
API, background worker, cache, database or extra grouping key is needed.
Removing the package unloads its router and withdraws its MCP server.

- `src/work.ts` follows visible parents, children, series, task chains and
  runners. Each lineage list has its own cursor. References are
  `mission:<id>` or `task:<id>`, including for the root of a job.
- `src/jobs.ts` combines this work with pending questions and approvals.
  A decision takes precedence over a blocker, then active work, a stop
  without a conclusion and completion. Only tasks count toward progress.
- `src/index.ts` serves authenticated `GET /jobs`, `GET /jobs/:id` and
  `POST /mcp` under `/api/plugins/jobs`. The plugin declares its own
  server through `mcp-servers:write`. It never attaches it to an agent.
  Neither route nor tool accepts an account id.

See [Following jobs](../../public-docs/docs/usage/jobs.md) for limits and examples.
The package generator bundles Zod Mini from the daemon's installed dependencies.

From the repository root, regenerate or check the committed host file with
`node scripts/build-package.mjs plugins/jobs` or the same command with
`--check`. Run `npm run typecheck` here. The integration tests in
`orchestrator/src/plugins/jobs.test.ts` load the distributed file.
