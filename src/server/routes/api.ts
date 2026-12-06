import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import {
  BIN_COUNT,
  ROUNDS_PER_DAY,
  archetypeFor,
  stripFor,
  type PinRequest,
  type PinResponse,
  type ShareRequest,
  type TodayResponse,
} from '../../shared/api';
import { loadSpectrums, median, seedBins, todayKey } from '../core/rounds';
import { bumpStreak, liveStreak, type Streak } from '../core/streak';

type Saved = { pins: number[]; scores: number[] };

export const api = new Hono();

const uid = () => context.userId ?? 'anon';
const userKey = (date: string) => `user:${uid()}:${date}`;
const streakKey = () => `user:${uid()}:streak`;
const binsKey = (date: string, round: number) => `day:${date}:r${round}`;

const loadSaved = async (date: string): Promise<Saved> => {
  const raw = await redis.get(userKey(date));
  return raw ? (JSON.parse(raw) as Saved) : { pins: [], scores: [] };
};

const loadStreak = async (): Promise<Streak | null> => {
  const raw = await redis.get(streakKey());
  return raw ? (JSON.parse(raw) as Streak) : null;
};

const readBins = async (date: string, round: number): Promise<number[]> => {
  const raw = await redis.hGetAll(binsKey(date, round));
  if (Object.keys(raw).length === 0) {
    const specs = await loadSpectrums(date);
    const seed = seedBins(specs[round]!);
    await redis.hSet(
      binsKey(date, round),
      Object.fromEntries(seed.map((n, i) => [String(i), String(n)]))
    );
    return seed;
  }
  return Array.from({ length: BIN_COUNT }, (_, i) => Number(raw[String(i)] ?? 0));
};

const setFlair = async (streak: number, scores: number[]) => {
  try {
    const username = await reddit.getCurrentUsername();
    if (!username || !context.subredditName) return;
    await reddit.setUserFlair({
      subredditName: context.subredditName,
      username,
      text: `🔥 ${streak} · ${archetypeFor(scores)}`,
    });
  } catch (error) {
    console.error('flair failed', error);
  }
};

api.get('/today', async (c) => {
  const date = todayKey();
  const [username, saved, streak, specs] = await Promise.all([
    reddit.getCurrentUsername(),
    loadSaved(date),
    loadStreak(),
    loadSpectrums(date),
  ]);
  const body: TodayResponse = {
    type: 'today',
    date,
    username: username ?? 'anonymous',
    streak: liveStreak(streak, date),
    rounds: specs.map((s, i) => ({
      id: i,
      prompt: s.prompt,
      left: s.left,
      right: s.right,
    })),
    pins: saved.pins,
    scores: saved.scores,
  };
  return c.json(body);
});

api.post('/pin', async (c) => {
  const { round, value } = await c.req.json<PinRequest>();
  const date = todayKey();
  const saved = await loadSaved(date);

  const valid =
    Number.isInteger(round) &&
    Number.isInteger(value) &&
    value >= 0 &&
    value < BIN_COUNT &&
    round === saved.pins.length &&
    round < ROUNDS_PER_DAY;
  if (!valid) {
    return c.json({ status: 'error', message: 'invalid pin' }, 400);
  }

  await readBins(date, round);
  await redis.hIncrBy(binsKey(date, round), String(value), 1);
  const bins = await readBins(date, round);

  const med = median(bins);
  const score = Math.max(0, 100 - Math.abs(value - med) * 10);

  saved.pins.push(value);
  saved.scores.push(score);
  await redis.set(userKey(date), JSON.stringify(saved));

  const prev = await loadStreak();
  let streak = liveStreak(prev, date);
  if (saved.pins.length >= ROUNDS_PER_DAY) {
    const bumped = bumpStreak(prev, date);
    await redis.set(streakKey(), JSON.stringify(bumped));
    streak = bumped.count;
    await setFlair(streak, saved.scores);
  }

  const body: PinResponse = { type: 'pin', round, value, bins, median: med, score, streak };
  return c.json(body);
});

// Post the player's result (no spoilers) as a comment on this game post.
api.post('/share', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json({ status: 'error', message: 'postId missing' }, 400);
  }
  const date = todayKey();
  const saved = await loadSaved(date);
  if (saved.pins.length < ROUNDS_PER_DAY) {
    return c.json({ status: 'error', message: 'finish the game first' }, 400);
  }

  const flag = `shared:${uid()}:${date}:${postId}`;
  if (await redis.get(flag)) {
    return c.json({ status: 'error', message: 'already shared' }, 409);
  }

  const { take = '' } = await c.req.json<ShareRequest>().catch(() => ({}) as ShareRequest);
  const note = take.replace(/\s+/g, ' ').trim().slice(0, 140);
  const streak = liveStreak(await loadStreak(), date);
  const total = saved.scores.reduce((a, b) => a + b, 0);

  const parts = [
    `Crowd Compass ${date}`,
    `${stripFor(saved.scores)} ${total}/${ROUNDS_PER_DAY * 100} · 🔥 ${streak}-day streak · ${archetypeFor(saved.scores)}`,
  ];
  if (note) parts.push(note);

  const text = parts.join('\n\n');
  try {
    try {
      await reddit.submitComment({ id: postId, text, runAs: 'USER' });
    } catch (userError) {
      console.error('user comment failed, retrying as app', userError);
      await reddit.submitComment({ id: postId, text });
    }
    await redis.set(flag, '1');
    return c.json({ status: 'ok' });
  } catch (error) {
    console.error('share failed', error);
    return c.json({ status: 'error', message: 'could not post' }, 500);
  }
});

api.post('/subscribe', async (c) => {
  try {
    await reddit.subscribeToCurrentSubreddit();
    return c.json({ status: 'ok' });
  } catch (error) {
    console.error('subscribe failed', error);
    return c.json({ status: 'error', subreddit: context.subredditName ?? null }, 500);
  }
});