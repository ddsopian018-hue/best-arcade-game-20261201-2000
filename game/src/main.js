// Ember Harvest — game loop and state machine.
// States: title → playing → paused → over. Score, combo, lives and waves
// all live here; entities, waves and rendering live in their own files.
import { VIEW, TOTAL_WAVES, PLAYER, COMBO, SHARD, RELICS, RELIC_DROP_CHANCE, ENEMIES, BOSSES } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { makePlayer, spawnEnemy, makeBullet, makeShard, makeRelic, makeParticle, stepEnemy, stepBoss } from './entities.js';
import { createDirector, startWave, stepDirector, waveCleared, waveBonus } from './waves.js';
import { makeBackdrop, drawShip, drawWorld, drawHUD, drawTitle, drawGameOver, drawPaused, drawWaveBanner } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
const backdrop = makeBackdrop();

const BEST_KEY = 'ember-harvest-best';
let best = 0;
try { best = Number(localStorage.getItem(BEST_KEY) || 0) || 0; } catch { best = 0; }

const state = {
  mode: 'title', // title | playing | paused | over
  score: 0, best, kills: 0, wave: 0,
  combo: 1, comboTimer: 0, chain: 0, bestCombo: 1,
  lives: PLAYER.startLives, won: false,
  shake: 0, time: 0, bannerTimer: 0, bannerText: '',
  player: makePlayer(),
  enemies: [], bullets: [], shards: [], relics: [], particles: [],
  director: createDirector(),
  boss: null,
};

function saveBest() {
  if (state.score > state.best) {
    state.best = state.score;
    try { localStorage.setItem(BEST_KEY, String(state.best)); } catch { /* hosted play: storage may be off */ }
  }
}

function resetRun() {
  state.score = 0; state.kills = 0; state.wave = 0;
  state.combo = 1; state.comboTimer = 0; state.chain = 0; state.bestCombo = 1;
  state.lives = PLAYER.startLives; state.won = false;
  state.player = makePlayer();
  state.enemies = []; state.bullets = []; state.shards = []; state.relics = []; state.particles = [];
  state.director = createDirector();
  state.boss = null;
  state.bannerTimer = 0; state.bannerText = '';
}

function startGame() {
  audio.unlock();
  resetRun();
  state.mode = 'playing';
  nextWave();
}

function nextWave() {
  state.wave++;
  startWave(state.director, state.wave);
  state.bannerText = state.director.banner;
  state.bannerTimer = 2.2;
  if (BOSSES[state.wave]) audio.bossWarn();
}

function gameOver(won) {
  state.mode = 'over';
  state.won = won;
  saveBest();
}

function addScore(base) {
  const gained = base * state.combo;
  state.score += gained;
  return gained;
}

function registerKill(e) {
  state.kills++;
  state.chain++;
  state.comboTimer = COMBO.window;
  state.combo = Math.min(COMBO.maxMult, 1 + Math.floor(state.chain / COMBO.step));
  if (state.combo > state.bestCombo) state.bestCombo = state.combo;
  addScore(e.score);
  // Ember shards burst out of everything that dies.
  const n = e.kind === 'boss' ? 12 : 1 + (e.score >= 200 ? 2 : 1);
  for (let i = 0; i < n; i++) state.shards.push(makeShard(e.x, e.y));
  state.particles.push(...makeParticle(e.x, e.y, e.color, e.kind === 'boss' ? 40 : 14, 220, 0.7, 3));
  audio.boom(e.kind === 'boss' || e.kind === 'bulwark');
  // A splitter births two motes where it died.
  if (e.kind === 'splitter') {
    for (const off of [-14, 14]) {
      const m = spawnEnemy('mote', e.x + off, e.y, state.wave);
      m.vx = off * 4; m.vy = -40;
      state.enemies.push(m);
    }
  }
  // Relic drop roll.
  if (Math.random() < RELIC_DROP_CHANCE) {
    const types = Object.keys(RELICS);
    state.relics.push(makeRelic(e.x, e.y, types[Math.floor(Math.random() * types.length)]));
  }
  if (e.kind === 'boss') {
    state.boss = null;
    state.director.boss = null;
    addScore(waveBonus(state.wave));
    state.shake = 10;
  }
}

function hurtPlayer() {
  const p = state.player;
  if (p.invuln > 0 || state.mode !== 'playing') return;
  if (p.relics.aegis) {
    p.relics.aegis = false;
    p.invuln = PLAYER.invulnTime;
    state.particles.push(...makeParticle(p.x, p.y, '#7fe7ff', 20, 200, 0.6, 3));
    audio.hurt();
    return;
  }
  state.lives--;
  state.chain = 0; state.combo = 1; state.comboTimer = 0; // a hit breaks the chain
  state.shake = 12;
  state.particles.push(...makeParticle(p.x, p.y, '#ff5d6e', 26, 260, 0.8, 3));
  audio.hurt();
  if (state.lives <= 0) {
    p.dead = true;
    gameOver(false);
  } else {
    p.invuln = PLAYER.invulnTime;
  }
}

