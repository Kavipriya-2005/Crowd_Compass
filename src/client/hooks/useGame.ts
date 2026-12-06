import { useCallback, useEffect, useState } from 'react';
import type { PinResponse, Round, TodayResponse } from '../../shared/api';

export type Reveal = Pick<PinResponse, 'bins' | 'median' | 'score' | 'value'>;

export const useGame = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [rounds, setRounds] = useState<Round[]>([]);
  const [pins, setPins] = useState<number[]>([]);
  const [scores, setScores] = useState<number[]>([]);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [busy, setBusy] = useState(false);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch('/api/today');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: TodayResponse = await res.json();
        setUsername(data.username);
        setRounds(data.rounds);
        setPins(data.pins);
        setScores(data.scores);
        setStreak(data.streak);
      } catch (err) {
        console.error(err);
        setError('Could not load today\'s game.');
      } finally {
        setLoading(false);
      }
    };
    void init();
  }, []);

  const submit = useCallback(
    async (value: number) => {
      if (busy) return;
      setBusy(true);
      try {
        const res = await fetch('/api/pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ round: pins.length, value }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: PinResponse = await res.json();
        setReveal({ bins: data.bins, median: data.median, score: data.score, value });
        setPins((p) => [...p, value]);
        setScores((s) => [...s, data.score]);
        setStreak(data.streak);
      } catch (err) {
        console.error(err);
        setError('Could not save your pin.');
      } finally {
        setBusy(false);
      }
    },
    [busy, pins.length]
  );

  const next = useCallback(() => setReveal(null), []);

  return { loading, error, username, streak, rounds, pins, scores, reveal, busy, submit, next };
};