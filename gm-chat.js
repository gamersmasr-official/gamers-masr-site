/* ============================================================
   Gamers Masr — gm-chat.js
   شات على نفس schema القديم: rooms / rooms/<id>/messages /
   messages (الغرفة العامة) / dms/<id>/messages / friends
   ============================================================ */
(function () {
  "use strict";
  if (window.GMC) return;
  var S = { rooms: [], dms: [], msgs: [], room: "", dm: "", busy: false, poll: null, err: "", friends: [], dir: [], members: [] };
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
  try { var _nc = JSON.parse(localStorage.getItem("gmnm") || "{}"); for (var _nk in _nc) if (_nc[_nk] && Date.now() - (_nc[_nk].t || 0) < 43200000) NAME[_nk] = _nc[_nk].n; } catch (e) { }
  function saveNames() {
    var o = {};
    for (var k in NAME) o[k] = { n: NAME[k], t: Date.now() };
    try { localStorage.setItem("gmnm", JSON.stringify(o)); } catch (e) { }
  }
  function nameOf(uid) {
    if (!uid) return "عضو";
    if (NAME[uid]) return NAME[uid];
    var d = S.dir.filter(function (x) { return x.id === uid; })[0];
    if (d && d.name) { NAME[uid] = d.name; return d.name; }
    var m = S.members.filter(function (x) { return x.id === uid; })[0];
    if (m && m.name) { NAME[uid] = m.name; return m.name; }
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
        NAME[u] = (nm && String(nm).trim()) ? String(nm).trim() : "عضو";
      }).catch(function () { NAME[u] = "عضو"; });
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
    var nm = (u.displayName || u.email || "عضو").slice(0, 40);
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

  function listHTML() {
    var u = GML.current();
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
    if (S.dms.length) {
      h += '<header class="sech" style="margin-top:14px"><h2>خاص (' + ar(S.dms.length) + ')</h2><span class="line"></span></header>';
      h += S.dms.map(function (d) {
        var other = (d.users || []).filter(function (x) { return x !== u.uid; })[0] || "محادثة";
        return '<button class="rowlink" data-chat="open-d" data-id="' + esc(d.id) + '"><span>' + esc(other.slice(0, 10)) + '</span><span class="rv">‹</span></button>';
      }).join("");
    }
    var fr = S.friends || [];
    if (fr.length) {
      h += '<header class="sech" style="margin-top:14px"><h2>أصدقاء (' + ar(fr.length) + ')</h2><span class="line"></span></header>';
      h += fr.map(function (f) {
        var other = f.from === u.uid ? f.to : f.from;
        var st = f.status === "accepted" ? "" : (f.status === "pending" ? " · طلب معلّق" : "");
        return '<button class="rowlink" data-chat="dm" data-id="' + esc(other) + '"><span>' + esc(nameOf(other)) + st + '</span><span class="rv">‹</span></button>';
      }).join("");
    }
    var dir = (S.dir || []).filter(function (d) {
      return d.id !== u.uid && !fr.some(function (f) { return (f.from === d.id && f.to === u.uid) || (f.to === d.id && f.from === u.uid); });
    }).slice(0, 8);
    if (dir.length) {
      h += '<header class="sech" style="margin-top:14px"><h2>أعضاء</h2><span class="line"></span></header>';
      h += dir.map(function (d) {
        return '<button class="rowlink" data-chat="addf" data-id="' + esc(d.id) + '"><span>' + esc(d.name || String(d.id).slice(0, 8)) + '</span><span class="rv">+ إضافة</span></button>';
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
        (me ? "" : '<span class="cmn">' + esc(nameOf(m.uid) || m.name || "") + '</span>') +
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
    nameOf: nameOf, ensureNames: ensureNames, uids: function () { var a = []; S.msgs.forEach(function (m) { a.push(m.uid); }); S.dms.forEach(function (d) { a.push(d.other || d.uid); }); S.members.forEach(function (m) { a.push(m.id); }); return a.filter(Boolean); },
    inConvo: function () { return !!(S.room || S.dm); }
  };
})();
