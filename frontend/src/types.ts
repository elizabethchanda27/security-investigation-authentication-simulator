export type DefenseId = "none" | "lockout" | "backoff";

export type HoldReason = "none" | "rate" | "backoff" | "lockout";

export type Outcome = "fail" | "success" | "locked";

export interface Settings {
  defense: DefenseId;
  attemptsPerMinute: number;
  targetRank: number;
  maxFailures: number;
  lockoutSeconds: number;
  freeFailures: number;
  baseDelay: number;
  multiplier: number;
  playbackSpeed: number;
}

export interface Attempt {
  n: number;
  password: string;
  /** Simulation time, in seconds, when the system answers. */
  at: number;
  holdSeconds: number;
  holdReason: HoldReason;
  outcome: Outcome;
  /** This failure used up the attempt budget and armed a lockout. */
  trippedLock: boolean;
  failuresAfter: number;
  lockedUntilAfter: number;
}

export interface SimState {
  clock: number;
  failures: number;
  lockedUntil: number;
  succeeded: boolean;
  attempts: Attempt[];
}

export interface DefenseMeta {
  id: DefenseId;
  name: string;
  short: string;
  summary: string;
}

export const DEFENSES: DefenseMeta[] = [
  {
    id: "none",
    name: "No defense",
    short: "Check every guess",
    summary:
      "The system answers every attempt. The only limit is how fast the attacker can submit guesses.",
  },
  {
    id: "lockout",
    name: "Limited attempts",
    short: "Lock, then reset",
    summary:
      "After a fixed number of failures the account locks. When the lock ends, the failure counter resets and guessing can continue.",
  },
  {
    id: "backoff",
    name: "Increasing timeouts",
    short: "Wait longer each time",
    summary:
      "The first few failures are answered immediately. After that, each new attempt is held longer before the system responds.",
  },
];

export const DEFAULT_SETTINGS: Settings = {
  defense: "lockout",
  attemptsPerMinute: 60,
  targetRank: 12,
  maxFailures: 5,
  lockoutSeconds: 30,
  freeFailures: 2,
  baseDelay: 1.5,
  multiplier: 1.35,
  playbackSpeed: 12,
};

export const ACCOUNT_USERNAME = "jordan.lee";

export const PLANTED_PASSWORD = "harbor-lamp";

export function defenseMeta(id: DefenseId): DefenseMeta {
  return DEFENSES.find((item) => item.id === id) ?? DEFENSES[0];
}

export function attackerInterval(attemptsPerMinute: number): number {
  return 60 / Math.max(1, attemptsPerMinute);
}
