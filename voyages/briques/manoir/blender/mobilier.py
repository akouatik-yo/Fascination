"""Le mobilier du manoir (Blender, module bpy). Mêmes conventions que objets.py :
chaque fonction `nom(**k)` rend un VIDE parent, à l'origine, face vers -Y, en mètres, posé au sol
(cheminée, paravent, rayonnage : le dos est en y = 0 ou derrière ; lustre et batterie de cuivre : origine au plafond).
`graine` change les irrégularités. Flammes : vides « flamme* ». Voir NOMS en bas de fichier.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import objets as O
import objets_matieres as M

TAU, PI = math.tau, math.pi
V = Vector


# ---------------------------------------------------------------- matières propres au mobilier

def _tissu(nom, c):
    """Velours et laines : grandes marbrures du poil, lustre en rasance, grain."""
    nom = 'o_tissu_' + nom
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m, nt, b = M._nouvelle(nom)
    vec = M._coord(nt)
    f = M._bruit(nt, vec, 6.5, 6, 0.65, 0.4)
    col = M._rampe(nt, f, ((0.34, tuple(x * .45 for x in c)), (0.52, c), (0.70, tuple(min(1, x * 1.6 + .012) for x in c))))
    nt.links.new(col, b.inputs['Base Color'])
    M._set(b, Roughness=0.82, Sheen_Weight=0.5, Sheen_Roughness=0.35, Specular_IOR_Level=0.2,
           Sheen_Tint=(min(1, c[0] * 2.2 + .08), min(1, c[1] * 2.2 + .08), min(1, c[2] * 2.2 + .08), 1))
    M._relief(nt, b, M._bruit(nt, vec, 240, 2), 0.3, 0.002)
    return m


IMAGES = os.environ.get('MANOIR_IMAGES', os.path.join(os.path.dirname(os.path.abspath(__file__)), '_images'))


def _image_defaut(image, nom):
    """Image donnée, sinon celle de l'atelier si elle existe ('' pour forcer la matière de secours)."""
    return os.path.join(IMAGES, nom) if image is None else image


def _pierre():
    if M.HALL is not None:
        m = M._du_hall('o_hall_pierre', lambda n: M.HALL.pierre(n, (.13, .122, .11), (.24, .215, .175), (.095, .10, .095), coord='objet'))
        if m:
            return m
    return M.uni('pierre', (0.30, 0.27, 0.21), 0.85, 0, 0.9, 14)


def _cuivre():
    return M.uni('cuivre', (0.80, 0.27, 0.095), 0.24, 1.0, 0.25, 22)


def _fonte():
    return M.uni('fonte', (0.105, 0.072, 0.048), 0.36, 0.9, 0.5, 26)


def _faience():
    return M.uni('faience', (0.78, 0.72, 0.60), 0.14, 0, 0.05, 9, Coat_Weight=0.6)


def _feu(nom='braise', force=5.0, couleur=(1.0, 0.33, 0.04)):
    return M.emissif(nom, couleur, force, base=(0.02, 0.008, 0.004))


# ---------------------------------------------------------------- formes

