'use strict';
// Pixel-Grafiken: Spielfigur, Gegner, Items, Kacheln und Hintergründe.

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// Baut ein Sprite aus Textzeilen. outline: Farbe für 1px-Kontur (Canvas wird dann 2px größer).
function spriteFromRows(rows, pal, outline) {
  const h = rows.length, w = rows[0].length;
  const pad = outline ? 1 : 0;
  const c = mkCanvas(w + pad * 2, h + pad * 2);
  const g = c.getContext('2d');
  const img = g.createImageData(c.width, c.height);
  const opaque = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const ch = rows[y][x];
    return ch !== '.' && ch !== ' ' && pal[ch];
  };
  const put = (x, y, rgb) => {
    const i = (y * c.width + x) * 4;
    img.data[i] = rgb[0]; img.data[i + 1] = rgb[1]; img.data[i + 2] = rgb[2]; img.data[i + 3] = 255;
  };
  if (outline) {
    const oc = hexToRgb(outline);
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      if (opaque(x, y)) continue;
      if (opaque(x - 1, y) || opaque(x + 1, y) || opaque(x, y - 1) || opaque(x, y + 1)) put(x + pad, y + pad, oc);
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (opaque(x, y)) put(x + pad, y + pad, hexToRgb(pal[rows[y][x]]));
  }
  g.putImageData(img, 0, 0);
  return c;
}

function flipCanvas(src) {
  const c = mkCanvas(src.width, src.height);
  const g = c.getContext('2d');
  g.translate(src.width, 0); g.scale(-1, 1); g.drawImage(src, 0, 0);
  return c;
}

function pair(rows, pal, outline) {
  const r = spriteFromRows(rows, pal, outline);
  return { r, l: flipCanvas(r) };
}

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const OUTLINE = '#1c0f1a';

// ---------------------------------------------------------------- Spielfigur "Frotz"
// Lange rotbraune Haare, Vollbart, Sonnenbrille, senfgelbes Shirt, Jeansshorts, barfuß, Uhr.
const PLAYER_PAL = {
  H: '#c9461a', h: '#f27d3a', G: '#862a0c', B: '#f3e6c4', S: '#f2b68b', s: '#cf8d63', K: '#141414', k: '#6f86a6',
  R: '#a9471e', r: '#6e2a10', Y: '#e8a51e', y: '#b37a10', J: '#5f89b8', j: '#3c6192',
  w: '#dfe7f0', W: '#3a3a3a'
};

const P_HEAD = [
  '....HHHHHH......',
  '...HhhhhhhHH....',
  '..HHhHHHHHhHH...',
  '..HHHSSSSSSHH...',
  '..HHSKKKSKKKS...',
  '..HHSKkKSKkKS...',
  '..HhSSSSSSsSS...',
  '..HHRSrrrrrSR...',
  '..GHRRRRrRRRR...',
  '...G.RRRRRRR....',
  '......RRRRR.....'
];

// Tiefer Pferdeschwanz: im Nacken mit cremefarbenem Haargummi gebunden.
// Die Frames werden dafür links um 2 Spalten verbreitert (Platz für den Zopf).
const PONY_HANG = {
  7: { 4: 'B' }, 8: { 3: 'B', 4: 'B' },
  9: { 2: 'H', 3: 'h', 4: 'H' }, 10: { 1: 'G', 2: 'H', 3: 'h' }, 11: { 1: 'G', 2: 'H', 3: 'H' },
  12: { 1: 'G', 2: 'h', 3: 'H' }, 13: { 1: 'G', 2: 'H', 3: 'G' }, 14: { 1: 'G', 2: 'H' }, 15: { 2: 'G' }
};
const PONY_FLY = { // weht beim Laufen und Springen nach hinten
  7: { 4: 'B' }, 8: { 3: 'B', 4: 'B' }, 9: { 0: 'h', 1: 'H', 2: 'H', 3: 'h' },
  10: { 0: 'G', 1: 'H', 2: 'H', 3: 'G' }, 11: { 0: 'G', 1: 'h', 2: 'G' }, 12: { 0: 'G' }
};
const PONY_PAD = 2;
function withPonytail(rows, map) {
  return rows.map((row, y) => {
    const a = ('.'.repeat(PONY_PAD) + row).split('');
    const m = map[y];
    if (m) for (const x in m) if ('.YyHhG'.includes(a[x])) a[x] = m[x];
    return a.join('');
  });
}

