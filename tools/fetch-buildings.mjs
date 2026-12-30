// Saves the real building outlines along the road to tools/data/buildings.json, from Overture Maps (ODbL).
// Only the parts of the file that cover this road are read. Run: node tools/fetch-buildings.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { parquetMetadataAsync, parquetReadObjects, asyncBufferFromUrl, cachedAsyncBuffer } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
const RELEASE = '2026-12-16.0', URL_ = `https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/release/${RELEASE}/theme=buildings/type=building/part-00281-8b116824-26fe-5f53-8754-4ea066a839a0-c000.zstd.parquet`;
const BOX = { x0: 76.758, x1: 76.802, y0: 11.335, y1: 11.374 };
let bytes = 0; const raw = await asyncBufferFromUrl({ url: URL_ }), file = cachedAsyncBuffer({ byteLength: raw.byteLength, async slice(a, b) { const r = await raw.slice(a, b); bytes += r.byteLength; return r; } });
const meta = await parquetMetadataAsync(file), out = []; let start = 0, read = 0;
for (const g of meta.row_groups) {
  const n = Number(g.num_rows), stat = (k) => g.columns.find((c) => c.meta_data.path_in_schema.join('.') === 'bbox.' + k).meta_data.statistics, lo = (k) => stat(k).min_value ?? stat(k).min, hi = (k) => stat(k).max_value ?? stat(k).max;
  if (lo('xmin') <= BOX.x1 && hi('xmax') >= BOX.x0 && lo('ymin') <= BOX.y1 && hi('ymax') >= BOX.y0) { read++;
    const rows = await parquetReadObjects({ file, metadata: meta, compressors, rowStart: start, rowEnd: start + n, columns: ['id', 'geometry', 'bbox', 'sources', 'height', 'num_floors', 'names', 'class', 'subtype', 'roof_shape'] });
    for (const r of rows) if (r.bbox.xmin <= BOX.x1 && r.bbox.xmax >= BOX.x0 && r.bbox.ymin <= BOX.y1 && r.bbox.ymax >= BOX.y0) out.push({ id: r.id, geometry: r.geometry, source: (r.sources || []).map((s) => ({ from: s.dataset, sure: s.confidence, date: s.update_time })), height: r.height ?? undefined, floors: r.num_floors ?? undefined, name: r.names?.primary, class: r.class ?? undefined });
  } start += n;
}
await mkdir(new URL('data/', import.meta.url), { recursive: true });
await writeFile(new URL('data/buildings.json', import.meta.url), JSON.stringify({ credit: '© OpenStreetMap contributors, Overture Maps Foundation (ODbL); Google Open Buildings; Microsoft', release: RELEASE, buildings: out }, (k, v) => typeof v === 'bigint' ? Number(v) : v));
console.log(`${out.length} buildings from ${read} of ${meta.row_groups.length} parts, ${(bytes / 1e6).toFixed(1)} MB read`);
