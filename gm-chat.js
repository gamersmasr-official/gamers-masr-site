/* ============================================================
   Gamers Masr — gm-chat.js
   شات على نفس schema القديم: rooms / rooms/<id>/messages /
   messages (الغرفة العامة) / dms/<id>/messages / friends
   ============================================================ */
(function () {
  "use strict";
  if (window.GMC) return;
  var S = { rooms: [], dms: [], msgs: [], room: "", dm: "", general: false, busy: false, poll: null, err: "", friends: [], dir: [], members: [], viewUid: "", viewAt: "", viewBusy: false, passRoom: "", reply: null, blocks: [], mchosen: {}, pendingImg: "", pendingImgs: [], membersAt: 0, roomsAt: 0, dmsAt: 0, frAt: 0, pollDelay: 60000, newCount: 0, mq: "", recPrev: null, upState: "" };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  };
  var ARD = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  var ar = function (n) { return String(n).replace(/\d/g, function (d) { return ARD[+d]; }); };

  function q(col, opt, parent) {
    var sq = { from: [{ collectionId: col }], limit: (opt && opt.lim) || 30 };
    var w = [];
    if (opt && opt.ac) w.push({ fieldFilter: { field: { fieldPath: opt.ac[0] }, op: "ARRAY_CONTAINS", value: { stringValue: opt.ac[1] } } });
    if (opt && opt.eq) w.push({ fieldFilter: { field: { fieldPath: opt.eq[0] }, op: "EQUAL", value: { stringValue: opt.eq[1] } } });
    if (opt && opt.eqb) w.push({ fieldFilter: { field: { fieldPath: opt.eqb[0] }, op: "EQUAL", value: { booleanValue: !!opt.eqb[1] } } });
    if (opt && opt.gt) w.push({ fieldFilter: { field: { fieldPath: opt.gt[0] }, op: "GREATER_THAN", value: { stringValue: String(opt.gt[1]) } } });
    if (w.length === 1) sq.where = w[0];
    if (w.length > 1) sq.where = { compositeFilter: { op: "AND", filters: w } };
    if (opt && opt.order) sq.orderBy = [{ field: { fieldPath: opt.order }, direction: opt.dir || "DESCENDING" }];
    var p = parent ? "/" + parent.replace(/^\/+/, "") : "";
    return GML.fs("POST", p + ":runQuery", { structuredQuery: sq }).then(function (r) {
      if (!r.ok) return { ok: false, status: r.status, rows: [] };
      var rows = (Array.isArray(r.j) ? r.j : []).filter(function (x) { return x.document; }).map(function (x) {
        var o = { id: String(x.document.name).split("/").pop() };
        var f = x.document.fields || {};
        Object.keys(f).forEach(function (k) { o[k] = GML.val(f[k]); });
        return o;
      });
      return { ok: true, rows: rows };
    });
  }

  function convoPath() { return S.dm ? "dms/" + S.dm : (S.room ? "rooms/" + S.room : ""); }

  function replyOf(m) {
    var r = m && m.replyTo;
    if (!r || typeof r !== "object") return null;
    var id = r.id && r.id.stringValue ? r.id.stringValue : (typeof r.id === "string" ? r.id : "");
    if (!id) return null;
    var uid = r.uid && r.uid.stringValue ? r.uid.stringValue : (typeof r.uid === "string" ? r.uid : "");
    var tx = r.text && r.text.stringValue ? r.text.stringValue : (typeof r.text === "string" ? r.text : "");
    var nm = r.name && r.name.stringValue ? r.name.stringValue : (typeof r.name === "string" ? r.name : "");
    return { id: id, uid: uid, text: tx, name: nm || nameOf(uid) };
  }
  function msgById(id) { return (S.msgs || []).filter(function (x) { return x.id === id; })[0] || null; }
  function msgPath(id) { var p = convoPath(); return p ? p + "/messages/" + id : "messages/" + id; }

  // ---------- إدارة الغرفة (أدمن أو صلاحية الغرف) ----------
  function gAdm() { return !!(window.GMA && GMA.A && GMA.A.adm); }
  function hasPerm(p) { return !!(window.GMA && GMA.PM && GMA.PM(p)); }
  function myUid() { var u = GML.current(); return u ? u.uid : ""; }
  function isRoomAdmin(r) { return !!(r && (r.admins || []).indexOf(myUid()) >= 0); }
  function canManage(r) {
    if (!r) return false;
    if (gAdm()) return true;
    if (isRoomAdminObj(r, myUid())) return true;
    return hasPerm("roomedit") || hasPerm("roompin") || hasPerm("roomcreate");
  }
  function isOwnerUid() {
    var u = window.GM && GM.S && GM.S.auth && GM.S.auth.user;
    return !!(u && u.uid === "ppEZaSIqYFSHMKjey1Rd8c453ZY2");
  }
  function roomMgr() { var r = S.room ? roomById(S.room) : null; return canManage(r); }
  function adminPerms(r, uid) {
    if (!r || !uid) return [];
    var a = r.admins;
    if (!a) return [];
    if (Object.prototype.toString.call(a) === "[object Array]") return a.indexOf(uid) >= 0 ? ["edit", "msg", "members", "lock", "pin"] : [];
    var v = a[uid];
    if (!v) return [];
    if (Object.prototype.toString.call(v) === "[object Array]") return v;
    if (v && v.arrayValue) return (v.arrayValue.values || []).map(function (x) { return x.stringValue; }).filter(Boolean);
    return [];
  }
  function isRoomAdminObj(r, uid) { return adminPerms(r, uid).length > 0; }
  function roomCan(r, perm) {
    if (!r) return false;
    if (gAdm()) return true;
    return adminPerms(r, myUid()).indexOf(perm) >= 0;
  }
  function roomImgHTML(r, cls) {
    if (!r || !r.img) return '';
    return '<img class="' + cls + '" src="' + String(r.img).replace(/"/g, "&quot;") + '" alt="">';
  }
  function canDelete(r) { return gAdm() || hasPerm("roomdel"); }
  function hexOf(buf) {
    var b = new Uint8Array(buf), o = "";
    for (var i = 0; i < b.length; i++) o += ("0" + b[i].toString(16)).slice(-2);
    return o;
  }
  function sha256(txt) {
    if (!(window.crypto && crypto.subtle)) return Promise.resolve("");
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(txt))).then(hexOf);
  }
  function unlockedKey(rid) { return "gmpass_" + rid; }
  function isUnlocked(rid) { try { return sessionStorage.getItem(unlockedKey(rid)) === "1"; } catch (e) { return false; } }
  function setUnlocked(rid) { try { sessionStorage.setItem(unlockedKey(rid), "1"); } catch (e) { } }
  function needPass(r) {
    if (!r || !r.passHash) return false;
    if (canManage(r)) return false;
    if ((r.members || []).indexOf(myUid()) >= 0) return false;
    return !isUnlocked(r.id);
  }
  function roomById(id) { return (S.rooms || []).filter(function (r) { return r.id === id; })[0] || null; }
  function roomPatch(rid, patch) {
    var f = {}, m = [];
    Object.keys(patch).forEach(function (k) {
      var v = patch[k];
      if (typeof v === "boolean") f[k] = GML.bv(v);
      else if (v && v.__arr) f[k] = { arrayValue: { values: v.a.map(function (x) { return GML.sv(x); }) } };
      else if (v && v.__map) {
        var mf = {};
        Object.keys(v.m).forEach(function (uid) { mf[uid] = { arrayValue: { values: (v.m[uid] || []).map(function (x) { return GML.sv(x); }) } }; });
        f[k] = { mapValue: { fields: mf } };
      }
      else f[k] = GML.sv(v);
      m.push(k);
    });
    return GML.commit([{ update: { name: GML.dn("rooms/" + rid), fields: f }, updateMask: { fieldPaths: m }, currentDocument: { exists: true } }]);
  }
  function roomNote(msg, bad) {
    var el = document.getElementById("roomnote");
    if (!el) return;
    el.textContent = msg;
    el.className = "chatnote" + (bad ? " bad" : "");
  }
  function roomRefresh() {
    return Promise.all([loadRooms(), S.room ? loadMsgs() : Promise.resolve()]).then(function () {
      var b = document.getElementById("chatwrap"); if (b) render(b);
    });
  }

  function loadRooms(force) {
    var u = GML.current(); if (!u) return Promise.resolve();
    if (!force && S.rooms.length && S.roomsAt && Date.now() - S.roomsAt < 900000) return Promise.resolve();
    return q("rooms", { ac: ["members", u.uid], lim: 50 }).then(function (a) {
      // الغرفة الخاصة تفضل مخفية عن غير المضافين (حتى لو عليها باسورد) — الباسورد طبقة زيادة على أي نوع
      return q("rooms", { eqb: ["open", true], lim: 50 }).then(function (b) {
        var seen = {}, out = [];
        (a.rows || []).concat(b.rows || []).forEach(function (r) { if (!seen[r.id]) { seen[r.id] = 1; out.push(r); } });
        out.sort(function (x, y) { return String(x.createdAt || "") < String(y.createdAt || "") ? -1 : 1; });
        if (a.ok || b.ok) { S.rooms = out; S.roomsAt = Date.now(); S.err = ""; }
        else if (!S.rooms.length) {
          S.err = (a.status === 429 || b.status === 429) ? "الخدمة مشغولة، جرّب بعد شوية" : "تعذر تحميل الغرف (" + (a.status || b.status) + ")";
        } else { S.err = "الخدمة مشغولة — بنعرض آخر نسخة"; }
      });
    });
  }
  function loadDms(force) {
    var u = GML.current(); if (!u) return Promise.resolve();
    if (!force && S.dms.length && S.dmsAt && Date.now() - S.dmsAt < 900000) return Promise.resolve();
    return q("dms", { ac: ["users", u.uid], lim: 50 }).then(function (r) {
      if (r.ok) { S.dms = (r.rows || []).sort(function (x, y) { return String(y.upd || "") < String(x.upd || "") ? -1 : 1; }); S.dmsAt = Date.now(); }
    });
  }
  function loadFriends(force) {
    var u = GML.current(); if (!u) return Promise.resolve();
    if (!force && S.frAt && Date.now() - S.frAt < 300000 && (S.friends.length || S.dir.length)) return Promise.resolve();
    return Promise.all([
      q("friends", { eq: ["from", u.uid], lim: 40 }),
      q("friends", { eq: ["to", u.uid], lim: 40 }),
      q("users", { lim: 40, order: "createdAt" })
    ]).then(function (r) {
      S.friends = (r[0].rows || []).concat(r[1].rows || []);
      S.dir = r[2].rows || [];
      S.frAt = Date.now();
    });
  }
  var NAME = {}, NTRY = {};
  var NMD = 604800000; /* 7 أيام */
  try {
    var _nc = JSON.parse(localStorage.getItem("gmnm3") || "{}");
    for (var _nk in _nc) {
      var _e = _nc[_nk];
      if (!_e || Date.now() - (_e.t || 0) >= NMD) continue;
      var _v = String(_e.n == null ? "" : _e.n).trim();
      if (!_v || _v.indexOf("@") >= 0 || _v === "عضو") continue;
      NAME[_nk] = _v;
    }
  } catch (e) { }
  function saveNames() {
    var o = {};
    for (var k in NAME) {
      var v = String(NAME[k] || "").trim();
      if (!v || v.indexOf("@") >= 0 || v === "عضو") continue;
      o[k] = { n: v, t: Date.now() };
    }
    try { localStorage.setItem("gmnm3", JSON.stringify(o)); } catch (e) { }
  }
  function fallbackName(uid) {
    var s2 = String(uid || "").replace(/[^a-zA-Z0-9]/g, "");
    var k = s2.slice(-4).toUpperCase();
    return k ? ("لاعب " + k) : "لاعب";
  }
  function nameOf(uid) {
    if (!uid) return "لاعب";
    var v = NAME[uid];
    if (v && String(v).indexOf("@") < 0) return v;
    return fallbackName(uid);
  }
  function pickName(u, primary) {
    var v = String(primary == null ? "" : primary).trim();
    if (v && v.indexOf("@") < 0) return v;
    var d = (S.dir || []).filter(function (x) { return x.id === u; })[0];
    var dv = String((d && d.name) || "").trim();
    if (dv && dv.indexOf("@") < 0) return dv;
    var m = (S.members || []).filter(function (x) { return x.id === u; })[0];
    var mv = String((m && m.name) || "").trim();
    if (mv && mv.indexOf("@") < 0) return mv;
    return fallbackName(u);
  }
  function ensureNames(uids) {
    var need = [];
    (uids || []).forEach(function (u) {
      if (!u || NAME[u] || need.indexOf(u) >= 0) return;
      if (NTRY[u] && Date.now() - NTRY[u] < 600000) return;
      need.push(u);
    });
    if (!need.length || !window.GML) return Promise.resolve(false);
    need.forEach(function (u) { NTRY[u] = Date.now(); });
    var chunks = [], c = [];
    need.forEach(function (u) { c.push(u); if (c.length >= 100) { chunks.push(c); c = []; } });
    if (c.length) chunks.push(c);
    return Promise.all(chunks.map(function (ch) {
      return GML.fs("POST", ":batchGet", { documents: ch.map(function (u) { return GML.dn("users/" + u); }) })
        .then(function (r) {
          if (!r.ok) return;
          var got = {};
          (Array.isArray(r.j) ? r.j : []).forEach(function (it) {
            if (!it) return;
            var nm = it.missing || (it.found && it.found.name) || it.name || "";
            if (!nm) return;
            var uid = String(nm).split("/").pop();
            var f = (it.found && it.found.fields) || it.fields || {};
            got[uid] = f.name && f.name.stringValue ? f.name.stringValue : "";
          });
          ch.forEach(function (u) { if (u in got) NAME[u] = pickName(u, got[u]); });
        }).catch(function () { });
    })).then(function () { saveNames(); return true; });
  }
  function addFriend(to) {
    var u = GML.current(); if (!u || !to) return Promise.resolve(false);
    var id = u.uid + "_" + to;
    return GML.commit([{
      update: { name: GML.dn("friends/" + id), fields: { from: GML.sv(u.uid), to: GML.sv(to), status: GML.sv("pending") } },
      currentDocument: { exists: false }
    }]).then(function (r) {
      if (!r.ok) { S.err = "تعذر إرسال طلب الصداقة (" + r.status + ")"; return false; }
      return loadFriends().then(function () { return true; });
    });
  }
  function nzMemberQ(v) { return String(v == null ? "" : v).trim(); }
  function allMembers(me, fr) {
    var out = [], seen = {};
    var list = (S.members && S.members.length) ? S.members : (S.dir || []);
    list.forEach(function (d) {
      if (!d || !d.id || d.id === me || seen[d.id]) return;
      if (fr && fr.some(function (f) { return (f.from === d.id && f.to === me) || (f.to === d.id && f.from === me); })) return;
      seen[d.id] = 1; out.push(d);
    });
    return out;
  }

  function loadMembers(force) {
    var u = GML.current(); if (!u) return Promise.resolve();
    if (!force && S.members.length && S.membersAt && Date.now() - S.membersAt < 1800000) return Promise.resolve();
    return q("members", { lim: 100 }).then(function (r) {
      if (r.ok) { S.members = r.rows || []; S.membersAt = Date.now(); }
    }).catch(function () { });
  }
  function loadMsgs() {
    var p = convoPath();
    var room = S.room || "";
    var last = "";
    if (S.msgs.length) { var _l = S.msgs[S.msgs.length - 1]; last = String((_l && _l.ts) || ""); }
    /* قراءة تدريجية في الروم كمان: بنجيب الجديد بس (gt ts) بدل ما نسحب ٥٠ مستند كل ٣٠ ثانية */
    var opt = last ? { order: "ts", dir: "ASCENDING", gt: ["ts", last], lim: 20 }
      : { order: "ts", lim: 40 };
    return q("messages", opt, p).then(function (r) {
      /* لو استعلام التحديث الجزئي اترفض، ارجع لقراءة كاملة بدل ما نعرض خطأ */
      if (!r.ok && last && (r.status === 400 || r.status === 403)) {
        return q("messages", { order: "ts", lim: 30 }, p).then(function (r2) { if (r2 && r2.ok) { last = ""; return r2; } return r; });
      }
      return r;
    }).then(function (r) {
      if (!r.ok) {
        if (r.status === 429) { pollSlow(); S.err = S.msgs.length ? "الخدمة مشغولة — بنعرض آخر نسخة" : "الخدمة مشغولة، جرّب بعد شوية"; return; }
        S.err = "تعذر تحميل الرسائل (" + r.status + ")"; if (!S.msgs.length) S.msgs = []; return;
      }
      pollFast();
      var rows = (r.rows || []).filter(function (m) { return !isBlocked(m.uid); })
        .filter(function (m) { return room ? true : !m.room; });
      var added = 0, _u = [];
      if (last) {
        var seen = {};
        S.msgs.forEach(function (m) { seen[m.id] = 1; });
        rows.forEach(function (m) { if (!seen[m.id]) { S.msgs.push(m); seen[m.id] = 1; added++; if (m.uid) _u.push(m.uid); } });
        if (added) S.msgs.sort(function (a, b) { return String(a.ts || "") < String(b.ts || "") ? -1 : 1; });
      } else {
        S.msgs = rows.slice().sort(function (a, b) { return String(a.ts || "") < String(b.ts || "") ? -1 : 1; });
        added = S.msgs.length;
        S.msgs.forEach(function (m) { if (m.uid) _u.push(m.uid); });
      }
      S.newCount = added;
      if (_u.length) ensureNames(_u);
      S.err = "";
      return added;
    }).catch(function () { return 0; });
  }
  function recStart() {
    if (S.rec && S.rec.on) return;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mr = new MediaRecorder(stream), chunks = [];
      S.rec = { on: true, mr: mr, chunks: chunks, stream: stream, started: Date.now(), timer: null };
      mr.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      mr.start();
      var bx = document.getElementById("chatwrap"); if (bx) render(bx);
      S.rec.timer = setInterval(function () {
        var el = document.getElementById("rectime");
        if (!el || !S.rec) return;
        var s2 = Math.floor((Date.now() - S.rec.started) / 1000);
        el.textContent = ar(Math.floor(s2 / 60)) + ":" + ar(s2 % 60 < 10 ? "0" + (s2 % 60) : s2 % 60);
      }, 500);
    }).catch(function () { if (window.GM) GM.toast("مش قادر أوصل للمايك"); });
  }
  function recStop(sendIt) {
    var r = S.rec; if (!r || !r.on) return Promise.resolve(false);
    return new Promise(function (res) {
      r.mr.onstop = function () {
        clearInterval(r.timer);
        try { r.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
        S.rec = null;
        if (!sendIt) { var b0 = document.getElementById("chatwrap"); if (b0) render(b0); res(false); return; }
        var blob = new Blob(r.chunks, { type: r.mr.mimeType || "audio/webm" });
        if (S.dm) {
          if (!blob.size) { if (window.GM) GM.toast("\u0627\u0644\u062a\u0633\u062c\u064a\u0644 \u0641\u0627\u0636\u064a"); renderNow(); res(false); return; }
          if (blob.size > 5 * 1024 * 1024) { if (window.GM) GM.toast("\u0627\u0644\u062a\u0633\u062c\u064a\u0644 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0665 \u0645\u064a\u062c\u0627"); renderNow(); res(false); return; }
          S.recPrev = { blob: blob, url: URL.createObjectURL(blob) };
          renderNow(); res(true); return;
        }
        if (blob.size > 600000) { if (window.GM) GM.toast("التسجيل طويل — جرّب أقصر"); var b1 = document.getElementById("chatwrap"); if (b1) render(b1); res(false); return; }
        var fr = new FileReader();
        fr.onload = function () {
          var data = String(fr.result || "");
          if (data.length > 700000) { if (window.GM) GM.toast("التسجيل طويل"); res(false); return; }
          var u = GML.current();
          var w = [{ update: { name: GML.dn(convoPath() + "/messages/" + newId()), fields: { uid: GML.sv(u.uid), text: GML.sv(""), audio: GML.sv(data), ts: GML.sv(new Date().toISOString()) } } }];
          GML.commit(w).then(function (rr) {
            if (!rr || rr.ok === false) { if (window.GM) GM.toast("تعذر إرسال التسجيل (رمز " + ((rr && rr.status) || "?") + ")"); res(false); return; }
            S.msgs = [];
            loadMsgs().then(function () { var b2 = document.getElementById("chatwrap"); if (b2) render(b2); res(true); });
          });
        };
        fr.readAsDataURL(blob);
      };
      try { r.mr.stop(); } catch (e) { S.rec = null; res(false); }
    });
  }
  function recCancel() { if (S.recPrev) { try { URL.revokeObjectURL(S.recPrev.url); } catch (e) { } S.recPrev = null; renderNow(); return Promise.resolve(false); } return recStop(false); }
  /* ---- رفع الصور والصوت لاستضافة مجانية (بدون مفتاح) ---- */
  var UPHOSTS = [
    { url: "https://catbox.moe/user/api.php", extra: {} },
    { url: "https://litterbox.catbox.moe/resources/internals/api.php", extra: { time: "72h" } }
  ];
  function uploadBlob(blob, name) {
    function tryHost(i) {
      if (i >= UPHOSTS.length) return Promise.reject(new Error("\u0627\u0644\u0627\u0633\u062a\u0636\u0627\u0641\u0629 \u0631\u0641\u0636\u062a \u0627\u0644\u0645\u0644\u0641"));
      var h = UPHOSTS[i], fd = new FormData();
      fd.append("reqtype", "fileupload");
      Object.keys(h.extra).forEach(function (k) { fd.append(k, h.extra[k]); });
      fd.append("fileToUpload", blob, name);
      return fetch(h.url, { method: "POST", body: fd }).then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.text();
      }).then(function (t) {
        var out = String(t || "").trim();
        if (!/^https?:\/\//.test(out)) throw new Error("bad response");
        return out;
      }).catch(function () { return tryHost(i + 1); });
    }
    return tryHost(0);
  }
  function dataUriToBlob(dataUri) {
    return fetch(dataUri).then(function (r) { return r.blob(); });
  }
  function mediaMarker(text) {
    var m = String(text || "").match(/(?:^|\n)(img|aud):(https?:\/\/[^\s]+)\s*$/);
    return m ? { kind: m[1], url: m[2] } : null;
  }
  function renderNow() { var b = document.getElementById("chatwrap"); if (b) render(b); }

  function newId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  function send(text) {
    var u = GML.current(); if (!u || S.busy) return Promise.resolve(false);
    text = String(text || "").trim().slice(0, msgLimit());
    if (!text && !S.pendingImg && !(S.pendingImgs && S.pendingImgs.length) && !S.recPrev) return Promise.resolve(false);
    if (S.dm) {
      var _o = (S.dm.split("_") || []).filter(function (x) { return x !== u.uid; })[0] || "";
      if (_o && isBlocked(_o)) { S.err = "أنت حاظر الشخص ده — الغي الحظر الأول"; return Promise.resolve(false); }
      if (_o) {
        return otherBlockedMe(_o).then(function (blk) {
          if (blk) { S.err = "مش قادر تراسله"; return false; }
          return send2(text, u);
        });
      }
    }
    return send2(text, u);
  }
  function sendDmMedia(text, u) {
    var imgs = (S.pendingImgs && S.pendingImgs.length) ? S.pendingImgs.slice(0, 1) : (S.pendingImg ? [S.pendingImg] : []);
    S.busy = true; S.err = ""; S.upState = "\u0628\u064a\u062a\u0631\u0641\u0639\u2026"; renderNow();
    var p;
    if (imgs.length) {
      p = dataUriToBlob(imgs[0]).then(function (b) {
        if (b.size > 5 * 1024 * 1024) throw new Error("\u0627\u0644\u0635\u0648\u0631\u0629 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0665 \u0645\u064a\u062c\u0627");
        return uploadBlob(b, "img.jpg");
      }).then(function (url) { return "img:" + url; });
    } else {
      p = uploadBlob(S.recPrev.blob, "voice.webm").then(function (url) { return "aud:" + url; });
    }
    return p.then(function (marker) {
      var full = (text ? text + "\n" : "") + marker;
      if (full.length > msgLimit()) full = marker;
      if (imgs.length) S.pendingImgs = (S.pendingImgs || []).slice(1); else S.pendingImgs = [];
      S.pendingImg = ""; S.recPrev = null;
      S.busy = false; S.upState = "";
      return send2(full, u);
    }).catch(function (e) {
      S.busy = false; S.upState = "";
      S.err = "\u062a\u0639\u0630\u0631 \u0631\u0641\u0639 \u0627\u0644\u0645\u0644\u0641: " + (e && e.message ? e.message : "\u062e\u0637\u0623");
      renderNow(); return false;
    });
  }
  function send2(text, u) {
    var _o2 = "";
    if (S.dm) { _o2 = (S.dm.split("_") || []).filter(function (x) { return x !== u.uid; })[0] || ""; }
    if (S.room) {
      var _r = roomById(S.room);
      if (_r && _r.locked && !roomMgr()) { S.err = "الكتابة مقفولة دلوقتي"; return Promise.resolve(false); }
      if (_r && _r.allowText === false && !roomMgr()) { S.err = "الكتابة مقفولة دلوقتي"; return Promise.resolve(false); }
      if (_r && _r.allowImages === false && !roomMgr() && S.pendingImg) { S.err = "الصور مقفولة في الغرفة دي"; return Promise.resolve(false); }
    }
    if (S.dm && ((S.pendingImgs && S.pendingImgs.length) || S.pendingImg || S.recPrev)) {
      return sendDmMedia(text, u);
    }
    S.busy = true;
    /* الرد في الخاص بيتبعت جوه النص (قاعدة dms بتسمح بـ uid/name/text/ts بس) */
    if (S.dm && S.reply && S.reply.id) {
      var _lim = msgLimit();
      var _qn = String(S.reply.name || "عضو").replace(/\s+/g, " ").slice(0, 30);
      var _qt = String(S.reply.text || "").replace(/^\s*\u21aa[^\n]*\n?/, "").replace(/\s+/g, " ");
      _qt = _qt.replace(/^[^:]{1,30}:\s*/, "").slice(0, 60);
      var _pre = _qt ? ("\u21aa " + _qn + ": " + _qt) : "";
      var _room = _lim - (text ? text.length + 1 : 0);
      if (_room < 0) _room = 0;
      if (_pre.length > _room) _pre = _pre.slice(0, _room);
      text = ((_pre ? _pre + "\n" : "") + text).slice(0, _lim);
    }
    var id = newId(), p = convoPath();
    var docPath = p ? p + "/messages/" + id : "messages/" + id;
    var nm = String(nameOf(u.uid) || "عضو").slice(0, 40); if (!nm || nm.indexOf("@") >= 0) nm = "عضو";
    var writes = [{
      update: { name: GML.dn(docPath), fields: { uid: GML.sv(u.uid), name: GML.sv(nm), text: GML.sv(text) } },
      updateTransforms: [{ fieldPath: "ts", setToServerValue: "REQUEST_TIME" }],
      currentDocument: { exists: false }
    }];
    var _mw = writes[0];
    if (S.dm) {
      var _us = String(S.dm).split("_").slice(0, 2);
      writes.unshift({
        update: { name: GML.dn("dms/" + S.dm), fields: { users: { arrayValue: { values: _us.map(function (x) { return GML.sv(x); }) } } } },
        updateTransforms: [{ fieldPath: "upd", setToServerValue: "REQUEST_TIME" }]
      });
    }
    var _mn = [];
    Object.keys(S.mchosen || {}).forEach(function (nm) {
      if (text.indexOf("@" + nm) >= 0 && _mn.indexOf(S.mchosen[nm]) < 0) _mn.push(S.mchosen[nm]);
    });
    if (S.pendingImgs && S.pendingImgs.length) {
      _mw.update.fields.imgs = { arrayValue: { values: S.pendingImgs.map(function (x) { return GML.sv(x); }) } };
      if (S.pendingImgs.length === 1) _mw.update.fields.img = GML.sv(S.pendingImgs[0]);
    } else if (S.pendingImg) { _mw.update.fields.img = GML.sv(S.pendingImg); }
    if (_mn.length) {
      _mw.update.fields.mentions = { arrayValue: { values: _mn.map(function (x) { return GML.sv(x); }) } };
    }
    if (S.reply && S.reply.id && !S.dm) {
      _mw.update.fields.replyTo = { mapValue: { fields: {
        id: GML.sv(S.reply.id), uid: GML.sv(S.reply.uid || ""),
        text: GML.sv(String(S.reply.text || "").slice(0, 120)), name: GML.sv(String(S.reply.name || "عضو").slice(0, 40))
      } } };
    }
    var _dmId = S.dm ? String(S.dm) : "";
    function afterDmDoc(res) {
      if (!_dmId) return res;
      var us = (_dmId.split("_") || []).slice(0, 2);
      /* وثيقة المحادثة ميتاداتا بس — لو رفضتها القواعد الرسالة نفسها تفضل مرسلة */
      GML.commit([{
        update: { name: GML.dn("dms/" + _dmId), fields: { users: { arrayValue: { values: us.map(function (x) { return GML.sv(x); }) } } } },
        updateTransforms: [{ fieldPath: "upd", setToServerValue: "REQUEST_TIME" }]
      }]).catch(function () { });
      return res;
    }
    if (S.dm && (_mw.update.fields.img || _mw.update.fields.imgs || _mw.update.fields.mentions)) {
      S.busy = false; S.err = "الصور والمنشن مش متاحة في الرسايل الخاصة"; return Promise.resolve(false);
    }
    return GML.commit(writes).then(afterDmDoc).then(function (r) {
      S.busy = false;
      if (!r.ok) { S.reply = null; S.err = "تعذر إرسال الرسالة (رمز " + r.status + ")" + (S.dm ? " — الرسائل الخاصة محتاجة تفعيل في قواعد السيرفر" : ""); return false; }
      S.reply = null;
      S.mchosen = {};
      S.pendingImg = "";
      S.pendingImgs = [];
      S.msgs = [];
      return loadMsgs().then(function () { return true; });
    }).catch(function () { S.busy = false; S.reply = null; S.err = "تعذر الإرسال"; return false; });
  }
  function pollSlow() { S.pollDelay = Math.min(120000, Math.max(60000, (S.pollDelay || 60000) * 2)); }
  function pollFast() { S.pollDelay = 60000; }
  function startPoll(fn) {
    stopPoll();
    S.pollFn = fn;
    function tick() {
      if (!S.poll) return;
      if (!document.querySelector("#chatmsgs")) { stopPoll(); return; }
      S.poll = setTimeout(tick, S.pollDelay || 60000);
      if (document.hidden) return;
      fn();
    }
    S.poll = setTimeout(tick, S.pollDelay || 60000);
  }
  function stopPoll() { if (S.poll) { clearTimeout(S.poll); S.poll = null; } }

  function fmt(ts) {
    if (!ts) return "";
    var d = new Date(ts); if (isNaN(d)) return "";
    var h = d.getHours(), m = d.getMinutes();
    return ar((h % 12) || 12) + ":" + ar(m < 10 ? "0" + m : m) + (h < 12 ? " ص" : " م");
  }

  function roomName(r) { return r.name || r.title || "غرفة"; }

  function sinceOf(iso) {
    var d = null; try { d = iso ? new Date(iso) : null; } catch (e) { }
    if (!d || isNaN(d.getTime())) return "";
    var m = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
    return "عضو منذ " + m[d.getMonth()] + " " + ar(d.getFullYear());
  }
  function relOf(uid) {
    var u = GML.current(); if (!u || !uid) return { state: "none" };
    var f = (S.friends || []).filter(function (x) {
      return (x.from === u.uid && x.to === uid) || (x.to === u.uid && x.from === uid);
    })[0];
    if (!f) return { state: "none" };
    if (f.status === "accepted") return { state: "friend", doc: f };
    if (f.from === u.uid) return { state: "sent", doc: f };
    return { state: "got", doc: f };
  }
  function openProfile(uid) {
    if (!uid) return Promise.resolve();
    S.viewUid = uid; S.viewAt = "";
    if (window.GMA && GMA.loadWho) {
      var _w = GMA.loadWho();
      if (_w && _w.then) _w.then(function () { var _b = document.getElementById("chatwrap"); if (_b && S.viewUid === uid) render(_b); }, function () { });
    }
    return GML.fs("GET", "/users/" + uid).then(function (r) {
      var f = (r.ok && r.j && r.j.fields) || {};
      if (f.createdAt && f.createdAt.timestampValue) S.viewAt = f.createdAt.timestampValue;
      if (f.name && f.name.stringValue) NAME[uid] = String(f.name.stringValue).trim() || NAME[uid];
    }).catch(function () { });
  }
  function actRel(act, uidArg) {
    var u = GML.current(), uid = uidArg || S.viewUid;
    if (!u || !uid) return Promise.resolve();
    var rel = relOf(uid), doc = rel.doc ? rel.doc.id : (u.uid + "_" + uid);
    S.viewBusy = true;
    var p;
    if (act === "add") p = GML.commit([{ update: { name: GML.dn("friends/" + u.uid + "_" + uid), fields: { from: GML.sv(u.uid), to: GML.sv(uid), status: GML.sv("pending") } }, currentDocument: currentDocumentNone() }]);
    else if (act === "cancel" || act === "reject") p = GML.fs("DELETE", "/friends/" + doc);
    else if (act === "accept") p = GML.commit([{ update: { name: GML.dn("friends/" + doc), fields: { status: GML.sv("accepted") } }, updateMask: { fieldPaths: ["status"] } }]);
    else if (act === "unfriend") p = GML.fs("DELETE", "/friends/" + doc);
    else return Promise.resolve();
    return p.then(function (r) {
      S.viewBusy = false;
      if (!r || !r.ok) { if (window.GM) GM.toast("تعذر تنفيذ الطلب (رمز " + ((r && r.status) || "?") + ")"); return; }
      if (window.GM) GM.toast(act === "add" ? "اتبعت طلب الصداقة" : act === "cancel" ? "اتلغى الطلب" : act === "accept" ? "بقيتوا أصدقاء" : act === "reject" ? "اترفض الطلب" : "اتشال من الأصدقاء");
      return loadFriends().then(function () {
        var bx = document.getElementById("chatwrap"); if (bx) render(bx);
      });
    }, function () { S.viewBusy = false; if (window.GM) GM.toast("مش قادر أوصل للسيرفر"); });
  }
  function currentDocumentNone() { return { exists: false }; }
  function profileHTML() {
    var uid = S.viewUid, nm = nameOf(uid), rel = relOf(uid), u = GML.current();
    var staff = !!(window.GMA && GMA.A && (GMA.A.adm || GMA.A.role));
    var h = '<div class="chathead"><button class="chatback" data-chat="back" aria-label="رجوع">›</button><b>الملف الشخصي</b></div>';
    h += '<div class="profcard"><div class="profav">' + avOf(uid, 56) + '</div>' +
      '<div class="profnm"><b>' + esc(nm) + '</b><span>' + esc(sinceOf(S.viewAt)) + '</span></div></div>';
    h += '<div class="profbtns">';
    if (rel.state === "none") h += '<button class="btn" data-chat="rel" data-id="add"' + (S.viewBusy ? " disabled" : "") + '>إضافة صديق</button>';
    else if (rel.state === "sent") h += '<button class="btn ghost" data-chat="rel" data-id="cancel"' + (S.viewBusy ? " disabled" : "") + '>إلغاء الطلب</button>';
    else if (rel.state === "got") h += '<button class="btn" data-chat="rel" data-id="accept"' + (S.viewBusy ? " disabled" : "") + '>قبول</button><button class="btn ghost" data-chat="rel" data-id="reject"' + (S.viewBusy ? " disabled" : "") + '>رفض</button>';
    else if (rel.state === "friend") h += '<button class="btn ghost" data-chat="rel" data-id="unfriend"' + (S.viewBusy ? " disabled" : "") + '>حذف الصديق</button>';
    if (uid !== (u ? u.uid : "")) {
      var blk = isBlocked(uid);
      h += blk
        ? '<button class="btn ghost" disabled title="مش قادر تراسله">مش قادر تراسله</button>'
        : '<button class="btn ghost" data-chat="dm" data-id="' + esc(uid) + '">رسالة خاصة</button>';
      h += '<button class="btn ghost" data-chat="block" data-id="' + esc(uid) + '">' + (blk ? "إلغاء الحظر" : "حظر") + '</button>';
    } else {
      h += '<button class="btn ghost" data-chat="dm" data-id="' + esc(uid) + '">رسالة خاصة</button>';
    }
    h += '</div>';
    if (staff && u && uid !== u.uid) {
      var btns = "";
      if (window.GMA && GMA.PM && GMA.PM("mute")) btns += '<button class="btn ghost sm" data-chat="adm" data-id="mute">كتم/فك الكتم</button>';
      if (window.GMA && GMA.PM && GMA.PM("suspend")) btns += '<button class="btn ghost sm" data-chat="adm" data-id="susp">إيقاف/إعادة تفعيل</button>';
      if (window.GMA && GMA.A && GMA.A.adm) btns += '<button class="btn ghost sm" data-chat="adm" data-id="role">صلاحيات المشرف</button>';
      if (window.GMA && GMA.PM && GMA.PM("suspend")) btns += '<button class="btn ghost sm" data-chat="adm" data-id="ban">حظر</button>';
      if (btns) h += '<header class="sech" style="margin-top:14px"><h2>خيارات الإدارة</h2><span class="line"></span></header><div class="profbtns">' + btns + '</div>';
    }
    return h;
  }
  function adminActOn(uid, act) {
    if (!window.GMA) return Promise.resolve();
    return GMA.loadAll().then(function () {
      var mem = (GMA.A.mem || []).filter(function (m) { return m.id === uid; })[0] || {};
      if (act === "mute") return GMA.setMember(uid, { chat: !mem.chat });
      if (act === "susp") return GMA.setMember(uid, { suspended: !mem.susp });
      if (act === "ban") return GMA.setMember(uid, { suspended: true, chat: false });
      if (act === "role") {
        if (GMA.A.roles && GMA.A.roles[uid]) return GMA.delRole(uid);
        return GMA.setRole(uid, ["approve"], "مشرف");
      }
      return Promise.resolve();
    }).then(function (r) {
      if (window.GM) GM.toast(r && r.ok === false ? "تعذر تنفيذ العملية (رمز " + (r.status || "?") + ")" : "تمت العملية");
    }, function () { if (window.GM) GM.toast("مش قادر أوصل للسيرفر"); });
  }

  // ---------- حظر / كتم (مستوى المستخدم) ----------
  function blockId(a, b) { return a + "_" + b; }
  function isBlocked(uid) { return (S.blocks || []).indexOf(uid) >= 0; }
  function loadBlocks() {
    var u = GML.current(); if (!u) return Promise.resolve();
    return q("blocks", { eq: ["from", u.uid], lim: 200 }).then(function (r) {
      S.blocks = (r.rows || []).map(function (x) { return x.to; }).filter(Boolean);
    });
  }
  function setBlock(uid, on) {
    var u = GML.current(); if (!u || !uid) return Promise.resolve(false);
    var id = blockId(u.uid, uid);
    var p = on
      ? GML.commit([{ update: { name: GML.dn("blocks/" + id), fields: { from: GML.sv(u.uid), to: GML.sv(uid) } }, updateTransforms: [{ fieldPath: "ts", setToServerValue: "REQUEST_TIME" }], currentDocument: { exists: false } }])
      : GML.fs("DELETE", "/blocks/" + id);
    return p.then(function (r) {
      if (!r || r.ok === false) return { ok: false, status: (r && r.status) || 0 };
      return loadBlocks().then(function () { return { ok: true }; });
    });
  }
  function otherBlockedMe(uid) {
    var u = GML.current(); if (!u || !uid) return Promise.resolve(false);
    return GML.fs("GET", "/blocks/" + blockId(uid, u.uid)).then(function (r) { return !!(r && r.ok && r.j && r.j.fields); }).catch(function () { return false; });
  }
  function muteKey(u) { return "gmmute_" + u; }
  function isMuted(u, id) { return lsGet(muteKey(u), []).indexOf(id) >= 0; }
  function toggleMute(u, id) { var a = lsGet(muteKey(u), []), i = a.indexOf(id); if (i >= 0) a.splice(i, 1); else a.push(id); lsSet(muteKey(u), a); }

  function lsGet(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function pinKey(u) { return "gmpin_" + u; }
  function hideKey(u) { return "gmhide_" + u; }
  function isPinned(u, id) { return lsGet(pinKey(u), []).indexOf(id) >= 0; }
  function togglePin(u, id) { var a = lsGet(pinKey(u), []), i = a.indexOf(id); if (i >= 0) a.splice(i, 1); else a.push(id); lsSet(pinKey(u), a); }
  function hideConvo(u, id) { var a = lsGet(hideKey(u), []); if (a.indexOf(id) < 0) a.push(id); lsSet(hideKey(u), a); }
  function closeSheet() { var s = document.getElementById("chatsheet"); if (s) s.remove(); }
  function openSheet(id, title) {
    closeSheet();
    var u = GML.current(); if (!u) return;
    var pinned = isPinned(u, id);
    var d = document.createElement("div");
    d.id = "chatsheet";
    d.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:flex-end";
    var isFriendRow = String(id).indexOf("f_") === 0;
    var isRoomRow = String(id).indexOf("r_") === 0;
    var roomId = isRoomRow ? String(id).slice(2) : "";
    var roomObjS = roomId ? roomById(roomId) : null;
    var target = isFriendRow ? String(id).slice(2) : (isRoomRow ? "" : (((S.dms || []).filter(function (x) { return x.id === id; })[0] || {}).other || ""));
    if (!target) target = ((S.dms || []).filter(function (x) { return x.id === id; })[0] || {}).users ? ((((S.dms || []).filter(function (x) { return x.id === id; })[0] || {}).users || []).filter(function (x) { return x !== u.uid; })[0] || "") : "";
    var rel = target ? relOf(target) : { state: "none" };
    var muted = isMuted(u.uid, id);
    var blk = target ? isBlocked(target) : false;
    var relBtn = "";
    if (target && target !== u.uid) {
      if (rel.state === "none") relBtn = '<button class="btn ghost wide" data-sheet="rel" data-rel="add" style="margin-top:8px">إضافة صديق</button>';
      else if (rel.state === "sent") relBtn = '<button class="btn ghost wide" data-sheet="rel" data-rel="cancel" style="margin-top:8px">إلغاء طلب الصداقة</button>';
      else if (rel.state === "got") relBtn = '<button class="btn ghost wide" data-sheet="rel" data-rel="accept" style="margin-top:8px">قبول طلب الصداقة</button>';
      else if (rel.state === "friend") relBtn = '<button class="btn ghost wide" data-sheet="rel" data-rel="unfriend" style="margin-top:8px">حذف الصديق</button>';
    }
    d.__openedAt = Date.now();
    d.innerHTML = '<div style="width:100%;background:#0d1324;border-radius:18px 18px 0 0;padding:14px">' +
      '<div style="font-size:12px;color:#98a2b8;margin-bottom:10px">' + esc(title || "") + '</div>' +
      (isFriendRow ? '<button class="btn wide" data-sheet="profile">الملف الشخصي</button>' : '<button class="btn wide" data-sheet="pin">' + (pinned ? "إلغاء التثبيت" : "ثبّت فوق") + '</button>') +
      (isRoomRow && roomObjS && canManage(roomObjS) ? '<button class="btn ghost wide" data-sheet="roommgr" style="margin-top:8px">إدارة الغرفة</button>' : '') +
      '<button class="btn ghost wide" data-sheet="mute" style="margin-top:8px">' + (muted ? "إلغاء الكتم" : "كتم المحادثة") + '</button>' +
      relBtn +
      (target && target !== u.uid ? '<button class="btn ghost wide" data-sheet="block" style="margin-top:8px;color:#ff8a8a">' + (blk ? "إلغاء الحظر" : "حظر") + '</button>' : '') +
      '<button class="btn ghost wide" data-sheet="del" style="margin-top:8px">امسح المحادثة</button>' +
      '<button class="btn ghost wide" data-sheet="cancel" style="margin-top:8px">إلغاء</button></div>';
    d.addEventListener("click", function (ev) {
      if (Date.now() - (d.__openedAt || 0) < 450) { ev.preventDefault(); ev.stopPropagation(); return; }
      var b = ev.target.closest("[data-sheet]");
      if (!b) { if (ev.target === d) closeSheet(); return; }
      var act = b.getAttribute("data-sheet");
      if (act === "cancel") { closeSheet(); return; }
      if (act === "profile") { closeSheet(); openProfile(id).then(function () { var bb = document.getElementById("chatwrap"); if (bb) render(bb); }); return; }
      if (act === "pin") { togglePin(u, id); closeSheet(); var bx = document.getElementById("chatwrap"); if (bx) render(bx); return; }
      if (act === "mute") { toggleMute(u.uid, id); closeSheet(); var bm = document.getElementById("chatwrap"); if (bm) render(bm); return; }
      if (act === "roommgr") { closeSheet(); openRoomMgr(roomId); return; }
      if (act === "rel") {
        var ra = b.getAttribute("data-rel");
        closeSheet();
        return actRel(ra, target).then(function () { var br = document.getElementById("chatwrap"); if (br) render(br); });
      }
      if (act === "block") {
        closeSheet();
        setBlock(target, !isBlocked(target)).then(function (r) {
          if (window.GM) GM.toast(r && r.ok === false ? "تعذر الحفظ (رمز " + ((r && r.status) || "?") + ")" : (isBlocked(target) ? "تم الحظر" : "اتشال الحظر"));
          var bb = document.getElementById("chatwrap"); if (bb) render(bb);
        });
        return;
      }
      if (act === "del") {
        var box = d.firstElementChild;
        if (box && !box.__confirming) {
          box.__confirming = 1;
          box.innerHTML = '<div style="font-size:12.5px;color:#ffb3b3;margin-bottom:10px;line-height:1.7">' +
            (isRoomRow ? "الغرفة هتتشال من قايمتك بس — الرسائل والأعضاء زي ما هما." : "المحادثة هتتشال من عندك بس — الرسائل مش بتتشال من عند الطرف التاني.") +
            '</div><button class="btn wide" data-sheet="delyes" style="background:#7a1d1d;color:#fff">أيوه، امسح</button>' +
            '<button class="btn ghost wide" data-sheet="cancel" style="margin-top:8px">إلغاء</button>';
          return;
        }
        return;
      }
      if (act === "delyes") {
        hideConvo(u, id);
        if (S.dm === id) { S.dm = ""; S.msgs = []; }
        if (isRoomRow && S.room === roomId) { S.room = ""; S.msgs = []; }
        closeSheet();
        var b2 = document.getElementById("chatwrap"); if (b2) render(b2);
        if (window.GM) GM.toast("اتمسحت من عندك بس");
        return;
      }
    });
    document.body.appendChild(d);
  }
  function wireLongPress() {
    var root = document.querySelector("#chatwrap");
    if (!root || root.__lp) return;
    root.__lp = 1;
    var t = null, moved = false;
    root.addEventListener("pointerdown", function (ev) {
      var el = ev.target.closest("[data-long]");
      if (!el) return;
      moved = false;
      t = setTimeout(function () { if (!moved) openSheet(el.getAttribute("data-long"), el.getAttribute("data-longtitle") || ""); }, 550);
    }, true);
    root.addEventListener("pointermove", function () { moved = true; if (t) { clearTimeout(t); t = null; } }, true);
    root.addEventListener("pointerup", function () { if (t) { clearTimeout(t); t = null; } }, true);
    root.addEventListener("pointercancel", function () { if (t) { clearTimeout(t); t = null; } }, true);
  }

  function listHTML() {
    var u = GML.current();
    if (S.viewUid) return profileHTML();
    if (u) {
      var _need = [];
      (S.dms || []).forEach(function (d) { (d.users || []).forEach(function (x) { if (x !== u.uid) _need.push(x); }); });
      (S.friends || []).forEach(function (f) { _need.push(f.from === u.uid ? f.to : f.from); });
      (S.dir || []).forEach(function (d) { if (d.id !== u.uid) _need.push(d.id); });
      if (_need.length) {
        ensureNames(_need).then(function (ch) {
          if (ch) { var _b = document.getElementById("chatwrap"); if (_b && !S.viewUid) render(_b); }
        });
      }
    }
    if (!u) return '<div class="empty">سجّل دخولك من «حسابي» الأول عشان تدخل الشات.</div>';
    var h = "";
    if (S.err) h += '<div class="autherr">' + esc(S.err) + '</div>';
    h += '<button class="rowlink" data-chat="open-g"><span>الغرفة العامة</span><span class="rv">‹</span></button>';
    var _hidAll = lsGet(hideKey(u.uid), []);
    var _roomsShown = S.rooms.filter(function (r) { return _hidAll.indexOf("r_" + r.id) < 0; });
    var _dmsShown = (S.dms || []).filter(function (d) { return _hidAll.indexOf(d.id) < 0; });
    if (_roomsShown.length || _dmsShown.length) {
      h += '<header class="sech" style="margin-top:14px"><h2>المحادثات (' + ar(_roomsShown.length + _dmsShown.length) + ')</h2><span class="line"></span></header>';
      var _hid = lsGet(hideKey(u.uid), []);
      h += _roomsShown.map(function (r) {
        var lk = ((r.locked || r.passHash) ? "🔒 " : "") + (r.pinned ? "📌 " : "");
        var th = r.img ? '<img class="roomth" src="' + String(r.img).replace(/"/g, "&quot;") + '" alt="">' : '';
        return '<div class="row2"><button class="rowlink rowmain" data-long="r_' + esc(r.id) + '" data-longtitle="' + esc(roomName(r)) + '" data-chat="open-r" data-id="' + esc(r.id) + '">' + th + '<span>' + lk + esc(roomName(r)) + '</span></button>' +
          '<button class="rowprof" data-msgmenu2="r_' + esc(r.id) + '" aria-label="خيارات">⋯</button></div>';
      }).join("");
    }
    var hidden = lsGet(hideKey(u.uid), []);
    var dms = (S.dms || []).filter(function (d) { return hidden.indexOf(d.id) < 0; });
    dms.sort(function (a, b) {
      var pa = isPinned(u.uid, a.id) ? 1 : 0, pb = isPinned(u.uid, b.id) ? 1 : 0;
      if (pa !== pb) return pb - pa;
      return String(b.upd || "") < String(a.upd || "") ? -1 : 1;
    });
    if (dms.length) {
      h += dms.map(function (d) {
        var other = (d.users || []).filter(function (x) { return x !== u.uid; })[0] || "";
        var pin = (isPinned(u.uid, d.id) ? "📌 " : "") + (isMuted(u.uid, d.id) ? "🔕 " : "");
        return '<div class="row2"><button class="rowlink rowmain" data-long="' + esc(d.id) + '" data-longtitle="' + esc(nameOf(other)) + '" data-chat="open-d" data-id="' + esc(d.id) + '"><span>' + pin + esc(nameOf(other)) + '</span></button>' +
          '<button class="rowprof" data-msgmenu2="' + esc(d.id) + '" aria-label="خيارات">⋯</button></div>';
      }).join("");
    }
    var fr = S.friends || [];
    if (fr.length) {
      h += '<header class="sech" style="margin-top:14px"><h2>أصدقاء (' + ar(fr.length) + ')</h2><span class="line"></span></header>';
      h += fr.map(function (f) {
        var other = f.from === u.uid ? f.to : f.from;
        var st = f.status === "accepted" ? "" : (f.status === "pending" ? " · طلب معلّق" : "");
        return '<div class="row2"><button class="rowlink rowmain" data-long="f_' + esc(other) + '" data-longtitle="' + esc(nameOf(other)) + '" data-chat="dm" data-id="' + esc(other) + '">' + avOf(other) + '<span>' + esc(nameOf(other)) + st + '</span><span class="rv">‹</span></button>' +
          '<button class="rowprof" data-prof="' + esc(other) + '" aria-label="الملف الشخصي">ملف</button></div>';
      }).join("");
    }
    var dir = allMembers(u.uid, fr);
    if (dir.length) {
      var dq = nzMemberQ(S.mq);
      var shown = dir.filter(function (d) { return !dq || String(nameOf(d.id)).indexOf(dq) >= 0; });
      h += '<header class="sech" style="margin-top:14px"><h2>الأعضاء (' + ar(dir.length) + ')</h2><span class="line"></span></header>';
      h += '<div class="searchbox msearch"><input id="msearch" type="search" placeholder="ابحث بالاسم…" value="' + esc(S.mq || "") + '" aria-label="بحث في الأعضاء"></div>';
      h += '<div class="mlist">' + (shown.length ? shown.map(function (d) {
        return '<button class="rowlink" data-prof="' + esc(d.id) + '">' + avOf(d.id) + '<span>' + esc(nameOf(d.id)) + '</span><span class="rv">‹</span></button>';
      }).join("") : '<div class="empty">مفيش نتايج</div>') + '</div>';
    }
    if (!S.rooms.length && !S.dms.length && !fr.length) h += '<div class="empty">مفيش غرف ظاهرة للحساب ده. لو لسه عضو جديد، استنى تفعيل الشات من الإدارة.</div>';
    h += '<div style="font-size:10px;color:#5d6a83;text-align:center;margin:14px 0 4px">نسخة البناء: ' + (window.GM_BUILD || "?") + '</div>';
    return h;
  }

  // ---------- صور ----------
  var IMG_MAX = 250000;
  function procImg(file) {
    return new Promise(function (res) {
      if (!file) return res({ err: "مفيش صورة" });
      if (!/^image\//.test(file.type)) return res({ err: "الملف مش صورة" });
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var w = im.width, h = im.height, mx = 960;
          if (w > mx) { h = Math.round(h * mx / w); w = mx; }
          var c = document.createElement("canvas");
          c.width = w; c.height = h;
          c.getContext("2d").drawImage(im, 0, 0, w, h);
          var q = 0.72, out = c.toDataURL("image/jpeg", q);
          var tries = 0;
          while (out.length > IMG_MAX && tries < 6) {
            q -= 0.1; tries++;
            if (q < 0.3) { w = Math.round(w * 0.75); h = Math.round(h * 0.75); c.width = w; c.height = h; c.getContext("2d").drawImage(im, 0, 0, w, h); q = 0.6; }
            out = c.toDataURL("image/jpeg", q);
          }
          if (out.length > IMG_MAX) return res({ err: "الصورة كبيرة — جرّب صورة أصغر" });
          res({ data: out, w: w, h: h });
        };
        im.onerror = function () { res({ err: "مش قادر أقرا الصورة" }); };
        im.src = fr.result;
      };
      fr.onerror = function () { res({ err: "مش قادر أقرا الملف" }); };
      fr.readAsDataURL(file);
    });
  }
  function procRoomImg(file) {
    return new Promise(function (res) {
      if (!file || !/^image\//.test(file.type)) return res({ err: "اختار صورة" });
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var side = Math.min(im.width, im.height);
          var sx = (im.width - side) / 2, sy = (im.height - side) / 2;
          var c = document.createElement("canvas");
          c.width = 256; c.height = 256;
          c.getContext("2d").drawImage(im, sx, sy, side, side, 0, 0, 256, 256);
          var q = 0.8, out = c.toDataURL("image/jpeg", q), t = 0;
          while (out.length > 30000 && t < 5) { q -= 0.12; t++; out = c.toDataURL("image/jpeg", q); }
          if (out.length > 30000) return res({ err: "الصورة كبيرة — جرّب صورة تانية" });
          res({ data: out });
        };
        im.onerror = function () { res({ err: "مش قادر أقرا الصورة" }); };
        im.src = fr.result;
      };
      fr.onerror = function () { res({ err: "مش قادر أقرا الملف" }); };
      fr.readAsDataURL(file);
    });
  }
  function onRoomImgFile(file) {
    return procRoomImg(file).then(function (r) {
      if (r.err) { if (window.GM) GM.toast(r.err); return false; }
      if (window.__gmRoomImgHook) window.__gmRoomImgHook(r.data);
      return true;
    });
  }

  function openFull(src) {
    var d = document.createElement("div");
    d.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.92);z-index:10000;display:flex;align-items:center;justify-content:center";
    d.innerHTML = '<img src="' + String(src).replace(/"/g, "&quot;") + '" style="max-width:100%;max-height:100%">';
    d.addEventListener("click", function () { d.remove(); });
    document.body.appendChild(d);
  }
  function pickImg() {
    var f = document.getElementById("chatifile");
    if (f) { f.removeAttribute("data-for"); f.click(); }
  }
  function onImgFile(file) {
    return procImg(file).then(function (r) {
      if (r.err) { if (window.GM) GM.toast(r.err); return false; }
      if (!S.pendingImgs) S.pendingImgs = [];
      if (S.pendingImgs.length >= 6) { if (window.GM) GM.toast("٦ صور كحد أقصى"); return false; }
      S.pendingImgs.push(r.data);
      S.pendingImg = "";
      var b = document.getElementById("chatwrap"); if (b) render(b);
      return true;
    });
  }

  // ---------- منشن ----------
  function mentionPool() {
    var out = [], seen = {};
    var r = S.room ? roomById(S.room) : null;
    var ids = r ? (r.members || []) : [];
    if (S.dm) {
      ids = (S.dm.split("_") || []).filter(function (x) { return x !== myUid(); });
    }
    if (!ids.length) { ids = (S.dir || []).map(function (x) { return x.id; }).slice(0, 30); }
    ids.forEach(function (id) {
      if (!id || seen[id] || id === myUid()) return;
      var nm = nameOf(id);
      if (!nm || nm === "عضو") return;
      seen[id] = 1; out.push({ id: id, name: nm });
    });
    return out;
  }
  function linkify(t) {
    return String(t).replace(/(https?:\/\/[^\s<>"]+)/g, function (u) {
      return '<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + u + '</a>';
    });
  }
  function isMsgAdmin(m) {
    if (gAdm()) return true;
    if (!S.room) return false;
    var r = roomById(S.room);
    if (!r) return false;
    if (r.by && r.by === m.uid) return true;
    return adminPerms(r, m.uid).length > 0;
  }
  function msgLimit() { return 500; }   /* القواعد بترفض أي نص أكبر من ٥٠٠ حرف (msgOk) */
  function avOf(uid, sz) {
    return (window.GM && GM.avHTML) ? GM.avHTML(uid, nameOf(uid), sz) : "";
  }
  var AVO = null;
  function wireAv(root) {
    if (!window.GM || !GM.loadAv) return;
    var els = (root || document).querySelectorAll("[data-av]");
    if (!els.length) return;
    function push(ids, u) { if (u && ids.indexOf(u) < 0 && ids.length < 100) ids.push(u); }
    if (!("IntersectionObserver" in window)) {
      var ids = []; for (var i = 0; i < els.length; i++) push(ids, els[i].getAttribute("data-av"));
      if (ids.length) GM.loadAv(ids);
      return;
    }
    if (!AVO) AVO = new IntersectionObserver(function (ents) {
      var ids = [];
      ents.forEach(function (e) {
        if (!e.isIntersecting) return;
        AVO.unobserve(e.target);
        push(ids, e.target.getAttribute("data-av"));
      });
      if (ids.length) GM.loadAv(ids);
    }, { rootMargin: "120px" });
    for (var k = 0; k < els.length; k++) AVO.observe(els[k]);
  }
  function renderText(m) {
    var _raw = String(m.text || "");
    var _mk = mediaMarker(_raw);
    if (_mk) {
      var _u2 = _mk.url.replace(/"/g, "&quot;");
      var _before = _raw.slice(0, _raw.lastIndexOf(_mk.kind + ":" + _mk.url)).trim();
      var _media = (_mk.kind === "img")
        ? '<img class="cmimg" src="' + _u2 + '" data-full="' + _u2 + '" alt="\u0635\u0648\u0631\u0629" loading="lazy" onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'inline-block\'"><a class="chatnote" href="' + _u2 + '" target="_blank" rel="noopener" style="display:none">\u0641\u062a\u062d \u0627\u0644\u0635\u0648\u0631\u0629 \u2197</a>'
        : '<audio class="cmaudio" controls preload="metadata" src="' + _u2 + '"></audio>';
      return _media + (_before ? renderText({ text: _before, mentions: m.mentions }) : "");
    }
    if (_raw.indexOf("\u21aa ") === 0) {
      var _i = _raw.indexOf("\n");
      var _q = _i >= 0 ? _raw.slice(0, _i) : _raw;
      var _rest = _i >= 0 ? _raw.slice(_i + 1) : "";
      return '<div class="dmq" style="border-inline-start:3px solid #e6b95c;padding:2px 8px;margin:0 0 5px;color:#aab6cc;font-size:12.5px;background:rgba(230,185,92,.07);border-radius:6px">' +
        linkify(esc(_q)) + '</div>' + (_rest ? renderText({ text: _rest }) : "");
    }
    var t = esc(m.text || "");
    var ms = m.mentions || [];
    if (!ms || !ms.length) return linkify(t);
    ms.forEach(function (uid) {
      if (!uid) return;
      var nm = nameOf(uid);
      if (!nm) return;
      var needle = "@" + esc(nm);
      if (t.indexOf(needle) < 0) return;
      t = t.split(needle).join('<button class="mnm" data-prof="' + esc(uid) + '">' + needle + '</button>');
    });
    return linkify(t);
  }
  function wireMentions() {
    var inp = document.getElementById("chatin");
    var box = document.getElementById("menc");
    if (!inp || !box || inp.__mn) return;
    inp.__mn = 1;
    function hide() { box.style.display = "none"; box.innerHTML = ""; }
    function ctx() {
      var pos = inp.selectionStart == null ? inp.value.length : inp.selectionStart;
      var upto = inp.value.slice(0, pos);
      var at = upto.lastIndexOf("@");
      if (at < 0) return null;
      var frag = upto.slice(at + 1);
      if (/\s/.test(frag)) return null;
      return { at: at, q: frag };
    }
    function show() {
      var c = ctx();
      if (!c) { hide(); return; }
      var q = c.q.trim();
      var list = mentionPool().filter(function (x) { return !q || x.name.indexOf(q) >= 0; }).slice(0, 30);
      if (!list.length) { hide(); return; }
      box.innerHTML = list.map(function (x) {
        return '<button class="mencrow" data-mn="' + esc(x.id) + '" data-mnname="' + esc(x.name) + '">' + esc(x.name) + '</button>';
      }).join("");
      box.style.display = "block";
    }
    inp.addEventListener("input", show);
    inp.addEventListener("keyup", function (ev) { if (ev.key === "@") show(); });
    inp.addEventListener("blur", function () { setTimeout(hide, 180); });
    box.addEventListener("mousedown", function (ev) {
      var b = ev.target.closest("[data-mn]");
      if (!b) return;
      ev.preventDefault();
      var c = ctx(); if (!c) return;
      var name = b.getAttribute("data-mnname");
      var uid = b.getAttribute("data-mn");
      var pos = inp.selectionStart == null ? inp.value.length : inp.selectionStart;
      inp.value = inp.value.slice(0, c.at) + "@" + name + " " + inp.value.slice(pos);
      S.mchosen[name] = uid;
      hide();
      inp.focus();
      var np = c.at + name.length + 2;
      try { inp.setSelectionRange(np, np); } catch (e) { }
    });
  }

  function roomObjGlobal(id) { return (S.rooms || []).filter(function (x) { return x.id === id; })[0] || null; }
  function passHTML() {
    var r = roomById(S.passRoom) || {};
    return '<div class="chathead"><button class="chatback" data-chat="back" aria-label="رجوع">›</button><b>' + esc(roomName(r)) + '</b></div>' +
      '<div class="chatnote">🔒 الغرفة محمية — اكتب الباسورد.</div>' +
      (S.err ? '<div class="autherr">' + esc(S.err) + '</div>' : '') +
      '<div class="chatform"><input id="chatpass" type="password" maxlength="60" placeholder="الباسورد" aria-label="باسورد الغرفة">' +
      '<button class="chatsend" data-chat="roompass">دخول</button></div>';
  }

  function convoHTML() {
    var u = GML.current();
    var title = S.dm ? "محادثة خاصة" : (S.room ? (S.rooms.filter(function (r) { return r.id === S.room; })[0] || {}).name || "غرفة" : "الغرفة العامة");
    var _other = "";
    if (S.dm) { _other = ((S.dm.split("_") || []).filter(function (x) { return x !== (u ? u.uid : ""); })[0]) || ""; }
    var _t = esc(title);
    if (S.dm && _other) _t = '<button class="chatname" data-prof="' + esc(_other) + '">' + esc(nameOf(_other)) + '</button>';
    var _rimg = (S.room && roomObjGlobal(S.room) && roomObjGlobal(S.room).img) ? '<img class="chatrimg" src="' + String(roomObjGlobal(S.room).img).replace(/"/g, "&quot;") + '" alt="">' : '';
    var h = '<div class="chathead"><button class="chatback" data-chat="back" aria-label="رجوع">›</button>' + _rimg + '<b>' + _t + '</b>' +
      ((S.room || S.general) && (roomMgr() || isOwnerUid()) ? '<button class="chatmgr" data-chat="roommgr" data-id="' + esc(S.room || "general") + '" aria-label="إعدادات الغرفة" title="إعدادات الغرفة">⚙</button>' : '') + '</div>';
    if (S.err) h += '<div class="autherr">' + esc(S.err) + '</div>';
    h += '<div class="chatmsgs" id="chatmsgs">';
    if (!S.msgs.length) h += '<div class="empty">مفيش رسائل لسه.</div>';
    S.msgs.forEach(function (m) {
      var me = u && m.uid === u.uid;
      var rp = replyOf(m);
      h += '<div class="cm' + (me ? " me" : "") + '" data-msg="' + esc(m.id) + '" data-long-msg="1" data-muid="' + esc(m.uid) + '" data-mtext="' + esc(m.text || "") + '">' +
        '<button class="cmav' + (isMsgAdmin(m) ? " cmav-adm" : "") + '" data-prof="' + esc(m.uid) + '" aria-label="' + esc(nameOf(m.uid)) + '">' + avOf(m.uid, 30) + '</button>' +
        '<div class="cmcol">' +
        (rp ? '<button class="cmq" data-jump="' + esc(rp.id) + '"><b>' + esc(rp.name || "عضو") + '</b><span>' + esc(rp.text || "") + '</span></button>' : '') +
        (function () {
          var list = (m.imgs && m.imgs.length) ? m.imgs : (m.img ? [m.img] : []);
          if (!list.length) return '';
          if (list.length === 1) return '<img class="cmimg" src="' + String(list[0]).replace(/"/g, "&quot;") + '" data-full="' + String(list[0]).replace(/"/g, "&quot;") + '" alt="صورة" onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'inline-block\'"><a class="chatnote" href="' + String(list[0]).replace(/"/g, "&quot;") + '" target="_blank" rel="noopener" style="display:none">فتح الصورة ↗</a>';
          return '<div class="cmgrid">' + list.map(function (u2) {
            return '<img class="cmimg g" src="' + String(u2).replace(/"/g, "&quot;") + '" data-full="' + String(u2).replace(/"/g, "&quot;") + '" alt="صورة">';
          }).join("") + '</div>';
        })() +
        (m.audio ? '<audio class="cmaudio" controls preload="metadata" src="' + String(m.audio).replace(/"/g, "&quot;") + '"></audio>' : '') +
        '<div class="cmb">' + renderText(m) + '</div>' +
        '<span class="cmt">' + fmt(m.ts) + (m.editedAt ? " · اتعدّلت" : "") + '</span>' +
        '<button class="cmmore" data-msgmenu="' + esc(m.id) + '" aria-label="خيارات الرسالة">⋯</button></div></div>';
    });
    h += '</div>';
    var me = u ? u.uid : "";
    var roomObj = S.room ? (S.rooms.filter(function (r) { return r.id === S.room; })[0] || {}) : null;
    var inRoom = !roomObj || roomObj.open === true || (roomObj.members || []).indexOf(me) >= 0 || canManage(roomObj);
    var locked = !!(roomObj && roomObj.locked);
    if (!u) {
      h += '<div class="chatnote">سجّل دخولك عشان تكتب.</div>';
    } else if (!inRoom) {
      h += '<div class="chatnote">الكتابة في الغرفة دي للأعضاء بس — اطلب الانضمام من الإدارة.</div>';
    } else if ((locked && !roomMgr()) || (roomObj && roomObj.allowText === false && !roomMgr())) {
      h += '<div class="chatnote" id="roomnote">الكتابة مقفولة دلوقتي.</div>';
    } else {
      if (S.reply) {
        h += '<div class="cmrep"><span>رد على <b>' + esc(S.reply.name || nameOf(S.reply.uid)) + '</b>: ' + esc((S.reply.text || "").slice(0, 60)) + '</span>' +
          '<button class="cmrx" data-chat="replyx" aria-label="إلغاء الرد">×</button></div>';
      }
      h += '<div class="menc" id="menc" style="display:none"></div>';
      var _pimgs = (S.pendingImgs || []).slice();
      if (_pimgs.length) {
        h += '<div class="cmprevrow">' + _pimgs.map(function (u3, i3) {
          return '<span class="cmimgprev"><img src="' + String(u3).replace(/"/g, "&quot;") + '" alt=""><button class="cmrx" data-imgx="' + i3 + '" aria-label="إلغاء الصورة">×</button></span>';
        }).join("") + '</div>';
      }
      var imgOk = !(roomObj && roomObj.allowImages === false && !roomMgr());
      var voiceOk = !(roomObj && roomObj.allowVoice === false && !roomMgr()) && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && typeof MediaRecorder !== "undefined";
      if (S.recPrev) {
        h += '<div class="cmprevbar"><audio controls preload="metadata" src="' + String(S.recPrev.url).replace(/"/g, "&quot;") + '"></audio>' +
          '<button class="btn sm" data-chat="recsend">\u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u062a\u0633\u062c\u064a\u0644</button>' +
          '<button class="btn ghost sm" data-chat="reccancel">\u0625\u0644\u063a\u0627\u0621</button></div>';
      }
      if (S.upState) h += '<div class="chatnote" id="upnote">' + esc(S.upState) + '</div>';
      h += (S.rec && S.rec.on
        ? '<div class="chatform recbar"><span class="recDot"></span><span id="rectime">٠:٠٠</span>' +
          '<button class="btn ghost sm" data-chat="recstop">إرسال</button>' +
          '<button class="btn ghost sm" data-chat="reccancel">إلغاء</button></div>'
        : '<div class="chatform">' + (voiceOk ? '<button class="chatic" data-chat="rec" aria-label="تسجيل صوتي">🎤</button>' : '') +
          (imgOk ? '<button class="chatic" data-chat="pickimg" aria-label="صورة">🖼</button>' : '') +
        '<input id="chatin" type="text" maxlength="' + msgLimit() + '" placeholder="اكتب رسالة… (@ للمنشن)" aria-label="رسالة">' +
        '<button class="chatsend" data-chat="send"' + (S.busy ? " disabled" : "") + '>إرسال</button></div>') +
        '<input type="file" id="chatifile" accept="image/*" style="display:none">';
    }
    return h;
  }

  function render(mount) {
    if (!mount) return;
    var wide = !!(window.matchMedia && window.matchMedia("(min-width:900px)").matches);
    var inConvo = !!(S.room || S.dm || S.viewUid || S.passRoom || S.general);
    if (wide && inConvo) {
      var _v = S.viewUid; S.viewUid = "";
      var _left = listHTML();
      S.viewUid = _v;
      mount.innerHTML = '<section class="b chatwrap"><div class="chat2col"><div class="chatcol"><header class="chatcolh">المحادثات</header>' + _left + '</div>' +
        '<div class="chatcol2">' + (S.passRoom ? passHTML() : (S.viewUid ? profileHTML() : convoHTML())) + '</div></div></section>';
    } else {
      mount.innerHTML = '<section class="b chatwrap">' + (S.passRoom ? passHTML() : (S.viewUid ? profileHTML() : (S.room || S.dm || S.general ? convoHTML() : listHTML()))) + '</section>';
    }
    var box = document.querySelector("#chatmsgs");
    if (box) box.scrollTop = box.scrollHeight;
    wireLongPress();
    wireMsgPress();
    wireMenus();
    wireMentions();
    wireAv(mount);
  }

  function openDmWith(uid) {
    var u = GML.current(); if (!u || !uid) return Promise.resolve();
    var id = [u.uid, uid].sort().join("_");
    S.dm = id; S.room = ""; S.general = false; S.msgs = []; S.err = ""; S.reply = null;
    return loadMsgs();
  }

  function openRoom(id) {
    var r = id ? roomById(id) : null;
    if (r && needPass(r)) { S.passRoom = id; S.room = ""; S.dm = ""; S.general = false; S.msgs = []; S.err = ""; return Promise.resolve(); }
    S.passRoom = ""; S.room = id || ""; S.dm = ""; S.general = !id; S.msgs = []; S.err = ""; S.reply = null; return loadMsgs();
  }
  function tryPass(pw) {
    var rid = S.passRoom, r = roomById(rid);
    if (!r) return Promise.resolve(false);
    return sha256(pw).then(function (h) {
      if (h && h === String(r.passHash)) { setUnlocked(rid); S.passRoom = ""; return openRoom(rid).then(function () { return true; }); }
      S.err = "الباسورد غلط";
      var b = document.getElementById("chatwrap"); if (b) render(b);
      return false;
    });
  }
  function openDm(id) { S.dm = id || ""; S.room = ""; S.general = false; S.msgs = []; S.err = ""; return loadMsgs(); }
  function back() { S.room = ""; S.dm = ""; S.general = false; S.msgs = []; S.err = ""; return Promise.all([loadRooms(), loadDms()]); }

  // ---------- شيت الرسالة: رد / تعديل / حذف / نسخ ----------
  function openMsgSheet(id) {
    var m = msgById(id);
    if (!m) return;
    var u = GML.current(); if (!u) return;
    var mine = m.uid === u.uid;
    var canDel = mine || gAdm() || hasPerm("delmsg");
    closeSheet();
    var d = document.createElement("div");
    d.id = "chatsheet";
    d.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:flex-end";
    d.innerHTML = '<div style="width:100%;background:#0d1324;border-radius:18px 18px 0 0;padding:14px">' +
      '<div style="font-size:12px;color:#98a2b8;margin-bottom:10px">' + esc(nameOf(m.uid)) + ' · ' + fmt(m.ts) + '</div>' +
      '<div class="chatnote" id="msgnote">' + esc(String(m.text || "").slice(0, 90)) + '</div>' +
      '<button class="btn wide" data-m="reply">رد</button>' +
      (mine ? '<button class="btn ghost wide" data-m="edit" style="margin-top:8px">تعديل</button>' : '') +
      '<button class="btn ghost wide" data-m="copy" style="margin-top:8px">نسخ النص</button>' +
      (canDel ? '<button class="btn ghost wide" data-m="del" style="margin-top:8px;color:#ff8a8a">حذف</button>' : '') +
      '<div id="msgeditwrap" style="display:none;margin-top:10px">' +
      '<input id="msgedit" class="mgin" type="text" maxlength="500" value="' + esc(m.text || "") + '" aria-label="نص الرسالة">' +
      '<button class="btn sm wide" data-m="save" style="margin-top:8px">حفظ التعديل</button></div>' +
      '<button class="btn ghost wide" data-m="cancel" style="margin-top:8px">إغلاق</button></div>';
    d.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-m]");
      if (!b) { if (ev.target === d) closeSheet(); return; }
      var a = b.getAttribute("data-m");
      var note = document.getElementById("msgnote");
      if (a === "cancel") { closeSheet(); return; }
      if (a === "reply") {
        S.reply = { id: m.id, uid: m.uid, text: String(m.text || "").slice(0, 120), name: nameOf(m.uid) };
        closeSheet();
        var bx = document.getElementById("chatwrap"); if (bx) render(bx);
        var inp = document.getElementById("chatin"); if (inp) inp.focus();
        return;
      }
      if (a === "edit") {
        var w = document.getElementById("msgeditwrap");
        if (w) w.style.display = "block";
        var f = document.getElementById("msgedit"); if (f) f.focus();
        return;
      }
      if (a === "copy") {
        var tx = String(m.text || "");
        if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(tx); }
        if (note) note.textContent = "اتنسخ";
        return;
      }
      if (a === "save") {
        var nv = String((document.getElementById("msgedit") || {}).value || "").trim().slice(0, 500);
        if (!nv) { if (note) note.textContent = "اكتب نصاً أو احذف الرسالة"; return; }
        GML.commit([{
          update: { name: GML.dn(msgPath(m.id)), fields: { text: GML.sv(nv) } },
          updateMask: { fieldPaths: ["text"] },
          updateTransforms: [{ fieldPath: "editedAt", setToServerValue: "REQUEST_TIME" }]
        }]).then(function (x) {
          if (!x || x.ok === false) { if (note) note.textContent = "تعذر التعديل (رمز " + ((x && x.status) || "?") + ")"; return; }
          closeSheet();
          return loadMsgs().then(function () { var bb = document.getElementById("chatwrap"); if (bb) render(bb); });
        });
        return;
      }
      if (a === "del") {
        if (!window.confirm("هتتمسح الرسالة دي — متأكد؟")) return;
        GML.fs("DELETE", "/" + msgPath(m.id)).then(function (x) {
          if (!x || x.ok === false) { if (note) note.textContent = "تعذر الحذف (رمز " + ((x && x.status) || "?") + ")"; return; }
          closeSheet();
          return loadMsgs().then(function () { var bb = document.getElementById("chatwrap"); if (bb) render(bb); });
        });
        return;
      }
    });
    document.body.appendChild(d);
  }
  function jumpTo(id) {
    var el = document.querySelector('[data-msg="' + String(id).replace(/"/g, "") + '"]');
    if (!el) return false;
    el.scrollIntoView({ block: "center" });
    el.classList.add("cmhl");
    setTimeout(function () { el.classList.remove("cmhl"); }, 1600);
    return true;
  }
  function wireMenus() {
    var root = document.querySelector("#chatwrap");
    if (!root || root.__mn2) return;
    root.__mn2 = 1;
    root.addEventListener("click", function (ev) {
      var m1 = ev.target.closest("[data-msgmenu]");
      if (m1) { ev.preventDefault(); ev.stopPropagation(); openMsgSheet(m1.getAttribute("data-msgmenu")); return; }
      var m2 = ev.target.closest("[data-msgmenu2]");
      if (m2) { ev.preventDefault(); ev.stopPropagation(); openSheet(m2.getAttribute("data-msgmenu2"), ""); return; }
    }, true);
  }

  function wireMsgPress() {
    var root = document.querySelector("#chatmsgs");
    if (!root || root.__mp) return;
    root.__mp = 1;
    var t = null, moved = false, held = false;
    function inner(el) {
      return el.closest("[data-jump],[data-prof],[data-full],a,button:not(.cmmore)");
    }
    root.addEventListener("pointerdown", function (ev) {
      var el = ev.target.closest("[data-long-msg]");
      if (!el) return;
      if (inner(ev.target) && !ev.target.closest(".cmmore")) return;
      moved = false; held = false;
      t = setTimeout(function () { if (!moved) { held = true; openMsgSheet(el.getAttribute("data-msg")); } }, 450);
    }, true);
    root.addEventListener("pointermove", function () { moved = true; if (t) { clearTimeout(t); t = null; } }, true);
    root.addEventListener("pointerup", function (ev) {
      if (t) { clearTimeout(t); t = null; }
      if (held) { held = false; return; }
      var el = ev.target.closest("[data-long-msg]");
      if (!el || moved) return;
      if (inner(ev.target) && !ev.target.closest(".cmmore")) return;
      openMsgSheet(el.getAttribute("data-msg"));
    }, true);
    root.addEventListener("pointercancel", function () { if (t) { clearTimeout(t); t = null; } }, true);
    root.addEventListener("contextmenu", function (ev) {
      if (ev.target.closest("[data-long-msg]")) ev.preventDefault();
    });
  }

  // ---------- شيت إدارة الغرفة ----------
  function gameList() {
    var arr = (window.GM && GM.catalogGames) ? GM.catalogGames() : [];
    return arr.map(function (g) { return g && g.name ? g.name : ""; }).filter(Boolean);
  }
  var RPERMS = [["edit", "تعديل الاسم والصور"], ["msg", "حذف/تعديل رسائل الآخرين"], ["members", "إضافة وإزالة أعضاء"], ["lock", "قفل الكتابة/الصور/الصوت"], ["pin", "تثبيت رسالة"]];
  function openRoomMgr(rid) {
    var r0 = roomById(rid) || (rid === "general" ? { id: "general", name: "الغرفة العامة", open: true, allowText: true, allowImages: true, allowVoice: true } : null);
    if (!r0 || !canManage(r0)) return;
    closeSheet();
    var me = myUid();
    var D = {
      name: roomName(r0),
      img: r0.img || "",
      open: !!r0.open,
      locked: !!r0.locked,
      pinned: !!r0.pinned,
      allowText: r0.allowText !== false,
      allowImages: r0.allowImages !== false,
      allowVoice: r0.allowVoice !== false,
      game: r0.game || "",
      passNew: "",
      passRemove: false,
      members: (r0.members || []).slice(),
      admins: (function () {
        var a = r0.admins, o = {};
        if (a && Object.prototype.toString.call(a) === "[object Array]") { a.forEach(function (u) { o[u] = ["edit", "msg", "members", "lock", "pin"]; }); return o; }
        if (a && typeof a === "object") {
          Object.keys(a).forEach(function (u) { var v = adminPerms(r0, u); if (v.length) o[u] = v.slice(); });
        }
        return o;
      })()
    };
    var dirty = false;
    var selAdd = {}, selDel = {};
    var d = document.createElement("div");
    d.id = "chatsheet";
    d.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:flex-end";
    d.innerHTML = '<div id="mgbody" style="width:100%;max-height:90vh;overflow:auto;background:#0d1324;border-radius:18px 18px 0 0;padding:14px">' +
      '<div style="font-size:13px;color:#e6b95c;margin-bottom:6px">إدارة الغرفة</div>' +
      '<div class="chatnote" id="roomnote"></div>' +
      '<div class="mgsec">صورة الغرفة</div>' +
      '<div class="mgrow" id="imgrow"></div>' +
      '<div class="mgsec">اسم الغرفة</div>' +
      '<div class="mgrow"><input id="rmname" class="mgin" type="text" maxlength="40" aria-label="اسم الغرفة"></div>' +
      '<div class="mgsec">اللعبة</div>' +
      '<div class="mgrow"><input id="rmgame" class="mgin" type="text" placeholder="اسم اللعبة (من كتالوج الألعاب)" aria-label="اللعبة"></div>' +
      '<div id="gameres"></div>' +
      '<div class="mgsec">الباسورد</div>' +
      '<div class="mgrow"><input id="rmpass" class="mgin" type="password" maxlength="60" placeholder="باسورد جديد (سيبها فاضية لو مش عايز تغيّر)" aria-label="باسورد الغرفة"></div>' +
      '<div id="passstate"></div>' +
      '<div class="mgsec">الظهور والكتابة</div>' +
      '<div id="togs"></div>' +
      '<div class="mgsec">الأعضاء (<span id="memcount">٠</span>)</div>' +
      '<div id="memlist"></div>' +
      '<button class="btn ghost wide" data-mg="delsel" style="margin-top:8px">إزالة المحددين</button>' +
      '<div class="mgsec">إضافة أعضاء</div>' +
      '<input id="rmsearch" class="mgin" type="text" placeholder="ابحث بالاسم…" aria-label="بحث">' +
      '<div id="candlist"></div>' +
      '<button class="btn wide" data-mg="addsel" style="margin-top:8px">إضافة المحددين</button>' +
      '<button class="btn wide" data-mg="save" style="margin-top:14px">حفظ</button>' +
      (canDelete(r0) ? '<button class="btn ghost wide" data-mg="del" style="margin-top:8px;color:#ff8a8a">حذف الغرفة</button>' : '') +
      '<button class="btn ghost wide" data-mg="cancel" style="margin-top:8px">إغلاق</button></div>';
    document.body.appendChild(d);
    var body = d.querySelector("#mgbody");

    function note(msg, bad) { var el = d.querySelector("#roomnote"); if (el) { el.textContent = msg; el.className = "chatnote" + (bad ? " bad" : ""); } }
    function mark() { dirty = true; }
    function cnt(o) { return Object.keys(o).length; }

    function paint() {
      d.querySelector("#imgrow").innerHTML =
        (D.img ? '<img class="mgimg" src="' + D.img.replace(/"/g, "&quot;") + '" alt="">' : '<span class="chatnote" style="margin:0">مفيش صورة</span>') +
        '<button class="btn sm" data-mg="pickimg">' + (D.img ? "تغيير" : "اختيار") + '</button>' +
        (D.img ? '<button class="rowprof" data-mg="delimg">حذف</button>' : '');
      d.querySelector("#rmname").value = D.name;
      var gi = d.querySelector("#rmgame"); if (gi) gi.value = D.game || "";
      var gr = d.querySelector("#gameres");
      if (gr) {
        var gq = String(D.game || "").trim();
        var gl = gameList().filter(function (g) { return !gq || String(g).indexOf(gq) >= 0; }).slice(0, 6);
        gr.innerHTML = gl.map(function (g) {
          return '<button class="rowlink" data-pickgame="' + esc(g) + '"><span>' + esc(g) + '</span><span class="rv">‹</span></button>';
        }).join("");
      }
      d.querySelector("#rmpass").value = D.passNew;
      d.querySelector("#passstate").innerHTML = D.passRemove
        ? '<div class="chatnote" id="roomnote2">الباسورد هيتشال لما تحفظ</div>'
        : (r0.passHash ? '<div class="chatnote" id="roomnote2">الغرفة عليها باسورد — <button class="rowprof" data-mg="rmpass" style="display:inline-block">إزالة</button></div>' : '');
      var togs = [
        ["open", D.open ? "الغرفة مفتوحة للكل" : "الغرفة خاصة (بالأعضاء)"],
        ["locked", D.locked ? "الكتابة مقفولة" : "الكتابة مفتوحة"],
        ["pinned", D.pinned ? "مثبتة في القايمة" : "مش مثبتة"],
        ["allowText", D.allowText ? "النص مسموح" : "النص مقفول"],
        ["allowImages", D.allowImages ? "الصور مسموحة" : "الصور مقفولة"],
        ["allowVoice", D.allowVoice ? "الصوت مسموح" : "الصوت مقفول"]
      ];
      d.querySelector("#togs").innerHTML = togs.map(function (t) {
        return '<label class="mgpick mgtog"><input type="checkbox" data-tog="' + t[0] + '"' + (D[t[0]] ? " checked" : "") + '><span>' + t[1] + '</span></label>';
      }).join("");
      d.querySelector("#memcount").textContent = ar(D.members.length);
      d.querySelector("#memlist").innerHTML = D.members.length ? D.members.map(function (id) {
        var ps = (D.admins[id] || []);
        var isAd = ps.length > 0;
        return '<div class="row2"><label class="rowlink rowmain mgpick"><input type="checkbox" data-sel-del="' + esc(id) + '"' + (selDel[id] ? " checked" : "") + '>' + avOf(id) +
          '<span>' + (isAd ? "★ " : "") + esc(nameOf(id)) + '</span></label>' +
          (gAdm() ? '<button class="rowprof" data-radm="' + esc(id) + '">' + (isAd ? "صلاحياته" : "أدمن الغرفة") + '</button>' : '') +
          '<button class="rowprof" data-rm1="' + esc(id) + '">إزالة</button></div>';
      }).join("") : '<div class="empty">مفيش أعضاء لسه.</div>';
      var t = String((d.querySelector("#rmsearch") || {}).value || "").trim();
      var list = cands().filter(function (id) { return !t || nameOf(id).indexOf(t) >= 0; });
      d.querySelector("#candlist").innerHTML = list.length ? list.map(function (id) {
        return '<label class="rowlink mgpick"><input type="checkbox" data-sel-add="' + esc(id) + '"' + (selAdd[id] ? " checked" : "") + '>' + avOf(id) + '<span>' + esc(nameOf(id)) + '</span></label>';
      }).join("") : '<div class="empty">مفيش نتايج</div>';
      d.querySelector('[data-mg="addsel"]').textContent = "إضافة المحددين" + (cnt(selAdd) ? " (" + ar(cnt(selAdd)) + ")" : "");
      d.querySelector('[data-mg="delsel"]').textContent = "إزالة المحددين" + (cnt(selDel) ? " (" + ar(cnt(selDel)) + ")" : "");
      wireAv(d);
    }
    function cands() {
      var out = [], seen = {};
      (S.dir || []).forEach(function (x) { if (x && x.id && !seen[x.id] && D.members.indexOf(x.id) < 0) { seen[x.id] = 1; out.push(x.id); } });
      (S.members || []).forEach(function (x) { if (x && x.id && !seen[x.id] && D.members.indexOf(x.id) < 0) { seen[x.id] = 1; out.push(x.id); } });
      return out.slice(0, 60);
    }
    function keep(fn) { var sc = body.scrollTop; fn(); body.scrollTop = sc; }

    function save() {
      var r = r0;
      var patch = {}, n = 0;
      function put(k, v, changed) { if (changed) { patch[k] = v; n++; } }
      put("name", D.name, D.name !== roomName(r));
      put("game", D.game || "", (D.game || "") !== (r.game || ""));
      put("img", D.img, (D.img || "") !== (r.img || ""));
      put("open", D.open, D.open !== !!r.open);
      put("locked", D.locked, D.locked !== !!r.locked);
      put("pinned", D.pinned, D.pinned !== !!r.pinned);
      put("allowText", D.allowText, D.allowText !== (r.allowText !== false));
      put("allowImages", D.allowImages, D.allowImages !== (r.allowImages !== false));
      put("allowVoice", D.allowVoice, D.allowVoice !== (r.allowVoice !== false));
      var memSame = D.members.length === (r.members || []).length && D.members.every(function (x) { return (r.members || []).indexOf(x) >= 0; });
      put("members", { __arr: 1, a: D.members }, !memSame);
      var admKeys = Object.keys(D.admins).filter(function (k) { return (D.admins[k] || []).length; });
      var oldKeys = Object.keys(r.admins || {});
      var admSame = admKeys.length === oldKeys.length && admKeys.every(function (k) {
        var a1 = (D.admins[k] || []).slice().sort().join(","), a2 = adminPerms(r, k).slice().sort().join(",");
        return a1 === a2;
      });
      put("admins", { __map: 1, m: D.admins }, !admSame);
      if (D.passRemove) { patch.passHash = ""; patch.prot = false; n += 2; }
      function finish(passHash) {
        if (passHash) { patch.passHash = passHash; patch.prot = true; n += 2; }
        if (!n) { note("مفيش تغييرات"); if (window.GM && GM.toast) GM.toast("مفيش تغييرات"); dirty = false; return Promise.resolve(true); }
        return roomPatch(rid, patch).then(function (x) {
          if (!x || x.ok === false) { note("تعذر الحفظ (رمز " + ((x && x.status) || "?") + ") — الشاشة مفتوحة، جرّب تاني", true); if (window.GM && GM.toast) GM.toast("تعذر الحفظ — جرّب تاني"); return false; }
          dirty = false;
          D.passNew = ""; D.passRemove = false;
          return loadRooms().then(function () {
            r0 = roomById(rid) || r0;
            note("تم الحفظ ✓");
            if (window.GM && GM.toast) GM.toast("اتحفظ ✓");
            paint();
            if (S.room === rid) { var b = document.getElementById("chatwrap"); if (b) { var ct = b.querySelector("#chatmsgs"); var st = ct ? ct.scrollTop : 0; render(b); var c2 = b.querySelector("#chatmsgs"); if (c2) c2.scrollTop = st; } }
            return true;
          });
        }).catch(function () { note("تعذر الحفظ — جرّب تاني", true); if (window.GM && GM.toast) GM.toast("تعذر الحفظ — جرّب تاني"); return false; });
      }
      if (D.passNew) {
        if (D.passNew.length < 4) { note("الباسورد ٤ حروف على الأقل", true); return Promise.resolve(false); }
        return sha256(D.passNew).then(function (h) {
          if (!h) { note("المتصفح مش بيدعم التشفير هنا", true); return false; }
          return finish(h);
        });
      }
      return finish("");
    }

    function closeWithCheck() {
      if (!dirty) { closeSheet(); return; }
      if (window.confirm("فيه تغييرات مش محفوظة — تحفظ؟")) { save().then(function (ok) { if (ok) closeSheet(); }); }
      else { closeSheet(); }
    }

    d.addEventListener("change", function (ev) {
      var el = ev.target;
      if (!el) return;
      if (el.type === "checkbox" && el.getAttribute("data-tog")) {
        D[el.getAttribute("data-tog")] = el.checked; mark();
        keep(paint); return;
      }
      if (el.type === "checkbox" && el.getAttribute("data-sel-add")) { var a = el.getAttribute("data-sel-add"); if (el.checked) selAdd[a] = 1; else delete selAdd[a]; keep(paint); return; }
      if (el.type === "checkbox" && el.getAttribute("data-sel-del")) { var rm = el.getAttribute("data-sel-del"); if (el.checked) selDel[rm] = 1; else delete selDel[rm]; keep(paint); return; }
    });
    d.addEventListener("input", function (ev) {
      var el = ev.target; if (!el) return;
      if (el.id === "rmname") { D.name = String(el.value || ""); mark(); return; }
      if (el.id === "rmgame") { D.game = String(el.value || ""); mark(); keep(paint); return; }
      if (el.id === "rmpass") { D.passNew = String(el.value || ""); if (D.passNew) D.passRemove = false; mark(); return; }
      if (el.id === "rmsearch") {
        var t = String(el.value || "").trim();
        var list = cands().filter(function (id) { return !t || nameOf(id).indexOf(t) >= 0; });
        keep(function () {
          d.querySelector("#candlist").innerHTML = list.length ? list.map(function (id) {
            return '<label class="rowlink mgpick"><input type="checkbox" data-sel-add="' + esc(id) + '"' + (selAdd[id] ? " checked" : "") + '><span>' + esc(nameOf(id)) + '</span></label>';
          }).join("") : '<div class="empty">مفيش نتايج</div>';
        });
        return;
      }
    });
    d.addEventListener("click", function (ev) {
      var t = ev.target.closest("[data-mg]");
      if (t) {
        var a = t.getAttribute("data-mg");
        if (a === "cancel") { closeWithCheck(); return; }
        if (a === "save") { save(); return; }
        if (a === "pickimg") { var f = document.getElementById("chatifile"); if (f) { f.setAttribute("data-for", "room"); f.click(); } return; }
        if (a === "delimg") { D.img = ""; mark(); keep(paint); return; }
        if (a === "rmpass") { D.passRemove = true; D.passNew = ""; mark(); keep(paint); return; }
        if (a === "addsel") {
          var ids = Object.keys(selAdd);
          if (!ids.length) { note("حدد حد الأول", true); return; }
          ids.forEach(function (x) { if (D.members.indexOf(x) < 0) D.members.push(x); });
          selAdd = {}; mark(); keep(paint); note("اتضافوا — دوس حفظ"); return;
        }
        if (a === "delsel") {
          var ids2 = Object.keys(selDel);
          if (!ids2.length) { note("حدد حد الأول", true); return; }
          D.members = D.members.filter(function (x) { return ids2.indexOf(x) < 0; });
          ids2.forEach(function (x) { delete D.admins[x]; });
          selDel = {}; mark(); keep(paint); note("اتشالوا — دوس حفظ"); return;
        }
        if (a === "del") {
          if (!window.confirm("هتتمسح الغرفة «" + roomName(r0) + "» بكل رسائلها — متأكد؟")) return;
          GML.fs("DELETE", "/rooms/" + rid).then(function (x) {
            if (!x || x.ok === false) { note("تعذر الحذف (رمز " + ((x && x.status) || "?") + ")", true); return; }
            dirty = false; closeSheet(); S.room = ""; S.msgs = [];
            return loadRooms().then(function () { var b = document.getElementById("chatwrap"); if (b) render(b); });
          });
          return;
        }
        return;
      }
      var pg = ev.target.closest("[data-pickgame]");
      if (pg) { D.game = pg.getAttribute("data-pickgame"); mark(); keep(paint); note("اللعبة اتظبطت — دوس حفظ"); return; }
      var ra = ev.target.closest("[data-radm]");
      if (ra) {
        if (!gAdm()) { note("تعيين أدمن الغرفة للأدمن العام بس", true); return; }
        var uid = ra.getAttribute("data-radm");
        var cur = (D.admins[uid] || []).slice();
        var box = document.createElement("div");
        box.id = "permsbox";
        box.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:10001;display:flex;align-items:center;justify-content:center;padding:16px";
        box.innerHTML = '<div style="background:#0d1324;border-radius:16px;padding:14px;width:100%;max-width:340px">' +
          '<div style="font-size:13px;color:#e6b95c;margin-bottom:8px">صلاحيات ' + esc(nameOf(uid)) + '</div>' +
          RPERMS.map(function (p) {
            return '<label class="mgpick" style="margin:6px 0"><input type="checkbox" data-p="' + p[0] + '"' + (cur.indexOf(p[0]) >= 0 ? " checked" : "") + '><span>' + esc(p[1]) + '</span></label>';
          }).join("") +
          '<button class="btn wide" data-pok="1" style="margin-top:10px">تم</button>' +
          '<button class="btn ghost wide" data-pnone="1" style="margin-top:8px">شيله من الأدمنز</button></div>';
        box.addEventListener("click", function (e2) {
          if (e2.target.closest("[data-pok]")) {
            var sel = [];
            box.querySelectorAll("[data-p]").forEach(function (c) { if (c.checked) sel.push(c.getAttribute("data-p")); });
            if (sel.length) D.admins[uid] = sel; else delete D.admins[uid];
            mark(); box.remove(); keep(paint); note("اتغيرت صلاحياته — دوس حفظ");
            return;
          }
          if (e2.target.closest("[data-pnone]")) { delete D.admins[uid]; mark(); box.remove(); keep(paint); note("اتشال من الأدمنز — دوس حفظ"); return; }
          if (e2.target === box) box.remove();
        });
        document.body.appendChild(box);
        return;
      }
      var r1 = ev.target.closest("[data-rm1]");
      if (r1) {
        var id1 = r1.getAttribute("data-rm1");
        D.members = D.members.filter(function (x) { return x !== id1; });
        delete D.admins[id1];
        mark(); keep(paint); note("اتشال — دوس حفظ"); return;
      }
      if (ev.target === d) closeWithCheck();
    });

    // استقبال صورة الغرفة من نفس input الملفات
    d.__roomImgHook = function (data) { D.img = data; mark(); keep(paint); note("الصورة اتظبطت — دوس حفظ"); };
    window.__gmRoomImgHook = d.__roomImgHook;

    paint();
    note(roomName(r0));
    (function loadNames() {
      var ids = (D.members || []).slice();
      cands().forEach(function (x) { if (ids.indexOf(x) < 0) ids.push(x); });
      if (!ids.length) return;
      ensureNames(ids).then(function (ch) {
        if (!ch) return;
        var sc = body.scrollTop, srch = (d.querySelector("#rmsearch") || {}).value || "";
        paint();
        var s2 = d.querySelector("#rmsearch"); if (s2) s2.value = srch;
        body.scrollTop = sc;
      });
    })();
  }


  if (window.GML && GML.on) {
    try {
      GML.on(function () {
        var b = document.getElementById("chatwrap");
        if (b) { try { render(b); } catch (e) { } }
      });
    } catch (e) { }
  }

  window.GMC = {
    S: S, render: render, loadRooms: loadRooms, loadDms: loadDms, loadMsgs: loadMsgs, send: send,
    openRoom: openRoom, openDm: openDm, openDmWith: openDmWith, back: back, startPoll: startPoll, stopPoll: stopPoll,
    loadFriends: loadFriends, addFriend: addFriend, loadMembers: loadMembers,
    nameOf: nameOf, ensureNames: ensureNames, openProfile: openProfile, actRel: actRel, adminActOn: adminActOn,
    openRoomMgr: openRoomMgr, roomMgr: roomMgr, tryPass: tryPass, needPass: needPass,
    recStart: recStart, recStop: recStop, recCancel: recCancel,
    openMsgSheet: openMsgSheet, jumpTo: jumpTo, clearReply: function () { S.reply = null; },
    loadBlocks: loadBlocks, setBlock: setBlock, isBlocked: isBlocked, otherBlockedMe: otherBlockedMe,
    pickImg: pickImg, onImgFile: onImgFile, recSend: function () { return send(""); }, openFull: openFull, clearImg: function () { S.pendingImg = ""; S.pendingImgs = []; },
    dropImg: function (i) { if (S.pendingImgs) S.pendingImgs.splice(i, 1); },
    onRoomImgFile: onRoomImgFile, backProfile: function () { S.viewUid = ""; }, uids: function () { var a = []; S.msgs.forEach(function (m) { a.push(m.uid); }); S.dms.forEach(function (d) { a.push(d.other || d.uid); }); S.members.forEach(function (m) { a.push(m.id); }); return a.filter(Boolean); },
    inConvo: function () { return !!(S.room || S.dm || S.general); },
    resetView: function () { S.room = ""; S.dm = ""; S.general = false; S.passRoom = ""; S.viewUid = ""; S.msgs = []; S.err = ""; }
  };
})();
