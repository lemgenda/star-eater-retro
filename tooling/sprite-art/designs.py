"""Sprite designs as shape lists in a 0..100 box.

Ships and enemies point along +x; bosses face down (+y); projectiles and
collectables are upright. Tones are greyscale albedo 0..1; the game
multiplies its gameplay colour on top. Each part:
  ('poly', points, tone, z)        filled polygon, raised to height z
  ('ell', cx, cy, rx, ry, tone, z) filled ellipse
  ('line', points, width, tone)    panel line or groove (drawn after shading)
  ('glow', cx, cy, rx, ry)         emissive light, unshaded, full white
  ('cut', points)                  hole through the sprite
"""
import math


def mirror_y(pts, axis=50):
    """Mirror points across the horizontal axis y = axis (ships pointing +x)."""
    return [(x, 2 * axis - y) for x, y in pts]


def mirror_x(pts, axis=50):
    """Mirror points across the vertical axis x = axis (bosses facing +y)."""
    return [(2 * axis - x, y) for x, y in pts]


def sym_y(pts):
    """Close a top half (y <= 50) into a full outline mirrored across y = 50."""
    return pts + mirror_y(pts[::-1])


def sym_x(pts):
    """Close a left half (x <= 50) into a full outline mirrored across x = 50."""
    return pts + mirror_x(pts[::-1])


def star(cx, cy, r_out, r_in, n=5, rot=-90):
    pts = []
    for i in range(n * 2):
        r = r_out if i % 2 == 0 else r_in
        a = math.radians(rot + i * 180 / n)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def circle_pts(cx, cy, r, n=24, rot=0.0, jitter=None):
    pts = []
    for i in range(n):
        a = rot + i * 2 * math.pi / n
        rr = r * (1 + (jitter[i % len(jitter)] if jitter else 0))
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return pts


