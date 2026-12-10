// Offline and fast starts. CDN files (fonts) never change at a given URL: cache first.
// The app's own files: network first so updates land at once, cache when offline.
const C = "hc-v6"; // bump when cached app files must be refreshed
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => clients.claim())
));
const put = (req, res) => { if (res.ok || res.type == "opaque") { const c = res.clone(); caches.open(C).then(x => x.put(req, c)) } return res };
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method != "GET") return;
  const cdn = new URL(r.url).origin != location.origin;
  e.respondWith(cdn ? caches.match(r).then(c => c || fetch(r).then(res => put(r, res)))
                    : fetch(r).then(res => put(r, res)).catch(() => caches.match(r)));
});
