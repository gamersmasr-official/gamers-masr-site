/* ============================================================
   Gamers Masr — gm.js
   بناء جديد 2026-12-23 · محرك المجلة (بدون أي اعتماد على v6.js)
   ============================================================ */
(function () {
  "use strict";
  if (window.__gmApp) return;
  window.__gmApp = 1;

  /* ---------------- state ---------------- */
  var S = {
    posts: [], mods: [], progs: [],
    covers: {}, mcovers: {}, thumbs: {}, ex: {}, photos: {}, theme: {}, mtu: null,
    cat: "", q: "", screen: "home", backTo: "#/home",
    ny: false, saved: [], ready: false, loading: null, depth: 0, photos2: {}, games: {}, secs: null, mall: 0, ann: [],
    gtype: "", catalogGames: [], roleUid: "",
    auth: { user: null, err: "", busy: false, mode: "in", ready: false, mem: null, memBusy: false, sent: "", resetEmail: "" },
    modGame: null, modVer: null,
    shown: { home: 18, mods: 40, progs: 40, games: 40 }
  };
  try { S.saved = JSON.parse(localStorage.getItem("gm_saved") || "[]") || []; } catch (e) { S.saved = []; }

  var CLEAN = { botpmwvhh7ik: 1, botpmwvhmztc: 1, botpmwvhn1nf: 1, botpmwvhn2x6: 1, botpmwzovs3e33: 1 };
  /* ---- نصوص ثابتة (مودات + استرجاع كلمة السر) ---- */
  var FORGOT = 'نسيت كلمة السر؟';
  var RESET_T = 'استرجاع كلمة السر';
  var RESET_P = 'اكتب بريدك واحنا نبعتلك لينك تعمل بيه كلمة سر جديدة.';
  var RESET_BTN = 'ابعت لينك الاسترجاع';
  var BACK_LOGIN = 'رجوع لتسجيل الدخول';
  var SENT_MSG = 'لو البريد ده مسجل عندنا، هيوصلك لينك إعادة التعيين دلوقتي. بص في الإنبوكس (ومجلد السبام لو ملقيتها فيه).';
  var GATE_T = 'اختار اللعبة الأول';
  var GATE_S = 'المودات بتختلف حسب اللعبة وإصدارها. اختار اللعبة، وبعدها الإصدار، وبس بعد كده تظهرلك المودات.';
  var PICK_VER_T = 'اختار الإصدار';
  var PICK_VER_S = 'اختار إصدار اللعبة عشان تظهرلك المودات المتوافقة معاه.';
  var NO_VER = 'بدون إصدار';
  var MOD_WORD = 'مود';
  var LAST_PICK = 'آخر اختيار';
  var CHANGE_GAME = 'تغيير اللعبة';
  var CHOOSE_GAME_BTN = 'اختار اللعبة';
  var HOME_CTA_T = 'اختار اللعبة الأول';
  var HOME_CTA_S = 'اختار اللعبة والإصدار عشان تشوف المودات المناسبة.';
  var SCREENS = [["home", "الرئيسية"], ["games", "ألعاب"], ["mods", "المودات"], ["progs", "البرامج"], ["pc", "جهازي"], ["chat", "الشات"], ["me", "حسابي"]];
  var ELMA_URL = "https://gamersmasr-official.github.io/gamers-masr-app/elma/";

  /* ---------------- helpers ---------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function E(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  var ARD = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function ar(n) { return String(n).replace(/\d/g, function (d) { return ARD[+d]; }); }
  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  function fdate(ts) {
    var d = new Date(ts || Date.now());
    if (isNaN(d)) return "";
    return ar(d.getDate()) + " " + MONTHS[d.getMonth()] + " " + ar(d.getFullYear());
  }
  function rtime(txt) {
    var w = String(txt || "").trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(w / 190));
  }
  function dek(t, max) {
    t = String(t || "").replace(/\s+/g, " ").trim();
    if (!t) return "";
    if (t.length > (max || 150)) t = t.slice(0, max || 150).replace(/[\s،,.]+$/, "") + "…";
    return t;
  }
  function cleanDesc(t) {
    return String(t || "").split(/\n+/).filter(function (l) {
      return !/^\s*#/.test(l) && !/^\s*(🔗|https?:)/i.test(l);
    }).join(" ").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
  }
  /* المقتطف: بنشيل اللينكات وسطور عناوين التحميل، وبنسيب الكلام زي ما هو.
     النص الأصلي في الداتا ما بيتغيرش — التنقية في العرض بس. */
  var EX_LABEL = /^(?:روابط تحميل إضافية|رابط التحميل|روابط التحميل|التحميل|خيار\s*[0-9٠-٩]+|[0-9٠-٩]+\))\s*:?$/;
  function cleanExcerpt(t) {
    var out = String(t || "").split(/\n+/).map(function (l) {
      var s = l.replace(/https?:\/\/\S+/gi, " ").replace(/\s+/g, " ").trim();
      if (!s) return "";
      if (EX_LABEL.test(s)) return "";
      return s;
    }).filter(Boolean).join(" ")
      .replace(/\s+(?:روابط تحميل إضافية|رابط التحميل|روابط التحميل|التحميل)\s*:?\s*$/,"")
      .replace(/\s+/g, " ").trim();
    return out;
  }
  function firstYtIn(t) {
    var m = String(t || "").match(/https?:\/\/(?:www\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/))[A-Za-z0-9_-]{6,}/i);
    return m ? m[0] : "";
  }
  /* سطر «شاهد على يوتيوب: <لينك>» بيتحوّل لزرار تحت، مش نص خام في المتن */
  function stripWatchLines(t) {
    return String(t || "").split(/\n+/).filter(function (l) {
      if (!/https?:\/\/(?:www\.)?(?:youtu\.be|youtube\.com)\//i.test(l)) return true;
      var words = l.replace(/https?:\/\/\S+/g, " ").split(/\s+/).filter(Boolean).length;
      return words > 6;
    }).join("\n").trim();
  }
  /* متن المقال: السطور اللي كلها لينكات (أو عنوان تحميل + لينك) بتتحول لقايمة لينكات.
     أي سطر فيه كلام + لينك بيفضل زي ما هو (اللينك جوّاه بيفضل قابل للضغط). */
  var BODY_LABEL = /^(?:روابط تحميل إضافية|رابط التحميل|روابط التحميل|التحميل|خيار\s*[0-9\u0660-\u0669]+|[0-9\u0660-\u0669]+\s*\)?)\s*:?$/;
  function splitBodyLinks(t) {
    var keep = [], links = [], seen = {};
    String(t || "").split(/\n+/).forEach(function (l) {
      var urls = l.match(/https?:\/\/[^\s<>"'()\]]+/g) || [];
      var rest = l.replace(/https?:\/\/[^\s<>"'()\]]+/g, " ").replace(/\s+/g, " ").trim();
      if (urls.length && (!rest || BODY_LABEL.test(rest))) {
        urls.forEach(function (u) {
          u = u.replace(/[.,،;:]+$/, "");
          if (seen[u]) return;
          seen[u] = 1; links.push(u);
        });
        return;
      }
      keep.push(l);
    });
    return { text: keep.join("\n").trim(), links: links };
  }
  function hostOf(u) { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch (e) { return ""; } }
  function linksBlock(us) {
    return '<div class="rlinks"><b>روابط التحميل (' + ar(us.length) + ')</b>' +
      us.map(function (u, i) {
        return '<a class="rlink" href="' + E(u) + '" target="_blank" rel="noopener">' +
          '<span class="rln">' + (us.length > 1 ? "تحميل " + ar(i + 1) : "تحميل") + '</span>' +
          '<span class="rlh">' + E(hostOf(u) || u) + '</span>' +
          '<span class="rla" aria-hidden="true">↗</span></a>';
      }).join("") + '</div>';
  }
  var MOD_LINK_BLOCK = /(^|\.)(gamersmasrofficial\.blogspot\.com|youtube\.com|youtu\.be|instagram\.com|t\.me|telegram\.me|facebook\.com|fb\.com|discord\.gg|discord\.com|twitter\.com|x\.com)$/i;
  function modExtraLinks(desc, main) {
    var out = [], seen = {}, mm;
    var raw = String(desc || "").split("روابطنا الرسمية")[0];
    var lines = raw.split(/\n+/);
    var re = /https?:\/\/[^\s<>"'()\]]+/g;
    lines.forEach(function (line) {
      re.lastIndex = 0;
      while ((mm = re.exec(line))) {
        var u = mm[0].replace(/[.,،;:]+$/, "");
        if (main && u === main) continue;
        var host = "";
        try { host = new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch (e) { continue; }
        if (MOD_LINK_BLOCK.test(host)) continue;
        if (seen[u]) continue;
        seen[u] = 1;
        var lead = line.slice(0, mm.index);
        var kind = /خيار|بديل|mirror|alternat/i.test(lead) ? "alt" : "part";
        var note = line.slice(mm.index + mm[0].length)
          .replace(/https?:\/\/\S+/g, " ")
          .replace(/[\s.,،;:|\-–]+$/, "").replace(/^[\s.,،;:|\-–]+/, "").trim();
        var size = (line.match(/\d+(?:[.,]\d+)?\s?(?:MB|GB|KB)/i) || [])[0];
        if (!note) note = host;
        if (size && note.toLowerCase().indexOf(size.toLowerCase()) < 0) note += " · " + size;
        out.push({ u: u, note: note, kind: kind });
      }
    });
    return out;
  }
  function cleanDescMod(t) {
    var s = String(t || "").split("روابطنا الرسمية")[0]
      .replace(/(^|\n)\s*[0-9٠-٩]+\)\s*https?:\/\/\S+/g, "")
      .replace(/[0-9٠-٩]+\)\s*https?:\/\/\S+/g, " ");
    return cleanDesc(s)
      .replace(/(?:روابط تحميل إضافية|رابط التحميل|روابط التحميل):?/g, " ")
      .replace(/خيار\s*[0-9٠-٩]+\s*:\s*/g, " ")
      .replace(/\s+/g, " ").trim();
  }
  var ALIAS = {
    "zelda": ["زيلدا"], "زيلدا": ["zelda"],
    "fifa": ["فيفا", "fc"], "فيفا": ["fifa"],
    "playstation": ["بلايستيشن"], "بلايستيشن": ["playstation"],
    "xbox": ["اكس بوكس"], "اكس بوكس": ["xbox"],
    "minecraft": ["ماينكرافت"], "ماينكرافت": ["minecraft"],
    "fortnite": ["فورتنايت"], "فورتنايت": ["fortnite"],
    "call of duty": ["كول اوف ديوتي"], "كول اوف ديوتي": ["call of duty"],
    "gta": ["جي تي ايه"], "resident evil": ["ريزدنت ايفل"],
    "spider": ["سبايدر"], "assassin": ["اساسن"]
  };
  function nz(t) {
    return String(t || "").toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[إأآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 1632); })
      .replace(/\s+/g, " ").trim();
  }
  function isURL(t) { return /^https?:\/\//i.test(String(t || "").trim()); }
  /* البوست اللي جسمه مجرد لينك بلوج (أو سطر قصير بيبدأ بلينك بلوج) بيتعامل كـ"اقرأ على المدونة".
     مش أي نص فيه كلمة blogspot — بوست الإطلاق فيه لينك المدونة وسط نص طويل. (٢٣ ديسمبر) */
  function isBlogStub(t) {
    var b = String(t || "").trim();
    if (isURL(b)) return true;
    return b.length < 400 && /^https?:\/\/[^\s]*blogspot\.com/i.test(b);
  }
  function ytId(u) {
    var m = String(u || "").match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : "";
  }
  function saveLS() { try { localStorage.setItem("gm_saved", JSON.stringify(S.saved)); } catch (e) { } }

  var HUES = {
    "أخبار": ["#ff4d3d", "#2a0f12", "⚡"],
    "رياضة": ["#22c98a", "#0b241c", "⚽"],
    "مراجعات": ["#9a8bff", "#1a1533", "★"],
    "شروحات": ["#4aa8ff", "#0d1c30", "✎"],
    "ترفيه": ["#ff6ac1", "#2a0f22", "🎬"],
    "مودات": ["#5c7cff", "#141a33", "◆"],
    "FC 27": ["#5c7cff", "#141a33", "◆"],
    "ألعاب": ["#ffb020", "#2a1a05", "🎮"]
  };
  function hue(t) { return HUES[t] || ["#7a88a8", "#141a24", "✦"]; }
  var MODCOV = { "مودات": 1, "FC 27": 1 };
  var ART = { "أخبار": "news", "رياضة": "sport", "ترفيه": "fun", "شروحات": "howto", "مودات": "mods", "FC 27": "mods", "ألعاب": "games", "برامج": "apps", "ويندوز": "win", "يوتيوب": "yt" };
  var LASTV = {};
  function artOf(tag, hh) {
    var key = ART[tag] || "gen", v = (hh || 0) % 3;
    if (LASTV[key] === v) v = (v + 1) % 3;
    LASTV[key] = v;
    return "covers/gm/" + key + "-" + (v + 1) + ".png";
  }
  function hashId(id) { var h = 0, s = String(id || ""); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973; return h; }
  function catLabel(t) { return t || "المجلة"; }
  function secLabel(t) {
    if (S.secs) for (var i = 0; i < S.secs.length; i++) { if (S.secs[i].tag && S.secs[i].tag === t) return S.secs[i].label || t; }
    return t;
  }
  function secHidden(t) {
    if (S.secs) for (var i = 0; i < S.secs.length; i++) { if (S.secs[i].tag && S.secs[i].tag === t) return !!S.secs[i].hidden; }
    return false;
  }
  function catOf(p) { return (p && S.games && S.games[p.id]) ? "ألعاب" : secLabel(catLabel(p && p.tag)); }

  /* ---------------- سحب لتحت = تحديث (PTR) ---------------- */
  function refreshAll() {
    S.ready = false; S.loading = null;
    toast("بيحدّث…");
    return load().then(function () {
      if (window.GMMODA && GMMODA.load) { try { GMMODA.load(true); } catch (e) { } }
      if (window.GMCAT && GMCAT.load) { try { GMCAT.load(true); } catch (e) { } }
      var h = location.hash || "#/";
      nav(h);
      setTimeout(function () { toast("اتحدّث ✓"); }, 400);
      return true;
    }).catch(function () { toast("مش قادر أحدّث — جرّب تاني"); return false; });
  }
  function ptrInit() {
    var startY = null, armed = false;
    document.addEventListener("touchstart", function (e) {
      if (e.touches.length !== 1) { startY = null; return; }
      if (S.screen === "chat") { startY = null; return; }
      if ((window.scrollY || document.documentElement.scrollTop || 0) > 2) { startY = null; return; }
      startY = e.touches[0].clientY; armed = false;
    }, { passive: true });
    document.addEventListener("touchmove", function (e) {
      if (startY == null) return;
      var dy = e.touches[0].clientY - startY;
      if (dy > 70 && (window.scrollY || 0) <= 2) armed = true;
    }, { passive: true });
    document.addEventListener("touchend", function () {
      var wasArmed = armed; startY = null; armed = false;
      if (wasArmed) refreshAll();
    }, { passive: true });
  }

  /* ---------------- data ---------------- */
  function grab(u) {
    return fetch(u, { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function load() {
    if (S.ready) return Promise.resolve(true);
    if (S.loading) return S.loading;
    S.loading = Promise.all([
      grab("data/posts.json"), grab("data/covers.json"), grab("data/posts_thumb.json"),
      grab("data/excerpts.json"), grab("data/review.json"), grab("data/photos.json"),
      grab("data/mods.json"), grab("data/catalog.json"), grab("data/theme.json"), grab("data/photos2.json"), grab("data/games.json")
    ]).then(function (r) {
      var rev = (r[4] && Array.isArray(r[4].posts)) ? r[4].posts : null;
      var ok = {}; if (rev) rev.forEach(function (id) { ok[id] = 1; });
      /* المودات منقّاة في data/mods.json نفسه — مفيش بوابة ledger عليها */

      var posts = (Array.isArray(r[0]) ? r[0] : []).filter(function (p) {
        return p && p.id && p.title && p.tag !== "تحديث التطبيق" && (!rev || ok[p.id]);
      });
      posts.sort(function (a, b) { return String(b.createdAt || "").localeCompare(String(a.createdAt || "")); });

      var mods = (Array.isArray(r[6]) ? r[6] : []).filter(function (m) {
        return m && m.id && m.title;
      });
      mods.sort(function (a, b) { return String(b.createdAt || "").localeCompare(String(a.createdAt || "")); });

      S.posts = posts;
      S.mods = mods;
      S.progs = (r[7] && Array.isArray(r[7].programs)) ? r[7].programs : [];
      S.catalogGames = (r[7] && Array.isArray(r[7].games)) ? r[7].games : [];
      S.covers = (r[1] && r[1].posts) || {};
      S.mcovers = (r[1] && r[1].mods) || {};
      S.thumbs = (r[2] && typeof r[2] === "object") ? r[2] : {};
      S.ex = (r[3] && typeof r[3] === "object") ? r[3] : {};
      S.photos = (r[5] && typeof r[5] === "object") ? r[5] : {};
      S.theme = (r[8] && typeof r[8] === "object") ? r[8] : {};
      S.photos2 = (r[9] && typeof r[9] === "object") ? r[9] : {};
      S.games = (r[10] && typeof r[10] === "object") ? r[10] : {};
      S.ready = true;
      S.loading = null;
      initNY();
      setTimeout(pcWarm, 3000);
      try {
        if (window.GMCAT && GMCAT.apply) GMCAT.apply();
        if (window.GMMODA && GMMODA.load) GMMODA.load();
        var _h = location.hash || "#/";
        if (/^#\/(p|m|g|prog)\//.test(_h)) nav(_h);
      } catch (e) { }
      return true;
    });
    return S.loading;
  }

  /* ---------------- visuals ---------------- */
  function excerptOf(p) {
    var e = (S.ex && S.ex[p.id]) || "";
    if (e) return e;
    var b = String((p && p.body) || "").trim();
    if (!b || isURL(b) || /blogspot\.com/i.test(b)) return "";
    return b;
  }
  function covOf(p) {
    /* الأول صور photos2 (مفحوصة من الفيد)، بعدها الصور النضيفة المعروفة.
       أي صورة فيها كلام محروق بتتشال، والكارت بياخد غلاف بكسل-آرت. */
    var p2 = S.photos2 && S.photos2[p.id];
    if (p2 && p2.u) return p2.u;
    if (CLEAN[p.id] && S.photos && S.photos[p.id]) return S.photos[p.id];
    if (MODCOV[p.tag] && S.covers && S.covers[p.id]) return S.covers[p.id];
    return "";
  }
  function topCrop(p) { var p2 = S.photos2 && S.photos2[p.id]; return !!(p2 && p2.c); }
  /* الصور اللي فيها لوجو/عنوان محروق بتتقص (زووم 1.24) عشان يتشال من الكادر */
  function needCrop(p) { return !CLEAN[p.id]; }
  function mcovOf(m) {
    if (S.mcovers && S.mcovers[m.id]) return S.mcovers[m.id];
    return "";
  }
  function typo(p, label) {
    var h = hue(catOf(p)), hh = hashId(p.id);
    var ga = [135, 45, 160, 20][hh % 4];
    return '<div class="typo" style="--ga:' + ga + 'deg;' +
      'background-image:url(&quot;' + artOf(catOf(p), hh) + '&quot;);' +
      'background-size:cover;background-position:50% 50%">' +
      '<span class="tg">' + E(label || catOf(p)) + '</span></div>';
  }
  function coverHTML(p, label) {
    var src = covOf(p);
    if (src) return '<div class="cov"><img class="' + (topCrop(p) ? "ptop" : "") + '" src="' + E(src) + '" alt="' + E(p.title) + '" loading="lazy" decoding="async"></div>';
    return typo(p, label);
  }

  function cardHTML(p) {
    var d = cleanExcerpt(excerptOf(p)), hasPhoto = !!covOf(p);
    return '<article class="card">' +
      (isOwner() ? '<button class="kebab" data-kebab="p:' + E(p.id) + '" aria-label="خيارات">⋯</button>' : '') +
      '<a class="cardlink" href="#/p/' + encodeURIComponent(p.id) + '">' +
      coverHTML(p) +
      '<div class="cbody">' +
      (hasPhoto ? '<span class="kick">' + E(catOf(p)) + '</span>' : '') +
      '<h3>' + E(p.title) + '</h3>' +
      (d ? '<p class="dek">' + E(dek(d, 130)) + '</p>' : '') +
      '<div class="meta"><span>' + E(fdate(p.createdAt)) + '</span><i></i><span>' + ar(rtime(p.title + " " + d)) + ' دقايق</span></div>' +
      '</div></a></article>';
  }

  function epCard(p) {
    var id = ytId(p.yt);
    var src = id ? ("https://i.ytimg.com/vi/" + id + "/hqdefault.jpg") : covOf(p);
    return '<article class="card ep">' +
      '<a class="cardlink" href="#/p/' + encodeURIComponent(p.id) + '">' +
      '<div class="cov">' + (src ? '<img src="' + E(src) + '" alt="' + E(p.title) + '" loading="lazy" decoding="async">' : '') + '</div>' +
      '<div class="cbody"><span class="kick">حلقة</span><h3>' + E(p.title) + '</h3>' +
      '<div class="meta"><span>' + E(fdate(p.createdAt)) + '</span></div></div></a></article>';
  }

  function modCard(m) {
    var src = mcovOf(m);
    return '<article class="mcard">' +
      (isOwner() ? '<button class="kebab" data-kebab="m:' + E(m.id) + '" aria-label="خيارات">⋯</button>' : '') +
      '<a class="cardlink" href="#/m/' + encodeURIComponent(m.id) + '">' +
      (src ? '<div class="mcov"><img src="' + E(src) + '" alt="' + E(m.title) + '" loading="lazy" decoding="async"></div>' : '') +
      '<div class="mbody"><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px">' +
      '<span class="mtag" style="margin-bottom:0">' + E(m.game || "مود") + '</span>' +
      (String(m.tu || "").trim() ? '<span class="mtag" style="margin-bottom:0;color:var(--gold);border-color:rgba(240,199,94,.42);background:rgba(240,199,94,.10)">TU ' + E(String(m.tu).trim()) + '</span>' : '') +
      '</div>' +
      '<h3>' + E(m.title) + '</h3>' +
      (cleanDesc(m.desc) ? '<p class="mdesc">' + E(dek(cleanDesc(m.desc), 110)) + '</p>' : '') +
      '</div></a></article>';
  }

  function progCard(g) {
    var nm = g.name || g.title || "";
    var _lbl = g.nameAr || nm;
    var _ico = g.cover
      ? '<span class="pico" style="padding:0;overflow:hidden;background:#141a24"><img src="' + E(g.cover) + '" alt="" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;display:block"></span>'
      : '<span class="pico">' + E(String(nm).slice(0, 2)) + '</span>';
    return '<article class="pcard">' +
      '<a class="cardlink" href="#/prog/' + encodeURIComponent(nm) + '" style="display:flex;gap:11px;min-width:0;width:100%">' +
      _ico +
      '<span class="pbody"><h3>' + E(_lbl) + '</h3>' +
      (g.desc ? '<span class="pdesc" style="display:-webkit-box">' + E(dek(g.desc, 110)) + '</span>' : '') +
      '<span class="pmeta">' + E([g.developer, g.category].filter(Boolean).join(" · ")) + '</span></span>' +
      '</a></article>';
  }

  /* ---------------- screens ---------------- */
  function closeKebab() { var k = document.getElementById("kebabMenu"); if (k && k.parentNode) k.parentNode.removeChild(k); }
  function openKebab(kind, id) {
    closeKebab();
    var isMod = kind === "m";
    var list = isMod ? (S.mods || []) : (S.posts || []);
    var it = list.filter(function (x) { return x.id === id; })[0] || {};
    var pinned = !!it.pinned, hidden = !!it.hidden;
    var d = document.createElement("div");
    d.id = "kebabMenu";
    d.className = "kebabmenu";
    d.innerHTML = '<div class="kbh">' + E(String(it.title || "").slice(0, 60)) + '</div>' +
      '<button class="kbi" data-kact="edit" data-kid="' + E(id) + '" data-kkind="' + (isMod ? "m" : "p") + '">تعديل</button>' +
      '<button class="kbi" data-kact="up" data-kid="' + E(id) + '" data-kkind="' + (isMod ? "m" : "p") + '">طلّعه فوق</button>' +
      '<button class="kbi" data-kact="down" data-kid="' + E(id) + '" data-kkind="' + (isMod ? "m" : "p") + '">نزّله تحت</button>' +
      '<button class="kbi" data-kact="pin" data-kid="' + E(id) + '" data-kkind="' + (isMod ? "m" : "p") + '">' + (pinned ? "إلغاء التثبيت" : "تثبيت") + '</button>' +
      '<button class="kbi" data-kact="hide" data-kid="' + E(id) + '" data-kkind="' + (isMod ? "m" : "p") + '">' + (hidden ? "إظهار" : "إخفاء") + '</button>' +
      '<button class="kbi bad" data-kact="del" data-kid="' + E(id) + '" data-kkind="' + (isMod ? "m" : "p") + '">حذف</button>' +
      '<button class="kbi x" data-kact="close">إلغاء</button>';
    document.body.appendChild(d);
    setTimeout(function () {
      document.addEventListener("click", function once(e2) {
        if (!e2.target.closest || !e2.target.closest("#kebabMenu")) { closeKebab(); document.removeEventListener("click", once); }
      });
    }, 0);
  }
  var OWNER_UID = "ppEZaSIqYFSHMKjey1Rd8c453ZY2";
  function isOwner() { return !!(S.auth && S.auth.user && S.auth.user.uid === OWNER_UID); }
  function allPosts() {
    var ps = (S.posts || []).filter(function (p) { return isOwner() || !p.hidden; });
    return ps.slice().sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0); });
  }
  function feed() {
    var ps = allPosts();
    if (!S.cat) return ps.filter(function (p) { return isOwner() || !secHidden(p.tag); });
    return ps.filter(function (p) { return catOf(p) === S.cat; });
  }
  function heroPick(ps) {
    var clean = ps.filter(function (p) { return CLEAN[p.id] && S.photos[p.id]; });
    var withPhoto = ps.filter(function (p) { return S.photos[p.id]; });
    return clean[0] || withPhoto[0] || ps[0] || null;
  }

  function heroHTML(ps) {
    var lead = heroPick(ps);
    if (!lead) return "";
    var src = S.photos[lead.id] || "";
    var d = cleanExcerpt(excerptOf(lead));
    return '<section class="b"><div class="hero-in">' +
      (src
        ? '<img class="himg" src="' + E(src) + '" alt="' + E(lead.title) + '" fetchpriority="high" decoding="async">'
        : '<div class="typo" style="aspect-ratio:16/11;--t1:' + hue(catOf(lead))[0] + ';--t2:' + hue(catOf(lead))[1] + '"><span class="tw">' + E(String(lead.title).split(/\s+/)[0]) + '</span></div>') +
      '<div class="hbody">' +
      '<span class="kick">' + E(catOf(lead)) + '</span>' +
      '<h1>' + E(lead.title) + '</h1>' +
      (d ? '<p class="dek">' + E(dek(d, 170)) + '</p>' : '') +
      '<div class="meta"><span>' + E(fdate(lead.createdAt)) + '</span><i></i><span>' + ar(rtime(lead.title + " " + d)) + ' دقايق قراءة</span></div>' +
      '</div>' +
      '<a class="cardlink" href="#/p/' + encodeURIComponent(lead.id) + '" aria-label="' + E(lead.title) + '" style="position:absolute;inset:0"></a>' +
      '</div></section>';
  }

  function catsList() {
    var seen = {}, out = [];
    function isChild(lb) {
      var m = secMetaByLabel(lb);
      return !!(m && m.parent);
    }
    if (S.secs && S.secs.length) {
      S.secs.forEach(function (x) {
        if (x.hidden && !isOwner()) return;
        var lb = x.label || x.tag;
        if (!lb || seen[lb]) return;
        if (isChild(lb)) return;
        seen[lb] = 1; out.push(lb);
      });
      allPosts().forEach(function (p) {
        var c = catOf(p);
        if (c === "مودات" || seen[c]) return;
        seen[c] = 1; out.push(c);
      });
      return out;
    }
    allPosts().forEach(function (p) {
      var c = catOf(p);
      if (c === "مودات") return;   /* المودات لها تاب لوحدها */
      if (!seen[c]) { seen[c] = 1; out.push(c); }
    });
    var gi = out.indexOf("ألعاب");
    if (gi > 0) { out.splice(gi, 1); out.unshift("ألعاب"); }
    return out;
  }
  function secMetaByLabel(lb) {
    if (!S.secs) return null;
    for (var i = 0; i < S.secs.length; i++) {
      var x = S.secs[i];
      if ((x.label || x.tag) === lb || x.tag === lb) return x;
    }
    return null;
  }
  function secChildren(lb) {
    if (!S.secs) return [];
    var me = secMetaByLabel(lb);
    if (!me) return [];
    var key = String(me.tag || me.label || "").toLowerCase();
    var out = [];
    S.secs.forEach(function (x) {
      if (!x.parent) return;
      if (String(x.parent).toLowerCase() === key) out.push(x.label || x.tag);
    });
    return out.filter(Boolean);
  }
  function secIcon(lb) {
    var m = secMetaByLabel(lb);
    return (m && m.icon) ? String(m.icon) + " " : "";
  }
  function chipsHTML() {
    var cs = catsList();
    var h = '<div class="chips" data-xscroll><button data-cat="" class="' + (S.cat ? "" : "on") + '">الكل</button>';
    cs.forEach(function (c) {
      h += '<button data-cat="' + E(c) + '" class="' + (S.cat === c ? "on" : "") + '">' + E(secIcon(c)) + E(c) + '</button>';
    });
    h += '</div>';
    var kids = S.cat ? secChildren(S.cat) : [];
    if (kids.length) {
      h += '<div class="chips subchips" data-xscroll style="margin-top:6px">';
      kids.forEach(function (c) {
        h += '<button data-cat="' + E(c) + '" class="' + (S.cat === c ? "on" : "") + '">' + E(secIcon(c)) + E(c) + '</button>';
      });
      h += '</div>';
    }
    return h;
  }

  function moreBtn(kind, rest) {
    if (rest <= 0) return "";
    return '<button class="btn ghost wide" id="moreBtn" data-more="' + kind + '" style="grid-column:1/-1;margin-top:4px">شوف المزيد (' + ar(rest) + ')</button>';
  }
  function orderFeed(list) {
    /* الصور الحقيقية الأول، وبعدها الأغلفة الطباعية — والاتنين بترتيب الأحدث */
    var withImg = [], rest = [];
    list.forEach(function (p) { (covOf(p) ? withImg : rest).push(p); });
    return withImg.concat(rest);
  }
  function gridPosts() {
    var ps = orderFeed(feed());
    var lead = S.cat ? null : heroPick(feed());
    if (lead) ps = ps.filter(function (p) { return p.id !== lead.id; });
    return ps;
  }
  function latestGridHTML() {
    var ps = gridPosts(), n = S.shown.home;
    if (!ps.length) return '<div class="empty">مفيش مقالات في القسم ده دلوقتي.</div>';
    return '<div class="grid" id="latestGrid">' + ps.slice(0, n).map(cardHTML).join("") +
      moreBtn("home", ps.length - n) + '</div>';
  }
  function latestHTML() {
    return '<section class="b sec" id="latest">' +
      '<header class="sech"><span class="num">٠١</span><h2>أحدث المقالات</h2><span class="line"></span>' +
      '<button class="more" data-go="#/search">بحث ‹</button></header>' +
      latestGridHTML() +
      '</section>';
  }

  function gamesHTML() {
    var gs = orderFeed(allPosts().filter(function (p) { return catOf(p) === "ألعاب"; }));
    if (gs.length < 4) return "";
    return '<section class="sec" id="games"><div class="b"><header class="sech"><span class="num">٠٢</span><h2>أحدث الألعاب</h2><span class="line"></span>' +
      '<button class="more" data-cat="ألعاب">كل الألعاب ‹</button></header></div>' +
      '<div class="rail" data-xscroll>' + gs.slice(0, 10).map(cardHTML).join("") + '</div></section>';
  }

  function episodesHTML() {
    var eps = allPosts().filter(function (p) { return p.yt && ytId(p.yt); }).slice(0, 8);
    if (!eps.length) return "";
    return '<section class="sec" id="eps"><div class="b"><header class="sech"><span class="num">٠٣</span><h2>حلقات يوتيوب</h2><span class="line"></span></header></div>' +
      '<div class="rail" data-xscroll>' + eps.map(epCard).join("") + '</div></section>';
  }

  function modsRailHTML() {
    if (!(S.mods || []).length) return "";
    return '<section class="sec"><div class="b"><header class="sech"><span class="num">\u0660\u0664</span><h2>\u0645\u0648\u062f\u0627\u062a \u062c\u0627\u0647\u0632\u0629</h2><span class="line"></span>' +
      '<button class="more" data-go="#/mods">' + CHOOSE_GAME_BTN + ' \u2039</button></header>' +
      '<div class="modgate"><div class="mgtxt"><b>' + HOME_CTA_T + '</b><span>' + HOME_CTA_S + '</span></div>' +
      '<button class="btn sm" data-go="#/mods">' + CHOOSE_GAME_BTN + '</button></div></div></section>';
  }

  function progsRailHTML() {
    var gs = S.progs.slice(0, 8);
    if (!gs.length) return "";
    return '<section class="sec"><div class="b"><header class="sech"><span class="num">٠٥</span><h2>برامج وأدوات</h2><span class="line"></span>' +
      '<button class="more" data-go="#/progs">كل البرامج ‹</button></header>' +
      '<div class="grid" id="homeProgGrid">' + gs.map(progCard).join("") + '</div></div></section>';
  }

  function footHTML() {
    return '<footer class="foot">' +
      '<b>جيمرز مصر — المجلة</b>' +
      '<div>مجلة عربية للجيمنج: أخبار، رياضة، مراجعات، مودات جاهزة، وبرامج وأدوات مختارة.</div>' +
      '<div class="fl"><a data-go="#/me">حسابي</a><a data-go="#/saved">محفوظاتي</a><a data-go="#/search">بحث</a>' +
      '</div>' +
      '<div class="fl soc">' +
      '<a href="https://gamersmasr-official.github.io/gamers-masr-site/" target="_blank" rel="noopener">الموقع</a>' +
      '<a href="https://github.com/gamersmasr-official/gamers-masr-app/releases/latest/download/GamersMasr.apk" target="_blank" rel="noopener">التطبيق (APK)</a>' +
      '<a href="https://youtube.com/@GamersMasrOfficial" target="_blank" rel="noopener">يوتيوب</a>' +
      '<a href="https://t.me/GamersMasrOfficial" target="_blank" rel="noopener">تيليجرام</a>' +
      '<a href="https://discord.gg/X32AvdFE3J" target="_blank" rel="noopener">ديسكورد</a>' +
      '<a href="https://instagram.com/gamersmasrofficial" target="_blank" rel="noopener">إنستجرام</a>' +
      '<a href="https://facebook.com/gamersmasrofficial" target="_blank" rel="noopener">فيسبوك</a>' +
      '<a href="https://gamersmasrofficial.blogspot.com" target="_blank" rel="noopener">المدونة</a>' +
      '</div>' +
      '<div style="margin-top:10px;opacity:.7">© جيمرز مصر · بناء جديد ٢٠٢٦</div>' +
      '</footer>';
  }

  function nybarHTML() {
    var label = (S.theme && S.theme.label) || "راس السنة";
    return '<div class="b"><div class="nybar">' +
      '<button class="nyswitch" id="nyToggle" type="button" aria-pressed="' + (S.ny ? "true" : "false") + '">' +
      '<span class="sw" aria-hidden="true"></span><span>مود ' + E(label) + '</span></button>' +
      '<span class="nyhint">لمسة دهبية على المجلة</span>' +
      '</div>' +
      '<div class="nyband"><div><b>' + E(label) + '</b><span>المجلة بتبقى بدهبي وأبيض في المناسبات</span></div><span class="nyh">GM · ' + ar(new Date().getFullYear()) + '</span></div>' +
      '</div>';
  }

  function annList() { return (S.ann || []).filter(function (a) { return a && a.active !== false && a.title; }); }
  function annHTML() {
    var list = annList();
    if (!list.length) return "";
    return list.slice(0, 2).map(function (a) {
      return '<section class="b"><div style="border:1px solid rgba(240,199,94,.38);background:rgba(240,199,94,.07);border-radius:14px;padding:12px 14px;margin:6px 0">' +
        '<div style="color:var(--gold);font-weight:800;font-size:11.5px;margin-bottom:4px">إعلان</div>' +
        '<div style="font-weight:800;font-size:15px;margin-bottom:4px">' + E(a.title) + '</div>' +
        (a.body ? '<div style="font-size:13px;line-height:1.9;color:#c9d2e3">' + E(a.body) + '</div>' : '') +
        '</div></section>';
    }).join("");
  }
  function tickerHTML() {
    var ps = allPosts().slice(0, 6);
    var anns = annList().map(function (a) { return a.title; });
    if (!ps.length && !anns.length) return "";
    var items = anns.map(function (t) { return '<span>إعلان: ' + E(t) + '</span>'; }).join("") +
      ps.map(function (p) { return '<span>' + E(p.title) + '</span>'; }).join("");
    return '<div class="ticker"><span class="tlabel">عاجل</span>' +
      '<div class="tclip" data-xscroll><div class="trow">' + items + items + '</div></div></div>';
  }
  function elmaHTML() {
    return '<section class="b elmaWrap"><div class="elmaCard">' +
      '<div class="elmaInner">' +
        '<img class="elmaLogo" src="' + ELMA_URL + 'logo.png" alt="" width="54" height="54" loading="lazy" decoding="async">' +
        '<div class="elmaTxt">' +
          '<div class="elmaKick">لعبة من إنتاج جيمرز مصر</div>' +
          '<div class="elmaName">اللمة — لعبة القعدة</div>' +
          '<div class="elmaSub">الميركاتو وتمريرة · موبايل واحد أو أونلاين</div>' +
        '</div>' +
        '<a data-go="#/elma" class="btn elmaBtn">العب</a>' +
      '</div>' +
    '</div></section>';
  }
  function pcTeaserHTML() {
    return '<section class="b pcteaser"><button type="button" class="pctcard" data-go="#/pc">' +
      '<span class="pcti">🖥️</span>' +
      '<span class="pctt"><b>هل جهازي يشغّل اللعبة؟</b>' +
      '<small>اختار كارتك وبروسيسورك واللعبة — ونقولك هتشتغل على أنهي إعداد.</small></span>' +
      '<span class="pctg">جرّب ‹</span></button></section>';
  }
  function pcScreenHTML() {
    return '<section class="b pcsec" id="pcwrap">' +
      '<div class="pcwrapIn" id="pcMount"></div></section>';
  }
  function pcWarm() {
    if (window.GMPC && GMPC.warm) { try { GMPC.warm(); } catch (e) { } }
  }
  function pcMount() {
    var el = document.getElementById("pcMount");
    if (!el) return;
    if (window.GMPC && GMPC.mount) GMPC.mount(el);
    else el.innerHTML = '<div class="pcempty">الأداة لسه بتحمّل… جرّب تحديث الصفحة.</div>';
  }

  function elmaScreenHTML() {
    return '<section class="b elmaSec">' +
      '<div class="elmabar">' +
      '<button class="chatback" data-go="#/home" aria-label="رجوع">›</button>' +
      '<b class="elmatitle">اللمة</b>' +
      '<a class="elmalink" href="' + ELMA_URL + '" target="_blank" rel="noopener">فتح في تاب جديد ↗</a>' +
      '</div>' +
      '<iframe id="elmaFrame" src="' + ELMA_URL + '" title="اللمة"></iframe>' +
      '</section>';
  }
  function elmaMount() {
    var f = document.getElementById("elmaFrame");
    if (!f) return;
    function fit() {
      try {
        var d = f.contentDocument;
        if (!d || !d.head) return;
        if (d.getElementById("gmEmbedCss")) return;
        var st = d.createElement("style");
        st.id = "gmEmbedCss";
        st.textContent = "#gmback,#gmhome{display:none!important}" +
          ".fhome{justify-content:flex-start!important;padding-top:calc(env(safe-area-inset-top,0px) + 26px)!important}";
        d.head.appendChild(st);
      } catch (e) { }
    }
    f.addEventListener("load", fit);
    fit();
  }
  function homeHTML() {
    var ps = allPosts();
    return nybarHTML() + annHTML() + tickerHTML() + elmaHTML() + pcTeaserHTML() + heroHTML(feed()) + chipsHTML() + latestHTML() + gamesHTML() + episodesHTML() + modsRailHTML() + progsRailHTML() + footHTML();
  }

  /* ---------------- mods / progs / saved / me / search ---------------- */
  function gamesList() {
    return orderFeed(allPosts().filter(function (p) { return catOf(p) === "ألعاب"; }));
  }
  var GTYPES = [["", "الكل"], ["free", "مجاني"], ["paid", "مدفوع"], ["store", "متاجر"], ["subscription", "اشتراكات"], ["news", "أخبار الألعاب"]];
  function catGames() {
    return (S.catalogGames || []).filter(function (g) { return isOwner() || !g.hidden; });
  }
  var GTYPE_AR = { free: "مجاني", paid: "مدفوع", store: "متجر", subscription: "اشتراك" };
  function roomForGame(nm) {
    if (!window.GMC || !GMC.S || !GMC.S.rooms) return null;
    var m = GMC.S.rooms.filter(function (r) { return r.game && r.game === nm; })[0];
    return m || null;
  }
  function catGameCard(g) {
    var nm = g.name || "";
    var lbl = g.nameAr || nm;
    var _rm = roomForGame(nm);
    var _rbtn = _rm ? '<button class="groombtn" data-openroom="' + E(_rm.id) + '">' + ((_rm.locked || _rm.passHash) ? "🔒 " : "") + 'الغرفة</button>' : '';
    var _ico = g.cover
      ? '<span class="pico" style="padding:0;overflow:hidden;background:#141a24"><img src="' + E(g.cover) + '" alt="" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;display:block"></span>'
      : '<span class="pico">' + E(String(nm).slice(0, 2)) + '</span>';
    return '<article class="pcard">' + _rbtn +
      '<a class="cardlink" href="#/g/' + encodeURIComponent(nm) + '" style="display:flex;gap:11px;min-width:0;width:100%">' +
      _ico +
      '<span class="pbody"><h3>' + E(lbl) + '</h3>' +
      (g.desc ? '<span class="pdesc" style="display:-webkit-box">' + E(dek(g.desc, 110)) + '</span>' : '') +
      '<span class="pmeta">' + E([g.store, g.platforms, GTYPE_AR[g.type]].filter(Boolean).join(" · ")) + '</span></span></a></article>';
  }
  function gkey(v) {
    return String(v == null ? "" : v).toLowerCase()
      .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[\u064B-\u0652\u0640]/g, "")
      .replace(/\b(ea|sports|official|store|game)\b/g, " ")
      .replace(/[^a-z0-9\u0600-\u06FF]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function gamePageHTML(nm) {
    var _k = gkey(nm);
    var g = catGames().filter(function (x) { return gkey(x.name) === _k; })[0] || null;
    var mods = modsVisible().filter(function (m) { return gkey(m.game) === _k; });
    if (!g && !mods.length) return '<section class="b"><div class="empty">اللعبة مش موجودة في الكتالوج.</div></section>';
    var _rm = roomForGame(nm);
    var tus = [];
    mods.forEach(function (m) { var t = String(m.tu || "").trim(); if (tus.indexOf(t) < 0) tus.push(t); });
    tus.sort(function (a, b) { return a < b ? 1 : -1; });
    var sel = S.gtu || "";
    var shown = sel ? mods.filter(function (m) { return String(m.tu || "").trim() === sel; }) : mods;
    var h = '<section class="b">' +
      '<div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">' +
      '<button class="chatback" data-go="#/games" aria-label="رجوع">›</button><b>لعبة</b></div>' +
      '<header class="sech"><h2>' + E((g && g.nameAr) || nm) + '</h2><span class="line"></span></header>' +
      (g && g.cover ? '<img src="' + E(g.cover) + '" alt="' + E((g && g.nameAr) || nm) + '" loading="lazy" decoding="async" style="width:100%;max-height:230px;object-fit:cover;border-radius:14px;margin:8px 0">' : '') +
      (g ? '<div class="pmeta">' + E([g.store, g.platforms, GTYPE_AR[g.type]].filter(Boolean).join(" · ")) + '</div>' : '') +
      (g && g.desc ? '<p style="line-height:1.9;color:#c9d2e3">' + E(g.desc) + '</p>' : '') +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0">' +
      (_rm ? '<button class="btn" data-openroom="' + E(_rm.id) + '">الغرفة</button>' : '') +
      (g && g.url ? '<a class="btn ghost" href="' + E(g.url) + '" target="_blank" rel="noopener">فتح في المتجر</a>' : '') +
      '</div>' +
      '<header class="sech" style="margin-top:16px"><h2>مودات اللعبة (' + ar(shown.length) + ')</h2><span class="line"></span></header>' +
      (mods.length ? '<div class="chips" data-xscroll style="padding-inline:0">' +
        '<button data-gtu="" class="' + (sel ? "" : "on") + '">الكل</button>' +
        tus.map(function (t) { return '<button data-gtu="' + E(t) + '" class="' + (sel === t ? "on" : "") + '">' + (t ? E(t) : "بدون إصدار") + '</button>'; }).join("") +
        '</div><div class="grid">' + shown.map(modCard).join("") + '</div>'
        : '<div class="empty">مفيش مودات للعبة دي.</div>') +
      '</section>';
    return h;
  }
  function openGame(nm) {
    var m = $("#main");
    if (!m) return;
    S.gname = nm;
    S.gtu = "";
    m.innerHTML = gamePageHTML(nm);
    renderTabs(); window.scrollTo(0, 0); syncChrome();
  }
  function gamesGridHTML() {
    if (S.gtype === "news") {
      var ps = gamesList(), n = S.shown.games || 40;
      if (!ps.length) return '<div class="empty">مفيش أخبار ألعاب دلوقتي.</div>';
      return ps.slice(0, n).map(cardHTML).join("") + moreBtn("games", ps.length - n);
    }
    var q = nz(S.q);
    var list = catGames().filter(function (g) {
      if (S.gtype && g.type !== S.gtype) return false;
      if (!q) return true;
      return nz((g.name || "") + " " + (g.store || "") + " " + (g.desc || "")).indexOf(q) >= 0;
    });
    if (!list.length) return '<div class="empty">مفيش نتايج للبحث ده في الألعاب — جرّب اسم تاني أو شيل الفلاتر.</div>';
    var n2 = S.shown.games || 40;
    return list.slice(0, n2).map(catGameCard).join("") + moreBtn("games", list.length - n2);
  }
  function gamesCount() {
    if (S.gtype === "news") return gamesList().length;
    var q = nz(S.q);
    return catGames().filter(function (g) {
      if (S.gtype && g.type !== S.gtype) return false;
      if (!q) return true;
      return nz((g.name || "") + " " + (g.store || "") + " " + (g.desc || "")).indexOf(q) >= 0;
    }).length;
  }
  function gamesScreenHTML() {
    var h = '<section class="b"><header class="sech"><span class="num">٠٢</span><h2>ألعاب</h2><span class="line"></span>' +
      '<span class="pill" id="gcount">' + ar(gamesCount()) + '</span></header>';
    h += '<div class="searchbox"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.6-3.6"></path></svg>' +
      '<input id="ggq" type="search" placeholder="دوّر على لعبة أو متجر…" value="' + E(S.q) + '" aria-label="بحث في الألعاب"></div>';
    h += '<div class="chips" data-xscroll style="padding-inline:0">' + GTYPES.map(function (t) {
      return '<button data-gtype="' + t[0] + '" class="' + (S.gtype === t[0] ? "on" : "") + '">' + t[1] + '</button>';
    }).join("") + '</div></section>';
    h += '<section class="b sec"><div class="grid" id="gamesGrid">' + gamesGridHTML() + '</div></section>';
    return h;
  }
  var PERM_GROUPS = [
    ["الطلبات", [["approve", "قبول ورفض طلبات الانضمام"]]],
    ["الشات", [["mute", "كتم الأعضاء في الشات"], ["delmsg", "حذف رسائل الآخرين"]]],
    ["العضوية", [["suspend", "إيقاف العضوية وتفعيلها"]]],
    ["الغرف", [["roomedit", "تعديل الغرف"], ["roompin", "تثبيت في الغرف"], ["roomclose", "قفل الغرف"], ["roommembers", "إدارة أعضاء الغرف"], ["roomdel", "حذف الغرف"]]],
    ["المحتوى", [["reports", "البلاغات والمحتوى"]]]
  ];
  function roleEditHTML() {
    var uid = S.roleUid;
    var r = (window.GMA && GMA.A && GMA.A.roles && GMA.A.roles[uid]) || null;
    var cur = (r && r.perms) || [];
    var nm = "";
    if (window.GMA && GMA.A && GMA.A.mem) {
      var m = GMA.A.mem.filter(function (x) { return x.id === uid; })[0];
      if (m) nm = m.name || "";
    }
    var h = '<section class="b"><header class="sech"><span class="num">٠٧</span><h2>صلاحيات المشرف</h2><span class="line"></span></header>';
    h += '<div style="font-size:13px;color:var(--mut);margin-bottom:10px">' + E(nm || "العضو") + '</div>';
    h += '<label style="display:block;font-size:12px;color:var(--mut);margin-bottom:6px">اسم الرتبة</label>' +
      '<input id="rltitle" type="text" maxlength="30" value="' + E((r && r.title) || "مشرف") + '" aria-label="اسم الرتبة" style="width:100%;padding:12px;border-radius:12px;border:1px solid #26304a;background:#0d1324;color:#e8edf7;font:inherit">';
    PERM_GROUPS.forEach(function (g) {
      h += '<header class="sech" style="margin-top:14px"><h2>' + g[0] + '</h2><span class="line"></span></header>';
      h += g[1].map(function (p) {
        var on = cur.indexOf(p[0]) >= 0;
        return '<label class="permrow"><input type="checkbox" data-perm="' + p[0] + '"' + (on ? " checked" : "") + '><span>' + p[1] + '</span></label>';
      }).join("");
    });
    h += '<button class="btn wide" id="saveRole" style="margin-top:14px">حفظ الصلاحيات</button>';
    if (r) h += '<button class="btn ghost wide" id="delRoleBtn" style="margin-top:8px">إزالة الرتبة</button>';
    h += '<button class="btn ghost wide" data-go="#/admin" style="margin-top:8px">رجوع</button></section>' + footHTML();
    return h;
  }
  function saveRoleNow() {
    var uid = S.roleUid; if (!uid || !window.GMA) return;
    var perms = $$("[data-perm]").filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute("data-perm"); });
    var title = (($("#rltitle") || {}).value || "مشرف").trim().slice(0, 30) || "مشرف";
    GMA.setRole(uid, perms, title).then(function (r) {
      if (r && r.ok === false) { toast("تعذر الحفظ (رمز " + (r.status || "?") + ")"); return; }
      toast("اتحفظت الصلاحيات");
      setScreen("admin");
    }, function () { toast("مش قادر أوصل للسيرفر"); });
  }
  function delRoleNow() {
    var uid = S.roleUid; if (!uid || !window.GMA) return;
    if (!window.confirm("إزالة الرتبة؟ العضو هيرجع عضو عادي.")) return;
    GMA.delRole(uid).then(function () { toast("اتشالت الرتبة"); setScreen("admin"); }, function () { toast("مش قادر أوصل للسيرفر"); });
  }

  function adminWho() {
    if (!(S.auth && S.auth.user) || !window.GMA || !GMA.loadWho) return;
    if (GMA.A.whoTried) return;
    GMA.A.whoTried = true;
    var p = GMA.loadWho();
    if (p && p.then) p.then(function () {
      if (S.screen === "me") { var mm = $("#main"); if (mm) mm.innerHTML = meHTML(); renderTabs(); syncChrome(); }
    }, function () {});
  }

  function modsHTML() {
    if (!S.modGame) return modsPickHTML();
    if (S.modVer === null) return modsVerHTML();
    var h = '<section class="b"><div class="chatbackrow">' +
      '<button class="chatback" data-modgame="__back" aria-label="\u0631\u062c\u0648\u0639">\u203a</button>' +
      '<b>' + E(S.modGame) + ' \u00b7 ' + (S.modVer ? 'TU ' + E(S.modVer) : NO_VER) + '</b>' +
      '<button class="btn sm" data-modgame="__pick" style="margin-inline-start:auto">' + CHANGE_GAME + '</button>' +
      '</div>' +
      '<header class="sech"><span class="num">\u0660\u0663</span><h2>' + MOD_WORD + ' ' + E(S.modGame) + '</h2><span class="line"></span></header>' +
      '<div class="searchbox"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.6-3.6"></path></svg>' +
      '<input id="mq" type="search" placeholder="\u062f\u0648\u0651\u0631 \u0641\u064a \u0645\u0648\u062f\u0627\u062a \u0627\u0644\u0644\u0639\u0628\u0629 \u062f\u064a\u2026" value="' + E(S.q) + '" aria-label="\u0628\u062d\u062b \u0641\u064a \u0627\u0644\u0645\u0648\u062f\u0627\u062a"></div>' +
      (isOwner() ? '<div style="padding:6px 0 0"><button class="btn sm" data-kadd="1">+ ' + MOD_WORD + ' \u062c\u062f\u064a\u062f</button></div>' : '') +
      '</section><section class="b sec"><div class="grid" id="modGrid">' + modsGrid() + '</div></section>';
    return h;
  }
  function modGamesList() {
    var cnt = {};
    modsVisible().forEach(function (m) { var k = m.game || MOD_WORD; cnt[k] = (cnt[k] || 0) + 1; });
    return Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a]; }).map(function (k) { return { g: k, n: cnt[k] }; });
  }
  function modsPickHTML() {
    var gs = modGamesList();
    var last = "";
    try { last = localStorage.getItem("gm_modgame") || ""; } catch (e) { }
    var h = '<section class="b"><header class="sech"><span class="num">\u0660\u0663</span><h2>\u0645\u0648\u062f\u0627\u062a \u062c\u0627\u0647\u0632\u0629</h2><span class="line"></span></header>' +
      '<div class="modintro"><b>' + GATE_T + '</b><span>' + GATE_S + '</span></div>' +
      '<div class="modgames">';
    gs.forEach(function (x) {
      h += '<button class="modgame" data-modgame="' + E(x.g) + '">' +
        '<span class="mgname">' + E(x.g) + '</span>' +
        '<span class="mgcount">' + ar(x.n) + ' ' + MOD_WORD + (last === x.g ? ' \u00b7 ' + LAST_PICK : '') + '</span>' +
        '<span class="mgchev">\u203a</span></button>';
    });
    if (!gs.length) h += '<div class="empty">\u0645\u0641\u064a\u0634 \u0645\u0648\u062f\u0627\u062a \u0645\u062a\u0627\u062d\u0629 \u062f\u0644\u0648\u0642\u062a\u064a.</div>';
    h += '</div></section>';
    return h;
  }
  function modsVerHTML() {
    var game = S.modGame;
    var list = modsVisible().filter(function (m) { return (m.game || MOD_WORD) === game; });
    var vers = tuValues(list);
    var last = "";
    try { last = localStorage.getItem("gm_modver") || ""; } catch (e) { }
    var h = '<section class="b"><div class="chatbackrow">' +
      '<button class="chatback" data-modgame="__back" aria-label="\u0631\u062c\u0648\u0639">\u203a</button>' +
      '<b>' + E(game) + '</b></div>' +
      '<div class="modintro"><b>' + PICK_VER_T + '</b><span>' + PICK_VER_S + '</span></div>' +
      '<div class="modvers">';
    vers.forEach(function (v) {
      var n = list.filter(function (m) { return String(m.tu || "").trim() === v; }).length;
      h += '<button class="modver" data-modver="' + E(v === "" ? "__none" : v) + '">' +
        '<span class="mgname">' + (v ? 'TU ' + E(v) : NO_VER) + '</span>' +
        '<span class="mgcount">' + ar(n) + ' ' + MOD_WORD + (last === v ? ' \u00b7 ' + LAST_PICK : '') + '</span>' +
        '<span class="mgchev">\u203a</span></button>';
    });
    if (!vers.length) h += '<div class="empty">\u0645\u0641\u064a\u0634 \u0625\u0635\u062f\u0627\u0631\u0627\u062a \u0645\u0633\u062c\u0644\u0629 \u0644\u0644\u0639\u0628\u0629 \u062f\u064a.</div>';
    h += '</div></section>';
    return h;
  }
  function tuValues(list) {
    var tus = [];
    list.forEach(function (m) { var t = String(m.tu || "").trim(); if (tus.indexOf(t) < 0) tus.push(t); });
    tus.sort(function (a, b) { return a < b ? 1 : -1; });
    return tus;
  }
  function tuChipsHTML(list, sel, attr) {
    var tus = tuValues(list);
    var cnt = function (t) { return list.filter(function (m) { return String(m.tu || "").trim() === t; }).length; };
    var a = attr || "data-mtu";
    var h = '<div class="chips" data-xscroll style="padding-inline:0">' +
      '<button ' + a + '="__all" class="' + (sel == null ? "on" : "") + '">الكل (' + ar(list.length) + ')</button>';
    tus.forEach(function (t) {
      var key = t ? t : "__none";
      h += '<button ' + a + '="' + E(key) + '" class="' + (sel === t && sel != null ? "on" : "") + '">' +
        (t ? "TU " + E(t) : "بدون إصدار") + ' (' + ar(cnt(t)) + ')</button>';
    });
    return h + '</div>';
  }
  function modsVisible() {
    return (S.mods || []).filter(function (m) { return isOwner() || !m.hidden; })
      .sort(function (a, b) {
        var pd = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
        if (pd) return pd;
        var ao = (a.order == null ? 1e9 : Number(a.order)), bo = (b.order == null ? 1e9 : Number(b.order));
        return ao - bo;
      });
  }
  function modsGrid() {
    var q = nz(S.q);
    if (!S.modGame || S.modVer === null) return '';
    var list = modsVisible().filter(function (m) {
      if ((m.game || MOD_WORD) !== S.modGame) return false;
      if (String(m.tu || "").trim() !== String(S.modVer || "").trim()) return false;
      if (!q) return true;
      return nz(m.title + " " + m.game + " " + m.desc).indexOf(q) >= 0;
    });
    if (!list.length) return '<div class="empty">مفيش مودات مطابقة. جرّب اسم لعبة تاني.</div>';
    var n = S.shown.mods;
    return list.slice(0, n).map(modCard).join("") + moreBtn("mods", list.length - n);
  }

  function progsHTML() {
    var cats = {};
    S.progs.forEach(function (g) { var c = g.category || "برامج"; cats[c] = 1; });
    var cl = Object.keys(cats);
    cl = cl.filter(function (c) { return (cats[c] || 0) > 0; });
    var h = '<section class="b"><header class="sech"><span class="num">٠٥</span><h2>برامج وأدوات</h2><span class="line"></span></header>';
    h += '<div class="searchbox"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.6-3.6"></path></svg>' +
      '<input id="gq" type="search" placeholder="دوّر على برنامج…" value="' + E(S.q) + '" aria-label="بحث في البرامج"></div>';
    h += '<div class="chips" data-xscroll style="padding-inline:0"><button data-pcat="" class="' + (S.cat ? "" : "on") + '">الكل</button>';
    cl.forEach(function (c) { h += '<button data-pcat="' + E(c) + '" class="' + (S.cat === c ? "on" : "") + '">' + E(c) + '</button>'; });
    h += '</div></section><section class="b sec"><div class="grid" id="progGrid">' + progsGrid() + '</div></section>';
    return h;
  }
  function progsGrid() {
    var q = nz(S.q);
    var EXTRA = { "تيك ومقارنات": 1, "شروحات": 1 };
    var hasCat = S.progs.some(function (g) { return (g.category || "برامج") === S.cat; });
    if (S.cat && EXTRA[S.cat] && !hasCat) return '<div class="empty">قريب</div>';
    var list = S.progs.filter(function (g) {
      if (S.cat && (g.category || "برامج") !== S.cat) return false;
      if (!q) return true;
      return nz((g.name || g.title) + " " + g.category + " " + g.developer + " " + g.desc).indexOf(q) >= 0;
    });
    if (!list.length) return '<div class="empty">مفيش برامج مطابقة. جرّب كلمة أقصر.</div>';
    var n = S.shown.progs;
    return list.slice(0, n).map(progCard).join("") + moreBtn("progs", list.length - n);
  }

  function savedHTML() {
    var list = S.saved.map(function (id) { return allPosts().filter(function (p) { return p.id === id; })[0]; }).filter(Boolean);
    return '<section class="b"><header class="sech"><span class="num">٠٥</span><h2>محفوظاتي</h2><span class="line"></span></header>' +
      (list.length
        ? '<div class="grid">' + list.map(cardHTML).join("") + '</div>'
        : '<div class="empty">لسه محفظتش حاجة.<br>دوس ♡ في أي مقال وهو يتسجل هنا.</div>') +
      '</section>' + footHTML();
  }

  function memHTML() {
    var m = S.auth.mem;
    if (!m) return '<div class="authstat">بنقرأ حالة العضوية…</div>';
    if (m.state === "member") return '<div class="authstat">عضو في جيمرز مصر ✓' + (m.chat ? ' · الشات مفتوح' : '') + '</div>';
    if (m.state === "pending") return '<div class="authstat warn">طلب الانضمام قيد المراجعة — بانتظار موافقة الإدارة</div>';
    if (m.state === "suspended") return '<div class="authstat bad">الحساب موقوف — تواصل مع الإدارة</div>';
    if (m.state === "error") return '<div class="authstat bad">تعذر قراءة حالة العضوية (رمز ' + E(String(m.status || "?")) + ')</div>';
    if (m.state === "none") return '<div class="authjoin">' +
      '<b>لسه مش عضو</b><span>اكتب اسمك وابعت طلب الانضمام — الإدارة بتراجع الطلبات.</span>' +
      '<input id="anm" type="text" maxlength="40" placeholder="اسمك في المجتمع" aria-label="اسمك">' +
      '<button class="btn wide" data-auth="join"' + (S.auth.busy ? ' disabled' : '') + '>اطلب الانضمام</button></div>';
    return '';
  }

  /* ---------------- avatars + real name ---------------- */
  var AV = {}, AVT = {}, AVQ = {};
  var AVD = 2592000000; /* 30 يوم */
  try {
    var _avc = JSON.parse(localStorage.getItem("gmav3") || "{}");
    for (var _k in _avc) {
      var _r0 = _avc[_k] || [];
      if (Date.now() - (_r0[0] || 0) >= AVD) continue;
      AV[_k] = String(_r0[1] || ""); AVT[_k] = _r0[0];
    }
  } catch (e) { }
  function saveAv() {
    var o = {};
    for (var k in AV) o[k] = [AVT[k] || Date.now(), AV[k]];
    try { localStorage.setItem("gmav3", JSON.stringify(o)); } catch (e) { }
  }
  function avImg(d) {
    return '<img alt="" src="' + d + '" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;border-radius:50%;display:block">';
  }
  function avHTML(uid, nm, sz) {
    var d = uid ? AV[uid] : "";
    var ini = E(String(nm || "?").trim().charAt(0).toUpperCase());
    return '<span class="av"' + (sz ? ' style="width:' + sz + 'px;height:' + sz + 'px"' : '') + (uid ? ' data-av="' + E(uid) + '"' : '') + '>' +
      (d ? avImg(d) : ini) + '</span>';
  }
  function paintAv(root) {
    var box = root || document;
    var els = box.querySelectorAll("[data-av]");
    for (var i = 0; i < els.length; i++) {
      var uid = els[i].getAttribute("data-av"), d = uid ? AV[uid] : "";
      if (d && !els[i].querySelector("img")) els[i].innerHTML = avImg(d);
    }
  }
  function loadAv(uids) {
    if (!window.GML) return Promise.resolve(false);
    var need = [];
    (uids || []).forEach(function (u) { if (u && AV[u] === undefined && !AVQ[u] && need.indexOf(u) < 0) need.push(u); });
    if (!need.length) return Promise.resolve(false);
    need.forEach(function (u) { AVQ[u] = 1; });
    var chunks = [], c = [];
    need.forEach(function (u) { c.push(u); if (c.length >= 100) { chunks.push(c); c = []; } });
    if (c.length) chunks.push(c);
    return Promise.all(chunks.map(function (ch) {
      return GML.fs("POST", ":batchGet", { documents: ch.map(function (u) { return GML.dn("avatars/" + u); }) })
        .then(function (r) {
          if (!r.ok) { ch.forEach(function (u) { delete AVQ[u]; }); return; }
          var got = {};
          (Array.isArray(r.j) ? r.j : []).forEach(function (it) {
            if (!it) return;
            var nm = it.missing || (it.found && it.found.name) || it.name || "";
            if (!nm) return;
            var uid = String(nm).split("/").pop();
            var f = (it.found && it.found.fields) || it.fields || {};
            got[uid] = f.data && f.data.stringValue ? f.data.stringValue : "";
          });
          ch.forEach(function (u) {
            if (u in got) { AV[u] = got[u]; AVT[u] = Date.now(); }
            else { delete AVQ[u]; }
          });
        }).catch(function () { ch.forEach(function (u) { delete AVQ[u]; }); });
    })).then(function () { saveAv(); try { paintAv(document); } catch (e) { } return true; });
  }
  function procImg(file, max, q, sq) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth, h = im.naturalHeight, sx = 0, sy = 0, sw = w, sh = h, tw, th;
        if (sq) { var m = Math.min(w, h); sx = (w - m) / 2; sy = (h - m) / 2; sw = sh = m; tw = th = max; }
        else { var k = Math.min(1, max / Math.max(w, h)); tw = Math.max(1, Math.round(w * k)); th = Math.max(1, Math.round(h * k)); }
        var c = document.createElement("canvas"); c.width = tw; c.height = th;
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, tw, th); x.drawImage(im, sx, sy, sw, sh, 0, 0, tw, th);
        URL.revokeObjectURL(u); res(c.toDataURL("image/jpeg", q));
      };
      im.onerror = function () { URL.revokeObjectURL(u); rej(); };
      im.src = u;
    });
  }
  function setAvatar(d) {
    if (!window.GML || !S.auth.user) return Promise.resolve();
    var uid = S.auth.user.uid;
    return GML.commit([{ update: { name: GML.dn("avatars/" + uid), fields: { data: GML.sv(d) } } }]).then(function (r) {
      if (r.ok) { AV[uid] = d; AVT[uid] = Date.now(); saveAv(); toast("تم تحديث صورتك"); if (S.screen === "me") setScreen("me"); }
      else toast("تعذر رفع الصورة (رمز " + r.status + ")");
    });
  }
  function delAvatar() {
    if (!window.GML || !S.auth.user) return Promise.resolve();
    var uid = S.auth.user.uid;
    return GML.fs("DELETE", "/avatars/" + uid).then(function (r) {
      if (r.ok) { AV[uid] = ""; AVT[uid] = Date.now(); saveAv(); toast("تم حذف الصورة"); if (S.screen === "me") setScreen("me"); }
      else toast("تعذر الحذف (رمز " + r.status + ")");
    });
  }
  function avFile() {
    var f = document.getElementById("avFile");
    if (!f || !f.files || !f.files[0]) return;
    var file = f.files[0]; f.value = "";
    procImg(file, 192, 0.8, true).then(function (d) {
      if (d.length > 30000) return procImg(file, 160, 0.6, true).then(function (d2) { return setAvatar(d2); });
      return setAvatar(d);
    }).catch(function () { toast("تعذر قراءة الصورة"); });
  }
  function editProfHTML() {
    var u = S.auth && S.auth.user;
    if (!u) return '<section class="b"><div class="empty">سجّل دخولك بالحساب اللي عملته في التطبيق عشان تشوف حسابك وشاتك.</div></section>';
    var mm = S.auth.mem || {}, pf = mm.profile || {};
    var nm = String(pf.name || u.displayName || "").trim() || (u.email || "").split("@")[0] || "";
    return '<section class="b"><header class="sech"><span class="num">٠٦</span><h2>تعديل الملف الشخصي</h2><span class="line"></span></header>' +
      '<div style="display:flex;align-items:center;gap:12px;margin:10px 0 14px">' + avHTML(u.uid, nm, 64) +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button class="btn ghost" data-av="pick">تغيير الصورة</button>' +
      '<button class="btn ghost" data-av="del">حذف الصورة</button>' +
      '<input type="file" id="avFile" accept="image/*" style="display:none" aria-label="اختر صورة"></div></div>' +
      '<label style="display:block;font-size:12px;color:var(--mut);margin-bottom:6px">الاسم</label>' +
      '<input id="pname" type="text" maxlength="30" value="' + E(nm) + '" aria-label="الاسم" style="width:100%;padding:12px;border-radius:12px;border:1px solid #26304a;background:#0d1324;color:#e8edf7;font:inherit">' +
      '<div id="perr" class="autherr" style="display:none"></div>' +
      '<button class="btn wide" id="saveProf" style="margin-top:12px">حفظ</button>' +
      '<button class="btn ghost wide" data-go="#/me" style="margin-top:8px">رجوع</button>' +
      '</section>' + footHTML();
  }
  function saveProfile() {
    if (!window.GML || !S.auth.user) return;
    var el = document.getElementById("pname"), err = document.getElementById("perr");
    var v = String((el && el.value) || "").trim();
    function bad(m) { if (err) { err.textContent = m; err.style.display = "block"; } }
    if (v.length < 2) return bad("الاسم لازم يكون حرفين على الأقل.");
    if (v.length > 40) return bad("الاسم أطول من ٤٠ حرف.");
    if (err) { err.style.display = "none"; }
    var uid = S.auth.user.uid;
    var saveName = (window.GML && GML.saveProfileName)
      ? GML.saveProfileName(v)
      : GML.fs("PATCH", "/users/" + uid + "?updateMask.fieldPaths=name", { fields: { name: GML.sv(v) } });
    saveName.then(function (r) {
      if (!r.ok) return bad("تعذر الحفظ (رمز " + r.status + ") — جرّب تاني.");
      if (!S.auth.mem) S.auth.mem = {};
      if (!S.auth.mem.profile) S.auth.mem.profile = {};
      S.auth.mem.profile.name = v;
      toast("تم حفظ الاسم");
      setScreen("me");
    }, function () { bad("مش قادر أوصل للسيرفر — جرّب تاني."); });
  }
  function sinceTxt(iso) {
    var d = null;
    try { d = iso ? new Date(iso) : null; } catch (e) { }
    if (!d || isNaN(d.getTime())) return "";
    var mons = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
    return "عضو منذ " + mons[d.getMonth()] + " " + ar(d.getFullYear());
  }

  function needName() {
    var a = S.auth; if (!a || !a.user) return false;
    var pf = (a.mem && a.mem.profile) || {};
    var nm = String(pf.name || "").trim();
    if (nm.length >= 2) return false;
    var dn = String(a.user.displayName || "").trim();
    if (dn.length >= 2 && dn.indexOf("@") < 0) return false;
    return true;
  }
  function authHTML() {
    var a = S.auth || {}, u = a.user;
    if (u) {
      var mm = a.mem || {}, pf = mm.profile || {};
      var nm = String(pf.name || mm.name || u.displayName || "").trim() || (u.email || "").split("@")[0] || "عضو";
      var since = sinceTxt(pf.createdAt || "");
      loadAv([u.uid]);
      return '<div class="mehead">' + avHTML(u.uid, nm) +
        '<div class="meb"><b>' + E(nm) + '</b><span>' + E(since || u.email || u.phoneNumber || "") + '</span></div></div>' +
        '<div style="display:flex;gap:8px;margin:-2px 0 12px">' +
        '<button class="btn ghost" data-editprof="1">تعديل الملف الشخصي</button>' +
        '</div>' +
        (needName() ? '<div class="namebar"><b>كمّل اسمك</b><span>الاسم بيظهر للأعضاء في الشات والمنشورات.</span><button class="btn sm" data-editprof="1">كمّل اسمك</button></div>' : '') +
        (a.err ? '<div class="autherr">' + E(a.err) + '</div>' : '') +
      memHTML() +
        '<button class="btn ghost wide" data-auth="out" style="margin-top:10px">تسجيل خروج</button>';
    }
    var up = a.mode === "up";
    if (a.mode === "reset") {
      return '<div class="authcard">' +
        '<h3>' + RESET_T + '</h3>' +
        '<p>' + RESET_P + '</p>' +
        '<input id="aem" type="email" inputmode="email" autocomplete="email" placeholder="\u0627\u0644\u0628\u0631\u064a\u062f \u0627\u0644\u0625\u0644\u0643\u062a\u0631\u0648\u0646\u064a" aria-label="\u0627\u0644\u0628\u0631\u064a\u062f \u0627\u0644\u0625\u0644\u0643\u062a\u0631\u0648\u0646\u064a" value="' + E(a.resetEmail || "") + '">' +
        (a.sent ? '<div class="authok">' + SENT_MSG + '</div>' : '') +
        (a.err ? '<div class="autherr">' + E(a.err) + '</div>' : '') +
        '<button class="btn wide" data-auth="do-reset"' + (a.busy ? ' disabled' : '') + '>' + (a.busy ? '\u0644\u062d\u0638\u0629\u2026' : RESET_BTN) + '</button>' +
        '<button class="btn ghost wide" data-auth="mode-in" style="margin-top:8px">' + BACK_LOGIN + '</button>' +
        '</div>';
    }
    var up = a.mode === "up";
    return '<div class="authcard">' +
      '<h3>' + (up ? 'أنشئ حسابك' : 'أهلًا بيك تاني') + '</h3>' +
      '<p>' + (up ? 'دقيقة واحدة وتكون جوه المجتمع — مقالات، مودات، وبرامج.' : 'سجّل دخولك وكمّل من حيث ما وقفت.') + '</p>' +
      '<div class="authseg">' +
      '<button data-auth="mode-in" class="' + (up ? '' : 'on') + '">تسجيل الدخول</button>' +
      '<button data-auth="mode-up" class="' + (up ? 'on' : '') + '">حساب جديد</button>' +
      '</div>' +
      '<input id="aem" type="email" inputmode="email" autocomplete="email" placeholder="البريد الإلكتروني" aria-label="البريد الإلكتروني">' +
      '<input id="apw" type="password" autocomplete="current-password" placeholder="كلمة المرور" aria-label="كلمة المرور">' +
      (up ? '' : '<button class="forgot" data-auth="forgot">' + FORGOT + '</button>') +
      (a.err ? '<div class="autherr">' + E(a.err) + '</div>' : '') +
      '<button class="btn wide" data-auth="' + (up ? "up" : "in") + '"' + (a.busy ? ' disabled' : '') + '>' +
      (a.busy ? 'لحظة…' : (up ? 'إنشاء الحساب' : 'تسجيل الدخول')) + '</button>' +
      '<button class="btn ghost wide" data-auth="google"' + (a.busy ? ' disabled' : '') + ' style="margin-top:8px">' +
      '<svg viewBox="0 0 24 24" width="17" height="17" style="vertical-align:-3px;margin-inline-end:7px"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2c-.3 1.4-1.1 2.6-2.4 3.4v2.8h3.8C21.7 18.6 23 15.7 23 12.3z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.8-2.8c-1 .7-2.3 1.1-3.5 1.1-2.7 0-5-1.8-5.8-4.3H2.3v2.9C4.1 20.4 7.8 23 12 23z"/><path fill="#FBBC05" d="M6.2 14.3c-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9V7.6H2.3C1.5 9 1 10.4 1 12s.5 3 1.3 4.4l3.9-2.1z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3 .5 4.1 1.6l3.1-3.1C17.5 2.1 15 1 12 1 7.8 1 4.1 3.6 2.3 7.6l3.9 2.9C7 8 9.3 5.4 12 5.4z"/></svg>' +
      'المتابعة بحساب جوجل</button>' +
      '</div>';
  }

  function meHTML() {
    var savedN = S.saved.length;
    return '<section class="b">' +
      authHTML() +
      '<div class="stats">' +
      '<div class="stat"><b>' + ar(S.posts.length) + '</b><span>مقال</span></div>' +
      '<div class="stat"><b>' + ar(S.mods.length) + '</b><span>مود</span></div>' +
      '<div class="stat"><b>' + ar(S.progs.length) + '</b><span>برنامج</span></div>' +
      '</div>' +
      '<button class="rowlink" data-go="#/chat"><span>الشات والمجتمع</span><span class="rv">‹</span></button>' +
      (S.auth.user
        ? '<button class="rowlink" id="notifRow"><span>إشعارات الويب</span><span class="rv">' + ((window.GML && GML.notifSupported()) ? (GML.notifOn() ? "مفعّلة" : "مقفولة") : "مش متاحة هنا") + ' ‹</span></button>'
        : '') +
      '<button class="rowlink" data-go="#/saved"><span>محفوظاتي</span><span class="rv">' + ar(savedN) + ' ‹</span></button>' +
      '<button class="rowlink" id="nyRow"><span>مود ' + E((S.theme && S.theme.label) || "راس السنة") + '</span><span class="rv">' + (S.ny ? "مفتوح" : "مقفول") + ' ‹</span></button>' +
      '<button class="rowlink" id="btnReload"><span>تحديث بيانات المجلة</span><span class="rv">↻</span></button>' +
      (S.auth.user && window.GMA && GMA.A && (GMA.A.adm || GMA.A.role)
        ? '<button class="rowlink" data-go="#/admin"><span>لوحة الإدارة</span><span class="rv">‹</span></button>'
        : '') +
      '</section>' + footHTML();
  }

  function searchHTML() {
    return '<section class="b">' +
      '<div class="searchbox"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.6-3.6"></path></svg>' +
      '<input id="sq" type="search" placeholder="اكتب… لعبة، مقال، مود، برنامج" value="' + E(S.q) + '" aria-label="بحث"></div>' +
      '<div id="res">' + resultsHTML() + '</div></section>' + footHTML();
  }
  function resultsHTML() {
    var q = nz(S.q);
    if (!q) {
      var sug = catsList().slice(0, 6);
      return '<div class="empty">اكتب أي كلمة وندوّر لك في المقالات والمودات والبرامج.</div>' +
        (sug.length ? '<div class="chips" data-xscroll style="padding-inline:0;margin-top:12px">' +
          sug.map(function (c) { return '<button data-q="' + E(c) + '">' + E(c) + '</button>'; }).join("") + '</div>' : "");
    }
    var terms = [q].concat(ALIAS[q] || []);
    function hit(t) { for (var i = 0; i < terms.length; i++) { if (t.indexOf(terms[i]) >= 0) return true; } return false; }
    var ps = allPosts().filter(function (p) { return hit(nz(p.title + " " + excerptOf(p) + " " + p.tag + " " + String(p.body || "").slice(0, 6000))); }).slice(0, 12);
    var ms = S.mods.filter(function (m) { return hit(nz(m.title + " " + m.game + " " + m.desc)); }).slice(0, 6);
    var gs = S.progs.filter(function (g) { return hit(nz((g.name || g.title) + " " + g.category + " " + g.desc)); }).slice(0, 6);
    if (!ps.length && !ms.length && !gs.length) return '<div class="empty">مفيش نتائج لـ «' + E(S.q) + '».<br>جرّب كلمة أقصر أو اسم اللعبة بالإنجليزي (مثال: zelda).</div>';
    var h = "";
    if (ps.length) h += '<header class="sech"><h2>مقالات (' + ar(ps.length) + ')</h2><span class="line"></span></header><div class="grid">' + ps.map(cardHTML).join("") + '</div>';
    if (ms.length) h += '<header class="sech" style="margin-top:22px"><h2>مودات (' + ar(ms.length) + ')</h2><span class="line"></span></header><div class="grid">' + ms.map(modCard).join("") + '</div>';
    if (gs.length) h += '<header class="sech" style="margin-top:22px"><h2>برامج (' + ar(gs.length) + ')</h2><span class="line"></span></header><div class="grid">' + gs.map(progCard).join("") + '</div>';
    return h;
  }

  /* ---------------- reader ---------------- */
  function readerEl() { return $("#reader"); }
  function fixHrefs(html) {
    return String(html || "").replace(/href="([A-Za-z0-9_-]{11})"/g, 'href="https://youtu.be/$1" target="_blank" rel="noopener"')
      .replace(/href="(www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]{11})"/g, 'href="https://$1" target="_blank" rel="noopener"');
  }
  /* لينكات التحميل جوه نص البوست تبقى قابلة للضغط (٢٦ ديسمبر ٢٠٢٦) */
  function linkifyText(t) {
    return E(t).replace(/(https?:\/\/[^\s<>"'&]+)/g, function (u) {
      return '<a href="' + u + '" target="_blank" rel="noopener" style="color:var(--gold,#f0c75e);text-decoration:underline;word-break:break-all">' + u + '</a>';
    });
  }
  function openReader(html, title) {
    var r = readerEl();
    $("#rBody").innerHTML = fixHrefs(html);
    $("#rTitle").textContent = title || "جيمرز مصر · المجلة";
    r.hidden = false;
    r.classList.add("on");
    r.scrollTop = 0;
  }
  function closeReader(silent) {
    var r = readerEl();
    r.classList.remove("on");
    r.hidden = true;
    $("#rBody").innerHTML = "";
  }
  function isOpen() { return readerEl().classList.contains("on"); }

  /* خريطة alias: أي id بوست اتغيّر، اللينك القديم يفضل يفتح نفس البوست (٢٥ ديسمبر) */
  var PID_ALIAS = { hek28static: "botphek28static", launch2027: "botplaunch2027" };
  function aliasId(id) { return PID_ALIAS[id] || id; }
  function openPost(id) {
    var _oldId = id;
    id = aliasId(id);
    if (_oldId !== id) { try { history.replaceState(null, "", "#/p/" + id); } catch (e) { } }
    var p = allPosts().filter(function (x) { return x.id === id; })[0];
    if (!p) { closeReader(true); toast("المقال مش موجود"); return; }
    var src = covOf(p);
    var body = String(p.body || "").trim();
    /* الديك لازم يبقى ملخص حقيقي من data/excerpts.json — لو مفيش، excerptOf بيرجّع نص البوست نفسه
       وكان بيظهر مرتين (ديك + متن). بنشيله في الحالة دي. (٢٣ ديسمبر) */
    var d = cleanExcerpt((S.ex && S.ex[p.id]) ? String(S.ex[p.id]).trim() : "");
    if (d && body && (d === body || body.indexOf(d) === 0)) d = "";
    var ytLink = p.yt || firstYtIn(body);
    var sp = splitBodyLinks(body);
    var bodyShown = stripWatchLines(sp.text);
    var bodyLinks = sp.links.filter(function (u) { return u !== ytLink; });
    var saved = S.saved.indexOf(p.id) >= 0;
    var rel = allPosts().filter(function (x) { return x.id !== p.id && catOf(x) === catOf(p); }).slice(0, 4);
    var url = location.origin + location.pathname + "#/p/" + p.id;
    var h = '<span class="kick">' + E(catOf(p)) + '</span>' +
      '<h1>' + E(p.title) + '</h1>' +
      '<div class="meta"><span>' + E(fdate(p.createdAt)) + '</span><i></i><span>' + ar(rtime(p.title + " " + d)) + ' دقايق قراءة</span></div>' +
      (src ? '<img class="rcov" src="' + E(src) + '" alt="' + E(p.title) + '" style="margin-top:14px" loading="lazy" decoding="async">' : '') +
      (d ? '<div class="rdek">' + E(d) + '</div>' : '') +
      (bodyShown && !isBlogStub(bodyShown) ? '<div class="rdesc">' + linkifyText(bodyShown) + '</div>' : '') +
      (body && isBlogStub(body) ? '<div class="rnote">المقال كامل على مدونة جيمرز مصر. اضغط الزرار تحت تكمّل القراءة هناك.</div>' : '') +
      (bodyLinks.length && !isBlogStub(body) ? linksBlock(bodyLinks) : '') +
      '<div class="btnrow" style="margin-top:16px">' +
      (body && isBlogStub(body) ? '<a class="btn" href="' + E(body) + '" target="_blank" rel="noopener">اقرأ المقال كامل ↗</a>' : '') +
      (ytLink ? '<a class="btn ghost" href="' + E(ytLink) + '" target="_blank" rel="noopener">شاهد الحلقة على يوتيوب ↗</a>' : '') +
      '<button class="btn ghost" data-save="' + E(p.id) + '">' + (saved ? "♥ متحفظ" : "♡ حفظ") + '</button>' +
      '</div>' +
      '<div class="rshare">' +
      '<button data-share="wa" data-url="' + E(encodeURIComponent(url)) + '" data-t="' + E(encodeURIComponent(p.title)) + '">واتساب</button>' +
      '<button data-share="tg" data-url="' + E(encodeURIComponent(url)) + '" data-t="' + E(encodeURIComponent(p.title)) + '">تيليجرام</button>' +
      '<button data-share="x" data-url="' + E(encodeURIComponent(url)) + '" data-t="' + E(encodeURIComponent(p.title)) + '">X</button>' +
      '<button data-copy="' + E(encodeURIComponent(url)) + '">نسخ اللينك</button>' +
      '</div>' +
      (rel.length ? '<div class="rrel"><header class="sech"><h2>من نفس القسم</h2><span class="line"></span></header>' +
        rel.map(function (x) { return '<a href="#/p/' + encodeURIComponent(x.id) + '">' + E(x.title) + '</a>'; }).join("") + '</div>' : '');
    openReader(h, catOf(p));
    syncSaveBtn(p.id);
  }
  function syncSaveBtn(id) {
    var b = $("#rSave");
    if (!b) return;
    var on = S.saved.indexOf(id) >= 0;
    b.textContent = on ? "♥" : "♡";
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.setAttribute("data-id", id);
    b.style.color = on ? "var(--gold)" : "";
  }

  function openMod(id) {
    var m = S.mods.filter(function (x) { return x.id === id; })[0];
    if (!m) { closeReader(true); toast("المود مش موجود"); return; }
    var src = mcovOf(m);
    var h = '<span class="kick">مود · ' + E(m.game || "") + '</span>' +
      '<h1>' + E(m.title) + '</h1>' +
      '<div class="meta"><span>' + E(fdate(m.createdAt)) + '</span>' + (m.license ? '<i></i><span>' + E(m.license) + '</span>' : '') + '</div>' +
      (src ? '<img class="rcov" src="' + E(src) + '" alt="' + E(m.title) + '" style="margin-top:14px" loading="lazy" decoding="async">' : '') +
      '<div class="rdesc">' + E(cleanDescMod(m.desc) || "") + '</div>' +
      (function () {
        var ex = modExtraLinks(m.desc, m.link);
        var LN = m.linkNotes || {};
        var alts = (m.alts && m.alts.length) ? m.alts : [];
        function hostOf(u) { try { return new URL(u).hostname.toLowerCase().replace(/^www\./, ""); } catch (e2) { return ""; } }
        var rows = [];
        var parts = ex.filter(function (x) { return x.kind !== "alt"; });
        var mirr = ex.filter(function (x) { return x.kind === "alt"; });
        if (m.parts && m.parts.length) {
          m.parts.forEach(function (x, i) {
            rows.push({ label: "جزء " + ar(i + 1), u: x.u, note: [x.name, x.size].filter(Boolean).join(" · ") || LN[x.u] || hostOf(x.u) });
          });
          (alts.length ? alts : mirr).forEach(function (a, i) {
            rows.push({ label: "لينك بديل " + ar(i + 1), u: a.u, note: LN[a.u] || a.note || hostOf(a.u) });
          });
        } else if (parts.length) {
          rows.push({ label: "جزء " + ar(1), u: m.link, note: LN[m.link] || hostOf(m.link) });
          parts.forEach(function (x, i) { rows.push({ label: "جزء " + ar(i + 2), u: x.u, note: LN[x.u] || x.note }); });
          mirr.forEach(function (x, i) { rows.push({ label: "لينك بديل " + ar(i + 1), u: x.u, note: LN[x.u] || x.note }); });
        } else if (mirr.length) {
          rows.push({ label: "التحميل الأساسي", u: m.link, note: LN[m.link] || hostOf(m.link) });
          mirr.forEach(function (x, i) { rows.push({ label: "لينك بديل " + ar(i + 1), u: x.u, note: LN[x.u] || x.note }); });
        } else if (alts.length) {
          rows.push({ label: "التحميل الأساسي", u: m.link, note: LN[m.link] || hostOf(m.link) });
          alts.forEach(function (a, i) { rows.push({ label: "لينك بديل " + ar(i + 1), u: a.u, note: (LN[a.u] || a.note || hostOf(a.u)) }); });
        }
        if (!rows.length) return m.link ? '<div class="btnrow" style="margin-top:16px"><a class="btn" href="' + E(m.link) + '" target="_blank" rel="noopener">صفحة المود والتحميل ↗</a></div>' : '';
        return '<div style="margin-top:16px">' + rows.map(function (x) {
          return '<a href="' + E(x.u) + '" target="_blank" rel="noopener" style="display:block;margin-top:8px;padding:11px 13px;border:1px solid rgba(240,199,94,.35);border-radius:12px;background:rgba(240,199,94,.06);text-decoration:none">' +
            '<div style="font-weight:800;color:var(--gold);font-size:13px">' + E(x.label) + ' ↗</div>' +
            '<div style="font-size:11.5px;opacity:.78;margin-top:3px;word-break:break-all">' + E(x.note || "") + '</div>' +
            '</a>';
        }).join("") + '</div>';
      })() +
      '<div class="rnote">روابط التحميل الرسمية للمود بتتحدّث من فريق جيمرز مصر.</div>';
    openReader(h, "مود · " + (m.game || ""));
  }

  function openProg(name) {
    var _g0 = S.progs.filter(function (x) { return String(x.name || x.title || "") === String(name); })[0];
    if (!_g0) { closeReader(true); toast("البرنامج مش موجود"); return; }
    var g = S.progs.filter(function (x) { return (x.name || x.title) === name; })[0];
    if (!g) { toast("البرنامج مش موجود"); return; }
    var h = '<span class="kick">' + E(g.category || "أداة") + '</span>' +
      '<h1>' + E(name) + '</h1>' +
      '<div class="meta">' + [g.developer, g.price, g.size].filter(Boolean).map(function (x) { return '<span>' + E(x) + '</span>'; }).join('<i></i>') + '</div>' +
      '<div class="rdesc">' + E(g.desc || "") + '</div>' +
      (g.url ? '<div class="btnrow" style="margin-top:16px"><a class="btn" href="' + E(g.url) + '" target="_blank" rel="noopener">الموقع الرسمي ↗</a></div>' : '') +
      '<div class="rnote">بننصح دايمًا بالتحميل من الموقع الرسمي للمطوّر.</div>';
    openReader(h, g.category || "أداة");
  }

  /* ---------------- chrome / dock ---------------- */
  function syncChrome() {
    var c = $("#chrome"), d = $("#dock");
    if (c) document.documentElement.style.setProperty("--chrome-h", c.getBoundingClientRect().height.toFixed(1) + "px");
    if (d) document.documentElement.style.setProperty("--dock-h", d.getBoundingClientRect().height.toFixed(1) + "px");
  }

  var toastT = 0;
  function toast(msg) {
    var t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.classList.remove("on"); t.textContent = ""; }, 2400);
  }

  function renderTabs() {
    var t = $("#tabs");
    t.innerHTML = SCREENS.map(function (s) {
      return '<button type="button" data-screen="' + s[0] + '" class="' + (S.screen === s[0] ? "on" : "") + '">' + s[1] + '</button>';
    }).join("");
  }

  function setScreen(r, cat, q) {
    S.screen = r;
    S.cat = cat || "";
    S.shown = { home: 18, mods: 40, progs: 40, games: 40 };
    S.q = q || "";
    var m = $("#main");
    if (r === "games") {
      S.screen = "games"; S.cat = "ألعاب"; S.gtype = S.gtype || "";
      m.innerHTML = gamesScreenHTML();
      renderTabs(); window.scrollTo(0, 0); syncChrome();
      if (window.GMC && GMC.loadRooms && !(GMC.S.rooms || []).length && S.auth && S.auth.user) {
        GMC.loadRooms().then(function () { var gg = $("#gamesGrid"); if (gg) gg.innerHTML = gamesGridHTML(); });
      }
      return;
    }
    if (r === "home") m.innerHTML = homeHTML();
    else if (r === "mods") { m.innerHTML = modsHTML(); }
    else if (r === "progs") m.innerHTML = progsHTML();
    else if (r === "saved") m.innerHTML = savedHTML();
    else if (r === "me") { m.innerHTML = meHTML(); adminWho(); }
    else if (r === "editprof") { m.innerHTML = editProfHTML(); }
    else if (r === "roleedit") { m.innerHTML = roleEditHTML(); }
    else if (r === "saved") { m.innerHTML = savedHTML(); }
    else if (r === "chat") { m.innerHTML = '<section class="b" id="chatwrap"></section>'; chatMount(); }
    else if (r === "admin") { m.innerHTML = '<section class="b" id="adminwrap"></section>'; adminMount(); }
    else if (r === "elma") { m.innerHTML = elmaScreenHTML(); elmaMount(); }
    else if (r === "pc") { m.innerHTML = pcScreenHTML(); pcMount(); }
    else if (r === "search") m.innerHTML = searchHTML();
    else { S.screen = "home"; m.innerHTML = homeHTML(); }
    renderTabs();
    window.scrollTo(0, 0);
    syncChrome();
    if (r === "search") { var q = $("#sq"); if (q) q.focus({ preventScroll: true }); }
  }

  var navStack = ["#/home"], navLock = false;
  function curHash() { return navStack[navStack.length - 1] || "#/home"; }
  function setHash(h) {
    navLock = true;
    try { if ((location.hash || "#/home") !== h) history.replaceState(null, "", h); } catch (e) { }
    setTimeout(function () { navLock = false; }, 0);
  }
  function nav(h) {
    h = h || "#/home";
    if (curHash() === h) return;               /* نفس الشاشة: مفيش إعادة رسم */
    navStack.push(h);
    if (navStack.length > 40) navStack = navStack.slice(-40);
    setHash(h);
    renderHash(h);
  }
  function popNav() {
    if (navStack.length > 1) navStack.pop();
    var h = curHash();
    setHash(h);
    renderHash(h);
  }
  function goBack() {
    if (isOpen()) { popNav(); return; }        /* القارئ مفتوح: اقفله بالرجوع للعنصر اللي تحته */
    if (navStack.length > 1) { popNav(); return; }
    if (curHash() !== "#/home") { navStack = ["#/home"]; setHash("#/home"); renderHash("#/home"); }
  }
  function onHash() {                          /* تغيير جاي من بره (زرار المتصفح) */
    if (navLock) return;
    var h = location.hash || "#/home";
    if (h === curHash()) return;
    var i = navStack.lastIndexOf(h);
    if (i >= 0) navStack = navStack.slice(0, i + 1);
    else { navStack.push(h); if (navStack.length > 40) navStack = navStack.slice(-40); }
    renderHash(h);
  }
  function renderHash(h) {
    var m;
    if (!/^#\/(p|m|prog)\//.test(h)) closeReader(true);
    if ((m = h.match(/^#\/p\/(.+)$/))) { openPost(decodeURIComponent(m[1])); return; }
    if ((m = h.match(/^#\/m\/(.+)$/))) { openMod(decodeURIComponent(m[1])); return; }
    if ((m = h.match(/^#\/prog\/(.+)$/))) { openProg(decodeURIComponent(m[1])); return; }
    if ((m = h.match(/^#\/mods\/v\/([^/]*)\/(.*)$/))) { S.modGame = decodeURIComponent(m[1] || ""); S.modVer = decodeURIComponent(m[2] || ""); setScreen("mods"); return; }
    if ((m = h.match(/^#\/mods\/c\/(.*)$/))) { S.modGame = decodeURIComponent(m[1] || ""); S.modVer = null; setScreen("mods"); return; }
    if ((m = h.match(/^#\/mods\/?$/))) { S.modGame = null; S.modVer = null; setScreen("mods"); return; }
    if ((m = h.match(/^#\/(progs)\/c\/(.*)$/))) { setScreen(m[1], decodeURIComponent(m[2] || "")); return; }
    if ((m = h.match(/^#\/games\/c\/(.*)$/))) { var _gt = decodeURIComponent(m[1] || ""); setScreen("games"); S.gtype = _gt; var _mm = $("#main"); if (_mm) _mm.innerHTML = gamesScreenHTML(); return; }
    if ((m = h.match(/^#\/g\/(.+)$/))) { setScreen("games"); openGame(decodeURIComponent(m[1])); return; }
    closeReader(true);
    var _cu = h.match(/^#\/chat\/u\/(.+)$/);
    if (_cu) {
      setScreen("chat");
      var _uid2 = decodeURIComponent(_cu[1]);
      setTimeout(function () {
        if (!window.GMC || !GMC.openProfile) return;
        GMC.openProfile(_uid2).then(function () { var b = document.getElementById("chatwrap"); if (b) GMC.render(b); });
      }, 60);
      return;
    }
    var _ch = h.match(/^#\/chat\/(r|d)\/(.+)$/);
    if (_ch) {
      setScreen("chat");
      var _id = decodeURIComponent(_ch[2]);
      setTimeout(function () {
        if (!window.GMC) return;
        var _p = _ch[1] === "r" ? GMC.openRoom(_id) : GMC.openDm(_id);
        _p.then(function () { var b = document.getElementById("chatwrap"); if (b) GMC.render(b); });
      }, 60);
      return;
    }
    if (h === "#/admin/role") { setScreen("roleedit"); return; }
    var r = h.replace(/^#\//, "").replace(/\/$/, "");
    if (r.indexOf("search") === 0) { setScreen("search", "", decodeURIComponent((r.split("/")[1] || "").replace(/\+/g, " "))); return; }
    if (["home", "games", "mods", "progs", "saved", "me", "chat", "admin", "elma", "pc"].indexOf(r) < 0) r = "home";
    if (r === "chat" && window.GMC && GMC.resetView) { try { GMC.resetView(); } catch (e) { } }
    setScreen(r);
  }

  /* ---------------- admin ---------------- */
  function adminMount() {
    var box = $("#adminwrap");
    if (!box || !window.GMA) return;
    if (!S.auth.user) { box.innerHTML = '<div class="empty">لوحة الإدارة للأدمن بس.<br><br><button class="btn" data-go="#/me">سجّل دخولك</button></div>'; return; }
    box.innerHTML = '<div class="empty">بنحمّل لوحة الإدارة…</div>';
    GMA.loadWho().then(function () {
      if (!GMA.isStaff()) { box.innerHTML = '<div class="empty">مفيش صلاحية إدارة للحساب ده.</div>'; return; }
      return GMA.loadAll().then(function () { GMA.render(box); });
    });
  }
  function adminAct(el) {
    var a = el.getAttribute("data-adm"), id = el.getAttribute("data-id") || "";
    var box = $("#adminwrap"); if (!box || !window.GMA) return;
    var done = function () { GMA.render(box); };
    if (a === "approve") return GMA.approve(id).then(done);
    if (a === "reject") return GMA.reject(id).then(done);
    if (a === "mute") {
      var m = GMA.A.mem.filter(function (x) { return x.id === id; })[0];
      return GMA.setMember(id, { chat: !(m && m.chat) }).then(function (r) { toast(r && r.ok === false ? "تعذر (رمز " + r.status + ")" : "تم"); done(); });
    }
    if (a === "susp") {
      var m2 = GMA.A.mem.filter(function (x) { return x.id === id; })[0];
      return GMA.setMember(id, { suspended: !(m2 && m2.susp) }).then(function (r) { toast(r && r.ok === false ? "تعذر (رمز " + r.status + ")" : "تم"); done(); });
    }
    if (a === "role") { S.roleUid = id; setScreen("roleedit"); nav("#/admin/role"); return; }
    if (a === "newroom") {
      var nm = ($("#admrname") || {}).value || "", op = !!($("#admropen") || {}).checked;
      if (String(nm).trim().length < 2) { toast("اسم الغرفة قصير"); return; }
      return GMA.createRoom(String(nm).trim(), op).then(function (r) { toast(r && r.ok === false ? "تعذر (رمز " + r.status + ")" : "اتعملت الغرفة"); done(); });
    }
    if (a === "roomopen" || a === "roompin") {
      var rm = GMA.A.rooms.filter(function (x) { return x.id === id; })[0] || {};
      var patch = a === "roomopen" ? { open: !rm.open } : { pinned: !rm.pinned };
      return GMA.roomSet(id, patch, true).then(function (r) { toast(r && r.ok === false ? "تعذر (رمز " + r.status + ")" : "تم"); done(); });
    }
    if (a === "roomdel") return GMA.delRoom(id).then(function () { toast("اتمسحت"); done(); });
    if (a === "closerpt") return GMA.closeReport(id).then(function () { toast("اتقفل البلاغ"); done(); });
    if (a === "noname") { GMA.A.noname = !GMA.A.noname; return done(); }
    if (a === "post") {
      if (window.GMA && GMA.sec) { GMA.sec(2); var _b = $("#adminwrap"); if (_b) GMA.render(_b); }
      return;
    }
    if (a === "edlink") {
      var lt = ($("#edltxt") || {}).value || "", lu = ($("#edlurl") || {}).value || "";
      if (!/^https?:\/\//i.test(String(lu).trim())) { GMA.edStatus("اللينك لازم يبدأ بـhttp", true); return; }
      GMA.ED.links.push({ text: String(lt).trim() || String(lu).trim(), url: String(lu).trim() });
      GMA.edPaint(); GMA.edStatus("اتضاف اللينك");
      return;
    }
    if (a === "edcover" || a === "edgal") {
      var f = $("#edfile");
      if (f) { f.setAttribute("data-for", a === "edcover" ? "cover" : "gal"); f.click(); }
      return;
    }
    if (a === "edcoverdel") { GMA.ED.cover = ""; GMA.render(box); return; }
    if (a === "eddraft") { GMA.edSave("draft"); return; }
    if (a === "edsched") { GMA.edSave("scheduled"); return; }
    if (a === "edpublish") { GMA.edSave("published"); return; }
    if (a === "edpreview") {
      var pay = GMA.edPayload("published");
      if (pay.err) { GMA.edStatus(pay.err, true); return; }
      var d = document.createElement("div");
      d.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.9);z-index:10000;overflow:auto;padding:16px";
      d.innerHTML = '<div style="max-width:720px;margin:0 auto;background:#0b1220;border-radius:14px;padding:14px;color:#e8eefc">' +
        (GMA.ED.cover ? '<img src="' + GMA.ED.cover + '" style="width:100%;border-radius:12px;margin-bottom:10px">' : '') +
        '<div style="color:#e6b95c;font-size:12px">' + pay.tag + ' · ' + pay.kind + '</div>' +
        '<h1 style="font-size:20px;margin:6px 0 10px">' + pay.title.replace(/</g, "&lt;") + '</h1>' +
        '<div class="edprev">' + GMA.sanitize(pay.body) + '</div>' +
        ((GMA.ED.gallery || []).length ? '<div class="edgal">' + GMA.ED.gallery.map(function (u) { return '<img src="' + u + '">'; }).join("") + '</div>' : '') +
        '<button class="btn wide" style="margin-top:14px" id="edprevclose">إغلاق المعاينة</button></div>';
      d.addEventListener("click", function (e2) { if (e2.target.id === "edprevclose" || e2.target === d) d.remove(); });
      document.body.appendChild(d);
      return;
    }
  }

  /* ---------------- notifications ---------------- */
  function notifGo() {
    if (!window.GML || !GML.notifSupported()) { toast("الإشعارات مش متاحة جوه التطبيق. افتح الموقع في متصفح عادي (كروم) وفعّلها من حسابي."); return; }
    toast("لحظة…");
    GML.notifToggle().then(function (r) {
      if (!r.ok) { toast(r.err || "تعذر"); return; }
      toast(r.on ? "الإشعارات اتفعّلت" : "الإشعارات اتقفلت");
      if (S.screen === "me") setScreen("me");
    });
  }

  /* ---------------- chat ---------------- */
  function chatMount() {
    if (!window.GMC) return;
    var box = $("#chatwrap");
    var u = S.auth && S.auth.user;
    if (!u) {
      box.innerHTML = '<div class="empty">الشات للأعضاء بس. سجّل دخولك الأول عشان تدخل الغرف وتكلّم الناس.<br><br>' +
        '<button class="btn" data-go="#/me">سجّل دخولك</button></div>';
      return;
    }
    box.innerHTML = '<div class="empty">بنحمّل الشات…</div>';
    Promise.all([GMC.loadRooms(), GMC.loadDms(), GMC.loadFriends(), GMC.loadMembers(), GMC.loadBlocks ? GMC.loadBlocks() : null]).then(function () {
      GMC.render(box);
      var _ids = [];
      (GMC.S.members || []).forEach(function (m) { if (m && m.id) _ids.push(m.id); });
      (GMC.S.friends || []).forEach(function (f) { _ids.push(f.from === u.uid ? f.to : f.from); });
      (GMC.S.rooms || []).forEach(function (r) { (r.members || []).forEach(function (x) { _ids.push(x); }); });
      if (_ids.length && GMC.ensureNames) GMC.ensureNames(_ids).then(function (ch) { if (ch) GMC.render(box); });
      GMC.startPoll(function () {
        if (!GMC.inConvo()) return;
        GMC.loadMsgs().then(function (n) { if (n) GMC.render(box); });
      });
    });
  }
  function chatAct(el) {
    var a = el.getAttribute("data-chat"), id = el.getAttribute("data-id");
    var box = $("#chatwrap");
    if (!box || !window.GMC) return;
    if (a === "roommgr") { GMC.openRoomMgr(id); return; }
    if (a === "rec") { GMC.recStart(); return; }
    if (a === "recstop") { GMC.recStop(true); return; }
    if (a === "recsend") { GMC.recSend(); return; }
    if (a === "reccancel") { GMC.recCancel(); return; }
    if (a === "pickimg") { GMC.pickImg(); return; }
    if (a === "imgx") { GMC.clearImg(); GMC.render(box); return; }
    if (a === "block") {
      GMC.setBlock(id, !GMC.isBlocked(id)).then(function (r) {
        if (window.GM) GM.toast(r && r.ok === false ? "تعذر الحفظ (رمز " + ((r && r.status) || "?") + ")" : (GMC.isBlocked(id) ? "تم الحظر" : "اتشال الحظر"));
        GMC.render(box);
      });
      return;
    }
    if (a === "replyx") { GMC.clearReply(); GMC.render(box); return; }
    if (a === "roompass") {
      var pv = ($("#chatpass") || {}).value || "";
      GMC.tryPass(pv).then(function () { GMC.render(box); });
      return;
    }
    if (a === "back") {
      if (GMC.S.viewUid) { GMC.backProfile(); GMC.render(box); nav(GMC.S.room ? "#/chat/r/" + encodeURIComponent(GMC.S.room) : (GMC.S.dm ? "#/chat/d/" + encodeURIComponent(GMC.S.dm) : "#/chat")); return; }
      if (GMC.S.room || GMC.S.dm || GMC.S.general) { GMC.back().then(function () { GMC.render(box); }); nav("#/chat"); return; }
      goBack(); return;
    }
    if (a === "open-g") { GMC.openRoom("").then(function () { GMC.render(box); }); return; }
    if (a === "open-r") { GMC.openRoom(id).then(function () { GMC.render(box); }); nav("#/chat/r/" + encodeURIComponent(id)); return; }
    if (a === "open-d") { GMC.openDm(id).then(function () { GMC.render(box); }); nav("#/chat/d/" + encodeURIComponent(id)); return; }
    if (a === "dm") { GMC.openDmWith(id).then(function () { GMC.render(box); }); nav("#/chat/d/" + encodeURIComponent(GMC.S.dm || "")); return; }
    if (a === "addf") { GMC.addFriend(id).then(function () { GMC.render(box); }); return; }
    if (a === "prof") { GMC.openProfile(id).then(function () { GMC.render(box); }); return; }
    if (a === "rel") { GMC.actRel(id); return; }
    if (a === "adm") {
      if (id === "role") { S.roleUid = GMC.S.viewUid; setScreen("roleedit"); nav("#/admin/role"); return; }
      GMC.adminActOn(GMC.S.viewUid, id); return;
    }
    if (a === "send") {
      var inp = $("#chatin");
      var txt = inp ? inp.value : "";
      if (inp) inp.value = "";
      GMC.send(txt).then(function (ok) { GMC.render(box); if (ok && inp) { var i2 = $("#chatin"); if (i2) i2.focus(); } });
      return;
    }
  }

  /* ---------------- auth ---------------- */
  function initAuth() {
    if (!window.GML) return;
    GML.on(function (u) {
      S.auth.user = u || null; S.auth.ready = true; S.auth.busy = false; S.auth.mem = null;
      if (S.screen === "me") setScreen("me");
      renderTabs();
      if (u) loadMem();
    });
    GML.boot().catch(function () { });
  }
  function loadMem() {
    if (!window.GML || !S.auth.user) return;
    GML.membership().then(function (m) {
      S.auth.mem = m || { state: "error" };
      S.auth.memBusy = false;
      if (needName() && !S.nameAsked) {
        S.nameAsked = true;
        toast("كمّل اسمك الأول — بيظهر للأعضاء");
        setScreen("editprof");
        return;
      }
      if (S.screen === "me") setScreen("me");
    });
  }

  function authGo(kind) {
    if (!window.GML) { S.auth.err = "محتاج نت عشان تسجيل الدخول"; setScreen("me"); return; }
    var em = ($("#aem") || {}).value || "", pw = ($("#apw") || {}).value || "";
    em = String(em).trim().toLowerCase();
    S.auth.err = "";
    if (kind === "mode-in" || kind === "mode-up") { S.auth.mode = kind === "mode-up" ? "up" : "in"; S.auth.err = ""; S.auth.sent = ""; setScreen("me"); return; }
    if (kind === "forgot") { S.auth.mode = "reset"; S.auth.err = ""; S.auth.sent = ""; S.auth.resetEmail = em; setScreen("me"); return; }
    if (kind === "do-reset") {
      if (!/^\S+@\S+\.\S+$/.test(em)) { S.auth.err = "\u0627\u0643\u062a\u0628 \u0628\u0631\u064a\u062f \u0635\u062d\u064a\u062d"; setScreen("me"); return; }
      S.auth.busy = true; S.auth.err = ""; S.auth.sent = ""; S.auth.resetEmail = em; setScreen("me");
      GML.resetPassword(em).then(function (r) {
        S.auth.busy = false;
        if (!r.ok) { S.auth.err = r.err; setScreen("me"); return; }
        S.auth.sent = "1"; setScreen("me");
      });
      return;
    }
    if (kind === "join") {
      var nm = String(($("#anm") || {}).value || "").trim();
      if (nm.length < 2) { S.auth.err = "اكتب اسم من حرفين على الأقل"; setScreen("me"); return; }
      if (nm.length > 30) { S.auth.err = "الاسم أطول من ٣٠ حرف"; setScreen("me"); return; }
      S.auth.busy = true; S.auth.err = ""; setScreen("me");
      GML.joinRequest(nm).then(function (r) {
        S.auth.busy = false;
        if (!r.ok) { S.auth.err = "تعذر إرسال الطلب (رمز " + r.status + ")"; setScreen("me"); return; }
        if (window.GML.saveProfileName) GML.saveProfileName(nm);
        loadMem();
      });
      return;
    }
    if (kind === "out") { GML.signOut(); S.auth.user = null; S.auth.err = ""; S.auth.mem = null; setScreen("me"); return; }
    if (kind === "google") {
      S.auth.busy = true; setScreen("me");
      GML.google().then(function (r) { S.auth.busy = false; if (!r.ok) { S.auth.err = r.err; setScreen("me"); } else { setScreen("me"); loadMem(); } });
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(em)) { S.auth.err = "اكتب بريد صحيح"; setScreen("me"); return; }
    if (String(pw).length < 6) { S.auth.err = "كلمة المرور ٦ حروف على الأقل"; setScreen("me"); return; }
    S.auth.busy = true; setScreen("me");
    var call = kind === "up" ? GML.signUpEmail(em, pw) : GML.signInEmail(em, pw);
    call.then(function (r) {
      S.auth.busy = false;
      if (!r.ok) { S.auth.err = r.err; setScreen("me"); }
      else { S.auth.err = ""; S.auth.user = r.user; setScreen("me"); loadMem(); }
    });
  }

  /* ---------------- NY ---------------- */
  function initNY() {
    var stored = null;
    try { stored = localStorage.getItem("gm_ny"); } catch (e) { }
    if (stored === "1" || stored === "0") { S.ny = stored === "1"; }
    else {
      var t = S.theme || {};
      var now = new Date().toISOString().slice(0, 10);
      S.ny = !!(t.newYear && (!t.since || now >= t.since) && (!t.until || now <= t.until));
    }
    document.body.classList.toggle("ny", S.ny);
  }
  function toggleNY() {
    S.ny = !S.ny;
    document.body.classList.toggle("ny", S.ny);
    try { localStorage.setItem("gm_ny", S.ny ? "1" : "0"); } catch (e) { }
    $$(".nyswitch").forEach(function (b) { b.setAttribute("aria-pressed", S.ny ? "true" : "false"); });
    var row = $("#nyRow .rv");
    if (row) row.textContent = (S.ny ? "مفتوح" : "مقفول") + " ‹";
    toast(S.ny ? "مود راس السنة اتفتح" : "مود راس السنة اتقفل");
  }

  /* ---------------- interactions ---------------- */
  function onSave(id) {
    var i = S.saved.indexOf(id);
    if (i < 0) { S.saved.push(id); toast("اتحفظ في محفوظاتك"); }
    else { S.saved.splice(i, 1); toast("اتشال من المحفوظات"); }
    saveLS();
    syncSaveBtn(id);
    if (S.screen === "saved") setScreen("saved");
  }
  function share(k, url, title) {
    var u = decodeURIComponent(url), t = decodeURIComponent(title);
    var map = {
      wa: "https://wa.me/?text=" + encodeURIComponent(t + " " + u),
      tg: "https://t.me/share/url?url=" + encodeURIComponent(u) + "&text=" + encodeURIComponent(t),
      x: "https://twitter.com/intent/tweet?url=" + encodeURIComponent(u) + "&text=" + encodeURIComponent(t)
    };
    window.open(map[k] || u, "_blank", "noopener");
  }
  function copyLink(u) {
    var s = decodeURIComponent(u);
    var done = function () { toast("اتنسخ اللينك"); };
    var bad = function () { toast("مش قادر أنسخ، حدد اللينك يدوي"); };
    try { navigator.clipboard.writeText(s).then(done, bad); } catch (e) { bad(); }
  }

  document.addEventListener("click", function (ev) {
    var el = ev.target;
    var t;

    if ((t = el.closest("[data-screen]"))) { ev.preventDefault(); nav("#/" + t.getAttribute("data-screen")); return; }
    if ((t = el.closest("[data-go]"))) { ev.preventDefault(); nav(t.getAttribute("data-go")); return; }
    if ((t = el.closest("[data-cat]"))) {
      ev.preventDefault();
      S.cat = t.getAttribute("data-cat");
      $$(".chips [data-cat]").forEach(function (b) { b.classList.toggle("on", b === t); });
      var g = $("#latestGrid");
      if (g) {
        var ps = gridPosts(), n0 = S.shown.home || 18;
        g.outerHTML = '<div class="grid" id="latestGrid">' + ps.slice(0, n0).map(cardHTML).join("") +
          moreBtn("home", ps.length - n0) + '</div>';
      }
      return;
    }
    if ((t = el.closest("[data-kadd]"))) {
      ev.preventDefault();
      if (window.GMMODA && GMMODA.openForm) GMMODA.openForm("mods", null);
      return;
    }
    if ((t = el.closest("[data-kebab]"))) {
      ev.preventDefault(); ev.stopPropagation();
      var _kv = (t.getAttribute("data-kebab") || "").split(":");
      openKebab(_kv[0], _kv.slice(1).join(":"));
      return;
    }
    if ((t = el.closest("[data-kact]"))) {
      ev.preventDefault();
      var _ka = t.getAttribute("data-kact") || "";
      var _kid = t.getAttribute("data-kid") || "", _kk = t.getAttribute("data-kkind") || "m";
      closeKebab();
      if (_ka === "close") return;
      if (window.GMMODA && GMMODA.menuAction) { GMMODA.menuAction(_kk === "m" ? "mods" : "posts", _kid, _ka); return; }
      toast("مسار النشر لسه مش متفعّل");
      return;
    }
    if ((t = el.closest("[data-mtu]"))) {
      ev.preventDefault();
      var _mv = t.getAttribute("data-mtu") || "__all";
      S.mtu = (_mv === "__all") ? null : (_mv === "__none" ? "" : _mv);
      var _mm = $("#main");
      if (_mm) { _mm.innerHTML = modsHTML(); renderTabs(); syncChrome(); }
      return;
    }
    if ((t = el.closest("[data-gtu]"))) {
      ev.preventDefault();
      S.gtu = t.getAttribute("data-gtu") || "";
      var _gm = $("#main");
      if (_gm && S.gname) _gm.innerHTML = gamePageHTML(S.gname);
      return;
    }
    if ((t = el.closest("[data-modgame]"))) {
      ev.preventDefault();
      var _mg = t.getAttribute("data-modgame") || "";
      if (_mg === "__back" || _mg === "__pick" || !_mg) {
        S.modGame = null; S.modVer = null;
        nav("#/mods");
      } else {
        S.modGame = _mg; S.modVer = null;
        try { localStorage.setItem("gm_modgame", _mg); localStorage.removeItem("gm_modver"); } catch (e) { }
        nav("#/mods/c/" + encodeURIComponent(_mg));
      }
      return;
    }
    if ((t = el.closest("[data-modver]"))) {
      ev.preventDefault();
      var _mv2 = t.getAttribute("data-modver") || "";
      S.modVer = (_mv2 === "__none") ? "" : _mv2;
      try { localStorage.setItem("gm_modver", S.modVer); } catch (e) { }
      nav("#/mods/v/" + encodeURIComponent(S.modGame || "") + "/" + encodeURIComponent(S.modVer));
      return;
    }
    if ((t = el.closest("[data-pcat]"))) {
      ev.preventDefault();
      var _pc = t.getAttribute("data-pcat") || ""; nav(_pc ? "#/progs/c/" + encodeURIComponent(_pc) : "#/progs");
      return;
      $$(".chips [data-pcat]").forEach(function (b) { b.classList.toggle("on", b === t); });
      var pg = $("#progGrid");
      if (pg) pg.innerHTML = progsGrid();
      return;
    }
    if ((t = el.closest("[data-q]"))) { ev.preventDefault(); var sq = $("#sq"); if (sq) { sq.value = t.getAttribute("data-q"); S.q = sq.value; $("#res").innerHTML = resultsHTML(); } return; }
    if (el.id === "nyToggle" || (t = el.closest("#nyToggle"))) { ev.preventDefault(); toggleNY(); return; }
    if (el.id === "nyRow" || el.closest("#nyRow")) { toggleNY(); return; }
    if (el.id === "btnReload" || el.closest("#btnReload")) { location.reload(); return; }
    if ((t = el.closest("[data-more]"))) {
      var k = t.getAttribute("data-more");
      S.shown[k] = (S.shown[k] || 18) + 18;
      if (k === "home") { var lg = $("#latestGrid"); if (lg) lg.outerHTML = latestGridHTML(); }
      if (k === "mods") { var mg2 = $("#modGrid"); if (mg2) mg2.innerHTML = modsGrid(); }
      if (k === "progs") { var pg2 = $("#progGrid"); if (pg2) pg2.innerHTML = progsGrid(); }
      if (k === "games") { var gg2 = $("#gamesGrid"); if (gg2) gg2.innerHTML = gamesGridHTML(); }
      syncChrome();
      return;
    }
    if ((t = el.closest("#notifRow"))) { ev.preventDefault(); notifGo(); return; }
    if ((t = el.closest("[data-gtype]"))) {
      ev.preventDefault();
      S.gtype = t.getAttribute("data-gtype") || "";
      nav(S.gtype ? "#/games/c/" + encodeURIComponent(S.gtype) : "#/games");
      return;
      S.shown.games = 40;
      var gs = $("#gamesGrid"), gc = $("#gcount");
      if (gs) gs.innerHTML = gamesGridHTML();
      if (gc) gc.innerHTML = ar(gamesCount());
      $$("[data-gtype]").forEach(function (b) { b.classList.toggle("on", (b.getAttribute("data-gtype") || "") === S.gtype); });
      return;
    }
    if ((t = el.closest("[data-editprof]"))) { ev.preventDefault(); setScreen("editprof"); return; }
    if ((t = el.closest("#saveProf"))) { ev.preventDefault(); saveProfile(); return; }
    if (el.id === "saveRole" || el.closest("#saveRole")) { ev.preventDefault(); saveRoleNow(); return; }
    if (el.id === "delRoleBtn" || el.closest("#delRoleBtn")) { ev.preventDefault(); delRoleNow(); return; }
    if ((t = el.closest("[data-av]"))) {
      var avk = t.getAttribute("data-av");
      if (avk === "pick" || avk === "del") {
        ev.preventDefault();
        if (avk === "pick") { var fi = document.getElementById("avFile"); if (fi) fi.click(); }
        else { delAvatar(); }
        return;
      }
      /* أفاتار عضو مش أزرار اختيار/حذف الصورة — نسيبه يكمل لحد data-prof تحت */
    }
    if ((t = el.closest("[data-admsec]"))) { ev.preventDefault(); GMA.sec(+t.getAttribute("data-admsec")); GMA.render($("#adminwrap")); return; }
    if ((t = el.closest("[data-adm]"))) { ev.preventDefault(); adminAct(t); return; }
    if ((t = el.closest("[data-imgx]"))) { ev.preventDefault(); if (window.GMC) { GMC.dropImg(+t.getAttribute("data-imgx")); GMC.render($("#chatwrap")); } return; }
    if ((t = el.closest("[data-full]"))) { ev.preventDefault(); if (window.GMC) GMC.openFull(t.getAttribute("data-full")); return; }
    if ((t = el.closest("[data-jump]"))) { ev.preventDefault(); if (window.GMC) GMC.jumpTo(t.getAttribute("data-jump")); return; }
    if ((t = el.closest("[data-ed]"))) { ev.preventDefault(); if (window.GMA) GMA.edTool(t.getAttribute("data-ed")); return; }
    if ((t = el.closest("[data-edrmlink]"))) { ev.preventDefault(); if (window.GMA) { GMA.ED.links.splice(+t.getAttribute("data-edrmlink"), 1); GMA.edPaint(); } return; }
    if ((t = el.closest("[data-edrmimg]"))) { ev.preventDefault(); if (window.GMA) { GMA.ED.gallery.splice(+t.getAttribute("data-edrmimg"), 1); GMA.render($("#adminwrap")); } return; }
    if ((t = el.closest("[data-openroom]"))) {
      ev.preventDefault();
      var _rid = t.getAttribute("data-openroom");
      if (!S.auth || !S.auth.user) { toast("سجّل دخولك الأول"); return; }
      setScreen("chat");
      setTimeout(function () {
        GMC.openRoom(_rid).then(function () {
          var b = $("#chatwrap"); if (b) GMC.render(b);
          if (GMC.S.passRoom) nav("#/chat/r/" + encodeURIComponent(_rid));
        });
      }, 80);
      return;
    }
    if ((t = el.closest("[data-prof]"))) {
      ev.preventDefault();
      var pu = t.getAttribute("data-prof");
      if (window.GMC && GMC.openProfile) {
        var _wasChat = (location.hash || "").indexOf("#/chat") === 0;
        GMC.openProfile(pu).then(function () {
          var pb = $("#chatwrap"); if (pb) GMC.render(pb);
          if (_wasChat) nav("#/chat/u/" + encodeURIComponent(pu));
        });
      }
      return;
    }
    if ((t = el.closest("[data-chat]"))) { ev.preventDefault(); chatAct(t); return; }
    if ((t = el.closest("[data-auth]"))) { ev.preventDefault(); authGo(t.getAttribute("data-auth")); return; }
    if ((t = el.closest("[data-save]"))) { onSave(t.getAttribute("data-save")); return; }
    if ((t = el.closest("[data-share]"))) { share(t.getAttribute("data-share"), t.getAttribute("data-url"), t.getAttribute("data-t")); return; }
    if ((t = el.closest("[data-copy]"))) { copyLink(t.getAttribute("data-copy")); return; }
  });

  document.addEventListener("change", function (ev) {
    if (ev.target && ev.target.id === "avFile") { ev.preventDefault(); avFile(); }
  });

  document.addEventListener("input", function (ev) {
    var el = ev.target;
    if (el.id === "sq") {
      S.q = el.value;
      var r = $("#res");
      if (r) r.innerHTML = resultsHTML();
      return;
    }
    if (el.id === "mq") { S.q = el.value; var mg = $("#modGrid"); if (mg) mg.innerHTML = modsGrid(); return; }
    if (el.id === "msearch" && window.GMC) {
      GMC.S.mq = el.value;
      var _cw = $("#chatwrap");
      if (_cw) { var _sc = window.scrollY; GMC.render(_cw); window.scrollTo(0, _sc); var _mi = $("#msearch"); if (_mi) { _mi.focus(); try { _mi.setSelectionRange(_mi.value.length, _mi.value.length); } catch (e) { } } }
      return;
    }
    if (window.GMA) {
      if (el.id === "edtitle") { GMA.ED.title = el.value; return; }
      if (el.id === "edbody") { GMA.ED.bodyHtml = el.innerHTML; GMA.edCount(); return; }
      if (el.id === "edsec") { GMA.ED.sec = el.value; return; }
      if (el.id === "edkind") { GMA.ED.kind = el.value; return; }
      if (el.id === "edwhen") { GMA.ED.publishAt = el.value; return; }
    }
    if (el.id === "gq") { S.q = el.value; var pg = $("#progGrid"); if (pg) pg.innerHTML = progsGrid(); return; }
    if (el.id === "ggq") { S.q = el.value; var gg = $("#gamesGrid"), gc2 = $("#gcount"); if (gg) gg.innerHTML = gamesGridHTML(); if (gc2) gc2.innerHTML = ar(gamesCount()); return; }
  });

  /* ---------------- boot ---------------- */
  function boot() {
    renderTabs();
    $("#btnSearchTop").addEventListener("click", function () { nav("#/search"); });
    $("#btnHome").addEventListener("click", function () { nav("#/home"); });
    $("#btnBack").addEventListener("click", function () { goBack(); });
    $("#btnTop").addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
    $("#rClose").addEventListener("click", function () { goBack(); });
    $("#rSave").addEventListener("click", function () {
      var id = this.getAttribute("data-id");
      if (id) onSave(id);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen()) closeReader();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); nav("#/search"); }
    });

    if ("ResizeObserver" in window) {
      var ro = new ResizeObserver(syncChrome);
      ro.observe($("#chrome"));
      ro.observe($("#dock"));
    }
    window.addEventListener("resize", syncChrome);
    window.addEventListener("orientationchange", function () { setTimeout(syncChrome, 250); });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && ev.target && ev.target.id === "chatin") { ev.preventDefault(); var b = $('[data-chat="send"]'); if (b) b.click(); }
    });
    document.addEventListener("change", function (ev) {
      if (ev.target && ev.target.id === "edfile" && ev.target.files && ev.target.files.length && window.GMA) {
        var mode = ev.target.getAttribute("data-for") || "gal";
        var fl = Array.prototype.slice.call(ev.target.files);
        ev.target.value = "";
        var i = 0;
        (function next() {
          if (i >= fl.length) { GMA.edPaint(); GMA.render($("#adminwrap")); return; }
          var f = fl[i++];
          GMA.edImg(f).then(function (r) {
            if (r.err) { GMA.edStatus(r.err, true); next(); return; }
            if (mode === "cover") GMA.ED.cover = r.data;
            else { if ((GMA.ED.gallery || []).length >= 9) { GMA.edStatus("٩ صور معرض كحد أقصى", true); next(); return; } GMA.ED.gallery.push(r.data); }
            next();
          });
        })();
        return;
      }
      if (ev.target && ev.target.id === "chatifile" && ev.target.files && ev.target.files[0]) {
        var f = ev.target.files[0];
        ev.target.value = "";
        if (window.GMC) {
          if (ev.target.getAttribute("data-for") === "room") GMC.onRoomImgFile(f);
          else GMC.onImgFile(f);
        }
      }
    });
    initAuth();
    window.addEventListener("hashchange", onHash);
    var _start = location.hash || "#/home";
    navStack = ["#/home"];
    if (_start !== "#/home") navStack.push(_start);
    setScreen("home");
    if (_start !== "#/home") renderHash(_start);

    syncChrome();
    setTimeout(syncChrome, 120);
    setTimeout(syncChrome, 600);

    load().then(function () {
      renderHash(curHash());
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  /* service worker */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("gm-sw.js", { scope: "./" }).catch(function () { });
    });
  }

  try { ptrInit(); } catch (e) { }
  window.GM = { S: S, toast: toast, nav: nav, catalogGames: catGames, avHTML: avHTML, loadAv: loadAv, paintAv: paintAv, avData: function (u) { return AV[u]; } };
})();
