import type { PlaybackReport } from '../voice/call-device';

/** Writes the report in the daemon's log; `keepalive` outlives a closing page. */
export function sendPlaybackReport(report: PlaybackReport, fetcher: typeof fetch = fetch): void {
  void fetcher('/api/ui/gpt-live/diagnostics', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(report),
    keepalive: true,
  }).catch(() => { /* the line is in the console too */ });
}
