import { test } from 'node:test';
import assert from 'node:assert/strict';
import { film, sheet } from '../src/film.js';
const W = 160; const H = 60; const boxes = [{ x: 20, y: 15, w: 50, h: 30, r: 10, up: 1 }, { x: 90, y: 15, w: 50, h: 30, r: 10, up: -0.55 }];
test('the film stands on a button, dips into a pressed one and lies flat far away', () => {
  const z = sheet(W, H, boxes); const at = (x, y) => z[y * W + x];
  assert.ok(at(45, 30) > 0.95); assert.ok(Math.abs(at(115, 30) + 0.55) < 0.05); assert.ok(Math.abs(at(1, 1)) < 0.12 && Math.abs(at(158, 1)) < 0.12); assert.ok(at(45, 12) > at(45, 8) && at(45, 8) > at(45, 3), 'it slopes down from the button');
});
test('light comes from the top left, and the words on a button stay clear of it', () => {
  const p = film(W, H, boxes); const at = (x, y) => [...p.slice((y * W + x) * 4, (y * W + x) * 4 + 4)];
  const [r, , , a] = at(45, 12); assert.ok(r === 255 && a > 40, 'lit above'); const [r2, , , a2] = at(45, 48); assert.ok(r2 === 0 && a2 > 30, 'dark below'); for (let x = 30; x < 60; x++) assert.ok(at(x, 30)[3] < 16, 'nothing over the words'); assert.equal(at(115, 12)[0], 0, 'the other way round when pressed in');
});
