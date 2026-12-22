// Pure roof maths, shared by the page and the tests.
const SQFT = 10.76391041671;
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export const pitchPer12 = deg => 12 * Math.tan(deg * Math.PI / 180);
export const compass = deg => DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

export function metersBetween(a, b) {
  const r = Math.PI / 180;
  const x = (b.longitude - a.longitude) * r * Math.cos((a.latitude + b.latitude) / 2 * r);
  return Math.hypot(x, (b.latitude - a.latitude) * r) * 6371000;
}

// Google's areaMeters2 is already the sloped surface area: do not apply pitch again.
export function measure(insights) {
  const sp = insights.solarPotential ?? {};
  const facets = (sp.roofSegmentStats ?? []).map((s, i) => {
    const pitch = s.pitchDegrees ?? 0; // Google's JSON may omit zero values
    const flat = pitch < 2;
    return {
      id: i + 1,
      sqft: (s.stats?.areaMeters2 ?? 0) * SQFT,
      footprint: (s.stats?.groundAreaMeters2 ?? 0) * SQFT,
      pitch: pitchPer12(pitch),
      azimuth: s.azimuthDegrees ?? 0,
      facing: flat ? 'Flat' : compass(s.azimuthDegrees ?? 0),
      flat,
      center: s.center,
    };
  });
  const facetSum = facets.reduce((t, f) => t + f.sqft, 0);
  const total = (sp.wholeRoofStats?.areaMeters2 ?? 0) * SQFT || facetSum;
  const byPitch = new Map();
  for (const f of facets) {
    const k = Math.round(f.pitch);
    byPitch.set(k, (byPitch.get(k) ?? 0) + f.sqft);
  }
  return {
    facets, total,
    footprint: (sp.wholeRoofStats?.groundAreaMeters2 ?? 0) * SQFT
      || facets.reduce((t, f) => t + f.footprint, 0),
    unassigned: Math.max(0, total - facetSum),
    mainPitch: [...byPitch].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0,
  };
}

// Squares to order, rounded up to a third of a square (one bundle, typically).
export const orderSquares = (sqft, wastePct) =>
  Math.ceil(sqft / 100 * (1 + wastePct / 100) * 3 - 1e-9) / 3;

export function project(p, center, zoom, size = 640) {
  const world = 256 * 2 ** zoom;
  const xy = q => {
    const s = Math.sin(q.latitude * Math.PI / 180);
    return [(q.longitude + 180) / 360 * world,
      (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * world];
  };
  const [x, y] = xy(p), [cx, cy] = xy(center);
  return [x - cx + size / 2, y - cy + size / 2];
}

export function fitZoom(box, center) {
  if (!box?.sw || !box?.ne) return 20;
  for (let z = 21; z > 16; z--) {
    const [x1, y1] = project(box.sw, center, z), [x2, y2] = project(box.ne, center, z);
    if (Math.min(x1, x2, y1, y2) > 60 && Math.max(x1, x2, y1, y2) < 580) return z;
  }
  return 16;
}
