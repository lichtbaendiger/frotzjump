'use strict';
// Leveldaten. Jedes Level wird mit einem kleinen Baukasten aus Kacheln zusammengesetzt.

const T_EMPTY = 0, T_GROUND = 1, T_BRICK = 2, T_QCOIN = 3, T_QPOWER = 4, T_USED = 5, T_STONE = 6, T_PLANK = 7, T_MULTI = 8;

class LevelBuilder {
  constructor(name, theme, w, h = 17) {
    this.name = name; this.theme = theme; this.w = w; this.h = h;
    this.GY = h - 3; // oberste Bodenreihe
    this.t = new Uint8Array(w * h);
    this.coins = new Uint8Array(w * h);
    this.ents = [];
    this.deco = [];
    this.startX = 2;
    this.flagX = w - 16; this.barX = w - 12; this.checkpointX = 0;
  }
  set(x, y, v) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.t[y * this.w + x] = v; return this; }
  get(x, y) { return (x >= 0 && y >= 0 && x < this.w && y < this.h) ? this.t[y * this.w + x] : 0; }
  ground(x0, x1, top = this.GY) { for (let x = x0; x <= x1; x++) for (let y = top; y < this.h; y++) this.set(x, y, T_GROUND); return this; }
  row(x0, x1, y, v) { for (let x = x0; x <= x1; x++) this.set(x, y, v); return this; }
  fill(x0, x1, y0, y1, v) { for (let y = y0; y <= y1; y++) this.row(x0, x1, y, v); return this; }
  coin(x, y) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.coins[y * this.w + x] = 1; return this; }
  coinRow(x0, x1, y) { for (let x = x0; x <= x1; x++) this.coin(x, y); return this; }
  coinArc(x0, x1, y) {
    const n = x1 - x0;
    for (let x = x0; x <= x1; x++) {
      const k = (x - x0) / n;
      this.coin(x, y - Math.round(Math.sin(k * Math.PI) * 2));
    }
    return this;
  }
  topAt(x) { for (let y = 2; y < this.h; y++) { const v = this.get(x, y); if (v === T_GROUND || v === T_STONE) return y; } return this.h; }
  pillar(x, height, width = 2) {
    const top = this.topAt(x);
    this.fill(x, x + width - 1, top - height, top - 1, T_STONE); return this;
  }
  stairs(x, n, dir = 1) {
    for (let i = 0; i < n; i++) {
      const cx = x + i, hgt = dir > 0 ? i + 1 : n - i;
      const top = this.topAt(cx);
      this.fill(cx, cx, top - hgt, top - 1, T_STONE);
    }
    return this;
  }
  enemy(type, x, y) { this.ents.push({ type, x, y }); return this; }
  platform(x, y, wt, range, axis = 'x', speed = 0.55) { this.ents.push({ type: 'plat', x, y, wt, range, axis, speed }); return this; }
  jelly(x) { this.ents.push({ type: 'jelly', x }); return this; }
  flag(x) { this.flagX = x; const top = this.topAt(x); this.set(x, top - 1, T_STONE); return this; }
  bar(x) { this.barX = x; return this; }
  checkpoint(x) { this.checkpointX = x; return this; }
}

