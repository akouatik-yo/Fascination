"""Les objets du manoir : bibliothèque réutilisable (Blender, module bpy).

Convention : chaque fonction `nom(**k)` rend un VIDE parent, à l'origine, face vers -Y, en mètres.
 - posé au sol (ou sur un meuble) : l'origine est sous l'objet ;
 - accroché au mur (cadre, applique) : l'origine est sur le mur (plan y = 0), l'objet avance vers -Y ;
 - pendu (lustre, crocodile) : l'origine est au point d'accroche, l'objet pend vers -Z.
`graine` change les irrégularités (guingois). Les flammes ne sont PAS modélisées : ce sont des vides
dont le nom commence par « flamme » (propriétés `taille` en mètres et `groupe`). Les lampes portent
`lightgroup` = 'bougies' ou 'lampe' (à déclarer dans le view layer par la scène).
Pour répéter un objet sans alourdir la scène : `copier(racine, ...)` (maillages liés).

Liste : voir NOMS en bas de fichier.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import objets_matieres as M

TAU = math.tau


# ---------------------------------------------------------------- outils

def _lier(o):
    bpy.context.scene.collection.objects.link(o)
    return o


def _racine(nom):
    e = _lier(bpy.data.objects.new(nom, None))
    e.empty_display_size = 0.1
    return e


def _attacher(o, p):
    o.parent = p
    return o


def _teinte(me):
    """Nuance propre à chaque pièce (attribut « teinte » des matières du hall)."""
    a = me.attributes.new('teinte', 'FLOAT', 'POINT')
    t = 0.35 + 0.45 * ((len(me.vertices) * 0.137 + sum(me.vertices[0].co) * 7.31) % 1.0)
    a.data.foreach_set('value', [t] * len(me.vertices))


def _maille(nom, v, f, mat, parent, lisse=True, angle=42, col=None, lueur=None, recalc=True):
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(p) for p in v], [], f)
    if recalc:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
    if lisse:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(angle))
    if col is not None:
        a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', [x for c in col for x in (c[0], c[1], c[2], 1.0)])
    if lueur is not None:
        a = me.attributes.new('lueur', 'FLOAT', 'POINT')
        a.data.foreach_set('value', list(lueur))
    me.materials.append(mat)
    _teinte(me)
    o = _lier(bpy.data.objects.new(nom, me))
    return _attacher(o, parent)


def _boite(parent, mat, dim, pos=(0, 0, 0), chanfrein=0.006, seg=2, rot=(0, 0, 0), nom='boite', taper=1.0):
    """Boîte chanfreinée centrée sur `pos` ; `taper` = largeur du haut / largeur du bas."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        k = taper if v.co.z > 0 else 1.0
        v.co = Vector((v.co.x * dim[0] * k, v.co.y * dim[1] * k, v.co.z * dim[2]))
    c = min(chanfrein, min(dim) * 0.45)
    if c > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=c, segments=seg, profile=0.6, affect='EDGES')
    mx = Matrix.Translation(pos) @ Euler(rot).to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=mx, verts=bm.verts)
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(50))
    me.materials.append(mat)
    _teinte(me)
    return _attacher(_lier(bpy.data.objects.new(nom, me)), parent)


def _tour(parent, mat, profil, seg=24, pos=(0, 0, 0), ech=(1, 1, 1), nom='tour', rot=(0, 0, 0),
          fond=True, angle=42, col=None, module=None):
    """Tournage autour de Z d'un profil [(r, z), ...]. `module(theta, i)` multiplie le rayon."""
    v, f, cols = [], [], []
    n = len(profil)
    for i, (r, z) in enumerate(profil):
        for j in range(seg):
            t = TAU * j / seg
            k = module(t, i) if module else 1.0
            v.append((r * k * math.cos(t) * ech[0], r * k * math.sin(t) * ech[1], z * ech[2]))
            if col:
                cols.append(col(t, i))
    for i in range(n - 1):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            f.append((a, b, b + seg, a + seg))
    if fond:
        if profil[0][0] > 1e-5:
            f.append(tuple(range(seg - 1, -1, -1)))
        if profil[-1][0] > 1e-5:
            f.append(tuple(range((n - 1) * seg, n * seg)))
    o = _maille(nom, v, f, mat, parent, angle=angle, col=cols if col else None)
    o.location = pos
    o.rotation_euler = rot
    return o


def _catmull(pts, n):
    """Courbe lisse passant par les points ; rend n points."""
    p = [Vector(q) for q in pts]
    if len(p) == 2:
        return [p[0].lerp(p[1], i / (n - 1)) for i in range(n)]
    p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]
    m = len(p) - 3
    r = []
    for i in range(n):
        u = i / (n - 1) * m
        k = min(int(u), m - 1)
        t = u - k
        a, b, c, d = p[k:k + 4]
        r.append(0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                        + (-a + 3 * b - 3 * c + d) * t ** 3))
    return r


def _interp(table, u):
    """Interpolation linéaire dans [(u, valeur), ...] ou liste régulière."""
    if not isinstance(table[0], (tuple, list)):
        table = [(i / (len(table) - 1), v) for i, v in enumerate(table)]
    if u <= table[0][0]:
        return table[0][1]
    for (a, x), (b, y) in zip(table, table[1:]):
        if u <= b:
            return x + (y - x) * (u - a) / (b - a)
    return table[-1][1]


def _reperes(pts):
    """Repères à torsion minimale le long d'une courbe."""
    tg = []
    for i in range(len(pts)):
        d = pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]
        tg.append(d.normalized() if d.length > 1e-9 else Vector((0, 0, 1)))
    ref = Vector((0, 0, 1)) if abs(tg[0].z) < 0.9 else Vector((1, 0, 0))
    u = (ref - tg[0] * ref.dot(tg[0])).normalized()
    r = []
    for t in tg:
        u = u - t * u.dot(t)
        u = u.normalized() if u.length > 1e-6 else t.orthogonal().normalized()
        r.append((t, u, t.cross(u)))
    return r


def _tube_data(v, f, pts, rayon, cotes=8, bouts=True, aplati=1.0):
    """Ajoute un tube à (v, f). `rayon` : nombre ou table le long du tube."""
    base = len(v)
    n = len(pts)
    for i, (t, a, b) in enumerate(_reperes(pts)):
        r = _interp(rayon, i / (n - 1)) if isinstance(rayon, (list, tuple)) else rayon
        for j in range(cotes):
            q = TAU * j / cotes
            v.append(pts[i] + a * (r * math.cos(q)) + b * (r * aplati * math.sin(q)))
    for i in range(n - 1):
        for j in range(cotes):
            x, y = base + i * cotes + j, base + i * cotes + (j + 1) % cotes
            f.append((x, y, y + cotes, x + cotes))
    if bouts:
        f.append(tuple(base + j for j in range(cotes - 1, -1, -1)))
        f.append(tuple(base + (n - 1) * cotes + j for j in range(cotes)))


def _tube(parent, mat, ctrl, rayon, n=16, cotes=8, nom='tube', aplati=1.0, col=None):
    v, f = [], []
    _tube_data(v, f, _catmull(ctrl, n), rayon, cotes, True, aplati)
    return _maille(nom, v, f, mat, parent, col=[col] * len(v) if col else None, angle=60)


def _sphere(parent, mat, r, pos, seg=16, ann=10, ech=(1, 1, 1), nom='boule', col=None):
    prof = [(max(1e-4, r * math.sin(math.pi * i / ann)), -r * math.cos(math.pi * i / ann)) for i in range(ann + 1)]
    return _tour(parent, mat, prof, seg, pos, ech, nom, fond=True, angle=80,
                 col=(lambda t, i: col) if col else None)


def _anneau(parent, mat, R, h, e, pos=(0, 0, 0), rot=(0, 0, 0), seg=48, nom='anneau'):
    """Cercle plat (bande) : rayon R, hauteur h, épaisseur e, bords arrondis."""
    c = min(h, e) * 0.28
    sec = [(R - e / 2 + c, -h / 2), (R + e / 2 - c, -h / 2), (R + e / 2, -h / 2 + c), (R + e / 2, h / 2 - c),
           (R + e / 2 - c, h / 2), (R - e / 2 + c, h / 2), (R - e / 2, h / 2 - c), (R - e / 2, -h / 2 + c)]
    return _tour(parent, mat, sec + [sec[0]], seg, pos, nom=nom, rot=rot, fond=False, angle=50)


def _guingois(racine, g, force=1.0, hauteur=1.0):
    """Rien n'est tout à fait droit : penche, vrille et bosselle légèrement les maillages."""
    px, py = g.uniform(-1, 1), g.uniform(-1, 1)
    vr = g.uniform(-1, 1)
    d = Vector((g.uniform(0, 50), g.uniform(0, 50), g.uniform(0, 50)))
    bpy.context.view_layer.update()
    inv = racine.matrix_world.inverted()
    fait = set()
    for o in racine.children_recursive:
        if o.type != 'MESH' or o.data.name in fait:
            continue
        fait.add(o.data.name)
        mx = inv @ o.matrix_world
        mi = mx.inverted()
        for s in o.data.vertices:
            p = mx @ s.co
            u = p.z / hauteur
            a = vr * 0.030 * force * u
            x, y = p.x * math.cos(a) - p.y * math.sin(a), p.x * math.sin(a) + p.y * math.cos(a)
            x += px * 0.022 * force * hauteur * u * abs(u)
            y += py * 0.012 * force * hauteur * u * abs(u)
            q = Vector((x, y, p.z))
            q += noise.noise_vector(q * 5.0 + d) * 0.003 * force
            s.co = mi @ q
        o.data.update()


def _vide(parent, nom, pos, taille, groupe):
    e = _racine(nom)
    e.location = pos
    e.empty_display_size = taille
    e['taille'] = taille
    e['groupe'] = groupe
    return _attacher(e, parent)


def _lampe_point(parent, pos, energie, couleur, groupe, rayon=0.025):
    L = bpy.data.lights.new('lum_' + groupe, 'POINT')
    L.energy = energie
    L.color = couleur
    L.shadow_soft_size = rayon
    o = _lier(bpy.data.objects.new('lum_' + groupe, L))
    o.location = pos
    o.lightgroup = groupe
    return _attacher(o, parent)


def copier(racine, pos=(0, 0, 0), rz=0.0, ech=1.0):
    """Copie d'un objet de la bibliothèque : maillages et lampes partagés (léger au rendu)."""
    def f(o, p):
        n = o.copy()
        _lier(n)
        n.parent = p
        if p is not None:
            n.matrix_parent_inverse = o.matrix_parent_inverse.copy()
        for c in o.children:
            f(c, n)
        return n
    r = f(racine, None)
    r.location = pos
    r.rotation_euler = (0, 0, rz)
    r.scale = (ech, ech, ech)
    return r


def triangles(racine):
    t = 0
    for o in [racine, *racine.children_recursive]:
        if o.type == 'MESH':
            t += sum(len(p.vertices) - 2 for p in o.data.polygons)
    return t


# ---------------------------------------------------------------- meubles

def _bouton(parent, pos, r, mat):
    """Bouton de laiton tourné, axe vers -Y."""
    prof = [(r * 0.75, 0), (r * 0.9, r * 0.18), (r * 0.38, r * 0.35), (r * 0.38, r * 0.62), (r * 0.9, r * 0.9),
            (r, r * 1.25), (r * 0.72, r * 1.62), (r * 0.08, r * 1.75)]
    return _tour(parent, mat, prof, 12, pos, rot=(math.radians(90), 0, 0), nom='bouton', angle=60)


