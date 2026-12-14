// Deterministic screenshot scenes (?shot=start|hooked|caught|log&seed=N).
// Each scene seeds the same world a player would reach, then freezes it
// mid-action so the render shows the real game, not a mock-up.
import { SURFACE_Y, SPECIES } from './world.js';

function seedBasket(state) {
  const picks = [
    { species: SPECIES[1], kg: 1.1, value: 13 },
    { species: SPECIES[2], kg: 2.2, value: 27 },
    { species: SPECIES[0], kg: 0.4, value: 5 },
    { species: SPECIES[3], kg: 3.1, value: 61 },
  ];
  state.basket = picks;
  state.catches = 5;
  state.bestKg = 3.1;
  state.coins = 84;
  state.earned = 46;
  state.log = [
    '#1  Ember Minnow — 0.3 kg — 4 coins (common)',
    '#2  Lantern Perch — 1.1 kg — 13 coins (common)',
    'Sold the basket for 46 coins.',
    '#3  Dusk Trout — 2.2 kg — 27 coins (uncommon)',
    '#4  Ember Minnow — 0.4 kg — 5 coins (common)',
    '#5  Paper Koi — 3.1 kg — 61 coins (rare)',
  ];
}

export function applyShot(name, state, view, _helpers) {
  view.showTitle = false;
  view.t = 12.4;
  if (name === 'start') {
    // Title over the dusk lake, rod charged mid-aim.
    view.showTitle = true;
    state.phase = 'aim';
    state.angle = 0.66;
    state.power = 0.62;
    state.charging = true;
    state.timeLeft = 168;
    state.catches = 0;
    state.message = '';
    state.messageT = 0;
  } else if (name === 'hooked') {
    // A Paper Koi on the line, tension in the green, splashing at surface.
    seedBasket(state);
    state.timeLeft = 96;
    state.phase = 'fight';
    state.bobber = { x: 880, y: SURFACE_Y, vx: 0, vy: 0 };
    state.hooked = { species: SPECIES[3], kg: 2.8, value: 55 };
    state.fight = {
      tension: 0.52, progress: 0.58, strain: 0, slack: 0,
      surge: 1, surgeT: 1, fight: SPECIES[3].fight,
      zoneLo: 0.35, zoneHi: 0.65, rng: state.rng,
    };
    view.fightFish = { x: 640, y: SURFACE_Y + 52, dir: -1 };
    view.splash = [
      { x: 590, y: SURFACE_Y - 14, r: 4 }, { x: 622, y: SURFACE_Y - 26, r: 3 },
      { x: 668, y: SURFACE_Y - 18, r: 5 }, { x: 700, y: SURFACE_Y - 8, r: 3 },
      { x: 640, y: SURFACE_Y - 34, r: 2.5 }, { x: 606, y: SURFACE_Y - 4, r: 3 },
    ];
    view.ripples = [{ x: 640, age: 0.5, life: 1.4 }, { x: 880, age: 0.9, life: 1.4 }];
    state.message = 'Hooked a Paper Koi! Reel it in — gently!';
    state.messageT = 5;
  } else if (name === 'caught') {
    // The catch card: a Moon Catfish counted into the basket.
    seedBasket(state);
    state.timeLeft = 74;
    state.catches = 6;
    state.bestKg = 5.4;
    const cat = { species: SPECIES[4], kg: 5.4, value: 88 };
    state.basket = [...state.basket, cat];
    state.log = [...state.log, '#6  Moon Catfish — 5.4 kg — 88 coins (rare)'];
    state.phase = 'caught';
    state.caughtCard = cat;
    view.cardT = 1;
    state.message = '';
    state.messageT = 0;
  } else if (name === 'log') {
    // Day log + dock shop: what the day was worth so far.
    seedBasket(state);
    state.timeLeft = 58;
    state.phase = 'shop';
    state.message = '';
    state.messageT = 0;
  }
}
