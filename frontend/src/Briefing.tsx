import { DEFENSES } from "./types";

export function Briefing({ onOpenLab }: { onOpenLab: () => void }) {
  return (
    <div className="briefing">
      <p className="eyebrow">Build and evaluate a security artifact</p>
      <h1>What login defense best slows online password guessing without locking real people out?</h1>
      <p className="lede">
        This lab puts you in the attacker’s seat. You already know the username.
        You do not know the password. You work down a fixed list of guesses
        against one account, then compare how each defense changes the clock.
      </p>

      <div className="brief-grid">
        <article className="panel">
          <h2>Threat model</h2>
          <p>
            The attacker submits many passwords through the login form. They have
            the username, and nothing else: no mailbox, no notes, and no copy of
            the stored credential. The system has to refuse them and still let
            the real person in after a few honest mistakes.
          </p>
        </article>
        <article className="panel">
          <h2>What gets measured</h2>
          <ul className="measure-list">
            <li>
              <strong>Guesses per minute</strong>
              How many attempts the defense actually allows while the clock is running.
            </li>
            <li>
              <strong>Time to the planted password</strong>
              How long a list-based guessing run takes to hit a known test password.
            </li>
            <li>
              <strong>Delay for a real person</strong>
              Extra waiting if someone mistypes, then enters the right password.
            </li>
          </ul>
        </article>
      </div>

      <h2 className="section-title">Three defenses, same attack</h2>
      <div className="defense-cards">
        {DEFENSES.map((defense) => (
          <article key={defense.id} className="panel defense-card">
            <p className="eyebrow">{defense.short}</p>
            <h3>{defense.name}</h3>
            <p>{defense.summary}</p>
          </article>
        ))}
      </div>

      <div className="panel callout">
        <p>
          The attack lab plays the guessing run in the browser so the timing is
          visible. The comparison page puts all three defenses on the same
          wordlist. Those numbers come from the in-browser model for now. The
          Python backend is not connected yet; <code>src/api.ts</code> is the
          seam where that service will take over the runs.
        </p>
        <button type="button" className="primary" onClick={onOpenLab}>
          Enter the attack lab
        </button>
      </div>
    </div>
  );
}
