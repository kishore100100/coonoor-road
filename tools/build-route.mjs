// Builds the real Ooty to Coonoor road from open data. Run with: npm run route
// Road line, village names and mapped buildings: OpenStreetMap. Hill heights: AWS Terrain Tiles (about 30 m detail).
// Built-up areas, trees and open slopes: ESA WorldCover 2021 (10 m detail).
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { fromUrl } from 'geotiff';
import * as road from '../src/road.js';
import { ROWS, START as FROM } from '../src/sections.js';

// Stretches that get tea and houses, in metres along the road. Everywhere else stays forest.
const ZONES = [['Ketti', 3000, 8200], ['Aruvankadu to Coonoor', 10100, 16400]];

const START = [11.4102, 76.7113], FINISH = [11.3447, 76.7985], DS = 2, CELL = 12, Z = 14;
const UA = { 'User-Agent': 'road-map-script/1.0' }, out = new URL('../public/assets/route/', import.meta.url);
const ask = async (q) => { const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }); if (!r.ok) throw new Error('OpenStreetMap answered ' + r.status); return (await r.json()).elements; };
const box = '(11.33,76.68,11.43,76.82)', els = await ask(`[out:json][timeout:60];(way["highway"="trunk"]["ref"="NH181"]${box};node["place"]["name"]${box};way["building"]${box};);out tags geom;`);

// Local metres: x = east, z = south, measured from the middle of the route.
const LAT0 = 11.3769, LON0 = 76.7525, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KZ = 110610;
const toXZ = (lat, lon) => [(lon - LON0) * KX, (LAT0 - lat) * KZ], toLL = (x, z) => [LAT0 - z / KZ, LON0 + x / KX];

// --- shortest path along the highway's pieces
const graph = new Map(), key = (p) => p.lat.toFixed(7) + ',' + p.lon.toFixed(7);
const node = (p) => { const k = key(p); if (!graph.has(k)) graph.set(k, { k, xz: toXZ(p.lat, p.lon), to: [] }); return graph.get(k); };
for (const w of els.filter((e) => e.type === 'way' && e.tags.highway)) for (let i = 1; i < w.geometry.length; i++) { const a = node(w.geometry[i - 1]), b = node(w.geometry[i]), l = Math.hypot(a.xz[0] - b.xz[0], a.xz[1] - b.xz[1]); a.to.push([b, l]); if (w.tags.oneway !== 'yes') b.to.push([a, l]); }
const nearest = ([lat, lon]) => { const [x, z] = toXZ(lat, lon); let best, m = 1e9; for (const n of graph.values()) { const d = Math.hypot(n.xz[0] - x, n.xz[1] - z); if (d < m) { m = d; best = n; } } return best; };
const A = nearest(START), B = nearest(FINISH), open = new Set([A]); A.cost = 0;
while (open.size) { let u = null; for (const n of open) if (!u || n.cost < u.cost) u = n; open.delete(u); for (const [v, l] of u.to) if (u.cost + l < (v.cost ?? Infinity)) { v.cost = u.cost + l; v.from = u; open.add(v); } }
if (B.cost === undefined) throw new Error('The highway pieces do not connect.');
let line = []; for (let n = B; n; n = n.from) line.unshift(n.xz);
line = line.filter((p, i) => !i || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > .5);
const raw = line;

// --- even spacing, with corners rounded the way a road is
const even = (p, ds) => { const o = [p[0]]; let need = ds; for (let i = 1; i < p.length; i++) { let a = p[i - 1]; const b = p[i]; let l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (l >= need) { const t = need / l; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; o.push(a); l -= need; need = ds; } need -= l; } return o; };
const curve = (p) => { const o = []; for (let i = 0; i < p.length - 1; i++) { const P = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]], d = (a, b) => Math.sqrt(Math.max(.5, Math.hypot(a[0] - b[0], a[1] - b[1]))), t0 = 0, t1 = d(P[0], P[1]), t2 = t1 + d(P[1], P[2]), t3 = t2 + d(P[2], P[3]);
  for (let k = 0; k < 16; k++) { const t = t1 + (t2 - t1) * k / 16, m = (a, b, u, v) => [0, 1].map((c) => (a[c] * (v - t) + b[c] * (t - u)) / (v - u)), a1 = m(P[0], P[1], t0, t1), a2 = m(P[1], P[2], t1, t2), a3 = m(P[2], P[3], t2, t3); o.push(m(m(a1, a2, t0, t2), m(a2, a3, t1, t3), t1, t2)); } } o.push(p.at(-1)); return o; };
