/* =========================================================
   صفحة تشخيص مخفية: #/tvtest
   بتجرّب مرشحين القنوات (خصوصًا الرياضية) على جهاز الزائر نفسه بـhls.js،
   وتقول بالظبط: شغال ولا لأ، وكود/سبب الخطأ. عشان نعرف إيه المحجوب جغرافيًا
   وإيه الشغال من مصر، بدل ما نخمّن.
   ========================================================= */
(function () {
  "use strict";

  var CAND = [
    { id: "alkass1", name: "الكأس ١", url: "https://liveeu-gcp.alkassdigital.net/alkass1-p/main.m3u8" },
    { id: "alkass2", name: "الكأس ٢", url: "https://liveeu-gcp.alkassdigital.net/alkass2-p/main.m3u8" },
    { id: "alkass3", name: "الكأس ٣", url: "https://liveeu-gcp.alkassdigital.net/alkass3-p/main.m3u8" },
    { id: "alkass4", name: "الكأس ٤", url: "https://liveeu-gcp.alkassdigital.net/alkass4-p/main.m3u8" },
    { id: "alkass5", name: "الكأس ٥", url: "https://liveeu-gcp.alkassdigital.net/alkass5-p/main.m3u8" },
    { id: "alkass6", name: "الكأس ٦", url: "https://liveeu-gcp.alkassdigital.net/alkass6-p/main.m3u8" },
    { id: "alkass7", name: "الكأس ٧", url: "https://liveeu-gcp.alkassdigital.net/alkass7-p/main.m3u8" },
    { id: "shoof", name: "الكأس شوف", url: "https://liveeu-gcp.alkassdigital.net/shooflive/main.m3u8" },
    { id: "shoof2", name: "الكأس شوف ٢", url: "https://liveeu-gcp.alkassdigital.net/shooflive2/main.m3u8" },
    { id: "sharjah-sport", name: "الشارقة الرياضية", url: "https://svs.itworkscdn.net/smc4sportslive/smc4tv.smil/playlist.m3u8" },
    { id: "iraqia-sport", name: "العراقية الرياضية", url: "https://imn-live.esite-lab.com/hls/iraqia-sports-1.m3u8" }
  ];

  var rows = [];
  var running = false;
  var done = 0;
  var BATCH = 3;
  var PER = 11000;

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function html() {
    var foot = (window.GM && window.GM.foot) ? window.GM.foot() : "";
    return '<section class="b rtSec" id="tvtestRoot">' +
      '<header class="sech"><span class="num">⚙</span><h2>فحص القنوات</h2><span class="line"></span></header>' +
      '<p class="rsub">الصفحة دي بتجرّب القنوات المرشحة على جهازك إنت، وتقول إيه الشغال من مكانك بالظبط. دوس «ابدأ الفحص» واستنى دقيقة.</p>' +
      '<div class="rtinfo" id="tvtInfo"></div>' +
      '<button type="button" class="btn rtgo" id="tvtGo">ابدأ الفحص</button>' +
      '<div class="rtbar"><i id="tvtProg" style="width:0%"></i></div>' +
      '<div class="rtrows" id="tvtRows"></div>' +
      '<textarea id="tvtOut" class="rtout" readonly placeholder="النتايج هتظهر هنا، ودوس نسخ وابعتها."></textarea>' +
      '<button type="button" class="btn rtcopy" id="tvtCopy">نسخ النتايج</button>' +
      '<div class="rnote">لو قناة طلعت BLOCKED أو TIMEOUT يبقى مش شغالة من شبكتك (غالبًا حجب جغرافي). لو طلعت شغالة، قولنا ونضيفها في قسم رياضة.</div>' +
      '</section>' + foot;
  }

  function statusText(r) {
    if (!r.res) return "…";
    if (r.res.ok) return "شغالة (" + r.res.ct + "ث)";
    if (r.res.timeout) return "مهلة ١١ ثانية من غير صورة";
    return "مش شغالة — " + (r.res.err || "خطأ");
  }

  function renderInfo() {
    var el = document.getElementById("tvtInfo");
    if (!el) return;
    el.innerHTML = '<div><b>المتصفح:</b> ' + esc(navigator.userAgent) + '</div>' +
      '<div><b>الصفحة:</b> ' + esc(location.origin + location.pathname) + '</div>' +
      '<div><b>اتصال آمن (https):</b> ' + (window.isSecureContext ? "أيوه" : "لأ") + '</div>' +
      '<div><b>عدد المرشحين:</b> ' + CAND.length + '</div>';
  }

  function renderRows() {
    var box = document.getElementById("tvtRows");
    if (!box) return;
    box.innerHTML = rows.map(function (r) {
      var cls = r.res ? (r.res.ok ? "ok" : "bad") : "";
      return '<div class="rtrow ' + cls + '"><b>' + esc(r.name) + '</b>' +
        '<small>' + esc(r.url) + '</small><span>' + esc(statusText(r)) + '</span></div>';
    }).join("");
    var prog = document.getElementById("tvtProg");
    if (prog) prog.style.width = (rows.length ? Math.round(done * 100 / rows.length) : 0) + "%";
    var out = document.getElementById("tvtOut");
    if (out) {
      out.value = "GamersMasr tv test — " + new Date().toISOString() + "\n" +
        "UA: " + navigator.userAgent + "\norigin: " + location.origin + " secure:" + (window.isSecureContext ? "yes" : "no") + "\n" +
        rows.filter(function (r) { return r.res; }).map(function (r) {
          return r.name + " | " + r.url + " | " + (r.res.ok ? "OK " + r.res.ct + "s" : (r.res.timeout ? "TIMEOUT" : "ERR " + r.res.err)) + " | " + r.res.ms + "ms";
        }).join("\n");
    }
  }

  function probe(url) {
    return new Promise(function (resolve) {
      var t0 = Date.now();
      var v = document.createElement("video");
      v.muted = true; v.setAttribute("playsinline", "");
      v.style.cssText = "position:fixed;left:-9999px;top:0;width:160px;height:90px";
      document.body.appendChild(v);
      var h = null, doneFlag = false;
      function fin(o) {
        if (doneFlag) return;
        doneFlag = true;
        try { if (h) h.destroy(); } catch (e) { }
        try { v.pause(); v.removeAttribute("src"); v.remove(); } catch (e) { }
        o.ms = Date.now() - t0;
        resolve(o);
      }
      v.addEventListener("playing", function () {
        setTimeout(function () { fin({ ok: v.currentTime > 0.3, ct: +v.currentTime.toFixed(1) }); }, 600);
      });
      setTimeout(function () { fin({ ok: v.currentTime > 0.3, ct: +v.currentTime.toFixed(1), timeout: 1 }); }, PER);
      /* hls.js الأول: كروم بيرجّع "maybe" لـHLS ومع ذلك مش بيشغّله */
      if (!(window.Hls && window.Hls.isSupported())) {
        if (v.canPlayType("application/vnd.apple.mpegurl")) {
          v.src = url;
          var p = v.play(); if (p && p.catch) p.catch(function () { });
          v.addEventListener("error", function () { fin({ ok: false, err: "native-error" }); });
          return;
        }
        fin({ ok: false, err: "no-hls-support" });
        return;
      }
      h = new window.Hls({ maxBufferLength: 15 });
      h.on(window.Hls.Events.ERROR, function (evt, d) {
        if (d && d.fatal) fin({ ok: false, err: (d.type || "") + "/" + (d.details || "") });
      });
      h.loadSource(url);
      h.attachMedia(v);
      h.on(window.Hls.Events.MANIFEST_PARSED, function () { var p2 = v.play(); if (p2 && p2.catch) p2.catch(function () { }); });
    });
  }

  function run() {
    if (running) return;
    running = true; done = 0;
    rows = CAND.map(function (c) { return { name: c.name, url: c.url, res: null }; });
    renderRows();
    var i = 0;
    function next() {
      if (i >= rows.length) { running = false; return; }
      var batch = rows.slice(i, i + BATCH);
      i += BATCH;
      Promise.all(batch.map(function (r) {
        return probe(r.url).then(function (res) { r.res = res; done++; });
      })).then(function () { renderRows(); next(); });
    }
    next();
  }

  function mount() {
    var root = document.getElementById("tvtestRoot");
    if (!root) return;
    renderInfo();
    renderRows();
    if (!root.getAttribute("data-bound")) {
      root.setAttribute("data-bound", "1");
      root.addEventListener("click", function (ev) {
        var t = ev.target;
        if (t.closest && t.closest("#tvtGo")) { ev.preventDefault(); run(); return; }
        if (t.closest && t.closest("#tvtCopy")) {
          ev.preventDefault();
          var out = document.getElementById("tvtOut");
          if (out) { out.focus(); out.select(); try { document.execCommand("copy"); } catch (e) { } if (window.GM && GM.toast) GM.toast("اتنسخت"); }
        }
      });
    }
  }

  window.GMTVTEST = { html: html, mount: mount, leave: function () { } };
})();