function firePlayerBullet() {
  const p = state.player;
  const aim = Math.atan2(input.mouse.y - p.y, input.mouse.x - p.x);
  p.angle = aim;
  const spread = p.relics.tri > 0 ? [-0.16, 0, 0.16] : [0];
  for (const off of spread) {
    const bx = p.x + Math.cos(aim) * 20, by = p.y + Math.sin(aim) * 20;
    state.bullets.push(makeBullet(bx, by, aim + off, true));
  }
  audio.shoot();
}

function stepPlayer(dt) {
  const p = state.player;
  if (p.dead) return;
  const k = input.keys;
  let ax = 0, ay = 0;
  if (k.has('left')) ax -= 1;
  if (k.has('right')) ax += 1;
  if (k.has('up')) ay -= 1;
  if (k.has('down')) ay += 1;
  if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    p.vx += (ax / len) * PLAYER.accel * dt;
    p.vy += (ay / len) * PLAYER.accel * dt;
    p.thrust = 1;
  } else {
    p.thrust = 0;
  }
  p.vx *= Math.pow(PLAYER.drag, dt * 60);
  p.vy *= Math.pow(PLAYER.drag, dt * 60);
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > PLAYER.maxSpeed) { p.vx *= PLAYER.maxSpeed / sp; p.vy *= PLAYER.maxSpeed / sp; }
  p.x = Math.max(p.radius, Math.min(VIEW.w - p.radius, p.x + p.vx * dt));
  p.y = Math.max(p.radius, Math.min(VIEW.h - p.radius, p.y + p.vy * dt));
  if (p.invuln > 0) p.invuln -= dt;
  for (const key of ['rapid', 'tri', 'magnet']) {
    if (p.relics[key] > 0) p.relics[key] -= dt;
  }
  p.fireTimer -= dt;
  if (input.firing && p.fireTimer <= 0) {
    p.fireTimer = PLAYER.fireInterval * (p.relics.rapid > 0 ? 0.5 : 1);
    firePlayerBullet();
  }
}

function stepBullets(dt) {
  for (const b of state.bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.x < -20 || b.x > VIEW.w + 20 || b.y < -20 || b.y > VIEW.h + 20 || b.life <= 0) b.dead = true;
  }
  state.bullets = state.bullets.filter((b) => !b.dead);
}

function collide() {
  const p = state.player;
  // Player bullets vs enemies (and the boss).
  for (const b of state.bullets) {
    if (!b.friendly || b.dead) continue;
    for (const e of state.enemies) {
      if (e.flash !== undefined && Math.hypot(b.x - e.x, b.y - e.y) < b.radius + e.radius) {
        b.dead = true;
        e.hp -= 1; e.flash = 0.08;
        state.particles.push(...makeParticle(b.x, b.y, '#bff4ff', 3, 120, 0.3, 2));
        if (e.hp <= 0) registerKill(e);
        break;
      }
    }
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0);
  // Enemy bullets vs player; enemies vs player.
  if (!p.dead && p.invuln <= 0) {
    for (const b of state.bullets) {
      if (b.friendly || b.dead) continue;
      if (Math.hypot(b.x - p.x, b.y - p.y) < b.radius + p.radius - 2) { b.dead = true; hurtPlayer(); break; }
    }
    if (state.mode === 'playing') {
      for (const e of state.enemies) {
        if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius - 4) {
          if (e.kind !== 'boss') { e.hp = 0; registerKill(e); }
          hurtPlayer();
          break;
        }
      }
    }
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0);
  // Shards: drift, fade, magnetise, collect.
  for (const s of state.shards) {
    s.t += 1 / 60;
    s.life -= 1 / 60;
    if (s.life <= 0) { s.dead = true; continue; }
    const dx = p.x - s.x, dy = p.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    const magnet = p.relics.magnet > 0 ? SHARD.magnetRadius : 46;
    if (d < magnet) {
      const pull = p.relics.magnet > 0 ? 520 : 300;
      s.vx += (dx / d) * pull * (1 / 60);
      s.vy += (dy / d) * pull * (1 / 60);
    }
    s.vx *= 0.98; s.vy *= 0.98;
    s.x += s.vx * (1 / 60); s.y += s.vy * (1 / 60);
    if (!p.dead && d < p.radius + s.radius + 4) {
      s.dead = true;
      addScore(s.value);
      audio.pickup();
      state.particles.push(...makeParticle(s.x, s.y, '#ffb347', 4, 100, 0.35, 2));
    }
  }
  state.shards = state.shards.filter((s) => !s.dead);
  // Relics: pick up on touch.
  for (const r of state.relics) {
    r.t += 1 / 60; r.life -= 1 / 60;
    if (r.life <= 0) { r.dead = true; continue; }
    if (!p.dead && Math.hypot(r.x - p.x, r.y - p.y) < p.radius + r.radius) {
      r.dead = true;
      if (r.type === 'aegis') p.relics.aegis = true;
      else p.relics[r.type] = RELICS[r.type].secs;
      audio.relic();
      state.particles.push(...makeParticle(r.x, r.y, RELICS[r.type].color, 16, 160, 0.6, 2.5));
    }
  }
  state.relics = state.relics.filter((r) => !r.dead);
}

