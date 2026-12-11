'use strict';
// Frotz Jump – Spiellogik, Physik, Darstellung und Steuerung.

(() => {
  const TILE = 16;
  const SOLID = [false, true, true, true, true, true, true, false, true];

  // Physik (Werte pro Frame bei 60 FPS)
  const ACC = 0.12, AIR_ACC = 0.09, DEC = 0.16, MAXV = 2.0;
  const JUMP_V = 5.6, G_HOLD = 0.21, G_FALL = 0.5, MAX_FALL = 6.5;
  const COMBO = [100, 200, 400, 800, 1000, 2000, 4000];

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let VW = 192, VH = 320;

  const SPR = buildSprites();
  const tileCache = {}, bgCache = {};
  let tiles = null, bg = null;

  const G = {
    state: 'title', stateT: 0, levelIndex: 0, score: 0, coins: 0, lives: 3, hearts: 2,
    time: 300, timeAcc: 0, frame: 0, paused: false, checkpoint: false, hi: 0, combo: 0
  };
  try { G.hi = parseInt(localStorage.getItem('frotz_hi') || '0', 10) || 0; } catch (e) { /* ignore */ }

  let L = null, player = null;
  let enemies = [], items = [], particles = [], popups = [], platforms = [];
  const bumps = new Map();
  const cam = { x: 0, y: 0 };
  let flagY = 0, flagSeq = null;

  // ------------------------------------------------------------ Bildschirmgröße
  function resize() {
    const area = document.getElementById('screen');
    const r = area.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const devW = Math.max(1, Math.round(r.width * dpr)), devH = Math.max(1, Math.round(r.height * dpr));
    let scale = Math.max(1, Math.round(devW / 200));
    while (scale > 1 && devW / scale < 168) scale--;
    VW = Math.floor(devW / scale);
    VH = Math.max(160, Math.floor(devH / scale));
    canvas.width = VW; canvas.height = VH;
    canvas.style.width = (VW * scale / dpr) + 'px';
    canvas.style.height = (VH * scale / dpr) + 'px';
    ctx.imageSmoothingEnabled = false;
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));

  // ------------------------------------------------------------ Eingabe
  const input = { left: false, right: false, jump: false };
  const keys = { left: false, right: false, jump: false };
  const touch = { left: false, right: false, jump: false };
  let prevJump = false, pressedJump = false, confirmTap = false, jumpLatch = false;

  const elDpad = document.getElementById('dpad');
  const elLeft = document.getElementById('btn-left');
  const elRight = document.getElementById('btn-right');
  const elJump = document.getElementById('btn-jump');
  const elControls = document.getElementById('controls');
  const elScreen = document.getElementById('screen');
  const elPause = document.getElementById('btn-pause');
  const elSound = document.getElementById('btn-sound');

  function unlockAudio() { Sound.init(); }

  function readTouches(e) {
    const dp = elDpad.getBoundingClientRect();
    const jb = elJump.getBoundingClientRect();
    const midX = (dp.right + jb.left) / 2;
    let l = false, r = false, j = false;
    for (const t of e.touches) {
      const x = t.clientX, y = t.clientY;
      const el = document.elementFromPoint(x, y);
      if (el && el.closest && el.closest('#mid')) continue;
      if (x < midX) {
        if (x < dp.left + dp.width / 2) l = true; else r = true;
      } else {
        j = true;
      }
      void y;
    }
    if (j && !touch.jump) jumpLatch = true;
    touch.left = l; touch.right = r; touch.jump = j;
  }

  elControls.addEventListener('touchstart', (e) => {
    e.preventDefault(); unlockAudio();
    for (const t of e.changedTouches) {
      const el = document.elementFromPoint(t.clientX, t.clientY);
      if (el && el.closest) {
        if (el.closest('#btn-pause')) togglePause();
        else if (el.closest('#btn-sound')) toggleSound();
      }
    }
    readTouches(e);
  }, { passive: false });
  ['touchmove', 'touchend', 'touchcancel'].forEach((ev) =>
    elControls.addEventListener(ev, (e) => { e.preventDefault(); readTouches(e); }, { passive: false }));

  elScreen.addEventListener('touchstart', (e) => { e.preventDefault(); unlockAudio(); confirmTap = true; }, { passive: false });
  elScreen.addEventListener('mousedown', () => { unlockAudio(); confirmTap = true; });

  // Maus (Desktop)
  const mouseBtn = (el, key) => {
    el.addEventListener('mousedown', (e) => { e.preventDefault(); unlockAudio(); if (key === 'jump') jumpLatch = true; touch[key] = true; });
    el.addEventListener('mouseup', () => { touch[key] = false; });
    el.addEventListener('mouseleave', () => { touch[key] = false; });
  };
  mouseBtn(elLeft, 'left'); mouseBtn(elRight, 'right'); mouseBtn(elJump, 'jump');
  elPause.addEventListener('click', () => { unlockAudio(); togglePause(); });
  elSound.addEventListener('click', () => { unlockAudio(); toggleSound(); });

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyK: 'jump', KeyZ: 'jump', KeyY: 'jump', Enter: 'jump'
  };
  window.addEventListener('keydown', (e) => {
    unlockAudio();
    if (KEYMAP[e.code]) {
      if (KEYMAP[e.code] === 'jump' && !keys.jump && !e.repeat) jumpLatch = true;
      keys[KEYMAP[e.code]] = true; e.preventDefault();
    }
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    if (e.code === 'KeyM') toggleSound();
  });
  window.addEventListener('keyup', (e) => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
  window.addEventListener('blur', () => { keys.left = keys.right = keys.jump = false; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && G.state === 'play' && !G.paused) togglePause();
  });

  function pollInput() {
    input.left = keys.left || touch.left;
    input.right = keys.right || touch.right;
    input.jump = keys.jump || touch.jump;
    pressedJump = (input.jump && !prevJump) || jumpLatch;
    jumpLatch = false;
    prevJump = input.jump;
    elLeft.classList.toggle('on', input.left);
    elRight.classList.toggle('on', input.right);
    elJump.classList.toggle('on', input.jump);
  }

  function togglePause() {
    if (G.state !== 'play' && !G.paused) return;
    G.paused = !G.paused;
    elPause.classList.toggle('on', G.paused);
    if (G.paused) Music.stop(); else Music.play(LEVELS[G.levelIndex].music);
  }
  function toggleSound() {
    Sound.setMuted(!Sound.muted);
    elSound.classList.toggle('off', Sound.muted);
  }
  elSound.classList.toggle('off', Sound.muted);

  // ------------------------------------------------------------ Level laden
  function loadLevel(idx, atCheckpoint) {
    const def = LEVELS[idx];
    const B = def.build();
    L = {
      def, name: B.name, theme: B.theme, w: B.w, h: B.h, GY: B.GY,
      t: B.t, coins: B.coins, multi: new Map(), deco: B.deco,
      flagX: B.flagX, barX: B.barX, checkpointX: B.checkpointX,
      flagTop: 0, flagBase: B.topAt(B.flagX) - 1
    };
    L.flagTop = Math.max(2, L.flagBase - 9);
    tiles = tileCache[L.theme] || (tileCache[L.theme] = makeTiles(L.theme));
    bg = bgCache[L.theme] || (bgCache[L.theme] = makeBackground(L.theme));
    enemies = []; items = []; particles = []; popups = []; platforms = []; bumps.clear();
    flagY = L.flagTop * TILE + 4; flagSeq = null;

    for (const e of B.ents) {
      if (e.type === 'plat') {
        platforms.push({ x0: e.x * TILE, y0: e.y * TILE, x: e.x * TILE, y: e.y * TILE, w: e.wt * TILE, h: 6, range: e.range * TILE, axis: e.axis, speed: e.speed, t: 0, dx: 0, dy: 0, dir: 1 });
        continue;
      }
      const en = { type: e.type, alive: true, active: false, dead: false, flat: 0, vx: 0, vy: 0, t: 0 };
      if (e.type === 'crab') {
        en.w = 13; en.h = 11; en.vx = -0.45;
        en.x = e.x * TILE + 1;
        const row = e.y !== undefined ? e.y + 1 : B.topAt(e.x);
        en.y = row * TILE - en.h;
      } else if (e.type === 'gull') {
        en.w = 14; en.h = 9; en.vx = -0.7;
        en.x = e.x * TILE; en.y0 = e.y * TILE + 4; en.y = en.y0;
      } else if (e.type === 'urchin') {
        en.w = 12; en.h = 8;
        en.x = e.x * TILE + 2; en.y = B.topAt(e.x) * TILE - en.h;
      } else if (e.type === 'jelly') {
        en.w = 12; en.h = 12;
        en.x = e.x * TILE - 6; en.base = L.h * TILE + 10; en.y = en.base; en.timer = 30;
      }
      enemies.push(en);
    }

    const sx = (atCheckpoint && G.checkpoint && L.checkpointX) ? L.checkpointX : B.startX;
    player = {
      x: sx * TILE + 3, y: 0, w: 10, h: 22, vx: 0, vy: 0, face: 1, onGround: false,
      coyote: 0, jbuf: 0, inv: 0, anim: 0, ride: null, visible: true, deadT: 0
    };
    player.y = topAtRuntime(sx) * TILE - player.h;
    G.time = def.time; G.timeAcc = 0; G.combo = 0;
    cam.x = Math.max(0, player.x - VW * 0.4); cam.y = camTargetY();
  }

  function topAtRuntime(x) {
    for (let y = 2; y < L.h; y++) if (SOLID[tileAt(x, y)]) return y;
    return L.h;
  }

  function tileAt(tx, ty) {
    if (tx < 0 || tx >= L.w) return T_GROUND;
    if (ty < 0 || ty >= L.h) return T_EMPTY;
    return L.t[ty * L.w + tx];
  }
  const solid = (tx, ty) => SOLID[tileAt(tx, ty)];

  // ------------------------------------------------------------ Kollision mit Kacheln
  function moveBody(e, isPlayer) {
    const res = { wall: 0, head: null };
    e.x += e.vx;
    const ty0 = Math.floor(e.y / TILE), ty1 = Math.floor((e.y + e.h - 0.01) / TILE);
    if (e.vx > 0) {
      const tx = Math.floor((e.x + e.w - 0.01) / TILE);
      for (let ty = ty0; ty <= ty1; ty++) if (solid(tx, ty)) { e.x = tx * TILE - e.w; res.wall = 1; break; }
    } else if (e.vx < 0) {
      const tx = Math.floor(e.x / TILE);
      for (let ty = ty0; ty <= ty1; ty++) if (solid(tx, ty)) { e.x = (tx + 1) * TILE; res.wall = -1; break; }
    }
    if (res.wall && isPlayer) e.vx = 0;

    const prevBottom = e.y + e.h;
    e.y += e.vy;
    e.onGround = false;
    const tx0 = Math.floor(e.x / TILE), tx1 = Math.floor((e.x + e.w - 0.01) / TILE);
    if (e.vy > 0) {
      const ty = Math.floor((e.y + e.h - 0.01) / TILE);
      for (let tx = tx0; tx <= tx1; tx++) {
        const t = tileAt(tx, ty);
        if (SOLID[t] || (t === T_PLANK && prevBottom <= ty * TILE + 0.5)) {
          e.y = ty * TILE - e.h; e.vy = 0; e.onGround = true; break;
        }
      }
    } else if (e.vy < 0) {
      const ty = Math.floor(e.y / TILE);
      const hits = [];
      for (let tx = tx0; tx <= tx1; tx++) if (solid(tx, ty)) hits.push(tx);
      if (hits.length) {
        let corrected = false;
        if (isPlayer && hits.length === 1) {
          const hx = hits[0];
          const overlapL = (hx + 1) * TILE - e.x;      // Block links über dem Kopf
          const overlapR = e.x + e.w - hx * TILE;      // Block rechts über dem Kopf
          if (hx === tx0 && overlapL <= 4 && !solid(hx + 1, ty)) { e.x = (hx + 1) * TILE; corrected = true; }
          else if (hx === tx1 && overlapR <= 4 && !solid(hx - 1, ty)) { e.x = hx * TILE - e.w; corrected = true; }
        }
        if (!corrected) {
          const cx = e.x + e.w / 2;
          let best = hits[0];
          for (const h of hits) if (Math.abs(h * TILE + 8 - cx) < Math.abs(best * TILE + 8 - cx)) best = h;
          e.y = (ty + 1) * TILE; e.vy = 0.5;
          res.head = { x: best, y: ty };
        }
      }
    }
    return res;
  }

  const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  // ------------------------------------------------------------ Punkte & Effekte
  function addScore(n, x, y) {
    G.score += n;
    if (x !== undefined) popups.push({ x, y, text: String(n), life: 40 });
  }
  function addCoin() {
    G.coins++; G.score += 100;
    Sound.play('coin');
    if (G.coins >= 100) { G.coins -= 100; oneUp(player.x, player.y - 8); }
  }
  function oneUp(x, y) {
    G.lives++; Sound.play('oneup');
    popups.push({ x, y, text: '1UP', life: 50, color: '#7dff7a' });
  }
  function sparkle(x, y, color = '#fff6a0', n = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 1.4;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.5, life: 18 + Math.random() * 10, color, size: 1, g: 0.05 });
    }
  }

  function bumpTile(tx, ty) {
    const i = ty * L.w + tx;
    const t = L.t[i];
    // Gegner oben auf dem Block umwerfen
    for (const e of enemies) {
      if (!e.alive || e.dead || e.flat || e.type === 'jelly') continue;
      if (e.x + e.w > tx * TILE && e.x < tx * TILE + TILE && Math.abs(e.y + e.h - ty * TILE) < 4) knock(e);
    }
    // Münze oben auf dem Block einsammeln
    if (ty > 0 && L.coins[i - L.w]) { L.coins[i - L.w] = 0; coinPop(tx, ty - 1); }
    for (const it of items) if (it.x + it.w > tx * TILE && it.x < tx * TILE + TILE && Math.abs(it.y + it.h - ty * TILE) < 4) { it.vy = -3; it.vx = -it.vx || 0.9; }

    if (t === T_QCOIN) { L.t[i] = T_USED; coinPop(tx, ty); bumps.set(i, 10); }
    else if (t === T_QPOWER) {
      L.t[i] = T_USED; bumps.set(i, 10);
      items.push({ type: 'ensa', x: tx * TILE + 1, y: ty * TILE, w: 14, h: 11, vx: 0, vy: 0, rise: 14 });
      Sound.play('sprout');
    } else if (t === T_MULTI) {
      const left = (L.multi.has(i) ? L.multi.get(i) : 7) - 1;
      L.multi.set(i, left);
      if (left <= 0) L.t[i] = T_USED;
      coinPop(tx, ty); bumps.set(i, 10);
    } else if (t === T_BRICK) {
      L.t[i] = T_EMPTY; bumps.delete(i);
      const cols = THEMES[L.theme];
      for (let k = 0; k < 4; k++) {
        particles.push({ x: tx * TILE + 4 + (k % 2) * 8, y: ty * TILE + 4 + (k >> 1) * 8, vx: (k % 2 ? 1 : -1) * (1 + Math.random()), vy: -4 - (k >> 1 ? 0 : 1.5), life: 70, color: cols.brick, size: 4, g: 0.25, spin: true });
      }
      addScore(50); Sound.play('brk');
    } else {
      Sound.play('bump');
      if (t !== T_EMPTY) bumps.set(i, 8);
    }
  }

  function coinPop(tx, ty) {
    particles.push({ type: 'coin', x: tx * TILE + 3, y: ty * TILE - 14, vx: 0, vy: -4.2, g: 0.28, life: 30 });
    addCoin(); G.score += 100;
  }

  function knock(e) {
    e.dead = true; e.vy = -3.2; e.vx = (Math.random() < 0.5 ? -0.6 : 0.6);
    addScore(100, e.x, e.y - 4); Sound.play('stomp');
  }

  // ------------------------------------------------------------ Spieler
  function hurtPlayer() {
    const p = player;
    if (p.inv > 0 || G.state !== 'play') return;
    G.hearts--;
    if (G.hearts <= 0) { killPlayer(); return; }
    p.inv = 120; p.vy = Math.min(p.vy, -2.5); p.vx = -p.face * 1.2;
    Sound.play('hurt');
  }

  function killPlayer() {
    if (G.state !== 'play' && G.state !== 'flag') return;
    G.state = 'dying'; G.stateT = 0; G.hearts = 0;
    player.deadT = 0; player.vy = -5; player.vx = 0; player.ride = null;
    Music.stop(); Sound.play('die');
  }

  function updatePlayer() {
    const p = player;
    if (p.ride) { p.x += p.ride.dx; p.y += p.ride.dy; }
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir) {
      const acc = p.onGround ? ACC : AIR_ACC;
      if (p.onGround && p.vx !== 0 && Math.sign(p.vx) === -dir) p.vx += dir * DEC * 1.3;
      else p.vx += dir * acc;
      p.face = dir;
    } else if (p.onGround) {
      if (Math.abs(p.vx) <= DEC) p.vx = 0; else p.vx -= Math.sign(p.vx) * DEC;
    } else {
      p.vx *= 0.985;
    }
    p.vx = Math.max(-MAXV, Math.min(MAXV, p.vx));

    if (pressedJump) p.jbuf = 7; else if (p.jbuf > 0) p.jbuf--;
    if (p.onGround) p.coyote = 6; else if (p.coyote > 0) p.coyote--;
    if (p.jbuf > 0 && p.coyote > 0) {
      p.vy = -(JUMP_V + Math.abs(p.vx) * 0.22);
      p.jbuf = 0; p.coyote = 0; p.onGround = false; p.ride = null;
      Sound.play('jump');
    }
    p.vy = Math.min(MAX_FALL, p.vy + ((p.vy < 0 && input.jump) ? G_HOLD : G_FALL));

    const prevBottom = p.y + p.h;
    const res = moveBody(p, true);
    if (res.head) bumpTile(res.head.x, res.head.y);
    landOnPlatforms(p, prevBottom);
    if (p.onGround) G.combo = 0;

    collectCoins(p);

    if (p.x < cam.x) { p.x = cam.x; if (p.vx < 0) p.vx = 0; }
    if (p.y > L.h * TILE + 20) { G.hearts = 0; killPlayer(); return; }
    if (p.inv > 0) p.inv--;

    if (p.onGround) p.anim += Math.abs(p.vx) * 0.09; else p.anim = 0;

    if (L.checkpointX && !G.checkpoint && p.x > L.checkpointX * TILE) {
      G.checkpoint = true; Sound.play('checkpoint');
      popups.push({ x: L.checkpointX * TILE - 10, y: (topAtRuntime(L.checkpointX) - 3) * TILE, text: 'CHECKPOINT', life: 70, color: '#7dff7a' });
    }
    if (p.x + p.w >= L.flagX * TILE - 1) startFlag();
  }

  function landOnPlatforms(p, prevBottom) {
    p.ride = null;
    if (p.vy < 0) return;
    for (const pl of platforms) {
      if (p.x + p.w <= pl.x || p.x >= pl.x + pl.w) continue;
      const bottom = p.y + p.h;
      if (prevBottom <= pl.y - pl.dy + 1.5 && bottom >= pl.y) {
        p.y = pl.y - p.h; p.vy = 0; p.onGround = true; p.ride = pl;
        return;
      }
    }
  }

  function collectCoins(e) {
    const tx0 = Math.floor(e.x / TILE), tx1 = Math.floor((e.x + e.w - 0.01) / TILE);
    const ty0 = Math.floor(e.y / TILE), ty1 = Math.floor((e.y + e.h - 0.01) / TILE);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (ty < 0 || ty >= L.h || tx < 0 || tx >= L.w) continue;
      const i = ty * L.w + tx;
      if (L.coins[i]) { L.coins[i] = 0; addCoin(); sparkle(tx * TILE + 8, ty * TILE + 8); }
    }
  }

  // ------------------------------------------------------------ Ziel
  function startFlag() {
    if (G.state !== 'play') return;
    const p = player;
    G.state = 'flag'; G.stateT = 0;
    const poleX = L.flagX * TILE + 7;
    p.x = poleX - p.w + 1; p.vx = 0; p.vy = 0; p.face = 1; p.ride = null;
    const top = L.flagTop * TILE, base = L.flagBase * TILE;
    const k = 1 - Math.max(0, Math.min(1, (p.y + p.h - top) / (base - top)));
    const pts = k > 0.9 ? 5000 : k > 0.65 ? 2000 : k > 0.4 ? 800 : k > 0.15 ? 400 : 100;
    addScore(pts, poleX + 6, p.y);
    flagSeq = { stage: 0, t: 0 };
    Music.stop(); Sound.play('flag');
  }

  function updateFlag() {
    const p = player, s = flagSeq;
    s.t++;
    const baseY = L.flagBase * TILE;
    if (s.stage === 0) {
      if (p.y + p.h < baseY) p.y = Math.min(baseY - p.h, p.y + 2.2);
      if (flagY < baseY - 14) flagY += 2.2;
      if (p.y + p.h >= baseY && flagY >= baseY - 14) { s.stage = 1; s.t = 0; p.x += p.w + 4; p.face = -1; }
    } else if (s.stage === 1) {
      if (s.t > 20) {
        s.stage = 2; s.t = 0; p.face = 1;
      }
    } else if (s.stage === 2) {
      p.vx = 1.2; p.vy = Math.min(MAX_FALL, p.vy + G_FALL);
      moveBody(p, true);
      p.anim += 0.11;
      const door = L.barX * TILE + 36;
      if (p.x + p.w / 2 >= door) { p.visible = false; s.stage = 3; s.t = 0; }
    } else if (s.stage === 3) {
      if (G.time > 0) {
        const n = Math.min(G.time, 2);
        G.time -= n; G.score += 50 * n;
        if (s.t % 3 === 0) Sound.play('tick');
        s.t = 0;
        s.tally = true;
      } else if (!s.done) { s.done = true; s.t = 0; }
      else if (s.t > 70) {
        if (G.levelIndex + 1 < LEVELS.length) {
          G.levelIndex++; G.checkpoint = false;
          setState('intro');
        } else {
          setState('win'); saveHi(); Sound.play('win');
        }
      }
    }
    updateCamera();
  }

  // ------------------------------------------------------------ Gegner & Items
  function updateEnemies() {
    const viewR = cam.x + VW + 32;
    for (const e of enemies) {
      if (!e.alive) continue;
      if (!e.active) {
        if (e.x < viewR && e.x > cam.x - 80) e.active = true; else continue;
      }
      e.t++;
      if (e.flat > 0) { if (--e.flat === 0) e.alive = false; continue; }
      if (e.dead) {
        e.vy += 0.3; e.y += e.vy; e.x += e.vx;
        if (e.y > L.h * TILE + 40) e.alive = false;
        continue;
      }
      if (e.type === 'crab') {
        const vx = e.vx;
        e.vy = Math.min(MAX_FALL, e.vy + 0.4);
        const res = moveBody(e, false);
        if (res.wall) e.vx = -vx;
        if (e.y > L.h * TILE + 20) e.alive = false;
      } else if (e.type === 'gull') {
        e.x += e.vx; e.y = e.y0 + Math.sin(e.t * 0.06) * 10;
      } else if (e.type === 'jelly') {
        if (e.y >= e.base && e.vy >= 0) {
          e.y = e.base; e.vy = 0;
          if (--e.timer <= 0) { e.vy = -6.6; e.timer = 100 + ((Math.random() * 60) | 0); }
        } else { e.vy += 0.2; e.y += e.vy; }
      }
      if (e.x < cam.x - 120 && e.type !== 'jelly') e.alive = false;
    }
    // Krabben drehen um, wenn sie zusammenstoßen
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.type !== 'crab' || !a.alive || !a.active || a.dead || a.flat) continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (b.type !== 'crab' || !b.alive || !b.active || b.dead || b.flat) continue;
        if (overlap(a, b)) {
          if (a.x < b.x) { a.vx = -Math.abs(a.vx); b.vx = Math.abs(b.vx); }
          else { a.vx = Math.abs(a.vx); b.vx = -Math.abs(b.vx); }
        }
      }
    }
  }

  function playerVsEnemies() {
    const p = player;
    const hb = { x: p.x + 1, y: p.y + 2, w: p.w - 2, h: p.h - 2 };
    for (const e of enemies) {
      if (!e.alive || !e.active || e.dead || e.flat) continue;
      const eb = { x: e.x + 1, y: e.y + 1, w: e.w - 2, h: e.h - 1 };
      if (!overlap(hb, eb)) continue;
      const stompable = e.type === 'crab' || e.type === 'gull';
      if (stompable && p.vy > 0 && (p.y + p.h) - e.y < 10) {
        const pts = COMBO[Math.min(G.combo, COMBO.length - 1)];
        if (G.combo >= COMBO.length) oneUp(e.x, e.y - 8); else addScore(pts, e.x, e.y - 6);
        G.combo++;
        if (e.type === 'crab') { e.flat = 32; e.y = e.y + e.h - 6; }
        else { e.dead = true; e.vy = 0; e.vx = 0; }
        p.vy = input.jump ? -6.2 : -3.8;
        p.y = e.y - p.h;
        Sound.play('stomp');
        sparkle(e.x + e.w / 2, e.y, '#ffffff', 5);
      } else {
        hurtPlayer();
      }
    }
  }

  function updateItems() {
    for (const it of items) {
      if (it.gone) continue;
      if (it.rise > 0) { it.y -= 0.5; it.rise -= 0.5; if (it.rise <= 0) it.vx = 0.9; continue; }
      const vx = it.vx;
      it.vy = Math.min(MAX_FALL, it.vy + 0.35);
      const res = moveBody(it, false);
      if (res.wall) it.vx = -vx;
      if (it.y > L.h * TILE + 20) it.gone = true;
      if (overlap(it, player) && G.state === 'play') {
        it.gone = true;
        if (G.hearts < 3) { G.hearts++; popups.push({ x: it.x, y: it.y - 6, text: '+1 HERZ', life: 50, color: '#ff8aa0' }); }
        addScore(1000, it.x, it.y - 14);
        Sound.play('power');
        sparkle(it.x + 7, it.y + 5, '#ffffff', 10);
      }
    }
    items = items.filter((i) => !i.gone);
  }

  function updatePlatforms() {
    for (const pl of platforms) {
      const ox = pl.x, oy = pl.y;
      pl.t += pl.speed * pl.dir;
      if (pl.t >= pl.range) { pl.t = pl.range; pl.dir = -1; }
      if (pl.t <= 0) { pl.t = 0; pl.dir = 1; }
      // weiches Abbremsen an den Enden
      const k = pl.range ? (0.5 - 0.5 * Math.cos(pl.t / pl.range * Math.PI)) * pl.range : 0;
      if (pl.axis === 'x') pl.x = pl.x0 + k; else pl.y = pl.y0 - k;
      pl.dx = pl.x - ox; pl.dy = pl.y - oy;
    }
  }

  function updateParticles() {
    for (const q of particles) {
      q.vy += q.g || 0; q.x += q.vx; q.y += q.vy; q.life--;
    }
    particles = particles.filter((q) => q.life > 0);
    for (const q of popups) { q.y -= 0.5; q.life--; }
    popups = popups.filter((q) => q.life > 0);
    for (const [k, v] of bumps) { if (v <= 1) bumps.delete(k); else bumps.set(k, v - 1); }
  }

  function camTargetY() {
    const lh = L.h * TILE;
    if (lh <= VH) return lh - VH;
    const ty = player ? player.y + player.h / 2 - VH * 0.55 : lh - VH;
    return Math.max(0, Math.min(lh - VH, ty));
  }

  function updateCamera() {
    const target = player.x + player.w / 2 - VW * 0.42;
    const maxX = L.w * TILE - VW;
    let nx = cam.x + (target - cam.x) * 0.18;
    nx = Math.max(cam.x - 0.0, nx); // kein Zurückscrollen (wie im Klassiker)
    cam.x = Math.max(0, Math.min(maxX, nx));
    cam.y += (camTargetY() - cam.y) * 0.15;
  }

  // ------------------------------------------------------------ Zustände
  function setState(s) {
    G.state = s; G.stateT = 0;
    if (s === 'intro') { loadLevel(G.levelIndex, true); Music.stop(); }
    if (s === 'play') Music.play(LEVELS[G.levelIndex].music);
    if (s === 'title') { G.levelIndex = 0; loadLevel(0, false); Music.play('title'); }
    if (s === 'gameover') { saveHi(); Sound.play('gameover'); }
  }

  function saveHi() {
    if (G.score > G.hi) { G.hi = G.score; try { localStorage.setItem('frotz_hi', String(G.hi)); } catch (e) { /* ignore */ } }
  }

  function newGame() {
    G.score = 0; G.coins = 0; G.lives = 3; G.hearts = 2; G.levelIndex = 0; G.checkpoint = false;
    setState('intro');
  }

  function update() {
    G.frame++;
    pollInput();
    const confirm = pressedJump || confirmTap;
    confirmTap = false;

    if (G.paused) { if (confirm) togglePause(); return; }
    G.stateT++;

    switch (G.state) {
      case 'title':
        cam.x += 0.35;
        if (cam.x > L.w * TILE - VW - 400) cam.x = 0;
        if (Sound.ctx && G.stateT % 60 === 1) Music.play('title');
        if (confirm && G.stateT > 15) { Sound.play('select'); newGame(); }
        break;
      case 'intro':
        if (G.stateT > 140 || (confirm && G.stateT > 30)) setState('play');
        break;
      case 'play':
        updatePlatforms();
        updatePlayer();
        if (G.state !== 'play') break;
        updateEnemies();
        updateItems();
        playerVsEnemies();
        updateCamera();
        G.timeAcc += 1 / 60;
        if (G.timeAcc >= 0.4) {
          G.timeAcc -= 0.4; G.time--;
          if (G.time === 100) popups.push({ x: player.x - 20, y: player.y - 20, text: 'BEEIL DICH!', life: 80, color: '#ffd04a' });
          if (G.time <= 0) { G.time = 0; G.hearts = 0; killPlayer(); }
        }
        break;
      case 'flag':
        updatePlatforms(); updateEnemies(); updateItems();
        updateFlag();
        break;
      case 'dying': {
        const p = player;
        p.deadT++;
        if (p.deadT > 30) { p.vy += 0.28; p.y += p.vy; }
        if (p.deadT > 160) {
          G.lives--;
          if (G.lives <= 0) setState('gameover');
          else { G.hearts = 2; setState('intro'); }
        }
        break;
      }
      case 'gameover':
        if (confirm && G.stateT > 90) setState('title');
        break;
      case 'win':
        if (G.stateT % 25 === 0) {
          sparkle(cam.x + 20 + Math.random() * (VW - 40), cam.y + 40 + Math.random() * 80,
            ['#ffd04a', '#ff6a8a', '#7dff7a', '#7ad8ff'][(Math.random() * 4) | 0], 24);
        }
        updateParticles();
        if (confirm && G.stateT > 90) setState('title');
        return;
    }
    updateParticles();
  }

  // ------------------------------------------------------------ Zeichnen
  function drawBackground(cx, cy) {
    const groundY = L.GY * TILE;
    const horizon = (L.theme === 'beach' ? groundY - 64 : groundY - 56) - cy;
    drawSky(ctx, L.theme, VW, VH, horizon, G.frame);
    for (const layer of bg.layers) {
      const w = layer.c.width;
      const sy = Math.round(groundY - layer.anchor - layer.c.height - cy);
      let sx = -Math.floor((cx * layer.factor) % w);
      for (; sx < VW; sx += w) ctx.drawImage(layer.c, sx, sy);
    }
    if (L.theme === 'cave') { // Glitzern
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 8; i++) {
        const tw = (G.frame + i * 37) % 120;
        if (tw < 6) ctx.fillRect(((i * 97 + 13) % VW), 30 + ((i * 53) % 120), 1, 1);
      }
    }
  }

  function tileImage(t, tx, ty) {
    switch (t) {
      case T_GROUND: return (ty > 0 && tileAt(tx, ty - 1) === T_GROUND) ? tiles.ground : (ty === 0 ? tiles.ground : tiles.groundTop);
      case T_BRICK: case T_MULTI: return tiles.brick;
      case T_QCOIN: case T_QPOWER: return tiles.q[Math.floor(G.frame / 10) % 4];
      case T_USED: return tiles.used;
      case T_STONE: return tiles.stone;
      case T_PLANK: return tiles.plank;
    }
    return null;
  }

  function drawTiles(cx, cy) {
    const x0 = Math.max(0, Math.floor(cx / TILE)), x1 = Math.min(L.w - 1, Math.floor((cx + VW) / TILE));
    const y0 = Math.max(0, Math.floor(cy / TILE)), y1 = Math.min(L.h - 1, Math.floor((cy + VH) / TILE));
    const coinF = SPR.coin[Math.floor(G.frame / 8) % 4];
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const i = ty * L.w + tx;
        const t = L.t[i];
        if (t) {
          const img = tileImage(t, tx, ty);
          let oy = 0;
          if (bumps.has(i)) oy = -Math.round(Math.sin((10 - bumps.get(i)) / 10 * Math.PI) * 5);
          ctx.drawImage(img, tx * TILE - cx, ty * TILE - cy + oy);
        }
        if (L.coins[i]) ctx.drawImage(coinF, tx * TILE - cx + 3, ty * TILE - cy + 1);
      }
    }
  }

  function drawDeco(cx, cy) {
    const cols = THEMES[L.theme];
    for (const d of L.deco) {
      if (d.type === 'sandtext') {
        drawText(ctx, d.text, d.x * TILE - cx, L.GY * TILE - cy + 6, cols.groundDark, 2, null);
      }
    }
    // Checkpoint-Fähnchen
    if (L.checkpointX) {
      const x = L.checkpointX * TILE + 6 - cx, base = topAtRuntime(L.checkpointX) * TILE - cy;
      ctx.fillStyle = '#4a3a2a'; ctx.fillRect(x, base - 28, 2, 28);
      ctx.fillStyle = G.checkpoint ? '#3fd46a' : '#bbbbbb';
      ctx.fillRect(x + 2, base - 28, 10, 7);
      ctx.fillStyle = G.checkpoint ? '#a4ffb8' : '#ffffff'; ctx.fillRect(x + 2, base - 28, 10, 1);
    }
    // Zielfahne (Farben der Balearen: gelb/rot gestreift)
    const px = L.flagX * TILE + 7 - cx;
    const top = L.flagTop * TILE - cy, base = L.flagBase * TILE - cy;
    ctx.fillStyle = '#e8e8e8'; ctx.fillRect(px, top, 2, base - top);
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(px + 1, top, 1, base - top);
    ctx.fillStyle = '#2a8a3a'; ctx.beginPath(); ctx.arc(px + 1, top - 2, 3, 0, 7); ctx.fill();
    const fy = Math.round(flagY - cy);
    for (let r = 0; r < 12; r++) {
      ctx.fillStyle = (r >> 1) % 2 ? '#d8282a' : '#ffd23a';
      const wv = Math.round(Math.sin(G.frame * 0.15 + r * 0.5));
      ctx.fillRect(px - 16 + wv, fy + r, 16, 1);
    }
    ctx.fillStyle = '#6a2a8a'; ctx.fillRect(px - 16, fy, 6, 6);
    ctx.fillStyle = '#ffe9a0'; ctx.fillRect(px - 14, fy + 2, 2, 2);

    // Chiringuito (Strandbar) am Ende
    const bx = L.barX * TILE - cx, gy = topAtRuntime(L.barX + 2) * TILE - cy;
    drawBar(bx, gy);
  }

  function drawBar(bx, gy) {
    const W = 80;
    ctx.fillStyle = '#7a4a22';
    ctx.fillRect(bx + 4, gy - 44, 4, 44); ctx.fillRect(bx + W - 8, gy - 44, 4, 44);
    ctx.fillStyle = '#c98a4a'; ctx.fillRect(bx + 8, gy - 40, W - 16, 40);
    ctx.fillStyle = '#a86a32';
    for (let y = gy - 38; y < gy; y += 5) ctx.fillRect(bx + 8, y, W - 16, 1);
    // Tür
    ctx.fillStyle = '#2a140a'; ctx.fillRect(bx + 30, gy - 26, 16, 26);
    ctx.fillStyle = '#4a2814'; ctx.fillRect(bx + 30, gy - 26, 16, 2);
    // Theke + Fenster
    ctx.fillStyle = '#ffe9a0'; ctx.fillRect(bx + 12, gy - 30, 14, 10); ctx.fillRect(bx + 50, gy - 30, 14, 10);
    ctx.fillStyle = '#7a4a22'; ctx.fillRect(bx + 10, gy - 20, 18, 3); ctx.fillRect(bx + 48, gy - 20, 18, 3);
    // Strohdach
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 ? '#e8c05a' : '#c99a3a';
      ctx.beginPath();
      const x = bx - 6 + i * 7;
      ctx.moveTo(x, gy - 46); ctx.lineTo(x + 8, gy - 46); ctx.lineTo(x + 4, gy - 38 - (i % 3)); ctx.fill();
    }
    ctx.fillStyle = '#d9a845';
    ctx.beginPath(); ctx.moveTo(bx - 8, gy - 44); ctx.lineTo(bx + W / 2, gy - 66); ctx.lineTo(bx + W + 8, gy - 44); ctx.fill();
    ctx.fillStyle = '#b8862a';
    for (let i = 0; i < 9; i++) ctx.fillRect(bx + 4 + i * 8, gy - 56 + Math.abs(4 - i) * 2, 1, 10);
    // Schild
    ctx.fillStyle = '#3a8ad8'; ctx.fillRect(bx + 22, gy - 62, 36, 11);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(bx + 22, gy - 62, 36, 1);
    drawText(ctx, 'BAR', bx + 35 - 1, gy - 59, '#ffffff', 1, '#1a3a6a');
    // Sonnenschirm & Hocker
    ctx.fillStyle = '#5a3a1a'; ctx.fillRect(bx + W + 18, gy - 30, 2, 30);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : '#e8463a';
      ctx.beginPath(); ctx.moveTo(bx + W + 19, gy - 38); ctx.lineTo(bx + W + 3 + i * 6, gy - 28); ctx.lineTo(bx + W + 9 + i * 6, gy - 28); ctx.fill();
    }
  }

  function drawWater(cx, cy) {
    const cols = THEMES[L.theme];
    const top = L.GY * TILE + 8 - cy;
    const x0 = Math.max(0, Math.floor(cx / TILE)), x1 = Math.min(L.w - 1, Math.floor((cx + VW) / TILE));
    for (let tx = x0; tx <= x1; tx++) {
      if (tileAt(tx, L.h - 1) !== T_EMPTY) continue;
      const sx = tx * TILE - cx;
      ctx.fillStyle = cols.water; ctx.fillRect(sx, top + 2, TILE, VH - top);
      ctx.fillStyle = cols.waterDeep; ctx.fillRect(sx, top + 14, TILE, VH - top);
      for (let x = 0; x < TILE; x++) {
        const wy = Math.round(Math.sin((tx * TILE + x) * 0.4 + G.frame * 0.08) * 1.5);
        ctx.fillStyle = cols.waterHi; ctx.fillRect(sx + x, top + wy, 1, 2);
      }
    }
  }

  function drawSprite(img, x, y, flipY) {
    if (!flipY) { ctx.drawImage(img, Math.round(x), Math.round(y)); return; }
    ctx.save(); ctx.translate(Math.round(x), Math.round(y) + img.height); ctx.scale(1, -1);
    ctx.drawImage(img, 0, 0); ctx.restore();
  }

  function drawEntities(cx, cy) {
    // Plattformen
    for (const pl of platforms) {
      for (let x = 0; x < pl.w; x += TILE) ctx.drawImage(tiles.plank, Math.round(pl.x + x - cx), Math.round(pl.y - cy - 1));
      ctx.fillStyle = '#d0d0d0';
      const ax = Math.round(pl.x + pl.w / 2 - cx);
      if (pl.axis === 'y') { ctx.fillRect(ax - 1, Math.round(pl.y - cy) + 6, 2, 3); }
    }
    for (const it of items) drawSprite(SPR.ensaimada[it.vx < 0 ? 'l' : 'r'], it.x - 1 - cx, it.y - 4 - cy);
    for (const e of enemies) {
      if (!e.alive || !e.active) continue;
      const fl = e.dead;
      if (e.type === 'crab') {
        if (e.flat) drawSprite(SPR.crabFlat.r, e.x - 2 - cx, e.y + 6 - 17 - cy);
        else drawSprite(SPR.crab[Math.floor(e.t / 10) % 2][e.vx > 0 ? 'r' : 'l'], e.x - 2 - cx, e.y + e.h - 17 - cy, fl);
      } else if (e.type === 'gull') {
        drawSprite(SPR.gull[Math.floor(e.t / 12) % 2][e.vx > 0 ? 'l' : 'r'], e.x - 2 - cx, e.y - 7 - cy, fl);
      } else if (e.type === 'urchin') {
        drawSprite(SPR.urchin.r, e.x - 2 - cx, e.y + e.h - 15 - cy);
      } else if (e.type === 'jelly') {
        if (e.y < e.base) drawSprite(SPR.jelly.r, e.x - 3 - cx, e.y - 2 - cy, e.vy > 1.5);
      }
    }
  }

  function playerFrame(p) {
    if (G.state === 'dying') return SPR.player.dead.r;
    const d = p.face < 0 ? 'l' : 'r';
    if (G.state === 'flag' && flagSeq && flagSeq.stage < 2) return SPR.player.jump[d];
    if (!p.onGround) return SPR.player.jump[d];
    if (Math.abs(p.vx) > 0.15) return SPR.player.run[Math.floor(p.anim) % 4][d];
    return SPR.player.idle[d];
  }

  function drawPlayer(cx, cy) {
    const p = player;
    if (!p.visible) return;
    if (p.inv > 0 && Math.floor(p.inv / 4) % 2) return;
    const img = playerFrame(p);
    const ox = p.face < 0 && G.state !== 'dying' ? -4 : -4 - PONY_PAD;
    ctx.drawImage(img, Math.round(p.x + ox - cx), Math.round(p.y + p.h - img.height + 1 - cy));
  }

  function drawParticles(cx, cy) {
    for (const q of particles) {
      if (q.type === 'coin') { ctx.drawImage(SPR.coin[Math.floor(q.life / 3) % 4], Math.round(q.x - cx), Math.round(q.y - cy)); continue; }
      ctx.fillStyle = q.color;
      const s = q.size || 1;
      ctx.fillRect(Math.round(q.x - cx), Math.round(q.y - cy), s, s);
      if (q.spin && s > 2) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(Math.round(q.x - cx) + s - 1, Math.round(q.y - cy), 1, s); }
    }
    for (const q of popups) drawTextC(ctx, q.text, q.x - cx + 6, q.y - cy, q.color || '#ffffff', 1, '#000');
  }

  const pad = (n, l) => String(Math.max(0, n)).padStart(l, '0');

  function drawHUD() {
    const y = 4, col = '#ffffff';
    drawText(ctx, 'FROTZ', 6, y, col);
    drawText(ctx, pad(G.score, 6), 6, y + 7, col);
    const cxm = Math.round(VW * 0.36);
    ctx.drawImage(SPR.coinSmall, cxm, y + 6);
    drawText(ctx, '*' + pad(G.coins, 2), cxm + 7, y + 7, col);
    const wx = Math.round(VW * 0.58);
    drawText(ctx, 'WELT', wx, y, col);
    drawText(ctx, LEVELS[G.levelIndex].world, wx + 2, y + 7, col);
    const tx = VW - 24;
    drawText(ctx, 'ZEIT', tx, y, col);
    drawText(ctx, pad(G.time, 3), tx + 2, y + 7, G.time <= 100 && G.frame % 30 < 15 ? '#ff5a5a' : col);
    for (let i = 0; i < 3; i++) ctx.drawImage(i < G.hearts ? SPR.heart : SPR.heartEmpty, 6 + i * 9, y + 15);
    ctx.drawImage(SPR.life, cxm - 1, y + 14);
    drawText(ctx, '*' + G.lives, cxm + 7, y + 16, col);
  }

  function renderWorld(withPlayer) {
    const cx = Math.round(cam.x), cy = Math.round(cam.y);
    drawBackground(cx, cy);
    drawDeco(cx, cy);
    drawTiles(cx, cy);
    drawEntities(cx, cy);
    if (withPlayer) drawPlayer(cx, cy);
    drawWater(cx, cy);
    drawParticles(cx, cy);
  }

  function dim(a) { ctx.fillStyle = `rgba(10,5,20,${a})`; ctx.fillRect(0, 0, VW, VH); }

  function drawBig(img, x, y, s) {
    ctx.drawImage(img, 0, 0, img.width, img.height, Math.round(x), Math.round(y), img.width * s, img.height * s);
  }

  function renderTitle() {
    renderWorld(false);
    dim(0.15);
    const t = G.frame;
    const ty = Math.round(VH * 0.12);
    const bob = Math.round(Math.sin(t * 0.05) * 2);
    drawBigTextC(ctx, 'FROTZ', VW / 2, ty + bob, '#ffd23a', 3, '#7a2a10');
    drawBigTextC(ctx, 'JUMP', VW / 2, ty + 28 + bob, '#ff7a3a', 3, '#5a1a08');
    drawTextC(ctx, 'EIN ABENTEUER IN CALA RATJADA', VW / 2, ty + 62, '#ffffff', 1, '#1a1030');
    // Held in Pose wie am Strand
    const img = SPR.player.idle.r;
    const s = 3;
    const groundY = L.GY * TILE - Math.round(cam.y);
    const hx = VW / 2 - img.width * s / 2;
    drawBig(img, hx, groundY - img.height * s + 3, s);
    drawTextC(ctx, 'MALLORCA', VW / 2, groundY + 8, THEMES.beach.groundDark, 2, null);
    if (Math.floor(t / 30) % 2 === 0) drawTextC(ctx, 'DRÜCKE A ZUM STARTEN', VW / 2, groundY + 26, '#ffffff', 1, '#1a1030');
    drawTextC(ctx, 'HIGHSCORE ' + pad(G.hi, 6), VW / 2, groundY + 38, '#ffd23a', 1, '#1a1030');
  }

  function renderIntro() {
    ctx.fillStyle = '#0d0818'; ctx.fillRect(0, 0, VW, VH);
    const def = LEVELS[G.levelIndex];
    const cy = VH / 2;
    drawTextC(ctx, 'WELT ' + def.world, VW / 2, cy - 44, '#ffd23a', 2);
    drawTextC(ctx, def.name, VW / 2, cy - 26, '#ffffff', 1);
    drawBig(SPR.player.idle.r, VW / 2 - 30, cy - 8, 2);
    drawText(ctx, '* ' + G.lives, VW / 2 + 6, cy + 14, '#ffffff', 2);
    if (G.checkpoint) drawTextC(ctx, 'AB CHECKPOINT', VW / 2, cy + 50, '#7dff7a', 1);
    drawTextC(ctx, 'KRABBEN UND MÖWEN: DRAUFSPRINGEN!', VW / 2, VH - 40, '#bbb', 1);
    drawTextC(ctx, 'SEEIGEL UND QUALLEN: AUSWEICHEN!', VW / 2, VH - 30, '#bbb', 1);
  }

  function render() {
    ctx.imageSmoothingEnabled = false;
    switch (G.state) {
      case 'title': renderTitle(); break;
      case 'intro': renderIntro(); break;
      case 'gameover':
        ctx.fillStyle = '#0d0818'; ctx.fillRect(0, 0, VW, VH);
        drawTextC(ctx, 'GAME OVER', VW / 2, VH / 2 - 30, '#ff5a5a', 3);
        drawTextC(ctx, 'PUNKTE ' + pad(G.score, 6), VW / 2, VH / 2 + 2, '#ffffff', 1);
        drawTextC(ctx, 'HIGHSCORE ' + pad(G.hi, 6), VW / 2, VH / 2 + 14, '#ffd23a', 1);
        if (G.stateT > 90 && Math.floor(G.frame / 30) % 2 === 0) drawTextC(ctx, 'DRÜCKE A', VW / 2, VH / 2 + 40, '#ffffff', 1);
        break;
      case 'win':
        renderWorld(false);
        dim(0.45);
        drawTextC(ctx, 'GESCHAFFT!', VW / 2, VH * 0.2, '#ffd23a', 3, '#7a2a10');
        drawTextC(ctx, 'FROTZ HAT CALA RATJADA', VW / 2, VH * 0.2 + 30, '#ffffff', 1);
        drawTextC(ctx, 'ERFOLGREICH ERKUNDET.', VW / 2, VH * 0.2 + 40, '#ffffff', 1);
        drawTextC(ctx, 'ZEIT FÜR EINE SANGRIA!', VW / 2, VH * 0.2 + 54, '#ff9a6a', 1);
        drawBig(SPR.player.jump.r, VW / 2 - 27, VH * 0.2 + 70, 3);
        drawTextC(ctx, 'PUNKTE ' + pad(G.score, 6), VW / 2, VH * 0.2 + 160, '#ffffff', 1);
        drawTextC(ctx, 'HIGHSCORE ' + pad(G.hi, 6), VW / 2, VH * 0.2 + 172, '#ffd23a', 1);
        if (G.stateT > 90 && Math.floor(G.frame / 30) % 2 === 0) drawTextC(ctx, 'DRÜCKE A', VW / 2, VH * 0.2 + 190, '#ffffff', 1);
        drawParticles(Math.round(cam.x), Math.round(cam.y));
        break;
      default:
        renderWorld(true);
        drawHUD();
        if (G.state === 'flag' && flagSeq && flagSeq.stage === 3 && flagSeq.done) {
          drawTextC(ctx, 'LEVEL GESCHAFFT!', VW / 2, VH * 0.35, '#ffd23a', 2, '#5a1a08');
        }
        if (G.paused) {
          dim(0.55);
          drawTextC(ctx, 'PAUSE', VW / 2, VH / 2 - 14, '#ffffff', 3);
          drawTextC(ctx, 'TIPPEN ZUM WEITERSPIELEN', VW / 2, VH / 2 + 14, '#bbbbbb', 1);
        }
    }
  }

  // ------------------------------------------------------------ Hauptschleife
  let last = performance.now(), acc = 0;
  const STEP = 1000 / 60;
  function loop(now) {
    acc += Math.min(100, now - last); last = now;
    let n = 0;
    while (acc >= STEP && n < 5) { update(); acc -= STEP; n++; }
    if (n >= 5) acc = 0;
    render();
    requestAnimationFrame(loop);
  }

  resize();
  setState('title');
  requestAnimationFrame(loop);

  // Für Tests im Browser
  window.FROTZ = { step(n) { for (let i = 0; i < n; i++) update(); }, G, get enemies() { return enemies; }, get platforms() { return platforms; }, get player() { return player; }, get L() { return L; }, cam, setState, newGame, loadLevel, input: touch, keys };
})();
