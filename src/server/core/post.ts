import { reddit } from '@devvit/web/server';

const prettyDate = (): string =>
  new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: `Crowd Compass · ${prettyDate()} · 5 new spectrums`,
  });
};