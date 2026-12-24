#!/usr/bin/env python3
"""Cris's logo with the wire and the rails the right way (2026-12-24), at every size the app and the website use.
The wire comes from behind the trolley, rests on the pole and passes overhead, and the rails spread toward the viewer:
the same far point as the top of the app (index.html). His trolley itself is untouched.
Usage: python3 scripts/make-logo.py [folder: draw there instead of replacing the real files]"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SKY, GOLD, WIRE, RAIL, INK = (218, 240, 241), (245, 206, 2), (74, 83, 88), (86, 91, 93), (29, 35, 38)
FAR, U = (515, 692), 8.385           # on a 1024 square: the far point behind the trolley's middle, and one unit of the app's drawing
KNOB, FOOT = (370, 53), (449, 247)
TROLLEY = (160, 244, 868, 920)       # his trolley and its mirrors; his old wire, pole and rails are outside

def draw(source, smooth):
    src = Image.open(source).convert('RGB')
    n = src.width; f = n / 1024; s = smooth
    big = lambda points: [(x * f * s, y * f * s) for x, y in points]
    unit = lambda points: big([(FAR[0] + x * U, FAR[1] + y * U) for x, y in points])
    scene = Image.new('RGB', (n * s, n * s), SKY)
    d = ImageDraw.Draw(scene)
    d.rectangle([0, 700 * f * s, n * s, n * s], fill=GOLD)
    for side in (-1, 1):
        d.polygon(unit([(side * 12.9, 14), (side * 11.5, 14), (side * 93, 113), (side * 104.6, 113)]), fill=RAIL)
    d.polygon(unit([(-8.9, -37.7), (-51.3, -218.7), (-47.9, -218.7), (-8.2, -37.7)]), fill=WIRE)
    d.line(big([KNOB, FOOT]), fill=INK, width=round(19 * f * s))
    d.ellipse(big([(KNOB[0] - 22, KNOB[1] - 22), (KNOB[0] + 22, KNOB[1] + 22)]), fill=INK)
    scene = scene.resize((n, n), Image.LANCZOS)
    # His sky and gold are the same flat colors as the new ones, so only the trolley's own pixels are laid on top.
    box = tuple(round(v * f) for v in TROLLEY)
    body = src.crop(box); keep = Image.new('L', body.size, 255); px, m = body.load(), keep.load()
    for y in range(body.height):
        ground = SKY if y + box[1] < 700 * f else GOLD
        for x in range(body.width):
            horizon = abs(y + box[1] - 700 * f) < 4 * f and not 228 < (x + box[0]) / f < 802
            if horizon or max(abs(a - b) for a, b in zip(px[x, y], ground)) < 8: m[x, y] = 0
    scene.paste(body, box[:2], keep)
    return scene

icon = draw(ROOT / 'docs/logo/his-original-1024.png', 4)
splash = draw(ROOT / 'docs/logo/his-original-2732.png', 2)
SET = 'native/ios/App/App/Assets.xcassets/'
files = {SET + 'AppIcon.appiconset/AppIcon-512@2x.png': (icon, 1024), 'Graphics/philly-trolleys-logo.png': (icon, 800), 'Graphics/PCC App Logo.png': (icon, 490),
         'Graphics/icon-512.png': (icon, 512), 'Graphics/icon-192.png': (icon, 192), 'Graphics/apple-touch-icon.png': (icon, 180), 'Graphics/favicon-32.png': (icon, 32),
         **{SET + f'Splash.imageset/splash-2732x2732{k}.png': (splash, 2732) for k in ('', '-1', '-2')}}
for name, (art, size) in files.items():
    out = Path(sys.argv[1]) / Path(name).name if len(sys.argv) > 1 else ROOT / name
    (art if art.width == size else art.resize((size, size), Image.LANCZOS)).save(out, optimize=True)
    print(out.name, size)

# The tab icon for browsers that ask for /favicon.ico, and the picture shown when someone shares the link (1200 by 630).
folder = Path(sys.argv[1]) if len(sys.argv) > 1 else None
icon.resize((48, 48), Image.LANCZOS).save((folder or ROOT) / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
art = icon.resize((630, 630), Image.LANCZOS)
share = art.crop((0, 0, 1, 630)).resize((1200, 630))  # the same sky and gold, all the way across
share.paste(art, (545, 0))
d = ImageDraw.Draw(share)
font = ImageFont.truetype('/System/Library/Fonts/SFNS.ttf', 112)
font.set_variation_by_axes([{b'Weight': 860, 'Weight': 860}.get(a['name'], a['default']) for a in font.get_variation_axes()])
d.multiline_text((72, 118), 'G Trolley\nTracker', font=font, fill=(20, 33, 26), spacing=14)
share.save((folder or ROOT / 'Graphics') / 'share-picture.png', optimize=True)
print('share-picture.png 1200 by 630')
