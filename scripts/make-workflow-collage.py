from PIL import Image, ImageDraw, ImageFont, ImageOps
import os
ROOT = '/workspace/hackathons/z-axis-awards'
W, H = 2400, 1760
bg = Image.new('RGB', (W, H), (10, 11, 24))
d = ImageDraw.Draw(bg)
# subtle vertical gradient
for y in range(H):
    t = y / H
    d.line([(0, y), (W, y)], fill=(int(12 + 18 * t), int(11 + 8 * t), int(28 + 22 * t)))

def font(size, bold=False):
    p = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
    return ImageFont.truetype(p, size)
serif = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'

GOLD = (255, 196, 107)
INK = (246, 239, 226)
MUTED = (190, 180, 165)

d.text((80, 50), 'Vesper Reliquary — Meshy workflow', font=ImageFont.truetype(serif, 64), fill=INK)
d.text((80, 135), 'Z-Axis Awards · Gaming track · Best Use of Meshy · 3D models created with Meshy 6 Lite – CC BY 4.0 License', font=font(26), fill=GOLD)

names = [('player', 'Lantern-Bearer'), ('reliquary', 'Celestial Reliquary'), ('wisp', 'Frostveil Lantern Wraith'),
         ('tree', 'Violet Elderwood'), ('crystal', 'Amethyst & Turquoise Crystal Shrine'), ('seed', 'Gilded Sunheart star-seed')]

def rounded(im, radius=18):
    im = im.convert('RGB')
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, im.size[0] - 1, im.size[1] - 1], radius, fill=255)
    return im, mask

def paste_card(im, x, y, w, h, border=GOLD):
    im = ImageOps.fit(im.convert('RGB'), (w, h), Image.LANCZOS)
    im, mask = rounded(im)
    bg.paste(im, (x, y), mask)
    d.rounded_rectangle([x, y, x + w - 1, y + h - 1], 18, outline=(120, 100, 70), width=2)

cols = 6
margin = 80
gap = 24
cw = (W - 2 * margin - gap * (cols - 1)) // cols

def row_label(y, step, text):
    d.rounded_rectangle([margin, y, margin + 54, y + 40], 10, fill=GOLD)
    d.text((margin + 27, y + 20), step, font=font(24, True), fill=(30, 20, 8), anchor='mm')
    d.text((margin + 70, y + 20), text, font=font(28, True), fill=INK, anchor='lm')

# Row 1: reference images
y1 = 215
row_label(y1, '1', 'Reference images (studio renders) used as Meshy Image-to-3D input')
top1 = y1 + 58
ch = 330
for i, (n, label) in enumerate(names):
    x = margin + i * (cw + gap)
    paste_card(Image.open(f'{ROOT}/meshy-refs/{n}.jpg'), x, top1, cw, ch)
    d.text((x + cw // 2, top1 + ch + 22), label, font=font(21), fill=MUTED, anchor='mm')

# arrows
ay = top1 + ch + 50
for i in range(cols):
    cx = margin + i * (cw + gap) + cw // 2
    d.line([(cx, ay), (cx, ay + 34)], fill=GOLD, width=4)
    d.polygon([(cx - 10, ay + 30), (cx + 10, ay + 30), (cx, ay + 44)], fill=GOLD)

# Row 2: Meshy 3D models (front view = left quarter of the turnaround render)
y2 = ay + 60
row_label(y2, '2', 'Meshy 6 Lite Image-to-3D models (untextured GLB), colours baked from the reference images')
top2 = y2 + 58
for i, (n, label) in enumerate(names):
    x = margin + i * (cw + gap)
    sheet = Image.open(f'/tmp/view/col-{n}.png')
    front = sheet.crop((0, 0, 512, 512))
    # trim background margins a bit by fitting
    paste_card(front, x, top2, cw, ch)
    raw = os.path.getsize(f'{ROOT}/models-raw/{n}.glb') / 1e6
    opt = os.path.getsize(f'{ROOT}/public/models/{n}.glb') / 1e6
    d.text((x + cw // 2, top2 + ch + 22), f'{n}.glb · {raw:.1f} MB → {opt:.2f} MB', font=font(20), fill=MUTED, anchor='mm')

ay2 = top2 + ch + 50
cx = W // 2
d.line([(cx, ay2), (cx, ay2 + 34)], fill=GOLD, width=4)
d.polygon([(cx - 10, ay2 + 30), (cx + 10, ay2 + 30), (cx, ay2 + 44)], fill=GOLD)

# Row 3: in-game
y3 = ay2 + 60
row_label(y3, '3', 'Final in-game renders in Three.js / WebGL (stylized PBR materials, emissive accents, bloom)')
top3 = y3 + 58
shots = [('cover-meshy', 'Cover: title scene'), ('play-meshy-1', 'Gameplay: Lantern-Bearer, Elderwoods, crystal, star-seed'), ('play-meshy-2', 'Close-up: Celestial Reliquary and Frostveil Wraith')]
sw = (W - 2 * margin - gap * 2) // 3
sh = int(sw * 9 / 16)
for i, (s, label) in enumerate(shots):
    x = margin + i * (sw + gap)
    paste_card(Image.open(f'{ROOT}/shots/{s}.png'), x, top3, sw, sh)
    d.text((x + sw // 2, top3 + sh + 22), label, font=font(21), fill=MUTED, anchor='mm')

print('bottom', top3 + sh + 40, 'H', H)
bg.save(f'{ROOT}/shots/meshy-workflow.png', optimize=True)
