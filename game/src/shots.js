// Deterministic screenshot states for the dossier images.
// ?shot=title|action|boss|end&seed=N builds one frozen frame of the game's
// own code — real renders, never edited — with a fixed seed so the shot is
// the same every time it is taken.
import { ENEMIES } from './config.js';
import { spawnEnemy, spawnBoss, makeBullet, makeShard, makeRelic, makeParticle } from './entities.js';

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function scatterEnemies(state, rnd, kinds, count, yMin, yMax) {
  for (let i = 0; i < count; i++) {
    const kind = kinds[Math.floor(rnd() * kinds.length)];
    const e = spawnEnemy(kind, 90 + rnd() * 780, yMin + rnd() * (yMax - yMin), state.wave);
    e.t = rnd() * 6;
    e.angle = rnd() * Math.PI * 2;
    state.enemies.push(e);
  }
}

export function applyShot(state, shot, seed) {
  const rnd = mulberry(seed);
  const p = state.player;
  p.x = 480; p.y = 470; p.angle = -Math.PI / 2;
  state.enemies = []; state.bullets = []; state.shards = []; state.relics = []; state.particles = [];
  state.best = 24860;

  if (shot === 'title') {
    state.mode = 'title';
    scatterEnemies(state, rnd, ['mote', 'darter'], 6, 120, 520);
    for (let i = 0; i < 8; i++) state.shards.push(makeShard(200 + rnd() * 560, 150 + rnd() * 300));
    return;
  }

  if (shot === 'action') {
    // Mid-play, wave 4: a busy field, combo running, relics active.
    state.mode = 'playing';
    state.wave = 4;
    state.score = 12480;
    state.lives = 2;
    state.combo = 5; state.comboTimer = 2.4; state.chain = 23; state.bestCombo = 6;
    state.kills = 87;
    p.relics.tri = 6; p.relics.magnet = 4;
    p.angle = -0.9;
    scatterEnemies(state, rnd, ['mote', 'darter', 'spinner', 'splitter', 'bulwark'], 14, 90, 400);
    for (let i = 0; i < 5; i++) state.bullets.push(makeBullet(300 + rnd() * 400, 200 + rnd() * 200, -Math.PI / 2 + (rnd() - 0.5), true));
    for (let i = 0; i < 10; i++) state.shards.push(makeShard(250 + rnd() * 460, 140 + rnd() * 300));
    state.relics.push(makeRelic(700, 220, 'rapid'));
    state.particles.push(...makeParticle(520, 260, '#ffb347', 12, 140, 0.8, 3));
    state.particles.push(...makeParticle(360, 180, '#ff5d8f', 10, 140, 0.8, 3));
    return;
  }

  if (shot === 'boss') {
    // Wave 6 boss fight: Hive Tyrant at 60% health, minions closing in.
    state.mode = 'playing';
    state.wave = 6;
    state.score = 18900;
    state.lives = 2;
    state.combo = 3; state.comboTimer = 1.8; state.chain = 12; state.bestCombo = 7;
    state.kills = 154;
    p.relics.rapid = 5;
    p.angle = -1.2;
    const b = spawnBoss(6);
    b.hp = Math.floor(b.maxHp * 0.6);
    b.x = 480; b.y = 150;
    state.boss = b;
    state.enemies.push(b);
    scatterEnemies(state, rnd, ['mote', 'darter', 'spinner'], 7, 240, 420);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      state.bullets.push(makeBullet(b.x + Math.cos(a) * 90, b.y + Math.sin(a) * 90, a, false));
    }
    for (let i = 0; i < 4; i++) state.bullets.push(makeBullet(380 + rnd() * 200, 300 + rnd() * 120, -Math.PI / 2 + (rnd() - 0.5), true));
    for (let i = 0; i < 8; i++) state.shards.push(makeShard(220 + rnd() * 520, 300 + rnd() * 180));
    return;
  }

  if (shot === 'end') {
    // Game over: final score, wave reached, kills, best combo.
    state.mode = 'over';
    state.won = false;
    state.wave = 6;
    state.score = 24860;
    state.lives = 0;
    state.kills = 214;
    state.bestCombo = 8;
    state.combo = 1;
    p.dead = true;
    scatterEnemies(state, rnd, ['mote', 'darter', 'spinner'], 5, 100, 300);
    for (let i = 0; i < 6; i++) state.shards.push(makeShard(200 + rnd() * 560, 140 + rnd() * 320));
    state.particles.push(...makeParticle(480, 470, '#ff5d6e', 22, 200, 1.0, 3));
    return;
  }

  // Unknown shot name: fall back to the title screen.
  state.mode = 'title';
}
