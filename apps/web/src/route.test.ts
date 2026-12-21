import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readRoute, routeHash } from './route.ts';

test('a route survives the trip through the hash', () => {
  for (const route of [
    { section: 'hoy', period: 'week', date: '2026-12-20' },
    { section: 'hoy', period: 'week', date: undefined },
    { section: 'tendencias', period: 'month', date: '2026-11-03' },
    { section: 'ajustes', period: 'week', date: undefined },
  ] as const)
    assert.deepEqual(readRoute(routeHash(route)), route);
});

test('an unknown hash, a bad date or development outside dev show today', () => {
  assert.deepEqual(readRoute(''), { section: 'hoy', period: 'week', date: undefined });
  assert.deepEqual(readRoute('#hoy/ayer'), { section: 'hoy', period: 'week', date: undefined });
  assert.equal(readRoute('#desarrollo', false).section, 'hoy');
  assert.equal(readRoute('#desarrollo', true).section, 'desarrollo');
});
