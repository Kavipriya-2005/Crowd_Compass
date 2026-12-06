export type Streak = { count: number; last: string };

const dayBefore = (date: string): string =>
  new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 10);

// Streak to show today: alive if the last finished day was today or yesterday.
export const liveStreak = (s: Streak | null, date: string): number =>
  s && (s.last === date || s.last === dayBefore(date)) ? s.count : 0;

// Call when the player finishes all rounds today.
export const bumpStreak = (s: Streak | null, date: string): Streak => {
  if (s?.last === date) return s;
  return { count: s && s.last === dayBefore(date) ? s.count + 1 : 1, last: date };
};