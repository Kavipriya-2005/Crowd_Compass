import './index.css';
import './compass.css';

import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import type { TodayResponse } from '../shared/api';
import { CompassMark } from './CompassMark';

const prettyDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

export const Splash = () => {
  const [today, setToday] = useState<TodayResponse | null>(null);

  useEffect(() => {
    fetch('/api/today')
      .then((r) => r.json())
      .then(setToday)
      .catch(console.error);
  }, []);

  const played = !!today && today.rounds.length > 0 && today.pins.length >= today.rounds.length;
  const meta = today
    ? `${prettyDate(today.date)}${today.streak > 0 ? ` · ${today.streak}-day streak` : ''}`
    : ' ';

  return (
    <main className="cc cc-splash">
      <CompassMark />
      <h1 className="cc-title">Crowd Compass</h1>
      <p className="cc-sub">Pin where the crowd will land.</p>
      <p className="cc-meta-line">{meta}</p>
      <button
        className="cc-btn cc-btn-lg"
        onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
      >
        {played ? 'See your result' : 'Play today'}
      </button>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);