const gauss = (v, sig) => { const n = Math.ceil(sig * 3), w = Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-.5 * ((i - n) / sig) ** 2)), W = w.reduce((a, b) => a + b); return v.map((_, i) => { let s = 0; for (let k = -n; k <= n; k++) s += v[Math.min(v.length - 1, Math.max(0, i + k))] * w[k + n]; return s / W; }); };
let pts = even(curve(line), DS); const xs = gauss(pts.map((p) => p[0]), 2.5), zs = gauss(pts.map((p) => p[1]), 2.5); pts = xs.map((x, i) => [x, zs[i]]);
const radius = (p, i) => { const a = p[Math.max(0, i - 2)], b = p[i], c = p[Math.min(p.length - 1, i + 2)], A = Math.hypot(b[0] - a[0], b[1] - a[1]), B = Math.hypot(c[0] - b[0], c[1] - b[1]), C = Math.hypot(c[0] - a[0], c[1] - a[1]), s = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2; return A * B * C / Math.max(1e-6, 4 * s); };
let eased = 0; for (let it = 0; it < 400; it++) { const bad = pts.map((_, i) => i > 2 && i < pts.length - 3 && radius(pts, i) < 13); if (!bad.some(Boolean)) break; eased = it + 1; const q = pts.map((p) => [...p]); bad.forEach((b, i) => { if (b) for (let k = -5; k <= 5; k++) { const j = i + k; if (j > 0 && j < pts.length - 1) pts[j] = [0, 1].map((c) => q[j][c] * .5 + (q[j - 1][c] + q[j + 1][c]) * .25); } }); }
pts = even(pts, DS);

