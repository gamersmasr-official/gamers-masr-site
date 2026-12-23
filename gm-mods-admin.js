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
    try { if (d.alts) m.alts = JSON.parse(d.alts); } catch (e) { }
    try { if (d.linkNotes) m.linkNotes = JSON.parse(d.linkNotes); } catch (e) { }
    return m;
  }
  function merge(kind, ovDocs) {
    var S = GM.S;
    var key = kind === "mods" ? "mods" : "posts";
    var staticList = S[key] || [];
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
    S[key] = out;
  }
  function refresh() {
    var S = GM.S;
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
    if (action === "edit") return openForm(kind, it);
  }

  function sheet(html) {
    var d = document.createElement("div");
    d.id = "modEdit";
    d.style.cssText = "position:fixed;inset:0;z-index:300;background:rgba(3,5,10,.72);display:flex;align-items:flex-end;justify-content:center;padding:0";
    d.innerHTML = '<div style="width:100%;max-width:560px;max-height:92vh;overflow:auto;background:#0b1220;border:1px solid #23304d;border-radius:18px 18px 0 0;padding:14px">' + html + '</div>';
    document.body.appendChild(d);
    return d;
  }
  function closeSheet() { var d = document.getElementById("modEdit"); if (d && d.parentNode) d.parentNode.removeChild(d); }
  function inp(id, label, val, ph) {
    return '<label style="display:block;margin-top:10px;font-size:12px;color:#9aa6bd">' + label + '</label>' +
      '<input id="' + id + '" value="' + String(val == null ? "" : val).replace(/"/g, "&quot;") + '" placeholder="' + (ph || "") + '" style="width:100%;margin-top:5px;height:40px;border-radius:10px;border:1px solid #26304a;background:#0a0c12;color:#fff;font:inherit;padding:0 10px">';
  }
  function openForm(kind, it) {
    var m = it || { id: "ov" + Date.now().toString(36), title: "", game: "", tu: "", link: "", desc: "" };
    var isNew = !it;
    var html = '<div style="display:flex;justify-content:space-between;align-items:center"><b style="color:#e6b95c">' + (isNew ? "مود جديد" : "تعديل مود") + '</b><button id="meClose" style="background:none;border:0;color:#9aa6bd;font-size:20px;cursor:pointer">×</button></div>' +
      inp("meTitle", "العنوان", m.title) + inp("meGame", "اللعبة", m.game, "FC 27") + inp("meTu", "رقم التحديث", m.tu, "1.3.1") +
      inp("meLink", "اللينك الأساسي", m.link) + inp("meDesc", "الوصف", m.desc) +
      '<label style="display:block;margin-top:10px;font-size:12px;color:#9aa6bd">الكوفر (صورة)</label>' +
      '<input id="meCover" type="file" accept="image/*" style="margin-top:6px;font-size:12px">' +
      '<div id="meNote" style="font-size:11.5px;color:#7d8aa5;margin-top:8px"></div>' +
      '<button id="meSave" class="btn" style="width:100%;margin-top:14px">حفظ</button>';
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
      var o = {
        id: m.id, title: d.querySelector("#meTitle").value.trim(), game: d.querySelector("#meGame").value.trim(),
        tu: d.querySelector("#meTu").value.trim(), link: d.querySelector("#meLink").value.trim(),
        desc: d.querySelector("#meDesc").value, cover: cover,
        createdAt: m.createdAt || new Date().toISOString()
      };
      if (!o.title || !o.game) { d.querySelector("#meNote").textContent = "العنوان واللعبة مطلوبين"; return; }
      if (o.cover.length > 900000) { d.querySelector("#meNote").textContent = "الكوفر كبير — جرّب صورة أصغر"; return; }
      saveDoc(coll(kind), o.id, o).then(function (r) {
        if (r && r.ok) { closeSheet(); after("اتحفظ ونزل لايف"); }
        else { d.querySelector("#meNote").textContent = "مش قادر أحفظ (رمز " + ((r && r.status) || "?") + ") — القواعد لسه مش مفعّلة"; }
      });
    };
  }


  window.GMMODA = {
    owner: owner, load: load, saveDoc: saveDoc, setFlag: setFlag, refresh: refresh,
    addOrEdit: function (kind, mod) { return saveDoc(kind === "mods" ? "mods_ov" : "posts_ov", mod.id, mod); },
    coll: coll,
    menuAction: menuAction, openForm: openForm, closeSheet: closeSheet
  };
  setTimeout(function () { try { load(); } catch (e) { } }, 1200);
})();
