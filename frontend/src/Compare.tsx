import { useMemo } from "react";
import { BarChart, DEFENSE_COLOR, LineChart } from "./Charts";
import { SliderField } from "./controls";
import { formatDuration, formatRate } from "./format";
import { delayAfterMistypes, metricsFromAttempts, runWordlist, withDefense } from "./sim";
import {
  DEFENSES,
  attackerInterval,
  type DefenseId,
  type Settings,
} from "./types";
import { buildAttackList } from "./wordlist";

const MISTYPES = [0, 1, 2, 3, 4, 5, 6, 8];

export function Compare({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (settings: Settings) => void;
}) {
  const attack = useMemo(
    () => buildAttackList(settings.targetRank),
    [settings.targetRank],
  );

  const rows = useMemo(() => {
    const interval = attackerInterval(settings.attemptsPerMinute);
    return DEFENSES.map((meta) => {
      const tuned = withDefense(settings, meta.id);
      const state = runWordlist(attack.list, attack.password, tuned, interval);
      return {
        meta,
        state,
        metrics: metricsFromAttempts(state.attempts, state.clock, tuned),
        userCurve: MISTYPES.map((mistypes) => ({
          x: mistypes,
          y: delayAfterMistypes(tuned, mistypes),
        })),
      };
    });
  }, [attack, settings]);

  return (
    <div className="compare">
      <header className="compare-intro">
        <p className="eyebrow">Same list, three defenses</p>
        <h1>What the timings say</h1>
        <p className="finding">{describe(rows, attack.rank, settings.attemptsPerMinute)}</p>
      </header>

      <section className="panel control-strip">
        <SliderField
          label="Attack pace"
          min={15}
          max={180}
          step={15}
          value={settings.attemptsPerMinute}
          display={`${settings.attemptsPerMinute}/min`}
          onChange={(attemptsPerMinute) => onChange({ ...settings, attemptsPerMinute })}
        />
        <SliderField
          label="Planted rank"
          min={1}
          max={attack.maxRank}
          step={1}
          value={attack.rank}
          display={`Guess ${attack.rank}`}
          onChange={(targetRank) => onChange({ ...settings, targetRank })}
        />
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
          onChange={(lockoutSeconds) => onChange({ ...settings, lockoutSeconds })}
        />
        <SliderField
          label="Free failures"
          min={0}
          max={8}
          step={1}
          value={settings.freeFailures}
          display={`${settings.freeFailures}`}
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
          onChange={(multiplier) =>
            onChange({
              ...settings,
              multiplier: Math.round(multiplier * 100) / 100,
            })
          }
        />
      </section>

      <div className="stat-grid">
        {rows.map((row) => {
          const two = row.metrics.legitimateDelays.find((item) => item.mistypes === 2);
          return (
            <article key={row.meta.id} className="panel stat-card">
              <p className="eyebrow">
                <i className="dot" style={{ background: DEFENSE_COLOR[row.meta.id] }} />
                {row.meta.name}
              </p>
              <h2>{row.metrics.success ? formatDuration(row.metrics.timeToPassword) : "Stopped"}</h2>
              <p className="stat-sub">to the planted password</p>
              <dl className="mini">
                <div>
                  <dt>Guesses / min</dt>
                  <dd>{formatRate(row.metrics.guessesPerMinute)}</dd>
                </div>
                <div>
                  <dt>Two mistypes</dt>
                  <dd>{formatDuration(two?.seconds ?? null)}</dd>
                </div>
              </dl>
            </article>
          );
        })}
      </div>

      <section className="panel">
        <h2>Numbers</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Defense</th>
                <th>Time to password</th>
                <th>Guesses / min</th>
                <th>Lockouts</th>
                <th>1 mistype</th>
                <th>2 mistypes</th>
                <th>5 mistypes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.meta.id}>
                  <td>{row.meta.name}</td>
                  <td>{formatDuration(row.metrics.timeToPassword)}</td>
                  <td>{formatRate(row.metrics.guessesPerMinute)}</td>
                  <td>{row.meta.id === "lockout" ? row.metrics.lockouts : "—"}</td>
                  {([1, 2, 5] as const).map((mistypes) => (
                    <td key={mistypes}>
                      {formatDuration(delayOf(row.metrics.legitimateDelays, mistypes))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="chart-grid">
        <section className="panel">
          <h2>Time to the planted password</h2>
          <BarChart
            unit="seconds"
            rows={rows.map((row) => ({
              label: row.meta.name,
              value: row.metrics.timeToPassword ?? 0,
              color: DEFENSE_COLOR[row.meta.id],
              display: formatDuration(row.metrics.timeToPassword),
            }))}
          />
        </section>
        <section className="panel">
          <h2>Guesses permitted per minute</h2>
          <BarChart
            unit="guesses per minute"
            rows={rows.map((row) => ({
              label: row.meta.name,
              value: row.metrics.guessesPerMinute ?? 0,
              color: DEFENSE_COLOR[row.meta.id],
              display: formatRate(row.metrics.guessesPerMinute),
            }))}
          />
        </section>
        <section className="panel chart-wide">
          <h2>When each guess is answered</h2>
          <LineChart
            xLabel="Guess number"
            yLabel="Seconds"
            series={rows.map((row) => ({
              name: row.meta.name,
              color: DEFENSE_COLOR[row.meta.id],
              points: row.state.attempts
                .filter((attempt) => attempt.outcome !== "locked")
                .map((attempt) => ({ x: attempt.n, y: attempt.at })),
            }))}
          />
        </section>
        <section className="panel chart-wide">
          <h2>Wait added for a real person</h2>
          <LineChart
            xLabel="Mistypes before the right password"
            yLabel="Seconds of delay"
            series={rows.map((row) => ({
              name: row.meta.name,
              color: DEFENSE_COLOR[row.meta.id],
              points: row.userCurve,
            }))}
          />
        </section>
      </div>
    </div>
  );
}

function delayOf(
  delays: { mistypes: number; seconds: number }[],
  mistypes: number,
): number | null {
  return delays.find((item) => item.mistypes === mistypes)?.seconds ?? null;
}

function describe(
  rows: {
    meta: { id: DefenseId; name: string };
    metrics: {
      timeToPassword: number | null;
      guessesPerMinute: number | null;
      lockouts: number;
      legitimateDelays: { mistypes: number; seconds: number }[];
    };
  }[],
  rank: number,
  pace: number,
): string {
  const byId = (id: DefenseId) => rows.find((row) => row.meta.id === id);
  const none = byId("none");
  const lock = byId("lockout");
  const back = byId("backoff");
  if (!none || !lock || !back) return "";
  const lockUser = delayOf(lock.metrics.legitimateDelays, 2);
  const backUser = delayOf(back.metrics.legitimateDelays, 2);
  return `With the test password at guess ${rank} and an attacker submitting ${pace} times a minute, no defense answers in ${formatDuration(none.metrics.timeToPassword)} (${formatRate(none.metrics.guessesPerMinute)}). Limited attempts reaches it in ${formatDuration(lock.metrics.timeToPassword)} after ${lock.metrics.lockouts} lockout${lock.metrics.lockouts === 1 ? "" : "s"}, at ${formatRate(lock.metrics.guessesPerMinute)}. Increasing timeouts reaches it in ${formatDuration(back.metrics.timeToPassword)}, at ${formatRate(back.metrics.guessesPerMinute)}. Someone who mistypes twice, then gets it right, waits ${formatDuration(lockUser)} under limited attempts and ${formatDuration(backUser)} under increasing timeouts.`;
}
