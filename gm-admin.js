/* ============================================================
   Gamers Masr — gm-admin.js
   لوحة الإدارة: نفس schema القديم (admins / roles / members /
   joinRequests / rooms / reports)
   ============================================================ */
(function () {
  "use strict";
  if (window.GMA) return;
  var A = { adm: false, role: null, mem: [], reqs: [], rooms: [], roles: {}, rpts: [], dir: [], sec: 0, ready: false, err: "" };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  };
  var ARD = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  var ar = function (n) { return String(n).replace(/\d/g, function (d) { return ARD[+d]; }); };

  function q(col, opt) {
    var sq = { from: [{ collectionId: col }], limit: (opt && opt.lim) || 100 };
    if (opt && opt.order) sq.orderBy = [{ field: { fieldPath: opt.order }, direction: opt.dir || "DESCENDING" }];
    return GML.fs("POST", ":runQuery", { structuredQuery: sq }).then(function (r) {
      if (!r.ok) return { ok: false, status: r.status, rows: [] };
      var rows = (Array.isArray(r.j) ? r.j : []).filter(function (x) { return x.document; }).map(function (x) {
        var o = { id: String(x.document.name).split("/").pop() }, f = x.document.fields || {};
        Object.keys(f).forEach(function (k) { o[k] = GML.val(f[k]); });
        return o;
      });
      return { ok: true, rows: rows };
    });
  }
  function roleOk() { return A.role && !A.role.paused; }
  function PM(p) { return !!(A.adm || (roleOk() && (A.role.perms || []).indexOf(p) >= 0)); }
  function secOk(i) {
    if (A.adm) return true;
    return [PM("approve") || PM("mute") || PM("suspend") || PM("roles"), PM("roomcreate") || PM("roomedit") || PM("roomdel") || PM("roompin") || PM("roomclose"), PM("post:*"), PM("reports"), PM("sections")][i];
  }

  function loadWho() {
    var u = GML.current();
    if (!u) return Promise.resolve(false);
    return GML.fs("GET", "/admins/" + u.uid).then(function (a) {
      A.adm = a.ok;
      if (A.adm) { A.role = null; return true; }
      return GML.fs("GET", "/roles/" + u.uid).then(function (r) {
        if (r.ok && r.j && r.j.fields) {
          var f = r.j.fields;
          A.role = {
            title: GML.val(f.title) || "مشرف", paused: GML.val(f.paused) === true,
            perms: GML.val(f.perms) || [], rooms: GML.val(f.rooms) || [], pub: GML.val(f.pub) || []
          };
        } else { A.role = null; }
        return true;
      });
    });
  }
  function isStaff() { return !!(A.adm || A.role); }

  function loadAll() {
    if (!isStaff()) return Promise.resolve();
    var jobs = [];
    jobs.push(q("members", { lim: 100 }).then(function (r) { A.memRows = r.rows; }));
    jobs.push(q("users", { lim: 100 }).then(function (r) { A.dir = r.rows; }));
    jobs.push(q("joinRequests", { lim: 30, order: "createdAt" }).then(function (r) { A.reqs = r.rows; }));
    jobs.push(q("rooms", { lim: 50 }).then(function (r) { A.rooms = r.rows; }));
    jobs.push(q("reports", { lim: 30, order: "ts" }).then(function (r) { A.rpts = r.rows; }));
    jobs.push(q("roles", { lim: 100 }).then(function (r) {
      A.roles = {}; r.rows.forEach(function (x) { A.roles[x.id] = x; });
    }));
    return Promise.all(jobs).then(function () {
      var nm = {};
      A.dir.forEach(function (u) { nm[u.id] = u.name; });
      A.mem = (A.memRows || []).map(function (m) {
        return { id: m.id, chat: m.chat === true, susp: m.suspended === true, name: nm[m.id] || String(m.id).slice(0, 6) };
      });
      A.ready = true;
    });
  }

  /* ---------- actions ---------- */
  function approve(uid) {
    var r = A.reqs.filter(function (x) { return x.id === uid; })[0] || {};
    return GML.commit([
      { update: { name: GML.dn("members/" + uid), fields: { chat: GML.bv(true) } } },
      { update: { name: GML.dn("users/" + uid), fields: { name: GML.sv(r.name || "عضو"), createdAt: { timestampValue: new Date().toISOString() } } } },
      { delete: GML.dn("joinRequests/" + uid) }
    ]).then(function (x) { return x.ok ? loadAll() : x; });
  }
  function reject(uid) { return GML.fs("DELETE", "/joinRequests/" + uid).then(function () { return loadAll(); }); }
  function setMember(uid, patch) {
    var f = {}, m = [];
    Object.keys(patch).forEach(function (k) { f[k] = typeof patch[k] === "boolean" ? GML.bv(patch[k]) : GML.sv(patch[k]); m.push(k); });
    return GML.commit([{ update: { name: GML.dn("members/" + uid), fields: f }, updateMask: { fieldPaths: m }, currentDocument: { exists: true } }])
      .then(function (x) { return x.ok ? loadAll() : x; });
  }
  function setRole(uid, perms, title) {
    return GML.commit([{
      update: { name: GML.dn("roles/" + uid), fields: { title: GML.sv(title || "مشرف"), perms: { arrayValue: { values: (perms || []).map(GML.sv) } }, paused: GML.bv(false) } }
    }]).then(function (x) { return x.ok ? loadAll() : x; });
  }
  function delRole(uid) { return GML.fs("DELETE", "/roles/" + uid).then(function () { return loadAll(); }); }
  function roomSet(rid, patch, mustExist) {
    var f = {}, m = [];
    Object.keys(patch).forEach(function (k) { f[k] = typeof patch[k] === "boolean" ? GML.bv(patch[k]) : GML.sv(patch[k]); m.push(k); });
    return GML.commit([{ update: { name: GML.dn("rooms/" + rid), fields: f }, updateMask: { fieldPaths: m }, currentDocument: { exists: !!mustExist } }])
      .then(function (x) { return x.ok ? loadAll() : x; });
  }
  function createRoom(name, open) {
    var id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    return GML.commit([{
      update: { name: GML.dn("rooms/" + id), fields: { by: GML.sv(GML.current().uid), name: GML.sv(name), open: GML.bv(!!open), members: { arrayValue: {} } } },
      updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }],
      currentDocument: { exists: false }
    }]).then(function (x) { return x.ok ? loadAll() : x; });
  }
  function delRoom(rid) { return GML.fs("DELETE", "/rooms/" + rid).then(function () { return loadAll(); }); }
  function closeReport(id) { return GML.fs("DELETE", "/reports/" + id).then(function () { return loadAll(); }); }

  /* ---------- render ---------- */
  function stat(t, s) { return '<div class="stat"><b>' + t + '</b><span>' + s + '</span></div>'; }
  function rowLink(label, extra, act, id) {
    return '<button class="rowlink" data-adm="' + act + '" data-id="' + esc(id || "") + '"><span>' + esc(label) + '</span><span class="rv">' + esc(extra || "‹") + '</span></button>';
  }

  function secMembers() {
    var h = "";
    if (PM("approve")) {
      h += '<header class="sech"><h2>طلبات الانضمام (' + ar(A.reqs.length) + ')</h2><span class="line"></span></header>';
      h += A.reqs.length
        ? A.reqs.map(function (r) {
          return '<div class="admcard"><b>' + esc(r.name || "بدون اسم") + '</b>' +
            '<div class="admbtns"><button class="btn sm" data-adm="approve" data-id="' + esc(r.id) + '">موافقة</button>' +
            '<button class="btn ghost sm" data-adm="reject" data-id="' + esc(r.id) + '">رفض</button></div></div>';
        }).join("")
        : '<div class="empty">مفيش طلبات.</div>';
    }
    h += '<header class="sech" style="margin-top:16px"><h2>الأعضاء (' + ar(A.mem.length) + ')</h2><span class="line"></span></header>';
    h += A.mem.map(function (m) {
      var st = m.susp ? "موقوف" : (m.chat ? "نشط" : "مكتوم");
      var role = A.roles[m.id] ? (A.roles[m.id].title || "مشرف") : "";
      return '<div class="admcard"><div class="admline"><b>' + esc(m.name) + '</b><span class="pill' + (m.susp ? " bad" : (m.chat ? "" : " warn")) + '">' + st + '</span>' +
        (role ? '<span class="pill">' + esc(role) + '</span>' : '') + '</div>' +
        '<div class="admbtns">' +
        (PM("mute") ? '<button class="btn ghost sm" data-adm="mute" data-id="' + esc(m.id) + '">' + (m.chat ? "كتم" : "فتح الكتابة") + '</button>' : '') +
        (PM("suspend") ? '<button class="btn ghost sm" data-adm="susp" data-id="' + esc(m.id) + '">' + (m.susp ? "إلغاء الإيقاف" : "إيقاف") + '</button>' : '') +
        (PM("roles") ? '<button class="btn ghost sm" data-adm="role" data-id="' + esc(m.id) + '">' + (role ? "تعديل الصلاحيات" : "تعيين مشرف") + '</button>' : '') +
        '</div></div>';
    }).join("");
    return h;
  }
  function secRooms() {
    var h = "";
    if (PM("roomcreate") || A.adm) {
      h += '<div class="admcard"><b>غرفة جديدة</b>' +
        '<input id="admrname" type="text" maxlength="40" placeholder="اسم الغرفة">' +
        '<label class="admchk"><input type="checkbox" id="admropen"> مفتوحة للأعضاء</label>' +
        '<button class="btn wide" data-adm="newroom">إنشاء الغرفة</button></div>';
    }
    h += '<header class="sech" style="margin-top:14px"><h2>الغرف (' + ar(A.rooms.length) + ')</h2><span class="line"></span></header>';
    h += A.rooms.map(function (r) {
      var mem = (r.members || []).length;
      return '<div class="admcard"><div class="admline"><b>' + esc(r.name || r.id) + '</b>' +
        '<span class="pill">' + ar(mem) + ' عضو</span>' + (r.open ? '<span class="pill">مفتوحة</span>' : '') + '</div>' +
        '<div class="admbtns">' +
        (PM("roomedit") || A.adm ? '<button class="btn ghost sm" data-adm="roomopen" data-id="' + esc(r.id) + '">' + (r.open ? "اقفلها" : "افتحها") + '</button>' : '') +
        (PM("roompin") || A.adm ? '<button class="btn ghost sm" data-adm="roompin" data-id="' + esc(r.id) + '">' + (r.pinned ? "إلغاء التثبيت" : "تثبيت") + '</button>' : '') +
        (PM("roomdel") || A.adm ? '<button class="btn ghost sm danger" data-adm="roomdel" data-id="' + esc(r.id) + '">حذف</button>' : '') +
        '</div></div>';
    }).join("") || '<div class="empty">مفيش غرف.</div>';
    return h;
  }
  function secReports() {
    var a = A.rpts || [];
    return '<header class="sech"><h2>البلاغات (' + ar(a.length) + ')</h2><span class="line"></span></header>' +
      (a.length ? a.map(function (r) {
        return '<div class="admcard"><b>' + esc(r.reason || r.type || "بلاغ") + '</b>' +
          '<p class="admp">' + esc((r.text || "").slice(0, 160)) + '</p>' +
          '<div class="admbtns"><button class="btn ghost sm" data-adm="closerpt" data-id="' + esc(r.id) + '">إغلاق البلاغ</button></div></div>';
      }).join("") : '<div class="empty">مفيش بلاغات مفتوحة.</div>');
  }
  function secContent() {
    return '<div class="admcard"><b>نشر منشور</b>' +
      '<p class="admp">النشر هنا بيكتب في مجموعة <code>posts</code> زي القديم بالظبط. ملاحظة: نسخة المجلة الجديدة بتقرأ المقالات من ملف <code>data/posts.json</code> اللي بيولّده البوت، فالمنشور ده بيظهر في النسخة القديمة وفي السجل، مش في الشبكة الجديدة.</p>' +
      '<input id="admtitle" type="text" maxlength="120" placeholder="العنوان">' +
      '<textarea id="admbody" rows="5" placeholder="النص"></textarea>' +
      '<button class="btn wide" data-adm="post">نشر</button></div>';
  }
  function secSections() {
    return '<div class="empty">إدارة الأقسام والألعاب في النسخة الجديدة بتتم من ملفات البيانات (data/games.json و data/posts.json) اللي بيولّدها البوت — مفيش كتابة من اللوحة.</div>';
  }

  var SECS = ["الأعضاء", "الغرف", "المحتوى", "الإعلانات والبلاغات", "الأقسام والألعاب"];
  function render(mount) {
    if (!mount) return;
    if (!isStaff()) { mount.innerHTML = '<div class="empty">مفيش صلاحية.</div>'; return; }
    var allowed = SECS.map(function (t, i) { return { t: t, i: i, ok: secOk(i) }; }).filter(function (x) { return x.ok; });
    if (!allowed.length) { mount.innerHTML = '<div class="empty">مفيش صلاحية.</div>'; return; }
    if (allowed.map(function (x) { return x.i; }).indexOf(A.sec) < 0) A.sec = allowed[0].i;
    var h = '<div class="stats" style="margin-bottom:10px">' +
      stat(ar(A.reqs.length), "طلب") + stat(ar(A.mem.length), "عضو") + stat(ar(A.rooms.length), "غرفة") + '</div>';
    h += '<div class="chips" data-xscroll>' + allowed.map(function (x) {
      return '<button data-admsec="' + x.i + '" class="' + (x.i === A.sec ? "on" : "") + '">' + x.t + '</button>';
    }).join("") + '</div>';
    if (!A.ready) h += '<div class="empty">بنحمّل…</div>';
    else if (A.sec === 0) h += secMembers();
    else if (A.sec === 1) h += secRooms();
    else if (A.sec === 2) h += secContent();
    else if (A.sec === 3) h += secReports();
    else h += secSections();
    mount.innerHTML = h;
  }

  window.GMA = {
    A: A, loadWho: loadWho, loadAll: loadAll, isStaff: isStaff, PM: PM, render: render,
    approve: approve, reject: reject, setMember: setMember, setRole: setRole, delRole: delRole,
    roomSet: roomSet, createRoom: createRoom, delRoom: delRoom, closeReport: closeReport,
    sec: function (i) { A.sec = i; }
  };
})();
