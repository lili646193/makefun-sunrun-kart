[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/lili646193/makefun-sunrun-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/lili646193/makefun-sunrun-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

# Sunrun Kart Grand Prix

A static, zero-network 2D kart racer built for the [make.fun](https://make.fun) `best-kart-racer-game-20261222-1600` competition. Drift the coast to charge your boost: 3 circuits, 9 rivals with 3 AI roles, 18 visible item tile rows, 3 laps.

## Features

- **Three hand-built circuits** — warm sunset `CINDER COAST` (`DUNE CUT`), teal lantern-lagoon `TIDAL GARDENS` (`CAUSEWAY`), and violet highland `AURORA RIDGE` (`PRISM CUT`).
- **10 karts, 3 rival tiers, 3 AI roles** — `ACE`, `PRO` and `ROOKIE` drivers with distinct paint schemes, racing lines and cornering skill; `CHS` chasers push to catch up and hunt boost tiles, `BLK` blockers slide across to defend the inside line and drop traps, `ITM` tacticians time their items and hold shields.
- **3-stage drift charge** — hold `SHIFT` while steering to build `MINI` → `SUPER` → `ULTRA`, with a visible charge gauge, sparks, floater callouts and a boost surge on release.
- **Visible item tiles & boost pads** — 18 labelled road tile rows grant the exact item drawn on them: `TURBO` (boost), `SHIELD` (block), `SLOW TRAP` (slowdown slick) and `SPARK` (spinout shot). Each pickup fires a distinct chime, a colour-keyed particle burst, a floater and an item-slot flash.
- **Readable HUD** — lap, position, lap time, best lap, whole-track minimap with all 10 karts, drift gauge, item slot and a keybind strip.
- **Synthesized audio** — 5 core WebAudio sounds (engine, drift squeal, boost whoosh, pickup chime, spinout hit) plus lap and finish stingers.

## Controls

| Key | Action |
| --- | --- |
| `W` / `↑` | Accelerate |
| `S` / `↓` | Brake / reverse |
| `A` `D` / `←` `→` | Steer |
| `SHIFT` / `J` | Drift (hold, then release for boost) |
| `SPACE` | Use item |
| `ENTER` | Start / race again |
| `R` | Restart |
| `T` | Next circuit |
| `M` | Mute |
| `ESC` | Title |
| `Z` | Zoom |
| Mouse | Click to start, steer toward cursor; right-click uses item |

## Run locally

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Then serve `game/` with any static file server and open `index.html`. Use `?shot=title|race|drift|finish` for reproducible 1280×720 screenshots.
