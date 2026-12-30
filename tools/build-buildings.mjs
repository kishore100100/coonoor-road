// Turns the outlines saved by fetch-buildings.mjs into public/assets/route/buildings.json, for the stretches listed in REAL (src/sections.js).
// Each building is its real outline: [x, z, x, z, ...] in metres. Heights are not in the data, so floors are guessed when the game loads.
import { readFileSync, writeFileSync } from 'node:fs';
import * as road from '../src/road.js';
import { REAL } from '../src/sections.js';
const D = new URL('../public/assets/route/', import.meta.url), json = (f, base = D) => JSON.parse(readFileSync(new URL(f, base))), bin = (f) => new Uint8Array(readFileSync(new URL(f, D))).buffer;
road.setRoute(json('route.json'), bin('ground.bin'), bin('land.bin'), json('side.json'));
const LAT0 = 11.3769, LON0 = 76.7525, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110610, KEEP = 4.75; // no wall closer to the centreline than this
const src = json('data/buildings.json', import.meta.url), out = []; let moved = 0, far = 0;
for (const b of src.buildings) for (const poly of b.geometry.type === 'Polygon' ? [b.geometry.coordinates] : b.geometry.coordinates) {
  let p = poly[0].slice(0, -1).map(([lo, la]) => [(lo - LON0) * KX, (LAT0 - la) * KZ]); const c = p.reduce((a, q) => [a[0] + q[0] / p.length, a[1] + q[1] / p.length], [0, 0]);
  let size = 0; p.forEach((q, i) => { const n = p[(i + 1) % p.length]; size += (q[0] * n[1] - n[0] * q[1]) / 2; }); if (Math.abs(size) > 6000) continue; // school grounds mapped as one building
  if (!road.inReal(...c)) continue;
  p = p.map(([x, z]) => { const g = road.ground(x, z); if (g.e >= KEEP) return [x, z]; const m = road.centre(g.s), k = Math.sign(road.locate(...c, g.s).d) * KEEP; moved++; far = Math.max(far, KEEP - g.e * Math.sign(g.d) * Math.sign(k)); return [m.x + Math.cos(m.a) * k, m.z + Math.sin(m.a) * k]; });
  p = p.filter((q, i) => { const a = p.at(i - 1), n = p[(i + 1) % p.length], l = Math.hypot(n[0] - a[0], n[1] - a[1]) || 1; return Math.abs((n[0] - a[0]) * (q[1] - a[1]) - (n[1] - a[1]) * (q[0] - a[0])) / l > .25; }); // points on a straight wall add nothing
  let area = 0; p.forEach((q, i) => { const n = p[(i + 1) % p.length]; area += (q[0] * n[1] - n[0] * q[1]) / 2; }); if (p.length < 3 || Math.abs(area) < 7) continue; if (area < 0) p.reverse(); out.push(p.flat().map((v) => +v.toFixed(2)));
}
writeFileSync(new URL('buildings.json', D), JSON.stringify({ credit: src.credit, release: src.release, list: out })); console.log(`${out.length} real buildings; ${moved} corners moved off the road edge, by up to ${far.toFixed(1)} m`);
