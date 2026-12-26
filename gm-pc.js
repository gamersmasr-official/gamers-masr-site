/* ============================================================
   Gamers Masr — gm-pc.js
   أداة «هل جهازي يشغّل اللعبة؟»
   بيانات: PassMark (كروت/بروسيسورات) + PCGamingWiki (متطلبات الألعاب)
   ============================================================ */
(function () {
  "use strict";
  if (window.GMPC) return;

  var VER = "2026-12-26-2";
  var D = { gpus: null, cpus: null, games: null, err: "" };
  var SEL = { g: -1, c: -1, r: 16, v: 0, gi: -1 };
  try {
    var sv = JSON.parse(localStorage.getItem("gm_pc_sel") || "null");
    if (sv && typeof sv === "object") SEL = { g: sv.g | 0, c: sv.c | 0, r: sv.r | 0, v: sv.v | 0, gi: sv.gi | 0 };
    if (!SEL.r) SEL.r = 16;
  } catch (e) { }

  function $(s, r) { return (r || document).querySelector(s); }
  function E(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  var ARD = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function ar(n) { return String(n).replace(/\d/g, function (d) { return ARD[+d]; }); }

  function norm(s) {
    s = String(s || "").toLowerCase();
    s = s.replace(/[\u064B-\u0652]/g, "");
    s = s.replace(/[™®©]/g, "");
    s = s.replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
    s = s.replace(/[^a-z0-9\u0621-\u064a +\-]/g, " ");
    s = s.replace(/\s+/g, " ").trim();
    return s;
  }
  function squash(s) { return norm(s).replace(/[ \-]/g, ""); }

  function save() { try { localStorage.setItem("gm_pc_sel", JSON.stringify(SEL)); } catch (e) { } }

  /* ---------------- data ---------------- */
  function grab(u, tries) {
    tries = tries || 2;
    return fetch(u, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(u + " " + r.status);
      return r.json();
    }).catch(function (e) {
      if (tries <= 1) throw e;
      return new Promise(function (res) { setTimeout(res, 700); }).then(function () { return grab(u, tries - 1); });
    });
  }
  function load() {
    if (D.gpus && D.cpus && D.games) return Promise.resolve(D);
    return Promise.all([
      grab("data/pc/gpus.json"), grab("data/pc/cpus.json"), grab("data/pc/games.json")
    ]).then(function (r) {
      D.gpus = r[0].map(function (x) { return { n: x[0], s: x[1], y: x[2] || 0, k: squash(x[0]) }; });
      D.cpus = r[1].map(function (x) { return { n: x[0], s: x[1], y: x[2] || 0, k: squash(x[0]) }; });
      D.games = r[2].map(function (x) {
        return {
          n: x.n, a: x.a || "", y: x.y || 0, p: x.p || "", own: x.own || 0,
          mg: x.mg, mc: x.mc, mr: x.mr || 0, mv: x.mv || 0,
          rg: x.rg, rc: x.rc, rr: x.rr || 0, rv: x.rv || 0,
          k: squash(x.n)
        };
      });
      return D;
    });
  }

  /* ---------------- scoring ---------------- */
  function lvl(v, min, rec) {
    if (!min) return 3;                       /* مفيش حد أدنى معروف → مش قيد */
    if (rec && v >= rec) return 3;
    if (!rec && v >= min * 2.2) return 3;
    if (v >= min * 1.12) return 2;
    if (v >= min * 0.95) return 1;
    if (v >= min * 0.75) return 0.5;
    return 0;
  }
  function band(l) {
    if (l >= 3) return { t: "عالية", c: "hi", d: "متوقّع تشتغل على إعدادات عالية." };
    if (l >= 2) return { t: "متوسطة", c: "md", d: "متوقّع تشتغل على إعدادات متوسطة." };
    if (l >= 1) return { t: "منخفضة", c: "lo", d: "متوقّع تشتغل على أقل إعدادات، وممكن يحصل تقطيع في المشاهد الزحمة." };
    if (l >= 0.5) return { t: "مش هتشتغل", c: "no", d: "أقل من الحد الأدنى بشويّة. غالبًا مش هتفتح أصلًا أو هتقطّع جامد." };
    return { t: "مش هتشتغل", c: "no", d: "أقل من الحد الأدنى بشكل واضح." };
  }

  function evaluate() {
    var g = SEL.g >= 0 ? D.gpus[SEL.g] : null;
    var c = SEL.c >= 0 ? D.cpus[SEL.c] : null;
    var game = SEL.gi >= 0 ? D.games[SEL.gi] : null;
    if (!game || (!g && !c)) return null;
    var gmin = game.mg >= 0 ? D.gpus[game.mg] : null;
    var gmax = game.rg >= 0 ? D.gpus[game.rg] : null;
    var cmin = game.mc >= 0 ? D.cpus[game.mc] : null;
    var cmax = game.rc >= 0 ? D.cpus[game.rc] : null;
    var recG = gmax ? gmax.s : (gmin ? Math.round(gmin.s * 1.9) : 0);
    var recC = cmax ? cmax.s : (cmin ? Math.round(cmin.s * 1.6) : 0);
    var minR = game.mr || 0, recR = game.rr || (minR ? minR * 2 : 0);
    var minV = game.mv || 0, recV = game.rv || (minV ? Math.round(minV * 1.5 * 2) / 2 : 0);
    var lv = 3, vknown = (SEL.v > 0 && minV > 0);

    var lg = g && gmin ? lvl(g.s, gmin.s, recG) : 3;
    var lc = c && cmin ? lvl(c.s, cmin.s, recC) : 3;
    var lr = minR ? (SEL.r >= recR ? 3 : SEL.r >= minR ? 2 : SEL.r >= minR * 0.75 ? 1 : 0) : 3;

    if (vknown) lv = SEL.v >= (recV || minV * 1.5) ? 3 : SEL.v >= minV ? 2 : SEL.v >= minV * 0.75 ? 1 : 0;
    var worst = Math.min(lg, lc, lr, lv);
    var why = "gpu";
    if (lc < lg) why = "cpu";
    if (lr < Math.min(lg, lc)) why = "ram";
    if (vknown && lv < Math.min(lg, lc, lr)) why = "vram";

    return {
      game: game, gpu: g, cpu: c, gmin: gmin, gmax: gmax, cmin: cmin, cmax: cmax,
      lg: lg, lc: lc, lr: lr, lv: lv, worst: worst, why: why, vknown: vknown,
      minV: minV, recV: recV,
      recG: recG, recC: recC, minR: minR, recR: recR
    };
  }

  function whyText(r) {
    var b = band(r.worst);
    if (r.worst >= 3) {
      return "جهازك فوق الموصى بيه للعبة دي" + (r.gmax ? " (الموصى بيه: " + r.gmax.n + ")" : "") + ".";
    }
    if (r.why === "gpu") {
      var need = r.gmin ? r.gmin.n : "";
      var have = r.gpu ? r.gpu.n : "مفيش كارت محدد";
      if (r.lg <= 0.5) return "الكارت هو اللي واقف: اللعبة عايزة " + need + " على الأقل، واللي عندك " + have + ".";
      if (r.lg < 3) return "الكارت هو أضعف حاجة في جهازك: عندك " + have + "، والمتوسط المريح محتاج " + (r.gmax ? r.gmax.n : need) + ".";
      return "الكارت هو اللي واقف.";
    }
    if (r.why === "cpu") {
      var needc = r.cmin ? r.cmin.n : "";
      var havec = r.cpu ? r.cpu.n : "مفيش بروسيسور محدد";
      if (r.lc <= 0.5) return "البروسيسور هو اللي واقف: اللعبة عايزة " + needc + " على الأقل، واللي عندك " + havec + ".";
      return "البروسيسور هو أضعف حاجة: عندك " + havec + "، والمريح محتاج " + (r.cmax ? r.cmax.n : needc) + ".";
    }
    if (r.why === "vram") {
      if (SEL.v < r.minV) return "الـVRAM هي اللي واقفة: اللعبة عايزة " + ar(r.minV) + " جيجا على الأقل وأنت مختار " + ar(SEL.v) + " جيجا.";
      return "الـVRAM على الحد الأدنى (" + ar(SEL.v) + " جيجا)، والموصى بيه " + ar(r.recV || r.minV * 1.5) + " جيجا.";
    }
    if (SEL.r < r.minR) return "الرام أقل من الحد الأدنى: اللعبة محتاجة " + ar(r.minR) + " جيجا على الأقل وأنت مختار " + ar(SEL.r) + " جيجا.";
    return "الرام على الحد الأدنى بالظبط (" + ar(SEL.r) + " جيجا)، والموصى بيه " + ar(r.recR || r.minR * 2) + " جيجا — لو زوّدتها هتفرق في السلوثنس.";
  }

  /* ---------------- html ---------------- */
  function shell() {
    return '' +
      '<div class="pchero">' +
      '<div class="pckick">أداة جيمرز مصر</div>' +
      '<h1 class="pch1">هل جهازي يشغّل اللعبة؟</h1>' +
      '<p class="pcsub">اختار كارت الشاشة والبروسيسور والرام، وبعدين اللعبة — ونقولك هتشتغل على أنهي إعداد وإيه اللي واقف في سكتك.</p>' +
      '<div class="pccount" id="pcCount"></div>' +
      '</div>' +
      '<div class="pcf" id="pcForm">' +
      row("gpu", "كارت الشاشة", "اختار الكارت") +
      row("cpu", "البروسيسور", "اختار البروسيسور") +
      '<div class="pcfr"><span class="pcfl">الرام</span><div class="pcram" id="pcRam">' +
      [4, 8, 12, 16, 24, 32].map(function (n) {
        return '<button type="button" class="pcrb" data-ram="' + n + '">' + ar(n) + ' جيجا</button>';
      }).join("") + '</div></div>' +
      '<div class="pcfr"><span class="pcfl">الـVRAM<small class="pcfopt">اختياري</small></span><div class="pcram" id="pcVram">' +
      '<button type="button" class="pcrb pcvb" data-vram="0">مش عارف</button>' +
      [4, 6, 8, 12, 16].map(function (n) {
        return '<button type="button" class="pcrb pcvb" data-vram="' + n + '">' + ar(n) + ' جيجا</button>';
      }).join("") + '</div></div>' +
      row("game", "اللعبة", "اختار اللعبة") +
      '</div>' +
      '<div id="pcOut" class="pcout"></div>' +
      '<div class="pcfoot" id="pcFoot">قاعدة القطع من PassMark، ومتطلبات الألعاب من PCGamingWiki. الأرقام أداء نسبي — مش FPS مضمون.</div>';
  }
  function row(k, label, ph) {
    return '<div class="pcfr"><span class="pcfl">' + label + '</span>' +
      '<button type="button" class="pcpick" data-pick="' + k + '" id="pcPick_' + k + '">' +
      '<span class="pcpv">' + ph + '</span><span class="pcpc">⌄</span></button></div>';
  }

  /* الأزرار بتتقفل بس طول ما البيانات لسه بتتحمّل — ومبتفضلش مقفولة بعدها أبدًا */
  function ready() { return !!(D.gpus && D.cpus && D.games); }
  function picks(on) {
    Array.prototype.forEach.call(document.querySelectorAll("[data-pick]"), function (b) { b.disabled = !on; });
  }
  function note(txt, isErr) {
    var el = $("#pcLoad");
    if (!el) {
      el = document.createElement("div");
      el.className = "pcload";
      el.id = "pcLoad";
      var host = $("#pcMount") || document.body;
      host.appendChild(el);
    }
    el.className = "pcload" + (isErr ? " pcloaderr" : "");
    el.innerHTML = txt;
    return el;
  }
  function clearNote() { var el = $("#pcLoad"); if (el && el.parentNode) el.parentNode.removeChild(el); }
  function count() {
    var cnt = $("#pcCount");
    if (cnt && ready()) cnt.innerHTML = '<span>' + ar(D.gpus.length) + ' كارت</span><i>·</i><span>' + ar(D.cpus.length) + ' بروسيسور</span><i>·</i><span>' + ar(D.games.length) + ' لعبة</span>';
  }

  function sheetHTML(kind) {
    var ph = kind === "game" ? "دوّر على اسم اللعبة…" : (kind === "gpu" ? "دوّر على الكارت…" : "دوّر على البروسيسور…");
    return '<div class="pcsh" id="pcSheet" role="dialog" aria-modal="true">' +
      '<div class="pcshbar"><button type="button" class="pcshx" id="pcSheetX" aria-label="قفل">✕</button>' +
      '<input id="pcSearch" type="search" autocomplete="off" placeholder="' + ph + '" aria-label="بحث"></div>' +
      '<div class="pcshlist" id="pcList"></div></div>';
  }

  function listFor(kind, q) {
    var src, out, i, it, qn = norm(q), qs = squash(q);
    if (kind === "game") {
      src = D.games; out = [];
      if (!qn) {
        var top = src.slice(0).sort(function (a, b) { return b.own - a.own; }).slice(0, 40);
        return top.map(function (g) { return { i: src.indexOf(g), g: g }; });
      }
      for (i = 0; i < src.length; i++) {
        it = src[i];
        if (it.k.indexOf(qn) >= 0 || squash(it.n).indexOf(qs) >= 0) out.push({ i: i, g: it });
        if (out.length > 200) break;
      }
      out.sort(function (a, b) {
        var at = tok(a.g.n, qn) ? 0 : 1, bt = tok(b.g.n, qn) ? 0 : 1;
        if (at !== bt) return at - bt;
        var ai = a.g.k.indexOf(qn), bi = b.g.k.indexOf(qn);
        if (ai !== bi) return ai - bi;
        if (a.g.n.length !== b.g.n.length) return a.g.n.length - b.g.n.length;
        return b.g.own - a.g.own;
      });
      return out.slice(0, 60);
    }
    src = kind === "gpu" ? D.gpus : D.cpus;
    out = [];
    if (!qn) {
      for (i = 0; i < Math.min(src.length, 40); i++) out.push({ i: i, p: src[i] });
      return out;
    }
    for (i = 0; i < src.length; i++) {
      it = src[i];
      if (it.k.indexOf(qs) >= 0) out.push({ i: i, p: it });
      if (out.length > 400) break;
    }
    out.sort(function (a, b) {
      var at = tok(a.p.n, qn) ? 0 : 1, bt = tok(b.p.n, qn) ? 0 : 1;
      if (at !== bt) return at - bt;
      var ai = a.p.k.indexOf(qs), bi = b.p.k.indexOf(qs);
      if (ai !== bi) return ai - bi;
      return b.p.s - a.p.s;
    });
    return out.slice(0, 60);
  }

  function tok(n, q) {
    try {
      var esc = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp("(^|[^a-z0-9])" + esc + "([^a-z0-9]|$)").test(String(n).toLowerCase());
    } catch (e) { return false; }
  }

  function cover(g) {
    if (!g.a) return "";
    return "https://cdn.cloudflare.steamstatic.com/steam/apps/" + g.a + "/header.jpg";
  }

  function renderResult() {
    var out = $("#pcOut");
    if (!out) return;
    var r = evaluate();
    if (!r) {
      out.innerHTML = '<div class="pcempty">اختار القطع واللعبة فوق عشان تظهر النتيجة.</div>';
      return;
    }
    var b = band(r.worst);
    var g = r.game;
    var img = cover(g);
    var pct = function (v, ref) { return Math.max(4, Math.min(100, Math.round(100 * v / (ref || 1)))); };
    var bar = function (label, have, need, l) {
      var cls = l >= 3 ? "hi" : l >= 2 ? "md" : l >= 1 ? "lo" : "no";
      return '<div class="pcrowx"><span class="pcrl">' + label + '</span>' +
        '<span class="pcbar"><i class="' + cls + '" style="width:' + pct(have, need) + '%"></i></span>' +
        '<span class="pcval">' + (have ? (label === "الرام" ? ar(have) : "") : "—") + '</span></div>';
    };
    var spec = function (k, v) { return v ? '<div class="pcspecrow"><span>' + k + '</span><b>' + E(v) + '</b></div>' : ''; };
    var html = '' +
      '<div class="pccard ' + b.c + '">' +
      '<div class="pcctop">' +
      (img ? '<img class="pccov" src="' + E(img) + '" alt="" loading="lazy" decoding="async" onerror="this.style.display=\'none\'">' : '') +
      '<div class="pcctxt"><div class="pcgname">' + E(g.n) + (g.y ? ' <span class="pcyr">' + ar(g.y) + '</span>' : '') + '</div>' +
      '<div class="pcverdict"><span class="pclvl ' + b.c + '">' + b.t + '</span>' +
      '<span class="pclvlsub">' + (r.worst >= 3 ? "على إعدادات عالية" : r.worst >= 2 ? "على إعدادات متوسطة" : r.worst >= 1 ? "على أقل إعدادات" : "مش هتشتغل") + '</span></div>' +
      '</div></div>' +
      '<div class="pcwhy">' + E(whyText(r)) + '</div>' +
      '<div class="pcnv">المقارنة دي على <b>الأداء</b> + <b>الـVRAM</b> لو اخترتها واللعبة عندنا رقمها. مش بنفحص باقي المتطلبات زي DirectX ومساحة التخزين والـSSE، ومش بنعرف نوع الكارت نفسه. لو اللعبة بتشترط حاجة منهم، اقراها في متطلباتها الرسمية.</div>' +
      '<div class="pcbars">' +
      (r.gpu && r.gmin ? bar("الكارت", r.gpu.s, Math.max(r.recG, r.gmin.s), r.lg) : "") +
      (r.cpu && r.cmin ? bar("البروسيسور", r.cpu.s, Math.max(r.recC, r.cmin.s), r.lc) : "") +
      bar("الرام", SEL.r, r.recR || r.minR, r.lr) +
      (r.vknown ? bar("VRAM", SEL.v, r.recV || r.minV, r.lv) : "") +
      '</div>' +
      '<div class="pcspecs">' +
      spec("الحد الأدنى — كارت", r.gmin ? r.gmin.n : "—") +
      spec("الموصى بيه — كارت", r.gmax ? r.gmax.n : "—") +
      spec("الحد الأدنى — بروسيسور", r.cmin ? r.cmin.n : "—") +
      spec("الموصى بيه — بروسيسور", r.cmax ? r.cmax.n : "—") +
      spec("الرام", r.minR ? ar(r.minR) + " جيجا (الموصى بيه " + ar(r.recR || r.minR * 2) + ")" : "—") +
      spec("الـVRAM المطلوبة", r.minV ? ar(r.minV) + " جيجا" + (r.recV ? " (الموصى بيه " + ar(r.recV) + ")" : "") : "مش معروفة عندنا") +
      spec("كرت الشاشة عندك", r.gpu ? r.gpu.n + (r.gpu.y ? " · " + ar(r.gpu.y) : "") : "—") +
      spec("البروسيسور عندك", r.cpu ? r.cpu.n + (r.cpu.y ? " · " + ar(r.cpu.y) : "") : "—") +
      '</div>' +
      (SEL.v > 0 && !r.minV ? '<div class="pcnv2">اللعبة دي مش عندها رقم VRAM في مصدرنا، فمش قادر أفحص الـVRAM بتاعتك عليها.</div>' : "") +
      (SEL.v === 0 ? '<div class="pcnv2">مختارتيش الـVRAM، ففحصها متعطّل. لو عارف كام جيجا كارتك اختارها فوق.</div>' : "") +
      '<div class="pcn">النتيجة تقديرية على أساس أداء نسبي ومتطلبات الناشر. الألعاب بتتحدّث وحاجات زي الـDLSS ودرايفرات الكارت بتفرق.</div>' +
      '</div>';
    out.innerHTML = html;
  }

  /* ---------------- interactions ---------------- */
  var curKind = null;
  function openSheet(kind) {
    curKind = kind;
    var host = document.body;
    var old = $("#pcSheet");
    if (old) old.parentNode.removeChild(old);
    var w = document.createElement("div");
    w.innerHTML = sheetHTML(kind);
    host.appendChild(w.firstChild);
    var sh = $("#pcSheet");
    sh.classList.add("on");
    document.body.classList.add("pcshopen");
    var inp = $("#pcSearch");
    inp.value = "";
    fillList(kind, "");
    inp.addEventListener("input", function () { fillList(kind, inp.value); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });
    $("#pcSheetX").addEventListener("click", closeSheet);
    sh.addEventListener("click", function (e) { if (e.target === sh) closeSheet(); });
    setTimeout(function () { try { inp.focus({ preventScroll: true }); } catch (e) { } }, 60);
  }
  function closeSheet() {
    var sh = $("#pcSheet");
    if (sh) { sh.classList.remove("on"); sh.parentNode.removeChild(sh); }
    document.body.classList.remove("pcshopen");
    curKind = null;
  }
  function fillList(kind, q) {
    var box = $("#pcList");
    if (!box) return;
    var rows = listFor(kind, q);
    if (!rows.length) {
      if (kind === "game" && String(q || "").trim().length > 1) {
        box.innerHTML = '<div class="pcnf"><b>«' + E(String(q).trim()) + '» مش في القاعدة.</b>' +
          '<span>القاعدة فيها ' + ar(D.games.length) + ' لعبة. لو لعبتك مش موجودة، ابعتلنا اسمها ونضيفها.</span>' +
          '<a class="pcnfb" href="https://t.me/GamersMasrOfficial" target="_blank" rel="noopener">ابعتلنا اللعبة على تيليجرام ↗</a></div>';
      } else {
        box.innerHTML = '<div class="pcnone">مفيش نتايج. جرّب تكتب جزء من الاسم (مثال: 1060 أو i5-8400).</div>';
      }
      return;
    }
    var h = rows.map(function (r) {
      if (kind === "game") {
        var g = r.g, img = cover(g);
        return '<button type="button" class="pcrow" data-i="' + r.i + '">' +
          (img ? '<img class="pcric" src="' + E(img) + '" alt="" loading="lazy" decoding="async" onerror="this.style.visibility=\'hidden\'">' : '<span class="pcric"></span>') +
          '<span class="pcrn">' + E(g.n) + '</span></button>';
      }
      var p = r.p;
      return '<button type="button" class="pcrow" data-i="' + r.i + '"><span class="pcrn">' + E(p.n) + '</span></button>';
    }).join("");
    box.innerHTML = h;
    Array.prototype.forEach.call(box.querySelectorAll(".pcrow"), function (b) {
      b.addEventListener("click", function () {
        var i = +b.getAttribute("data-i");
        if (kind === "game") { SEL.gi = i; setBtn("game", D.games[i].n); }
        else if (kind === "gpu") { SEL.g = i; setBtn("gpu", D.gpus[i].n); }
        else { SEL.c = i; setBtn("cpu", D.cpus[i].n); }
        save(); closeSheet(); renderResult();
      });
    });
  }
  function setBtn(k, txt) {
    var b = $("#pcPick_" + k);
    if (!b) return;
    var v = b.querySelector(".pcpv");
    if (v) { v.textContent = txt; v.classList.add("set"); }
  }
  function syncButtons() {
    if (SEL.g >= 0 && D.gpus[SEL.g]) setBtn("gpu", D.gpus[SEL.g].n);
    if (SEL.c >= 0 && D.cpus[SEL.c]) setBtn("cpu", D.cpus[SEL.c].n);
    if (SEL.gi >= 0 && D.games[SEL.gi]) setBtn("game", D.games[SEL.gi].n);
    Array.prototype.forEach.call(document.querySelectorAll(".pcrb"), function (b) {
      if (b.getAttribute("data-vram") != null) b.classList.toggle("on", +b.getAttribute("data-vram") === SEL.v);
      else b.classList.toggle("on", +b.getAttribute("data-ram") === SEL.r);
    });
  }
  function bind() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-pick]"), function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-pick");
        if (ready()) { openSheet(k); return; }
        picks(false);
        note("بنجهّز قاعدة القطع والألعاب…");
        load().then(function () {
          clearNote(); picks(true); count(); syncButtons(); renderResult(); openSheet(k);
        }).catch(function () {
          picks(true);
          note('<b>مش قادر أحمّل البيانات.</b> اتأكد من النت واضغط الخانة تاني.', true);
        });
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".pcrb"), function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("data-vram") != null) SEL.v = +b.getAttribute("data-vram");
        else SEL.r = +b.getAttribute("data-ram");
        save(); syncButtons(); renderResult();
      });
    });
  }

  function mount(el) {
    if (!el) return;
    el.innerHTML = shell();
    bind(); syncButtons(); renderResult();
    if (ready()) { picks(true); count(); return; }
    picks(false);
    note("بنجهّز قاعدة القطع والألعاب…");
    load().then(function () {
      clearNote(); picks(true); count(); syncButtons(); renderResult();
    }).catch(function () {
      picks(true);
      note('<b>مش قادر أحمّل البيانات.</b> اتأكد من النت واضغط الخانة تاني.', true);
    });
  }

  function setSel(o) {
    if (!o) return;
    ["g", "c", "r", "v", "gi"].forEach(function (k) {
      if (o[k] != null && o[k] !== "" && !isNaN(+o[k])) SEL[k] = +o[k];
    });
    save(); syncButtons(); renderResult();
  }
  function warm() { try { load(); } catch (e) { } }
  window.GMPC = { mount: mount, set: setSel, warm: warm, ver: VER, _d: D, _s: SEL };
})();
