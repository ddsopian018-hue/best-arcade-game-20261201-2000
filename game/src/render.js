// Rendering: one canvas, vector-drawn sprites with a neon glow, plus the HUD
// (score top-centre, hull pips top-left, wave top-right, boss bar) and the
// title / pause / game-over screens. Nothing here loads a file.
import { VIEW, TOTAL_WAVES, RELICS } from './config.js';

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A fixed starfield (three parallax layers) and soft nebula blobs, drawn
// once to an offscreen canvas and blitted every frame.
export function makeBackdrop() {
  const c = document.createElement('canvas');
  c.width = VIEW.w; c.height = VIEW.h;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0618';
  g.fillRect(0, 0, VIEW.w, VIEW.h);
  const rnd = mulberry(1337);
  const blobs = [
    { x: 180, y: 140, r: 260, c: 'rgba(120,60,200,0.16)' },
    { x: 780, y: 420, r: 300, c: 'rgba(255,120,40,0.10)' },
    { x: 500, y: 560, r: 220, c: 'rgba(40,140,220,0.12)' },
    { x: 840, y: 110, r: 180, c: 'rgba(255,60,140,0.08)' },
  ];
  for (const b of blobs) {
    const grad = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    grad.addColorStop(0, b.c);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
  for (let layer = 0; layer < 3; layer++) {
    const n = 50 + layer * 40;
    for (let i = 0; i < n; i++) {
      const x = rnd() * VIEW.w, y = rnd() * VIEW.h;
      const s = 0.6 + layer * 0.7 + rnd() * 0.8;
      g.fillStyle = `rgba(255,255,255,${0.25 + layer * 0.2 + rnd() * 0.3})`;
      g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
    }
  }
  return c;
}

function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

export function drawShip(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  if (p.invuln > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.35;
  // Engine flame, flickering with thrust.
  const flame = 10 + Math.sin(time * 40) * 4 + p.thrust * 8;
  glow(ctx, '#ff9a3c', 14);
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(-12, 6); ctx.lineTo(-12 - flame, 0); ctx.lineTo(-12, -6);
  ctx.closePath(); ctx.fill();
  // Hull: a sleek salvage skiff.
  glow(ctx, '#7fe7ff', 16);
  ctx.fillStyle = '#dfe9ff';
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-10, -11); ctx.lineTo(-6, 0); ctx.lineTo(-10, 11);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.moveTo(14, 0); ctx.lineTo(-4, -5); ctx.lineTo(-4, 5);
  ctx.closePath(); ctx.fill();
  // Cockpit.
  ctx.fillStyle = '#123';
  ctx.beginPath(); ctx.arc(6, 0, 3.5, 0, Math.PI * 2); ctx.fill();
  // Aegis ring when the shield relic is up.
  if (p.relics.aegis) {
    ctx.strokeStyle = 'rgba(127,231,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 24 + Math.sin(time * 5) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

function drawMote(ctx, e) {
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.t);
  glow(ctx, e.color, 12);
  ctx.fillStyle = e.color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? e.radius : e.radius * 0.55;
    ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1a0a00';
  ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawDarter(ctx, e) {
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.angle);
  glow(ctx, e.color, 12);
  ctx.fillStyle = e.color;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-10, -9); ctx.lineTo(-5, 0); ctx.lineTo(-10, 9);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(4, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSpinner(ctx, e) {
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.angle);
  glow(ctx, e.color, 12);
  ctx.strokeStyle = e.color; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
    ctx.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
    ctx.stroke();
  }
  ctx.fillStyle = e.color;
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSplitter(ctx, e) {
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.angle);
  glow(ctx, e.color, 12);
  ctx.fillStyle = e.color;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * e.radius, Math.sin(a) * e.radius);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#06281a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-e.radius * 0.5, 0); ctx.lineTo(e.radius * 0.5, 0); ctx.stroke();
  ctx.restore();
}

