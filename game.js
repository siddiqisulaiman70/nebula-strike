/* Nebula Strike — a self-contained HTML5 arcade space shooter.
   Works on desktop and mobile. No external assets or libraries. */
(() => {
'use strict';

/* ---------- constants ---------- */
const W = 480;
const H = 800;
const TAU = Math.PI * 2;
const FONT = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const DPR = Math.min(window.devicePixelRatio || 1, 2);
canvas.width = Math.round(W * DPR);
canvas.height = Math.round(H * DPR);
ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

/* ---------- helpers ---------- */
const rand = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));
const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
const lerp = (a, b, t) => a + (b - a) * t;

function hitCircle(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const r = a.r + b.r;
  return dx * dx + dy * dy <= r * r;
}

function rr(x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
  },
};

/* ---------- sizing ---------- */
function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.round(W * scale) + 'px';
  canvas.style.height = Math.round(H * scale) + 'px';
}
window.addEventListener('resize', resize);
resize();

function toGame(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (W / rect.width),
    y: (ev.clientY - rect.top) * (H / rect.height),
  };
}

/* ---------- sound ---------- */
const Sound = (() => {
  let ac = null;
  let muted = store.get('ns_muted', false);

  function ensure() {
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
    } catch {
      ac = null;
    }
    return ac;
  }

  function tone(freq, freq2, type, dur, vol) {
    if (muted) return;
    const a = ensure();
    if (!a) return;
    const t0 = a.currentTime;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (freq2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  const sfx = {
    shoot: () => tone(1200, 820, 'square', 0.035, 0.006),
    hit: () => tone(320, 140, 'sawtooth', 0.07, 0.018),
    boom: () => tone(180, 45, 'triangle', 0.28, 0.05),
    pickup: () => { tone(700, 1400, 'sine', 0.12, 0.04); tone(1050, 1600, 'sine', 0.1, 0.02); },
    shield: () => tone(300, 900, 'sine', 0.22, 0.045),
    hurt: () => tone(220, 60, 'sawtooth', 0.35, 0.06),
    wave: () => { tone(440, 660, 'square', 0.12, 0.03); tone(660, 990, 'square', 0.14, 0.02); },
    level: () => { tone(620, 930, 'sine', 0.12, 0.04); tone(930, 1400, 'sine', 0.16, 0.035); },
    surge: () => { tone(170, 330, 'sawtooth', 0.22, 0.035); tone(330, 220, 'square', 0.16, 0.02); },
    over: () => { tone(330, 220, 'sawtooth', 0.4, 0.06); tone(220, 70, 'sawtooth', 0.6, 0.05); },
    start: () => tone(520, 1040, 'square', 0.14, 0.035),
  };

  return {
    ensure,
    sfx,
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      store.set('ns_muted', muted);
      if (!muted) { ensure(); tone(880, 1200, 'sine', 0.08, 0.03); }
      return muted;
    },
  };
})();

/* ---------- background ---------- */
const bg = document.createElement('canvas');
bg.width = Math.round(W * DPR);
bg.height = Math.round(H * DPR);
{
  const b = bg.getContext('2d');
  b.setTransform(DPR, 0, 0, DPR, 0, 0);

  const g = b.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1028');
  g.addColorStop(0.55, '#070a18');
  g.addColorStop(1, '#04060f');
  b.fillStyle = g;
  b.fillRect(0, 0, W, H);

  const blobs = [
    { x: 80, y: 120, r: 230, c: 'rgba(70,90,255,.16)' },
    { x: 420, y: 300, r: 260, c: 'rgba(180,60,220,.12)' },
    { x: 150, y: 650, r: 250, c: 'rgba(0,180,220,.10)' },
    { x: 390, y: 770, r: 190, c: 'rgba(255,80,160,.08)' },
  ];
  for (const blob of blobs) {
    const rg = b.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
    rg.addColorStop(0, blob.c);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = rg;
    b.fillRect(blob.x - blob.r, blob.y - blob.r, blob.r * 2, blob.r * 2);
  }

  b.strokeStyle = 'rgba(120,160,255,.045)';
  b.lineWidth = 1;
  for (let y = 0; y < H; y += 64) {
    b.beginPath();
    b.moveTo(0, y);
    b.lineTo(W, y);
    b.stroke();
  }
  for (let x = 0; x < W; x += 64) {
    b.beginPath();
    b.moveTo(x, 0);
    b.lineTo(x, H);
    b.stroke();
  }

  const v = b.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,.55)');
  b.fillStyle = v;
  b.fillRect(0, 0, W, H);
}

/* ---------- stars ---------- */
const stars = [];
for (let i = 0; i < 110; i++) {
  const layer = i % 3;
  stars.push({
    x: rand(0, W),
    y: rand(0, H),
    size: [1, 1.5, 2.2][layer],
    speed: [14, 30, 58][layer],
    alpha: [0.35, 0.55, 0.85][layer],
  });
}

/* ---------- game state ---------- */
const G = {
  state: 'menu',
  score: 0,
  best: store.get('ns_best', 0),
  lives: 3,
  wave: 1,
  kills: 0,
  weaponLevel: 1,
  weaponXp: 0,
  elapsed: 0,
  surgeT: 10,
  spawnT: 0.9,
  shake: 0,
  flash: 0,
  overT: 0,
  newBest: false,
  banner: null,
  bannerQueue: [],
  player: null,
  bullets: [],
  ebullets: [],
  enemies: [],
  parts: [],
  pickups: [],
  texts: [],
  pointer: { x: W / 2, y: H - 110, down: false },
};

let time = 0;
const keys = new Set();