const P_IDLE = P_HEAD.concat([
  '..HYYYYYRYYYYH..',
  '.YYYYYYYYYYYYYY.',
  'YYy.YYYYYYYY.yYY',
  'SS..YYYYYYYY..SS',
  '.SS.YYYYYYYY.WS.',
  '..SSYYYYYYYYSS..',
  '....JJJJJJJJ....',
  '....JJJjJJJJ....',
  '...JJJJ..JJJJ...',
  '...www....www...',
  '...SS......SS...',
  '..SS........SS..',
  '.SSS........SSS.'
]);

const P_RUN0 = P_HEAD.concat([
  '..HYYYYYRYYYYH..',
  '..YYYYYYYYYYYY..',
  '.YYyYYYYYYYYyYY.',
  '.SS.YYYYYYYY.SS.',
  '.SS.YYYYYYYY.WS.',
  '....YYYYYYYY....',
  '....JJJJJJJJ....',
  '...JJJJjJJJJJ...',
  '..JJJJ...JJJJ...',
  '..www.....www...',
  '.SS........SS...',
  'SS..........SS..',
  'S............SSS'
]);

const P_RUN1 = P_HEAD.concat([
  '..HYYYYYRYYYYH..',
  '..YYYYYYYYYYYY..',
  '..YyYYYYYYYYyY..',
  '..SYYYYYYYYYYS..',
  '..SYYYYYYYYYYW..',
  '...YYYYYYYYYYS..',
  '....JJJJJJJJ....',
  '....JJJjJJJJ....',
  '.....JJJJJJ.....',
  '.....wwwwww.....',
  '......SSSS......',
  '......SS.SS.....',
  '.....SSS.SSSS...'
]);

const P_RUN2 = P_HEAD.concat([
  '..HYYYYYRYYYYH..',
  '..YYYYYYYYYYYY..',
  '.YYyYYYYYYYYyY..',
  '.SS.YYYYYYYY.S..',
  '..S.YYYYYYYY.WS.',
  '....YYYYYYYY..S.',
  '....JJJJJJJJ....',
  '....JJJjJJJJ....',
  '...JJJJ.JJJJ....',
  '...www...www....',
  '..SS......SS....',
  '..SS.......SS...',
  '.SSS.......SSSS.'
]);

const P_JUMP = [
  '....HHHHHH......',
  '...HhhhhhhHH....',
  '..HHhHHHHHhHH...',
  '..HHHSSSSSSHH...',
  '..HHSKKKSKKKS...',
  '..HHSKkKSKkKS.SS',
  '..HhSSSSSSsSS.SS',
  '..HHRSrrrrrSR.WS',
  '..GHRRRRrRRRR.YY',
  '...G.RRRRRRR.YYY',
  '......RRRRR.YYY.',
  '..HYYYYYRYYYYY..',
  '.YYYYYYYYYYYYY..',
  'SYyYYYYYYYYYY...',
  'SS.YYYYYYYYYY...',
  '...YYYYYYYYYY...',
  '...JJJJJJJJJJ...',
  '...JJJJjJJJJJSS.',
  '..JJJJJ.JJJJSS..',
  '..www....wwS....',
  '..SS............',
  '.SS.............',
  '.SSS............',
  '................'
];

const P_DEAD = [
  '..SS..HHHHHH..SS',
  '..SS.HhhhhhhH.SS',
  '..YYHHhHHHHhHHYY',
  '..YYHHSSSSSSHHYY',
  '..YHHSKKKSKKKSHY',
  '..YHHSKkKSKkKSHY',
  '..YHHSSSSSSSSSHY',
  '..Y.HRSSrrrSSRHY',
  '..Y.HRRRrrrRRRHY',
  '..YY.HRRRRRRRHYY',
  '...Y...RRRRR..Y.',
  '...YYYYYYRYYYYY.',
  '...YYYYYYYYYYYY.',
  '...YYYYYYYYYYYY.',
  '....YYYYYYYYYY..',
  '....YYYYYYYYYY..',
  '....JJJJJJJJJJ..',
  '....JJJJjJJJJJ..',
  '....JJJJ..JJJJ..',
  '....www....www..',
  '....SS......SS..',
  '....SS......SS..',
  '...SSS......SSS.',
  '................'
];

