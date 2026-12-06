import { redis } from '@devvit/web/server';
import { BIN_COUNT, ROUNDS_PER_DAY } from '../../shared/api';

export type Spectrum = {
  prompt: string;
  left: string;
  right: string;
  center: number; // where the starter crowd clusters (0-19)
  spread: number;
};

// Fallback pool. Add more to cover 14+ days (5 per day).
const POOL: Spectrum[] = [
  { prompt: 'Leftover pizza', left: 'Best cold', right: 'Best reheated', center: 6, spread: 4 },
  { prompt: 'Rainy days', left: 'Cozy', right: 'Gloomy', center: 5, spread: 4 },
  { prompt: 'Mondays', left: 'Fresh start', right: 'Dreaded', center: 15, spread: 3 },
  { prompt: 'Cereal', left: 'Breakfast', right: 'Dessert', center: 7, spread: 4 },
  { prompt: 'Silence in a room', left: 'Peaceful', right: 'Awkward', center: 6, spread: 4 },
  { prompt: 'Group chats', left: 'Connection', right: 'Noise', center: 11, spread: 4 },
  { prompt: 'Arriving early', left: 'Wise', right: 'Wasteful', center: 5, spread: 3 },
  { prompt: 'Spoilers', left: 'Ruin everything', right: 'Harmless', center: 13, spread: 4 },
  { prompt: 'Soup', left: 'A real meal', right: 'A starter', center: 9, spread: 5 },
  { prompt: 'Open-plan offices', left: 'Collaborative', right: 'Chaotic', center: 14, spread: 3 },
    { prompt: 'Elevator small talk', left: 'Friendly', right: 'Torture', center: 13, spread: 4 },
  { prompt: 'Sunday evenings', left: 'Relaxing', right: 'Dread', center: 13, spread: 4 },
  { prompt: 'Playing it by ear', left: 'Freedom', right: 'Chaos', center: 8, spread: 5 },
  { prompt: 'Leaving a party early', left: 'Smart', right: 'Rude', center: 5, spread: 4 },
  { prompt: 'The snooze button', left: 'Lifesaver', right: 'Self-sabotage', center: 11, spread: 5 },
  { prompt: 'Reading the last page first', left: 'Sensible', right: 'Heresy', center: 15, spread: 3 },
  { prompt: 'Crunchy peanut butter', left: 'Perfect', right: 'Wrong', center: 7, spread: 5 },
  { prompt: 'Rewatching a favorite show', left: 'Comfort', right: 'Wasted time', center: 4, spread: 3 },
  { prompt: 'Cold coffee', left: 'Tragedy', right: 'Fine', center: 6, spread: 5 },
  { prompt: 'Window seat', left: 'Best seat', right: 'Trapped', center: 5, spread: 4 },
  { prompt: 'Giving bad news', left: 'Text it', right: 'Call them', center: 12, spread: 4 },
  { prompt: 'Jigsaw puzzles', left: 'Relaxing', right: 'Stressful', center: 6, spread: 4 },
  { prompt: 'A new restaurant', left: 'Adventure', right: 'Risk', center: 6, spread: 4 },
  { prompt: 'Bookmarks', left: 'Organized', right: 'Digital graveyard', center: 14, spread: 4 },
  { prompt: 'Tuesdays', left: 'Underrated', right: 'Forgettable', center: 12, spread: 4 },
];

export const todayKey = (): string => new Date().toISOString().slice(0, 10);

export const prevDay = (date: string): string =>
  new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 10);

export const poolFor = (date: string): Spectrum[] => {
  const day = Math.floor(Date.parse(date) / 86_400_000);
  const start = (day * ROUNDS_PER_DAY) % POOL.length;
  return Array.from(
    { length: ROUNDS_PER_DAY },
    (_, i) => POOL[(start + i) % POOL.length]!
  );
};

// Today's rounds: community picks saved by the daily job, else the pool.
export const loadSpectrums = async (date: string): Promise<Spectrum[]> => {
  const raw = await redis.get(`rounds:${date}`);
  return raw ? (JSON.parse(raw) as Spectrum[]) : poolFor(date);
};

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

// Expects "Topic | Left end | Right end"
export const parseSubmission = (body: string): Spectrum | null => {
  const parts = body.split('|').map(clean);
  if (parts.length !== 3) return null;
  const [prompt, left, right] = parts as [string, string, string];
  const ok = (s: string, max: number) =>
    s.length >= 2 && s.length <= max && !/https?:|www\./i.test(s);
  if (!ok(prompt, 32) || !ok(left, 20) || !ok(right, 20)) return null;
  return { prompt, left, right, center: 9, spread: 6 };
};

export const seedBins = (s: Spectrum): number[] =>
  Array.from({ length: BIN_COUNT }, (_, i) =>
    Math.round(20 * Math.exp(-((i - s.center) ** 2) / (2 * s.spread ** 2)))
  );

export const median = (bins: number[]): number => {
  const total = bins.reduce((a, b) => a + b, 0);
  let run = 0;
  for (let i = 0; i < bins.length; i++) {
    run += bins[i] ?? 0;
    if (run >= total / 2) return i;
  }
  return Math.floor(bins.length / 2);
};