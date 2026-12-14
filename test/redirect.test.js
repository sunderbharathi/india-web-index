import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measureDomain } from '../src/measure.js';

test('a malformed redirect does not crash the run', async () => {
  await assert.doesNotReject(measureDomain('example.com', async () => ({ status: 301, location: 'http://[bad', text: '', type: '' })));
});