// ---------------------------------------------------------------- Gegner & Items
const CRAB_PAL = { C: '#e0412c', c: '#8f1f16', E: '#ffffff', e: '#111111', L: '#ff8a6a' };
const CRAB_A = [
  '................',
  '................',
  '...E........E...',
  '...e........e...',
  '..cCc......cCc..',
  '.cCLCc....cCLCc.',
  '.cCCCc....cCCCc.',
  '..cCc......cCc..',
  '....CCCCCCCC....',
  '...CLLCCCCCCC...',
  '..CCCCCCCCCCCC..',
  '..CCCcCCCCcCCC..',
  '...cCCCCCCCCc...',
  '..c.c.c..c.c.c..',
  '.c..c..c.c..c.c.',
  '.c...c......c..c'
];
const CRAB_B = CRAB_A.slice(0, 13).concat([
  '..c.c.c..c.c.c..',
  '..c.c..c..c..c..',
  '.c..c...c..c...c'
]);
const CRAB_FLAT = [
  '................', '................', '................', '................',
  '................', '................', '................', '................',
  '................', '................', '................',
  '..cCc......cCc..',
  '.cCCCcCCCCcCCCc.',
  '..CCCCxCCxCCCC..',
  '..cCCCCCCCCCCc..',
  '.c.c.c.c.c.c.c.c'
];

const GULL_PAL = { W: '#f6f6f2', G: '#a3adb6', g: '#5b646c', O: '#f39a1d', e: '#111111' };
const GULL_UP = [
  '................',
  '.........gG.....',
  '........gGG.....',
  '.......gGGW.....',
  '......gGGWW.....',
  '..WW..GGWW......',
  '.WeWWGGWW.......',
  'OOWWWWWWWWWWW...',
  '..WWWWWWWWWWGG..',
  '...WWWWWWWWWgg..',
  '.....WWWWW......',
  '......O..O......',
  '................',
  '................',
  '................',
  '................'
];
const GULL_DOWN = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '..WW............',
  '.WeWW...........',
  'OOWWWWWWWWWWW...',
  '..WWWWGGGWWWGG..',
  '...WWWWGGGWWgg..',
  '.....WWWGGG.....',
  '......O.GGGg....',
  '.........gGG....',
  '..........gg....',
  '................',
  '................'
];

const URCHIN_PAL = { U: '#4a2160', u: '#8a4fb0', k: '#1e0c28', p: '#c58ae0' };
const URCHIN = [
  '................',
  '................',
  '................',
  '................',
  '....k..k..k.....',
  '.k...k.k.k...k..',
  '..k..kkkkkk.k...',
  '...kUUUpUUUUk...',
  'kk.UUuuUUUuUU.kk',
  '..kUUupUUuUUUk..',
  '.kUUUuUUUUUuUUk.',
  'k.UUUUUUuUUUUU.k',
  '..kUUUUUUUUUUk..',
  '.k.kUUUUUUUUk.k.',
  '...k.kk..kk.k...',
  '................'
];

const JELLY_PAL = { P: '#f585c8', p: '#c44f96', w: '#ffe1f3', d: '#9a3478' };
const JELLY = [
  '................',
  '.....PPPPPP.....',
  '...PPwwPPPPPP...',
  '..PPwwPPPPPPPP..',
  '..PwPPPPPPPPPP..',
  '..PPPPPPPPPPPP..',
  '..pPPdPPPPdPPp..',
  '..pppppppppppp..',
  '...p.p.pp.p.p...',
  '...p.p..p.p.p...',
  '....p.p.p..p....',
  '...p..p..p.p....',
  '....p..p..p.....',
  '...p...p...p....',
  '................',
  '................'
];

const ENSAI_PAL = { w: '#fff8ec', B: '#dd9d4c', b: '#a8682a', o: '#c27e38' };
const ENSAIMADA = [
  '................',
  '................',
  '.....wwwwww.....',
  '...wwBBwwwBww...',
  '..wBBwwBBBwwBw..',
  '.wBwwBBwwwBBwBw.',
  '.wBwBwwBBwwBwBw.',
  '.wBwBwBwoBwBwBw.',
  '.wBwwBwBBwBwwBw.',
  '.owBwwBwwwBwBwo.',
  '..obBBwBBwBBbo..',
  '...obbbbbbbbo...',
  '................',
  '................',
  '................',
  '................'
];

