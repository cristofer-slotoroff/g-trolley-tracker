#!/usr/bin/env python3
"""Draws Graphics/trolley-front-dark-pole.png from Graphics/trolley-front.png.
Cris's trolley, untouched, with its silver pole replaced by a dark, thicker one that shows on light and gold ground.
Usage: python3 scripts/make-dark-pole.py [pole width] [knob radius]"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

G = Path(__file__).resolve().parent.parent / 'Graphics'
WIDTH = float(sys.argv[1]) if len(sys.argv) > 1 else 10
KNOB = float(sys.argv[2]) if len(sys.argv) > 2 else 12
INK, S, ROOF = (29, 35, 38, 255), 8, 113  # the roof starts at row 113; everything above it is pole

art = Image.open(G / 'trolley-front.png').convert('RGBA')
w, _ = art.size
layer = Image.new('RGBA', (w * S, (ROOF + 4) * S), INK[:3] + (0,))
d = ImageDraw.Draw(layer)
top, foot = (111, KNOB + 1), (154, ROOF + 6)
d.line([(top[0] * S, top[1] * S), (foot[0] * S, foot[1] * S)], fill=INK, width=round(WIDTH * S))
d.ellipse([(top[0] - KNOB) * S, (top[1] - KNOB) * S, (top[0] + KNOB) * S, (top[1] + KNOB) * S], fill=INK)
pole = Image.new('RGBA', art.size, (0, 0, 0, 0))
pole.paste(layer.resize((w, ROOF + 4), Image.LANCZOS), (0, 0))
body = art.copy()
body.paste((0, 0, 0, 0), (0, 0, w, ROOF))
# Two faint specks beside the car, left over from the first cut-out.
px = body.load()
for y in range(350, 370):
    for x in [*range(0, 37), *range(341, w)]:
        px[x, y] = (0, 0, 0, 0)
Image.alpha_composite(pole, body).save(G / 'trolley-front-dark-pole.png', optimize=True)
