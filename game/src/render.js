// Lantern Tide renderer: one canvas, hand-drawn vector scene.
// Dusk lake, wooden dock, a lantern, fish shadows under the surface.
import { W, H, SURFACE_Y, FLOOR_Y, DOCK_X, ROD_TIP, RODS, LURES, DAY_SECONDS, basketValue, score } from './world.js';
import { clamp, lerp } from './rng.js';

const INK = '#1d2733';
const PAPER = '#f7ecd2';
const GOLD = '#f2b544';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color = PAPER, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function skyColors(day01) {
  // day01: 0 = late afternoon, 1 = nightfall
  const stops = [
    [0.0, '#f7c873', '#f29a6b', '#7d5a8c'],
    [0.55, '#f0915f', '#c65f6e', '#4b3a6e'],
    [1.0, '#5a4a86', '#3a3568', '#1c2148'],
  ];
  let a = stops[0], b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (day01 >= stops[i][0] && day01 <= stops[i + 1][0]) { a = stops[i]; b = stops[i + 1]; break; }
  }
  const t = clamp((day01 - a[0]) / Math.max(0.001, b[0] - a[0]), 0, 1);
  const mix = (c1, c2) => {
    const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    const [r1, g1, b1] = p(c1), [r2, g2, b2] = p(c2);
    return `rgb(${Math.round(lerp(r1, r2, t))},${Math.round(lerp(g1, g2, t))},${Math.round(lerp(b1, b2, t))})`;
  };
  return [mix(a[1], b[1]), mix(a[2], b[2]), mix(a[3], b[3])];
}