// --- hill heights
const N = 2 ** Z, px = (lat, lon) => { const r = lat * Math.PI / 180; return [(lon + 180) / 360 * N * 256, (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * N * 256]; }, tiles = new Map();
const xr = pts.map((p) => p[0]), zr = pts.map((p) => p[1]), pad = 330, x0 = Math.floor(Math.min(...xr) - pad), z0 = Math.floor(Math.min(...zr) - pad), w = Math.ceil((Math.max(...xr) + pad - x0) / CELL), h = Math.ceil((Math.max(...zr) + pad - z0) / CELL);
{ const a = px(...toLL(x0, z0)), b = px(...toLL(x0 + w * CELL, z0 + h * CELL)), jobs = []; for (let i = a[0] >> 8; i <= b[0] >> 8; i++) for (let j = a[1] >> 8; j <= b[1] >> 8; j++) jobs.push([i, j]);
  await Promise.all(jobs.map(async ([i, j]) => { const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${Z}/${i}/${j}.png`, { headers: UA }); if (!r.ok) throw new Error('Height tile missing'); const { data, info } = await sharp(Buffer.from(await r.arrayBuffer())).raw().toBuffer({ resolveWithObject: true }); tiles.set(i + '_' + j, { data, c: info.channels }); })); }
const cover = async (x0, z0, w, h, cell) => { const im = await (await fromUrl('https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N09E075_Map.tif')).getImage(), [ox, oy] = im.getOrigin(), [rx, ry] = im.getResolution(), a = toLL(x0, z0), b = toLL(x0 + w * cell, z0 + h * cell), win = [Math.floor((a[1] - ox) / rx), Math.floor((a[0] - oy) / ry), Math.ceil((b[1] - ox) / rx) + 1, Math.ceil((b[0] - oy) / ry) + 1], [d] = await im.readRasters({ window: win }), KIND = { 10: 1, 20: 2, 30: 2, 40: 2, 50: 3, 60: 2 }; return (x, z) => { const [la, lo] = toLL(x, z); return KIND[d[(Math.floor((la - oy) / ry) - win[1]) * (win[2] - win[0]) + Math.floor((lo - ox) / rx) - win[0]]] || 1; }; };
const cellH = (i, j) => { const t = tiles.get((i >> 8) + '_' + (j >> 8)), o = ((j & 255) * 256 + (i & 255)) * t.c; return t.data[o] * 256 + t.data[o + 1] + t.data[o + 2] / 256 - 32768; };
const height = (x, z) => { let [u, v] = px(...toLL(x, z)); u -= .5; v -= .5; const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j; return (cellH(i, j) * (1 - f) + cellH(i + 1, j) * f) * (1 - g) + (cellH(i, j + 1) * (1 - f) + cellH(i + 1, j + 1) * f) * g; };
const ground = new Uint16Array(w * h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) ground[j * w + i] = Math.round((height(x0 + i * CELL, z0 + j * CELL) - 1500) * 40);

// Road height: smoothed ground height, with slopes kept to what the road can have.
const rough = pts.map((p) => height(p[0], p[1])); let y = gauss(rough, 28); const MAX = .085 * DS;
for (let k = 0; k < 6000; k++) for (let i = 1; i < y.length; i++) { const d = y[i] - y[i - 1], e = Math.abs(d) - MAX; if (e > 0) { const s = Math.sign(d) * e / 2; y[i - 1] += s; y[i] -= s; } } y = gauss(y, 8);
const head = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return Math.atan2(b[0] - a[0], -(b[1] - a[1])); });
const side = (e) => gauss(pts.map((p, i) => { const c = Math.cos(head[i]), s = Math.sin(head[i]), at = (d) => height(p[0] + c * d * e, p[1] + s * d * e); return (at(26) - at(0)) / 26; }), 8);
const L = side(-1), R = side(1);
// Rising ground gets a stone wall, everything else a parapet; stretches shorter than 40 m are merged.
const walls = (g) => { const f = []; let on = g[0] > .09; g.forEach((v, i) => { if (on ? v < .05 : v > .12) on = !on; f[i] = on; }); let i = 0; while (i < f.length) { let j = i; while (j < f.length && f[j] === f[i]) j++; if (j - i < 20 && i) f.fill(f[i - 1], i, j); i = j; } return f; };
const wl = walls(L), wr = walls(R), r2 = (v, k = 100) => Math.round(v * k) / k;
const places = []; for (const n of els.filter((e) => e.type === 'node')) { const [x, z] = toXZ(n.lat, n.lon); let m = 1e9, s = 0; pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < m) { m = d; s = i * DS; } }); if (m < 450) places.push({ name: n.tags.name, s, off: Math.round(m) }); } places.sort((a, b) => a.s - b.s);

// --- land cover near the road in each zone: 0 = forest, 1 = trees, 2 = open slope, 3 = built up
const land = new Uint8Array(w * h);
{ const im = await (await fromUrl('https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N09E075_Map.tif')).getImage(), [ox, oy] = im.getOrigin(), [rx, ry] = im.getResolution(), a = toLL(x0, z0), b = toLL(x0 + w * CELL, z0 + h * CELL), win = [Math.floor((a[1] - ox) / rx), Math.floor((a[0] - oy) / ry), Math.ceil((b[1] - ox) / rx) + 1, Math.ceil((b[0] - oy) / ry) + 1], [d] = await im.readRasters({ window: win }), KIND = { 10: 1, 20: 2, 30: 2, 40: 2, 50: 3, 60: 2 };
  for (const [, s0, s1] of ZONES) for (let s = s0; s <= s1; s += 10) { const [x, z] = pts[Math.min(pts.length - 1, s / DS)], ci = Math.round((x - x0) / CELL), cj = Math.round((z - z0) / CELL), n = 27; for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) if ((i - ci) ** 2 + (j - cj) ** 2 <= n * n && !land[j * w + i]) { const [la, lo] = toLL(x0 + i * CELL, z0 + j * CELL); land[j * w + i] = KIND[d[(Math.floor((la - oy) / ry) - win[1]) * (win[2] - win[0]) + Math.floor((lo - ox) / rx) - win[0]]] || 1; } } }

const route = { ds: DS, x: pts.map((p) => r2(p[0])), z: pts.map((p) => r2(p[1])), y: y.map((v) => r2(v, 1000)), left: L.map((v) => r2(v)), right: R.map((v) => r2(v)), wallLeft: wl.map(Number).join(''), wallRight: wr.map(Number).join(''), places, ground: { x0, z0, w, h, cell: CELL, base: 1500, scale: 40 }, houses: [] };
road.setRoute(route, ground.buffer, land.buffer);

// --- houses: mapped buildings first, then invented ones that fill the built-up areas, nearest the road first
const rand = road.rng(2024), houses = []; let mapped = 0;
const corners = (b, m = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = i * (b.w / 2 + m), v = j * (b.d / 2 + m), c = Math.cos(b.yaw), s = Math.sin(b.yaw); return [b.x + u * c - v * s, b.z + u * s + v * c]; });
const apart = (a, b) => { const gap = Math.min(a.gap ?? 1.4, b.gap ?? 1.4); if (Math.hypot(a.x - b.x, a.z - b.z) > (Math.hypot(a.w, a.d) + Math.hypot(b.w, b.d)) / 2 + 3) return true; const A = corners(a, gap), B = corners(b, gap); return [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2].some((t) => { const p = (q) => q.map((v) => v[0] * Math.cos(t) + v[1] * Math.sin(t)), m = p(A), n = p(B); return Math.max(...m) < Math.min(...n) || Math.max(...n) < Math.min(...m); }); };
const settle = (b) => { const c = [...corners(b), [b.x, b.z]].map(([x, z]) => road.ground(x, z)), edge = []; for (const t of [0, .25, .5, .75]) { const k = corners(b); k.forEach((p, i) => { const q = k[(i + 1) % 4]; const g = road.ground(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t), k0 = road.section(g.s, g.d); edge.push(g.e - (b.row ? (b.raised ? g.f + .5 : k0?.front ?? g.f) : g.f + (k0?.wall ? 2.5 : 2))); }); }
  if (Math.min(...edge) < 0) return false; const hs = c.map((g) => g.h), lo = Math.min(...hs), hi = Math.max(...hs); if (hi - lo > (b.real ? 9 : b.row ? 7 : 4.6)) return false; if (!houses.every((o) => apart(o, b))) return false; b.y = lo + (hi - lo) * .7 + .2; if (b.row && !b.raised) b.y = b.road + .22; b.base = Math.min(lo, b.y) - .6; houses.push(b); return true; };
const inZone = (x, z) => road.landAt(x, z) > 0;
for (const e of els.filter((e) => e.type === 'way' && e.tags.building && e.geometry)) { const p = e.geometry.map((g) => toXZ(g.lat, g.lon)), cx = p.reduce((a, q) => a + q[0], 0) / p.length, cz = p.reduce((a, q) => a + q[1], 0) / p.length; if (cx < x0 + 40 || cz < z0 + 40 || cx > x0 + (w - 4) * CELL || cz > z0 + (h - 4) * CELL || !inZone(cx, cz)) continue;
  let yaw = 0, m = 0; for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (l > m) { m = l; yaw = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]); } } const U = p.map((q) => q[0] * Math.cos(yaw) + q[1] * Math.sin(yaw)), V = p.map((q) => -q[0] * Math.sin(yaw) + q[1] * Math.cos(yaw)), u = (Math.max(...U) + Math.min(...U)) / 2, v = (Math.max(...V) + Math.min(...V)) / 2, bw = Math.max(...U) - Math.min(...U), bd = Math.max(...V) - Math.min(...V); if (bw < 4 || bd < 3.5 || bw > 70) continue;
  if (settle({ x: u * Math.cos(yaw) - v * Math.sin(yaw), z: u * Math.sin(yaw) + v * Math.cos(yaw), yaw, w: bw, d: bd, floors: Math.min(4, +e.tags['building:levels'] || (bw * bd > 500 ? 1 : 2)), real: 1 })) mapped++; }
// Rows of shops and houses along the road edge (see src/sections.js). kind: 0 house, 1 shop, 2 old tiled house, 3 old arcade
for (const [s0, s1, e, style, share] of ROWS) for (let s = s0; s < Math.min(s1, road.S1 - 4);) {
  const w = style === 'arcade' ? 26 : style === 'old' ? 6 + rand() * 6 : 4.6 + rand() * 5, mid = s + w / 2; if (rand() > share) { s += 5 + rand() * 7; continue; } if (mid + w / 2 > s1 + 3) break;
  const k = road.section(mid, e), raised = style === 'raised', depth = 6 + rand() * 1.2, c = road.centre(mid), bow = Math.abs(road.bend(mid)) * w * w / 8, q = rand(), kind = style === 'arcade' ? 3 : style === 'old' ? (q < .72 ? 2 : q < .86 ? 1 : 0) : raised ? 0 : q < .9 ? 1 : 0;
  const d = (raised ? road.flat(mid, e) + 1.2 + rand() * 2.5 : k.front + .15 + rand() * .5) + bow + depth / 2; settle({ row: 1, raised, gap: raised ? .8 : .04, road: c.y, x: c.x + Math.cos(c.a) * d * e, z: c.z + Math.sin(c.a) * d * e, yaw: c.a + Math.PI / 2, w, d: depth, floors: kind === 3 ? 2 : kind === 2 ? (rand() < .72 ? 1 : 2) : raised ? (rand() < .5 ? 1 : 2) : q < .4 ? 1 : q < .8 ? 2 : 3, kind }); s += w + (raised ? 2 + rand() * 4 : .15 + (rand() < .2 ? rand() * 2.5 : 0)); }
const inRow = houses.filter((b) => b.row).length;
const spots = []; for (const [, s0, s1] of ZONES) for (let s = s0; s < s1; s += 5) for (const e of [-1, 1]) for (let d = 11; d < (s >= 10100 ? 225 : 130); d += 5) { const c = road.centre(s), x = c.x + Math.cos(c.a) * d * e + (rand() - .5) * 3, z = c.z + Math.sin(c.a) * d * e + (rand() - .5) * 3; if (road.landAt(x, z) === 3) spots.push({ x, z, a: c.a, d, k: d + rand() * 14 }); }
spots.sort((a, b) => a.k - b.k);
for (const p of spots) { if (rand() < .35) continue; const g = road.ground(p.x, p.z); if (g.e < p.d - 3 || p.d < g.f + 4 || (g.s >= FROM && road.section(g.s, g.d)?.open && p.d < 34 && g.d < 0 && p.d < 16)) continue; const dx = road.ground(p.x + 4, p.z).h - road.ground(p.x - 4, p.z).h, dz = road.ground(p.x, p.z + 4).h - road.ground(p.x, p.z - 4).h, q = rand(); // long side follows the road, or the slope further back
  const yaw = p.d < 26 || Math.hypot(dx, dz) < .5 ? p.a + Math.PI / 2 + (rand() - .5) * .12 : Math.atan2(dz, dx) + Math.PI / 2 + (rand() - .5) * .2; settle({ x: p.x, z: p.z, yaw, w: 6.8 + rand() * 5.5, d: 5.8 + rand() * 2.6, floors: q < .5 ? 1 : q < .88 ? 2 : 3 }); }
route.houses = houses.map((b) => [r2(b.x), r2(b.z), r2(b.y), r2(b.base), r2(b.yaw, 1000), r2(b.w), r2(b.d), b.floors, b.kind || 0]);

mkdirSync(out, { recursive: true });
writeFileSync(new URL('route.json', out), JSON.stringify(route)); writeFileSync(new URL('land.bin', out), land);
writeFileSync(new URL('ground.bin', out), Buffer.from(ground.buffer));

// --- the wider landscape seen across the valley: heights and cover every 60 m, out to about 4.5 km
{ const play = pts.slice(FROM / DS), C = 60, P = 4500, fx = Math.floor(Math.min(...play.map((p) => p[0])) - P), fz = Math.floor(Math.min(...play.map((p) => p[1])) - P), fw = Math.ceil((Math.max(...play.map((p) => p[0])) + P - fx) / C), fh = Math.ceil((Math.max(...play.map((p) => p[1])) + P - fz) / C), z = 13, M = 2 ** z * 256, T = new Map(), at = (la, lo) => { const r = la * Math.PI / 180; return [(lo + 180) / 360 * M, (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * M]; };
  const a = at(...toLL(fx, fz)), b = at(...toLL(fx + fw * C, fz + fh * C)), jobs = []; for (let i = a[0] >> 8; i <= b[0] >> 8; i++) for (let j = a[1] >> 8; j <= b[1] >> 8; j++) jobs.push([i, j]);
  await Promise.all(jobs.map(async ([i, j]) => { const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${i}/${j}.png`, { headers: UA }); if (!r.ok) throw new Error('Height tile missing'); const { data, info } = await sharp(Buffer.from(await r.arrayBuffer())).raw().toBuffer({ resolveWithObject: true }); T.set(i + '_' + j, { data, c: info.channels }); }));
  const land = await cover(fx, fz, fw, fh, C), H = new Uint16Array(fw * fh), K = new Uint8Array(fw * fh); for (let j = 0; j < fh; j++) for (let i = 0; i < fw; i++) { const x = fx + i * C, zz = fz + j * C, [u, v] = at(...toLL(x, zz)), t = T.get((u >> 8) + '_' + (v >> 8)), o = (((v & 255) * 256) + (u & 255)) * t.c; H[j * fw + i] = Math.max(0, Math.round((t.data[o] * 256 + t.data[o + 1] + t.data[o + 2] / 256 - 32768) * 20)); K[j * fw + i] = land(x, zz); }
  route.far = { x0: fx, z0: fz, w: fw, h: fh, cell: C, scale: 20 }; writeFileSync(new URL('far.bin', out), Buffer.concat([Buffer.from(H.buffer), Buffer.from(K.buffer)])); writeFileSync(new URL('route.json', out), JSON.stringify(route)); console.log(`far landscape ${fw}x${fh}, ${Math.min(...H) / 20} to ${Math.max(...H) / 20} m`); }

