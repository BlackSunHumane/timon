---
title: Following jobs
---

A job follows one request across projects. For example, if an agent changes
a website and asks another agent to update its documentation, you can check
both pieces of work together. A request handled entirely by small delegated
missions also counts as a job.

## Ask your orchestrator

Enable the **Jobs** plugin and attach its **timon_jobs** MCP server to your
orchestrator. The plugin is off by default. It provides one read-only tool,
`job_status`. Checking progress reads existing work without waking the other
agents.

- Ask “What needs my attention?” to check the overview. The tool takes no
  arguments for this view.
- Ask about a particular request by giving a mission or task ID. For example,
  the tool accepts `{"id":"task:abc123"}`. Any visible part of the request
  can lead back to the job.

The overview shows up to 20 jobs. It looks first at open questions and
approvals, then queued and active tasks, recent missions, blocked tasks and
finished tasks. It samples 50 recent missions and up to 25 tasks per group.
Use an ID for work outside that selection.

## Read the result

Each job gives its title, projects, series, progress, last outcome, blockers
and actions waiting for you. The counts include each visible Kanban task
once, including reviews and merges. A job with no tasks has zero for both
counts. Use its state to see how it ended.

| State | Meaning |
| --- | --- |
| `waiting` | Someone needs to answer a question, choose a plan, make a decision, complete a step or approve work. |
| `blocked` | An agent or task reported a blocker. |
| `working` | Work is queued, active or waiting for another result. |
| `no_conclusion` | Work stopped without a conclusion, or no result is available and nothing appears active. |
| `done` | Work finished with no visible action or blocker left. |

The first matching state wins. Check `actions` and `blockers` for the items
involved. The tool leaves out conversation text and private mission reports.
For an open mission, the start time is the only timestamp available to order
its outcome, so the latest outcome can be approximate.

## Read from an integration

Use a signed-in account with access to Jobs, missions and Kanban. Your
projects and account permissions determine which parts count. A job outside
your access returns the same response as an unknown one.

- `GET /api/plugins/jobs/jobs` returns the overview in `jobs`.
- `GET /api/plugins/jobs/jobs/mission:abc123` returns one summary and its
  `parts`. You can also use a `task:` reference.
- The MCP server uses `POST /api/plugins/jobs/mcp` through Timon's relay.
  The tool returns summaries only.

Disabling Jobs removes the tool and routes. Your missions and tasks stay
where they are. When you enable Jobs again it reads them afresh.
