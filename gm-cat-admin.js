/* Gamers Masr — gm-cat-admin.js
   إدارة الأقسام والألعاب من اللوحة. الكتابة بتروح لـ posts_ov
   (قراءة عامة + كتابة للأدمن صاحب الحساب بس)، والدمج بيحصل وقت العرض
   فوق data/catalog.json و data/posts.json — فمفيش حاجة قديمة بتضيع. */
(function () {
  if (window.GMCAT) return;
  var OWNER = "ppEZaSIqYFSHMKjey1Rd8c453ZY2";
  var COLLS = ["posts_ov", "mods_ov"];
  var WRITE_COLL = "posts_ov";
  var OV = { games: {}, secs: {}, ann: {}, progs: {} };
  var LOADED = false, BUSY = false, ERR = "", NOTE = "";
  var QG = "", SHOWG = 24, GT = "game", PQ = "";

  function G() { return window.GM; }
  function St() { var g = G(); return g && g.S; }
  function owner() { var s = St(); return !!(s && s.auth && s.auth.user && s.auth.user.uid === OWNER); }
  function esc(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  var ARD = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function ar(n) { return String(n).replace(/\d/g, function (d) { return ARD[+d]; }); }
  /* نفس دالة المفاتيح اللي في gm.js بالحرف */
  function gkey(v) {
    return String(v == null ? "" : v).toLowerCase()
      .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[\u064B-\u0652\u0640]/g, "")
      .replace(/\b(ea|sports|official|store|game)\b/g, " ")
      .replace(/[^a-z0-9\u0600-\u06FF]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function fnv(s) {
    var h = 0x811c9dc5; s = String(s || "");
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 0x01000193) >>> 0; }
    return h.toString(36);
  }
  function docId(pre, k) { return pre + fnv(k); }
  function fs(m, p, b) { return window.GML ? GML.fs(m, p, b) : Promise.resolve({ ok: false, status: 0 }); }
  function toast(m) { var g = G(); if (g && g.toast) g.toast(m); }
  function fields(d) {
    var f = d.fields || {}, out = { id: (d.name || "").split("/").pop() };
    Object.keys(f).forEach(function (k) {
      if ("stringValue" in f[k]) out[k] = f[k].stringValue;
      else if ("booleanValue" in f[k]) out[k] = f[k].booleanValue;
      else if ("integerValue" in f[k]) out[k] = Number(f[k].integerValue);
    });
    return out;
  }

  /* ---------------- تحميل + دمج ---------------- */
  function load(force) {
    if (BUSY || (LOADED && !force)) return Promise.resolve();
    BUSY = true;
    var jobs = COLLS.map(function (c) {
      return fs("GET", "/" + c + "?pageSize=300").then(function (r) {
        if (!r || !r.ok) return [];
        return ((r.j && r.j.documents) || []).map(fields).map(function (d) { d._coll = c; return d; });
      }).catch(function () { return []; });
    });
    return Promise.all(jobs).then(function (all) {
      BUSY = false;
      var g = {}, s = {}, ann = {}, pr = {}, n = 0;
      all.forEach(function (docs) {
        docs.forEach(function (d) {
          n++;
          if (d.kind === "game") g[d.id] = d;
          else if (d.kind === "section") s[d.id] = d;
          else if (d.kind === "announce") ann[d.id] = d;
          else if (d.kind === "prog") pr[d.id] = d;
        });
      });
      OV.games = g; OV.secs = s; OV.ann = ann; OV.progs = pr; LOADED = true; ERR = "";
      if (!n && !(GM && GM.S && GM.S.auth && GM.S.auth.user)) ERR = "";
      apply(); refresh();
    }).catch(function () { BUSY = false; });
  }

  function mergeGames() {
    var s = St(); if (!s) return;
    var stat = s.catalogGames || [];
    var byKey = {};
    Object.keys(OV.games).forEach(function (id) { var d = OV.games[id]; if (d.k) byKey[d.k] = d; });
    var out = [], used = {};
    stat.forEach(function (g, i) {
      var k = g._k || gkey(g.name || "");
      var d = byKey[k];
      var it = {};
      Object.keys(g).forEach(function (f) { it[f] = g[f]; });
      it._k = k; it._ord = (g._ord != null ? g._ord : i);
      if (d) {
        used[k] = 1;
        it._coll = d._coll;
        if (d.deleted) return;
        ["name", "nameAr", "cover", "platforms", "store", "url", "desc", "type"].forEach(function (f) {
          if (d[f] != null && d[f] !== "") it[f] = d[f];
        });
        it.hidden = !!d.hidden;
        if (d.order != null && d.order !== "") it._ord = Number(d.order);
        it._ov = true;
      }
      out.push(it);
    });
    Object.keys(byKey).forEach(function (k) {
      var d = byKey[k];
      if (used[k] || d.deleted || !d.name) return;
      out.push({
        _k: k, _ord: (d.order != null && d.order !== "") ? Number(d.order) : -1, _new: true, _ov: true, _coll: d._coll,
        name: d.name || "", nameAr: d.nameAr || "", cover: d.cover || "", platforms: d.platforms || "",
        store: d.store || "", url: d.url || "", desc: d.desc || "", type: d.type || "", hidden: !!d.hidden
      });
    });
    out.sort(function (a, b) { return a._ord - b._ord; });
    s.catalogGames = out;
  }

  function mergeSecs() {
    var s = St(); if (!s) return;
    var posts = s.posts || [], seen = {}, base = [];
    posts.forEach(function (p) {
      var t = p.tag || "";
      if (!t || t === "مودات") return;
      if (seen[t]) return; seen[t] = 1; base.push(t);
    });
    var byTag = {};
    Object.keys(OV.secs).forEach(function (id) { var d = OV.secs[id]; if (d.tag) byTag[gkey(d.tag)] = d; });
    var out = [], usedTag = {};
    base.forEach(function (t, i) {
      var d = byTag[gkey(t)];
      if (d && d.deleted) { usedTag[gkey(t)] = 1; return; }
      var o = { tag: t, label: (d && d.label) || t, hidden: !!(d && d.hidden), _ov: !!d, _coll: d ? d._coll : "", icon: (d && d.icon) || "", parent: (d && d.parent) || "", deleted: !!(d && d.deleted) };
      o._ord = (d && d.order != null && d.order !== "") ? Number(d.order) : i;
      if (d) usedTag[gkey(t)] = 1;
      out.push(o);
    });
    Object.keys(OV.secs).forEach(function (id) {
      var d = OV.secs[id];
      if (d.deleted) return;
      if (d.tag && usedTag[gkey(d.tag)]) return;
      if (!d.tag && !d.label) return;
      out.push({
        tag: d.tag || "", label: d.label || d.tag || "", hidden: !!d.hidden, _ov: true, _new: true, _coll: d._coll,
        icon: d.icon || "", parent: d.parent || "", deleted: !!d.deleted,
        _ord: (d.order != null && d.order !== "") ? Number(d.order) : 900
      });
    });
    out.sort(function (a, b) { return a._ord - b._ord; });
    s.secs = out;
  }

  function mergeAnn() {
    var s = St(); if (!s) return;
    var out = [];
    Object.keys(OV.ann).forEach(function (id) {
      var d = OV.ann[id];
      if (d.deleted || !d.title) return;
      out.push({ id: id, title: d.title || "", body: d.body || "", active: d.active !== false,
                 _ord: (d.order != null && d.order !== "") ? Number(d.order) : 900, _coll: d._coll });
    });
    out.sort(function (a, b) { return a._ord - b._ord; });
    s.ann = out;
  }
  function mergeProgs() {
    var s = St(); if (!s) return;
    var stat = s.progs || [];
    var byKey = {};
    Object.keys(OV.progs).forEach(function (id) { var d = OV.progs[id]; if (d.k) byKey[d.k] = d; });
    var out = [], used = {};
    stat.forEach(function (g, i) {
      var k = g._k || gkey(g.name || "");
      var d = byKey[k];
      var it = {}; Object.keys(g).forEach(function (f) { it[f] = g[f]; });
      it._k = k; it._ord = (g._ord != null ? g._ord : i);
      if (d) {
        used[k] = 1; it._coll = d._coll;
        if (d.deleted) return;
        ["name", "nameAr", "cover", "category", "desc", "url", "developer", "price", "size"].forEach(function (f) {
          if (d[f] != null && d[f] !== "") it[f] = d[f];
        });
        it.hidden = !!d.hidden;
        if (d.order != null && d.order !== "") it._ord = Number(d.order);
        it._ov = true;
      }
      out.push(it);
    });
    Object.keys(byKey).forEach(function (k) {
      var d = byKey[k];
      if (used[k] || d.deleted || !d.name) return;
      out.push({ _k: k, _ord: (d.order != null && d.order !== "") ? Number(d.order) : -1, _new: true, _ov: true, _coll: d._coll,
        name: d.name || "", nameAr: d.nameAr || "", cover: d.cover || "", category: d.category || "", desc: d.desc || "",
        url: d.url || "", developer: d.developer || "", price: d.price || "", size: d.size || "", hidden: !!d.hidden });
    });
    out.sort(function (a, b) { return a._ord - b._ord; });
    s.progs = out;
  }
  function apply() { try { mergeGames(); mergeSecs(); mergeAnn(); mergeProgs(); } catch (e) { } }
  function refresh() {
    var s = St();
    if (s && s.screen === "admin") return;
    try { G().nav(location.hash || "#/"); } catch (e) { }
  }

  /* ---------------- كتابة ---------------- */
  function saveDoc(id, data) {
    if (!owner()) return Promise.resolve({ ok: false, status: 403 });
    var f = {};
    Object.keys(data).forEach(function (k) {
      var v = data[k];
      if (v === undefined) return;
      if (typeof v === "boolean") f[k] = { booleanValue: v };
      else if (typeof v === "number") f[k] = { integerValue: String(Math.round(v)) };
      else f[k] = { stringValue: v == null ? "" : String(v) };
    });
    function put(c) { return fs("PATCH", "/" + c + "/" + encodeURIComponent(id), { fields: f }); }
    return put(WRITE_COLL).then(function (r) {
      if (r && (r.ok || r.status !== 403)) return r;
      var other = WRITE_COLL === "posts_ov" ? "mods_ov" : "posts_ov";
      return put(other).then(function (r2) { if (r2 && r2.ok) WRITE_COLL = other; return r2; });
    });
  }
  function delDoc(id, coll) {
    if (!owner()) return Promise.resolve({ ok: false, status: 403 });
    var list = coll ? [coll] : COLLS.slice();
    return Promise.all(list.map(function (c) {
      return fs("DELETE", "/" + c + "/" + encodeURIComponent(id)).catch(function () { return { ok: true }; });
    })).then(function (rs) {
      for (var i = 0; i < rs.length; i++) if (rs[i] && rs[i].ok) return rs[i];
      return rs[0] || { ok: false, status: 0 };
    });
  }

  function gameDoc(o) {
    return {
      kind: "game", k: o.k || gkey(o.name), name: o.name || "", nameAr: o.nameAr || "",
      cover: o.cover || "", platforms: o.platforms || "", store: o.store || "", url: o.url || "",
      desc: o.desc || "", type: o.type || "", order: (o.order == null || o.order === "") ? 0 : Number(o.order),
      hidden: !!o.hidden, deleted: !!o.deleted, updatedAt: new Date().toISOString()
    };
  }
  function secDoc(o) {
    return {
      kind: "section", tag: o.tag || "", label: o.label || "", order: (o.order == null || o.order === "") ? 900 : Number(o.order),
      hidden: !!o.hidden, deleted: !!o.deleted, icon: o.icon || "", parent: o.parent || "",
      updatedAt: new Date().toISOString()
    };
  }
  function after(msg) { NOTE = msg; toast(msg); paint(); return load(true).then(paint); }

  /* ---------------- أدوات ---------------- */
  function gamesList() { var s = St(); return (s && s.catalogGames) || []; }
  function secsList() { var s = St(); return (s && s.secs) || []; }
  function gameById(k) { return gamesList().filter(function (g) { return g._k === k; })[0] || null; }
  function secById(k) { return secsList().filter(function (x) { return gkey(x.tag || x.label) === k; })[0] || null; }
  function paint() { var b = document.getElementById("adminwrap"); if (b && window.GMA) { try { GMA.render(b); } catch (e) { } } }
  function btn(act, id, label, cls) {
    return '<button data-catact="' + act + '" data-cid="' + esc(id) + '" style="border:1px solid #26304a;background:#0f1729;color:#c9d2e3;border-radius:9px;padding:6px 9px;font:inherit;font-size:11.5px;cursor:pointer' + (cls === "bad" ? ';color:#ff8f8f;border-color:rgba(255,120,120,.4)' : (cls === "on" ? ';color:#e6b95c;border-color:rgba(240,199,94,.5)' : '')) + '">' + label + '</button>';
  }
  function row(inner) {
    return '<div style="display:flex;align-items:center;gap:6px;padding:8px 0;border-bottom:1px solid #16203a;flex-wrap:wrap">' + inner + '</div>';
  }

  /* ---------------- الواجهة ---------------- */
  function render() {
    if (!window.GML) return '<div class="empty">لازم تسجل دخول الأول.</div>';
    if (!owner()) return '<div class="empty">الأقسام والألعاب بتتعدل من حساب صاحب الموقع بس.</div>';
    if (!LOADED && !BUSY) load();
    var s = St();
    var h = '';
    if (ERR) h += '<div class="chatnote bad" style="margin:6px 0">' + esc(ERR) + '</div>';
    if (NOTE) h += '<div class="chatnote" style="margin:6px 0">' + esc(NOTE) + '</div>';

    /* هيكل الموقع */
    h += structHTML();

    /* الألعاب */
    var all = gamesList();
    var shown = all.filter(function (g) { return GT === "all" || ((g.type || "") === "store" ? "store" : "game") === GT; });
    var nStore = all.filter(function (g) { return (g.type || "") === "store"; }).length;
    h += '<div style="display:flex;justify-content:space-between;align-items:center;margin:16px 0 4px">' +
      '<b style="color:#e6b95c;font-size:13.5px">' + (GT === "store" ? "المتاجر" : (GT === "all" ? "الألعاب والمتاجر" : "الألعاب")) + ' (' + shown.length + ')</b>' +
      btn("newgame", "", "+ لعبة جديدة") + '</div>' +
      '<div class="chips" data-xscroll style="margin:2px 0 6px">' +
      [["game", "ألعاب (" + (all.length - nStore) + ")"], ["store", "متاجر (" + nStore + ")"], ["all", "الكل (" + all.length + ")"]].map(function (t) {
        return '<button data-catact="gtype" data-cid="' + t[0] + '" class="' + (GT === t[0] ? "on" : "") + '">' + t[1] + '</button>';
      }).join("") + '</div>' +
      '<div class="searchbox" style="margin:6px 0"><input id="catgq" type="search" placeholder="دوّر على لعبة…" value="' + esc(QG) + '"></div>' +
      '<div id="catglist">' + gamesHTML() + '</div>';
    return h;
  }

  /* ---------------- هيكل الموقع ---------------- */
  var ST_OPEN = {};
  function postCountOf(x) {
    var s = St(); var n = 0;
    (s && s.posts || []).forEach(function (p) { if ((p.tag || "") === (x.tag || "__none__")) n++; });
    return n;
  }
  function secKey(x) { return gkey(x.tag || x.label); }
  function secRow(x, depth, hasKids) {
    var k = secKey(x);
    var n = postCountOf(x);
    var open = !!ST_OPEN[k];
    var pad = 10 + depth * 16;
    var h = '<div style="display:flex;align-items:center;gap:6px;padding:7px 0 7px ' + pad + 'px;border-bottom:1px solid #16203a;flex-wrap:wrap">';
    h += '<button data-catact="stfold" data-cid="' + esc(k) + '" style="background:none;border:0;color:#7d8aa5;font-size:13px;width:16px;cursor:pointer">' + (hasKids ? (open ? "▾" : "▸") : "·") + '</button>';
    h += '<div style="flex:1;min-width:110px"><b style="font-size:13px">' + (x.icon ? esc(x.icon) + " " : "") + esc(x.label || x.tag || "—") + '</b>' +
      '<div style="font-size:11px;color:#7d8aa5;margin-top:2px">' + (x.tag ? "تاج: " + esc(x.tag) : "قسم فاضي") +
      ' · ' + ar(n) + ' مقال' + (x.hidden ? ' · <span style="color:#ff9c9c">مخفي</span>' : '') + (depth ? ' · فرعي' : '') + '</div></div>';
    h += btn("upsec", k, "▲") + btn("downsec", k, "▼");
    h += btn("stsub", k, depth ? "للمستوى الأعلى" : "فرعي") ;
    h += btn("stadd", k, "+ فرعي");
    h += btn("editsec", k, "تعديل");
    h += btn("hidesec", k, x.hidden ? "إظهار" : "إخفاء", x.hidden ? "on" : "");
    h += btn("delsec", k, "حذف", "bad");
    return h + '</div>';
  }
  function structHTML() {
    var secs = secsList();
    var byParent = {};
    var keys = {};
    secs.forEach(function (x) { keys[secKey(x)] = 1; });
    secs.forEach(function (x) {
      var par = (x.parent && keys[gkey(x.parent)]) ? gkey(x.parent) : "";
      (byParent[par] = byParent[par] || []).push(x);
    });
    function kids(par, depth) {
      var list = byParent[par] || [];
      var out = "";
      list.forEach(function (x) {
        var k = secKey(x);
        var has = !!(byParent[k] && byParent[k].length);
        out += secRow(x, depth, has);
        if (has && ST_OPEN[k]) out += kids(k, depth + 1);
      });
      return out;
    }
    var vis = secs.filter(function (x) { return !x.hidden; }).length;
    var hid = secs.length - vis;
    var h = '<div style="margin:14px 0 6px;padding:10px 12px;border:1px solid #23304d;border-radius:14px;background:linear-gradient(180deg,rgba(230,185,92,.07),rgba(255,255,255,.02))">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
      '<b style="color:#e6b95c;font-size:14px">هيكل الموقع</b>' +
      '<span style="font-size:11.5px;color:#9aa6bd">' + ar(secs.length) + ' قسم · ' + ar(vis) + ' ظاهر · ' + ar(hid) + ' مخفي</span>' +
      '</div>' +
      '<div style="font-size:11.5px;color:#7d8aa5;margin:4px 0 8px;line-height:1.7">الشجرة دي هي أقسام الموقع زي ما بتظهر للناس. الترتيب والهيكل بيتحفظوا في السيرفر على طول.</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">' + btn("newsec", "", "+ قسم جديد") +
      (hid ? btn("stshowhidden", "", "استرجاع الأقسام المخفية (" + ar(hid) + ")", "on") : '') + '</div>' +
      (secs.length ? kids("", 0) : '<div class="empty">مفيش أقسام بعد.</div>') +
      '</div>';
    /* أقسام المودات */
    var games = {};
    var s = St();
    (s && s.mods || []).forEach(function (m) { var g = m.game || ""; if (g) games[g] = (games[g] || 0) + 1; });
    var gl = Object.keys(games).sort(function (a, b) { return games[b] - games[a]; });
    h += '<div style="margin:14px 0 6px;padding:10px 12px;border:1px solid #23304d;border-radius:14px;background:rgba(255,255,255,.02)">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="color:#e6b95c;font-size:14px">هيكل أقسام المودات</b>' +
      '<span style="font-size:11.5px;color:#9aa6bd">' + ar(gl.length) + ' لعبة</span></div>' +
      '<div style="font-size:11.5px;color:#7d8aa5;margin:4px 0 8px">ده ترتيب الألعاب اللي بيظهر في بوابة المودات.</div>';
    gl.forEach(function (g) {
      var n = games[g];
      var gd = gameById(gkey(g));
      h += '<div style="display:flex;align-items:center;gap:6px;padding:7px 0;border-bottom:1px solid #16203a;flex-wrap:wrap">' +
        '<div style="flex:1;min-width:110px"><b style="font-size:13px">' + esc(g) + '</b><div style="font-size:11px;color:#7d8aa5">' + ar(n) + ' مود</div></div>' +
        btn("upg", gkey(g), "▲") + btn("downg", gkey(g), "▼") +
        btn("hideg", gkey(g), (gd && gd.hidden) ? "إظهار" : "إخفاء", (gd && gd.hidden) ? "on" : "") +
        '</div>';
    });
    if (!gl.length) h += '<div class="empty">مفيش مودات.</div>';
    h += '</div>';
    return h;
  }

  function gamesHTML() {
    var q = String(QG || "").trim().toLowerCase();
    var list = gamesList().filter(function (g) {
      if (GT !== "all" && ((g.type || "") === "store" ? "store" : "game") !== GT) return false;
      if (!q) return true;
      return (String(g.name || "") + " " + String(g.nameAr || "") + " " + String(g.store || "") + " " + String(g._k || "")).toLowerCase().indexOf(q) >= 0;
    });
    if (!list.length) return '<div class="empty">مفيش نتايج.</div>';
    var shown = list.slice(0, SHOWG);
    var h = shown.map(function (g) {
      var k = g._k || gkey(g.name);
      return row(
        (g.cover ? '<img src="' + esc(g.cover) + '" alt="" style="width:38px;height:38px;border-radius:9px;object-fit:cover">' : '<span style="width:38px;height:38px;border-radius:9px;background:#141a24;display:flex;align-items:center;justify-content:center;font-size:11px;color:#7d8aa5">' + esc(String(g.name || "?").slice(0, 2)) + '</span>') +
        '<div style="flex:1;min-width:110px"><b style="font-size:12.5px">' + esc(g.nameAr || g.name || "—") + '</b>' +
        '<div style="font-size:11px;color:#7d8aa5;margin-top:2px">' + esc([g.name, g.store, g.platforms].filter(Boolean).join(" · ")) + (g.hidden ? ' · <span style="color:#ff9c9c">مخفي</span>' : '') + '</div></div>' +
        btn("upg", k, "▲") + btn("downg", k, "▼") +
        btn("hideg", k, g.hidden ? "إظهار" : "إخفاء", g.hidden ? "on" : "") +
        btn("editg", k, "تعديل") + btn("delg", k, "حذف", "bad")
      );
    }).join("");
    if (list.length > SHOWG) h += '<button data-catact="moreg" style="width:100%;margin-top:10px;padding:10px;border-radius:10px;border:1px solid #26304a;background:#0f1729;color:#c9d2e3;font:inherit;font-size:12px;cursor:pointer">شوف المزيد (' + ar(list.length - SHOWG) + ')</button>';
    return h;
  }

  /* ---------------- نافذة التعديل ---------------- */
  function sheet(html) {
    var d = document.createElement("div");
    d.id = "catEdit";
    d.style.cssText = "position:fixed;inset:0;z-index:320;background:rgba(3,5,10,.72);display:flex;align-items:flex-end;justify-content:center";
    d.innerHTML = '<div style="width:100%;max-width:560px;max-height:92vh;overflow:auto;-webkit-overflow-scrolling:touch;background:#0b1220;border:1px solid #23304d;border-radius:18px 18px 0 0;padding:14px 14px calc(104px + env(safe-area-inset-bottom, 0px))">' + html + '</div>';
    document.body.appendChild(d);
    return d;
  }
  function closeSheet() { var d = document.getElementById("catEdit"); if (d && d.parentNode) d.parentNode.removeChild(d); }
  function lab(t) { return '<label style="display:block;margin-top:10px;font-size:12px;color:#9aa6bd">' + t + '</label>'; }
  function inp(id, label, val, ph, type) {
    return lab(label) + '<input id="' + id + '" type="' + (type || "text") + '" value="' + esc(val) + '" placeholder="' + esc(ph || "") + '" style="width:100%;margin-top:5px;height:40px;border-radius:10px;border:1px solid #26304a;background:#0a0c12;color:#fff;font:inherit;padding:0 10px">';
  }
  function area(id, label, val, ph) {
    return lab(label) + '<textarea id="' + id + '" rows="4" placeholder="' + esc(ph || "") + '" style="width:100%;margin-top:5px;border-radius:10px;border:1px solid #26304a;background:#0a0c12;color:#fff;font:inherit;padding:9px 10px">' + esc(val) + '</textarea>';
  }

  function openGame(g) {
    var isNew = !g;
    var o = g || { name: "", nameAr: "", cover: "", platforms: "", store: "", url: "", desc: "", type: "", order: 0, hidden: false };
    var html = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="color:#e6b95c">' + (isNew ? "لعبة جديدة" : "تعديل لعبة") + '</b>' +
      '<button id="catClose" style="background:none;border:0;color:#9aa6bd;font-size:20px;cursor:pointer">×</button></div>' +
      inp("cgName", "الاسم (زي ما هو في الكتالوج)", o.name, "EA SPORTS FC 27") +
      inp("cgAr", "الاسم العربي (اختياري)", o.nameAr, "إي إيه سبورتس إف سي ٢٧") +
      inp("cgStore", "المتجر", o.store, "EA") +
      inp("cgPlat", "المنصات (بفاصلة)", o.platforms, "PC, PS5, Xbox") +
      inp("cgUrl", "لينك المتجر", o.url, "https://") +
      lab("النوع") + '<select id="cgType" style="width:100%;margin-top:5px;height:40px;border-radius:10px;border:1px solid #26304a;background:#0a0c12;color:#fff;font:inherit;padding:0 8px">' +
      [["", "بدون"], ["free", "مجاني"], ["paid", "مدفوع"], ["store", "متجر"], ["subscription", "اشتراك"]].map(function (t) {
        return '<option value="' + t[0] + '"' + (String(o.type || "") === t[0] ? " selected" : "") + '>' + t[1] + '</option>';
      }).join("") + '</select>' +
      area("cgDesc", "الوصف", o.desc, "سطرين عن اللعبة") +
      inp("cgOrd", "الترتيب (الأصغر يطلع الأول)", o._ord != null ? o._ord : (o.order || 0), "0", "number") +
      lab("الكوفر (صورة)") + '<input id="cgFile" type="file" accept="image/*" style="margin-top:6px;font-size:12px">' +
      '<div id="cgPrev" style="margin-top:8px">' + (o.cover ? '<img src="' + esc(o.cover) + '" style="width:100%;max-height:170px;object-fit:cover;border-radius:12px">' : '') + '</div>' +
      '<label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:12.5px;color:#c9d2e3"><input id="cgHide" type="checkbox"' + (o.hidden ? " checked" : "") + '> مخفية عن الزوار</label>' +
      '<div id="cgNote" style="font-size:11.5px;color:#7d8aa5;margin-top:8px"></div>' +
      '<button id="cgSave" class="btn" style="width:100%;margin-top:14px;position:sticky;bottom:4px;z-index:3;box-shadow:0 -10px 20px rgba(4,6,12,.85)">حفظ اللعبة</button>';
    var d = sheet(html);
    var cover = o.cover || "";
    d.querySelector("#catClose").onclick = closeSheet;
    d.querySelector("#cgFile").onchange = function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return;
      var img = new Image(), fr = new FileReader();
      fr.onload = function () {
        img.onload = function () {
          var c = document.createElement("canvas"), w = img.width, h = img.height, mx = 900;
          if (w > mx) { h = Math.round(h * mx / w); w = mx; }
          c.width = w; c.height = h;
          c.getContext("2d").drawImage(img, 0, 0, w, h);
          cover = c.toDataURL("image/webp", 0.72);
          d.querySelector("#cgPrev").innerHTML = '<img src="' + cover + '" style="width:100%;max-height:170px;object-fit:cover;border-radius:12px">';
          d.querySelector("#cgNote").textContent = "الكوفر جاهز · " + Math.round(cover.length / 1024) + "KB";
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(f);
    };
    d.querySelector("#cgSave").onclick = function () {
      var o2 = {
        k: o._k || gkey(d.querySelector("#cgName").value),
        name: d.querySelector("#cgName").value.trim(),
        nameAr: d.querySelector("#cgAr").value.trim(),
        store: d.querySelector("#cgStore").value.trim(),
        platforms: d.querySelector("#cgPlat").value.trim(),
        url: d.querySelector("#cgUrl").value.trim(),
        type: d.querySelector("#cgType").value,
        desc: d.querySelector("#cgDesc").value,
        order: d.querySelector("#cgOrd").value,
        hidden: d.querySelector("#cgHide").checked,
        cover: cover
      };
      if (!o2.name) { d.querySelector("#cgNote").textContent = "اكتب اسم اللعبة"; return; }
      if (o2.url && !/^https?:\/\//i.test(o2.url)) { d.querySelector("#cgNote").textContent = "لينك المتجر لازم يبدأ بـ http"; return; }
      if (o2.cover.length > 900000) { d.querySelector("#cgNote").textContent = "الكوفر كبير — جرّب صورة أصغر"; return; }
      d.querySelector("#cgNote").textContent = "بيتحفظ…";
      saveDoc(docId("cg_", o2.k), gameDoc(o2)).then(function (r) {
        if (r && r.ok) { closeSheet(); after("اللعبة اتحفظت"); }
        else d.querySelector("#cgNote").textContent = "مش قادر أحفظ (رمز " + ((r && r.status) || "?") + ")";
      });
    };
  }

  function openSec(x, parentKey) {
    var isNew = !x;
    var o = x || { tag: "", label: "", order: 900, hidden: false, icon: "", parent: parentKey || "" };
    var tags = [];
    var s = St();
    (s && s.posts || []).forEach(function (p) { if (p.tag && p.tag !== "مودات" && tags.indexOf(p.tag) < 0) tags.push(p.tag); });
    var html = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="color:#e6b95c">' + (isNew ? "قسم جديد" : "تعديل قسم") + '</b>' +
      '<button id="catClose" style="background:none;border:0;color:#9aa6bd;font-size:20px;cursor:pointer">×</button></div>' +
      inp("csLabel", "اسم القسم (اللي بيظهر للناس)", o.label || o.tag || "", "رياضة") +
      inp("csIcon", "أيقونة (إيموجي أو حرف — اختياري)", o.icon || "", "⚽") +
      inp("csTag", "التاج المرتبط (سيبه فاضي لقسم جديد فاضي)", o.tag || "", "رياضة") +
      '<div style="font-size:11px;color:#7d8aa5;margin-top:6px">تاجات موجودة: ' + esc(tags.join(" · ")) + '</div>' +
      inp("csOrd", "الترتيب", o._ord != null ? o._ord : (o.order || 900), "0", "number") +
      '<label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:12.5px;color:#c9d2e3"><input id="csHide" type="checkbox"' + (o.hidden ? " checked" : "") + '> مخفي عن الزوار</label>' +
      '<div id="csNote" style="font-size:11.5px;color:#7d8aa5;margin-top:8px"></div>' +
      '<button id="csSave" class="btn" style="width:100%;margin-top:14px;position:sticky;bottom:4px;z-index:3;box-shadow:0 -10px 20px rgba(4,6,12,.85)">حفظ القسم</button>';
    var d = sheet(html);
    d.querySelector("#catClose").onclick = closeSheet;
    d.querySelector("#csSave").onclick = function () {
      var o2 = {
        label: d.querySelector("#csLabel").value.trim(),
        tag: d.querySelector("#csTag").value.trim(),
        icon: (d.querySelector("#csIcon") || {}).value ? d.querySelector("#csIcon").value.trim().slice(0, 4) : "",
        order: d.querySelector("#csOrd").value,
        hidden: d.querySelector("#csHide").checked,
        parent: o.parent || ""
      };
      if (!o2.label && !o2.tag) { d.querySelector("#csNote").textContent = "اكتب اسم القسم"; return; }
      d.querySelector("#csNote").textContent = "بيتحفظ…";
      var id = docId("cs_", gkey(o2.tag || o2.label));
      saveDoc(id, secDoc(o2)).then(function (r) {
        if (r && r.ok) { closeSheet(); after("القسم اتحفظ"); }
        else d.querySelector("#csNote").textContent = "مش قادر أحفظ (رمز " + ((r && r.status) || "?") + ")";
      });
    };
  }

  /* ---------------- الحركة والأوامر ---------------- */
  function moveGame(k, dir) {
    var list = gamesList(), i = -1;
    list.forEach(function (g, j) { if (g._k === k) i = j; });
    if (i < 0) return;
    var j = i + dir;
    if (j < 0 || j >= list.length) return;
    var a = list[i], b = list[j];
    var oa = a._ord, ob = b._ord;
    if (oa === ob) { ob = ob + dir; }
    var pa = saveDoc(docId("cg_", a._k), gameDoc({ k: a._k, name: a.name, nameAr: a.nameAr, cover: a.cover, platforms: a.platforms, store: a.store, url: a.url, desc: a.desc, type: a.type, order: ob, hidden: !!a.hidden }));
    var pb = saveDoc(docId("cg_", b._k), gameDoc({ k: b._k, name: b.name, nameAr: b.nameAr, cover: b.cover, platforms: b.platforms, store: b.store, url: b.url, desc: b.desc, type: b.type, order: oa, hidden: !!b.hidden }));
    Promise.all([pa, pb]).then(function (rs) {
      if (rs[0] && rs[0].ok && rs[1] && rs[1].ok) after("اتظبط الترتيب");
      else toast("مش قادر أحفظ الترتيب (رمز " + ((rs[0] && rs[0].status) || (rs[1] && rs[1].status) || "?") + ")");
    });
  }
  function moveSec(k, dir) {
    var list = secsList(), i = -1;
    list.forEach(function (x, j) { if (gkey(x.tag || x.label) === k) i = j; });
    if (i < 0) return;
    var j = i + dir;
    if (j < 0 || j >= list.length) return;
    var a = list[i], b = list[j], oa = a._ord, ob = b._ord;
    if (oa === ob) { ob = ob + dir; }
    var pa = saveDoc(docId("cs_", gkey(a.tag || a.label)), secDoc({ tag: a.tag, label: a.label, order: ob, hidden: !!a.hidden, icon: a.icon, parent: a.parent }));
    var pb = saveDoc(docId("cs_", gkey(b.tag || b.label)), secDoc({ tag: b.tag, label: b.label, order: oa, hidden: !!b.hidden, icon: b.icon, parent: b.parent }));
    Promise.all([pa, pb]).then(function (rs) {
      if (rs[0] && rs[0].ok && rs[1] && rs[1].ok) after("اتظبط ترتيب الأقسام");
      else toast("مش قادر أحفظ الترتيب (رمز " + ((rs[0] && rs[0].status) || (rs[1] && rs[1].status) || "?") + ")");
    });
  }

  function act(a, k) {
    if (!owner()) { toast("التعديل من حساب صاحب الموقع بس"); return; }
    if (a === "gtype") { GT = k || "game"; paint(); return; }
    if (a === "newann") return openAnn(null);
    if (a === "newprog") return openProg(null);
    if (a === "editprog") { var _pg = (((St() || {}).progs) || []).filter(function (x) { return x._k === k; })[0]; if (_pg) return openProg(_pg); return; }
    if (a === "upprog" || a === "downprog") {
      var _pl = (((St() || {}).progs) || []), _pi = -1;
      _pl.forEach(function (x, j) { if (x._k === k) _pi = j; });
      var _pj = _pi + (a === "upprog" ? -1 : 1);
      if (_pi < 0 || _pj < 0 || _pj >= _pl.length) return;
      var _pa = _pl[_pi], _pb = _pl[_pj], _oa = _pa._ord, _ob = _pb._ord;
      if (_oa === _ob) _ob = _oa + (a === "upprog" ? -1 : 1);
      var _w1 = saveDoc(docId("cp_", _pa._k), progDoc({ k: _pa._k, name: _pa.name, nameAr: _pa.nameAr, cover: _pa.cover, category: _pa.category, desc: _pa.desc, url: _pa.url, developer: _pa.developer, price: _pa.price, size: _pa.size, order: _ob, hidden: !!_pa.hidden }));
      var _w2 = saveDoc(docId("cp_", _pb._k), progDoc({ k: _pb._k, name: _pb.name, nameAr: _pb.nameAr, cover: _pb.cover, category: _pb.category, desc: _pb.desc, url: _pb.url, developer: _pb.developer, price: _pb.price, size: _pb.size, order: _oa, hidden: !!_pb.hidden }));
      return Promise.all([_w1, _w2]).then(function (rs) { if (rs[0] && rs[0].ok && rs[1] && rs[1].ok) after("اتظبط الترتيب"); else toast("مش قادر أحفظ الترتيب"); });
    }
    if (a === "hideprog") { var _ph = (((St() || {}).progs) || []).filter(function (x) { return x._k === k; })[0]; if (!_ph) return;
      return saveDoc(docId("cp_", k), progDoc({ k: k, name: _ph.name, nameAr: _ph.nameAr, cover: _ph.cover, category: _ph.category, desc: _ph.desc, url: _ph.url, developer: _ph.developer, price: _ph.price, size: _ph.size, order: _ph._ord, hidden: !_ph.hidden }))
        .then(function (r) { if (r && r.ok) after(_ph.hidden ? "بقى ظاهر" : "اتخفي"); else toast("مش قادر أحفظ"); }); }
    if (a === "delprog") { if (!confirm("حذف البرنامج من القايمة؟")) return;
      return delDoc(docId("cp_", k)).then(function (r) { if (r && r.ok) after("البرنامج اتشال"); else toast("مش قادر أحذف"); }); }
    if (a === "editann") { var _a = (((St() || {}).ann) || []).filter(function (x) { return x.id === k; })[0]; if (_a) return openAnn(_a); return; }
    if (a === "toggleann") {
      var _t = (((St() || {}).ann) || []).filter(function (x) { return x.id === k; })[0];
      if (!_t) return;
      return saveDoc(k, annDoc({ title: _t.title, body: _t.body, order: _t._ord, active: !_t.active }))
        .then(function (r) { if (r && r.ok) after(_t.active ? "الإعلان اتوقف" : "الإعلان بقى ظاهر"); else toast("مش قادر أحفظ (رمز " + ((r && r.status) || "?") + ")"); });
    }
    if (a === "delann") {
      if (!confirm("حذف الإعلان؟")) return;
      return delDoc(k).then(function (r) { if (r && r.ok) after("الإعلان اتشال"); else toast("مش قادر أحذف (رمز " + ((r && r.status) || "?") + ")"); });
    }
    if (a === "stfold") { ST_OPEN[k] = !ST_OPEN[k]; paint(); return; }
    if (a === "stadd" && x) return openSec(null, secKey(x));
    if (a === "stsub" && x) {
      var _par = x.parent || "";
      if (_par) {
        return saveDoc(docId("cs_", gkey(x.tag || x.label)), secDoc({ tag: x.tag, label: x.label, order: x._ord, hidden: !!x.hidden, icon: x.icon, parent: "" }))
          .then(function (r) { if (r && r.ok) after("رجع لمستوى رئيسي"); else toast("مش قادر أحفظ (رمز " + ((r && r.status) || "?") + ")"); });
      }
      var _cands = secsList().filter(function (y) { return secKey(y) !== secKey(x) && !y.parent; });
      if (!_cands.length) { toast("مفيش قسم تاني يبقى أب"); return; }
      var _names = _cands.map(function (y, i) { return (i + 1) + ") " + (y.label || y.tag); }).join("\n");
      var _pick = prompt("ينزل تحت أنهي قسم؟ اكتب الرقم:\n" + _names, "1");
      if (!_pick) return;
      var _idx = parseInt(_pick, 10) - 1;
      if (!(_idx >= 0 && _idx < _cands.length)) { toast("رقم غلط"); return; }
      var _p = _cands[_idx];
      return saveDoc(docId("cs_", gkey(x.tag || x.label)), secDoc({ tag: x.tag, label: x.label, order: x._ord, hidden: !!x.hidden, icon: x.icon, parent: secKey(_p) }))
        .then(function (r) { if (r && r.ok) { ST_OPEN[secKey(_p)] = true; after("بقى فرعي تحت " + (_p.label || _p.tag)); } else toast("مش قادر أحفظ (رمز " + ((r && r.status) || "?") + ")"); });
    }
    if (a === "stshowhidden") {
      var _hid = secsList().filter(function (y) { return y.hidden; });
      if (!_hid.length) { toast("مفيش أقسام مخفية"); return; }
      var _ln = _hid.map(function (y, i) { return (i + 1) + ") " + (y.label || y.tag); }).join("\n");
      var _pk = prompt("أي قسم ترجعه؟ اكتب الرقم (أو اكتب 0 لترجيع الكل):\n" + _ln, "0");
      if (_pk === null || _pk === "") return;
      var _all = String(_pk).trim() === "0";
      var _i2 = parseInt(_pk, 10) - 1;
      var _targets = _all ? _hid : (_i2 >= 0 && _i2 < _hid.length ? [_hid[_i2]] : []);
      if (!_targets.length) { toast("رقم غلط"); return; }
      return Promise.all(_targets.map(function (y) {
        return saveDoc(docId("cs_", gkey(y.tag || y.label)), secDoc({ tag: y.tag, label: y.label, order: y._ord, hidden: false, deleted: false, icon: y.icon, parent: y.parent }));
      })).then(function (rs) {
        var ok = rs.filter(function (r) { return r && r.ok; }).length;
        after(ok === _targets.length ? "اترجّع " + ar(ok) + " قسم" : "اترجّع " + ar(ok) + " من " + ar(_targets.length));
      });
    }
    if (a === "newgame") return openGame(null);
    if (a === "newsec") return openSec(null);
    if (a === "moreg") { SHOWG += 40; paint(); return; }
    var g = gameById(k), x = secById(k);
    if (a === "editg" && g) return openGame(g);
    if (a === "editsec" && x) return openSec(x);
    if (a === "upg") return moveGame(k, -1);
    if (a === "downg") return moveGame(k, 1);
    if (a === "upsec") return moveSec(k, -1);
    if (a === "downsec") return moveSec(k, 1);
    if (a === "hideg" && g) {
      return saveDoc(docId("cg_", g._k), gameDoc({ k: g._k, name: g.name, nameAr: g.nameAr, cover: g.cover, platforms: g.platforms, store: g.store, url: g.url, desc: g.desc, type: g.type, order: g._ord, hidden: !g.hidden }))
        .then(function (r) { if (r && r.ok) after(g.hidden ? "بقت ظاهرة" : "اتخفت"); else toast("مش قادر أحفظ (رمز " + ((r && r.status) || "?") + ")"); });
    }
    if (a === "hidesec" && x) {
      return saveDoc(docId("cs_", gkey(x.tag || x.label)), secDoc({ tag: x.tag, label: x.label, order: x._ord, hidden: !x.hidden, icon: x.icon, parent: x.parent }))
        .then(function (r) { if (r && r.ok) after(x.hidden ? "القسم بقى ظاهر" : "القسم اتخفي"); else toast("مش قادر أحفظ (رمز " + ((r && r.status) || "?") + ")"); });
    }
    if (a === "delg" && g) {
      if (!confirm("حذف اللعبة «" + (g.nameAr || g.name) + "» من القايمة؟")) return;
      return delDoc(docId("cg_", g._k), g._coll).then(function (r) {
        if (!r || !r.ok) return toast("مش قادر أحذف (رمز " + ((r && r.status) || "?") + ")");
        after("اللعبة اتشالت");
      });
    }
    if (a === "delsec" && x) {
      if (x.tag) {
        var _n = postCountOf(x);
        var _msg = "إخفاء القسم «" + (x.label || x.tag) + "»؟\n\n" +
          (_n ? ("فيه " + _n + " مقال — هيختفوا من الموقع مع القسم.\n") : "مفيش مقالات فيه.\n") +
          "مفيش أي حاجة بتتمسح: المقالات تفضل موجودة ولينكاتها المباشرة شغالة، وتقدر ترجع القسم في أي وقت من «استرجاع الأقسام المخفية».";
        if (!confirm(_msg)) return;
        return saveDoc(docId("cs_", gkey(x.tag || x.label)), secDoc({ tag: x.tag, label: x.label, order: x._ord, hidden: true, deleted: true, icon: x.icon, parent: x.parent }))
          .then(function (r) { if (r && r.ok) after("القسم اتخفي — تقدر ترجعه من استرجاع الأقسام المخفية"); else toast("مش قادر أحفظ (رمز " + ((r && r.status) || "?") + ")"); });
      }
      if (!confirm("حذف القسم؟")) return;
      return delDoc(docId("cs_", gkey(x.tag || x.label)), x._coll).then(function (r) {
        if (!r || !r.ok) return toast("مش قادر أحذف (رمز " + ((r && r.status) || "?") + ")");
        after("القسم اتشال");
      });
    }
  }

  document.addEventListener("click", function (ev) {
    var t = ev.target && ev.target.closest && ev.target.closest("[data-catact]");
    if (!t) return;
    ev.preventDefault();
    act(t.getAttribute("data-catact"), t.getAttribute("data-cid") || "");
  });
  document.addEventListener("change", function (ev) {
    if (!ev.target || ev.target.id !== "catpq") return;
    PQ = ev.target.value; paint();
  });
  document.addEventListener("input", function (ev) {
    if (!ev.target || ev.target.id !== "catgq") return;
    QG = ev.target.value;
    var box = document.getElementById("catglist");
    if (box) box.innerHTML = gamesHTML();
  });

  function annDoc(o) { return { kind: "announce", title: o.title || "", body: o.body || "", active: o.active !== false, order: (o.order == null || o.order === "") ? 900 : Number(o.order), updatedAt: new Date().toISOString() }; }
  function annPanel() {
    if (!owner()) return "";
    var list = (St() && St().ann) || [];
    var h = '<div style="display:flex;justify-content:space-between;align-items:center;margin:6px 0 8px">' +
      '<b style="color:#e6b95c;font-size:13.5px">الإعلانات (' + list.length + ')</b>' + btn("newann", "", "+ إعلان جديد") + '</div>';
    if (!list.length) h += '<div class="empty">مفيش إعلانات — أي إعلان بيتكتب هنا بيظهر لكل الناس في الرئيسية وفي شريط «عاجل».</div>';
    list.forEach(function (a) {
      h += row('<div style="flex:1;min-width:120px"><b style="font-size:13px">' + esc(a.title) + '</b>' +
        '<div style="font-size:11px;color:#7d8aa5;margin-top:2px">' + (a.active ? "ظاهر للناس" : '<span style="color:#ff9c9c">موقوف</span>') + '</div></div>' +
        btn("editann", a.id, "تعديل") + btn("toggleann", a.id, a.active ? "إيقاف" : "تشغيل", a.active ? "" : "on") + btn("delann", a.id, "حذف", "bad"));
    });
    return h;
  }
  function openAnn(a) {
    var o = a || { title: "", body: "", active: true, order: 900 };
    var html = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="color:#e6b95c">' + (a ? "تعديل إعلان" : "إعلان جديد") + '</b>' +
      '<button id="catClose" style="background:none;border:0;color:#9aa6bd;font-size:20px;cursor:pointer">×</button></div>' +
      inp("anTitle", "العنوان", o.title, "أهلاً بكل إخواتي الجيمرز") +
      area("anBody", "نص الإعلان", o.body, "اكتب الإعلان هنا…") +
      inp("anOrd", "الترتيب (الأصغر الأول)", o._ord != null ? o._ord : (o.order || 900), "900", "number") +
      '<label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:12.5px;color:#c9d2e3"><input id="anActive" type="checkbox"' + (o.active !== false ? " checked" : "") + '> ظاهر للناس</label>' +
      '<div id="anNote" style="font-size:11.5px;color:#7d8aa5;margin-top:8px"></div>' +
      '<button id="anSave" class="btn" style="width:100%;margin-top:14px;position:sticky;bottom:4px;z-index:3;box-shadow:0 -10px 20px rgba(4,6,12,.85)">حفظ الإعلان</button>';
    var d = sheet(html);
    d.querySelector("#catClose").onclick = closeSheet;
    d.querySelector("#anSave").onclick = function () {
      var o2 = { title: d.querySelector("#anTitle").value.trim(), body: d.querySelector("#anBody").value.trim(),
                 order: d.querySelector("#anOrd").value, active: d.querySelector("#anActive").checked };
      if (!o2.title) { d.querySelector("#anNote").textContent = "اكتب عنوان الإعلان"; return; }
      d.querySelector("#anNote").textContent = "بيتحفظ…";
      var id = a ? a.id : docId("an_", o2.title + Date.now());
      saveDoc(id, annDoc(o2)).then(function (r) {
        if (r && r.ok) { closeSheet(); after("الإعلان اتحفظ"); }
        else d.querySelector("#anNote").textContent = "مش قادر أحفظ (رمز " + ((r && r.status) || "?") + ")";
      });
    };
  }

  function progDoc(o) {
    return { kind: "prog", k: o.k || gkey(o.name), name: o.name || "", nameAr: o.nameAr || "", cover: o.cover || "",
      category: o.category || "", desc: o.desc || "", url: o.url || "", developer: o.developer || "",
      price: o.price || "", size: o.size || "", order: (o.order == null || o.order === "") ? 0 : Number(o.order),
      hidden: !!o.hidden, deleted: !!o.deleted, updatedAt: new Date().toISOString() };
  }
  function progPanel() {
    if (!owner()) return '<div class="empty">البرامج بتتعدل من حساب صاحب الموقع بس.</div>';
    var list = (St() && St().progs) || [];
    var q = String(PQ || "").trim().toLowerCase();
    var shown = list.filter(function (g) { return !q || (String(g.name) + " " + String(g.nameAr || "") + " " + String(g.category || "")).toLowerCase().indexOf(q) >= 0; });
    var h = '<div style="display:flex;justify-content:space-between;align-items:center;margin:6px 0 8px">' +
      '<b style="color:#e6b95c;font-size:13.5px">البرامج (' + shown.length + ')</b>' + btn("newprog", "", "+ برنامج جديد") + '</div>' +
      '<div class="searchbox" style="margin:6px 0"><input id="catpq" type="search" placeholder="دوّر على برنامج…" value="' + esc(PQ) + '"></div>';
    if (!shown.length) h += '<div class="empty">مفيش نتايج.</div>';
    shown.slice(0, 30).forEach(function (g) {
      var k = g._k;
      h += row((g.cover ? '<img src="' + esc(g.cover) + '" alt="" style="width:38px;height:38px;border-radius:9px;object-fit:cover">' : '') +
        '<div style="flex:1;min-width:110px"><b style="font-size:12.5px">' + esc(g.nameAr || g.name) + '</b>' +
        '<div style="font-size:11px;color:#7d8aa5;margin-top:2px">' + esc([g.name, g.category].filter(Boolean).join(" · ")) + (g.hidden ? ' · <span style="color:#ff9c9c">مخفي</span>' : '') + '</div></div>' +
        btn("upprog", k, "▲") + btn("downprog", k, "▼") +
        btn("hideprog", k, g.hidden ? "إظهار" : "إخفاء", g.hidden ? "on" : "") +
        btn("editprog", k, "تعديل") + btn("delprog", k, "حذف", "bad"));
    });
    if (shown.length > 30) h += '<div style="font-size:11px;color:#7d8aa5;margin-top:8px">باقي ' + (shown.length - 30) + ' — استخدم البحث.</div>';
    return h;
  }
  /* أقسام البرامج: بتتاخد من الأقسام الموجودة فعلًا في التطبيق */
  var PROG_CATS = ["أساسيات", "برامج ألعاب", "جرافيك ومونتاج", "حماية وأمان", "داونلود مانجر", "صيانة وتنضيف", "ويندوز"];
  function progCats() {
    var out = PROG_CATS.slice();
    try {
      var st = St() || {};
      ((st.progs) || []).forEach(function (g) {
        var c = String((g && g.category) || "").trim();
        if (c && out.indexOf(c) < 0) out.push(c);
      });
    } catch (e) { }
    return out;
  }
  function catSelectHTML(cur) {
    var cats = progCats();
    var c0 = String(cur || "").trim();
    if (c0 && cats.indexOf(c0) < 0) cats.push(c0);
    var opts = cats.map(function (c) {
      return '<option value="' + esc(c) + '"' + (c === c0 ? " selected" : "") + '>' + esc(c) + '</option>';
    }).join("");
    if (!c0) opts = '<option value="" selected>اختر القسم…</option>' + opts;
    return lab("القسم") + '<select id="cpCat" style="width:100%;margin-top:5px;height:40px;border-radius:10px;border:1px solid #26304a;background:#0a0c12;color:#fff;font:inherit;padding:0 10px">' + opts + '</select>';
  }
  function openProg(g) {
    var o = g || { name: "", nameAr: "", category: "", desc: "", url: "", developer: "", price: "", size: "", cover: "", _ord: 0, hidden: false };
    var html = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="color:#e6b95c">' + (g ? "تعديل برنامج" : "برنامج جديد") + '</b>' +
      '<button id="catClose" style="background:none;border:0;color:#9aa6bd;font-size:20px;cursor:pointer">×</button></div>' +
      inp("cpName", "الاسم", o.name, "VLC") +
      inp("cpAr", "الاسم العربي (اختياري)", o.nameAr, "في إل سي") +
      catSelectHTML(o.category) +
      inp("cpUrl", "لينك التحميل أو الموقع", o.url, "https://") +
      inp("cpDev", "المطوّر", o.developer, "VideoLAN") +
      inp("cpPrice", "السعر", o.price, "مجاني") +
      inp("cpSize", "الحجم", o.size, "40 MB") +
      area("cpDesc", "الوصف", o.desc, "سطرين عن البرنامج") +
      inp("cpOrd", "الترتيب (الأصغر الأول)", o._ord != null ? o._ord : (o.order || 0), "0", "number") +
      lab("الكوفر (صورة)") + '<input id="cpFile" type="file" accept="image/*" style="margin-top:6px;font-size:12px">' +
      '<div id="cpPrev" style="margin-top:8px">' + (o.cover ? '<img src="' + esc(o.cover) + '" style="width:100%;max-height:150px;object-fit:cover;border-radius:12px">' : '') + '</div>' +
      '<label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:12.5px;color:#c9d2e3"><input id="cpHide" type="checkbox"' + (o.hidden ? " checked" : "") + '> مخفي عن الزوار</label>' +
      '<div id="cpNote" style="font-size:11.5px;color:#7d8aa5;margin-top:8px"></div>' +
      '<button id="cpSave" class="btn" style="width:100%;margin-top:14px;position:sticky;bottom:4px;z-index:3;box-shadow:0 -10px 20px rgba(4,6,12,.85)">حفظ البرنامج</button>';
    var d = sheet(html);
    var cover = o.cover || "";
    d.querySelector("#catClose").onclick = closeSheet;
    d.querySelector("#cpFile").onchange = function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return;
      var img = new Image(), fr = new FileReader();
      fr.onload = function () { img.onload = function () {
        var c = document.createElement("canvas"), w = img.width, h = img.height, mx = 800;
        if (w > mx) { h = Math.round(h * mx / w); w = mx; }
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        cover = c.toDataURL("image/webp", 0.72);
        d.querySelector("#cpPrev").innerHTML = '<img src="' + cover + '" style="width:100%;max-height:150px;object-fit:cover;border-radius:12px">';
        d.querySelector("#cpNote").textContent = "الكوفر جاهز · " + Math.round(cover.length / 1024) + "KB";
      }; img.src = fr.result; };
      fr.readAsDataURL(f);
    };
    d.querySelector("#cpSave").onclick = function () {
      var o2 = { k: o._k || gkey(d.querySelector("#cpName").value), name: d.querySelector("#cpName").value.trim(),
        nameAr: d.querySelector("#cpAr").value.trim(), category: d.querySelector("#cpCat").value.trim(),
        url: d.querySelector("#cpUrl").value.trim(), developer: d.querySelector("#cpDev").value.trim(),
        price: d.querySelector("#cpPrice").value.trim(), size: d.querySelector("#cpSize").value.trim(),
        desc: d.querySelector("#cpDesc").value, order: d.querySelector("#cpOrd").value,
        hidden: d.querySelector("#cpHide").checked, cover: cover };
      if (!o2.name) { d.querySelector("#cpNote").textContent = "اكتب اسم البرنامج"; return; }
      if (!o2.category) { d.querySelector("#cpNote").textContent = "اختار القسم الأول"; return; }
      if (o2.url && !/^https?:\/\//i.test(o2.url)) { d.querySelector("#cpNote").textContent = "اللينك لازم يبدأ بـ http"; return; }
      if (o2.cover.length > 700000) { d.querySelector("#cpNote").textContent = "الكوفر كبير — جرّب صورة أصغر"; return; }
      d.querySelector("#cpNote").textContent = "بيتحفظ…";
      saveDoc(docId("cp_", o2.k), progDoc(o2)).then(function (r) {
        if (r && r.ok) { closeSheet(); after("البرنامج اتحفظ"); }
        else d.querySelector("#cpNote").textContent = "مش قادر أحفظ (رمز " + ((r && r.status) || "?") + ")";
      });
    };
  }

  window.GMCAT = { progPanel: progPanel, openProg: openProg, annPanel: annPanel, openAnn: openAnn, load: load, render: render, apply: apply, openGame: openGame, openSec: openSec, owner: owner, OV: OV };
  setTimeout(function () { try { load(); } catch (e) { } }, 1500);
})();
