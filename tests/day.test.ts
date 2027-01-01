import { test } from 'node:test';
import assert from 'node:assert/strict';
import './catalog.ts';
import { apart, backdrops, clock, contrast, day, deeper, next } from '../src/day.ts';
import { COLORS as ALL, STARTERS, STYLES } from '../src/catalog.ts';
const COLORS = ALL.filter((o) => o.part === 'backdrop');

const minutes = Array.from({ length: 1440 }, (_, m) => m / 60);
test('words on the wall stay readable every minute of the day', () => {
  for (const dark of [false, true]) for (const h of minutes) { const d = day(h, dark); assert.ok(contrast(d.ink, d.wall) >= 4.5, `${h.toFixed(2)} ${dark}: ${contrast(d.ink, d.wall).toFixed(2)}`); }
});
test('the wall drifts, with no jump from one minute to the next, midnight included', () => {
  const v = (h: number) => [1, 3, 5].map((i) => parseInt(day(h).wall.slice(i, i + 2), 16));
  for (const h of minutes) { const [a, b] = [v(h), v(h + 1 / 60)]; assert.ok(a.every((x, i) => Math.abs(x - b[i]) <= 8), `${h}: ${a} ${b}`); }
});
test('it is blue at noon, warm at sunset and dark at night', () => {
  const [r, , b] = [1, 3, 5].map((i) => parseInt(day(12).wall.slice(i, i + 2), 16)); assert.ok(b > r);
  const [r2, , b2] = [1, 3, 5].map((i) => parseInt(day(18).wall.slice(i, i + 2), 16)); assert.ok(r2 > b2);
  assert.equal(day(0).ink, '#ffffff'); assert.equal(day(12).ink, '#0b1220'); assert.ok(day(8).side < 0 && day(17).side > 0);
});
test('the shadow follows the sun, and words crossing it stay readable', () => {
  for (const dark of [false, true]) for (const h of minutes) { const d = day(h, dark); assert.ok(contrast(d.ink, d.fallen) >= 4.5, `${h}`); assert.ok(d.soft >= 0 && d.soft <= 0.34, `${h} ${d.soft}`); }
  assert.ok(day(9).side < -0.5 && Math.abs(day(12).side) < 0.01 && day(17).side > 0.5); assert.ok(day(12).high > day(9).high && day(9).high > day(7).high);
});
test('dark mode turns the wall down at every hour', () => { for (const h of minutes) assert.equal(day(h, true).ink, '#ffffff'); });
test('mixing gives back the colours it was given', () => { assert.equal(day(12).wall, '#93c6e6'); assert.equal(day(0).wall, '#22325c'); });
test('any hour works, and the clock reads the local time', () => {
  assert.deepEqual(day(25), day(1)); assert.deepEqual(day(-1), day(23)); assert.equal(clock(new Date(2026, 0, 1, 18, 30)), 18.5);
});
test('a colour that is picked stays all day, and words on it stay readable', () => {
  for (const { id } of backdrops().slice(2)) for (const dark of [false, true]) for (const h of minutes) { const d = day(h, dark, id); assert.equal(d.wall, day(12, dark, id).wall); assert.ok(contrast(d.ink, d.wall) >= 4.5 && contrast(d.ink, d.fallen) >= 4.5, `${id} ${h}`); }
  assert.equal(day(3, false, 'black').wall, '#000000'); assert.equal(day(12, false, 'blue').wall, day(12).wall); assert.deepEqual(day(9, false, 'nonsense'), day(9));
});
test('the picked colours are the ones that were asked for', () => {
  const asked = { aqua: '#69d2e7', cream: '#fff7bd', pink: '#fc9d9a', vanilla: '#f8ecc2', sage: '#80b08a', peach: '#feaa8c', mint: '#94d6b4', ivory: '#fff3cd', sand: '#ead5bd', blush: '#ffcace', periwinkle: '#aacbf5', pistachio: '#bcdeb2' };
  for (const [id, wall] of Object.entries(asked)) { assert.equal(day(12, false, id).wall, wall); assert.equal(day(22, true, id).ink, '#ffffff'); }
});
test('the cycle visits every colour, and never lands on one like the frame itself', () => {
  for (const dark of [false, true]) {
    const seen = new Set(); let wall = day(12, dark).wall; for (let i = 0; i < COLORS.length; i++) { const id = next(wall, '', dark); assert.ok(!seen.has(id)); seen.add(id); wall = day(12, dark, id).wall; } assert.equal(seen.size, COLORS.length);
    for (const frame of new Set([...STYLES, ...STARTERS].map((s) => ('set' in s ? s.set : s.recipe).frameColor).filter(Boolean))) { wall = day(12, dark).wall; for (let i = 0; i < 16; i++) { const id = next(wall, frame, dark); assert.notEqual(day(12, dark, id).wall, wall); wall = day(12, dark, id).wall; } }
  }
  assert.notEqual(next(day(12, false, 'coral').wall, '#94d6b4'), 'mint');
});
test('words stay readable all the way through a fade', () => {
  const ids = backdrops().map((o) => o.id).filter((id) => id !== 'cycle');
  for (const dark of [false, true]) for (const h of [0, 7, 12]) for (const a of ids) for (const b of ids) { const was = day(h, dark, a); for (let t = 0; t <= 1; t += 0.05) { const d = day(h, dark, b, was, t); assert.ok(contrast(d.ink, d.wall) >= 4.5 && contrast(d.ink, d.fallen) >= 4.5, `${a} ${b} ${t}`); } assert.deepEqual(day(h, dark, b, was, 1), day(h, dark, b)); }
});
test('the list of colours is well formed, and each one works in both modes', () => {
  for (const { name, color: light, dark } of COLORS) { assert.ok(name.trim() && [light, dark || light].every((c) => /^#[0-9a-f]{6}$/i.test(c)), `${name}: write it like '#69d2e7'`); assert.ok(contrast('#ffffff', dark || deeper(light)) >= 4.5, name); }
  const ids = backdrops().map((o) => o.id); assert.equal(new Set(ids).size, ids.length, 'two colours have the same name');
  COLORS.forEach(({ name: a, color: p }, i) => COLORS.slice(0, i).forEach(({ name: b, color: q }) => assert.ok(apart(p, q) > 0.015, `${a} looks the same as ${b}`)));
});
