/* Gamers Masr — FINAL motion layer (safe, no deps) */
(function () {
  "use strict";
  if (window.__gmV5) return;
  window.__gmV5 = 1;

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var main = document.querySelector("main") || document.scrollingElement || document.documentElement;

  /* ---------- reading progress ---------- */
  var bar = document.createElement("div");
  bar.id = "gmProg";
  document.body.appendChild(bar);

  /* ---------- back to top ---------- */
  var top = document.createElement("button");
  top.id = "gmTop";
  top.type = "button";
  top.setAttribute("aria-label", "أعلى الصفحة");
  top.textContent = "▲";
  document.body.appendChild(top);
  top.addEventListener("click", function () {
    try { main.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); }
    catch (e) { main.scrollTop = 0; }
  });

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var el = document.scrollingElement || document.documentElement;
      var useMain = main && main.scrollHeight > main.clientHeight + 4;
      var st = useMain ? main.scrollTop : (window.pageYOffset || el.scrollTop || 0);
      var sh = useMain ? (main.scrollHeight - main.clientHeight) : (el.scrollHeight - el.clientHeight);
      var p = sh > 0 ? Math.min(1, Math.max(0, st / sh)) : 0;
      bar.style.transform = "scaleX(" + p.toFixed(4) + ")";
      if (st > 420) top.classList.add("gm-show");
      else top.classList.remove("gm-show");
    });
  }
  (main === document.scrollingElement ? window : main).addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- reveal on scroll ---------- */
  var SEL = ".pc, .card, .mzsec, .row, .mzcard, .cs";
  var seen = new WeakSet();

  var io = null;
  if (!reduce && "IntersectionObserver" in window) {
    io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var en = entries[i];
        if (en.isIntersecting) {
          en.target.classList.add("gm-in");
          io.unobserve(en.target);
        }
      }
    }, { root: null, rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
  }

  function decorate(root) {
    var nodes = root.querySelectorAll ? root.querySelectorAll(SEL) : [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (seen.has(n)) continue;
      seen.add(n);
      if (reduce || !io) { n.classList.add("gm-in"); continue; }
      n.classList.add("gm-rv");
      io.observe(n);
    }
  }

  decorate(document);

  /* app renders views dynamically — pick up new nodes */
  if ("MutationObserver" in window) {
    var mo = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var added = muts[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var node = added[j];
          if (node.nodeType === 1) {
            if (node.matches && node.matches(SEL) && !seen.has(node)) {
              seen.add(node);
              if (reduce || !io) node.classList.add("gm-in");
              else { node.classList.add("gm-rv"); io.observe(node); }
            }
            if (node.querySelectorAll) decorate(node);
          }
        }
      }
    });
    var host = document.getElementById("m") || document.body;
    mo.observe(host, { childList: true, subtree: true });
  }
})();
