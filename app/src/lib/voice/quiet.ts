/**
 * Whether a voice call is on, for whatever makes a sound. The state is a lock
 * of the browser, which every tab, window and worker of this origin reads, and
 * which the browser drops with the tab that holds it: a crash cannot leave
 * Timon silent, as a flag in the storage would.
 */

/** `public/sw.js` and nothing else outside this file reads it by name. */
export const CALL_QUIET_LOCK = 'timon.call.quiet';

/** Calls of this window, for a browser without locks: it still keeps quiet for itself. */
let here = 0;

const lockManager = (): LockManager | undefined =>
  typeof navigator === 'undefined' ? undefined : navigator.locks as LockManager | undefined;

/** From here a call is connecting. The returned function says it is over; calling it twice is harmless. */
export function beginCallQuiet(): () => void {
  let free = () => {};
  const over = new Promise<void>((resolve) => { free = resolve; });
  // Shared: a call that replaces another one begins before the first is over.
  void lockManager()?.request(CALL_QUIET_LOCK, { mode: 'shared' }, () => over).catch(() => { /* this window keeps its own count */ });
  here += 1;
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    here -= 1;
    free();
  };
}

/** A voice call is connecting or on, in any tab or window of this browser. Never rejects: in doubt, the sound plays. */
export async function callInProgress(): Promise<boolean> {
  if (here > 0) return true;
  try {
    const { held } = await lockManager()?.query() ?? {};
    return held?.some((lock) => lock.name === CALL_QUIET_LOCK) ?? false;
  } catch {
    return false;
  }
}