/* ---------- config ---------- */
const ENEMY = {
  drone:   { hp: 1, r: 14, speed: 105, score: 10, color: '#ff5c7a' },
  zig:     { hp: 2, r: 15, speed: 150, score: 20, color: '#ffb84d' },
  shooter: { hp: 2, r: 17, speed: 80,  score: 30, color: '#a06bff' },
  tank:    { hp: 6, r: 24, speed: 52,  score: 60, color: '#3fe0b0' },
};

const XP_VALUE = { drone: 1, zig: 2, shooter: 2, tank: 4 };

const WEAPON = [
  null,
  { xp: 0,  interval: 0.150, name: 'SINGLE CANNON',    shots: [[0, 0]] },
  { xp: 10, interval: 0.140, name: 'TWIN CANNONS',     shots: [[-7, 0], [7, 0]] },
  { xp: 24, interval: 0.130, name: 'TRIPLE CANNON',    shots: [[0, 0], [-9, 0], [9, 0]] },
  { xp: 44, interval: 0.120, name: 'SPREAD CANNONS',   shots: [[-5, 0], [5, 0], [-14, -0.13], [14, 0.13]] },
  { xp: 70, interval: 0.105, name: 'FIVE-WAY BARRAGE', shots: [[0, 0], [-9, 0], [9, 0], [-16, -0.22], [16, 0.22]] },
];
const MAX_WEAPON = WEAPON.length - 1;
const shipScale = () => 1 + (G.weaponLevel - 1) * 0.085;
const shipRadius = () => 14 + (G.weaponLevel - 1) * 1.1;

const BTN = {
  pause: { x: W - 96, y: 14, w: 38, h: 38 },
  mute:  { x: W - 50, y: 14, w: 38, h: 38 },
};
const START_BTN = { x: W / 2 - 95, y: 460, w: 190, h: 56 };
const RETRY_BTN = { x: W / 2 - 105, y: 520, w: 210, h: 56 };

const inRect = (r, p) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

/* ---------- input ---------- */
function setTarget(pos) {
  const p = G.player;
  if (!p) return;
  p.tx = clamp(pos.x, 26, W - 26);
  p.ty = clamp(pos.y, H * 0.52, H - 46);
}

function unlockAudio() {
  Sound.ensure();
}

canvas.addEventListener('pointerdown', (ev) => {
  ev.preventDefault();
  unlockAudio();
  const pos = toGame(ev);

  if (inRect(BTN.mute, pos)) {
    Sound.toggle();
    return;
  }

  if (G.state === 'playing') {
    if (inRect(BTN.pause, pos)) {
      G.state = 'paused';
      return;
    }
    G.pointer.down = true;
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    }
    setTarget(pos);
    return;
  }

  if (G.state === 'paused') {
    G.state = 'playing';
    return;
  }

  if (G.state === 'menu') {
    startGame();
    return;
  }

  if (G.state === 'gameover' && G.overT > 0.7) {
    startGame();
  }
}, { passive: false });

canvas.addEventListener('pointermove', (ev) => {
  if (G.state !== 'playing') return;
  if (ev.pointerType === 'mouse' || G.pointer.down) {
    setTarget(toGame(ev));
  }
}, { passive: true });

function releasePointer() {
  G.pointer.down = false;
}
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);
canvas.addEventListener('pointerleave', releasePointer);
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

window.addEventListener('keydown', (ev) => {
  const code = ev.code;
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(code)) {
    ev.preventDefault();
  }
  keys.add(code);
  if (ev.repeat) return;
  unlockAudio();

  if (code === 'KeyM') {
    Sound.toggle();
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    if (G.state === 'playing') G.state = 'paused';
    else if (G.state === 'paused') G.state = 'playing';
    return;
  }
  if (G.state === 'menu' && (code === 'Space' || code === 'Enter')) {
    startGame();
    return;
  }
  if (G.state === 'gameover' && G.overT > 0.7 && (code === 'Space' || code === 'Enter')) {
    startGame();
  }
});

window.addEventListener('keyup', (ev) => keys.delete(ev.code));

window.addEventListener('blur', () => {
  keys.clear();
  G.pointer.down = false;
  if (G.state === 'playing') G.state = 'paused';
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && G.state === 'playing') G.state = 'paused';
});

/* ---------- game flow ---------- */
function startGame() {
  Sound.ensure();
  G.state = 'playing';
  G.score = 0;
  G.lives = 3;
  G.wave = 1;
  G.kills = 0;
  G.weaponLevel = 1;
  G.weaponXp = 0;
  G.elapsed = 0;
  G.surgeT = 10;
  G.spawnT = 0.7;
  G.shake = 0;
  G.flash = 0;
  G.overT = 0;
  G.newBest = false;
  G.banner = { text: 'WAVE 1', sub: 'KILL TO UPGRADE YOUR SHIP', t: 2.2, total: 2.2, color: '#dff8ff' };
  G.bannerQueue.length = 0;
  G.bullets.length = 0;
  G.ebullets.length = 0;
  G.enemies.length = 0;
  G.parts.length = 0;
  G.pickups.length = 0;
  G.texts.length = 0;
  G.pointer.down = false;
  G.player = {
    x: W / 2, y: H - 110, tx: W / 2, ty: H - 110,
    r: 14, cool: 0, inv: 1.2, shield: false, rapid: 0, gun: 1, tilt: 0,
  };
  Sound.sfx.start();
}

function gameOver() {
  G.state = 'gameover';
  G.overT = 0;
  G.newBest = G.score > G.best && G.score > 0;
  G.best = Math.max(G.best, G.score);
  store.set('ns_best', G.best);
  G.player = null;
  G.ebullets.length = 0;
  G.pointer.down = false;
  Sound.sfx.over();
}

