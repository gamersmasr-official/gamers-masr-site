/* ============================================================
   Gamers Masr — gm-chat.js
   شات على نفس schema القديم: rooms / rooms/<id>/messages /
   messages (الغرفة العامة) / dms/<id>/messages / friends
   ============================================================ */
(function () {
  "use strict";
  if (window.GMC) return;
  var S = { rooms: [], dms: [], msgs: [], room: "", dm: "", busy: false, poll: null, err: "", friends: [], dir: [], members: [], viewUid: "", viewAt: "", viewBusy: false };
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

  function loadRooms() {
    var u = GML.current(); if (!u) return Promise.resolve();
    return q("rooms", { ac: ["members", u.uid], lim: 50 }).then(function (a) {
      return q("rooms", { eqb: ["open", true], lim: 50 }).then(function (b) {
        var seen = {}, out = [];
        (a.rows || []).concat(b.rows || []).forEach(function (r) { if (!seen[r.id]) { seen[r.id] = 1; out.push(r); } });
        out.sort(function (x, y) { return String(x.createdAt || "") < String(y.createdAt || "") ? -1 : 1; });
        S.rooms = out; S.err = a.ok || b.ok ? "" : "تعذر تحميل الغرف (" + (a.status || b.status) + ")";
      });
    });
  }
  function loadDms() {
    var u = GML.current(); if (!u) return Promise.resolve();
    return q("dms", { ac: ["users", u.uid], lim: 50 }).then(function (r) {
      S.dms = (r.rows || []).sort(function (x, y) { return String(y.upd || "") < String(x.upd || "") ? -1 : 1; });
    });
  }
  function loadFriends() {
    var u = GML.current(); if (!u) return Promise.resolve();
    return Promise.all([
      q("friends", { eq: ["from", u.uid], lim: 40 }),
      q("friends", { eq: ["to", u.uid], lim: 40 }),
      q("users", { lim: 40, order: "createdAt" })
    ]).then(function (r) {
      S.friends = (r[0].rows || []).concat(r[1].rows || []);
      S.dir = r[2].rows || [];
    });
  }
  var NAME = {};
  try {
    var _nc = JSON.parse(localStorage.getItem("gmnm2") || "{}");
    for (var _nk in _nc) {
      var _e = _nc[_nk];
      if (!_e || Date.now() - (_e.t || 0) >= 43200000) continue;
      var _v = String(_e.n == null ? "" : _e.n).trim();
      if (!_v || _v.indexOf("@") >= 0 || _v === "عضو") continue;
      NAME[_nk] = _v;
    }
  } catch (e) { }
  function saveNames() {
    var o = {};
    for (var k in NAME) o[k] = { n: NAME[k], t: Date.now() };
    try { localStorage.setItem("gmnm2", JSON.stringify(o)); } catch (e) { }
  }
  function nameOf(uid) {
    if (!uid) return "عضو";
    var v = NAME[uid];
    if (v && String(v).indexOf("@") < 0) return v;
    return "عضو";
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
    return "عضو";
  }
  function ensureNames(uids) {
    var need = [];
    (uids || []).forEach(function (u) { if (u && !NAME[u] && need.indexOf(u) < 0) need.push(u); });
    if (!need.length || !window.GML) return Promise.resolve(false);
    return Promise.all(need.map(function (u) {
      return GML.fs("GET", "/users/" + u).then(function (r) {
        var f = (r.ok && r.j && r.j.fields) || null;
        var nm = f ? (f.name && f.name.stringValue) : "";
        NAME[u] = pickName(u, nm);
      }).catch(function () { NAME[u] = pickName(u, ""); });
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
  function loadMembers() {
    return q("members", { lim: 60 }).then(function (r) { S.members = r.rows || []; })
      .catch(function () { S.members = []; });
  }
  function loadMsgs() {
    var p = convoPath();
    return q("messages", { order: "ts", lim: 30 }, p).then(function (r) {
      if (!r.ok) { S.err = "تعذر تحميل الرسائل (" + r.status + ")"; S.msgs = []; return; }
      S.msgs = (r.rows || []).slice().sort(function (a, b) { return String(a.ts || "") < String(b.ts || "") ? -1 : 1; });
      var _u = []; S.msgs.forEach(function (m) { if (m.uid) _u.push(m.uid); });
      ensureNames(_u).then(function (ch) { if (ch && window.GMC && S.msgs.length) { var bx = document.getElementById("chatwrap"); if (bx) render(bx); } });
      S.err = "";
    });
  }
  function newId() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  function send(text) {
    var u = GML.current(); if (!u || S.busy) return Promise.resolve(false);
    text = String(text || "").trim().slice(0, 500);
    if (!text) return Promise.resolve(false);
    S.busy = true;
    var id = newId(), p = convoPath();
    var docPath = p ? p + "/messages/" + id : "messages/" + id;
    var nm = String(nameOf(u.uid) || "عضو").slice(0, 40); if (!nm || nm.indexOf("@") >= 0) nm = "عضو";
    var writes = [{
      update: { name: GML.dn(docPath), fields: { uid: GML.sv(u.uid), name: GML.sv(nm), text: GML.sv(text) } },
      updateTransforms: [{ fieldPath: "ts", setToServerValue: "REQUEST_TIME" }],
      currentDocument: { exists: false }
    }];
    if (S.dm) {
      var us = (S.dm.split("_") || []).slice(0, 2);
      writes.push({
        update: { name: GML.dn("dms/" + S.dm), fields: { users: { arrayValue: { values: us.map(function (x) { return GML.sv(x); }) } } } },
        updateTransforms: [{ fieldPath: "upd", setToServerValue: "REQUEST_TIME" }]
      });
    }
    return GML.commit(writes).then(function (r) {
      S.busy = false;
      if (!r.ok) { S.err = "تعذر إرسال الرسالة (رمز " + r.status + ")"; return false; }
      return loadMsgs().then(function () { return true; });
    }).catch(function () { S.busy = false; S.err = "تعذر الإرسال"; return false; });
  }
  function startPoll(fn) {
    stopPoll();
    S.poll = setInterval(function () { if (document.querySelector("#chatmsgs")) fn(); }, 12000);
  }
  function stopPoll() { if (S.poll) { clearInterval(S.poll); S.poll = null; } }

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
  function actRel(act) {
    var u = GML.current(), uid = S.viewUid;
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
    h += '<div class="profcard"><div class="profav">' + esc(String(nm).slice(0, 2).toUpperCase()) + '</div>' +
      '<div class="profnm"><b>' + esc(nm) + '</b><span>' + esc(sinceOf(S.viewAt)) + '</span></div></div>';
    h += '<div class="profbtns">';
    if (rel.state === "none") h += '<button class="btn" data-chat="rel" data-id="add"' + (S.viewBusy ? " disabled" : "") + '>إضافة صديق</button>';
    else if (rel.state === "sent") h += '<button class="btn ghost" data-chat="rel" data-id="cancel"' + (S.viewBusy ? " disabled" : "") + '>إلغاء الطلب</button>';
    else if (rel.state === "got") h += '<button class="btn" data-chat="rel" data-id="accept"' + (S.viewBusy ? " disabled" : "") + '>قبول</button><button class="btn ghost" data-chat="rel" data-id="reject"' + (S.viewBusy ? " disabled" : "") + '>رفض</button>';
    else if (rel.state === "friend") h += '<button class="btn ghost" data-chat="rel" data-id="unfriend"' + (S.viewBusy ? " disabled" : "") + '>حذف الصديق</button>';
    h += '<button class="btn ghost" data-chat="dm" data-id="' + esc(uid) + '">رسالة خاصة</button></div>';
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
    d.innerHTML = '<div style="width:100%;background:#0d1324;border-radius:18px 18px 0 0;padding:14px">' +
      '<div style="font-size:12px;color:#98a2b8;margin-bottom:10px">' + esc(title || "") + '</div>' +
      (String(id).indexOf("f_") === 0 ? '<button class="btn wide" data-sheet="profile">الملف الشخصي</button>' : '<button class="btn wide" data-sheet="pin">' + (pinned ? "إلغاء التثبيت" : "ثبّت فوق") + '</button>') +
      '<button class="btn ghost wide" data-sheet="del" style="margin-top:8px">امسح المحادثة</button>' +
      '<button class="btn ghost wide" data-sheet="cancel" style="margin-top:8px">إلغاء</button></div>';
    d.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-sheet]");
      if (!b) { if (ev.target === d) closeSheet(); return; }
      var act = b.getAttribute("data-sheet");
      if (act === "cancel") { closeSheet(); return; }
      if (act === "profile") { closeSheet(); openProfile(id).then(function () { var bb = document.getElementById("chatwrap"); if (bb) render(bb); }); return; }
      if (act === "pin") { togglePin(u, id); closeSheet(); var bx = document.getElementById("chatwrap"); if (bx) render(bx); return; }
      if (act === "del") {
        closeSheet();
        if (window.confirm("مسح المحادثة من عندك بس — الرسائل مش بتتشال من عند الطرف التاني. تأكد؟")) {
          hideConvo(u, id);
          if (S.dm === id) { S.dm = ""; S.msgs = []; }
          var b2 = document.getElementById("chatwrap"); if (b2) render(b2);
        }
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
    if (S.rooms.length) {
      h += '<header class="sech" style="margin-top:14px"><h2>الغرف (' + ar(S.rooms.length) + ')</h2><span class="line"></span></header>';
      h += S.rooms.map(function (r) {
        return '<button class="rowlink" data-chat="open-r" data-id="' + esc(r.id) + '"><span>' + esc(roomName(r)) + '</span><span class="rv">‹</span></button>';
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
      h += '<header class="sech" style="margin-top:14px"><h2>خاص (' + ar(dms.length) + ')</h2><span class="line"></span></header>';
      h += dms.map(function (d) {
        var other = (d.users || []).filter(function (x) { return x !== u.uid; })[0] || "";
        var pin = isPinned(u.uid, d.id) ? "📌 " : "";
        return '<button class="rowlink" data-long="' + esc(d.id) + '" data-longtitle="' + esc(nameOf(other)) + '" data-chat="open-d" data-id="' + esc(d.id) + '"><span>' + pin + esc(nameOf(other)) + '</span><span class="rv">‹</span></button>';
      }).join("");
    }
    var fr = S.friends || [];
    if (fr.length) {
      h += '<header class="sech" style="margin-top:14px"><h2>أصدقاء (' + ar(fr.length) + ')</h2><span class="line"></span></header>';
      h += fr.map(function (f) {
        var other = f.from === u.uid ? f.to : f.from;
        var st = f.status === "accepted" ? "" : (f.status === "pending" ? " · طلب معلّق" : "");
        return '<div class="row2"><button class="rowlink rowmain" data-long="f_' + esc(other) + '" data-longtitle="' + esc(nameOf(other)) + '" data-chat="dm" data-id="' + esc(other) + '"><span>' + esc(nameOf(other)) + st + '</span><span class="rv">‹</span></button>' +
          '<button class="rowprof" data-prof="' + esc(other) + '" aria-label="الملف الشخصي">ملف</button></div>';
      }).join("");
    }
    var dir = (S.dir || []).filter(function (d) {
      return d.id !== u.uid && !fr.some(function (f) { return (f.from === d.id && f.to === u.uid) || (f.to === d.id && f.from === u.uid); });
    }).slice(0, 8);
    if (dir.length) {
      h += '<header class="sech" style="margin-top:14px"><h2>أعضاء</h2><span class="line"></span></header>';
      h += dir.map(function (d) {
        return '<button class="rowlink" data-prof="' + esc(d.id) + '"><span>' + esc(nameOf(d.id)) + '</span><span class="rv">‹</span></button>';
      }).join("");
    }
    if (!S.rooms.length && !S.dms.length && !fr.length) h += '<div class="empty">مفيش غرف ظاهرة للحساب ده. لو لسه عضو جديد، استنى تفعيل الشات من الإدارة.</div>';
    return h;
  }

  function convoHTML() {
    var u = GML.current();
    var title = S.dm ? "محادثة خاصة" : (S.room ? (S.rooms.filter(function (r) { return r.id === S.room; })[0] || {}).name || "غرفة" : "الغرفة العامة");
    var h = '<div class="chathead"><button class="chatback" data-chat="back" aria-label="رجوع">›</button><b>' + esc(title) + '</b></div>';
    if (S.err) h += '<div class="autherr">' + esc(S.err) + '</div>';
    h += '<div class="chatmsgs" id="chatmsgs">';
    if (!S.msgs.length) h += '<div class="empty">مفيش رسائل لسه.</div>';
    S.msgs.forEach(function (m) {
      var me = u && m.uid === u.uid;
      h += '<div class="cm' + (me ? " me" : "") + '">' +
        (me ? "" : '<span class="cmn">' + esc(nameOf(m.uid)) + '</span>') +
        '<div class="cmb">' + esc(m.text || "") + '</div>' +
        '<span class="cmt">' + fmt(m.ts) + '</span></div>';
    });
    h += '</div>';
    var me = u ? u.uid : "";
    var roomObj = S.room ? (S.rooms.filter(function (r) { return r.id === S.room; })[0] || {}) : null;
    var inRoom = !roomObj || (roomObj.members || []).indexOf(me) >= 0;
    if (!u) {
      h += '<div class="chatnote">سجّل دخولك عشان تكتب.</div>';
    } else if (!inRoom) {
      h += '<div class="chatnote">الكتابة في الغرفة دي للأعضاء بس — اطلب الانضمام من الإدارة.</div>';
    } else {
      h += '<div class="chatform"><input id="chatin" type="text" maxlength="500" placeholder="اكتب رسالة…" aria-label="رسالة">' +
        '<button class="chatsend" data-chat="send"' + (S.busy ? " disabled" : "") + '>إرسال</button></div>';
    }
    return h;
  }

  function render(mount) {
    if (!mount) return;
    mount.innerHTML = '<section class="b chatwrap">' + (S.room || S.dm ? convoHTML() : listHTML()) + '</section>';
    var box = document.querySelector("#chatmsgs");
    if (box) box.scrollTop = box.scrollHeight;
    wireLongPress();
  }

  function openDmWith(uid) {
    var u = GML.current(); if (!u || !uid) return Promise.resolve();
    var id = [u.uid, uid].sort().join("_");
    S.dm = id; S.room = ""; S.msgs = []; S.err = "";
    return loadMsgs();
  }

  function openRoom(id) { S.room = id || ""; S.dm = ""; S.msgs = []; S.err = ""; return loadMsgs(); }
  function openDm(id) { S.dm = id || ""; S.room = ""; S.msgs = []; S.err = ""; return loadMsgs(); }
  function back() { S.room = ""; S.dm = ""; S.msgs = []; S.err = ""; return Promise.all([loadRooms(), loadDms()]); }

  window.GMC = {
    S: S, render: render, loadRooms: loadRooms, loadDms: loadDms, loadMsgs: loadMsgs, send: send,
    openRoom: openRoom, openDm: openDm, openDmWith: openDmWith, back: back, startPoll: startPoll, stopPoll: stopPoll,
    loadFriends: loadFriends, addFriend: addFriend, loadMembers: loadMembers,
    nameOf: nameOf, ensureNames: ensureNames, openProfile: openProfile, actRel: actRel, adminActOn: adminActOn, backProfile: function () { S.viewUid = ""; }, uids: function () { var a = []; S.msgs.forEach(function (m) { a.push(m.uid); }); S.dms.forEach(function (d) { a.push(d.other || d.uid); }); S.members.forEach(function (m) { a.push(m.id); }); return a.filter(Boolean); },
    inConvo: function () { return !!(S.room || S.dm); }
  };
})();
