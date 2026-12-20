// How a night splits into stages, for the sleep card. Pure, so it runs under node --test.

export interface StoredSegment {
  start_at: number;
  end_at: number;
  stage: 'light' | 'rem' | 'deep' | 'awake' | 'nap' | 'unknown';
}

export interface StageShare {
  stage: 'deep' | 'light' | 'rem' | 'awake' | 'other';
  ms: number;
  /** Fraction of the staged time, 0 to 1. */
  share: number;
}

const SHOWN = ['deep', 'light', 'rem', 'awake'] as const;

/**
 * Time per stage of one night. Undefined without segments: a night without stages has no proportions, not zeros.
 * Nap and unknown go together as "other", only when present.
 */
export function sleepStages(segments: readonly StoredSegment[]): StageShare[] | undefined {
  const total = segments.reduce((n, s) => n + s.end_at - s.start_at, 0);
  if (total <= 0) return undefined;
  const time = (stages: readonly string[]) =>
    segments.filter(s => stages.includes(s.stage)).reduce((n, s) => n + s.end_at - s.start_at, 0);
  const other = time(['nap', 'unknown']);
  return [
    ...SHOWN.map(stage => ({ stage, ms: time([stage]) })),
    ...(other ? [{ stage: 'other' as const, ms: other }] : []),
  ].map(s => ({ ...s, share: s.ms / total }));
}
