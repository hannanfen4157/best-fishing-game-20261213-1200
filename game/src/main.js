// Lantern Tide — game loop, input, and state machine.
import { makeRng, clamp, range } from './rng.js';
import {
  W, H, SURFACE_Y, FLOOR_Y, RODS, LURES, newDay, rollSpecies,
  castVelocity, stepBobber, biteDelay, stepFight, basketValue,
} from './world.js';
import { draw } from './render.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot');

let rng = makeRng(seed);
let state = newDay(rng);

function makeView(r) {
  const stars = Array.from({ length: 90 }, () => ({
    x: r() * W, y: r() * 210, r: 1 + r() * 2, p: r() * 6.28,
  }));
  const hillsFar = [];
  for (let x = 0; x <= W; x += 80) hillsFar.push([x, 238 + Math.sin(x * 0.004 + 2) * 42 + r() * 14]);
  const hillsNear = [];
  for (let x = 0; x <= W; x += 64) hillsNear.push([x, 282 + Math.sin(x * 0.006) * 26 + r() * 10]);
  const pines = Array.from({ length: 46 }, () => {
    const x = 360 + r() * 900;
    return { x, y: 292 + Math.sin(x * 0.006) * 24, s: 0.7 + r() * 0.9 };
  });
  const bed = [];
  for (let x = 0; x <= W; x += 80) bed.push([x, FLOOR_Y + Math.sin(x * 0.008 + 1) * 12]);
  const stones = Array.from({ length: 26 }, () => ({
    x: r() * W, y: FLOOR_Y + 8 + r() * 22, rx: 10 + r() * 30, ry: 5 + r() * 8,
    c: r() < 0.5 ? '#1a4a68' : '#27597a',
  }));
  const weeds = Array.from({ length: 30 }, () => ({
    x: 60 + r() * (W - 120), y: FLOOR_Y + 16, h: 40 + r() * 90, p: r() * 6.28,
  }));
  const fish = Array.from({ length: 9 }, (_, i) => ({
    x: 420 + r() * 780, y: SURFACE_Y + 60 + r() * 280,
    len: 44 + r() * 70, dir: r() < 0.5 ? 1 : -1,
    speed: 14 + r() * 30, p: r() * 6.28, depth: 0.2 + (i % 5) * 0.17,
  }));
  return {
    t: 0, stars, hillsFar, hillsNear, pines, bed, stones, weeds, fish,
    ripples: [], particles: [], splash: [],
    fightFish: { x: 800, y: SURFACE_Y + 90, dir: -1 },
    showTitle: !shot, cardT: 0, rodTipNow: { x: 318, y: 196 },
    mouse: { x: 820, y: 180 }, held: false, reelTickT: 0, strainT: 0,
  };
}
let view = makeView(makeRng(seed * 31 + 5));

function say(msg, secs = 3.2) { state.message = msg; state.messageT = secs; }

function burst(x, y, color, n = 16, spread = 150) {
  for (let i = 0; i < n; i++) {
    view.particles.push({
      x, y, vx: (rng() - 0.5) * spread, vy: -rng() * spread * 0.9,
      r: 2 + rng() * 3.5, age: 0, life: 0.5 + rng() * 0.5, color,
    });
  }
}

function startCast() {
  const rod = RODS[state.rodTier];
  const v = castVelocity(state.angle, state.power, rod.power);
  state.bobber = { x: view.rodTipNow.x, y: view.rodTipNow.y, vx: v.vx, vy: v.vy };
  state.phase = 'flying';
  state.charging = false;
  sfx.cast();
}

function landBobber() {
  const b = state.bobber;
  b.x = clamp(b.x, 360, W - 40);
  state.castDepth01 = clamp((b.x - 360) / (W - 400), 0, 1);
  state.phase = 'waiting';
  state.biteAt = view.t + biteDelay(rng, LURES[state.lureTier].luck);
  view.ripples.push({ x: b.x, age: 0, life: 1.4 });
  burst(b.x, SURFACE_Y, '#dff3fa', 14, 120);
  sfx.splash();
  const zone = state.castDepth01 > 0.72 ? 'Deep water — big things live there.'
    : state.castDepth01 > 0.4 ? 'A promising cast. Watch the bobber…'
    : 'Shallow cast. Small fish, quick bites.';
  say(zone, 2.6);
}

