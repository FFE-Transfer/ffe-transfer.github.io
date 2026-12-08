// Offline first. Everything the app needs is kept on the phone and opened from there, with or without signal.
// When there is signal, newer copies of the app pages are fetched in the background and used the next time the app is opened.
// The lists file (data.bin) is kept per lists version, so a new version is fetched once and an old copy is never mistaken for it.
const V = "ffe-transfer-list-data-capture-v1";
const SHELL = ["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png"];
const BIG = ["lib/unrar/unrar.min.js","lib/unrar/unrar.wasm","lib/xlsx.full.min.js","lib/pdf-lib.min.js","lib/jszip.min.js","lib/zxing.min.js","ocr/tesseract.min.js","ocr/worker.min.js","ocr/tesseract-core-simd-lstm.wasm.js","ocr/tesseract-core-lstm.wasm.js","ocr/eng-lang.bin",
  "fonts/barlow-latin-400-normal.woff2","fonts/barlow-latin-500-normal.woff2","fonts/barlow-latin-600-normal.woff2","fonts/barlow-condensed-latin-600-normal.woff2","fonts/barlow-condensed-latin-700-normal.woff2"];
self.addEventListener("install", e => e.waitUntil(caches.open(V).then(async c => {
  await c.addAll(SHELL.map(u => new Request(u, {cache:"reload"})));
  for (const u of BIG) if (!(await c.match(u))) { try { await c.add(u); } catch(x) {} }
}).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== V && k.startsWith(V.replace(/-v\d+$/,""))) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const scope = new URL(self.registration.scope).pathname;
  if (!u.pathname.startsWith(scope)) return;
  const rel = u.pathname.slice(scope.length);
  if (rel.startsWith("maps/")) return;
  if (u.searchParams.has("fresh")) return;   // the app checking for a newer copy of itself   // plan files are kept by the app itself
  const big = /^(ocr|lib|fonts|rec)\//.test(rel), lists = rel === "data.bin" || rel === "rec/labels.json";   // both kept per version (?v=...)
  e.respondWith((async () => {
    const c = await caches.open(V);
    if (lists) {   // exact version only (data.bin?v=...)
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request, {cache:"no-cache"});
      if (r.ok) { for (const k of await c.keys()) if (new URL(k.url).pathname === u.pathname) await c.delete(k); await c.put(e.request, r.clone()); }
      return r;
    }
    const hit = await c.match(e.request, {ignoreSearch:true});
    if (hit) {
      if (!big) e.waitUntil(fetch(e.request, {cache:"no-cache"}).then(r => { if (r.ok) return c.put(e.request, r); }).catch(() => {}));   // update in the background
      return hit;
    }
    const r = await fetch(e.request, {cache:"no-cache"});
    if (r.ok) c.put(e.request, r.clone());
    return r;
  })());
});
