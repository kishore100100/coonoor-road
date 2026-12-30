// The real Ooty to Coonoor road and the hills around it, read from the files made by tools/build-route.mjs.
// s = metres along the road, d = metres to the right of the centreline. x = east, z = south, y = height above sea level.
import { section, PADS, EXTRA, SIGNED, REAL } from './sections.js';
export { section, START } from './sections.js';
export const HALF = 3.4;
export let S0 = 0, S1 = 0, places = [], houses = [], sides = [];

export function rng(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
}
export const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 7, y * 2.1) * .28 + noise(x * 4.3, y * 4.3 + 3) * .17;
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const STEP = .5, CELL = 40; let X, Y, Z, A, FLAT, WALL, SLOPE, grid, heights, cover, cells, plots, fronts, pads = [], lanes = new Map();
const LANE = 12, laneKey = (x, z) => Math.floor(x / LANE) * 100003 + Math.floor(z / LANE);

export function setRoute(r, bytes, landBytes, side = [], real = []) {
  sides = side; pads = []; lanes = new Map();
  const n = r.x.length, m = (n - 1) * 4 + 1, spline = (v) => { const o = new Float64Array(m); for (let i = 0; i < m; i++) { const k = Math.min(n - 2, i >> 2), t = i / 4 - k, a = v[Math.max(0, k - 1)], b = v[k], c = v[k + 1], d = v[Math.min(n - 1, k + 2)]; o[i] = b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); } return o; };
  X = spline(r.x); Y = spline(r.y); Z = spline(r.z); A = new Float64Array(m); S1 = (m - 1) * STEP; places = r.places;
  for (let i = 0; i < m; i++) { const p = Math.max(0, i - 1), q = Math.min(m - 1, i + 1); let a = Math.atan2(X[q] - X[p], -(Z[q] - Z[p])); if (i) a = A[i - 1] + Math.atan2(Math.sin(a - A[i - 1]), Math.cos(a - A[i - 1])); A[i] = a; }
  const ramp = (f) => Float32Array.from(f, (_, i) => { let v = 0; for (let k = -2; k <= 2; k++) v += +f[clamp(i + k, 0, n - 1)]; return v / 5; });
  const kind = (d, f) => Array.from(r.x, (_, i) => { const q = section(i * r.ds, d); return q ? +!!q.wall : f[i]; });
  WALL = [ramp(kind(-1, r.wallLeft)), ramp(kind(1, r.wallRight))]; FLAT = [-1, 1].map((d) => { const v = Array.from(r.x, (_, i) => section(i * r.ds, d)?.flat ?? 5); return Float32Array.from(v, (_, i) => { let t = 0; for (let k = -5; k <= 5; k++) t += v[clamp(i + k, 0, n - 1)]; return t / 11; }); }); SLOPE = [r.left, r.right]; grid = r.ground; heights = new Uint16Array(bytes); cover = new Uint8Array(landBytes);
  for (const o of side) for (let i = 0; i < n; i++) WALL[o.e < 0 ? 0 : 1][i] *= smooth(o.w / 2 + 2, o.w / 2 + 6, Math.abs(i * r.ds - o.s)); // side roads break through the banks
  cells = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor(r.x[i] / CELL) + ',' + Math.floor(r.z[i] / CELL); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i * 4); }
  pads = PADS.filter((p) => p[0] < S1).map(([s, e, u0, u1, d0, d1, level]) => ({ c: centre(s), e, u0, u1, d0, d1, level })); fronts = [-1, 1].map(() => new Float32Array(n).fill(99)); real = real.filter(standing); fit(real); layLanes();
  houses = (r.houses || []).map(([x, z, y, base, yaw, w, d, floors, kind]) => ({ x, z, y, base, yaw, w, d, floors, kind })); plots = new Map(); const extra = EXTRA.filter((q) => q[0] < S1).map(([s, d, w, dp, floors, sign, paint]) => { const c = centre(s), x = c.x + Math.cos(c.a) * d, z = c.z + Math.sin(c.a) * d; let low = c.y; for (const u of [-1, 1]) for (const v of [-1, 1]) low = Math.min(low, ground(x + Math.sin(c.a) * u * w / 2 + Math.cos(c.a) * v * dp / 2, z - Math.cos(c.a) * u * w / 2 + Math.sin(c.a) * v * dp / 2).h); return { x, z, y: c.y + .12 + Math.abs(c.g) * w / 2, base: low - .5, yaw: c.a - Math.PI / 2, w, d: dp, floors, kind: 1, sign, paint }; });
  houses = houses.filter((b) => { const m = Math.min(b.w, b.d) / 2, t = (Math.abs(b.w * Math.cos(b.yaw)) + Math.abs(b.d)) / 2; if (extra.some((q) => Math.hypot(q.x - b.x, q.z - b.z) < 7)) return false; for (const p of pads) { const q = inPad(p, b.x, b.z), a = b.yaw - p.c.a, U = (Math.abs(b.w * Math.sin(a)) + Math.abs(b.d * Math.cos(a))) / 2, D = (Math.abs(b.w * Math.cos(a)) + Math.abs(b.d * Math.sin(a))) / 2; if (q.u > p.u0 - U && q.u < p.u1 + U && q.d > p.d0 - D && q.d < p.d1 + D) return false; }
    const c = Math.cos(b.yaw), s = Math.sin(b.yaw); for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const u = i * b.w / 4, v = j * b.d / 2; if (onLane(b.x + u * c - v * s, b.z + u * s + v * c, .5)) return false; } return true; }).concat(extra);
  if (real.length) { const own = extra.map((b) => [b.x, b.z, Math.hypot(b.w, b.d) / 2]); houses = houses.filter((b) => extra.includes(b) || !inReal(b.x, b.z)).concat(real.map(outline).filter((b) => !own.some(([x, z, r]) => Math.hypot(b.x - x, b.z - z) < r))); }
  for (const [s, d, sign, paint] of SIGNED) { if (s >= S1) continue; const c = centre(s), x = c.x + Math.cos(c.a) * d, z = c.z + Math.sin(c.a) * d; let b = null, m = 20; for (const q of houses) { const k = Math.hypot(q.x - x, q.z - z); if (k < m && q.sign === undefined) { m = k; b = q; } } if (b) { b.sign = sign; if (paint) b.paint = paint; } }
  for (const b of houses) { const m = Math.hypot(b.w, b.d) / 2 + 3; for (let i = Math.floor((b.x - m) / CELL); i <= (b.x + m) / CELL; i++) for (let j = Math.floor((b.z - m) / CELL); j <= (b.z + m) / CELL; j++) { const k = i + ',' + j; if (!plots.has(k)) plots.set(k, []); plots.get(k).push(b); } }
}
// True where the buildings come from real outlines: within 230 m of the road between the ends of a REAL stretch.
export function inReal(x, z) {
  let m = 230 ** 2, s = -1; for (let i = 0; i < X.length; i += 8) { const q = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (q < m) { m = q; s = i * STEP; } } return REAL.some(([a, b]) => s >= a && s <= b);
}
const middle = (l) => { let x = 0, z = 0, a = 0; const n = l.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; x += l[i] * 2 / n; z += l[i + 1] * 2 / n; a += (l[i] * l[j + 1] - l[j] * l[i + 1]) / 2; } return { x, z, r: Math.sqrt(a) / 2 }; };
// False for an outline that a landmark's own model or a side road already stands on.
const standing = (l) => { const m = middle(l), U = m.r - .5; return !pads.some((p) => { const q = inPad(p, m.x, m.z); return q.u > p.u0 - U && q.u < p.u1 + U && q.d > p.d0 - U && q.d < p.d1 + U; }) && !sides.some((o) => o.p.some(([x, z], i) => { if (!i) return false; const [a, b] = o.p[i - 1], dx = x - a, dz = z - b, t = clamp(((m.x - a) * dx + (m.z - b) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(a + dx * t - m.x, b + dz * t - m.z) < o.w / 2 + .5; })); };
// Fits the level ground beside the road to the real buildings: shops at road level stand on it, houses up on a bank keep the bank in front of them.
function fit(list) {
  const want = FLAT.map((F) => F.slice()), n = want[0].length;
  for (const l of list) {
    const at = []; let e = 99, low = 0; for (let i = 0; i < l.length; i += 2) { const j = (i + 2) % l.length, k = Math.ceil(Math.hypot(l[j] - l[i], l[j + 1] - l[i + 1])); for (let t = 0; t < k; t++) { const g = ground(l[i] + (l[j] - l[i]) * t / k, l[i + 1] + (l[j + 1] - l[i + 1]) * t / k); if (g.e > 30) { if (g.e > 60 && !at.length) { i = l.length; break; } continue; } at.push(g); if (g.e < e) { e = g.e; low = g; } } }
    if (e > 15) continue; const k = low.d < 0 ? 0 : 1, F = FLAT[k][Math.round(low.s / 2)], q = section(low.s, low.d), near = at.filter((g) => g.e < e + 5 && Math.sign(g.d) === Math.sign(low.d)).map((g) => g.s / 2), a = Math.floor(Math.min(...near)), b = Math.ceil(Math.max(...near)), slope = SLOPE[k][Math.round(low.s / 2)], bank = !!q?.wall; if (q?.drop) continue;
    const street = bank ? e < 6.2 || e < F - 1.5 : e < F + 1 || Math.abs(slope) * (e - F) < 1.6; if (!street && !(bank && e < F + .8)) continue;
    for (let i = Math.max(0, a - 4); i <= Math.min(n - 1, b + 4); i++) if (street) { want[k][i] = Math.max(want[k][i], e + 1.6); if (bank && F < 12) WALL[k][i] *= smooth(0, 4, Math.max(a - i, i - b)); } else want[k][i] = Math.min(want[k][i], Math.max(5, e - .8));
  }
  FLAT = want.map((v) => Float32Array.from(v, (_, i) => { let t = 0; for (let k = -2; k <= 2; k++) t += v[clamp(i + k, 0, n - 1)]; return t / 5; }));
}
// A building from its real outline: poly = corners, front = the walls that face the road. x, z, yaw, w, d = the box around it.
function outline(flatList) {
  const p = []; for (let i = 0; i < flatList.length; i += 2) p.push([flatList[i], flatList[i + 1]]); const n = p.length, walls = p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, l, nx: (b[1] - a[1]) / l, nz: (a[0] - b[0]) / l, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2 }; });
  const long = walls.reduce((a, b) => b.l > a.l ? b : a), yaw = Math.atan2(long.b[1] - long.a[1], long.b[0] - long.a[0]), c = Math.cos(yaw), k = Math.sin(yaw), U = p.map((q) => q[0] * c + q[1] * k), V = p.map((q) => q[1] * c - q[0] * k), mid = (v) => (Math.max(...v) + Math.min(...v)) / 2, size = (v) => Math.max(...v) - Math.min(...v), x = mid(U) * c - mid(V) * k, z = mid(U) * k + mid(V) * c;
  let area = 0; p.forEach((q, i) => { const m = p[(i + 1) % n]; area += (q[0] * m[1] - m[0] * q[1]) / 2; });
  let e = 99, low = 1e9; for (const w of walls) { const g = ground(w.x, w.z); w.e = g.e; w.h = g.h; if (g.e < 60) { const m = centre(g.s), dx = m.x - w.x, dz = m.z - w.z; w.face = (dx * w.nx + dz * w.nz) / (Math.hypot(dx, dz) || 1); } else w.face = 0; low = Math.min(low, g.h, ground(...w.a).h); if (w.face > .6) e = Math.min(e, w.e); 
    for (let t = 0; t <= w.l; t += 1) { const q = ground(w.a[0] + (w.b[0] - w.a[0]) * t / w.l, w.a[1] + (w.b[1] - w.a[1]) * t / w.l); if (q.e < 20) for (let i = -1; i <= 1; i++) { const F = fronts[q.d < 0 ? 0 : 1], j = clamp(Math.round(q.s / 2) + i, 0, F.length - 1); F[j] = Math.min(F[j], q.e); } } }
  const front = walls.filter((w) => w.face > .6 && w.l > 2.6 && w.e < e + 3), best = front.length ? front : [walls.reduce((a, b) => b.l > 2.6 && b.face > a.face ? b : a)], g = ground(best[0].x, best[0].z), here = g.e < 40 ? section(g.s, g.d) : null, street = !here?.drop && e < 15 && g.e < g.f + 1.5, q = hash(x, z), shed = area < 24;
  const floors = shed || (here?.single && e < 25) ? 1 : street ? (q < .5 ? 1 : 2) : area > 260 || g.e < 25 ? (q < .5 ? 1 : 2) : q < .45 ? 1 : q < .88 ? 2 : 3, y = street ? centre(g.s).y + .14 : Math.max(g.h, low + (Math.max(...walls.map((w) => w.h)) - low) * .6) + .2;
  return { x, z, y, base: Math.min(low, y) - .6, yaw, w: size(U), d: size(V), floors, kind: 0, real: true, poly: p, walls, front: best, street, shed, area };
}
// True where a real building stands at the road edge, so rails and low walls stop there.
export const built = (s, d) => frontage(s, d) < flat(s, d) + 1;
// Distance from the centreline to the nearest real building on this side (99 = none).
export const frontage = (s, d) => fronts ? fronts[d < 0 ? 0 : 1][clamp(Math.round(s / 2), 0, fronts[0].length - 1)] : 99;
const inPad = (p, x, z) => { const dx = x - p.c.x, dz = z - p.c.z; return { u: dx * Math.sin(p.c.a) - dz * Math.cos(p.c.a), d: (dx * Math.cos(p.c.a) + dz * Math.sin(p.c.a)) * p.e }; };
const outPad = (p, q) => Math.hypot(Math.max(p.u0 - q.u, 0, q.u - p.u1), Math.max(p.d0 - q.d, 0, q.d - p.d1));
// Side roads: points every 2 m, with an even slope that starts level with the main road.
function layLanes() {
  for (const o of sides) {
    const raw = []; let left = 0, dist = 0; for (let i = 1; i < o.p.length; i++) { const [ax, az] = o.p[i - 1], [bx, bz] = o.p[i], l = Math.hypot(bx - ax, bz - az); while (left < l) { raw.push([ax + (bx - ax) * left / l, az + (bz - az) * left / l]); left += 2; } left -= l; }
    o.pts = []; let away = false; for (const [x, z] of raw) { const g = ground(x, z); if (away && g.e < g.f + 1.5) break; away ||= g.e > g.f + 4; const m = centre(g.s); o.pts.push({ x, z, e: g.e, y: g.e < g.f ? m.y - .02 * Math.min(g.e, HALF) : g.h, q: dist, w: o.w * (1 + .9 * (1 - smooth(3, 12, dist))) }); dist += 2; }
    const Pt = o.pts, mean = Pt.map((p, i) => { let t = 0, k = 0; for (let j = Math.max(0, i - 5); j <= Math.min(Pt.length - 1, i + 5); j++) { t += Pt[j].y; k++; } return t / k; });
    for (let i = 1; i < Pt.length; i++) { const p = Pt[i], b = p.q < 7 ? p.y : mean[i], a = Pt[i - 1].y; if (p.e > 5) p.y = clamp(b, a - (p.q < 12 ? .16 : .34), a + (p.q < 12 ? .16 : .34)); }
    for (let i = 0; i < Pt.length; i++) { const a = Pt[Math.max(0, i - 1)], b = Pt[Math.min(Pt.length - 1, i + 1)]; Pt[i].a = Math.atan2(b.x - a.x, -(b.z - a.z)); }
  }
  for (const o of sides) for (const p of o.pts) { const m = p.w / 2 + 9, seen = new Set(); for (let i = -1; i <= 1; i += .5) for (let j = -1; j <= 1; j += .5) seen.add(laneKey(p.x + i * m, p.z + j * m)); for (const k of seen) { if (!lanes.has(k)) lanes.set(k, []); lanes.get(k).push(p); } }
}
const onLane = (x, z, m) => { for (const p of lanes.get(laneKey(x, z)) || []) if (Math.hypot(p.x - x, p.z - z) < p.w / 2 + m) return true; return false; };
// True where a side road or a shop stands at the road edge, so rails, low walls and parked vehicles leave a gap.
export const gap = (s, e, m = 0) => sides.some((o) => o.e === e && Math.abs(o.s - s) < o.w * .95 + 1.5 + m) || EXTRA.some((q) => Math.sign(q[1]) === e && Math.abs(q[0] - s) < q[2] / 2 + m);
export async function loadRoute(base) {
  const get = async (f) => { const r = await fetch(base + f); if (!r.ok) throw new Error('Could not load ' + f); return r; };
  const [a, b, c, d, e] = await Promise.all([get('route.json').then((r) => r.json()), get('ground.bin').then((r) => r.arrayBuffer()), get('land.bin').then((r) => r.arrayBuffer()), get('side.json').then((r) => r.json()), get('buildings.json').then((r) => r.json())]); setRoute(a, b, c, d, e.list); return a;
}
export function centre(s) {
  const f = clamp(s / STEP, 0, X.length - 1.001), i = Math.floor(f), t = f - i, over = s - clamp(s, 0, S1), a = A[i] + (A[i + 1] - A[i]) * t;
  return { x: X[i] + (X[i + 1] - X[i]) * t + Math.sin(a) * over, z: Z[i] + (Z[i + 1] - Z[i]) * t - Math.cos(a) * over, y: Y[i] + (Y[i + 1] - Y[i]) * t, a, g: (Y[i + 1] - Y[i]) / STEP };
}
// How sharply the road turns at s, in 1/metres (positive = right).
export const bend = (s) => (centre(s + 3).a - centre(s - 3).a) / 6;
const along = (v, s) => { const f = clamp(s / 2, 0, v.length - 1.001), i = Math.floor(f); return v[i] + (v[i + 1] - v[i]) * (f - i); };
// 1 where the hill side has a stone wall, 0 where there is a parapet.
export const walled = (s, d) => along(WALL[d < 0 ? 0 : 1], s);
// How far the level ground reaches on this side before the hill or the drop begins.
export const flat = (s, d) => along(FLAT[d < 0 ? 0 : 1], s);
export const wallTop = (s, d) => { const w = walled(s, d), q = w && section(s, d)?.wall; if (q === 'plaster' || q === 'stripes') return w * (q === 'stripes' ? 1.9 : 1.55); if (q === 'earth' || q === 'rock') return w * (1.3 + clamp(along(SLOPE[d < 0 ? 0 : 1], s) * 3.2, 0, 2) + (noise(s * .07, 4) - .4) * 1.6 + noise(s * .6, 9) * .4); return w && w * (.75 + clamp(along(SLOPE[d < 0 ? 0 : 1], s) * 1.9, 0, 1.1) + noise(s * .11, 4 + Math.sign(d)) * .6 + noise(s * 1.7, 9) * .08); };

