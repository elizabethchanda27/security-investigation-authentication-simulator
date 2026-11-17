import type { Attempt, HoldReason, Settings, SimState } from "./types";

export interface PlanOptions {
  /** Minimum seconds between attacker submissions. Manual entry uses 0. */
  interval: number;
  /** When true, a locked account is waited out and the guess is then checked. */
  waitOutLock: boolean;
}

export interface PlannedGuess {
  state: SimState;
  attempt: Attempt;
  /** Seconds the interface should wait before revealing this response. */
  countdown: number;
}

export function initialState(): SimState {
  return {
    clock: 0,
    failures: 0,
    lockedUntil: 0,
    succeeded: false,
    attempts: [],
  };
}

/**
 * One login attempt against the selected defense.
 * Time is measured in simulation seconds from the start of the run.
 * The same function drives both the animated wordlist and single guesses,
 * so the lab and the comparison charts stay on one model.
 */
export function planGuess(
  state: SimState,
  password: string,
  correct: string,
  settings: Settings,
  options: PlanOptions,
): PlannedGuess {
  if (state.succeeded) {
    const last = state.attempts[state.attempts.length - 1];
    return { state, attempt: last, countdown: 0 };
  }

  if (
    settings.defense === "lockout" &&
    state.clock < state.lockedUntil &&
    !options.waitOutLock
  ) {
    const attempt = makeAttempt(state, password, {
      at: state.clock,
      holdSeconds: state.lockedUntil - state.clock,
      holdReason: "lockout",
      outcome: "locked",
      trippedLock: false,
      failuresAfter: state.failures,
      lockedUntilAfter: state.lockedUntil,
    });
    return {
      state: { ...state, attempts: [...state.attempts, attempt] },
      attempt,
      countdown: attempt.holdSeconds,
    };
  }

  let cursor = state.clock;
  let holdSeconds = 0;
  let holdReason: HoldReason = "none";

  if (settings.defense === "lockout" && cursor < state.lockedUntil) {
    const lockWait = state.lockedUntil - cursor;
    holdSeconds += lockWait;
    cursor += lockWait;
    holdReason = "lockout";
  }

  if (options.interval > 0) {
    holdSeconds += options.interval;
    cursor += options.interval;
    if (holdReason === "none") holdReason = "rate";
  }

  if (
    settings.defense === "backoff" &&
    state.failures >= settings.freeFailures
  ) {
    const steps = state.failures - settings.freeFailures;
    const delay =
      settings.baseDelay * Math.pow(settings.multiplier, steps);
    if (delay > options.interval) {
      holdSeconds += delay - options.interval;
      cursor += delay - options.interval;
      holdReason = "backoff";
    }
  }

  const outcome = password === correct ? "success" : "fail";
  let failures = state.failures;
  let lockedUntil = state.lockedUntil;
  let trippedLock = false;

  if (outcome === "fail") {
    failures += 1;
    if (settings.defense === "lockout" && failures >= settings.maxFailures) {
      lockedUntil = cursor + settings.lockoutSeconds;
      failures = 0;
      trippedLock = true;
    }
  } else {
    failures = 0;
  }

  const attempt = makeAttempt(state, password, {
    at: cursor,
    holdSeconds,
    holdReason,
    outcome,
    trippedLock,
    failuresAfter: failures,
    lockedUntilAfter: lockedUntil,
  });

  return {
    state: {
      clock: attempt.at,
      failures,
      lockedUntil,
      succeeded: outcome === "success",
      attempts: [...state.attempts, attempt],
    },
    attempt,
    countdown: round(holdSeconds),
  };
}

export function runWordlist(
  wordlist: string[],
  correct: string,
  settings: Settings,
  interval: number,
): SimState {
  let state = initialState();
  for (const password of wordlist) {
    if (state.succeeded) break;
    state = planGuess(state, password, correct, settings, {
      interval,
      waitOutLock: true,
    }).state;
  }
  return state;
}

/** Seconds a person waits if they mistype this many times, then enter the right password. */
export function delayAfterMistypes(settings: Settings, mistypes: number): number {
  const wrong = "__mistype__";
  const correct = "__correct__";
  const guesses = [...Array(Math.max(0, mistypes)).fill(wrong), correct];
  return runWordlist(guesses, correct, settings, 0).clock;
}

export interface RunMetrics {
  attempts: Attempt[];
  success: boolean;
  timeToPassword: number | null;
  guessesPerMinute: number | null;
  evaluatedGuesses: number;
  lockouts: number;
  elapsed: number;
  legitimateDelays: { mistypes: number; seconds: number }[];
}

export function metricsFromAttempts(
  attempts: Attempt[],
  elapsed: number,
  settings: Settings,
): RunMetrics {
  const evaluated = attempts.filter((attempt) => attempt.outcome !== "locked");
  const successAttempt = attempts.find((attempt) => attempt.outcome === "success");
  const minutes = elapsed / 60;
  return {
    attempts,
    success: Boolean(successAttempt),
    timeToPassword: successAttempt ? successAttempt.at : null,
    guessesPerMinute:
      minutes > 0.0001 ? evaluated.length / minutes : null,
    evaluatedGuesses: evaluated.length,
    lockouts: attempts.filter((attempt) => attempt.trippedLock).length,
    elapsed,
    legitimateDelays: [1, 2, 3, 5].map((mistypes) => ({
      mistypes,
      seconds: delayAfterMistypes(settings, mistypes),
    })),
  };
}

export function withDefense(settings: Settings, defense: Settings["defense"]): Settings {
  return { ...settings, defense };
}

function makeAttempt(
  state: SimState,
  password: string,
  fields: Omit<Attempt, "n" | "password">,
): Attempt {
  return {
    n: state.attempts.length + 1,
    password,
    at: round(fields.at),
    holdSeconds: round(fields.holdSeconds),
    holdReason: fields.holdReason,
    outcome: fields.outcome,
    trippedLock: fields.trippedLock,
    failuresAfter: fields.failuresAfter,
    lockedUntilAfter: round(fields.lockedUntilAfter),
  };
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}
