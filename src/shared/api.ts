export const BIN_COUNT = 20;
export const ROUNDS_PER_DAY = 5;

export type Round = {
  id: number;
  prompt: string;
  left: string;
  right: string;
};

export type TodayResponse = {
  type: 'today';
  date: string;
  username: string;
  streak: number;
  rounds: Round[];
  pins: number[];
  scores: number[];
};

export type PinRequest = { round: number; value: number };

export type PinResponse = {
  type: 'pin';
  round: number;
  value: number;
  bins: number[];
  median: number;
  score: number;
  streak: number;
};

export type ShareRequest = { take?: string };

export const emojiFor = (s: number): string =>
  s >= 80 ? '🟩' : s >= 50 ? '🟨' : s >= 20 ? '🟧' : '🟥';

export const stripFor = (scores: number[]): string => scores.map(emojiFor).join('');

export const archetypeFor = (scores: number[]): string => {
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  return avg >= 75 ? 'Hive Mind' : avg <= 40 ? 'Contrarian' : 'Wanderer';
};