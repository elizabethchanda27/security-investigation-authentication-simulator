import { PLANTED_PASSWORD } from "./types";

/** Common guesses an online attacker would try before rarer passwords. */
const COMMON_PASSWORDS = [
  "123456",
  "password",
  "123456789",
  "12345678",
  "qwerty",
  "abc123",
  "football",
  "monkey",
  "letmein",
  "shadow",
  "master",
  "dragon",
  "111111",
  "baseball",
  "iloveyou",
  "trustno1",
  "sunshine",
  "princess",
  "welcome",
  "login",
  "admin",
  "starwars",
  "passw0rd",
  "hello",
  "freedom",
  "whatever",
  "qazwsx",
  "654321",
  "jordan",
];

export interface AttackList {
  list: string[];
  password: string;
  rank: number;
  maxRank: number;
}

export function buildAttackList(targetRank: number): AttackList {
  const password = PLANTED_PASSWORD;
  const cleaned = COMMON_PASSWORDS.filter((item) => item !== password);
  const maxRank = cleaned.length + 1;
  const rank = clamp(Math.round(targetRank), 1, maxRank);
  const list = [...cleaned];
  list.splice(rank - 1, 0, password);
  return { list, password, rank, maxRank };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
