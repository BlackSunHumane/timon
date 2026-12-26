'use client';

/** An earlier installation may still have a profile to recommend an agent view. */
import { useEffect, useSyncExternalStore } from 'react';

/** The daemon's list (`onboarding-profile-routes.ts`), mirrored: the app and the daemon are separate packages. */
export const ONBOARDING_PROFILES = ['developer', 'automation', 'beginner'] as const;
export type OnboardingProfile = typeof ONBOARDING_PROFILES[number];

export const ONBOARDING_PROFILE_PATH = '/api/ui/onboarding/profile';

export function isOnboardingProfile(value: unknown): value is OnboardingProfile {
  return typeof value === 'string' && (ONBOARDING_PROFILES as readonly string[]).includes(value);
}

/**
 * The agent creation view each profile opens on (mockup: a sheet for a
 * developer, an interview for automation, ready-made templates otherwise).
 * No profile yet → the templates, the simplest.
 */
export type AgentCreationView = 'sheet' | 'interview' | 'templates';

export function agentViewFor(profile: OnboardingProfile | null): AgentCreationView {
  if (profile === 'developer') return 'sheet';
  if (profile === 'automation') return 'interview';
  return 'templates';
}

export type OnboardingProfileStatus = 'idle' | 'loading' | 'ready' | 'error';
export type OnboardingProfileSnapshot = { status: OnboardingProfileStatus; profile: OnboardingProfile | null };

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;

const IDLE: OnboardingProfileSnapshot = Object.freeze({ status: 'idle', profile: null });

let snapshot: OnboardingProfileSnapshot = IDLE;
let inFlight: Promise<OnboardingProfile | null> | null = null;
// Bumped by every write: a read that started before a choice must not overwrite it when it lands.
let generation = 0;
const listeners = new Set<() => void>();

function publish(next: OnboardingProfileSnapshot): void {
  snapshot = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const read = (): OnboardingProfileSnapshot => snapshot;
const readOnServer = (): OnboardingProfileSnapshot => IDLE;

export class OnboardingProfileError extends Error {
  constructor(readonly status: number) {
    super(`onboarding profile request failed (${status})`);
  }
}

/** Reads the account's profile from the daemon; one request at a time, whoever asks. */
export function loadOnboardingProfile(fetcher: Fetcher = fetch): Promise<OnboardingProfile | null> {
  if (inFlight) return inFlight;
  const started = generation;
  publish({ status: 'loading', profile: snapshot.profile });
  const request: Promise<OnboardingProfile | null> = fetchProfile(fetcher, started)
    .finally(() => { if (inFlight === request) inFlight = null; });
  inFlight = request;
  return request;
}

async function fetchProfile(fetcher: Fetcher, started: number): Promise<OnboardingProfile | null> {
  try {
    const res = await fetcher(ONBOARDING_PROFILE_PATH, { cache: 'no-store' });
    if (!res.ok) throw new OnboardingProfileError(res.status);
    const body = (await res.json()) as { profile?: unknown };
    const profile = isOnboardingProfile(body.profile) ? body.profile : null;
    if (started !== generation) return snapshot.profile;
    publish({ status: 'ready', profile });
    return profile;
  } catch (error) {
    if (started === generation) publish({ status: 'error', profile: snapshot.profile });
    throw error;
  }
}

/** Forgets the document's answer; the next reader asks the daemon again. */
export function resetOnboardingProfile(): void {
  generation += 1;
  inFlight = null;
  publish(IDLE);
}

export type UseOnboardingProfile = OnboardingProfileSnapshot & {
  /** Asks the daemon again — after `status: 'error'`, the reader's "Retry". */
  reload: () => void;
};

const reload = (): void => { loadOnboardingProfile().catch(() => undefined); };

export function useOnboardingProfile(): UseOnboardingProfile {
  const current = useSyncExternalStore(subscribe, read, readOnServer);
  useEffect(() => {
    if (snapshot.status === 'idle' || snapshot.status === 'error') reload();
  }, []);
  return { ...current, reload };
}
