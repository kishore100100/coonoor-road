import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { S1, centre, place, ground, walled, wallTop, flat, section, START, noise, fbm, rng, landAt, nearHouse } from './road.js';
import { TREES } from './sections.js';
import { grassy, tex, instanced, NOISE_GLSL, CHUNK, TILE } from './world.js';

export const wind = { value: 0 }; const W3 = [1, 1, 1];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Sickle-shaped blue gum leaves hanging from a twig, drawn once and used on every leaf card.
function leafTexture() {
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), r = rng(11);
  const cols = ['#4f6647', '#5f7653', '#718662', '#839672', '#42583f', '#7d7a4c', '#8d6a48'];
  const twig = (x, y, a, len, w) => {
    for (let i = 0, n = Math.round(len / 9); i < n; i++) {
      const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9; g.strokeStyle = '#5a4634'; g.lineWidth = w * (1 - i / n) + 1; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      x = nx; y = ny; a += (Math.PI / 2 - a) * .05 + (r() - .5) * .16;
      if (i > 1) for (let k = 0; k < 2; k++) {
        const L = 38 + r() * 46, W = 3 + r() * 3.2, b = Math.PI / 2 + (r() - .5) * 1.5, bend = (r() - .5) * 30;
        g.save(); g.translate(x, y); g.rotate(b); g.fillStyle = cols[Math.floor(Math.pow(r(), 1.3) * cols.length)];
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .4, -W + bend, L, bend * .6); g.quadraticCurveTo(L * .4, W + bend, 0, 0); g.fill();
        g.strokeStyle = 'rgba(190,195,150,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * .4, bend, L, bend * .6); g.stroke(); g.restore();
      }
    }
  };
  for (let i = 0; i < 6; i++) twig(N * (.3 + r() * .4), 6 + r() * 60, Math.PI * (.1 + .8 * (i + r() * .6) / 5.6), 130 + r() * 250, 4);
  const im = g.getImageData(0, 0, N, N), p = im.data;
  for (let i = 0; i < p.length; i += 4) if (p[i + 3] < 8) { p[i] = 92; p[i + 1] = 110; p[i + 2] = 80; }
  const t = new THREE.DataTexture(new Uint8Array(p.buffer), N, N); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

function tube(out, pts, rad, sides, vStart, tint) {
  const base = out.pos.length / 3; let v = vStart; const up = V(0, 1, 0), right = V(1, 0, 0);
  for (let i = 0; i < pts.length; i++) {
    const dir = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
    const a = Math.abs(dir.y) > .95 ? right : up, x = a.clone().cross(dir).normalize(), y = dir.clone().cross(x);
    if (i) v += pts[i].distanceTo(pts[i - 1]) / 2.4;
    for (let k = 0; k <= sides; k++) {
      const t = k / sides * Math.PI * 2, n = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t));
      const f = rad[i] * (i === 0 && sides > 6 ? 1 + .22 * Math.sin(t * 4 + 1) : 1);
      out.pos.push(pts[i].x + n.x * f, pts[i].y + n.y * f, pts[i].z + n.z * f); out.nor.push(n.x, n.y, n.z);
      out.uv.push(k / sides * Math.max(1, Math.round(rad[0] * 5)), v); const c = tint(pts[i].y); out.col.push(c[0], c[1], c[2]);
    }
  }
  const w = sides + 1; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sides; k++) { const a = base + i * w + k, b = a + w; out.idx.push(a, a + 1, b, b, a + 1, b + 1); }
}
const blank = () => ({ pos: [], nor: [], uv: [], col: [], idx: [] });
function geom(o) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.col, 3)); g.setIndex(o.idx); return g;
}

