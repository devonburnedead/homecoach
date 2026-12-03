// Offline and fast starts. CDN files (pose model, wasm, fonts) never change at a given URL: cache first.
// The app's own files: network first so updates land at once, cache when offline.
const C = "hc-v2"; // bump when cached app files must be refreshed
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(clients.claim()));
const put = (req, res) => { if (res.ok || res.type == "opaque") { const c = res.clone(); caches.open(C).then(x => x.put(req, c)) } return res };
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method != "GET") return; // the done ping to ntfy is a POST: never cached
  const cdn = new URL(r.url).origin != location.origin;
  e.respondWith(cdn ? caches.match(r).then(c => c || fetch(r).then(res => put(r, res)))
                    : fetch(r).then(res => put(r, res)).catch(() => caches.match(r)));
});
