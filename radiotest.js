/* =========================================================
   صفحة تشخيص مخفية: #/radiotest
   بتجرّب كل سورس لكل محطة على جهاز المستخدم نفسه، وبتقول بالظبط
   إيه اللي حصل: شغّلت كام ثانية، أو كود الخطأ (MEDIA_ERR_*).
   الهدف: نعرف سبب الفشل من الجهاز اللي فيه المشكلة، مش تخمين.
   ========================================================= */
(function () {
  "use strict";

  var running = false;
  var rows = [];
  var done = 0;
  var total = 0;
  var BATCH = 4;
  var PER = 7000;

  var ERRTXT = {
    1: "ABORTED (اتلغى)",
    2: "NETWORK (شبكة/حجب/سيرفر مش بيرد)",
    3: "DECODE (الصوت مش مفهوم)",
    4: "SRC_NOT_SUPPORTED (السورس مرفوض)"
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function stations() {
    try { return (window.GMRADIO && GMRADIO.stations) ? GMRADIO.stations() : []; } catch (e) { return []; }
  }

  function html() {
    var foot = (window.GM && window.GM.foot) ? window.GM.foot() : "";
    var n = stations().length;
    return '<section class="b rtSec" id="rtRoot">' +
      '<header class="sech"><span class="num">⚙</span><h2>فحص الراديو</h2><span class="line"></span></header>' +
      '<p class="rsub">الصفحة دي بتجرّب كل سورس لكل محطة على جهازك إنت، وتقول إيه اللي حصل بالظبط. دوس «ابدأ الفحص» واستنى.</p>' +
      '<div class="rtinfo" id="rtInfo"></div>' +
      '<button type="button" class="btn rtgo" id="rtGo">ابدأ الفحص</button>' +
      '<div class="rtbar"><i id="rtProg" style="width:0%"></i></div>' +
      '<div class="rtrows" id="rtRows"></div>' +
      '<textarea id="rtOut" class="rtout" readonly placeholder="النتايج هتظهر هنا، ودوس نسخ وابعتها."></textarea>' +
      '<button type="button" class="btn rtcopy" id="rtCopy">نسخ النتايج</button>' +
      '<div class="rnote">لو كل المحطات طلعت NETWORK عندك، يعني الشبكة عندك بتحجب استضافات البث. لو طلع SRC_NOT_SUPPORTED على سورس واحد بس، فده سورس واقع والمفروض الميرور يشتغل مكانه.</div>' +
      '</section>' + foot;
  }

  function probe(url) {
    return new Promise(function (resolve) {
      var a = new Audio();
      var doneFlag = false;
      var t0 = Date.now();
      function fin(o) {
        if (doneFlag) return;
        doneFlag = true;
        try { a.pause(); a.removeAttribute("src"); } catch (e) { }
        o.ms = Date.now() - t0;
        resolve(o);
      }
      a.addEventListener("playing", function () {
        setTimeout(function () { fin({ ok: a.currentTime > 0.3, ct: +a.currentTime.toFixed(2) }); }, 500);
      });
      a.addEventListener("error", function () {
        fin({ ok: false, code: a.error ? a.error.code : 0 });
      });
      setTimeout(function () { fin({ ok: a.currentTime > 0.3, ct: +a.currentTime.toFixed(2), timeout: 1 }); }, PER);
      try { a.src = url; var p = a.play(); if (p && p.catch) p.catch(function () { }); }
      catch (e) { fin({ ok: false, code: -1 }); }
    });
  }

  function statusText(r) {
    if (r.ok) return "شغال (" + r.ct + "ث)";
    if (r.timeout) return "مهلة ٧ ثواني من غير صوت";
    if (r.code === -1) return "المتصفح رفض التشغيل";
    return "خطأ " + (r.code || "?") + " — " + (ERRTXT[r.code] || "غير معروف");
  }

  function renderInfo() {
    var el = document.getElementById("rtInfo");
    if (!el) return;
    el.innerHTML = '<div><b>المتصفح:</b> ' + esc(navigator.userAgent) + '</div>' +
      '<div><b>الصفحة:</b> ' + esc(location.origin + location.pathname) + '</div>' +
      '<div><b>اتصال آمن (https):</b> ' + (window.isSecureContext ? "أيوه" : "لأ") + '</div>' +
      '<div><b>عدد المحطات:</b> ' + stations().length + '</div>';
  }

  function renderRows() {
    var box = document.getElementById("rtRows");
    if (!box) return;
    box.innerHTML = rows.map(function (r) {
      return '<div class="rtrow ' + (r.res && r.res.ok ? "ok" : r.res ? "bad" : "") + '">' +
        '<b>' + esc(r.name) + '</b>' +
        '<small>' + esc(r.url) + '</small>' +
        '<span>' + (r.res ? esc(statusText(r.res)) : "…") + '</span></div>';
    }).join("");
    var prog = document.getElementById("rtProg");
    if (prog) prog.style.width = (total ? Math.round(done * 100 / total) : 0) + "%";
    var out = document.getElementById("rtOut");
    if (out) {
      out.value = "GamersMasr radio test — " + new Date().toISOString() + "\n" +
        "UA: " + navigator.userAgent + "\n" +
        "origin: " + location.origin + " secure:" + (window.isSecureContext ? "yes" : "no") + "\n" +
        rows.filter(function (r) { return r.res; }).map(function (r) {
          return r.name + " | " + r.url + " | " + (r.res.ok ? "OK " + r.res.ct + "s" : (r.res.timeout ? "TIMEOUT" : "ERR" + r.res.code)) + " | " + r.res.ms + "ms";
        }).join("\n");
    }
  }

  function run() {
    if (running) return;
    running = true;
    rows = [];
    done = 0;
    var list = [];
    stations().forEach(function (s) {
      (s.srcs || []).forEach(function (u, i) {
        list.push({ name: s.name + (i ? " (ميرور " + (i + 1) + ")" : ""), url: u });
      });
    });
    total = list.length;
    rows = list.map(function (x) { return { name: x.name, url: x.url, res: null }; });
    renderRows();
    var idx = 0;
    function next() {
      if (idx >= rows.length) { running = false; return; }
      var batch = rows.slice(idx, idx + BATCH);
      idx += BATCH;
      Promise.all(batch.map(function (r) { return probe(r.url).then(function (res) { r.res = res; done++; }); }))
        .then(function () { renderRows(); next(); });
    }
    next();
  }

  function mount() {
    var root = document.getElementById("rtRoot");
    if (!root) return;
    renderInfo();
    renderRows();
    if (!root.getAttribute("data-bound")) {
      root.setAttribute("data-bound", "1");
      root.addEventListener("click", function (ev) {
        var t = ev.target;
        if (t.closest && t.closest("#rtGo")) { ev.preventDefault(); run(); return; }
        if (t.closest && t.closest("#rtCopy")) {
          ev.preventDefault();
          var out = document.getElementById("rtOut");
          if (out) { out.focus(); out.select(); try { document.execCommand("copy"); } catch (e) { } if (window.GM && GM.toast) GM.toast("اتنسخت"); }
        }
      });
    }
  }

  window.GMRADIOTEST = { html: html, mount: mount, leave: function () { } };
})();
