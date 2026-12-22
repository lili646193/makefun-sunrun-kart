[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/lili646193/makefun-sunrun-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/lili646193/makefun-sunrun-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

# Sunrun Kart Grand Prix

A static, zero-network 2D kart racer built for the [make.fun](https://make.fun) `best-kart-racer-game-20261222-1600` competition. Drift the coast to charge your boost: 2 circuits, 9 rivals, 3 laps.

## Features

- **Two hand-built circuits** — warm sunset `CINDER COAST` with the `DUNE CUT` shortcut, and teal lantern-lagoon `TIDAL GARDENS` with the `CAUSEWAY` shortcut.
- **10 karts, 3 rival tiers** — `ACE`, `PRO` and `ROOKIE` drivers with distinct paint schemes, racing lines and cornering skill.
- **3-stage drift charge** — hold `SHIFT` while steering to build `MINI` → `SUPER` → `ULTRA`, with a visible charge gauge, sparks, floater callouts and a boost surge on release.
- **Items & boost pads** — `TURBO`, `SPARK`, `OIL` and `SHIELD` crates plus chevron boost pads.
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
