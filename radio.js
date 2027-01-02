/* =========================================================
   راديو جيمرز مصر — شاشة #/radio
   قرآن (شيوخ) / رياضة / أغاني / بودكاست رياضي — مشغل واحد بس في نفس الوقت.

   كل محطة ليها أكتر من سورس (mirror). لو السورس الأول فشل أو عدّى ٩ ثواني
   من غير صوت، المشغل بيجرّب السورس اللي بعده لوحده، ومش بيطلّع رسالة خطأ
   غير لما كل السورسز تفشل. الشريط بيقول «مصدر بديل» لو شغال على سورس تاني.

   كل اللينكات اتفحصت: https، وHTTP 200، ونوع المحتوى صوت، واتشغلت فعلاً في
   كروم حقيقي على صفحة https.
   ========================================================= */
(function () {
  "use strict";

  var STATIONS = [
    {"id": "quran-cairo", "cat": "quran", "name": "إذاعة القرآن الكريم من القاهرة", "sub": "بث القاهرة الرسمي", "srcs": ["https://stream.radiojar.com/8s5u5tpdtwzuv", "https://radio.xecod.com/station/quran-cairo"]},
    {"id": "q-abdulbasit-abdulsamad", "cat": "quran", "name": "الشيخ عبدالباسط عبدالصمد", "sub": "مرتّل · تلاوات", "srcs": ["https://backup.qurango.net/radio/abdulbasit_abdulsamad", "https://qurango.net/radio/abdulbasit_abdulsamad"]},
    {"id": "q-abdulbasit-abdulsamad-mojawwad", "cat": "quran", "name": "الشيخ عبدالباسط عبدالصمد", "sub": "مجوّد", "srcs": ["https://backup.qurango.net/radio/abdulbasit_abdulsamad_mojawwad", "https://qurango.net/radio/abdulbasit_abdulsamad_mojawwad"]},
    {"id": "q-mahmoud-khalil-alhussary", "cat": "quran", "name": "الشيخ محمود خليل الحصري", "sub": "مرتّل", "srcs": ["https://backup.qurango.net/radio/mahmoud_khalil_alhussary", "https://qurango.net/radio/mahmoud_khalil_alhussary"]},
    {"id": "q-mahmoud-khalil-alhussary-mojawwad", "cat": "quran", "name": "الشيخ محمود خليل الحصري", "sub": "مجوّد", "srcs": ["https://backup.qurango.net/radio/mahmoud_khalil_alhussary_mojawwad", "https://qurango.net/radio/mahmoud_khalil_alhussary_mojawwad"]},
    {"id": "q-mustafa-ismail", "cat": "quran", "name": "الشيخ مصطفى إسماعيل", "sub": "مجوّد · إذاعة", "srcs": ["https://backup.qurango.net/radio/mustafa_ismail", "https://qurango.net/radio/mustafa_ismail"]},
    {"id": "q-mohammed-siddiq-alminshawi", "cat": "quran", "name": "الشيخ محمد صديق المنشاوي", "sub": "مرتّل", "srcs": ["https://backup.qurango.net/radio/mohammed_siddiq_alminshawi", "https://qurango.net/radio/mohammed_siddiq_alminshawi"]},
    {"id": "q-mohammed-siddiq-alminshawi-mojawwad", "cat": "quran", "name": "الشيخ محمد صديق المنشاوي", "sub": "مجوّد", "srcs": ["https://backup.qurango.net/radio/mohammed_siddiq_alminshawi_mojawwad", "https://qurango.net/radio/mohammed_siddiq_alminshawi_mojawwad"]},
    {"id": "q-abdulrahman-alsudaes", "cat": "quran", "name": "الشيخ عبدالرحمن السديس", "sub": "الحرم المكي", "srcs": ["https://backup.qurango.net/radio/abdulrahman_alsudaes", "https://qurango.net/radio/abdulrahman_alsudaes"]},
    {"id": "q-saud-alshuraim", "cat": "quran", "name": "الشيخ سعود الشريم", "sub": "الحرم المكي", "srcs": ["https://backup.qurango.net/radio/saud_alshuraim", "https://qurango.net/radio/saud_alshuraim"]},
    {"id": "q-maher", "cat": "quran", "name": "الشيخ ماهر المعيقلي", "sub": "الحرم المكي", "srcs": ["https://backup.qurango.net/radio/maher", "https://qurango.net/radio/maher"]},
    {"id": "q-mishary-alafasi", "cat": "quran", "name": "الشيخ مشاري العفاسي", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/mishary_alafasi", "https://qurango.net/radio/mishary_alafasi"]},
    {"id": "q-yasser-aldosari", "cat": "quran", "name": "الشيخ ياسر الدوسري", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/yasser_aldosari", "https://qurango.net/radio/yasser_aldosari"]},
    {"id": "q-saad-alghamdi", "cat": "quran", "name": "الشيخ سعد الغامدي", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/saad_alghamdi"]},
    {"id": "q-ahmad-alajmy", "cat": "quran", "name": "الشيخ أحمد العجمي", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/ahmad_alajmy", "https://qurango.net/radio/ahmad_alajmy"]},
    {"id": "q-ali-alhuthaifi", "cat": "quran", "name": "الشيخ علي الحذيفي", "sub": "الحرم النبوي", "srcs": ["https://backup.qurango.net/radio/ali_alhuthaifi", "https://qurango.net/radio/ali_alhuthaifi"]},
    {"id": "q-shaik-abu-bakr-al-shatri", "cat": "quran", "name": "الشيخ أبو بكر الشاطري", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/shaik_abu_bakr_al_shatri", "https://qurango.net/radio/shaik_abu_bakr_al_shatri"]},
    {"id": "q-idrees-abkr", "cat": "quran", "name": "الشيخ إدريس أبكر", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/idrees_abkr", "https://qurango.net/radio/idrees_abkr"]},
    {"id": "q-khaled-alqahtani", "cat": "quran", "name": "الشيخ خالد القحطاني", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/khaled_alqahtani", "https://qurango.net/radio/khaled_alqahtani"]},
    {"id": "q-slaah-bukhatir", "cat": "quran", "name": "الشيخ صلاح بو خاطر", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/slaah_bukhatir"]},
    {"id": "q-abdullah-aljohany", "cat": "quran", "name": "الشيخ عبدالله الجهني", "sub": "الحرم المكي", "srcs": ["https://backup.qurango.net/radio/abdullah_aljohany", "https://qurango.net/radio/abdullah_aljohany"]},
    {"id": "q-nasser-alqatami", "cat": "quran", "name": "الشيخ ناصر القطامي", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/nasser_alqatami", "https://qurango.net/radio/nasser_alqatami"]},
    {"id": "q-omar-alqazabri", "cat": "quran", "name": "الشيخ عمر القزابري", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/omar_alqazabri", "https://qurango.net/radio/omar_alqazabri"]},
    {"id": "q-fares-abbad", "cat": "quran", "name": "الشيخ فارس عباد", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/fares_abbad", "https://qurango.net/radio/fares_abbad"]},
    {"id": "q-hani-arrifai", "cat": "quran", "name": "الشيخ هاني الرفاعي", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/hani_arrifai", "https://qurango.net/radio/hani_arrifai"]},
    {"id": "q-ahmad-nauina", "cat": "quran", "name": "الشيخ أحمد نعينع", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/ahmad_nauina", "https://qurango.net/radio/ahmad_nauina"]},
    {"id": "q-abdulmohsen-alqasim", "cat": "quran", "name": "الشيخ عبدالمحسن القاسم", "sub": "الحرم النبوي", "srcs": ["https://backup.qurango.net/radio/abdulmohsen_alqasim", "https://qurango.net/radio/abdulmohsen_alqasim"]},
    {"id": "q-abdulrasheed-soufi-assosi", "cat": "quran", "name": "الشيخ عبدالرشيد صوفي", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/abdulrasheed_soufi_assosi", "https://qurango.net/radio/abdulrasheed_soufi_assosi"]},
    {"id": "q-mohammed-ayyub", "cat": "quran", "name": "الشيخ محمد أيوب", "sub": "الحرم النبوي", "srcs": ["https://backup.qurango.net/radio/mohammed_ayyub"]},
    {"id": "q-mahmoud-ali-albanna", "cat": "quran", "name": "الشيخ محمود علي البنا", "sub": "تلاوات", "srcs": ["https://backup.qurango.net/radio/mahmoud_ali__albanna", "https://qurango.net/radio/mahmoud_ali__albanna"]},
    {"id": "quran-awwab", "cat": "quran", "name": "إذاعة أوّاب — القرآن من القاهرة", "sub": "مشايخ الإذاعة المصرية", "srcs": ["https://awwabradio.com/cairo"]},
    {"id": "quran-trtel", "cat": "quran", "name": "إذاعة ترتيل", "sub": "قرآن متواصل", "srcs": ["https://radio.trtel.vip/", "https://live.trtel.vip/live"]},
    {"id": "sport-onsport", "cat": "sport", "name": "ON Sport FM", "sub": "رياضة · مصر · ٩٣.٧", "srcs": ["https://carina.streamerr.co/stream/OnSportFM", "https://carina.streamerr.co:2020/stream/OnSportFM"]},
    {"id": "sport-mars", "cat": "sport", "name": "راديو مارس", "sub": "رياضة وموسيقى · المغرب", "srcs": ["https://radiomars.ice.infomaniak.ch/radiomars-128.mp3"]},
    {"id": "sport-jawhara", "cat": "sport", "name": "جوهرة إف إم", "sub": "رياضة · تونس", "srcs": ["https://streaming2.toutech.net/jawharafm"]},
    {"id": "sport-plus", "cat": "sport", "name": "راديو بلوس", "sub": "رياضة · المغرب", "srcs": ["https://hosting.studioradiomedia.fr:3040/stream"]},
    {"id": "music-nogoum", "cat": "music", "name": "نجوم إف إم", "sub": "أغاني · مصر · ١٠٠.٦", "srcs": ["https://stream.zeno.fm/qb1zvsykm98uv", "https://stream.zeno.fm/z803g250uchvv"]},
    {"id": "music-mega", "cat": "music", "name": "ميجا إف إم", "sub": "أغاني · مصر · ٩٢.٧", "srcs": ["https://megafm927.radioca.st/stream"]},
    {"id": "music-hits", "cat": "music", "name": "راديو هيتس ٨٨.٢", "sub": "أغاني · القاهرة", "srcs": ["https://radiohits882.radioca.st/;"]},
    {"id": "music-9090", "cat": "music", "name": "راديو ٩٠٩٠", "sub": "أغاني · مصر · ٩٠.٩", "srcs": ["https://9090streaming.mobtada.com/9090FMEGYPT"]},
    {"id": "music-mix", "cat": "music", "name": "ميكس إف إم ٨٧.٨", "sub": "أغاني · مصر", "srcs": ["https://streaming.peamux.com/listen/mixfmegypt/live", "https://stream.zeno.fm/na3vpvn10qruv"]},
    {"id": "music-omk", "cat": "music", "name": "أم كلثوم", "sub": "كلاسيكيات عربية", "srcs": ["https://stream.zeno.fm/zsgrfxg71s8uv"]},
    {"id": "music-diab", "cat": "music", "name": "عمرو دياب", "sub": "أغاني · راديو", "srcs": ["https://stream.zeno.fm/xa4yhh4k838uv", "https://stream.zeno.fm/rf64mx02qa0uv"]},
    {"id": "music-elissa", "cat": "music", "name": "إليسا إف إم", "sub": "أغاني · رومانسي", "srcs": ["https://stream.zeno.fm/v7n499m8ckhvv"]},
    {"id": "music-gowaya", "cat": "music", "name": "راديو جوّايا", "sub": "مهرجانات وموسيقى مصرية", "srcs": ["https://radio.gowayaband.com/live.mp3"]},
    {"id": "music-wayak", "cat": "music", "name": "راديو وياك", "sub": "أغاني عربية", "srcs": ["https://work.radiowayak.org/listen/live/live.mp3"]},
    {"id": "music-arabmix", "cat": "music", "name": "أراب ميكس", "sub": "هيتس عربية", "srcs": ["https://stream.zeno.fm/wvqgc9kb1d0uv"]},
    {"id": "music-sotak", "cat": "music", "name": "راديو صوتك", "sub": "أغاني ومتنوع", "srcs": ["https://radio.radiosotak.com/sotak_128"]},
    {"id": "pod-athir", "cat": "podcast", "name": "أثير الكرة — سكاي نيوز عربية", "sub": "بودكاست رياضي · آخر حلقة", "srcs": ["https://dts.podtrac.com/redirect.mp3/api.spreaker.com/download/episode/77278440/1914215.mp3"]},
    {"id": "pod-biz", "cat": "podcast", "name": "بزنس الرياضة", "sub": "بودكاست رياضي · آخر حلقة", "srcs": ["https://www.buzzsprout.com/2429098/episodes/17705601-.mp3"]},  ];

  var CATS = [["all", "الكل"], ["quran", "قرآن"], ["sport", "رياضة"], ["music", "أغاني"], ["podcast", "بودكاست"]];
  var CATNAME = { quran: "قرآن", sport: "رياضة", music: "أغاني", podcast: "بودكاست" };
  var SRC_TIMEOUT = 9000;   /* لكل سورس: ٩ ثواني وبعدها نجرّب اللي بعده */

  var audio = null;
  var cur = null;
  var state = "idle";       /* idle | loading | playing | error */
  var errMsg = "";
  var filter = "all";
  var tick = 0;
  var tickInt = 0;
  var guard = 0;
  var srcIdx = 0;
  var usedAlt = false;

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
    if (cat === "podcast") {
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<rect x="9" y="3" width="6" height="10.4" rx="3"/><path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0M12 17.8V21"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M9.5 17.4V6.2l8-1.9v11.2"/><circle cx="6.9" cy="17.9" r="2.6"/><circle cx="14.9" cy="15.8" r="2.6"/></svg>';
  }
  function playIcon() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.4v13.2L18.6 12Z"/></svg>'; }
  function stopIcon() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>'; }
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
    return groupHTML("quran") + groupHTML("sport") + groupHTML("music") + groupHTML("podcast");
  }

  function nowHTML() {
    if (!cur || state === "idle") return "";
    var label = state === "playing" ? (usedAlt ? "شغال الآن · مصدر بديل" : "شغال الآن")
      : state === "loading" ? "بيفتح البث…" : "وقف";
    var t = state === "playing" ? '<b>' + ar(pad(Math.floor(tick / 60)) + ":" + pad(tick % 60)) + '</b>' : "";
    return '<span class="req" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
      '<span class="rnowt"><b>' + esc(cur.name) + '</b><small>' + label + (t ? " · " + t : "") + '</small></span>' +
      '<button type="button" class="rstop" id="rStop">' + stopIcon() + 'إيقاف</button>';
  }

  function html() {
    var foot = (window.GM && window.GM.foot) ? window.GM.foot() : "";
    return '<section class="b radioSec" id="radioRoot">' +
      '<header class="sech"><span class="num">◎</span><h2>راديو</h2><span class="line"></span></header>' +
      '<p class="rsub">إذاعات وبث مباشر شغال ٢٤ ساعة — شيوخ قرآن، محطات رياضية، أغاني، وبودكاست رياضي. دوس تشغيل على أي محطة، ومحطة واحدة بس بتشتغل في نفس الوقت.</p>' +
      '<div class="chips rchips" data-xscroll id="rChips">' +
      CATS.map(function (c) {
        return '<button type="button" data-rfilter="' + c[0] + '" class="' + (filter === c[0] ? "on" : "") + '" aria-pressed="' + (filter === c[0] ? "true" : "false") + '">' + c[1] + '</button>';
      }).join("") + '</div>' +
      '<div class="rnow' + (state === "playing" ? " on" : "") + '" id="rNow" role="status" aria-live="polite"' + (cur ? "" : " hidden") + '>' + nowHTML() + '</div>' +
      '<div id="rBody">' + listHTML() + '</div>' +
      '<div class="rnote">كل المحطات هنا بث عام مفتوح من أصحابها على الإنترنت، من غير تسجيل دخول. المحطات الشغالة عليها أكتر من سورس، ولو سورس وقع المشغل بيجرّب اللي بعده لوحده قبل ما يقولك إنها مش شغالة.</div>' +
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
    if (sm) sm.innerHTML = (usedAlt ? "شغال الآن · مصدر بديل · " : "شغال الآن · ") + "<b>" + ar(pad(Math.floor(tick / 60)) + ":" + pad(tick % 60)) + "</b>";
  }
  function toast(m) { if (window.GM && window.GM.toast) { try { window.GM.toast(m); } catch (e) { } } }

  /* ---------- التشغيل ---------- */
  function clearTimers() {
    if (tickInt) { clearInterval(tickInt); tickInt = 0; }
    if (guard) { clearTimeout(guard); guard = 0; }
  }

  /* عنصر صوت جديد لكل محاولة: لو السورس فشل بنرميه ونجيب واحد نضيف،
     عشان أخطاء السورس القديم ما تتلخبطش مع الجديد. */
  function dropEl() {
    if (!audio) return;
    var a = audio;
    audio = null;
    try { a.pause(); } catch (e) { }
    try { a.removeAttribute("src"); } catch (e) { }
    try { if (a.parentNode) a.parentNode.removeChild(a); } catch (e) { }
  }

  function stop(silent) {
    clearTimers();
    var had = !!cur;
    dropEl();
    cur = null; state = "idle"; errMsg = ""; tick = 0; srcIdx = 0; usedAlt = false;
    paint();
    if (had && !silent) toast("اتوقف البث");
  }

  function fail(msg) {
    clearTimers();
    dropEl();
    state = "error"; errMsg = msg;
    paint();
    toast("المحطة دي مش راضية تشتغل");
  }

  function startTicker() {
    if (tickInt) clearInterval(tickInt);
    tick = 0;
    tickInt = setInterval(function () { tick++; paintTimer(); }, 1000);
  }

  function nextSource() {
    if (!cur) return;
    clearTimers();
    srcIdx++;
    trySource();
  }

  function trySource() {
    if (!cur) return;
    var srcs = cur.srcs || [];
    if (srcIdx >= srcs.length) {
      fail("المحطة دي مش بتفتح من الشبكة عندك. جرّب محطة تانية.");
      return;
    }
    usedAlt = srcIdx > 0;
    state = "loading";
    paint();

    dropEl();
    var a = document.createElement("audio");
    a.preload = "auto";
    a.setAttribute("playsinline", "");
    a.setAttribute("webkit-playsinline", "");
    a.style.display = "none";
    a.addEventListener("playing", function () {
      if (a !== audio || !cur) return;
      clearTimers();
      state = "playing"; errMsg = "";
      startTicker();
      paint();
    });
    a.addEventListener("error", function () {
      if (a !== audio || !cur) return;
      if (state === "loading") { nextSource(); return; }
      fail("البث اتقطع — جرّب محطة تانية.");
    });
    audio = a;
    try { (document.body || document.documentElement).appendChild(a); } catch (e) { }

    try {
      a.src = srcs[srcIdx];
      var p = a.play();
      if (p && p.catch) {
        p.catch(function (e) {
          if (a !== audio || !cur) return;
          if (e && e.name === "NotAllowedError") {
            fail("المتصفح منع التشغيل التلقائي — دوس زرار التشغيل تاني.");
            return;
          }
          if (e && e.name === "AbortError") return;
          nextSource();
        });
      }
    } catch (e) {
      nextSource();
      return;
    }
    guard = setTimeout(function () {
      if (a !== audio || !cur) return;
      if (state === "loading") nextSource();
    }, SRC_TIMEOUT);
  }

  function play(st) {
    if (cur && cur.id === st.id && (state === "playing" || state === "loading")) { stop(); return; }
    clearTimers();
    dropEl();
    cur = st; state = "loading"; errMsg = ""; tick = 0; srcIdx = 0; usedAlt = false;
    paint();
    trySource();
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

  function leave() {
    if (cur) stop(true);
  }

  window.GMRADIO = { html: html, mount: mount, leave: leave, stop: function () { stop(); }, stations: function () { return STATIONS; } };
})();
