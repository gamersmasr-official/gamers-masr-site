#!/usr/bin/env python3
"""Make the sticky category tabs opaque so page text never shows through them."""
import io

PATH = "v7.css"
MARK = "gmfix2"
CSS = """
/* ===== gmfix2: opaque sticky tabs ===== */
.g6-tabs{background:var(--ink)!important;box-shadow:inset 0 -1px 0 var(--line)}
"""
s = io.open(PATH, encoding="utf-8").read()
if MARK in s:
    print("gmfix2 already applied")
else:
    io.open(PATH, "w", encoding="utf-8").write(s + CSS)
    print("gmfix2 appended")