// --- report
const len = (pts.length - 1) * DS, grade = y.map((v, i) => i ? (v - y[i - 1]) / DS : 0), rad = pts.map((_, i) => radius(pts, i)).slice(3, -3), move = raw.map((p) => Math.min(...pts.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))));
console.log(`length ${len} m, height ${y[0].toFixed(0)} -> ${y.at(-1).toFixed(0)} m, highest ${Math.max(...y).toFixed(0)}`);
console.log(`steepest down ${(Math.min(...grade) * 100).toFixed(1)}%, up ${(Math.max(...grade) * 100).toFixed(1)}%; tightest bend ${Math.min(...rad).toFixed(1)} m, under 30 m: ${rad.filter((r) => r < 30).length * DS} m (eased ${eased} rounds)`);
console.log(`furthest from the mapped line: ${Math.max(...move).toFixed(1)} m; road vs ground height: worst ${Math.max(...y.map((v, i) => Math.abs(v - rough[i]))).toFixed(1)} m`);
console.log(`walls: left ${(wl.filter(Boolean).length / wl.length * 100).toFixed(0)}%, right ${(wr.filter(Boolean).length / wr.length * 100).toFixed(0)}%, both ${(wl.filter((v, i) => v && wr[i]).length / wl.length * 100).toFixed(0)}%; ground grid ${w}x${h}`);
let close = 1e9, cs; for (let i = 0; i < pts.length; i += 3) for (let j = i + 40; j < pts.length; j += 3) { const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); if (d < close) { close = d; cs = [i * DS, j * DS, (y[i] - y[j]).toFixed(1)]; } } console.log('closest two separate stretches:', close.toFixed(1), 'm at', cs);
console.log(places.map((p) => `${p.name} ${(p.s / 1000).toFixed(1)}km (${p.off} m)`).join(', '));
for (const [n, a, b] of ZONES) { const c = [0, 0, 0, 0]; for (let s = a; s < b; s += 10) for (let d = -120; d <= 120; d += 10) { const p = road.centre(s); c[road.landAt(p.x + Math.cos(p.a) * d, p.z + Math.sin(p.a) * d)]++; } const t = c.reduce((x, y) => x + y); console.log(`${n}: trees ${(c[1] / t * 100).toFixed(0)}%, open ${(c[2] / t * 100).toFixed(0)}%, built ${(c[3] / t * 100).toFixed(0)}%`); }
console.log(`houses ${houses.length}, ${inRow} in rows along the road, ${mapped} from mapped outlines; nearest to the road ${Math.min(...houses.map((b) => Math.min(...corners(b).map((p) => road.ground(...p).e)))).toFixed(1)} m`);