def _prisme(parent, mat, contour, y0, y1, chanfrein=0.008, pos=(0, 0, 0), rot=(0, 0, 0), nom='panneau'):
    """Contour [(x, z)] extrudé de y0 à y1, arêtes chanfreinées."""
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, y0, z)) for x, z in contour])
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(0, y1 - y0, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    c = min(chanfrein, abs(y1 - y0) * 0.4)
    if c > 0:
        vifs = [e for e in bm.edges if e.calc_face_angle(0) > 0.7]
        bmesh.ops.bevel(bm, geom=vifs, offset=c, segments=2, profile=0.6, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(50))
    me.materials.append(mat)
    O._teinte(me)
    o = O._lier(bpy.data.objects.new(nom, me))
    o.location = pos
    o.rotation_euler = rot
    return O._attacher(o, parent)


def _profil(parent, mat, chemin, section, ferme=False, pos=(0, 0, 0), rot=(0, 0, 0), nom='moulure'):
    """Moulure : `section` [(écart dans le plan XZ, y)] promenée le long du chemin [(x, z)]."""
    n, m = len(chemin), len(section)
    v, f = [], []
    for i, (x, z) in enumerate(chemin):
        a = chemin[(i - 1) % n] if (ferme or i) else chemin[i]
        b = chemin[(i + 1) % n] if (ferme or i < n - 1) else chemin[i]
        t = V((b[0] - a[0], b[1] - a[1])).normalized()
        nx, nz = t.y, -t.x
        for d, y in section:
            v.append((x + nx * d, y, z + nz * d))
    for i in range(n if ferme else n - 1):
        for k in range(m):
            p, q = i * m + k, i * m + (k + 1) % m
            r, s = ((i + 1) % n) * m + k, ((i + 1) % n) * m + (k + 1) % m
            f.append((p, q, s, r))
    if not ferme:
        f.append(tuple(range(m)))
        f.append(tuple(range((n - 1) * m, n * m)))
    o = O._maille(nom, v, f, mat, parent, angle=40)
    o.location = pos
    o.rotation_euler = rot
    return o


def _section(l, p, y=0.0):
    """Section moulurée : largeur l, saillie p vers -Y à partir du plan y."""
    return [(-l / 2, y), (-l / 2, y - p * .55), (-l * .36, y - p * .8), (-l * .20, y - p * .62), (-l * .05, y - p),
            (l * .14, y - p), (l * .28, y - p * .70), (l * .40, y - p * .85), (l / 2, y - p * .5), (l / 2, y)]


def _ogive(demi, z0, fleche=None, n=16):
    """Arc brisé de (-demi, z0) à (demi, z0) par le sommet."""
    h = fleche if fleche is not None else demi * 1.25
    r = (demi * demi + h * h) / (2 * demi)
    a1 = math.asin(min(1, h / r))
    g = [(r - demi - r * math.cos(a1 * i / n), z0 + r * math.sin(a1 * i / n)) for i in range(n + 1)]
    return g + [(-x, z) for x, z in reversed(g[:-1])]


def _arc(cx, cz, rx, rz, a0, a1, n=24):
    return [(cx + rx * math.cos(a0 + (a1 - a0) * i / n), cz + rz * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]


def _grille(parent, mat, f_pos, nu, nv, nom='nappe', angle=70, col=None, lisse=True, uv=None):
    """Nappe paramétrée f_pos(u, v), u et v dans [0, 1]."""
    v = [f_pos(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    f = []
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            f.append((a, a + 1, a + nu + 2, a + nu + 1))
    c = [col(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)] if col else None
    o = O._maille(nom, v, f, mat, parent, angle=angle, col=c, recalc=False, lisse=lisse)
    if uv:
        me = o.data
        u_ = me.uv_layers.new(name='UVMap')
        for li, loop in enumerate(me.loops):
            k = loop.vertex_index
            u_.data[li].uv = uv((k % (nu + 1)) / nu, (k // (nu + 1)) / nv)
    return o


def _image_ou(image, secours):
    return M.image(image) if image and os.path.exists(image) else secours


def _balustre(parent, mat, pos, h, r, seg=14, nom='fut'):
    """Montant tourné : bagues, renflement, col."""
    prof = [(r, 0), (r, .10), (r * .62, .13), (r * 1.05, .17), (r * .55, .21), (r * .70, .26), (r * 1.12, .36),
            (r * .90, .46), (r * .50, .60), (r * .44, .72), (r * .80, .76), (r * .50, .80), (r * .92, .84), (r * .92, 1)]
    return O._tour(parent, mat, [(a, z * h) for a, z in prof], seg, pos, nom=nom)


def _pied_galbe(parent, mat, x, y, h, r, dx, dy):
    d = V((dx, dy, 0)).normalized() if (dx or dy) else V((0, -1, 0))
    p = V((x, y, 0))
    O._tube(parent, mat, [p + V((0, 0, h)), p + d * r * 1.6 + V((0, 0, h * .72)), p + d * r * .3 + V((0, 0, h * .35)),
                          p + d * r * .5 + V((0, 0, h * .10)), p + d * r * 1.5 + V((0, 0, r * .55))],
            [r, r * 1.25, r * .65, r * .5, r * .8], 14, 8, 'pied')


def _torse(parent, mat, x, y, z0, z1, r, tours=5, seg=10):
    """Colonne torse : deux brins enroulés."""
    for k in range(2):
        pts = []
        n = int(tours * 12)
        for i in range(n + 1):
            u = i / n
            a = u * tours * TAU + k * PI
            pts.append(V((x + math.cos(a) * r * .45, y + math.sin(a) * r * .45, z0 + (z1 - z0) * u)))
        v, f = [], []
        O._tube_data(v, f, pts, r * .68, seg)
        O._maille('colonne', v, f, mat, parent, angle=70)


def _clous(parent, pts, r=0.009, pas=0.032):
    """Rangée de clous tapissiers le long d'une ligne brisée."""
    mat = M.metal('vieilor')
    v, f = [], []
    pr = [V(p) for p in pts]
    reste = 0.0
    for a, b in zip(pr, pr[1:]):
        L = (b - a).length
        d = reste
        while d < L:
            c = a.lerp(b, d / L)
            k = len(v)
            for dz, rr in ((0, r), (r * .6, r * .7)):
                for i in range(6):
                    v.append(c + V((rr * math.cos(i * TAU / 6), -dz, rr * math.sin(i * TAU / 6))))
            v.append(c + V((0, -r * .85, 0)))
            for i in range(6):
                j = (i + 1) % 6
                f += [(k + i, k + j, k + 6 + j, k + 6 + i), (k + 6 + i, k + 6 + j, k + 12)]
            d += pas
        reste = d - L
    if v:
        O._maille('clous', v, f, mat, parent, angle=70, recalc=False)


def _plateau(parent, mat, lx, ly, z, ep=0.045, pos=(0, 0)):
    """Plateau à bord mouluré ; dessus à la hauteur z."""
    x, y = pos
    O._boite(parent, mat, (lx, ly, ep * .5), (x, y, z - ep * .25), ep * .18, 2)
    O._boite(parent, mat, (lx - ep * .7, ly - ep * .7, ep * .3), (x, y, z - ep * .62), ep * .10, 2)
    O._boite(parent, mat, (lx - ep * .2, ly - ep * .2, ep * .22), (x, y, z - ep * .86), ep * .09, 1)


def _tiroir(parent, x, y, z, l, h, bois='acajou', bouton=True):
    O._boite(parent, M.bois(bois, 'x'), (l, .022, h), (x, y, z), .007)
    O._boite(parent, M.bois(bois, 'x'), (l - .035, .014, h - .035), (x, y - .016, z), .006)
    if bouton:
        O._bouton(parent, (x, y - .024, z), min(.017, h * .16), M.metal('laiton'))


# ---------------------------------------------------------------- la cheminée-chouette
# La façade est un bas-relief : une profondeur analytique D(x, z) (dôme de la tête, disques des yeux, bourrelets des
# sourcils, bords arrondis) ; la peau, les plumes, les paupières et les moulures s'y posent toutes (y = -D).

def _lisse(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


_CH_SOURCIL = [(0.06, 2.50), (0.28, 2.77), (0.64, 2.91), (1.04, 2.96), (1.38, 3.09), (1.66, 3.34)]
_CH_DEHORS = [(1.58, 0.0), (1.52, 0.75), (1.47, 1.40), (1.63, 2.05), (1.74, 2.55), (1.66, 2.98), (1.30, 3.24), (0.66, 3.38), (0.0, 3.42)]
_CH_OEIL = (0.61, 2.23)


def _ch_demi(z):
    p = _CH_DEHORS[:6]
    for (x0, z0), (x1, z1) in zip(p, p[1:]):
        if z <= z1:
            return x0 + (x1 - x0) * max(0.0, (z - z0) / (z1 - z0))
    return p[-1][0]


def _ch_dist(pts, x, z):
    d = 9.0
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        ux, uz = bx - ax, bz - az
        t = max(0.0, min(1.0, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)))
        d = min(d, math.hypot(x - ax - ux * t, z - az - uz * t))
    return d


def _ch_D(x, z):
    ax = abs(x)
    d = 0.42 + 0.22 * math.exp(-((ax / 1.35) ** 2 + ((z - 2.40) / 0.80) ** 2) ** 2)
    r = math.hypot((ax - _CH_OEIL[0]) / 0.63, (z - _CH_OEIL[1]) / 0.49)
    d += -0.085 * math.exp(-(r / 0.80) ** 4) + 0.045 * math.exp(-((r - 1.05) / 0.16) ** 2)
    db = _ch_dist(_CH_SOURCIL, ax, z)
    d += 0.17 * math.exp(-(db / 0.13) ** 2) * (1 - 0.5 * _lisse(1.1, 1.7, ax))
    d += 0.07 * math.exp(-(ax / 0.12) ** 2) * _lisse(1.9, 2.4, z) * (1 - _lisse(2.7, 3.0, z))
    bord = min(_ch_demi(z) - ax, 3.42 - .10 * (ax / 1.3) ** 2 - z)
    d -= 0.17 * (1 - max(0.0, min(1.0, bord / 0.32))) ** 2
    return max(0.10, d)


def _ch_arche(x):
    """Hauteur de l'ouverture à l'abscisse x (0 hors de l'ouverture)."""
    return 0.95 + 0.85 * math.sqrt(max(0.0, 1 - (x / 0.88) ** 2)) if abs(x) < 0.88 else 0.0


def _ch_pierre(nom, k=1.0):
    """Pierre grise rosée taillée : nuance par sommet (col), crasse dans les creux (occlusion), grain et piqûres."""
    nom = 'o_chouette_' + nom
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m, nt, b = M._nouvelle(nom)
    vec = M._coord(nt)
    f = M._bruit(nt, vec, 2.3, 8, 0.68, 0.6)
    base = M._rampe(nt, f, ((0.32, (.120 * k, .086 * k, .078 * k)), (0.50, (.240 * k, .180 * k, .155 * k)), (0.70, (.37 * k, .29 * k, .245 * k))))
    a = M._n(nt, 'ShaderNodeAttribute', attribute_name='col')
    m1 = M._n(nt, 'ShaderNodeVectorMath', operation='MULTIPLY')
    nt.links.new(base, m1.inputs[0])
    nt.links.new(a.outputs['Color'], m1.inputs[1])
    ao = M._n(nt, 'ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value = 0.09
    ao.samples = 6
    cr = M._rampe(nt, ao.outputs['AO'], ((0.25, (.24, .19, .16)), (0.62, (.72, .68, .64)), (0.92, (1.12, 1.1, 1.08))))
    m2 = M._n(nt, 'ShaderNodeVectorMath', operation='MULTIPLY')
    nt.links.new(m1.outputs[0], m2.inputs[0])
    nt.links.new(cr, m2.inputs[1])
    nt.links.new(m2.outputs[0], b.inputs['Base Color'])
    M._set(b, Roughness=0.72, Specular_IOR_Level=0.35)
    M._relief(nt, b, M._bruit(nt, vec, 38, 8, 0.72), 0.55, 0.014)
    return m


def _ch_col(x, z, k=1.0):
    """Nuance d'un point de la façade : suie au-dessus du foyer, pied plus sale, marbrures."""
    s = math.exp(-((x / 0.75) ** 2 + ((z - 1.85) / 0.30) ** 2))
    n = noise.noise(V((x * 3.1, z * 3.1, 7.3)))
    v = k * (1 + .16 * n) * (1 - .50 * s) * (0.80 + 0.20 * _lisse(0.1, 0.6, z))
    return (v * (1 + .04 * n), v, v * (1 - .05 * n - .04 * s))


def _ch_plume(v, f, col, g, bx, bz, ang, long, larg, ep=0.035, lever=0.05, courbe=0.0, k=1.0, dd=0.0, fond=0.04, n=8):
    """Plume de pierre posée sur la façade : de la base (bx, bz) vers l'angle `ang` (plan XZ), nervure et barbes."""
    prof = ((0, .55), (.24, .93), (.52, 1.0), (.75, .84), (.90, .52), (1.0, .08))
    sec = ((-1, None, .50), (-.62, .78, .74), (0, .52, 1.34), (.62, .78, .74), (1, None, .50))
    larg *= 1.14
    base = len(v)
    px, pz, a = bx, bz, ang
    u0 = 0.0
    teinte = k * g.uniform(.86, 1.14)
    for i, (u, w) in enumerate(prof):
        px += math.cos(a) * (u - u0) * long
        pz += math.sin(a) * (u - u0) * long
        a += courbe * (u - u0)
        u0 = u
        lx, lz = -math.sin(a), math.cos(a)
        w_ = w * larg / 2 * (1 + (.08 if i % 2 else -.05) * (0 < i < 4))
        for s, h, c in sec:
            x, z = px + lx * s * w_, pz + lz * s * w_
            z_ = z
            d = _ch_D(x, z) + dd
            if h is None:
                y = -(d - fond)
            else:
                y = -(d + lever * u ** 1.6 + ep * h * (.35 + .65 * min(1.0, w * 1.3)))
            v.append((x, y, z_))
            col.append(_ch_col(x, z, teinte * c * (.80 + .32 * u)))
    m = len(sec)
    for i in range(len(prof) - 1):
        for j in range(m - 1):
            p = base + i * m + j
            f.append((p, p + 1, p + m + 1, p + m))
    f.append(tuple(base + j for j in range(m)))
    f.append(tuple(base + (len(prof) - 1) * m + j for j in range(m - 1, -1, -1)))


def _ch_cordon(parent, mat, pts, rayon, dd=0.0, n=24, cotes=10, k=1.0, nom='cordon', aplati=1.0):
    """Bourrelet posé sur la façade le long de points (x, z) ; dd = saillie au-dessus de la peau."""
    ctrl = [V((x, -(_ch_D(x, z) + dd), z)) for x, z in pts]
    v, f = [], []
    O._tube_data(v, f, O._catmull(ctrl, n), rayon, cotes, True, aplati)
    O._maille(nom, v, f, mat, parent, angle=70, col=[_ch_col(p[0], p[2], k) for p in v])


def _ch_peau(R, mat):
    """La façade entre l'arche et la silhouette, en bandes propres, et ses chants jusqu'au mur."""
    def chemin(pts, n):
        p = O._catmull([V((x, 0, z)) for x, z in pts], 200)
        d = [0.0]
        for a, b in zip(p, p[1:]):
            d.append(d[-1] + (b - a).length)
        r, k = [], 0
        for i in range(n):
            s = d[-1] * i / (n - 1)
            while k < len(d) - 2 and d[k + 1] < s:
                k += 1
            r.append(p[k].lerp(p[k + 1], (s - d[k]) / (d[k + 1] - d[k] + 1e-9)))
        return r
    ni, nj = 44, 22
    dedans = [V((.90, 0, 0)), V((.90, 0, .48))] + [V((.90 * math.cos(PI / 2 * i / 20), 0, .95 + .87 * math.sin(PI / 2 * i / 20))) for i in range(21)]
    dedans = chemin([(p.x, p.z) for p in dedans[::2] + dedans[-1:] if True][:-1], ni)
    dehors = chemin(_CH_DEHORS, ni)
    for s in (-1, 1):
        v, f, col = [], [], []
        for i in range(ni):
            for j in range(nj + 1):
                p = dedans[i].lerp(dehors[i], j / nj)
                x = s * max(0.0, p.x)
                v.append((x, -_ch_D(x, p.z), p.z))
                col.append(_ch_col(x, p.z, .93))
        for i in range(ni):
            p = dehors[i]
            v.append((s * p.x, 0.0, p.z))
            col.append((.5, .5, .5))
        for i in range(ni - 1):
            for j in range(nj):
                a = i * (nj + 1) + j
                q = (a, a + 1, a + nj + 2, a + nj + 1)
                f.append(q if s > 0 else q[::-1])
            a, b, c = i * (nj + 1) + nj, (i + 1) * (nj + 1) + nj, ni * (nj + 1) + i
            q = (a, c, c + 1, b)
            f.append(q if s > 0 else q[::-1])
        O._maille('facade', v, f, mat, R, angle=75, col=col, recalc=False)


def _ch_oeil(R, g, mat, ombre, s):
    """Œil clos : lourde paupière du haut bombée, fente sombre, paupière du bas, pli, cils."""
    cx, cz = s * _CH_OEIL[0], _CH_OEIL[1]
    W, HT, HB = 0.50, 0.31, 0.28

    def ligne(u):
        return cz - 0.015 - 0.125 * max(0.0, 1 - u * u) ** .8

    def haut(u):
        return cz + HT * max(0.0, 1 - u * u) ** .5 - .015

    def bas(u):
        return cz - HB * max(0.0, 1 - u * u) ** .55 - .02

    def bombe(u):
        return 0.23 * max(0.0, 1 - u * u) ** .5
    nu, nv = 40, 16

    def nappe(f_z, f_d, k, nv_, nom):
        v, f, col = [], [], []
        for j in range(nv_ + 1):
            t = j / nv_
            for i in range(nu + 1):
                u = math.sin((i / nu - .5) * PI)
                x, z = cx + u * W, f_z(u, t)
                v.append((x, -(_ch_D(x, z) + f_d(u, t)), z))
                col.append(_ch_col(x, z, k * (1 + .10 * math.sin(t * 9 + u * 2) * .5)))
        for j in range(nv_):
            for i in range(nu):
                a = j * (nu + 1) + i
                f.append((a, a + nu + 1, a + nu + 2, a + 1))
        O._maille(nom, v, f, mat, R, angle=70, col=col, recalc=False)
    nappe(lambda u, t: haut(u) + (ligne(u) - haut(u)) * t,
          lambda u, t: bombe(u) * math.sin(t * PI * .70) ** .8 + .012 * math.sin(t * PI * 3) * (t < .5), 1.08, nv, 'paupiere')
    nappe(lambda u, t: ligne(u) - .012 + (bas(u) - ligne(u) + .012) * t,
          lambda u, t: bombe(u) * .48 * (1 - t * t) + .012, .98, 10, 'paupiere_basse')
    us = [math.sin((i / 16 - .5) * PI) for i in range(17)]
    pts = lambda fz, fd: [V((cx + u * W, -(_ch_D(cx + u * W, fz(u)) + fd(u)), fz(u))) for u in us]
    for nom, m_, p, r, k in (('levre', mat, pts(ligne, lambda u: bombe(u) * .80 + .004), [.016, .038, .016], 1.22),
                             ('fente', ombre, pts(lambda u: ligne(u) - .040, lambda u: bombe(u) * .53 + .004), [.006, .022, .006], .35),
                             ('levre_basse', mat, pts(lambda u: ligne(u) - .072, lambda u: bombe(u) * .53), [.008, .020, .008], 1.1),
                             ('pli', mat, pts(lambda u: haut(u) + .005, lambda u: .015 + bombe(u) * .06), [.018, .038, .018], 1.05),
                             ('cerne', mat, pts(lambda u: bas(u) - .012, lambda u: .012), [.012, .027, .012], 1.1)):
        v, f = [], []
        O._tube_data(v, f, O._catmull(p, 30), r, 8)
        O._maille(nom, v, f, m_, R, angle=70, col=[_ch_col(q[0], q[2], k) for q in v])
    # cils de pierre qui tombent de la paupière
    v, f, col = [], [], []
    for i in range(7):
        u = -.84 + .28 * i
        x, z = cx + u * W, ligne(u)
        _ch_plume(v, f, col, g, x, z + .004, -PI / 2 + u * .95, .12 + .06 * (1 - u * u), .026, .016,
                  .040, .55 * u, .80, bombe(u) * .80, fond=.005)
    O._maille('cils', v, f, mat, R, angle=50, col=col)


def _ch_volute(cx, cz, r0, a0, tours, sens, n=28):
    return [(cx + math.cos(a0 + sens * i / n * tours * TAU) * r0 * (1 - .82 * i / n),
             cz + math.sin(a0 + sens * i / n * tours * TAU) * r0 * (1 - .82 * i / n)) for i in range(n + 1)]


def _ch_brique(R, mat, dim, pos):
    """Brique vue de face : la face et ses quatre pans (dix triangles)."""
    x, y, z = pos
    lx, ly, lz = dim[0] / 2, dim[1] / 2, dim[2] / 2
    v = [(x + sx * lx, y + ly, z + sz * lz) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    v += [(x + sx * (lx - .010), y - ly, z + sz * (lz - .010)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    O._maille('brique', v, [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat, R, angle=30)


def _ch_briques(R, g):
    """Le cœur du foyer : fond et joues de briques noircies, une à une."""
    tons = [M.uni('brique%d' % i, c, 0.85, 0, 1.0, 26) for i, c in
            enumerate(((.30, .13, .060), (.22, .095, .048), (.36, .18, .080), (.10, .05, .030), (.045, .028, .020)))]

    def ton(x, z):
        s = math.exp(-(x / .45) ** 2) * _lisse(.55, 1.5, z)
        return tons[4 if g.random() < s * .85 else (3 if g.random() < s + .08 else g.randrange(3))]
    O._boite(R, tons[4], (1.86, .05, 1.90), (0, .0, .95), .004)
    h = .122
    for r in range(15):
        z = .15 + h * (r + .5)
        x = -.90 + (.11 if r % 2 else 0) - .22
        while x < .90:
            a, b = max(-.90, x), min(.90, x + .22)
            x += .22
            if b - a < .03 or z > _ch_arche((a + b) / 2) + .08:
                continue
            _ch_brique(R, ton((a + b) / 2, z), (b - a - .012, .05, h - .012), ((a + b) / 2, -.04 - g.uniform(0, .012), z))
        if z < 1.25:
            for s in (-1, 1):
                for i in range(2):
                    O._boite(R, ton(s * .7, z), (.05, .19, h - .012), (s * (.885 - g.uniform(0, .01)), -.17 - .20 * i + (.05 if r % 2 else 0), z), .009, 1)
    # voûte intérieure, sous l'arche
    def voute(u, v):
        a = PI * u
        return V((-.885 * math.cos(a), -v * .46, .95 + .85 * math.sin(a)))
    _grille(R, tons[3], voute, 30, 2, 'voute', 40)


def cheminee_chouette(graine=101, energie=60.0):
    """Cheminée de pierre en chouette endormie (l 3,5 m, h 3,8 m). Dos en y = 0, âtre allumé (groupe 'bougies')."""
    g = random.Random(graine)
    R = O._racine('cheminee_chouette')
    pr, ombre = _ch_pierre('claire'), _ch_pierre('ombre', .34)
    laiton, fer = M.metal('vieilor'), _fonte()
    _ch_peau(R, pr)
    _ch_briques(R, g)
    # l'arche : deux moulures et des joints
    for r_, sect, y in ((.945, _section(.19, .15), -.40), (.885, _section(.07, .05), -.46)):
        ch = [(-r_, .14)] + _arc(0, .95, r_, r_ - .025, PI, 0, 40) + [(r_, .14)]
        _profil(R, _ch_pierre('moulure', 1.12), ch, sect, pos=(0, y, 0))
    for m_ in [o for o in R.children if o.name.startswith('moulure')]:
        a = m_.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', [c for p in m_.data.vertices for c in (*_ch_col(p.co.x, p.co.z, 1.0), 1.0)])
    # socles des piédroits
    for s in (-1, 1):
        for z, l, p, h in ((.17, .70, .66, .20), (.31, .62, .58, .09), (.42, .56, .54, .07)):
            b_ = (l, p, h)
            o = O._boite(R, pr, b_, (s * 1.24, -p / 2 + .02, z), .028, 2)
            a = o.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
            a.data.foreach_set('color', [c for _ in o.data.vertices for c in (.85, .82, .80, 1.0)])
    # ---- plumage
    v, f, col = [], [], []

    def pl(s, x, z, ang, long, larg, **kw):
        """ang en degrés pour le côté droit ; le côté gauche est son miroir."""
        a = math.radians(ang if s > 0 else 180 - ang)
        j = g.uniform
        if 'courbe' in kw:
            kw['courbe'] *= s
        _ch_plume(v, f, col, g, s * x + j(-.008, .008), z + j(-.008, .008), a + j(-.05, .05), long * j(.93, 1.07), larg, **kw)
    ex, ez = _CH_OEIL
    for s in (-1, 1):
        # collerette des disques : deux couronnes rayonnantes
        for rx, rz, long, larg, nb, lever, dd, dec in ((.54, .42, .30, .14, 28, .040, 0, 0), (.50, .37, .17, .095, 28, .045, .012, .5)):
            for i in range(nb):
                t = TAU * (i + dec) / nb
                c, sn = math.cos(t), math.sin(t)
                x, z = ex + c * rx, ez + sn * rz
                if x < .12 or z > 2.56:
                    continue
                lg = long
                while lg > .07 and z + sn * lg < _ch_arche(x + c * lg) + .10:
                    lg -= .03
                pl(s, x, z, math.degrees(math.atan2(sn, c * .9)), lg, larg, lever=lever, dd=dd, ep=.028)
        # sourcils : trois rangs de longues plumes qui s'envolent vers les tempes
        arc_ = O._catmull([V((x, 0, z)) for x, z in _CH_SOURCIL], 60)
        for rang, (dz, tilt, lon0, lon1, larg, lever, nb, ku) in enumerate(
                ((.115, 50, .20, .40, .105, .055, 11, .96), (.045, 30, .24, .46, .12, .075, 11, 1.02), (-.045, 7, .22, .42, .11, .065, 12, 1.14))):
            for i in range(nb - 1, -1, -1):
                u = (i + .35 * rang) / nb
                p = arc_[int(u * 59)]
                d = arc_[min(59, int(u * 59) + 3)] - arc_[max(0, int(u * 59) - 3)]
                ang = math.degrees(math.atan2(d.z, d.x))
                nx, nz = -d.z, d.x
                L = math.hypot(nx, nz)
                pl(s, p.x + nx / L * dz, p.z + nz / L * dz, ang + tilt * (.45 + .55 * u) - (8 if rang == 2 else 0),
                   lon0 + (lon1 - lon0) * u, larg, lever=lever, dd=.008 * (2 - rang) if rang < 2 else .03, ep=.045, k=ku,
                   courbe=-.30 if rang < 2 else .25)
        # aigrettes : grandes rémiges dressées au-delà de la tête
        for x, z, ang, long, larg, lever, dd in ((1.00, 3.06, 52, .52, .16, .06, 0), (1.18, 3.04, 42, .62, .17, .07, .015),
                                                  (1.36, 2.99, 31, .60, .17, .07, .03), (1.47, 2.88, 18, .52, .16, .06, .02),
                                                  (1.47, 2.68, 6, .40, .14, .05, .01)):
            pl(s, x, z, ang, long, larg, lever=lever, dd=dd, ep=.05, courbe=.35, fond=.10, k=1.04)
        # joues et épaules : rangs qui descendent, du plus bas au plus haut
        for rang in range(8, -1, -1):
            z = 2.38 - rang * .135
            bord = _ch_demi(z) - .10
            x = bord - (.04 if rang % 2 else .0)
            while x > .62:
                if math.hypot((x - ex) / .63, (z - .07 - ez) / .50) > 1.08 and z - .22 > _ch_arche(x) + .06:
                    pl(s, x, z, -70 - 14 * max(0, 1.5 - x), .25 + .012 * rang, .13, lever=.045, ep=.032, courbe=-.25)
                x -= .135
        # ailes repliées sur les piédroits : longues rémiges jusqu'au socle
        for x, z, long, larg, dd in ((1.41, 1.22, .74, .17, 0), (1.31, 1.34, .84, .17, .012), (1.20, 1.38, .82, .15, .022),
                                     (1.09, 1.36, .58, .13, .03)):
            pl(s, x, z, -92, long, larg, lever=.035, dd=dd, ep=.036, courbe=-.06, k=.96)
        for i in range(4):
            pl(s, 1.42 - i * .14, 1.33 + .02 * i, -84, .30, .15, lever=.05, dd=.028, ep=.03)
        # sommet du crâne
        for rang, (z, n_, x1) in enumerate(((3.20, 8, 1.06), (3.08, 6, .76), (2.92, 4, .44), (2.72, 3, .24))):
            for i in range(n_):
                x = .04 + (x1 - .04) * (i + .5 * (rang % 2)) / n_
                if _ch_dist(_CH_SOURCIL, x, z) < .10 and rang > 0:
                    continue
                pl(s, x, z - .06, 90 - x * 38, .22 - .012 * rang, .105, lever=.04, ep=.03, dd=.004 * rang)
        # entre les yeux, la crête du nez
        pl(s, .05, 2.42, 80, .24, .075, lever=.05, dd=.03, k=1.12)
        pl(s, .10, 2.20, 103, .25, .065, lever=.03, dd=.012, k=1.08)
        # autour du bec et sur la clef de l'arche : petite barbe
        for x, z, ang, long in ((.13, 2.10, -96, .22), (.22, 2.16, -72, .25), (.31, 2.22, -55, .22), (.12, 2.28, -80, .20)):
            pl(s, x, z, ang, long, .09, lever=.04, dd=.015, ep=.028)
    pl(1, 0, 2.52, 90, .34, .13, lever=.07, dd=.04, k=1.1)
    O._maille('plumage', v, f, pr, R, angle=48, col=col)
    # ---- yeux, bec
    for s in (-1, 1):
        _ch_oeil(R, g, pr, ombre, s)
    bec_or = M.uni('bec_or', (.70, .44, .13), .30, .85, .35, 16)

    def corne(mat, pts, r, ap, n=30):
        v, f = [], []
        O._tube_data(v, f, O._catmull([V(p) for p in pts], int(n * .7)), r, 14, True, ap)
        o = O._maille('bec', v, f, mat, R, angle=75)
        return o
    y0 = _ch_D(0, 2.3)
    corne(bec_or, [(0, -y0 + .04, 2.47), (0, -y0 - .14, 2.38), (0, -y0 - .27, 2.17), (0, -y0 - .27, 1.94), (0, -y0 - .20, 1.76), (0, -y0 - .12, 1.69)],
          [.095, .160, .140, .082, .036, .004], .82)
    corne(M.uni('bec_dessous', (.24, .13, .04), .45, .7, .4, 20),
          [(0, -y0 + .02, 2.20), (0, -y0 - .11, 2.08), (0, -y0 - .17, 1.93), (0, -y0 - .14, 1.84)], [.085, .092, .05, .008], .8, 16)
    for s in (-1, 1):       # narines et arête
        corne(bec_or, [(s * .02, -y0 - .05, 2.47), (s * .085, -y0 - .17, 2.36), (s * .11, -y0 - .17, 2.23)], [.018, .030, .012], 1, 14)
    # ---- rinceaux dorés passés sur les ailes
    orp = M.uni('or_passe', (.40, .27, .135), .55, .35, .8, 14)
    for s in (-1, 1):
        tige = [(1.02, .50), (1.20, .70), (1.17, .95), (1.06, 1.12), (1.12, 1.36), (1.28, 1.52), (1.42, 1.72)]
        for pts, r, n_ in ((tige, [.012, .026, .018, .008], 34),
                           (_ch_volute(1.27, .64, .13, math.radians(200), 1.45, 1), [.020, .012, .006], 34),
                           (_ch_volute(1.24, 1.12, .17, math.radians(185), 1.5, -1), [.022, .014, .006], 38),
                           (_ch_volute(1.05, 1.47, .11, math.radians(-10), 1.4, 1), [.016, .010, .005], 30),
                           (_ch_volute(1.33, 1.86, .13, math.radians(-95), 1.35, 1), [.016, .012, .005], 30)):
            ctrl = [V((s * x, -(_ch_D(s * x, z) + .068), z)) for x, z in pts]
            O._tube(R, orp, ctrl, [q * .82 for q in r], n_ * 2 // 3, 5, 'rinceau', aplati=.8)
        v, f, col = [], [], []
        for x, z, ang, long in ((1.19, .72, 55, .17), (1.17, .95, 150, .15), (1.08, 1.12, 40, .19), (1.12, 1.36, 130, .14),
                                (1.28, 1.52, 30, .18), (1.12, .58, -20, .16), (1.34, 1.64, 150, .13)):
            a = math.radians(ang if s > 0 else 180 - ang)
            _ch_plume(v, f, col, g, s * x, z, a, long, .065, .018, .02, 1.6 * s, 1.0, .062, fond=-.03)
        O._maille('feuilles', v, f, orp, R, angle=60)
    # ---- le dessus : tablette de pierre, petit cabinet de bois et sa pendule
    for z, l, p, h in ((3.40, 1.45, .40, .08), (3.47, 1.80, .46, .06)):
        o = O._boite(R, pr, (l, p, h), (0, -p / 2, z), .028)
        a = o.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', [c for _ in o.data.vertices for c in (.9, .86, .84, 1.0)])
    noyer = M.bois('noyer', 'x')
    O._boite(R, noyer, (.78, .24, .44), (0, -.17, 3.725), .012)
    for s in (-1, 1):
        for z in (3.62, 3.81):
            _tiroir(R, s * .26, -.29, z, .20, .15, 'acajou')
        _balustre(R, noyer, (s * .41, -.30, 3.50), .45, .036)
        x = s * .74
        _balustre(R, laiton, (x, -.28, 3.50), .22, .045)
        O._cierge(R, (x, -.28, 3.725), .030, .14 + .05 * (s > 0), g, 1.6)
    ch = [(-.20, 3.52)] + _arc(0, 3.75, .20, .19, PI, 0, 16) + [(.20, 3.52)]
    _prisme(R, M.bois('acajou', 'z'), ch, -.34, -.24, .012)
    _profil(R, laiton, ch, _section(.035, .03), pos=(0, -.34, 0))
    O._tour(R, _faience(), [(.002, 0), (.125, .002), (.13, .014), (.002, .016)], 28, (0, -.345, 3.73), rot=(PI / 2, 0, 0), nom='cadran')
    O._anneau(R, laiton, .135, .022, .02, (0, -.362, 3.73), (PI / 2, 0, 0), 32)
    for a, l in ((2.4, .065), (.7, .095)):
        O._tube(R, fer, [(0, -.366, 3.73), (math.cos(a) * l, -.366, 3.73 + math.sin(a) * l)], .007, 2, 6)
    O._tube(R, laiton, [(0, -.29, 3.94), (0, -.29, 3.99), (.02, -.29, 4.05)], [.03, .018, .004], 8, 8)
    # ---- sole de dalles, chenets, grille, bûches, braises
    x = -1.68
    for i, l in enumerate((.46, .55, .40, .62, .48, .40, .45)):
        o = O._boite(R, pr, (l - .016, 1.12 + g.uniform(-.04, .03), .14), (x + l / 2, -.545, .07), .028)
        a = o.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
        k = g.uniform(.62, .9)
        a.data.foreach_set('color', [c for _ in o.data.vertices for c in (k, k * .95, k * .92, 1.0)])
        x += l
    suie = M.uni('suie', (0.018, 0.011, 0.008), 0.95, 0, 0.8, 18)
    O._boite(R, suie, (1.76, .62, .02), (0, -.33, .148), .006, 1)
    for s in (-1, 1):
        x = s * .70
        O._tour(R, laiton, [(.115, 0), (.12, .022), (.07, .04), (.045, .075), (.068, .10), (.032, .14), (.030, .34), (.055, .37), (.028, .40),
                            (.022, .50), (.046, .52), (.046, .535), (.018, .55)], 20, (x, -.76, .14), nom='chenet')
        O._sphere(R, laiton, .068, (x, -.76, .755), 20, 12)
        O._tour(R, laiton, [(.02, 0), (.028, .012), (.008, .028), (.012, .045), (.002, .07)], 12, (x, -.76, .815))
        O._tube(R, fer, [(x, -.74, .30), (x * .86, -.50, .25), (x * .80, -.14, .25)], .024, 10, 8)
        O._tube(R, fer, [(s * .52, -.60, .148), (s * .52, -.62, .34), (s * .52, -.66, .43), (s * .55, -.70, .40)], [.02, .018, .012], 14, 8)
    for y, z in ((-.58, .285), (-.22, .255)):
        O._tube(R, fer, [(-.60, y, z), (.60, y, z)], .022, 2, 8)
    ecorce = M.uni('ecorce', (0.075, 0.032, 0.014), 0.92, 0, 1.4, 44)
    coupe = M.uni('bois_coupe', (.45, .24, .09), .8, 0, .6, 60)
    coeur = M.uni('cerne_bois', (.16, .07, .028), .8, 0, .4, 40)
    feu_c = M.emissif('fente_braise', (1.0, .22, .02), 7.0, base=(.03, .008, .002))
    for i, (cx, y, z, rz, ry, lg, r) in enumerate(((.02, -.24, .385, .08, .03, .52, .095), (-.10, -.53, .375, -.14, -.05, .44, .085),
                                                  (-.14, -.38, .525, .42, -.20, .44, .078), (.20, -.40, .545, -.48, .24, .42, .072))):
        d = Euler((0, ry, rz)).to_matrix() @ V((lg, 0, 0))
        c = V((cx, y, z))
        pts = O._catmull([c - d, c + V((0, 0, .02)), c + d], 14)
        vv, ff = [], []
        O._tube_data(vv, ff, pts, r, 14, False)
        vv = [p + (p - pts[k // 14]).normalized() * .014 * noise.noise(p * 17) + (p - pts[k // 14]).normalized() * (.008 if (k % 14) % 2 else -.006)
              for k, p in enumerate(vv)]
        O._maille('buche', vv, ff, ecorce, R, angle=40)
        for e, p, q in ((-1, pts[0], pts[1]), (1, pts[-1], pts[-2])):
            ax = (p - q).normalized()
            rot = ax.to_track_quat('Z', 'Y').to_euler()
            for k, (rr, m_) in enumerate(((1.0, coupe), (.62, coeur), (.48, coupe), (.17, coeur))):
                O._tour(R, m_, [(r * rr, 0), (r * rr * .96, .003 + .002 * k)], 12, p + ax * .001 * k, rot=rot, nom='cerne')
        for k in range(3):
            u = g.randrange(2, 12)
            a = g.uniform(-2.4, -.8)
            n0 = V((0, math.cos(a), math.sin(a)))
            O._tube(R, feu_c, [pts[u] + n0 * r * 1.02, pts[u + 1] + n0 * r * 1.06 + V((0, 0, g.uniform(-.02, .02)))], [.002, .008, .002], 5, 5)
    braises = [_feu('braise_vive', 6.0, (1.0, .30, .03)), _feu('braise', 2.5, (1.0, .12, .01)), _feu('braise_rouge', 1.2, (.8, .06, .0)), suie]
    icos = {}
    for i in range(110):
        x = g.gauss(0, .30)
        y = g.uniform(-.66, -.10)
        if abs(x) > .68:
            continue
        chaud = math.exp(-(x / .38) ** 2)
        m_ = braises[min(3, int(abs(g.gauss(0, 1.5 - chaud))))]
        if m_.name not in icos:
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
            me = bpy.data.meshes.new('braise')
            bm.to_mesh(me)
            bm.free()
            me.materials.append(m_)
            O._teinte(me)
            icos[m_.name] = me
        o_ = O._attacher(O._lier(bpy.data.objects.new('braise', icos[m_.name])), R)
        r_ = g.uniform(.022, .048)
        o_.location = (x, y, .165 + .05 * chaud * g.random())
        o_.scale = (r_, r_, r_ * g.uniform(.5, .8))
    for i in range(9):
        x = (i - 4) * .115 + g.uniform(-.03, .03)
        grand = 1.0 - abs(i - 4) / 6
        O._vide(R, 'flamme', (x, -.38 + g.uniform(-.09, .09), .38 + .18 * grand + g.uniform(-.03, .05)),
                .92 * grand * g.uniform(.8, 1.15), 'bougies')
    for x in (-.35, .35):
        O._lampe_point(R, (x, -.52, .80), energie * .55, (1.0, 0.42, 0.11), 'bougies', .20)
    O._lampe_point(R, (0, -.20, .55), energie * .25, (1.0, 0.30, 0.05), 'bougies', .10)
    # ---- le serviteur de foyer à gauche, le panier à bûches à droite
    x0, y0 = -1.36, -.88
    O._tour(R, laiton, [(.16, 0), (.165, .02), (.08, .05), (.025, .08)], 20, (x0, y0, .14))
    O._tube(R, laiton, [(x0, y0, .18), (x0, y0, .98)], .016, 2, 10)
    O._sphere(R, laiton, .036, (x0, y0, 1.01), 14, 8)
    O._anneau(R, laiton, .10, .016, .016, (x0, y0, .78), seg=28)
    for i, (dx, dy) in enumerate(((-.10, 0), (-.035, -.095), (.06, -.08), (.10, .01))):
        p = V((x0 + dx, y0 + dy, .79))
        bas = p + V((dx * .35, dy * .35, -.52))
        O._tube(R, fer, [p, bas], .010, 2, 8)
        O._tube(R, laiton, [p, p + V((0, 0, .07)), p + V((dx * .1, 0, .13))], [.016, .022, .012], 8, 8)
        O._sphere(R, laiton, .024, p + V((dx * .12, 0, .15)), 10, 6)
        if i == 0:
            _prisme(R, fer, [(-.06, 0), (.06, 0), (.045, -.13), (-.045, -.13)], -.008, .008, .004, pos=tuple(bas + V((0, 0, .02))))
        elif i == 1:
            for k in range(-3, 4):
                O._tube(R, M.uni('crin', (.10, .055, .02), .9), [bas, bas + V((k * .018, 0, -.11))], [.008, .012], 3, 5)
        elif i == 2:
            O._tube(R, fer, [bas, bas + V((-.04, 0, -.06)), bas + V((-.075, 0, -.035))], .010, 8, 8)
        else:
            for k in (-1, 1):
                O._tube(R, fer, [bas + V((0, 0, .10)), bas + V((k * .045, 0, -.04)), bas + V((k * .012, 0, -.11))], .008, 10, 6)
    x0 = 1.40
    O._anneau(R, laiton, .19, .03, .022, (x0, -.86, .17), seg=30)
    O._anneau(R, laiton, .22, .03, .022, (x0, -.86, .36), seg=30)
    for i in range(10):
        a = TAU * i / 10
        O._tube(R, fer, [(x0 + math.cos(a) * .19, -.86 + math.sin(a) * .19, .16), (x0 + math.cos(a) * .22, -.86 + math.sin(a) * .22, .36)], .010, 2, 6)
    for i in range(6):
        a, rr = i * 2.4, .11 if i else 0
        p = V((x0 + math.cos(a) * rr, -.86 + math.sin(a) * rr, .17))
        q = p + V((g.uniform(-.06, .06), g.uniform(-.05, .05), .36 + g.uniform(0, .14)))
        O._tube(R, ecorce, [p, q], .055, 2, 12)
        ax = (q - p).normalized()
        O._tour(R, coupe, [(.053, 0), (.05, .004)], 12, q, rot=ax.to_track_quat('Z', 'Y').to_euler())
    O._guingois(R, g, .30, 3.6)
    return R


# ---------------------------------------------------------------- sièges

def _velours_rase(nom, c, clair=2.6):
    """Velours qui accroche la lumière : sombre de face, vif en rasance, marbrures du poil couché."""
    nom = 'o_velours_rase_' + nom
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m, nt, b = M._nouvelle(nom)
    vec = M._coord(nt)
    f = M._bruit(nt, vec, 5.0, 6, 0.68, 0.8)
    col = M._rampe(nt, f, ((0.34, tuple(x * .55 for x in c)), (0.50, c), (0.68, tuple(min(1, x * 1.55) for x in c))))
    lw = M._n(nt, 'ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    p = M._n(nt, 'ShaderNodeMath', operation='POWER')
    p.inputs[1].default_value = 2.2
    nt.links.new(lw.outputs['Facing'], p.inputs[0])
    k = M._n(nt, 'ShaderNodeMapRange')
    k.inputs['To Min'].default_value = 0.72
    k.inputs['To Max'].default_value = clair
    nt.links.new(p.outputs[0], k.inputs['Value'])
    mul = M._n(nt, 'ShaderNodeVectorMath', operation='SCALE')
    nt.links.new(col, mul.inputs[0])
    nt.links.new(k.outputs['Result'], mul.inputs['Scale'])
    nt.links.new(mul.outputs[0], b.inputs['Base Color'])
    M._set(b, Roughness=0.72, Sheen_Weight=1.0, Sheen_Roughness=0.28, Specular_IOR_Level=0.15,
           Sheen_Tint=(min(1, c[0] * 2.5 + .10), min(1, c[1] * 2.5 + .08), min(1, c[2] * 2.5 + .06), 1))
    M._relief(nt, b, M._bruit(nt, vec, 260, 2), 0.35, 0.002)
    return m


def canape(graine=102, couleur=(0.27, 0.045, 0.014), longueur=2.5, courbe=0.55):
    """Canapé en coquille (velours roux à grosses côtes), assise courbe à coussins gonflés, ouverture vers -Y."""
    g = random.Random(graine)
    R = O._racine('canape')
    vel = _velours_rase('roux%d' % int(couleur[0] * 100), couleur)
    bois = M.bois('noyer', 'z')
    or_ = M.metal('vieilor')
    k = longueur / 2.5

    def spline(pts, n):
        return O._catmull([V((x * k, y, z)) for x, y, z in pts], n)
    # le chemin du dossier (en plan) et sa hauteur : de l'accoudoir gauche à l'accoudoir droit
    n = 240
    plan = [(-1.14, -.44, 0), (-1.27, -.18, 0), (-1.24, .14, 0), (-.94, .34, 0), (-.46, .38, 0), (0, .35, 0), (.46, .38, 0),
            (.94, .34, 0), (1.24, .14, 0), (1.27, -.18, 0), (1.14, -.44, 0)]
    ch = spline(plan, n)
    hauts = [(0, .66), (.08, .69), (.17, .74), (.26, .94), (.34, 1.08), (.42, 1.04), (.50, .93), (.58, 1.04), (.66, 1.08),
             (.74, .94), (.83, .74), (.92, .69), (1, .66)]
    d = [0.0]
    for a, b_ in zip(ch, ch[1:]):
        d.append(d[-1] + (b_ - a).length)
    L = d[-1]

    def en(s):
        i = 0
        t = s * L
        while i < n - 2 and d[i + 1] < t:
            i += 1
        p = ch[i].lerp(ch[i + 1], (t - d[i]) / (d[i + 1] - d[i] + 1e-9))
        tg = (ch[min(i + 2, n - 1)] - ch[max(i - 1, 0)]).normalized()
        return p, V((tg.y, -tg.x, 0))          # point, normale vers l'intérieur du canapé
    nc = 23   # côtes

    def cote(s):
        return abs(math.sin(PI * s * nc)) ** .45

    def dossier(u, v):
        s = u
        p, nor = en(s)
        h = O._interp(hauts, s)
        bout = max(0.0, min(1.0, min(s, 1 - s) * 40)) ** .5
        gonfle = .45 + .55 * cote(s)
        # section fermée (n vers l'intérieur, z) : face intérieure capitonnée, gros boudin roulé en haut, dos lisse
        sec = [(.085, .36), (.105, .50), (.115, .40 * h + .30), (.095, h - .17), (.075, h - .10), (.085, h - .045), (.045, h),
               (-.035, h + .012), (-.115, h - .03), (-.14, h - .10), (-.11, h - .17), (-.085, h - .22), (-.09, .36), (0, .33), (.085, .36)]
        t = v * (len(sec) - 1)
        i = min(int(t), len(sec) - 2)
        f = t - i
        a, b_, c, e = sec[i - 1 if i else len(sec) - 2], sec[i], sec[i + 1], sec[i + 2 if i + 2 < len(sec) else 1]
        cr = lambda q: .5 * (2 * b_[q] + (-a[q] + c[q]) * f + (2 * a[q] - 5 * b_[q] + 4 * c[q] - e[q]) * f * f + (-a[q] + 3 * b_[q] - 3 * c[q] + e[q]) * f ** 3)
        nn, z = cr(0), cr(1)
        if 0 < t < 7.5:                      # les côtes ne marquent que l'intérieur et le dessus
            force = min(1.0, t, (7.5 - t) / 1.5)
            nn = nn * (1 - force) + (nn * gonfle + .030 * (cote(s) - .6)) * force
            if t > 3:
                z += .022 * (cote(s) - .7) * force
        nn *= bout
        q = p + nor * nn
        return V((q.x, q.y, .36 + (z - .36) * (.55 + .45 * bout)))
    _grille(R, vel, dossier, 190, 42, 'dossier', 80)
    for s in (0.0, 1.0):       # les bouts roulés des accoudoirs : rosace de velours et bouton
        p, nor = en(s * .996 + .002)
        tg = V((-nor.y, nor.x, 0)) * (1 if s else -1)
        c = V((p.x, p.y, .58))
        O._sphere(R, vel, .095, c, 24, 12, (1, .45, 1.05))
        av = V((0, -1, 0))
        for i in range(12):
            a = TAU * i / 12
            r_ = V((math.cos(a), 0, math.sin(a)))
            O._tube(R, vel, [c + av * .048 + r_ * .012, c + av * .052 + r_ * .05, c + av * .03 + r_ * .088], [.007, .014, .006], 7, 6, 'plis')
        O._sphere(R, or_, .024, c + av * .055, 12, 8, (1, .6, 1))
        O._tube(R, bois, [c + V((0, -.02, -.11)), c + V((0, -.035, -.22)), V((c.x, c.y - .02, .24))], [.05, .035, .055], 10, 10, 'console')

    # ---- l'assise : socle rond en façade, puis trois coussins gonflés
    devant = spline([(-1.17, -.42, 0), (-.80, -.47, 0), (-.40, -.49, 0), (0, -.53, 0), (.40, -.49, 0), (.80, -.47, 0), (1.17, -.42, 0)], 121)
    fond = spline([(-1.17, -.10, 0), (-.90, .24, 0), (-.46, .30, 0), (0, .27, 0), (.46, .30, 0), (.90, .24, 0), (1.17, -.10, 0)], 121)

    def pt(u, w):
        t = u * 120
        i = min(int(t), 119)
        a = devant[i].lerp(devant[i + 1], t - i)
        b_ = fond[i].lerp(fond[i + 1], t - i)
        return a.lerp(b_, w)

    def pave(u0, u1, z0, z1, gonfle, mat, nom, nu=40, nv=24, avant=0.0, passepoil=True):
        def f(u, v):
            a = v * TAU
            c, s = math.cos(a), math.sin(a)
            cw, sz = math.copysign(abs(c) ** .42, c), math.copysign(abs(s) ** .55, s)
            uu = u * 2 - 1
            bout = max(0.0, 1 - abs(uu) ** 10) ** .35
            w = .5 - .5 * cw * (.72 + .28 * bout)
            p = pt(u0 + (u1 - u0) * u, w)
            p.y -= avant * (1 - w)
            mil = (z0 + z1) / 2
            dh = (z1 - z0) / 2
            bombe = gonfle * (1 - uu * uu) ** .6 * max(0.0, s) * (1 - c * c) ** .5
            p.z = mil + sz * dh * (.35 + .65 * bout) + bombe + noise.noise(V((p.x * 7, p.y * 7, s))) * .006
            return p
        _grille(R, mat, f, nu, nv, nom, 80)
        if passepoil:
            for v in (.125, .875, .375) if nom == 'coussin' else (.375,):
                pts = [f(.015 + .97 * i / 40, v) for i in range(41)]
                vv, ff = [], []
                O._tube_data(vv, ff, pts, .0085, 6, True)
                O._maille('passepoil', vv, ff, vel, R, angle=70)
    pave(0, 1, .20, .35, 0, vel, 'socle', 90, 24, .015)
    for u0, u1 in ((.015, .335), (.338, .662), (.665, .985)):
        pave(u0, u1, .335, .505, .055, vel, 'coussin', 38, 28)
    # ---- ceinture de bois, clous, pieds tournés
    base = [V((p.x, p.y - .005, .185)) for p in devant[::3]]
    O._tube(R, bois, base, .040, 60, 12, 'ceinture', aplati=1.3)
    _clous(R, [p + V((0, -.042, .052)) for p in base], .0105, .034)
    for i in range(1, 40, 2):
        a = base[i]
        O._sphere(R, bois, .021, (a.x, a.y - .018, .15), 10, 6, (1.5, 1, .8))
    for u, w in ((.04, .04), (.35, .02), (.65, .02), (.96, .04), (.08, .95), (.50, .98), (.92, .95)):
        p = pt(u, w)
        O._tour(R, bois, [(.020, 0), (.034, .014), (.022, .030), (.030, .045), (.048, .085), (.052, .115), (.030, .135), (.046, .155), (.050, .175)], 18, (p.x, p.y, 0), nom='pied')
        O._anneau(R, or_, .030, .012, .010, (p.x, p.y, .034), seg=18)
    # ---- coussins jetés : étoile brodée et brocart
    brod = _image_ou(_image_defaut(None, 'brocart.png'), _velours_rase('ocre', (.42, .22, .04)))
    for x, y, rz, penche, mat, ech in ((-.66, .02, .42, .30, _velours_rase('canard', (.012, .085, .075)), 1.0),
                                       (.60, .05, -.35, .36, _velours_rase('ocre', (.42, .22, .030)), 1.05)):
        co = O._racine('coussin_pose')
        O._attacher(co, R)
        O._coussin(co, mat, 0, 0, 0, .40 * ech, .38 * ech, .15, g, 15, .65, or_)
        co.location = (x * k, y, .70)
        co.rotation_euler = (PI / 2 - penche, g.uniform(-.2, .2), rz)
        et = []
        for i in range(16):
            a = TAU * i / 16 + PI / 2
            r_ = .115 if i % 4 == 0 else (.070 if i % 2 == 0 else .030)
            et.append((math.cos(a) * r_, math.sin(a) * r_))
        v = [(px, py, .15 * .5 * (1 + .65 * (1 - (px / .2) ** 2) * (1 - (py / .19) ** 2)) + .006) for px, py in et] + [(0, 0, .15 * .5 * 1.65 + .016)]
        O._maille('etoile', v, [(i, (i + 1) % 16, 16) for i in range(16)], or_, co, lisse=False)
    O._guingois(R, g, .25, 1.2)
    return R


def bergere(graine=103, couleur=(0.050, 0.072, 0.012)):
    """Bergère à oreilles, velours vert, clous de laiton, pieds tournés."""
    g = random.Random(graine)
    R = O._racine('bergere')
    vel, bois = _tissu('vert%d' % int(couleur[1] * 1000), couleur), M.bois('noyer', 'z')
    O._boite(R, vel, (.76, .70, .18), (0, 0, .29), .06, 4)
    O._coussin(R, vel, 0, -.05, .43, .56, .60, .15, g, 15, .45, vel)
    larg = [(.36, .28), (.8, .30), (1.05, .31), (1.14, .24), (1.19, .08)]

    def dos(u, v):
        z = .36 + .83 * v
        t = u * 2 - 1
        x = t * O._interp(larg, z)
        creux = .030 * math.exp(-((math.sin(x * PI / .17) ** 2 + math.sin((z - .62) * PI / .19) ** 2) / .07)) if .55 < z < 1.05 and abs(x) < .22 else 0
        y = .19 + .14 * v - .06 * (1 - t * t) * (1 - v ** 6) + creux + .10 * max(0, abs(t) - .8) ** 2 / .04 * .3
        return (x, y, z)
    _grille(R, vel, dos, 48, 48, 'dossier', 75)

    def arriere(u, v):
        z = .28 + .91 * v
        t = u * 2 - 1
        return (-t * O._interp(larg, max(.36, z)), .33 + .13 * v - .05 * abs(t) ** 4 - .05 * v ** 8, z)
    _grille(R, vel, arriere, 20, 24, 'dos', 75)
    for s in (-1, 1):
        x = s * .34
        # oreille : joue épaisse qui avance en haut du dossier
        yz = [(.40, .40), (.43, .90), (.40, 1.12), (.30, 1.17), (.16, 1.10), (.08, .96), (.14, .82), (.03, .68), (.16, .50)]
        pts = [V((x + s * .02 + s * .02 * math.sin(i), y, z)) for i, (y, z) in enumerate(yz)]
        o = _prisme(R, vel, [(y, z) for y, z in yz], -.055, .055, .045, (x + s * .01, 0, 0), (0, 0, PI / 2), 'oreille')
        O._tube(R, vel, [V((x + s * .012, y, z)) for y, z in yz[1:-1]], .052, 40, 10, 'bourrelet')
        del pts, o
        # accoudoir roulé
        O._boite(R, vel, (.12, .62, .24), (x + s * .04, -.03, .46), .05, 4)
        O._tube(R, vel, [(x + s * .05, -.36, .60), (x + s * .055, -.1, .605), (x + s * .045, .25, .63)], [.085, .08, .065],
                14, 20, 'rouleau')
        cx = x + s * .05
        O._sphere(R, vel, .083, (cx, -.36, .60), 22, 10, (1, .3, 1))
        _clous(R, [(cx + .072 * math.cos(a), -.388, .60 + .072 * math.sin(a)) for a in [TAU * i / 24 for i in range(25)]], .01, .028)
        _clous(R, [(cx - .05, -.345, .52), (cx - .05, -.345, .22)], .01, .028)
        _clous(R, [(cx + .05, -.345, .52), (cx + .05, -.345, .22)], .01, .028)
        for y in (-.29, .29):
            _balustre(R, bois, (s * .33, y, 0), .21, .036, 12, 'pied')
    _clous(R, [(-.37, -.355, .215), (.37, -.355, .215)], .01, .028)
    O._guingois(R, g, .6, 1.2)
    return R


def fauteuil_theatre(graine=104, couleur=(0.20, 0.008, 0.012)):
    """Fauteuil de théâtre (rangée : copier tous les 0,68 m)."""
    g = random.Random(graine)
    R = O._racine('fauteuil_theatre')
    vel, bois = _tissu('theatre', couleur), M.bois('miel', 'z')
    contour = [(-.27, .45), (.27, .45), (.29, .84)] + _arc(0, .84, .29, .20, 0, PI, 20)[1:-1] + [(-.29, .84)]
    _prisme(R, vel, contour, .19, .29, .045)
    chemin = [(.29, .42)] + _arc(0, .84, .29, .20, 0, PI, 28) + [(-.29, .42)]
    _profil(R, bois, chemin, _section(.05, .035, .22))
    _clous(R, [(x * .91, .185, z - .02) for x, z in chemin], .008, .03)
    O._coussin(R, vel, 0, -.02, .43, .52, .48, .13, g, 14, .4, vel)
    O._boite(R, bois, (.56, .46, .07), (0, .01, .34), .02)
    for s in (-1, 1):
        x = s * .31
        O._boite(R, bois, (.05, .40, .36), (x, .0, .40), .02)
        O._tube(R, bois, [(x, -.20, .58), (x, -.225, .40), (x, -.19, .22), (x, -.25, .02)], [.032, .024, .022, .032], 16, 10, 'console')
        O._tube(R, bois, [(x, .16, .30), (x, .22, .15), (x, .28, .02)], [.032, .024, .028], 12, 10, 'pied')
        O._tube(R, vel, [(x, -.22, .615), (x, .0, .63), (x, .22, .65)], .048, 10, 12, 'manchette')
        O._sphere(R, bois, .036, (x, -.245, .595), 12, 8)
    O._guingois(R, g, .4, 1.0)
    return R


def chaise(modele=0, graine=105):
    """Huit chaises toutes différentes : 0 ogivale, 1 à barrettes, 2 médaillon, 3 trône rouge, 4 à fuseaux,
    5 lyre, 6 toute petite et haute sur pattes, 7 fauteuil vert à bras."""
    m = modele % 8
    g = random.Random(graine + m * 13)
    R = O._racine('chaise')
    bois = M.bois(('noyer', 'acajou', 'miel', 'noyer', 'miel', 'acajou', 'miel', 'noyer')[m], 'z')
    assise = (_tissu('c_grenat', (.16, .01, .012)), _tissu('c_paille', (.40, .24, .07)), _tissu('c_rose', (.30, .06, .08)),
              _tissu('c_grenat', (.16, .01, .012)), bois, _tissu('c_bleu', (.012, .055, .11)), _tissu('c_rouge', (.28, .02, .01)),
              _tissu('c_vert', (.014, .07, .04)))[m]
    l, p, ha = .46, .44, .47
    if m == 6:
        l, p, ha = .26, .25, .58
    H = (1.25, 1.12, 1.0, 1.75, 1.08, 1.05, .98, 1.12)[m]
    O._boite(R, bois, (l, p, .055), (0, 0, ha - .04), .014)
    O._coussin(R, assise, 0, -.005, ha + .008, l - .05, p - .05, .055, g, 10, .35)
    yd = p / 2 - .025
    for s in (-1, 1):
        x = s * (l / 2 - .03)
        if m in (2, 3, 5, 7):
            _pied_galbe(R, bois, x, -yd, ha - .05, .027, s * .6, -1)
        elif m == 6:
            O._tube(R, bois, [(x * 1.5, -yd * 1.4, 0), (x, -yd, ha - .05)], .014, 2, 8, 'pied')
        else:
            _balustre(R, bois, (x, -yd, 0), ha - .05, .028, 12, 'pied')
        O._tube(R, bois, [(x, yd + .05, 0), (x, yd, ha * .5), (x, yd, ha), (x * (1.04 if m == 3 else .98), yd + (H - ha) * .11, H - .04)],
                [.024, .026, .030, .022], 18, 10, 'montant')
        if m not in (2, 3, 5, 7):
            O._tube(R, bois, [(x, -yd, .14), (x, yd + .02, .14)], .011, 2, 8, 'barre')
    xm = l / 2 - .03

    def y_(z):
        return yd + (z - ha) * .11

    def incline(o):
        o.rotation_euler = (-math.atan(.11), 0, 0)
        o.location = (0, yd + ha * 0 - 0, 0)
        o.location.y = y_(ha) + 0
        o.location.z = 0
        # rotation autour de la hauteur d'assise
        o.location = V((0, y_(ha), ha)) - Euler((-math.atan(.11), 0, 0)).to_matrix() @ V((0, 0, ha))
        return o
    sec = _section(.040, .022, .014)
    if m == 0:
        incline(_profil(R, bois, [(-xm, ha + .42)] + _ogive(xm, ha + .42, .34)[1:-1] + [(xm, ha + .42)], sec))
        incline(_profil(R, bois, [(-xm, ha + .14), (xm, ha + .14)], sec))
        for x in (-xm / 2, 0, xm / 2):
            incline(_profil(R, bois, [(x, ha + .14), (x, ha + .50)], _section(.022, .018, .01)))
        for cx in (-xm / 2, xm / 2):
            incline(_profil(R, bois, _ogive(xm / 2, ha + .48, .14, 8), _section(.018, .018, .01), pos=(0, 0, 0))).location.x = cx
        incline(_profil(R, bois, _arc(0, H - .17, .05, .05, 0, TAU, 20)[:-1], _section(.02, .018, .01), True))
        O._sphere(R, M.metal('vieilor'), .022, (0, y_(H), H + .012), 10, 8, (1, 1, 1.5))
    elif m == 1:
        for i in range(4):
            z = ha + .14 + i * .15
            c = [(-xm + 2 * xm * k / 12, z + .022 * math.sin(PI * k / 12) ** 2) for k in range(13)]
            _prisme(R, bois, c + [(x, z_ + .052) for x, z_ in reversed(c)], y_(z) - .009, y_(z) + .009, .006)
        for s in (-1, 1):
            O._sphere(R, bois, .030, (s * xm * .98, y_(H), H - .02), 12, 8, (1, 1, 1.4))
    elif m == 2:
        zc = ha + .34
        ov = _arc(0, zc, .20, .24, 0, TAU, 40)[:-1]
        incline(_prisme(R, assise, ov, -.022, .02, .018))
        incline(_profil(R, bois, ov, _section(.045, .035, .012), True))
        incline(_profil(R, bois, [(0, ha), (0, ha + .10)], _section(.06, .02, .01)))
        incline(_profil(R, M.metal('vieilor'), _arc(0, zc + .27, .05, .025, 0, PI, 12), _section(.016, .016, .0)))
    elif m == 3:
        cont = [(-xm * .8, ha + .1), (xm * .8, ha + .1), (xm * .85, H - .28)] + _ogive(xm * .85, H - .28, .24)[::-1][1:-1] + [(-xm * .85, H - .28)]
        incline(_prisme(R, assise, cont, -.028, .018, .022))
        incline(_profil(R, M.metal('vieilor'), cont, _section(.035, .03, -.012), True))
        _clous(R, [(x * .86, y_(z) - .04, z) for x, z in cont[2:-1]], .008, .04)
        for x, z in ((0, H + .02), (-xm, H - .04), (xm, H - .04)):
            O._tour(R, M.metal('vieilor'), [(.022, 0), (.034, .025), (.012, .055), (.018, .075), (.001, .11)], 12, (x * 1.04, y_(z), z - .03))
        incline(_profil(R, M.metal('vieilor'), _arc(0, ha + .70, .07, .11, 0, TAU, 20)[:-1], _section(.016, .016, -.026), True))
    elif m == 4:
        for i in range(6):
            x = -xm * .78 + i * xm * 1.56 / 5
            O._tube(R, bois, [(x * .8, yd, ha), (x, y_(H - .08), H - .1)], [.009, .016, .008], 10, 8, 'fuseau')
        c = _arc(0, H - .17, xm * 1.08, .09, 0, PI, 24)
        incline(_prisme(R, bois, c + [(x * .96, z - .045 - .02 * math.sin(PI * i / 24)) for i, (x, z) in enumerate(reversed(c))], -.016, .016, .008))
    elif m == 5:
        for s in (-1, 1):
            O._tube(R, bois, [(s * .02, y_(ha + .06), ha + .06), (s * .13, y_(ha + .2), ha + .18), (s * .045, y_(ha + .34), ha + .34),
                              (s * .075, y_(ha + .46), ha + .46), (s * .13, y_(ha + .44), ha + .44)], [.018, .022, .012, .012, .016], 26, 10, 'lyre')
        for i in (-1, 0, 1):
            O._tube(R, M.metal('laiton'), [(i * .018, y_(ha + .06), ha + .06), (i * .018, y_(H - .1), H - .1)], .0025, 2, 5, 'corde')
        c = _arc(0, H - .10, xm * 1.05, .07, 0, PI, 20)
        incline(_prisme(R, bois, c + [(-xm, H - .13), (xm, H - .13)][::1], -.017, .017, .008))
    elif m == 6:
        incline(_prisme(R, assise, _arc(0, H - .12, .10, .10, 0, TAU, 28)[:-1], -.016, .016, .01))
        incline(_profil(R, bois, _arc(0, H - .12, .10, .10, 0, TAU, 28)[:-1], _section(.028, .026, .012), True))
        incline(_profil(R, bois, [(0, ha), (0, H - .22)], _section(.035, .018, .009)))
    else:
        cont = [(-xm * .8, ha + .12), (xm * .8, ha + .12), (xm * .92, H - .2)] + _arc(0, H - .2, xm * .92, .18, 0, PI, 20)[1:-1] + [(-xm * .92, H - .2)]
        incline(_prisme(R, assise, cont, -.032, .022, .028))
        incline(_profil(R, bois, cont, _section(.042, .032, .012), True))
        _clous(R, [(x * .82, y_(z) - .045, z - .02) for x, z in cont[1:-1]], .007, .032)
        for s in (-1, 1):
            x = s * (l / 2 - .01)
            O._tube(R, bois, [(x, yd, ha + .26), (x * 1.08, -.02, ha + .21), (x * 1.06, -yd + .04, ha + .19), (x * 1.06, -yd + .05, ha + .13)],
                    [.022, .024, .03, .018], 20, 10, 'bras')
            O._tube(R, bois, [(x, -yd + .07, ha - .03), (x * 1.08, -yd + .09, ha + .09), (x * 1.06, -yd + .06, ha + .18)], .018, 12, 8)
            O._coussin(R, assise, x * 1.07, -.04, ha + .235, .06, .19, .045, g, 8, .3)
    O._guingois(R, g, .7, H)
    return R


# ---------------------------------------------------------------- tables et meubles d'appui

def longue_table(graine=106, longueur=4.0, largeur=1.15):
    """Longue table de réfectoire (axe X), pieds tournés renflés et entretoise. Dessus à 0,78."""
    g = random.Random(graine)
    R = O._racine('longue_table')
    b, bz = M.bois('acajou', 'x'), M.bois('noyer', 'z')
    L, P, H = longueur, largeur, .78
    for k in range(5):
        O._boite(R, b, (L, P / 5 - .004, .055), (g.uniform(-.008, .008), -P / 2 + (k + .5) * P / 5, H - .028 - g.uniform(0, .004)), .009)
    for s in (-1, 1):
        O._boite(R, b, (.09, P + .02, .062), (s * (L / 2 + .045), 0, H - .031), .016)
    n = max(2, int(round(L / 1.8)) + 1)
    xs = [-L / 2 + .25 + i * (L - .5) / (n - 1) for i in range(n)]
    for y in (-P / 2 + .14, P / 2 - .14):
        O._boite(R, b, (L - .42, .035, .11), (0, y, H - .11), .01)
        for x in xs:
            O._tour(R, bz, [(.055, 0), (.065, .02), (.045, .05), (.06, .08), (.065, .15), (.040, .18), (.055, .22), (.095, .31),
                            (.092, .37), (.045, .45), (.038, .54), (.058, .57), (.04, .60), (.055, .63), (.06, H - .06)],
                    20, (x, y, 0), nom='pied')
            O._boite(R, bz, (.13, .13, .10), (x, y, H - .11), .014)
    for x in xs:
        O._boite(R, bz, (.07, P - .28, .07), (x, 0, .13), .018)
    O._boite(R, bz, (L - .5, .08, .06), (0, 0, .13), .02)
    O._guingois(R, g, .25, H)
    return R


def bureau(graine=107, accessoires=True):
    """Bureau à caisson et pieds galbés, sous-main de cuir, lampe de cuivre, encrier, plume, cahier ouvert."""
    g = random.Random(graine)
    R = O._racine('bureau')
    b, laiton = M.bois('acajou', 'x'), M.metal('laiton')
    H = .77
    _plateau(R, b, 1.35, .68, H, .05)
    O._boite(R, M.uni('cuir_sousmain', (.018, .075, .045), .4, 0, .4, 120), (.72, .42, .004), (-.08, -.04, H + .001), .001, 1)
    for s in (-1, 1):
        x = s * .47
        O._boite(R, M.bois('acajou', 'z'), (.34, .58, .30), (x, .01, H - .20), .012)
        for j in range(2):
            _tiroir(R, x, -.29, H - .115 - j * .14, .28, .12)
        for dx in (-.14, .14):
            for y in (-.25, .27):
                _pied_galbe(R, M.bois('noyer', 'z'), x + dx, y, H - .34, .030, math.copysign(1, dx), math.copysign(1, y))
    _tiroir(R, 0, -.29, H - .10, .56, .09)
    O._boite(R, b, (.60, .02, .22), (0, .29, H - .16), .006)
    if accessoires:
        # lampe à réflecteur
        O._tour(R, laiton, [(.085, 0), (.09, .012), (.05, .022), (.012, .05), (.009, .34)], 24, (.46, .12, H))
        O._tube(R, laiton, [(.46, .12, H + .34), (.44, .10, H + .40), (.36, .04, H + .40)], .008, 12, 8)
        ab = O._tour(R, laiton, [(.115, 0), (.11, .02), (.085, .065), (.045, .09), (.006, .10)], 28, (.34, .02, H + .315), fond=False)
        ab.visible_shadow = True
        am = O._sphere(R, M.emissif('ampoule', (1.0, .62, .25), 14.0), .032, (.34, .02, H + .345), 12, 8)
        am.lightgroup = 'lampe'
        O._lampe_point(R, (.34, .02, H + .33), 8, (1.0, .6, .25), 'lampe', .04)
        # cahier ouvert
        page = M.uni('pages', (0.75, 0.58, 0.32), 0.8, 0, 0.5, 500)
        for s in (-1, 1):
            _grille(R, page, lambda u, v, s=s: (-.08 + s * u * .19, -.19 + v * .27, H + .012 + .022 * math.sin(min(1, u * 2.2) * PI / 2) * (1 - .6 * u)), 10, 2, 'page')
        O._boite(R, M.uni('reliure0', (.22, .02, .015), .45, 0, .5, 90), (.40, .285, .008), (-.08, -.055, H + .006), .003)
        # encrier et plume
        O._tour(R, M.uni('encre', (.008, .012, .045), .08, 0, 0, 20, Coat_Weight=1.0), [(.045, 0), (.05, .02), (.04, .055), (.018, .068), (.018, .085)], 16, (-.48, -.05, H))
        O._anneau(R, laiton, .020, .012, .006, (-.48, -.05, H + .088), seg=16)
        tige = [V((-.48, -.05, H + .07)), V((-.52, -.04, H + .20)), V((-.60, -.02, H + .33))]
        O._tube(R, laiton, tige, [.004, .0015], 12, 6)
        plume = M.uni('plume_oie', (.80, .74, .62), .6, 0, .3, 300)
        pts = O._catmull(tige, 20)
        for i in range(5, 19):
            for s in (-1, 1):
                w = .040 * math.sin(PI * (i - 4) / 16) + .004
                O._tube(R, plume, [pts[i], pts[i + 1] + V((s * w * .8, 0, s * -w * .25 + .012))], [.0045, .001], 3, 4, 'barbe', aplati=.3)
    O._guingois(R, g, .35, H)
    return R


def paravent(graine=108, feuilles=3, image=None):
    """Paravent à arcs brisés, en accordéon. `image` : peinture des panneaux (découpée en tranches)."""
    g = random.Random(graine)
    R = O._racine('paravent')
    b, or_ = M.bois('noyer', 'z'), M.metal('vieilor')
    l, H = .58, 1.75
    fond = _image_ou(_image_defaut(image, 'paravent.png'), M.uni('paravent_uni', (.015, .055, .040), .45, 0, .2, 12))
    x = -feuilles * l * .94 / 2
    for k in range(feuilles):
        a = math.radians(20) * (1 if k % 2 else -1)
        d = V((math.cos(a), math.sin(a), 0))
        e = O._racine('feuille')
        O._attacher(e, R)
        e.location = V((x, -math.sin(a) * l / 2, 0)) + d * l / 2
        e.rotation_euler = (0, 0, a)
        demi = l / 2 - .03
        cont = [(-demi, .14), (demi, .14), (demi, H - .30)] + _ogive(demi, H - .30, .26)[::-1][1:-1] + [(-demi, H - .30)]
        v = [(cx, -.004, z) for cx, z in cont]
        t = O._maille('toile', v, [tuple(range(len(v)))], fond, e, lisse=False, recalc=False)
        if t.data.polygons[0].normal.y > 0:
            t.data.flip_normals()
        uv = t.data.uv_layers.new(name='UVMap')
        for li, loop in enumerate(t.data.loops):
            cx, _, z = t.data.vertices[loop.vertex_index].co
            uv.data[li].uv = ((k + (cx + demi) / (2 * demi)) / feuilles, (z - .14) / (H - .18))
        _prisme(e, b, cont, -.001, .022, .004)
        _profil(e, b, cont, _section(.060, .034, .014), True)
        _profil(e, or_, cont, [(-.036, -.008), (-.030, -.026), (-.022, -.008)], True)
        for s in (-1, 1):
            O._tube(e, b, [(s * (demi + .012), 0, 0), (s * (demi + .012), 0, H - .28)], .022, 2, 8, 'montant')
            O._tour(e, or_, [(.022, 0), (.030, .02), (.012, .04), (.018, .06), (.001, .09)], 10, (s * (demi + .012), 0, H - .28))
        _profil(e, b, [(-demi, .10), (demi, .10)], _section(.07, .03, .012))
        x += d.x * l
    return R


def malle(graine=109, ouverte=True):
    """Malle de voyage à couvercle bombé, coins et ferrures de laiton, capitonnage et linge."""
    g = random.Random(graine)
    R = O._racine('malle')
    cuir = M.uni('cuir_malle', (.030, .070, .058), .45, 0, .7, 60)
    b, laiton = M.bois('miel', 'x'), M.metal('vieilor')
    L, P, H = .95, .55, .40
    O._boite(R, cuir, (L, .045, H), (0, -P / 2, H / 2), .014)
    O._boite(R, cuir, (L, .045, H), (0, P / 2, H / 2), .014)
    for s in (-1, 1):
        O._boite(R, cuir, (.045, P, H), (s * (L / 2 - .022), 0, H / 2), .014)
    O._boite(R, cuir, (L, P, .045), (0, 0, .025), .012)
    couv = O._racine('couvercle')
    O._attacher(couv, R)
    couv.location = (0, P / 2, H + .004)

    def arc_(y, e=0.0):
        return (.06 + e) * max(0, 1 - (y / (P / 2)) ** 2) ** .6 + .05 + e
    prof = [(-P / 2 + P * i / 16, arc_(-P / 2 + P * i / 16)) for i in range(17)]
    co = _prisme(couv, cuir, prof + [(y * .93, z - .035) for y, z in reversed(prof)], -L / 2, L / 2, .012, (0, -P / 2, 0), (0, 0, PI / 2))
    del co
    for s in (-1, 1):
        _prisme(couv, cuir, [(-P / 2, 0), (P / 2, 0)] + prof[::-1], -.022, .022, .008, (s * (L / 2 - .022), -P / 2, 0), (0, 0, PI / 2))
    for x in (-L / 2 + .02, -L / 4, L / 4, L / 2 - .02):
        O._tube(couv, b, [(x, y - P / 2, arc_(y, .006)) for y, _ in prof], .017, 22, 8, 'latte')
        if abs(x) < L / 2 - .1:
            for y in (-P / 2 - .024, P / 2 + .024):
                O._boite(R, b, (.04, .012, H - .02), (x, y, H / 2), .005)
                for z in (.05, H - .05):
                    O._sphere(R, laiton, .010, (x, y - math.copysign(.008, -y), z), 8, 5)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for z in (.035, H - .035):
                O._boite(R, laiton, (.10, .10, .07), (sx * (L / 2 - .040), sy * (P / 2 - .027), z), .022, 2)
            O._boite(R, laiton, (.022, .022, H), (sx * (L / 2 - .006), sy * (P / 2 + .012), H / 2), .007)
    O._boite(R, laiton, (.11, .014, .11), (0, -P / 2 - .028, H - .075), .004)
    O._sphere(R, M.uni('insecte', (.01, .008, .006), .6), .012, (0, -P / 2 - .036, H - .08), 8, 6, (1, .3, 1.6))
    for z in (.02, H - .012):
        for y in (-P / 2 - .018, P / 2 + .018):
            O._tube(R, laiton, [(-L / 2, y, z), (L / 2, y, z)], .010, 2, 8)
    couv.rotation_euler = (math.radians(-105 if ouverte else 0), 0, 0)
    if ouverte:
        doublure = _tissu('doublure', (.38, .24, .10))

        def capiton(u, v):
            x, y = (u - .5) * (L - .08), -P + .04 + v * (P - .08)
            q = math.sin((x + y) * PI / .11) * math.sin((x - y) * PI / .11)
            return (x, y, .016 - .011 * abs(q) ** .5 + arc_(y + P / 2) * .35)
        _grille(couv, doublure, capiton, 90, 56, 'capiton')
        for i, (c, z) in enumerate((((.62, .50, .32), H * .60), ((.015, .075, .095), H * .80), ((.50, .36, .18), H * .93))):
            O._coussin(R, _tissu('linge%d' % i, c), g.uniform(-.1, .1), g.uniform(-.04, .02), z, .74 - i * .13, .42 - i * .05, .13, g, 16, .3)
        O._tube(R, _tissu('linge_pend', (.62, .50, .32)), [(-.22, -.05, H), (-.24, -.24, H + .04), (-.25, -.31, H - .04), (-.26, -.32, H - .2)],
                .075, 16, 12, 'etoffe', aplati=.18)
    return R


def lutrin(graine=110, image=None):
    """Lutrin sculpté portant un grand herbier ouvert. Pupitre à ~1,15 m."""
    g = random.Random(graine)
    R = O._racine('lutrin')
    b, bz, or_ = M.bois('acajou', 'x'), M.bois('noyer', 'z'), M.metal('vieilor')
    for i in range(4):
        a = TAU * i / 4 + PI / 4
        d = V((math.cos(a), math.sin(a), 0))
        O._tube(R, bz, [d * .05 + V((0, 0, .26)), d * .16 + V((0, 0, .20)), d * .22 + V((0, 0, .055)), d * .31 + V((0, 0, .03))],
                [.045, .05, .028, .022], 18, 10, 'pied')
        O._sphere(R, bz, .034, d * .31 + V((0, 0, .032)), 12, 8)
    _balustre(R, bz, (0, 0, .20), .84, .075, 24)
    pu = O._racine('pupitre')
    O._attacher(pu, R)
    pu.location = (0, 0, 1.12)
    pu.rotation_euler = (math.radians(32), 0, 0)
    O._boite(pu, b, (.86, .56, .04), (0, 0, 0), .012)
    O._boite(pu, b, (.90, .055, .07), (0, -.30, .03), .016)
    O._tube(pu, or_, [(-.44, -.33, .06), (.44, -.33, .06)], .011, 2, 8)
    cuir = M.uni('reliure1', (.16, .045, .012), .45, 0, .6, 90)
    O._boite(pu, cuir, (.80, .52, .025), (0, .01, .032), .008)
    image = _image_defaut(image, 'pages-fougeres.png')
    image = image if image and os.path.exists(image) else None
    page = _image_ou(image, M.uni('pages', (0.75, 0.58, 0.32), 0.8, 0, 0.5, 500))
    feuille = M.uni('fougere', (.035, .12, .02), .6)
    for s in (-1, 1):
        def f(u, v, s=s, d=0.0):
            x = s * u * .375
            z = .048 + d + .075 * math.sin(min(1.0, u * 2.4) * PI / 2) * (1 - .62 * u)
            return (x, -.235 + v * .49, z)
        for d in (0.0, -.012, -.024):
            _grille(pu, page, lambda u, v, f=f, d=d: f(u, v, d=d), 18, 2, 'page', uv=lambda u, v, s=s: (.5 + s * u * .5, v))
        if not image:
            pts = [V(f(.55 + .12 * math.sin(k / 10 * 2), .1 + .75 * k / 10)) + V((0, 0, .003)) for k in range(11)]
            O._tube(pu, feuille, pts, [.004, .001], 20, 4, 'tige')
            for k in range(1, 10):
                for c in (-1, 1):
                    p = pts[k]
                    u = abs(p.x) / .375 + c * .22 * (1 - k / 13)
                    q = V(f(min(.97, max(.06, u)), (p.y + .235) / .49 + .06)) + V((0, 0, .004))
                    O._tube(pu, feuille, [p, p.lerp(q, .5) + V((0, 0, .003)), q], [.003, .012, .001], 6, 4, 'foliole', aplati=.15)
    O._tube(pu, _tissu('signet', (.30, .012, .015)), [(0, .2, .075), (.01, -.2, .078), (.03, -.34, .05), (.035, -.36, -.14)], .012, 14, 5, 'signet', aplati=.15)
    for s in (-1, 1):
        O._tube(R, bz, [(s * .06, .02, .92), (s * .22, .02, 1.0), (s * .30, .05, 1.14)], [.035, .03, .02], 16, 8, 'console')
    O._guingois(R, g, .4, 1.3)
    return R


def rayonnage_courbe(graine=111, rayon=3.0, angle=60.0, hauteur=2.6, remplissage=0.92):
    """Bibliothèque cintrée (concave, ouverte vers -Y), garnie de livres. Centre de l'arc à y = -rayon."""
    g = random.Random(graine)
    R = O._racine('rayonnage_courbe')
    b, bz = M.bois('noyer', 'x'), M.bois('acajou', 'z')
    demi = math.radians(angle) / 2

    def P(a, r, z):
        return V((r * math.sin(a), r * math.cos(a) - rayon, z))
    prof = .30
    nk = max(2, int(round(angle / 20)) + 1)
    montants = [-demi + 2 * demi * i / (nk - 1) for i in range(nk)]
    for a in montants:
        o = O._boite(R, bz, (.075, prof + .05, hauteur), P(a, rayon - prof / 2 - .02, hauteur / 2), .016, rot=(0, 0, -a))
        del o
        _balustre(R, bz, P(a, rayon - prof - .055, .12), hauteur - .30, .026, 10, 'colonnette')
    ny = max(3, int((hauteur - .25) / .40))
    hz = (hauteur - .22) / ny
    for j in range(ny + 1):
        z = .10 + j * hz

        def tablette(u, v, z=z):
            a = -demi + 2 * demi * u
            r, dz = [(rayon, 0), (rayon - prof, 0), (rayon - prof - .012, -.018), (rayon - prof, -.036), (rayon, -.036), (rayon, 0)][int(round(v * 5))]
            return P(a, r, z + dz)
        _grille(R, b, tablette, 24, 5, 'tablette', 40)
    # arcs de couronnement
    for a0, a1 in zip(montants, montants[1:]):
        am = (a0 + a1) / 2
        demi_l = (rayon - prof) * math.sin((a1 - a0) / 2)
        e = O._racine('arc')
        O._attacher(e, R)
        e.location = P(am, rayon - prof - .01, 0)
        e.rotation_euler = (0, 0, -am)
        _profil(e, bz, _ogive(demi_l - .02, hauteur - .34, .24, 10), _section(.06, .045, .02))
        _prisme(e, b, [(-demi_l, hauteur - .33)] + _ogive(demi_l - .03, hauteur - .34, .24, 10)[1:-1] + [(demi_l, hauteur - .33), (demi_l, hauteur), (-demi_l, hauteur)], .0, .03, .006)
    for z, r, h in ((.05, prof + .10, .10), (hauteur + .02, prof + .07, .05), (hauteur + .07, prof + .12, .06)):
        def bandeau(u, v, z=z, r=r, h=h):
            a = -demi + 2 * demi * u
            rr, dz = [(rayon, -h / 2), (rayon - r, -h / 2), (rayon - r - .02, 0), (rayon - r, h / 2), (rayon, h / 2), (rayon, -h / 2)][int(round(v * 5))]
            return P(a, rr, z + dz)
        _grille(R, b, bandeau, 24, 5, 'bandeau', 40)
    # les livres : un seul maillage coloré
    v, f, col = [], [], []
    teintes = [(.22, .018, .012), (.018, .085, .062), (.025, .040, .13), (.20, .085, .018), (.095, .015, .055), (.28, .17, .05), (.05, .028, .016)]
    dore = (.62, .40, .09)

    teintes += [(.52, .40, .22), (.32, .012, .03), (.012, .13, .16), (.15, .19, .035), (.36, .13, .012), (.018, .012, .012)]

    def livre(a, z, ep, h, p, c, pen, couche=False):
        rr = rayon - prof + .025 + g.uniform(0, .05)
        k0 = .06 + g.random() * .10
        motif = g.randrange(4)
        etiq = tuple(x * .35 for x in c) if g.random() < .5 else (.45, .30, .13)
        bandes = [(0, c), (k0, c), (k0 + .008, dore), (k0 + .040, dore), (k0 + .048, c)]
        if motif < 2:
            bandes += [(.56, c), (.565, etiq), (.74, etiq), (.745, c)]
        if motif != 1:
            bandes += [(.86 - k0 / 2, c), (.866 - k0 / 2, dore), (.89 - k0 / 2, dore), (.896 - k0 / 2, c)]
        bandes += [(1, c)]
        k = len(v)
        bombe = g.uniform(.006, .016)
        for u, cc in bandes:
            for da, r in ((-ep / 2, rr + p), (-ep / 2, rr + bombe), (-ep * .30, rr), (ep * .30, rr), (ep / 2, rr + bombe), (ep / 2, rr + p)):
                if couche:       # à plat : l'épaisseur est en hauteur, le dos se lit de gauche à droite
                    v.append(P(a + (u - .5) * h / rayon, r, z + da + ep / 2))
                else:
                    zz = z + u * h
                    v.append(P(a + (da + pen * u * h) / rayon, r, zz))
                col.append(cc)
        for i in range(len(bandes) - 1):
            for j in range(6):
                x, y = k + i * 6 + j, k + i * 6 + (j + 1) % 6
                q = (x, y, y + 6, x + 6)
                f.append(q[::-1] if couche else q)
        f.append(tuple(k + (len(bandes) - 1) * 6 + j for j in range(6)))
        f.append(tuple(k + j for j in range(5, -1, -1)))

    laiton, vieux = M.metal('laiton'), M.metal('vieilor')

    def bibelot(sorte, a, z):
        c = P(a, rayon - prof / 2 - .03, z)
        e = O._racine('bibelot_pose')
        O._attacher(e, R)
        e.location = c
        e.rotation_euler = (0, 0, -a)
        if sorte == 0:       # sablier
            for zz in (0, .19):
                O._tour(e, vieux, [(.001, 0), (.058, 0), (.062, .012), (.001, .02)], 16, (0, 0, zz))
            for i in range(3):
                q = TAU * i / 3 + .3
                O._tube(e, vieux, [(math.cos(q) * .048, math.sin(q) * .048, .015), (math.cos(q) * .048, math.sin(q) * .048, .195)], .005, 2, 6)
            O._tour(e, M.verre(), [(.004, .02), (.038, .04), (.034, .07), (.006, .105), (.034, .14), (.038, .17), (.004, .19)], 16, fond=False).visible_shadow = False
            O._tour(e, M.uni('sable', (.90, .55, .14), .7, .2, 1.0, 200), [(.001, .022), (.033, .038), (.001, .075)], 16)
        elif sorte == 1:     # vase à col étroit et trois tiges sèches
            ton = ((.015, .10, .13), (.25, .02, .015), (.35, .22, .06))[g.randrange(3)]
            O._tour(e, M.uni('email%d' % int(ton[0] * 100), ton, .12, 0, .1, 8, Coat_Weight=.7), [(.03, 0), (.062, .04), (.068, .09), (.045, .15), (.02, .18), (.018, .21), (.03, .225), (.022, .225)], 24, module=lambda t, i: 1 + .04 * abs(math.sin(t * 5)))
            for i in range(4):
                q = g.uniform(-1, 1)
                tip = V((q * .07, g.uniform(-.03, .02), g.uniform(.31, .37)))
                O._tube(e, M.uni('tige', (.20, .13, .04), .8), [(0, 0, .2), (q * .02, 0, .27), tuple(tip)], .0028, 6, 4)
                for j in range(6):
                    O._sphere(e, M.uni('graine', (.55, .33, .10), .7), .007, tuple(tip + V((g.uniform(-.015, .015), g.uniform(-.015, .015), g.uniform(-.03, .012)))), 5, 3)
        elif sorte == 2:     # globe sur son pied
            O._tour(e, vieux, [(.001, 0), (.055, 0), (.050, .014), (.012, .025), (.012, .06)], 16)
            O._sphere(e, M.uni('globe_p', (.07, .20, .20), .25, 0, 1.0, 14, Coat_Weight=.6), .078, (0, 0, .135), 20, 12)
            O._anneau(e, laiton, .090, .010, .007, (0, 0, .135), (PI / 2, .4, 0), 32)
        elif sorte == 3:     # cristaux lumineux
            lum = M.emissif('cristal_bib', (.12, .75, .85), 1.4, base=(.10, .40, .45), rugo=.08)
            O._sphere(e, _pierre(), .07, (0, 0, .012), 12, 6, (1.3, 1, .45))
            for i in range(6):
                h_ = g.uniform(.07, .17) if i else .19
                r_ = h_ * .14
                O._tour(e, lum, [(r_ * .8, 0), (r_, h_ * .8), (.001, h_)], 6, (g.uniform(-.05, .05) if i else 0, g.uniform(-.03, .03), .02), rot=(g.uniform(-.4, .4), g.uniform(-.5, .5), 0))
        elif sorte == 4:     # bougie
            O._tour(e, vieux, [(.001, 0), (.055, 0), (.058, .01), (.02, .02), (.016, .05), (.034, .062), (.001, .066)], 16)
            O._cierge(e, (0, 0, .064), .020, .09, g, .5)
        else:                # coquillage enroulé
            mat = M.uni('nacre', (.72, .52, .36), .2, 0, .4, 40, Coat_Weight=.8)
            pts = []
            for i in range(60):
                t = i / 59 * TAU * 2.4
                r_ = .008 * math.exp(t * .15)
                pts.append((r_ * math.cos(t) * 1.6, 0, .085 + r_ * math.sin(t) * 1.6))
            O._tube(e, mat, pts, [.004, .012, .022, .034, .046], 60, 10, 'coquille')
    nb_baies = len(montants) - 1
    k_obj = g.randrange(6)
    for j in range(ny):
        z = .10 + j * hz + .002
        for bi, (a0, a1) in enumerate(zip(montants, montants[1:])):
            s, fin = a0 * rayon + .055, a1 * rayon - .055
            place = None
            if 0 < j and (j * 2 + bi) % 3 != 1:
                place = g.uniform(s + .10, fin - .14)
            pile = g.uniform(s + .15, fin - .20) if (j * 2 + bi) % 4 == 0 else None
            while s < fin - .02:
                if place is not None and s > place - .10:
                    bibelot(k_obj % 6, (s + .11) / rayon, z)
                    k_obj += 1
                    s += .23
                    place = None
                    continue
                if pile is not None and s > pile - .08:
                    zz = z
                    for i in range(g.randrange(3, 6)):
                        ep = g.uniform(.030, .052)
                        c = teintes[g.randrange(len(teintes))]
                        livre((s + .12 + g.uniform(-.015, .015)) / rayon, zz, ep, g.uniform(.17, .23), g.uniform(.15, .2), c, 0, True)
                        zz += ep + .001
                    s += .25
                    pile = None
                    continue
                ep = g.uniform(.022, .070)
                if g.random() > remplissage:
                    s += ep * 2.2
                    continue
                serie = g.random() < .14
                h = g.uniform(.46, .93) * (hz - .05)
                c = teintes[g.randrange(len(teintes))]
                c = tuple(x * g.uniform(.7, 1.3) for x in c)
                for _ in range(g.randrange(3, 6) if serie else 1):
                    if s > fin - .02:
                        break
                    pen = .26 if (not serie and g.random() < .08) else g.uniform(-.015, .015)
                    ep_ = min(ep, fin - s)
                    livre((s + ep_ / 2) / rayon, z, ep_ - .003, h, g.uniform(.15, .22), c, pen)
                    s += ep_ + (abs(pen) * h if pen > .1 else .001)
    O._maille('livres', v, f, M.peint('livres', .45, .35, 140, .15), R, angle=45, col=col)
    return R


def echelle(graine=112, hauteur=3.0, pente=14.0):
    """Échelle de bibliothèque en laiton, à roulettes, crochets en haut. Appuyée vers +Y."""
    g = random.Random(graine)
    R = O._racine('echelle')
    laiton, vieux, bois = M.metal('laiton'), M.metal('vieilor'), M.bois('acajou', 'x')
    d = math.tan(math.radians(pente))
    w = .26
    for s in (-1, 1):
        pts = [(s * w, 0, .08), (s * w * .94, hauteur * d, hauteur), (s * w * .94, hauteur * d + .06, hauteur + .10),
               (s * w * .94, hauteur * d + .16, hauteur + .08), (s * w * .94, hauteur * d + .17, hauteur - .03)]
        v, f = [], []
        O._tube_data(v, f, [V(pts[0]), V(pts[1])] and [V(pts[0]).lerp(V(pts[1]), i / 10) for i in range(10)] + O._catmull(pts[1:], 16), .022, 10)
        O._maille('montant', v, f, laiton, R, angle=60)
        _roue = O._anneau(R, vieux, .065, .022, .022, (s * w, -.01, .072), (0, PI / 2, 0), 24)
        for i in range(3):
            O._tube(R, vieux, [(s * w, -.01 - .06 * math.cos(i * PI / 3), .072 - .06 * math.sin(i * PI / 3)),
                               (s * w, -.01 + .06 * math.cos(i * PI / 3), .072 + .06 * math.sin(i * PI / 3))], .006, 2, 6)
        O._sphere(R, laiton, .022, (s * w, -.01, .072), 10, 8)
    n = int(hauteur / .27)
    for i in range(1, n + 1):
        z = i * hauteur / (n + .6)
        x = w * (1 - .06 * z / hauteur)
        O._boite(R, bois, (2 * x, .085, .028), (0, z * d, z), .010, rot=(0, g.uniform(-.008, .008), 0))
        for s in (-1, 1):
            O._sphere(R, vieux, .030, (s * x, z * d, z), 10, 8, (.8, 1, 1))
    return R


def globe_sur_pied(graine=113, rayon=0.30):
    """Grand globe dans son cercle d'horizon, sur piétement tourné (h ~1,2 m)."""
    g = random.Random(graine)
    R = O._racine('globe_sur_pied')
    b, bz, laiton = M.bois('acajou', 'x'), M.bois('noyer', 'z'), M.metal('laiton')
    r = rayon
    zc = .62 + r
    petit = O.globe(graine=graine, rayon=r)
    # on ne garde que la sphère et son méridien
    for o in list(petit.children):
        if o.name.startswith(('sphere', 'meridien', 'boule')):
            o.parent = R
            o.location.z += zc - (.17 + r * 1.14)
            if o.name.startswith(('sphere', 'meridien')):
                o.data.transform(Matrix.Translation((0, 0, zc - (.17 + r * 1.14))))
                o.location.z -= zc - (.17 + r * 1.14)
        else:
            bpy.data.objects.remove(o)
    bpy.data.objects.remove(petit)
    O._anneau(R, b, r * 1.22, .035, r * .17, (0, 0, zc), seg=72)
    O._anneau(R, laiton, r * 1.22, .008, r * .10, (0, 0, zc + .021), seg=72)
    for i in range(4):
        a = TAU * i / 4 + PI / 4
        d = V((math.cos(a), math.sin(a), 0))
        O._tube(R, bz, [d * r * 1.22 + V((0, 0, zc - .015)), d * r * 1.28 + V((0, 0, zc - r * .65)),
                        d * r * .78 + V((0, 0, zc - r * 1.18)), d * .045 + V((0, 0, .36))], [.028, .022, .030, .035], 24, 10, 'bras')
        O._tube(R, bz, [d * .05 + V((0, 0, .22)), d * .18 + V((0, 0, .17)), d * .25 + V((0, 0, .055)), d * .34 + V((0, 0, .03))],
                [.04, .044, .025, .022], 18, 10, 'pied')
        O._sphere(R, laiton, .030, d * .34 + V((0, 0, .03)), 12, 8)
    _balustre(R, bz, (0, 0, .17), .24, .065, 20)
    O._guingois(R, g, .3, 1.2)
    return R


# ---------------------------------------------------------------- feux et cuisine

def chandelier(graine=114, branches=3, hauteur=0.62, energie=2.0):
    """Chandelier de table à tige torsadée (serpentine) et bras en volutes."""
    g = random.Random(graine)
    R = O._racine('chandelier')
    or_ = M.metal('vieilor')
    H = hauteur
    O._tour(R, or_, [(.11, 0), (.115, .012), (.09, .022), (.085, .035), (.04, .055), (.018, .09), (.03, .11)], 32,
            module=lambda t, i: 1 + .05 * abs(math.sin(t * 8)) if i < 4 else 1)
    pts = []
    for i in range(70):
        u = i / 69
        a = u * TAU * 2.2
        rr = .032 * math.sin(PI * u)
        pts.append(V((rr * math.cos(a), rr * math.sin(a), .10 + u * (H * .62 - .10))))
    v, f = [], []
    O._tube_data(v, f, pts, [.018, .020, .012], 10)
    O._maille('tige', v, f, or_, R, angle=70)
    z = H * .62
    O._sphere(R, or_, .032, (0, 0, z), 16, 10)
    n = max(1, branches)
    bouts = []
    if n % 2:
        O._tube(R, or_, [(0, 0, z), (0, 0, H * .80)], .012, 2, 8)
        bouts.append((0, 0, H * .80))
    paires = n // 2
    for k in range(paires):
        for s in (-1, 1):
            x = s * (.14 + .12 * k)
            zz = H * .74 - .04 * k
            O._tube(R, or_, [(0, 0, z - .01), (x * .45, 0, z - .09 - .03 * k), (x * .95, 0, z - .05), (x, 0, zz)],
                    [.012, .010, .009], 22, 8, 'bras')
            O._tube(R, or_, [(x * .45, 0, z - .09 - .03 * k), (x * .30, 0, z - .035), (x * .16, 0, z - .06)], [.007, .002], 14, 6, 'volute')
            bouts.append((x, 0, zz))
    for x, y, zz in bouts:
        O._tour(R, or_, [(.012, 0), (.02, .012), (.048, .026), (.052, .036), (.04, .035), (.018, .028)], 20, (x, y, zz - .004))
        O._cierge(R, (x, y, zz + .028), .018, g.uniform(.13, .20), g, energie)
    O._guingois(R, g, .4, H)
    return R


def _spirale(R, mat, x, y, z, r, a0, sens, ep=.007, tours=1.25, n=22):
    """Volute plate dans le plan de face, du bord vers l'œil."""
    pts = []
    for i in range(n):
        u = i / (n - 1)
        a = a0 + sens * u * tours * TAU
        rr = r * (1 - .78 * u)
        pts.append(V((x + rr * math.cos(a), y, z + rr * math.sin(a))))
    v, f = [], []
    O._tube_data(v, f, pts, [ep * .6, ep * 1.15, ep * .45], 6)
    O._maille('volute', v, f, mat, R, angle=70)
    O._sphere(R, mat, ep * 1.05, tuple(pts[-1]), 8, 5)


def _rosace(R, mat, x, y, z, r, petales=8):
    v, f = [], []
    for i in range(petales):
        a = TAU * i / petales
        d = V((math.cos(a), 0, math.sin(a)))
        c = V((x, y, z))
        O._tube_data(v, f, [c + d * r * .22, c + d * r * .55 + V((0, -r * .14, 0)), c + d * r * .85 + V((0, -r * .06, 0)), c + d * r],
                     [r * .06, r * .20, r * .17, r * .02], 7, True, .55)
    O._maille('rosace', v, f, mat, R, angle=70)
    O._sphere(R, mat, r * .24, (x, y - r * .10, z), 10, 6, (1, .7, 1))


def _grille_feu(R, g, x, y, z, l, h):
    """Bouche de foyer en ogive : braises au fond, barreaux de fonte, cadre de laiton."""
    fer, vieux = _fonte(), M.metal('vieilor')
    a = [(-l / 2, -h / 2)] + _ogive(l / 2, h * .08, h * .42, 10) + [(l / 2, -h / 2)]
    _prisme(R, _feu('atre', 1.0, (1.0, .16, .008)), a, -.006, .004, 0, (x, y, z))
    vives = _feu('braise_vive', 6.0, (1.0, .30, .03))
    for i in range(14):
        O._sphere(R, vives, g.uniform(.012, .024), (x + g.uniform(-l * .4, l * .4), y - .008, z - h * .40 + g.uniform(0, h * .16)), 6, 4, (1, .5, .8))
    for i in range(-2, 3):
        dx = i * l * .17
        O._tube(R, fer, [(x + dx, y - .022, z - h / 2), (x + dx, y - .022, z + h * (.48 - abs(i) * .11))], .0065, 2, 6)
    O._tube(R, fer, [(x - l / 2, y - .024, z - h * .08), (x + l / 2, y - .024, z - h * .08)], .007, 2, 6)
    _profil(R, vieux, a, _section(.030, .030, -.004), True, (x, y, z))


def _porte_fonte(R, x, y, z, l, h, lueur=True):
    """Porte ouvragée : double moulure, rosace en relief, volutes d'angle, gonds à fleurons, poignée, rivets."""
    fer, laiton = _fonte(), M.metal('vieilor')
    cont = [(-l / 2, -h / 2), (l / 2, -h / 2), (l / 2, h / 2), (-l / 2, h / 2)]
    _prisme(R, fer, cont, -.020, .012, .008, (x, y, z))
    _profil(R, laiton, cont, _section(.024, .020, -.016), True, (x, y, z))
    li, hi = l / 2 - .038, h / 2 - .036
    if hi > .02:
        _profil(R, fer, [(-li, -hi), (li, -hi), (li, hi), (-li, hi)], _section(.014, .014, -.020), True, (x, y, z))
    yv = y - .030
    r = min(h * .19, l * .11)
    if h > .25:
        _rosace(R, laiton, x, yv, z - h * .16, min(l, h) * .17)
        a = [(-li * .62, z * 0 + h * .06)] + _ogive(li * .62, h * .16, h * .19, 10)[1:-1] + [(li * .62, h * .06)]
        _profil(R, laiton, a, _section(.012, .014, -.020), True, (x, y, z))
        for i in (-1, 0, 1):
            _rosace(R, laiton, x + i * li * .30, yv, z + h * .16 + (.03 if not i else 0), .020, 5)
        for sx in (-1, 1):
            _spirale(R, laiton, x + sx * li * .55, yv, z - h * .34, r * .75, PI / 2 + sx * .6, -sx, .0055)
    else:
        _rosace(R, laiton, x, yv, z, min(h * .26, .040), 6)
        for sx in (-1, 1):
            cx = x + sx * l * .24
            _spirale(R, laiton, cx, yv, z + .004, min(r, h * .22), PI / 2 + sx * PI / 2, sx, .0055)
            O._tube(R, laiton, [(x + sx * .045, yv, z - .004), (x + sx * l * .17, yv, z - h * .17), (cx + sx * l * .07, yv, z - h * .12)], [.003, .007, .002], 8, 6)
    for sx in (-1, 1):
        for sz in (-1, 1):
            O._sphere(R, laiton, .0095, (x + sx * (l / 2 - .020), y - .022, z + sz * (h / 2 - .020)), 8, 4)
    for sz in (-1, 1):
        zz = z + sz * h * .27
        O._tube(R, laiton, [(x - l / 2 - .008, y - .025, zz), (x - l * .30, y - .027, zz)], [.010, .006], 2, 7)
        O._sphere(R, laiton, .011, (x - l * .30 + .006, y - .027, zz), 8, 5, (1.6, .8, 1))
        O._tube(R, laiton, [(x - l / 2 - .012, y - .018, zz - .022), (x - l / 2 - .012, y - .018, zz + .022)], .009, 2, 8)
    O._tube(R, laiton, [(x + l * .36, y - .018, z - h * .12), (x + l * .36, y - .052, z - h * .08), (x + l * .36, y - .052, z + h * .08),
                        (x + l * .36, y - .018, z + h * .12)], .0085, 14, 8)


def fourneau(graine=115, largeur=1.6):
    """Fourneau de fonte ouvragée : portes à rosaces et volutes, foyer à braises, barre et rampes de laiton, crédence."""
    g = random.Random(graine)
    R = O._racine('fourneau')
    fer, laiton, vieux = _fonte(), M.metal('laiton'), M.metal('vieilor')
    L, P, H = largeur, .70, .90
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (L / 2 - .07), sy * (P / 2 - .07)
            _pied_galbe(R, vieux, x, y, .19, .052, sx * .5, sy)
            if sy < 0:
                for s2 in (-1, 1):
                    _spirale(R, vieux, x + s2 * .085, y - .035, .135, .045, PI / 2 - s2 * PI / 2, -s2, .009)
    O._boite(R, fer, (L, P, H - .21), (0, 0, .16 + (H - .21) / 2), .02, 3)
    for z, e, h in ((.17, .035, .035), (.215, .018, .016), (H - .075, .016, .016), (H - .035, .05, .03)):
        O._boite(R, vieux if h < .03 else fer, (L + e * 2, P + e * 2, h), (0, 0, z), .010)
    _plateau(R, fer, L + .14, P + .10, H + .025, .045)
    yf = -P / 2 - .006
    # tablier découpé sous la caisse
    bas = [(-L / 2 + .12, .17)] + [(-L / 2 + .12 + (L - .24) * i / 60, .115 - .035 * abs(math.sin(i * PI / 12)) ** .6 + .03 * (1 - abs(i - 30) / 30)) for i in range(61)] + [(L / 2 - .12, .17)]
    _prisme(R, fer, bas, yf - .012, yf + .03, .006)
    _porte_fonte(R, -L * .305, yf, .645, L * .29, .17, False)
    for dx in (-.105, .105):
        _grille_feu(R, g, -L * .305 + dx, yf - .004, .385, .17, .25)
    _porte_fonte(R, .015, yf, .52, L * .25, .50)
    for j in range(3):
        _porte_fonte(R, L * .318, yf, .69 - j * .175, L * .27, .15, False)
    for x in (-L * .135, L * .165, -L * .475, L * .478):     # pilastres
        _balustre(R, vieux, (x, yf - .012, .23), H - .31, .022, 10, 'pilastre')
        O._sphere(R, vieux, .022, (x, yf - .012, H - .075), 10, 6)
    # frise de volutes sous la table
    for i in range(12):
        x = -L / 2 + (i + .5) * L / 12
        s2 = 1 if i % 2 else -1
        _spirale(R, vieux, x, yf - .010, H - .128, .030, PI / 2 + s2 * PI / 2, s2, .0048, 1.1, 16)
    O._tube(R, laiton, [(-L / 2 - .05, -P / 2 - .095, H - .045), (L / 2 + .05, -P / 2 - .095, H - .045)], .017, 2, 12, 'barre')
    for x in (-L / 2 + .02, -L * .15, L * .17, L / 2 - .02):
        O._tube(R, vieux, [(x, -P / 2, H - .10), (x, -P / 2 - .05, H - .10), (x, -P / 2 - .095, H - .05)], .012, 10, 8)
    for s in (-1, 1):
        O._sphere(R, laiton, .030, (s * (L / 2 + .06), -P / 2 - .095, H - .045), 12, 8)
        for z in (.30, .50, .70):
            O._sphere(R, vieux, .016, (s * (L / 2 - .025), yf - .012, z), 8, 5)
    for x in (-L * .30, L * .04):
        for r in (.17, .12, .07):
            O._anneau(R, fer, r, .018, .022, (x, -.03, H + .032), seg=28)
        O._anneau(R, _feu('flamme_bleue', 6.0, (.10, .35, 1.0)), .15, .006, .012, (x, -.03, H + .028), seg=28)
    # crédence à arcades, corniche et galerie
    O._boite(R, fer, (L + .10, .05, .42), (0, P / 2 + .02, H + .23), .012)
    _plateau(R, fer, L + .18, .18, H + .47, .04, (0, P / 2 - .03))
    yc = P / 2 - .008
    for i in range(7):
        x = -L / 2 + (i + .5) * L / 7
        a = [(x - .085, H + .08)] + [(x + a_, z) for a_, z in _ogive(.085, H + .24, .12, 8)] + [(x + .085, H + .08)]
        _profil(R, vieux, a, _section(.018, .018, yc))
        _rosace(R, vieux, x, yc - .016, H + .19, .050, 6)
    for i in range(17):
        x = -L / 2 - .05 + i * (L + .10) / 16
        _balustre(R, laiton, (x, P / 2 - .09, H + .47), .075, .012, 8, 'balustre')
    O._tube(R, laiton, [(-L / 2 - .07, P / 2 - .09, H + .553), (L / 2 + .07, P / 2 - .09, H + .553)], .012, 2, 10)
    O._tour(R, fer, [(.13, 0), (.13, .03), (.10, .04), (.10, 1.4)], 24, (L * .32, P / 2 - .16, H + .02))
    for z in (H + .62, H + 1.1):
        O._anneau(R, vieux, .105, .05, .014, (L * .32, P / 2 - .16, z), seg=28)
    # la bouilloire de cuivre sur le feu
    cu, x = _cuivre(), L * .04
    O._tour(R, cu, [(.06, 0), (.125, .02), (.135, .07), (.115, .13), (.06, .165), (.05, .175), (.018, .185), (.028, .205), (.002, .222)], 28, (x, -.03, H + .042), nom='bouilloire')
    O._tube(R, cu, [(x - .11, -.03, H + .09), (x - .19, -.03, H + .13), (x - .21, -.03, H + .19), (x - .25, -.03, H + .21)], [.028, .016, .012], 14, 10)
    O._tube(R, vieux, [(x - .07, -.03, H + .19), (x - .03, -.03, H + .29), (x + .06, -.03, H + .29), (x + .11, -.03, H + .14)], .012, 20, 8)
    for x in (-L * .3, L * .3):
        O._lampe_point(R, (x, -P / 2 - .14, .45), 2.5, (1.0, .35, .08), 'bougies', .06)
    O._guingois(R, g, .25, 1.4)
    return R


def _casserole(R, pos, r, h):
    cu, laiton = _cuivre(), M.metal('vieilor')
    x, y, z = pos
    O._tour(R, cu, [(r * .75, 0), (r * .93, h * .08), (r, h * .3), (r, h), (r * 1.08, h * 1.03), (r * 1.02, h * 1.07), (r * .93, h * 1.02),
                    (r * .93, h * .18), (.001, h * .14)], 28, (x, y, z), fond=True)
    O._tube(R, laiton, [(x + r, y, z + h * .85), (x + r * 1.35, y, z + h * .95), (x + r * 1.95, y, z + h * .85)], [.018, .012, .018], 14, 8, 'manche', aplati=.45)
    O._anneau(R, laiton, .026, .009, .009, (x + r * 1.95 + .03, y, z + h * .85), seg=16)
    return V((x + r * 1.95 + .052, y, z + h * .85))


def batterie_cuivre(graine=116, longueur=1.5, chaine=0.7):
    """Cuivres pendus à un cercle de fer ovale. Origine au plafond."""
    g = random.Random(graine)
    R = O._racine('batterie_cuivre')
    fer, laiton = _fonte(), M.metal('vieilor')
    a, b, zc = longueur / 2, longueur * .24, -chaine
    for dz in (0, .06):
        O._tube(R, laiton if dz else fer, [(a * math.cos(t), b * math.sin(t), zc + dz) for t in [TAU * i / 48 for i in range(49)]], .014, 72, 8, 'cercle')
    for i in range(12):
        t = TAU * i / 12
        O._tube(R, fer, [(a * math.cos(t), b * math.sin(t), zc), (a * math.cos(t), b * math.sin(t), zc + .06)], .008, 2, 6)
    for sx in (-1, 1):
        for sy in (-1, 1):
            O._tube(R, fer, [(sx * a * .7, sy * b * .7, zc + .06), (sx * a * .2, 0, 0)], .007, 2, 6, 'suspente')
    n = 9
    for i in range(n):
        t = TAU * (i + .5) / n
        p = V((a * math.cos(t), b * math.sin(t), zc))
        r, h = g.uniform(.10, .165), g.uniform(.06, .12)
        long = g.uniform(.05, .11)
        O._tube(R, laiton, [p, p + V((0, -.012, -long * .5)), p + V((0, 0, -long))], .006, 10, 6, 'crochet')
        e = O._racine('ustensile')
        O._attacher(e, R)
        haut = _casserole(e, (0, 0, 0), r, h)
        # pendue par la queue : le fond tourné vers le visiteur
        rx = Euler((0, 0, -PI / 2 + g.uniform(-.5, .5))).to_matrix() @ Euler((0, -PI / 2, 0)).to_matrix()
        e.rotation_euler = rx.to_euler()
        e.location = p + V((0, 0, -long)) - rx @ haut
    return R


def evier(graine=117):
    """Évier de pierre sur jambages, col-de-cygne de laiton, torchon."""
    g = random.Random(graine)
    R = O._racine('evier')
    pr, laiton = _pierre(), M.metal('laiton')
    L, P, H = 1.25, .62, .88
    for s in (-1, 1):
        _prisme(R, pr, [(-.11, 0), (.11, 0), (.07, .30), (.09, H - .26), (.13, H - .22), (-.13, H - .22), (-.09, H - .26), (-.07, .30)],
                -P / 2 + .05, P / 2, .022, (s * (L / 2 - .16), 0, 0))
    O._boite(R, pr, (L, P, .07), (0, 0, H - .19), .022)
    for y in (-P / 2 + .05, P / 2 - .05):
        O._boite(R, pr, (L, .10, .16), (0, y, H - .08), .030, 3)
    for s in (-1, 1):
        O._boite(R, pr, (.11, P - .19, .16), (s * (L / 2 - .055), 0, H - .08), .030, 3)
    _grille(R, M.verre('eau', (.75, .92, .90)), lambda u, v: ((u - .5) * (L - .22), (v - .5) * (P - .19), H - .05 + .003 * math.sin(u * 40) * math.sin(v * 23)), 30, 14, 'eau')
    O._boite(R, pr, (L + .04, .08, .42), (0, P / 2 + .02, H + .18), .018)
    O._tour(R, laiton, [(.038, 0), (.022, .02), (.018, .09), (.026, .10), (.017, .12)], 16, (0, P / 2 - .06, H))
    O._tube(R, laiton, [(0, P / 2 - .06, H + .11), (0, P / 2 - .06, H + .32), (0, P / 2 - .17, H + .42), (0, P / 2 - .30, H + .34), (0, P / 2 - .31, H + .25)],
            [.016, .015, .013], 30, 10, 'col')
    O._tube(R, M.verre('eau', (.75, .92, .90)), [(0, P / 2 - .31, H + .25), (0, P / 2 - .315, H - .05)], [.007, .004], 2, 8, 'filet')
    for s in (-1, 1):
        x = s * .16
        O._tour(R, laiton, [(.028, 0), (.014, .02), (.012, .09), (.022, .10)], 12, (x, P / 2 - .05, H))
        for a in (0, PI / 2):
            d = V((math.cos(a), math.sin(a), 0)) * .045
            O._tube(R, laiton, [V((x, P / 2 - .05, H + .105)) - d, V((x, P / 2 - .05, H + .105)) + d], .008, 2, 8)
            for e in (-1, 1):
                O._sphere(R, _faience(), .013, V((x, P / 2 - .05, H + .105)) + d * e, 8, 6)
    toile = _tissu('torchon', (.65, .55, .38))
    liseré = _tissu('torchon_raie', (.35, .02, .015))
    for mat, z0, z1, e in ((toile, -.44, .0, 0), (liseré, -.38, -.35, .004), (liseré, -.33, -.315, .004)):
        _grille(R, mat, lambda u, v, z0=z0, z1=z1, e=e: (-.34 + u * .24 + .01 * math.sin(v * 5), -P / 2 - .014 - e - .018 * math.sin(u * 14) * (1 - (z0 + v * (z1 - z0)) / -.6),
                                                          H + .005 + z0 + v * (z1 - z0)), 24, 8, 'torchon')
    O._tube(R, toile, [(-.22, -P / 2 - .014, H), (-.22, -P / 2 + .05, H + .018), (-.22, -P / 2 + .11, H - .01)], .12, 8, 10, 'pli', aplati=.08)
    O._guingois(R, g, .25, 1.3)
    return R


def poele(graine=118, energie=10.0, tuyau=1.6):
    """Poêle de fonte gothique : foyer creux où brûlent des bûches, réseau de vitrail, pinacles, flancs ouvragés, tuyau coudé."""
    g = random.Random(graine)
    R = O._racine('poele')
    fer, vieux = _fonte(), M.metal('vieilor')
    for sx in (-1, 1):
        for sy in (-1, 1):
            _pied_galbe(R, vieux, sx * .27, sy * .19, .24, .050, sx, sy)
        _spirale(R, vieux, sx * .15, -.245, .19, .055, PI / 2 - sx * PI / 2, -sx, .010)
    _plateau(R, fer, .74, .58, .27, .055)
    # caisse creuse : fond, joues, sole et linteau autour du foyer
    O._boite(R, fer, (.60, .10, .68), (0, .17, .60), .012)
    for s in (-1, 1):
        O._boite(R, fer, (.09, .38, .68), (s * .255, -.04, .60), .014)
    O._boite(R, fer, (.46, .38, .11), (0, -.04, .315), .01)
    O._boite(R, fer, (.46, .38, .07), (0, -.04, .91), .01)
    noir = M.uni('suie', (0.018, 0.011, 0.008), 0.95, 0, 0.8, 18)
    for s in (-1, 1):       # écoinçons de l'ogive
        pts = [(s * .22, .66)] + [(x, z) for x, z in _ogive(.18, .66, .21, 14) if x * s >= -1e-6][::(1 if s < 0 else -1)] + [(0, .89), (s * .22, .89)]
        _prisme(R, fer, pts, -.228, -.19, .004)
    ecorce = M.uni('ecorce', (0.075, 0.032, 0.014), 0.92, 0, 1.4, 44)
    braises = [_feu('braise_vive', 6.0, (1.0, .30, .03)), _feu('braise', 2.5, (1.0, .12, .01)), noir]
    for p, q in (((-.16, -.06, .40), (.15, -.12, .43)), ((-.13, -.14, .41), (.16, -.02, .46)), ((-.15, -.05, .47), (.11, -.10, .52))):
        O._tube(R, ecorce, [p, q], .034, 2, 10, 'buche')
        O._tube(R, braises[0], [V(p).lerp(V(q), .3) + V((0, -.034, 0)), V(p).lerp(V(q), .7) + V((0, -.034, 0))], [.002, .008, .002], 6, 5)
    for i in range(55):
        O._sphere(R, braises[min(2, int(abs(g.gauss(0, 1.0))))], g.uniform(.014, .030), (g.uniform(-.19, .19), g.uniform(-.17, .03), .375 + g.uniform(0, .02)), 6, 3)
    O._boite(R, _feu('atre', 1.0, (1.0, .10, .004)), (.40, .004, .48), (0, .115, .62), 0)
    yf = -.232
    _plateau(R, fer, .70, .54, .995, .06)
    _plateau(R, vieux, .54, .40, 1.035, .03)
    a = [(-.18, .38)] + _ogive(.18, .66, .21, 14) + [(.18, .38)]
    _profil(R, vieux, a, _section(.046, .034, yf), True)
    for x in (-.06, .06):
        _profil(R, fer, [(x, .38), (x, .70)], _section(.014, .014, yf - .002))
        _profil(R, fer, [(x + a_, z) for a_, z in _ogive(.06, .70, .085, 7)], _section(.012, .012, yf - .002))
    for x in (-.12, .12):
        _profil(R, fer, [(x + a_, z) for a_, z in _ogive(.06, .70, .085, 7)], _section(.012, .012, yf - .002))
    _profil(R, fer, [(-.18, .50), (.18, .50)], _section(.012, .012, yf - .004))
    _rosace(R, fer, 0, yf - .012, .80, .042, 6)
    _rosace(R, vieux, 0, yf - .012, .935, .040, 8)
    for s in (-1, 1):
        _spirale(R, vieux, s * .13, yf - .006, .935, .036, PI / 2 + s * PI / 2, s, .0055)
        _spirale(R, vieux, s * .09, yf - .006, .315, .040, PI / 2 + s * PI / 2, -s, .006)
        _balustre(R, fer, (s * .28, -.22, .29), .68, .034, 10)
        O._tour(R, vieux, [(.036, 0), (.042, .02), (.020, .04), (.030, .065), (.022, .09), (.006, .15), (.001, .17)], 12, (s * .285, -.215, 1.02), nom='pinacle')
        O._sphere(R, vieux, .020, (s * .285, -.215, 1.195), 10, 6)
        O._boite(R, vieux, (.022, .05, .10), (s * .212, yf - .012, .58), .006)
        # flancs : cadre en ogive, rosace et volutes
        e = O._racine('flanc')
        O._attacher(e, R)
        e.location = (s * .301, -.02, 0)
        e.rotation_euler = (0, 0, s * PI / 2)
        _profil(e, vieux, [(-.14, .40)] + _ogive(.14, .70, .17, 10) + [(.14, .40)], _section(.024, .020, 0), True)
        _rosace(e, vieux, 0, -.012, .66, .075, 8)
        for s2 in (-1, 1):
            _spirale(e, vieux, s2 * .06, -.008, .48, .052, PI / 2 + s2 * PI / 2, -s2, .007)
    pts = [(0, .06, 1.03), (0, .06, 1.0 + tuyau * .6), (0, .11, 1.0 + tuyau * .72), (0, .27, 1.0 + tuyau * .75), (0, .42, 1.0 + tuyau * .75)]
    v, f = [], []
    O._tube_data(v, f, [V((0, .06, 1.03 + (tuyau * .6 - .03) * i / 6)) for i in range(6)] + O._catmull(pts[1:], 20), .085, 20)
    O._maille('tuyau', v, f, fer, R, angle=60)
    O._tour(R, fer, [(.13, 0), (.13, .02), (.095, .05), (.092, .09)], 24, (0, .06, 1.035))
    for z in (1.16, 1.0 + tuyau * .3, 1.0 + tuyau * .58):
        O._anneau(R, vieux, .090, .04, .013, (0, .06, z), seg=28)
    for x in (-.07, .08):
        O._vide(R, 'flamme', (x, -.10, .46), .24, 'bougies')
    O._lampe_point(R, (0, -.16, .62), energie, (1.0, .38, .09), 'bougies', .07)
    O._guingois(R, g, .4, 1.2)
    return R


# ---------------------------------------------------------------- le bain

def _patte_lion(R, mat, pos, dirx, diry):
    x, y = pos
    d = V((dirx, diry, 0)).normalized()
    p = V((x, y, 0))
    O._tube(R, mat, [p + V((0, 0, .30)) - d * .06, p + d * .03 + V((0, 0, .20)), p + d * .0 + V((0, 0, .10)), p + d * .045 + V((0, 0, .05))],
            [.085, .070, .042, .055], 16, 12, 'jambe')
    for i in range(-2, 3):
        a = math.atan2(d.y, d.x) + i * .38
        o = p + V((math.cos(a) * .085, math.sin(a) * .085, .030))
        O._sphere(R, mat, .030 if abs(i) < 2 else .025, o, 8, 5, (1, 1, .95))
    O._sphere(R, mat, .075, p + d * .035 + V((0, 0, .055)), 12, 7, (1, 1, .65))
    m = p + d * .045 + V((0, 0, .255))
    O._sphere(R, mat, .052, m, 12, 7, (1, 1, 1.1))
    lat = V((-d.y, d.x, 0))
    for i in range(12):
        a = TAU * i / 12
        v_ = lat * math.cos(a) + V((0, 0, math.sin(a)))
        O._tube(R, mat, [m + v_ * .04, m + v_ * .085 - d * .005, m + v_ * .10 + d * .0 + V((0, 0, -.025))], [.022, .014, .003], 5, 5, 'criniere')
    O._sphere(R, mat, .024, m + d * .052 + V((0, 0, -.012)), 8, 6)
    for s in (-1, 1):
        O._sphere(R, mat, .016, m + d * .038 + lat * s * .024 + V((0, 0, .022)), 8, 6)


def _irise():
    """Peau de bulle : presque rien de face, reflets aux couleurs changeantes en rasance."""
    m, nt, b = M._nouvelle('o_bulle_irisee')
    if nt is None:
        return m
    nt.nodes.remove(b)
    vec = M._coord(nt)
    lw = M._n(nt, 'ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.4
    som = M._n(nt, 'ShaderNodeMath', operation='ADD')
    nt.links.new(lw.outputs['Facing'], som.inputs[0])
    nt.links.new(M._bruit(nt, vec, 7, 3, 0.5, 1.5), som.inputs[1])
    teinte = M._rampe(nt, som.outputs[0], ((0.45, (.25, .65, 1.0)), (0.65, (1.0, .35, .80)), (0.82, (1.0, .80, .30)), (1.0, (.35, 1.0, .65)), (1.2, (.55, .45, 1.0))))
    gl = M._n(nt, 'ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = 0.015
    nt.links.new(teinte, gl.inputs['Color'])
    em = M._n(nt, 'ShaderNodeEmission')
    nt.links.new(teinte, em.inputs['Color'])
    em.inputs['Strength'].default_value = 0.35
    add = M._n(nt, 'ShaderNodeAddShader')
    nt.links.new(gl.outputs[0], add.inputs[0])
    nt.links.new(em.outputs[0], add.inputs[1])
    tr = M._n(nt, 'ShaderNodeBsdfTransparent')
    k = M._n(nt, 'ShaderNodeMapRange')
    nt.links.new(lw.outputs['Facing'], k.inputs['Value'])
    k.inputs['From Min'].default_value = 0.15
    k.inputs['To Min'].default_value = 0.05
    k.inputs['To Max'].default_value = 0.85
    mix = M._n(nt, 'ShaderNodeMixShader')
    nt.links.new(k.outputs['Result'], mix.inputs['Fac'])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(add.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def _mousse(R, g, coque, L, P):
    """Mousse : un monticule irrégulier de bulles serrées, des coulées de bulles par-dessus bord, quelques grosses irisées."""
    ecume, nt, b = M._nouvelle('o_mousse_blanche')
    if nt is not None:
        M._set(b, Base_Color=(.82, .83, .86, 1), Roughness=.16, Coat_Weight=.6, Subsurface_Weight=.35, Subsurface_Scale=.012,
               Emission_Color=(.80, .85, .95, 1), Emission_Strength=.025)
    eau_ = _irise()
    voile, nt, b = M._nouvelle('o_mousse_voile')      # bulle laiteuse : claire au bord, on voit à travers au milieu
    if nt is not None:
        M._set(b, Base_Color=(.92, .93, .97, 1), Roughness=.06, Coat_Weight=1.0, Emission_Color=(.82, .88, 1.0, 1), Emission_Strength=.07)
        lw = M._n(nt, 'ShaderNodeLayerWeight')
        lw.inputs['Blend'].default_value = .45
        k = M._n(nt, 'ShaderNodeMapRange')
        k.inputs['To Min'].default_value = .30
        k.inputs['To Max'].default_value = 1.0
        nt.links.new(lw.outputs['Facing'], k.inputs['Value'])
        nt.links.new(k.outputs['Result'], b.inputs['Alpha'])
    protos = {}

    def bulle(mat, r, pos, sub):
        cle = (mat.name, sub)
        if cle not in protos:
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
            me = bpy.data.meshes.new('bulle')
            bm.to_mesh(me)
            bm.free()
            me.shade_smooth()
            me.materials.append(mat)
            O._teinte(me)
            protos[cle] = me
        o = O._attacher(O._lier(bpy.data.objects.new('bulle', protos[cle])), R)
        o.location = pos
        o.scale = (r, r, r)
        return o
    # les monts : quelques tas de hauteurs très inégales
    monts = ((-.42, -.02, .36, .28), (-.12, .08, .20, .22), (.22, -.05, .30, .24), (.50, .04, .13, .18), (-.62, .03, .14, .16), (.05, -.16, .10, .18))

    def haut(x, y):
        h = .02
        for mx, my, mh, mr in monts:
            h = max(h, mh * math.exp(-(((x - mx) ** 2 + (y - my) ** 2) / (mr * mr * .6))))
        return h * (1 + .5 * noise.noise(V((x * 7, y * 7, 2.0))))

    def dessus(u, v):
        t = u * TAU
        x, y = math.cos(t) * L / 2 * .91 * v, math.sin(t) * P / 2 * .91 * v
        zb = coque(u, 10 / 14)[2]
        return V((x, y, .66 + haut(x, y) * .75 * (1 - v ** 4) + (zb - .68) * v ** 6))
    _grille(R, ecume, dessus, 64, 18, 'mousse', 75)
    for i in range(420):
        u, v = g.random(), g.random() ** .55 * .99
        p = dessus(u, v)
        gros = i < 150
        r = g.uniform(.045, .085) * (1 - .45 * v) if gros else .011 + .026 * g.random() ** 1.8
        dz = g.uniform(-.4, .35) * r if gros else g.uniform(.1, 1.1) * r + .012
        bulle(eau_ if (not gros and i % 9 == 0) else voile, r, p + V((g.uniform(-.02, .02), g.uniform(-.02, .02), dz)), 2 if r > .068 else 1)
    # les coulées : grappes qui s'amincissent en descendant
    for u0, large, bas, n in ((.70, .060, 3.4, 150), (.805, .030, 4.8, 60), (.615, .026, 5.4, 45)):
        for i in range(n):
            t = g.random() ** 1.4
            s = g.gauss(0, .45) * (1 - .6 * t)
            if abs(s) > 1:
                continue
            k = 9.6 - (9.6 - bas - 1.2 * abs(s)) * t
            p = V(coque(u0 + s * large, k / 14))
            d = V((p.x / (L / 2) ** 2, p.y / (P / 2) ** 2, 0)).normalized()
            r = (.012 + .030 * g.random() ** 1.5) * (1 - .55 * t)
            p += d * r * .35
            if k > 8.2:
                p.z += r * .7
            bulle(voile if i % 3 else ecume, r * 1.15, p, 2 if r > .040 else 1)
    for x, y, z, r in ((-.52, -.20, 1.16, .105), (.30, -.34, 1.30, .065), (.62, .02, 1.05, .055), (-.20, -.30, 1.40, .040),
                       (-.72, -.22, 1.48, .032), (.80, -.28, 1.38, .085), (.05, -.10, 1.12, .030), (-.38, -.10, 1.02, .045),
                       (.46, -.22, 1.02, .028), (.70, -.15, 1.62, .026)):
        bulle(eau_, r, V((x, y, z)), 3 if r > .06 else 2).visible_shadow = False


def baignoire(graine=119, orgue=True, mousse=True):
    """Baignoire de cuivre martelé sur pattes de lion ; `orgue` : robinets en tuyaux d'orgue derrière."""
    g = random.Random(graine)
    R = O._racine('baignoire')
    cu = M.uni('cuivre_martele', (.86, .40, .17), .20, 1.0, 1.0, 16)
    laiton, vieux = M.metal('laiton'), M.metal('vieilor')
    L, P = 1.70, .78

    def coque(u, v):
        t = u * TAU
        c, s = math.cos(t), math.sin(t)
        cx, sy = math.copysign(abs(c) ** .78, c), math.copysign(abs(s) ** .85, s)
        # profil : fond, flanc galbé, lèvre roulée, intérieur
        prof = [(.02, .24), (.50, .235), (.80, .28), (.94, .40), (1.0, .55), (.98, .68), (1.02, .74), (1.07, .765), (1.06, .795), (1.01, .80),
                (.96, .775), (.92, .70), (.90, .50), (.70, .35), (.02, .33)]
        k = v * (len(prof) - 1)
        i = min(int(k), len(prof) - 2)
        a, b = prof[i], prof[i + 1]
        r, z = a[0] + (b[0] - a[0]) * (k - i), a[1] + (b[1] - a[1]) * (k - i)
        leve = .17 * max(0, c) ** 3 + .06 * max(0, -c) ** 3
        z += leve * max(0, (z - .45) / .35)
        return (cx * L / 2 * r, sy * P / 2 * r, z)
    _grille(R, cu, coque, 64, 28, 'cuve', 60)
    for sx in (-1, 1):
        for sy in (-1, 1):
            _patte_lion(R, vieux, (sx * L * .31, sy * P * .33), sx * .55, sy)
    O._tube(R, vieux, [coque(i / 96, 7.6 / 14) for i in range(97)], .020, 120, 8, 'levre')
    _grille(R, M.verre('eau', (.70, .90, .90)), lambda u, v: (math.cos(u * TAU) * L / 2 * .90 * v, math.sin(u * TAU) * P / 2 * .90 * v, .66), 48, 3, 'eau')
    if mousse:
        _mousse(R, g, coque, L, P)
    if orgue:
        y = P / 2 + .24
        b = M.bois('noyer', 'x')
        O._boite(R, b, (1.9, .16, .55), (0, y + .06, .275), .02)
        _plateau(R, b, 2.0, .22, .60, .05, (0, y + .06))
        for i in range(13):
            x = (i - 6) * .135
            h = 1.25 + .65 * (1 - abs(i - 6) / 6) + g.uniform(-.04, .04)
            r = .045 - .0015 * abs(i - 6)
            O._tour(R, laiton, [(.008, 0), (r, .17), (r * 1.18, .18), (r * 1.18, .20), (r, .21), (r, h - .03), (r * 1.14, h - .02), (r * 1.14, h), (r * .8, h), (r * .8, h - .08)],
                    20, (x, y + .03, .60), fond=False)
            _prisme(R, M.uni('insecte', (.01, .008, .006), .6), [(-r * .6, 0), (r * .6, 0), (r * .3, .022), (-r * .3, .022)], -r - .002, -r + .004, 0, (x, y + .03, .87))
        for x in (-.5, -.25, .0, .25, .5):
            z = .90 + .05 * (1 - abs(x))
            O._tube(R, vieux, [(x, y, z), (x, y - .17, z + .02), (x, y - .25, z - .02), (x, y - .26, z - .09)], [.022, .019, .017], 16, 10, 'robinet')
            O._tube(R, vieux, [(x, y - .17, z + .02), (x, y - .17, z + .10)], .009, 2, 8)
            for a in (0, PI / 2):
                d = V((math.cos(a), math.sin(a), 0)) * .05
                O._tube(R, laiton, [V((x, y - .17, z + .10)) - d, V((x, y - .17, z + .10)) + d], .009, 2, 8)
        for s in (-1, 1):
            O._tube(R, laiton, [(s * .94, y + .03, .6), (s * .94, y + .03, 1.55), (s * .90, y + .03, 1.70), (s * .74, y + .03, 1.72), (s * .70, y + .02, 1.62)], .045, 30, 12, 'tuyau')
            for z in (.9, 1.3):
                O._anneau(R, vieux, .048, .05, .016, (s * .94, y + .03, z), seg=24)
    return R


def paillasse(graine=120, longueur=2.2, verrerie=True):
    """Paillasse de faïence : tiroirs à poignées coquilles, ballons, colonnes à serpentin, cloche, aimant, réseau de tubes."""
    g = random.Random(graine)
    R = O._racine('paillasse')
    b, bz = M.bois('acajou', 'x'), M.bois('acajou', 'z')
    L, P, H = longueur, .68, .92
    laiton, vieux = M.metal('laiton'), M.metal('vieilor')
    O._boite(R, M.bois('noyer', 'x'), (L - .06, P - .10, .10), (0, .02, .05), .012)
    O._boite(R, bz, (L - .05, P - .08, H - .19), (0, .02, .10 + (H - .19) / 2), .014)
    n = int(round(L / .55))
    w = (L - .10) / n

    def coquille(x, y, z):
        prof = [(.040, 0), (.038, .010), (.028, .022), (.012, .030), (.001, .032)]
        O._tour(R, laiton, prof, 14, (x, y, z), ech=(1.15, 1, .75), rot=(PI / 2, 0, 0), nom='coquille')
    for i in range(n):
        x = -L / 2 + .05 + (i + .5) * w
        _tiroir(R, x, -P / 2 + .045, H - .19, w - .06, .13, bouton=False)
        coquille(x, -P / 2 + .012, H - .185)
        _tiroir(R, x, -P / 2 + .045, .40, w - .06, .46, bouton=False)
        _profil(R, bz, [(-w * .30, .23), (w * .30, .23)] + _ogive(w * .30, .50, w * .18, 8)[::-1], _section(.030, .022, 0), True,
                (x, -P / 2 + .022, 0))
        O._bouton(R, (x + w * .28, -P / 2 + .02, .44), .018, laiton)
        _balustre(R, bz, (x - w / 2, -P / 2 + .03, .10), H - .22, .028, 10)
    _balustre(R, bz, (L / 2 - .05, -P / 2 + .03, .10), H - .22, .028, 10)
    _plateau(R, b, L + .02, P + .01, H - .025, .05)
    fa = _faience()
    nx, ny = int(L / .145), 4
    for i in range(nx):
        for j in range(ny):
            O._boite(R, fa, (L / nx - .006, P / ny - .006, .018), (-L / 2 + (i + .5) * L / nx, -P / 2 + (j + .5) * P / ny, H - .011 + g.uniform(-.0015, .0015)), .005, 1)
    for i in range(nx):
        O._boite(R, fa, (L / nx - .006, .022, .075), (-L / 2 + (i + .5) * L / nx, -P / 2 - .012, H - .04), .006, 1)
    if verrerie:
        verre = M.verre()
        liq = {}
        for nom, c in (('violet', (.38, .02, .75)), ('vert', (.07, .60, .04)), ('ambre', (.90, .30, .01)), ('bleu', (.01, .30, .80)),
                       ('rose', (.90, .04, .20))):
            liq[nom] = M.emissif('liq_' + nom, c, .45, base=tuple(x * .6 for x in c), rugo=.04)
        liege = M.uni('liege', (.35, .18, .06), .9, 0, 1.0, 120)

        def sans_ombre(o):
            o.visible_shadow = False
            return o

        def tube(pts, r=.008, mat=None, n=40):
            v, f = [], []
            O._tube_data(v, f, O._catmull([V(p) for p in pts], n), r, 7)
            sans_ombre(O._maille('tube', v, f, mat or verre, R, angle=70))

        def reflet(x, y, z0, z1, r):
            # un filet clair sur le verre : ce qui le fait voir
            tube([(x - r * .72, y - r * .72, z0), (x - r * .76, y - r * .76, (z0 + z1) / 2), (x - r * .72, y - r * .72, z1)], .0022, M.emissif('reflet', (.75, .85, 1.0), .6), 8)

        def ballon(x, y, z, r, coul, col=2.4):
            pr = [(max(.001, r * math.sin(PI * (.06 + .83 * i / 14))), r - r * math.cos(PI * (.06 + .83 * i / 14))) for i in range(15)]
            ht = pr[-1][1]
            sans_ombre(O._tour(R, verre, pr + [(r * .26, ht + r * .4), (r * .24, ht + r * col * .55), (r * .34, ht + r * col * .6)], 24, (x, y, z), fond=False))
            ql = [p for p in pr if p[1] <= r * 1.02]
            zl = ql[-1][1]
            sans_ombre(O._tour(R, liq[coul], [(a * .95, zz + .004) for a, zz in ql] + [(.001, zl + .006)], 24, (x, y, z)))
            O._anneau(R, verre, ql[-1][0] * .97, .006, .006, (x, y, z + zl), seg=24)
            reflet(x, y, z + r * .55, z + r * 1.5, r)
            for i in range(9):
                sans_ombre(O._sphere(R, M.emissif('bulle_liq', (1, .95, .9), .8), g.uniform(.004, .009), (x + g.uniform(-r, r) * .5, y - r * .80, z + g.uniform(.25, .9) * r), 6, 4))
            top = z + ht + r * col * .6
            O._tour(R, liege, [(.001, 0), (r * .27, 0), (r * .31, .03), (.001, .032)], 12, (x, y, top - .012))
            return top

        def trepied(x, y, h, r):
            O._anneau(R, vieux, r, .012, .014, (x, y, H + h), seg=24)
            for i in range(3):
                a = TAU * i / 3 + .5
                O._tube(R, vieux, [(x + math.cos(a) * r, y + math.sin(a) * r, H + h), (x + math.cos(a) * r * 1.35, y + math.sin(a) * r * 1.35, H)], .008, 2, 6)
            O._tour(R, laiton, [(.035, 0), (.04, .02), (.012, .03), (.012, .065), (.018, .075), (.001, .076)], 12, (x, y, H))
            O._vide(R, 'flamme', (x, y, H + .082), .06, 'bougies')
            O._lampe_point(R, (x, y - .02, H + .11), .25, (.35, .55, 1.0), 'bougies', .02)
        # grands ballons au fond, sur trépied
        trepied(-.86, .13, .15, .07)
        t1 = ballon(-.86, .13, H + .11, .125, 'violet')
        t2 = ballon(-.40, .19, H + .015, .105, 'vert', 3.4)
        trepied(.30, .17, .17, .06)
        t3 = ballon(.30, .17, H + .13, .10, 'ambre', 2.0)
        # colonnes à serpentin
        for x, y, h, coul in ((-.62, .22, .52, 'bleu'), (.62, .22, .44, 'rose')):
            O._tour(R, vieux, [(.07, 0), (.07, .02), (.02, .04)], 20, (x, y, H))
            sans_ombre(O._tour(R, verre, [(.028, .04), (.055, .07), (.055, h), (.022, h + .04), (.022, h + .09)], 24, (x, y, H), fond=False))
            for z in (.07, h):
                O._anneau(R, laiton, .058, .022, .012, (x, y, H + z), seg=24)
            pts = [V((x + .033 * math.cos(u * TAU * 7), y + .033 * math.sin(u * TAU * 7), H + .09 + (h - .11) * u)) for u in [i / 140 for i in range(141)]]
            v, f = [], []
            O._tube_data(v, f, pts, .0085, 5)
            sans_ombre(O._maille('serpentin', v, f, liq[coul], R, angle=60))
            reflet(x, y, H + .1, H + h - .03, .055)
        # le réseau : tubes qui relient les cols
        tube([(-.86, .13, t1 - .02), (-.84, .15, t1 + .14), (-.72, .21, H + .70), (-.62, .22, H + .61)], .009)
        tube([(-.62, .22, H + .10), (-.54, .10, H + .08), (-.46, .12, H + .30), (-.40, .19, t2 - .02)], .007, liq['bleu'])
        tube([(-.40, .19, t2 - .02), (-.36, .20, t2 + .10), (-.18, .24, t2 + .08), (-.04, .26, H + .33), (.12, .22, H + .52), (.30, .17, t3 - .01)], .008)
        tube([(.30, .17, t3 - .01), (.38, .19, t3 + .09), (.52, .22, H + .64), (.62, .22, H + .52)], .007, liq['ambre'])
        tube([(.62, .22, H + .08), (.74, .14, H + .16), (.80, .10, H + .34), (.88, .08, H + .22), (.90, .06, H + .09)], .007, liq['rose'])
        # potence à pinces
        x = -.16
        O._boite(R, fa := M.uni('marbre_noir', (.03, .025, .03), .2), (.20, .14, .03), (x, .27, H + .015), .006)
        O._tube(R, vieux, [(x, .27, H), (x, .27, H + .78)], .010, 2, 10)
        O._sphere(R, laiton, .024, (x, .27, H + .80), 12, 8)
        for z, dx in ((.44, -.14), (.66, .13)):
            O._tube(R, laiton, [(x, .27, H + z), (x + dx, .22, H + z)], .007, 2, 8)
            O._anneau(R, laiton, .035, .014, .008, (x + dx, .22, H + z), seg=20)
            ballon(x + dx, .22, H + z - .10, .055, 'vert' if dx < 0 else 'violet', 1.8)
        # la cloche à la gelée rose
        x, y = -.56, -.12
        O._tour(R, laiton, [(.15, 0), (.155, .02), (.135, .035), (.001, .036)], 40, (x, y, H + .012))
        for i in range(3):
            a = TAU * i / 3
            O._sphere(R, laiton, .018, (x + math.cos(a) * .13, y + math.sin(a) * .13, H + .012), 10, 6)
        gel = M.emissif('gelee', (.95, .10, .25), .55, base=(.75, .04, .14), rugo=.08)
        O._tour(R, gel, [(.090, 0), (.092, .02), (.078, .045), (.070, .085), (.052, .11), (.02, .125), (.001, .127)], 48, (x, y, H + .048),
                module=lambda t, i: 1 + .10 * abs(math.sin(t * 6)) * (i > 0))
        sans_ombre(O._tour(R, verre, [(.130, 0), (.130, .14), (.118, .19), (.085, .23), (.04, .252), (.012, .256)], 36, (x, y, H + .045), fond=False))
        O._anneau(R, verre, .130, .012, .010, (x, y, H + .052), seg=40)
        O._sphere(R, laiton, .024, (x, y, H + .325), 14, 8)
        reflet(x, y, H + .08, H + .21, .128)
        # l'aimant en fer à cheval et sa coupelle de ferrofluide hérissé
        x = -.16
        sans_ombre(O._tour(R, verre, [(.13, 0), (.135, .05), (.138, .055)], 36, (x, -.13, H + .03), fond=False))
        O._tour(R, laiton, [(.14, 0), (.145, .018), (.13, .03), (.001, .03)], 36, (x, -.13, H + .002))
        noir = M.uni('ferro', (.008, .006, .012), .08, .7, Coat_Weight=1.0)
        O._tour(R, noir, [(.12, 0), (.11, .014), (.001, .02)], 30, (x, -.13, H + .03))
        for i in range(46):
            a, rr = i * 2.399, .105 * math.sqrt(i / 46)
            h = .095 * (1 - rr / .13) + .015
            O._tour(R, noir, [(.019 * (1 - rr / .2), 0), (.006, h * .55), (.0008, h)], 7, (x + rr * math.cos(a), -.13 + rr * math.sin(a), H + .042))
        rouge, blanc = M.uni('aimant', (.55, .012, .008), .22, 0, Coat_Weight=.8), M.metal('laiton', .18)
        arc_ = [V((x - .075, -.10, H + .25))] + [V((x + .075 * math.cos(a), -.10, H + .33 + .085 * math.sin(a))) for a in [PI - PI * i / 12 for i in range(13)]] + [V((x + .075, -.10, H + .25))]
        v, f = [], []
        O._tube_data(v, f, arc_, .028, 12)
        O._maille('aimant', v, f, rouge, R, angle=60)
        for s in (-1, 1):
            O._tube(R, M.uni('acier', (.6, .6, .62), .2, 1.0), [(x + s * .075, -.10, H + .25), (x + s * .075, -.10, H + .19)], .029, 2, 12)
        O._tube(R, vieux, [(x, -.10, H + .44), (x, .10, H + .52), (x, .26, H + .50)], .008, 20, 8)
        # portoir d'éprouvettes
        x0 = .18
        for z in (.025, .13):
            O._boite(R, b, (.36, .085, .022), (x0 + .18, -.15, H + z), .006)
        for s in (0, .36):
            O._tube(R, b, [(x0 + s, -.15, H), (x0 + s, -.15, H + .15)], .012, 2, 8)
        for i, coul in enumerate(('rose', 'ambre', 'vert', 'bleu', 'violet', 'ambre')):
            x = x0 + .035 + i * .058
            sans_ombre(O._tour(R, verre, [(.004, 0), (.017, .012), (.018, .20), (.022, .207)], 12, (x, -.15, H + .03), fond=False))
            sans_ombre(O._tour(R, liq[coul], [(.003, .003), (.0155, .014), (.016, .06 + .09 * g.random()), (.001, .065 + .07)], 12, (x, -.15, H + .03)))
        # le microscope de laiton
        x, y = .74, -.07
        _prisme(R, laiton, [(-.08, 0), (.08, 0), (.065, .03), (-.065, .03)], -.06, .07, .008, (x, y, H))
        O._tube(R, laiton, [(x, y + .05, H + .02), (x + .02, y + .07, H + .14), (x, y + .03, H + .25)], [.022, .020, .016], 16, 10)
        O._boite(R, vieux, (.11, .10, .016), (x, y - .01, H + .115), .004)
        O._tube(R, laiton, [(x, y + .04, H + .36), (x, y - .04, H + .16)], [.030, .022], 2, 16)
        O._tube(R, vieux, [(x, y + .052, H + .385), (x, y + .037, H + .355)], .036, 2, 16)
        for s in (-1, 1):
            O._tour(R, vieux, [(.001, 0), (.028, 0), (.028, .02), (.001, .022)], 14, (x + s * .045, y + .055, H + .17), rot=(0, s * PI / 2, 0))
        # fioles et bocaux à l'extrémité droite
        for x, y, r, coul in ((.94, .13, .060, 'bleu'), (1.0, -.10, .040, 'violet'), (-1.0, -.13, .045, 'ambre'), (.90, -.18, .032, 'vert')):
            sans_ombre(O._tour(R, verre, [(r * .9, 0), (r, r * .15), (r * .30, r * 1.8), (r * .28, r * 2.5), (r * .38, r * 2.6)], 24, (x, y, H), fond=False))
            sans_ombre(O._tour(R, liq[coul], [(r * .85, .004), (r * .93, r * .15), (r * .53, r * 1.1), (.001, r * 1.11)], 24, (x, y, H)))
            O._tour(R, liege, [(.001, 0), (r * .3, 0), (r * .34, .03), (.001, .032)], 12, (x, y, H + r * 2.55))
            reflet(x, y, H + r * .3, H + r * 1.3, r * .6)
    O._guingois(R, g, .2, H)
    return R


# ---------------------------------------------------------------- musique et spectacle

def _clavier(R, x0, y0, z, touches=36, l=.0236):
    ivoire = M.uni('ivoire_touche', (.82, .70, .46), .22, 0, .05, 30, Coat_Weight=.5)
    ebene = M.uni('ebene_touche', (.010, .007, .006), .2, 0, 0, 30, Coat_Weight=.6)
    for i in range(touches):
        x = x0 + (i + .5) * l
        O._boite(R, ivoire, (l - .002, .145, .022), (x, y0, z), .003, 1)
        if i % 7 in (0, 1, 3, 4, 5) and i < touches - 1:
            O._boite(R, ebene, (l * .55, .09, .022), (x + l / 2, y0 + .028, z + .016), .003, 1)


def piano(graine=121, tabouret=True):
    """Piano droit à colonnettes, deux bougeoirs, tabouret de velours."""
    g = random.Random(graine)
    R = O._racine('piano')
    b, bz, or_ = M.bois('acajou', 'x'), M.bois('acajou', 'z'), M.metal('vieilor')
    L = 1.45
    O._boite(R, bz, (L, .34, 1.20), (0, .14, .64), .018)
    _plateau(R, b, L + .10, .44, 1.29, .065, (0, .12))
    _plateau(R, b, L + .04, .40, 1.31, .03, (0, .13))
    for s in (-1, 1):
        x = s * (L / 2 - .035)
        _prisme(R, bz, [(-.30, .68), (.0, .68), (.0, .88), (-.06, .86), (-.24, .80), (-.30, .76)], -.04, .04, .018, (x, 0, 0), (0, 0, PI / 2), 'joue') if False else None
        O._boite(R, bz, (.07, .30, .12), (x, -.16, .74), .03)
        _balustre(R, bz, (x, -.26, .10), .59, .045, 14, 'colonne')
        O._boite(R, b, (.11, .40, .09), (x, -.12, .055), .030)
        # bougeoir
        xb = s * .45
        O._tube(R, or_, [(xb, -.035, 1.05), (xb, -.12, 1.0), (xb, -.16, 1.07)], .008, 14, 8, 'bras')
        O._tour(R, or_, [(.012, 0), (.04, .014), (.042, .022), (.018, .02)], 16, (xb, -.16, 1.065))
        O._cierge(R, (xb, -.16, 1.085), .015, g.uniform(.10, .14), g, 1.5)
    O._boite(R, b, (L - .10, .24, .05), (0, -.13, .70), .012)
    _clavier(R, -36 * .0315 / 2, -.185, .738, 36, .0315)
    O._boite(R, b, (L - .16, .025, .07), (0, -.028, .80), .01)
    for x in (-.42, 0, .42):
        c = [(-.18, .90)] + _ogive(.18, 1.07, .13, 10) + [(.18, .90)]
        _profil(R, b, c, _section(.03, .022, -.03), True, (x, 0, 0))
    _profil(R, or_, [(-.16, .99)] + _arc(0, .99, .16, .09, PI, 0, 14)[1:-1] + [(.16, .99)], _section(.012, .012, -.035))
    O._boite(R, b, (L - .16, .03, .42), (0, -.018, .34), .01)
    for x in (-.35, .35):
        _profil(R, b, [(-.26, .19), (.26, .19), (.26, .49), (-.26, .49)], _section(.035, .022, -.032), True, (x, 0, 0))
    for x in (-.07, .07):
        O._tube(R, or_, [(x, -.04, .09), (x, -.13, .075)], .016, 2, 10, 'pedale', aplati=.5)
    if tabouret:
        O._coussin(R, _tissu('tabouret', (.20, .010, .014)), 0, -.62, .50, .52, .30, .11, g, 14, .4, M.metal('vieilor'))
        O._boite(R, b, (.52, .30, .07), (0, -.62, .42), .018)
        for sx in (-1, 1):
            for sy in (-1, 1):
                _pied_galbe(R, bz, sx * .22, -.62 + sy * .11, .40, .030, sx, sy)
    O._guingois(R, g, .3, 1.3)
    return R


def orgue(graine=122, largeur=2.8):
    """Orgue gothique : buffet, trois tourelles de tuyaux, console à deux claviers, banc."""
    g = random.Random(graine)
    R = O._racine('orgue')
    b, bz = M.bois('noyer', 'x'), M.bois('noyer', 'z')
    etain = M.uni('etain', (.62, .55, .42), .26, 1.0, .12, 8)
    or_ = M.metal('vieilor')
    L = largeur
    O._boite(R, bz, (L, .60, 1.30), (0, .22, .65), .025)
    _plateau(R, b, L + .14, .72, 1.40, .09, (0, .22))
    O._boite(R, b, (L + .06, .66, .10), (0, .22, .05), .025)
    nf = 8
    for i in range(nf):
        x = -L / 2 + (i + .5) * L / nf
        if abs(x) > .55:
            c = [(-L / nf * .36, .22)] + _ogive(L / nf * .36, .86, .24, 10) + [(L / nf * .36, .22)]
            _profil(R, b, c, _section(.045, .035, -.082), True, (x, 0, 0))
            _profil(R, or_, [(0, .24), (0, 1.0)], _section(.018, .016, -.084), False, (x, 0, 0))

    def tourelle(xc, n, dx, h0, h1, yc, zb):
        for i in range(n):
            u = (i - (n - 1) / 2) / max(1, (n - 1) / 2)
            h = h1 - (h1 - h0) * abs(u)
            x = xc + (i - (n - 1) / 2) * dx
            r = dx * .43
            y = yc - .07 * (1 - u * u)
            O._tour(R, etain, [(.012, 0), (r, .22), (r * 1.14, .232), (r * 1.14, .25), (r, .262), (r, h - .02), (r * 1.1, h)], 16, (x, y, zb), fond=False)
            _prisme(R, M.uni('insecte', (.01, .008, .006), .6), [(-r * .7, 0), (r * .7, 0), (r * .35, r), (-r * .35, r)], -r - .003, -r + .006, 0, (x, y, zb + .30))
        demi = n * dx / 2 + .03
        for s in (-1, 1):
            x = xc + s * demi
            _balustre(R, bz, (x, yc - .04, zb - .06), h0 + .22, .05, 12)
            O._tour(R, b, [(.07, 0), (.08, .03), (.05, .06), (.035, .10), (.055, .13), (.001, .45)], 8, (x, yc - .04, zb + h0 + .16))
        _profil(R, b, _ogive(demi, zb + h1 + .02, demi * 1.15, 14), _section(.09, .07, yc - .05), pos=(xc, 0, 0))
        _profil(R, or_, _ogive(demi * .82, zb + h1 + .06, demi * .9, 14), _section(.025, .02, yc - .11), pos=(xc, 0, 0))
        top = zb + h1 + .02 + demi * 1.15
        O._tour(R, or_, [(.04, 0), (.06, .04), (.02, .08), (.035, .12), (.001, .24)], 12, (xc, yc - .08, top))
        _prisme(R, bz, [(-demi, zb - .04), (demi, zb - .04), (demi, zb + h1 + .02)] + _ogive(demi, zb + h1 + .02, demi * 1.15, 14)[::-1][1:-1] + [(-demi, zb + h1 + .02)],
                yc + .10, yc + .16, .01, (xc, 0, 0))
    tourelle(0, 7, .115, 1.55, 2.15, .18, 1.44)
    for s in (-1, 1):
        tourelle(s * .93, 7, .098, 1.15, 1.70, .22, 1.44)
    # console
    O._boite(R, bz, (1.15, .36, .09), (0, -.24, .70), .02)
    O._boite(R, bz, (1.15, .24, .09), (0, -.17, .86), .02)
    _clavier(R, -30 * .031 / 2, -.34, .757, 30, .031)
    _clavier(R, -30 * .031 / 2, -.22, .918, 30, .031)
    for s in (-1, 1):
        O._boite(R, bz, (.08, .38, .34), (s * .54, -.23, .84), .025)
        _balustre(R, bz, (s * .54, -.39, .02), .64, .05, 12)
        for j in range(4):
            for k in range(2):
                p = (s * (.66 + k * .09), -.09, .92 + j * .10)
                O._tube(R, or_, [(p[0], -.08, p[2]), (p[0], -.14, p[2])], .008, 2, 8)
                O._sphere(R, _faience(), .024, (p[0], -.15, p[2]), 10, 8)
    O._boite(R, b, (1.0, .28, .06), (0, -.78, .55), .018)
    for s in (-1, 1):
        O._boite(R, bz, (.07, .26, .52), (s * .43, -.78, .26), .022)
    for i in range(13):
        O._boite(R, b, (.04, .34, .03), ((i - 6) * .075, -.34, .05), .01)
    return R


def lustre_pampilles(graine=123, rayon=0.75, chaine=1.0, energie=3.0):
    """Grand lustre à pampilles, trois couronnes de bougies. Origine au plafond."""
    g = random.Random(graine)
    R = O._racine('lustre_pampilles')
    or_ = M.metal('vieilor')
    cristal = M.uni('cristal', (.95, .90, .82), .03, .55, 0, 5, Transmission_Weight=.5, IOR=1.6, Emission_Color=(1.0, .72, .38, 1), Emission_Strength=.16)
    z0 = -chaine
    proto = O._tour(R, cristal, [(.001, -.034), (.013, -.017), (.015, -.006), (.005, .006), (.003, .012)], 6, (0, 0, 10), nom='pampille', angle=20)
    perle = O._tour(R, cristal, [(.001, -.009), (.009, 0), (.001, .009)], 6, (0, 0, 10), nom='perle', angle=20)

    def pose(p, pos, s=1.0):
        o = p.copy()
        O._lier(o)
        o.parent = R
        o.location = pos
        o.scale = (s, s, s)
        o.rotation_euler = (0, 0, g.uniform(0, 1))

    def guirlande(a, b, fleche, n):
        for i in range(1, n):
            u = i / n
            pose(perle, a.lerp(b, u) + V((0, 0, -fleche * 4 * u * (1 - u))))
        pose(proto, a.lerp(b, .5) + V((0, 0, -fleche - .032)), 1.4)
    O._tour(R, or_, [(.004, z0 - 1.0), (.04, z0 - .94), (.015, z0 - .88), (.03, z0 - .78), (.14, z0 - .70), (.16, z0 - .66), (.05, z0 - .62), (.025, z0 - .40),
                     (.075, z0 - .32), (.03, z0 - .22), (.02, z0 - .02), (.055, z0 + .04), (.02, z0 + .10), (.012, z0 + .16)], 24)
    for etage, (r, z, n, dz) in enumerate(((rayon, z0 - .62, 12, .10), (rayon * .62, z0 - .28, 8, .07), (rayon * .34, z0 + .02, 6, .05))):
        pts = []
        for i in range(n):
            a = TAU * i / n + etage * .3
            d = V((math.cos(a), math.sin(a), 0))
            bout = d * r + V((0, 0, z))
            O._tube(R, or_, [V((0, 0, z - .03)), d * r * .35 + V((0, 0, z - .16)), d * r * .75 + V((0, 0, z - .12)), bout], [.014, .012, .010], 16, 8, 'bras')
            O._tour(R, or_, [(.012, 0), (.022, .012), (.055, .028), (.060, .038), (.046, .036)], 16, bout)
            O._cierge(R, (bout.x, bout.y, z + .034), .017, g.uniform(.10, .13), g, energie if i % 2 == 0 else 0)
            for k in range(5):
                q = TAU * k / 5
                pose(proto, bout + V((math.cos(q) * .052, math.sin(q) * .052, -.012)), 1.1)
            pts.append(bout)
        for i in range(n):
            guirlande(pts[i], pts[(i + 1) % n], dz, int(9 * r / rayon) + 7)
            guirlande(pts[i], V((0, 0, z + .24)), .03, 14)
    for i in range(20):
        a = TAU * i / 20
        for k, (rr, zz) in enumerate(((.16, z0 - .70), (.10, z0 - .82), (.05, z0 - .93))):
            if (i + k) % 2 == 0:
                pose(proto, V((math.cos(a) * rr, math.sin(a) * rr, zz)), 1.5)
    pose(proto, V((0, 0, z0 - 1.06)), 3.2)
    O._tube(R, or_, [(0, 0, z0 + .16), (0, 0, 0)], .014, 2, 8, 'tige')
    bpy.data.objects.remove(proto)
    bpy.data.objects.remove(perle)
    return R


def _roue(R, mat, centre, r, dents, ep, rot):
    """Roue dentée à rayons, dans le plan XZ locale puis tournée."""
    e = O._racine('engrenage')
    O._attacher(e, R)
    e.location = centre
    e.rotation_euler = rot
    n = dents * 4
    for i in range(dents):
        a = TAU * i / dents
        c = [(math.cos(a + d) * k, math.sin(a + d) * k) for d, k in ((-1.6 / dents, r * .92), (-.9 / dents, r * 1.05), (.9 / dents, r * 1.05), (1.6 / dents, r * .92))]
        _prisme(e, mat, c, -ep / 2, ep / 2, .003)
    O._anneau(e, mat, r * .86, ep, r * .16, (0, 0, 0), (PI / 2, 0, 0), n)
    for i in range(6):
        a = TAU * i / 6
        O._tube(e, mat, [(0, 0, 0), (math.cos(a) * r * .82, 0, math.sin(a) * r * .82)], r * .055, 2, 8)
    O._tour(e, mat, [(r * .20, -ep), (r * .24, -ep * .6), (r * .24, ep * .6), (r * .12, ep * 1.2), (.001, ep * 1.3)], 20, rot=(PI / 2, 0, 0))


def telescope(graine=127, longueur=2.4, elevation=28.0):
    """Grand télescope de laiton sur monture à engrenages et socle de pierre. Pointe vers +X, en l'air."""
    g = random.Random(graine)
    R = O._racine('telescope')
    laiton, vieux, fer = M.metal('laiton'), M.metal('vieilor'), _fonte()
    pr = _pierre()
    O._tour(R, pr, [(.78, 0), (.80, .06), (.72, .10), (.70, .18), (.56, .22), (.55, .34), (.46, .37)], 12, angle=25)
    O._tour(R, fer, [(.40, .36), (.42, .40), (.30, .46), (.16, .55), (.12, .72), (.18, .76)], 32)
    O._anneau(R, vieux, .43, .045, .045, (0, 0, .41), seg=56)
    zp = 1.30
    for s in (-1, 1):
        _prisme(R, vieux, [(-.34, .74), (.34, .74), (.20, .90), (.08, zp + .04), (0, zp + .10), (-.08, zp + .04), (-.20, .90)],
                -.025, .025, .010, (0, s * .21, 0))
        O._sphere(R, laiton, .055, (0, s * .25, zp), 16, 10)
        for i in range(3):
            O._sphere(R, laiton, .022, ((i - 1) * .22, s * .24, .78), 10, 6)
    O._boite(R, fer, (.74, .50, .07), (0, 0, .75), .02)
    _roue(R, laiton, (0, -.275, zp - .18), .30, 28, .035, (0, 0, 0))
    _roue(R, vieux, (.34, -.27, zp - .45), .14, 14, .03, (0, .1, 0))
    _roue(R, vieux, (0, 0, .70), .33, 30, .03, (PI / 2, 0, 0))
    d = V((math.cos(math.radians(elevation)), 0, math.sin(math.radians(elevation))))
    q = d.to_track_quat('Z', 'Y').to_euler()
    o = V((0, 0, zp)) - d * longueur * .42
    L = longueur
    for a, b, r in ((0, .07, .045), (.07, .16, .075), (.16, .52, .125), (.52, .84, .145), (.84, 1.0, .170)):
        O._tour(R, laiton, [(r * .93, 0), (r, .012), (r, (b - a) * L - .012), (r * .93, (b - a) * L)], 40, o + d * a * L, rot=q)
        for u in (a, b):
            O._tour(R, vieux, [(r * .98, -.022), (r * 1.12, -.014), (r * 1.14, .014), (r * .98, .022)], 40, o + d * u * L, rot=q, fond=False)
    O._tour(R, M.uni('lentille', (.04, .11, .20), .02, .5), [(.158, 0), (.001, .03)], 40, o + d * L, rot=q)
    haut = d.orthogonal()
    haut = V((-d.z, 0, d.x))
    petit = o + d * L * .28 + haut * .21
    O._tour(R, vieux, [(.038, 0), (.042, .01), (.042, .62), (.055, .64), (.055, .74)], 20, petit, rot=q)
    for u in (.08, .55):
        O._tube(R, vieux, [petit + d * u, petit + d * u - haut * .09], .012, 2, 8)
    for s in (-1, 1):
        O._tube(R, laiton, [o + d * L * .06, o + d * L * .06 + V((0, s * .10, 0))], .012, 2, 8)
        O._anneau(R, vieux, .035, .016, .012, o + d * L * .06 + V((0, s * .115, 0)), (PI / 2, 0, 0), 20)
    return R


# ---------------------------------------------------------------- chambre

def _drape(R, mat, x0, x1, z0, z1, y, noeud, g, plis=7, lien=None):
    """Rideau noué : large en haut, pincé au lien (fraction `noeud` de la hauteur), évasé en bas. x0 = côté fixe."""
    ph = g.uniform(0, 6)

    def f(u, v):
        z = z0 + (z1 - z0) * v
        serre = O._interp([(0, .55), (noeud * .6, .36), (noeud, .16), (noeud + .22, .55), (1, 1.0)], v)
        x = x0 + (x1 - x0) * u * serre
        amp = .045 * (0.5 + .5 * serre)
        return (x, y + amp * math.sin(u * plis * TAU + ph + v * 1.3) - .03 * (1 - serre), z + (.02 * math.sin(u * 9) if j0(v) else 0))

    def j0(v):
        return v < .02
    _grille(R, mat, f, plis * 12, 30, 'rideau', 80)
    zl = z0 + (z1 - z0) * noeud
    xm = x0 + (x1 - x0) * .08
    if lien:
        O._anneau(R, lien, .075, .035, .018, (xm, y - .02, zl), seg=24)
        O._tube(R, lien, [(xm, y - .09, zl), (xm + .01, y - .11, zl - .12)], .008, 6, 6)
        O._tour(R, lien, [(.035, -.12), (.028, -.04), (.012, -.02), (.022, 0), (.001, .02)], 10, (xm + .01, y - .11, zl - .12))


def lit_baldaquin(graine=124, largeur=1.7, longueur=2.15):
    """Lit à baldaquin sculpté, ciel étoilé, rideaux noués, courtepointe. Tête vers +Y."""
    g = random.Random(graine)
    R = O._racine('lit_baldaquin')
    b, bz, or_ = M.bois('acajou', 'x'), M.bois('acajou', 'z'), M.metal('vieilor')
    l, L = largeur / 2, longueur / 2
    H = 2.55
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (l + .05), sy * (L + .05)
            O._boite(R, bz, (.16, .16, .62), (x, y, .31), .022)
            _balustre(R, bz, (x, y, .62), .42, .075, 16)
            _torse(R, bz, x, y, 1.04, H - .30, .055, 4.5, 8)
            _balustre(R, bz, (x, y, H - .30), .30, .065, 16)
            O._boite(R, b, (.15, .15, .16), (x, y, H + .08), .02)
            O._tour(R, or_, [(.05, 0), (.075, .05), (.03, .10), (.045, .14), (.001, .27)], 14, (x, y, H + .16))
    for sy, h in ((1, 1), (-1, 0)):
        y = sy * (L + .05)
        if h:      # dosseret à trois arcs
            cont = [(-l, .35), (l, .35), (l, 1.25)] + _ogive(l, 1.25, .55, 16)[::-1][1:-1] + [(-l, 1.25)]
            _prisme(R, bz, cont, y - .035, y + .035, .014)
            _profil(R, b, cont[2:-1] + [cont[-1]], _section(.11, .06, y - .035))
            for x in (-l * .6, 0, l * .6):
                z = 1.25 if x else 1.40
                c = [(-.22, .62)] + _ogive(.22, z - .1, .28, 10) + [(.22, .62)]
                _profil(R, b, c, _section(.05, .04, y - .035), True, (x, 0, 0))
                _profil(R, or_, _arc(0, z - .06, .07, .07, 0, TAU, 20)[:-1], _section(.018, .02, y - .04), True, (x, 0, 0))
        else:      # pied de lit à arcatures
            O._boite(R, bz, (2 * l, .06, .34), (0, y, .38), .012)
            _plateau(R, b, 2 * l + .06, .11, .58, .045, (0, y))
            for i in range(6):
                x = -l + (i + .5) * 2 * l / 6
                _profil(R, b, [(-.10, .25)] + _ogive(.10, .42, .10, 8) + [(.10, .25)], _section(.028, .03, y - .03), False, (x, 0, 0))
    for sx in (-1, 1):
        O._boite(R, b, (.07, 2 * L, .30), (sx * (l + .03), 0, .33), .018)
        for i in range(7):
            y = -L + (i + .5) * 2 * L / 7
            e = O._racine('arcature')
            O._attacher(e, R)
            e.location = (sx * (l + .068), y, 0)
            e.rotation_euler = (0, 0, sx * PI / 2)
            _profil(e, bz, [(-.10, .22)] + _ogive(.10, .34, .09, 6) + [(.10, .22)], _section(.026, .022, .0))
    # matelas, courtepointe capitonnée, drap retourné, oreillers
    O._boite(R, _tissu('drap', (.72, .62, .44)), (2 * l - .03, 2 * L - .04, .24), (0, 0, .50), .08, 4)
    velb = _tissu('courtepointe', (.008, .075, .080))

    def couette(u, v, dz=0.0, marge=0.0):
        s = u * 2 - 1
        y = -L - .01 + v * (2 * L - .62)
        bord = l + .02
        a = abs(s) * (bord + .36 + marge)
        if a <= bord - .06:
            x, z = a, .645 + dz
        else:
            t = a - (bord - .06)
            arc_l = .10
            if t < arc_l:
                q = t / arc_l * PI / 2
                x, z = bord - .06 + .075 * math.sin(q), .645 + dz - .064 * (1 - math.cos(q))
            else:
                x, z = bord + .015 + .025 * math.sin(v * 27) * (t - arc_l) + dz * .6, .581 - (t - arc_l)
        x = math.copysign(x, s)
        q = math.sin((x + y) * PI / .30) * math.sin((x - y) * PI / .30)
        z += .030 * abs(q) ** .45 + .012 * noise.noise(V((x * 4, y * 4, 0)))
        return (x, y, z)
    _grille(R, velb, couette, 100, 70, 'courtepointe', 70)
    for u in (.012, .988):
        O._tube(R, or_, [couette(u, i / 30) for i in range(31)], .012, 60, 8, 'galon')
    O._tube(R, or_, [couette(i / 60, .006) for i in range(61)], .012, 70, 8, 'galon')
    _grille(R, _tissu('revers', (.70, .58, .36)), lambda u, v: couette(u, .93 + v * .07, .030 + .02 * math.sin(v * PI), .01), 60, 8, 'revers')
    plaid = _tissu('plaid', (.62, .47, .24))
    _grille(R, plaid, lambda u, v: couette(.04 + u * .92, .17 + v * .20 + .04 * u, .034 + .01 * math.sin(u * 40), .06), 70, 12, 'plaid')
    for i in range(46):
        p = V(couette(.04, .17 + .20 * i / 45 + .002, .034, .06))
        O._tube(R, plaid, [p, p + V((-.004, 0, -.07))], [.006, .009], 3, 5, 'frange')
    for x, y, z, lx, c, rx in ((-l * .5, L - .22, .86, .66, (.72, .62, .44), .55), (l * .5, L - .22, .86, .66, (.72, .62, .44), .55),
                              (-l * .34, L - .46, .82, .52, (.008, .075, .080), .65), (l * .36, L - .46, .82, .52, (.62, .42, .12), .7), (0, L - .62, .76, .40, (.55, .33, .06), .75)):
        e = O._racine('oreiller')
        O._attacher(e, R)
        e.location = (x, y, z)
        e.rotation_euler = (rx + g.uniform(-.06, .06), g.uniform(-.08, .08), g.uniform(-.1, .1))
        O._coussin(e, _tissu('oreiller%d' % int(c[0] * 100 + c[2] * 1000), c), 0, 0, 0, lx, .36 if lx > .6 else .30, .17, g, 14, .45)
    # ciel de lit
    for sy in (-1, 1):
        O._boite(R, b, (2 * l + .16, .10, .14), (0, sy * (L + .05), H + .06), .022)
    for sx in (-1, 1):
        O._boite(R, b, (.10, 2 * L + .16, .14), (sx * (l + .05), 0, H + .06), .022)
    nuit = M.emissif('ciel_de_lit', (.012, .025, .16), .55, base=(.004, .008, .05), rugo=.9)
    _grille(R, nuit, lambda u, v: ((u - .5) * 2 * l, (v - .5) * 2 * L, H + .10 + .18 * math.sin(u * PI) * math.sin(v * PI)), 20, 20, 'ciel')
    etoile = M.emissif('etoile', (1.0, .78, .38), 9.0)
    for i in range(90):
        u, v = g.random(), g.random()
        p = V(((u - .5) * 2 * l * .96, (v - .5) * 2 * L * .96, H + .093 + .18 * math.sin(u * PI) * math.sin(v * PI)))
        r = g.uniform(.006, .012) * (2.4 if i % 13 == 0 else 1)
        pts = [p + V((math.cos(k * TAU / 8) * (r * 2.2 if k % 2 == 0 else r * .6), math.sin(k * TAU / 8) * (r * 2.2 if k % 2 == 0 else r * .6), 0)) for k in range(8)]
        O._maille('etoile', pts, [tuple(range(8))], etoile, R, lisse=False, recalc=False)
    # lambrequins festonnés à glands, et rideaux
    rid = _tissu('rideau', (.006, .060, .070))

    def lambrequin(axe, fixe, demi):
        def f(u, v, d=0.0):
            s = (u - .5) * 2 * demi
            bas_ = H - .17 - .09 * abs(math.sin(u * 7 * PI))
            z = H + .01 + (bas_ - H - .01) * v - d
            e = fixe + math.copysign(.012 * math.sin(u * 150) * v + .06, fixe)
            return (s, e, z) if axe == 'x' else (e, s, z)
        _grille(R, rid, f, 120, 4, 'lambrequin', 80)
        O._tube(R, or_, [f(i / 112, 1.0) for i in range(113)], .010, 120, 6, 'galon')
        for k in range(8):
            p = V(f(k / 7, 1.0))
            O._tour(R, or_, [(.022, -.09), (.016, -.03), (.007, -.015), (.014, 0), (.001, .012)], 8, p)
    lambrequin('x', -(L + .05), l)
    lambrequin('y', -(l + .05), L)
    lambrequin('y', l + .05, L)
    for sx in (-1, 1):
        for sy, k in ((1, .70), (-1, .42)):
            _drape(R, rid, sx * (l + .09), sx * (l + .09 - l * k), .06, H - .02, sy * (L + .05 - .10 * sy * sy), .42, g, 6 if sy > 0 else 4, or_)
    return R


def horloge_parquet(graine=125, hauteur=2.25):
    """Horloge de parquet : gaine à fenêtre de balancier, cadran d'émail, fronton."""
    g = random.Random(graine)
    R = O._racine('horloge_parquet')
    b, bz, or_, laiton = M.bois('acajou', 'x'), M.bois('acajou', 'z'), M.metal('vieilor'), M.metal('laiton')
    k = hauteur / 2.25

    def P(x, y, z):
        return (x * k, y * k, z * k)
    O._boite(R, bz, P(.52, .34, .42), P(0, 0, .25), .02 * k)
    _plateau(R, b, .60 * k, .40 * k, .10 * k, .07 * k)
    _plateau(R, b, .58 * k, .39 * k, .49 * k, .06 * k)
    _profil(R, b, [P(x, 0, z)[0::2] for x, z in ((-.18, .16), (.18, .16), (.18, .38), (-.18, .38))], _section(.03 * k, .022 * k, -.172 * k), True)
    O._boite(R, bz, P(.36, .04, .98), P(0, .10, .96), .01)
    for s in (-1, 1):
        O._boite(R, bz, P(.045, .26, .98), P(s * .155, 0, .96), .014 * k)
        _balustre(R, bz, P(s * .165, -.135, .48), .98 * k, .022 * k, 10)
    porte = [(-.10, .60), (.10, .60), (.10, 1.18)] + _ogive(.10, 1.18, .13, 12)[::-1][1:-1] + [(-.10, 1.18)]
    porte = [(x * k, z * k) for x, z in porte]
    _profil(R, b, porte, _section(.05 * k, .035 * k, -.115 * k), True)
    v_ = _prisme(R, M.verre(), porte, -.118 * k, -.115 * k, 0)
    v_.visible_shadow = False
    O._tube(R, laiton, [P(0, -.03, 1.30), P(.045, -.03, .80)], .006 * k, 2, 8, 'tige')
    O._tour(R, laiton, [(.075 * k, 0), (.065 * k, .012), (.02 * k, .022), (.001, .024)], 32, P(.052, -.03, .73), rot=(PI / 2, 0, 0))
    for x in (-.055, .065):
        O._tube(R, or_, [P(x, .03, 1.35), P(x, .03, .95 if x < 0 else 1.08)], .0025, 2, 5)
        O._tour(R, or_, [(.001, -.09), (.024, -.075), (.024, .0), (.008, .015)], 12, P(x, .03, .95 if x < 0 else 1.08), ech=(k, k, k))
    _plateau(R, b, .52 * k, .36 * k, 1.47 * k, .06 * k)
    O._boite(R, bz, P(.46, .28, .44), P(0, 0, 1.67), .016 * k)
    _plateau(R, b, .55 * k, .37 * k, 1.93 * k, .05 * k)
    c = V(P(0, -.145, 1.68))
    rx = (PI / 2, 0, 0)
    O._tour(R, M.uni('email', (0.86, 0.74, 0.50), 0.18, 0, 0, 8, Coat_Weight=0.8), [(.165 * k, 0), (.160 * k, .007), (.001, .008)], 56, c, rot=rx)
    O._tour(R, laiton, [(.162 * k, 0), (.168 * k, .016), (.186 * k, .020), (.197 * k, .006), (.197 * k, 0)], 56, c, rot=rx, fond=False)
    noir = M.uni('insecte', (.01, .008, .006), .6)
    for i in range(60):
        a = TAU * i / 60
        h = .028 if i % 5 == 0 else .010
        O._boite(R, noir, ((.008 if i % 5 == 0 else .003) * k, .002, h * k), c + V((math.sin(a) * (.135 - h / 2) * k, -.009 * k, math.cos(a) * (.135 - h / 2) * k)), .001, 1, (0, a, 0))
    for a, long, e in ((-1.05, .075, .014), (1.03, .118, .008)):
        d = V((math.sin(a), 0, math.cos(a)))
        O._boite(R, noir, (e * k, .003, long * k), c + d * long * k * .42 + V((0, -(.014 + e * .2) * k, 0)), .0015, 1, (0, a, 0))
        O._sphere(R, noir, e * k * 1.1, c + d * long * k * .75 + V((0, -(.015 + e * .2) * k, 0)), 8, 6, (1, .3, 1))
    O._sphere(R, laiton, .012 * k, c + V((0, -.022 * k, 0)), 10, 8)
    for sx in (-1, 1):
        _balustre(R, or_, P(sx * .215, -.15, 1.47), .42 * k, .022 * k, 12)
    front = _arc(0, 1.93 * k, .24 * k, .17 * k, 0, PI, 28)
    _prisme(R, bz, front, -.145 * k, .12 * k, .012 * k)
    _profil(R, b, front, _section(.05 * k, .04 * k, -.145 * k))
    O._sphere(R, or_, .04 * k, P(0, -.16, 2.0), 14, 10, (1, .4, 1))
    for x, z in ((-.24, 1.94), (0, 2.10), (.24, 1.94)):
        O._tour(R, or_, [(.025 * k, 0), (.045 * k, .04 * k), (.012 * k, .07 * k), (.028 * k, .10 * k), (.001, .17 * k)], 12, P(x, 0, z))
    O._guingois(R, g, .5, 2.2 * k)
    return R


def tapis(graine=126, forme='rect', largeur=2.4, longueur=1.7, image=None):
    """Tapis : forme 'rect' (franges aux petits côtés) ou 'rond'. `image` : dessin vu de dessus."""
    g = random.Random(graine)
    R = O._racine('tapis')
    laine = M.uni('laine', (.22, .02, .02), .95, 0, 1.0, 160)
    image = _image_defaut(image, 'tapis-rond.png' if forme == 'rond' else ('tapis-bleu.png' if graine % 2 else 'tapis-rouge.png'))
    mat = _image_ou(image, laine)
    if image and os.path.exists(image) and mat.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value > .1:
        mat.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .06
        mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .92
    a, b = largeur / 2, longueur / 2
    if forme == 'rond':
        b = a

    def f(u, v):
        if forme == 'rond':
            t, r = u * TAU, v
            x, y = math.cos(t) * a * r, math.sin(t) * a * r
            bord = r
        else:
            x, y = (u - .5) * 2 * a, (v - .5) * 2 * b
            x += .006 * math.sin(y * 7 + graine)
            y += .006 * math.sin(x * 6)
            bord = max(abs(u - .5), abs(v - .5)) * 2
        return (x, y, .012 * min(1, (1 - bord) * 25) + .002 + .0015 * noise.noise(V((x * 3, y * 3, 0))))

    def uv(u, v):
        if forme == 'rond':
            t = u * TAU
            return (.5 + .495 * v * math.cos(t), .5 + .495 * v * math.sin(t))
        return (u, v)
    _grille(R, mat, f, 96 if forme == 'rond' else 48, 24 if forme == 'rond' else 34, 'tapis', uv=uv)
    fil = M.uni('frange_laine', (.55, .40, .18), .9, 0, .5, 200)
    v, faces = [], []
    if forme == 'rond':
        O._tube_data(v, faces, [V((math.cos(t) * a, math.sin(t) * a, .007)) for t in [TAU * i / 96 for i in range(97)]], .008, 6, False)
    else:
        n = int(longueur / .018)
        for s in (-1, 1):
            for i in range(n):
                y = -b + (i + .5) * longueur / n
                p = V((s * a, y, .008))
                O._tube_data(v, faces, [p, p + V((s * .035, g.uniform(-.008, .008), -.004)), p + V((s * .07, g.uniform(-.014, .014), -.005))], [.005, .003, .004], 4, False)
        for s in (-1, 1):
            O._tube_data(v, faces, [V((-a, s * b, .007)), V((a, s * b, .007))], .008, 6, False)
    O._maille('bord', v, faces, fil, R, angle=60)
    return R


NOMS = ('cheminee_chouette', 'canape', 'bergere', 'lit_baldaquin', 'bureau', 'paravent', 'malle', 'longue_table',
        'chaise', 'chandelier', 'fourneau', 'batterie_cuivre', 'evier', 'baignoire', 'rayonnage_courbe', 'echelle',
        'lutrin', 'globe_sur_pied', 'telescope', 'orgue', 'fauteuil_theatre', 'lustre_pampilles', 'paillasse', 'piano',
        'poele', 'tapis', 'horloge_parquet')