def rect(x0, y0, x1, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def both_y(part_pts):
    """A part and its mirror across y = 50."""
    return [part_pts, mirror_y(part_pts)]


def both_x(part_pts):
    return [part_pts, mirror_x(part_pts)]


# ---------------------------------------------------------------- player
def player_avatar():
    p = []
    for w in both_y([(58, 40), (34, 8), (24, 8), (26, 40)]):
        p.append(('poly', w, 0.72, 0.5))
    for pod in both_y(rect(10, 30, 26, 40)):
        p.append(('poly', pod, 0.6, 0.7))
    p.append(('poly', sym_y([(95, 50), (74, 41), (34, 38), (14, 42)]), 0.86, 1.0))
    p.append(('ell', 70, 50, 10, 5, 0.32, 1.3))
    p.append(('glow', 73, 48.5, 3.5, 1.6))
    for ln in both_y([(40, 44), (62, 44)]):
        p.append(('line', ln, 1.2, 0.35))
    for ln in both_y([(30, 30), (44, 30)]):
        p.append(('line', ln, 1.0, 0.4))
    for g in both_y([(9, 35)]):
        p.append(('glow', g[0][0], g[0][1], 1.8, 3.2))
    return p


def player_decal():
    p = [('poly', rect(34, 47.5, 82, 52.5), 1.0, 1.0)]
    p.append(('poly', [(86, 47), (93, 50), (86, 53)], 1.0, 1.0))
    for w in both_y([(30, 13), (36, 13), (40, 20), (33, 20)]):
        p.append(('poly', w, 1.0, 1.0))
    return p


# ---------------------------------------------------------------- enemies
def enemy_rammer():
    p = []
    for s in both_y([(70, 34), (96, 30), (78, 42)]):
        p.append(('poly', s, 0.8, 0.8))
    for w in both_y([(50, 38), (22, 12), (12, 16), (28, 42)]):
        p.append(('poly', w, 0.62, 0.5))
    p.append(('poly', sym_y([(98, 50), (66, 36), (24, 38), (8, 44)]), 0.82, 1.0))
    p.append(('poly', sym_y([(88, 50), (66, 44), (46, 45)]), 0.55, 1.2))
    p.append(('glow', 60, 50, 5, 3))
    for ln in both_y([(30, 42), (58, 41)]):
        p.append(('line', ln, 1.2, 0.35))
    return p


def enemy_shooter():
    p = []
    for b in both_y(rect(56, 30, 92, 35)):
        p.append(('poly', b, 0.55, 0.9))
    p.append(('ell', 46, 50, 32, 26, 0.74, 0.8))
    p.append(('ell', 48, 50, 18, 14, 0.88, 1.2))
    p.append(('ell', 52, 50, 7, 7, 0.3, 1.4))
    p.append(('glow', 53, 50, 4, 4))
    for a in range(0, 360, 45):
        r = math.radians(a)
        p.append(('line', [(46 + 20 * math.cos(r), 50 + 16 * math.sin(r)),
                           (46 + 30 * math.cos(r), 50 + 24 * math.sin(r))], 1.2, 0.38))
    for g in both_y([(92, 32.5)]):
        p.append(('glow', g[0][0], g[0][1], 2, 2))
    return p


def enemy_destroyer():
    p = []
    for c in both_y(rect(54, 20, 96, 28)):
        p.append(('poly', c, 0.5, 0.9))
    for s in both_y([(70, 34), (52, 6), (24, 6), (16, 34)]):
        p.append(('poly', s, 0.66, 0.6))
    p.append(('poly', sym_y([(86, 40), (60, 32), (14, 32), (6, 40)]), 0.8, 1.0))
    p.append(('poly', rect(28, 40, 64, 60), 0.9, 1.25))
    for ln in [[(30, 46), (62, 46)], [(30, 54), (62, 54)]]:
        p.append(('line', ln, 1.0, 0.4))
    for g in both_y([(12, 38)]):
        p.append(('glow', g[0][0], g[0][1], 2.2, 3))
    p.append(('glow', 76, 50, 4, 4))
    return p


def enemy_beam_shooter():
    p = []
    for f in both_y([(60, 42), (40, 14), (30, 16), (36, 42)]):
        p.append(('poly', f, 0.66, 0.6))
    p.append(('poly', sym_y([(80, 46), (74, 40), (14, 40), (6, 46)]), 0.82, 1.0))
    p.append(('poly', rect(76, 44, 98, 56), 0.5, 0.9))
    p.append(('ell', 52, 50, 12, 8, 0.86, 1.3))
    p.append(('glow', 96, 50, 3, 4))
    p.append(('glow', 52, 50, 5, 3))
    for ln in both_y([(16, 43), (44, 43)]):
        p.append(('line', ln, 1.0, 0.4))
    return p


# ---------------------------------------------------------------- bosses (face +y)
def boss_meteor_commander():
    p = []
    for t in both_x(rect(6, 24, 22, 70)):
        p.append(('poly', t, 0.6, 0.7))
    for m in both_x(rect(10, 70, 18, 92)):
        p.append(('poly', m, 0.5, 0.8))
    p.append(('poly', sym_x([(30, 6), (18, 30), (22, 72), (36, 90), (50, 94)]), 0.82, 1.0))
    p.append(('ell', 50, 48, 18, 22, 0.7, 1.3))
    for j, (cx, cy, r) in enumerate([(44, 40, 5), (56, 52, 4), (46, 58, 3)]):
        p.append(('ell', cx, cy, r, r, 0.45, 1.25))
    p.append(('glow', 50, 80, 5, 6))
    for g in both_x([(14, 90)]):
        p.append(('glow', g[0][0], g[0][1], 3, 3))
    for ln in both_x([(28, 20), (28, 76)]):
        p.append(('line', ln, 1.2, 0.38))
    return p


def boss_skull_reaper():
    p = []
    for h in both_x([(26, 26), (4, 6), (8, 30), (24, 44)]):
        p.append(('poly', h, 0.66, 0.6))
    p.append(('poly', sym_x([(50, 6), (24, 12), (12, 34), (16, 60), (30, 72), (32, 92), (50, 94)]), 0.86, 1.0))
    for e in both_x(circle_pts(36, 46, 9, 16)):
        p.append(('poly', e, 0.18, 1.1))
    for g in both_x([(36, 46)]):
        p.append(('glow', g[0][0], g[0][1], 4, 4))
    p.append(('poly', [(50, 58), (45, 68), (55, 68)], 0.25, 1.1))
    for x in range(36, 66, 6):
        p.append(('line', [(x, 76), (x, 90)], 1.4, 0.3))
    p.append(('line', [(34, 82), (66, 82)], 1.2, 0.35))
    return p


def boss_biohazard_titan():
    p = []
    lobes = [(50, 22), (24, 66), (76, 66)]
    for cx, cy in lobes:
        p.append(('ell', cx, cy, 22, 22, 0.74, 0.8))
    p.append(('ell', 50, 52, 20, 20, 0.88, 1.1))
    for cx, cy in lobes:
        p.append(('ell', cx, cy, 9, 9, 0.3, 1.0))
        p.append(('glow', cx, cy, 4.5, 4.5))
    p.append(('ell', 50, 52, 8, 8, 0.4, 1.3))
    p.append(('glow', 50, 52, 4, 4))
    for i in range(12):
        a = i * math.pi / 6
        p.append(('line', [(50 + 11 * math.cos(a), 52 + 11 * math.sin(a)),
                           (50 + 19 * math.cos(a), 52 + 19 * math.sin(a))], 1.0, 0.4))
    return p


def boss_the_machine():
    p = []
    for a in both_x(rect(4, 30, 20, 76)):
        p.append(('poly', a, 0.6, 0.7))
    for g in both_x(rect(8, 76, 16, 96)):
        p.append(('poly', g, 0.45, 0.8))
    p.append(('poly', rect(20, 10, 80, 84), 0.8, 1.0))
    p.append(('poly', rect(30, 18, 70, 46), 0.62, 1.2))
    p.append(('poly', rect(36, 58, 64, 92), 0.7, 1.15))
    for t in both_x(rect(26, 52, 34, 70)):
        p.append(('poly', t, 0.9, 1.3))
    p.append(('glow', 50, 32, 12, 3))
    for v in range(62, 90, 6):
        p.append(('line', [(38, v), (62, v)], 1.0, 0.38))
    for g in both_x([(12, 94)]):
        p.append(('glow', g[0][0], g[0][1], 3, 2))
    for r in [(24, 14), (76, 14), (24, 80), (76, 80)]:
        p.append(('ell', r[0], r[1], 1.6, 1.6, 0.35, 1.05))
    return p


def boss_cosmic_horror():
    p = []
    for i in range(8):
        a = math.radians(22.5 + i * 45)
        base = (50 + 22 * math.cos(a), 46 + 22 * math.sin(a))
        mid = (50 + 36 * math.cos(a + 0.25), 46 + 36 * math.sin(a + 0.25))
        tip = (50 + 47 * math.cos(a - 0.1), 46 + 47 * math.sin(a - 0.1))
        n = (-math.sin(a) * 7, math.cos(a) * 7)
        p.append(('poly', [(base[0] + n[0], base[1] + n[1]), (mid[0] + n[0] * 0.6, mid[1] + n[1] * 0.6), tip,
                           (mid[0] - n[0] * 0.6, mid[1] - n[1] * 0.6), (base[0] - n[0], base[1] - n[1])], 0.6, 0.6))
    jit = [0.0, 0.08, -0.04, 0.06, -0.06, 0.04, 0.09, -0.03]
    p.append(('poly', circle_pts(50, 44, 30, 32, jitter=jit), 0.78, 1.0))
    p.append(('ell', 50, 44, 15, 11, 0.95, 1.2))
    p.append(('ell', 50, 44, 6, 9, 0.15, 1.3))
    p.append(('glow', 50, 44, 2.5, 5))
    for cx, cy in [(32, 30), (68, 30), (30, 56), (70, 56)]:
        p.append(('ell', cx, cy, 4, 4, 0.92, 1.1))
        p.append(('ell', cx, cy, 1.8, 1.8, 0.15, 1.15))
    return p


# ---------------------------------------------------------------- projectiles
def projectile_burst():
    p = [('poly', star(50, 50, 46, 20, 8, rot=0), 0.85, 0.8)]
    p.append(('ell', 50, 50, 22, 22, 0.95, 1.1))
    p.append(('glow', 50, 50, 14, 14))
    return p


def _rock(seed, r):
    jit = [((seed * 37 + i * 53) % 19) / 19 * 0.26 - 0.13 for i in range(14)]
    return circle_pts(50, 50, r, 14, rot=seed, jitter=jit)


def projectile_meteor():
    p = [('poly', _rock(1, 40), 0.72, 1.0)]
    for cx, cy, r in [(40, 40, 8), (60, 56, 6), (48, 64, 4)]:
        p.append(('ell', cx, cy, r, r, 0.45, 0.85))
    p.append(('glow', 34, 30, 4, 3))
    return p


def projectile_big_meteor():
    p = [('poly', _rock(3, 46), 0.7, 1.0)]
    for cx, cy, r in [(36, 38, 10), (62, 44, 8), (52, 66, 7), (30, 62, 5)]:
        p.append(('ell', cx, cy, r, r, 0.42, 0.85))
    for ln in [[(20, 50), (34, 54), (40, 70)], [(66, 24), (72, 36)]]:
        p.append(('line', ln, 1.4, 0.3))
    return p


# ---------------------------------------------------------------- collectables (upright)
def c_star():
    return [('poly', star(50, 53, 46, 20), 0.9, 1.0),
            ('poly', star(50, 53, 22, 10), 1.0, 1.3),
            ('glow', 50, 53, 6, 6)]


def c_red_rocket():
    p = []
    for f in both_x([(36, 64), (22, 86), (38, 82)]):
        p.append(('poly', f, 0.62, 0.6))
    p.append(('poly', sym_x([(50, 4), (40, 22), (36, 50), (38, 82), (50, 84)]), 0.88, 1.0))
    p.append(('ell', 50, 38, 6, 6, 0.3, 1.2))
    p.append(('glow', 51, 37, 3, 3))
    p.append(('line', [(38, 60), (62, 60)], 1.2, 0.4))
    p.append(('glow', 50, 90, 6, 7))
    return p


def c_azure_bomb():
    return [('poly', rect(44, 6, 56, 20), 0.55, 0.9),
            ('ell', 50, 56, 38, 38, 0.82, 1.0),
            ('ell', 50, 56, 22, 22, 0.66, 1.15),
            ('line', [(50, 20), (50, 92)], 1.4, 0.4),
            ('line', [(14, 56), (86, 56)], 1.4, 0.4),
            ('glow', 50, 56, 7, 7), ('glow', 36, 40, 3, 3)]


def c_star_blaster():
    return [('poly', rect(8, 30, 82, 46), 0.82, 1.0),
            ('poly', rect(80, 33, 96, 43), 0.6, 0.9),
            ('poly', [(28, 46), (46, 46), (40, 84), (24, 84)], 0.7, 0.9),
            ('poly', rect(44, 46, 56, 62), 0.55, 0.8),
            ('line', [(14, 38), (70, 38)], 1.2, 0.4),
            ('glow', 94, 38, 3, 4),
            ('poly', star(64, 38, 8, 3.5), 1.0, 1.3)]


def _bullet(cx, top, w, h, z=1.0):
    p = [('poly', [(cx - w / 2, top + h * 0.3), (cx, top), (cx + w / 2, top + h * 0.3),
                   (cx + w / 2, top + h), (cx - w / 2, top + h)], 0.9, z)]
    p.append(('poly', rect(cx - w / 2, top + h * 0.62, cx + w / 2, top + h), 0.62, z + 0.15))
    p.append(('line', [(cx - w / 2, top + h * 0.62), (cx + w / 2, top + h * 0.62)], 1.0, 0.35))
    return p


def c_bullet():
    return _bullet(50, 6, 26, 88)


def c_bullet_pack():
    return _bullet(26, 16, 18, 72) + _bullet(50, 8, 18, 80, 1.1) + _bullet(74, 16, 18, 72)


def c_ammo_storage():
    p = [('poly', rect(8, 30, 92, 90), 0.72, 1.0),
         ('poly', rect(8, 22, 92, 34), 0.86, 1.2)]
    for x in (24, 50, 76):
        p.append(('poly', [(x - 6, 22), (x, 6), (x + 6, 22)], 0.92, 1.25))
    p.append(('line', [(8, 60), (92, 60)], 1.2, 0.4))
    p.append(('poly', rect(40, 50, 60, 70), 0.5, 1.2))
    for r in [(14, 40), (86, 40), (14, 82), (86, 82)]:
        p.append(('ell', r[0], r[1], 2, 2, 0.4, 1.1))
    return p


def c_welding_set():
    return [('poly', [(14, 82), (54, 42), (64, 52), (24, 92)], 0.7, 1.0),
            ('poly', [(52, 40), (68, 24), (80, 36), (64, 52)], 0.88, 1.2),
            ('poly', [(66, 26), (84, 8), (92, 16), (78, 34)], 0.55, 1.1),
            ('glow', 90, 10, 6, 6),
            ('line', [(22, 82), (50, 54)], 1.2, 0.4)]


def c_hull_plate():
    p = [('poly', [(14, 10), (86, 10), (92, 20), (92, 80), (80, 92), (20, 92), (8, 80), (8, 20)], 0.78, 1.0),
         ('poly', rect(24, 26, 76, 76), 0.86, 1.2)]
    for r in [(16, 18), (84, 18), (16, 84), (84, 84), (50, 18), (50, 84), (16, 50), (84, 50)]:
        p.append(('ell', r[0], r[1], 2.6, 2.6, 0.5, 1.15))
    p.append(('line', [(24, 51), (76, 51)], 1.2, 0.45))
    return p


def c_shield_upgrade():
    pts = sym_x([(50, 6), (14, 18), (16, 56), (32, 80), (50, 94)])
    inner = sym_x([(50, 18), (26, 26), (28, 54), (38, 72), (50, 82)])
    return [('poly', pts, 0.82, 1.0), ('poly', inner, 0.62, 1.15),
            ('poly', [(50, 30), (46, 50), (56, 46), (50, 70)], 1.0, 1.3), ('glow', 50, 50, 4, 8)]


def _battery(x0, x1, y0, y1, z=1.0):
    return [('poly', rect(x0, y0, x1, y1), 0.78, z),
            ('poly', rect((x0 + x1) / 2 - (x1 - x0) * 0.2, y0 - 6, (x0 + x1) / 2 + (x1 - x0) * 0.2, y0), 0.55, z),
            ('glow', (x0 + x1) / 2, y0 + (y1 - y0) * 0.62, (x1 - x0) * 0.3, (y1 - y0) * 0.28),
            ('line', [(x0, y0 + (y1 - y0) * 0.3), (x1, y0 + (y1 - y0) * 0.3)], 1.0, 0.4)]


def c_battery_pack():
    return _battery(28, 72, 16, 92)


def c_battery_bank():
    return _battery(6, 34, 24, 92) + _battery(36, 64, 16, 92, 1.1) + _battery(66, 94, 24, 92)


def _token(arrow_up):
    p = [('ell', 50, 50, 44, 44, 0.84, 1.0), ('ell', 50, 50, 34, 34, 0.66, 1.15)]
    if arrow_up:
        arrow = [(50, 22), (72, 46), (58, 46), (58, 76), (42, 76), (42, 46), (28, 46)]
    else:
        arrow = [(50, 78), (72, 54), (58, 54), (58, 24), (42, 24), (42, 54), (28, 54)]
    p.append(('poly', arrow, 1.0, 1.3))
    for i in range(16):
        a = i * math.pi / 8
        p.append(('line', [(50 + 40 * math.cos(a), 50 + 40 * math.sin(a)),
                           (50 + 44 * math.cos(a), 50 + 44 * math.sin(a))], 1.0, 0.45))
    return p


def c_structural_element():
    """A riveted girder: an I-beam with diagonal bracing."""
    p = [('poly', rect(8, 14, 92, 28), 0.84, 1.1),
         ('poly', rect(8, 72, 92, 86), 0.84, 1.1),
         ('poly', rect(42, 28, 58, 72), 0.7, 1.0),
         ('poly', [(14, 28), (24, 28), (44, 72), (34, 72)], 0.62, 0.9),
         ('poly', [(76, 28), (86, 28), (66, 72), (56, 72)], 0.62, 0.9)]
    for x in (16, 34, 50, 66, 84):
        p.append(('ell', x, 21, 2.4, 2.4, 0.45, 1.2))
        p.append(('ell', x, 79, 2.4, 2.4, 0.45, 1.2))
    return p


def c_armour_plate():
    """Layered armour: two offset bevelled plates and a raised boss."""
    outer = [(20, 8), (80, 8), (92, 24), (92, 66), (50, 94), (8, 66), (8, 24)]
    inner = [(28, 20), (72, 20), (80, 30), (80, 60), (50, 80), (20, 60), (20, 30)]
    return [('poly', outer, 0.66, 1.0), ('poly', inner, 0.84, 1.2),
            ('ell', 50, 46, 10, 10, 0.95, 1.35),
            ('line', [(20, 30), (80, 30)], 1.0, 0.4),
            ('line', [(50, 56), (50, 80)], 1.0, 0.4)]


def c_shield_generator():
    """A generator core between two emitter rings."""
    p = [('poly', rect(30, 20, 70, 80), 0.72, 1.0),
         ('ell', 50, 20, 30, 10, 0.88, 1.2),
         ('ell', 50, 80, 30, 10, 0.88, 1.2),
         ('ell', 50, 50, 14, 14, 0.5, 1.1),
         ('glow', 50, 50, 8, 8)]
    for y in (36, 64):
        p.append(('line', [(30, y), (70, y)], 1.0, 0.4))
    return p


def c_engine_parts():
    """A thruster nozzle with a gear behind it."""
    gear = circle_pts(36, 40, 28, n=24, jitter=[0.2 if i % 2 else 0 for i in range(24)])
    return [('poly', gear, 0.66, 0.9),
            ('ell', 36, 40, 10, 10, 0.45, 1.0),
            ('poly', [(52, 44), (78, 36), (94, 26), (94, 90), (78, 80), (52, 72)], 0.86, 1.15),
            ('line', [(78, 36), (78, 80)], 1.2, 0.4),
            ('glow', 92, 58, 4, 22)]


def c_star_energy():
    """A star inside an energy drop."""
    drop = sym_x([(50, 4), (30, 34), (16, 58), (20, 78), (34, 92), (50, 96)])
    return [('poly', drop, 0.74, 1.0),
            ('poly', star(50, 62, 24, 10), 1.0, 1.3),
            ('glow', 50, 62, 6, 6)]


def c_alien_laser():
    """An alien emitter: a curved barrel with three prongs."""
    body = [(10, 58), (30, 40), (60, 36), (80, 44), (80, 60), (60, 66), (30, 66)]
    p = [('poly', body, 0.8, 1.0),
         ('poly', [(80, 44), (96, 30), (92, 48)], 0.62, 1.1),
         ('poly', [(80, 52), (98, 52), (80, 56)], 0.62, 1.1),
         ('poly', [(80, 60), (96, 74), (92, 56)], 0.62, 1.1),
         ('ell', 46, 52, 8, 8, 0.4, 1.2),
         ('glow', 46, 52, 4, 4), ('glow', 96, 52, 3, 3),
         ('line', [(30, 52), (36, 52)], 1.2, 0.4)]
    return p


SPRITES = {
    'player-avatar': player_avatar,
    'player-decal': player_decal,
    'projectile-burst': projectile_burst,
    'projectile-meteor': projectile_meteor,
    'projectile-big-meteor': projectile_big_meteor,
    'boss-meteor-commander': boss_meteor_commander,
    'boss-skull-reaper': boss_skull_reaper,
    'boss-biohazard-titan': boss_biohazard_titan,
    'boss-the-machine': boss_the_machine,
    'boss-cosmic-horror': boss_cosmic_horror,
    'collectable-gold-star': c_star,
    'collectable-green-star': c_star,
    'collectable-blue-star': c_star,
    'collectable-purple-star': c_star,
    'collectable-red-rocket': c_red_rocket,
    'collectable-azure-bomb': c_azure_bomb,
    'collectable-star-blaster': c_star_blaster,
    'collectable-bullet': c_bullet,
    'collectable-bullet-pack': c_bullet_pack,
    'collectable-ammo-storage': c_ammo_storage,
    'collectable-welding-set': c_welding_set,
    'collectable-hull-plate': c_hull_plate,
    'collectable-shield-upgrade': c_shield_upgrade,
    'collectable-battery-pack': c_battery_pack,
    'collectable-battery-bank': c_battery_bank,
    'collectable-save-token': lambda: _token(False),
    'collectable-load-token': lambda: _token(True),
    'collectable-structural-element': c_structural_element,
    'collectable-armour-plate': c_armour_plate,
    'collectable-shield-generator': c_shield_generator,
    'collectable-engine-parts': c_engine_parts,
    'collectable-star-energy': c_star_energy,
    'collectable-alien-laser': c_alien_laser,
}
for shape, fn in [('rammer', enemy_rammer), ('shooter', enemy_shooter),
                  ('destroyer', enemy_destroyer), ('beam-shooter', enemy_beam_shooter)]:
    for colour in ('teal', 'silver', 'blue', 'pink'):
        SPRITES[f'enemy-{shape}-{colour}'] = fn
