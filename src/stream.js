// Builds the road and hills around the car a little at a time, and removes what has been left behind.
import * as THREE from 'three';
import { S1, START, centre } from './road.js';
import { SQUARE, FAR, near } from './landscape.js';
import { CHUNK, TILE } from './world.js';
import { PATCH } from './village.js';

const REACH = 215; // metres of detailed scenery; the simpler landscape in landscape.js takes over beyond this
export class Stream {
  constructor(scene, world, forest, village, roadside, land) { Object.assign(this, { scene, world, forest, village, roadside, land, live: new Map(), x: 1e9, z: 1e9, changed: false }); this.mids = Array.from({ length: Math.ceil(S1 / CHUNK) }, (_, k) => centre((k + .5) * CHUNK)); }
  want(x, z) {
    this.x = x; this.z = z; near.value.set(x, z); const list = [], put = (key, d, make) => list.push({ key, d, make });
    this.mids.forEach((m, k) => { const d = Math.hypot(m.x - x, m.z - z) - CHUNK / 2; if (d < REACH) { put('r' + k, d - 60, (a) => this.world.road(k, a)); if ((k + 1) * CHUNK > START) put('d' + k, d - 25, (a) => this.roadside.dress(k, a)); if (d < 110) put('p' + k, d, (a) => this.forest.plants(k, a)); } });
    for (let i = Math.floor((x - REACH) / TILE); i <= (x + REACH) / TILE; i++) for (let j = Math.floor((z - REACH) / TILE); j <= (z + REACH) / TILE; j++) {
      const d = Math.hypot(Math.max(0, Math.abs((i + .5) * TILE - x) - TILE / 2), Math.max(0, Math.abs((j + .5) * TILE - z) - TILE / 2)); if (d < REACH) { put(`h${i},${j}`, d - 30, (a) => this.world.hills(i, j, a)); put(`t${i},${j}`, d, (a) => this.forest.trees(i, j, a)); put(`b${i},${j}`, d - 20, (a) => this.village.homes(i, j, a)); }
    }
    for (let i = Math.floor((x - 100) / PATCH); i <= (x + 100) / PATCH; i++) for (let j = Math.floor((z - 100) / PATCH); j <= (z + 100) / PATCH; j++) { const d = Math.hypot((i + .5) * PATCH - x, (j + .5) * PATCH - z); if (d < 110) put(`e${i},${j}`, d, (a) => this.village.tea(i, j, a)); }
    for (let i = Math.floor((x - FAR) / SQUARE); i <= (x + FAR) / SQUARE; i++) for (let j = Math.floor((z - FAR) / SQUARE); j <= (z + FAR) / SQUARE; j++) { const d = Math.hypot((i + .5) * SQUARE - x, (j + .5) * SQUARE - z); if (d < FAR) put(`w${i},${j}`, d + 100, (a) => this.land.woods(i, j, a)); }
    const keep = new Set(list.map((l) => l.key)); for (const [k, v] of this.live) if (!keep.has(k)) { this.drop(v); this.live.delete(k); }
    this.todo = list.filter((l) => !this.live.get(l.key)?.done).sort((a, b) => b.d - a.d);
  }
  drop(v) { for (const m of v.items) { this.scene.remove(m); m.traverse((o) => { if (o.isInstancedMesh) o.dispose(); else if (o.geometry && o.userData.own) { o.geometry.dispose(); if (o.material.map?.isCanvasTexture && !o.userData.keep) { o.material.map.dispose(); o.material.dispose(); } } }); } }
  // Works for up to ms milliseconds.
  work(ms) {
    const end = performance.now() + ms;
    while (this.todo?.length) {
      const j = this.todo.at(-1); let v = this.live.get(j.key);
      if (!v) { v = { items: [], done: false }; v.gen = j.make((m) => { v.items.push(m); m.visible = false; this.scene.add(m); this.changed = this.dirty = true; }); this.live.set(j.key, v); }
      if (v.gen.next().done) { v.done = true; this.todo.pop(); } if (performance.now() > end) break;
    }
  }
  update(x, z, quality, ms = 4) {
    if (Math.hypot(x - this.x, z - this.z) > 12) { this.want(x, z); this.dirty = true; } this.work(ms);
    if (!this.dirty && this.q === quality && Math.hypot(x - this.vx, z - this.vz) < 2) return; this.dirty = false; this.q = quality; this.vx = x; this.vz = z;
    for (const v of this.live.values()) for (const m of v.items) { const u = m.userData, b = m.isInstancedMesh ? m.boundingSphere.radius : 40; m.visible = Math.hypot(m.position.x - x, m.position.z - z) - b < (u.far || quality.far); if (u.full) m.count = Math.ceil(u.full * quality.plants); }
  }
  get busy() { return !!this.todo?.length; }
}
