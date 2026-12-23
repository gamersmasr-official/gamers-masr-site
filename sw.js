/* Gamers Masr — service worker (offline + fast repeat visits) */
const VER = "gm8-2026-12-23-2500";
const SHELL = VER + "-shell";
const MEDIA = VER + "-media";

const PRECACHE = [
  "./",
  "index.html",
  "v5.css", "v5.js", "v7.css", "fonts.css", "v6.js",
  "manifest.webmanifest",
  "icon-192.png", "icon-512.png", "apple-touch-icon.png",
  "data/posts.json", "data/covers.json", "data/catalog.json", "data/mods.json", "data/posts_thumb.json"
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await Promise.all(PRECACHE.map(async (u) => {
      try {
        const r = await fetch(new Request(u, { cache: "reload" }));
        if (r && r.ok) await c.put(u, r.clone());
      } catch (_) { }
    }));
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== SHELL && k !== MEDIA).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

function isMedia(url) {
  return /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(url.pathname);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  // never intercept video/range requests
  if (req.headers.get("range") || /\.(mp4|webm|m4a|mp3)$/i.test(url.pathname)) return;

  // navigations → network first, offline falls back to cached shell
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const c = await caches.open(SHELL);
        c.put("index.html", fresh.clone());
        return fresh;
      } catch (_) {
        const c = await caches.open(SHELL);
        return (await c.match("index.html")) || (await c.match("./")) || new Response("أوفلاين", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }
    })());
    return;
  }

  // بيانات الموقع (data/*.json) → network first، ولو الشبكة وقعت أو اتأخرت يرجع للكاش
  if (url.origin === location.origin && url.pathname.indexOf("/data/") >= 0) {
    e.respondWith((async () => {
      const c = await caches.open(SHELL);
      try {
        const net = fetch(new Request(req.url, { cache: "no-store", credentials: "same-origin" }));
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 4000));
        const r = await Promise.race([net, timeout]);
        if (r && r.ok) {
          c.put(req, r.clone());
          return r;
        }
        throw new Error("bad response");
      } catch (_) {
        const hit = await c.match(req, { ignoreSearch: true });
        return hit || new Response("{}", { headers: { "Content-Type": "application/json; charset=utf-8" } });
      }
    })());
    return;
  }

  // ملفات js/css → network-first (علشان أي ديبلوي يبان من أول تحميل)
  if (url.origin === location.origin && /\.(js|css)$/i.test(url.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(SHELL);
      try {
        const net = fetch(new Request(req.url, { cache: "no-store", credentials: "same-origin" }));
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 4000));
        const r = await Promise.race([net, timeout]);
        if (r && r.ok) { c.put(req, r.clone()); return r; }
        throw new Error("bad response");
      } catch (_) {
        const hit = await c.match(req, { ignoreSearch: true });
        return hit || new Response("", { status: 504 });
      }
    })());
    return;
  }

  // same-origin assets → stale-while-revalidate
  if (url.origin === location.origin) {
    e.respondWith((async () => {
      const c = await caches.open(SHELL);
      const hit = await c.match(req, { ignoreSearch: true });
      const net = fetch(req).then((r) => {
        if (r && r.ok) c.put(req, r.clone());
        return r;
      }).catch(() => null);
      return hit || (await net) || new Response("", { status: 504 });
    })());
    return;
  }

  // remote images (covers) → cache-first, capped
  if (isMedia(url)) {
    e.respondWith((async () => {
      const c = await caches.open(MEDIA);
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const r = await fetch(req);
        if (r && (r.ok || r.type === "opaque")) {
          c.put(req, r.clone());
          const keys = await c.keys();
          if (keys.length > 220) {
            for (let i = 0; i < keys.length - 200; i++) c.delete(keys[i]);
          }
        }
        return r;
      } catch (_) {
        return new Response("", { status: 504 });
      }
    })());
  }
});
