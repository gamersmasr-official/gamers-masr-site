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
  /* A post whose body is only the source link has no readable text yet, so the
     deck must not print the URL. Prefer the stored article excerpt. */
  function isLinkOnly(t) {
    var s = String(t || "").trim();
    if (!s) return true;
    return s.replace(/https?:\/\/\S+/g, "").replace(/[\s\-–—|·.,،]+/g, "") === "";
  }
  function blurb(p) {
    if (!p) return "";
    var ex = String(p.excerpt || "").trim();
    if (ex) return ex;
    var b = String(p.body || "").trim();
    return (b && !isLinkOnly(b)) ? b : "";
  }
  function isGuest() { return !(window.S && window.S.user); }

  /* v8 is the current look; load it from here so the shell HTML stays as is */
  (function () {
    try {
      if (document.getElementById("gmcss8")) return;
      var l = document.createElement("link");
      l.id = "gmcss8"; l.rel = "stylesheet"; l.href = "v8.css";
      document.head.appendChild(l);
    } catch (e) { }
  })();

  /* ---------------- data ---------------- */
  function grab(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function loadData() {
    if (G6.ready) return Promise.resolve(true);
    if (G6.loading) return G6.loading;
    G6.loading = Promise.all([
      grab("data/posts.json"), grab("data/covers.json"), grab("data/posts_thumb.json"),
      grab("data/mods.json"), grab("data/catalog.json"), grab("data/review.json"),
      grab("data/excerpts.json"), grab("data/photos.json")
    ]).then(function (r) {
      var posts = Array.isArray(r[0]) ? r[0] : [];
      posts = posts.filter(function (p) { return p && p.id && p.title && p.tag !== "تحديث التطبيق"; });
      /* data/review.json is the published list the app gates post pages on.
         A post that is not in it opens with "المنشور ده لسه مش متاح", so it
         must not be listed here either. */
      var rev = (r[5] && Array.isArray(r[5].posts)) ? r[5].posts : null;
      if (rev && rev.length) {
        var live = {};
        rev.forEach(function (id) { live[id] = 1; });
        posts = posts.filter(function (p) { return live[p.id]; });
      }
      /* data/excerpts.json + data/photos.json are written by the same tooling as
         the posts and survive the daily posts.json rebuild: the opening
         paragraph of each article and the picture it actually uses. */
      var EX = (r[6] && typeof r[6] === "object") ? r[6] : {};
      var PH = (r[7] && typeof r[7] === "object") ? r[7] : {};
      posts.forEach(function (p) {
        if (EX[p.id]) {
          p.excerpt = EX[p.id];
          if (isLinkOnly(p.body)) p.body = EX[p.id];
        }
        if (PH[p.id]) p.img = PH[p.id];
      });
      posts.sort(function (a, b) { return String(b.createdAt || "").localeCompare(String(a.createdAt || "")); });
      G6.posts = posts;
      G6.covers = (r[1] && r[1].posts) || {};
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
  function cov(p) {
    /* Only a real picture from the article counts as a cover. The old generated
       art cards print the headline inside the image, so showing them next to the
       headline doubles the text; posts without a picture get a designed cover. */
    return (p && p.img) ? p.img : "";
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
  /* ---------------- أيقونات SVG موحّدة (24px, stroke 1.7) ---------------- */
  var ICP = {
    "أخبار": '<path d="M4 5h11v14H6a2 2 0 0 1-2-2z"/><path d="M15 8h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3"/><path d="M7 9h5M7 12h5M7 15h3"/>',
    "رياضة": '<circle cx="12" cy="12" r="8"/><path d="M12 8.4l3.2 2.3-1.2 3.7h-4L8.8 10.7z"/><path d="M12 4v4.4M4.6 9.6l4.2 1.1M19.4 9.6l-4.2 1.1M8 20l2-5.6M16 20l-2-5.6"/>',
    "ترفيه": '<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M3.5 10h17M8 5.5v4.5M16 5.5v4.5"/><path d="M10.5 13.4v3.2l3-1.6z"/>',
    "مراجعات": '<path d="M12 4l2.3 4.9 5.2.7-3.8 3.7.9 5.2-4.6-2.5-4.6 2.5.9-5.2L4.5 9.6l5.2-.7z"/>',
    "شروحات": '<path d="M14.7 6.3a3.6 3.6 0 0 0 4.8 4.8l-8 8-3.1.6.6-3.1z"/><path d="M4 20l3.5-.7"/>',
    "مودات": '<path d="M10 4.5h4v2.2a2.3 2.3 0 1 0 0 4.6v2.2h-4a2.3 2.3 0 1 0-4.6 0H3.2v-4h2.2a2.3 2.3 0 1 0 0-4.6V4.5z"/><path d="M14 13.5h2.2a2.3 2.3 0 1 1 4.6 0v4h-2.2a2.3 2.3 0 1 0-4.6 0h-2.2"/>',
    "برامج": '<rect x="3.5" y="4.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="4.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="14.5" width="7" height="5" rx="1.8"/><rect x="13.5" y="14.5" width="7" height="5" rx="1.8"/>',
    "ألعاب": '<path d="M8 7h8a4 4 0 0 1 4 4v2.4a2.6 2.6 0 0 1-4.7 1.4L14.6 14H9.4l-.7.8A2.6 2.6 0 0 1 4 13.4V11a4 4 0 0 1 4-4z"/><path d="M8.5 10v2.2M7.4 11.1h2.2M15.4 10.6h.1M16.9 12h.1"/>',
    "يوتيوب": '<rect x="3" y="6" width="18" height="12" rx="3.4"/><path d="M10.6 9.6l4.4 2.4-4.4 2.4z"/>',
    "ويندوز": '<path d="M4 6.4l6.4-.9v5.6H4zM11.6 5.3L20 4v7.1h-8.4zM4 12.9h6.4v5.6L4 17.6zM11.6 12.9H20V20l-8.4-1.2z"/>',
    "المجلة": '<path d="M4.5 5.5h6a2.5 2.5 0 0 1 2.5 2.5v11a2 2 0 0 0-2-2H4.5z"/><path d="M19.5 5.5h-4A2.5 2.5 0 0 0 13 8v11a2 2 0 0 1 2-2h4.5z"/>'
  };
  var CAT_HUE = { "أخبار": 8, "رياضة": 152, "ترفيه": 276, "مراجعات": 36, "شروحات": 192, "مودات": 232, "المجلة": 40 };
  function catIcon(t) {
    var k = catLabel(t || "");
    var d = ICP[k] || ICP["المجلة"];
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  }
  /* غلاف مصمّم للمنشورات اللي مفيش لها صورة في المصدر: تدرّج + أيقونة القسم */
  function gmPh(p, cls) {
    var k = catLabel(p && p.tag);
    var h = CAT_HUE[k] || 40;
    /* غلاف تايبوغرافي: عنوان الخبر نفسه هو الصورة، مش صندوق فاضي */
    var t = String((p && p.title) || "").trim();
    return '<div class="' + (cls || "") + ' gm-ph" style="--h:' + h + '">' +
      '<span class="gm-phk">' + E(k) + '</span>' +
      '<b class="gm-pht">' + E(t) + '</b>' +
      '<i class="gm-phm">' + catIcon(k) + '</i></div>';
  }

  function coverEl(p, cls) {
    var src = cov(p);
    var attrs = (window.S && window.S.user) ? ' data-covp="' + E(p.id) + '"' : '';
    if (src) {
      return '<div class="' + (cls || "") + '"' + attrs + '><img src="' + E(src) + '" alt="' + E(p.title) +
        '" loading="lazy" decoding="async"></div>';
    }
    return '<div class="' + (cls || "") + '"' + attrs + '>' + gmPh(p, "") + '</div>';
  }
  function saveBtn(p) {
    var on = G6.saved.indexOf(p.id) >= 0;
    return '<button class="g6-sv' + (on ? " on" : "") + '" aria-label="حفظ المقال" ' +
      'onclick="event.stopPropagation();gm6Save(\'' + E(p.id) + '\',this)">' + (on ? "♥" : "♡") + '</button>';
  }

  /* ---------------- cards ---------------- */
  function card(p, i, cls) {
    var photo = !!cov(p);
    return '<article class="g6-card ' + (cls || "") + (photo ? "" : " g6-textcard") + ' g6-rv" onclick="gm6Open(\'' + E(p.id) + '\')">' +
      coverEl(p, "g6-cover") +
      (photo ? '<span class="g6-crub">' + E(catLabel(p.tag)) + '</span>' +
        '<h3>' + E(p.title) + '</h3>' +
        (blurb(p) ? '<p class="g6-dek">' + E(dek(blurb(p), 120)) + '</p>' : '') : '') +
      '<div class="g6-cm"><span>' + E(ago(p.createdAt)) + '</span><i></i><span>' + ar(rtime(blurb(p))) + ' دقايق قراءة</span>' + saveBtn(p) + '</div>' +
      '</article>';
  }
  function sideItem(p) {
    var src = cov(p);
    return '<article class="g6-si" onclick="gm6Open(\'' + E(p.id) + '\')">' +
      (src ? '<div class="g6-sith"><img src="' + E(src) + '" alt="" loading="lazy" decoding="async"></div>'
        : '<div class="g6-sith g6-ph" style="--c1:' + hue(catLabel(p.tag))[0] + '"><b>' + hue(catLabel(p.tag))[2] + '</b></div>') +
      '<div><span class="g6-crub">' + E(catLabel(p.tag)) + '</span><h3>' + E(p.title) + '</h3>' +
      '<div class="g6-meta"><span>' + E(ago(p.createdAt)) + '</span><i></i><span>' + ar(rtime(blurb(p))) + ' د</span></div></div>' +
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

  function heroPick(ps) {
    var withCov = ps.filter(function (p) { return cov(p); });
    var lead = withCov[0] || ps[0];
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
      (blurb(lead) ? '<p class="g6-dek">' + E(dek(blurb(lead), 190)) + '</p>' : '') +
      '<div class="g6-meta"><span>' + E(fdate(lead.createdAt)) + '</span><i></i><span>' + ar(rtime(blurb(lead))) + ' دقايق قراءة</span>' +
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

  /* ================= الواجهة الجديدة: سلايدر + أقسام ================= */

  function slidePicks(ps) {
    var noVid = ps.filter(function (p) { return !(p.yt && ytId(p.yt)); });
    var withImg = noVid.filter(function (p) { return cov(p); });
    var pool = withImg.length >= 3 ? withImg : noVid;
    return pool.slice(0, 5);
  }

  /* صور المقالات فيها لوجو GM محروق في الركن + عنوان محروق تحت،
     فالهيرو بيستخدم الغلاف التايبوغرافي. ضيف id هنا بس لو الصورة نضيفة. */
  var HERO_PHOTOS = {};

  function sliderHtml(ps) {
    var picks = slidePicks(ps);
    if (!picks.length) return "";
    var slides = picks.map(function (p, i) {
      var src = HERO_PHOTOS[p.id] ? cov(p) : "";
      var bl = blurb(p);
      return '<article class="gm-slide' + (i === 0 ? " on" : "") + (src ? "" : " txt") + '" onclick="gm6Open(\'' + E(p.id) + '\')">' +
        '<div class="gm-simg">' + (src
          ? '<img src="' + E(src) + '" alt="' + E(p.title) + '" ' + (i ? 'loading="lazy"' : 'fetchpriority="high"') + ' decoding="async">'
          : gmPh(p, "")) + '</div>' +
        '<div class="gm-sbody">' +
        '<span class="gm-kick">' + E(catLabel(p.tag)) + '</span>' +
        '<h2>' + E(p.title) + '</h2>' +
        (bl ? '<p>' + E(dek(bl, 168)) + '</p>' : '') +
        '<div class="gm-smeta"><span>' + E(fdate(p.createdAt)) + '</span><i></i>' +
        '<span>' + ar(rtime(bl)) + ' دقايق قراءة</span></div>' +
        '</div></article>';
    }).join("");
    var dots = picks.map(function (p, i) {
      return '<button class="' + (i === 0 ? "on" : "") + '" onclick="event.stopPropagation();gmSlideTo(' + i + ')" ' +
        'aria-label="الخبر ' + (i + 1) + '"></button>';
    }).join("");
    return '<section class="gm-slider playing" id="gmSlider">' +
      '<div class="gm-slides">' + slides + '</div>' +
      '<button class="gm-nav prev" onclick="event.stopPropagation();gmSlide(1)" aria-label="السابق">‹</button>' +
      '<button class="gm-nav next" onclick="event.stopPropagation();gmSlide(-1)" aria-label="التالي">›</button>' +
      '<div class="gm-dots">' + dots + '</div>' +
      '<div class="gm-prog"><i></i></div></section>';
  }

  var SL = { i: 0, n: 0, t: null, paused: false };
  function slRestart() {
    var el = document.getElementById("gmSlider");
    if (!el) return;
    el.classList.remove("playing");
    void el.offsetWidth;
    el.classList.add("playing");
  }
  window.gmSlideTo = function (i) {
    var el = document.getElementById("gmSlider");
    if (!el) return;
    var slides = el.querySelectorAll(".gm-slide"), dots = el.querySelectorAll(".gm-dots button");
    if (!slides.length) return;
    SL.n = slides.length;
    SL.i = ((i % SL.n) + SL.n) % SL.n;
    for (var k = 0; k < slides.length; k++) {
      slides[k].classList.toggle("on", k === SL.i);
      if (dots[k]) dots[k].classList.toggle("on", k === SL.i);
    }
    slRestart();
  };
  window.gmSlide = function (d) { window.gmSlideTo(SL.i + d); };
  function sliderAuto() {
    clearInterval(SL.t);
    if (!document.getElementById("gmSlider")) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion:reduce)").matches;
    if (reduce) return;
    SL.t = setInterval(function () {
      if (SL.paused || document.hidden) return;
      if (document.getElementById("g6rd")) return;
      window.gmSlide(1);
    }, 6000);
  }
  function sliderBind() {
    var el = document.getElementById("gmSlider");
    if (!el || el.__b) return;
    el.__b = 1;
    el.addEventListener("pointerenter", function () { SL.paused = true; });
    el.addEventListener("pointerleave", function () { SL.paused = false; });
    el.addEventListener("focusin", function () { SL.paused = true; });
    el.addEventListener("focusout", function () { SL.paused = false; });
    var x0 = null, y0 = null;
    el.addEventListener("touchstart", function (e) {
      var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY;
    }, { passive: true });
    el.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) window.gmSlide(dx > 0 ? 1 : -1);
    }, { passive: true });
  }

  /* ---------------- شرايط الأقسام ---------------- */
  function railOf(items, kind) {
    return '<div class="g6-rail">' + items.map(function (p) {
      var src = cov(p);
      return '<article class="g6-railcard" onclick="gm6Open(\'' + E(p.id) + '\')">' +
        '<div class="g6-railth">' + (src
          ? '<img src="' + E(src) + '" alt="' + E(p.title) + '" loading="lazy" decoding="async">'
          : gmPh(p, "")) + '</div>' +
        '<div class="g6-railb">' + (src ? '<h4>' + E(p.title) + '</h4>' : '') +
        '<small>' + E(catLabel(p.tag)) + ' · ' + E(ago(p.createdAt)) + '</small></div></article>';
    }).join("") + '</div>';
  }
  function postsSection(num, title, items, moreFn) {
    if (!items || items.length < 2) return "";
    return '<section class="g6-sec"><div class="g6-rv">' +
      secHead(num, title, moreFn || "") + railOf(items) + '</div></section>';
  }

  var TECH_RE = /تكنولوج|تقني|ذكاء اصطناعي|هاتف|موبايل|آيفون|اندرويد|أندرويد|كمبيوتر|لابتوب|معالج|كرت شاشة|إنترنت|انترنت|سايبر|هاكر|أمن رقمي|تحديث نظام/;
  function techPosts(ps) {
    return ps.filter(function (p) {
      var t = String(p.title || "") + " " + String(p.excerpt || p.body || "");
      return TECH_RE.test(t);
    }).slice(0, 8);
  }

  function progsOfCat(cat, n) {
    var list = (window.PROGCAT && window.PROGCAT.length) ? window.PROGCAT : (G6.programs || []);
    var pick = list.filter(function (g) { return (g.category || g.cat) === cat; });
    return pick.slice(0, n || 10);
  }
  function progRail(num, title, list, moreFn) {
    if (!list || list.length < 2) return "";
    return '<section class="g6-sec"><div class="g6-rv">' + secHead(num, title, moreFn || "") +
      '<div class="g6-rail">' + list.map(function (g, i) {
        var nm = g.name || g.title || "برنامج";
        return '<article class="g6-pcard" onclick="gm6Prog(\'' + E(nm) + '\')">' +
          '<b class="g6-pn">' + ar(i + 1 < 10 ? "0" + (i + 1) : i + 1) + '</b>' +
          '<h4>' + E(nm) + '</h4><p>' + E(dek(g.desc || "", 88)) + '</p>' +
          '<small>' + E(g.category || g.cat || "أدوات") + (g.price ? " · " + E(g.price) : "") + '</small></article>';
      }).join("") + '</div></div></section>';
  }

  /* ---------------- مود راس السنة ---------------- */
  function nyBanner() {
    return '<div class="gm-ny"><div class="gm-nyin">' +
      '<div class="gm-nyt"><b>كل سنة وإنت طيب</b>' +
      '<span>جيمرز مصر معاك السنة الجديدة — أخبار ومودات وبرامج على طول.</span></div>' +
      '<div class="gm-nyh">HAPPY NEW YEAR</div></div></div>';
  }
  function nyRow() {
    var on = document.body.classList.contains("ny");
    return '<div class="gm-nyrow"><button id="gmNyBtn" class="gm-nybtn" type="button" ' +
      'aria-pressed="' + (on ? "true" : "false") + '" onclick="gmNyToggle()">' +
      '<span class="sw"></span><span>مود راس السنة</span></button>' +
      '<span class="gm-nyhint">أجواء احتفالية للمجلة — تقدر تقفلها في أي وقت</span></div>';
  }
  window.gmNyToggle = function () {
    var on = !document.body.classList.contains("ny");
    document.body.classList.toggle("ny", on);
    try { localStorage.setItem("gmny", on ? "1" : "0"); } catch (e) { }
    var b = document.getElementById("gmNyBtn");
    if (b) b.setAttribute("aria-pressed", on ? "true" : "false");
  };
  function nyApply(cfg) {
    var stored = null;
    try { stored = localStorage.getItem("gmny"); } catch (e) { }
    var on = (stored === "1") || (stored === null && cfg && cfg.newYear);
    if (on) document.body.classList.add("ny");

  }
  function loadTheme() {
    fetch("data/theme.json", { cache: "no-cache" }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (cfg) { nyApply(cfg); }).catch(function () { nyApply(null); });
  }

  /* ---------------- جسم الرئيسية ---------------- */
  function homeTop(ps, guest) {
    var picks = slidePicks(ps), used = {};
    picks.forEach(function (p) { used[p.id] = 1; });
    var rest = ps.filter(function (p) { return !used[p.id]; });
    return mastHtml(guest, ps.length) + tickerHtml(ps) + nyBanner() + sliderHtml(ps) +
      '<div class="g6-tabs" id="g6tabs">' + tabsHtml(ps) + '</div>' +
      nyRow() +
      '<section class="g6-sec" id="g6latest"><div class="g6-rv">' +
      secHead("٠١", "أحدث المقالات", '<span class="g6-more" onclick="gm6Search()">بحث ‹</span>') +
      '<div class="g6-grid" id="g6grid">' + gridHtml(rest, {}) + '</div></div></section>' +
      savedSection(ps);
  }
  function homeRest(ps, guest) {
    var tech = techPosts(ps);
    var sport = ps.filter(function (p) { return p.tag === "رياضة" && !(p.yt && ytId(p.yt)); }).slice(0, 10);
    var howto = ps.filter(function (p) { return p.tag === "شروحات"; }).slice(0, 8);
    var win = progsOfCat("ويندوز", 8);
    return postsSection("٠٢", "أخبار التكنولوجيا", tech, '<span class="g6-more" onclick="gm6Cat(\'أخبار\')">كل الأخبار ‹</span>') +
      postsSection("٠٣", "أحداث وماتشات", sport, '<span class="g6-more" onclick="gm6Cat(\'رياضة\')">كل الأحداث ‹</span>') +
      episodes(ps) +
      modsRail() +
      progsRail() +
      progRail("٠٦", "ويندوز", win, (window.S && window.S.user) ? '<span class="g6-more" onclick="go(\'progs\')">كل البرامج ‹</span>' : "") +
      postsSection("٠٧", "شروحات", howto, '<span class="g6-more" onclick="gm6Cat(\'شروحات\')">كل الشروحات ‹</span>');
  }

  function magazine(ps, guest) {
    var st = stats(ps);
    return homeTop(ps, guest) + homeRest(ps, guest) + ctaHtml(st, guest) + footHtml();
  }

  /* guest landing (replaces landingH + landingFootH) */
  window.landingH = function () {
    if (!G6.ready) { loadData().then(paintIfGuest); return skeleton(); }
    return homeTop(G6.posts || [], true);
  };
  window.landingFootH = function () {
    var ps = G6.posts || [];
    return homeRest(ps, true) + ctaHtml(stats(ps), true) + footHtml();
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
    var body = String(blurb(p)).split(/\n+/).filter(Boolean).map(function (t) {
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
      '<div class="g6-meta"><span>' + E(fdate(p.createdAt)) + '</span><i></i><span>' + ar(rtime(blurb(p))) + ' دقايق قراءة</span></div>' +
      (p.yt ? '<div class="g6-rdcov" style="margin-top:16px"><img src="https://i.ytimg.com/vi/' + ytId(p.yt) + '/hqdefault.jpg" alt=""></div>' : '') +
      '<div class="g6-rdbody">' + (body || '') + '</div>' +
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
      try { sliderBind(); sliderAuto(); } catch (e) { }
      try { if (!window.__gmTheme) { window.__gmTheme = 1; loadTheme(); } } catch (e) { }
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
          (p ? '<span class="g6-chip">⏱ ' + ar(rtime(blurb(p))) + ' دقايق قراءة</span>' : '') +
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
  loadData().then(function () { afterRender(); });
  if (document.readyState !== "loading") afterRender();
})();