function drawBulwark(ctx, e) {
  ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.angle);
  glow(ctx, e.color, 10);
  ctx.fillStyle = '#2a3355';
  ctx.fillRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2);
  ctx.strokeStyle = e.color; ctx.lineWidth = 3;
  ctx.strokeRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2);
  ctx.fillStyle = e.color;
  ctx.fillRect(-e.radius * 0.5, -e.radius * 0.5, e.radius, e.radius);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBoss(ctx, b, time) {
  ctx.save(); ctx.translate(b.x, b.y);
  const telegraph = b.pattern === 'charge' && (b.t % 4) > 2.6 && (b.t % 4) < 3.1;
  const pulse = 1 + Math.sin(time * 6) * 0.04 + (telegraph ? 0.1 : 0);
  ctx.scale(pulse, pulse);
  glow(ctx, telegraph ? '#ffffff' : b.color, 26);
  ctx.fillStyle = b.color;
  const r = b.radius;
  ctx.beginPath();
  const spikes = 12;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2 + b.t * 0.4;
    const rr = i % 2 === 0 ? r : r * 0.72;
    ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
  // Maw: a dark core with teeth.
  ctx.fillStyle = '#12060a';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + b.t * 0.2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Eye.
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawEnemy(ctx, e, time) {
  if (e.flash > 0) { ctx.save(); ctx.globalAlpha = 0.6; }
  if (e.kind === 'boss') drawBoss(ctx, e, time);
  else if (e.kind === 'mote') drawMote(ctx, e);
  else if (e.kind === 'darter') drawDarter(ctx, e);
  else if (e.kind === 'spinner') drawSpinner(ctx, e);
  else if (e.kind === 'splitter') drawSplitter(ctx, e);
  else if (e.kind === 'bulwark') drawBulwark(ctx, e);
  if (e.flash > 0) ctx.restore();
  // Health pips for tough enemies.
  if (e.maxHp > 2 && e.kind !== 'boss') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    const w = 26;
    ctx.fillRect(e.x - w / 2, e.y - e.radius - 10, w * (e.hp / e.maxHp), 3);
  }
}

