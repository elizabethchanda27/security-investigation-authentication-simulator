import { readHistory } from "./history";
import { formatDuration } from "./format";
import { defenseMeta } from "./types";

export function History() {
  const runs = readHistory();

  return (
    <section className="panel">
      <header className="log-head">
        <h1>History</h1>
        <span>{runs.length} {runs.length === 1 ? "run" : "runs"}</span>
      </header>

      {runs.length === 0 ? (
        <p className="empty">
          No saved runs yet. Run a simulation in the Attack lab and it will
          appear here.
        </p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Defense</th>
                <th>Outcome</th>
                <th>Duration</th>
                <th>Guesses checked</th>
                <th>Lockouts</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id}>
                  <td>{new Date(run.createdAt).toLocaleString()}</td>
                  <td>{defenseMeta(run.settings.defense).name}</td>
                  <td>{run.success ? "Password found" : "Not found"}</td>
                  <td>{formatDuration(run.elapsedSeconds)}</td>
                  <td>{run.evaluatedGuesses}</td>
                  <td>{run.lockouts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}