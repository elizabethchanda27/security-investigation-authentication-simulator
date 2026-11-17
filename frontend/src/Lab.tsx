import { useEffect, useMemo, useRef, useState } from "react";
import { runAttack } from "./api";
import { DEFENSE_COLOR } from "./Charts";
import { DefensePicker, SliderField } from "./controls";
import { formatDuration, formatRate } from "./format";
import {
  delayAfterMistypes,
  initialState,
  metricsFromAttempts,
  planGuess,
} from "./sim";
import {
  ACCOUNT_USERNAME,
  attackerInterval,
  defenseMeta,
  type Attempt,
  type Settings,
  type SimState,
} from "./types";
import { buildAttackList } from "./wordlist";

interface Hold {
  until: number;
  total: number;
  next: SimState;
  password: string;
}

interface Playback {
  id: number;
  final: SimState;
}

export function Lab({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (settings: Settings) => void;
}) {
  const [sim, setSim] = useState<SimState>(initialState);
  const [typed, setTyped] = useState("");
  const [hold, setHold] = useState<Hold | null>(null);
  const [run, setRun] = useState<Playback | null>(null);
  const [visibleCount, setVisibleCount] = useState(0);
  const [playbackSim, setPlaybackSim] = useState(0);
  const [now, setNow] = useState(() => performance.now());
  const [showPlanted, setShowPlanted] = useState(false);
  const speedRef = useRef(settings.playbackSpeed);
  const playId = useRef(0);
  speedRef.current = settings.playbackSpeed;

  const structuralKey = [
    settings.defense,
    settings.attemptsPerMinute,
    settings.targetRank,
    settings.maxFailures,
    settings.lockoutSeconds,
    settings.freeFailures,
    settings.baseDelay,
    settings.multiplier,
  ].join("|");

  useEffect(() => {
    setSim(initialState());
    setHold(null);
    setRun(null);
    setVisibleCount(0);
    setPlaybackSim(0);
  }, [structuralKey]);

  useEffect(() => {
    if (!hold) return;
    const timer = window.setTimeout(() => {
      setSim(hold.next);
      setHold(null);
    }, Math.max(0, hold.until - performance.now()));
    return () => window.clearTimeout(timer);
  }, [hold]);

  useEffect(() => {
    if (!run) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setSim(run.final);
      setPlaybackSim(run.final.clock);
      setVisibleCount(run.final.attempts.length);
      setRun(null);
      return;
    }

    const clock = { wall: performance.now(), sim: 0 };
    let frame = 0;
    let lastPaint = 0;
    const tick = (stamp: number) => {
      const wallDelta = Math.min(0.05, (stamp - clock.wall) / 1000);
      clock.sim += wallDelta * speedRef.current;
      clock.wall = stamp;
      const doneAt = Math.max(run.final.clock, 0);
      const simNow = doneAt > 0 ? Math.min(clock.sim, doneAt) : clock.sim;
      const count = run.final.attempts.filter((attempt) => attempt.at <= simNow + 1e-9).length;
      const finished =
        run.final.attempts.length === 0 ||
        (count >= run.final.attempts.length && simNow >= doneAt - 1e-9);
      if (stamp - lastPaint > 70 || finished) {
        lastPaint = stamp;
        setPlaybackSim(simNow);
        setVisibleCount(count);
      }
      if (finished) {
        setSim(run.final);
        setPlaybackSim(run.final.clock);
        setVisibleCount(run.final.attempts.length);
        setRun(null);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [run]);

  useEffect(() => {
    if (!hold && !run) return;
    const timer = window.setInterval(() => setNow(performance.now()), 100);
    return () => window.clearInterval(timer);
  }, [hold, run]);

  const attack = useMemo(
    () => buildAttackList(settings.targetRank),
    [settings.targetRank],
  );
  const shown = run ? run.final.attempts.slice(0, visibleCount) : sim.attempts;
  const playing = Boolean(run);
  const interval = attackerInterval(settings.attemptsPerMinute);
  const meta = defenseMeta(settings.defense);

  const elapsed = elapsedSeconds({
    playing,
    playbackSim,
    sim,
    hold,
    now,
  });
  const metrics = metricsFromAttempts(shown, elapsed, settings);
  const used = shown.filter((attempt) => attempt.outcome !== "locked").length;
  const nextGuess = attack.list[used];
  const blocked = Boolean(hold) || playing || sim.succeeded;
  const userDelay = delayAfterMistypes(settings, 2);
  const pips =
    settings.defense === "lockout" ? failurePips(shown, settings.maxFailures) : null;

  function submit(password: string) {
    const guess = password.trim();
    if (!guess || blocked) return;
    const step = planGuess(sim, guess, attack.password, settings, {
      interval: 0,
      waitOutLock: true,
    });
    const total = (step.countdown / speedRef.current) * 1000;
    if (total > 40) {
      setHold({
        until: performance.now() + total,
        total,
        next: step.state,
        password: guess,
      });
      setTyped("");
      return;
    }
    setSim(step.state);
    setTyped("");
  }

  async function play() {
    if (playing || hold) return;
    const final = await runAttack({
      wordlist: attack.list,
      password: attack.password,
      settings,
    });
    setSim(initialState());
    setHold(null);
    setVisibleCount(0);
    setPlaybackSim(0);
    playId.current += 1;
    setRun({ id: playId.current, final });
  }

  function stop() {
    if (!run) return;
    const partial = run.final.attempts.slice(0, visibleCount);
    const last = partial[partial.length - 1];
    setSim({
      clock: Math.max(playbackSim, last?.at ?? 0),
      failures: last?.failuresAfter ?? 0,
      lockedUntil: last?.lockedUntilAfter ?? 0,
      succeeded: partial.some((attempt) => attempt.outcome === "success"),
      attempts: partial,
    });
    setRun(null);
  }

  function reset() {
    setSim(initialState());
    setHold(null);
    setRun(null);
    setVisibleCount(0);
    setPlaybackSim(0);
    setTyped("");
  }

  const holdLeft = hold ? Math.max(0, (hold.until - now) / 1000) : 0;
  const holdProgress = hold ? 1 - holdLeft / (hold.total / 1000) : 0;
  const upcoming = !sim.succeeded && !hold && !playing
    ? planGuess(sim, "\0", attack.password, settings, {
        interval: 0,
        waitOutLock: true,
      })
    : null;

  return (
    <div className="lab">
      <aside className="panel controls">
        <DefensePicker
          value={settings.defense}
          onChange={(defense) => onChange({ ...settings, defense })}
        />
        <p className="defense-copy">{meta.summary}</p>

        <SliderField
          label="Attack pace"
          min={15}
          max={180}
          step={15}
          value={settings.attemptsPerMinute}
          display={`${settings.attemptsPerMinute}/min`}
          hint={`One submission every ${formatDuration(interval)} when the defense allows it.`}
          onChange={(attemptsPerMinute) => onChange({ ...settings, attemptsPerMinute })}
        />
        <SliderField
          label="Planted password rank"
          min={1}
          max={attack.maxRank}
          step={1}
          value={attack.rank}
          display={`Guess ${attack.rank}`}
          hint="The test password is inserted at this spot in a fixed list of common guesses."
          onChange={(targetRank) => onChange({ ...settings, targetRank })}
        />

        {settings.defense === "lockout" ? (
          <>
            <SliderField
              label="Failures before lock"
              min={1}
              max={12}
              step={1}
              value={settings.maxFailures}
              display={`${settings.maxFailures}`}
              onChange={(maxFailures) => onChange({ ...settings, maxFailures })}
            />
            <SliderField
              label="Lock length"
              min={5}
              max={120}
              step={5}
              value={settings.lockoutSeconds}
              display={formatDuration(settings.lockoutSeconds)}
              hint="After the lock, the failure counter resets."
              onChange={(lockoutSeconds) => onChange({ ...settings, lockoutSeconds })}
            />
          </>
        ) : null}

        {settings.defense === "backoff" ? (
          <>
            <SliderField
              label="Free failures"
              min={0}
              max={8}
              step={1}
              value={settings.freeFailures}
              display={`${settings.freeFailures}`}
              hint="This many wrong passwords are answered with no extra wait."
              onChange={(freeFailures) => onChange({ ...settings, freeFailures })}
            />
            <SliderField
              label="First timeout"
              min={0.5}
              max={8}
              step={0.5}
              value={settings.baseDelay}
              display={formatDuration(settings.baseDelay)}
              onChange={(baseDelay) => onChange({ ...settings, baseDelay })}
            />
            <SliderField
              label="Timeout growth"
              min={1}
              max={2}
              step={0.05}
              value={settings.multiplier}
              display={`${settings.multiplier.toFixed(2)}×`}
              hint="Each later timeout is the previous one multiplied by this."
              onChange={(multiplier) =>
                onChange({
                  ...settings,
                  multiplier: Math.round(multiplier * 100) / 100,
                })
              }
            />
          </>
        ) : null}

        <SliderField
          label="Playback speed"
          min={4}
          max={60}
          step={4}
          value={settings.playbackSpeed}
          display={`${settings.playbackSpeed}×`}
          hint="Scales defense waits in the lab. The comparison page uses unscaled seconds."
          onChange={(playbackSpeed) => onChange({ ...settings, playbackSpeed })}
        />

        <div className="button-row">
          {playing ? (
            <button type="button" className="primary" onClick={stop}>
              Stop
            </button>
          ) : (
            <button type="button" className="primary" onClick={play} disabled={Boolean(hold)}>
              Play wordlist
            </button>
          )}
          <button type="button" className="ghost" onClick={reset}>
            Reset
          </button>
        </div>
      </aside>

      <section className="stage">
        <div className="login-card">
          <p className="eyebrow">Known username</p>
          <h2>{ACCOUNT_USERNAME}</h2>
          <div className="fine">
            <p>
              Stored credential is not available. The test password sits at list
              position {attack.rank}.
            </p>
            <button
              type="button"
              className="text-button"
              onClick={() => setShowPlanted((value) => !value)}
            >
              {showPlanted ? "Hide it" : "Reveal for the write-up"}
            </button>
            {showPlanted ? <code>{attack.password}</code> : null}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              submit(typed);
            }}
          >
            <label className="field" htmlFor="guess">
              Password guess
              <input
                id="guess"
                value={typed}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                disabled={blocked}
                placeholder={nextGuess ? `Next on the list: ${nextGuess}` : "List exhausted"}
                onChange={(event) => setTyped(event.target.value)}
              />
            </label>
            <div className="button-row">
              <button type="submit" className="dark" disabled={blocked || !typed.trim()}>
                Submit guess
              </button>
              <button
                type="button"
                className="dark ghost-dark"
                disabled={blocked || !nextGuess}
                onClick={() => nextGuess && submit(nextGuess)}
              >
                Submit next list guess
              </button>
            </div>
          </form>

          {pips ? (
            <div className="pips" aria-label={`${pips.filled} of ${settings.maxFailures} failures`}>
              {Array.from({ length: settings.maxFailures }, (_, index) => (
                <i key={index} className={index < pips.filled ? "filled" : ""} />
              ))}
              <span>{pips.locked ? "Locked" : `${pips.filled}/${settings.maxFailures} failures`}</span>
            </div>
          ) : null}

          <div
            className={`status-banner ${bannerKind({ sim, hold, playing, shown })}`}
            role="status"
            aria-live="polite"
          >
            <strong>{bannerTitle({ sim, hold, playing, shown, run, playbackSim })}</strong>
            <span>{bannerDetail({ sim, hold, playing, shown, upcoming, userDelay, holdLeft })}</span>
            {hold ? (
              <span className="progress" aria-hidden="true">
                <span style={{ width: `${Math.min(100, Math.max(0, holdProgress * 100))}%` }} />
              </span>
            ) : null}
            {playing && run && run.final.clock > 0 ? (
              <span className="progress" aria-hidden="true">
                <span style={{ width: `${Math.min(100, (playbackSim / run.final.clock) * 100)}%` }} />
              </span>
            ) : null}
          </div>
        </div>
      </section>

      <aside className="panel metrics">
        <h2>This run</h2>
        <dl>
          <div>
            <dt>Guesses permitted / min</dt>
            <dd>{formatRate(metrics.guessesPerMinute)}</dd>
          </div>
          <div>
            <dt>Time to planted password</dt>
            <dd>{metrics.success ? formatDuration(metrics.timeToPassword) : "Not reached"}</dd>
          </div>
          <div>
            <dt>Guesses checked</dt>
            <dd>
              {metrics.evaluatedGuesses}
              <small> / {attack.list.length}</small>
            </dd>
          </div>
          <div>
            <dt>Lockouts tripped</dt>
            <dd>{settings.defense === "lockout" ? metrics.lockouts : "—"}</dd>
          </div>
          <div>
            <dt>Real person, two mistypes</dt>
            <dd>{formatDuration(userDelay)}</dd>
          </div>
        </dl>
        <p className="hint">
          The person-delay figure ignores attacker pace. It is only the wait the
          defense adds before a correct password that follows two mistakes.
        </p>
        <span className="swatch" style={{ background: DEFENSE_COLOR[settings.defense] }} />
      </aside>

      <section className="panel log-panel">
        <header className="log-head">
          <h2>Attempt log</h2>
          <span>{shown.length === 0 ? "No guesses yet" : `${shown.length} recorded`}</span>
        </header>
        {shown.length === 0 && !hold ? (
          <p className="empty">
            Play the wordlist, or submit one password at a time. Holds from the
            defense show up here as extra time before the answer.
          </p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Answered</th>
                  <th>Guess</th>
                  <th>Result</th>
                  <th>Hold</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((attempt) => (
                  <tr key={attempt.n} className={attempt.outcome}>
                    <td>{attempt.n}</td>
                    <td>{formatDuration(attempt.at)}</td>
                    <td className="mono">{attempt.password}</td>
                    <td>{outcomeLabel(attempt)}</td>
                    <td>{holdLabel(attempt)}</td>
                  </tr>
                ))}
                {hold ? (
                  <tr className="inflight">
                    <td>{shown.length + 1}</td>
                    <td>…</td>
                    <td className="mono">{hold.password}</td>
                    <td>Holding</td>
                    <td>{formatDuration(holdLeft)} left</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function elapsedSeconds({
  playing,
  playbackSim,
  sim,
  hold,
  now,
}: {
  playing: boolean;
  playbackSim: number;
  sim: SimState;
  hold: Hold | null;
  now: number;
}): number {
  if (playing) return playbackSim;
  if (!hold) return Math.max(sim.clock, sim.attempts.at(-1)?.at ?? 0);
  const fraction = 1 - Math.max(0, hold.until - now) / hold.total;
  return sim.clock + (hold.next.clock - sim.clock) * Math.min(1, Math.max(0, fraction));
}

function failurePips(attempts: Attempt[], max: number): { filled: number; locked: boolean } {
  const last = attempts[attempts.length - 1];
  if (!last) return { filled: 0, locked: false };
  if (last.trippedLock) return { filled: max, locked: true };
  return { filled: Math.min(max, last.failuresAfter), locked: last.lockedUntilAfter > last.at };
}

function outcomeLabel(attempt: Attempt): string {
  if (attempt.outcome === "success") return "Access granted";
  if (attempt.outcome === "locked") return "Refused";
  return "Wrong";
}

function holdLabel(attempt: Attempt): string {
  if (attempt.holdReason === "backoff" || attempt.holdReason === "lockout") {
    return `Wait ${formatDuration(attempt.holdSeconds)}`;
  }
  if (attempt.trippedLock) return "Lock armed";
  return "—";
}

function bannerKind({
  sim,
  hold,
  playing,
  shown,
}: {
  sim: SimState;
  hold: Hold | null;
  playing: boolean;
  shown: Attempt[];
}): string {
  if (sim.succeeded && !playing) return "ok";
  if (hold || playing) return "wait";
  const last = shown[shown.length - 1];
  if (last?.trippedLock) return "bad";
  if (last?.outcome === "fail") return "bad";
  return "idle";
}

function bannerTitle({
  sim,
  hold,
  playing,
  shown,
  run,
  playbackSim,
}: {
  sim: SimState;
  hold: Hold | null;
  playing: boolean;
  shown: Attempt[];
  run: Playback | null;
  playbackSim: number;
}): string {
  if (sim.succeeded && !playing) return "Access granted";
  if (hold) return "Defense is holding this guess";
  if (playing && run) {
    const next = run.final.attempts[shown.length];
    if (!next) return "Finishing the run";
    const left = Math.max(0, next.at - playbackSim);
    if (next.holdReason === "lockout") return `Account locked · ${formatDuration(left)}`;
    if (next.holdReason === "backoff") return `Timeout · ${formatDuration(left)}`;
    return `Submitting · ${formatDuration(left)}`;
  }
  const last = shown[shown.length - 1];
  if (last?.trippedLock) return "Account locked";
  if (last?.outcome === "fail") return "Wrong password";
  return "Ready for a guess";
}

function bannerDetail({
  sim,
  hold,
  playing,
  shown,
  upcoming,
  userDelay,
  holdLeft,
}: {
  sim: SimState;
  hold: Hold | null;
  playing: boolean;
  shown: Attempt[];
  upcoming: { countdown: number; attempt: Attempt } | null;
  userDelay: number;
  holdLeft: number;
}): string {
  if (sim.succeeded && !playing) {
    return "The planted password was accepted. Reset or change a defense to run it again.";
  }
  if (hold) return `${formatDuration(holdLeft)} until the system answers.`;
  if (playing) return "The wordlist is running at the selected playback speed.";
  if (shown.length === 0) {
    return `A person who mistypes twice would wait ${formatDuration(userDelay)} under this defense.`;
  }
  if (upcoming && upcoming.countdown >= 0.05) {
    const reason = upcoming.attempt.holdReason === "lockout" ? "lockout" : "timeout";
    return `The next guess will be held ${formatDuration(upcoming.countdown)} by ${reason}.`;
  }
  return "The next guess will be answered without an extra defense wait.";
}
