const C = "hc-v10";

const PRECACHE = [
  "./",
  "index.html",
  "manifest.json",
  "icon-192.png",
  "icon-512.png",
  "anim.js",
  "modules/pose-signal.js",
  "modules/progression.js",
  "modules/coach-audio.js",
  "modules/session-flow.js",
  "modules/analytics.js",
  "modules/storage-safe.js",
  "modules/reminders.js",
  "modules/perf-guard.js",
  "modules/a11y-prefs.js",
  "demo/abduct.jpg",
  "demo/abduct.mp4",
  "demo/balance.jpg",
  "demo/balance.mp4",
  "demo/bend.jpg",
  "demo/bend.mp4",
  "demo/calf.jpg",
  "demo/calf.mp4",
  "demo/chairmarch.jpg",
  "demo/chairmarch.mp4",
  "demo/circles.jpg",
  "demo/circles.mp4",
  "demo/cross.jpg",
  "demo/cross.mp4",
  "demo/hamcurl.jpg",
  "demo/hamcurl.mp4",
  "demo/highreach.jpg",
  "demo/highreach.mp4",
  "demo/hinge.jpg",
  "demo/hinge.mp4",
  "demo/jacks.jpg",
  "demo/jacks.mp4",
  "demo/kickback.jpg",
  "demo/kickback.mp4",
  "demo/kneeext.jpg",
  "demo/kneeext.mp4",
  "demo/lateral.jpg",
  "demo/lateral.mp4",
  "demo/lunge.jpg",
  "demo/lunge.mp4",
  "demo/march.jpg",
  "demo/march.mp4",
  "demo/open.jpg",
  "demo/open.mp4",
  "demo/press.jpg",
  "demo/press.mp4",
  "demo/punch.jpg",
  "demo/punch.mp4",
  "demo/raise.jpg",
  "demo/raise.mp4",
  "demo/shrug.jpg",
  "demo/shrug.mp4",
  "demo/squat.jpg",
  "demo/squat.mp4",
  "demo/stand.jpg",
  "demo/step.jpg",
  "demo/step.mp4",
  "demo/sumo.jpg",
  "demo/sumo.mp4",
  "demo/tandem.jpg",
  "demo/tandem.mp4",
  "demo/thold.jpg",
  "demo/thold.mp4",
  "demo/twist.jpg",
  "demo/twist.mp4",
  "demo/uppercut.jpg",
  "demo/uppercut.mp4",
  "demo/wallangel.jpg",
  "demo/wallangel.mp4",
  "demo/widesqueeze.jpg",
  "demo/widesqueeze.mp4",
  "mascot/1.png",
  "mascot/2.png",
  "mascot/3.png",
  "mascot/4.png",
  "mascot/5.png",
  "vendor/pose_landmarker_lite.task",
  "vendor/vision_bundle.mjs",
  "vendor/wasm/vision_wasm_internal.js",
  "vendor/wasm/vision_wasm_internal.wasm",
  "vendor/wasm/vision_wasm_nosimd_internal.js",
  "vendor/wasm/vision_wasm_nosimd_internal.wasm"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(C).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== C).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) {
    e.respondWith(
      caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(C).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => new Response("", { status: 503 })))
    );
    return;
  }

  const p = url.pathname;
  const networkFirst = e.request.mode === "navigate"
    || p.endsWith("/")
    || p.endsWith("/index.html")
    || p.endsWith("/anim.js")
    || p.endsWith("/ota-manifest.json")
    || p.includes("/modules/");

  if (networkFirst) {
    e.respondWith(
      fetch(e.request).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(C).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match(e.request).then((hit) => hit || (e.request.mode === "navigate" ? caches.match("index.html") : new Response("", { status: 503 }))))
    );
    return;
  }

  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(C).then((c) => c.put(e.request, copy));
      }
      return res;
    }).catch(() => new Response("", { status: 503 })))
  );
});
