// Writes public/assets/route/side.json: the first 110 m of every mapped road that joins the main road between Aruvankadu and Coonoor.
// Road shapes © OpenStreetMap contributors (ODbL). Run after build-route.mjs. A saved Overpass answer can be given as an argument.
import { readFileSync, writeFileSync } from 'node:fs';
import { START } from '../src/sections.js';
const dir = new URL('../public/assets/route/', import.meta.url), r = JSON.parse(readFileSync(new URL('route.json', dir)));
const LAT0 = 11.3769, LON0 = 76.7525, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110610, xz = (p) => [(p.lon - LON0) * KX, (LAT0 - p.lat) * KZ];
let els; if (process.argv[2]) els = JSON.parse(readFileSync(process.argv[2])); else {
  const a = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent('[out:json][timeout:50];way["highway"](11.338,76.760,11.374,76.802);out tags geom;'), headers: { 'User-Agent': 'road-map-script/1.0', 'Content-Type': 'application/x-www-form-urlencoded' } });
  if (!a.ok) throw new Error('Map server answered ' + a.status); els = (await a.json()).elements; }
const near = ([x, z]) => { let b = 1e9, k = 0; for (let i = START / 2; i < r.x.length; i++) { const d = Math.hypot(r.x[i] - x, r.z[i] - z); if (d < b) { b = d; k = i; } } return { s: k * 2, e: b }; };
const WIDE = { secondary: 6, tertiary: 5, residential: 3.8, unclassified: 3.8, service: 3.8, living_street: 3.6 }, out = [];
for (const e of els) { const w = WIDE[e.tags?.highway]; if (e.type !== 'way' || !w || e.tags.ref === 'NH181') continue; const g = e.geometry.map(xz);
  for (const l of [g, [...g].reverse()]) { const n = near(l[0]); if (n.e > 6 || n.s <= START || n.s > r.x.length * 2 - 20) continue; const pts = [l[0]]; let len = 0; for (let i = 1; i < l.length && len < 110; i++) { const d = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]), t = Math.min(1, (110 - len) / d); pts.push([l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t]); len += d; }
    const q = pts[1]; let k = n.s / 2, a = Math.atan2(r.x[k + 1] - r.x[k - 1], -(r.z[k + 1] - r.z[k - 1])); const side = Math.sign((q[0] - r.x[k]) * Math.cos(a) + (q[1] - r.z[k]) * Math.sin(a)); if (len > 12) out.push({ s: n.s, e: side, w, p: pts.map((v) => v.map((c) => +c.toFixed(1))) }); } }
out.sort((a, b) => a.s - b.s); writeFileSync(new URL('side.json', dir), JSON.stringify(out)); console.log(out.length, 'side roads:', out.map((o) => o.s + (o.e < 0 ? 'L' : 'R')).join(' '));
