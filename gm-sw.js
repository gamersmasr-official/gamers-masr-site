/* Gamers Masr — app.html shell worker (build 2026-12-23) */
/* FCM مدموج هنا: مفيش ملف service worker تاني على نفس الـscope */
try {
  importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
  importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
  firebase.initializeApp({
    apiKey: "AIzaSyAAXic-35km1xhfM8PUtvk__RwJIHfkB8M",
    authDomain: "gamers-masr-app.firebaseapp.com",
    projectId: "gamers-masr-app",
    messagingSenderId: "998355810935",
    appId: "1:998355810935:web:b78b86f011f5abdeeaa472"
  });
  firebase.messaging().onBackgroundMessage(function (payload) {
    var n = (payload && payload.notification) || {};
    var d = (payload && payload.data) || {};
    var title = n.title || d.title || "جيمرز مصر";
    var body = n.body || d.body || "";
    self.registration.showNotification(title, {
      body: body,
      icon: "icon-192.png",
      badge: "icon-192.png",
      dir: "rtl",
      lang: "ar",
      data: { url: d.url || "app.html" }
    });
  });
} catch (e) { }
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var u = (e.notification.data && e.notification.data.url) || "app.html";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (ws) {
    for (var i = 0; i < ws.length; i++) { if ("focus" in ws[i]) { ws[i].focus(); return; } }
    if (clients.openWindow) return clients.openWindow(u);
  }));
});
var V = "gmapp-2026-12-29-links";
var SHELL = ["app.html", "gm.css", "gm-pc.css", "v9.css", "gm-pc.js", "gm.js", "gm-live.js", "gm-chat.js", "gm-admin.js", "gm-cat-admin.js", "gm-mods-admin.js", "fonts.css", "icon-192.png", "manifest.webmanifest"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(V).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return fetch(new Request(u, { cache: "reload" })).then(function (r) {
        if (r && r.ok) return c.put(u, r.clone());
      }).catch(function () { });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== V; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);

  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(function () { return caches.match("app.html"); }));
    return;
  }
  if (url.origin === location.origin && /\/data\/.*\.json$/.test(url.pathname)) {
    e.respondWith(fetch(req).then(function (r) {
      var cp = r.clone();
      caches.open(V).then(function (c) { c.put(req, cp); });
      return r;
    }).catch(function () { return caches.match(req); }));
    return;
  }
  if (url.origin === location.origin && /\.(js|css)$/i.test(url.pathname)) {
    e.respondWith(fetch(new Request(req.url, { cache: "no-store" })).then(function (r) {
      var cp = r.clone();
      caches.open(V).then(function (c) { c.put(req, cp); });
      return r;
    }).catch(function () { return caches.match(req, { ignoreSearch: true }); }));
    return;
  }
  if (url.origin === location.origin) {
    e.respondWith(caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (r) {
        var cp = r.clone();
        caches.open(V).then(function (c) { c.put(req, cp); });
        return r;
      }).catch(function () { return hit; });
      return hit || net;
    }));
    return;
  }
  if (/\.(png|jpe?g|webp|gif|svg)$/i.test(url.pathname)) {
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (r) {
        var cp = r.clone();
        caches.open(V).then(function (c) { c.put(req, cp); });
        return r;
      }).catch(function () { return hit; });
    }));
  }
});