export function drawWorld(ctx, state, time) {
  const { bullets, shards, relics, particles, enemies } = state;
  for (const s of shards) {
    ctx.save();
    ctx.translate(s.x, s.y);
    const tw = 0.7 + Math.sin(time * 6 + s.id) * 0.3;
    glow(ctx, '#ffb347', 12);
    ctx.fillStyle = `rgba(255,179,71,${tw})`;
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(5, 0); ctx.lineTo(0, 8); ctx.lineTo(-5, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const r of relics) {
    ctx.save();
    ctx.translate(r.x, r.y + Math.sin(time * 3 + r.id) * 3);
    const def = RELICS[r.type];
    glow(ctx, def.color, 16);
    ctx.fillStyle = '#0a0618';
    ctx.strokeStyle = def.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = def.color;
    ctx.font = 'bold 11px Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(r.type === 'rapid' ? 'R' : r.type === 'tri' ? '3' : r.type === 'aegis' ? 'A' : 'M', 0, 0.5);
    ctx.restore();
  }
  for (const b of bullets) {
    ctx.save();
    glow(ctx, b.friendly ? '#7fe7ff' : '#ff5d8f', 10);
    ctx.fillStyle = b.friendly ? '#bff4ff' : '#ff8fb0';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const e of enemies) drawEnemy(ctx, e, time);
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

export function drawHUD(ctx, state) {
  const { score, combo, comboTimer, wave, lives, boss, relics } = state;
  ctx.save();
  ctx.textBaseline = 'top';
  // Score, top centre, big.
  ctx.textAlign = 'center';
  glow(ctx, '#ffb347', 10);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillText(String(score).padStart(6, '0'), VIEW.w / 2, 10);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#c9b8e8';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.fillText('SCORE', VIEW.w / 2, 42);
  // Combo multiplier under the score.
  if (combo > 1) {
    ctx.fillStyle = combo >= 5 ? '#ff7ad9' : '#ffd94d';
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.fillText(`COMBO x${combo}  ${comboTimer.toFixed(1)}s`, VIEW.w / 2, 58);
  }
  // Hull pips, top left.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ff5d6e';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillText('HULL ' + '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives)), 16, 14);
  ctx.fillStyle = '#8a7fb0';
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillText('CREDITS 03', 16, 36);
  // Wave, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#7fe7ff';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillText(`WAVE ${wave} / ${TOTAL_WAVES}`, VIEW.w - 16, 14);
  ctx.fillStyle = '#8a7fb0';
  ctx.font = '11px Verdana, sans-serif';
  ctx.fillText('BEST ' + String(state.best).padStart(6, '0'), VIEW.w - 16, 36);
  // Boss health bar, under the score (clears the combo line).
  if (boss) {
    const bw = 420, bx = (VIEW.w - bw) / 2, by = 108;
    ctx.textAlign = 'center';
    ctx.fillStyle = boss.color;
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.fillText(boss.name, VIEW.w / 2, by);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(bx, by + 18, bw, 10);
    ctx.fillStyle = boss.color;
    ctx.fillRect(bx, by + 18, bw * Math.max(0, boss.hp / boss.maxHp), 10);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.strokeRect(bx, by + 18, bw, 10);
  }
  // Active relics, bottom left.
  ctx.textAlign = 'left';
  let ry = VIEW.h - 24;
  for (const [type, left] of Object.entries(relics)) {
    if (type === 'aegis') { if (left) { ctx.fillStyle = RELICS.aegis.color; ctx.font = 'bold 12px Verdana, sans-serif'; ctx.fillText('⬢ AEGIS SHELL — blocks one hit', 16, ry); ry -= 18; } continue; }
    if (left > 0) {
      ctx.fillStyle = RELICS[type].color;
      ctx.font = 'bold 12px Verdana, sans-serif';
      ctx.fillText(`⬢ ${RELICS[type].label} — ${left.toFixed(0)}s`, 16, ry);
      ry -= 18;
    }
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,5,22,0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,179,71,0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
}

export function drawTitle(ctx, best) {
  ctx.save();
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(7,5,16,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 130, 110, 700, 400);
  ctx.textAlign = 'center';
  glow(ctx, '#ffb347', 18);
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 56px Verdana, sans-serif';
  ctx.fillText('EMBER HARVEST', VIEW.w / 2, 132);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#7fe7ff';
  ctx.font = 'bold 16px Verdana, sans-serif';
  ctx.fillText('SALVAGE RUN IN THE CINDER NEBULA', VIEW.w / 2, 206);
  ctx.fillStyle = '#e8ddff';
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillText('8 WAVES  ·  5 VOIDKIN  ·  4 RELICS  ·  3 BOSSES', VIEW.w / 2, 248);
  ctx.fillText('Harvest embers. Dodge the voidkin. Chain kills for COMBO x8.', VIEW.w / 2, 278);
  ctx.fillStyle = '#9dff6e';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillText('WASD / ARROWS — FLY      MOUSE — AIM      CLICK / SPACE — FIRE', VIEW.w / 2, 322);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.fillText('▶  CLICK OR PRESS ENTER TO LAUNCH', VIEW.w / 2, 380);
  ctx.fillStyle = '#8a7fb0';
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillText('P pause   ·   M mute   ·   R restart', VIEW.w / 2, 424);
  if (best > 0) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.fillText('BEST SALVAGE  ' + String(best).padStart(6, '0'), VIEW.w / 2, 460);
  }
  ctx.restore();
}

export function drawGameOver(ctx, state) {
  ctx.save();
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(7,5,16,0.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 180, 120, 600, 380);
  ctx.textAlign = 'center';
  glow(ctx, state.won ? '#9dff6e' : '#ff5d6e', 16);
  ctx.fillStyle = state.won ? '#9dff6e' : '#ff5d6e';
  ctx.font = 'bold 44px Verdana, sans-serif';
  ctx.fillText(state.won ? 'SALVAGE COMPLETE' : 'SIGNAL LOST', VIEW.w / 2, 150);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillText('FINAL SCORE', VIEW.w / 2, 228);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 52px Verdana, sans-serif';
  ctx.fillText(String(state.score).padStart(6, '0'), VIEW.w / 2, 252);
  ctx.fillStyle = '#c9b8e8';
  ctx.font = '16px Verdana, sans-serif';
  ctx.fillText(`WAVE REACHED  ${state.wave} / ${TOTAL_WAVES}      KILLS  ${state.kills}      BEST COMBO  x${state.bestCombo}`, VIEW.w / 2, 340);
  if (state.score >= state.best && state.score > 0) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = 'bold 16px Verdana, sans-serif';
    ctx.fillText('★ NEW BEST SALVAGE ★', VIEW.w / 2, 376);
  } else {
    ctx.fillStyle = '#8a7fb0';
    ctx.font = '14px Verdana, sans-serif';
    ctx.fillText('BEST  ' + String(state.best).padStart(6, '0'), VIEW.w / 2, 376);
  }
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 18px Verdana, sans-serif';
  ctx.fillText('PRESS R TO FLY AGAIN', VIEW.w / 2, 428);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(7,5,16,0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fe7ff';
  ctx.font = 'bold 36px Verdana, sans-serif';
  ctx.fillText('PAUSED', VIEW.w / 2, 300);
  ctx.fillStyle = '#c9b8e8';
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillText('Press P to resume', VIEW.w / 2, 340);
  ctx.restore();
}

export function drawWaveBanner(ctx, text, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  glow(ctx, '#ffb347', 18);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 40px Verdana, sans-serif';
  ctx.fillText(text, VIEW.w / 2, 250);
  ctx.restore();
}
