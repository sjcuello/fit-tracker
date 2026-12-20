import assert from 'node:assert/strict';
import { test } from 'node:test';

import { periodRange, periodTitle, shiftPeriod } from './period.ts';

test('a week goes from Monday to Sunday, also across months and years', () => {
  // 2026-12-20 is a Sunday, 2026-12-21 a Monday.
  assert.deepEqual(periodRange('week', '2026-12-20'), {
    from: '2026-12-14',
    to: '2026-12-21',
  });
  assert.deepEqual(periodRange('week', '2026-12-21'), {
    from: '2026-12-21',
    to: '2026-12-28',
  });
  assert.deepEqual(periodRange('week', '2027-01-01'), {
    from: '2026-12-28',
    to: '2027-01-04',
  });
  assert.equal(shiftPeriod('week', '2026-12-28', -1), '2026-12-21');
});

test('a month is calendar, 28 to 31 days, and moving keeps the day when it exists', () => {
  assert.deepEqual(periodRange('month', '2026-12-20'), {
    from: '2026-12-01',
    to: '2027-01-01',
  });
  assert.deepEqual(periodRange('month', '2028-02-29'), {
    from: '2028-02-01',
    to: '2028-03-01',
  });
  assert.equal(shiftPeriod('month', '2026-01-31', 1), '2026-02-28');
  assert.equal(shiftPeriod('month', '2026-03-15', -3), '2025-12-15');
  assert.equal(shiftPeriod('month', '2026-12-31', 1), '2027-01-31');
});

test('titles name the period in Spanish', () => {
  assert.equal(periodTitle('month', '2026-12-20'), 'Diciembre de 2026');
  assert.equal(
    periodTitle('week', '2026-12-31'),
    'Semana del 28 de diciembre al 3 de enero de 2027',
  );
});
