#!/usr/bin/env python3
"""Give the footer the same side padding as the rest of the page.

The footer grid ran edge to edge (0..375 on a 375px viewport), so its link
column hugged the screen edge and read as clipped. The rest of the shell keeps
16px of side padding.
"""
import io

PATH = "v7.css"
MARK = "gmfix4"
CSS = """
/* ===== gmfix4: footer side padding ===== */
.g6-foot{padding-inline:16px}
@media(max-width:700px){.g6-foot{padding-inline:14px}}
"""
s = io.open(PATH, encoding="utf-8").read()
if MARK in s:
    print("gmfix4 already applied")
else:
    io.open(PATH, "w", encoding="utf-8").write(s + CSS)
    print("gmfix4 appended")
