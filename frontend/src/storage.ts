// small comment used for testing deployment...
import type { Settings } from "./types";

export interface HistoryEntry {
  id: string;
  createdAt: string;
  settings: Settings;
  success: boolean;
  elapsedSeconds: number;
  evaluatedGuesses: number;
  lockouts: number;
  timeToPassword: number | null;
}

const KEY = "login-defense-lab:history:v1";

export function readHistory(): HistoryEntry[] {
  const saved = localStorage.getItem(KEY);
  return saved ? (JSON.parse(saved) as HistoryEntry[]) : [];
}

export function saveRun(entry: HistoryEntry): void {
  localStorage.setItem(KEY, JSON.stringify([entry, ...readHistory()]));
}