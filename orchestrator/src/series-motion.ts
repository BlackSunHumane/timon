/**
 * Does the work around a closed Kanban task still move by itself?
 *
 * The wake loop holds a return that calls for no decision. It may only do so
 * while something else is bound to report later: once nothing moves, what is
 * held leaves. Which tasks count as unfinished is the rule of a delegated job
 * (`missionWaitReasons`). On top of it, an unfinished task that nothing will
 * start does not move: the series would otherwise keep its returns for ever
 * behind a blocked task or a person who does not answer.
 *
 * Everything is read from the database, so it survives a restart.
 */
import type { approvalStateOf } from './chain-approval.js';
import { dbApi, type TaskRow } from './db.js';
import type { chainStepOutcome, holdsForPerson } from './human-step.js';
import { missionWaitReasons } from './mission-wait.js';
import { nextStep } from './pipeline-evaluator.js';
import type { taskDepsGate } from './task-deps-gate.js';
import { isMirrorTask } from './task-mirror.js';
import { accountBlock } from './users/account-access.js';

// These gates load the dispatcher, which itself loads the wake loop.
type Gates = {
  approvalStateOf: typeof approvalStateOf;
  chainStepOutcome: typeof chainStepOutcome;
  holdsForPerson: typeof holdsForPerson;
  taskDepsGate: typeof taskDepsGate;
};

/** The work a task belongs to: its series, else its batch, else its own chain. */
export function workKeyOf(task: TaskRow): string {
  if (task.series_id) return `series:${task.series_id}`;
  if (task.group_id) return `group:${task.group_id}`;
  return `task:${rootIdOf(task)}`;
}

function tasksOfWork(task: TaskRow): TaskRow[] {
  if (task.series_id) return dbApi.listTasksBySeries(task.series_id);
  if (task.group_id) return dbApi.listTasksByGroup(task.group_id);
  return dbApi.listTaskLineage(task.id) ?? [];
}

function rootIdOf(task: TaskRow): string {
  return dbApi.chainDefinitionOf(task).rootId ?? task.id;
}

function depsOf(task: TaskRow): string[] {
  try {
    const deps: unknown = JSON.parse(task.deps);
    return Array.isArray(deps) ? deps.filter((d): d is string => typeof d === 'string') : [];
  } catch {
    return [];
  }
}

function unfinishedOf(tasks: readonly TaskRow[]): TaskRow[] {
  const ids = new Set(missionWaitReasons({ tasks, children: [], requests: [], pendingReturns: [] }).map((r) => r.id));
  return tasks.filter((t) => ids.has(t.id));
}

/** Will this unfinished task go on without anybody's help? A gate that refuses
 *  it for good, or a repair that never comes, blocks it: that reports too. */
function goesOnAlone(task: TaskRow, gates: Gates): boolean {
  if (isMirrorTask(task)) return false;
  if (task.status === 'IN_PROGRESS') return true;
  // A suspended account waits indefinitely. A disabled one reports a block.
  if (accountBlock(task.owner_user_id) === 'suspended') return false;
  if (gates.holdsForPerson(task) || dbApi.publicationApprovalOfTask(task.id)?.status === 'pending') return false;
  const gate = gates.taskDepsGate(task);
  return gate.ok || gate.blockedReason !== null || gate.awaitingRepairSince !== undefined;
}

export type WorkReader = {
  /** A task that waits for another one of the work moves only if that one does,
   *  so one task that goes on alone is enough, and none means a standstill. */
  stillMoves: (task: TaskRow) => boolean;
  /** Is what follows this finished chain already on the board, in the same
   *  series? A planned task names the code task it waits for, never the review
   *  or the merge that ends its chain. A doc proves nothing: it follows every chain. */
  nextIsPlanned: (task: TaskRow) => boolean;
  /** Did the chain of this DONE task stop short: its pipeline names a next step
   *  and nobody created it? Not for a doc, which needs a librarian, nor for
   *  code that has no branch or is already merged: no step follows it. */
  stoppedShort: (task: TaskRow) => boolean;
};

/** Reads each work once, for a batch of returns judged at one moment: a series
 *  can hold dozens of them. Nothing outlives the returned reader. */
export function workReader(gates: Gates): WorkReader {
  const works = new Map<string, TaskRow[]>();
  const moving = new Map<string, boolean>();
  const workOf = (task: TaskRow): TaskRow[] => {
    const key = workKeyOf(task);
    const tasks = works.get(key) ?? tasksOfWork(task);
    works.set(key, tasks);
    return tasks;
  };
  return {
    stillMoves(task) {
      const key = workKeyOf(task);
      const known = moving.get(key) ?? unfinishedOf(workOf(task)).some(t => goesOnAlone(t, gates));
      moving.set(key, known);
      return known;
    },
    nextIsPlanned(task) {
      if (!task.series_id) return false;
      const rootId = rootIdOf(task);
      return unfinishedOf(workOf(task)).some((t) => t.type !== 'doc'
        && depsOf(t).some((id) => id === rootId || id === task.id)
        && rootIdOf(t) !== rootId);
    },
    stoppedShort(task) {
      if (task.status !== 'DONE') return false;
      const { definition, rootId } = dbApi.chainDefinitionOf(task);
      const step = rootId ? dbApi.chainStepOf(task, definition, rootId) : undefined;
      if (!step) return false;
      if (step.kind === 'code' && (task.merged_commit_sha || (!task.branch_name && !task.worktree_path))) return false;
      const outcome = gates.chainStepOutcome(step.kind, task, step);
      if (outcome !== 'pass') return false;
      const next = nextStep(definition, { step, outcome, iteration: task.iteration, approval: gates.approvalStateOf(task) });
      if (next.kind !== 'spawned' || next.step.kind === 'doc') return false;
      return !workOf(task).some((t) => t.id !== task.id && t.type !== 'doc'
        && (t.parent_task_id === task.id || (depsOf(t).includes(task.id) && rootIdOf(t) === rootId)));
    },
  };
}