// One blue gum: tall bare trunk, pale higher up, with an open, drooping crown.
function gum(seed) {
  const r = rng(seed), H = 25 + r() * 13, R = .26 + r() * .24, wood = blank(), leaf = blank(), trunk = [], rad = [], lean = (r() - .5) * 2.4, lz = (r() - .5) * 2.4, ph = r() * 6;
  const tint = (y) => { const t = Math.min(1, Math.max(0, (y - 3) / 12)); return [t, t, t]; };
  for (let i = 0; i <= 15; i++) { const t = Math.pow(i / 15, 1.35); trunk.push(V(lean * t * t + Math.sin(t * 5 + ph) * .28 * t, H * t, lz * t * t + Math.cos(t * 4 + ph) * .25 * t)); rad.push(R * Math.pow(1 - t * .93, .85) * (1 + .75 * Math.exp(-t * 60))); }
  tube(wood, trunk, rad, 10, 0, tint);
  const at = (t) => { const f = Math.pow(t, 1 / 1.35) * 15, i = Math.min(14, Math.floor(f)); return trunk[i].clone().lerp(trunk[i + 1], f - i); };
  const mid = at(.78);
  const card = (p, size, yaw) => {
    const b = leaf.pos.length / 3, dx = Math.cos(yaw), dz = Math.sin(yaw), tilt = (r() - .5) * 1.7;
    for (const [u, v] of [[-.5, 0], [.5, 0], [-.5, 1], [.5, 1]]) {
      const q = V(p.x + dx * u * size - dz * tilt * v * size * .5, p.y + size * .1 - v * size * .92, p.z + dz * u * size + dx * tilt * v * size * .5);
      const n = q.clone().sub(mid); n.y = n.y * .5 + 1.5; n.normalize();
      leaf.pos.push(q.x, q.y, q.z); leaf.nor.push(n.x, n.y, n.z); leaf.uv.push(u + .5, v); const k = .55 + r() * .75; leaf.col.push(k, k, k * .95);
    }
    leaf.idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  };
  const limbs = 11 + Math.floor(r() * 5);
  for (let i = 0; i < limbs; i++) {
    const t = .5 + .48 * (i + r() * .7) / limbs, a = i * 2.4 + r(), L = (1.1 - t) * 9 + 1.6 + r() * 1.6, p0 = at(t), pts = [p0], rise = .75 + r() * .5, rr = R * Math.pow(1 - t * .93, .85) * .55;
    for (let k = 1; k <= 4; k++) { const f = k / 4; pts.push(V(p0.x + Math.cos(a + f * .3) * L * f * .8, p0.y + L * (rise * f - .32 * f * f), p0.z + Math.sin(a + f * .3) * L * f * .8)); }
    tube(wood, pts, [rr, rr * .75, rr * .52, rr * .33, .012], 5, 0, tint);
    for (let k = 2; k <= 4; k++) for (let c = 0; c < 8; c++) { const p = pts[k]; card(V(p.x + (r() - .5) * 2.9, p.y + (r() - .35) * 2.3, p.z + (r() - .5) * 2.9), 1.1 + r() * 1.5, r() * 6.3); }
  }
  for (let c = 0; c < 20; c++) { const p = at(.88 + r() * .11); card(V(p.x + (r() - .5) * 2.4, p.y + r() * 1.6, p.z + (r() - .5) * 2.4), 1 + r() * 1.1, r() * 6.3); }
  return [geom(wood), geom(leaf)];
}

export function foliage(mat, sway) {
  mat.customProgramCacheKey = () => 'leaf' + sway;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = wind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 ip=instanceMatrix[3].xyz; float w=sin(uWind*1.3+ip.x*.4+position.y*.6+position.x)*.6+sin(uWind*2.9+ip.z+position.z*1.7)*.4; transformed.xz+=w*${sway.toFixed(3)}*vec2(1.,.6); }`);
    // Light coming through the leaves when looking towards the sun.
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);nonPerturbedNormal=normal;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      { float b=pow(max(dot(-normalize(vViewPosition),directionalLights[0].direction),0.),3.);
        #ifdef USE_SHADOWMAP
        b*=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,1.,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
        #endif
        reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.1,1.15,.55)*directionalLights[0].color*b*.6; }
      #endif`);
  };
  return mat;
}

