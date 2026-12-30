// The driving display: a map of the road around the car, turned so that ahead is up, with the real side roads and buildings;
// how far along the route the car is; the next place; the next bend; and the rev counter.
// Also shown on the car's own screen. The map data comes from OpenStreetMap and Overture Maps, which must be credited.
import { S1, START, centre, bend, houses, sides } from './road.js';
const $ = (id) => document.getElementById(id), text = (el, t) => { if (el.textContent !== t) el.textContent = t; }, FAR = 190;
export class RouteMap {
  constructor() { this.c = $('map').querySelector('canvas'); this.g = this.c.getContext('2d'); this.stops = []; this.near = []; this.at = null; this.last = ''; this.call = null; }
  // stops: [{ name, s }], with marks on the progress line
  places(stops) { this.stops = stops; for (const p of stops) { const m = document.createElement('s'); m.style.left = (p.s - START) / (S1 - START) * 100 + '%'; $('way').append(m); } }
  show(car) {
    const left = Math.max(0, S1 - 150 - car.s) / 1000, p = this.stops.find((p) => p.s > car.s), d = p ? (p.s - car.s) / 1000 : left; text($('nName'), p ? p.name : 'Coonoor'); text($('nDist'), d.toFixed(1) + ' km'); text($('togo'), `Coonoor ${left.toFixed(1)} km`); this.bends(car);
    const key = [car.x * 2, car.z * 2, car.a * 60].map(Math.round).join(); if (key === this.last) return false; this.last = key; $('way').firstElementChild.style.width = (car.s - START) / (S1 - START) * 100 + '%';
    if (!this.at || Math.hypot(this.at.x - car.x, this.at.z - car.z) > 30) { this.at = { x: car.x, z: car.z }; this.near = houses.filter((b) => Math.hypot(b.x - car.x, b.z - car.z) < FAR + 40); }
    const g = this.g, W = this.c.width, H = this.c.height, k = 1.55, ink = '#10181a', road = (pts, w, col) => { g.beginPath(); for (const q of pts) g.lineTo(q.x, q.z); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.translate(W / 2, H * .7); g.scale(k, k); g.rotate(-car.a); g.translate(-car.x, -car.z); g.lineJoin = g.lineCap = 'round';
    g.fillStyle = '#8d9a9c'; g.beginPath(); for (const b of this.near) { if (b.poly) b.poly.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); else { const c = Math.cos(b.yaw), n = Math.sin(b.yaw); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([i, j], q) => { const u = i * b.w / 2, v = j * b.d / 2; g[q ? 'lineTo' : 'moveTo'](b.x + u * c - v * n, b.z + u * n + v * c); }); } g.closePath(); } g.fill();
    for (const o of sides) if (Math.abs(o.s - car.s) < 700) road(o.pts, 5, '#c3cbcc');
    const run = (a, b) => { const l = []; for (let s = Math.max(0, a); s <= Math.min(S1, b); s += 5) l.push(centre(s)); return l; }, all = run(car.s - 320, car.s + 420); road(all, 13, ink); road(all, 9, '#fff'); const done = run(Math.max(START, car.s - 320), car.s); if (done.length > 1) road([...done, centre(car.s)], 9, '#ffcf1a');
    for (const q of this.stops) if (Math.abs(q.s - car.s) < 420) { const c = centre(q.s); g.beginPath(); g.arc(c.x, c.z, 8, 0, 7); g.fillStyle = '#ffcf1a'; g.fill(); g.lineWidth = 3; g.strokeStyle = ink; g.stroke(); }
    g.setTransform(1, 0, 0, 1, W / 2, H * .7); g.beginPath(); g.moveTo(0, -19); g.lineTo(14, 15); g.lineTo(0, 7); g.lineTo(-14, 15); g.closePath(); g.lineWidth = 6; g.strokeStyle = ink; g.stroke(); g.fillStyle = '#ff4b3a'; g.fill();
    g.setTransform(1, 0, 0, 1, W - 34, 36); g.rotate(-car.a); g.beginPath(); g.moveTo(0, -24); g.lineTo(7, -9); g.lineTo(-7, -9); g.fillStyle = '#fff'; g.fill(); g.font = '700 22px Bahnschrift, system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 0, 5);
    return true;
  }
  // Calls out the next real bend, like a rally co-driver.
  bends(car) {
    const el = $('bend'); if (this.call && car.s > this.call.s + 4) this.call = null;
    if (!this.call && car.u > 2) for (let s = car.s + 12; s < Math.min(S1 - 160, car.s + 130); s += 4) { const k = bend(s); if (Math.abs(k) < 1 / 42) continue; let top = Math.abs(k), turn = 0; for (let q = s; q < s + 90 && bend(q) * k > 0 && Math.abs(bend(q)) > 1 / 90; q += 4) { top = Math.max(top, Math.abs(bend(q))); turn += Math.abs(bend(q)) * 4; } if (turn < .42) { s += 8; continue; } this.call = { s, left: k < 0, tight: top > 1 / 22, name: turn > 1.9 ? 'Hairpin' : top > 1 / 22 ? 'Sharp' : 'Bend' }; break; }
    const c = this.call; el.classList.toggle('on', !!c); if (!c) return; el.classList.toggle('left', c.left); el.classList.toggle('tight', c.tight); text(el.children[1], c.name === 'Bend' ? `Bend ${c.left ? 'left' : 'right'}` : `${c.name} ${c.left ? 'left' : 'right'}`); text(el.children[2], Math.max(0, Math.round((c.s - car.s) / 10) * 10) + ' m');
  }
}
// The rev counter: a scale drawn for each car's own engine, from 7 o'clock round to 5 o'clock.
const A0 = -135, SWEEP = 270;
export class Dial {
  constructor() { this.rpm = this.v = this.g = null; }
  car(type) {
    const max = this.max = Math.ceil(type.redline / 1000 + .5) * 1000, turn = (r) => (A0 + r / max * SWEEP) * Math.PI / 180, P = (r, R) => `${(100 + Math.sin(turn(r)) * R).toFixed(1)} ${(100 - Math.cos(turn(r)) * R).toFixed(1)}`, xy = (r, R) => P(r, R).split(' '), arc = (a, b, R, c) => `<path class="${c}" d="M${P(a, R)}A${R} ${R} 0 ${(b - a) / max * SWEEP > 180 ? 1 : 0} 1 ${P(b, R)}"/>`; let out = arc(0, max, 92, '') + arc(type.redline, max, 89, 'red'); this.red = type.redline;
    for (let r = 0; r <= max; r += 250) { const big = r % 1000 === 0, [a, b] = xy(r, 92), [c, d] = xy(r, big ? 81 : 87); out += `<line class="${big ? '' : 'small'}${r >= type.redline ? ' hot' : ''}" x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`; if (big) { const [x, y] = xy(r, 70); out += `<text x="${x}" y="${y}">${r / 1000}</text>`; } }
    $('dial').innerHTML = out; this.rpm = null;
  }
  show(car, gear) { const r = Math.round(car.rpm / 20) * 20, v = Math.round(car.kmh); if (r !== this.rpm) { this.rpm = r; $('needle').style.transform = `rotate(${A0 + Math.min(1, r / this.max) * SWEEP}deg)`; $('gear').classList.toggle('hot', r > this.red - 250); } if (v !== this.v) $('kmh').textContent = this.v = v; if (gear !== this.g) $('gear').textContent = this.g = gear; }
}
