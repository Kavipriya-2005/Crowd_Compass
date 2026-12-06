import { context, reddit, redis } from '@devvit/web/server';
import { ROUNDS_PER_DAY } from '../../shared/api';
import { createPost } from './post';
import { parseSubmission, poolFor, prevDay, todayKey, type Spectrum } from './rounds';

const harvest = async (threadId: string): Promise<Spectrum[]> => {
  const comments = await reddit
    .getComments({ postId: threadId as `t3_${string}`, sort: 'top', limit: 50, pageSize: 50 })
    .all();
  comments.sort((a, b) => b.score - a.score);

  const seen = new Set<string>();
  const out: Spectrum[] = [];
  for (const cm of comments) {
    const s = parseSubmission(cm.body);
    if (!s) continue;
    const key = s.prompt.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= ROUNDS_PER_DAY) break;
  }
  return out;
};

const THREAD_TEXT =
  'Reply with ONE spectrum in exactly this format:\n\n' +
  'Topic | Left end | Right end\n\n' +
  'Example: Rainy days | Cozy | Gloomy\n\n' +
  'The 5 most upvoted valid replies become tomorrow\'s game.';

// Idempotent: safe to run twice on the same day.
export const runDaily = async (opts: { fromToday?: boolean } = {}) => {
  const date = todayKey();
  const roundsKey = `rounds:${date}`;

  if (opts.fromToday || !(await redis.get(roundsKey))) {
    const source = opts.fromToday ? date : prevDay(date);
    const sourceThread = await redis.get(`thread:${source}`);
    const picked = sourceThread ? await harvest(sourceThread) : [];
    const fill = poolFor(date).filter(
      (p) => !picked.some((x) => x.prompt.toLowerCase() === p.prompt.toLowerCase())
    );
    const rounds = [...picked, ...fill].slice(0, ROUNDS_PER_DAY);
    await redis.set(roundsKey, JSON.stringify(rounds));
    await redis.del(...Array.from({ length: ROUNDS_PER_DAY }, (_, i) => `day:${date}:r${i}`));
  }

  let threadId = await redis.get(`thread:${date}`);
  if (!threadId) {
    const thread = await reddit.submitPost({
      subredditName: context.subredditName,
      title: `Submit tomorrow's Crowd Compass spectrum (${date})`,
      text: THREAD_TEXT,
    });
    threadId = thread.id;
    await redis.set(`thread:${date}`, threadId);
  }

  let postId = await redis.get(`post:${date}`);
  if (!postId) {
    const post = await createPost();
    postId = post.id;
    await redis.set(`post:${date}`, postId);
  }

  return { date, threadId, postId };
};