// Bracken: arching fronds with a drawn, feathery leaf texture.
function frondTexture() {
  const w = 256, h = 512, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), r = rng(21);
  for (let i = 0; i < 30; i++) { const y = 20 + i * 16, t = 1 - i / 30, L = 118 * Math.pow(Math.sin(Math.PI * Math.min(1, .16 + (1 - t) * .5 + .02)), .8) * (i < 4 ? .35 + i * .16 : 1);
    for (const e of [-1, 1]) for (let k = 0; k < 15; k++) { const q = k / 15, x = w / 2 + e * L * q, yy = y - q * 26 * -1 - q * 34, s = (1 - q * .85) * 12.5; g.fillStyle = ['#46582a', '#52652f', '#3a4c24', '#66713a'][Math.floor(r() * 4)];
      for (const v of [-1, 1]) { g.save(); g.translate(x, yy); g.rotate(e * .35 * v + (v > 0 ? 0 : Math.PI)); g.beginPath(); g.ellipse(0, s * .5, 3.3, s * .62, 0, 0, 7); g.fill(); g.restore(); } } }
  g.strokeStyle = '#8a7a45'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 14); g.lineTo(w / 2, h); g.stroke();
  const im = g.getImageData(0, 0, w, h), p = im.data; for (let i = 0; i < p.length; i += 4) if (p[i + 3] < 8) { p[i] = 88; p[i + 1] = 112; p[i + 2] = 50; }
  const t = new THREE.DataTexture(new Uint8Array(p.buffer), w, h); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function bracken(seed) {
  const o = blank(), r = rng(seed);
  for (let f = 0, n = 9; f < n; f++) {
    const a = (f + r() * .7) / n * 6.283, L = .62 + r() * .5, W = L * .25, rise = .55 + r() * .5, b = o.pos.length / 3, cx = Math.cos(a), sz = Math.sin(a);
    for (let k = 0; k <= 6; k++) { const t = k / 6, out = L * (t * .95), y = L * (rise * t * 1.25 - 1.02 * t * t) + .02;
      for (const e of [-1, 0, 1]) { o.pos.push(cx * out - sz * e * W, y - Math.abs(e) * W * .28, sz * out + cx * e * W); o.nor.push(cx * .35 * t, 1, sz * .35 * t); o.uv.push(.5 + e * .5, 1 - t); const c = .45 + t * .7; o.col.push(c, c, c); } }
    for (let k = 0; k < 6; k++) for (let e = 0; e < 2; e++) { const q = b + k * 3 + e; o.idx.push(q, q + 1, q + 3, q + 3, q + 1, q + 4); }
  }
  return geom(o);
}

