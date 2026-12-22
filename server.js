import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { sample } from './sample.js';

const root = new URL('.', import.meta.url);
const envFile = new URL('.env', root);
if (existsSync(envFile)) for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*(\w+)\s*=\s*(.*?)\s*$/);
  if (m) process.env[m[1]] ??= m[2].replace(/^(["'])(.*)\1$/, '$2');
}
const KEY = process.env.GOOGLE_API_KEY;
const PORT = Number(process.env.PORT) || 3000;
const cache = new Map(); // repeat lookups are free until the server restarts

class UserError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const needKey = () => { if (!KEY) throw new UserError(400, 'No Google key yet. Put it in the .env file and restart, or click "Try the sample".'); };
const google = (url, opts = {}) => fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });

async function geocode(address) {
  const m = address.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (m) {
    const latitude = +m[1], longitude = +m[2];
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw new UserError(400, 'Those coordinates are out of range.');
    return { address: `${latitude}, ${longitude}`, location: { latitude, longitude }, exact: true };
  }
  const r = await google('https://maps.googleapis.com/maps/api/geocode/json?' + new URLSearchParams({ address, key: KEY }));
  const j = await r.json();
  if (j.status === 'ZERO_RESULTS') throw new UserError(404, 'Address not found. Add the city and state, or enter "latitude, longitude".');
  if (j.status !== 'OK') throw new UserError(502, `Geocoding API: ${j.error_message || j.status}`);
  const g = j.results[0];
  return {
    address: g.formatted_address,
    location: { latitude: g.geometry.location.lat, longitude: g.geometry.location.lng },
    exact: g.geometry.location_type === 'ROOFTOP' && !g.partial_match,
  };
}

async function lookup(address) {
  needKey();
  const id = address.trim().toLowerCase();
  if (cache.has(id)) return cache.get(id);
  const place = await geocode(address);
  const r = await google('https://solar.googleapis.com/v1/buildingInsights:findClosest?' + new URLSearchParams({
    'location.latitude': place.location.latitude,
    'location.longitude': place.location.longitude,
    requiredQuality: 'LOW', // the minimum accepted; the page shows what was returned
  }), { headers: { 'X-Goog-Api-Key': KEY } });
  const insights = await r.json();
  if (r.status === 404) throw new UserError(404, 'Google has no roof data for this building.');
  if (!r.ok) throw new UserError(502, `Solar API: ${insights.error?.message || r.status}`);
  const out = { ...place, insights };
  cache.set(id, out);
  return out;
}

async function image(q) {
  needKey();
  const [lat, lng, zoom] = ['lat', 'lng', 'zoom'].map(k => Number(q.get(k) || NaN));
  if (![lat, lng, zoom].every(Number.isFinite)) throw new UserError(400, 'Bad image request.');
  const r = await google('https://maps.googleapis.com/maps/api/staticmap?' + new URLSearchParams({
    center: `${lat},${lng}`, zoom, size: '640x640', scale: 2, maptype: 'satellite', key: KEY }));
  if (!r.ok) throw new UserError(502, 'Aerial photo unavailable. Check that the Maps Static API is enabled.');
  return { type: r.headers.get('content-type'), body: Buffer.from(await r.arrayBuffer()) };
}

const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/calc.js': ['calc.js', 'text/javascript; charset=utf-8'],
};

http.createServer(async (req, res) => {
  const send = (status, type, body) => res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body);
  const json = (status, o) => send(status, 'application/json', JSON.stringify(o));
  try {
    const url = new URL(req.url, 'http://localhost');
    if (files[url.pathname]) {
      const [f, type] = files[url.pathname];
      return send(200, type, await readFile(new URL('public/' + f, root)));
    }
    if (url.pathname === '/api/sample') return json(200, sample);
    if (url.pathname === '/api/roof') {
      const a = url.searchParams.get('address')?.trim();
      if (!a) throw new UserError(400, 'Enter an address.');
      return json(200, await lookup(a));
    }
    if (url.pathname === '/api/image') {
      const i = await image(url.searchParams);
      return send(200, i.type, i.body);
    }
    json(404, { error: 'Not found' });
  } catch (e) {
    if (!(e instanceof UserError)) console.error(e.name, e.cause?.code ?? e.message);
    json(e.status ?? 502, { error: e instanceof UserError ? e.message : 'Could not reach Google. Check your connection and try again.' });
  }
}).listen(PORT, '127.0.0.1', () => // local only: anyone who can reach this can spend your quota
  console.log(`Roof Measure: http://localhost:${PORT}${KEY ? '' : '  (no key: sample only)'}`));
