// The buildings and places people know the road by. Positions come from OpenStreetMap; the shapes are my own simple models,
// built after looking at the real places. Each function gets a small kit: put(shape, u, d, y, [across, up, along], colour, turn),
// where u = metres along the road from the landmark, d = metres out from the centreline, y = height above the road there.
const WHITE = [.78, .78, .75], CREAM = [.7, .64, .5], BLUE = [.05, .16, .5], GOLD = [.75, .5, .06], RED = [.5, .03, .03], DARK = [.03, .035, .045], GREY = [.3, .31, .32], TILE = [.36, .085, .05], STONE = [.3, .28, .25], GREEN = [.03, .22, .12], WOOD = [.22, .13, .07], CONC = [.42, .41, .38];
const Q = Math.PI / 4;

export const landmarks = {
  // Annai Velankanni Church, Boys Company: white with blue pointed arches and a stepped tower, on a terrace below the road.
  church({ put, label, veh, lines }) {
    const G = -2.6, F = 27, W = 23, H = 4.9; put('cube', 0, 19.4, G - .08, [15, .2, 30], [.42, .2, .14]); for (let i = -7; i <= 7; i++) put('cube', i * 2, 19.4, G + .025, [15, .02, .12], [.62, .56, .46]);
    put('cube', 0, F + 8, G + H / 2, [16, H, W], WHITE); put('cube', 0, F + 8, G + H + .06, [16.5, .22, W + .5], BLUE); put('cube', 0, F + .1, G + H + .45, [.2, .6, W], WHITE); put('cube', 0, F + .08, G + H + .78, [.3, .12, W + .2], BLUE); put('cube', 0, F - .3, G + .15, [1.6, .3, W], CONC);
    const arch = (u, w, h, x) => { put('arch', u, x, G + .3 + h / 2, [.14, h + .32, w + .36], BLUE); put('arch', u, x - .06, G + .3 + h / 2 - .06, [.14, h, w], DARK); put('cube', u, x - .1, G + .3 + h * .3, [.1, h * .6, .06], [.32, .2, .1]); };
    for (const e of [-1, 1]) { for (let i = 0; i < 3; i++) arch(e * (4.3 + i * 2.85), 1.75, 3.1, F - .02); for (let i = 0; i <= 3; i++) { put('cube', e * (2.95 + i * 2.8), F - .1, G + H / 2, [.35, H, .3], WHITE); put('cone', e * (2.95 + i * 2.8), F - .1, G + H + 1.25, [.3, .9, .3], BLUE); } }
    put('cube', 0, F - .5, G + 2.9, [2.2, 5.8, 5.4], WHITE); for (const u of [-1.65, 0, 1.65]) arch(u, 1.25, u ? 2.7 : 3.3, F - 1.62); for (const u of [-.85, .85]) put('cube', u, F - 1.64, G + 4.35, [.1, .5, .5], GOLD, { rx: Q }); for (const e of [-1, 1]) for (let i = 0; i < 2; i++) put('cube', e * (5.72 + i * 2.85), F - .02, G + 4.1, [.1, .42, .42], GOLD, { rx: Q });
    let y = G + 5.8; for (const [w, h, t] of [[5.8, .28, 1], [4.4, 1.35], [4.8, .22, 1], [3.1, 1.25], [3.5, .2, 1], [1.9, 1.5], [2.3, .2, 1]]) { put('cube', 0, F + .4, y + h / 2, [w * .75, h, w], t ? BLUE : WHITE); if (!t) { put('arch', 0, F + .4 - w * .375, y + h * .48, [.1, h * .8, w * .26], BLUE); for (const e of [-1, 1]) put('cone', e * w * .52, F + .4 - w * .32, y + h * .75, [.26, h * 1.2, .26], WHITE); } y += h; }
    put('cone', 0, F + .4, y + .6, [1.2, 1.2, 1.2], WHITE); put('cube', 0, F + .4, y + 1.95, [.13, 1.7, .13], RED); put('cube', 0, F + .4, y + 2.25, [.13, .13, 1], RED);
    label(0, F - 1.68, G + 5.15, 4.6, .62, ['அன்னை வேளாங்கண்ணி ஆலயம்'], '#e9e6da', '#123a86'); label(9, 7.6, 2.1, 3.2, 1.1, ['அன்னை வேளாங்கண்ணி ஆலயம்', 'ANNAI VELANKANNI CHURCH'], '#123a86', '#ffffff'); for (const u of [7.7, 10.3]) put('cube', u, 7.7, .6, [.09, 3.6, .09], GREY);
    // blue and white posts, a low blue fence and the strings of feast-day flags
    const top = [0, F + .4, y + .9], cols = [WHITE, GOLD, BLUE]; for (const [u, d, h] of [[-14, 13, 4.4], [-9, 12.6, 4.2], [-3.5, 12.4, 4], [3.5, 12.4, 4], [9, 12.6, 4.2], [14, 13, 4.4], [-14.5, 24, 5.4], [14.5, 24, 5.4]]) { put('rod', u, d, G + h / 2, [.09, h, .09], BLUE); lines([u, d, G + h], top); for (let i = 1; i < 17; i++) { const t = i / 17, sag = 2.2 * t * (1 - t); put('cube', u + (top[0] - u) * t, d + (top[1] - d) * t, G + h + (top[2] - G - h) * t - sag - .16, [.02, .3, .24], cols[i % 3], { ry: i }); } }
    for (let i = -7; i <= 7; i++) if (Math.abs(i) > 1) { put('cube', i * 2, 12.2, G + .45, [.08, .9, .08], BLUE); put('cube', i * 2, 12.2, G + .7, [.05, .06, 2], BLUE); put('cube', i * 2, 12.2, G + .35, [.05, .06, 2], WHITE); }
    put('cube', 0, 20, G + .6, [1.6, 1.2, 1.6], WHITE); put('rod', 0, 20, G + 2.3, [.42, 2.2, .42], BLUE); put('dome', 0, 20, G + 3.55, [.42, .5, .42], [.6, .42, .3]);
    veh('alto', -12.5, 15.5, Q); veh('auto', 12.5, 16, 0); veh('bike', 11, 18.5, .4); veh('scooter', 9.8, 18.7, .5);
  },
  // Coonoor railway station: dark stone, red tiled roofs, round arches below and a gabled upper floor in the middle.
  station({ put, label, veh }) {
    const G = -3, F = 34; put('cube', 2, 26, G - .08, [15, .2, 50], [.2, .2, .195]);
    put('stone', 2, F + 6, G + 2, [9, 4, 33], STONE); put('ridge', 2, F + 6, G + 5, [11.5, 2.1, 35], TILE); put('stone', 2, F + 6.5, G + 5, [7, 3.6, 21], STONE); put('ridge', 2, F + 6.5, G + 7.7, [8.6, 2, 23], TILE);
    put('stone', 2, F + .8, G + 3.6, [3.4, 7.2, 6.4], STONE); put('gable', 2, F + 1.6, G + 8.25, [6, 2.1, 7.2], TILE); put('gable', 2, F - .93, G + 7.95, [.12, 1.55, 5.6], STONE); put('cube', 2, F - .96, G + 5.1, [.1, 1.5, 2], [.6, .6, .56]); put('cube', 2, F - 1, G + 5.1, [.1, 1.25, 1.75], [.03, .08, .3]); put('rod', 2, F - .98, G + 7.6, [.7, .1, .7], WHITE, { rz: Math.PI / 2 });
    for (const u of [-12.6, -8.4, -4.4, 2, 8.4, 12.4, 16.4]) { const m = u === 2, x = m ? F - .94 : F + 1.46; put('round', u, x, G + 1.55, [.12, 3.1, m ? 3 : 2.9], [.34, .31, .27]); put('round', u, x - .04, G + 1.4, [.12, 2.8, m ? 2.5 : 2.4], DARK); }
    for (const u of [-6.5, -3, 7, 10.5]) { put('cube', u, F + 2.98, G + 5.3, [.08, 1.35, 1.2], WHITE); put('cube', u, F + 2.95, G + 5.3, [.08, 1.15, 1], [.03, .07, .22]); }
    label(-4.8, F + 2.9, G + 6.45, 5, .7, ['COONOOR'], '#0c2417', '#54f08a'); label(8.8, F + 2.9, G + 6.45, 5, .7, ['குன்னூர்'], '#0c2417', '#54f08a');
    for (const [u, w] of [[-22, 13], [-38, 13]]) { put('cube', u, F + 5, G + 3.3, [6, .2, w], TILE, { rz: .16 }); for (const e of [-1, 1]) for (const d of [2.6, 7.4]) put('cube', u + e * w * .44, F + d, G + 1.6, [.16, 3.2, .16], [.4, .05, .04]); }
    // the yellow station name board, and a length of platform with two blue and cream coaches
    for (const e of [-1, 1]) put('cube', 23 + e * 1.7, 24, G + 1.2, [.14, 2.4, .14], DARK); put('cube', 23, 24.06, G + 2, [.1, 1.7, 4], GOLD); label(23, 24, G + 2, 3.9, 1.6, ['குன்னூர்', 'COONOOR', '1711 M'], '#e9b80f', '#111111');
    for (const u of [-28, -40]) { put('cube', u, F + 13, G + 1.6, [2.1, 1.3, 11], [.03, .09, .3]); put('cube', u, F + 13, G + 2.7, [2.1, .95, 11], [.66, .6, .44]); put('cube', u, F + 13, G + 3.25, [2.3, .16, 11.3], GREY); for (let i = -4; i <= 4; i++) put('cube', u + i * 1.15, F + 11.93, G + 2.65, [.06, .65, .8], DARK); }
    veh('auto', -8, 23, Q * 2); veh('auto', -5, 23, Q * 2); veh('city', 6, 24, Q * 2); veh('alto', 10, 24, Q * 2); veh('alto', 14, 23.5, Q * 2);
  },
  // Wellington police station: a tall dark-red building, gable end to the road, behind a white wall.
  police({ put, label }) {
    const M = [.36, .045, .045]; put('cube', 0, 17.5, 4, [12, 8, 9], M); put('gable', 0, 17.5, 9, [13.2, 2, 10.4], [.33, .32, .3]); put('gable', 0, 11.48, 8.85, [.1, 1.7, 8.6], M); put('cube', 0, 11.45, 3.9, [.08, .1, 9], CREAM); for (const y of [2.3, 5.4]) for (const u of [-2.6, 2.6]) { put('cube', u, 11.44, y, [.1, 1.5, 1.8], WHITE); put('cube', u, 11.4, y, [.1, 1.3, 1.6], DARK); put('cube', u, 11.2, y + .95, [.6, .08, 2.2], CREAM); }
    label(0, 11.38, 7.1, 6.4, 1.3, ['K1 காவல் நிலையம்', 'WELLINGTON POLICE STATION'], '#6b1010', '#ffffff'); for (const e of [-1, 1]) put('cube', e * 3.6, 9.9, .85, [.22, 1.7, 3.6], [.62, .6, .55]);
  },
  // The grey three-storey block above the road at Wellington, 20 m long as on the building map.
  greyblock({ put }) {
    const G = 1.9; put('cube', 0, 21, G + 4.6, [10, 9.4, 20], [.27, .3, .35]); for (let f = 0; f < 3; f++) { put('cube', 0, 15.9, G + 3 + f * 3, [.35, .22, 20.3], [.5, .51, .52]); for (let i = 0; i < 5; i++) { const u = -8 + i * 4; put('cube', u, 15.96, G + 1.7 + f * 3, [.1, 1.45, 2.5], [.6, .6, .58]); put('cube', u, 15.93, G + 1.7 + f * 3, [.1, 1.25, 2.3], [.03, .06, .14]); put('cube', u, 15.9, G + 1.7 + f * 3, [.1, 1.25, .07], [.5, .5, .5]); } }
    for (let i = 0; i < 5; i++) put('cube', -9.8 + i * 4.9, 15.86, G + 4.8, [.4, 9.6, .3], [.5, .51, .52]); put('cube', 0, 21, G + 9.5, [10.4, .3, 20.4], CONC);
  },
  // Bus shelters: tiled roof on posts, or a plain concrete one.
  shelter({ put, label, gy }, s, e, o) {
    const D = o.d, w = o.w || 5.5, R = o.tiled ? TILE : CONC, L = Math.min(0, gy(0, D + 1)); put('cube', 0, D, L / 2 + .02, [2.4, .3 - L, w + .4], CONC); if (o.tiled) put('ridge', 0, D, 3.05, [3.8, .9, w + 1.4], R); else put('cube', 0, D - .1, 2.68, [2.9, .16, w + .6], R);
    for (const u of [-1, 1]) for (const d of [-.95, .95]) put('cube', u * w * .46, D + d, 1.4, [.14, 2.6, .14], o.tiled ? WOOD : CREAM); put('cube', 0, D + 1.05, 1.1, [.12, 2, w], o.tiled ? [.42, .33, .24] : CREAM); put('cube', 0, D + .7, .6, [.45, .08, w - .5], [.3, .3, .28]); label(0, D - (o.tiled ? 1.3 : 1.58), 2.62, Math.min(w, 5), .46, [o.t], '#123a86', '#ffffff');
  },
  // Bus stop post with a name plate facing the traffic.
  busstop({ put, label }, s, e, o) { const d = o.d; put('rod', 0, d, 1.35, [.07, 2.7, .07], GREY); put('cube', .03, d, 2.35, [1.1, .8, .04], WHITE); label(0, d, 2.35, 1.05, .75, ['BUS STOP', ...o.t], '#123a86', '#ffffff', 1); },
  // Blue hospital sign and green direction sign, both facing the traffic.
  hospital({ put, label }, s, e, o) { put('rod', .05, o.d, 1.4, [.07, 2.8, .07], GREY); label(0, o.d, 2.55, 1.25, 1.25, ['H', ...o.t], '#0b4aa2', '#ffffff', 1); },
  signpost({ put, label }, s, e, o) { for (const x of [-.9, .9]) put('rod', .06, o.d + x, 1.4, [.07, 2.8, .07], GREY); label(0, o.d, 2.45, 2.4, 1.2, o.t, '#0c5c38', '#ffffff', 1); },
  // Height limit bar before the railway bridge.
  heightbar({ put }) { for (const e of [-1, 1]) put('cube', 0, e * 5, 2.5, [.2, 5.4, .2], [.7, .5, .05]); for (let i = -5; i <= 5; i++) put('cube', 0, i * .92, 4.95, [.93, .3, .16], i % 2 ? [.03, .03, .03] : [.7, .5, .05]); },
  gantry({ put, label }) { for (const e of [-1, 1]) put('cube', 0, e * 6.6, 3, [.24, 6.2, .24], GREY); put('cube', .1, 0, 5.7, [13.4, .16, .16], GREY); label(0, 0, 5.75, 8.4, 1.25, ['குன்னூர்  COONOOR'], '#0c5c38', '#ffffff', 1); },
  signals({ put }) { for (const [u, d] of [[-7, -6.6], [7, 6.6]]) { put('rod', u, d, 1.7, [.12, 3.6, .12], [.7, .5, .05]); put('cube', u, d, 3.7, [.34, 1.05, .3], DARK); [[.45, .02, .02], [.4, .22, .02], [.02, .3, .08]].forEach((c, i) => put('dome', u - .15 * Math.sign(-u || 1) * -1, d, 4 - i * .31, [.22, .22, .22], c)); } },
  // Electricity board transformer: two poles, cross-arms and the grey tank between them.
  transformer({ put, label }) { for (const u of [-1.3, 1.3]) put('rod', u, 7.7, 4.4, [.2, 9, .2], [.36, .34, .3]); for (const y of [4, 5.6, 7, 8.4]) put('cube', 0, 7.7, y, [.14, .14, 3.4], [.3, .12, .08]); put('cube', 0, 7.7, 4.75, [.9, 1.15, 1.3], GREY); for (const u of [-.4, 0, .4]) { put('rod', u, 7.7, 5.55, [.1, .5, .1], [.3, .1, .06]); put('rod', u * 2.2, 7.7, 8.7, [.1, .4, .1], [.55, .52, .46]); } put('cube', 3.4, 7.9, 1, [.7, 2, 1.1], [.04, .12, .35]); label(-4.4, 7.4, 2, 3, 1.2, ['மின் வாரியம்', 'ELECTRICITY BOARD'], '#f0eee4', '#123a86'); for (const u of [-5.7, -3.1]) put('cube', u, 7.5, 1.1, [.08, 2.4, .08], GREY); },
  // Coonoor bus stand, below the road on the left.
  busstand({ put, label, veh }) {
    const G = -3; put('cube', 0, 43, G - .08, [44, .2, 58], [.2, .2, .195]); put('cube', 0, 70, G + 2.6, [8, 5.2, 46], CREAM); put('cube', 0, 64, G + 4.3, [7, .25, 48], CONC); put('cube', 0, 69, G + 5.5, [11, .5, 47], [.1, .3, .5]); for (let i = -5; i <= 5; i++) { put('cube', i * 4.4, 61.2, G + 2.1, [.3, 4.2, .3], CONC); put('cube', i * 4.4 + 2, 65.95, G + 1.5, [.1, 2.7, 3], i % 2 ? [.05, .2, .3] : DARK); } label(0, 63.4, G + 6.6, 15, 1.7, ['குன்னூர் பேருந்து நிலையம்', 'COONOOR BUS STAND'], '#123a86', '#ffffff');
    [-20, -14.5, -9, 1, 6.5, 17].forEach((u, i) => veh('bus', u, 53, Q * 2, i)); veh('bus', -12, 31, .3, 1); veh('auto', 14, 27, 0); veh('auto', 17.5, 27, 0); veh('auto', 21, 27, 0);
  },
  // Public steps between the shops, climbing to the offices above.
  steps({ put, gy }) { for (let i = 0; i < 44; i++) { const d = 9 + i * .4, y = Math.max(0, gy(0, d)) + .12; put('cube', 0, d, y - .4, [.42, 1, 2.4], i % 2 ? CONC : [.36, .35, .33]); } for (const e of [-1, 1]) for (let i = 0; i < 9; i++) put('cube', e * 1.25, 9.4 + i * 2, Math.max(0, gy(0, 9.4 + i * 2)) + .6, [.06, 1.2, .06], [.05, .25, .45]); },
  // Mosque on the slope behind the petrol station.
  mosque({ put, gy }) { const d = 37, y = gy(0, d - 4), G = [.03, .3, .13]; put('cube', 0, d, y + 2, [9, 7, 12], WHITE); put('cube', 0, d, y + 5.6, [9.4, .3, 12.4], G); for (const u of [-4, 0, 4]) { put('arch', u, d - 4.52, y + 2.6, [.1, 3, 2], G); put('arch', u, d - 4.56, y + 2.5, [.1, 2.7, 1.6], DARK); } put('dome', 0, d, y + 6.4, [5, 5, 5], G); for (const u of [-5.6, 5.6]) { put('rod', u, d - 4, y + 4.5, [1, 11, 1], WHITE); put('rod', u, d - 4, y + 8.6, [1.5, .25, 1.5], G); put('dome', u, d - 4, y + 10.2, [1.1, 1.6, 1.1], G); } },
  // Gateway and red-railed bridge on the Wellington road at Black Bridge. u runs along that road.
  arch({ put }) {
    const R = [.45, .06, .05]; for (const e of [-1, 1]) { put('cube', 0, e * 5.1, 2.6, [1.6, 5.6, 1.4], WHITE); put('cube', 0, e * 5.1, 5.5, [1.9, .3, 1.8], R); put('dome', 0, e * 5.1, 5.9, [1, 1, 1], WHITE); put('cube', 0, e * 7.6, 1.2, [3.4, 2.4, .5], WHITE); put('cube', 0, e * 7.6, 2.45, [3.5, .18, .6], R); }
    put('cube', 0, 0, 5.1, [9.6, 1.1, .9], WHITE); put('cube', 0, 0, 5.75, [10.2, .22, 1.2], R); put('cube', 0, 0, 4.5, [9.4, .14, 1], R); put('cube', 0, 0, 6.3, [3.2, .9, .7], WHITE); put('cube', 0, 0, 6.85, [3.6, .18, .9], R);
  },
};