function spawnEnemy(yOffset = 0, forcedType = null) {
  const pool = ['drone', 'drone', 'drone', 'drone'];
  if (G.wave >= 2) pool.push('zig', 'zig');
  if (G.wave >= 3) pool.push('shooter');
  if (G.wave >= 4) pool.push('tank');
  if (G.wave >= 6) pool.push('zig', 'shooter');

  const type = forcedType || pool[Math.floor(Math.random() * pool.length)];
  const cfg = ENEMY[type];
  const hpBonus = Math.min(6, Math.floor((G.wave - 1) / 2) + Math.floor(G.elapsed / 45));
  const hp = cfg.hp + hpBonus;

  G.enemies.push({
    type,
    x: rand(cfg.r + 14, W - cfg.r - 14),
    y: -cfg.r - 10 - yOffset,
    hp,
    maxHp: hp,
    r: cfg.r,
    t: 0,
    phase: rand(0, TAU),
    shootT: rand(1.2, 2.2) / (1 + Math.min(0.5, G.wave * 0.025)),
    hoverY: rand(110, 250),
  });
}

function showBanner(text, sub, dur = 1.8, color = '#dff8ff') {
  const b = { text, sub: sub || '', t: dur, total: dur, color };
  if (!G.banner) G.banner = b;
  else if (G.bannerQueue.length < 6) G.bannerQueue.push(b);
}

function addWeaponXp(amount) {
  if (G.weaponLevel >= MAX_WEAPON) return false;
  G.weaponXp += amount;
  let leveled = false;
  while (G.weaponLevel < MAX_WEAPON && G.weaponXp >= WEAPON[G.weaponLevel + 1].xp) {
    G.weaponLevel++;
    leveled = true;
  }
  if (!leveled) return false;

  const p = G.player;
  if (p) {
    p.r = shipRadius();
    addText(p.x, p.y - 42, 'WEAPON UP!', '#7df9ff');
    burst(p.x, p.y, '#7df9ff', 28, 260);
  }
  showBanner('WEAPON LV ' + G.weaponLevel, WEAPON[G.weaponLevel].name, 2.0, '#7df9ff');
  Sound.sfx.level();
  G.shake = Math.max(G.shake, 8);
  return true;
}

function spawnSurge() {
  G.surgeT = rand(14, 22) * Math.max(0.72, 1 - G.wave * 0.012);
  const n = 3 + Math.min(3, Math.floor(G.wave / 4));
  for (let i = 0; i < n; i++) spawnEnemy(i * 56 + rand(0, 18));
  if (G.wave >= 5) spawnEnemy(n * 56 + 24, 'tank');
  showBanner('SURGE', 'ENEMIES INCOMING', 1.4, '#ff8fb1');
  Sound.sfx.surge();
}

function shootAimed(enemy, spread, speed) {
  const p = G.player;
  if (!p) return;
  const base = Math.atan2(p.y - enemy.y, p.x - enemy.x) + spread;
  G.ebullets.push({
    x: enemy.x,
    y: enemy.y + enemy.r * 0.6,
    vx: Math.cos(base) * speed,
    vy: Math.sin(base) * speed,
    r: 5,
  });
}

function burst(x, y, color, count, speed) {
  if (G.parts.length > 320) return;
  for (let i = 0; i < count; i++) {
    const a = rand(0, TAU);
    const v = rand(speed * 0.2, speed);
    const life = rand(0.25, 0.7);
    G.parts.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life,
      max: life,
      color,
      size: rand(1.2, 3),
    });
  }
}

function addText(x, y, text, color) {
  G.texts.push({ x, y, text, color: color || '#cfe9ff', life: 0.9, max: 0.9 });
}

function killEnemy(index) {
  const e = G.enemies[index];
  if (!e) return;
  const cfg = ENEMY[e.type];
  G.enemies.splice(index, 1);
  G.score += cfg.score;
  addText(e.x, e.y - 10, '+' + cfg.score);
  burst(e.x, e.y, cfg.color, e.type === 'tank' ? 26 : 14, e.type === 'tank' ? 280 : 180);
  G.shake = Math.max(G.shake, e.type === 'tank' ? 12 : 4);
  Sound.sfx.boom();
  if (Math.random() < 0.14) spawnPickup(e.x, e.y);
  G.kills++;
  addWeaponXp(XP_VALUE[e.type] || 1);
  if (G.kills % 12 === 0) {
    G.wave++;
    showBanner('WAVE ' + G.wave, 'ENEMIES INCOMING', 1.8);
    Sound.sfx.wave();
  }
}

function spawnPickup(x, y, forcedType) {
  let type = forcedType;
  if (!type) {
    const roll = Math.random();
    type = roll < 0.45 ? 'rapid' : roll < 0.75 ? 'shield' : 'core';
  }
  G.pickups.push({
    x: clamp(x, 30, W - 30),
    y,
    r: 13,
    type,
    t: 0,
  });
}

function hitPlayer() {
  const p = G.player;
  if (!p || p.inv > 0) return;
  if (p.shield) {
    p.shield = false;
    p.inv = 1.2;
    G.shake = Math.max(G.shake, 10);
    burst(p.x, p.y, '#7df9ff', 16, 200);
    Sound.sfx.shield();
    return;
  }
  G.lives--;
  p.inv = 2.2;
  G.shake = 22;
  G.flash = 0.5;
  burst(p.x, p.y, '#ff7a7a', 26, 260);
  Sound.sfx.hurt();
  if (G.lives <= 0) gameOver();
}

