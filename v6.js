/* ============================================================
   Gamers Masr — v6 engine «المجلة»
   طبقة تصميم + بحث فوري + قارئ مقالات + أوفلاين (PWA)
   تحل محل: mzHome / landingH / landingFootH / srView
   ============================================================ */
(function () {
  "use strict";
  if (window.__gm6) return;
  window.__gm6 = 1;

  var G6 = {
    posts: [], covers: {}, thumbs: {}, mods: [], programs: [],
    ready: false, loading: false, cat: "", q: "", tab: "all",
    saved: [], painted: false
  };
  try { G6.saved = JSON.parse(localStorage.getItem("gm6_saved") || "[]") || []; } catch (e) { G6.saved = []; }

  /* ---------------- utils ---------------- */
  function E(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  var ARD = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function ar(n) { return String(n).replace(/\d/g, function (d) { return ARD[+d]; }); }
  function nz(t) {
    return String(t || "").toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 1632); })
      .replace(/\s+/g, " ").trim();
  }
  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  function fdate(ts) {
    var d = new Date(ts || Date.now());
    if (isNaN(d)) return "";
    return ar(d.getDate()) + " " + MONTHS[d.getMonth()] + " " + ar(d.getFullYear());
  }
  function ago(ts) {
    var d = new Date(ts || 0).getTime();
    if (!d) return "";
    var m = Math.max(0, (Date.now() - d) / 60000);
    if (m < 60) return "دلوقتي";
    if (m < 1440) return "من " + ar(Math.round(m / 60)) + " ساعة";
    if (m < 10080) return "من " + ar(Math.round(m / 1440)) + " يوم";
    return fdate(ts);
  }
  function rtime(b) {
    var w = String(b || "").trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(w / 190));
  }
  function dek(b, max) {
    var t = String(b || "").replace(/\s+/g, " ").trim();
    if (t.length > (max || 150)) t = t.slice(0, max || 150).replace(/[\s،,.]+$/, "") + "…";
    return t;
  }
  /* حاوية التوست تختفي وهي فاضية */
  function watchToast() {
    var t = document.getElementById("ts");
    if (!t || t.__gmw) return;
    t.__gmw = 1;
    var sync = function () {
      var has = String(t.textContent || "").trim().length > 0;
      t.style.display = has ? "" : "none";
    };
    sync();
    try { new MutationObserver(sync).observe(t, { childList: true, characterData: true, subtree: true }); } catch (e) { }
  }
  function isGuest() { return !(window.S && window.S.user); }

  /* ---------------- data ---------------- */
  function grab(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function loadData() {
    if (G6.ready) return Promise.resolve(true);
    if (G6.loading) return G6.loading;
    G6.loading = Promise.all([
      grab("data/posts.json"), grab("data/covers.json"), grab("data/posts_thumb.json"),
      grab("data/mods.json"), grab("data/catalog.json"),
      grab("data/excerpts.json"), grab("data/review.json"), grab("data/photos.json")
    ]).then(function (r) {
      var posts = Array.isArray(r[0]) ? r[0] : [];
      posts = posts.filter(function (p) { return p && p.id && p.title && p.tag !== "تحديث التطبيق"; });
      /* المنشور غير المنشور ما يظهرش في المجلة */
      var rev = (r[6] && Array.isArray(r[6].posts)) ? r[6].posts : null;
      if (rev && rev.length) {
        var ok = {};
        rev.forEach(function (id) { ok[id] = 1; });
        posts = posts.filter(function (p) { return ok[p.id]; });
      }
      posts.sort(function (a, b) { return String(b.createdAt || "").localeCompare(String(a.createdAt || "")); });
      G6.posts = posts;
      G6.covers = (r[1] && r[1].posts) || {};
      G6.ex = (r[5] && typeof r[5] === "object") ? r[5] : {};
      G6.photos = (r[7] && typeof r[7] === "object") ? r[7] : {};
      G6.thumbs = (r[2] && typeof r[2] === "object") ? r[2] : {};
      G6.mods = Array.isArray(r[3]) ? r[3] : [];
      G6.programs = (r[4] && Array.isArray(r[4].programs)) ? r[4].programs : [];
      G6.ready = true; G6.loading = false;
      return true;
    });
    return G6.loading;
  }

  var CAT_ORDER = ["أخبار", "رياضة", "مراجعات", "شروحات", "ترفيه"];
  function catLabel(t) {
    if (!t) return "المجلة";
    if (t === "FC 27" || t === "مودات") return "مودات";
    return t;
  }
  /* نص الكارت: مقتطف حقيقي، وممنوع يظهر لينك خام */
  function excerptOf(p) {
    var e = (G6.ex && G6.ex[p.id]) || "";
    if (e) return e;
    var b = String((p && p.body) || "").trim();
    if (!b || /^https?:\/\//i.test(b) || /blogspot\.com/i.test(b)) return "";
    return b;
  }
  function cov(p) {
    if (G6.photos && G6.photos[p.id]) return G6.photos[p.id];
    if (p.img) return p.img;
    if (window.covSrc) { try { var s = covSrc("posts", p.id, p); if (s) return s; } catch (e) { } }
    return G6.covers[p.id] || G6.thumbs[p.id] || "";
  }
  function livePosts() {
    var live = (window.S && Array.isArray(window.S.posts)) ? window.S.posts : null;
    if (!live || !live.length) return null;
    var hid = window.HID || function () { return false; };
    return live.filter(function (p) { return p && p.id && p.title && !hid(p) && p.tag !== "تحديث التطبيق"; })
      .slice().sort(function (a, b) { return String(b.createdAt || "").localeCompare(String(a.createdAt || "")); });
  }
  function allPosts() { return livePosts() || G6.posts || []; }
  function isMemberPost(p) { return !!(window.S && window.S.user) && livePosts() && livePosts().indexOf(p) >= 0; }

  /* ---------------- visuals ---------------- */
  var HUES = {
    "أخبار": ["#ff4d3d", "#ff8a5c", "📰"],
    "رياضة": ["#22c98a", "#0f7a5a", "⚽"],
    "ترفيه": ["#a06cff", "#5b2f9e", "🎬"],
    "مراجعات": ["#ffb03a", "#a35c12", "🔍"],
    "شروحات": ["#31c4d8", "#0d5b6b", "🛠"],
    "مودات": ["#5c7cff", "#26327a", "🧩"]
  };
  function hue(t) { return HUES[t] || ["#7a88a8", "#2a3348", "🎮"]; }
  function ph(p, cls) {
    var h = hue(catLabel(p.tag));
    return '<div class="' + (cls || "") + ' g6-ph" style="--c1:' + h[0] + '"><b>' + h[2] + '</b><span>' +
      E(catLabel(p.tag)) + '</span></div>';
  }
  function coverEl(p, cls) {
    var src = cov(p);
    var attrs = (window.S && window.S.user) ? ' data-covp="' + E(p.id) + '"' : '';
    if (src) {
      return '<div class="' + (cls || "") + '"' + attrs + '><img src="' + E(src) + '" alt="' + E(p.title) +
        '" loading="lazy" decoding="async"></div>';
    }
    return '<div class="' + (cls || "") + (window.S && window.S.user ? " g6-ph" : " g6-ph") + '"' + attrs + '" style="--c1:' + hue(catLabel(p.tag))[0] + '"><b>' +
      hue(catLabel(p.tag))[2] + '</b><span>' + E(catLabel(p.tag)) + '</span></div>';
  }
  function saveBtn(p) {
    var on = G6.saved.indexOf(p.id) >= 0;
    return '<button class="g6-sv' + (on ? " on" : "") + '" aria-label="حفظ المقال" ' +
      'onclick="event.stopPropagation();gm6Save(\'' + E(p.id) + '\',this)">' + (on ? "♥" : "♡") + '</button>';
  }

  /* ---------------- cards ---------------- */
  function card(p, i, cls) {
    return '<article class="g6-card ' + (cls || "") + ' g6-rv" onclick="gm6Open(\'' + E(p.id) + '\')">' +
      coverEl(p, "g6-cover") +
      '<span class="g6-crub">' + E(catLabel(p.tag)) + '</span>' +
      '<h3>' + E(p.title) + '</h3>' +
      (excerptOf(p) ? '<p class="g6-dek">' + E(dek(excerptOf(p), 120)) + '</p>' : '') +
      '<div class="g6-cm"><span>' + E(ago(p.createdAt)) + '</span><i></i><span>' + ar(rtime(p.body)) + ' دقايق قراءة</span>' + saveBtn(p) + '</div>' +
      '</article>';
  }
  function sideItem(p) {
    var src = cov(p);
    return '<article class="g6-si" onclick="gm6Open(\'' + E(p.id) + '\')">' +
      (src ? '<div class="g6-sith"><img src="' + E(src) + '" alt="" loading="lazy" decoding="async"></div>'
        : '<div class="g6-sith g6-ph" style="--c1:' + hue(catLabel(p.tag))[0] + '"><b>' + hue(catLabel(p.tag))[2] + '</b></div>') +
      '<div><span class="g6-crub">' + E(catLabel(p.tag)) + '</span><h3>' + E(p.title) + '</h3>' +
      '<div class="g6-meta"><span>' + E(ago(p.createdAt)) + '</span><i></i><span>' + ar(rtime(p.body)) + ' د</span></div></div>' +
      '</article>';
  }

  function tabsHtml(ps) {
    var cnt = {}, seenLabel = {};
    ps.forEach(function (p) {
      if (!p.tag || p.tag === "تحديث التطبيق") return;
      cnt[p.tag] = (cnt[p.tag] || 0) + 1;
    });
    var cats = CAT_ORDER.filter(function (c) { return cnt[c]; });
    cats.forEach(function (c) { seenLabel[catLabel(c)] = 1; });
    var extra = Object.keys(cnt).filter(function (c) {
      if (CAT_ORDER.indexOf(c) >= 0) return false;
      if (seenLabel[catLabel(c)]) return false;
      seenLabel[catLabel(c)] = 1;
      return true;
    });
    var list = [{ k: "", t: "الكل", n: ps.length }].concat(
      cats.map(function (c) { return { k: c, t: c, n: cnt[c] }; }),
      extra.map(function (c) { return { k: c, t: catLabel(c), n: cnt[c] }; })
    );
    return list.map(function (o) {
      return '<button class="g6-tab' + (G6.cat === o.k ? " on" : "") + '" data-k="' + E(o.k) + '" ' +
        'onclick="gm6Cat(\'' + E(o.k) + '\')">' + E(o.t) + ' <i>' + ar(o.n) + '</i></button>';
    }).join("");
  }

  function gridHtml(ps, ex) {
    ex = ex || {};
    var list = ps.filter(function (p) { return !p.yt && !ex[p.id]; });
    if (G6.cat) {
      list = list.filter(function (p) { return p.tag === G6.cat; });
    }
    if (!list.length) return '<div class="g6-empty">مفيش مقالات في القسم ده لسه.</div>';
    return list.slice(0, 13).map(function (p, i) {
      return card(p, i, i === 0 ? "g1" : (i === 1 ? "g2" : ""));
    }).join("");
  }

  function tickerHtml(ps) {
    var head = ps.slice(0, 9);
    if (!head.length) return "";
    var inner = head.map(function (p) {
      return '<i>◆</i><span onclick="gm6Open(\'' + E(p.id) + '\')">' + E(p.title) + '</span>';
    }).join("");
    return '<div class="g6-now"><span class="g6-nowtag">عاجل</span><div class="g6-nowtrack"><div class="g6-nowrow">' +
      inner + inner.replace(/onclick="[^"]*"/g, "") + '</div></div></div>';
  }

  /* صور نضيفة: مفيش عنوان ولا لوجو محروق جواها */
  var CLEAN_COVER = {
    "botpmwvhh7ik": 1, "botpmwvhmztc": 1, "botpmwvhn1nf": 1,
    "botpmwvhn2x6": 1, "botpmwzovs3e33": 1
  };
  function heroPick(ps) {
    /* القصة الرئيسية تفضل صورة حقيقية نضيفة، مش فن فيه العنوان محروق */
    var clean = ps.filter(function (p) { return CLEAN_COVER[p.id]; });
    var withPhoto = ps.filter(function (p) { return G6.photos && G6.photos[p.id]; });
    var withCov = ps.filter(function (p) { return cov(p); });
    var lead = clean[0] || withPhoto[0] || withCov[0] || ps[0];
    var sides = ps.filter(function (p) { return p.id !== lead.id; }).slice(0, 3);
    return { lead: lead, sides: sides };
  }
  function heroHtml(ps) {
    if (!ps.length) return "";
    var hp = heroPick(ps), lead = hp.lead, sides = hp.sides;
    var src = cov(lead);
    return '<section class="g6-hero">' +
      '<article class="g6-lead g6-rv" onclick="gm6Open(\'' + E(lead.id) + '\')">' +
      '<div class="g6-lgcov">' +
      (src ? '<img src="' + E(src) + '" alt="' + E(lead.title) + '" fetchpriority="high" decoding="async">'
        : '<div class="g6-ph" style="width:100%;height:100%"><b>' + hue(catLabel(lead.tag))[2] + '</b></div>') +
      '<span class="g6-badge">القصة الرئيسية</span></div>' +
      '<div class="g6-lb"><span class="g6-rub">' + E(catLabel(lead.tag)) + '</span>' +
      '<h1>' + E(lead.title) + '</h1>' +
      (excerptOf(lead) ? '<p class="g6-dek">' + E(dek(excerptOf(lead), 190)) + '</p>' : '') +
      '<div class="g6-meta"><span>' + E(fdate(lead.createdAt)) + '</span><i></i><span>' + ar(rtime(lead.body)) + ' دقايق قراءة</span>' +
      (lead.yt ? '<i></i><span>▶ فيه فيديو</span>' : '') + '</div></div>' +
      '</article>' +
      (sides.length ? '<div class="g6-side g6-rv">' + sides.map(sideItem).join("") + '</div>' : '') +
      '</section>';
  }

  function secHead(num, title, more) {
    return '<header class="g6-sech"><span class="g6-num">' + num + '</span><h2>' + title + '</h2>' +
      '<span class="g6-line"></span>' + (more || "") + '</header>';
  }

  function episodes(list) {
    var eps = list.filter(function (p) { return p.yt; }).slice(0, 10);
    if (!eps.length) return "";
    return '<section class="g6-sec"><div class="g6-rv">' +
      secHead("٠٢", "حلقات وفيديو", '<span class="g6-more" onclick="go(\'yt\')">كل الحلقات ‹</span>') +
      '<div class="g6-rail">' + eps.map(function (p) {
        var id = ytId(p.yt);
        return '<article class="g6-railcard" onclick="gm6Open(\'' + E(p.id) + '\')">' +
          '<div class="g6-railth">' + (id ? '<img src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg" loading="lazy" decoding="async" alt="">' : '<b>▶</b>') + '</div>' +
          '<div class="g6-railb"><h4>' + E(p.title) + '</h4><small>' + E(catLabel(p.tag)) + ' · ' + E(ago(p.createdAt)) + '</small></div>' +
          '</article>';
      }).join("") + '</div></div></section>';
  }

  function ytId(u) {
    var m = String(u || "").match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : "";
  }

  function modsRail() {
    var mods = (window.S && Array.isArray(window.S.mods) && window.S.mods.length)
      ? window.S.mods.filter(function (m) { return m && m.kind !== "program"; })
      : (G6.mods || []);
    mods = mods.slice().sort(function (a, b) { return String(b.createdAt || "").localeCompare(String(a.createdAt || "")); }).slice(0, 10);
    if (!mods.length) return "";
    return '<section class="g6-sec"><div class="g6-rv">' +
      secHead("٠٣", "مودات جاهزة", (window.S && window.S.user) ? '<span class="g6-more" onclick="go(\'games\')">كل المودات ‹</span>' : "") +
      '<div class="g6-rail">' + mods.map(function (m) {
        var src = (window.covSrc ? covSrc("mods", m.id, m) : "") || "";
        var attrs = (window.S && window.S.user) ? ' data-covm="' + E(m.id) + '"' : "";
        return '<article class="g6-railcard" onclick="gm6Mod(\'' + E(m.id) + '\')">' +
          '<div class="g6-railth"' + attrs + '>' + (src ? '<img src="' + E(src) + '" loading="lazy" decoding="async" alt="">' : '<b>' + E((m.game || "؟")[0]) + '</b>') + '</div>' +
          '<div class="g6-railb"><h4>' + E(m.title || "") + '</h4><small>' + E(m.game || "") + '</small>' +
          '<span class="g6-pill">تحميل ↓</span></div></article>';
      }).join("") + '</div></div></section>';
  }

  function progsRail() {
    var list = (window.PROGCAT && window.PROGCAT.length) ? window.PROGCAT : (G6.programs || []);
    if (!list.length) return "";
    var picks = list.slice(0, 12);
    return '<section class="g6-sec"><div class="g6-rv">' +
      secHead("٠٤", "برامج وأدوات", (window.S && window.S.user) ? '<span class="g6-more" onclick="go(\'progs\')">كل البرامج ‹</span>' : "") +
      '<div class="g6-rail">' + picks.map(function (g, i) {
        var nm = g.name || g.title || "برنامج";
        return '<article class="g6-pcard" onclick="gm6Prog(\'' + E(nm) + '\')">' +
          '<b class="g6-pn">' + ar(i + 1 < 10 ? "0" + (i + 1) : i + 1) + '</b>' +
          '<h4>' + E(nm) + '</h4><p>' + E(dek(g.desc || "", 90)) + '</p>' +
          '<small>' + E(g.category || g.cat || "أدوات") + (g.price ? " · " + E(g.price) : "") + '</small></article>';
      }).join("") + '</div></div></section>';
  }

  function savedSection(ps) {
    var items = G6.saved.map(function (id) { return ps.filter(function (p) { return p.id === id; })[0]; }).filter(Boolean);
    if (!items.length) return "";
    return '<section class="g6-sec"><div class="g6-rv">' +
      secHead("★", "محفوظاتك", '<span class="g6-more" onclick="gm6ClearSaved()">مسح الكل</span>') +
      '<div class="g6-grid">' + items.slice(0, 3).map(function (p) { return card(p, 0, ""); }).join("") + '</div></div></section>';
  }

  function ctaHtml(stats, guest) {
    return '<section class="g6-cta g6-rv">' +
      '<div><span class="g6-rub">المجتمع</span>' +
      '<h2>' + (guest ? "انضم لمجلة جيمرز مصر" : "إنت جوه المجلة بالفعل 👌") + '</h2>' +
      '<p>' + (guest
        ? "سجّل دخولك تفتح النقاش والتعليقات، تحفظ المقالات، وتحمّل المودات والبرامج بضغطة."
        : "شارك المقالات مع أصحابك، احفظ اللي يعجبك، وتابع كل جديد في الألعاب والبرامج.") + '</p>' +
      '<div class="g6-stats">' +
      '<div class="g6-stat"><b>' + ar(stats.posts) + '</b><span>مقال وحلقة</span></div>' +
      '<div class="g6-stat"><b>' + ar(stats.mods) + '</b><span>مود</span></div>' +
      '<div class="g6-stat"><b>' + ar(stats.progs) + '</b><span>برنامج وأداة</span></div>' +
      '</div></div>' +
      '<div class="g6-ctabtns">' + (guest
        ? '<button class="g6-btn" onclick="landLogin()">سجّل دخول / اعمل حساب</button>' +
          '<button class="g6-btn ghost" onclick="gm6Search()">اتفرج على المجلة الأول</button>'
        : '<button class="g6-btn" onclick="go(\'games\')">اتفرج على المودات</button>' +
          '<button class="g6-btn ghost" onclick="go(\'progs\')">برامج وأدوات</button>') +
      '</div></section>';
  }

  function footHtml() {
    var links = (window.LINKS || []).slice(0, 5);
    return '<footer class="g6-foot g6-rv"><div class="g6-footgrid">' +
      '<div><h5>جيمرز مصر</h5><p>مجلة عربية للجيمنج: أخبار، مراجعات، مودات، برامج وأدوات — بتتحدّث كل يوم.</p></div>' +
      '<div><h5>الأقسام</h5>' +
      CAT_ORDER.map(function (c) { return '<a onclick="gm6Cat(\'' + E(c) + '\')">' + E(c) + '</a>'; }).join("") + '</div>' +
      '<div><h5>تابعنا</h5>' + (links.length ? links.map(function (l) {
        return '<a href="' + E(l[1]) + '" target="_blank" rel="noopener">' + E(l[0]) + '</a>';
      }).join("") : '<a onclick="gm6Search()">ابحث في المجلة</a>') + '</div>' +
      '</div><div class="g6-copy"><span>© ' + ar(new Date().getFullYear()) + ' Gamers Masr — كل الحقوق محفوظة</span>' +
      '<span>صُنع في مصر 🇪🇬</span></div></footer>';
  }

  function mastHtml(guest, count) {
    return '<div class="g6-mast">' +
      '<div class="g6-mastl"><b>العدد الجديد</b><span class="g6-sep"></span>' +
      '<span>' + E(fdate(Date.now())) + '</span>' +
      (count ? '<span class="g6-sep"></span><span>' + ar(count) + ' مادة</span>' : "") +
      '</div>' +
      '<button class="g6-spill" onclick="gm6Search()">' +
      '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5-5-5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"/></svg>' +
      '<span>ابحث في المقالات والمودات والبرامج…</span><span class="g6-kbd">⌘K</span>' +
      '</button>' +
      (guest ? '<button class="g6-tab g6-login" onclick="landLogin()">دخول</button>' : '') +
      '</div>';
  }

  function stats(ps) {
    return {
      posts: ps.length,
      mods: (window.S && Array.isArray(window.S.mods) && window.S.mods.length) ? window.S.mods.length : (G6.mods || []).length,
      progs: (window.PROGCAT && window.PROGCAT.length) ? window.PROGCAT.length : (G6.programs || []).length
    };
  }

  /* ---------------- pages ---------------- */
  function skeleton() {
    return mastHtml(true, 0) +
      '<div class="g6-hero"><div class="g6-cover" style="aspect-ratio:16/10;border-radius:18px;opacity:.5"></div>' +
      '<div class="g6-side"><div class="g6-cover" style="aspect-ratio:1;border-radius:12px;opacity:.4"></div></div></div>';
  }

  function magazine(ps, guest) {
    var st = stats(ps);
    var hp = heroPick(ps), ex = {};
    ex[hp.lead.id] = 1;
    hp.sides.forEach(function (p) { ex[p.id] = 1; });
    return mastHtml(guest, ps.length) + tickerHtml(ps) + heroHtml(ps) +
      '<div class="g6-tabs" id="g6tabs">' + tabsHtml(ps) + '</div>' +
      '<section class="g6-sec" id="g6latest"><div class="g6-rv">' +
      secHead("٠١", "أحدث المقالات", '<span class="g6-more" onclick="gm6Search()">بحث ‹</span>') +
      '<div class="g6-grid" id="g6grid">' + gridHtml(ps, ex) + '</div></div></section>' +
      savedSection(ps) + episodes(ps) + modsRail() + progsRail() + ctaHtml(st, guest) + footHtml();
  }

  /* guest landing (replaces landingH + landingFootH) */
  window.landingH = function () {
    if (!G6.ready) { loadData().then(paintIfGuest); return skeleton(); }
    var ps = G6.posts || [];
    var hp = heroPick(ps), ex = {};
    if (hp.lead) ex[hp.lead.id] = 1;
    (hp.sides || []).forEach(function (p) { ex[p.id] = 1; });
    return mastHtml(true, ps.length) + tickerHtml(ps) + heroHtml(ps) +
      '<div class="g6-tabs" id="g6tabs">' + tabsHtml(ps) + '</div>' +
      '<section class="g6-sec"><div class="g6-rv">' +
      secHead("٠١", "أحدث المقالات", '<span class="g6-more" onclick="gm6Search()">بحث ‹</span>') +
      '<div class="g6-grid" id="g6grid">' + gridHtml(ps, ex) + '</div></div></section>' +
      savedSection(ps) + episodes(ps);
  };
  window.landingFootH = function () {
    var ps = G6.posts || [];
    return modsRail() + progsRail() +
      ctaHtml(stats(ps), true) + footHtml();
  };
  window.landingLoad = function () { return loadData().then(function () { paintLanding(); return true; }); };
  window.landingPaint = paintLanding;

  function paintIfGuest() {
    try {
      if (G6.painted || !G6.ready) return;
      if (isGuest() && typeof cur !== "undefined" && cur === "me" && typeof R === "function") {
        G6.painted = true;
        R();
      }
    } catch (e) { }
  }
  function paintLanding() {
    paintIfGuest();
    afterRender();
  }

  /* member home (replaces mzHome) */
  window.mzHome = function () {
    var ps = livePosts() || G6.posts || [];
    if (!ps.length) {
      loadData().then(function () { try { if (typeof R === "function") R(); } catch (e) { } });
      if (!G6.ready) return skeleton();
      ps = G6.posts;
    }
    var h = magazine(ps, false);
    if (window.gmCard) { try { h += window.gmCard(); } catch (e) { } }
    return h;
  };

  /* ---------------- interactions ---------------- */
  window.gm6Cat = function (k) {
    G6.cat = k || "";
    var ps = allPosts();
    var hp = heroPick(ps), ex = {};
    if (hp.lead) ex[hp.lead.id] = 1;
    (hp.sides || []).forEach(function (p) { ex[p.id] = 1; });
    var g = document.getElementById("g6grid");
    if (g) { g.innerHTML = gridHtml(ps, ex); afterRender(); }
    var tabs = document.querySelectorAll("#g6tabs .g6-tab");
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle("on", tabs[i].getAttribute("data-k") === G6.cat);
    var m = document.getElementById("m"); if (m && m.scrollTop > 200) m.scrollTop = 200;
  };

  window.gm6Open = function (id) {
    if (window.S && window.S.user && typeof openPost === "function") { openPost(id); return; }
    gm6Read(id);
  };

  window.gm6Save = function (id, el) {
    var i = G6.saved.indexOf(id);
    if (i >= 0) G6.saved.splice(i, 1); else G6.saved.unshift(id);
    try { localStorage.setItem("gm6_saved", JSON.stringify(G6.saved)); } catch (e) { }
    if (el) { el.classList.toggle("on", i < 0); el.textContent = i < 0 ? "♥" : "♡"; }
    if (window.toast) toast(i < 0 ? "اتحفظ في محفوظاتك" : "اتشال من المحفوظات");
  };
  window.gm6ClearSaved = function () {
    G6.saved = [];
    try { localStorage.setItem("gm6_saved", "[]"); } catch (e) { }
    if (typeof R === "function") R();
  };

  /* ---------------- search overlay ---------------- */
  var ov = null;
  function buildOv() {
    ov = document.createElement("div");
    ov.className = "g6-ov";
    ov.id = "g6ov";
    ov.innerHTML =
      '<div class="g6-ovbox"><div class="g6-ovhead">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5-5-5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z"/></svg>' +
      '<input id="g6q" type="search" autocomplete="off" placeholder="اكتب… لعبة، مود، مقال، برنامج" aria-label="بحث">' +
      '<button class="g6-x" onclick="gm6CloseSearch()" aria-label="إغلاق">✕</button></div>' +
      '<div class="g6-ovtabs" id="g6ovtabs"></div><div class="g6-ovbody" id="g6res"></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener("click", function (e) { if (e.target === ov) gm6CloseSearch(); });
    var inp = ov.querySelector("#g6q");
    inp.addEventListener("input", function () { clearTimeout(G6.t); G6.t = setTimeout(function () { renderRes(inp.value); }, 90); });
    inp.addEventListener("keydown", function (e) {
      if (e.key === "Escape") gm6CloseSearch();
      if (e.key === "Enter") {
        var first = ov.querySelector("#g6res .g6-row");
        if (first) first.click();
      }
    });
    G6.ov = ov;
  }
  window.gm6Search = function () {
    if (!ov) buildOv();
    ov.classList.add("on");
    document.body.style.overflow = "hidden";
    renderRes("");
    setTimeout(function () { var i = document.getElementById("g6q"); if (i) { i.value = ""; i.focus(); } }, 40);
  };
  window.gm6CloseSearch = function () {
    if (!ov) return;
    ov.classList.remove("on");
    document.body.style.overflow = "";
  };

  var TABSDEF = [["all", "الكل"], ["posts", "مقالات"], ["eps", "حلقات"], ["mods", "مودات"], ["progs", "برامج"]];
  function renderRes(q) {
    if (!ov) return;
    G6.q = q;
    var tabs = document.getElementById("g6ovtabs");
    if (tabs) tabs.innerHTML = TABSDEF.map(function (t) {
      return '<button class="g6-tab' + (G6.tab === t[0] ? " on" : "") + '" onclick="gm6Tab(\'' + t[0] + '\')">' + t[1] + '</button>';
    }).join("");

    var box = document.getElementById("g6res");
    if (!box) return;
    var qq = nz(q);
    if (!qq) {
      var hot = allPosts().slice(0, 6).map(function (p) { return p.tag; }).filter(Boolean);
      var uniq = hot.filter(function (t, i) { return hot.indexOf(t) === i; }).slice(0, 6);
      box.innerHTML = '<div class="g6-qhead">مقترحات</div><div class="g6-chipsr">' +
        uniq.map(function (t) { return '<button onclick="gm6Quick(\'' + E(t) + '\')">' + E(catLabel(t)) + '</button>'; }).join("") +
        '</div>' + resultGroup("أحدث المقالات", allPosts().slice(0, 5).map(function (p) { return rowPost(p, qq); }).join(""));
      return;
    }
    var qs = qq.split(" ").filter(Boolean);
    function hit(t) { var s = nz(t); for (var i = 0; i < qs.length; i++) if (s.indexOf(qs[i]) < 0) return false; return true; }

    var ps = allPosts().filter(function (p) { return hit((p.title || "") + " " + (p.tag || "") + " " + (p.body || "")); });
    var eps = ps.filter(function (p) { return p.yt; });
    var arts = ps.filter(function (p) { return !p.yt; });
    var mods = ((window.S && window.S.mods && window.S.mods.length) ? window.S.mods : G6.mods)
      .filter(function (m) { return hit((m.title || "") + " " + (m.game || "") + " " + (m.desc || "")); });
    var progs = ((window.PROGCAT && window.PROGCAT.length) ? window.PROGCAT : G6.programs)
      .filter(function (g) { return hit((g.name || "") + " " + (g.desc || "") + " " + (g.category || "")); });

    var total = arts.length + eps.length + mods.length + progs.length;
    if (!total) {
      box.innerHTML = '<div class="g6-empty">مفيش نتائج لـ «' + E(q) + '».<br>جرّب كلمة أقصر أو اسم اللعبة بالإنجليزي.</div>';
      return;
    }
    var h = '<div class="g6-qhead">' + ar(total) + ' نتيجة</div>';
    var t = G6.tab;
    if ((t === "all" || t === "posts") && arts.length)
      h += resultGroup("مقالات (" + ar(arts.length) + ")", arts.slice(0, 8).map(function (p) { return rowPost(p, qs); }).join(""));
    if ((t === "all" || t === "eps") && eps.length)
      h += resultGroup("حلقات (" + ar(eps.length) + ")", eps.slice(0, 6).map(function (p) { return rowPost(p, qs); }).join(""));
    if ((t === "all" || t === "mods") && mods.length)
      h += resultGroup("مودات (" + ar(mods.length) + ")", mods.slice(0, 6).map(function (m) {
        return '<div class="g6-row" onclick="gm6Mod(\'' + E(m.id) + '\')"><div class="g6-rth">🧩</div>' +
          '<div><h4>' + mark(m.title || "", qs) + '</h4><small>' + E(m.game || "") + ' · ' + E(m.license || "مود") + '</small></div></div>';
      }).join(""));
    if ((t === "all" || t === "progs") && progs.length)
      h += resultGroup("برامج (" + ar(progs.length) + ")", progs.slice(0, 6).map(function (g) {
        var nm = g.name || g.title || "";
        return '<div class="g6-row" onclick="gm6Prog(\'' + E(nm) + '\')"><div class="g6-rth">🧰</div>' +
          '<div><h4>' + mark(nm, qs) + '</h4><small>' + E(g.category || "") + (g.price ? " · " + E(g.price) : "") + '</small></div></div>';
      }).join(""));
    box.innerHTML = h;
  }
  function resultGroup(title, body) {
    if (!body) return "";
    return '<div class="g6-qhead">' + title + '</div>' + body;
  }
  function mark(txt, qs) {
    var out = E(txt);
    (qs || []).forEach(function (q) {
      if (q.length < 2) return;
      try { out = out.replace(new RegExp("(" + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi"), "<mark>$1</mark>"); } catch (e) { }
    });
    return out;
  }
  function rowPost(p, qs) {
    var src = cov(p);
    return '<div class="g6-row" onclick="gm6Open(\'' + E(p.id) + '\')">' +
      (src ? '<img src="' + E(src) + '" loading="lazy" decoding="async" alt="">' : '<div class="g6-rth">' + hue(catLabel(p.tag))[2] + '</div>') +
      '<div><h4>' + mark(p.title, qs) + '</h4><small>' + E(catLabel(p.tag)) + ' · ' + E(ago(p.createdAt)) + '</small></div></div>';
  }
  window.gm6Tab = function (t) { G6.tab = t; renderRes(G6.q); };
  window.gm6Quick = function (t) {
    var i = document.getElementById("g6q");
    if (i) { i.value = t; }
    renderRes(t);
  };

  /* ---------------- reader (guests) ---------------- */
  window.gm6Read = function (id) {
    var p = (allPosts().filter(function (x) { return x.id === id; })[0]) ||
      (G6.posts.filter(function (x) { return x.id === id; })[0]);
    if (!p) return;
    var src = cov(p);
    var body = String(p.body || "").split(/\n+/).filter(Boolean).map(function (t) {
      return "<p>" + E(t) + "</p>";
    }).join("");
    var rel = allPosts().filter(function (x) { return x.id !== p.id && x.tag === p.tag && !x.yt; }).slice(0, 4);
    var url = location.origin + location.pathname + "#p=" + p.id;
    var saved = G6.saved.indexOf(p.id) >= 0;
    var html = '<div class="g6-rdbar"><button class="g6-x" onclick="gm6CloseRead()" aria-label="رجوع">✕</button>' +
      '<span class="g6-brand">جيمرز مصر · المجلة</span>' +
      '<button class="g6-x" onclick="gm6Save(\'' + E(p.id) + '\')" aria-label="حفظ">' + (saved ? "♥" : "♡") + '</button></div>' +
      '<article class="g6-rdart">' +
      (src ? '<div class="g6-rdcov"><img src="' + E(src) + '" alt="' + E(p.title) + '"></div>' : '') +
      '<span class="g6-rub">' + E(catLabel(p.tag)) + '</span>' +
      '<h1>' + E(p.title) + '</h1>' +
      '<div class="g6-meta"><span>' + E(fdate(p.createdAt)) + '</span><i></i><span>' + ar(rtime(p.body)) + ' دقايق قراءة</span></div>' +
      (p.yt ? '<div class="g6-rdcov" style="margin-top:16px"><img src="https://i.ytimg.com/vi/' + ytId(p.yt) + '/hqdefault.jpg" alt=""></div>' : '') +
      '<div class="g6-rdbody">' + (body || '<p>' + E(dek(p.body, 400)) + '</p>') + '</div>' +
      '<div class="g6-rdshare">' +
      '<button onclick="gm6Share(\'wa\',\'' + encodeURIComponent(url) + '\',\'' + encodeURIComponent(p.title) + '\')">واتساب</button>' +
      '<button onclick="gm6Share(\'tg\',\'' + encodeURIComponent(url) + '\',\'' + encodeURIComponent(p.title) + '\')">تيليجرام</button>' +
      '<button onclick="gm6Share(\'x\',\'' + encodeURIComponent(url) + '\',\'' + encodeURIComponent(p.title) + '\')">X</button>' +
      '<button onclick="gm6Copy(\'' + encodeURIComponent(url) + '\')">نسخ اللينك</button>' +
      '</div>' +
      '<div class="g6-cta" style="margin-top:26px;grid-template-columns:1fr;padding:20px"><div>' +
      '<h2 style="font-size:19px;margin:0 0 8px">عايز تعلّق وتحفظ وتحمّل؟</h2>' +
      '<p style="margin:0 0 12px">سجّل دخولك بحسابك وتفتح النقاش والمودات والبرامج كلها.</p>' +
      '<button class="g6-btn" onclick="gm6CloseRead();landLogin()">سجّل دخول / اعمل حساب</button></div></div>' +
      (rel.length ? '<div class="g6-sec"><div class="g6-rv">' + secHead("↳", "من نفس القسم", "") +
        '<div class="g6-rel">' + rel.map(function (x) {
          return '<a onclick="gm6Read(\'' + E(x.id) + '\')">' + E(x.title) + '</a>';
        }).join("") + '</div></div></div>' : '') +
      '</article>';
    var rd = document.getElementById("g6rd");
    if (!rd) {
      rd = document.createElement("div");
      rd.id = "g6rd"; rd.className = "g6-rd";
      document.body.appendChild(rd);
    }
    rd.innerHTML = html;
    rd.classList.add("on");
    rd.scrollTop = 0;
    document.body.style.overflow = "hidden";
    try { history.replaceState(null, "", "#p=" + p.id); } catch (e) { }
    afterRender();
  };
  window.gm6CloseRead = function () {
    var rd = document.getElementById("g6rd");
    if (rd) { rd.classList.remove("on"); rd.innerHTML = ""; }
    document.body.style.overflow = "";
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { }
  };
  window.gm6Share = function (k, u, t) {
    u = decodeURIComponent(u); t = decodeURIComponent(t);
    var links = {
      wa: "https://wa.me/?text=" + encodeURIComponent(t + " " + u),
      tg: "https://t.me/share/url?url=" + encodeURIComponent(u) + "&text=" + encodeURIComponent(t),
      x: "https://twitter.com/intent/tweet?url=" + encodeURIComponent(u) + "&text=" + encodeURIComponent(t)
    };
    window.open(links[k] || u, "_blank", "noopener");
  };
  window.gm6Copy = function (u) {
    u = decodeURIComponent(u);
    try {
      navigator.clipboard.writeText(u).then(function () { if (window.toast) toast("اتنسخ اللينك ✅"); },
        function () { if (window.toast) toast("مش قادر أنسخ، حدد اللينك يدوي"); });
    } catch (e) { }
  };

  /* mods / programs quick detail for guests */
  window.gm6Mod = function (id) {
    if (window.S && window.S.user && typeof openMod === "function") { openMod(id); return; }
    var m = (G6.mods || []).filter(function (x) { return x.id === id; })[0];
    if (!m) return;
    var h = '<div class="g6-rd on" id="g6rd"><div class="g6-rdbar"><button class="g6-x" onclick="gm6CloseRead()">✕</button>' +
      '<span class="g6-brand">مود · ' + E(m.game || "") + '</span></div>' +
      '<article class="g6-rdart"><span class="g6-rub">مود</span><h1>' + E(m.title) + '</h1>' +
      '<div class="g6-meta"><span>' + E(fdate(m.createdAt)) + '</span>' + (m.license ? '<i></i><span>' + E(m.license) + '</span>' : '') + '</div>' +
      '<div class="g6-rdbody"><p>' + E(dek(m.desc || "", 400)) + '</p></div>' +
      '<div class="g6-cta" style="grid-template-columns:1fr;padding:20px"><div>' +
      '<h2 style="font-size:19px;margin:0 0 8px">التحميل للأعضاء</h2>' +
      '<p style="margin:0 0 12px">سجّل دخولك عشان تفتح روابط التحميل وكل المودات.</p>' +
      '<button class="g6-btn" onclick="gm6CloseRead();landLogin()">سجّل دخول / اعمل حساب</button></div></div></article></div>';
    var rd = document.getElementById("g6rd");
    if (!rd) { rd = document.createElement("div"); rd.className = "g6-rd"; rd.id = "g6rd"; document.body.appendChild(rd); }
    rd.innerHTML = h; rd.classList.add("on"); rd.scrollTop = 0;
    document.body.style.overflow = "hidden";
  };
  window.gm6Prog = function (name) {
    if (window.S && window.S.user && typeof go === "function") { go("progs"); return; }
    var g = ((window.PROGCAT && window.PROGCAT.length) ? window.PROGCAT : G6.programs).filter(function (x) { return (x.name || x.title) === name; })[0];
    if (!g) return;
    var h = '<div class="g6-rd on" id="g6rd"><div class="g6-rdbar"><button class="g6-x" onclick="gm6CloseRead()">✕</button>' +
      '<span class="g6-brand">برنامج · ' + E(g.category || "") + '</span></div>' +
      '<article class="g6-rdart"><span class="g6-rub">أداة</span><h1>' + E(name) + '</h1>' +
      '<div class="g6-meta"><span>' + E(g.developer || "") + '</span>' + (g.price ? '<i></i><span>' + E(g.price) + '</span>' : '') + '</div>' +
      '<div class="g6-rdbody"><p>' + E(g.desc || "") + '</p></div>' +
      '<div class="g6-cta" style="grid-template-columns:1fr;padding:20px"><div>' +
      '<h2 style="font-size:19px;margin:0 0 8px">لينك التحميل للأعضاء</h2>' +
      '<p style="margin:0 0 12px">سجّل دخولك ويظهر لك اللينك الرسمي وطريقة الاستخدام.</p>' +
      '<button class="g6-btn" onclick="gm6CloseRead();landLogin()">سجّل دخول / اعمل حساب</button></div></div></article></div>';
    var rd = document.getElementById("g6rd");
    if (!rd) { rd = document.createElement("div"); rd.className = "g6-rd"; rd.id = "g6rd"; document.body.appendChild(rd); }
    rd.innerHTML = h; rd.classList.add("on"); rd.scrollTop = 0;
    document.body.style.overflow = "hidden";
  };

  /* ---------------- render hooks ---------------- */
  var io = null;
  function observe() {
    var nodes = document.querySelectorAll(".g6-rv");
    if (!("IntersectionObserver" in window)) {
      for (var i = 0; i < nodes.length; i++) nodes[i].classList.add("in");
      return;
    }
    if (!io) {
      io = new IntersectionObserver(function (ents) {
        ents.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
        });
      }, { root: null, rootMargin: "0px 0px -6% 0px", threshold: .06 });
    }
    for (var j = 0; j < nodes.length; j++) {
      if (!nodes[j].classList.contains("in")) io.observe(nodes[j]);
    }
  }

  var hookTimer = null;
  function afterRender() {
    clearTimeout(hookTimer);
    hookTimer = setTimeout(function () {
      observe();
      // deep link #p=id
      var m = (location.hash || "").match(/^#p=(.+)$/);
      if (m && isGuest() && !document.getElementById("g6rd")) {
        try { gm6Read(decodeURIComponent(m[1])); } catch (e) { }
      }
    }, 60);
  }

  /* wrap mzLive → runs at the end of every R() */
  var _live = window.mzLive;
  if (typeof _live === "function") {
    window.mzLive = function () {
      try { _live.apply(null, arguments); } catch (e) { }
      afterRender();
    };
  }

  /* upgrade member article page: reading time + share/save */
  var _pdH = window.pdH;
  if (typeof _pdH === "function") {
    window.pdH = function () {
      var h = _pdH.apply(null, arguments);
      try {
        var pid = window.S && S.pd;
        if (!pid || h.indexOf('class="act"') < 0) return h;
        var p = (window.ALLP ? ALLP().filter(function (x) { return x.id == pid; })[0] : null);
        var saved = p && G6.saved.indexOf(p.id) >= 0;
        var url = location.origin + location.pathname + "#p=" + pid;
        var tools = '<div class="g6-pdtools">' +
          (p ? '<span class="g6-chip">⏱ ' + ar(rtime(p.body)) + ' دقايق قراءة</span>' : '') +
          '<button class="g6-chip' + (saved ? " on" : "") + '" onclick="gm6Save(\'' + E(pid) + '\',this)">' + (saved ? "♥" : "♡") + ' حفظ</button>' +
          '<button class="g6-chip" onclick="gm6Share(\'wa\',\'' + encodeURIComponent(url) + '\',\'' + encodeURIComponent(p ? p.title : "") + '\')">واتساب</button>' +
          '<button class="g6-chip" onclick="gm6Share(\'tg\',\'' + encodeURIComponent(url) + '\',\'' + encodeURIComponent(p ? p.title : "") + '\')">تيليجرام</button>' +
          '<button class="g6-chip" onclick="gm6Copy(\'' + encodeURIComponent(url) + '\')">نسخ اللينك</button>' +
          '</div>';
        return h.replace('<div class="act">', tools + '<div class="act">');
      } catch (e) { return h; }
    };
  }

  /* ---------------- keyboard + PWA ---------------- */
  document.addEventListener("keydown", function (e) {
    var tag = (e.target && e.target.tagName) || "";
    if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "k") {
      e.preventDefault(); gm6Search(); return;
    }
    if (e.key === "Escape") {
      if (ov && ov.classList.contains("on")) { gm6CloseSearch(); return; }
      if (document.getElementById("g6rd")) gm6CloseRead();
    }
  });

  function escClose() { }

  /* offline banner */
  function netBanner() {
    var b = document.getElementById("g6off");
    if (navigator.onLine) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement("div");
    b.id = "g6off";
    b.setAttribute("style", "position:fixed;left:0;right:0;bottom:calc(58px + env(safe-area-inset-bottom));z-index:250;background:#ffb03a;color:#141005;font:700 12.5px/1.5 system-ui,sans-serif;text-align:center;padding:8px 12px;direction:rtl");
    b.textContent = "إنت أوفلاين — بتتصفح النسخة المحفوظة";
    document.body.appendChild(b);
  }
  window.addEventListener("online", netBanner);
  window.addEventListener("offline", netBanner);
  netBanner();

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function () { });
    });
  }

  /* boot */
  watchToast();
  loadData().then(function () { afterRender(); });
  if (document.readyState !== "loading") afterRender();
})();
