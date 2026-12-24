/* Gamers Masr — طبقة نشر المودات/البوستات من Firestore (mods_ov / posts_ov)
   قراءة عامة، كتابة للأدمن صاحب الحساب بس (القواعد على السيرفر). */
(function () {
  if (window.GMMODA) return;
  var OWNER = "ppEZaSIqYFSHMKjey1Rd8c453ZY2";
  var LOADED = false, BUSY = false;

  function G() { return window.GM; }
  function owner() { var S = G() && GM.S; return !!(S && S.auth && S.auth.user && S.auth.user.uid === OWNER); }
  function fs(m, p, b) { return window.GML ? GML.fs(m, p, b) : Promise.resolve({ ok: false, status: 0 }); }
  function fields(d) {
    var f = d.fields || {}, out = { id: (d.name || "").split("/").pop() };
    Object.keys(f).forEach(function (k) {
      if ("stringValue" in f[k]) out[k] = f[k].stringValue;
      else if ("booleanValue" in f[k]) out[k] = f[k].booleanValue;
    });
    return out;
  }
  function fetchAll(coll) {
    return fs("GET", "/" + coll + "?pageSize=300").then(function (r) {
      if (!r || !r.ok || !r.j) return [];
      return ((r.j.documents) || []).map(fields);
    }).catch(function () { return []; });
  }
  function modFromDoc(d) {
    var m = {
      id: d.id, title: d.title || "", game: d.game || "", tu: d.tu || "",
      desc: d.desc || "", link: d.link || "", license: d.license || "",
      createdAt: d.createdAt || new Date().toISOString(), tu2: null,
      cover: d.cover || "", pinned: !!d.pinned, hidden: !!d.hidden, _ov: true
    };
    if (d.order != null && d.order !== "") m.order = Number(d.order);
    try { if (d.alts) m.alts = JSON.parse(d.alts); } catch (e) { }
    try { if (d.linkNotes) m.linkNotes = JSON.parse(d.linkNotes); } catch (e) { }
    try { if (d.parts) m.parts = JSON.parse(d.parts); } catch (e) { }
    return m;
  }
  function merge(kind, ovDocs) {
    var S = GM.S;
    var key = kind === "mods" ? "mods" : "posts";
    var staticList = S[key] || [];
    ovDocs = ovDocs.filter(function (d) { return d.kind !== "game" && d.kind !== "section"; });
    var dead = {}; ovDocs.forEach(function (d) { if (d.deleted) dead[d.id] = 1; });
    var out = [], seen = {}, overrides = {};
    staticList.forEach(function (x) { if (!dead[x.id]) out.push(x); seen[x.id] = 1; });
    ovDocs.forEach(function (d) {
      if (d.deleted || !d.title) return;
      var o = kind === "mods" ? modFromDoc(d) : {
        id: d.id, title: d.title || "", tag: d.tag || "أخبار", body: d.body || "",
        createdAt: d.createdAt || new Date().toISOString(), pinned: !!d.pinned, hidden: !!d.hidden, _ov: true
      };
      if (kind === "mods" && d.cover && GM.S.mcovers) GM.S.mcovers[o.id] = d.cover;
      if (kind === "posts" && d.cover && GM.S.photos) GM.S.photos[o.id] = d.cover;
      if (seen[o.id]) {
        for (var i = 0; i < out.length; i++) {
          if (out[i].id === o.id) { out[i] = Object.assign({}, out[i], o); break; }
        }
      } else { out.push(o); seen[o.id] = 1; }
    });
    out.forEach(function (x, i) { if (x.order == null || x.order === "") x.order = i * 10; });
    S[key] = out;
  }
  function refresh() {
    var S = GM.S;
    if (S && S.screen === "admin") { panelPaint(); return; }
    try {
      if (S.screen === "mods" || (S.gname && S.screen === "game")) GM.nav(location.hash || "#/mods");
      else GM.nav(location.hash || "#/");
    } catch (e) { }
  }
  function load(force) {
    if (BUSY || (LOADED && !force)) return Promise.resolve();
    BUSY = true;
    return Promise.all([fetchAll("mods_ov"), fetchAll("posts_ov")]).then(function (res) {
      BUSY = false;
      if (!res[0].length && !res[1].length) return;
      merge("mods", res[0]); merge("posts", res[1]);
      LOADED = true;
      refresh();
    }).catch(function () { BUSY = false; });
  }
  function saveDoc(coll, id, data) {
    if (!owner()) return Promise.resolve({ ok: false, status: 403 });
    var f = {};
    Object.keys(data).forEach(function (k) {
      var v = data[k];
      if (v === undefined) return;
      if (typeof v === "boolean") f[k] = { booleanValue: v };
      else f[k] = { stringValue: v == null ? "" : String(v) };
    });
    return fs("PATCH", "/" + coll + "/" + encodeURIComponent(id), { fields: f });
  }
  function setFlag(coll, id, flag, val) {
    var kind = coll === "mods_ov" ? "mods" : "posts";
    var it = findItem(kind, id) || {};
    var doc = { title: it.title || "", createdAt: it.createdAt || new Date().toISOString() };
    if (kind === "mods") {
      doc.game = it.game || ""; doc.tu = it.tu || ""; doc.desc = it.desc || "";
      doc.link = it.link || ""; doc.license = it.license || ""; doc.cover = it.cover || "";
      if (it.alts) { try { doc.alts = JSON.stringify(it.alts); } catch (e) { } }
      if (it.linkNotes) { try { doc.linkNotes = JSON.stringify(it.linkNotes); } catch (e) { } }
      if (it.parts) { try { doc.parts = JSON.stringify(it.parts); } catch (e) { } }
      if (it.order != null) doc.order = String(it.order);
      doc.pinned = !!it.pinned; doc.hidden = !!it.hidden; doc.deleted = !!it.deleted;
    } else {
      doc.tag = it.tag || "أخبار"; doc.body = it.body || "";
      doc.pinned = !!it.pinned; doc.hidden = !!it.hidden; doc.deleted = !!it.deleted;
    }
    doc[flag] = !!val;
    return saveDoc(coll, id, doc);
  }

  function coll(kind) { return kind === "mods" ? "mods_ov" : "posts_ov"; }
  function findItem(kind, id) {
    var list = kind === "mods" ? (GM.S.mods || []) : (GM.S.posts || []);
    return list.filter(function (x) { return x.id === id; })[0] || null;
  }
  function toast(m) { if (GM && GM.toast) GM.toast(m); }
  function after(msg) { toast(msg); load(true); }

  function menuAction(kind, id, action) {
    var it = findItem(kind, id) || {};
    if (!owner()) { toast("الخيارات دي للأدمن بس"); return; }
    if (action === "pin") {
      return setFlag(coll(kind), id, "pinned", !it.pinned).then(function (r) {
        after(r && r.ok ? (it.pinned ? "اتشال التثبيت" : "اتثبت") : "مش قادر أحفظ — القواعد لسه مش مفعّلة");
      });
    }
    if (action === "hide") {
      return setFlag(coll(kind), id, "hidden", !it.hidden).then(function (r) {
        after(r && r.ok ? (it.hidden ? "بقى ظاهر" : "اتخفى") : "مش قادر أحفظ — القواعد لسه مش مفعّلة");
      });
    }
    if (action === "del") {
      if (!confirm("حذف نهائي؟")) return;
      return setFlag(coll(kind), id, "deleted", true).then(function (r) {
        after(r && r.ok ? "اتحذف" : "مش قادر أحذف — القواعد لسه مش مفعّلة");
      });
    }
    if (action === "up" || action === "down") return move(kind, id, action === "up" ? -1 : 1);
    if (action === "edit") return openForm(kind, it);
  }

  function move(kind, id, dir) {
    var list = kind === "mods" ? (GM.S.mods || []) : (GM.S.posts || []);
    if (kind === "mods") {
      list = (GM.S.mods || []).filter(function (m) { return isOwn() || !m.hidden; })
        .sort(function (a, b) {
          var pd = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
          if (pd) return pd;
          return (a.order == null ? 1e9 : Number(a.order)) - (b.order == null ? 1e9 : Number(b.order));
        });
    } else {
      list = (GM.S.posts || []).slice().sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0); });
    }
    var i = -1;
    list.forEach(function (x, j) { if (x.id === id) i = j; });
    if (i < 0) return;
    var j = i + dir;
    if (j < 0 || j >= list.length) return;
    var a = list[i], b = list[j];
    var ao = (a.order == null ? i * 10 : Number(a.order)), bo = (b.order == null ? j * 10 : Number(b.order));
    if (ao === bo) bo = ao + dir;
    var pa = saveOne(kind, a, ao), pb = saveOne(kind, b, bo);
    return Promise.all([pa, pb]).then(function (rs) {
      if (rs[0] && rs[0].ok && rs[1] && rs[1].ok) after("اتظبط الترتيب");
      else toast("مش قادر أحفظ الترتيب (رمز " + ((rs[0] && rs[0].status) || (rs[1] && rs[1].status) || "?") + ")");
    });
  }
  function isOwn() {
    var S = G() && GM.S;
    return !!(S && S.auth && S.auth.user && S.auth.user.uid === OWNER);
  }
  function saveOne(kind, it, order) {
    var doc;
    if (kind === "mods") {
      doc = {
        title: it.title || "", game: it.game || "", tu: it.tu || "", desc: it.desc || "",
        link: it.link || "", license: it.license || "", cover: it.cover || "",
        createdAt: it.createdAt || new Date().toISOString(), pinned: !!it.pinned, hidden: !!it.hidden,
        deleted: !!it.deleted, order: String(order)
      };
      if (it.alts) { try { doc.alts = JSON.stringify(it.alts); } catch (e) { } }
      if (it.linkNotes) { try { doc.linkNotes = JSON.stringify(it.linkNotes); } catch (e) { } }
      if (it.parts) { try { doc.parts = JSON.stringify(it.parts); } catch (e) { } }
    } else {
      doc = { title: it.title || "", tag: it.tag || "أخبار", body: it.body || "", createdAt: it.createdAt || new Date().toISOString(), pinned: !!it.pinned, hidden: !!it.hidden, deleted: !!it.deleted, order: String(order) };
    }
    return saveDoc(coll(kind), it.id, doc);
  }
  function sheet(html) {
    var d = document.createElement("div");
    d.id = "modEdit";
    d.style.cssText = "position:fixed;inset:0;z-index:300;background:rgba(3,5,10,.72);display:flex;align-items:flex-end;justify-content:center;padding:0";
    d.innerHTML = '<div style="width:100%;max-width:560px;max-height:92vh;overflow:auto;-webkit-overflow-scrolling:touch;background:#0b1220;border:1px solid #23304d;border-radius:18px 18px 0 0;padding:14px 14px calc(104px + env(safe-area-inset-bottom, 0px))">' + html + '</div>';
    document.body.appendChild(d);
    return d;
  }
  function closeSheet() { var d = document.getElementById("modEdit"); if (d && d.parentNode) d.parentNode.removeChild(d); }
  function inp(id, label, val, ph) {
    return '<label style="display:block;margin-top:10px;font-size:12px;color:#9aa6bd">' + label + '</label>' +
      '<input id="' + id + '" value="' + String(val == null ? "" : val).replace(/"/g, "&quot;") + '" placeholder="' + (ph || "") + '" style="width:100%;margin-top:5px;height:40px;border-radius:10px;border:1px solid #26304a;background:#0a0c12;color:#fff;font:inherit;padding:0 10px">';
  }
  function gameOptions(sel) {
    var seen = {}, names = [];
    function add(n) { n = String(n || "").trim(); if (!n || seen[n]) return; seen[n] = 1; names.push(n); }
    try { (GM.catalogGames() || []).forEach(function (g) { add(g && g.name); }); } catch (e) { }
    (GM.S.mods || []).forEach(function (m) { add(m.game); });
    names.sort(function (a, b) { return a.localeCompare(b, "ar"); });
    return '<option value="">— اختار اللعبة —</option>' + names.map(function (n) {
      return '<option value="' + esc2(n) + '"' + (n === sel ? " selected" : "") + '>' + esc2(n) + '</option>';
    }).join("");
  }
  function gamePicker(m) {
    var cur = m.game || "";
    if (!cur) { try { cur = (GM.S.cat && GM.S.cat !== "مودات") ? GM.S.cat : (GM.S.gname || ""); } catch (e) { } }
    return '<label style="display:block;margin-top:10px;font-size:12px;color:#9aa6bd">اللعبة</label>' +
      '<select id="meGame" style="width:100%;margin-top:5px;height:44px;border-radius:10px;border:1px solid #26304a;background:#0a0c12;color:#fff;font:inherit;padding:0 10px">' + gameOptions(cur) + '</select>' +
      '<input id="meGameNew" placeholder="أو اكتب اسم لعبة جديدة" style="width:100%;margin-top:6px;height:38px;border-radius:10px;border:1px solid #26304a;background:#0a0c12;color:#fff;font:inherit;padding:0 10px;font-size:12px">';
  }

  function openForm(kind, it) {
    var m = it || { id: "ov" + Date.now().toString(36), title: "", game: "", tu: "", link: "", desc: "" };
    var isNew = !it;
    var html = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="color:#e6b95c">' + (isNew ? "مود جديد" : "تعديل مود") + '</b><button id="meClose" style="background:none;border:0;color:#9aa6bd;font-size:20px;cursor:pointer">×</button></div>' +
      inp("meTitle", "العنوان", m.title) + gamePicker(m) + inp("meTu", "رقم التحديث", m.tu, "1.3.1") +
      inp("meLink", "اللينك الأساسي", m.link) +
      inp("meOrd", "الترتيب (الأصغر الأول)", m.order != null ? m.order : "", "0", ) +
      inp("meDesc", "الوصف", m.desc) +
      '<label style="display:block;margin-top:10px;font-size:12px;color:#9aa6bd">أجزاء (كل سطر: اللينك | اسم الملف | الحجم)</label>' +
      '<textarea id="meParts" rows="3" style="width:100%;margin-top:5px;border-radius:10px;border:1px solid #26304a;background:#0a0c12;color:#fff;font:inherit;padding:9px" placeholder="https://... | part1.rar | 1.2 GB">' + String((m.parts || []).map(function (x) { return [x.u, x.name, x.size].filter(Boolean).join(" | "); }).join("\n")).replace(/</g, "&lt;") + '</textarea>' +
      '<label style="display:block;margin-top:10px;font-size:12px;color:#9aa6bd">روابط بديلة (كل سطر: اللينك | ملاحظة)</label>' +
      '<textarea id="meAlts" rows="3" style="width:100%;margin-top:5px;border-radius:10px;border:1px solid #26304a;background:#0a0c12;color:#fff;font:inherit;padding:9px" placeholder="https://... | mediafire">' + String((m.alts || []).map(function (x) { return [x.u, x.note].filter(Boolean).join(" | "); }).join("\n")).replace(/</g, "&lt;") + '</textarea>' +
      '<label style="display:block;margin-top:10px;font-size:12px;color:#9aa6bd">الكوفر (صورة)</label>' +
      '<input id="meCover" type="file" accept="image/*" style="margin-top:6px;font-size:12px">' +
      '<div id="meNote" style="font-size:11.5px;color:#7d8aa5;margin-top:8px"></div>' +
      '<button id="meSave" class="btn" style="width:100%;margin-top:14px;position:sticky;bottom:4px;z-index:3;box-shadow:0 -10px 20px rgba(4,6,12,.85)">حفظ المود</button>';
    var d = sheet(html);
    var cover = m.cover || "";
    d.querySelector("#meClose").onclick = closeSheet;
    d.querySelector("#meCover").onchange = function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return;
      var img = new Image(), fr = new FileReader();
      fr.onload = function () { img.onload = function () {
        var c = document.createElement("canvas"), w = img.width, h = img.height, mx = 1100;
        if (w > mx) { h = Math.round(h * mx / w); w = mx; }
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        cover = c.toDataURL("image/webp", 0.75);
        d.querySelector("#meNote").textContent = "الكوفر جاهز · " + Math.round(cover.length / 1024) + "KB";
      }; img.src = fr.result; };
      fr.readAsDataURL(f);
    };
    d.querySelector("#meSave").onclick = function () {
      function lines(id2, keys) {
        var out = [];
        String((d.querySelector(id2) || {}).value || "").split("\n").forEach(function (ln) {
          ln = ln.trim(); if (!ln) return;
          var ps = ln.split("|").map(function (x) { return x.trim(); });
          if (!/^https?:\/\//i.test(ps[0])) return;
          var o2 = {}; o2[keys[0]] = ps[0];
          for (var q = 1; q < keys.length; q++) { if (ps[q]) o2[keys[q]] = ps[q]; }
          out.push(o2);
        });
        return out;
      }
      var o = {
        id: m.id, title: d.querySelector("#meTitle").value.trim(),
        game: (d.querySelector("#meGameNew").value.trim() || d.querySelector("#meGame").value || "").trim(),
        tu: d.querySelector("#meTu").value.trim(), link: d.querySelector("#meLink").value.trim(),
        desc: d.querySelector("#meDesc").value, cover: cover,
        createdAt: m.createdAt || new Date().toISOString(),
        order: (d.querySelector("#meOrd") || {}).value || "",
        parts: lines("#meParts", ["u", "name", "size"]),
        alts: lines("#meAlts", ["u", "note"])
      };
      if (!o.title || !o.game) { d.querySelector("#meNote").textContent = "العنوان واللعبة مطلوبين"; return; }
      if (o.cover.length > 900000) { d.querySelector("#meNote").textContent = "الكوفر كبير — جرّب صورة أصغر"; return; }
      var doc = {
        title: o.title, game: o.game, tu: o.tu, link: o.link, desc: o.desc, cover: o.cover,
        license: m.license || "", createdAt: o.createdAt,
        pinned: !!m.pinned, hidden: !!m.hidden, deleted: !!m.deleted,
        order: String(o.order === "" ? (m.order != null ? m.order : 0) : o.order),
        parts: JSON.stringify(o.parts || []), alts: JSON.stringify(o.alts || [])
      };
      if (m.linkNotes) { try { doc.linkNotes = JSON.stringify(m.linkNotes); } catch (e) { } }
      saveDoc(coll(kind), o.id, doc).then(function (r) {
        if (r && r.ok) { closeSheet(); after("اتحفظ ونزل لايف"); }
        else { d.querySelector("#meNote").textContent = "مش قادر أحفظ (رمز " + ((r && r.status) || "?") + ") — القواعد لسه مش مفعّلة"; }
      });
    };
  }


  function panelPaint() { var b = document.getElementById("adminwrap"); if (b && window.GMA) { try { GMA.render(b); } catch (e) { } } }
  function pbtn(act, id, label, tone) {
    return '<button data-modact="' + act + '" data-mid="' + esc2(id) + '" style="border:1px solid #26304a;background:#0f1729;color:#c9d2e3;border-radius:9px;padding:6px 9px;font:inherit;font-size:11.5px;cursor:pointer' +
      (tone === "bad" ? ';color:#ff8f8f;border-color:rgba(255,120,120,.4)' : (tone === "on" ? ';color:#e6b95c;border-color:rgba(240,199,94,.5)' : '')) + '">' + label + '</button>';
  }
  function esc2(v) { return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function panel() {
    if (!owner()) return '<div class="empty">المودات بتتعدل من حساب صاحب الموقع بس.</div>';
    var list = (GM.S.mods || []).slice().sort(function (a, b) {
      var pd = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0); if (pd) return pd;
      return (a.order == null ? 1e9 : Number(a.order)) - (b.order == null ? 1e9 : Number(b.order));
    });
    var h = '<div style="display:flex;justify-content:space-between;align-items:center;margin:6px 0 8px">' +
      '<b style="color:#e6b95c;font-size:13.5px">المودات (' + list.length + ')</b>' + pbtn("new", "", "+ مود جديد") + '</div>';
    if (!list.length) h += '<div class="empty">مفيش مودات لسه.</div>';
    list.forEach(function (m) {
      h += '<div style="display:flex;align-items:center;gap:6px;padding:8px 0;border-bottom:1px solid #16203a;flex-wrap:wrap">' +
        (mcov(m) ? '<img src="' + esc2(mcov(m)) + '" alt="" style="width:36px;height:36px;border-radius:8px;object-fit:cover">' : '') +
        '<div style="flex:1;min-width:110px"><b style="font-size:12.5px">' + esc2(m.title || "—") + '</b>' +
        '<div style="font-size:11px;color:#7d8aa5;margin-top:2px">' + esc2([m.game, m.tu ? "TU " + m.tu : "", m.pinned ? "مثبت" : "", m.hidden ? "مخفي" : ""].filter(Boolean).join(" · ")) + '</div></div>' +
        pbtn("up", m.id, "▲") + pbtn("down", m.id, "▼") +
        pbtn("pin", m.id, m.pinned ? "إلغاء التثبيت" : "تثبيت", m.pinned ? "on" : "") +
        pbtn("hide", m.id, m.hidden ? "إظهار" : "إخفاء", m.hidden ? "on" : "") +
        pbtn("edit", m.id, "تعديل") + pbtn("del", m.id, "حذف", "bad") + '</div>';
    });
    return h;
  }
  function mcov(m) { try { return GM.S.mcovers[m.id] || m.cover || ""; } catch (e) { return m.cover || ""; } }
  function panelAct(act, id) {
    if (!owner()) { toast("التعديل من حساب صاحب الموقع بس"); return; }
    if (act === "new") return openForm("mods", null);
    if (act === "edit") return openForm("mods", findItem("mods", id) || {});
    if (act === "pin" || act === "hide" || act === "del" || act === "up" || act === "down") {
      var p = menuAction("mods", id, act);
      if (p && p.then) p.then(function () { setTimeout(panelPaint, 600); }, function () { panelPaint(); });
      return p;
    }
  }
  document.addEventListener("click", function (ev) {
    var t = ev.target && ev.target.closest && ev.target.closest("[data-modact]");
    if (!t) return;
    ev.preventDefault();
    panelAct(t.getAttribute("data-modact"), t.getAttribute("data-mid") || "");
  });

  window.GMMODA = { panel: panel, panelAct: panelAct,
    owner: owner, load: load, saveDoc: saveDoc, setFlag: setFlag, refresh: refresh,
    addOrEdit: function (kind, mod) { return saveDoc(kind === "mods" ? "mods_ov" : "posts_ov", mod.id, mod); },
    coll: coll,
    menuAction: menuAction, openForm: openForm, closeSheet: closeSheet
  };
  setTimeout(function () { try { load(); } catch (e) { } }, 1200);
})();
