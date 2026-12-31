import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildOtaManifest, writeOtaManifest } from "./gen-ota-manifest.mjs";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("OTA manifest generator covers all web, module, demo, mascot and vendor assets deterministically", () => {
  const m1 = buildOtaManifest(rootDir);
  const m2 = buildOtaManifest(rootDir);
  assert.equal(m1.schema, 1);
  assert.equal(m1.version, m2.version);
  assert.match(m1.version, /^[a-f0-9]{16}$/);
  assert.ok(m1.nativeVersionCode >= 9);
  assert.ok(m1.fileCount >= 80, `expected >=80 files, got ${m1.fileCount}`);
  assert.ok(m1.files["index.html"]?.sha256?.length === 64);
  assert.ok(m1.files["anim.js"]?.sha256?.length === 64);
  assert.ok(m1.files["modules/reminders.js"]?.sha256?.length === 64);
  assert.ok(m1.files["demo/chairmarch.mp4"]?.sha256?.length === 64);
  assert.ok(m1.files["vendor/pose_landmarker_lite.task"]?.sha256?.length === 64);

  // Every path must pass strict relative path safety (no traversal)
  for (const rel of Object.keys(m1.files)) {
    assert.ok(!rel.startsWith("/") && !rel.includes("..") && !rel.includes("\\"), `unsafe path: ${rel}`);
  }

  // Persisted ota-manifest.json matches current working tree
  const written = writeOtaManifest(rootDir);
  const onDisk = JSON.parse(fs.readFileSync(path.join(rootDir, "ota-manifest.json"), "utf8"));
  assert.equal(onDisk.version, written.version);
  assert.equal(onDisk.fileCount, written.fileCount);
});

test("Native Android OtaUpdater, MainActivity, CoachPlugin and index.html wire zero-brick OTA auto-updates", () => {
  const otaJava = fs.readFileSync(path.join(rootDir, "android/app/src/main/java/com/devon/homecoach/OtaUpdater.java"), "utf8");
  const mainJava = fs.readFileSync(path.join(rootDir, "android/app/src/main/java/com/devon/homecoach/MainActivity.java"), "utf8");
  const pluginJava = fs.readFileSync(path.join(rootDir, "android/app/src/main/java/com/devon/homecoach/CoachPlugin.java"), "utf8");
  const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");

  // MainActivity runs verifyBootHealth BEFORE super.onCreate (before Capacitor Bridge loads serverBasePath)
  assert.ok(mainJava.indexOf("OtaUpdater.verifyBootHealth(this)") < mainJava.indexOf("super.onCreate(savedInstanceState)"));
  assert.ok(mainJava.includes("OtaUpdater.checkAndApply(this, getBridge(), true)"));
  assert.ok(mainJava.includes("OtaUpdater.checkAndApply(this, getBridge(), false)"));

  // OtaUpdater enforces SHA-256 verification, path safety, incremental asset reuse, and 2-attempt rollback
  assert.ok(otaJava.includes("SHA-256"));
  assert.ok(otaJava.includes("isSafeRelativePath"));
  assert.ok(otaJava.includes("copyAssetIfHashMatches"));
  assert.ok(otaJava.includes("attempts >= 2"));
  assert.ok(otaJava.includes("setServerBasePath"));
  assert.ok(otaJava.includes("https://devonburnedead.github.io/homecoach/"));

  // CoachPlugin exposes otaReady, checkOta, applyPendingOta, openApkUpdate
  for (const fn of ["otaReady", "checkOta", "applyPendingOta", "openApkUpdate"]) {
    assert.ok(pluginJava.includes(`public void ${fn}(`), `CoachPlugin missing ${fn}`);
  }

  // index.html signals otaReady on boot and guards active workouts
  assert.ok(html.includes("CO.otaReady()"));
  assert.ok(html.includes("window.__hcInWorkout=true"));
  assert.ok(html.includes("window.__hcInWorkout=false"));
  assert.ok(html.includes("CO.applyPendingOta()"));
});
