"""Contact sheet: each sprite tinted (multiply) with a game colour, on the arena background."""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageChops
COL = {'teal':'#20b2aa','silver':'#c0c0c0','blue':'#1e90ff','pink':'#ff69b4'}
PICK = {'collectable-gold-star':'#ffd700','collectable-green-star':'#32cd32','collectable-blue-star':'#1e90ff',
 'collectable-purple-star':'#c77dff','collectable-red-rocket':'#ff5533','collectable-azure-bomb':'#00bfff',
 'collectable-star-blaster':'#ff9f1c','collectable-bullet':'#ffb347','collectable-ammo-storage':'#e0a060',
 'collectable-bullet-pack':'#ffc870','collectable-welding-set':'#7fffd4','collectable-hull-plate':'#b0c4de',
 'collectable-shield-upgrade':'#66ccff','collectable-battery-pack':'#ff7ae0','collectable-battery-bank':'#d65cff',
 'collectable-save-token':'#a3e635','collectable-load-token':'#f9a8d4','player-avatar':'#daa520','player-decal':'#ffffff',
 'projectile-burst':'#ff6b6b','projectile-meteor':'#ff9f43','projectile-big-meteor':'#ff7f11',
 'boss-meteor-commander':'#ff8c42','boss-skull-reaper':'#e0e0e0','boss-biohazard-titan':'#7cfc00','boss-the-machine':'#9aa7b8','boss-cosmic-horror':'#c77dff'}
def colour(n):
    for k,v in COL.items():
        if n.endswith(k): return v
    return PICK.get(n,'#ffffff')
def tint(img, hexc, size, smooth):
    img = img.convert('RGBA').resize((size,size), Image.LANCZOS if smooth else Image.NEAREST)
    c = Image.new('RGBA', img.size, hexc)
    rgb = ImageChops.multiply(img.convert('RGB'), c.convert('RGB'))
    rgb.putalpha(img.getchannel('A'))
    return rgb
out = Path(sys.argv[1]); style = sys.argv[2]; ext = 'png' if style=='retro' else 'webp'
names = sorted(p.stem for p in (out/style).glob('*.'+ext))
cell = 112; cols = 9; rows = (len(names)+cols-1)//cols
sheet = Image.new('RGBA', (cols*cell, rows*cell+30), '#0b0d1a')
d = ImageDraw.Draw(sheet); d.text((8,8), f'{style} style, tinted with game colours', fill='#cfd6ff')
for i,n in enumerate(names):
    x,y = (i%cols)*cell, (i//cols)*cell+30
    size = 104 if n.startswith('boss-') else 88
    if n == 'player-decal':
        base = tint(Image.open(out/style/f'player-avatar.{ext}'), '#daa520', size, style!='retro')
        sheet.alpha_composite(base, (x+(cell-size)//2, y+4))
    t = tint(Image.open(out/style/f'{n}.{ext}'), colour(n), size, style!='retro')
    sheet.alpha_composite(t, (x+(cell-size)//2, y+4 if size<cell-10 else y+2))
sheet.convert('RGB').save(out/f'sheet-{style}.png')
