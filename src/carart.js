// What is on each car's surface: lamps, grilles, windows, panel gaps and creases, drawn in metres.
// Four views (front, rear, side, top) share one atlas made of three pictures:
//   colour; behaviour (red = metal, green = roughness, blue = glow); shape (red = height, green = depth behind the surface, blue = clear glass)
import * as THREE from 'three';

export const AW = 2800, AH = 2580;
// x, y, width, height in the atlas; the area covered in metres
export const VIEW = { front: [0, 0, 1400, 900, 0, 1.4, .1, 1], rear: [1400, 0, 1400, 1400, 0, 1.4, .1, 1.5], side: [0, 1400, 2400, 700, -2.1, 2.7, .1, 1.5], top: [0, 2100, 2400, 480, -2.1, 2.7, 0, .96] };
const CHROME = ['#e3e6e7', [1, .12, 0]], BLACK = ['#0b0c0d', [0, .55, 0]], TRIM = ['#0d0f11', [0, .32, 0]], GLASS = ['#000000', [0, .04, 0]], SEAM = ['#060708', [0, .8, 0]];

function atlas() {
  const mk = (fill) => { const c = document.createElement('canvas'); c.width = AW; c.height = AH; const g = c.getContext('2d', { willReadFrequently: true }); if (fill) { g.fillStyle = fill; g.fillRect(0, 0, AW, AH); } g.lineJoin = g.lineCap = 'round'; return g; };
  const c = mk(), m = mk(), h = mk('#808080'), k = mk('#000'), rgb = ([a, b, e]) => `rgb(${a * 255},${b * 255},${e * 255})`, grey = (v) => `rgb(${v},${v},${v})`;
  const sheet = (name) => {
    const [ox, oy, w, H, x0, x1, y0, y1] = VIEW[name], S = w / (x1 - x0), X = (x) => ox + (x - x0) * S, Y = (y) => oy + H - (y - y0) / (y1 - y0) * H;
    const path = (g, p, close, smooth) => { g.beginPath(); if (smooth) { g.moveTo(X(p[0][0]), Y(p[0][1])); for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(X(p[i][0]), Y(p[i][1]), X((p[i][0] + p[i + 1][0]) / 2), Y((p[i][1] + p[i + 1][1]) / 2)); g.lineTo(X(p.at(-1)[0]), Y(p.at(-1)[1])); } else p.forEach((q) => g.lineTo(X(q[0]), Y(q[1]))); if (close) g.closePath(); };
    // Rounds the corners of a closed outline.
    const soft = (p) => { for (let n = 0; n < 3; n++) p = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [[a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]]; }); return p; };
    let deep = 0; const hole = () => rgb([0, deep, 0]);
    const o = { soft,
      // depth: how far behind the surface it sits (metres). clear: see-through glass. up: raised or sunk by this much (mm).
      fill(p, [col, mat], { depth = 0, clear = 0, up = 0, smooth = false } = {}) { path(c, p, true, smooth); c.fillStyle = col; c.fill(); path(m, p, true, smooth); m.fillStyle = rgb(mat); m.fill(); path(k, p, true, smooth); k.fillStyle = clear ? 'rgb(0,0,255)' : depth ? rgb([0, depth / .15, 0]) : hole(); k.fill(); if (up) { path(h, p, true, smooth); h.fillStyle = grey(128 + up * 10); h.fill(); } return o; },
      line(p, wd, [col, mat], { smooth = false, up = 0, close = false } = {}) { for (const [g, s] of [[c, col], [m, rgb(mat)], [k, hole()]]) { path(g, p, close, smooth); g.lineWidth = wd * S; g.strokeStyle = s; g.stroke(); } if (up) { path(h, p, close, smooth); h.lineWidth = wd * S; h.strokeStyle = grey(128 + up * 10); h.stroke(); } return o; },
      dot(x, y, r, [col, mat]) { for (const [g, s] of [[c, col], [m, rgb(mat)], [k, hole()]]) { g.beginPath(); g.arc(X(x), Y(y), r * S, 0, 7); g.fillStyle = s; g.fill(); } return o; },
      // A reflector bowl: bright rim to dark centre, with a bulb.
      bowl(x, y, r) { const gr = c.createRadialGradient(X(x - r * .25), Y(y + r * .3), r * S * .08, X(x), Y(y), r * S); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.28, '#8d979d'); gr.addColorStop(.62, '#e6eef2'); gr.addColorStop(.86, '#59636a'); gr.addColorStop(1, '#cfd8dd'); o.dot(x, y, r, ['#888', [.85, .12, 0]]); c.beginPath(); c.arc(X(x), Y(y), r * S, 0, 7); c.fillStyle = gr; c.fill(); return o; },
      clip(p, depth, f) { for (const g of [c, m, k]) { g.save(); path(g, p, true); g.clip(); } deep = depth / .15; f(); deep = 0; for (const g of [c, m, k]) g.restore(); return o; },
      // The gap between two panels: dark, with rolled edges that catch the light.
      gap(p, smooth = false, wd = .0065) { for (const [w, v] of [[2.6, 126], [1.9, 120], [1.2, 96]]) { path(h, p, false, smooth); h.lineWidth = wd * w * S; h.strokeStyle = grey(v); h.stroke(); } return o.line(p, wd, SEAM, { smooth }); },
      // A pressed crease: the metal rises towards the line, then folds away below it.
      crease(p, reach, mm, side = -1) { for (let i = 8; i >= 0; i--) { const t = i / 8; path(h, p.map(([x, y]) => [x, y - side * reach * .22 * t]), false, true); h.lineWidth = reach * .07 * S; h.strokeStyle = grey(128 + mm * 10 * (1 - t) ** 1.3); h.stroke(); } const n = Math.max(6, Math.round(reach * S / 2)); for (let i = n; i >= 0; i--) { const t = i / n; path(h, p.map(([x, y]) => [x, y + side * reach * t]), false, true); h.lineWidth = reach * S / n * 2.4; h.strokeStyle = grey(128 + mm * 10 * (1 - t) ** 1.6); h.stroke(); } return o; },
    }; return o;
  };
  return { sheet, textures() {
    const H = h.getImageData(0, 0, AW, AH), K = k.getImageData(0, 0, AW, AH).data, d = H.data; for (let i = 0; i < d.length; i += 4) { d[i + 1] = K[i + 1]; d[i + 2] = K[i + 2]; } h.putImageData(H, 0, 0);
    const T = (g, srgb) => { const t = new THREE.CanvasTexture(g.canvas); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }; return [T(c, true), T(m), T(h)];
  } };
}
const LAMP = ['#20262a', [.6, .2, 0]], WHITE = (g) => ['#ffffff', [0, .2, g]], RED = (g) => ['#ff2a20', [0, .15, g]], REDGLASS = ['#6d050a', [.1, .08, .22]], CLEAR = ['#d5dcdf', [.5, .12, .02]];
const mesh = (s, x1, y0, y1, step, r) => { for (let i = 0; i * step < x1; i++) for (let j = 0; y0 + j * step * .86 < y1; j++) s.dot(i * step + (j % 2) * step / 2, y0 + j * step * .86, r, ['#010101', [0, 1, 0]]); };
const honey = (s, x1, y0, y1, a, wd, ink) => { const dx = a * 1.5, dy = a * .866; for (let i = 0; i * dx < x1 + a; i++) for (let j = -1; y0 + j * dy * 2 < y1 + a; j++) { const x = i * dx, y = y0 + j * dy * 2 + (i % 2) * dy; s.line([0, 1, 2, 3, 4, 5, 6].map((n) => [x + a * .9 * Math.cos(n * 1.0472), y + a * .9 * Math.sin(n * 1.0472) * .82]), wd, ink); } };

