/* =========================================================
   راديو جيمرز مصر — شاشة #/radio
   محطات بث مباشر عامة (قرآن / رياضة / موسيقى) + مشغل واحد بس في نفس الوقت.
   كل لينكات البث اتفحصت: HTTP 200، ومحتواها صوت (mp3/aac)، وبتعزف فعلاً.
   ========================================================= */
(function () {
  "use strict";

  var STATIONS = [
    /* ---------- قرآن ---------- */
    {
      id: "quran-cairo", cat: "quran",
      name: "إذاعة القرآن الكريم من القاهرة",
      sub: "قرآن · بث مباشر من القاهرة",
      url: "https://stream.radiojar.com/8s5u5tpdtwzuv"
    },
    {
      id: "quran-hussary", cat: "quran",
      name: "إذاعة الشيخ محمود خليل الحصري",
      sub: "تلاوات · مرتّل",
      url: "https://backup.qurango.net/radio/mahmoud_khalil_alhussary"
    },
    {
      id: "quran-mustafa", cat: "quran",
      name: "إذاعة الشيخ مصطفى إسماعيل",
      sub: "تلاوات · مجوّد",
      url: "https://backup.qurango.net/radio/mustafa_ismail"
    },

    /* ---------- رياضة ---------- */
    {
      id: "sport-onsport", cat: "sport",
      name: "ON Sport FM",
      sub: "رياضة · مصر · ٩٣.٧",
      url: "https://carina.streamerr.co/stream/OnSportFM"
    },
    {
      id: "sport-mars", cat: "sport",
      name: "راديو مارس",
      sub: "رياضة وموسيقى · المغرب",
      url: "https://radiomars.ice.infomaniak.ch/radiomars-128.mp3"
    },

    /* ---------- موسيقى ---------- */
    {
      id: "music-nile", cat: "music",
      name: "نايل إف إم",
      sub: "أغاني · مصر · ١٠٤.٢",
      url: "https://audio.nrpstream.com/listen/nile_fm/radio.mp3"
    },
    {
      id: "music-mega", cat: "music",
      name: "ميجا إف إم",
      sub: "أغاني · مصر · ٩٢.٧",
      url: "https://megafm927.radioca.st/stream"
    },
    {
      id: "music-hits", cat: "music",
      name: "راديو هيتس",
      sub: "أغاني · مصر · ٨٨.٢",
      url: "https://radiohits882.radioca.st/;"
    },
    {
      id: "music-9090", cat: "music",
      name: "راديو ٩٠٩٠",
      sub: "أغاني · مصر · ٩٠.٩",
      url: "https://9090streaming.mobtada.com/9090FMEGYPT"
    },
    {
      id: "music-mix", cat: "music",
      name: "ميكس إف إم",
      sub: "أغاني · مصر · ٨٧.٨",
      url: "https://streaming.peamux.com/listen/mixfmegypt/live"
    }
  ];

  var CATS = [["all", "الكل"], ["quran", "قرآن"], ["sport", "رياضة"], ["music", "موسيقى"]];
  var CATNAME = { quran: "قرآن", sport: "رياضة", music: "موسيقى" };

  var audio = null;      /* مشغل واحد بس للصفحة كلها */
  var cur = null;        /* المحطة الشغالة دلوقتي */
  var state = "idle";    /* idle | loading | playing | error */
  var errMsg = "";
  var filter = "all";
  var tick = 0;          /* مؤقت مدة الاستماع */
  var tickInt = 0;
  var guard = 0;         /* لو البث ما بدأش في ١٥ ثانية */

  var ARD = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  function ar(n) { return String(n).replace(/\d/g, function (d) { return ARD[+d]; }); }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function byId(id) {
    for (var i = 0; i < STATIONS.length; i++) if (STATIONS[i].id === id) return STATIONS[i];
    return null;
  }

  /* ---------- أيقونات ---------- */
  function catIcon(cat) {
    if (cat === "quran") {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M4 5.4c2.6-1 5.3-1 8 .7 2.7-1.7 5.4-1.7 8-.7v12c-2.6-1-5.3-1-8 .7-2.7-1.7-5.4-1.7-8-.7Z"/>' +
        '<path d="M12 6.1v12"/></svg>';
    }
    if (cat === "sport") {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="8.2"/>' +
        '<path d="M12 8.1l3.4 2.4-1.3 3.9H9.9L8.6 10.5Z"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M9.5 17.4V6.2l8-1.9v11.2"/><circle cx="6.9" cy="17.9" r="2.6"/><circle cx="14.9" cy="15.8" r="2.6"/></svg>';
  }
  function playIcon() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.4v13.2L18.6 12Z"/></svg>';
  }
  function stopIcon() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>';
  }
  function busyIcon() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 3.6a8.4 8.4 0 1 0 8.4 8.4"/></svg>';
  }

  /* ---------- الرسم ---------- */
  function cardHTML(st) {
    var on = cur && cur.id === st.id;
    var busy = on && state === "loading";
    var playing = on && state === "playing";
    var cls = "rplay" + (playing ? " on" : busy ? " busy" : "");
    var ico = busy ? busyIcon() : playing ? stopIcon() : playIcon();
    var label = playing ? "إيقاف " + st.name : busy ? "بيفتح " + st.name : "تشغيل " + st.name;
    var html = '<article class="rstation' + (on ? " on" : "") + '" data-cat="' + st.cat + '">' +
      '<span class="rico">' + catIcon(st.cat) + '</span>' +
      '<span class="rmeta"><b>' + esc(st.name) + '</b><small>' + esc(st.sub) + '</small></span>' +
      '<button type="button" class="' + cls + '" data-rplay="' + st.id + '" aria-pressed="' + (playing ? "true" : "false") + '" aria-label="' + esc(label) + '">' + ico + '</button>' +
      '</article>';
    if (on && state === "error") html += '<span class="rerr">' + esc(errMsg) + '</span>';
    return html;
  }

  function groupHTML(cat) {
    var list = STATIONS.filter(function (s) { return s.cat === cat; });
    if (!list.length) return "";
    if (filter !== "all" && filter !== cat) return "";
    return '<div class="rgroup"><b><span>' + ar(list.length) + '</span>' + CATNAME[cat] + '</b>' +
      '<div class="rlist">' + list.map(cardHTML).join("") + '</div></div>';
  }

  function listHTML() {
    return groupHTML("quran") + groupHTML("sport") + groupHTML("music");
  }

  function nowHTML() {
    if (!cur || state === "idle") return "";
    var label = state === "playing" ? "شغال الآن" : state === "loading" ? "بيفتح البث…" : "وقف";
    var t = state === "playing" ? '<b>' + ar(pad(Math.floor(tick / 60)) + ":" + pad(tick % 60)) + '</b>' : "";
    return '<span class="req" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
      '<span class="rnowt"><b>' + esc(cur.name) + '</b><small>' + label + (t ? " · " + t : "") + '</small></span>' +
      '<button type="button" class="rstop" id="rStop">' + stopIcon() + 'إيقاف</button>';
  }

  function html() {
    var foot = (window.GM && window.GM.foot) ? window.GM.foot() : "";
    return '<section class="b radioSec" id="radioRoot">' +
      '<header class="sech"><span class="num">◎</span><h2>راديو</h2><span class="line"></span></header>' +
      '<p class="rsub">إذاعات بث مباشر شغالة ٢٤ ساعة — قرآن، رياضة، وأغاني. دوس تشغيل على أي محطة، ومحطة واحدة بس بتشتغل في نفس الوقت.</p>' +
      '<div class="chips rchips" data-xscroll id="rChips">' +
      CATS.map(function (c) {
        return '<button type="button" data-rfilter="' + c[0] + '" class="' + (filter === c[0] ? "on" : "") + '" aria-pressed="' + (filter === c[0] ? "true" : "false") + '">' + c[1] + '</button>';
      }).join("") + '</div>' +
      '<div class="rnow' + (state === "playing" ? " on" : "") + '" id="rNow" role="status" aria-live="polite"' + (cur ? "" : " hidden") + '>' + nowHTML() + '</div>' +
      '<div id="rBody">' + listHTML() + '</div>' +
      '<div class="rnote">كل المحطات هنا بث عام مفتوح من أصحابها على الإنترنت، من غير تسجيل دخول. لو محطة مش راضية تشتغل، هيظهرلك تنبيه على كارت المحطة — جرّب محطة تانية.</div>' +
      '</section>' + foot;
  }

  /* ---------- تحديث الشاشة ---------- */
  function paint() {
    var body = document.getElementById("rBody");
    if (body) body.innerHTML = listHTML();
    var now = document.getElementById("rNow");
    if (now) {
      if (!cur) { now.hidden = true; now.innerHTML = ""; now.className = "rnow"; }
      else {
        now.hidden = false;
        now.className = "rnow" + (state === "playing" ? " on" : "");
        now.innerHTML = nowHTML();
      }
    }
    var chips = document.getElementById("rChips");
    if (chips) {
      Array.prototype.forEach.call(chips.querySelectorAll("[data-rfilter]"), function (b) {
        var on = b.getAttribute("data-rfilter") === filter;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }
  }
  function paintTimer() {
    var now = document.getElementById("rNow");
    if (!now || !cur || state !== "playing") return;
    var sm = now.querySelector(".rnowt small");
    if (sm) sm.innerHTML = "شغال الآن · <b>" + ar(pad(Math.floor(tick / 60)) + ":" + pad(tick % 60)) + "</b>";
  }
  function toast(m) { if (window.GM && window.GM.toast) { try { window.GM.toast(m); } catch (e) { } } }

  /* ---------- التشغيل ---------- */
  function clearTimers() {
    if (tickInt) { clearInterval(tickInt); tickInt = 0; }
    if (guard) { clearTimeout(guard); guard = 0; }
  }

  function stop(silent) {
    clearTimers();
    if (audio) {
      try { audio.pause(); } catch (e) { }
      try { audio.removeAttribute("src"); audio.load(); } catch (e) { }
    }
    var had = !!cur;
    cur = null; state = "idle"; errMsg = ""; tick = 0;
    paint();
    if (had && !silent) toast("اتوقف البث");
  }

  function fail(msg) {
    clearTimers();
    state = "error"; errMsg = msg;
    if (audio) { try { audio.pause(); } catch (e) { } }
    paint();
    toast("المحطة دي مش راضية تشتغل");
  }

  function startTicker() {
    if (tickInt) clearInterval(tickInt);
    tick = 0;
    tickInt = setInterval(function () { tick++; paintTimer(); }, 1000);
  }

  function play(st) {
    /* نفس المحطة شغالة؟ يبقى الزرار ده إيقاف */
    if (cur && cur.id === st.id && (state === "playing" || state === "loading")) { stop(); return; }

    clearTimers();
    if (!audio) {
      audio = new Audio();
      audio.preload = "auto";
      audio.setAttribute("playsinline", "");
      audio.addEventListener("playing", function () {
        if (!cur) return;
        clearTimers();
        state = "playing"; errMsg = "";
        startTicker();
        paint();
      });
      audio.addEventListener("error", function () {
        if (!cur) return;
        fail("تعذّر تشغيل البث — المحطة ممكن تكون وقفت دلوقتي. جرّب محطة تانية.");
      });
      audio.addEventListener("stalled", function () { /* الشبكة بطيئة: منعملش حاجة، المستخدم شايف إنه بيفتح */ });
    }

    cur = st; state = "loading"; errMsg = ""; tick = 0;
    paint();

    try {
      audio.pause();
      audio.src = st.url;
      audio.load();
      var p = audio.play();
      if (p && p.catch) {
        p.catch(function (e) {
          if (!cur) return;
          if (e && e.name === "NotAllowedError") fail("المتصفح منع التشغيل التلقائي — دوس زرار التشغيل تاني.");
          else fail("تعذّر تشغيل البث — جرّب محطة تانية.");
        });
      }
    } catch (e) {
      fail("تعذّر تشغيل البث — جرّب محطة تانية.");
      return;
    }

    /* لو البث ما اشتغلش في ١٥ ثانية، ما نسيبهاش معلّقة */
    guard = setTimeout(function () {
      if (cur && cur.id === st.id && state === "loading") {
        fail("البث مش بيرد — المحطة ممكن تكون وقفت. جرّب محطة تانية.");
      }
    }, 15000);
  }

  /* ---------- الأحداث ---------- */
  function mount() {
    var root = document.getElementById("radioRoot");
    if (!root) return;
    if (!root.getAttribute("data-bound")) {
      root.setAttribute("data-bound", "1");
      root.addEventListener("click", function (ev) {
        var t = ev.target;
        var playBtn = t.closest ? t.closest("[data-rplay]") : null;
        if (playBtn) {
          ev.preventDefault();
          var st = byId(playBtn.getAttribute("data-rplay"));
          if (st) play(st);
          return;
        }
        if (t.closest && t.closest("#rStop")) { ev.preventDefault(); stop(); return; }
        var chip = t.closest ? t.closest("[data-rfilter]") : null;
        if (chip) {
          ev.preventDefault();
          filter = chip.getAttribute("data-rfilter");
          paint();
        }
      });
    }
    paint();
  }

  /* الخروج من الشاشة: نقفل الصوت عشان ما يفضلش شغال في الخلفية من غير زرار إيقاف */
  function leave() {
    if (cur) stop(true);
  }

  window.GMRADIO = { html: html, mount: mount, leave: leave, stop: function () { stop(); } };
})();
