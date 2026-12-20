import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseTheme } from './theme.ts';

test('a stored theme is used only when it is one of the three', () => {
  assert.equal(parseTheme('dark'), 'dark');
  assert.equal(parseTheme('light'), 'light');
  assert.equal(parseTheme('system'), 'system');
  assert.equal(parseTheme(null), 'system');
  assert.equal(parseTheme('sepia'), 'system');
});
