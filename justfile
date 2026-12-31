# Standardized agent contract for HomeCoach
set shell := ["bash", "-euo", "pipefail", "-c"]

default:
    @just --list

# Fast sanity check on web assets and JS syntax
check:
    node tools/gen-ota-manifest.mjs
    node --check anim.js
    node --check sw.js
    jq empty manifest.json package.json capacitor.config.json ota-manifest.json

# Build static web bundle into www/
build:
    npm run web

# Assemble Capacitor Android debug APK -> ./homecoach.apk
apk:
    npm run apk

# Fast verification gate (no Android Gradle build)
test: check build

# Full pre-done verification
verify: check build