// Ground height relative to the road's centre height.
export function profile(s, d) {
  const e = Math.abs(d), camber = -.02 * Math.min(e, HALF); if (e <= HALF) return camber;
  const w = walled(s, d), F = flat(s, d); if (e < F) return camber + noise(s * .8, e * 2) * .05;
  const x = e - F, g = along(SLOPE[d < 0 ? 0 : 1], s), up = Math.min(1, x / .25) * Math.max(0, wallTop(s, d) - .06) + clamp(g, .12, .9) * x * w, down = clamp(g, -.8, .12) * x * smooth(0, 5, x) * (1 - w) - (section(s, d)?.drop || 0) * smooth(0, 3.5, x);
  return camber + up + down + (fbm(s * .09, d * .09) - .5) * Math.min(x * .4, 4) + (noise(s * .7, d * .7) - .5) * .22 * smooth(0, 1, x);
}
// Height of the mapped hillside, smoothed between the 12 m samples.
function hill(x, z) {
  const u = clamp((x - grid.x0) / grid.cell, 1, grid.w - 2.01), v = clamp((z - grid.z0) / grid.cell, 1, grid.h - 2.01), i = Math.round(u), j = Math.round(v), f = u - i, g = v - j;
  const a = [.5 * (.5 - f) ** 2, .75 - f * f, .5 * (.5 + f) ** 2], b = [.5 * (.5 - g) ** 2, .75 - g * g, .5 * (.5 + g) ** 2]; let h = 0;
  for (let q = 0; q < 3; q++) for (let p = 0; p < 3; p++) h += heights[(j + q - 1) * grid.w + i + p - 1] * a[p] * b[q]; return h / grid.scale + grid.base;
}
// Ground height anywhere: the shaped road edge close by, blending into the mapped hills. e = distance to the nearest road.
export function ground(x, z) {
  const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL), runs = [];
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const k of cells.get(i + ',' + j) || []) {
    const q = (X[k] - x) ** 2 + (Z[k] - z) ** 2; if (q > 1600) continue; const r = runs.find((r) => Math.abs(r.k - k) < 100); if (!r) runs.push({ k, q }); else if (q < r.q) { r.k = k; r.q = q; }
  }
  let W = 0, sum = 0, kk = 0, best = { e: 99, s: 0, d: 0, f: 5 };
  for (const r of runs) {
    let s = r.k * STEP; for (let i = 0; i < 2; i++) { const c = centre(s); s += clamp((x - c.x) * Math.sin(c.a) - (z - c.z) * Math.cos(c.a), -1.5, 1.5); } s = clamp(s, 0, S1);
    const c = centre(s), side = (x - c.x) * Math.cos(c.a) + (z - c.z) * Math.sin(c.a), d = (Math.sign(side) || 1) * Math.hypot(x - c.x, z - c.z), e = Math.abs(d), F = flat(s, d), f = 1 - smooth(F + 3, 38, e); if (e < best.e) best = { e, s, d, f: F };
    if (f > 0) { const k = f / (e ** 4 + 1); W = Math.max(W, f); sum += (c.y + profile(s, d)) * k; kk += k; }
  }
  best.h = W < 1 ? (hill(x, z) + (fbm(x * .09, z * .09) - .5) * 2.4) * (1 - W) : 0; if (kk) best.h += sum / kk * W;
  for (const p of pads) { if (p.level === undefined) continue; const q = inPad(p, x, z), o = outPad(p, q); if (o < 13) { const k = (1 - smooth(0, 13, o)) * smooth(best.f + .3, best.f + 4.5, best.e); best.h += (p.c.y + p.level - best.h) * k; } }
  const near = lanes.get(laneKey(x, z)); if (near) { let m = 99, t = 0, k = 0; for (const p of near) { const q = Math.hypot(p.x - x, p.z - z), f = 1 / (q ** 4 + .5); m = Math.min(m, q - p.w / 2); t += p.y * f; k += f; } if (m < 8) best.h += (t / k - best.h) * (1 - smooth(2.2, 8, m)) * smooth(best.f - 1.5, best.f + 1, best.e); }
  return best;
}
// What the satellite map shows here: 0 = not covered (forest), 1 = trees, 2 = open slope, 3 = built up. Edges are roughened so the 12 m squares don't show.
export function landAt(x, z) {
  const i = Math.round((x + (noise(x * .11, z * .11) - .5) * 13 - grid.x0) / grid.cell), j = Math.round((z + (noise(x * .11 + 40, z * .11) - .5) * 13 - grid.z0) / grid.cell); return i < 0 || j < 0 || i >= grid.w || j >= grid.h ? 0 : cover[j * grid.w + i];
}
// True inside a house or within m metres of its walls.
export function nearHouse(x, z, m = 1) {
  if (onLane(x, z, m)) return true; for (const p of pads) if (outPad(p, inPad(p, x, z)) < m) return true;
  for (const b of plots.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || []) { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), u = (x - b.x) * c + (z - b.z) * s, v = (z - b.z) * c - (x - b.x) * s; if (Math.abs(u) < b.w / 2 + m && Math.abs(v) < b.d / 2 + m) return true; } return false;
}
export function place(s, d, lift = 0) {
  const c = centre(s), x = c.x + Math.cos(c.a) * d, z = c.z + Math.sin(c.a) * d;
  return [x, (Math.abs(d) <= flat(s, d) ? c.y + profile(s, d) : ground(x, z).h) + lift, z];
}
// Converts a world position to road coordinates, searching near a known distance along the road.
export function locate(x, z, near) {
  let s = near; for (let i = 0; i < 6; i++) { const c = centre(s); s += clamp((x - c.x) * Math.sin(c.a) - (z - c.z) * Math.cos(c.a), -8, 8); }
  const c = centre(s); return { s, d: (x - c.x) * Math.cos(c.a) + (z - c.z) * Math.sin(c.a), a: c.a };
}