const ART = {
  slavia(a, B) {
    let s = a.sheet('front'); const inner = [[-.02, .722], [.1, .726], [.44, .728], [.53, .7], [.525, .655], [.455, .548], [.4, .53], [-.02, .526]];
    s.gap([[0, .792], [.3, .797], [.55, .785], [.64, .765]]).gap([[1.13, .81], [1.17, .62], [1.13, .47]], true);
    s.fill([[-.02, .742], [.1, .746], [.45, .748], [.553, .714], [.548, .648], [.47, .532], [.408, .511], [-.02, .507]], CHROME, { up: 4 }).fill(inner, ['#040505', [0, .7, 0]], { depth: .05 });
    s.clip(inner, .012, () => { for (let x = .02; x < .6; x += .04) s.line([[x, .76], [x * .985, .5]], .013, ['#1a1d1f', [.2, .25, 0]]).line([[x + .003, .76], [x * .985 + .003, .5]], .0045, ['#8b9296', [.85, .2, 0]]); });
    const lamp = [[.6, .66], [.615, .735], [.78, .775], [1, .803], [1.17, .81], [1.12, .735], [1, .668], [.8, .642]]; s.fill(lamp, LAMP, { depth: .055 }).line(lamp, .008, SEAM, { close: true });
    s.clip(lamp, .055, () => { s.fill([[.62, .69], [.8, .665], [1.1, .74], [1.16, .8], [.8, .765]], ['#454e54', [.8, .25, 0]]); for (const [x, y] of [[.745, .713], [.89, .733]]) s.dot(x, y, .04, ['#0a0d0f', [0, .3, 0]]).bowl(x, y, .032); s.line([[1.0, .772], [1.12, .79]], .022, ['#c8741d', [.1, .2, .04]]); });
    s.clip(lamp, .02, () => s.line([[.632, .728], [.622, .676], [.8, .66], [.985, .686], [1.095, .745]], .013, WHITE(1)));
    const fog = [[.6, .465], [.95, .505], [.99, .33], [.8, .325], [.66, .415]]; s.fill(fog, TRIM, { depth: .03 }).line([[.6, .468], [.95, .508], [.985, .36]], .012, CHROME, { up: 3 }).bowl(.84, .425, .036);
    const low = [[-.02, .372], [.5, .372], [.7, .325], [.86, .3], [.78, .235], [-.02, .235]]; s.fill(low, TRIM, { depth: .03 }); s.clip(low, .02, () => mesh(s, .9, .23, .39, .027, .0095)); s.line([[0, .378], [.5, .378], [.7, .331], [.86, .305]], .006, SEAM);
    s.crease([[.56, .775], [.62, .62], [.6, .5]], .05, 3).fill([[-.02, .1], [-.02, .2], [1.4, .2], [1.4, .1]], BLACK);

    s = a.sheet('rear'); const tl = [[.36, .912], [.43, .932], [.8, .94], [1.04, .957], [1.27, .978], [1.17, .87], [1.03, .802], [.64, .79], [.6, .85], [.45, .88]];
    s.crease([[0, .765], [.6, .77], [1.1, .79]], .07, 5).crease([[0, .52], [.72, .52], [1.02, .545], [1.3, .56]], .09, 3);
    s.gap([[0, .683], [.7, .683], [1.02, .7], [1.4, .72]]).gap([[.585, .685], [.6, .79]]).gap([[.625, .938], [.65, 1.04]]);
    s.fill([[-.02, .712], [.3, .712], [.345, .872], [-.02, .872]], ['#0a141a', [.1, .5, 0]], { depth: .03 });
    s.fill(tl, REDGLASS, { depth: .04 }).line(tl, .007, SEAM, { close: true });
    s.clip(tl, .04, () => { s.fill([[.645, .79], [.655, .842], [.84, .85], [.88, .79]], CLEAR); for (let i = 0; i < 7; i++) s.line([[.665 + i * .03, .79], [.67 + i * .03, .85]], .004, ['#7d888c', [.5, .1, 0]]); for (let i = 0; i < 30; i++) s.line([[.4 + i * .03, .78], [.41 + i * .03, .98]], .003, ['#a30d12', [.2, .1, .3]]); });
    s.clip(tl, .012, () => { s.line([[.42, .91], [.95, .917], [1.21, .955]], .013, RED(1)).line([[.95, .915], [.9, .8]], .012, RED(1)); for (const k of [0, .06, .12]) s.line([[.98 + k, .82 + k * .45], [1.04 + k, .925 + k * .15]], .009, RED(.55)); });
    s.fill([[-.02, .4], [.58, .4], [.84, .43], [.96, .425], [1.1, .345], [1.4, .29], [1.4, .1], [-.02, .1]], TRIM).line([[0, .405], [.575, .405], [.84, .437], [.95, .432]], .011, CHROME, { up: 4 }).fill([[.6, .378], [.86, .41], [.93, .408], [.89, .362], [.62, .338]], ['#8d0a10', [.1, .15, .12]], { depth: .015 }).line([[0, .27], [.5, .27]], .02, ['#1d2022', [0, .5, 0]]);

    s = a.sheet('side'); const belt = [[-.5, .962], [0, .978], [.6, .992], [1.2, 1.015], [1.66, 1.045]], arc = [[1.66, 1.06], [1.6, 1.14], [1.44, 1.25], [1.14, 1.35], [.72, 1.382], [.38, 1.352], [.1, 1.275], [-.2, 1.145], [-.42, 1.03], [-.5, .97]], win = [...belt, ...arc];
    s.crease([[-1.75, .79], [-1.1, .85], [0, .885], [1.2, .915], [2.1, .935], [2.4, .94]], .085, 8).crease([[-.7, .36], [0, .385], [1.0, .44], [1.15, .47]], .13, 4);
    s.line(win, .034, TRIM, { close: true }).fill(win, GLASS, { clear: 1 }).line(belt, .018, CHROME, { up: 3 }).line([[1.66, 1.045], [1.62, 1.14], [1.46, 1.255], [1.16, 1.36], [.72, 1.393]], .013, CHROME, { smooth: true });
    s.fill([[.5, .985], [.62, .99], [.585, 1.39], [.49, 1.38]], TRIM).fill([[1.22, 1.01], [1.25, 1.012], [1.18, 1.345], [1.155, 1.35]], TRIM).fill([[-.5, .962], [-.5, .97], [-.3, 1.075], [-.27, .97]], TRIM).line(belt, .018, CHROME, { up: 3 });
    for (const p of [[[-.56, .24], [-.58, .5], [-.56, .75], [-.5, .955]], [[.53, .24], [.53, .6], [.55, .985]], [[1.03, .24], [1.06, .5], [1.16, .69], [1.28, .84], [1.3, 1.02]]]) s.gap(p, true); s.gap([[-.56, .24], [1.03, .24]]);
    s.line([[-.76, .815], [-.63, .825]], .018, CHROME, { up: 3 }).gap([[1.78, .79], [1.92, .79], [1.92, .92], [1.78, .92], [1.78, .79]], false, .004); s.fill([[-2.1, .1], [-2.1, .205], [-1.2, .205], [-.72, .245], [1.12, .262], [1.7, .29], [2.7, .29], [2.7, .1]], BLACK);

    top(a, B, { cowl: -.79, glass0: -.7, roof0: .22, back0: 1.41, back1: 2.03 });
  },
  city(a, B) {
    let s = a.sheet('front'); const grille = [[-.02, .705], [.3, .7], [.53, .688], [.5, .62], [.42, .575], [-.02, .562]];
    s.gap([[0, .775], [.35, .772], [.6, .762], [.9, .79], [1.25, .84]]).gap([[1.15, .73], [1.18, .58], [1.12, .45]], true);
    s.fill(grille, ['#030303', [0, .7, 0]], { depth: .05 }); s.clip(grille, .008, () => honey(s, .56, .56, .72, .038, .008, ['#1b1e20', [.4, .22, 0]]));
    s.line([[-.02, .737], [.28, .731], [.58, .708]], .032, CHROME, { up: 6 });
    const lamp = [[.53, .7], [.56, .735], [.8, .765], [1.02, .79], [1.24, .82], [1.2, .75], [1.08, .69], [.84, .648], [.6, .64]]; s.fill(lamp, LAMP, { depth: .06 }).line(lamp, .008, SEAM, { close: true });
    s.clip(lamp, .06, () => { s.fill([[.56, .65], [.84, .66], [1.1, .7], [1.2, .78], [.8, .74]], ['#5b666c', [.85, .22, 0]]); for (let i = 0; i < 7; i++) { const x = .6 + i * .062, y = .675 + i * .009; s.fill([[x, y - .016], [x + .046, y - .012], [x + .05, y + .026], [x + .004, y + .02]], ['#e9f1f5', [.6, .08, .1]]).line([[x + .054, y - .02], [x + .058, y + .03]], .008, ['#0a0c0d', [0, .3, 0]]); } s.line([[1.05, .72], [1.15, .755]], .024, ['#c8741d', [.1, .2, .04]]); });
    s.clip(lamp, .015, () => s.line([[.55, .722], [.8, .75], [1.02, .775], [1.2, .802]], .013, WHITE(1)));
    const low = [[-.02, .402], [.4, .395], [.56, .36], [.68, .29], [.58, .262], [-.02, .255]]; s.fill(low, TRIM, { depth: .05 }); s.clip(low, .01, () => honey(s, .7, .25, .41, .03, .006, ['#1a1d1f', [.2, .4, 0]])); s.line([[0, .245], [.6, .25], [.8, .29], [1.0, .3]], .018, ['#24282a', [.3, .3, 0]], { up: 5 });
    s.fill([[.72, .47], [.99, .52], [1.03, .36], [.9, .33], [.8, .4]], TRIM, { depth: .035 }).line([[.72, .475], [.99, .526]], .007, CHROME).bowl(.92, .42, .034);
    s.crease([[0, .53], [.5, .53], [.9, .545], [1.3, .56]], .08, 2).fill([[-.02, .1], [-.02, .2], [1.4, .2], [1.4, .1]], BLACK);

    s = a.sheet('rear'); const tl = [[.44, .935], [.7, .952], [1.05, .965], [1.32, .985], [1.26, .88], [1.12, .81], [.85, .79], [.62, .8], [.5, .85]];
    s.crease([[0, .66], [.6, .665], [1.0, .69], [1.4, .725]], .11, 2.5);
    s.gap([[0, .7], [.55, .7], [.62, .795]]).gap([[.62, .795], [.95, .765], [1.4, .77]]).gap([[.63, .945], [.655, 1.06]]).gap([[0, 1.045], [.3, 1.045], [.66, 1.035]]);
    s.fill([[-.02, .73], [.27, .73], [.315, .875], [-.02, .88]], ['#0c1013', [.1, .5, 0]], { depth: .035 }).line([[0, .893], [.44, .9]], .02, ['#101315', [.4, .12, 0]], { up: 3 });
    s.fill(tl, REDGLASS, { depth: .045 }).line(tl, .007, SEAM, { close: true }).line([[.45, .933], [.7, .949], [1.05, .962], [1.31, .982]], .014, ['#0a0b0c', [.3, .1, 0]]);
    s.clip(tl, .045, () => { s.fill([[.56, .915], [.74, .925], [1.0, .925], [.96, .855], [.68, .845]], ['#c6cfd3', [.6, .12, .02]]); for (let i = 0; i < 14; i++) s.line([[.57 + i * .032, .84], [.58 + i * .032, .93]], .005, ['#5e696e', [.6, .15, 0]]); s.line([[.735, .79], [.75, .95]], .008, SEAM); });
    s.clip(tl, .012, () => s.line([[.5, .895], [.63, .826], [.85, .814], [1.07, .832], [1.16, .9], [1.29, .955]], .02, RED(1)));
    s.fill([[.93, .6], [.965, .605], [.985, .46], [.945, .45]], ['#a30d13', [.1, .15, .15]], { depth: .015 }).line([[.92, .625], [.93, .44]], .012, TRIM);
    s.fill([[-.02, .355], [.5, .355], [.66, .4], [.76, .39], [.9, .31], [1.4, .26], [1.4, .1], [-.02, .1]], TRIM); for (const x of [.14, .3, .46]) s.line([[x, .2], [x, .34]], .012, ['#26292b', [0, .4, 0]]); s.fill([[.56, .36], [.72, .385], [.7, .33], [.57, .315]], ['#8d0a10', [.1, .15, .12]], { depth: .01 });

    s = a.sheet('side'); const belt = [[-.44, .952], [0, .97], [.6, .99], [1.2, 1.018], [1.62, 1.058]], arc = [[1.62, 1.075], [1.5, 1.18], [1.36, 1.27], [1.1, 1.352], [.72, 1.386], [.4, 1.352], [.12, 1.272], [-.16, 1.15], [-.36, 1.03], [-.44, .962]], win = [...belt, ...arc];
    s.crease([[-1.75, .8], [-1.1, .86], [0, .898], [1.2, .925], [2.0, .955], [2.4, .975]], .1, 9).crease([[-.62, .34], [0, .36], [.9, .43], [1.06, .5]], .13, 3);
    s.line(win, .034, TRIM, { close: true }).fill(win, GLASS, { clear: 1 }).fill([[.49, .98], [.6, .985], [.57, 1.39], [.48, 1.38]], TRIM).fill([[1.2, 1.012], [1.23, 1.014], [1.2, 1.32], [1.175, 1.33]], TRIM).fill([[-.44, .95], [-.44, .96], [-.26, 1.06], [-.23, .96]], TRIM).line(belt, .015, CHROME, { up: 3 });
    for (const p of [[[-.54, .24], [-.56, .5], [-.53, .76], [-.46, .945]], [[.52, .24], [.52, .6], [.54, .98]], [[1.0, .24], [1.03, .48], [1.13, .67], [1.26, .84], [1.28, 1.02]]]) s.gap(p, true); s.gap([[-.54, .24], [1.0, .24]]);
    s.gap([[-1.32, .855], [-1.2, .74]], true).gap([[1.76, .8], [1.9, .8], [1.9, .92], [1.76, .92], [1.76, .8]], false, .004).fill([[-2.1, .1], [-2.1, .2], [2.7, .2], [2.7, .1]], BLACK);
    top(a, B, { cowl: -.79, glass0: -.7, roof0: .24, back0: 1.4, back1: 2.05 });
  },
  alto(a, B) {
    let s = a.sheet('front'); s.gap([[0, .762], [.3, .765], [.42, .79], [.8, .82]]);
    s.fill([[-.02, .748], [.3, .75], [.385, .742], [.36, .685], [-.02, .672]], ['#0a0b0c', [.1, .3, 0]], { depth: .012 }).line([[0, .712], [.35, .716]], .008, ['#2a2e30', [.4, .3, 0]]);
    const lamp = s.soft([[.34, .69], [.39, .765], [.52, .79], [.72, .815], [.9, .815], [.92, .74], [.85, .645], [.7, .585], [.52, .585], [.38, .62]]); s.fill(lamp, ['#8f9aa0', [.85, .16, 0]], { depth: .06 }).line(lamp, .009, SEAM, { close: true });
    s.clip(lamp, .06, () => { s.bowl(.565, .69, .085).dot(.565, .69, .02, ['#fffbe8', [0, .3, .3]]); s.fill(s.soft([[.72, .83], [.94, .83], [.95, .74], [.84, .67], [.74, .72]]), ['#a85c12', [.5, .15, .02]]); for (let i = 0; i < 12; i++) s.line([[.73 + i * .018, .66], [.72 + i * .018, .83]], .003, ['#6e3a08', [.5, .2, 0]]); s.line([[.4, .65], [.52, .605], [.7, .605]], .012, ['#eef4f6', [.7, .1, 0]]); });
    const mouth = [[-.02, .5], [.4, .5], [.485, .465], [.53, .38], [.5, .285], [.4, .255], [-.02, .25]]; s.line(mouth, .03, ['#1a1c1e', [.1, .4, 0]]).fill(mouth, ['#020202', [0, .8, 0]], { depth: .06 }); s.clip(mouth, .01, () => honey(s, .56, .25, .5, .045, .011, ['#1d2022', [.1, .4, 0]]));
    s.fill([[.58, .43], [.78, .47], [.8, .33], [.62, .29]], TRIM, { depth: .03 }).line([[.62, .38], [.76, .4]], .008, ['#25282a', [0, .4, 0]]); s.crease([[0, .59], [.36, .59], [.6, .56], [1.1, .53]], .08, 3).fill([[-.02, .1], [-.02, .19], [1.4, .19], [1.4, .1]], BLACK);

    s = a.sheet('rear'); const gl = [[-.02, 1.35], [.34, 1.345], [.44, 1.325], [.5, 1.1], [.49, 1.055], [.4, 1.04], [-.02, 1.035]];
    s.line(gl.slice(1, -1), .034, TRIM).line([[0, 1.35], [.34, 1.345]], .034, TRIM).line([[0, 1.035], [.4, 1.04]], .034, TRIM).fill(gl, GLASS, { clear: 1 }); s.fill([[-.02, 1.35], [.1, 1.35], [.09, 1.31], [-.02, 1.31]], ['#6d070b', [.1, .2, .5]]);
    s.gap([[0, 1.385], [.4, 1.375], [.505, 1.33], [.56, 1.1], [.545, .9], [.51, .72], [.5, .62], [0, .615]], true).gap([[.5, .635], [.8, .64], [1.2, .65]]);
    s.crease([[0, .965], [.4, .965], [.55, .95]], .07, 6).crease([[0, .5], [.6, .5], [1.2, .52]], .1, 3);
    s.fill([[-.02, .672], [.27, .672], [.3, .812], [-.02, .818]], ['#2c0205', [.1, .5, 0]], { depth: .025 }).line([[-.02, .828], [.28, .824]], .014, ['#17191a', [.2, .3, 0]], { up: 6 });
    const tl = s.soft([[.6, 1.12], [.7, 1.16], [.85, 1.07], [.94, .93], [.92, .79], [.82, .69], [.65, .685], [.565, .75], [.555, .93]]); s.fill(tl, ['#7a060b', [.1, .08, .25]], { depth: .05 }).line(tl, .008, SEAM, { close: true });
    s.clip(tl, .05, () => { s.fill(s.soft([[.63, .7], [.78, .68], [.88, .76], [.89, .89], [.8, .96], [.68, .9], [.63, .8]]), ['#aeb6b9', [.6, .18, .01]]).bowl(.775, .865, .045).bowl(.72, .77, .036); for (let i = 0; i < 14; i++) s.line([[.62 + i * .02, .68], [.62 + i * .02, .96]], .0025, ['#7d878b', [.6, .2, 0]]); for (let i = 0; i < 9; i++) s.line([[.55, .95 + i * .022], [.92, .94 + i * .022]], .005, ['#a00f14', [.2, .1, .3]]); });
    s.clip(tl, .01, () => s.line([[.63, 1.07], [.595, .93], [.6, .77]], .02, ['#d0161a', [0, .15, .45]], { smooth: true }));
    s.fill([[-.02, .33], [.5, .33], [.6, .28], [.6, .1], [-.02, .1]], TRIM).fill([[.55, .44], [.7, .445], [.7, .405], [.55, .4]], ['#8d0a10', [.1, .15, .12]], { depth: .01 }).fill([[.02, .985], [.02, .955], [-.02, .955], [-.02, .985]], CHROME);

    s = a.sheet('side'); const f = [[-.5, .935], [.41, .965], [.4, 1.345], [.2, 1.335], [0, 1.27], [-.28, 1.115]], r = [[.51, .97], [1.16, 1.0], [1.18, 1.03], [1.1, 1.31], [1.04, 1.335], [.5, 1.352]];
    s.crease([[-1.35, .79], [-.9, .84], [0, .865], [.9, .9], [1.45, .925]], .08, 8).crease([[-.62, .33], [0, .35], [.75, .4]], .06, 5);
    for (const w of [f, r]) s.line(w, .036, TRIM, { close: true }).fill(w, GLASS, { clear: 1 }); s.fill([[-.5, .93], [-.29, 1.115], [-.27, 1.125], [-.25, .94]], TRIM);
    for (const p of [[[-.57, .235], [-.6, .5], [-.58, .76], [-.54, .92], [-.3, 1.135], [0, 1.305], [.2, 1.375], [.455, 1.385]], [[.455, .235], [.455, .6], [.46, 1.385]], [[.9, .235], [.92, .5], [1.0, .66], [1.13, .8], [1.22, 1.0], [1.13, 1.35], [1.05, 1.38], [.46, 1.388]]]) s.gap(p, true); s.gap([[-.57, .235], [.9, .235]]);
    s.line([[-.55, .545], [.42, .565]], .05, ['#0e1011', [0, .5, 0]], { up: 8 }).line([[.49, .567], [.9, .575]], .05, ['#0e1011', [0, .5, 0]], { up: 8 }).gap([[1.24, .83], [1.35, .83], [1.35, .94], [1.24, .94], [1.24, .83]], false, .004).line([[-.8, .72], [-.74, .722]], .022, ['#d9801f', [.1, .15, .1]], { up: 4 }).fill([[-2.1, .1], [-2.1, .185], [2.7, .185], [2.7, .1]], BLACK);
    top(a, B, { cowl: -.82, glass0: -.74, roof0: .06, back0: 0 });
  },
};
// Bonnet, windscreen, roof and rear window seen from above.
function top(a, B, { cowl, glass0, roof0, back0, back1 }) {
  const s = a.sheet('top'), edge = (p, q, in_) => Array.from({ length: 15 }, (_, i) => { const z = p + (q - p) * i / 14; return [z, B.railX(z) - in_]; }), w = B.railX(cowl), n = B.Z0;
  s.fill([[cowl, -.02], [cowl + .03, w * .55], [cowl + .08, w * 1.03], [glass0 + .1, w * 1.03], [glass0 + .07, -.02]], BLACK);
  const sc = [[glass0, -.02], [glass0 + .06, w * .7], ...edge(glass0 + .14, roof0, .035), [roof0 + .05, .3], [roof0 + .065, -.02]]; s.line(sc, .03, TRIM).fill(sc, GLASS, { clear: 1 }).fill([[roof0 + .07, -.02], [roof0 + .05, .1], [roof0 - .08, .08], [roof0 - .1, -.02]], TRIM);
  if (back1) { const r = [[back0, -.02], [back0 + .01, .3], ...edge(back0 + .06, back1 - .05, .05), [back1, .4], [back1 + .015, -.02]]; s.line(r, .03, TRIM).fill(r, GLASS, { clear: 1 }); s.gap([[back1 + .045, -.02], [back1 + .04, .45], [back1 + .01, .63], [back1 + .27, .66]]); }
  else for (const y of [.18, .4]) s.crease([[.25, y], [1.35, y]], .03, 4);
  s.crease([[n - .1, w * .42], [n + .5, w * .54], [cowl, w * .66]], .1, 7, -1); s.gap([[n + .04, B.railX(n) + .055], [n + .5, B.railX(n + .5) + .02], [cowl + .02, w + .03]]);
  if (back1) for (const e of [.02]) s.gap([[roof0 + .1, B.railX(.5) - e], [.7, B.railX(.7) - e], [back0 - .02, B.railX(back0) - e]], false, .004);
}
export function drawCar(id, B) { const a = atlas(); ART[id](a, B); return a.textures(); }
