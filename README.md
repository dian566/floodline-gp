# floodline-gp

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/dian566/floodline-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/dian566/floodline-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

FLOODLINE GP — a top-down racing game built for the [Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000) bounty on make.fun. Three laps round a coastal circuit the tide keeps flooding: lap 1 is dry, lap 2 drowns the south hairpin, lap 3 takes the chicane dip and the main straight too, so the racing line changes every lap. Beat CORAL, PIER and GULL to the line — first past the chequered flag wins.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open http://localhost:8080). No network, no installs — static files only.

- **Drive:** ↑ / W accelerate · ↓ / S brake and reverse · ← → steer · SPACE handbrake · P pause · R restart.
- **Race:** 3 laps, 4 cars, standing start under countdown lights. Lap counter, speed readout, position, race time and best lap are on the HUD; the progress bar at the bottom shows the whole field.
- **The tide:** blue flood water is slow and throws spray — brake early and pick a dry line, or plough through it and lose time. A banner shouts each time a new dip goes under.
- **Boost pads:** orange chevrons across the asphalt slingshot you forward for a short burst.
- **Off the track:** grass drags and a guard rail holds you near the circuit, so a missed corner costs time instead of the race.

Sound is synthesized live with WebAudio (engine note, splash, countdown beeps, finish fanfare) — no audio files.

## Layout

- `game/` — the playable game (static `index.html` + ES modules under `src/`, no libraries, no network requests)
- `screenshots/` — 4 real renders of the game: mid-race on lap 2, title screen, lap 3 in the flood, results
- `main.ts` — the make.fun entrypoint (Node 22, standard library only)
- `vendor/makefun-game.ts` — the kit library, copied unchanged
- `shots.json` — how each screenshot was taken (`?shot=…&seed=7`)

## Run it

```sh
node serve.ts
```

## License

MIT — see [LICENSE](LICENSE).

---

<sub>Entered on [make.fun](https://make.fun/?ref=dh620psp&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
