import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT_FILES = [
  "index.html",
  "manifest.json",
  "sw.js",
  "icon-192.png",
  "icon-512.png",
  "anim.js",
];

const ASSET_DIRS = ["modules", "demo", "mascot", "vendor"];
const APK_URL = "https://github.com/devonburnedead/homecoach/releases/latest/download/homecoach.apk";

function walkFiles(baseDir, relDir, out) {
  const fullDir = path.join(baseDir, relDir);
  if (!fs.existsSync(fullDir)) return;
  const entries = fs.readdirSync(fullDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const rel = path.posix.join(relDir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(baseDir, rel, out);
    } else if (entry.isFile()) {
      out.push(rel);
    }
  }
}

export function readGradleVersion(rootDir) {
  const gradlePath = path.join(rootDir, "android", "app", "build.gradle");
  let nativeVersionCode = 1;
  let versionName = "1.0";
  if (fs.existsSync(gradlePath)) {
    const src = fs.readFileSync(gradlePath, "utf8");
    const vc = src.match(/versionCode\s+(\d+)/);
    const vn = src.match(/versionName\s+["']([^"']+)["']/);
    if (vc) nativeVersionCode = Number(vc[1]);
    if (vn) versionName = vn[1];
  }
  return { nativeVersionCode, versionName };
}

export function buildOtaManifest(rootDir) {
  const relPaths = [];
  for (const f of ROOT_FILES) {
    if (fs.existsSync(path.join(rootDir, f))) relPaths.push(f);
  }
  for (const d of ASSET_DIRS) {
    walkFiles(rootDir, d, relPaths);
  }
  relPaths.sort((a, b) => a.localeCompare(b));

  const files = {};
  const digest = crypto.createHash("sha256");
  let totalBytes = 0;

  for (const rel of relPaths) {
    const buf = fs.readFileSync(path.join(rootDir, rel));
    const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    files[rel] = { sha256, size: buf.length };
    totalBytes += buf.length;
    digest.update(`${rel}:${sha256}\n`);
  }

  const { nativeVersionCode, versionName } = readGradleVersion(rootDir);
  const version = digest.digest("hex").slice(0, 16);

  return {
    schema: 1,
    version,
    nativeVersionCode,
    versionName,
    apkUrl: APK_URL,
    fileCount: relPaths.length,
    totalBytes,
    files,
  };
}

export function writeOtaManifest(rootDir) {
  const manifest = buildOtaManifest(rootDir);
  const outPath = path.join(rootDir, "ota-manifest.json");
  fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  return manifest;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const m = writeOtaManifest(rootDir);
  console.log(`ota-manifest.json: version=${m.version} native=${m.nativeVersionCode} (${m.versionName}) files=${m.fileCount} bytes=${m.totalBytes}`);
}
