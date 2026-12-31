import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { still, play, stop } from "../anim.js";

const root = path.resolve(".");

function parsePrecache(swContent) {
  const block = swContent.match(/const PRECACHE = \[([\s\S]*?)\];/)[1];
  return Array.from(block.matchAll(/"([^"]+)"/g), m => m[1]);
}

test("sw.js cache version is hc-v10 and precaches 100% of modules, demo, mascot and vendor assets", () => {
  const swContent = fs.readFileSync(path.join(root, "sw.js"), "utf8");
  const ver = swContent.match(/const C = "([^"]+)";/)[1];
  assert.equal(ver, "hc-v10");

  const precache = parsePrecache(swContent);
  const precacheSet = new Set(precache);
  assert.ok(precacheSet.has("index.html"));
  assert.ok(precacheSet.has("anim.js"));

  for (const mod of fs.readdirSync(path.join(root, "modules")).filter(f => f.endsWith(".js"))) {
    assert.ok(precacheSet.has(`modules/${mod}`), `Missing module in PRECACHE: modules/${mod}`);
  }

  for (const file of precache) {
    if (file === "./") continue;
    assert.ok(fs.existsSync(path.join(root, file)), `PRECACHE file missing on disk: ${file}`);
  }

  const diskDemo = fs.readdirSync(path.join(root, "demo"));
  const diskMascot = fs.readdirSync(path.join(root, "mascot"));
  assert.ok(diskDemo.length >= 61, `Expected >=61 demo files (30 moves x2 + stand.jpg), got ${diskDemo.length}`);
  assert.equal(precache.filter(p => p.startsWith("demo/")).length, diskDemo.length);
  assert.equal(precache.filter(p => p.startsWith("mascot/")).length, diskMascot.length);
  assert.ok(precache.filter(p => p.startsWith("vendor/")).length >= 6);
});

test("anim.js still() returns lazy-loaded HTML string and play()/stop() fallback cleanly", () => {
  const html = still("march", "thumb");
  assert.equal(typeof html, "string");
  assert.match(html, /src="demo\/march\.jpg"/);
  assert.match(html, /loading="lazy"/);
  assert.match(html, /decoding="async"/);
  assert.match(html, /class="thumb"/);

  let createdVideo = null;
  const origDoc = globalThis.document;
  globalThis.document = {
    createElement: tag => {
      if (tag === "video") {
        createdVideo = {
          src: "", poster: "", preload: "", autoplay: false, loop: false, muted: false, playsInline: false,
          paused: false, pause() { this.paused = true; }, load() {}, removeAttribute() {}, play: () => Promise.resolve()
        };
        return createdVideo;
      }
      return {};
    }
  };

  try {
    const box = {
      innerHTML: "",
      child: null,
      appendChild(el) { this.child = el; },
      querySelector(sel) { return sel === "video" ? this.child : null; }
    };
    play(box, "march");
    assert.equal(createdVideo.src, "demo/march.mp4");
    assert.equal(createdVideo.poster, "demo/march.jpg");
    assert.equal(createdVideo.preload, "metadata");

    // Simulate error fallback to still image
    createdVideo.onerror();
    assert.match(box.innerHTML, /demo\/march\.jpg/);

    stop(box);
    assert.equal(createdVideo.paused, true);
    assert.equal(box.innerHTML, "");
  } finally {
    globalThis.document = origDoc;
  }
});
