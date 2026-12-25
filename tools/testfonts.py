"""The small fonts of tests/fixtures/own/, for the tests of a person's own fonts (spec 6.1).

Made from Bricolage Grotesque (SIL Open Font License 1.1, tests/fixtures/own/OFL.txt), cut to a few letters and given
other names, as the licence asks of a changed font. Run by hand, once:
    npm pack @fontsource-variable/bricolage-grotesque   (then unpack it)
    python3 tools/testfonts.py <package>/files/bricolage-grotesque-latin-opsz-normal.woff2
"""
import math
import string
import sys
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

OUT = Path(__file__).parent.parent / 'tests/fixtures/own'
FEW = string.ascii_letters + " .,:'-&#"
MORE = FEW + string.digits + 'áàâãçéêíóôõúÁÀÂÃÇÉÊÍÓÔÕÚß'


def cut(src, chars, features=('kern',)):
    f = TTFont(src)
    o = Options()
    o.layout_features = list(features)
    o.name_IDs = ['*']
    o.notdef_outline = True
    s = Subsetter(o)
    s.populate(text=chars)
    s.subset(f)
    return f


def named(f, family, style, weight, italic=False, group=None):
    """group: the family of names 16 and 17, where names 1 and 2 say another."""
    n = f['name']
    n.names = []
    for i, v in {0: 'Copyright 2022 The Bricolage Grotesque Project Authors. A cut version for the tests of rstr.', 1: family, 2: 'Regular' if group else style, 4: f'{family} {style}', 6: f'{family}-{style}'.replace(' ', ''),
                 13: 'SIL Open Font License, Version 1.1', **({16: group, 17: style} if group else {})}.items():
        n.setName(v, i, 3, 1, 0x409)
        n.setName(v, i, 1, 0, 0)
    f['OS/2'].usWeightClass = weight
    f['OS/2'].fsSelection = (1 if italic else 0) | (32 if style.startswith('Bold') else 0) | (0 if italic or style.startswith('Bold') else 64)
    f['head'].macStyle = (2 if italic else 0) | (1 if style.startswith('Bold') else 0)
    return f


def static(src, weight, chars=FEW, **k):
    return instantiateVariableFont(cut(src, chars, **k), {'wght': weight, 'opsz': 14})


def slanted(f):
    glyphs, k = f.getGlyphSet(), math.tan(math.radians(12))
    new = {}
    for g in f.getGlyphOrder():
        rec, pen = DecomposingRecordingPen(glyphs), TTGlyphPen(None)
        glyphs[g].draw(rec)
        rec.replay(TransformPen(pen, (1, 0, k, 1, 0, 0)))
        new[g] = pen.glyph()
    for g, x in new.items():
        f['glyf'][g] = x
    return f


def as_cff(f, family, style, weight):
    glyphs, b = f.getGlyphSet(), FontBuilder(f['head'].unitsPerEm, isTTF=False)
    b.setupGlyphOrder(f.getGlyphOrder())
    b.setupCharacterMap(f.getBestCmap())
    charstrings = {}
    for g in f.getGlyphOrder():
        pen = T2CharStringPen(f['hmtx'][g][0], glyphs)
        rec = DecomposingRecordingPen(glyphs)
        glyphs[g].draw(rec)
        rec.replay(pen)
        charstrings[g] = pen.getCharString()
    b.setupCFF('Proof', {}, charstrings, {})
    b.setupHorizontalMetrics(dict(f['hmtx'].metrics))
    b.setupHorizontalHeader(ascent=f['hhea'].ascent, descent=f['hhea'].descent)
    b.setupNameTable({})
    b.setupOS2(sTypoAscender=f['OS/2'].sTypoAscender, sTypoDescender=f['OS/2'].sTypoDescender, usWinAscent=1000, usWinDescent=300)
    b.setupPost()
    return named(b.font, family, style, weight)


def save(f, name, flavor=None):
    f.flavor = flavor
    f['head'].modified = f['head'].created = 3850000000  # a fixed day: the same file each time
    f.recalcTimestamp = False
    f.save(OUT / name)
    print(name, (OUT / name).stat().st_size)


def main(src):
    OUT.mkdir(parents=True, exist_ok=True)
    save(named(static(src, 400), 'Proof Sans', 'Regular', 400), 'proof-regular.ttf')
    save(as_cff(static(src, 700), 'Proof Sans', 'Bold', 700), 'proof-bold.otf')
    save(named(slanted(static(src, 400)), 'Proof Sans', 'Italic', 400, italic=True), 'proof-italic.woff', 'woff')
    save(named(static(src, 800), 'Proof Sans ExtraBold', 'ExtraBold', 800, group='Proof Sans'), 'proof-extrabold.woff2', 'woff2')
    save(named(cut(src, FEW), 'Proof Flex', 'Regular', 400), 'proof-variable.ttf')
    save(TTFont(OUT / 'proof-variable.ttf'), 'proof-variable.woff2', 'woff2')
    save(named(static(src, 700), 'Inter Tight', 'Bold', 700), 'proof-same-name.ttf')
    plain = named(static(src, 600, MORE, features=()), 'Proof Plain', 'SemiBold', 600)
    for t in ('GPOS', 'GSUB', 'GDEF'):
        if t in plain:
            del plain[t]
    save(plain, 'proof-no-kerning.ttf')


main(sys.argv[1])