const HEART_PAL = { R: '#ff3b55', r: '#b3122c', w: '#ffd0d8', k: '#2a0a12' };
const HEART = [
  '.kk.kk.',
  'kRRkRRk',
  'kRwRRrk',
  'kRRRRrk',
  '.kRRrk.',
  '..krk..',
  '...k...'
];
const HEART_EMPTY = [
  '.kk.kk.',
  'k..k..k',
  'k.....k',
  'k.....k',
  '.k...k.',
  '..k.k..',
  '...k...'
];

function makeCoinFrames() {
  const frames = [];
  const widths = [10, 7, 4, 7];
  for (let f = 0; f < widths.length; f++) {
    const w = widths[f], h = 14;
    const c = mkCanvas(10, 14), g = c.getContext('2d');
    const ox = (10 - w) / 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = (x + 0.5 - w / 2) / (w / 2), ny = (y + 0.5 - h / 2) / (h / 2);
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      let col = '#f7c836';
      if (d > 0.62) col = '#b9790f';
      else if (nx < -0.25 && ny < 0.2 && w > 3) col = '#fff0a0';
      else if (w > 5 && Math.abs(nx) < 0.2 && Math.abs(ny) < 0.5) col = '#d89a1a';
      g.fillStyle = col;
      g.fillRect(Math.floor(ox + x), y, 1, 1);
    }
    frames.push(c);
  }
  return frames;
}

function buildSprites() {
  const S = {};
  S.player = {
    idle: pair(withPonytail(P_IDLE, PONY_HANG), PLAYER_PAL, OUTLINE),
    run: [P_RUN0, P_RUN1, P_RUN2, P_RUN1].map((f) => pair(withPonytail(f, PONY_FLY), PLAYER_PAL, OUTLINE)),
    jump: pair(withPonytail(P_JUMP, PONY_FLY), PLAYER_PAL, OUTLINE),
    dead: pair(withPonytail(P_DEAD, {}), PLAYER_PAL, OUTLINE)
  };
  S.crab = [pair(CRAB_A, CRAB_PAL, OUTLINE), pair(CRAB_B, CRAB_PAL, OUTLINE)];
  S.crabFlat = pair(CRAB_FLAT, Object.assign({ x: '#111111' }, CRAB_PAL), OUTLINE);
  S.gull = [pair(GULL_UP, GULL_PAL, OUTLINE), pair(GULL_DOWN, GULL_PAL, OUTLINE)];
  S.urchin = pair(URCHIN, URCHIN_PAL, null);
  S.jelly = pair(JELLY, JELLY_PAL, OUTLINE);
  S.ensaimada = pair(ENSAIMADA, ENSAI_PAL, OUTLINE);
  S.heart = spriteFromRows(HEART, HEART_PAL);
  S.heartEmpty = spriteFromRows(HEART_EMPTY, { k: '#2a0a12' });
  S.coin = makeCoinFrames();
  // Kleine Münze fürs HUD
  S.coinSmall = spriteFromRows([
    '.kkk.', 'kYYwk', 'kYYYk', 'kYyYk', 'kYYYk', '.kkk.'
  ], { k: '#7a4a08', Y: '#f7c836', y: '#c48a1a', w: '#fff0a0' });
  S.life = spriteFromRows([
    '.HHHH.', 'HKKKKH', 'HSSSSH', 'BRRRRH', 'GRRRR.', '..YY..'
  ], PLAYER_PAL, OUTLINE);
  return S;
}

// ---------------------------------------------------------------- Themen (Farben je Level)
const THEMES = {
  beach: {
    sand: true,
    groundTop: '#f7dc96', groundTopHi: '#fff0c4', ground: '#e3b86a', groundDark: '#c4924a', groundSpeck: '#f2cc82',
    brick: '#d99a58', brickHi: '#f0bd7c', brickLo: '#9c6230', mortar: '#7a4a22',
    stone: '#c9b79a', stoneHi: '#eadcc0', stoneLo: '#8c7a5e',
    water: '#2aa3d8', waterHi: '#9be3ff', waterDeep: '#1a6fa8'
  },
  cave: {
    sand: false,
    groundTop: '#8a78a8', groundTopHi: '#b6a6d4', ground: '#5a4a78', groundDark: '#3e3158', groundSpeck: '#6e5e90',
    brick: '#6f6496', brickHi: '#958acb', brickLo: '#463d68', mortar: '#2a2244',
    stone: '#7a6e9a', stoneHi: '#a99fcc', stoneLo: '#4a4168',
    water: '#2a7fb8', waterHi: '#7fe0ff', waterDeep: '#174a7a'
  },
  sunset: {
    sand: false, grass: true,
    groundTop: '#6aa84a', groundTopHi: '#9bd46a', ground: '#b5764a', groundDark: '#8a5232', groundSpeck: '#c88a5a',
    brick: '#c9774a', brickHi: '#eba06c', brickLo: '#8a4a28', mortar: '#5a2a18',
    stone: '#b89a86', stoneHi: '#dcc4b0', stoneLo: '#7a5e50',
    water: '#6a4aa0', waterHi: '#ffb070', waterDeep: '#3a2a6a'
  }
};

