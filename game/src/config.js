// Ember Harvest tuning: every number the game balances on lives here, so a
// balance pass touches this file and nothing else.
export const VIEW = { w: 960, h: 640 };
export const TOTAL_WAVES = 8;
export const PLAYER = {
  radius: 15,
  accel: 1500,
  maxSpeed: 340,
  drag: 0.86,
  fireInterval: 0.16,
  bulletSpeed: 620,
  invulnTime: 1.6,
  startLives: 3,
};
export const COMBO = { window: 3.0, step: 5, maxMult: 8 };
export const SHARD = { value: 25, life: 8, magnetRadius: 170 };

// Five voidkin kinds. Each one reads differently at a glance: shape, colour
// and movement are all distinct, so the nearest threat is always obvious.
export const ENEMIES = {
  mote:     { hp: 1, speed: 46,  radius: 14, score: 50,  color: '#ffb347', shape: 'spike' },
  darter:   { hp: 1, speed: 135, radius: 12, score: 100, color: '#ff5d8f', shape: 'dart' },
  spinner:  { hp: 2, speed: 58,  radius: 16, score: 150, color: '#c86bff', shape: 'gear', shoots: true },
  splitter: { hp: 2, speed: 62,  radius: 18, score: 200, color: '#4de3a5', shape: 'hex' },
  bulwark:  { hp: 6, speed: 27,  radius: 24, score: 300, color: '#8fa3ff', shape: 'plate' },
};

// Four relics (power-ups). A kill has a 12% chance to drop one.
export const RELICS = {
  rapid:  { color: '#ffd94d', label: 'RAPID COIL',  secs: 9,  desc: 'fire rate x2' },
  tri:    { color: '#ff7ad9', label: 'TRI-SHOT',    secs: 11, desc: '3-way spread' },
  aegis:  { color: '#7fe7ff', label: 'AEGIS SHELL', secs: 0,  desc: 'blocks one hit' },
  magnet: { color: '#9dff6e', label: 'MAGNET CORE', secs: 11, desc: 'shards fly to you' },
};
export const RELIC_DROP_CHANCE = 0.12;

// Bosses on waves 3, 6 and 8. Each has its own attack pattern and name.
export const BOSSES = {
  3: { name: 'BROODMOTHER', hp: 130, radius: 46, speed: 42, score: 1500, color: '#ff5d8f', pattern: 'radial' },
  6: { name: 'HIVE TYRANT', hp: 240, radius: 54, speed: 55, score: 3000, color: '#c86bff', pattern: 'spiral' },
  8: { name: 'THE CINDER MAW', hp: 360, radius: 62, speed: 48, score: 6000, color: '#ff3b30', pattern: 'charge' },
};

// Wave composition: how many of each kind a wave fields, before the boss.
export function waveMix(wave) {
  const mix = { mote: 4 + wave * 2, darter: 0, spinner: 0, splitter: 0, bulwark: 0 };
  if (wave >= 2) mix.darter = 2 + wave;
  if (wave >= 3) mix.spinner = 1 + wave;
  if (wave >= 4) mix.splitter = 1 + Math.floor(wave / 2);
  if (wave >= 5) mix.bulwark = Math.floor(wave / 2);
  return mix;
}
export function waveSpawnInterval(wave) {
  return Math.max(0.45, 1.15 - wave * 0.08);
}