/* ---------- update ---------- */
function fireBullet(x, y, angle) {
  const speed = 900;
  G.bullets.push({
    x,
    y,
    vx: Math.sin(angle) * speed,
    vy: -Math.cos(angle) * speed,
    r: 3.5,
    dmg: 1,
  });
}

function updatePlayer(dt) {
  const p = G.player;
  if (!p) return;

  const speed = 470;
  let mx = 0;
  let my = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) mx -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) mx += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) my -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) my += 1;
  if (mx || my) {
    const len = Math.hypot(mx, my);
    p.tx = clamp(p.tx + (mx / len) * speed * dt, 26, W - 26);
    p.ty = clamp(p.ty + (my / len) * speed * dt, H * 0.52, H - 46);
  }

  p.x = lerp(p.x, p.tx, Math.min(1, dt * 15));
  p.y = lerp(p.y, p.ty, Math.min(1, dt * 15));
  p.tilt = lerp(p.tilt, clamp((p.tx - p.x) * 0.03, -0.4, 0.4), Math.min(1, dt * 8));
  p.inv = Math.max(0, p.inv - dt);
  p.rapid = Math.max(0, p.rapid - dt);

  p.cool -= dt;
  if (p.cool <= 0) {
    const def = WEAPON[G.weaponLevel];
    p.cool = def.interval * (p.rapid > 0 ? 0.6 : 1);
    p.gun *= -1;
    const sc = shipScale();
    if (G.weaponLevel === 1) {
      fireBullet(p.x + p.gun * 5, p.y - 15 * sc, 0);
    } else {
      for (const [ox, angle] of def.shots) {
        fireBullet(p.x + ox * sc, p.y - 15 * sc, angle);
      }
    }
    if (Math.random() < 0.5) Sound.sfx.shoot();
  }
}

function updateBullets(dt) {
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y < -20 || b.x < -20 || b.x > W + 20) {
      G.bullets.splice(i, 1);
      continue;
    }
    for (let j = G.enemies.length - 1; j >= 0; j--) {
      const e = G.enemies[j];
      if (!hitCircle(b, e)) continue;
      e.hp -= b.dmg;
      G.bullets.splice(i, 1);
      if (e.hp <= 0) {
        killEnemy(j);
      } else {
        burst(b.x, b.y, '#bfeaff', 3, 80);
        Sound.sfx.hit();
      }
      break;
    }
  }
}

function foeSpeed() {
  return 1 + Math.min(0.6, (G.wave - 1) * 0.028 + G.elapsed * 0.0016);
}

function updateEnemies(dt) {
  const spd = foeSpeed();
  const shotSpd = 1 + Math.min(0.22, (G.wave - 1) * 0.015);
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    const cfg = ENEMY[e.type];
    e.t += dt;

    if (e.type === 'shooter') {
      if (e.y < e.hoverY) {
        e.y += cfg.speed * spd * dt;
      } else {
        e.y = e.hoverY + Math.sin(e.t * 1.6 + e.phase) * 8;
        e.x += Math.cos(e.t * 0.9 + e.phase) * 70 * spd * dt;
        e.x = clamp(e.x, e.r + 10, W - e.r - 10);
      }
      e.shootT -= dt;
      if (e.shootT <= 0 && e.y > 40) {
        e.shootT = rand(1.5, 2.4) / (1 + Math.min(0.6, G.wave * 0.025));
        shootAimed(e, 0, 250 * shotSpd);
      }
    } else if (e.type === 'tank') {
      e.y += cfg.speed * spd * dt;
      e.x += Math.sin(e.t * 0.8 + e.phase) * 20 * spd * dt;
      e.shootT -= dt;
      if (e.shootT <= 0 && e.y > 30) {
        e.shootT = rand(2.0, 2.8) / (1 + Math.min(0.5, G.wave * 0.02));
        const spread = G.wave >= 8 ? [-0.42, -0.14, 0.14, 0.42] : [-0.32, 0, 0.32];
        for (const a of spread) shootAimed(e, a, 210 * shotSpd);
      }
    } else if (e.type === 'zig') {
      e.y += cfg.speed * spd * dt;
      e.x += Math.sin(e.t * 5 + e.phase) * 150 * dt;
      e.x = clamp(e.x, e.r, W - e.r);
    } else {
      e.y += cfg.speed * spd * dt;
      e.x += Math.sin(e.t * 1.8 + e.phase) * 55 * spd * dt;
    }

    if (e.y > H + 60) G.enemies.splice(i, 1);
  }
}

function updateEnemyBullets(dt, p) {
  for (let i = G.ebullets.length - 1; i >= 0; i--) {
    const b = G.ebullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y > H + 30 || b.y < -30 || b.x < -30 || b.x > W + 30) {
      G.ebullets.splice(i, 1);
      continue;
    }
    if (p.inv <= 0 && hitCircle(b, p)) {
      G.ebullets.splice(i, 1);
      hitPlayer();
      if (G.state !== 'playing') return;
    }
  }
}

function checkEnemyCollisions(p) {
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    if (!hitCircle(e, p)) continue;
    burst(e.x, e.y, ENEMY[e.type].color, 14, 200);
    G.enemies.splice(i, 1);
    if (p.inv <= 0) hitPlayer();
    if (G.state !== 'playing') return;
  }
}