function makeTiles(theme) {
  const T = THEMES[theme];
  const tiles = {};
  const R = rng(1234);
  const tile = (fn) => { const c = mkCanvas(16, 16); fn(c.getContext('2d')); return c; };
  const px = (g, x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };

  const groundBody = (g) => {
    g.fillStyle = T.ground; g.fillRect(0, 0, 16, 16);
    for (let i = 0; i < 18; i++) px(g, (R() * 16) | 0, (R() * 16) | 0, R() < 0.5 ? T.groundDark : T.groundSpeck);
    if (!T.sand) { // Felsstruktur
      g.fillStyle = T.groundDark;
      g.fillRect(0, 15, 16, 1); g.fillRect(7, 8, 9, 1); g.fillRect(0, 7, 4, 1);
    }
  };
  tiles.ground = tile(groundBody);
  tiles.groundTop = tile((g) => {
    groundBody(g);
    if (T.grass) {
      g.fillStyle = T.groundTop; g.fillRect(0, 0, 16, 5);
      g.fillStyle = T.groundTopHi; g.fillRect(0, 0, 16, 1);
      g.fillStyle = T.groundTop;
      for (let x = 0; x < 16; x += 3) g.fillRect(x, 5, 2, 1 + ((x * 7) % 3));
      px(g, 3, 2, T.groundTopHi); px(g, 11, 3, T.groundTopHi);
    } else {
      g.fillStyle = T.groundTop; g.fillRect(0, 0, 16, 4);
      g.fillStyle = T.groundTopHi; g.fillRect(0, 0, 16, 1);
      for (let x = 0; x < 16; x += 4) px(g, x + 1, 4, T.groundTop);
      px(g, 5, 2, T.groundTopHi); px(g, 12, 1, T.groundTopHi);
    }
  });

  tiles.brick = tile((g) => {
    g.fillStyle = T.brick; g.fillRect(0, 0, 16, 16);
    g.fillStyle = T.mortar;
    g.fillRect(0, 7, 16, 1); g.fillRect(0, 15, 16, 1);
    g.fillRect(15, 0, 1, 7); g.fillRect(7, 8, 1, 7);
    g.fillStyle = T.brickHi;
    g.fillRect(0, 0, 15, 1); g.fillRect(0, 8, 7, 1); g.fillRect(8, 8, 8, 1);
    g.fillStyle = T.brickLo;
    g.fillRect(0, 6, 15, 1); g.fillRect(0, 14, 7, 1); g.fillRect(8, 14, 8, 1);
    for (let i = 0; i < 6; i++) px(g, (R() * 15) | 0, (R() * 15) | 0, T.brickLo);
  });

  const block = (g, base, hi, lo, edge) => {
    g.fillStyle = edge; g.fillRect(0, 0, 16, 16);
    g.fillStyle = base; g.fillRect(1, 1, 14, 14);
    g.fillStyle = hi; g.fillRect(1, 1, 14, 1); g.fillRect(1, 1, 1, 14);
    g.fillStyle = lo; g.fillRect(1, 14, 14, 1); g.fillRect(14, 1, 1, 14);
    g.fillStyle = edge;
    px(g, 3, 3, edge); px(g, 12, 3, edge); px(g, 3, 12, edge); px(g, 12, 12, edge);
  };
  const QMARK = ['.KKKK.', 'KK..KK', 'KK..KK', '...KK.', '..KK..', '..KK..', '......', '..KK..'];
  tiles.q = ['#fff4c8', '#ffe07a', '#f0b23a', '#ffe07a'].map((qc) => tile((g) => {
    block(g, '#f2b130', '#ffe08a', '#b9700e', '#6a3a06');
    for (let y = 0; y < QMARK.length; y++) for (let x = 0; x < 6; x++) {
      if (QMARK[y][x] === 'K') { px(g, 5 + x + 1, 3 + y + 1, '#8a4a08'); px(g, 5 + x, 3 + y, qc); }
    }
  }));
  tiles.used = tile((g) => block(g, '#9a6a3a', '#bf8c58', '#6a4220', '#3a220e'));
  tiles.stone = tile((g) => {
    block(g, T.stone, T.stoneHi, T.stoneLo, T.stoneLo);
    g.fillStyle = T.stoneHi; g.fillRect(2, 2, 3, 1);
    g.fillStyle = T.stoneLo; g.fillRect(9, 8, 3, 1); g.fillRect(5, 11, 2, 1);
  });
  tiles.plank = tile((g) => {
    g.fillStyle = '#5a3216'; g.fillRect(0, 0, 16, 7);
    g.fillStyle = '#a8693a'; g.fillRect(0, 1, 16, 4);
    g.fillStyle = '#cf9258'; g.fillRect(0, 1, 16, 1);
    g.fillStyle = '#7a4622'; g.fillRect(7, 1, 1, 4);
    px(g, 2, 3, '#3a2010'); px(g, 12, 3, '#3a2010');
    g.fillStyle = '#5a3216'; g.fillRect(2, 7, 2, 4); g.fillRect(12, 7, 2, 4);
  });
  return tiles;
}

