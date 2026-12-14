"""Render the sprite designs in two styles.

Retro: pixel art on a small grid, hard edges, 1 px dark outline, four
shade levels. Modern: flat 2D cel shading in three light bands with a
clean outline, for the sprites that were generic icons. Futuristic: smooth shaded metal with bevels, specular
light, panel grooves and emissive lights. Both are greyscale; the game
multiplies its gameplay colour on top.

usage: python render.py OUT_DIR [retro|modern|futuristic]
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

from designs import SPRITES

LIGHT = np.array([-0.55, -0.65, 0.52])
LIGHT = LIGHT / np.linalg.norm(LIGHT)


def _scale(pts, res):
    k = res / 100.0
    return [(x * k, y * k) for x, y in pts]


def _mask(part, res):
    img = Image.new('L', (res, res), 0)
    d = ImageDraw.Draw(img)
    kind = part[0]
    if kind == 'poly' or kind == 'cut':
        d.polygon(_scale(part[1], res), fill=255)
    elif kind in ('ell', 'glow'):
        cx, cy, rx, ry = part[1:5]
        k = res / 100.0
        d.ellipse([(cx - rx) * k, (cy - ry) * k, (cx + rx) * k, (cy + ry) * k], fill=255)
    return np.asarray(img, dtype=np.float32) / 255.0


def build(name, res, bevel):
    """Albedo, height, alpha, groove and glow maps at res x res."""
    parts = SPRITES[name]()
    alpha = np.zeros((res, res), np.float32)
    albedo = np.zeros((res, res), np.float32)
    height = np.zeros((res, res), np.float32)
    grooves = np.zeros((res, res), np.float32)
    glow = np.zeros((res, res), np.float32)
    for part in parts:
        kind = part[0]
        if kind in ('poly', 'ell'):
            m = _mask(part, res)
            tone, z = (part[2], part[3]) if kind == 'poly' else (part[5], part[6])
            dist = ndimage.distance_transform_edt(m > 0.5)
            t = np.clip(dist / (bevel * res / 100.0), 0, 1)
            h = z * (0.55 + 0.45 * (t * t * (3 - 2 * t)))
            cover = m > 0.5
            albedo = np.where(cover, tone, albedo)
            height = np.where(cover, h, height)
            alpha = np.maximum(alpha, m)
        elif kind == 'cut':
            m = _mask(part, res)
            alpha = alpha * (1 - m)
        elif kind == 'line':
            img = Image.new('L', (res, res), 0)
            ImageDraw.Draw(img).line(_scale(part[1], res), fill=255, width=max(1, round(part[2] * res / 100.0)))
            m = np.asarray(img, dtype=np.float32) / 255.0
            grooves = np.maximum(grooves, m * (1 - part[3]))
        elif kind == 'glow':
            glow = np.maximum(glow, _mask(part, res))
    return albedo, height, alpha, grooves, glow


def shade(height, res, strength):
    gy, gx = np.gradient(ndimage.gaussian_filter(height, res / 160.0))
    k = strength * res / 100.0
    n = np.dstack([-gx * k, -gy * k, np.ones_like(height)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    diffuse = np.clip(n @ LIGHT, 0, 1)
    half = LIGHT + np.array([0, 0, 1.0])
    half /= np.linalg.norm(half)
    spec = np.clip(n @ half, 0, 1) ** 24
    return diffuse, spec


def futuristic(name, res=256):
    big = res * 2
    albedo, height, alpha, grooves, glow = build(name, big, bevel=6)
    diffuse, spec = shade(height, big, strength=9)
    lum = albedo * (0.38 + 0.72 * diffuse) + 0.45 * spec
    # A soft top-to-bottom sheen, as on polished hull metal.
    ys = np.linspace(1.08, 0.9, big)[:, None]
    lum = lum * ys
    lum = lum * (1 - 0.75 * grooves)
    # Dark rim where the silhouette meets space.
    inner = ndimage.binary_erosion(alpha > 0.5, iterations=max(1, big // 128))
    rim = (alpha > 0.5) & ~inner
    lum = np.where(rim, lum * 0.35, lum)
    # Emissive lights with a bloom that spills past the hull.
    bloom = ndimage.gaussian_filter(glow, big / 60.0)
    lum = np.maximum(lum, glow)
    lum = lum + 0.6 * bloom * (1 - glow)
    a = np.clip(np.maximum(alpha, np.clip(bloom * 1.6, 0, 1) * 0.85), 0, 1)
    out = np.dstack([np.clip(lum, 0, 1)] * 3 + [a])
    img = Image.fromarray((out * 255).astype(np.uint8), 'RGBA')
    return img.resize((res, res), Image.LANCZOS)


# Sprites whose Modern art replaced a generic icon (Stage 10). The other
# collectables keep today's drawn art in Modern.
MODERN = [n for n in SPRITES if n.startswith(('player-', 'enemy-', 'boss-', 'projectile-'))] + [
    'collectable-gold-star', 'collectable-green-star', 'collectable-blue-star',
    'collectable-purple-star', 'collectable-red-rocket', 'collectable-azure-bomb',
]
BANDS = np.array([0.6, 0.82, 1.0])


def modern(name, res=128):
    """Flat 2D cel shading: three light bands, panel lines, lights and a clean outline."""
    big = res * 4
    albedo, height, alpha, grooves, glow = build(name, big, bevel=9)
    diffuse, spec = shade(height, big, strength=6)
    band = BANDS[np.clip(np.digitize(diffuse, [0.45, 0.8]), 0, 2)]
    lum = albedo * band
    lum = np.where(spec > 0.55, np.maximum(lum, 0.97), lum)
    lum = lum * (1 - 0.55 * grooves)
    lum = np.where(glow > 0.5, 1.0, lum)
    body = alpha > 0.5
    outline = ndimage.binary_dilation(body, iterations=max(2, big // 64)) & ~body
    lum = np.where(outline, 0.14, lum)
    a = (body | outline).astype(np.float32)
    out = np.dstack([np.clip(lum, 0, 1)] * 3 + [a])
    img = Image.fromarray((out * 255).astype(np.uint8), 'RGBA')
    return img.resize((res, res), Image.LANCZOS)


LEVELS = np.array([0.22, 0.42, 0.62, 0.82, 1.0])


def retro(name, grid):
    sup = grid * 8
    albedo, height, alpha, grooves, glow = build(name, sup, bevel=10)
    diffuse, _ = shade(height, sup, strength=7)
    lum = albedo * (0.45 + 0.62 * diffuse)
    lum = lum * (1 - 0.8 * grooves)
    lum = np.where(glow > 0.5, 1.0, lum)

    def down(x):
        return x.reshape(grid, 8, grid, 8).mean(axis=(1, 3))

    a = down(alpha) > 0.45
    g = down(lum)
    gl = down(glow) > 0.35
    q = LEVELS[np.abs(g[..., None] - LEVELS[None, None, :]).argmin(axis=2)]
    q = np.where(gl, 1.0, q)
    # 1 px outline in the darkest level around the silhouette.
    outline = ndimage.binary_dilation(a, structure=np.ones((3, 3))) & ~a
    lum_px = np.where(a, q, np.where(outline, 0.1, 0))
    alpha_px = (a | outline).astype(np.float32)
    out = np.dstack([lum_px] * 3 + [alpha_px])
    return Image.fromarray((out * 255).astype(np.uint8), 'RGBA')


# Arena units per Retro pixel: PIXEL_GRID.retro in shared/visual-styles.ts.
# The game draws the whole arena on this grid (Stage 9), so each Retro
# sprite is made at the size it is drawn, one sprite pixel per grid cell.
PIXEL = 2
DATA = Path(__file__).resolve().parents[2] / 'data'


def _json(name):
    return json.loads((DATA / name).read_text(encoding='utf8'))


def draw_sizes():
    """Largest size, in arena units, at which each sprite is drawn."""
    sizes = {}

    def put(sprite, size):
        sizes[sprite] = max(sizes.get(sprite, 0), size)

    game = _json('game.json')
    for enemy in _json('enemies.json')['enemies']:
        put(enemy['sprite'], enemy['size'])
    for boss in _json('bosses.json')['bosses']:
        put(boss['sprite'], boss['size'])
    put('player-avatar', game['player']['size'])
    put('player-decal', game['player']['size'])
    for item in game['collectables']['kinds'].values():
        if isinstance(item, dict) and 'sprite' in item:
            put(item['sprite'], item['radius'] * 2.4)
    radii = game['projectiles']
    for kind in ('burst', 'meteor', 'bigMeteor'):
        put('projectile-' + ''.join('-' + c.lower() if c.isupper() else c for c in kind), radii[kind + 'Radius'] * 2.4)
    return sizes


def grid_of(name, sizes):
    if name in sizes:
        # Halves round up, as Math.round does in the game's sprite cache.
        return max(8, math.floor(sizes[name] / PIXEL + 0.5))
    return 16


def main():
    out = Path(sys.argv[1])
    only = sys.argv[2] if len(sys.argv) > 2 else None
    sizes = draw_sizes()
    (out / 'retro').mkdir(parents=True, exist_ok=True)
    (out / 'futuristic').mkdir(parents=True, exist_ok=True)
    (out / 'modern').mkdir(parents=True, exist_ok=True)
    for name in SPRITES:
        if only in (None, 'modern') and name in MODERN:
            res = 192 if name.startswith('boss-') else 128
            modern(name, res).save(out / 'modern' / f'{name}.webp', lossless=True, quality=100, method=6)
        if only in (None, 'retro'):
            retro(name, grid_of(name, sizes)).save(out / 'retro' / f'{name}.png', optimize=True)
        if only in (None, 'futuristic'):
            res = 384 if name.startswith('boss-') else 256
            futuristic(name, res).save(out / 'futuristic' / f'{name}.webp', lossless=True, quality=100, method=6)
        print(name)


if __name__ == '__main__':
    main()
