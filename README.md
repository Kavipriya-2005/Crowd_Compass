# Crowd Compass

**A one-minute daily game for Reddit: pin where the crowd will land.**

Most daily games ask what you know. Crowd Compass asks what everyone else thinks. Each day you get five everyday spectrums ("Leftover pizza: best cold or best reheated?"), drop a pin on each, and score by how close you land to the crowd's median. Tomorrow's spectrums are written by the community.

Built with [Devvit Web](https://developers.reddit.com/) for Reddit's Daily Games hackathon.

- **Demo:** r/crowd_compass_dev (open the latest "Crowd Compass" post)
- **App listing:** https://developers.reddit.com/apps/crowd-compass (private, visible to the owner only)

<!-- Add screenshots here, e.g.
![Splash](docs/splash.png) ![Reveal](docs/reveal.png) ![End card](docs/end-card.png)
-->

## How to play

1. Open the daily post and tap **Play today**.
2. For each of the 5 spectrums, drag the slider to where you think **most people** will land, then tap **Lock it in**.
3. The crowd's histogram animates in, with a **Crowd** marker and a **You** marker. You score up to 100 per round for being close to the crowd's median, plus a short verdict ("So close", "Way off the map").
4. After round 5, the result card shows your score out of 500, a tile per round, an archetype stamp (**Hive Mind**, **Wanderer** or **Contrarian**) and your streak.
5. Add an optional take and **Share in comments** to post your result (no spoilers) under the game post.

One play per day. A new set of five appears at midnight UTC.

## Features

- **Daily loop in about a minute:** 5 rounds, instant crowd reveal, one clear end card.
- **Community-written content:** every day a "Submit tomorrow's spectrum" thread opens. Replies in the format `Topic | Left end | Right end` are parsed, de-duplicated and validated, and the most upvoted valid replies become the next day's rounds. Gaps are filled from a built-in pool.
- **Streaks and flair:** finishing on consecutive days builds a streak, and your user flair updates (for example `🔥 3 · Hive Mind`).
- **Spoiler-free sharing:** the shared comment contains only the score tiles, total, streak and archetype.
- **Cold-start friendly:** each round is seeded with a plausible starter distribution so the first players see a real histogram. Real votes take over as people play.
- **Accessible and responsive:** fits the post viewport with no scrolling, light and dark themes, visible focus states, labelled controls and reduced-motion support.

## Tech stack

- **Client:** React + TypeScript, Vite, hand-written CSS (`src/client/compass.css`)
- **Server:** Hono on Devvit Web
- **Storage:** Devvit Redis
- **Platform:** Devvit scheduler (daily job), Reddit API (posts, comments, flair)

## Project structure

```
devvit.json                 App config: entrypoints, scheduler, menu, permissions
src/
  client/
    splash.tsx              Inline post splash (title, date, streak, Play button)
    game.tsx                Expanded game: rounds, reveal, end card
    CompassMark.tsx         Animated compass logo
    compass.css             Visual identity and themes
    hooks/useGame.ts        Client state and API calls
  server/
    index.ts                Hono app and route mounting
    routes/api.ts           /today, /pin, /share, /subscribe
    routes/menu.ts          Moderator menu actions
    routes/scheduler.ts     Daily scheduler endpoint
    core/rounds.ts          Spectrum pool, parsing, seeding, median
    core/daily.ts           Daily job: build rounds, open thread, create post
    core/streak.ts          Streak logic
    core/post.ts            Dated post creation
  shared/api.ts             Shared types, archetypes and result strip
```

## How it works

**Scoring.** Each pin lands in one of 20 bins. The crowd median is computed from the round's histogram after your pin is added, and your score is `max(0, 100 - 10 × |your bin − median bin|)`.

**Daily job** (`0 0 * * *`, UTC):

1. Read yesterday's submission thread and parse the top replies into spectrums.
2. Fill any remaining slots from the built-in pool.
3. Open today's "Submit tomorrow's spectrum" thread.
4. Create today's game post.

The job is idempotent, so running it twice on the same day is safe.

**Redis keys**

| Key | Purpose |
| --- | --- |
| `rounds:{date}` | The day's 5 spectrums |
| `day:{date}:r{n}` | Histogram bins for round n |
| `user:{id}:{date}` | A player's pins and scores for the day |
| `user:{id}:streak` | Current streak and last finished day |
| `thread:{date}`, `post:{date}` | IDs of the day's thread and post |
| `shared:{id}:{date}:{postId}` | Prevents duplicate result comments |

## Getting started

Requires Node.js (v22+ recommended; v24 also works) and a Reddit account.

```bash
git clone <your-repo-url>
cd crowd-compass
npm install
npx devvit login
npm run dev          # playtest on your test subreddit (set in devvit.json → dev.subreddit)
```

Then, in your test subreddit, open the three-dot menu and choose **Run daily job now** to create the first game post and submission thread.

To deploy a private version to a subreddit:

```bash
npx devvit upload
npx devvit install <your_subreddit>
```

User flair needs to be enabled in the subreddit's flair settings.

## Notes and limitations

- Reddit enables "act as the user" permissions only after an app is published and approved. Until then, **Share in comments** retries as the app account if posting as the user is denied, and the **Subscribe** button opens the community page instead of subscribing directly.
- Only the app owner can open the app listing page for an unpublished app.
- The built-in pool holds 25 spectrums (5 days). Community submissions extend it.

## Roadmap

- More community-curated rounds per day and themed weeks
- A "most divisive spectrum of the week" leaderboard
- Per-subreddit leaderboards and archetype history

## Author

Built by Kavipriya for Reddit's Daily Games hackathon.

## License

Add a license of your choice (for example MIT) before publishing the repository.
