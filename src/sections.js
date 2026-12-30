// What lines the road from Aruvankadu to Coonoor, stretch by stretch, written down by hand after looking at the real road.
// s = metres along the road, side -1 = left (valley), 1 = right (hill).
// flat = how far the level ground reaches from the centreline; front = where buildings begin; open = keep the view clear of trees.
// drop = the ground falls away by this much just past the edge, with the houses down there; single = houses beside the road have one floor.
export const START = 10300;
// Stretches where every building stands on its real outline (tools/build-buildings.mjs). Nothing is invented there except how the fronts look.
// Where one stands by the road, src/road.js widens or narrows the level ground described below to meet it.
export const REAL = [[10200, 17000]];
// edge, valley side: scrub, guard (steel rail), kerb (low wall), stone (wall), railing, fence, row (buildings)
// wall, hill side: earth, rock, stone, plaster, stripes
export const LEFT = [
  [10300, 10440, { flat: 5.6, wall: 'plaster' }], [10440, 10470, { flat: 5.6, wall: 'earth' }], [10470, 10750, { flat: 8.4, front: 8.4, edge: 'row', park: .8 }], [10750, 10890, { flat: 5.4, edge: 'scrub', open: 1, hazard: 1 }],
  [10890, 11090, { flat: 5.6, edge: 'kerb', open: 1 }], [11090, 11470, { flat: 6.4, edge: 'scrub', open: 1, single: 1 }], [11470, 11534, { flat: 5.8, edge: 'scrub', open: 1, hazard: 1 }], [11534, 11590, { flat: 7.4, edge: 'verge', open: 1, park: .35, small: 1 }], [11590, 11640, { flat: 5.8, edge: 'scrub', open: 1, hazard: 1 }],
  [11640, 12020, { flat: 6, edge: 'scrub', open: 1 }], [12020, 12280, { flat: 5.6, edge: 'scrub' }], [12280, 12490, { flat: 5.6, edge: 'railing', open: 1, drop: 3 }],
  [12490, 12908, { flat: 5.6, edge: 'fence', open: 1 }], [12908, 12970, { flat: 10, edge: 'verge', open: 1, park: .6 }], [12970, 13540, { flat: 5.4, edge: 'guard' }], [13540, 13690, { flat: 5.6, edge: 'scrub', hazard: 1, open: 1 }],
  [13690, 13742, { flat: 13, front: 6.9, edge: 'row', park: .4 }], [13742, 13846, { flat: 8.6, edge: 'scrub', park: .6, open: 1 }], [13846, 14032, { flat: 14, front: 6.9, edge: 'row', park: .7, single: 1 }], [14032, 14064, { flat: 8.6, edge: 'scrub' }], [14064, 14090, { flat: 13, front: 6.9, edge: 'row', park: .4 }], [14090, 14780, { flat: 5.4, edge: 'guard' }],
  [14780, 15040, { flat: 5.8, edge: 'scrub', open: 1, hazard: 1 }], [15040, 15190, { flat: 9, edge: 'scrub', park: .5 }], [15190, 15640, { flat: 5.4, edge: 'guard' }],
  [15640, 15745, { flat: 9, edge: 'guard', park: .5, open: 1 }], [15745, 15805, { flat: 6.4, edge: 'verge', open: 1 }], [15805, 17000, { flat: 7.6, edge: 'stone', open: 1, park: .35, small: 1 }],
];
export const RIGHT = [
  [10300, 10480, { flat: 7, edge: 'scrub', open: 1 }], [10480, 10690, { flat: 9.5, front: 9, edge: 'row' }], [10690, 11130, { flat: 7, wall: 'earth', park: .15 }],
  [11130, 11470, { flat: 7.6, wall: 'earth', park: .3 }], [11470, 11640, { flat: 8.6, wall: 'plaster', park: .6 }], [11640, 12020, { flat: 8.4, wall: 'stone', park: .6 }],
  [12020, 12290, { flat: 5.8, wall: 'rock' }], [12290, 12470, { flat: 6, wall: 'plaster' }], [12470, 12560, { flat: 5.8, wall: 'rock' }], [12560, 12850, { flat: 6.6, wall: 'plaster' }], [12850, 13560, { flat: 5.8, wall: 'earth' }], [13560, 13690, { flat: 6, wall: 'earth' }],
  [13690, 13816, { flat: 14, front: 8.8, edge: 'row', park: .6 }], [13816, 13900, { flat: 7.4, wall: 'earth' }], [13900, 13990, { flat: 8.2, wall: 'earth', park: .8 }], [13990, 14028, { flat: 9.4, edge: 'scrub', park: .7 }], [14028, 14090, { flat: 16, front: 8.8, edge: 'row', park: .6 }], [14090, 14400, { flat: 8.4, wall: 'earth', park: .3, truck: 1 }], [14400, 14760, { flat: 5.6, wall: 'earth' }],
  [14760, 14930, { flat: 8.2, wall: 'stripes', park: .4 }], [14930, 15060, { flat: 6, wall: 'earth' }], [15060, 15160, { flat: 21, wall: 'plaster' }], [15160, 15640, { flat: 5.6, wall: 'rock' }],
  [15640, 15800, { flat: 10.5, front: 9, edge: 'row', park: 1, truck: 1 }], [15800, 15950, { flat: 8.4, front: 7.4, edge: 'row' }], [15950, 16045, { flat: 21, wall: 'plaster' }], [16045, 16115, { flat: 9, wall: 'plaster' }], [16115, 16215, { flat: 10.5, front: 8.6, edge: 'row', park: .7 }], [16215, 16292, { flat: 11, front: 10.6, edge: 'row', park: .5 }], [16292, 17000, { flat: 6, wall: 'earth' }],
];
// Rows of invented buildings, for stretches outside REAL: from, to, side, style, share of the row that is built. raised = standing on the bank above the road.
export const ROWS = [
];
// Single things: s, side, what
export const THINGS = [[10620, 1, 'gate'], [11440, 1, 'temple'], [13658, 0, 'bridge'], [13940, 1, 'minaret'], [15110, 1, 'fuel'], [16002, 1, 'fuel'], [15850, -1, 'hoarding'], [15990, -1, 'hoarding'], [16030, -1, 'hoarding'],
  [11558, -1, 'church'], [15778, -1, 'station'], [14034, 1, 'police'], [14017, 1, 'greyblock'], [16126, -1, 'busstand'], [16002, 1, 'mosque'], [15772, 1, 'steps'], [16092, 1, 'transformer'], [16086, 0, 'signals'], [16106, 0, 'gantry'], [13678, 0, 'heightbar'], [12918, -1, 'arch', { along: 44 }],
  [10592, 1, 'shelter', { d: 7.6, t: 'ARUVANKADU · அரவங்காடு' }], [11746, 1, 'shelter', { d: 7.3, t: 'BOYS COMPANY · பாய்ஸ் கம்பெனி' }], [12942, -1, 'shelter', { d: 8.2, w: 8, tiled: 1, t: 'BLACK BRIDGE' }], [13972, -1, 'shelter', { d: 8.3, t: 'WELLINGTON · வெலிங்டன்' }], [14006, 1, 'shelter', { d: 7.4, t: 'WELLINGTON · வெலிங்டன்' }],
  [10602, -1, 'busstop', { d: 5, t: ['ARUVANKADU'] }], [11776, -1, 'busstop', { d: 5.4, t: ['BOYS COMPANY'] }], [12922, 1, 'busstop', { d: 5.1, t: ['BLACK BRIDGE'] }], [13484, -1, 'busstop', { d: 4.9, t: ['WELLINGTON'] }], [16042, -1, 'busstop', { d: 6.6, t: ['COONOOR'] }],
  [10450, 1, 'hospital', { d: 5.8, t: ['CORDITE FACTORY'] }], [13440, 1, 'hospital', { d: 5, t: ['CANTONMENT'] }], [15280, -1, 'hospital', { d: 4.7, t: ['DHANAM'] }], [15764, 1, 'signpost', { d: 7.2, t: ['TALUK OFFICE · COURT', 'POST OFFICE · DSP OFFICE'] }], [15720, -1, 'signpost', { d: 7, t: ['COONOOR', 'RAILWAY STATION'] }], [16062, -1, 'signpost', { d: 6.2, t: ['BUS STAND', 'KATTABETTU'] }],
  [11528, -1, 'milestone'], [12118, -1, 'milestone'], [12494, -1, 'milestone']];
