import { useEffect, useState } from 'react';
import type { SessionSummary } from '../../domain/metrics/summary';
import { THRESHOLD_TEST, THRESHOLD_TEST_LAYOUT } from '../../domain/workout/library';
import {
  type ThresholdEstimate,
  type ZoneSuggestion,
  bestSustainedHr,
  effortHint,
  testThreshold,
  zoneSuggestion,
} from '../../domain/zones/suggest';
import type { HrZone } from '../../domain/zones/zones';
import { storage } from '../../storage/repositories';
import { useHistoryStore } from '../../store/historyStore';

const DAY_MS = 86_400_000;
/** A test counts for 90 days; the history looks back 60 days, at most 10 sessions. */
const TEST_DAYS = 90;
const HISTORY_DAYS = 60;
const HISTORY_SESSIONS = 10;

/** Only heart rate measured by a real strap counts: never blocks, never simulated readings. */
const measured = (s: SessionSummary) => !!s.hrMeasured && !s.hrMeasured.simulated;

/** Identifies a suggestion, so one already applied or dismissed is not shown again. */
export function suggestionKey(s: ZoneSuggestion): string {
  return s.kind === 'effort'
    ? `effort:${s.hint.hard}/${s.hint.rated}`
    : `${s.kind}:${s.dateMs}:${s.thresholdPer10s.toFixed(2)}`;
}

/**
 * The zone suggestion for Ajustes → Zonas (phase 15b, T20), worked out from
 * the history and the recordings each time; null while loading or when there
 * is nothing to say. Never changes the zones: the card asks.
 */
export function useZoneSuggestion(zones: readonly HrZone[]): ZoneSuggestion | null {
  const sessions = useHistoryStore((s) => s.sessions);
  const [result, setResult] = useState<ZoneSuggestion | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const now = Date.now();
      const real = sessions.filter(measured).sort((a, b) => b.dateMs - a.dateMs);
      const lastTest = real.find(
        (s) => s.workoutName === THRESHOLD_TEST.name && s.dateMs >= now - TEST_DAYS * DAY_MS,
      );
      let test: { estimate: ThresholdEstimate; dateMs: number } | null = null;
      if (lastTest) {
        const rec = await storage.getRecording(lastTest.id);
        const estimate = rec
          ? testThreshold(rec.samples, lastTest.durationSec, THRESHOLD_TEST_LAYOUT)
          : null;
        if (estimate) test = { estimate, dateMs: lastTest.dateMs };
      }
      let bestRecent: { estimate: ThresholdEstimate; dateMs: number } | null = null;
      if (!test) {
        const recent = real
          .filter((s) => s.dateMs >= now - HISTORY_DAYS * DAY_MS)
          .slice(0, HISTORY_SESSIONS);
        for (const s of recent) {
          const rec = await storage.getRecording(s.id);
          const estimate = rec ? bestSustainedHr(rec.samples) : null;
          if (estimate && (!bestRecent || estimate.bpm > bestRecent.estimate.bpm)) {
            bestRecent = { estimate, dateMs: s.dateMs };
          }
        }
      }
      const hint = effortHint(
        sessions.map((s) => ({
          dateMs: s.dateMs,
          ...(s.rpe !== undefined ? { rpe: s.rpe } : {}),
          secByZone: s.hrMeasured?.secByZone ?? s.actualSecByZone,
        })),
      );
      if (alive) setResult(zoneSuggestion({ zones, test, bestRecent, hint }));
    })().catch(() => {
      if (alive) setResult(null);
    });
    return () => {
      alive = false;
    };
  }, [sessions, zones]);

  return result;
}
