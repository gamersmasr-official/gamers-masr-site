/* ============================================================
   Gamers Masr — gm-admin.js
   لوحة الإدارة: نفس schema القديم (admins / roles / members /
   joinRequests / rooms / reports)
   ============================================================ */
(function () {
  "use strict";
  if (window.GMA) return;
  var A = { adm: false, role: null, mem: [], reqs: [], rooms: [], roles: {}, rpts: [], dir: [], sec: 0, ready: false, err: "", noname: false };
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
    if (i === 5 || i === 6) return !!A.adm;
    return [PM("approve") || PM("mute") || PM("suspend") || PM("roles"), PM("roomcreate") || PM("roomedit") || PM("roomdel") || PM("roompin") || PM("roomclose"), PM("post:*"), PM("reports"), PM("sections")][i];
  }

  var OWNER_UID = "ppEZaSIqYFSHMKjey1Rd8c453ZY2";
  function loadWho() {
    var u = GML.current();
    if (!u) return Promise.resolve(false);
    return GML.fs("GET", "/admins/" + u.uid).then(function (a) {
      A.adm = a.ok || (u.uid === OWNER_UID);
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

  function loadAll(force) {
    if (!isStaff()) return Promise.resolve();
    if (!force && A.loadedAt && Date.now() - A.loadedAt < 300000) return Promise.resolve();
    var bad = 0;
    var jobs = [];
    function put(setter) { return function (r) { if (r.ok) setter(r.rows); else { if (r.status === 429) bad = 429; } }; }
    jobs.push(q("members", { lim: 100 }).then(put(function (rows) { A.memRows = rows; })));
    jobs.push(q("users", { lim: 100 }).then(put(function (rows) { A.dir = rows; })));
    jobs.push(q("joinRequests", { lim: 30, order: "createdAt" }).then(put(function (rows) { A.reqs = rows; })));
    jobs.push(q("rooms", { lim: 50 }).then(put(function (rows) { A.rooms = rows; })));
    jobs.push(q("reports", { lim: 30, order: "ts" }).then(put(function (rows) { A.rpts = rows; })));
    jobs.push(q("roles", { lim: 100 }).then(put(function (rows) {
      A.roles = {}; rows.forEach(function (x) { A.roles[x.id] = x; });
    })));
    return Promise.all(jobs).then(function () {
      var nm = {};
      A.dir.forEach(function (u) { nm[u.id] = u.name; });
      A.mem = (A.memRows || []).map(function (m) {
        return { id: m.id, chat: m.chat === true, susp: m.suspended === true, name: nm[m.id] || String(m.id).slice(0, 6) };
      });
      A.ready = true;
      A.loadedAt = Date.now();
      A.busy429 = bad === 429;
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
    var noNm = A.mem.filter(function (m) { return !String(m.name || "").trim(); });
    h += '<header class="sech" style="margin-top:16px"><h2>الأعضاء (' + ar(A.mem.length) + ')</h2><span class="line"></span></header>';
    h += '<div class="admchips"><button class="btn ' + (A.noname ? "ghost " : "") + 'sm" data-adm="noname">' + (A.noname ? "كل الأعضاء" : "مفيش اسم (" + ar(noNm.length) + ")") + '</button></div>';
    var list = A.noname ? noNm : A.mem;
    if (!list.length) h += '<div class="empty">' + (A.noname ? "كل الأعضاء عندهم اسم." : "مفيش أعضاء.") + '</div>';
    h += list.map(function (m) {
      var st = m.susp ? "موقوف" : (m.chat ? "نشط" : "مكتوم");
      var role = A.roles[m.id] ? (A.roles[m.id].title || "مشرف") : "";
      var nm = String(m.name || "").trim();
      return '<div class="admcard"><div class="admline"><b>' + esc(nm || "بدون اسم") + '</b>' + (nm ? "" : '<span class="pill bad">بدون اسم</span>') + '<span class="pill' + (m.susp ? " bad" : (m.chat ? "" : " warn")) + '">' + st + '</span>' +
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
    var _ann = "";
    try { if (window.GMCAT && GMCAT.annPanel) _ann = GMCAT.annPanel(); } catch (e) { }
    return _ann +
      '<header class="sech" style="margin-top:14px"><h2>البلاغات (' + ar(a.length) + ')</h2><span class="line"></span></header>' +
      (a.length ? a.map(function (r) {
        return '<div class="admcard"><b>' + esc(r.reason || r.type || "بلاغ") + '</b>' +
          '<p class="admp">' + esc((r.text || "").slice(0, 160)) + '</p>' +
          '<div class="admbtns"><button class="btn ghost sm" data-adm="closerpt" data-id="' + esc(r.id) + '">إغلاق البلاغ</button></div></div>';
      }).join("") : '<div class="empty">مفيش بلاغات مفتوحة.</div>');
  }
  /* ---------------- محرر النشر ---------------- */
  var ED = { open: false, title: "", sec: "أخبار", kind: "post", links: [], cover: "", gallery: [], busy: false, msg: "", editing: "", bodyHtml: "", publishAt: "" };
  var SECTIONS = ["أخبار", "رياضة", "ترفيه", "ألعاب", "برامج", "مودات"];
  var MAXTEXT = 200000;

  function edEsc(t) { return String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  function sanitize(html) {
    var d = document.createElement("div");
    d.innerHTML = String(html || "");
    var allow = { B: 1, STRONG: 1, I: 1, EM: 1, H2: 1, H3: 1, UL: 1, OL: 1, LI: 1, BLOCKQUOTE: 1, BR: 1, P: 1, HR: 1, A: 1 };
    (function walk(node) {
      var kids = Array.prototype.slice.call(node.childNodes);
      kids.forEach(function (ch) {
        if (ch.nodeType === 1) {
          if (!allow[ch.tagName]) {
            var txt = document.createTextNode(ch.textContent || "");
            node.replaceChild(txt, ch);
            return;
          }
          Array.prototype.slice.call(ch.attributes).forEach(function (a) {
            var n = a.name.toLowerCase();
            var keep = (ch.tagName === "A" && (n === "href" || n === "target" || n === "rel"));
            if (!keep) ch.removeAttribute(a.name);
          });
          if (ch.tagName === "A") {
            var href = ch.getAttribute("href") || "";
            if (!/^https?:\/\//i.test(href)) ch.removeAttribute("href");
            ch.setAttribute("target", "_blank");
            ch.setAttribute("rel", "noopener noreferrer");
          }
          walk(ch);
        } else if (ch.nodeType !== 3) {
          node.removeChild(ch);
        }
      });
    })(d);
    return d.innerHTML;
  }

  function edImg(file) {
    return new Promise(function (res) {
      if (!file || !/^image\//.test(file.type)) return res({ err: "اختار صورة" });
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var w = im.width, h = im.height, mx = 960;
          if (w > mx) { h = Math.round(h * mx / w); w = mx; }
          var c = document.createElement("canvas");
          c.width = w; c.height = h;
          c.getContext("2d").drawImage(im, 0, 0, w, h);
          var q = 0.72, out = c.toDataURL("image/jpeg", q), t = 0;
          while (out.length > 200000 && t < 6) { q -= 0.1; t++; if (q < 0.35) { w = Math.round(w * 0.8); h = Math.round(h * 0.8); c.width = w; c.height = h; c.getContext("2d").drawImage(im, 0, 0, w, h); q = 0.6; } out = c.toDataURL("image/jpeg", q); }
          if (out.length > 200000) return res({ err: "الصورة كبيرة — جرّب صورة أصغر" });
          res({ data: out });
        };
        im.onerror = function () { res({ err: "مش قادر أقرا الصورة" }); };
        im.src = fr.result;
      };
      fr.onerror = function () { res({ err: "مش قادر أقرا الملف" }); };
      fr.readAsDataURL(file);
    });
  }

  function edHTML() {
    return '<div class="admcard"><b>محرر النشر</b>' +
      '<div class="admnote" id="edmsg">' + (ED.msg ? edEsc(ED.msg) : "اكتب، رتّب، عاين، وبعدين انشر.") + '</div>' +
      '<label class="edlbl">العنوان (لحد ١٢٠)</label>' +
      '<input id="edtitle" type="text" maxlength="120" value="' + edEsc(ED.title) + '" placeholder="عنوان البوست">' +
      '<label class="edlbl">القسم</label>' +
      '<select id="edsec">' + SECTIONS.map(function (x) { return '<option' + (x === ED.sec ? " selected" : "") + '>' + x + '</option>'; }).join("") + '</select>' +
      '<label class="edlbl">النوع</label>' +
      '<select id="edkind">' + [["post", "منشور"], ["mod", "مود"], ["prog", "برنامج"]].map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === ED.kind ? " selected" : "") + '>' + x[1] + '</option>'; }).join("") + '</select>' +
      '<label class="edlbl">النص</label>' +
      '<div class="edtools">' +
      [["bold", "ع"], ["italic", "م"], ["h2", "عنوان"], ["ul", "• قايمة"], ["quote", "اقتباس"], ["hr", "فاصل"], ["link", "لينك"]].map(function (b) {
        return '<button type="button" class="edtb" data-ed="' + b[0] + '">' + b[1] + '</button>';
      }).join("") + '</div>' +
      '<div id="edbody" class="edbody" contenteditable="true" spellcheck="false" dir="rtl">' + (ED.bodyHtml || "") + '</div>' +
      '<div class="edcount"><span id="edcount">٠</span> / ٢٠٠٠٠٠ حرف</div>' +
      '<label class="edlbl">اللينكات</label>' +
      '<div class="mgrow"><input id="edltxt" class="mgin" type="text" placeholder="نص اللينك"><input id="edlurl" class="mgin" type="text" placeholder="https://…"><button class="btn sm" data-adm="edlink">إضافة</button></div>' +
      '<div id="edlinks"></div>' +
      '<label class="edlbl">الغلاف</label>' +
      '<div class="mgrow"><button class="btn sm" data-adm="edcover">' + (ED.cover ? "تغيير الغلاف" : "اختيار غلاف") + '</button>' + (ED.cover ? '<button class="rowprof" data-adm="edcoverdel">حذف</button>' : '') + '</div>' +
      '<div id="edcovershow"></div>' +
      '<label class="edlbl">صور المعرض (لحد ٩)</label>' +
      '<div class="mgrow"><button class="btn sm" data-adm="edgal">إضافة صور</button></div>' +
      '<div id="edgalshow" class="edgal"></div>' +
      '<label class="edlbl">جدولة النشر (اختياري)</label>' +
      '<div class="mgrow"><input id="edwhen" class="mgin" type="datetime-local" value="' + edEsc(ED.publishAt) + '"><button class="btn ghost sm" data-adm="edsched">جدولة</button></div>' +
      '<div class="mgrow" style="margin-top:14px"><button class="btn" data-adm="edpreview">معاينة</button><button class="btn ghost" data-adm="eddraft">حفظ مسودة</button><button class="btn" data-adm="edpublish">نشر</button></div>' +
      '<input type="file" id="edfile" accept="image/*" multiple style="display:none">' +
      '</div>';
  }

  function edPaint() {
    var c = document.getElementById("edlinks");
    if (c) c.innerHTML = (ED.links || []).map(function (l, i) {
      return '<div class="row2"><a class="rowlink rowmain" href="' + edEsc(l.url) + '" target="_blank" rel="noopener">' + edEsc(l.text) + '</a>' +
        '<button class="rowprof" data-edrmlink="' + i + '">حذف</button></div>';
    }).join("");
    var cv = document.getElementById("edcovershow");
    if (cv) cv.innerHTML = ED.cover ? '<img class="edcover" src="' + ED.cover.replace(/"/g, "&quot;") + '" alt="">' : "";
    var g = document.getElementById("edgalshow");
    if (g) g.innerHTML = (ED.gallery || []).map(function (u, i) {
      return '<span class="cmimgprev"><img src="' + u.replace(/"/g, "&quot;") + '" alt=""><button class="cmrx" data-edrmimg="' + i + '">×</button></span>';
    }).join("");
  }

  function edStatus(t, bad) {
    var el = document.getElementById("edmsg");
    if (el) { el.textContent = t; el.className = "admnote" + (bad ? " bad" : ""); }
    ED.msg = t;
  }

  function edBodyEl() { return document.getElementById("edbody"); }

  function edTool(a) {
    var el = edBodyEl();
    if (!el) return;
    el.focus();
    if (a === "bold") document.execCommand("bold");
    else if (a === "italic") document.execCommand("italic");
    else if (a === "h2") document.execCommand("formatBlock", false, "H2");
    else if (a === "ul") document.execCommand("insertUnorderedList");
    else if (a === "quote") document.execCommand("formatBlock", false, "BLOCKQUOTE");
    else if (a === "hr") document.execCommand("insertHorizontalRule");
    else if (a === "link") {
      var u = window.prompt("اللينك (https://…)");
      if (u && /^https?:\/\//i.test(u)) document.execCommand("createLink", false, u);
    }
    edCount();
  }

  function edCount() {
    var el = edBodyEl(), c = document.getElementById("edcount");
    if (el && c) {
      var _h = sanitize(el.innerHTML || "");
      var _n = new TextEncoder().encode(_h).length;
      c.textContent = ar((el.innerText || "").length) + " حرف · " + ar(Math.round(_n / 100) / 10) + "/٥.٩ ك.ب";
    }
  }

  function edPayload(status) {
    var el = edBodyEl();
    var html = sanitize(el ? el.innerHTML : "");
    var txt = el ? (el.innerText || "") : "";
    if (!ED.title.trim()) return { err: "اكتب العنوان" };
    var _full = html + ((ED.links || []).length ? '<h2>لينكات</h2>' + ED.links.map(function (l) { return '<p><a href="' + edEsc(l.url) + '">' + edEsc(l.text || l.url) + '</a></p>'; }).join("") : "");
    var _bytes = new TextEncoder().encode(_full).length;
    if (_bytes > 5900) return { err: "النص أطول من المسموح (" + ar(Math.round(_bytes / 1024)) + " ك.ب من ٦) — قسّم المقال أو اختصر" };
    var linksHtml = (ED.links || []).length
      ? '<h2>لينكات</h2>' + ED.links.map(function (l) { return '<p><a href="' + edEsc(l.url) + '" target="_blank" rel="noopener noreferrer">' + edEsc(l.text || l.url) + '</a></p>'; }).join("")
      : "";
    return { title: ED.title.trim(), body: html + linksHtml, tag: ED.sec, kind: ED.kind, status: status };
  }

  function edSave(status) {
    if (ED.busy) return Promise.resolve(false);
    var pay = edPayload(status);
    if (pay.err) { edStatus(pay.err, true); return Promise.resolve(false); }
    var doc = { title: GML.sv(pay.title), body: GML.sv(pay.body), tag: GML.sv(pay.tag), kind: GML.sv(pay.kind), status: GML.sv(pay.status) };
    if (pay.status === "scheduled") {
      if (!ED.publishAt) { edStatus("اختار تاريخ ووقت النشر", true); return Promise.resolve(false); }
      var d0 = new Date(ED.publishAt);
      if (isNaN(d0.getTime())) { edStatus("التاريخ مش مفهوم", true); return Promise.resolve(false); }
      if (d0.getTime() < Date.now() - 60000) { edStatus("الوقت اللي اخترته عدّى — اختار وقت جاي", true); return Promise.resolve(false); }
      doc.publishAt = GML.sv(d0.toISOString());
    }
    if (ED.cover) doc.img = GML.sv(ED.cover);
    var id = ED.editing || (Math.random().toString(36).slice(2, 10) + Date.now().toString(36));
    ED.busy = true;
    edStatus("بيتحفظ…");
    var writes = [{
      update: { name: GML.dn("posts/" + id), fields: doc },
      updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }]
    }];
    (ED.gallery || []).forEach(function (u, i) {
      writes.push({
        update: { name: GML.dn("postimg/" + id + "_" + i), fields: { post: GML.sv(id), n: { integerValue: String(i) }, data: GML.sv(u) } }
      });
    });
    return GML.commit(writes).then(function (r) {
      ED.busy = false;
      if (!r || r.ok === false) { edStatus("تعذر الحفظ (رمز " + ((r && r.status) || "?") + ")", true); return false; }
      ED.editing = id;
      if (status === "published") edStatus("اتحفظ في قاعدة البيانات — بينزل على الموقع خلال ٣٠ دقيقة (السينك)");
      else if (status === "scheduled") {
        var dd = new Date(ED.publishAt);
        edStatus("اتجدول — هينشر " + ar(dd.getDate()) + " " + ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"][dd.getMonth()] + " " + ar((dd.getHours() % 12) || 12) + ":" + ar(dd.getMinutes() < 10 ? "0" + dd.getMinutes() : dd.getMinutes()) + (dd.getHours() < 12 ? " ص" : " م"));
      } else edStatus("اتحفظت مسودة");
      ED.title = ""; ED.cover = ""; ED.gallery = []; ED.links = [];
      var b = document.getElementById("adminwrap");
      if (b && window.GMA) GMA.render(b);
      return true;
    }, function () { ED.busy = false; edStatus("تعذر الحفظ — جرّب تاني", true); return false; });
  }

  function secContent() {
    return edHTML();
  }
  function secSections() {
    if (window.GMCAT && GMCAT.render) {
      try { return GMCAT.render(); } catch (e) { }
    }
    return '<div class="empty">الأقسام والألعاب بتتعدل من اللوحة — استنى ثانية وجرّب تاني.</div>';
  }

  function secMods() {
    if (window.GMMODA && GMMODA.panel) { try { return GMMODA.panel(); } catch (e) { } }
    return '<div class="empty">المودات هتظهر هنا.</div>';
  }

  function secProgs() {
    if (window.GMCAT && GMCAT.progPanel) { try { return GMCAT.progPanel(); } catch (e) { } }
    return '<div class="empty">البرامج هتظهر هنا.</div>';
  }

  var SECS = ["الأعضاء", "الغرف", "المحتوى", "الإعلانات والبلاغات", "الأقسام والألعاب", "المودات", "البرامج"];
  function render(mount) {
    if (!mount) return;
    if (!isStaff()) { mount.innerHTML = '<div class="empty">مفيش صلاحية.</div>'; return; }
    var allowed = SECS.map(function (t, i) { return { t: t, i: i, ok: secOk(i) }; }).filter(function (x) { return x.ok; });
    if (!allowed.length) { mount.innerHTML = '<div class="empty">مفيش صلاحية.</div>'; return; }
    if (allowed.map(function (x) { return x.i; }).indexOf(A.sec) < 0) A.sec = allowed[0].i;
    var h = '<div class="stats" style="margin-bottom:10px">' +
      stat(ar(A.reqs.length), "طلب") + stat(ar(A.mem.length), "عضو") + stat(ar(A.rooms.length), "غرفة") + '</div>' +
      '<div style="font-size:10.5px;color:#5d6a83;margin:-6px 0 8px">نسخة البناء: ' + (window.GM_BUILD || "?") + '</div>';
    h += '<div class="chips" data-xscroll>' + allowed.map(function (x) {
      return '<button data-admsec="' + x.i + '" class="' + (x.i === A.sec ? "on" : "") + '">' + x.t + '</button>';
    }).join("") + '</div>';
    if (A.busy429) h += '<div class="chatnote bad" style="margin:6px 0">الخدمة مشغولة — بنعرض آخر نسخة.</div>';
    if (!A.ready) h += '<div class="empty">بنحمّل…</div>';
    else if (A.sec === 0) h += secMembers();
    else if (A.sec === 1) h += secRooms();
    else if (A.sec === 2) h += secContent();
    else if (A.sec === 3) h += secReports();
    else if (A.sec === 4) h += secSections();
    else if (A.sec === 5) h += secMods();
    else h += secProgs();
    mount.innerHTML = h;
  }

  window.GMA = {
    A: A, loadWho: loadWho, loadAll: loadAll, isStaff: isStaff, PM: PM, render: render,
    approve: approve, reject: reject, setMember: setMember, setRole: setRole, delRole: delRole,
    roomSet: roomSet, createRoom: createRoom, delRoom: delRoom, closeReport: closeReport,
    ED: ED, edTool: edTool, edCount: edCount, edSave: edSave, edPaint: edPaint, edStatus: edStatus,
    edImg: edImg, sanitize: sanitize, edPayload: edPayload, SECTIONS: SECTIONS,
    sec: function (i) { A.sec = i; }
  };
})();
