import './index.css';
import './compass.css';

import { StrictMode, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { navigateTo } from '@devvit/web/client';
import { BIN_COUNT, archetypeFor } from '../shared/api';
import { CompassMark } from './CompassMark';
import { useGame } from './hooks/useGame';

const MID = Math.floor(BIN_COUNT / 2);

type Status = 'idle' | 'busy' | 'done' | 'error';

const tier = (s: number) => (s >= 80 ? 3 : s >= 50 ? 2 : s >= 20 ? 1 : 0);

const verdictFor = (d: number) =>
  d === 0 ? 'Dead on' : d <= 1 ? 'So close' : d <= 3 ? 'In the neighborhood' : 'Way off the map';

const Shell = ({ children }: { children: ReactNode }) => <main className="cc">{children}</main>;

const Dots = ({ total, filled, current }: { total: number; filled: number; current: number }) => (
  <div className="cc-progress" role="img" aria-label={`Round ${current + 1} of ${total}`}>
    {Array.from({ length: total }, (_, i) => (
      <span
        key={i}
        className={`cc-dot${i < filled ? ' done' : i === current ? ' now' : ''}`}
      />
    ))}
  </div>
);

const Chart = ({ bins, value, median }: { bins: number[]; value: number; median: number }) => {
  const max = Math.max(...bins, 1);
  const pos = (i: number) => `${((i + 0.5) / bins.length) * 100}%`;
  return (
    <div className="cc-chart">
      <div
        className="cc-hist"
        role="img"
        aria-label={`Crowd median at position ${median + 1} of ${bins.length}. Your pin at ${value + 1}.`}
      >
        {bins.map((n, i) => (
          <div
            key={i}
            className={`cc-bar${i === median ? ' med' : ''}`}
            style={{ height: `${Math.max(4, (n / max) * 100)}%`, '--i': i } as CSSProperties}
          />
        ))}
      </div>
      <div className="cc-axis" aria-hidden="true">
        <span className="cc-mark crowd" style={{ left: pos(median) }}>Crowd</span>
        <span className="cc-mark you" style={{ left: pos(value) }}>You</span>
      </div>
    </div>
  );
};

const EndCard = ({ scores, streak }: { scores: number[]; streak: number }) => {
  const [take, setTake] = useState('');
  const [share, setShare] = useState<Status>('idle');
  const [sub, setSub] = useState<Status>('idle');
  const total = scores.reduce((a, b) => a + b, 0);

  const doShare = async () => {
    setShare('busy');
    try {
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ take }),
      });
      setShare(res.ok || res.status === 409 ? 'done' : 'error');
    } catch {
      setShare('error');
    }
  };

  const doSubscribe = async () => {
    setSub('busy');
    try {
      const res = await fetch('/api/subscribe', { method: 'POST' });
      if (res.ok) {
        setSub('done');
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { subreddit?: string | null };
      if (data.subreddit) navigateTo(`https://www.reddit.com/r/${data.subreddit}`);
      setSub('error');
    } catch {
      setSub('error');
    }
  };

  const shareLabel =
    share === 'busy'
      ? 'Posting…'
      : share === 'done'
        ? 'Shared ✓'
        : share === 'error'
          ? 'Could not post, try again'
          : 'Share in comments';

  return (
    <Shell>
      <h1 className="cc-title">Crowd Compass</h1>
      <div className="cc-tiles" role="img" aria-label={`Round scores: ${scores.join(', ')}`}>
        {scores.map((s, i) => (
          <span key={i} className={`cc-tile s${tier(s)}`}>{s}</span>
        ))}
      </div>
      <p className="cc-total">{total}<span> / {scores.length * 100}</span></p>
      <div className="cc-meta">
        <span className="cc-stamp">{archetypeFor(scores)}</span>
        <span className="cc-streak">Streak: {streak} {streak === 1 ? 'day' : 'days'}</span>
      </div>
      <input
        type="text"
        className="cc-input"
        maxLength={140}
        value={take}
        onChange={(e) => setTake(e.target.value)}
        disabled={share === 'done'}
        placeholder="Add your take (optional)"
        aria-label="Add your take"
      />
      <button
        className="cc-btn"
        disabled={share === 'busy' || share === 'done'}
        onClick={() => void doShare()}
      >
        {shareLabel}
      </button>
      <button
        className="cc-link"
        disabled={sub === 'busy' || sub === 'done'}
        onClick={() => void doSubscribe()}
      >
        {sub === 'done'
          ? 'Subscribed ✓'
          : sub === 'error'
            ? 'Join from the community page'
            : 'Subscribe for tomorrow’s game'}
      </button>
      <p className="cc-foot">New spectrums every day.</p>
    </Shell>
  );
};

export const App = () => {
  const g = useGame();
  const [value, setValue] = useState(MID);

  if (g.loading) return <Shell><CompassMark /><p className="cc-hint">Loading…</p></Shell>;
  if (g.error) return <Shell><p className="cc-hint">{g.error}</p></Shell>;

  const finished = !g.reveal && g.rounds.length > 0 && g.pins.length >= g.rounds.length;
  if (finished) return <EndCard scores={g.scores} streak={g.streak} />;

  const idx = g.reveal ? g.pins.length - 1 : g.pins.length;
  const round = g.rounds[idx];
  if (!round) return <Shell><p className="cc-hint">Nothing to play today.</p></Shell>;

  return (
    <Shell>
      <Dots total={g.rounds.length} filled={g.pins.length} current={idx} />
      <h1 className="cc-prompt">{round.prompt}</h1>

      <div className="cc-stage">
        {g.reveal ? (
          <Chart bins={g.reveal.bins} value={g.reveal.value} median={g.reveal.median} />
        ) : (
          <p className="cc-hint">Drag to where you think most people will land.</p>
        )}
      </div>

      <div>
        <input
          type="range"
          className="cc-range"
          min={0}
          max={BIN_COUNT - 1}
          value={g.reveal ? g.reveal.value : value}
          disabled={!!g.reveal}
          onChange={(e) => setValue(Number(e.target.value))}
          aria-label={`${round.left} to ${round.right}`}
        />
        <div className="cc-ticks" aria-hidden="true" />
        <div className="cc-poles">
          <span className="cc-pole l">{round.left}</span>
          <span className="cc-pole r">{round.right}</span>
        </div>
      </div>

      <div className="cc-result" aria-live="polite">
        {g.reveal && (
          <>
            <span className="cc-score">+{g.reveal.score}</span>
            <span className="cc-verdict">
              {verdictFor(Math.abs(g.reveal.value - g.reveal.median))}
            </span>
          </>
        )}
      </div>

      {g.reveal ? (
        <button
          className="cc-btn"
          onClick={() => {
            g.next();
            setValue(MID);
          }}
        >
          {g.pins.length >= g.rounds.length ? 'See results' : 'Next'}
        </button>
      ) : (
        <button className="cc-btn" disabled={g.busy} onClick={() => void g.submit(value)}>
          Lock it in
        </button>
      )}
    </Shell>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);