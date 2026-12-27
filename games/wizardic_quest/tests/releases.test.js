import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RELEASES, VERSION, toMarkdown } from '../releases.js';

const num = v => v.split('.').reduce((n, part) => n * 1000 + Number(part), 0);

test('the version agrees everywhere and every release has dated notes, newest first', () => {
  assert.equal(JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version, VERSION);
  RELEASES.forEach((r, i) => {
    assert.match(r.version, /^\d+\.\d+\.\d+$/); assert.match(r.date, /^\d{4}-\d\d-\d\d$/);
    assert.ok(r.title && r.summary && Object.values(r.notes).flat().length, r.version);
    if (i) { assert.ok(num(r.version) < num(RELEASES[i - 1].version)); assert.ok(r.date <= RELEASES[i - 1].date); }
  });
  assert.match(toMarkdown(RELEASES[0]), /^- /m);
});