export function drawFishShape(ctx, x, y, len, dir, hue, belly, wiggle, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  const hgt = len * 0.34;
  const tailSwing = Math.sin(wiggle) * len * 0.10;
  // tail
  ctx.fillStyle = hue;
  ctx.beginPath();
  ctx.moveTo(-len * 0.38, 0);
  ctx.quadraticCurveTo(-len * 0.62, -hgt * 0.75 + tailSwing, -len * 0.66, tailSwing);
  ctx.quadraticCurveTo(-len * 0.62, hgt * 0.75 + tailSwing, -len * 0.38, 0);
  ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  grad.addColorStop(0, hue);
  grad.addColorStop(0.62, hue);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.1, -hgt * 0.62, len * 0.28, -hgt * 0.30);
  ctx.quadraticCurveTo(len * 0.52, -hgt * 0.05, len * 0.52, 0);
  ctx.quadraticCurveTo(len * 0.52, hgt * 0.10, len * 0.26, hgt * 0.34);
  ctx.quadraticCurveTo(-len * 0.12, hgt * 0.60, -len * 0.42, 0);
  ctx.fill();
  // dorsal fin
  ctx.fillStyle = hue;
  ctx.beginPath();
  ctx.moveTo(-len * 0.12, -hgt * 0.42);
  ctx.quadraticCurveTo(len * 0.02, -hgt * 0.85, len * 0.16, -hgt * 0.34);
  ctx.quadraticCurveTo(0, -hgt * 0.30, -len * 0.12, -hgt * 0.42);
  ctx.fill();
  // koi-style red patches when the belly colour is the koi red
  if (belly === '#e2574c') {
    ctx.fillStyle = '#e2574c';
    ctx.beginPath(); ctx.ellipse(-len * 0.08, -hgt * 0.16, len * 0.13, hgt * 0.26, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(len * 0.20, hgt * 0.10, len * 0.09, hgt * 0.20, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-len * 0.34, hgt * 0.06, len * 0.07, hgt * 0.16, 0.2, 0, Math.PI * 2); ctx.fill();
  }
  // gill + eye + mouth
  ctx.strokeStyle = 'rgba(20,30,40,0.35)';
  ctx.lineWidth = Math.max(1.5, len * 0.03);
  ctx.beginPath();
  ctx.arc(len * 0.30, 0, hgt * 0.30, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#14202c';
  ctx.beginPath(); ctx.arc(len * 0.38, -hgt * 0.10, Math.max(2, len * 0.045), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(len * 0.395, -hgt * 0.14, Math.max(1, len * 0.018), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawScene(ctx, state, view) {
  const day01 = clamp(1 - state.timeLeft / DAY_SECONDS, 0, 1);
  const [cTop, cMid, cLow] = skyColors(day01);
  const sky = ctx.createLinearGradient(0, 0, 0, SURFACE_Y);
  sky.addColorStop(0, cLow); sky.addColorStop(0.55, cMid); sky.addColorStop(1, cTop);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, SURFACE_Y);

  // stars fade in late
  if (day01 > 0.45) {
    ctx.fillStyle = `rgba(255,246,220,${(day01 - 0.45) * 1.4})`;
    for (const s of view.stars) {
      const tw = 0.6 + 0.4 * Math.sin(view.t * 2 + s.p);
      ctx.globalAlpha = tw;
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
  }

  // sun sinking toward the water
  const sunX = 930, sunY = lerp(96, SURFACE_Y - 26, day01);
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255,214,140,0.85)');
  glow.addColorStop(0.25, 'rgba(255,170,100,0.35)');
  glow.addColorStop(1, 'rgba(255,150,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#ffd98c';
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(sunX, sunY, 27, 0, Math.PI * 2); ctx.fill();

  // far hills + pine ridge
  ctx.fillStyle = 'rgba(52,48,92,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, SURFACE_Y);
  for (const [x, y] of view.hillsFar) ctx.lineTo(x, y);
  ctx.lineTo(W, SURFACE_Y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(34,40,74,0.92)';
  ctx.beginPath();
  ctx.moveTo(0, SURFACE_Y);
  for (const [x, y] of view.hillsNear) ctx.lineTo(x, y);
  ctx.lineTo(W, SURFACE_Y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#232a4e';
  for (const pine of view.pines) {
    const { x, y, s } = pine;
    ctx.beginPath();
    ctx.moveTo(x, y - 34 * s); ctx.lineTo(x - 9 * s, y); ctx.lineTo(x + 9 * s, y);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, y - 46 * s); ctx.lineTo(x - 7 * s, y - 16 * s); ctx.lineTo(x + 7 * s, y - 16 * s);
    ctx.closePath(); ctx.fill();
  }

  // water body
  const water = ctx.createLinearGradient(0, SURFACE_Y, 0, H);
  water.addColorStop(0, '#2e6f8e');
  water.addColorStop(0.35, '#1d4f73');
  water.addColorStop(1, '#0d2c4a');
  ctx.fillStyle = water;
  ctx.fillRect(0, SURFACE_Y, W, H - SURFACE_Y);

  // sun glitter path on the water
  for (let i = 0; i < 46; i++) {
    const yy = SURFACE_Y + 8 + i * 8.2;
    const spread = 26 + i * 4.4;
    const wob = Math.sin(view.t * 2.4 + i * 1.7) * 14;
    const len = 20 + ((i * 37) % 40);
    ctx.fillStyle = `rgba(255,196,110,${0.34 - i * 0.005})`;
    rr(ctx, sunX - spread / 2 + wob + ((i * 53) % 30) - 15, yy, len, 3, 1.5);
    ctx.fill();
  }

  // god rays under the surface
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#bfe6f2';
  for (let i = 0; i < 5; i++) {
    const x = 420 + i * 190 + Math.sin(view.t * 0.3 + i) * 18;
    ctx.beginPath();
    ctx.moveTo(x, SURFACE_Y); ctx.lineTo(x + 60, SURFACE_Y);
    ctx.lineTo(x + 170, FLOOR_Y); ctx.lineTo(x + 40, FLOOR_Y);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // lake bed, stones, weed
  ctx.fillStyle = '#123a56';
  ctx.beginPath();
  ctx.moveTo(0, FLOOR_Y);
  for (const [x, y] of view.bed) ctx.lineTo(x, y);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  for (const st of view.stones) {
    ctx.fillStyle = st.c;
    ctx.beginPath(); ctx.ellipse(st.x, st.y, st.rx, st.ry, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(64,160,130,0.75)';
  ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (const wd of view.weeds) {
    const sway = Math.sin(view.t * 1.3 + wd.p) * 9;
    ctx.beginPath();
    ctx.moveTo(wd.x, wd.y);
    ctx.quadraticCurveTo(wd.x + sway * 0.4, wd.y - wd.h * 0.55, wd.x + sway, wd.y - wd.h);
    ctx.stroke();
  }

  // ambient fish shadows
  for (const f of view.fish) {
    drawFishShape(ctx, f.x, f.y, f.len, f.dir, 'rgba(10,34,54,0.85)', 'rgba(10,34,54,0.85)',
      view.t * 7 + f.p, 0.55);
  }

  // surface line + wavelets
  ctx.strokeStyle = 'rgba(190,230,240,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = SURFACE_Y + Math.sin(x * 0.02 + view.t * 2.2) * 2.2;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(160,215,235,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = ((i * 197 + view.t * 26) % (W + 80)) - 40;
    const y = SURFACE_Y + 14 + (i % 6) * 26;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 30 + (i % 4) * 12, y); ctx.stroke();
  }

  // ripples
  for (const r of view.ripples) {
    ctx.strokeStyle = `rgba(210,240,250,${0.55 * (1 - r.age / r.life)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, SURFACE_Y + 3, r.age * 46, r.age * 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawDockAndAngler(ctx, state, view) {
  // dock planks
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(0, SURFACE_Y - 14, 330, 14);
  ctx.fillStyle = '#7d5836';
  for (let x = 4; x < 330; x += 42) ctx.fillRect(x, SURFACE_Y - 14, 36, 5);
  ctx.fillStyle = '#54381f';
  for (const px of [36, 150, 292]) ctx.fillRect(px, SURFACE_Y, 14, 96);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0, SURFACE_Y + 2, 330, 8);

  // basket + tackle box on the dock
  ctx.fillStyle = '#8a6238';
  ctx.beginPath();
  ctx.moveTo(96, SURFACE_Y - 14); ctx.lineTo(104, SURFACE_Y - 46);
  ctx.lineTo(150, SURFACE_Y - 46); ctx.lineTo(158, SURFACE_Y - 14);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6e4c28'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(127, SURFACE_Y - 46, 22, Math.PI, 0); ctx.stroke();
  if (state.basket.length) {
    const top = state.basket[state.basket.length - 1];
    drawFishShape(ctx, 127, SURFACE_Y - 50, 44, 1, top.species.hue, top.species.belly, view.t * 3, 1);
  }
  ctx.fillStyle = '#3f6d5a';
  rr(ctx, 168, SURFACE_Y - 40, 52, 26, 4); ctx.fill();
  ctx.fillStyle = '#2f5243';
  rr(ctx, 168, SURFACE_Y - 40, 52, 8, 4); ctx.fill();

  // lantern post
  ctx.fillStyle = '#4a3421';
  ctx.fillRect(52, SURFACE_Y - 168, 8, 154);
  ctx.fillRect(52, SURFACE_Y - 168, 44, 7);
  const flicker = 0.9 + Math.sin(view.t * 11) * 0.05 + Math.sin(view.t * 23) * 0.04;
  const lampGlow = ctx.createRadialGradient(88, SURFACE_Y - 138, 4, 88, SURFACE_Y - 138, 120 * flicker);
  lampGlow.addColorStop(0, 'rgba(255,196,90,0.75)');
  lampGlow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(88 - 130, SURFACE_Y - 268, 260, 260);
  ctx.fillStyle = '#2c2118';
  rr(ctx, 74, SURFACE_Y - 158, 28, 40, 5); ctx.fill();
  ctx.fillStyle = '#ffcf7d';
  rr(ctx, 79, SURFACE_Y - 152, 18, 28, 4); ctx.fill();
  ctx.fillStyle = '#fff0c0';
  ctx.beginPath(); ctx.ellipse(88, SURFACE_Y - 138, 5, 9, 0, 0, Math.PI * 2); ctx.fill();

  // angler (seated silhouette with hat + scarf)
  const ax = DOCK_X, ay = SURFACE_Y - 14;
  const lean = state.phase === 'fight' ? -6 : state.charging ? -state.power * 7 : Math.sin(view.t * 1.4) * 1.6;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.fillStyle = '#31435c'; // legs
  ctx.beginPath();
  ctx.moveTo(-16, 0); ctx.lineTo(6, -34); ctx.lineTo(26, -30); ctx.lineTo(30, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#22344a'; // boots
  ctx.fillRect(22, -6, 20, 7);
  ctx.translate(lean * 0.4, 0);
  ctx.fillStyle = '#b8552f'; // coat
  ctx.beginPath();
  ctx.moveTo(-20, -28);
  ctx.quadraticCurveTo(-26, -78, -6, -96);
  ctx.quadraticCurveTo(16, -100, 20, -74);
  ctx.quadraticCurveTo(24, -44, 14, -28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c14e'; // scarf
  ctx.beginPath();
  ctx.moveTo(-10, -96); ctx.lineTo(16, -94); ctx.lineTo(18, -82); ctx.lineTo(-8, -84);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8b48c'; // head
  ctx.beginPath(); ctx.arc(2, -110, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a4030'; // hat
  ctx.beginPath(); ctx.ellipse(2, -120, 24, 6, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-12, -120); ctx.quadraticCurveTo(0, -142, 14, -121); ctx.closePath(); ctx.fill();
  // arms toward the rod grip
  ctx.strokeStyle = '#a34a28';
  ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10, -84); ctx.lineTo(38, -66); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -72); ctx.lineTo(30, -52); ctx.stroke();
  ctx.restore();

  // rod: grip at angler hands, tip bends with power / tension
  const grip = { x: ax + 34, y: ay - 62 };
  let bend = 0;
  if (state.charging) bend = state.power * 46;
  if (state.phase === 'fight' && state.fight) bend = 18 + state.fight.tension * 58;
  if (state.phase === 'waiting' || state.phase === 'bite') bend = 10;
  const tip = { x: ROD_TIP.x - bend * 0.55, y: ROD_TIP.y + bend * 0.8 };
  ctx.strokeStyle = '#3d2c1c';
  ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(grip.x - 16, grip.y + 12);
  ctx.quadraticCurveTo((grip.x + tip.x) / 2, (grip.y + tip.y) / 2 - 12, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,220,180,0.9)';
  ctx.lineWidth = 2;
  for (const t of [0.35, 0.55, 0.75, 0.92]) {
    const gx = lerp(grip.x, tip.x, t), gy = lerp(grip.y, tip.y, t) - Math.sin(t * Math.PI) * 10;
    ctx.beginPath(); ctx.arc(gx, gy + 4, 4, 0, Math.PI * 2); ctx.stroke();
  }
  view.rodTipNow = tip;
  return tip;
}

function drawLineAndBobber(ctx, state, view, tip) {
  const b = state.bobber;
  if (!b) return;
  const hookedFish = state.phase === 'fight' && state.hooked;
  const endX = hookedFish ? view.fightFish.x : b.x;
  const endY = hookedFish ? view.fightFish.y : b.y;
  ctx.strokeStyle = 'rgba(245,240,220,0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  const sag = state.phase === 'waiting' ? 46 : state.phase === 'fight' ? 6 : 18;
  ctx.quadraticCurveTo((tip.x + endX) / 2, Math.max(tip.y, endY) + sag, endX, endY);
  ctx.stroke();

  if (hookedFish) {
    const f = state.hooked;
    const ff = view.fightFish;
    drawFishShape(ctx, ff.x, ff.y, f.species.len * 1.15, ff.dir, f.species.hue, f.species.belly,
      view.t * 16, 1);
    // splashes around a surfacing fish
    if (ff.y < SURFACE_Y + 70) {
      ctx.fillStyle = 'rgba(225,245,252,0.9)';
      for (const p of view.splash) {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    return;
  }

  // bobber
  const dip = state.phase === 'bite' ? 9 : Math.sin(view.t * 3.2) * 2.5;
  ctx.save();
  ctx.translate(b.x, b.y + dip);
  ctx.fillStyle = '#e2574c';
  ctx.beginPath(); ctx.arc(0, 0, 9, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f7ecd2';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(-1.5, -17, 3, 9);
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(0, -19, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  if (state.phase === 'bite') {
    const pulse = 1 + Math.sin(view.t * 14) * 0.16;
    ctx.save();
    ctx.translate(b.x, b.y - 58);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, '!', 0, 1, 30, INK, 'center', 900);
    ctx.restore();
  }
}

function drawAim(ctx, state, view, tip) {
  if (state.phase !== 'aim') return;
  // dotted trajectory preview
  const speed = (370 + Math.max(state.power, 0.35) * 540) * RODS[state.rodTier].power;
  let x = tip.x, y = tip.y;
  let vx = Math.cos(state.angle) * speed, vy = -Math.sin(state.angle) * speed;
  ctx.fillStyle = 'rgba(255,240,205,0.85)';
  for (let i = 0; i < 42; i++) {
    const dt = 0.045;
    vy += 900 * dt; x += vx * dt; y += vy * dt;
    if (y > SURFACE_Y) break;
    if (i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill(); }
  }
  // power meter, bottom-left above the controls footer
  const mx = 42, my = H - 118;
  ctx.fillStyle = 'rgba(18,26,38,0.72)';
  rr(ctx, mx - 12, my - 34, 150, 62, 10); ctx.fill();
  text(ctx, 'CAST POWER', mx + 63, my - 18, 13, PAPER, 'center', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rr(ctx, mx, my - 4, 126, 16, 8); ctx.fill();
  const pg = ctx.createLinearGradient(mx, 0, mx + 126, 0);
  pg.addColorStop(0, '#7fc97f'); pg.addColorStop(0.6, GOLD); pg.addColorStop(1, '#e2574c');
  ctx.fillStyle = pg;
  if (state.power > 0.01) { rr(ctx, mx, my - 4, 126 * state.power, 16, 8); ctx.fill(); }
}

function drawHud(ctx, state, view) {
  ctx.fillStyle = 'rgba(16,24,38,0.78)';
  rr(ctx, 18, 16, W - 36, 58, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(242,181,68,0.55)'; ctx.lineWidth = 1.5;
  rr(ctx, 18, 16, W - 36, 58, 14); ctx.stroke();

  text(ctx, 'LANTERN TIDE', 42, 38, 24, GOLD, 'left', 900);
  text(ctx, 'one dusk, one dock, every fish counts', 42, 60, 13, 'rgba(247,236,210,0.75)');

  const mins = Math.floor(state.timeLeft / 60);
  const secs = Math.floor(state.timeLeft % 60);
  const clock = `${mins}:${String(secs).padStart(2, '0')}`;
  text(ctx, '☀ ' + clock, 470, 45, 26, state.timeLeft < 30 ? '#ff9a8a' : PAPER, 'center', 900);
  // day progress bar
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  rr(ctx, 545, 38, 150, 13, 6); ctx.fill();
  ctx.fillStyle = GOLD;
  rr(ctx, 545, 38, 150 * clamp(state.timeLeft / DAY_SECONDS, 0, 1), 13, 6); ctx.fill();

  text(ctx, `🐟 Caught ${state.catches}`, 800, 45, 21, PAPER, 'center', 800);
  text(ctx, `🧺 Basket ${basketValue(state)}c`, 960, 45, 21, PAPER, 'center', 800);
  text(ctx, `🪙 ${state.coins}`, 1090, 45, 23, GOLD, 'center', 900);
  text(ctx, `Score ${score(state)}`, 1205, 45, 19, PAPER, 'center', 800);

  if (state.messageT > 0 && state.message && state.phase !== 'fight') {
    ctx.fillStyle = 'rgba(16,24,38,0.72)';
    const w = Math.min(860, 40 + state.message.length * 10.5);
    rr(ctx, W / 2 - w / 2, 88, w, 40, 20); ctx.fill();
    text(ctx, state.message, W / 2, 108, 19, PAPER, 'center', 700);
  }

  // controls footer
  ctx.fillStyle = 'rgba(10,18,30,0.55)';
  rr(ctx, 18, H - 44, 760, 32, 10); ctx.fill();
  text(ctx, 'Mouse aim · hold + release cast · click / SPACE hook · hold to reel · L log & shop · M mute',
    34, H - 28, 15, 'rgba(247,236,210,0.9)');
  text(ctx, `${RODS[state.rodTier].name} · ${LURES[state.lureTier].name}`, W - 34, H - 28, 15,
    'rgba(247,236,210,0.9)', 'right', 700);
}

function drawFightMeter(ctx, state) {
  if (state.phase !== 'fight' || !state.fight) return;
  const f = state.fight;
  const x = 390, y = 148, w = 500, h = 30;
  ctx.fillStyle = 'rgba(16,24,38,0.82)';
  rr(ctx, x - 18, y - 44, w + 36, 108, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(242,181,68,0.6)'; ctx.lineWidth = 1.5;
  rr(ctx, x - 18, y - 44, w + 36, 108, 14); ctx.stroke();
  text(ctx, `🎣 ${state.hooked.species.name} — keep tension in the green!`, x + w / 2, y - 24, 19, PAPER, 'center', 800);

  ctx.fillStyle = '#8e3b34';
  rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.fillStyle = '#3f7d5a';
  rr(ctx, x + w * f.zoneLo, y, w * (f.zoneHi - f.zoneLo), h, 9); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, x, y, w * 0.08, h, 9); ctx.fill();
  const nx = x + w * clamp(f.tension, 0, 1);
  ctx.fillStyle = f.tension > 0.9 ? '#ff5a4a' : '#fff6dd';
  ctx.beginPath();
  ctx.moveTo(nx, y - 7); ctx.lineTo(nx - 9, y - 20); ctx.lineTo(nx + 9, y - 20);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(nx - 2.5, y - 4, 5, h + 8);
  text(ctx, 'SLACK', x + 4, y + h / 2, 12, 'rgba(255,255,255,0.85)', 'left', 800);
  text(ctx, 'SNAP!', x + w - 4, y + h / 2, 12, '#ffd9d2', 'right', 800);

  // line-in progress
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  rr(ctx, x, y + h + 12, w, 14, 7); ctx.fill();
  ctx.fillStyle = GOLD;
  if (f.progress > 0.01) { rr(ctx, x, y + h + 12, w * f.progress, 14, 7); ctx.fill(); }
  text(ctx, `line in ${Math.round(f.progress * 100)}% — hold mouse / SPACE to reel, release to ease off`,
    x + w / 2, y + h + 38, 14, 'rgba(247,236,210,0.9)', 'center', 700);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(20,28,44,0.94)';
  rr(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
  rr(ctx, x, y, w, h, 18); ctx.stroke();
}

function drawCaughtCard(ctx, state, view) {
  if (state.phase !== 'caught' || !state.caughtCard) return;
  const c = state.caughtCard;
  const pop = clamp(view.cardT * 4, 0, 1);
  const w = 470, h = 300;
  const x = W / 2 - w / 2, y = 170 + (1 - pop) * 26;
  panel(ctx, x, y, w, h);
  const rareColor = { common: '#b9c9d6', uncommon: '#7fc97f', rare: '#6db3e8', legendary: GOLD }[c.species.rarity];
  text(ctx, c.species.rarity.toUpperCase() + ' CATCH!', W / 2, y + 38, 17, rareColor, 'center', 900);
  drawFishShape(ctx, W / 2, y + 112, Math.min(230, c.species.len * 2.1), 1,
    c.species.hue, c.species.belly, view.t * 6, 1);
  text(ctx, c.species.name, W / 2, y + 182, 32, PAPER, 'center', 900);
  text(ctx, `${c.kg.toFixed(1)} kg · worth ${c.value} coins`, W / 2, y + 218, 20, GOLD, 'center', 800);
  text(ctx, `Catch #${state.catches} counted in your basket 🧺`, W / 2, y + 248, 16, 'rgba(247,236,210,0.85)', 'center');
  text(ctx, 'click or press SPACE to cast again', W / 2, y + 276, 15, 'rgba(247,236,210,0.65)', 'center', 700);
}

function drawShop(ctx, state) {
  if (state.phase !== 'shop') return;
  const x = 300, y = 108, w = 680, h = 500;
  panel(ctx, x, y, w, h);
  text(ctx, '📖  Day Log & Dock Shop', W / 2, y + 42, 30, GOLD, 'center', 900);
  text(ctx, `Caught ${state.catches} · basket worth ${basketValue(state)}c · coins ${state.coins} · best ${state.bestKg.toFixed(1)} kg`,
    W / 2, y + 78, 17, PAPER, 'center', 700);

  // log lines (latest 6)
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  rr(ctx, x + 34, y + 100, w - 68, 150, 12); ctx.fill();
  const lines = state.log.slice(-6);
  if (!lines.length) text(ctx, 'Nothing in the basket yet — the lake is waiting.', W / 2, y + 175, 17, 'rgba(247,236,210,0.7)', 'center');
  lines.forEach((line, i) => text(ctx, line, x + 56, y + 126 + i * 23, 16.5, PAPER, 'left', 600));

  const rows = [
    { key: 'S', label: `Sell whole basket`, detail: `+${basketValue(state)} coins`, price: null },
    { key: '1', label: RODS[Math.min(2, state.rodTier + 1)].name,
      detail: state.rodTier >= 2 ? 'best rod owned' : 'longer casts, wider green zone',
      price: state.rodTier >= 2 ? null : RODS[state.rodTier + 1].price },
    { key: '2', label: LURES[Math.min(2, state.lureTier + 1)].name,
      detail: state.lureTier >= 2 ? 'best lure owned' : 'faster bites, rarer fish',
      price: state.lureTier >= 2 ? null : LURES[state.lureTier + 1].price },
  ];
  rows.forEach((row, i) => {
    const ry = y + 282 + i * 56;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    rr(ctx, x + 34, ry - 23, w - 68, 46, 10); ctx.fill();
    ctx.fillStyle = GOLD;
    rr(ctx, x + 48, ry - 15, 30, 30, 7); ctx.fill();
    text(ctx, row.key, x + 63, ry, 17, INK, 'center', 900);
    text(ctx, row.label, x + 94, ry - 8, 19, PAPER, 'left', 800);
    text(ctx, row.detail, x + 94, ry + 13, 13.5, 'rgba(247,236,210,0.7)');
    if (row.price !== null) {
      text(ctx, `${row.price} 🪙`, x + w - 52, ry, 19,
        state.coins >= row.price ? GOLD : '#ff9a8a', 'right', 900);
    }
  });
  text(ctx, 'press L or ESC to return to the dock', W / 2, y + h - 26, 15, 'rgba(247,236,210,0.65)', 'center', 700);
}

function drawTitle(ctx, state, view) {
  if (!view.showTitle) return;
  ctx.fillStyle = 'rgba(12,18,34,0.45)';
  ctx.fillRect(0, 0, W, H);
  const x = 340, y = 150, w = 600, h = 400;
  panel(ctx, x, y, w, h);
  text(ctx, '🏮', W / 2, y + 62, 44, GOLD, 'center');
  text(ctx, 'LANTERN TIDE', W / 2, y + 118, 52, PAPER, 'center', 900);
  text(ctx, 'Fish the dusk lake before nightfall.', W / 2, y + 158, 19, GOLD, 'center', 700);
  const lines = [
    '🎯  Aim with the mouse — hold to charge, release to cast',
    '❗  When the bobber dives, click fast to set the hook',
    '🎣  Hold to reel, but keep tension inside the green zone',
    '🧺  Sell your basket at the dock shop, upgrade rod & lure',
    '🌙  Three minutes of dusk — how much is your day worth?',
  ];
  lines.forEach((line, i) => text(ctx, line, x + 58, y + 204 + i * 32, 17.5, PAPER, 'left', 600));
  const pulse = 0.75 + Math.sin(view.t * 4) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'click or press SPACE to start fishing', W / 2, y + h - 34, 19, GOLD, 'center', 900);
  ctx.globalAlpha = 1;
}

function drawDayEnd(ctx, state) {
  if (state.phase !== 'dayend') return;
  ctx.fillStyle = 'rgba(10,14,30,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = 360, y = 140, w = 560, h = 420;
  panel(ctx, x, y, w, h);
  text(ctx, '🌙  Nightfall', W / 2, y + 52, 40, PAPER, 'center', 900);
  text(ctx, 'The lanterns take over from the sun.', W / 2, y + 92, 17, GOLD, 'center', 700);
  const rows = [
    ['Fish caught', String(state.catches)],
    ['Heaviest fish', state.bestKg ? state.bestKg.toFixed(1) + ' kg' : '—'],
    ['Basket still unsold', basketValue(state) + ' coins'],
    ['Coins in pocket', state.coins + ' coins'],
    ['Earned from sales', state.earned + ' coins'],
  ];
  rows.forEach(([k, v], i) => {
    text(ctx, k, x + 70, y + 150 + i * 38, 19, 'rgba(247,236,210,0.85)');
    text(ctx, v, x + w - 70, y + 150 + i * 38, 19, PAPER, 'right', 800);
  });
  ctx.strokeStyle = 'rgba(242,181,68,0.6)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x + 60, y + 348); ctx.lineTo(x + w - 60, y + 348); ctx.stroke();
  text(ctx, `DAY'S WORTH  ·  SCORE ${score(state)}`, W / 2, y + 378, 24, GOLD, 'center', 900);
  text(ctx, 'press R to fish another dusk', W / 2, y + h - 24, 15, 'rgba(247,236,210,0.65)', 'center', 700);
}

export function draw(ctx, state, view) {
  ctx.clearRect(0, 0, W, H);
  drawScene(ctx, state, view);
  const tip = drawDockAndAngler(ctx, state, view);
  drawAim(ctx, state, view, tip);
  drawLineAndBobber(ctx, state, view, tip);
  // particles
  for (const p of view.particles) {
    ctx.globalAlpha = clamp(1 - p.age / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawHud(ctx, state, view);
  drawFightMeter(ctx, state);
  drawCaughtCard(ctx, state, view);
  drawShop(ctx, state);
  drawTitle(ctx, state, view);
  drawDayEnd(ctx, state);
}
