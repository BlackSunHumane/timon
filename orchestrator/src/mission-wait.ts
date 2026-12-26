import { db, dbApi, type MissionRow, type TaskStatus } from './db.js';
import { isHumanInput, isTurnInput, WAKE_SENDER } from './user-origin.js';
import { isChromeOrigin } from './chrome-extension/origin.js';
import { isPluginOwner } from './users/api-tokens.js';

type WaitSnapshot = {
  tasks: readonly { id: string; status: TaskStatus }[];
  children: readonly { id: string; reported: boolean; working: boolean; waiting: boolean }[];
  requests: readonly { id: string; answered: boolean }[];
  pendingReturns: readonly string[];
};

export type MissionWaitReason = { kind: 'task' | 'mission' | 'request' | 'return'; id: string };

/** A return queued while the pilot was busy still needs a turn. Otherwise
 *  the pilot can report twice, just before and just after reading it. */
export function missionWaitReasons(snapshot: WaitSnapshot): MissionWaitReason[] {
  const reasons: MissionWaitReason[] = [];
  for (const task of snapshot.tasks) {
    if (task.status === 'PENDING' || task.status === 'IN_PROGRESS') reasons.push({ kind: 'task', id: task.id });
  }
  for (const child of snapshot.children) {
    if (!child.reported && (child.working || child.waiting)) reasons.push({ kind: 'mission', id: child.id });
  }
  for (const request of snapshot.requests) {
    if (!request.answered) reasons.push({ kind: 'request', id: request.id });
  }
  for (const id of snapshot.pendingReturns) reasons.push({ kind: 'return', id });
  return reasons;
}

const inputs = db.prepare(`SELECT type, payload FROM events
  WHERE mission_id = ? AND id > ? AND id < ? AND type IN ('user', 'turn_interrupted') ORDER BY id`);

/** A retry continues the original input. Tool results and nested prompts
 *  can also appear as user events, even hundreds of times in a long turn. */
export function humanStartedTurn(missionId: string): boolean {
  const { after, before } = dbApi.turnInputBounds(missionId);
  for (const row of inputs.iterate(missionId, after, before) as Iterable<{ type: string; payload: string }>) {
    let payload: unknown;
    try { payload = JSON.parse(row.payload); } catch { continue; }
    // Older delegated launches passed the brief on the command line.
    // Their first persisted input may be the instruction after a steer.
    if (row.type === 'turn_interrupted') return false;
    if (!isTurnInput(payload) || payload.origin?.turn_retry !== undefined) continue;
    return isHumanInput(payload) || isChromeOrigin(payload.origin);
  }
  return false;
}

// Walk upwards from live tasks using the status and primary key indexes.
// Current pipelines copy the creator. Older follow-ups may only name their
// parent, verification root or dependency. UNION bounds malformed cycles.
const taskOwners = db.prepare(`
  WITH RECURSIVE lineage(id, status, ancestor) AS (
    SELECT id, status, id FROM tasks WHERE status IN ('PENDING', 'IN_PROGRESS')
    UNION
    SELECT l.id, l.status, COALESCE(t.parent_task_id, t.verification_root_id,
      CASE WHEN t.type IN ('review', 'merge', 'doc') AND json_valid(t.deps) THEN json_extract(t.deps, '$[0]') END)
    FROM lineage l JOIN tasks t ON t.id = l.ancestor
    WHERE t.creator_mission_id IS NULL
  )
  SELECT l.id, l.status FROM lineage l JOIN tasks t ON t.id = l.ancestor WHERE t.creator_mission_id = ?
`);

const requests = db.prepare(`
  SELECT q.id, EXISTS (
    SELECT 1 FROM agent_messages r WHERE r.in_reply_to = q.id AND r.kind = 'response'
      AND r.from_agent = q.to_agent AND r.to_agent = q.from_agent AND r.owner_user_id IS q.owner_user_id
  ) AS answered
  FROM agent_messages q WHERE q.from_mission = ? AND q.kind = 'request' AND q.status IN ('pending', 'picked')
    AND NOT EXISTS (SELECT 1 FROM agent_request_deliveries d WHERE d.request_id = q.id AND d.settled_at IS NOT NULL)
`);

const pendingReturns = db.prepare(`
  SELECT id FROM agent_messages WHERE to_mission = ? AND status = 'pending'
    AND id NOT LIKE 'workflow-report:%'
    AND ((kind = 'response' AND in_reply_to IS NOT NULL)
      OR (kind = 'notification' AND CASE WHEN json_valid(payload) THEN
        json_extract(payload, '$.kind') IN ('mission_complete', 'task_closed')
        OR (from_agent = ? AND json_extract(payload, '$.kind') = 'wake_recap') END))
`).pluck();

// A busy pilot can have hundreds of task missions with long briefs.
// Task status already accounts for them. Placement alone promises no return.
type Child = Pick<MissionRow, 'id' | 'status' | 'return_notified' | 'return_deferred' | 'owner_user_id'>;
const delegations = db.prepare(`
  SELECT id, status, return_notified, return_deferred, owner_user_id FROM missions
  WHERE parent_mission_id = ? AND parent_agent IS NOT NULL AND parent_agent <> agent_name
    AND task_id IS NULL AND workflow_node_id IS NULL
`);

/** Derive every wait from durable rows. A child may itself be waiting
 *  between turns, even after its idle process has been reaped. */
export function missionWaitingFor(missionId: string, seen = new Set<string>()): MissionWaitReason[] {
  if (seen.has(missionId)) return [];
  seen.add(missionId);
  const children = (delegations.all(missionId) as Child[])
    .filter((child) => !isPluginOwner(child.owner_user_id))
    .map((child) => {
      const reported = !!child.return_notified;
      const working = !reported && (child.status === 'queued' || (child.status === 'running'
        && (dbApi.missionTurnOpen(child.id) || dbApi.lastTurnAwaitsReplay(child.id))
        && !humanStartedTurn(child.id)));
      // The child's deferred report must reach this inbox before the parent
      // can report, whichever row the boot sweep visits first.
      const waiting = !reported && !working && (!!child.return_deferred || missionWaitingFor(child.id, seen).length > 0);
      return { id: child.id, reported, working, waiting };
    });
  return missionWaitReasons({
    tasks: taskOwners.all(missionId) as WaitSnapshot['tasks'],
    children,
    requests: (requests.all(missionId) as { id: string; answered: number }[])
      .map(({ id, answered }) => ({ id, answered: !!answered })),
    pendingReturns: pendingReturns.all(missionId, WAKE_SENDER) as string[],
  });
}
