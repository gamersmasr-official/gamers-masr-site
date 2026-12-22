#!/usr/bin/env python3
"""Mobile chrome fixes for the magazine shell.

1. The sticky category tabs sat at 58px, i.e. on top of the breaking-news bar
   (57px header + 39px bar). Move them below the whole fixed chrome.
2. Section headings jump under the chrome: give them a scroll margin.
3. The footer had no background and a low stacking order, so page text showed
   through it and the sticky tabs painted over the copyright line.
Idempotent.
"""
import io

PATH = "v7.css"
MARK = "gmfix1"
CSS = """
/* ===== gmfix1: sticky chrome offsets + footer stacking ===== */
:root{--gm-hdr-h:65px;--gm-bar-h:39px}
.g6-tabs{top:calc(var(--gm-hdr-h) + var(--gm-bar-h))!important}
.g6-sec{scroll-margin-top:calc(var(--gm-hdr-h) + var(--gm-bar-h) + 12px)}
.g6-sech{scroll-margin-top:calc(var(--gm-hdr-h) + var(--gm-bar-h) + 12px)}
.g6-foot{position:relative;z-index:45;background:var(--ink);padding-bottom:18px}
.g6-footgrid{gap:24px}
@media(max-width:700px){
  :root{--gm-hdr-h:57px}
  .g6-tabs{top:calc(var(--gm-hdr-h) + var(--gm-bar-h))!important;background-color:var(--ink)}
  .g6-foot{padding-bottom:14px}
}
"""

s = io.open(PATH, encoding="utf-8").read()
if MARK in s:
    print("gmfix1 already applied")
else:
    io.open(PATH, "w", encoding="utf-8").write(s + CSS)
    print("gmfix1 appended, %d -> %d bytes" % (len(s), len(s) + len(CSS)))