// ---------------------------------------------------------------- Hintergründe
function makeBackground(theme) {
  const W = 384;
  const R = rng(theme.length * 999);
  const layers = [];

  const layer = (h, factor, anchor, draw) => {
    const c = mkCanvas(W, h); const g = c.getContext('2d');
    draw(g, h);
    layers.push({ c, factor, anchor }); // anchor: Abstand der Unterkante über dem Boden (Welt-Pixel)
  };

  const ridge = (g, h, base, amp, color, rough, seedR) => {
    g.fillStyle = color;
    let y = base;
    for (let x = 0; x < W; x++) {
      const t = x / W * Math.PI * 2;
      y = base - amp * (0.55 + 0.25 * Math.sin(t * 2 + seedR) + 0.2 * Math.sin(t * 5 + seedR * 3)) - (rough ? (R() * 2) | 0 : 0);
      g.fillRect(x, Math.round(y), 1, h - Math.round(y));
    }
  };

  const palm = (g, x, baseY, height, trunk, leaf) => {
    let cx = x;
    for (let i = 0; i < height; i++) {
      cx = x + Math.round(Math.sin(i / height * 1.6) * 6);
      g.fillStyle = (i % 3 === 0) ? '#00000033' : trunk;
      g.fillStyle = trunk; g.fillRect(cx, baseY - i, 3, 1);
      if (i % 3 === 0) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(cx, baseY - i, 3, 1); }
    }
    const tx = cx + 1, ty = baseY - height;
    g.fillStyle = leaf;
    const fronds = [[-1, -0.35], [1, -0.35], [-1, 0.3], [1, 0.3], [-0.4, -0.9], [0.5, -0.8], [0, 0.55]];
    for (const [dx, dy] of fronds) {
      for (let s = 0; s < 14; s++) {
        const fx = tx + dx * s * 1.1, fy = ty + dy * s + (s * s) * 0.05;
        g.fillRect(Math.round(fx), Math.round(fy), 2, 2);
        if (s > 3 && s % 2 === 0) g.fillRect(Math.round(fx), Math.round(fy) + 2, 1, 2);
      }
    }
    g.fillStyle = '#5a3a1a'; g.fillRect(tx - 1, ty, 2, 2); g.fillRect(tx + 1, ty + 1, 2, 2);
  };

  if (theme === 'beach') {
    layer(60, 0.12, 150, (g) => { // Wolken
      for (let i = 0; i < 5; i++) {
        const cx0 = (i * 77 + R() * 30) % W, cy = 14 + R() * 30;
        const rs = [5 + R() * 6, 5 + R() * 6, 5 + R() * 6, 5 + R() * 6, 5 + R() * 6];
        const os = rs.map(() => R() * 3);
        for (const cx of [cx0 - W, cx0, cx0 + W]) {
        g.fillStyle = '#ffffff';
        for (let k = 0; k < 5; k++) {
          const r = rs[k], ox = (k - 2) * 7 + os[k];
          g.beginPath(); g.arc(cx + ox, cy - r * 0.4, r, 0, Math.PI * 2); g.fill();
        }
        g.fillRect(cx - 18, cy - 2, 36, 5);
        g.fillStyle = '#d9efff'; g.fillRect(cx - 18, cy + 3, 36, 2);
        }
      }
    });
    layer(70, 0.2, 60, (g, h) => { // Tramuntana-Berge
      ridge(g, h, 62, 46, '#8fb4c9', true, 1.3);
      ridge(g, h, 66, 26, '#79a2a0', true, 4.1);
    });
    layer(64, 0.35, 0, (g, h) => { // Meer
      g.fillStyle = '#2f9ed6'; g.fillRect(0, 0, W, h);
      g.fillStyle = '#4fbbe8'; g.fillRect(0, 0, W, 3);
      g.fillStyle = '#e8fbff';
      for (let i = 0; i < 70; i++) g.fillRect((R() * W) | 0, (4 + R() * (h - 6)) | 0, 2 + ((R() * 4) | 0), 1);
      g.fillStyle = '#2588c0';
      for (let i = 0; i < 40; i++) g.fillRect((R() * W) | 0, (10 + R() * (h - 10)) | 0, 5 + ((R() * 8) | 0), 1);
    });
    layer(80, 0.55, 0, (g, h) => { // Palmen
      // Pinienwald hinter der Bucht von Cala Agulla
      const pine = (x, th, col) => {
        g.fillStyle = '#6a4a32';
        g.fillRect(x, h - th, 2, th);
        g.fillRect(x + 1, h - th + 2, 6, 1);
        g.fillStyle = col;
        for (const [ox, oy, rw, rh] of [[-6, 0, 11, 4], [4, -2, 9, 4], [-1, -5, 10, 4]]) {
          g.beginPath(); g.ellipse(x + ox, h - th + oy, rw, rh, 0, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = 'rgba(255,255,255,0.12)';
        g.fillRect(x - 10, h - th - 3, 12, 1); g.fillRect(x + 1, h - th - 8, 8, 1);
      };
      pine(110, 54, '#2f6a3a');
      pine(160, 40, '#3a7a42');
      pine(255, 60, '#2a6236');
      pine(345, 46, '#36723e');
      palm(g, 40, h, 52, '#8a6440', '#2f8a4a');
      palm(g, 210, h, 64, '#8a6440', '#2a7a42');
    });
  } else if (theme === 'cave') {
    layer(90, 0.15, 170, (g, h) => { // Stalaktiten
      g.fillStyle = '#2a2048';
      g.fillRect(0, 0, W, 12);
      for (let x = 0; x < W; x += 6 + ((R() * 10) | 0)) {
        const len = 10 + R() * 60, wd = 3 + R() * 6;
        for (let y = 0; y < len; y++) {
          const ww = Math.max(1, wd * (1 - y / len));
          g.fillRect(Math.round(x - ww / 2), 12 + y, Math.ceil(ww), 1);
        }
      }
    });
    layer(80, 0.3, 0, (g, h) => { // Felswand + Kristalle
      ridge(g, h, 70, 50, '#261c42', true, 2.2);
      for (let i = 0; i < 26; i++) {
        const x = (R() * W) | 0, y = 40 + ((R() * 36) | 0);
        g.fillStyle = R() < 0.5 ? '#6ff2ff' : '#c47cff';
        g.fillRect(x, y, 1, 2); g.fillRect(x - 1, y + 1, 3, 1);
      }
    });
    layer(30, 0.45, 0, (g, h) => { // Felsbrocken im Vordergrund
      g.fillStyle = '#1c1432';
      for (let k = 0; k < 7; k++) {
        const x = (k * 59 + R() * 20) % W, r = 8 + R() * 12;
        g.beginPath(); g.ellipse(x, h, r * 1.4, r, 0, Math.PI, 0); g.fill();
        g.beginPath(); g.ellipse(x - W, h, r * 1.4, r, 0, Math.PI, 0); g.fill();
      }
    });
  } else {
    layer(80, 0.18, 40, (g, h) => { // Klippen am Faro de Capdepera
      ridge(g, h, 78, 60, '#5a3270', true, 0.7);
      // Faro de Capdepera: heller Turm mit Wärterhaus auf der Klippe
      g.fillStyle = '#5a3270';
      for (let y = 25; y < h; y++) { const half = 15 + (y - 25) * 1.1 + ((y * 7) % 3); g.fillRect(Math.round(251 - half), y, Math.round(half * 2), 1); }
      g.fillStyle = '#efe2c8'; g.fillRect(242, 18, 13, 8);          // Wärterhaus
      g.fillStyle = '#c9b48e'; g.fillRect(242, 18, 13, 1); g.fillRect(244, 21, 2, 3); g.fillRect(250, 21, 2, 3);
      g.fillStyle = '#f6ecd6'; g.fillRect(255, 6, 5, 20);           // Turm
      g.fillStyle = '#d6c6a6'; g.fillRect(259, 6, 1, 20);
      g.fillStyle = '#3a2048'; g.fillRect(254, 5, 7, 1); g.fillRect(255, 1, 5, 1);
      g.fillStyle = '#ffe9a0'; g.fillRect(255, 2, 5, 3);            // Leuchtfeuer
      g.fillStyle = 'rgba(255,233,160,0.35)'; g.fillRect(230, 2, 25, 2); g.fillRect(260, 2, 25, 2);
    });
    layer(56, 0.35, 0, (g, h) => { // Meer im Abendlicht
      g.fillStyle = '#5a3a86'; g.fillRect(0, 0, W, h);
      g.fillStyle = '#7a4a9a'; g.fillRect(0, 0, W, 3);
      g.fillStyle = '#ffb070';
      for (let i = 0; i < 60; i++) g.fillRect((R() * W) | 0, (3 + R() * (h - 4)) | 0, 2 + ((R() * 6) | 0), 1);
    });
    layer(70, 0.55, 0, (g, h) => { // Pinien
      for (let k = 0; k < 6; k++) {
        const x = (k * 67 + R() * 20) % W, th = 30 + R() * 30;
        g.fillStyle = '#3a2030';
        g.fillRect(x, h - th, 2, th);
        g.fillStyle = '#2a1838';
        for (let i = 0; i < 3; i++) {
          const yy = h - th - 4 + i * 5, ww = 22 - i * 4;
          g.beginPath(); g.ellipse(x + 1 + (i % 2 ? 3 : -3), yy, ww / 2, 5, 0, 0, Math.PI * 2); g.fill();
        }
      }
    });
  }
  return { theme, layers };
}

function drawSky(g, theme, VW, VH, horizonY, t) {
  let grad;
  if (theme === 'beach') {
    grad = g.createLinearGradient(0, 0, 0, Math.max(10, horizonY));
    grad.addColorStop(0, '#3a9be6'); grad.addColorStop(1, '#bfe9ff');
  } else if (theme === 'cave') {
    grad = g.createLinearGradient(0, 0, 0, VH);
    grad.addColorStop(0, '#0d0818'); grad.addColorStop(1, '#2a1f48');
  } else {
    grad = g.createLinearGradient(0, 0, 0, Math.max(10, horizonY));
    grad.addColorStop(0, '#2e2160'); grad.addColorStop(0.45, '#b2468a');
    grad.addColorStop(0.8, '#ff8a4a'); grad.addColorStop(1, '#ffd27a');
  }
  g.fillStyle = grad; g.fillRect(0, 0, VW, VH);
  if (theme === 'beach') {
    const sx = VW - 36, sy = 30;
    g.fillStyle = 'rgba(255,250,200,0.25)'; g.beginPath(); g.arc(sx, sy, 18, 0, 7); g.fill();
    g.fillStyle = '#fff6b0'; g.beginPath(); g.arc(sx, sy, 11, 0, 7); g.fill();
  } else if (theme === 'sunset') {
    const sx = VW * 0.62, sy = horizonY - 6;
    g.fillStyle = 'rgba(255,220,140,0.35)'; g.beginPath(); g.arc(sx, sy, 34, 0, 7); g.fill();
    g.fillStyle = '#fff0a0'; g.beginPath(); g.arc(sx, sy, 24, 0, 7); g.fill();
    g.fillStyle = '#ff8a4a';
    for (let i = 0; i < 4; i++) g.fillRect(sx - 26, sy - 2 + i * 6 - 4, 52, 1 + i);
  }
}