function hookFish() {
  const lure = LURES[state.lureTier];
  state.hooked = rollSpecies(rng, lure.luck, state.castDepth01);
  state.fight = {
    tension: 0.42, progress: 0.06, strain: 0, slack: 0,
    surge: 0, surgeT: 0.8, fight: state.hooked.species.fight, rng,
    zoneLo: 0.3, zoneHi: 0.7,
  };
  view.fightFish = { x: state.bobber.x, y: SURFACE_Y + 70, dir: -1 };
  state.phase = 'fight';
  burst(state.bobber.x, SURFACE_Y, '#ffe9b0', 20, 190);
  sfx.hook(); sfx.splash(true);
  say(`Hooked a ${state.hooked.species.name}! Reel it in — gently!`, 2.8);
}

function landFish() {
  const c = state.hooked;
  state.basket.push(c);
  state.catches += 1;
  state.bestKg = Math.max(state.bestKg, c.kg);
  state.log.push(`#${state.catches}  ${c.species.name} — ${c.kg.toFixed(1)} kg — ${c.value} coins (${c.species.rarity})`);
  state.caughtCard = c;
  state.hooked = null; state.fight = null; state.bobber = null;
  state.phase = 'caught';
  view.cardT = 0;
  burst(330, SURFACE_Y - 60, '#f2b544', 26, 220);
  sfx.caught(c.species.rarity === 'rare' || c.species.rarity === 'legendary');
}

function loseFish(why) {
  state.hooked = null; state.fight = null; state.bobber = null;
  state.phase = 'aim'; state.power = 0;
  say(why, 3);
  sfx.snap();
}

function sellBasket() {
  const v = basketValue(state);
  if (!v) { say('Basket is empty — catch something first.'); sfx.deny(); return; }
  state.coins += v; state.earned += v; state.basket = [];
  state.log.push(`Sold the basket for ${v} coins.`);
  say(`Sold for ${v} coins. The dock keeper nods approvingly.`);
  sfx.coin();
}

function buy(kind) {
  const table = kind === 'rod' ? RODS : LURES;
  const tierKey = kind === 'rod' ? 'rodTier' : 'lureTier';
  if (state[tierKey] >= 2) { say('Already the best on the dock.'); sfx.deny(); return; }
  const next = table[state[tierKey] + 1];
  if (state.coins < next.price) { say(`Need ${next.price} coins for the ${next.name}.`); sfx.deny(); return; }
  state.coins -= next.price;
  state[tierKey] += 1;
  state.log.push(`Bought the ${next.name} for ${next.price} coins.`);
  say(`${next.name} equipped!`);
  sfx.buy();
}

function press() {
  ensureAudio();
  if (view.showTitle) { view.showTitle = false; return; }
  if (state.phase === 'aim') { state.charging = true; state.power = 0; }
  else if (state.phase === 'bite') hookFish();
  else if (state.phase === 'waiting') say('Too soon — wait for the bobber to dive!', 1.6);
  else if (state.phase === 'caught') { state.phase = 'aim'; state.caughtCard = null; state.power = 0; }
}

function release() {
  if (state.phase === 'aim' && state.charging) {
    if (state.power < 0.06) { state.charging = false; state.power = 0; return; }
    startCast();
  }
}