// Sprays of broad leaves, and the same with red or orange flowers.
function sprayTexture(seed, flower) {
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d'), r = rng(seed), cols = ['#2f4d1c', '#3c5f23', '#4b702a', '#5d8234', '#284319', '#6f9140'];
  for (let i = 0; i < 230; i++) { const a = r() * 6.3, R = Math.pow(r(), .6) * N * .42, x = N / 2 + Math.cos(a) * R, y = N / 2 + Math.sin(a) * R, L = 26 + r() * 30, W = L * (.28 + r() * .14); g.save(); g.translate(x, y); g.rotate(a + (r() - .5) * 1.6); g.fillStyle = cols[Math.floor(r() * 6)]; g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(0, -W, L / 2, 0); g.quadraticCurveTo(0, W, -L / 2, 0); g.fill(); g.strokeStyle = 'rgba(190,210,130,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.stroke(); g.restore(); }
  if (flower) for (let i = 0; i < flower[1]; i++) { const a = r() * 6.3, R = Math.sqrt(r()) * N * .4, x = N / 2 + Math.cos(a) * R, y = N / 2 + Math.sin(a) * R; for (let k = 0; k < 9; k++) { g.fillStyle = flower[0][Math.floor(r() * flower[0].length)]; g.beginPath(); g.arc(x + (r() - .5) * flower[2] * 2, y + (r() - .5) * flower[2] * 2, flower[2] * (.4 + r() * .4), 0, 7); g.fill(); } }
  const im = g.getImageData(0, 0, N, N), p = im.data; for (let i = 0; i < p.length; i += 4) if (p[i + 3] < 8) { p[i] = 62; p[i + 1] = 92; p[i + 2] = 38; }
  const t = new THREE.DataTexture(new Uint8Array(p.buffer), N, N); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// Leaf cards spread over rounded clumps. Each clump: [x, y, z, radius].
function clumps(r, list, per, size) {
  const o = blank(); for (const [cx, cy, cz, R] of list) for (let i = 0, n = Math.round(per * R * R); i < n; i++) {
    const a = r() * 6.283, v = 1 - 1.75 * r(), h = Math.sqrt(Math.max(0, 1 - v * v)), k = R * (.72 + r() * .34), n0 = V(Math.cos(a) * h, v, Math.sin(a) * h), p = V(cx, cy, cz).addScaledVector(n0, k), S = size * (.7 + r() * .6), b = o.pos.length / 3, ax = n0.clone().add(V((r() - .5) * 1.5, (r() - .5) * 1.5 + .3, (r() - .5) * 1.5)).normalize(), e1 = V(-ax.z, 0, ax.x).normalize(), e2 = ax.clone().cross(e1), sh = (.42 + .58 * Math.min(1, Math.max(0, (v + .75) / 1.4))) * (.8 + r() * .4);
    for (const [s, t] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) { o.pos.push(p.x + (e1.x * s + e2.x * t) * S, p.y + (e1.y * s + e2.y * t) * S, p.z + (e1.z * s + e2.z * t) * S); const m = n0.clone().multiplyScalar(1).add(V(0, .45, 0)).normalize(); o.nor.push(m.x, m.y, m.z); o.uv.push(s + .5, t + .5); o.col.push(sh, sh, sh); } o.idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  } return geom(o);
}
function broadleaf(seed, H, spread) {
  const r = rng(seed), wood = blank(), list = [], fork = H * .3, tint = () => [.1, .1, .1], R = H * .022 + .08; tube(wood, [V(0, 0, 0), V(.1, fork * .5, .05), V(0, fork, 0)], [R * 1.5, R, R * .9], 9, 0, tint);
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + r() * .7, up = i / 8, out = spread * (.95 - up * .7) * (.75 + r() * .4), y = H * (.46 + up * .42), p = V(Math.cos(a) * out, y, Math.sin(a) * out); tube(wood, [V(0, fork * (.85 + up * .3), 0), V(p.x * .45, (fork + y) / 2 + .3, p.z * .45), p], [R * .6, R * .38, R * .12], 5, 0, tint); list.push([p.x, p.y, p.z, spread * (.42 + r() * .2)]); }
  list.push([0, H * .86, 0, spread * .5]); return [geom(wood), clumps(r, list, 13, 1.35)];
}

export async function makeForest(manager) {
  const bark = new THREE.MeshStandardMaterial({ map: tex('bark_bluegum_diff', true), normalMap: tex('bark_bluegum_nor'), roughnessMap: tex('bark_bluegum_rough'), vertexColors: true });
  // Rough brown stocking at the base, smooth cream and grey-green bark with peeling strips above.
  bark.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE_GLSL).replace('#include <color_fragment>', `
    { float h=vColor.r,strip=vn(vec2(vMapUv.x*5.,vMapUv.y*.55)),pat=fb(vMapUv*vec2(2.,.8)+5.);
      vec3 smoothB=mix(vec3(.52,.47,.38),vec3(.36,.38,.31),smoothstep(.35,.7,pat))*(.72+dot(diffuseColor.rgb,vec3(1.1)));
      float peel=smoothstep(.02,.4,h+(strip-.5)*.55);diffuseColor.rgb=mix(diffuseColor.rgb*1.05,smoothB,peel*(.35+.65*smoothstep(.2,.5,strip+h*.6))); }`); };
  const leaves = foliage(new THREE.MeshStandardMaterial({ map: leafTexture(), alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: .62, envMapIntensity: .9 }), .09);
  const sprayMat = (t, sway) => foliage(new THREE.MeshStandardMaterial({ map: t, alphaTest: .42, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: .82, envMapIntensity: .7 }), sway);
  const green = sprayMat(sprayTexture(31), .05), tulip = sprayMat(sprayTexture(32, [['#d5260c', '#e8420f', '#b81a08'], 9, 17]), .05), lantana = sprayMat(sprayTexture(33, [['#e8862a', '#d8502a', '#e9b53c'], 13, 8]), .03), scrubMat = sprayMat(sprayTexture(34), .03);
  const broads = [broadleaf(41, 9, 3.3), broadleaf(42, 12.5, 3.9), broadleaf(43, 7, 2.7)], bushGeo = [0, 1].map((i) => clumps(rng(60 + i), [[0, .45, 0, .75], [.65, .35, .25, .55], [-.6, .3, -.2, .6], [.05, .3, .7, .5], [0, .32, -.65, .5]], 26, .62));
  const gums = Array.from({ length: 6 }, (_, i) => gum(100 + i * 17));
  const tuft = blank(), g = rng(9);
  for (let b = 0; b < 16; b++) {
    const a = g() * 6.3, R = g() * .13, h = .16 + g() * .3, w = .006 + g() * .006, lean = .05 + g() * .2, x = Math.cos(a) * R, z = Math.sin(a) * R, i0 = tuft.pos.length / 3, sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
    for (let k = 0; k <= 3; k++) { const t = k / 3, q = lean * t * t, W = 1 - t * .92; for (const e of [-1, 1]) { tuft.pos.push(x + Math.cos(a) * q + sx * e * W, h * t * (1 - .25 * t), z + Math.sin(a) * q + sz * e * W); tuft.nor.push(Math.cos(a) * .3, .95, Math.sin(a) * .3); tuft.uv.push(0, t); const c = .3 + t * .9; tuft.col.push(c, c, c * .8); } }
    for (let k = 0; k < 3; k++) { const a0 = i0 + k * 2; tuft.idx.push(a0, a0 + 1, a0 + 2, a0 + 2, a0 + 1, a0 + 3); }
  }
  const grass = geom(tuft), blade = foliage(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .7 }), .012), ferns = [300, 301, 302].map(bracken);
  const fern = foliage(new THREE.MeshStandardMaterial({ map: frondTexture(), alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: .8, envMapIntensity: 1.7 }), .02);
  // --- scanned plants and rocks: name, how many per 320 m, spread (closeness, reach), size range, sink, sway
  const gltf = new GLTFLoader(manager), sets = [
    ['fern_02', 200, [2.2, 14], .5, 1, .03, .015], ['weed_plant_02', 420, [2.4, 9], 1, 2, .01, .006], ['nettle_plant', 170, [2.2, 9], 1.4, 2.6, .02, .012],
    ['periwinkle_plant', 90, [3, 5], 1.2, 2, .02, .01], ['shrub_04', 70, [1.5, 16], 3, 6.5, .05, .02], ['rock_moss_set_02', 90, [1.6, 20], .22, .75, .12, 0],
  ], scans = [];
  await Promise.all(sets.map(async ([id, n, reach, k0, k1, sink, sway]) => {
    const parts = []; (await gltf.loadAsync(`${import.meta.env.BASE_URL}assets/models/${id}/${id}.gltf`)).scene.traverse((m) => { if (m.isMesh) parts.push(m); });
    for (const m of parts) {
      m.updateWorldMatrix(true, false); const mat4 = m.matrixWorld.clone(); mat4.setPosition(0, id.startsWith('rock') ? 0 : mat4.elements[13], 0); const geo = m.geometry.clone().applyMatrix4(mat4), mt = m.material;
      if (sway) { mt.transparent = false; mt.alphaTest = .4; mt.alphaToCoverage = true; mt.depthWrite = true; mt.side = THREE.DoubleSide; mt.color.setRGB(1.15, 1.25, .95); foliage(mt, sway); } else mt.color.setRGB(.55, .6, .5);
      scans.push({ geo, mt, per: n / parts.length / 15, reach, k0, k1, sink, cast: id !== 'weed_plant_02' });
    }
  }));

  // Trees for one 96 m square of hillside.
  function* trees(i, j, add) {
    const r = rng(i * 7919 + j * 104729), pick = [0, 1, 2].map((k) => (Math.floor(r() * 2) + k * 2)), lists = [[], [], []], wide = [[], [], []], taken = [], O = V((i + .5) * TILE, ground((i + .5) * TILE, (j + .5) * TILE).h, (j + .5) * TILE);
    for (let n = 0; n < 125; n++) {
      if (n % 20 === 19) yield; const x = (i + r()) * TILE, z = (j + r()) * TILE; if (fbm(x * .02 + 3, z * .02) < .43) continue;
      const g = ground(x, z); const q0 = g.s > START && g.e < 99 ? section(g.s, g.d) : null; if (g.e < g.f + (q0 ? (q0.wall ? 1.4 : 2.6) : 2.2) || (q0?.open && g.e < 70 && (r() < .93 || g.e < 26)) || (g.e > 60 && r() < .4) || taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < (g.e < 14 ? 3.6 : 3))) continue;
      const kind = landAt(x, z); if ((kind === 2 && r() < .9) || (kind === 3 && r() < .78) || nearHouse(x, z, 2.4)) continue; // a few shade trees among tea and houses
      taken.push([x, z]); const q = .82 + r() * .3; if (z > 0 && fbm(x * .013, z * .013 + 9) + (r() - .5) * .5 > .4) { wide[g.e < g.f + 7 && r() < .6 ? 2 : Math.floor(r() * 2)].push({ p: [x, g.h - .3, z], ry: r() * 6.3, rx: (r() - .5) * .08, rz: (r() - .5) * .08, k: .72 + r() * .55, c: [q * (.85 + r() * .3), q, q * .9] }); continue; } lists[Math.floor(r() * 3)].push({ p: [x, g.h - (g.e > 14 ? .75 : .3), z], ry: r() * 6.3, rx: (r() - .5) * .07, rz: (r() - .5) * .07, k: .78 + r() * .4, c: [q, q * (.96 + r() * .06), q * .95] });
    }
    for (let k = 0; k < 3; k++) if (wide[k].length) { add(instanced(broads[k][0], bark, wide[k], O, true, 215)); add(instanced(broads[k][1], green, wide[k], O, true, 215)); yield; }
    for (let k = 0; k < 3; k++) if (lists[k].length) { const [w, l] = gums[pick[k]]; add(instanced(w, bark, lists[k], O, true, 215)); add(instanced(l, leaves, lists[k], O, true, 215)); yield; }
  }
  // Grass, bracken and small plants for one 64 m length of road, in three shorter pieces.
  function* plants(k, add) {
    for (let part = 0; part < 3; part++) {
      const a = (k + part / 3) * CHUNK, b = a + CHUNK / 3, r = rng(k * 3 + part + 77), m = centre((a + b) / 2), O = V(m.x, m.y, m.z), S = () => a + r() * (b - a); if (b > S1) return;
      const spot = (s, e, lift) => { const p = place(s, e, lift); const F = flat(s, e), q = section(s, e); if (q && Math.abs(e) < F && !grassy(s, e) && (q.front ? Math.abs(e) > 3.7 : Math.abs(e) < F - .9 && r() < .93)) return null; if (Math.abs(e) > 5.5 && (nearHouse(p[0], p[2], .4) || (Math.abs(e) > 6.3 && landAt(p[0], p[2]) === 2))) return null; return Math.abs(e) < 9 || Math.abs(ground(p[0], p[2]).e - Math.abs(e)) < .6 ? p : null; }; // skip spots that belong to another bend
      const gl = []; for (let i = 0; i < 1500; i++) {
        if (i % 150 === 149) yield; const s = S(), sg = r() < .5 ? -1 : 1, w = walled(s, sg) > .5, near = r() < .5, F = flat(s, sg), play = s > START, e = near ? (play ? F - (w ? 2 : 1.7) + r() * (w ? 2.6 : 2.6) : w ? (r() < .5 ? 3.5 + r() * .5 : 5.35 + r() * 1.2) : 3.5 + r() * 1.9) : F + .3 + Math.pow(r(), 1.6) * 17; if (!play && !w && Math.abs(e - 4.72) < .24) continue;
        if (noise(s * .35, e * .6 + sg * 25) < .36) continue; const p = spot(s, sg * e, -.02); if (!p) continue;
        const y = r(), dry = r() < .22; gl.push({ p, ry: r() * 6.3, k: e < Math.max(4.1, F - .4) ? .3 + r() * .4 : .7 + r() * 1.1, c: dry ? [.42, .34, .17] : [.13 + y * .13, .23 + y * .14, .05 + y * .03] });
      }
      if (gl.length) add(instanced(grass, blade, gl, O, false)); yield;
      for (let v = 0; v < 3; v++) { const l = []; for (let i = 0; i < 100; i++) {
        const s = S(), sg = r() < .5 ? -1 : 1, crest = walled(s, sg) > .9 && r() < .35, F = flat(s, sg) - 5, e = (crest ? 5.12 + r() * .3 : 5.6 + Math.pow(r(), 1.6) * 26) + F, c = centre(s), d = sg * e; if (!crest && noise(s * .17 + v * 3, e * .22 + sg * 15) < .4) continue;
        const q = r(), old = r() < .12, p = crest ? [c.x + Math.cos(c.a) * d, c.y + wallTop(s, d) - .05, c.z + Math.sin(c.a) * d] : spot(s, d, -.04); if (!p) continue;
        l.push({ p, ry: r() * 6.3, rx: (r() - .5) * .2, rz: (r() - .5) * .2, k: (crest ? .6 : .8) + r() * .8, c: old ? [1.7, .95, .5] : [.75 + q * .4, .85 + q * .3, .7 + q * .2] });
      } if (l.length) add(instanced(ferns[v], fern, l, O)); yield; }
      for (const t of scans) { const l = []; for (let i = Math.floor(t.per + r()); i > 0; i--) { for (let n = 0; n < 6; n++) { const s = S(), sg = r() < .5 ? -1 : 1, e = flat(s, sg) + .4 + Math.pow(r(), t.reach[0]) * t.reach[1]; if (noise(s * .22 + 8, e * .3 + sg * 15) < .38) continue; const p = spot(s, sg * e, -t.sink); if (!p) continue; const c = .75 + r() * .4; l.push({ p, ry: r() * 6.3, rx: (r() - .5) * .25, rz: (r() - .5) * .25, k: t.k0 + r() * (t.k1 - t.k0), c: [c, c, c] }); break; } } if (l.length) add(instanced(t.geo, t.mt, l, O, t.cast)); } yield;
      // scrub: rounded bushes along the edge and over the bank, some with small orange flowers
      if (b > START) { const bl = [[], [], []]; for (let i = 0; i < 190; i++) { const s = S(), sg = r() < .5 ? -1 : 1, q = section(s, sg), F = flat(s, sg); if (!q) continue; const w = !!q.wall, out = Math.pow(r(), 1.7) * 16, e = F + (w ? .35 : q.edge === 'scrub' ? .25 : .7) + out, dense = noise(s * .13, sg * 9 + e * .12); if (dense < (q.edge === 'scrub' ? .2 : .36) || (q.front && out < 2)) continue; const p = spot(s, sg * e, -.15); if (!p) continue;
        const k = (.55 + r() * .75) * (q.open && out < 9 ? .72 : 1) * (w ? 1.15 : 1), y = .75 + r() * .45; bl[noise(s * .06, sg * 5) > .56 ? 2 : i % 2].push({ p, ry: r() * 6.3, k, c: [y * (.9 + r() * .25), y, y * .85] }); }
        bl.forEach((l, i) => { if (l.length) { const m = instanced(bushGeo[i % 2], i === 2 ? lantana : scrubMat, l, O, true, 110); add(m); } });
        const one = TREES.filter((t) => { if (t[0] < a || t[0] >= b) return false; const p = place(t[0], t[1]); return !nearHouse(p[0], p[2], 1.5); }); for (const [s, d, kind] of one) { const p = place(s, d, -.25), at = [{ p, ry: s, k: kind === 'gum' ? .8 : .95, c: W3 }]; const [w, l] = kind === 'gum' ? gums[s % 6 | 0] : broads[kind === 'tulip' ? 0 : s % 2 | 0]; add(instanced(w, bark, at, O, true, 215)); add(instanced(l, kind === 'gum' ? leaves : kind === 'tulip' ? tulip : green, at, O, true, 215)); } yield; }
    }
  }
  return { trees, plants };
}