function updatePickups(dt, p) {
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const u = G.pickups[i];
    u.t += dt;
    u.y += 85 * dt;
    u.x += Math.sin(u.t * 2) * 20 * dt;
    if (u.y > H + 30) {
      G.pickups.splice(i, 1);
      continue;
    }
    if (!hitCircle(u, p)) continue;
    let color;
    if (u.type === 'rapid') {
      p.rapid = Math.max(p.rapid, 8);
      color = '#ffd166';
      addText(p.x, p.y - 34, 'RAPID FIRE', color);
    } else if (u.type === 'shield') {
      p.shield = true;
      color = '#7df9ff';
      addText(p.x, p.y - 34, 'SHIELD', color);
    } else {
      G.score += 25;
      color = '#c9a7ff';
      const leveled = addWeaponXp(8);
      if (G.weaponLevel >= MAX_WEAPON) {
        G.score += 100;
        addText(p.x, p.y - 34, 'MAX POWER +100', color);
      } else if (!leveled) {
        addText(p.x, p.y - 34, 'WEAPON CORE', color);
      }
    }
    burst(u.x, u.y, color, 10, 120);
    Sound.sfx.pickup();
    G.pickups.splice(i, 1);
  }
}

function updateParticles(dt) {
  for (let i = G.parts.length - 1; i >= 0; i--) {
    const q = G.parts[i];
    q.life -= dt;
    if (q.life <= 0) {
      G.parts.splice(i, 1);
      continue;
    }
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    const drag = Math.pow(0.12, dt);
    q.vx *= drag;
    q.vy *= drag;
  }
}

function updateTexts(dt) {
  for (let i = G.texts.length - 1; i >= 0; i--) {
    const t = G.texts[i];
    t.life -= dt;
    t.y -= 30 * dt;
    if (t.life <= 0) G.texts.splice(i, 1);
  }
}

function updatePlaying(dt) {
  const p = G.player;
  if (!p) return;

  updatePlayer(dt);
  updateBullets(dt);
  updateEnemies(dt);
  updateEnemyBullets(dt, p);
  if (G.state !== 'playing') return;
  checkEnemyCollisions(p);
  if (G.state !== 'playing') return;
  updatePickups(dt, p);

  G.elapsed += dt;
  G.spawnT -= dt;
  if (G.spawnT <= 0) {
    spawnEnemy();
    const base = Math.max(0.28, 0.98 - G.wave * 0.045 - G.elapsed * 0.0018);
    G.spawnT = base * rand(0.8, 1.2);
  }
  if (G.enemies.length === 0) G.spawnT = Math.min(G.spawnT, 0.25);

  G.surgeT -= dt;
  if (G.surgeT <= 0) spawnSurge();

  if (G.banner) {
    G.banner.t -= dt;
    if (G.banner.t <= 0) G.banner = null;
  }
  if (!G.banner && G.bannerQueue.length) G.banner = G.bannerQueue.shift();
}

function update(dt) {
  time += dt;

  for (const s of stars) {
    s.y += s.speed * dt;
    if (s.y > H + 4) {
      s.y = -4;
      s.x = rand(0, W);
    }
  }

  G.shake = Math.max(0, G.shake - dt * 45);
  G.flash = Math.max(0, G.flash - dt * 2.2);

  if (G.state === 'playing') {
    updatePlaying(dt);
  } else if (G.state === 'gameover') {
    G.overT += dt;
  }

  if (G.state === 'playing' || G.state === 'gameover') {
    updateParticles(dt);
    updateTexts(dt);
  }
}

/* ---------- drawing: world ---------- */
function drawStars() {
  for (const s of stars) {
    ctx.globalAlpha = s.alpha * (0.7 + 0.3 * Math.sin(time * 2 + s.x));
    ctx.fillStyle = '#cfe6ff';
    ctx.fillRect(s.x, s.y, s.size, s.size * 2.2);
  }
  ctx.globalAlpha = 1;
}

