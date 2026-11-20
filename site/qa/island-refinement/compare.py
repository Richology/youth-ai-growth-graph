"""Pair original reference crops with unmodified browser captures; keep colour intact."""
from pathlib import Path
import sys
from PIL import Image, ImageDraw, ImageFont, ImageOps

out = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent
reference = Image.open(out.parent / 'acceptance-20261119/reference.png').convert('RGB')
fontpath = '/System/Library/Fonts/STHeiti Light.ttc'
font = ImageFont.truetype(fontpath, 28)
small = ImageFont.truetype(fontpath, 22)
bg, ink = '#f7f5f0', '#282821'
width, margin, gap = 800, 24, 16

def surface(height):
    return Image.new('RGB', (2*width + 2*margin + gap, height), bg)

def pair(sheet, y, left, right, height):
    for i, img in enumerate((left, right)):
        img = ImageOps.fit(img, (width, height), method=Image.Resampling.LANCZOS)
        sheet.paste(img, (margin+i*(width+gap), y))

def titles(sheet, left, right):
    draw = ImageDraw.Draw(sheet)
    for i, label in enumerate((left,right)):
        draw.text((margin+i*(width+gap),17),label,font=font,fill=ink)

home = Image.open(out/'homepage.jpg')
sheet=surface(574)
titles(sheet,'参考图','同方向首屏 · Chrome 实测')
pair(sheet,56,reference,home,500)
sheet.save(out/'overview-comparison.jpg',quality=94,subsampling=0)

# The screen crops are specified on an 800px-wide contact proof of the raw
# 2400px browser image. Multiply by its real pixel ratio before cropping.
details=[
    ('岩壁 · 瀑布右岸','rock',(945,118,1249,289),(473,110,612,188)),
    ('松冠 · 左后山顶','pine',(363,0,703,191),(306,62,468,153)),
    ('桥石 · 拱券与桥面','bridge',(621,360,962,552),(348,199,569,323)),
]
if (out/'detail-crops.json').exists():
    import json
    crops=json.loads((out/'detail-crops.json').read_text())
    details=[(label,key,ref,crops[key]) for label,key,ref,_ in details]
sheet=surface(56+len(details)*397+16)
titles(sheet,'参考图局部','同方向滚轮放大 · Chrome 实测')
draw=ImageDraw.Draw(sheet)
for row,(label,key,left,right) in enumerate(details):
    y=56+row*397
    draw.text((margin,y),label,font=small,fill=ink)
    raw=Image.open(out/(key+'.jpg'))
    scale=raw.width/800
    actual=raw.crop(tuple(round(n*scale) for n in right))
    # Preserve the full crop, including the tree silhouette and stone edges.
    for col,crop in enumerate((reference.crop(left),actual)):
        pane=ImageOps.contain(crop,(width,352),method=Image.Resampling.LANCZOS)
        sheet.paste(pane,(margin+col*(width+gap)+(width-pane.width)//2,y+33))
sheet.save(out/'detail-comparison.jpg',quality=95,subsampling=0)

if not (out/'qa/live/default.jpg').exists():
    sys.exit(0)
live=Image.open(out/'qa/live/default.jpg')
sheet=surface(574)
titles(sheet,'线上版本 · 实测','本轮版本 · 实测')
pair(sheet,56,live,home,500)
sheet.save(out/'live-comparison.jpg',quality=94,subsampling=0)
