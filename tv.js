/* =========================================================
   قنوات جيمرز مصر — شاشة #/tv
   بث رسمي مفتوح بس: لينك HLS الرسمي بتاع القناة نفسها (اللي موقعها بيستخدمه).
   مفيش IPTV ولا ستريمات مش رسمية ولا قنوات مشفّرة.
   كل لينك هنا اتأكد إنه بيرجع 200 و#EXTM3U، واتشغّل فعليًا في كروم بـhls.js.
   ========================================================= */
(function () {
  "use strict";

  var CH = [
    /* ---------- أغاني ---------- */
    { id: "rotana-clip", cat: "music", name: "روتانا كليب", sub: "أغاني · كليبات عربية",
      hls: "https://r.eu.cdn-redge.media/livehls/oeu/mt/live/rotana_clip/live.livx/playlist.m3u8", site: "https://rotana.net/" },
    { id: "rotana-music", cat: "music", name: "روتانا موسيقى", sub: "أغاني · موسيقى عربية",
      hls: "https://r.eu.cdn-redge.media/livehls/oeu/mt/live/rotana_music/live.livx/playlist.m3u8", site: "https://rotana.net/" },
    { id: "rotana-classic", cat: "music", name: "روتانا كلاسيك", sub: "أغاني · كلاسيكيات",
      hls: "https://r.eu.cdn-redge.media/livehls/oeu/mt/live/rotana_classic/live.livx/playlist.m3u8", site: "https://rotana.net/" },
    { id: "melody", cat: "music", name: "ميلودي", sub: "أغاني · ميلودي",
      hls: "https://r.eu.cdn-redge.media/livehls/oeu/mt/live/melody/live.livx/playlist.m3u8", site: "https://www.melody.tv/" },
    { id: "tv9090", cat: "music", name: "راديو ٩٠٩٠ تي في", sub: "أغاني · مصر",
      hls: "https://9090video.mobtada.com/hls/stream.m3u8", site: "https://9090.com/" },

    /* ---------- رياضة ---------- */
    { id: "bahrain1", cat: "sport", name: "البحرين الرياضية", sub: "رياضة · البحرين",
      hls: "https://5c7b683162943.streamlock.net/live/ngrp:sportsone_all/playlist.m3u8", site: "https://www.bahraintv.bs/" },
    { id: "bahrain2", cat: "sport", name: "البحرين الرياضية ٢", sub: "رياضة · البحرين",
      hls: "https://5c7b683162943.streamlock.net/live/ngrp:bahrainsportstwo_all/playlist.m3u8", site: "https://www.bahraintv.bs/" },
    { id: "jordan-sport", cat: "sport", name: "الأردن الرياضية", sub: "رياضة · الأردن",
      hls: "https://jrtv-live.ercdn.net/jordansporthd/jordansporthd.m3u8", site: "https://jrtv.jo/" },
    { id: "ktv-sport", cat: "sport", name: "الكويت الرياضية", sub: "رياضة · الكويت",
      hls: "https://kwtspta.cdn.mangomolo.com/sp/smil:sp.stream.smil/chunklist_b3500000_t64MTA4MHA=.m3u8", site: "https://www.ktv.gov.kw/" },
    { id: "ktv-sport-plus", cat: "sport", name: "الكويت الرياضية بلس", sub: "رياضة · الكويت",
      hls: "https://kwtsplta.cdn.mangomolo.com/spl/smil:spl.stream.smil/chunklist_b3500000_t64NzIwcA==.m3u8", site: "https://www.ktv.gov.kw/" },
    { id: "oman-sport", cat: "sport", name: "عُمان الرياضية", sub: "رياضة · عُمان",
      hls: "https://partneta.cdn.mgmlcdn.com/omsport/smil:omsport.stream.smil/chunklist.m3u8", site: "https://www.oman-tv.gov.om/" },

    /* ---------- قرآن ---------- */
    { id: "saudi-quran", cat: "quran", name: "قناة القرآن الكريم", sub: "قرآن · السعودية",
      hls: "https://cdn-globecast.akamaized.net/live/eds/saudi_quran/hls_roku/index.m3u8", site: "https://www.sba.sa/" },
    { id: "saudi-sunnah", cat: "quran", name: "السنة النبوية", sub: "قرآن وحديث · السعودية",
      hls: "https://cdn-globecast.akamaized.net/live/eds/saudi_sunnah/hls_roku/index.m3u8", site: "https://www.sba.sa/" },
    { id: "qatar-quran", cat: "quran", name: "قطر للقرآن الكريم", sub: "قرآن · قطر",
      hls: "https://qatartv.akamaized.net/hls/live/20000612/qtvquran/master.m3u8", site: "https://www.qtv.qa/" },

    /* ---------- منوعات ---------- */
    { id: "qatar-tv", cat: "general", name: "قطر تي في", sub: "منوعات · قطر",
      hls: "https://qatartv.akamaized.net/hls/live/20000609/qtv1/master.m3u8", site: "https://www.qtv.qa/" },
    { id: "sharjah", cat: "general", name: "الشارقة", sub: "منوعات · الإمارات",
      hls: "https://live.kwikmotion.com/smc1live/smc1tv.smil/playlist.m3u8", site: "https://www.sharjahtv.ae/" },
    { id: "saudiya", cat: "general", name: "السعودية", sub: "منوعات · السعودية",
      hls: "https://cdn-globecast.akamaized.net/live/eds/saudi_tv/hls_roku/index.m3u8", site: "https://www.sba.sa/" },

    /* ---------- أخبار ---------- */
    { id: "jazeera", cat: "news", name: "الجزيرة", sub: "أخبار · بث رسمي مباشر",
      hls: "https://live-hls-web-aja.getaj.net/AJA/index.m3u8", site: "https://www.aljazeera.net/live" },
    { id: "jazeera-mub", cat: "news", name: "الجزيرة مباشر", sub: "أخبار · بث رسمي مباشر",
      hls: "https://live-hls-web-ajm.getaj.net/AJM/index.m3u8", site: "https://www.aljazeera.net/mubasher" },
    { id: "arabiya", cat: "news", name: "العربية", sub: "أخبار · بث رسمي مباشر",
      hls: "https://av.alarabiya.net/alarabiapublish/alarabiya.smil/playlist.m3u8", site: "https://www.alarabiya.net/live" },
    { id: "skynews", cat: "news", name: "سكاي نيوز عربية", sub: "أخبار · بث رسمي مباشر",
      hls: "https://stream.skynewsarabia.com/hls/sna.m3u8", site: "https://www.skynewsarabia.com/live" },
    { id: "dw", cat: "news", name: "DW عربية", sub: "أخبار · بث رسمي مباشر",
      hls: "https://dwamdstream103.akamaized.net/hls/live/2015526/dwstream103/index.m3u8", site: "https://www.dw.com/ar/live-tv/channel-arabic" }
  ];

  var CATS = [["all", "الكل"], ["music", "أغاني"], ["sport", "رياضة"], ["quran", "قرآن"], ["general", "منوعات"], ["news", "أخبار"]];
  var CATNAME = { music: "أغاني", sport: "رياضة", quran: "قرآن", general: "منوعات", news: "أخبار" };

  var filter = "all";
  var cur = null;
  var hls = null;
  var state = "idle";     /* idle | loading | playing | error */
  var errMsg = "";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function byId(id) { for (var i = 0; i < CH.length; i++) if (CH[i].id === id) return CH[i]; return null; }
  function tvIcon() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="2.8" y="6.6" width="18.4" height="12.4" rx="2.6"/><path d="M8.4 6.6 12 3.2l3.6 3.4"/><path d="M10.2 11.4v3.4l3.2-1.7Z"/></svg>';
  }
  function playIcon() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.4v13.2L18.6 12Z"/></svg>'; }
  function stopIcon() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>'; }
  function busyIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 3.6a8.4 8.4 0 1 0 8.4 8.4"/></svg>'; }

  function cardHTML(c) {
    var on = cur && cur.id === c.id;
    var busy = on && state === "loading";
    var playing = on && state === "playing";
    var cls = "rplay" + (playing ? " on" : busy ? " busy" : "");
    var ico = busy ? busyIcon() : playing ? stopIcon() : playIcon();
    return '<article class="rstation tvch' + (on ? " on" : "") + '" data-cat="' + c.cat + '">' +
      '<span class="rico">' + tvIcon() + '</span>' +
      '<span class="rmeta"><b>' + esc(c.name) + '</b><small>' + esc(c.sub) + '</small></span>' +
      '<button type="button" class="' + cls + '" data-tvplay="' + c.id + '" aria-label="' + esc((playing ? "إيقاف " : "تشغيل ") + c.name) + '">' + ico + '</button>' +
      '</article>' + (on && state === "error" ? '<span class="rerr">' + esc(errMsg) + '</span>' : "");
  }

  function groupHTML(cat) {
    var list = CH.filter(function (c) { return c.cat === cat; });
    if (!list.length) return "";
    if (filter !== "all" && filter !== cat) return "";
    return '<div class="rgroup"><b><span>' + String(list.length) + '</span>' + CATNAME[cat] + '</b>' +
      '<div class="rlist">' + list.map(cardHTML).join("") + '</div></div>';
  }
  function listHTML() { return groupHTML("music") + groupHTML("sport") + groupHTML("quran") + groupHTML("general") + groupHTML("news"); }

  function playerHTML() {
    if (!cur) return "";
    var live = state === "playing" ? '<em class="tvlive">مباشر</em>' : (state === "loading" ? '<em class="tvlive wait">بيفتح…</em>' : '');
    return '<div class="tvnow">' +
      '<div class="tvt"><b>' + esc(cur.name) + '</b><small>بث رسمي مباشر' + (state === "error" ? " · مش شغال دلوقتي" : "") + '</small></div>' +
      live +
      '<a class="tvl" href="' + esc(cur.site) + '" target="_blank" rel="noopener">موقع القناة ↗</a>' +
      '<button type="button" class="rstop" id="tvStop">' + stopIcon() + 'إيقاف</button>' +
      '</div>' +
      '<div class="tvframe"><video id="tvVideo" playsinline webkit-playsinline controls preload="none"></video></div>';
  }

  function html() {
    var foot = (window.GM && window.GM.foot) ? window.GM.foot() : "";
    return '<section class="b tvSec" id="tvRoot">' +
      '<header class="sech"><span class="num">▣</span><h2>قنوات</h2><span class="line"></span></header>' +
      '<p class="rsub">قنوات ببث رسمي مفتوح — أغاني، رياضة، قرآن، ومنوعات. نفس البث اللي القناة بتستخدمه على موقعها، من غير تسجيل دخول ولا اشتراك.</p>' +
      '<div id="tvBox">' + playerHTML() + '</div>' +
      '<div class="chips rchips" data-xscroll id="tvChips">' +
      CATS.filter(function (c) { return c[0] === "all" || CH.some(function (x) { return x.cat === c[0]; }); }).map(function (c) {
        return '<button type="button" data-tvfilter="' + c[0] + '" class="' + (filter === c[0] ? "on" : "") + '">' + c[1] + '</button>';
      }).join("") + '</div>' +
      '<div id="tvBody">' + listHTML() + '</div>' +
      '<div class="rnote">القنوات دي بث رسمي مفتوح من القناة نفسها، ومفيش أي ستريم مش رسمي أو مشفّر. لو قناة مش بتفتح عندك، دوس «موقع القناة» وهتلاقي البث المباشر عندهم.</div>' +
      '</section>' + foot;
  }

  function paint() {
    var body = document.getElementById("tvBody");
    if (body) body.innerHTML = listHTML();
    var box = document.getElementById("tvBox");
    var hadVideo = document.getElementById("tvVideo");
    var box2 = box;
    if (box2 && !hadVideo) box2.innerHTML = playerHTML();
    else if (box2) {
      // حدّث الشريط بس من غير ما نلمس الفيديو
      var bar = box2.querySelector(".tvnow");
      if (!cur) box2.innerHTML = "";
      else if (bar) {
        var tmp = document.createElement("div");
        tmp.innerHTML = playerHTML();
        var newBar = tmp.querySelector(".tvnow");
        if (newBar) bar.parentNode.replaceChild(newBar, bar);
      }
    }
    var chips = document.getElementById("tvChips");
    if (chips) {
      Array.prototype.forEach.call(chips.querySelectorAll("[data-tvfilter]"), function (b) {
        b.classList.toggle("on", b.getAttribute("data-tvfilter") === filter);
      });
    }
  }

  function destroy() {
    if (hls) { try { hls.destroy(); } catch (e) { } hls = null; }
    var v = document.getElementById("tvVideo");
    if (v) { try { v.pause(); v.removeAttribute("src"); v.load(); } catch (e) { } }
  }

  function fail(msg) {
    state = "error"; errMsg = msg;
    destroy();
    paint();
  }

  function play(c) {
    destroy();
    cur = c; state = "loading"; errMsg = "";
    var box = document.getElementById("tvBox");
    if (box) box.innerHTML = playerHTML();
    paint();
    var v = document.getElementById("tvVideo");
    if (!v) return;

    v.addEventListener("playing", function () {
      if (!cur || cur.id !== c.id) return;
      state = "playing";
      paint();
    });
    v.addEventListener("error", function () {
      if (!cur || cur.id !== c.id) return;
      if (state !== "error") fail("البث مش شغال دلوقتي — جرّب قناة تانية أو افتح موقع القناة.");
    });

    var native = v.canPlayType("application/vnd.apple.mpegurl");
    if (window.Hls && window.Hls.isSupported()) {
      hls = new window.Hls({ lowLatencyMode: false, maxBufferLength: 20 });
      hls.on(window.Hls.Events.ERROR, function (evt, data) {
        if (!data || !data.fatal) return;
        fail("البث مش شغال دلوقتي — جرّب قناة تانية أو افتح موقع القناة.");
      });
      hls.loadSource(c.hls);
      hls.attachMedia(v);
      hls.on(window.Hls.Events.MANIFEST_PARSED, function () {
        var p2 = v.play();
        if (p2 && p2.catch) p2.catch(function () { });
      });
    } else if (native) {
      v.src = c.hls;
      var p = v.play();
      if (p && p.catch) p.catch(function () { });
    } else {
      fail("المتصفح ده مش بيدعم تشغيل البث المباشر — افتح موقع القناة.");
    }
  }

  function stop() {
    destroy();
    cur = null; state = "idle"; errMsg = "";
    var box = document.getElementById("tvBox");
    if (box) box.innerHTML = "";
    paint();
  }

  function mount() {
    var root = document.getElementById("tvRoot");
    if (!root) return;
    if (!root.getAttribute("data-bound")) {
      root.setAttribute("data-bound", "1");
      root.addEventListener("click", function (ev) {
        var t = ev.target;
        var b = t.closest ? t.closest("[data-tvplay]") : null;
        if (b) {
          ev.preventDefault();
          var c = byId(b.getAttribute("data-tvplay"));
          if (!c) return;
          if (cur && cur.id === c.id && (state === "playing" || state === "loading")) { stop(); return; }
          play(c);
          return;
        }
        if (t.closest && t.closest("#tvStop")) { ev.preventDefault(); stop(); return; }
        var chip = t.closest ? t.closest("[data-tvfilter]") : null;
        if (chip) { ev.preventDefault(); filter = chip.getAttribute("data-tvfilter"); paint(); }
      });
    }
    paint();
  }

  function leave() { if (cur) stop(); }

  window.GMTV = { html: html, mount: mount, leave: leave };
})();