function step(dt) {
  state.time += dt;
  if (state.bannerTimer > 0) state.bannerTimer -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) { state.combo = 1; state.chain = 0; }
  }
  if (state.mode !== 'playing') return;

  stepPlayer(dt);
  stepDirector(state.director, dt,
    (e) => state.enemies.push(e),
    (b) => { state.boss = b; state.enemies.push(b); });
  for (const e of state.enemies) {
    if (e.kind === 'boss') {
      stepBoss(e, state.player, dt, (x, y, a) => {
        const b = makeBullet(x, y, a, false);
        state.bullets.push(b);
      });
    } else {
      stepEnemy(e, state.player, dt);
      if (e.shoots) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && state.enemies.length < 60) {
          e.shootTimer = 2.4;
          const a = Math.atan2(state.player.y - e.y, state.player.x - e.x);
          state.bullets.push(makeBullet(e.x, e.y, a, false));
        }
      }
    }
  }
  // Keep enemies inside the arena loosely (they spawn off-screen and fly in).
  for (const e of state.enemies) {
    if (e.x < -80 || e.x > VIEW.w + 80 || e.y < -80 || e.y > VIEW.h + 80) {
      e.x = Math.max(-60, Math.min(VIEW.w + 60, e.x));
      e.y = Math.max(-60, Math.min(VIEW.h + 60, e.y));
    }
  }
  stepBullets(dt);
  collide();
  for (const pt of state.particles) { pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; }
  state.particles = state.particles.filter((pt) => pt.t < pt.life);

  // Wave cleared: bonus, banner, next wave — or victory after wave 8.
  if (waveCleared(state.director, state.enemies.length)) {
    const bonus = waveBonus(state.wave);
    addScore(bonus);
    audio.waveClear();
    if (state.wave >= TOTAL_WAVES) {
      gameOver(true);
    } else {
      state.director.intermission = 2.4;
      state.bannerText = `WAVE ${state.wave} CLEAR  +${bonus}`;
      state.bannerTimer = 2.4;
      nextWave();
    }
  }
  audio.musicTick(dt);
}

function render() {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  ctx.drawImage(backdrop, 0, 0);
  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  if (state.mode === 'title') {
    // A quiet attract scene behind the title: drifting shards and motes.
    drawWorld(ctx, state, state.time);
    drawTitle(ctx, state.best);
  } else {
    drawWorld(ctx, state, state.time);
    if (!state.player.dead) drawShip(ctx, state.player, state.time);
    drawHUD(ctx, {
      score: state.score, combo: state.combo, comboTimer: state.comboTimer,
      wave: state.wave, lives: state.lives, boss: state.boss,
      relics: state.player.relics, best: state.best,
    });
    if (state.bannerTimer > 0 && state.mode === 'playing') {
      drawWaveBanner(ctx, state.bannerText, Math.min(1, state.bannerTimer));
    }
    if (state.mode === 'over') drawGameOver(ctx, state);
    if (state.mode === 'paused') drawPaused(ctx);
  }
  ctx.restore();
}

function handleKeys() {
  if (input.wasPressed('Enter')) {
    if (state.mode === 'title' || state.mode === 'over') { audio.unlock(); startGame(); }
  }
  if (input.wasPressed('KeyR')) {
    if (state.mode === 'over' || state.mode === 'paused' || state.mode === 'playing') startGame();
  }
  if (input.wasPressed('KeyP')) {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
  }
  if (input.wasPressed('KeyM')) audio.toggleMute();
  if (input.mouse.down && state.mode === 'title') { audio.unlock(); startGame(); }
  input.clearPressed();
}

// Deterministic screenshot states: ?shot=title|action|wave|boss|end&seed=N
// renders one frozen frame of the game's own code for the dossier images.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || 7);
  applyShot(state, shot, seed); // applyShot sets state.mode for the scene
  render();
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleKeys();
    if (state.mode !== 'paused') step(dt);
    render();
    requestAnimationFrame(frame);
  }
  // Attract mode: a few motes drifting behind the title screen.
  for (let i = 0; i < 5; i++) {
    state.enemies.push(spawnEnemy('mote', 120 + i * 160, 120 + (i % 2) * 320, 1));
  }
  requestAnimationFrame(frame);
}
