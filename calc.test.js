import test from 'node:test';
import assert from 'node:assert/strict';
import { measure, pitchPer12, compass, orderSquares, project, fitZoom } from './public/calc.js';
import { sample } from './sample.js';
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);

test('pitch and direction', () => {
  near(pitchPer12(26.565), 6); near(pitchPer12(45), 12);
  assert.equal(compass(359), 'N'); assert.equal(compass(180), 'S'); assert.equal(compass(-90), 'W');
});
test('sloped area is not pitch-corrected twice', () => {
  const r = measure({ solarPotential: { roofSegmentStats: [{ pitchDegrees: 45, azimuthDegrees: 90, stats: { areaMeters2: 100, groundAreaMeters2: 70.7 } }] } });
  near(r.total, 1076.39); near(r.footprint, 761.01);
});
test('sample totals include area outside any section', () => {
  const r = measure(sample.insights);
  near(r.unassigned, 43.06); assert.equal(r.mainPitch, 6); assert.equal(r.facets[4].facing, 'Flat');
});
test('missing data does not crash', () => assert.equal(measure({}).total, 0));
test('waste rounds up to a bundle', () => {
  near(orderSquares(2000, 10), 22, 1e-6); near(orderSquares(2010, 10), 22 + 1 / 3, 1e-6);
});
test('projection: north is up, box fits', () => {
  const c = sample.insights.center, z = fitZoom(sample.insights.boundingBox, c);
  assert.deepEqual(project(c, c, z), [320, 320]);
  assert.ok(project({ ...c, latitude: c.latitude + 0.0001 }, c, z)[1] < 320);
});
