#!/usr/bin/env python3
"""Bump the offline shell cache version so CSS/JS changes actually ship.

sw.js precaches v5.css/v7.css/v6.js and serves same-origin assets
stale-while-revalidate with ignoreSearch, so a plain deploy leaves old
visitors on the old CSS for a full cycle. Bumping VER installs a new cache
and activate() deletes the old one.
"""
import io, re

PATH = "sw.js"
NEW = "gm9-2026-12-22"
s = io.open(PATH, encoding="utf-8").read()
m = re.search(r'const VER = "([^"]+)";', s)
if not m:
    raise SystemExit("sw.js: VER not found")
if m.group(1) == NEW:
    print("sw: already %s" % NEW)
else:
    s = s.replace('const VER = "%s";' % m.group(1), 'const VER = "%s";' % NEW, 1)
    io.open(PATH, "w", encoding="utf-8").write(s)
    print("sw: VER %s -> %s" % (m.group(1), NEW))
