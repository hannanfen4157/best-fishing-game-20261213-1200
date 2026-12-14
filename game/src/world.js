// Lantern Tide — world model: species table, shop stock, and the pure
// simulation helpers (cast ballistics, bite timing, tension fight).
// No DOM here, so node can unit-test every rule headlessly.
import { clamp, range, weighted } from './rng.js';

export const W = 1280;
export const H = 720;
export const SURFACE_Y = 318;      // waterline
export const FLOOR_Y = 688;        // lake bed
export const DOCK_X = 238;         // angler stands here
export const ROD_TIP = { x: 318, y: 196 };
export const DAY_SECONDS = 180;

export const SPECIES = [
  { id: 'minnow',  name: 'Ember Minnow',   rarity: 'common',    weight: 34, kg: [0.1, 0.5],  coins: 4,   fight: 0.35, depth: [0.15, 0.4],  hue: '#f2a65a', belly: '#f7d9a8', len: 34 },
  { id: 'perch',   name: 'Lantern Perch',  rarity: 'common',    weight: 26, kg: [0.4, 1.4],  coins: 11,  fight: 0.55, depth: [0.3, 0.6],   hue: '#e8b64c', belly: '#f6e3ae', len: 52 },
  { id: 'trout',   name: 'Dusk Trout',     rarity: 'uncommon',  weight: 18, kg: [0.8, 2.6],  coins: 24,  fight: 0.8,  depth: [0.45, 0.75], hue: '#7fb3c8', belly: '#dceef2', len: 68 },
  { id: 'koi',     name: 'Paper Koi',      rarity: 'rare',      weight: 10, kg: [1.2, 3.8],  coins: 55,  fight: 0.95, depth: [0.35, 0.65], hue: '#f3ede0', belly: '#e2574c', len: 76 },
  { id: 'catfish', name: 'Moon Catfish',   rarity: 'rare',      weight: 8,  kg: [2.5, 7.5],  coins: 80,  fight: 1.25, depth: [0.7, 0.95],  hue: '#5d6f8e', belly: '#aebdd4', len: 96 },
  { id: 'sturgeon',name: 'Old Lantern Sturgeon', rarity: 'legendary', weight: 4, kg: [6, 14], coins: 220, fight: 1.6, depth: [0.8, 0.98], hue: '#8e7cc3', belly: '#d9cff2', len: 132 },
];

export const RODS = [
  { name: 'Bamboo Rod',    price: 0,   power: 1.0,  reel: 1.0,  zone: 0.30 },
  { name: 'Cedar Rod',     price: 60,  power: 1.18, reel: 1.2,  zone: 0.36 },
  { name: 'Lantern Rod',   price: 160, power: 1.38, reel: 1.45, zone: 0.44 },
];
export const LURES = [
  { name: 'Bread Crumb',   price: 0,   luck: 1.0 },
  { name: 'Glow Grub',     price: 45,  luck: 1.7 },
  { name: 'Moon Moth',     price: 120, luck: 2.6 },
];

export function rollSpecies(rng, lureLuck, castDepth01) {
  // Deeper casts and better lures tilt the table toward rarer fish.
  const pairs = SPECIES.map((s) => {
    const rareBoost = s.rarity === 'common' ? 1 : Math.pow(lureLuck, s.rarity === 'legendary' ? 1.6 : 1.1);
    const depthFit = 1 - Math.min(0.75, Math.abs(castDepth01 - (s.depth[0] + s.depth[1]) / 2) * 1.4);
    return [s, s.weight * rareBoost * depthFit];
  });
  const species = weighted(rng, pairs);
  const kg = range(rng, species.kg[0], species.kg[1]);
  const value = Math.max(1, Math.round(species.coins * (0.6 + kg / species.kg[1])));
  return { species, kg: Math.round(kg * 10) / 10, value };
}

// Ballistic cast: angle in radians above horizontal, power 0..1.
export function castVelocity(angle, power, rodPower) {
  const speed = (370 + power * 540) * rodPower;
  return { vx: Math.cos(angle) * speed, vy: -Math.sin(angle) * speed };
}

export function stepBobber(b, dt) {
  b.vy += 900 * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.y >= SURFACE_Y && b.vy > 0) {
    b.y = SURFACE_Y;
    return 'splash';
  }
  return null;
}

// Seconds until a bite once the bobber settles; better lures bite sooner.
export function biteDelay(rng, lureLuck) {
  return range(rng, 1.6, 5.2) / Math.sqrt(lureLuck);
}

// The tension fight. tension 0..1; the green zone is [lo, hi].
// Holding reel raises tension and gains line; the fish surges in pulses.
// Returns {tension, progress, state} advanced by dt.
export function stepFight(f, dt, reeling, rod) {
  const zoneLo = 0.5 - rod.zone / 2;
  const zoneHi = 0.5 + rod.zone / 2;
  f.surgeT -= dt;
  if (f.surgeT <= 0) { f.surge = f.rng() < 0.45 ? 1 : 0; f.surgeT = range(f.rng, 0.7, 1.6); }
  const fishPull = f.fight * (f.surge ? 0.55 : 0.16);
  if (reeling) f.tension += (0.62 * rod.reel) * dt;
  else f.tension -= 0.85 * dt;
  f.tension += fishPull * dt * (reeling ? 0.55 : 0.25);
  f.tension = clamp(f.tension, 0, 1.05);

  const inZone = f.tension >= zoneLo && f.tension <= zoneHi;
  if (inZone) f.progress += (reeling ? 0.085 : 0.035) * rod.reel * dt * 2.2;
  else if (f.tension < zoneLo) f.progress -= 0.05 * dt;
  f.progress = clamp(f.progress, 0, 1);

  if (f.tension >= 1) f.strain += dt; else f.strain = Math.max(0, f.strain - dt * 2);
  if (f.tension <= 0.02) f.slack += dt; else f.slack = Math.max(0, f.slack - dt * 2);

  let state = 'fighting';
  if (f.progress >= 1) state = 'landed';
  else if (f.strain > 0.55) state = 'snapped';
  else if (f.slack > 1.6) state = 'escaped';
  return { tension: f.tension, progress: f.progress, inZone, state, zoneLo, zoneHi };
}

export function newDay(rng) {
  return {
    phase: 'aim',           // aim | flying | waiting | bite | fight | caught | shop | dayend
    timeLeft: DAY_SECONDS,
    coins: 25,
    rodTier: 0,
    lureTier: 0,
    basket: [],             // {species, kg, value}
    log: [],                // strings, newest last
    catches: 0,
    bestKg: 0,
    earned: 0,
    message: 'Aim with the mouse. Hold to charge, release to cast.',
    messageT: 6,
    angle: 0.62,
    power: 0,
    charging: false,
    bobber: null,
    biteAt: 0,
    biteWindow: 0,
    hooked: null,           // {species, kg, value}
    fight: null,
    caughtCard: null,
    castDepth01: 0.4,
    rng,
  };
}

export function basketValue(state) {
  return state.basket.reduce((sum, f) => sum + f.value, 0);
}

export function score(state) {
  return state.coins + basketValue(state) + state.catches * 15 + Math.round(state.bestKg * 10);
}
