#!/usr/bin/env python3
"""Builds the small font files the year cards use, from the original open-source fonts.

Usage: python tools/build-card-fonts.py <folder with the original .ttf files>
Needs fonttools. Originals (all SIL Open Font License, from github.com/google/fonts):
  BarlowCondensed-ExtraBold.ttf, InstrumentSerif-Italic.ttf, NotoSansSC[wght].ttf
The Chinese file keeps only the characters that appear in assets/year-card-text.js, at weight 900.
Run it again whenever the Chinese card copy changes.
"""
import glob
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'fonts')
LATIN = ''.join(chr(c) for c in range(0x20, 0x7F)) + ' ·×–—‘’“”→'


def find(src, pattern):
    hits = glob.glob(os.path.join(src, pattern))
    if not hits:
        sys.exit('missing original font: ' + pattern)
    return hits[0]


def cjk_chars():
    text = open(os.path.join(ROOT, 'assets', 'year-card-text.js'), encoding='utf-8').read()
    return ''.join(sorted({ch for ch in text if ord(ch) >= 0x2E80}))


def write(font, name, chars):
    opts = subset.Options()
    opts.flavor = 'woff'
    opts.layout_features = ['kern', 'liga']
    opts.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    opts.notdef_outline = True
    sub = subset.Subsetter(opts)
    sub.populate(text=chars)
    sub.subset(font)
    path = os.path.join(OUT, name)
    font.flavor = 'woff'
    font.save(path)
    print(f'{name}: {os.path.getsize(path) // 1024} KB, {len(chars)} characters')


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = sys.argv[1]
    os.makedirs(OUT, exist_ok=True)
    write(TTFont(find(src, '*BarlowCondensed-ExtraBold.ttf')), 'card-display.woff', LATIN)
    write(TTFont(find(src, '*InstrumentSerif-Italic.ttf')), 'card-serif-italic.woff', LATIN)
    heavy = instancer.instantiateVariableFont(TTFont(find(src, '*NotoSansSC*.ttf')), {'wght': 900})
    write(heavy, 'card-cjk-heavy.woff', cjk_chars())


if __name__ == '__main__':
    main()
