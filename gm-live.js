/* ============================================================
   Gamers Masr — gm-live.js
   حساب + إشعارات + شات على نفس مشروع Firebase بتاع index.html
   ============================================================ */
(function () {
  "use strict";
  if (window.GML) return;

  var CFG = {
    apiKey: "AIzaSyAAXic-35km1xhfM8PUtvk__RwJIHfkB8M",
    authDomain: "gamers-masr-app.firebaseapp.com",
    projectId: "gamers-masr-app",
    messagingSenderId: "998355810935",
    appId: "1:998355810935:web:b78b86f011f5abdeeaa472"
  };
  var VAPID = "BCYPmkAiGBAEIhhLcFoxfNBu2RnBGU2GsUKmy7xFnoXxU5gTw4IqJAYVR_D541gedjBzdx0gS9EkSybdMRIKWtk";
  var SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
  var DB = "https://firestore.googleapis.com/v1/projects/gamers-masr-app/databases/(default)/documents";

  var user = null, inited = false, booting = null, cbs = [];

  function emit() { cbs.forEach(function (f) { try { f(user); } catch (e) { } }); }
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script");
      s.src = src; s.async = true;
      s.onload = res; s.onerror = function () { rej(new Error("cdn")); };
      document.head.appendChild(s);
    });
  }
  function boot() {
    if (inited) return Promise.resolve(true);
    if (booting) return booting;
    booting = loadScript(SDK + "firebase-app-compat.js")
      .then(function () { return loadScript(SDK + "firebase-auth-compat.js"); })
      .then(function () {
        try { firebase.initializeApp(CFG); } catch (e) { }
        var a = firebase.auth();
        try { a.setPersistence(firebase.auth.Auth.Persistence.LOCAL); } catch (e) { }
        a.onAuthStateChanged(function (u) { user = u || null; inited = true; emit(); });
        return true;
      })
      .catch(function (e) { booting = null; throw e; });
    return booting;
  }

  function friendly(code) {
    var m = {
      "auth/invalid-email": "البريد مش صحيح",
      "auth/missing-password": "اكتب كلمة المرور",
      "auth/wrong-password": "كلمة المرور غلط",
      "auth/user-not-found": "مفيش حساب بالبريد ده",
      "auth/invalid-credential": "البريد أو كلمة المرور غلط",
      "auth/invalid-login-credentials": "البريد أو كلمة المرور غلط",
      "auth/email-already-in-use": "البريد ده متسجل قبل كده — جرّب تسجيل الدخول",
      "auth/weak-password": "كلمة المرور لازم ٦ حروف على الأقل",
      "auth/too-many-requests": "محاولات كتير — استنى شوية وجرّب تاني",
      "auth/popup-closed-by-user": "قفلت نافذة جوجل قبل ما تخلص",
      "auth/popup-blocked": "المتصفح منع نافذة جوجل — اسمح بالنوافذ وجرّب تاني",
      "auth/operation-not-allowed": "طريقة الدخول دي مش مفعّلة في المشروع",
      "auth/network-request-failed": "مشكلة في الشبكة"
    };
    return m[code] || ("تعذر: " + code);
  }

  function signInEmail(email, pw) {
    return boot().then(function () {
      return firebase.auth().signInWithEmailAndPassword(email, pw).then(function (c) { return { ok: true, user: c.user }; });
    }).catch(function (e) { return { ok: false, err: friendly(e && e.code) }; });
  }
  function signUpEmail(email, pw, name) {
    return boot().then(function () {
      return firebase.auth().createUserWithEmailAndPassword(email, pw).then(function (c) {
        if (name && c.user) { try { c.user.updateProfile({ displayName: name }); } catch (e) { } }
        return { ok: true, user: c.user };
      });
    }).catch(function (e) { return { ok: false, err: friendly(e && e.code) }; });
  }
  function resetPassword(email) {
    return boot().then(function () {
      var auth = firebase.auth();
      return auth.fetchSignInMethodsForEmail(email).catch(function () { return null; }).then(function (methods) {
        var list = methods || [];
        if (list.length && list.indexOf("password") < 0 && list.indexOf("google.com") >= 0) {
          return { ok: false, google: true, err: 'الحساب ده مسجل بحساب جوجل مش بكلمة سر — دوس «المتابعة بحساب جوجل» تحت عشان تدخل.' };
        }
        return auth.sendPasswordResetEmail(email).then(function () { return { ok: true }; });
      });
    }).catch(function (e) { return { ok: false, err: friendly(e && e.code) }; });
  }
  function google() {
    return boot().then(function () {
      var p = new firebase.auth.GoogleAuthProvider();
      return firebase.auth().signInWithPopup(p).then(function (c) { return { ok: true, user: c.user }; });
    }).catch(function (e) { return { ok: false, err: friendly(e && e.code) }; });
  }
  function signOut() {
    return boot().then(function () { return firebase.auth().signOut(); }).then(function () { return { ok: true }; })
      .catch(function (e) { return { ok: false, err: friendly(e && e.code) }; });
  }
  function token() {
    if (!user) return Promise.resolve("");
    return user.getIdToken().catch(function () { return ""; });
  }

  /* ---- Firestore REST (نفس أسلوب index.html) ---- */
  function fs(method, path, body) {
    return token().then(function (t) {
      var h = { "Content-Type": "application/json" };
      if (t) h.Authorization = "Bearer " + t;
      return fetch(DB + path, { method: method, headers: h, body: body ? JSON.stringify(body) : undefined });
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) { return { ok: r.ok, status: r.status, j: j }; });
    }).catch(function (e) { return { ok: false, status: 0, j: null, err: String(e) }; });
  }
  function commit(writes) { return fs("POST", ":commit", { writes: writes }); }
  function sv(s) { return { stringValue: String(s == null ? "" : s) }; }
  function bv(b) { return { booleanValue: !!b }; }
  function dn(p) { return "projects/gamers-masr-app/databases/(default)/documents/" + String(p).replace(/^\/+/, ""); }
  function val(f) {
    if (!f) return null;
    if ("stringValue" in f) return f.stringValue;
    if ("booleanValue" in f) return f.booleanValue;
    if ("integerValue" in f) return Number(f.integerValue);
    if ("doubleValue" in f) return f.doubleValue;
    if ("timestampValue" in f) return f.timestampValue;
    if ("mapValue" in f) return f.mapValue.fields || {};
    if ("arrayValue" in f) return (f.arrayValue.values || []).map(val);
    return null;
  }
  function rows(j) {
    return ((j && j.documents) || []).map(function (d) {
      var o = { id: String(d.name || "").split("/").pop() }, f = d.fields || {};
      Object.keys(f).forEach(function (k) { o[k] = val(f[k]); });
      return o;
    });
  }


  /* ---- العضوية (نفس موديل index.html: members / joinRequests / users) ---- */
  function membership() {
    if (!user) return Promise.resolve({ state: "out" });
    var uid = user.uid;
    return fs("GET", "/members/" + uid).then(function (m) {
      if (m.ok) {
        var f = (m.j && m.j.fields) || {};
        var suspended = val(f.suspended) === true;
        var chat = val(f.chat) === true;
        return fs("GET", "/users/" + uid).then(function (p) {
          var prof = null;
          if (p.ok && p.j && p.j.fields) {
            prof = {}; Object.keys(p.j.fields).forEach(function (k) { prof[k] = val(p.j.fields[k]); });
          }
          return { state: suspended ? "suspended" : "member", chat: chat, profile: prof };
        });
      }
      if (m.status === 404) {
        return fs("GET", "/joinRequests/" + uid).then(function (q) {
          if (q.ok) {
            var f = (q.j && q.j.fields) || {};
            return { state: "pending", name: val(f.name) || "", at: val(f.createdAt) || "" };
          }
          return { state: "none" };
        });
      }
      return { state: "error", status: m.status };
    });
  }
  function joinRequest(name) {
    if (!user) return Promise.resolve({ ok: false, err: "لازم تسجل دخول الأول" });
    var path = "/joinRequests/" + user.uid +
      "?updateMask.fieldPaths=name&updateMask.fieldPaths=createdAt";
    return fs("PATCH", path, { fields: { name: sv(name), createdAt: { timestampValue: new Date().toISOString() } } })
      .then(function (r) { return { ok: r.ok, status: r.status, j: r.j }; });
  }
  function saveProfileName(name) {
    if (!user) return Promise.resolve({ ok: false });
    return fs("PATCH", "/users/" + user.uid + "?updateMask.fieldPaths=name", { fields: { name: sv(name) } })
      .then(function (r) { return { ok: r.ok, status: r.status }; });
  }


  /* ---- إشعارات الويب (نفس pushTokens بتاع القديم) ---- */
  function notifSupported() {
    return ("Notification" in window) && ("serviceWorker" in navigator);
  }
  function notifOn() { try { return localStorage.getItem("gm-notif") === "1"; } catch (e) { return false; } }
  function notifToggle() {
    if (!notifSupported()) return Promise.resolve({ ok: false, err: "المتصفح ده مش بيدعم الإشعارات" });
    if (!user) return Promise.resolve({ ok: false, err: "لازم تسجل دخول الأول" });
    if (notifOn()) {
      try { localStorage.setItem("gm-notif", "0"); } catch (e) { }
      return fs("DELETE", "/pushTokens/" + user.uid).then(function () { return { ok: true, off: true }; });
    }
    return loadScript(SDK + "firebase-messaging-compat.js").then(function () {
      return Notification.requestPermission();
    }).then(function (perm) {
      if (perm !== "granted") return { ok: false, err: "المتصفح رفض إذن الإشعارات — فعّله من إعدادات الموقع" };
      return navigator.serviceWorker.register("gm-sw.js").then(function (reg) {
        return firebase.messaging().getToken({ vapidKey: VAPID, serviceWorkerRegistration: reg }).then(function (tok) {
          if (!tok) return { ok: false, err: "تعذر إنشاء رمز الإشعارات" };
          var pf = /iPhone|iPad|iPod/.test(navigator.userAgent) ? "ios" : (/Android/.test(navigator.userAgent) ? "android" : "web");
          return commit([{
            update: {
              name: dn("pushTokens/" + user.uid),
              fields: {
                uid: sv(user.uid), token: sv(tok), ua: sv(navigator.userAgent.slice(0, 190)),
                platform: sv(pf), enabled: bv(true)
              }
            },
            updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }]
          }]).then(function (r) {
            if (!r.ok) return { ok: false, err: "تعذر الحفظ (رمز " + r.status + ")" };
            try { localStorage.setItem("gm-notif", "1"); } catch (e) { }
            return { ok: true, on: true };
          });
        });
      });
    }).catch(function (e) { return { ok: false, err: "تعذر تفعيل الإشعارات" }; });
  }

  window.GML = {
    boot: boot, on: function (fn) { cbs.push(fn); if (inited) fn(user); },
    current: function () { return user; },
    signInEmail: signInEmail, signUpEmail: signUpEmail, resetPassword: resetPassword, google: google, signOut: signOut,
    token: token, fs: fs, commit: commit, sv: sv, bv: bv, dn: dn, val: val, rows: rows,
    cfg: CFG, vapid: VAPID, friendly: friendly,
    membership: membership, joinRequest: joinRequest, saveProfileName: saveProfileName,
    notifSupported: notifSupported, notifOn: notifOn, notifToggle: notifToggle
  };
})();
