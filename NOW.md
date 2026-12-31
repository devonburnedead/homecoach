# HomeCoach — NOW

## Active
- Parents' Capacitor Android workout APK (`npm run web`, `ANDROID_HOME=/home/devon/Android/Sdk mise exec java@21 -- npm run apk` → `./homecoach.apk`).

## Waiting
- One-time install of `v2.1` APK on parents' phones (all future `main` pushes auto-update via OTA).

## Done
- 2026-12-31 (`v2.1`): Added offline-first incremental SHA-256 OTA auto-updater (`OtaUpdater.java`, `ota-manifest.json`, local `pre-commit` auto-manifest hook, auto-rollback on 2 failed boots, 1-tap APK banner for native updates, network-first `sw.js` `hc-v10`), `npm test` (33/33) + `v2.1` APK built, pushed, and released.
- 2026-12-31 (`v2.0`): 10-way upgrade — 30 exercises (+11 3D Sporty Granny demos), 13 routines, zero-skip lock, hourly/2-hourly Hindi+EN nags with 8 PM quiet hours, 9 `modules/`.
