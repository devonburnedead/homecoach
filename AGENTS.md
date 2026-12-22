# HomeCoach (`~/Work/homecoach`)

Capacitor Android APK for Devon's parents' home workouts.

## Commands
- `npm run web` — sync static web assets into `www/`.
- `npm run apk` — build web bundle, run `npx cap sync android`, assemble debug APK, and copy to `./homecoach.apk`.

## Product constraints
- Reminders must be native in-app Android notifications/reminders — never `ntfy` or external push apps.
- Never put tokens or logins on Devon's phone.
- No hand-drawn SVG mascots/icons (use real or generated assets).
