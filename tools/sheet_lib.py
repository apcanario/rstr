"""Helpers shared by sheet.py and tune.py: render a spec to an image, and lay images out in a labelled strip."""
import base64, io
from PIL import Image, ImageDraw


def img(pg, spec):
    r = pg.evaluate('(s) => window.__rstr.exportImage(s, "image/jpeg")', spec)
    return Image.open(io.BytesIO(base64.b64decode(r['url'].split(',')[1]))).convert('RGB')


def wrapped(d, lab, width):
    """A label broken into lines no wider than width (review R39 M4: captions ran into the next cell)."""
    lines, cur = [], ''
    for word in lab.split(' '):
        nxt = (cur + ' ' + word).strip()
        if cur and d.textlength(nxt) > width:
            lines.append(cur)
            cur = word
        else:
            cur = nxt
    return lines + ([cur] if cur else [])


def strip(rows, h=560, gap=12, label_h=0, wrap=False):
    """rows: list of lists of (image, label). wrap: each label broken into lines as wide as its cell, the row's label
    band as tall as its longest label."""
    rows = [[(im.resize((int(im.width * h / im.height), h)), lab) for im, lab in row] for row in rows]
    W = max(sum(i.width + gap for i, _ in row) + gap for row in rows)
    probe = ImageDraw.Draw(Image.new('RGB', (1, 1)))
    labs = [[wrapped(probe, lab, im.width) if wrap else [lab] for im, lab in row] for row in rows]
    bands = [max(12 * len(ls) for ls in row) + 10 if wrap else 22 for row in labs]
    H = sum(h + gap + b for b in bands) + gap
    sh = Image.new('RGB', (W, H), (34, 34, 38))
    d = ImageDraw.Draw(sh)
    y = gap
    for row, ls_row, band in zip(rows, labs, bands):
        x = gap
        for (im, _), ls in zip(row, ls_row):
            sh.paste(im, (x, y))
            for j, line in enumerate(ls):
                d.text((x, y + h + 4 + 12 * j), line, fill=(200, 200, 200))
            x += im.width + gap
        y += h + gap + band
    return sh


def blocks(items, h=240, per_row=3, gap=10, label_h=30):
    """items: list of (images, label). Each item is a block of its images side by side with one label under the
    block, so a long id and its tags fit (R29, the palette library sheets). Blocks run per_row to a row."""
    items = [([im.resize((int(im.width * h / im.height), h)) for im in ims], lab) for ims, lab in items]
    bw = max(sum(i.width + 4 for i in ims) - 4 for ims, _ in items)
    rows = [items[i:i + per_row] for i in range(0, len(items), per_row)]
    W = per_row * (bw + 3 * gap) + gap
    H = len(rows) * (h + label_h + gap) + gap
    sh = Image.new('RGB', (W, H), (34, 34, 38))
    d = ImageDraw.Draw(sh)
    y = gap
    for row in rows:
        x = gap
        for ims, lab in row:
            xx = x
            for im in ims:
                sh.paste(im, (xx, y))
                xx += im.width + 4
            for k, line in enumerate(lab.split('\n')[:2]):
                d.text((x, y + h + 3 + 12 * k), line, fill=(210, 210, 210))
            x += bw + 3 * gap
        y += h + label_h + gap
    return sh
