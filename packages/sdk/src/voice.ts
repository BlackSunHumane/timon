/** Voice calls and speech synthesis (client API 40). */
import type { VoiceUtterance } from './contract/voice.js';
export type { VoiceUtterance, VoiceHostApi } from './contract/voice.js';

/** Same states as `DictationAvailability`. `reason` is plain text for the person. */
export type VoiceAvailability = { state: 'ready' | 'needs-setup' | 'unavailable'; reason?: string };

export type VoiceErrorCode =
  | 'unavailable' | 'needs-setup' | 'busy' | 'denied' | 'quota' | 'network' | 'crashed' | 'unsupported';

export type VoiceLanguages = {
  /** BCP 47 primary subtags; empty: any language. */
  readonly codes: readonly string[];
  readonly mode: 'auto' | 'forced' | 'required';
};

/** The microphone Timon opened. An engine never calls `getUserMedia`. */
export type VoiceMicrophone = {
  /** For a WebRTC engine. The tracks stay Timon's: muted or stopped here, silent everywhere. */
  readonly stream: MediaStream;
  /** 16 kHz mono Float32, about 100 ms per call. Returns the way out. */
  onPcm(listener: (pcm: Float32Array) => void): () => void;
};

/** Where an engine puts its sound. Timon plays it, so it can cut it. */
export type VoiceOutput = {
  /**
   * A remote WebRTC track. Returns the way out. `stats`, the peer's `getStats`:
   * with it Timon tells a link that delivers nothing from a device that plays nothing.
   */
  attach(stream: MediaStream, stats?: () => Promise<RTCStatsReport>): () => void;
  /** Queues mono PCM after what is already queued. */
  play(pcm: Float32Array, sampleRate: number): void;
  /** Drops what is queued and what is playing. */
  flush(): void;
  /** Resolves once everything queued was heard, or flushed. */
  drained(): Promise<void>;
};

export type VoiceEngineEvent =
  /** What the person said. The same `turnId` replaces the previous text until `final`. */
  | { type: 'heard'; turnId: string; text: string; final: boolean; startMs?: number; endMs?: number }
  /** What the voice said, as it was said. */
  | { type: 'spoken'; turnId: string; text: string; final: boolean; startMs?: number; endMs?: number }
  /**
   * The person asked for work. `text: null` when the service only says "now":
   * the call then sends the turns heard since the last request.
   */
  | { type: 'request'; requestId: string; text: string | null }
  | { type: 'person-speaking'; active: boolean }
  | { type: 'voice-speaking'; active: boolean }
  /** The person cut the voice. The engine already stopped feeding `output`. */
  | { type: 'interrupted' }
  /** The link is lost and the engine is restoring it by itself. */
  | { type: 'reconnecting' }
  | { type: 'connected' }
  | { type: 'error'; code: VoiceErrorCode; message: string; fatal: boolean }
  /** Last event. Never sent in answer to `stop()`. */
  | { type: 'ended'; reason: 'service' | 'limit' | 'idle' | 'error' };

export type VoiceStartOptions = {
  /** The call, as Timon's daemon knows it: what the engine's own routes are given. */
  readonly callId: string;
  readonly language: string | null;
  readonly microphone: VoiceMicrophone;
  readonly output: VoiceOutput;
  /** How a voice must behave in Timon: pass work on, never claim to have done it. */
  readonly brief: string;
  /** `null` unless the manifest declares `context: "history"`. */
  readonly context: null | {
    readonly history: readonly { role: 'user' | 'assistant'; text: string }[];
    readonly facts: { readonly agent: string; readonly backend?: string; readonly model?: string };
  };
  readonly signal: AbortSignal;
  onEvent(event: VoiceEngineEvent): void;
};

export type VoiceEngineSession = {
  /** Lasts as long as the reading, then says how it went: `said` to the end, cut by the person, or dropped by the end of the call. */
  say(utterance: VoiceUtterance): Promise<'said' | 'interrupted' | 'dropped'>;
  /** Silence now, listening goes on. */
  interrupt(): void;
  /** Hang up. Synchronous: closes the link before returning; no event follows. */
  stop(): void;
  /** The page left or came back to the screen. */
  setHidden?(hidden: boolean): void;
};

/** `voice.engine`, permission `voice:engine`: listens, handles turns, speaks. */
export type VoiceEngine = {
  readonly id: string;
  readonly label: string;
  readonly languages: VoiceLanguages;
  readonly capabilities: {
    /** The person can cut the voice by speaking. */
    readonly bargeIn: boolean;
    /** `answer` is read word for word; otherwise the service rephrases it. */
    readonly verbatim: boolean;
  };
  availability(): Promise<VoiceAvailability>;
  start(options: VoiceStartOptions): Promise<VoiceEngineSession>;
};

export type SpeechVoice = { readonly id: string; readonly label: string; readonly language: string | null };

export type SpeechStartOptions = {
  readonly callId: string;
  readonly voice: string | null;
  readonly language: string | null;
  readonly output: VoiceOutput;
  readonly signal: AbortSignal;
  onError(error: { code: VoiceErrorCode; message: string; fatal: boolean }): void;
};

export type SpeechSession = {
  /** One sentence or more, spoken in order. Resolves when heard. */
  speak(text: string): Promise<'done' | 'interrupted'>;
  interrupt(): void;
  stop(): void;
};

/** `speech.engine`, permission `speech:engine`: text in, sound out. */
export type SpeechEngine = {
  readonly id: string;
  readonly label: string;
  readonly languages: VoiceLanguages;
  availability(): Promise<VoiceAvailability>;
  voices(): Promise<readonly SpeechVoice[]>;
  start(options: SpeechStartOptions): Promise<SpeechSession>;
};

// Bubble: `call.bubble`, read with `useCallBubble()` from `@timon/ui`.

export type CallPhase = 'connecting' | 'live' | 'reconnecting' | 'ended';
export type CallActivity = 'listening' | 'hearing' | 'working' | 'speaking';
export type BubbleSize = 'mini' | 'normal' | 'large';

export type CallView = {
  readonly phase: CallPhase;
  /** Meaningful while `live`. `working`: a request is with the agent. */
  readonly activity: CallActivity;
  readonly muted: boolean;
  readonly startedAt: number | null;
  readonly interlocutor: { readonly agent: string; readonly label: string; readonly missionId: string | null };
  readonly engine: { readonly id: string; readonly label: string };
  /** The last turns, oldest first, at most 20. Plain text. */
  readonly turns: readonly { id: string; speaker: 'person' | 'voice'; text: string; open: boolean }[];
  readonly pendingRequests: number;
  /** Already translated. */
  readonly problem: { readonly code: VoiceErrorCode; readonly message: string } | null;
};

export type CallCommands = {
  hangUp(): void;
  setMuted(muted: boolean): void;
  interrupt(): void;
  /** Starts again after `ended`, same interlocutor. Needs a click. */
  restart(): void;
  openConversation(): void;
  requestSize(size: BubbleSize): void;
};

export type CallBubbleContext = {
  readonly call: CallView;
  readonly commands: CallCommands;
  readonly size: BubbleSize;
  /** In the chat page of the call's own conversation. */
  readonly docked: boolean;
  /** 0 to 1, read in an animation frame: never React state. */
  levels(): { readonly person: number; readonly voice: number };
};
