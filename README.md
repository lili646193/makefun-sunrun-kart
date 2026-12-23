[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/lili646193/makefun-sunrun-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/lili646193/makefun-sunrun-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

# Sunrun Kart Grand Prix v3

A static, zero-network 2D kart racer for the [make.fun](https://make.fun) `best-kart-racer-game-20261222-1600` competition.
**Drift the coast to charge your boost · 3 circuits · 9 rivals · 3 laps.**

## Features

- **3 circuits** — sunset `CINDER COAST` (DUNE CUT), teal `TIDAL GARDENS` (CAUSEWAY), violet `AURORA RIDGE` (PRISM CUT). Each has a closed Catmull-Rom spline, arc-length projection, boost pads, deterministic scenery and a one-shot shortcut.
- **9 rivals · 3 tiers · 3 roles** — `ACE` / `PRO` / `ROOKIE` drivers with `CHS` (chases and hunts TURBO/SPARK tiles), `BLK` (blocks the inside line and drops SLOW TRAP slicks) and `ITM` (times items and holds shields). Player starts P7 on a 2×5 grid; 3-2-1-GO countdown and 1/60 fixed-step physics.
- **18 labelled item tile rows** — 6 visible tile patterns × 3 lanes (−17 / 0 / 17) give exactly what they show: `>> TURBO` (1.15s ×1.50 boost), `◇ SHIELD` (6.5s, blocks one hit), `▼ SLOW TRAP` (2.6s orange slick, no spinout), `⚡ SPARK` (homing bolt, spinout). Picked tiles respawn in 4.5s.
- **3-tier drift** — hold `SHIFT` while steering for `MINI` (0.38) → `SUPER` (0.90) → `ULTRA` (1.45), with charge ring, sparks, whistle pitch, floater callouts and a boost surge on release.
- **Readable HUD** — LAP / POS / TIME / BEST, whole-track minimap with all 10 karts, drift gauge, item slot with pickup flash, SLOWED / MUTED / ZOOM badges and a persistent keybind strip.
- **WebAudio synthesis** — speed-mapped engine sawtooth, tier-mapped drift triangle whistle, plus boost, pickup arpeggios, hits, shield break, lap, finish and countdown stingers.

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
| `1` `2` `3` | Select circuit on the poster |
| `Z` | Zoom |
| `M` | Mute |
| `ESC` | Title |
| Mouse | Click to start, hold left button to drive toward cursor; right-click uses item |

## Run locally

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node --experimental-strip-types main.ts
```

Serve `game/` with any static file server and open `index.html`. Use `?shot=title|race|drift|finish` for reproducible 1280×720 screenshots.
