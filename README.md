# best-racing-game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/leekun-poko/best-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/leekun-poko/best-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Emberfall Volcano GP** — an original top-down racing game on one screen: six cars, three laps of a hand-shaped circuit around a live volcano. The whole track fits in a single view — a long start straight under the grandstand, a fast banked sweep up the right side (Lava Bend and the Ember Climb), a tight Crater Hairpin at the top that pays back early braking, and a falling Smoke Chicane on the way home. The infield is a glowing lava lake ringed with rock, with lava cracks running out toward the corners.

Every car is its own shape and colour — rear wing, tail fin or pointed nose — so the field reads apart at a glance. The physics split velocity into forward and sideways parts, so grip, handbrake drifts (with tyre smoke and lasting skid marks), dirt slowdowns off the asphalt, brake-light flares and car-to-car contact all come from the same model. The five AI drivers brake for the track's own curvature-based speed limits, swing to the inside of the next corner, lift and change lane in traffic, and run a gentle rubber band, which keeps the racing close for all three laps. The HUD carries a live race tower with gaps, a lap counter, a race clock, last/best lap times, a corner-name callout and a big speedometer with DRIFT and BRAKE indicators. Sound is synthesized live with Web Audio — engine, skids, start beeps and jingles — with no files and no network: the game plays fully offline.

Controls — Arrows or WASD to drive, Space (or Shift) to handbrake-drift, P to pause, Enter to start and to race again. Touch halves steer on mobile-sized windows.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
# hand it in / build the dossier:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=qp6hze5p&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