const LEVELS = [
  {
    world: '1-1', name: 'Playa de Palma', theme: 'beach', music: 'beach', time: 300,
    build() {
      const B = new LevelBuilder('Playa de Palma', 'beach', 212);
      B.deco.push({ type: 'sandtext', x: 1, text: 'MALLORCA' });
      B.ground(0, 46);
      B.set(14, 10, T_QCOIN);
      B.row(19, 23, 10, T_BRICK).set(20, 10, T_QPOWER).set(22, 10, T_QCOIN).set(21, 6, T_QCOIN);
      B.enemy('crab', 24);
      B.pillar(29, 2);
      B.enemy('crab', 34);
      B.pillar(38, 3);
      B.coinRow(38, 39, 9);
      B.enemy('crab', 43);
      // Lücke 47-49
      B.ground(50, 92);
      B.row(54, 59, 10, T_PLANK).coinRow(54, 59, 9);
      B.enemy('gull', 66, 8);
      B.enemy('urchin', 70);
      B.row(77, 79, 10, T_BRICK).set(78, 10, T_QCOIN);
      B.row(81, 88, 6, T_BRICK).set(85, 6, T_QPOWER).set(82, 6, T_MULTI);
      B.enemy('crab', 83).enemy('crab', 86);
      B.coinArc(62, 66, 10);
      // Lücke 93-96 mit Qualle
      B.jelly(94.5);
      B.ground(97, 113);
      B.checkpoint(101);
      B.enemy('urchin', 106);
      B.stairs(110, 4, 1);
      B.ground(116, 136);
      B.stairs(116, 4, -1);
      B.row(122, 126, 10, T_BRICK).set(124, 10, T_QCOIN).set(123, 10, T_MULTI);
      B.enemy('crab', 127).enemy('crab', 130);
      B.coinRow(128, 132, 9);
      // Große Lücke mit beweglicher Plattform
      B.platform(137, 11, 3, 4, 'x', 0.5);
      B.coinRow(139, 141, 8);
      B.ground(145, 211);
      B.enemy('gull', 152, 7).enemy('gull', 163, 9);
      B.coinRow(150, 156, 10);
      B.pillar(158, 2);
      B.enemy('crab', 162).enemy('crab', 165);
      B.pillar(169, 3);
      B.set(173, 10, T_QCOIN).set(174, 10, T_BRICK).set(175, 10, T_QCOIN);
      B.stairs(178, 8, 1);
      B.flag(194);
      B.bar(198);
      return B;
    }
  },
  {
    world: '1-2', name: 'Coves del Drac', theme: 'cave', music: 'cave', time: 300,
    build() {
      const B = new LevelBuilder('Coves del Drac', 'cave', 222);
      B.fill(6, 196, 0, 1, T_GROUND); // Höhlendecke
      B.ground(0, 30);
      B.row(10, 14, 10, T_BRICK).set(11, 10, T_QCOIN).set(12, 10, T_MULTI).set(13, 10, T_QPOWER);
      B.enemy('crab', 18).enemy('crab', 21);
      B.pillar(25, 2);
      B.jelly(32);
      B.ground(34, 70);
      B.row(38, 50, 9, T_BRICK).set(44, 9, T_QPOWER).set(41, 9, T_QCOIN).set(47, 9, T_MULTI);
      B.coinRow(39, 49, 12);
      B.enemy('crab', 42).enemy('crab', 46);
      B.enemy('urchin', 53);
      B.row(56, 60, 10, T_PLANK).coinRow(56, 60, 9);
      B.row(62, 66, 7, T_PLANK).coinRow(62, 66, 6);
      B.enemy('crab', 64, 6);
      // Lücke mit Plattform
      B.platform(71, 11, 3, 3, 'x', 0.45);
      B.jelly(73.5);
      B.ground(77, 120);
      B.checkpoint(80);
      B.pillar(86, 3);
      B.enemy('crab', 89);
      B.pillar(92, 4);
      B.row(96, 103, 10, T_BRICK).set(99, 10, T_MULTI).set(101, 10, T_QCOIN);
      B.enemy('crab', 98, 9).enemy('crab', 102, 9);
      B.enemy('urchin', 106);
      B.coinArc(108, 114, 10);
      B.jelly(122.5);
      B.ground(125, 165);
      B.fill(128, 140, 2, 9, T_STONE); // enger Gang
      B.coinRow(129, 139, 12);
      B.enemy('crab', 132, 13).enemy('crab', 137, 13);
      B.enemy('urchin', 145);
      B.row(149, 153, 10, T_BRICK).set(151, 10, T_QPOWER);
      B.enemy('crab', 156).enemy('crab', 159);
      // Lift nach oben
      B.platform(167, 12, 3, 4, 'y', 0.45);
      B.ground(172, 221, 9);
      B.enemy('crab', 180).enemy('crab', 184);
      B.row(181, 183, 5, T_BRICK).set(182, 5, T_QCOIN);
      B.coinRow(186, 190, 7);
      B.stairs(192, 4, 1);
      B.flag(204);
      B.bar(208);
      return B;
    }
  },
  {
    world: '1-3', name: 'Cap de Formentor', theme: 'sunset', music: 'sunset', time: 300,
    build() {
      const B = new LevelBuilder('Cap de Formentor', 'sunset', 232);
      B.ground(0, 25);
      B.row(12, 16, 10, T_BRICK).set(14, 10, T_QPOWER).set(13, 10, T_QCOIN);
      B.enemy('gull', 22, 8);
      B.ground(29, 40);
      B.enemy('urchin', 34);
      B.jelly(42.5);
      B.ground(45, 50);
      B.coinRow(46, 49, 10);
      B.platform(51, 11, 3, 4, 'x', 0.55);
      B.ground(59, 87);
      B.row(63, 67, 10, T_BRICK).set(65, 10, T_QCOIN).set(64, 10, T_MULTI);
      B.enemy('crab', 62).enemy('crab', 65).enemy('crab', 68);
      B.enemy('gull', 74, 7).enemy('gull', 82, 9);
      B.stairs(84, 4, 1);
      B.ground(92, 120);
      B.checkpoint(95);
      B.row(100, 104, 10, T_PLANK);
      B.row(106, 110, 7, T_PLANK).coinRow(106, 110, 6);
      B.set(108, 3, T_QPOWER);
      B.enemy('crab', 112).enemy('urchin', 116);
      B.platform(121, 11, 3, 2, 'x', 0.5);
      B.platform(127, 12, 3, 4, 'y', 0.5);
      B.coinRow(127, 129, 6);
      B.ground(132, 175);
      B.enemy('gull', 136, 8).enemy('gull', 141, 6).enemy('gull', 147, 9);
      B.pillar(150, 3);
      B.enemy('crab', 153);
      B.pillar(156, 4);
      B.row(160, 166, 10, T_BRICK).set(161, 10, T_QPOWER).set(163, 10, T_MULTI).set(165, 10, T_QCOIN);
      B.enemy('crab', 165).enemy('crab', 168);
      B.jelly(177.5);
      B.ground(180, 231);
      B.enemy('urchin', 186);
      B.enemy('gull', 190, 7);
      B.stairs(192, 8, 1);
      B.flag(208);
      B.bar(212);
      return B;
    }
  }
];
