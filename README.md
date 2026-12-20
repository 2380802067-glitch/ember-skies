# ember-skies

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/2380802067-glitch/ember-skies/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/2380802067-glitch/ember-skies/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Ember Skies — Ring Runner is a pseudo-3D canvas flight game over a golden-hour coast of patchwork fields, sea, towns and a snow-capped mountain wall. Fly three sorties — thread a ten-ring slalom for combo score, hook and drop cargo crates into lit target zones, and grease a graded runway landing — with a bank-to-turn flight model, stalls, wind gusts, fuel and hull, a full HUD (altitude, airspeed, heading tape, artificial horizon, minimap, objective arrow), chase and cockpit cameras, mouse steering, and synthesised engine audio. No dependencies, no network: plain ES modules painted on one canvas.

## Run it

```sh
node -e "require('node:http').createServer((q,s)=>{const fs=require('node:fs'),p='game'+(q.url==='/'?'/index.html':q.url);fs.existsSync(p)?s.end(fs.readFileSync(p)):(s.statusCode=404,s.end())}).listen(8080)" # then open http://localhost:8080 — or simply open game/index.html
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=brisk-falcon-72-7161&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