def commode(taille='moyenne', graine=1, ton='acajou'):
    """Commode à petits tiroirs. taille : 'petite' (0,8 x 0,85), 'moyenne' (0,95 x 1,3), 'grande' (1,1 x 1,85)."""
    g = random.Random(graine)
    R = _racine('commode')
    L, H, P, cols, rangs = {'petite': (0.80, 0.86, 0.42, 3, [3]), 'moyenne': (0.96, 1.32, 0.45, 4, [5]),
                            'grande': (1.12, 1.86, 0.48, 4, [4, 4])}[taille]
    b, bh, bv = M.bois(ton, 'x'), M.bois('miel' if ton == 'miel' else ton, 'z'), M.bois('noyer', 'x')
    laiton = M.metal('laiton')
    pied = 0.11
    for sx in (-1, 1):
        for sy in (-1, 1):
            _tour(R, bh, [(0.030, 0), (0.044, 0.018), (0.038, 0.04), (0.022, 0.055), (0.040, 0.08), (0.046, pied)],
                  14, (sx * (L / 2 - 0.06), sy * (P / 2 - 0.06), 0), nom='pied')
    # socle, corps(s), corniches
    z = pied
    _boite(R, b, (L + 0.04, P + 0.03, 0.065), (0, 0, z + 0.030), 0.016, 3)
    z += 0.060
    haut = H - z
    corps = [haut] if len(rangs) == 1 else [haut * 0.55, haut * 0.45]
    for k, (h, nr) in enumerate(zip(corps, rangs)):
        larg = L - 0.035 - k * 0.14
        prof = P - 0.03 - k * 0.07
        yc = k * 0.035
        hc = h - 0.065
        _boite(R, bh, (larg, prof - 0.02, hc), (0, yc + 0.01, z + hc / 2), 0.008)
        # montants et traverses de façade
        yf = yc - prof / 2 + 0.012
        cw = (larg - 0.05) / cols
        ch = (hc - 0.035) / nr
        for i in range(cols + 1):
            x = -larg / 2 + 0.025 + i * cw
            _boite(R, bh, (0.028 if i in (0, cols) else 0.016, 0.03, hc), (x, yf, z + hc / 2), 0.005)
        for j in range(nr + 1):
            zz = z + 0.0175 + j * ch
            _boite(R, b, (larg - 0.012, 0.028, 0.017), (0, yf - 0.002, zz), 0.004)
        for i in range(cols):
            for j in range(nr):
                x = -larg / 2 + 0.025 + (i + 0.5) * cw
                zz = z + 0.0175 + (j + 0.5) * ch
                sorti = g.random() ** 6 * 0.035
                rz = g.uniform(-0.012, 0.012)
                ry = g.uniform(-0.018, 0.018)
                w, hh = cw - 0.024, ch - 0.026
                _boite(R, bv if (i + j) % 7 == 3 else b, (w, 0.028, hh), (x, yf - 0.006 - sorti, zz), 0.008, 2, (0, ry, rz))
                _boite(R, b, (w - 0.034, 0.016, hh - 0.034), (x, yf - 0.022 - sorti, zz), 0.007, 2, (0, ry, rz))
                r = min(0.019, hh * 0.15)
                _bouton(R, (x, yf - 0.029 - sorti, zz - hh * 0.05), r, laiton)
                _tour(R, laiton, [(r * 1.5, 0), (r * 1.25, 0.004), (r * 0.6, 0.005)], 12,
                      (x, yf - 0.029 - sorti, zz - hh * 0.05), rot=(math.radians(90), 0, 0), nom='rosace')
        z += hc
        # corniche moulurée
        _boite(R, b, (larg + 0.028, prof + 0.022, 0.022), (0, yc, z + 0.011), 0.009, 3)
        _boite(R, bh, (larg + 0.055, prof + 0.045, 0.018), (0, yc, z + 0.030), 0.007, 2)
        _boite(R, b, (larg + 0.085, prof + 0.070, 0.028), (0, yc, z + 0.052), 0.012, 3)
        z += 0.065
        for sx in (-1, 1):
            _boite(R, laiton, (0.024, 0.006, 0.07), (sx * (larg / 2 - 0.014), yc - prof / 2 - 0.006, z - 0.13), 0.002, 1)
    _guingois(R, g, 0.9, H)
    R['hauteur'] = z
    return R


def _coussin(parent, mat, cx, cy, cz, lx, ly, lz, g, n=20, gonfle=0.35, passepoil=None):
    """Coussin : superellipsoïde bombé, plis doux."""
    v, f = [], []
    nu, nv = n * 2, n
    d = Vector((g.random() * 9, g.random() * 9, 0))

    def s(c, e):
        return math.copysign(abs(c) ** e, c)
    for j in range(nv + 1):
        ph = -math.pi / 2 + math.pi * j / nv
        for i in range(nu):
            th = TAU * i / nu
            x = s(math.cos(ph), 0.45) * s(math.cos(th), 0.30)
            y = s(math.cos(ph), 0.45) * s(math.sin(th), 0.30)
            z = s(math.sin(ph), 0.55)
            bombe = 1 + gonfle * max(0.0, (1 - x * x)) * max(0.0, (1 - y * y)) * (1 if z > 0 else 0.2)
            p = Vector((cx + x * lx / 2, cy + y * ly / 2, cz + z * lz / 2 * bombe))
            p.z += noise.noise(p * 11 + d) * 0.008
            v.append(p)
    for j in range(nv):
        for i in range(nu):
            a, b = j * nu + i, j * nu + (i + 1) % nu
            f.append((a, b, b + nu, a + nu))
    o = _maille('coussin', v, f, mat, parent, angle=80)
    if passepoil:
        for zz in (cz + lz * 0.33, cz - lz * 0.33):
            pts = []
            for i in range(49):
                th = TAU * i / 48
                e = abs(zz - cz) / (lz / 2)
                cph = math.cos(math.asin(min(1, e ** (1 / 0.55))))
                pts.append(Vector((cx + cph ** 0.45 * math.copysign(abs(math.cos(th)) ** 0.3, math.cos(th)) * lx / 2 * 1.004,
                                   cy + cph ** 0.45 * math.copysign(abs(math.sin(th)) ** 0.3, math.sin(th)) * ly / 2 * 1.004, zz)))
            vv, ff = [], []
            _tube_data(vv, ff, pts, 0.008, 6, False)
            _maille('passepoil', vv, ff, passepoil, parent)
    return o


def fauteuil(graine=2, couleur='rouge'):
    """Fauteuil crapaud capitonné, accoudoirs roulés, franges dorées. ~0,95 x 0,9 x 1,15 m."""
    g = random.Random(graine)
    R = _racine('fauteuil')
    vel = M.velours(couleur)
    soie = M.uni('frange', (0.62, 0.34, 0.06), 0.42, 0.35, 0.3, 60)
    laiton, bois = M.metal('vieilor'), M.bois('noyer', 'z')
    # caisse
    _boite(R, vel, (0.90, 0.78, 0.20), (0, -0.01, 0.27), 0.06, 4)
    _coussin(R, vel, 0, -0.07, 0.435, 0.57, 0.66, 0.16, g, 15, 0.45, vel)
    # dossier capitonné : nappe bombée piquée en losanges, légèrement inclinée
    nx, nz = 46, 50
    pas_x, pas_z = 0.15, 0.17
    boutons = []
    for k in range(-1, 6):
        for i in range(-3, 4):
            x = i * pas_x + (pas_x / 2 if k % 2 else 0)
            z = 0.60 + k * pas_z / 2 * 1.15
            if abs(x) < 0.23 and 0.60 <= z <= 0.99:
                boutons.append((x, z))

    def dos(x, z):
        u = (z - 0.36) / 0.80
        y = 0.20 + 0.13 * u - 0.05 * (x / 0.33) ** 2
        d = sorted(math.hypot(x - a, (z - b) * 0.95) for a, b in boutons)
        creux = 0.050 * math.exp(-(d[0] / 0.032) ** 2)
        # plis tendus entre boutons voisins
        pli = 0.016 * math.exp(-((d[1] - d[0]) / 0.018) ** 2) * math.exp(-(d[0] / 0.11) ** 2)
        gonfle = 0.035 * min(1.0, d[0] / 0.075)
        return y + creux + pli - gonfle

    def largeur(z):
        return _interp([(0.36, 0.285), (0.75, 0.31), (0.97, 0.33), (1.06, 0.31), (1.12, 0.24), (1.15, 0.10)], z)
    v, f = [], []
    for j in range(nz + 1):
        z = 0.36 + 0.79 * j / nz
        w = largeur(z)
        for i in range(nx + 1):
            t = -1 + 2 * i / nx
            x = t * w
            bord = max(0.0, abs(t) - 0.80) / 0.20
            haut = max(0.0, z - 1.06) / 0.09
            v.append((x, dos(x, min(z, 1.07)) + 0.085 * bord ** 2 + 0.085 * haut ** 2, z))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append((a, a + 1, a + nx + 2, a + nx + 1))
    _maille('dossier', v, f, vel, R, angle=75, recalc=False)
    # arrière du dossier
    v, f = [], []
    nj = 24
    for j in range(nj + 1):
        z = 0.30 + 0.85 * j / nj
        w = largeur(max(z, 0.36))
        yb = 0.34 + 0.13 * (z - 0.36) / 0.8
        for i in range(17):
            t = -1 + 2 * i / 16
            haut = max(0.0, z - 1.03) / 0.12
            cote = max(0.0, abs(t) - 0.7) / 0.3
            v.append((t * w, yb - 0.06 * cote ** 2 - 0.05 * haut ** 2, z))
    for j in range(nj):
        for i in range(16):
            a = j * 17 + i
            f.append((a, a + 17, a + 18, a + 1))
    _maille('dos', v, f, vel, R, angle=75, recalc=False)
    tour_dos = [Vector((-largeur(z), dos(-largeur(z), min(z, 1.07)) + 0.075, z)) for z in (0.42, 0.62, 0.82, 0.97, 1.06)]
    tour_dos += [Vector((-0.24, 0.33, 1.125)), Vector((0, 0.35, 1.155)), Vector((0.24, 0.33, 1.125))]
    tour_dos += [Vector((-p.x, p.y, p.z)) for p in tour_dos[:5][::-1]]
    _tube(R, vel, tour_dos, 0.045, 60, 12, 'bourrelet')
    for x, z in boutons:
        y = dos(x, z)
        _sphere(R, vel, 0.017, (x, y - 0.004, z), 10, 6, (1, 0.5, 1))
    # accoudoirs roulés
    for s in (-1, 1):
        x = s * 0.40
        _boite(R, vel, (0.15, 0.70, 0.28), (x - s * 0.01, -0.02, 0.44), 0.06, 4)
        _tube(R, vel, [(x + s * 0.015, -0.40, 0.605), (x + s * 0.022, -0.15, 0.615), (x + s * 0.02, 0.12, 0.62),
                       (x - s * 0.01, 0.30, 0.65)], [0.100, 0.097, 0.092, 0.072], 16, 20, 'rouleau')
        # volute : cartouche rond cerclé, clouté
        cx, cz = x + s * 0.015, 0.605
        _sphere(R, vel, 0.085, (cx, -0.405, cz), 24, 10, (1, 0.25, 1))
        pts = []
        for i in range(70):
            u = i / 69
            a = math.pi / 2 - s * (u * TAU * 1.6)
            r = 0.094 * (1 - 0.72 * u)
            pts.append(Vector((cx + r * math.cos(a), -0.418 - 0.018 * u, cz + r * math.sin(a))))
        vv, ff = [], []
        _tube_data(vv, ff, pts, [0.012, 0.009, 0.005], 6)
        _maille('volute', vv, ff, laiton, R)
        _sphere(R, laiton, 0.017, (cx, -0.43, cz), 12, 6, (1, 0.7, 1))
        _tube(R, bois, [(x + s * 0.01, -0.40, 0.52), (x - s * 0.01, -0.405, 0.43), (x + s * 0.015, -0.40, 0.33)],
              [0.035, 0.022, 0.033], 14, 10, 'console')
    # galon et franges tout autour
    zf = 0.225
    coins = [(-0.455, -0.405), (0.455, -0.405), (0.43, 0.38), (-0.43, 0.38)]
    galon = []
    for k in range(4):
        a, b = Vector((*coins[k], zf)), Vector((*coins[(k + 1) % 4], zf))
        n = int((b - a).length / 0.022)
        for i in range(n):
            p = a.lerp(b, i / n)
            galon.append(p)
    vv, ff = [], []
    _tube_data(vv, ff, galon + [galon[0]], 0.019, 8, False)
    for i, p in enumerate(galon):
        d = Vector((g.uniform(-0.007, 0.007), g.uniform(-0.007, 0.007), 0))
        h = g.uniform(0.17, 0.20)
        pts = [p, p + Vector((0, 0, -0.045)) + d * 0.3, p + Vector((0, 0, -0.06)) + d * 0.5, p + Vector((0, 0, -h)) + d]
        _tube_data(vv, ff, pts, [0.012, 0.006, 0.014, 0.008], 4)
        _tube_data(vv, ff, [p + Vector((0.0085, 0.004, -0.03)), p + d * 1.4 + Vector((0.0085, 0, -h + 0.012))], 0.0045, 3, False)
    _maille('franges', vv, ff, soie, R, angle=50)
    vv, ff = [], []
    _tube_data(vv, ff, [q + Vector((0, 0, 0.022)) for q in galon] + [galon[0] + Vector((0, 0, 0.022))], 0.011, 6, False)
    _maille('galon', vv, ff, soie, R)
    for sx in (-1, 1):
        for sy in (-1, 1):
            _tour(R, bois, [(0.022, 0), (0.035, 0.03), (0.028, 0.18)], 10, (sx * 0.36, sy * 0.30, 0))
    _guingois(R, g, 0.7, 1.15)
    return R


def gueridon(graine=3, rayon=0.46, hauteur=0.74, ton='miel'):
    """Guéridon rond à fût tourné et trois pieds galbés."""
    g = random.Random(graine)
    R = _racine('gueridon')
    b, bz, laiton = M.bois(ton, 'x'), M.bois(ton, 'z'), M.metal('vieilor')
    h, r = hauteur, rayon
    _tour(R, b, [(0.05, h - 0.085), (r - 0.07, h - 0.08), (r - 0.05, h - 0.055), (r - 0.02, h - 0.05),
                 (r - 0.012, h - 0.035), (r + 0.006, h - 0.028), (r + 0.010, h - 0.012), (r, h - 0.002),
                 (r - 0.03, h), (r - 0.035, h - 0.006), (r - 0.05, h - 0.004), (0.001, h - 0.004)], 64, nom='plateau')
    _anneau(R, bz, r - 0.085, 0.085, 0.030, (0, 0, h - 0.115), seg=64, nom='ceinture')
    _anneau(R, b, r - 0.070, 0.016, 0.016, (0, 0, h - 0.158), seg=64)
    _boite(R, b, (0.20, 0.03, 0.062), (0, -(r - 0.070), h - 0.115), 0.01)
    _bouton(R, (0, -(r - 0.052), h - 0.115), 0.015, laiton)
    _tour(R, bz, [(0.11, 0.20), (0.115, 0.215), (0.07, 0.235), (0.055, 0.25), (0.075, 0.28), (0.098, 0.34),
                  (0.090, 0.39), (0.050, 0.45), (0.035, 0.50), (0.048, 0.52), (0.035, 0.535), (0.040, 0.57),
                  (0.062, h - 0.11), (0.072, h - 0.095), (0.115, h - 0.085), (0.12, h - 0.075)], 28, nom='fut')
    for i in range(3):
        a = TAU * i / 3 - math.pi / 2 + g.uniform(-0.08, 0.08)
        d = Vector((math.cos(a), math.sin(a), 0))

        def p(rr, z):
            return d * rr + Vector((0, 0, z))
        _tube(R, bz, [p(0.04, 0.27), p(0.14, 0.285), p(0.23, 0.20), p(0.29, 0.085), p(0.36, 0.035), p(0.425, 0.032)],
              [0.046, 0.050, 0.036, 0.024, 0.030, 0.022], 30, 12, 'pied')
        _sphere(R, bz, 0.034, p(0.43, 0.034), 14, 8)
        _tube(R, bz, [p(0.10, 0.31), p(0.13, 0.36), p(0.09, 0.40)], [0.022, 0.018, 0.012], 12, 8, 'console')
    _tour(R, bz, [(0.02, 0.15), (0.045, 0.175), (0.03, 0.20)], 16)
    _guingois(R, g, 0.8, h)
    return R


