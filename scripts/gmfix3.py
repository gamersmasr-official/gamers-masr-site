#!/usr/bin/env python3
"""Stick the category tabs at the top of the scroll area, right under the bar.

#m is the scroll container and starts below the header + breaking bar, so a
sticky top of 0 parks the tabs exactly under the bar. The bar keeps a stable
height so nothing shifts when its marquee is empty.
"""
import io

PATH = "v7.css"
MARK = "gmfix3"
CSS = """
/* ===== gmfix3: tabs stick at the scrollport top, bar keeps its height ===== */
#an{min-height:39px}
.g6-tabs{top:0!important}
.g6-sec{scroll-margin-top:12px}
"""
s = io.open(PATH, encoding="utf-8").read()
if MARK in s:
    print("gmfix3 already applied")
else:
    io.open(PATH, "w", encoding="utf-8").write(s + CSS)
    print("gmfix3 appended")
