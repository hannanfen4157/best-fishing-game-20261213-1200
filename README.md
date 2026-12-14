# best-fishing-game-20261213-1200

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/hannanfen4157/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/hannanfen4157/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Lantern Tide 🏮🎣

One dusk, one dock, every fish counts. A complete fishing game that runs
offline in a desktop browser from its own static files — no network, no
build step, no external assets. All art is hand-drawn canvas vector work
and every sound is synthesized with WebAudio.

## How to play

Open `game/index.html` through any static server (or run
`node serve.ts --port 8123` and visit `http://localhost:8123/game/`).

- **Aim** with the mouse (or ↑/↓). **Hold** mouse / SPACE to charge the
  cast, **release** to throw. Deeper casts reach rarer, heavier fish.
- Watch the bobber. When it dives and **!** appears, **click fast** to
  set the hook — hesitate and the bait is stolen.
- **Hold** to reel, release to ease off. Keep the tension needle inside
  the green zone: too much and the line snaps, too slack and the fish
  shakes free. Surges make strong fish a real fight.
- Every catch is counted into your basket with species, weight and coin
  value. Press **L** for the **day log & dock shop**: sell the basket,
  buy a better rod (longer casts, wider green zone) or lure (faster
  bites, rarer fish).
- You have **three minutes of dusk**. As the sun sinks and the lantern
  takes over, nightfall ends the day with a full tally of what it was
  worth. Press **R** to fish another dusk, **M** to mute.

Six original species swim the lake, from the common Ember Minnow to the
legendary Old Lantern Sturgeon.

## Layout

- `game/` — the playable game (`index.html` + `src/` ES modules:
  `rng`, `world`, `render`, `audio`, `shots`, `main`)
- `main.ts` — builds the submission output (`game/`, `screenshots/`,
  `dossier.json`) deterministically
- `serve.ts` — tiny static server for local play-testing
- `screenshots/` — real renders of the game (`?shot=` scenes, seeded)
- `vendor/makefun-game.ts` — vendored make.fun dossier helper, unchanged

## License

MIT — see `LICENSE`.