function update(dt) {
  view.t += dt;
  if (state.messageT > 0) state.messageT -= dt;
  view.cardT += dt;

  // ambient fish drift
  for (const f of view.fish) {
    f.x += f.dir * f.speed * dt;
    f.y += Math.sin(view.t * 1.7 + f.p) * 6 * dt;
    if (f.x > W - 60) f.dir = -1;
    if (f.x < 380) f.dir = 1;
    // curious fish drift toward a waiting bobber
    if (state.phase === 'waiting' && state.bobber && Math.abs(f.x - state.bobber.x) < 260) {
      f.dir = f.x < state.bobber.x ? 1 : -1;
      f.x += f.dir * 22 * dt;
    }
  }
  for (const r of view.ripples) r.age += dt;
  view.ripples = view.ripples.filter((r) => r.age < r.life);
  for (const p of view.particles) {
    p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
  }
  view.particles = view.particles.filter((p) => p.age < p.life);
  if (state.phase === 'waiting' && state.bobber && rng() < dt * 0.7) {
    view.ripples.push({ x: state.bobber.x + (rng() - 0.5) * 30, age: 0, life: 1.1 });
    sfx.plip();
  }

  if (view.showTitle || state.phase === 'shop' || state.phase === 'dayend') return;

  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.phase = 'dayend';
    sfx.dayEnd();
    return;
  }

  if (state.phase === 'aim') {
    const dx = view.mouse.x - 318, dy = 196 - view.mouse.y;
    if (dx > 30) state.angle = clamp(Math.atan2(Math.max(dy, -40), dx), 0.18, 1.15);
    if (state.charging) state.power = clamp(state.power + dt * 0.85, 0, 1);
  } else if (state.phase === 'flying') {
    if (stepBobber(state.bobber, dt) === 'splash') landBobber();
  } else if (state.phase === 'waiting') {
    if (view.t >= state.biteAt) {
      state.phase = 'bite';
      state.biteWindow = 0.85;
      view.ripples.push({ x: state.bobber.x, age: 0, life: 0.9 });
      sfx.bite();
      say('BITE! Click now!', 1);
    }
  } else if (state.phase === 'bite') {
    state.biteWindow -= dt;
    if (state.biteWindow <= 0) {
      state.bobber = null; state.phase = 'aim'; state.power = 0;
      say('It stole the bait and vanished…', 2.6);
      sfx.splash();
    }
  } else if (state.phase === 'fight') {
    const rod = RODS[state.rodTier];
    const res = stepFight(state.fight, dt, view.held, rod);
    state.fight.zoneLo = res.zoneLo; state.fight.zoneHi = res.zoneHi;
    // fish position: nearer + higher as progress grows, thrashing sideways
    const ff = view.fightFish;
    const targetX = 372 + (1 - state.fight.progress) * (state.bobber.x - 372);
    ff.x += (targetX - ff.x) * Math.min(1, dt * 2.4) + Math.sin(view.t * 9) * 26 * dt;
    ff.y = SURFACE_Y + 46 + (1 - state.fight.progress) * 120 + Math.sin(view.t * 7) * 12;
    ff.dir = Math.sin(view.t * 2.6) > 0 ? 1 : -1;
    view.splash = [];
    if (ff.y < SURFACE_Y + 80) {
      for (let i = 0; i < 7; i++) {
        view.splash.push({
          x: ff.x + (rng() - 0.5) * 90, y: SURFACE_Y - rng() * 26, r: 2 + rng() * 4,
        });
      }
    }
    if (view.held) {
      view.reelTickT -= dt;
      if (view.reelTickT <= 0) { sfx.reelTick(); view.reelTickT = 0.09; }
    }
    if (state.fight.tension > 0.88) {
      view.strainT -= dt;
      if (view.strainT <= 0) { sfx.strain(); view.strainT = 0.3; }
    }
    if (res.state === 'landed') landFish();
    else if (res.state === 'snapped') loseFish('SNAP! Too much tension — the line broke.');
    else if (res.state === 'escaped') loseFish('Slack line… it shook the hook free.');
  }
}

// ---- input ----
function toGame(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (W / rect.width),
    y: (e.clientY - rect.top) * (H / rect.height),
  };
}
canvas.addEventListener('mousemove', (e) => { view.mouse = toGame(e); });
canvas.addEventListener('mousedown', (e) => { view.mouse = toGame(e); view.held = true; press(); });
window.addEventListener('mouseup', () => { view.held = false; release(); });
canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  view.mouse = toGame(e.touches[0]); view.held = true; press();
}, { passive: false });
canvas.addEventListener('touchend', (e) => { e.preventDefault(); view.held = false; release(); }, { passive: false });

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') { e.preventDefault(); view.held = true; press(); }
  else if (k === 'arrowup' || k === 'w') state.angle = clamp(state.angle + 0.05, 0.18, 1.15);
  else if (k === 'arrowdown' || k === 's') {
    if (state.phase === 'shop') sellBasket();
    else state.angle = clamp(state.angle - 0.05, 0.18, 1.15);
  }
  else if (k === 'l' || k === 'tab') {
    e.preventDefault();
    if (state.phase === 'shop') state.phase = 'aim';
    else if (['aim', 'caught'].includes(state.phase)) { state.phase = 'shop'; ensureAudio(); }
  }
  else if (k === 'escape' && state.phase === 'shop') state.phase = 'aim';
  else if (k === '1' && state.phase === 'shop') buy('rod');
  else if (k === '2' && state.phase === 'shop') buy('lure');
  else if (k === 'm') { ensureAudio(); say(toggleMute() ? 'Sound off.' : 'Sound on.', 1.4); }
  else if (k === 'r' && state.phase === 'dayend') {
    rng = makeRng((seed + Math.floor(view.t)) >>> 0);
    state = newDay(rng);
    view.showTitle = false;
  }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') { view.held = false; release(); }
});

// ---- boot: optional deterministic screenshot scene, then the loop ----
if (shot) applyShot(shot, state, view, { hookFish, landFish, sellBasket, range });
draw(ctx, state, view);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else view.t += dt; // gentle idle motion behind a frozen shot scene
  draw(ctx, state, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
