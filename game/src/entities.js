// Entities: the player skiff, voidkin, bullets, ember shards, relics and
// particles. Plain data + step functions; drawing lives in render.js.
import { ENEMIES, BOSSES, PLAYER, SHARD } from './config.js';

let nextId = 1;

export function makePlayer() {
  return {
    id: nextId++, kind: 'player', x: 480, y: 480, vx: 0, vy: 0,
    angle: -Math.PI / 2, radius: PLAYER.radius, lives: PLAYER.startLives,
    invuln: 0, fireTimer: 0, dead: false, thrust: 0,
    relics: { rapid: 0, tri: 0, aegis: false, magnet: 0 },
  };
}

export function spawnEnemy(kind, x, y, wave) {
  const def = ENEMIES[kind];
  const hpBoost = kind === 'bulwark' ? Math.floor(wave / 3) : 0;
  return {
    id: nextId++, kind, x, y,
    vx: 0, vy: 0, angle: Math.random() * Math.PI * 2,
    hp: def.hp + hpBoost, maxHp: def.hp + hpBoost,
    radius: def.radius, speed: def.speed * (1 + wave * 0.03),
    score: def.score, color: def.color, shape: def.shape,
    shoots: !!def.shoots, shootTimer: 1.5 + Math.random() * 1.5,
    t: Math.random() * 10, spin: (Math.random() - 0.5) * 3, flash: 0,
  };
}

export function spawnBoss(wave) {
  const def = BOSSES[wave];
  return {
    id: nextId++, kind: 'boss', bossWave: wave, name: def.name,
    x: 480, y: 130, vx: 0, vy: 0, angle: Math.PI / 2,
    hp: def.hp, maxHp: def.hp, radius: def.radius,
    speed: def.speed, score: def.score, color: def.color,
    pattern: def.pattern, t: 0, shootTimer: 1.2, flash: 0,
    phase: 0, minions: 0,
  };
}

export function makeBullet(x, y, angle, friendly) {
  const speed = friendly ? PLAYER.bulletSpeed : 230;
  return {
    id: nextId++, kind: 'bullet', x, y,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    angle, radius: friendly ? 4 : 6, friendly, life: 1.6, dead: false,
  };
}

export function makeShard(x, y) {
  const a = Math.random() * Math.PI * 2;
  return {
    id: nextId++, kind: 'shard', x, y,
    vx: Math.cos(a) * 60, vy: Math.sin(a) * 60,
    radius: 6, value: SHARD.value, life: SHARD.life, t: 0, dead: false,
  };
}

export function makeRelic(x, y, type) {
  return {
    id: nextId++, kind: 'relic', x, y, vx: 0, vy: 26,
    radius: 13, type, life: 12, t: 0, dead: false,
  };
}

export function makeParticle(x, y, color, count, speed, life, size) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.3 + Math.random() * 0.7);
    out.push({
      id: nextId++, kind: 'particle', x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      radius: size * (0.5 + Math.random()), color,
      life: life * (0.5 + Math.random() * 0.5), t: 0, dead: false,
    });
  }
  return out;
}

// Enemy steering, one kind at a time. Called with the player so kinds can
// hunt, flee, strafe or hold range.
export function stepEnemy(e, player, dt) {
  e.t += dt;
  const dx = player.x - e.x, dy = player.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist, ny = dy / dist;
  if (e.kind === 'mote') {
    e.vx = nx * e.speed; e.vy = ny * e.speed;
  } else if (e.kind === 'darter') {
    const zig = Math.sin(e.t * 5) * 0.8;
    e.vx = nx * e.speed + -ny * zig * e.speed;
    e.vy = ny * e.speed + nx * zig * e.speed;
    e.angle = Math.atan2(e.vy, e.vx);
  } else if (e.kind === 'spinner') {
    // Holds range and strafes, firing as it circles.
    const want = 260;
    const radial = dist > want + 30 ? 1 : dist < want - 30 ? -1 : 0;
    e.vx = nx * radial * e.speed + -ny * e.speed * 0.9;
    e.vy = ny * radial * e.speed + nx * e.speed * 0.9;
    e.angle += e.spin * dt;
  } else if (e.kind === 'splitter') {
    e.vx = nx * e.speed + Math.sin(e.t * 2) * 30;
    e.vy = ny * e.speed + Math.cos(e.t * 2) * 30;
    e.angle += dt * 1.2;
  } else if (e.kind === 'bulwark') {
    e.vx = nx * e.speed; e.vy = ny * e.speed;
    e.angle += dt * 0.5;
  }
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  if (e.flash > 0) e.flash -= dt;
}

// Boss steering + attacks. Returns bullets it fires this frame.
export function stepBoss(b, player, dt, fireBullet) {
  b.t += dt;
  const dx = player.x - b.x, dy = player.y - b.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist, ny = dy / dist;
  b.phase = b.hp < b.maxHp * 0.5 ? 1 : 0; // enraged below half health
  const spd = b.speed * (1 + b.phase * 0.5);

  if (b.pattern === 'charge') {
    // Circles above the player, then telegraphs and charges.
    const cycle = b.t % 4;
    if (cycle < 2.6) {
      b.vx = -ny * spd * 1.4; b.vy = nx * spd * 0.6 + 12;
    } else if (cycle < 3.1) {
      b.vx *= 0.9; b.vy *= 0.9; // telegraph: slows, flashes
    } else {
      b.vx = nx * spd * 4.2; b.vy = ny * spd * 4.2;
    }
  } else if (b.pattern === 'spiral') {
    b.vx = -ny * spd + nx * 20; b.vy = nx * spd + 18;
  } else { // radial: slow drift across the top third
    b.vx = Math.sin(b.t * 0.7) * spd * 1.6;
    b.vy = Math.cos(b.t * 0.5) * 14;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.x = Math.max(b.radius, Math.min(960 - b.radius, b.x));
  b.y = Math.max(b.radius, Math.min(420, b.y));
  if (b.flash > 0) b.flash -= dt;

  // Attacks, faster when enraged.
  b.shootTimer -= dt * (1 + b.phase * 0.6);
  if (b.shootTimer <= 0) {
    b.shootTimer = b.pattern === 'radial' ? 2.0 : b.pattern === 'spiral' ? 0.55 : 1.6;
    const base = Math.atan2(dy, dx);
    if (b.pattern === 'radial') {
      for (let i = 0; i < 10; i++) fireBullet(b.x, b.y, (i / 10) * Math.PI * 2 + b.t);
    } else if (b.pattern === 'spiral') {
      for (let k = 0; k < 3; k++) fireBullet(b.x, b.y, base + b.t * 2 + k * 0.35);
    } else {
      for (let k = -1; k <= 1; k++) fireBullet(b.x, b.y, base + k * 0.28);
    }
  }
}
