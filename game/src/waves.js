// Wave director: builds each wave's spawn queue, drips enemies in from the
// edges, and drops the boss on waves 3, 6 and 8.
import { waveMix, waveSpawnInterval, BOSSES, TOTAL_WAVES, VIEW } from './config.js';
import { spawnEnemy, spawnBoss } from './entities.js';

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function edgeSpawn() {
  const side = Math.floor(Math.random() * 4);
  const m = 30;
  if (side === 0) return { x: Math.random() * VIEW.w, y: -m };
  if (side === 1) return { x: VIEW.w + m, y: Math.random() * VIEW.h };
  if (side === 2) return { x: Math.random() * VIEW.w, y: VIEW.h + m };
  return { x: -m, y: Math.random() * VIEW.h };
}

export function createDirector() {
  return {
    wave: 0,
    queue: [],          // kinds waiting to spawn
    spawnTimer: 0,
    boss: null,         // live boss entity or null
    bossSpawned: false,
    intermission: 0,    // seconds of banner time between waves
    banner: '',
  };
}

// Start wave n: fill the queue from the mix, announce it.
export function startWave(d, wave) {
  d.wave = wave;
  d.queue = [];
  const mix = waveMix(wave);
  for (const [kind, count] of Object.entries(mix)) {
    for (let i = 0; i < count; i++) d.queue.push(kind);
  }
  shuffle(d.queue);
  d.spawnTimer = 0.6;
  d.boss = null;
  d.bossSpawned = false;
  d.intermission = 0;
  d.banner = BOSSES[wave] ? `WAVE ${wave} — ${BOSSES[wave].name}` : `WAVE ${wave} / ${TOTAL_WAVES}`;
}

// One tick: spawn from the queue, then the boss once the queue is empty.
export function stepDirector(d, dt, onSpawn, onBoss) {
  if (d.intermission > 0) { d.intermission -= dt; return; }
  if (d.queue.length > 0) {
    d.spawnTimer -= dt;
    if (d.spawnTimer <= 0) {
      d.spawnTimer = waveSpawnInterval(d.wave);
      const kind = d.queue.shift();
      const p = edgeSpawn();
      onSpawn(spawnEnemy(kind, p.x, p.y, d.wave));
    }
    return;
  }
  if (BOSSES[d.wave] && !d.bossSpawned) {
    d.bossSpawned = true;
    const b = spawnBoss(d.wave);
    d.boss = b;
    onBoss(b);
  }
}

// True when the wave is fully cleared: queue empty, no boss alive.
export function waveCleared(d, enemiesAlive) {
  return d.queue.length === 0 && !d.boss && enemiesAlive === 0 && d.intermission <= 0;
}

export function waveBonus(wave) {
  return 250 * wave;
}