function drawBullet(b) {
  const hot = G.weaponLevel >= 4;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(Math.atan2(b.vy, b.vx) + Math.PI / 2);
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowColor = hot ? '#ffd166' : '#7fe6ff';
  ctx.shadowBlur = hot ? 12 : 10;
  ctx.fillStyle = hot ? '#fff0b8' : '#d8f8ff';
  rr(-1.8, -9, 3.6, 14, 1.8);
  ctx.fill();
  if (hot) {
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    rr(-1, -7, 2, 10, 1);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnemyBullet(b) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowColor = '#ff5c9a';
  ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(255,140,180,.95)';
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,225,238,.95)';
  ctx.beginPath();
  ctx.arc(b.x, b.y, b.r * 0.45, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(e) {
  const cfg = ENEMY[e.type];
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.shadowColor = cfg.color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = cfg.color;

  if (e.type === 'drone') {
    ctx.beginPath();
    ctx.moveTo(0, e.r);
    ctx.lineTo(e.r, 0);
    ctx.lineTo(0, -e.r * 0.8);
    ctx.lineTo(-e.r, 0);
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'zig') {
    ctx.beginPath();
    ctx.moveTo(0, e.r);
    ctx.lineTo(e.r, -e.r * 0.2);
    ctx.lineTo(e.r * 0.45, -e.r);
    ctx.lineTo(-e.r * 0.45, -e.r);
    ctx.lineTo(-e.r, -e.r * 0.2);
    ctx.closePath();
    ctx.fill();
  } else if (e.type === 'shooter') {
    ctx.beginPath();
    for (let k = 0; k < 6; k++) {
      const a = (TAU * k) / 6 - Math.PI / 2;
      const px = Math.cos(a) * e.r;
      const py = Math.sin(a) * e.r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8 + Math.PI / 8;
      const px = Math.cos(a) * e.r;
      const py = Math.sin(a) * e.r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(10,15,30,.85)';
  ctx.beginPath();
  ctx.arc(0, 0, e.r * 0.36, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.beginPath();
  ctx.arc(0, 0, e.r * 0.16, 0, TAU);
  ctx.fill();

  if (e.hp < e.maxHp) {
    const w = e.r * 2;
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillRect(-e.r, -e.r - 12, w, 4);
    ctx.fillStyle = cfg.color;
    ctx.fillRect(-e.r, -e.r - 12, w * (e.hp / e.maxHp), 4);
  }

  if (e.type === 'shooter') {
    ctx.strokeStyle = 'rgba(160,107,255,.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, e.r + 5 + Math.sin(time * 3 + e.phase) * 2, 0, TAU);
    ctx.stroke();
  }

  ctx.restore();
}

function drawPickup(u) {
  const color = u.type === 'rapid' ? '#ffd166' : u.type === 'shield' ? '#7df9ff' : '#c9a7ff';
  const pulse = 1 + Math.sin(time * 6 + u.t) * 0.08;
  ctx.save();
  ctx.translate(u.x, u.y);
  ctx.scale(pulse, pulse);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(8,16,32,.85)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, u.r, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = color;

  if (u.type === 'rapid') {
    ctx.beginPath();
    ctx.moveTo(1, -7);
    ctx.lineTo(-5, 1);
    ctx.lineTo(-1, 1);
    ctx.lineTo(-2, 7);
    ctx.lineTo(5, -2);
    ctx.lineTo(1, -2);
    ctx.closePath();
    ctx.fill();
  } else if (u.type === 'shield') {
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(6, -4);
    ctx.lineTo(6, 2);
    ctx.quadraticCurveTo(0, 8, -6, 2);
    ctx.lineTo(-6, -4);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(2.6, -2.6);
    ctx.lineTo(8, 0);
    ctx.lineTo(2.6, 2.6);
    ctx.lineTo(0, 8);
    ctx.lineTo(-2.6, 2.6);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-2.6, -2.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(p) {
  if (p.inv > 0 && Math.floor(time * 14) % 2 === 0) return;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.tilt);
  const lvl = G.weaponLevel;
  ctx.scale(shipScale(), shipScale());

  const fl = (14 + Math.sin(time * 30) * 4) * (1 + (lvl - 1) * 0.035);
  const flame = ctx.createLinearGradient(0, 8, 0, 8 + fl);
  flame.addColorStop(0, 'rgba(150,240,255,.95)');
  flame.addColorStop(0.5, 'rgba(90,160,255,.5)');
  flame.addColorStop(1, 'rgba(90,160,255,0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(-5, 8);
  ctx.lineTo(5, 8);
  ctx.lineTo(0, 8 + fl);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#5fa8ff';
  ctx.beginPath();
  ctx.moveTo(-16, 4);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, 4);
  ctx.lineTo(6, -6);
  ctx.lineTo(6, 8);
  ctx.closePath();
  ctx.fill();

  if (lvl >= 3) {
    ctx.fillStyle = '#3d7dff';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 22, 2);
      ctx.lineTo(side * 14, -7);
      ctx.lineTo(side * 14, 9);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (lvl >= 2) {
    ctx.fillStyle = '#7fe6ff';
    for (const side of [-1, 1]) {
      rr(side * 13 - 2.5, -10, 5, 12, 2.5);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(220,250,255,.95)';
    for (const side of [-1, 1]) {
      rr(side * 13 - 1, -11, 2, 5, 1);
      ctx.fill();
    }
  }

  ctx.shadowColor = 'rgba(90,215,255,.9)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#e8faff';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(10, 10);
  ctx.lineTo(0, 5);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#2f6bff';
  ctx.beginPath();
  ctx.ellipse(0, -3, 3.5, 7, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(200,240,255,.9)';
  ctx.beginPath();
  ctx.ellipse(-1, -5, 1.5, 3, 0, 0, TAU);
  ctx.fill();

  if (lvl >= 4) {
    ctx.fillStyle = '#ffd166';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 20, 0);
      ctx.lineTo(side * 14, -4);
      ctx.lineTo(side * 14, 2);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (lvl >= 5) {
    ctx.strokeStyle = 'rgba(255,209,102,' + (0.35 + 0.15 * Math.sin(time * 6)).toFixed(3) + ')';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 7]);
    ctx.lineDashOffset = -time * 24;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (p.shield) {
    const sr = p.r + 13;
    ctx.strokeStyle = 'rgba(125,249,255,' + (0.55 + 0.25 * Math.sin(time * 7)).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, sr, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(125,249,255,.18)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, sr, 0, TAU);
    ctx.stroke();
  }

  ctx.restore();
}

function drawParticles() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const q of G.parts) {
    ctx.globalAlpha = clamp(q.life / q.max, 0, 1);
    ctx.fillStyle = q.color;
    ctx.beginPath();
    ctx.arc(q.x, q.y, q.size, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawTexts() {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '800 13px ' + FONT;
  for (const t of G.texts) {
    ctx.globalAlpha = clamp(t.life / t.max, 0, 1);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.restore();
}

/* ---------- drawing: UI ---------- */
function drawButton(rect, label, primary) {
  ctx.save();
  if (primary) {
    ctx.shadowColor = 'rgba(90,215,255,.55)';
    ctx.shadowBlur = 22 + Math.sin(time * 3) * 6;
  }
  ctx.fillStyle = primary ? 'rgba(28,86,150,.55)' : 'rgba(28,40,70,.6)';
  rr(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = primary ? 'rgba(120,230,255,.9)' : 'rgba(140,170,220,.5)';
  ctx.lineWidth = 1.5;
  rr(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.stroke();
  ctx.fillStyle = primary ? '#eafcff' : '#cfe0ff';
  ctx.font = '800 17px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.restore();
}

function drawIconButton(rect, kind) {
  ctx.save();
  rr(rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fillStyle = 'rgba(12,20,40,.55)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,170,230,.35)';
  ctx.lineWidth = 1;
  rr(rect.x, rect.y, rect.w, rect.h, 10);
  ctx.stroke();

  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  ctx.fillStyle = 'rgba(210,235,255,.9)';
  ctx.strokeStyle = 'rgba(210,235,255,.9)';
  ctx.lineWidth = 2;

  if (kind === 'pause') {
    if (G.state === 'paused') {
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 7);
      ctx.lineTo(cx + 7, cy);
      ctx.lineTo(cx - 5, cy + 7);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(cx - 6, cy - 7, 4, 14);
      ctx.fillRect(cx + 2, cy - 7, 4, 14);
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy - 3);
    ctx.lineTo(cx - 3, cy - 3);
    ctx.lineTo(cx + 2, cy - 8);
    ctx.lineTo(cx + 2, cy + 8);
    ctx.lineTo(cx - 3, cy + 3);
    ctx.lineTo(cx - 8, cy + 3);
    ctx.closePath();
    ctx.fill();

    if (Sound.muted) {
      ctx.beginPath();
      ctx.moveTo(cx + 5, cy - 4);
      ctx.lineTo(cx + 11, cy + 4);
      ctx.moveTo(cx + 11, cy - 4);
      ctx.lineTo(cx + 5, cy + 4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx + 2, cy, 7, -0.9, 0.9);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLifeIcon(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(180,225,255,.9)';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(6, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function menuRow(y, label, value) {
  ctx.font = '700 11px ' + FONT;
  const lw = ctx.measureText(label).width;
  ctx.font = '600 11px ' + FONT;
  const vw = ctx.measureText(value).width;
  const total = lw + 10 + vw;
  const x = W / 2 - total / 2;
  ctx.textAlign = 'left';
  ctx.font = '700 11px ' + FONT;
  ctx.fillStyle = 'rgba(125,249,255,.8)';
  ctx.fillText(label, x, y);
  ctx.font = '600 11px ' + FONT;
  ctx.fillStyle = 'rgba(150,185,225,.55)';
  ctx.fillText(value, x + lw + 10, y);
  ctx.textAlign = 'center';
}

function drawHUD() {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 11px ' + FONT;
  ctx.fillStyle = 'rgba(140,180,230,.65)';
  ctx.fillText('SCORE', 18, 28);
  ctx.font = '800 28px ' + FONT;
  ctx.fillStyle = '#eaf9ff';
  ctx.fillText(String(G.score).padStart(5, '0'), 18, 56);
  ctx.font = '600 11px ' + FONT;
  ctx.fillStyle = 'rgba(255,209,102,.65)';
  ctx.fillText('BEST ' + Math.max(G.best, G.score), 18, 76);

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(5,9,22,.6)';
  rr(W / 2 - 70, 8, 140, 50, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,.12)';
  ctx.lineWidth = 1;
  rr(W / 2 - 70, 8, 140, 50, 12);
  ctx.stroke();

  ctx.font = '700 10px ' + FONT;
  ctx.fillStyle = 'rgba(150,190,240,.7)';
  ctx.fillText('WAVE ' + G.wave, W / 2, 24);

  const need = G.weaponLevel < MAX_WEAPON ? WEAPON[G.weaponLevel + 1].xp : 0;
  const pipW = 16;
  const gap = 4;
  const pips = MAX_WEAPON;
  const pipX = W / 2 - (pips * pipW + (pips - 1) * gap) / 2;
  for (let i = 1; i <= pips; i++) {
    const on = i <= G.weaponLevel;
    ctx.fillStyle = on ? (i === pips ? '#ffd166' : '#7df9ff') : 'rgba(125,249,255,.16)';
    rr(pipX + (i - 1) * (pipW + gap), 32, pipW, 5, 2.5);
    ctx.fill();
  }
  ctx.font = '600 9px ' + FONT;
  ctx.fillStyle = 'rgba(125,249,255,.6)';
  ctx.fillText(
    G.weaponLevel >= MAX_WEAPON ? 'MAX POWER' : 'NEXT ' + Math.max(0, need - G.weaponXp) + ' XP',
    W / 2,
    50
  );

  for (let i = 0; i < G.lives; i++) {
    drawLifeIcon(W - 26 - i * 20, 76);
  }

  drawIconButton(BTN.pause, 'pause');
  drawIconButton(BTN.mute, 'sound');
  ctx.restore();
}

function drawBanner() {
  if (!G.banner) return;
  const b = G.banner;
  const total = b.total || 1.8;
  const a = clamp(Math.min(b.t, total - b.t) / 0.35, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.shadowColor = b.color || 'rgba(90,215,255,.7)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = b.color || '#dff8ff';
  ctx.font = '900 34px ' + FONT;
  ctx.fillText(b.text, W / 2, 300);
  if (b.sub) {
    ctx.shadowBlur = 0;
    ctx.font = '700 13px ' + FONT;
    ctx.fillStyle = 'rgba(215,238,255,.75)';
    ctx.fillText(b.sub, W / 2, 330);
  }
  ctx.restore();
}

function drawMenu() {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const float = Math.sin(time * 1.4) * 4;

  ctx.font = '700 12px ' + FONT;
  ctx.fillStyle = 'rgba(125,249,255,.7)';
  ctx.fillText('AN HTML5 ARCADE SHOOTER', W / 2, 160);

  ctx.save();
  ctx.shadowColor = 'rgba(90,215,255,.8)';
  ctx.shadowBlur = 28 + Math.sin(time * 2) * 6;
  ctx.fillStyle = '#eaf9ff';
  ctx.font = '900 62px ' + FONT;
  ctx.fillText('NEBULA', W / 2, 248 + float);
  ctx.fillStyle = '#8fe4ff';
  ctx.fillText('STRIKE', W / 2, 312 + float);
  ctx.restore();

  ctx.strokeStyle = 'rgba(120,200,255,.25)';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 90, 342 + float);
  ctx.lineTo(W / 2 + 90, 342 + float);
  ctx.stroke();

  ctx.font = '600 14px ' + FONT;
  ctx.fillStyle = 'rgba(170,205,245,.85)';
  ctx.fillText('Survive the swarm. Grow your ship.', W / 2, 374 + float);

  if (G.best > 0) {
    ctx.font = '700 13px ' + FONT;
    ctx.fillStyle = 'rgba(255,209,102,.85)';
    ctx.fillText('BEST  ' + G.best, W / 2, 412 + float);
  }

  drawButton(START_BTN, 'START', true);

  menuRow(552, 'MOVE', 'mouse / touch / WASD');
  menuRow(578, 'AUTO-FIRE', 'always on');
  menuRow(604, 'GROW', 'kills unlock more guns');
  menuRow(630, 'POWER-UPS', 'rapid fire, shield & cores');

  ctx.font = '600 11px ' + FONT;
  ctx.fillStyle = 'rgba(140,175,215,.45)';
  ctx.fillText('P  pause   ·   M  mute', W / 2, 690);
  ctx.fillText('v1.1', W / 2, 748);
  ctx.restore();

  drawIconButton(BTN.mute, 'sound');
}

function drawPauseOverlay() {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,15,.66)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(90,215,255,.6)';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#eaf9ff';
  ctx.font = '900 44px ' + FONT;
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.shadowBlur = 0;
  ctx.font = '600 13px ' + FONT;
  ctx.fillStyle = 'rgba(160,195,235,.7)';
  ctx.fillText('tap anywhere or press P to resume', W / 2, H / 2 + 34);
  ctx.restore();
}

function drawGameOver() {
  ctx.save();
  ctx.fillStyle = 'rgba(4,6,15,.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  const pop = Math.min(1, G.overT * 3);
  ctx.save();
  ctx.translate(W / 2, 280);
  ctx.scale(0.9 + 0.1 * pop, 0.9 + 0.1 * pop);
  ctx.shadowColor = 'rgba(255,90,120,.7)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffd9e2';
  ctx.font = '900 52px ' + FONT;
  ctx.fillText('GAME OVER', 0, 0);
  ctx.restore();

  ctx.font = '700 12px ' + FONT;
  ctx.fillStyle = 'rgba(160,195,235,.7)';
  ctx.fillText('SCORE', W / 2, 350);
  ctx.font = '900 40px ' + FONT;
  ctx.fillStyle = '#eaf9ff';
  ctx.fillText(String(G.score), W / 2, 394);

  ctx.font = '600 14px ' + FONT;
  ctx.fillStyle = 'rgba(255,209,102,.85)';
  ctx.fillText('BEST  ' + G.best, W / 2, 430);

  if (G.newBest) {
    ctx.font = '800 12px ' + FONT;
    ctx.fillStyle = '#7df9ff';
    ctx.fillText('* NEW BEST *', W / 2, 456);
  }

  ctx.font = '600 12px ' + FONT;
  ctx.fillStyle = 'rgba(160,195,235,.7)';
  const wl = G.weaponLevel >= MAX_WEAPON ? 'MAX' : String(G.weaponLevel);
  ctx.fillText('WAVE ' + G.wave + '   ·   WEAPON LV ' + wl, W / 2, 482);

  drawButton(RETRY_BTN, 'PLAY AGAIN', true);

  ctx.font = '600 12px ' + FONT;
  ctx.fillStyle = 'rgba(150,185,225,.55)';
  ctx.fillText('tap anywhere / press Space', W / 2, 612);
  ctx.restore();

  drawIconButton(BTN.mute, 'sound');
}

/* ---------- main loop ---------- */
function draw() {
  ctx.save();
  if (G.shake > 0.1) {
    ctx.translate(rand(-G.shake, G.shake) * 0.5, rand(-G.shake, G.shake) * 0.5);
  }

  ctx.drawImage(bg, 0, 0, W, H);
  drawStars();

  if (G.state !== 'menu') {
    for (const u of G.pickups) drawPickup(u);
    for (const e of G.enemies) drawEnemy(e);
    for (const b of G.ebullets) drawEnemyBullet(b);
    for (const b of G.bullets) drawBullet(b);
    if (G.player) drawPlayer(G.player);
    drawParticles();
    drawTexts();
  }

  ctx.restore();

  if (G.flash > 0) {
    ctx.fillStyle = 'rgba(255,80,110,' + (G.flash * 0.35).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }

  if (G.state === 'menu') {
    drawMenu();
  } else if (G.state === 'playing') {
    drawBanner();
    drawHUD();
  } else if (G.state === 'paused') {
    drawPauseOverlay();
    drawHUD();
  } else if (G.state === 'gameover') {
    drawGameOver();
  }
}

let last = 0;
function frame(now) {
  if (!last) last = now;
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* Small debug hook; add #debug to the URL to inspect state from the console. */
if (location.hash === '#debug') {
  window.__nebula = { G, startGame, gameOver, spawnEnemy, killEnemy, addWeaponXp, spawnSurge };
}

})();
