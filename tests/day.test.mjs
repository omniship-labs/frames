import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock, contrast, day, mix } from '../src/day.js';

const minutes = Array.from({ length: 1440 }, (_, m) => m / 60);
test('words on the wall stay readable every minute of the day', () => {
  for (const dark of [false, true]) for (const h of minutes) { const d = day(h, dark); assert.ok(contrast(d.ink, d.wall) >= 4.5, `${h.toFixed(2)} ${dark}: ${contrast(d.ink, d.wall).toFixed(2)}`); if (d.bars) assert.ok(contrast(d.ink, mix(d.wall, d.shade, d.bars)) >= 4.5, `${h} bars`); }
});
test('the wall drifts, with no jump from one minute to the next, midnight included', () => {
  const v = (h) => [1, 3, 5].map((i) => parseInt(day(h).wall.slice(i, i + 2), 16));
  for (const h of minutes) { const [a, b] = [v(h), v(h + 1 / 60)]; assert.ok(a.every((x, i) => Math.abs(x - b[i]) <= 4), `${h}: ${a} ${b}`); }
});
test('it is blue at noon, warm at sunset and dark at night', () => {
  const [r, , b] = [1, 3, 5].map((i) => parseInt(day(12).wall.slice(i, i + 2), 16)); assert.ok(b > r);
  const [r2, , b2] = [1, 3, 5].map((i) => parseInt(day(18).wall.slice(i, i + 2), 16)); assert.ok(r2 > b2);
  assert.equal(day(0).ink, '#ffffff'); assert.equal(day(12).ink, '#0b1220'); assert.ok(day(8).side < 0 && day(17).side > 0);
});
test('dark mode turns the wall down at every hour', () => { for (const h of minutes) assert.equal(day(h, true).ink, '#ffffff'); });
test('mixing gives back the colours it was given', () => { assert.equal(day(12).wall, '#93c6e6'); assert.equal(day(0).wall, '#22325c'); });
test('any hour works, and the clock reads the local time', () => {
  assert.deepEqual(day(25), day(1)); assert.deepEqual(day(-1), day(23)); assert.equal(clock(new Date(2026, 0, 1, 18, 30)), 18.5);
});
