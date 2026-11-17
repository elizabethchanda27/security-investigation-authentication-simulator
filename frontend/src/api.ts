import { runWordlist } from "./sim";
import type { Settings, SimState } from "./types";
import { attackerInterval } from "./types";

export interface AttackRequest {
  wordlist: string[];
  password: string;
  settings: Settings;
}

/**
 * Browser stand-in for the Python service.
 * Swap this body for a fetch to the backend when that API exists.
 * The lab and the comparison view both call this so they share one contract.
 */
export async function runAttack(request: AttackRequest): Promise<SimState> {
  const interval = attackerInterval(request.settings.attemptsPerMinute);
  return runWordlist(
    request.wordlist,
    request.password,
    request.settings,
    interval,
  );
}
