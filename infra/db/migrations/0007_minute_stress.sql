-- The band's stress score (change stress-storage): one automatic measurement every ~30 min, stored in the minute it
-- ended. NULL = not measured, never 0.
ALTER TABLE minute_metrics
  ADD COLUMN stress_score smallint CHECK (stress_score BETWEEN 1 AND 100);