# ---------------------------------------------------------------- lumières

def lampe(graine=4, energie=14.0):
    """Lampe de table : pied en urne, abat-jour plissé festonné, ampoule (groupe 'lampe'). h ~0,72 m."""
    g = random.Random(graine)
    R = _racine('lampe')
    laiton, corps = M.metal('vieilor'), M.bois('acajou', 'z')
    _tour(R, laiton, [(0.115, 0), (0.118, 0.015), (0.095, 0.025), (0.09, 0.04), (0.045, 0.06), (0.028, 0.09),
                      (0.046, 0.11)], 28)
    _tour(R, corps, [(0.046, 0.11), (0.062, 0.14), (0.092, 0.22), (0.098, 0.27), (0.082, 0.30), (0.05, 0.315)], 32,
          module=lambda t, i: 1 + 0.035 * abs(math.sin(t * 6)))
    _tour(R, laiton, [(0.052, 0.31), (0.06, 0.325), (0.03, 0.34), (0.018, 0.37), (0.028, 0.39), (0.014, 0.41),
                      (0.012, 0.52)], 20)
    for s in (-1, 1):
        _tube(R, laiton, [(s * 0.06, 0, 0.30), (s * 0.125, 0, 0.27), (s * 0.12, 0, 0.20), (s * 0.085, 0, 0.19)],
              [0.010, 0.012, 0.008], 20, 8, 'anse')
    z0, z1 = 0.405, 0.665
    nplis, seg, nn = 30, 240, 18
    v, f, col = [], [], []
    bas = Vector((1.0, 0.33, 0.016))
    haut = Vector((0.36, 0.075, 0.004))
    for j in range(nn + 1):
        u = j / nn
        r = _interp([(0, 0.232), (0.12, 0.215), (0.4, 0.168), (0.72, 0.122), (0.92, 0.095), (1, 0.078)], u)
        for i in range(seg):
            t = TAU * i / seg
            pli = abs(math.sin(t * nplis / 2))
            pan = abs(math.cos(t * 4))
            rr = r * (1 + 0.045 * pli * (1 - 0.4 * u) + 0.025 * pan ** 0.5)
            z = z0 + (z1 - z0) * u - (1 - u) ** 6 * 0.028 * pan ** 0.4
            v.append((rr * math.cos(t), rr * math.sin(t), z))
            chaud = math.exp(-((u - 0.28) / 0.38) ** 2)
            c = haut.lerp(bas, chaud) * (0.50 + 0.50 * pli ** 0.6) * (0.9 + 0.35 * noise.noise(Vector(v[-1]) * 25))
            foyer = math.exp(-((u - 0.30) / 0.24) ** 2)
            c = c * (0.70 + 0.65 * foyer) + Vector((0.0, 0.07, 0.008)) * foyer
            if i % (seg // 8) < 3 or u > 0.93 or u < 0.06:
                c = c * 0.28
            col.append(c)
    for j in range(nn):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            f.append((a, b, b + seg, a + seg))
    ab = _maille('abatjour', v, f, M.abatjour(), R, angle=35, col=col, recalc=False)
    ab.lightgroup = 'lampe'
    ab.visible_shadow = False
    for bord, r_ in ((0, 0.007), (nn, 0.006)):
        pts = [Vector(v[bord * seg + i]) * 1.0 for i in range(0, seg, 2)]
        vv, ff = [], []
        _tube_data(vv, ff, pts + [pts[0]], r_, 6, False)
        _maille('galon', vv, ff, laiton, R)
    for i in range(0, seg, 8):
        p = Vector(v[i])
        _sphere(R, M.metal('or'), 0.006, p + Vector((0, 0, -0.012)), 6, 4, (1, 1, 1.8))
    _tour(R, laiton, [(0.08, 0.665), (0.03, 0.685), (0.012, 0.70), (0.02, 0.715), (0.002, 0.735)], 16)
    ampoule = _sphere(R, M.emissif('ampoule', (1.0, 0.62, 0.25), 14.0), 0.022, (0, 0, 0.51), 12, 8, (1, 1, 1.4))
    ampoule.lightgroup = 'lampe'
    ampoule.visible_shadow = False
    _lampe_point(R, (0, 0, 0.49), energie, (1.0, 0.56, 0.22), 'lampe', 0.06)
    _guingois(R, g, 0.6, 0.73)
    return R


def _cierge(parent, pos, r, h, g, energie, groupe='bougies'):
    """Cire avec coulures, mèche, vide « flamme » et petite lampe."""
    x0, y0, z0 = pos
    seg, nn = 24, 20
    v, f, col, lueur = [], [], [], []
    coul = [(g.uniform(0, TAU), g.uniform(0.25, 0.8), g.uniform(0.12, 0.28)) for _ in range(5)]
    for j in range(nn + 3):
        u = min(j / nn, 1.0)
        for i in range(seg):
            t = TAU * i / seg
            bord = 1 + 0.07 * noise.noise(Vector((math.cos(t) * 2, math.sin(t) * 2, g.random() * 0.01 + x0 * 9)))
            z = h * u
            rr = r * (1.04 - 0.04 * u)
            for a, lon, larg in coul:
                d = math.atan2(math.sin(t - a), math.cos(t - a))
                if u > 1 - lon:
                    q = (u - (1 - lon)) / lon
                    rr += r * 0.24 * math.exp(-(d / larg) ** 2) * (math.sin(min(q * 4, 1) * math.pi / 2)) * (1 - 0.35 * q)
            if j > nn:
                k = j - nn
                rr *= (0.80, 0.12)[k - 1]
                z = h - (0.004, 0.012)[k - 1]
            else:
                z *= 1 + (bord - 1) * u ** 8 * r / h * 2
            v.append((x0 + rr * math.cos(t), y0 + rr * math.sin(t), z0 + z))
            col.append((0.66, 0.36, 0.10))
            lueur.append(0.06 + 1.25 * max(0.0, (z / h - 0.35) / 0.65) ** 2.0)
    n = nn + 3
    for j in range(n - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            f.append((a, b, b + seg, a + seg))
    f.append(tuple(range((n - 1) * seg, n * seg)))
    f.append(tuple(range(seg - 1, -1, -1)))
    o = _maille('cire', v, f, M.cire(), parent, angle=55, col=col, lueur=lueur)
    o.lightgroup = groupe
    # coulures : larmes figées le long du fût, et la flaque au pied
    vv, ff = [], []
    for k in range(5):
        t = g.uniform(0, TAU) if k > 1 else -math.pi / 2 + (k - 0.5) * 1.3 + g.uniform(-0.3, 0.3)
        d = Vector((math.cos(t), math.sin(t), 0))
        bas_ = g.uniform(0.28, 0.78)
        e = r * g.uniform(0.11, 0.17)
        pts = []
        for i in range(9):
            u = 1.0 - (1.0 - bas_) * i / 8
            q = t + 0.07 * math.sin(u * 17 + k)
            rr = r * (1.06 - 0.04 * u) + e * 0.35
            pts.append(Vector((x0 + rr * math.cos(q), y0 + rr * math.sin(q), z0 + h * u - 0.002)))
        _tube_data(vv, ff, pts, [e * 0.55, e * 0.7, e * 0.75, e * 1.25, e * 1.55, e * 0.35], 7)
    _tube_data(vv, ff, [Vector((x0, y0, z0 + dz)) for dz in (0.0, 0.003, 0.007)], [r * 1.42, r * 1.36, r * 1.05], 20)
    haut_ = [max(0.0, (p.z - z0) / h) for p in vv]
    o = _maille('coulure', vv, ff, M.cire(), parent, angle=70, col=[(0.62, 0.31, 0.07)] * len(vv),
                lueur=[0.07 + 1.25 * max(0.0, (u - 0.35) / 0.65) ** 2 for u in haut_])
    o.lightgroup = groupe
    _tube(parent, M.uni('meche', (0.02, 0.012, 0.008), 0.9), [(x0, y0, z0 + h - 0.012), (x0 + 0.002, y0, z0 + h + 0.006),
                                                              (x0 + 0.007, y0, z0 + h + 0.014)], 0.0016, 6, 5, 'meche')
    ft = max(0.035, r * 2.6)
    _vide(parent, 'flamme', (x0 + 0.004, y0, z0 + h + 0.012), ft, groupe)
    if energie > 0:
        _lampe_point(parent, (x0, y0, z0 + h + 0.012 + ft * 0.55), energie, (1.0, 0.48, 0.15), groupe, 0.018)


def bougie(graine=5, hauteur=0.22, energie=2.5, chandelier=True):
    """Bougie seule, sur son bougeoir de laiton."""
    g = random.Random(graine)
    R = _racine('bougie')
    z = 0.0
    if chandelier:
        laiton = M.metal('laiton')
        _tour(R, laiton, [(0.07, 0), (0.074, 0.008), (0.06, 0.016), (0.03, 0.022), (0.014, 0.04), (0.022, 0.06),
                          (0.012, 0.08), (0.018, 0.095), (0.048, 0.105), (0.052, 0.115), (0.045, 0.117),
                          (0.03, 0.11)], 24)
        _tube(R, laiton, [(0.015, 0, 0.065), (0.075, 0, 0.085), (0.095, 0, 0.05), (0.062, 0, 0.012)], 0.0065, 20, 8)
        z = 0.108
    _cierge(R, (0, 0, z), 0.032, hauteur, g, energie)
    return R


def lustre(graine=6, rayon=0.55, bougies=8, chaine=1.2, energie=3.0):
    """Roue de bougies pendue. Origine au crochet (en haut), la roue est à -chaine."""
    g = random.Random(graine)
    R = _racine('lustre')
    or_, fer = M.metal('vieilor'), M.metal('laiton')
    z = -chaine
    rr = rayon
    _anneau(R, or_, rr, 0.115, 0.034, (0, 0, z), seg=72)
    for dz in (-0.062, 0.062):
        _anneau(R, fer, rr + 0.014, 0.024, 0.024, (0, 0, z + dz), seg=72)
    for i in range(16):
        a = TAU * (i + 0.5) / 16
        pts = []
        for j in range(20):
            u = j / 19
            q = u * TAU * 1.1
            w = 0.040 * (1 - 0.6 * u)
            pts.append(Vector((math.cos(a + w * math.sin(q) / rr) * (rr + 0.022),
                               math.sin(a + w * math.sin(q) / rr) * (rr + 0.022), z + w * math.cos(q))))
        vv, ff = [], []
        _tube_data(vv, ff, pts, 0.006, 5)
        _maille('volute', vv, ff, fer, R)
    _anneau(R, or_, rr * 0.66, 0.035, 0.022, (0, 0, z - 0.005), seg=56)
    for i in range(16):
        a = TAU * i / 16
        _sphere(R, fer, 0.014, (math.cos(a) * (rr + 0.016), math.sin(a) * (rr + 0.016), z), 8, 5, (1, 1, 1))
    for i in range(8):
        a = TAU * i / 8
        d = Vector((math.cos(a), math.sin(a), 0))
        _tube(R, or_, [d * 0.05 + Vector((0, 0, z - 0.05)), d * (rr * 0.35) + Vector((0, 0, z - 0.015)),
                       d * rr + Vector((0, 0, z - 0.005))], 0.016, 12, 8, 'rayon')
    _tour(R, or_, [(0.004, -0.19), (0.03, -0.17), (0.018, -0.14), (0.055, -0.10), (0.085, -0.05), (0.05, -0.02),
                   (0.028, 0.06), (0.04, 0.10), (0.012, 0.13)], 20, (0, 0, z))
    for i in range(bougies):
        a = TAU * i / bougies + 0.25
        x, y = math.cos(a) * rr, math.sin(a) * rr
        _tour(R, or_, [(0.018, 0.035), (0.024, 0.055), (0.058, 0.07), (0.062, 0.082), (0.052, 0.082)], 16, (x, y, z))
        _cierge(R, (x, y, z + 0.078), 0.032, g.uniform(0.09, 0.17), g, energie)
    # quatre chaînes vers l'anneau de suspension, puis la chaîne montante
    sommet = Vector((0, 0, z + chaine * 0.52))

    def chaine_(a, b, pas=0.045):
        L = (b - a).length
        n = max(2, int(L / (pas * 0.72)))
        q = (b - a).to_track_quat('Z', 'Y')
        vv, ff = [], []
        for k in range(n):
            c = a.lerp(b, (k + 0.5) / n)
            pts = []
            for i in range(11):
                t = TAU * i / 10
                x, y = math.cos(t) * pas * 0.28, math.sin(t) * pas * 0.5
                pts.append(c + q @ Vector((x if k % 2 else 0, 0 if k % 2 else x, y)))
            _tube_data(vv, ff, pts, pas * 0.09, 5, False)
        _maille('chaine', vv, ff, or_, R)
    for i in range(4):
        a = TAU * i / 4 + 0.6
        chaine_(Vector((math.cos(a) * rr, math.sin(a) * rr, z + 0.04)), sommet)
    _anneau(R, or_, 0.05, 0.015, 0.015, sommet, (math.radians(90), 0, 0), 20)
    chaine_(sommet + Vector((0, 0, 0.05)), Vector((0, 0, 0)), 0.07)
    return R


def applique(graine=7, energie=4.0, branches=1):
    """Applique murale à bougie(s). Origine sur le mur ; avance vers -Y."""
    g = random.Random(graine)
    R = _racine('applique')
    or_ = M.metal('vieilor')
    prof = [(0.001, 0), (0.105, 0), (0.108, 0.008), (0.09, 0.012), (0.085, 0.022), (0.05, 0.028), (0.03, 0.045),
            (0.001, 0.05)]
    p = _tour(R, or_, prof, 32, (0, 0, 0), (0.72, 1.45, 1), rot=(math.radians(90), 0, 0))
    p.name = 'platine'
    for i in range(14):
        a = TAU * i / 14
        _sphere(R, or_, 0.016, (math.cos(a) * 0.075, -0.012, math.sin(a) * 0.15), 10, 6, (1, 0.6, 1))
    _anneau(R, or_, 0.058, 0.012, 0.012, (0, -0.045, 0.03), (math.pi / 2, 0, 0), 28)
    for i in range(8):
        a = TAU * i / 8
        _sphere(R, M.metal('or'), 0.022, (math.cos(a) * 0.028, -0.048, 0.03 + math.sin(a) * 0.045), 10, 6, (1, 0.5, 1.4))
    _sphere(R, or_, 0.020, (0, -0.055, 0.03), 12, 8)
    for s_, zz in ((1, 0.175), (-1, -0.175)):
        _tour(R, or_, [(0.024, 0), (0.012, 0.012), (0.020, 0.028), (0.001, 0.055)], 12, (0, -0.012, zz - s_ * 0.012),
              rot=(0 if s_ > 0 else math.pi, 0, 0))
    xs = [0.0] if branches == 1 else [-0.13, 0.13]
    for x in xs:
        _tube(R, or_, [(0, -0.02, -0.06), (x * 0.4, -0.10, -0.15), (x * 0.85, -0.20, -0.10), (x, -0.21, 0.0)],
              [0.016, 0.014, 0.011], 24, 10, 'bras')
        pts = []
        for i in range(30):
            u = i / 29
            a = -math.pi * 0.5 + u * TAU * 1.25
            r = 0.055 * (1 - 0.7 * u)
            pts.append(Vector((x * 0.3, -0.085 + r * math.cos(a), -0.085 + r * math.sin(a))))
        vv, ff = [], []
        _tube_data(vv, ff, pts, [0.009, 0.004], 6)
        _maille('volute', vv, ff, or_, R)
        _tour(R, or_, [(0.012, -0.005), (0.018, 0.012), (0.062, 0.028), (0.068, 0.042), (0.055, 0.040),
                       (0.02, 0.034)], 20, (x, -0.21, 0))
        _cierge(R, (x, -0.21, 0.034), 0.027, g.uniform(0.11, 0.16), g, energie)
    _guingois(R, g, 0.6, 0.4)
    return R


# ---------------------------------------------------------------- cadre

def cadre(image=None, forme='rect', largeur=0.9, hauteur=1.2, graine=8, penche=None, bord=0.11):
    """Cadre doré mouluré. `image` : chemin d'un portrait (recadré sans déformation).
    largeur/hauteur = dimensions de la toile visible ; forme 'rect' ou 'ovale'. Origine au centre, sur le mur."""
    g = random.Random(graine)
    R = _racine('cadre')
    or_, ombre = M.metal('vieilor', 0.3), M.metal('or', 0.24)
    a, b = largeur / 2, hauteur / 2
    ovale = forme == 'ovale'
    # section : (écart vers l'extérieur, saillie vers -Y)
    e = bord
    sec = [(-0.012, 0.022), (0.0, 0.034), (0.06 * e, 0.040), (0.14 * e, 0.034), (0.20 * e, 0.045),
           (0.30 * e, 0.052), (0.42 * e, 0.040), (0.55 * e, 0.046), (0.66 * e, 0.068), (0.78 * e, 0.078),
           (0.90 * e, 0.066), (0.94 * e, 0.048), (e, 0.052), (1.06 * e, 0.038), (1.06 * e, 0.0), (0.5 * e, 0.0),
           (-0.012, 0.0)]

    def contour(d, n_cote=40):
        pts = []
        if ovale:
            for i in range(144):
                t = TAU * i / 144
                nx, nz = math.cos(t) / a, math.sin(t) / b
                l = math.hypot(nx, nz)
                pts.append((a * math.cos(t) + d * nx / l, b * math.sin(t) + d * nz / l))
        else:
            A, B = a + d, b + d
            coins = [(-A, -B), (A, -B), (A, B), (-A, B)]
            for k in range(4):
                p, q = coins[k], coins[(k + 1) % 4]
                for i in range(n_cote):
                    u = i / n_cote
                    pts.append((p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u))
        return pts
    v, f = [], []
    n = len(contour(0))
    for k, (d, h) in enumerate(sec):
        perle = (0.30 * e, 0.78 * e)
        for i, (x, z) in enumerate(contour(d)):
            hh = h
            if abs(d - perle[0]) < 1e-6:
                hh += 0.009 * abs(math.sin(i * math.pi / 2.0))
            if abs(d - perle[1]) < 1e-6:
                hh += 0.007 * abs(math.sin(i * math.pi / 4.0))
            v.append((x, -hh, z))
    m = len(sec)
    for k in range(m):
        for i in range(n):
            p, q = k * n + i, k * n + (i + 1) % n
            r, s = ((k + 1) % m) * n + i, ((k + 1) % m) * n + (i + 1) % n
            f.append((p, q, s, r))
    _maille('moulure', v, f, or_, R, angle=38)

    def volute(cx, cz, ang, t, sens):
        pts = []
        for i in range(34):
            u = i / 33
            q = ang + sens * u * TAU * 1.15
            r = t * (1 - 0.75 * u)
            pts.append(Vector((cx + r * math.cos(q) - t * math.cos(ang), -0.064 - 0.014 * u,
                               cz + r * math.sin(q) - t * math.sin(ang))))
        vv, ff = [], []
        _tube_data(vv, ff, pts, [t * 0.20, t * 0.22, t * 0.08], 7)
        _maille('volute', vv, ff, ombre, R)

    def coquille(cx, cz, ang, t):
        _sphere(R, ombre, t * 0.34, (cx, -0.075, cz), 14, 8, (1, 0.6, 1))
        for k in range(-3, 4):
            q = ang + k * 0.38
            long = t * (1.25 - abs(k) * 0.13)
            _tube(R, ombre, [(cx, -0.070, cz), (cx + math.cos(q) * long * 0.55, -0.082, cz + math.sin(q) * long * 0.55),
                             (cx + math.cos(q) * long, -0.062, cz + math.sin(q) * long)],
                  [t * 0.06, t * 0.16, t * 0.07], 10, 7, 'petale')
    mi = e * 0.72
    haut = (0, b + mi)
    bas = (0, -b - mi)
    for (cx, cz), ang in ((haut, math.pi / 2), (bas, -math.pi / 2)):
        coquille(cx, cz, ang, e * (0.95 if cz > 0 else 0.65))
        volute(cx - e * 0.25, cz, 0, e * 0.55, 1)
        volute(cx + e * 0.25, cz, math.pi, e * 0.55, -1)
    if ovale:
        for s in (-1, 1):
            coquille(s * (a + mi), 0, 0 if s > 0 else math.pi, e * 0.45)
    else:
        for sx in (-1, 1):
            for sz in (-1, 1):
                ang = math.atan2(sz, sx)
                cx, cz = sx * (a + mi), sz * (b + mi)
                coquille(cx, cz, ang, e * 0.70)
                volute(cx - sx * e * 0.2, cz, 0 if sx < 0 else math.pi, e * 0.5, sx * sz)
                volute(cx, cz - sz * e * 0.2, -sz * math.pi / 2, e * 0.5, -sx * sz)
    # toile
    bord_t = contour(0.004, 1)
    v = [(x, -0.018, z) for x, z in bord_t]
    if image:
        mat = M.image(image)
    else:
        mat = M.uni('toile_vide', (0.045, 0.040, 0.030), 0.45, 0, 0.1, 4)
    toile = _maille('toile', v, [tuple(range(len(v)))], mat, R, lisse=False, recalc=False)
    me = toile.data
    uv = me.uv_layers.new(name='UVMap')
    ri = 1.0
    if image:
        im = bpy.data.images.load(image, check_existing=True)
        ri = im.size[0] / max(1, im.size[1])
    rc = largeur / hauteur
    su, sv = (rc / ri, 1.0) if ri > rc else (1.0, ri / rc)
    for li, loop in enumerate(me.loops):
        x, _, z = me.vertices[loop.vertex_index].co
        uv.data[li].uv = (0.5 + x / largeur * su, 0.5 + z / hauteur * sv)
    me.update()
    if me.polygons[0].normal.y > 0:
        me.flip_normals()
    p = penche if penche is not None else g.uniform(-0.035, 0.035)
    for o in R.children:
        o.rotation_euler = (0, p, 0)
    return R


# ---------------------------------------------------------------- le crocodile

def crocodile(graine=9, longueur=2.9, corde=1.6):
    """Crocodile naturalisé pendu par deux cordes, tête vers +X, flanc vers -Y. Origine au plafond,
    à mi-distance des deux cordes ; le corps est à environ -corde."""
    g = random.Random(graine)
    R = _racine('crocodile')
    peau = M.peint('croco', 0.48, 0.5, 75, 0.2)
    corne = M.peint('croco_corne', 0.44, 0.3, 40, 0.2)
    L = longueur
    ech = L / 2.9
    zc = -corde
    dos = Vector((0.080, 0.100, 0.050))
    flanc = Vector((0.175, 0.195, 0.095))
    ventre = Vector((0.62, 0.50, 0.23))
    bande = Vector((0.030, 0.038, 0.022))

    def P(x, y, z):
        return Vector((x * ech, y * ech, zc + z * ech))

    def teinte(x, haut, sombre=0.0):
        """haut : -1 ventre, +1 dos."""
        if haut < -0.35:
            c = ventre.copy()
        elif haut < 0.25:
            c = ventre.lerp(flanc, (haut + 0.35) / 0.6)
        else:
            c = flanc.lerp(dos, min(1, (haut - 0.25) / 0.5))
        if x < -0.35 and haut > -0.3:
            c = c.lerp(bande, max(0.0, math.sin(x * 21)) ** 2 * 0.75)
        taches = noise.noise(Vector((x * 9, haut * 4, graine)))
        if haut > -0.3:
            c = c.lerp(bande, max(0.0, taches - 0.15) * 1.3)
        return c.lerp(bande, sombre)

    # ---- corps + queue : loft le long de x, sections aplaties, écailles en relief
    # x, demi-largeur, hauteur dessus, hauteur dessous, z de l'axe, y de l'axe
    axe = [(-1.62, 0.006, 0.010, 0.006, 0.150, -0.10), (-1.45, 0.028, 0.045, 0.024, 0.078, -0.055),
           (-1.22, 0.050, 0.075, 0.045, 0.022, -0.010), (-0.95, 0.075, 0.095, 0.068, -0.018, 0.015),
           (-0.68, 0.112, 0.118, 0.095, -0.026, 0.012), (-0.46, 0.155, 0.132, 0.125, -0.014, 0.0),
           (-0.25, 0.185, 0.150, 0.155, -0.004, 0.0), (0.05, 0.218, 0.165, 0.182, -0.012, 0.0),
           (0.34, 0.205, 0.156, 0.165, -0.004, 0.0), (0.55, 0.160, 0.128, 0.128, 0.006, -0.004),
           (0.70, 0.132, 0.105, 0.105, 0.016, -0.012), (0.82, 0.145, 0.100, 0.095, 0.022, -0.022),
           (0.90, 0.138, 0.085, 0.085, 0.022, -0.030)]

    def sec(x):
        a = brut(x)
        k = 1.0 + 0.18 * min(1.0, max(0.0, (x + 1.45) / 0.8))
        return [a[0] * k, a[1] * k, a[2] * k, a[3], a[4]]

    def brut(x):
        pts = axe
        for a, b in zip(pts, pts[1:]):
            if x <= b[0]:
                u = max(0.0, (x - a[0]) / (b[0] - a[0]))
                return [a[i] + (b[i] - a[i]) * u for i in range(1, 6)]
        return list(pts[-1][1:])
    nx, nt = 210, 62
    v, f, col = [], [], []
    PAS = 0.068

    def ecaille(x, th):
        """Relief : plaques carrées sur le dos et le ventre, galets sur les flancs."""
        h = math.sin(th)
        if h > 0.35:
            rang = (th / TAU * nt) / 4.6
            col_ = x / PAS
        elif h > -0.45:
            rang = (th / TAU * nt) / 3.0
            col_ = x / (PAS * 0.62) + 0.5 * (int(math.floor(rang)) % 2)
        else:
            rang = (th / TAU * nt) / 4.1
            col_ = x / (PAS * 0.85) + 0.5 * (int(math.floor(rang)) % 2)
        a = abs((col_ % 1.0) * 2 - 1)
        b = abs((rang % 1.0) * 2 - 1)
        bombe = max(0.0, 1 - a ** 3) ** 0.5 * max(0.0, 1 - b ** 3) ** 0.5
        return bombe, (0.018 if h > 0.35 else 0.012 if h > -0.45 else 0.006)
    xs = [-1.62 + 2.52 * i / nx for i in range(nx + 1)]
    for x in xs:
        w, hh, hb, z, y = sec(x)
        petit = min(1.0, w / 0.12)
        for j in range(nt):
            th = TAU * j / nt
            c, s = math.cos(th), math.sin(th)
            cy = math.copysign(abs(c) ** 0.82, c)
            sz = math.copysign(abs(s) ** (0.80 if s > 0 else 0.62), s)
            bombe, amp = ecaille(x, th)
            k = (bombe - 0.55) * amp * petit
            n = Vector((0, cy, sz)).normalized()
            v.append(P(x, y + cy * w + n.y * k, z + sz * (hh if s > 0 else hb) + n.z * k))
            col.append(teinte(x, s, (1 - bombe) * 0.55))
    for i in range(nx):
        for j in range(nt):
            a, b = i * nt + j, i * nt + (j + 1) % nt
            f.append((a, b, b + nt, a + nt))
    f.append(tuple(range(nt)))
    f.append(tuple(range(nx * nt, (nx + 1) * nt)))
    _maille('corps', v, f, peau, R, angle=55, col=col)

    # ---- crêtes : écussons carénés en pointe
    v, f, col = [], [], []

    def ecusson(base, tang, lat, up, long, larg, haut, x):
        k = len(v)
        pts = [base - tang * long * 0.55 - lat * larg / 2, base + tang * long * 0.55 - lat * larg / 2,
               base + tang * long * 0.55 + lat * larg / 2, base - tang * long * 0.55 + lat * larg / 2,
               base - tang * long * 0.40 + up * haut, base + tang * long * 0.30 + up * haut * 0.55]
        v.extend(pts)
        col.extend([teinte(x, 0.9, 0.15)] * 4 + [teinte(x, 0.6)] * 2)
        f.extend([(k, k + 1, k + 5, k + 4), (k + 3, k + 4, k + 5, k + 2), (k, k + 4, k + 3), (k + 1, k + 2, k + 5)])
    X = Vector((1, 0, 0))
    x = 0.68
    while x > -1.46:
        w, hh, hb, z, y = sec(x)
        tg = Vector((0.06, sec(x + 0.03)[4] - sec(x - 0.03)[4], sec(x + 0.03)[3] - sec(x - 0.03)[3])).normalized()
        taille = min(1.0, w / 0.10 + 0.25)
        queue = x < -0.45
        ecarts = (-1, 1) if x > -0.95 else (0,)
        for s in ecarts:
            ecart = s * w * (0.22 if queue else 0.20)
            haut = (0.060 if queue else 0.040) * taille * g.uniform(0.85, 1.12)
            if x <= -0.95:
                haut = 0.075 * taille
            base = P(x, y + ecart, z + hh * (1 - 0.06 * abs(s)) - 0.010)
            ecusson(base, tg, Vector((0, 1, 0)), Vector((0, s * 0.35, 1)).normalized(), PAS * 0.92 * ech,
                    0.040 * taille * ech, haut * ech, x)
        if -0.55 < x < 0.5:
            for s in (-1, 1):
                for th, h2 in ((0.95, 0.018), (0.66, 0.012)):
                    c_, s_ = math.cos(th), math.sin(th)
                    base = P(x + PAS / 2, y + s * w * c_ ** 0.82 * 0.98, z + hh * s_ ** 0.8 * 0.98 - 0.006)
                    n = Vector((0, s * c_, s_))
                    ecusson(base, X, n.cross(X), n, PAS * 0.6 * ech, 0.030 * ech, h2 * ech, x)
        x -= PAS
    _maille('cretes', v, f, corne, R, angle=35, col=col)

    # ---- tête : mâchoire du haut et du bas, gueule entrouverte
    charniere = Vector((0.88, -0.026, -0.012))
    lacet = math.radians(-8)  # la tête se tourne un peu vers le visiteur

    def tete(loc, ouv):
        """loc : (long depuis la charnière, latéral, haut)."""
        a, b, c = loc
        ca, sa = math.cos(ouv), math.sin(ouv)
        a, c = a * ca - c * sa, a * sa + c * ca
        cl, sl = math.cos(lacet), math.sin(lacet)
        a, b = a * cl - b * sl, a * sl + b * cl
        return P(charniere.x + a, charniere.y + b, charniere.z + c)
    OUV_H, OUV_B = math.radians(7), math.radians(-8)

    def largeur_museau(a):
        return _interp([(-0.10, 0.128), (0.0, 0.140), (0.09, 0.120), (0.19, 0.082), (0.33, 0.060), (0.44, 0.054),
                        (0.50, 0.066), (0.545, 0.056), (0.575, 0.014)], a)

    def levre(a):
        return 0.012 * math.sin(a * 27 + 0.6) * min(1.0, max(0.0, a / 0.1))

    def dessus(a, b_):
        h = _interp([(-0.10, 0.118), (0.0, 0.122), (0.06, 0.108), (0.16, 0.070), (0.33, 0.046), (0.45, 0.044),
                     (0.51, 0.055), (0.545, 0.044), (0.575, 0.012)], a)
        # arcades des yeux et narines
        h += 0.040 * math.exp(-((a - 0.045) / 0.045) ** 2 - ((abs(b_) - 0.62) / 0.28) ** 2)
        h += 0.022 * math.exp(-((a - 0.515) / 0.025) ** 2 - ((abs(b_) - 0.42) / 0.25) ** 2)
        h += 0.008 * math.exp(-(abs(b_) / 0.18) ** 2) * (1 if 0.1 < a < 0.45 else 0)
        return h

    def machoire(haut, ouv):
        v, f, col = [], [], []
        na, nt_ = 58, 36
        a0, a1 = -0.12, 0.575 if haut else 0.552
        for i in range(na + 1):
            a = a0 + (a1 - a0) * i / na
            w = largeur_museau(a if haut else a + 0.012) * (1.0 if haut else 0.90)
            for j in range(nt_):
                t = j / nt_
                if t < 0.5:  # face externe (dessus ou dessous), de droite à gauche
                    th = math.pi * t / 0.5
                    c, s = math.cos(th), math.sin(th)
                    lat = math.copysign(abs(c) ** 0.72, c)
                    ht = abs(s) ** 0.62
                    rug = noise.noise(Vector((a * 38, lat * 7, 2.5 if haut else 7.5)))
                    if haut:
                        z = levre(a) + ht * dessus(a, lat) + max(0, rug) * 0.009 * ht
                    else:
                        creux = _interp([(-0.12, 0.085), (0.0, 0.095), (0.12, 0.062), (0.35, 0.040), (0.552, 0.022)], a)
                        z = levre(a) - ht * creux - max(0, rug) * 0.005 * ht
                    p = (a, lat * w * (1 + 0.04 * rug), z)
                    cc = teinte(0.3 + a, (0.75 if lat * lat < 0.6 else 0.2) if haut else -0.8,
                                max(0, -rug) * 0.5)
                else:  # palais / plancher de la bouche
                    u = (t - 0.5) / 0.5
                    lat = -math.cos(math.pi * u)
                    z = levre(a) + (1 if haut else -1) * 0.018 * math.sin(math.pi * u) ** 0.5 \
                        + (0.003 * math.sin(a * 190) if haut else 0)
                    p = (a, lat * w * 0.985, z)
                    cc = Vector((0.40, 0.085, 0.055)).lerp(Vector((0.62, 0.22, 0.14)), math.sin(math.pi * u))
                    cc = cc.lerp(Vector((0.04, 0.008, 0.006)), max(0.0, (0.16 - a) / 0.2))
                    if abs(lat) > 0.86:
                        cc = Vector((0.50, 0.35, 0.15))
                p = (p[0], p[1] * 1.10, p[2] * 1.08)
                v.append(tete(p, ouv))
                col.append(cc)
        for i in range(na):
            for j in range(nt_):
                a, b = i * nt_ + j, i * nt_ + (j + 1) % nt_
                f.append((a, b, b + nt_, a + nt_))
        f.append(tuple(range(nt_)))
        f.append(tuple(range(na * nt_, (na + 1) * nt_)))
        _maille('machoire', v, f, peau, R, angle=50, col=col)
        # dents
        v, f, col = [], [], []
        ivoire = Vector((0.92, 0.80, 0.52))
        for s in (-1, 1):
            a = 0.055 if haut else 0.07
            k = 0
            while a < a1 - 0.03:
                gros = (1.0 if k % 3 else 1.55) * g.uniform(0.75, 1.15)
                if a > 0.46:
                    gros *= 1.15
                w = largeur_museau(a if haut else a + 0.012) * (1.06 if haut else 0.975)
                base = (a, s * w, levre(a) + (0.006 if haut else -0.006))
                pointe = (a - 0.004, s * (w + 0.004), levre(a) + (-1 if haut else 1) * 0.017 * gros)
                mil = (a, s * (w + 0.006), (base[2] + pointe[2]) / 2)
                pts = [tete(q, ouv) for q in (base, mil, pointe)]
                n0 = len(v)
                _tube_data(v, f, pts, [0.0068 * gros * ech, 0.004 * gros * ech, 0.0008], 5)
                col.extend([ivoire] * (len(v) - n0))
                a += 0.028 + 0.007 * (k % 2)
                k += 1
        for i in range(4):  # dents de devant
            b = (i - 1.5) * 0.020
            a = a1 - 0.012 - abs(i - 1.5) * 0.006
            n0 = len(v)
            _tube_data(v, f, [tete(q, ouv) for q in ((a, b, levre(a)), (a + 0.002, b, levre(a) + (-0.016 if haut else 0.015)))],
                       [0.0055 * ech, 0.0008], 5)
            col.extend([ivoire] * (len(v) - n0))
        _maille('dents', v, f, M.peint('ivoire', 0.25, 0.0, 30, 0.4), R, angle=60, col=col)
    machoire(True, OUV_H)
    machoire(False, OUV_B)
    # yeux : globe ambré, pupille en fente, paupière lourde (l'air digne)
    for s in (-1, 1):
        oe = (0.048, s * 0.100, 0.122)
        p = tete(oe, OUV_H)
        _sphere(R, M.uni('croco_oeil', (0.85, 0.42, 0.025), 0.08, 0, 0, 30, Coat_Weight=1.0), 0.031 * ech, p, 18, 12)
        _sphere(R, M.uni('pupille', (0.006, 0.004, 0.003), 0.05), 0.013 * ech,
                tete((oe[0] + 0.010, oe[1] + s * 0.027, oe[2] - 0.001), OUV_H), 10, 8, (0.45, 0.4, 1.15))
        _sphere(R, M.emissif('reflet', (1, 0.93, 0.8), 2.0), 0.0045 * ech,
                tete((oe[0] + 0.024, oe[1] + s * 0.027, oe[2] + 0.006), OUV_H), 6, 4)
        # paupières : calottes de peau qui coiffent le globe ; la haute descend bas (l'air digne)
        for lat0, lat1, t_ in ((math.radians(4), math.radians(90), 0.22), (math.radians(-90), math.radians(-42), 0.12)):
            vv, ff = [], []
            ni, nj = 28, 9
            for jj in range(nj + 1):
                lat = lat0 + (lat1 - lat0) * jj / nj
                bourrelet = 1.0 + (0.10 if jj == (0 if lat0 > 0 else nj) else 0.0)
                for ii in range(ni):
                    lo = TAU * ii / ni
                    rr = 0.0372 * bourrelet
                    penche = 0.10 * math.cos(lo) if lat0 > 0 else 0.0   # bord un peu plus haut vers le museau
                    la = min(math.pi / 2, lat + penche * (1 - jj / nj))
                    vv.append(tete((oe[0] + rr * math.cos(la) * math.cos(lo), oe[1] + rr * math.cos(la) * math.sin(lo),
                                    oe[2] + rr * math.sin(la)), OUV_H))
            for jj in range(nj):
                for ii in range(ni):
                    a_, b_ = jj * ni + ii, jj * ni + (ii + 1) % ni
                    ff.append((a_, b_, b_ + ni, a_ + ni))
            _maille('paupiere', vv, ff, peau, R, angle=70, col=[teinte(0.9, 0.8, t_)] * len(vv), recalc=False)
        # narine
        _sphere(R, M.uni('pupille', (0.006, 0.004, 0.003), 0.05), 0.0085 * ech,
                tete((0.522, s * 0.024, 0.082), OUV_H), 8, 6, (1.5, 1, 0.6))
        # bosses du crâne et oreilles
        for a_, b_, c_, r_ in ((-0.045, 0.062, 0.122, 0.030), (-0.085, 0.040, 0.118, 0.022), (0.005, 0.035, 0.112, 0.018),
                               (0.11, 0.035, 0.090, 0.014), (0.18, 0.022, 0.070, 0.012)):
            _sphere(R, peau, r_ * ech, tete((a_, s * b_, c_), OUV_H), 10, 6, (1.5, 1, 0.55), col=teinte(0.9, 0.75, 0.1))

    # ---- pattes pendantes, doigts et griffes
    griffe = M.peint('ivoire', 0.25, 0.0, 30, 0.4)
    for x0, s, av in ((0.42, -1, True), (0.46, 1, True), (-0.40, -1, False), (-0.34, 1, False)):
        w, hh, hb, z, y = sec(x0)
        gros = 1.0 if av else 1.22
        epaule = P(x0, y + s * w * 0.66, z - 0.035)
        if av:
            coude = P(x0 - 0.12, y + s * (w + 0.115), z - 0.135)
            poignet = P(x0 - 0.045, y + s * (w + 0.135), z - 0.275)
            paume = P(x0 + 0.025, y + s * (w + 0.135), z - 0.315)
        else:
            coude = P(x0 + 0.13, y + s * (w + 0.12), z - 0.125)
            poignet = P(x0 - 0.07, y + s * (w + 0.145), z - 0.255)
            paume = P(x0 - 0.06, y + s * (w + 0.15), z - 0.325)
        pts = _catmull([epaule, coude, poignet, paume], 26)
        vv, ff = [], []
        _tube_data(vv, ff, pts, [0.110 * gros * ech, 0.068 * gros * ech, 0.043 * gros * ech, 0.038 * gros * ech], 13)
        cc = []
        for i, q in enumerate(vv):
            n = noise.noise(q * 55)
            cote = (q - pts[min(len(pts) - 1, i // 13)]) if i < 26 * 13 else Vector()
            vv[i] = q + cote * (0.14 * abs(n))
            cc.append(teinte(x0, 0.35, max(0, -n) * 0.6))
        _maille('patte', vv, ff, peau, R, col=cc, angle=50)
        _sphere(R, peau, 0.038 * gros * ech, paume, 12, 8, (1.25, 1, 0.7), col=teinte(x0, 0.2))
        for d in range(4):
            q = (d - 1.5) * 0.40
            base = paume
            dir_ = Vector((math.cos(q) * (1 if av else 0.65), math.sin(q) * s * 0.9, -0.35 if av else -0.80)).normalized()
            l = (0.075 + 0.018 * (d in (1, 2))) * gros * ech
            mil = base + dir_ * l * 0.6 + Vector((0, 0, 0.006))
            bout = base + dir_ * l + Vector((0, 0, -0.012 * ech))
            vv, ff = [], []
            _tube_data(vv, ff, _catmull([base, mil, bout], 6), [0.025 * gros * ech, 0.016 * gros * ech, 0.013 * gros * ech], 7)
            _maille('doigt', vv, ff, peau, R, col=[teinte(x0, 0.3, 0.1)] * len(vv))
            vv, ff = [], []
            _tube_data(vv, ff, [bout, bout + dir_ * 0.016 * ech, bout + dir_ * 0.026 * ech + Vector((0, 0, -0.014 * ech))],
                       [0.0085 * ech, 0.005 * ech, 0.001], 6)
            _maille('griffe', vv, ff, griffe, R, col=[Vector((0.10, 0.065, 0.028))] * len(vv))

    # ---- deux cordes à trois torons, avec leur boucle et leur nœud
    chanvre = M.uni('chanvre', (0.52, 0.34, 0.13), 0.85, 0, 0.6, 140)

    def torons(pts, r):
        vv, ff = [], []
        reps = _reperes(pts)
        dist = 0.0
        helices = [[], [], []]
        for i, p in enumerate(pts):
            if i:
                dist += (p - pts[i - 1]).length
            _, a, b = reps[i]
            for k in range(3):
                q = dist / (r * 7.5) * TAU + k * TAU / 3
                helices[k].append(p + (a * math.cos(q) + b * math.sin(q)) * r * 0.55)
        for h in helices:
            _tube_data(vv, ff, h, r * 0.58, 5)
        _maille('corde', vv, ff, chanvre, R, angle=70)
    for x in (0.57, -0.52):
        w, hh, hb, z, y = sec(x)
        boucle = []
        for i in range(57):
            th = math.pi / 2 + TAU * i / 56
            c, s = math.cos(th), math.sin(th)
            boucle.append(P(x + 0.012 * c, y + math.copysign(abs(c) ** 0.82, c) * (w + 0.024),
                            z + math.copysign(abs(s) ** 0.75, s) * ((hh if s > 0 else hb) + 0.030)))
        torons(boucle, 0.015 * ech)
        haut = boucle[0]
        sommet = Vector(((x * 1.08) * ech, 0, 0))
        n = int((sommet - haut).length / 0.022)
        torons([haut.lerp(sommet, i / n) for i in range(n + 1)], 0.016 * ech)
        _sphere(R, chanvre, 0.030 * ech, haut + Vector((0, 0, 0.022 * ech)), 14, 8, (1, 1, 1.3))
        _anneau(R, chanvre, 0.020 * ech, 0.030 * ech, 0.012 * ech, haut + Vector((0, 0, 0.065 * ech)), seg=14)
        _anneau(R, M.metal('fer', 0.4), 0.035 * ech, 0.014 * ech, 0.014 * ech, sommet, (math.radians(90), 0, 0), 20)
    return R


# ---------------------------------------------------------------- curiosités

def _socle(R, mat, r, z=0.0):
    """Petit socle mouluré ; rend la hauteur atteinte."""
    _tour(R, mat, [(r, 0), (r * 1.04, 0.012), (r * 0.94, 0.018), (r * 0.9, 0.03), (r * 0.72, 0.036),
                   (r * 0.70, 0.048), (r * 0.001, 0.05)], 36, (0, 0, z))
    return z + 0.048


def armillaire(graine=10, rayon=0.24):
    """Sphère armillaire de laiton sur pied."""
    g = random.Random(graine)
    R = _racine('armillaire')
    laiton, vieux = M.metal('laiton'), M.metal('vieilor')
    r = rayon
    z = _socle(R, M.bois('noyer', 'x'), r * 0.62)
    _tour(R, laiton, [(r * 0.50, 0), (r * 0.52, 0.012), (r * 0.30, 0.025), (r * 0.10, 0.06), (r * 0.17, 0.085),
                      (r * 0.07, 0.11), (r * 0.09, 0.135), (r * 0.15, 0.15)], 28, (0, 0, z))
    c = z + 0.15 + r
    h, e = r * 0.085, r * 0.038
    _anneau(R, laiton, r, h, e, (0, 0, c), (math.pi / 2, 0, 0), 72)            # méridien de face
    _anneau(R, vieux, r * 1.05, e, h * 1.2, (0, 0, c), (0, 0, 0), 72)          # horizon
    _anneau(R, laiton, r * 0.93, h, e * 0.8, (0, 0, c), (math.pi / 2, 0, math.radians(68)), 64)
    axe = Euler((0, math.radians(24), 0)).to_matrix()
    for a, rr, dz in ((0.0, 0.88, 0.0), (0.0, 0.64, 0.55), (0.0, 0.64, -0.55)):
        _anneau(R, laiton, r * rr, h * 0.7, e * 0.7, Vector((0, 0, c)) + axe @ Vector((0, 0, r * dz)),
                (a, math.radians(24), 0), 60)
    _anneau(R, vieux, r * 0.86, h * 1.5, e * 0.5, (0, 0, c), (math.radians(23), math.radians(24), 0), 64)
    for i in range(48):
        a = TAU * i / 48
        _sphere(R, laiton, e * 0.28, (math.cos(a) * r * 1.075, math.sin(a) * r * 1.075, c), 6, 4)
    _sphere(R, M.uni('astre', (0.72, 0.44, 0.10), 0.25, 0.9, 0.4, 14), r * 0.44, (0, 0, c), 32, 20)
    _tube(R, laiton, [Vector((0, 0, c)) + axe @ Vector((0, 0, -r * 1.16)), Vector((0, 0, c)) + axe @ Vector((0, 0, r * 1.16))],
          r * 0.022, 2, 8)
    for s in (-1, 1):
        _sphere(R, laiton, r * 0.065, Vector((0, 0, c)) + axe @ Vector((0, 0, s * r * 1.18)), 12, 8)
    _guingois(R, g, 0.4, c + r)
    return R


def _aile(R, mat, contour, sens, pivot, relev):
    """Aile de papillon : disque peint à bord noir, bleu irisé."""
    n = 40
    c = _catmull([Vector((x, 0, z)) for x, z in contour + [contour[0]]], n + 1)[:n]
    centre = sum(c, Vector()) / n
    v, f, col = [], [], []
    anneaux = [0.25, 0.52, 0.70, 0.80, 1.0]
    coul = [(0.04, 0.22, 0.55), (0.05, 0.42, 0.85), (0.16, 0.62, 0.95), (0.008, 0.012, 0.03), (0.005, 0.005, 0.008)]

    def pos(p):
        p = Vector((p.x * sens, -abs(p.x) * math.sin(relev), p.z))
        p.x *= math.cos(relev)
        return pivot + p
    v.append(pos(centre * 0.4))
    col.append(Vector((0.01, 0.03, 0.09)))
    for k, cc in zip(anneaux, coul):
        for i in range(n):
            base = centre * 0.4 * (1 - k) + c[i] * k if k < 0.5 else centre.lerp(c[i], k)
            v.append(pos(base))
            veine = 0.45 if (i % 4 == 0 and k < 0.8) else 1.0
            col.append(Vector(cc) * veine)
    for i in range(n):
        f.append((0, 1 + i, 1 + (i + 1) % n))
    for a in range(len(anneaux) - 1):
        for i in range(n):
            p, q = 1 + a * n + i, 1 + a * n + (i + 1) % n
            f.append((p, q, q + n, p + n))
    _maille('aile', v, f, mat, R, col=col, recalc=False)
    for i in range(1, n, 3):
        _sphere(R, M.uni('blanc_aile', (0.85, 0.87, 0.9), 0.5), 0.0016, pos(centre.lerp(c[i], 0.93)) + Vector((0, -0.002, 0)), 6, 4)


def cloche(graine=11, hauteur=0.46):
    """Cloche de verre sur socle doré, papillon bleu épinglé sur une tige."""
    g = random.Random(graine)
    R = _racine('cloche')
    k = hauteur / 0.46
    laiton = M.metal('laiton')
    _socle(R, M.metal('vieilor'), 0.15 * k)
    _anneau(R, laiton, 0.132 * k, 0.014, 0.012, (0, 0, 0.052), seg=48)
    r = 0.125 * k
    prof = [(r * 1.02, 0.05), (r, 0.07), (r * 0.985, hauteur * 0.66)]
    for i in range(1, 13):
        a = math.pi / 2 * i / 12
        prof.append((max(0.004, r * 0.985 * math.cos(a)), hauteur * 0.66 + r * 0.985 * math.sin(a)))
    v = _tour(R, M.verre(), prof, 48, fond=False, nom='verre', angle=80)
    v.visible_shadow = False
    zt = hauteur * 0.66 + r * 0.985
    _tour(R, laiton, [(0.004, 0), (0.018, 0.004), (0.008, 0.014), (0.017, 0.028), (0.014, 0.04), (0.001, 0.046)], 16,
          (0, 0, zt - 0.003))
    cz = hauteur * 0.52
    _tube(R, laiton, [(0, 0.012, 0.05), (0, 0.012, cz)], 0.004, 2, 8)
    _sphere(R, laiton, 0.014, (0, 0.012, 0.085), 12, 8)
    mat = M.peint('aile', 0.35, 0.0, 60, 0.6)
    p = Vector((0, -0.002, cz))
    haut = [(0.004, 0.004), (0.030, 0.055), (0.068, 0.085), (0.102, 0.083), (0.100, 0.048), (0.070, 0.012), (0.03, -0.002)]
    bas = [(0.004, -0.002), (0.045, -0.004), (0.072, -0.025), (0.068, -0.058), (0.042, -0.075), (0.018, -0.055)]
    for s in (-1, 1):
        _aile(R, mat, [(x * k, z * k) for x, z in haut], s, p, 0.22)
        _aile(R, mat, [(x * k, z * k) for x, z in bas], s, p + Vector((0, 0.002, 0)), 0.18)
    noir = M.uni('insecte', (0.01, 0.008, 0.006), 0.6)
    _tube(R, noir, [p + Vector((0, -0.006, 0.035)), p + Vector((0, -0.008, 0)), p + Vector((0, -0.004, -0.052))],
          [0.007, 0.008, 0.002], 12, 8)
    _sphere(R, noir, 0.009, p + Vector((0, -0.006, 0.042)), 10, 8)
    for s in (-1, 1):
        _tube(R, noir, [p + Vector((0, -0.007, 0.046)), p + Vector((s * 0.018, -0.008, 0.075)),
                        p + Vector((s * 0.034, -0.007, 0.088))], 0.0012, 10, 5)
        _sphere(R, noir, 0.0033, p + Vector((s * 0.034, -0.007, 0.088)), 6, 4)
    return R


def bateau(graine=12, longueur=0.62):
    """Maquette de trois-mâts toutes voiles dehors, proue vers -X, sur berceau."""
    g = random.Random(graine)
    R = _racine('bateau')
    k = longueur / 0.62
    coque, pont = M.bois('acajou', 'x'), M.bois('miel', 'x')
    laiton, noir = M.metal('laiton'), M.bois('noir', 'x')
    toile = M.uni('voile', (0.78, 0.50, 0.19), 0.75, 0, 0.25, 30, Emission_Color=(0.5, 0.32, 0.13, 1),
                  Emission_Strength=0.05)

    def P(x, y, z):
        return Vector((x * k, y * k, z * k))
    ns, nq = 40, 20
    z0 = 0.095
    v, f = [], []

    def flanc(u, t):  # u : 0 proue .. 1 poupe ; t : 0 quille .. 1 plat-bord
        x = -0.24 + 0.48 * u
        demi = 0.068 * math.sin(math.pi * min(0.94, max(0.03, u * 0.88 + 0.03))) ** 0.6
        tonture = 0.05 * (abs(u - 0.45) / 0.55) ** 2.2 + (0.035 if u > 0.78 else 0)
        y = demi * math.sin(t * math.pi / 2) ** 0.55
        z = z0 + t * (0.075 + tonture) + 0.02 * (1 - t) * (abs(u - 0.5) * 2) ** 3
        return x, y, z
    for i in range(ns + 1):
        u = i / ns
        for j in range(-nq // 2, nq // 2 + 1):
            t = abs(j) / (nq / 2)
            x, y, z = flanc(u, t)
            v.append(P(x, y * (1 if j > 0 else -1), z))
    w = nq + 1
    for i in range(ns):
        for j in range(nq):
            a = i * w + j
            f.append((a, a + 1, a + w + 1, a + w))
    f.append(tuple(range(w)))
    f.append(tuple(range(ns * w, (ns + 1) * w)))
    _maille('coque', v, f, coque, R, angle=55)
    v, f = [], []
    for i in range(ns + 1):
        x, y, z = flanc(i / ns, 0.93)
        v += [P(x, -y * 0.97, z), P(x, y * 0.97, z)]
    for i in range(ns):
        f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    _maille('pont', v, f, pont, R)
    for t, r_, m in ((1.0, 0.0055, laiton), (0.70, 0.0045, noir), (0.48, 0.0035, laiton)):
        for s in (-1, 1):
            pts = []
            for i in range(ns + 1):
                x, y, z = flanc(i / ns, t)
                pts.append(P(x, s * (y + 0.001), z))
            vv, ff = [], []
            _tube_data(vv, ff, pts, r_ * k, 6)
            _maille('liston', vv, ff, m, R)
    for i in range(9):
        x, y, z = flanc(0.2 + i * 0.07, 0.58)
        _boite(R, noir, (0.012 * k, 0.006, 0.012 * k), P(x, -y - 0.001, z), 0.002, 1)
    for x, z in ((0.18, 0.205), (-0.19, 0.19)):
        _boite(R, coque, (0.09 * k, 0.085 * k, 0.03 * k), P(x, 0, z - 0.012), 0.006)
    _boite(R, M.emissif('fenetre_bateau', (1, 0.55, 0.15), 3.0), (0.004, 0.05 * k, 0.014 * k), P(0.228, 0, 0.19), 0.001, 1)
    mats = [(-0.135, 0.40, 3), (0.01, 0.47, 3), (0.145, 0.36, 2)]
    for x, h, nv in mats:
        _tube(R, pont, [P(x, 0, 0.16), P(x + 0.006, 0, h + 0.05)], [0.0065 * k, 0.003 * k], 2, 8, 'mat')
        _sphere(R, laiton, 0.006 * k, P(x + 0.006, 0, h + 0.052), 8, 6)
        bas_ = 0.205
        tranche = (h + 0.035 - bas_) / nv
        for i in range(nv):
            zb = bas_ + tranche * i + 0.006
            zh = zb + tranche - 0.012
            lb, lh = 0.068 * (1 - 0.20 * i), 0.052 * (1 - 0.22 * i)
            yv = g.uniform(-0.25, 0.25)
            ca, sa = math.cos(1.05 + yv * 0.25), math.sin(1.05 + yv * 0.25)
            v, f = [], []
            for a in range(11):
                u = a / 10
                for b in range(13):
                    q = b / 12 * 2 - 1
                    l = lb + (lh - lb) * u
                    gonfle = -0.040 * (1 - q * q) * math.sin(math.pi * (0.12 + 0.8 * u))
                    creux = 0.012 * (1 - q * q) * (1 - u) ** 3
                    dx, dy = q * l * ca - gonfle * sa, q * l * sa + gonfle * ca
                    # face gonflée vers la proue et le visiteur
                    v.append(P(x + dx * 1.0, dy * 0.75 - 0.004, zb + (zh - zb) * u + creux))
            for a in range(10):
                for b in range(12):
                    j = a * 13 + b
                    f.append((j, j + 1, j + 14, j + 13))
            _maille('voile', v, f, toile, R, angle=75)
            _tube(R, pont, [P(x - lh * ca * 1.08, -lh * sa * 0.8 - 0.004, zh), P(x + lh * ca * 1.08, lh * sa * 0.8 - 0.004, zh)],
                  0.0028 * k, 2, 6, 'vergue')
        _tube(R, M.uni('pavillon', (0.55, 0.05, 0.03), 0.7), [P(x + 0.008, 0, h + 0.045), P(x + 0.03, -0.006, h + 0.04),
                                                              P(x + 0.055, 0.004, h + 0.042)], [0.008 * k, 0.001], 8, 4, aplati=0.2)
    _tube(R, pont, [P(-0.22, 0, 0.19), P(-0.33, 0, 0.255)], [0.006 * k, 0.0025 * k], 2, 8, 'beaupre')
    for a, b in (((-0.33, 0.255), (-0.129, 0.45)), ((-0.30, 0.235), (-0.132, 0.34))):  # focs
        A, B, C = P(a[0], 0, a[1]), P(b[0], 0, b[1]), P(-0.15, -0.01, 0.235)
        n = 10
        v, f, idx = [], [], {}
        for i in range(n + 1):
            for j in range(n + 1 - i):
                u, w_ = i / n, j / n
                p = A + (B - A) * u + (C - A) * w_
                p.y -= 0.07 * k * u * w_ + 0.09 * k * (1 - u - w_) * u + 0.03 * k * (1 - u - w_) * w_
                idx[i, j] = len(v)
                v.append(p)
        for i in range(n):
            for j in range(n - i):
                f.append((idx[i, j], idx[i + 1, j], idx[i, j + 1]))
                if j < n - i - 1:
                    f.append((idx[i + 1, j], idx[i + 1, j + 1], idx[i, j + 1]))
        _maille('foc', v, f, toile, R, angle=75)
    cord = M.uni('greement', (0.16, 0.10, 0.045), 0.8)
    for a, b in (((-0.33, 0, 0.255), (-0.129, 0, 0.45)), ((-0.129, 0, 0.44), (0.016, 0, 0.52)),
                 ((0.016, 0, 0.51), (0.15, 0, 0.41)), ((0.15, 0, 0.40), (0.25, 0, 0.23))):
        _tube(R, cord, [P(*a), P(*b)], 0.0012, 2, 4, 'etai')
    for x, h, _ in mats:
        for s in (-1, 1):
            for d in (0.0, 0.025, 0.05):
                _tube(R, cord, [P(x + d - 0.01, s * 0.064, 0.185), P(x + 0.004, 0, h - 0.04)], 0.001, 2, 3, 'hauban')
    for x in (-0.11, 0.11):
        _boite(R, noir, (0.03 * k, 0.12 * k, 0.07 * k), P(x, 0, 0.068), 0.008)
        _tour(R, laiton, [(0.01, 0), (0.014, 0.012), (0.007, 0.03)], 10, P(x, 0, 0.022))
    _boite(R, coque, (0.36 * k, 0.15 * k, 0.025 * k), P(0, 0, 0.0125), 0.008)
    _guingois(R, g, 0.35, 0.5)
    return R


def ammonite(graine=13, rayon=0.19):
    """Ammonite polie sur pied de laiton, spire vue de face."""
    g = random.Random(graine)
    R = _racine('ammonite')
    z = _socle(R, M.bois('noyer', 'x'), rayon * 0.72)
    _tour(R, M.metal('vieilor'), [(rayon * 0.5, 0), (rayon * 0.52, 0.012), (rayon * 0.22, 0.03), (rayon * 0.16, 0.055),
                                  (rayon * 0.34, 0.075), (rayon * 0.36, 0.085)], 28, (0, 0, z))
    zc = z + 0.075 + rayon * 0.86
    nu, nv, tours = 300, 30, 3.3
    croit = math.log(2.35) / TAU
    v, f, col = [], [], []
    for i in range(nu + 1):
        u = i / nu
        th = (u - 1) * tours * TAU
        ex = math.exp(croit * th)
        rc, rr = rayon * 0.70 * ex, rayon * 0.335 * ex
        a = th + math.radians(-68)
        cx, cz = math.cos(a), math.sin(a)
        cote = abs(math.sin(th * 19 / 2 + 0.3))
        for j in range(nv):
            q = TAU * j / nv
            exterieur = max(0.0, math.cos(q))
            nerv = 1 + 0.19 * (cote ** 0.45 - 0.75) * (0.35 + 0.65 * abs(math.sin(q)) + 0.4 * exterieur)
            rad = rc + rr * math.cos(q) * nerv
            v.append((cx * rad, rr * 0.92 * math.sin(q) * nerv, zc + cz * rad))
            base = Vector((0.36, 0.13, 0.035)).lerp(Vector((0.72, 0.43, 0.17)), exterieur)
            base = base.lerp(Vector((0.16, 0.055, 0.018)), max(0.0, 1 - cote * 1.7))
            n = noise.noise(Vector((cx * ex * 9, cz * ex * 9, q * 1.5)))
            col.append(base * (1 + 0.5 * n))
    for i in range(nu):
        for j in range(nv):
            p, q = i * nv + j, i * nv + (j + 1) % nv
            f.append((p, q, q + nv, p + nv))
    f.append(tuple(range(nv)))
    f.append(tuple(range(nu * nv, (nu + 1) * nv)))
    _maille('spire', v, f, M.peint('ammonite', 0.24, 0.12, 60, 0.6), R, angle=55, col=col)
    _sphere(R, M.uni('coeur_ammonite', (0.40, 0.17, 0.05), 0.3), rayon * 0.075, (0, 0, zc), 14, 8, (1, 0.6, 1))
    _guingois(R, g, 0.35, 0.45)
    return R


def corail(graine=14, hauteur=0.48):
    """Corail rouge-rose ramifié sur sa pierre."""
    g = random.Random(graine)
    R = _racine('corail')
    v, f, col = [], [], []
    k = hauteur / 0.48

    def branche(p, d, long, r, prof):
        pts = [p]
        q, dd = p, d.copy()
        for i in range(4):
            dd = (dd + Vector((g.uniform(-0.4, 0.4), g.uniform(-0.18, 0.18), g.uniform(0.0, 0.3)))).normalized()
            q = q + dd * long / 4
            pts.append(q)
        fin = _catmull(pts, 7)
        n0 = len(v)
        _tube_data(v, f, fin, [r, r * 0.80, r * (0.66 if prof else 0.5)], 6)
        for s in v[n0:]:
            u = min(1.0, (s.z - 0.05) / hauteur)
            col.append(Vector((0.55, 0.045, 0.025)).lerp(Vector((0.95, 0.36, 0.24)), max(0, u)))
        if prof <= 0:
            _bout = fin[-1]
            n0 = len(v)
            for a in range(2):
                _tube_data(v, f, [_bout - dd * r, _bout + dd * r * 0.9 + Vector((g.uniform(-r, r), 0, g.uniform(-r, r)))],
                           [r * 0.62, r * 0.42], 6)
            col.extend([Vector((1.0, 0.52, 0.40))] * (len(v) - n0))
            return
        for i in range(3 if prof > 1 else 2):
            j = g.choice([2, 3, 4, 6]) if i else 6
            base = fin[j]
            nd = (dd + Vector((g.uniform(-1.0, 1.0), g.uniform(-0.45, 0.45), g.uniform(-0.1, 0.6)))).normalized()
            branche(base, nd, long * g.uniform(0.62, 0.82), r * 0.68, prof - 1)
    for ang, h in ((-0.9, 0.85), (-0.35, 1.0), (0.1, 1.1), (0.55, 0.95), (1.05, 0.7)):
        d = Vector((math.sin(ang), g.uniform(-0.25, 0.25), math.cos(ang))).normalized()
        branche(Vector((ang * 0.025, 0, 0.065)), d, 0.15 * h * k, 0.021 * k, 3)
    _maille('branches', v, f, M.peint('corail', 0.38, 0.45, 160, 0.3), R, angle=65, col=col)
    for i in range(14):
        _sphere(R, M.uni('roche', (0.16, 0.10, 0.06), 0.8, 0, 1.0, 30), g.uniform(0.03, 0.055) * k,
                (g.uniform(-0.08, 0.08), g.uniform(-0.04, 0.04), 0.055), 9, 6, (1.2, 1, 0.75))
    _socle(R, M.bois('noir', 'x'), 0.14 * k)
    return R


def globe(graine=15, rayon=0.20):
    """Globe terrestre incliné, méridien de laiton, pied tourné. Continents imaginaires."""
    g = random.Random(graine)
    R = _racine('globe')
    r = rayon
    laiton, bois = M.metal('laiton'), M.bois('acajou', 'z')
    _tour(R, bois, [(r * 0.75, 0), (r * 0.80, 0.015), (r * 0.62, 0.028), (r * 0.2, 0.05), (r * 0.16, 0.09),
                    (r * 0.28, 0.115), (r * 0.12, 0.14), (r * 0.17, 0.17)], 32)
    c = Vector((0, 0, 0.17 + r * 1.14))
    nu, nv = 96, 64
    v, f, col = [], [], []
    inc = Euler((0, math.radians(23), 0)).to_matrix()
    dec = Vector((g.uniform(0, 20), g.uniform(0, 20), 3))
    for j in range(nv + 1):
        ph = -math.pi / 2 + math.pi * j / nv
        for i in range(nu):
            th = TAU * i / nu
            d = Vector((math.cos(ph) * math.cos(th), math.cos(ph) * math.sin(th), math.sin(ph)))
            n = noise.fractal(d * 1.9 + dec, 0.9, 2.0, 5)
            v.append(c + inc @ (d * r * (1 + max(0, n - 0.05) * 0.012)))
            if n > 0.08:
                cc = Vector((0.50, 0.30, 0.09)).lerp(Vector((0.17, 0.16, 0.05)), min(1, (n - 0.08) * 2.2))
            elif n > 0.03:
                cc = Vector((0.75, 0.58, 0.28))
            else:
                cc = Vector((0.045, 0.11, 0.11))
            if j % 8 == 0 or i % 8 == 0:
                cc = cc.lerp(Vector((0.55, 0.38, 0.13)), 0.6)
            col.append(cc)
    for j in range(nv):
        for i in range(nu):
            a, b = j * nu + i, j * nu + (i + 1) % nu
            f.append((a, b, b + nu, a + nu))
    _maille('sphere', v, f, M.peint('globe', 0.3, 0.1, 40, 0.7), R, angle=80, col=col)
    pts = [c + inc @ Vector((math.sin(a) * r * 1.09, 0, math.cos(a) * r * 1.09))
           for a in [math.pi * i / 36 for i in range(37)]]
    vv, ff = [], []
    _tube_data(vv, ff, pts, r * 0.035, 8, True, 0.55)
    _maille('meridien', vv, ff, laiton, R)
    for s in (-1, 1):
        _sphere(R, laiton, r * 0.075, c + inc @ Vector((0, 0, s * r * 1.09)), 12, 8)
    _tube(R, laiton, [(0, 0, 0.165), c + inc @ Vector((0, 0, -r * 1.12))], r * 0.05, 2, 8)
    _guingois(R, g, 0.35, 0.6)
    return R


def longuevue(graine=16, longueur=0.72, hauteur=0.62):
    """Longue-vue de laiton sur trépied, pointée vers le haut à droite."""
    g = random.Random(graine)
    R = _racine('longuevue')
    laiton, cuir, bois = M.metal('laiton'), M.bois('noyer', 'x'), M.bois('acajou', 'z')
    tete_ = Vector((0, 0, hauteur))
    d = Vector((math.cos(0.5), -0.15, math.sin(0.5))).normalized()
    q = d.to_track_quat('Z', 'Y').to_euler()
    L = longueur
    o = tete_ + Vector((0, 0, 0.045)) - d * L * 0.48
    for a, b, r, m in ((0.0, 0.06, 0.013, laiton), (0.06, 0.24, 0.021, laiton),
                       (0.24, 0.42, 0.029, laiton), (0.42, 0.92, 0.040, cuir), (0.92, 1.0, 0.050, laiton)):
        _tour(R, m, [(r * 0.9, 0), (r, 0.006), (r, (b - a) * L - 0.006), (r * 0.9, (b - a) * L)], 24,
              o + d * a * L, rot=q)
        for u in (a, b):
            _tour(R, laiton, [(r * 0.98, -0.008), (r * 1.18, -0.005), (r * 1.18, 0.005), (r * 0.98, 0.008)], 24,
                  o + d * u * L, rot=q, fond=False)
    _tour(R, M.uni('lentille', (0.05, 0.12, 0.18), 0.03, 0.4), [(0.044, 0), (0.001, 0.008)], 24, o + d * L, rot=q)
    _sphere(R, laiton, 0.03, tete_, 14, 10)
    _tube(R, laiton, [tete_, tete_ + Vector((0, 0, 0.05))], 0.012, 2, 10)
    for i in range(3):
        a = TAU * i / 3 + 0.5
        pied = Vector((math.cos(a) * 0.26, math.sin(a) * 0.26, 0.012))
        _tube(R, bois, [tete_, pied], [0.019, 0.012], 2, 10)
        _sphere(R, laiton, 0.017, pied, 10, 8)
        _tube(R, laiton, [tete_.lerp(pied, 0.55), Vector((0, 0, hauteur * 0.42))], 0.004, 2, 6)
    return R


def livres(graine=17, n=4):
    """Pile de livres de travers : reliures colorées, tranches ivoire, filets dorés."""
    g = random.Random(graine)
    R = _racine('livres')
    laiton = M.metal('vieilor')
    pages = M.uni('pages', (0.75, 0.58, 0.32), 0.8, 0, 0.5, 500)
    teintes = [(0.22, 0.02, 0.015), (0.02, 0.09, 0.07), (0.035, 0.05, 0.13), (0.19, 0.08, 0.02), (0.10, 0.02, 0.06)]
    z = 0.0
    for i in range(n):
        l, p, e = g.uniform(0.21, 0.31) * (1 - i * 0.05), g.uniform(0.15, 0.21) * (1 - i * 0.04), g.uniform(0.032, 0.062)
        c = teintes[(graine + i) % 5]
        cuir = M.uni('reliure%d' % ((graine + i) % 5), c, 0.45, 0, 0.5, 90)
        bloc = _racine('livre')
        _attacher(bloc, R)
        for zz in (0.004, e - 0.004):
            _boite(bloc, cuir, (l, p, 0.008), (0, 0, zz), 0.003)
        _boite(bloc, pages, (l - 0.012, p - 0.012, e - 0.012), (0, 0, e / 2), 0.002, 1)
        _tube(bloc, cuir, [(-l / 2 + 0.002, p / 2 - 0.004, e / 2), (l / 2 - 0.002, p / 2 - 0.004, e / 2)], e / 2, 2, 12, aplati=0.6)
        _tube(bloc, cuir, [(-l / 2, -p / 2 + 0.006, e / 2), (l / 2, -p / 2 + 0.006, e / 2)], e / 2, 2, 14, 'dos', aplati=0.55)
        for x in (-0.38, -0.31, 0.31, 0.38):
            _anneau(bloc, laiton, e / 2 * 0.62, 0.005, e * 0.25, (x * l, -p / 2 + 0.006, e / 2), (0, math.pi / 2, 0), 20)
        _boite(bloc, laiton, (l * 0.28, 0.004, e * 0.5), (0, -p / 2 - e * 0.27 + 0.007, e / 2), 0.0015, 1)
        bloc.location = (g.uniform(-0.018, 0.018), g.uniform(-0.012, 0.012), z)
        bloc.rotation_euler = (0, 0, g.uniform(-0.28, 0.28))
        z += e + 0.001
    R['hauteur'] = z
    return R


def horloge(graine=18, hauteur=0.40):
    """Petite horloge de cheminée à fronton arrondi, cadran d'émail."""
    g = random.Random(graine)
    R = _racine('horloge')
    k = hauteur / 0.40
    bois, laiton = M.bois('acajou', 'z'), M.metal('laiton')
    l, h = 0.125 * k, hauteur
    v, f = [], []
    contour = [(-l, 0.05 * k), (l, 0.05 * k), (l, h - l - 0.03 * k)]
    contour += [(l * math.cos(a), h - l - 0.03 * k + l * math.sin(a)) for a in [math.pi * i / 24 for i in range(1, 24)]]
    contour += [(-l, h - l - 0.03 * k)]
    n = len(contour)
    for y in (-0.062 * k, 0.062 * k):
        v += [(x, y, z) for x, z in contour]
    for i in range(n):
        j = (i + 1) % n
        f.append((i, j, j + n, i + n))
    f += [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    o = _maille('caisse', v, f, bois, R, angle=40)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > 0.6], offset=0.008 * k, segments=2,
                    profile=0.6, affect='EDGES')
    bm.to_mesh(o.data)
    bm.free()
    _boite(R, bois, (2 * l + 0.045, 0.165 * k, 0.03 * k), (0, 0, 0.035 * k), 0.009)
    _boite(R, bois, (2 * l + 0.02, 0.145 * k, 0.018 * k), (0, 0, 0.058 * k), 0.006)
    arc = [(-l - 0.012, h - l - 0.028 * k)] + [((l + 0.012) * math.cos(a), h - l - 0.03 * k + (l + 0.012) * math.sin(a))
                                               for a in [math.pi * (24 - i) / 24 for i in range(25)]]
    _tube(R, bois, [(x, -0.02, z) for x, z in arc[1:]], 0.018 * k, 36, 10, 'corniche', aplati=2.4)
    for s in (-1, 1):
        _tour(R, laiton, [(0.016, 0), (0.012, 0.008), (0.009, 0.02), (0.018, 0.035), (0.006, 0.05), (0.001, 0.062)], 14,
              (s * (l + 0.004), -0.02, h - l - 0.015 * k))
        _sphere(R, laiton, 0.022 * k, (s * (l - 0.01), -0.05 * k, 0.018 * k), 12, 8, (1, 1, 0.8))
        _tour(R, laiton, [(0.012, 0), (0.014, 0.01), (0.008, 0.02), (0.008, 0.13), (0.013, 0.145)], 12,
              (s * (l - 0.014), -0.068 * k, 0.07 * k), ech=(1, 1, k))
    _tour(R, laiton, [(0.015, 0), (0.024, 0.02), (0.008, 0.035), (0.016, 0.052), (0.001, 0.066)], 16, (0, 0, h - 0.035 * k))
    c = Vector((0, -0.066 * k, h - l - 0.035 * k))
    rx = (math.pi / 2, 0, 0)
    _tour(R, M.uni('email', (0.86, 0.74, 0.50), 0.18, 0, 0, 8, Coat_Weight=0.8), [(0.098 * k, 0), (0.092 * k, 0.006), (0.001, 0.007)],
          48, c, rot=rx)
    _tour(R, laiton, [(0.096 * k, 0.0), (0.100 * k, 0.012), (0.108 * k, 0.015), (0.114 * k, 0.006), (0.114 * k, 0)], 48,
          c, rot=rx, fond=False)
    noir = M.uni('insecte', (0.01, 0.008, 0.006), 0.6)
    for i in range(12):
        a = TAU * i / 12
        _boite(R, noir, (0.006 * k, 0.002, (0.019 if i % 3 == 0 else 0.012) * k),
               c + Vector((math.sin(a) * 0.075 * k, -0.008, math.cos(a) * 0.075 * k)), 0.001, 1, (0, a, 0))
    for a, long, e in ((-1.05, 0.045, 0.008), (1.05, 0.068, 0.005)):
        d = Vector((math.sin(a), 0, math.cos(a)))
        _boite(R, noir, (e * k, 0.003, long * k), c + d * long * k * 0.4 + Vector((0, -0.011 - e * 0.2, 0)), 0.0015, 1, (0, a, 0))
    _sphere(R, laiton, 0.008 * k, c + Vector((0, -0.015, 0)), 10, 6)
    _guingois(R, g, 0.5, h)
    return R


def plante(graine=19, retombee=0.75, brins=16):
    """Plante retombante en pot de terre. Origine sous le pot ; les brins pendent en dessous (z < 0)."""
    g = random.Random(graine)
    R = _racine('plante')
    pot = M.uni('terre', (0.35, 0.10, 0.035), 0.7, 0, 0.5, 25)
    _tour(R, pot, [(0.075, 0), (0.09, 0.012), (0.125, 0.14), (0.14, 0.145), (0.142, 0.175), (0.12, 0.178),
                   (0.11, 0.16), (0.001, 0.155)], 28, fond=True)
    tige = M.uni('tige', (0.07, 0.11, 0.02), 0.6)
    v, f, col = [], [], []

    def feuille(p, d, t):
        d = d.normalized()
        lat = d.cross(Vector((g.uniform(-0.4, 0.4), -1, g.uniform(0.0, 0.8)))).normalized()
        n = lat.cross(d).normalized()
        c = Vector((0.012, 0.070, 0.022)).lerp(Vector((0.14, 0.23, 0.040)), g.random() ** 1.7)
        k = len(v)
        prof = [(0.0, 0.02), (0.22, 0.19), (0.50, 0.17), (0.78, 0.09), (1.0, 0.004)]
        for u, w in prof:
            m = p + d * u * t + n * (0.10 * t * math.sin(u * math.pi))
            v.extend([m - lat * w * t, m - n * 0.08 * t, m + lat * w * t])
            col.extend([c, c * 1.5, c])
        for i in range(len(prof) - 1):
            a = k + i * 3
            f.extend([(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)])
    for b in range(brins):
        a = TAU * b / brins + g.uniform(-0.2, 0.2)
        dx, dy = math.cos(a), math.sin(a) * 0.8
        lg = retombee * g.uniform(0.25, 1.0) * (1.0 if dy < 0.3 else 0.5)
        ctrl = [(dx * 0.05, dy * 0.05, 0.16), (dx * 0.14, dy * 0.14, 0.23), (dx * 0.20, dy * 0.20, 0.10),
                (dx * 0.21 + g.uniform(-0.03, 0.03), dy * 0.21, 0.10 - lg * 0.55),
                (dx * 0.20 + g.uniform(-0.07, 0.07), dy * 0.20, 0.10 - lg)]
        pts = _catmull(ctrl, 30)
        _tube(R, tige, ctrl, [0.005, 0.0018], 30, 5, 'tige')
        for i in range(2, 30):
            for s in (-1, 1):
                if g.random() < 0.85:
                    d = Vector((dx * 0.5 + s * g.uniform(0.2, 1), dy * 0.5 + g.uniform(-0.5, 0.2), g.uniform(-0.8, 0.1)))
                    feuille(pts[i], d, g.uniform(0.060, 0.105))
    for _ in range(90):
        a, rr = g.uniform(0, TAU), g.random() ** 0.5 * 0.11
        p = Vector((math.cos(a) * rr, math.sin(a) * rr, 0.17 + g.uniform(0, 0.08)))
        feuille(p, Vector((math.cos(a), math.sin(a), g.uniform(-0.2, 1.0))), g.uniform(0.09, 0.16))
    _maille('feuilles', v, f, M.peint('feuille', 0.45, 0.15, 60, 0.2), R, angle=70, col=col, recalc=False)
    return R


NOMS = ('commode', 'fauteuil', 'gueridon', 'lampe', 'lustre', 'applique', 'bougie', 'cadre', 'crocodile', 'armillaire',
        'cloche', 'bateau', 'ammonite', 'corail', 'globe', 'longuevue', 'livres', 'horloge', 'plante')
