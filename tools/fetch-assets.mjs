// Surface textures are converted to WebP to keep the game's download small.
// Downloads the CC0 Poly Haven assets this scene uses into public/assets.
// Run: node tools/fetch-assets.mjs   (skips files that already exist)
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

const OUT = 'public/assets';
const TEXTURES = ['bark_bluegum', 'asphalt_02', 'forest_leaves_03', 'forrest_ground_01', 'mossy_stone_wall', 'concrete_moss'];
const MODELS = ['fern_02', 'shrub_04', 'weed_plant_02', 'nettle_plant', 'rock_moss_set_02', 'periwinkle_plant'];
const HDRIS = [];
const HEAD = { headers: { 'User-Agent': 'asset-fetch/1.0' } };

const jobs = [];
const files = async (id) => (await fetch(`https://api.polyhaven.com/files/${id}`, HEAD)).json();

await Promise.all([
  ...TEXTURES.map(async (id) => {
    const f = await files(id);
    for (const [key, name] of [['Diffuse', 'diff'], ['nor_gl', 'nor'], ['Rough', 'rough']]) {
      const e = f[key]?.['2k']?.jpg ?? f[key]?.['1k']?.jpg;
      if (e) jobs.push([e.url, `tex/${id}_${name}.webp`]);
      else console.warn('missing', id, key);
    }
  }),
  ...MODELS.map(async (id) => {
    const g = (await files(id)).gltf['1k'].gltf;
    jobs.push([g.url, `models/${id}/${id}.gltf`]);
    for (const [p, e] of Object.entries(g.include)) jobs.push([e.url, `models/${id}/${p}`]);
  }),
  ...HDRIS.map(async (id) => jobs.push([(await files(id)).hdri['2k'].hdr.url, `hdri/${id}.hdr`])),
]);

let total = 0;
const next = async () => {
  for (let j; (j = jobs.pop());) {
    const [url, rel] = j, path = join(OUT, rel);
    const have = await stat(path).catch(() => null);
    if (have) { total += have.size; continue; }
    const r = await fetch(url, HEAD);
    if (!r.ok) { console.error('FAILED', r.status, url); process.exitCode = 1; continue; }
    let b = Buffer.from(await r.arrayBuffer());
    if (rel.endsWith('.webp')) b = await sharp(b).resize(rel.includes('_rough') ? 1024 : 2048).webp({ quality: rel.includes('_nor') ? 86 : 80 }).toBuffer();
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, b);
    total += b.length;
  }
};
await Promise.all(Array.from({ length: 8 }, next));
console.log(`assets ready: ${(total / 1048576).toFixed(1)} MB`);
