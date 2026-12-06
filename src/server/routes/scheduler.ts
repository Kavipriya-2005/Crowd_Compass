import { Hono } from 'hono';
import type { TaskResponse } from '@devvit/web/server';
import { runDaily } from '../core/daily';

export const scheduler = new Hono();

scheduler.post('/daily', async (c) => {
  try {
    const result = await runDaily();
    console.log('daily job ok', result);
    return c.json<TaskResponse>({ status: 'ok' }, 200);
  } catch (error) {
    console.error('daily job failed', error);
    return c.json({ status: 'error' }, 500);
  }
});