// Ground levelled or kept free for a landmark: s, side, from and to along the road, from and to outwards, height above the road (none = only kept free of houses and plants).
export const PADS = [[11558, -1, -16, 16, 11.5, 45, -2.7], [15778, -1, -46, 28, 17, 50, -3.1], [16126, -1, -29, 29, 21, 76, -3.1], [14017, 1, -10, 10, 14, 30, 1.9], [14017, 1, -10.5, 10.5, 6, 13.5], [14034, 1, -5, 5, 8, 25, 0], [13972, -1, -3.4, 3.4, 6, 10.4], [15772, 1, -1.5, 1.5, 8, 27], [12918, -1, -2, 50, 6, 14], [16002, 1, -8, 8, 30, 44], [11440, 1, -4, 4, 8, 17], [15110, 1, -14, 14, 5, 21], [16002, 1, -14, 14, 5, 21], [10620, 1, -9, 9, 9, 16], [11746, 1, -3.4, 3.4, 5, 9.5], [10592, 1, -3.4, 3.4, 6, 9.5], [14006, 1, -3.4, 3.4, 6, 9.5]];
// Shops that stand on their own: s, d, width, depth, floors, which sign (see SIGNS in village.js), paint.
export const EXTRA = [[16264, 15.4, 24, 9, 3, undefined, [.42, .5, .56]]];
// Mapped places whose sign goes on the nearest building: s, d, which sign, paint.
export const SIGNED = [[10394, -19, 22, [.36, .05, .05]], [10470, 21, 23], [10584, -12, 1], [10560, 12, 21], [10612, -12, 21], [10632, -12, 20, [.6, .12, .08]], [10722, -12, 16], [11694, -14, 19], [11784, -16, 11], [11796, 14, 24], [13458, 31, 23, [.72, .7, .64]], [14062, 13, 20, [.6, .12, .08]], [15794, 13, 25, [.42, .2, .12]], [15854, 11, 10], [15900, 11, 4]];
// Single trees: s, metres from the centreline, kind (tulip = African tulip tree with red flowers)
export const TREES = [[16234, -6.6, 'gum'], [16247, -6.9, 'gum'], [16259, -6.5, 'gum'], [16268, -7, 'broad'], [16282, -6.7, 'gum'], [16301, -6.8, 'gum'], [10330, 11, 'gum'], [10660, 14, 'broad'], [10672, 19, 'broad'], [11862, -8.4, 'tulip'], [12105, -8, 'gum'], [12128, -8.5, 'gum'], [12690, 9.5, 'tulip'], [12735, -9, 'gum'], [13715, -8.6, 'broad'], [13732, -9.4, 'broad'], [13750, -8.8, 'broad'], [13768, -9, 'broad'], [14205, -9, 'broad'], [15672, -12.5, 'tulip'], [15694, -13, 'tulip'], [15716, 11.5, 'broad'], [15880, -11, 'tulip'], [15925, -11, 'broad']];
export const section = (s, d) => { if (s < START) return null; const t = d < 0 ? LEFT : RIGHT; for (const q of t) if (s < q[1]) return q[2]; return t.at(-1)[2]; };
