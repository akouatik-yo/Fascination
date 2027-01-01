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


IMAGES = os.environ.get('MANOIR_IMAGES', '/tmp/claude-0/s/515063359715/scratchpad/manoir/C/images')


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


_CH_SOURCIL = [(0.06, 2.46), (0.28, 2.70), (0.62, 2.82), (1.02, 2.88), (1.36, 3.02), (1.62, 3.24)]
_CH_DEHORS = [(1.58, 0.0), (1.52, 0.75), (1.47, 1.40), (1.62, 2.05), (1.72, 2.55), (1.60, 2.95), (1.15, 3.08), (0.55, 3.22), (0.0, 3.14)]
_CH_OEIL = (0.57, 2.22)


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
    r = math.hypot((ax - _CH_OEIL[0]) / 0.56, (z - _CH_OEIL[1]) / 0.44)
    d += -0.085 * math.exp(-(r / 0.80) ** 4) + 0.045 * math.exp(-((r - 1.05) / 0.16) ** 2)
    db = _ch_dist(_CH_SOURCIL, ax, z)
    d += 0.17 * math.exp(-(db / 0.13) ** 2) * (1 - 0.5 * _lisse(1.1, 1.7, ax))
    d += 0.07 * math.exp(-(ax / 0.12) ** 2) * _lisse(1.9, 2.4, z) * (1 - _lisse(2.7, 3.0, z))
    bord = min(_ch_demi(z) - ax, 3.16 - z)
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
    base = M._rampe(nt, f, ((0.32, (.155 * k, .112 * k, .092 * k)), (0.50, (.30 * k, .235 * k, .19 * k)), (0.70, (.43 * k, .35 * k, .28 * k))))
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
    prof = ((0, .50), (.12, .80), (.30, .99), (.48, 1.0), (.66, .88), (.80, .70), (.92, .44), (1.0, .07))
    sec = ((-1, None, .74), (-.90, .50, .86), (-.52, .92, 1.08), (-.10, .45, .70), (0, 1.0, 1.22), (.10, .45, .70),
           (.52, .92, 1.08), (.90, .50, .86), (1, None, .74))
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
        w_ = w * larg / 2 * (1 + (.09 if i % 2 else -.07) * (0 < i < 7))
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
    ni, nj = 64, 34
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
    W, HT, HB = 0.43, 0.26, 0.25

    def ligne(u):
        return cz - 0.015 - 0.125 * max(0.0, 1 - u * u) ** .8

    def haut(u):
        return cz + HT * max(0.0, 1 - u * u) ** .5 - .015

    def bas(u):
        return cz - HB * max(0.0, 1 - u * u) ** .55 - .02

    def bombe(u):
        return 0.19 * max(0.0, 1 - u * u) ** .5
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
                             ('pli2', mat, pts(lambda u: haut(u) * .45 + ligne(u) * .55 + .03, lambda u: bombe(u) * .93), [.002, .011, .002], .72),
                             ('cerne', mat, pts(lambda u: bas(u) - .012, lambda u: .012), [.012, .027, .012], 1.1)):
        v, f = [], []
        O._tube_data(v, f, O._catmull(p, 30), r, 8)
        O._maille(nom, v, f, m_, R, angle=70, col=[_ch_col(q[0], q[2], k) for q in v])
    # cils de pierre qui tombent de la paupière
    v, f, col = [], [], []
    for i in range(11):
        u = -.90 + .18 * i
        x, z = cx + u * W, ligne(u)
        _ch_plume(v, f, col, g, x, z + .005, -PI / 2 + u * .75 * 1.0, .10 + .035 * (1 - u * u), .038, .018,
                  .035, 0, .72, bombe(u) * .80, fond=.005)
    O._maille('cils', v, f, mat, R, angle=50, col=col)


def _ch_volute(cx, cz, r0, a0, tours, sens, n=28):
    return [(cx + math.cos(a0 + sens * i / n * tours * TAU) * r0 * (1 - .82 * i / n),
             cz + math.sin(a0 + sens * i / n * tours * TAU) * r0 * (1 - .82 * i / n)) for i in range(n + 1)]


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
            O._boite(R, ton((a + b) / 2, z), (b - a - .012, .05, h - .012), ((a + b) / 2, -.04 - g.uniform(0, .012), z), .009, 1)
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
        for rx, rz, long, larg, nb, lever, dd, dec in ((.47, .37, .30, .125, 30, .035, 0, 0), (.44, .33, .17, .085, 30, .040, .012, .5)):
            for i in range(nb):
                t = TAU * (i + dec) / nb
                c, sn = math.cos(t), math.sin(t)
                x, z = ex + c * rx, ez + sn * rz
                if x < .12 or z > 2.52:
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
        for x, z, ang, long, larg, lever, dd in ((1.00, 2.96, 52, .52, .16, .06, 0), (1.18, 2.94, 42, .62, .17, .07, .015),
                                                  (1.34, 2.90, 31, .60, .17, .07, .03), (1.44, 2.82, 18, .52, .16, .06, .02),
                                                  (1.47, 2.68, 6, .40, .14, .05, .01)):
            pl(s, x, z, ang, long, larg, lever=lever, dd=dd, ep=.05, courbe=.35, fond=.10, k=1.04)
        # joues et épaules : rangs qui descendent, du plus bas au plus haut
        for rang in range(8, -1, -1):
            z = 2.38 - rang * .135
            bord = _ch_demi(z) - .10
            x = bord - (.04 if rang % 2 else .0)
            while x > .62:
                if math.hypot((x - ex) / .56, (z - .06 - ez) / .45) > 1.08 and z - .22 > _ch_arche(x) + .06:
                    pl(s, x, z, -70 - 14 * max(0, 1.5 - x), .25 + .012 * rang, .13, lever=.045, ep=.032, courbe=-.25)
                x -= .135
        # ailes repliées sur les piédroits : longues rémiges jusqu'au socle
        for x, z, long, larg, dd in ((1.41, 1.22, .74, .17, 0), (1.31, 1.34, .84, .17, .012), (1.20, 1.38, .82, .15, .022),
                                     (1.09, 1.36, .58, .13, .03)):
            pl(s, x, z, -92, long, larg, lever=.035, dd=dd, ep=.036, courbe=-.06, k=.96)
        for i in range(4):
            pl(s, 1.42 - i * .14, 1.33 + .02 * i, -84, .30, .15, lever=.05, dd=.028, ep=.03)
        # sommet du crâne
        for rang, (z, n_, x1) in enumerate(((3.00, 7, .98), (2.90, 6, .70), (2.76, 4, .40), (2.62, 3, .22))):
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
        O._tube_data(v, f, O._catmull([V(p) for p in pts], n), r, 20, True, ap)
        o = O._maille('bec', v, f, mat, R, angle=75)
        return o
    y0 = _ch_D(0, 2.3)
    corne(bec_or, [(0, -y0 + .04, 2.47), (0, -y0 - .14, 2.38), (0, -y0 - .27, 2.17), (0, -y0 - .27, 1.94), (0, -y0 - .20, 1.76), (0, -y0 - .12, 1.69)],
          [.075, .125, .112, .066, .030, .004], .82)
    corne(M.uni('bec_dessous', (.24, .13, .04), .45, .7, .4, 20),
          [(0, -y0 + .02, 2.20), (0, -y0 - .11, 2.08), (0, -y0 - .17, 1.93), (0, -y0 - .14, 1.84)], [.07, .075, .04, .008], .8, 16)
    for s in (-1, 1):       # narines et arête
        corne(bec_or, [(s * .02, -y0 - .05, 2.47), (s * .085, -y0 - .17, 2.36), (s * .11, -y0 - .17, 2.23)], [.018, .030, .012], 1, 14)
    # ---- rinceaux dorés passés sur les ailes
    orp = M.uni('or_passe', (.52, .33, .115), .48, .65, .6, 14)
    for s in (-1, 1):
        tige = [(1.02, .50), (1.20, .70), (1.17, .95), (1.06, 1.12), (1.12, 1.36), (1.28, 1.52), (1.42, 1.72)]
        for pts, r, n_ in ((tige, [.012, .026, .018, .008], 34),
                           (_ch_volute(1.27, .64, .13, math.radians(200), 1.45, 1), [.020, .012, .006], 34),
                           (_ch_volute(1.24, 1.12, .17, math.radians(185), 1.5, -1), [.022, .014, .006], 38),
                           (_ch_volute(1.05, 1.47, .11, math.radians(-10), 1.4, 1), [.016, .010, .005], 30),
                           (_ch_volute(1.33, 1.86, .13, math.radians(-95), 1.35, 1), [.016, .012, .005], 30)):
            ctrl = [V((s * x, -(_ch_D(s * x, z) + .078), z)) for x, z in pts]
            O._tube(R, orp, ctrl, r, n_, 8, 'rinceau', aplati=.8)
        v, f, col = [], [], []
        for x, z, ang, long in ((1.19, .72, 55, .17), (1.17, .95, 150, .15), (1.08, 1.12, 40, .19), (1.12, 1.36, 130, .14),
                                (1.28, 1.52, 30, .18), (1.12, .58, -20, .16), (1.34, 1.64, 150, .13)):
            a = math.radians(ang if s > 0 else 180 - ang)
            _ch_plume(v, f, col, g, s * x, z, a, long, .065, .018, .02, 1.6 * s, 1.0, .062, fond=-.03)
        O._maille('feuilles', v, f, orp, R, angle=60)
    # ---- le dessus : corniche de pierre, petit cabinet de bois et sa pendule
    for z, l, p, h in ((3.20, 2.05, .40, .10), (3.28, 2.25, .48, .07)):
        o = O._boite(R, pr, (l, p, h), (0, -p / 2, z), .028)
        a = o.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', [c for _ in o.data.vertices for c in (.9, .86, .84, 1.0)])
    noyer = M.bois('noyer', 'x')
    O._boite(R, noyer, (.78, .24, .44), (0, -.17, 3.535), .012)
    for s in (-1, 1):
        for z in (3.43, 3.62):
            _tiroir(R, s * .26, -.29, z, .20, .15, 'acajou')
        _balustre(R, noyer, (s * .41, -.30, 3.31), .45, .036)
        x = s * .82
        _balustre(R, laiton, (x, -.28, 3.31), .22, .045)
        O._cierge(R, (x, -.28, 3.535), .030, .14 + .05 * (s > 0), g, 1.6)
    ch = [(-.20, 3.33)] + _arc(0, 3.56, .20, .19, PI, 0, 16) + [(.20, 3.33)]
    _prisme(R, M.bois('acajou', 'z'), ch, -.34, -.24, .012)
    _profil(R, laiton, ch, _section(.035, .03), pos=(0, -.34, 0))
    O._tour(R, _faience(), [(.002, 0), (.125, .002), (.13, .014), (.002, .016)], 28, (0, -.345, 3.54), rot=(PI / 2, 0, 0), nom='cadran')
    O._anneau(R, laiton, .135, .022, .02, (0, -.362, 3.54), (PI / 2, 0, 0), 32)
    for a, l in ((2.4, .065), (.7, .095)):
        O._tube(R, fer, [(0, -.366, 3.54), (math.cos(a) * l, -.366, 3.54 + math.sin(a) * l)], .007, 2, 6)
    O._tube(R, laiton, [(0, -.29, 3.75), (0, -.29, 3.80), (.02, -.29, 3.86)], [.03, .018, .004], 8, 8)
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
        O._tube_data(vv, ff, pts, r, 18, False)
        vv = [p + (p - pts[k // 18]).normalized() * .014 * noise.noise(p * 17) + (p - pts[k // 18]).normalized() * (.008 if (k % 18) % 2 else -.006)
              for k, p in enumerate(vv)]
        O._maille('buche', vv, ff, ecorce, R, angle=40)
        for e, p, q in ((-1, pts[0], pts[1]), (1, pts[-1], pts[-2])):
            ax = (p - q).normalized()
            rot = ax.to_track_quat('Z', 'Y').to_euler()
            for k, (rr, m_) in enumerate(((1.0, coupe), (.62, coeur), (.48, coupe), (.17, coeur))):
                O._tour(R, m_, [(r * rr, 0), (r * rr * .96, .003 + .002 * k)], 18, p + ax * .001 * k, rot=rot, nom='cerne')
        for k in range(3):
            u = g.randrange(2, 12)
            a = g.uniform(-2.4, -.8)
            n0 = V((0, math.cos(a), math.sin(a)))
            O._tube(R, feu_c, [pts[u] + n0 * r * 1.02, pts[u + 1] + n0 * r * 1.06 + V((0, 0, g.uniform(-.02, .02)))], [.002, .008, .002], 5, 5)
    braises = [_feu('braise_vive', 11.0, (1.0, .36, .04)), _feu('braise', 4.0, (1.0, .16, .01)), _feu('braise_rouge', 1.2, (.8, .06, .0)), suie]
    for i in range(190):
        x = g.gauss(0, .30)
        y = g.uniform(-.66, -.10)
        if abs(x) > .68:
            continue
        chaud = math.exp(-(x / .38) ** 2)
        m_ = braises[min(3, int(abs(g.gauss(0, 1.5 - chaud))))]
        O._sphere(R, m_, g.uniform(.016, .040), (x, y, .165 + .05 * chaud * g.random()), 7, 4, (1, 1, g.uniform(.5, .8)))
    for i in range(9):
        x = (i - 4) * .115 + g.uniform(-.03, .03)
        grand = 1.0 - abs(i - 4) / 6
        O._vide(R, 'flamme', (x, -.38 + g.uniform(-.09, .09), .38 + .18 * grand + g.uniform(-.03, .05)),
                .62 * grand * g.uniform(.8, 1.15), 'bougies')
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

def canape(graine=102, couleur=(0.30, 0.055, 0.018), longueur=2.5, courbe=0.55):
    """Canapé courbe à dossier festonné (velours roux), ouverture vers -Y."""
    g = random.Random(graine)
    R = O._racine('canape')
    vel, bois = _tissu('roux%d' % int(couleur[0] * 100), couleur), M.bois('noyer', 'z')
    L = longueur

    def arc(u, prof):        # u : -1..1 le long ; prof : vers l'arrière
        a = u * courbe
        r = L / 2 / math.sin(courbe)
        return V(((r - prof) * math.sin(a), -(1 - math.cos(a)) * r + prof * math.cos(a), 0))

    def boudin(z, prof, ry, rz, mat, bosse=0.0, nb=0):
        def f(u, v):
            t = u * 2 - 1
            bout = max(0.0, 1 - abs(t) ** 14) ** .4
            k = 1 + bosse * (abs(math.sin((t + 1) * PI * nb / 2)) ** .35 - .6) if nb else 1
            a = v * TAU
            p = arc(t, prof + math.cos(a) * ry * bout * k)
            p.z = z + math.sin(a) * rz * bout * k
            return p
        _grille(R, mat, f, 72, 20, 'boudin')
    boudin(.26, 0, .36, .11, vel)
    boudin(.43, -.06, .31, .10, vel, .06, 3)

    def dos(u, v):
        t = u * 2 - 1
        feston = .13 * abs(math.sin((t + 1) * PI * 2.5 / 2 + .0)) ** .6
        haut = .52 + feston + .10 * (1 - t * t) - .30 * max(0, abs(t) - .82) / .18
        a = v * TAU
        c, s = math.cos(a), math.sin(a)
        z = .34 + haut / 2 + s * haut / 2
        prof = .27 + c * .115 * (max(0.0, 1 - abs(t) ** 16) ** .4) + .13 * (z - .34)
        if c < 0:      # piqûres
            prof += .045 * math.exp(-((math.sin(t * PI * 6.5) ** 2 + math.sin((z - .5) * PI * 5.0) ** 2) / .16))
        p = arc(t, prof)
        p.z = z
        return p
    _grille(R, vel, dos, 110, 36, 'dossier', 75)
    for s in (-1, 1):
        pts = []
        for prof, z in ((-.34, .52), (-.10, .56), (.18, .60), (.36, .64)):
            p = arc(s * .985, prof)
            p.z = z
            pts.append(p)
        O._tube(R, vel, pts, [.115, .11, .10, .06], 16, 18, 'accoudoir')
        c = arc(s * .985, -.35)
        O._sphere(R, vel, .112, (c.x, c.y, .52), 20, 10, (1, .35, 1))
        O._sphere(R, M.metal('vieilor'), .026, (c.x, c.y - .045, .52), 12, 8, (1, .6, 1))
    base = [arc(-1 + i / 20, -.365) + V((0, 0, .17)) for i in range(41)]
    O._tube(R, bois, base, .055, 60, 12, 'ceinture', aplati=1.4)
    _clous(R, [p + V((0, -.012, .045)) for p in base], .011, .036)
    for u in (-.93, -.33, .33, .93):
        for prof in (-.36, .24):
            p = arc(u, prof)
            _pied_galbe(R, bois, p.x, p.y, .19, .052, 0, -1 if prof < 0 else 1)
            O._sphere(R, M.metal('vieilor'), .030, (p.x, p.y - .06 if prof < 0 else p.y, .165), 10, 8)
    for i in range(-6, 7):
        for k, z in enumerate((.66, .76, .86)):
            t = (i + .5 * (k % 2)) / 6.5
            haut = .52 + .13 * abs(math.sin((t + 1) * PI * 1.25)) ** .6 + .10 * (1 - t * t) - .30 * max(0, abs(t) - .82) / .18
            if z > .34 + haut - .10 or abs(t) > .9:
                continue
            c = math.sqrt(max(0, 1 - ((z - .34 - haut / 2) / (haut / 2)) ** 2))
            p = arc(t, .27 - c * .115 + .13 * (z - .34) + .004)
            O._sphere(R, vel, .019, (p.x, p.y, z), 8, 6, (1, .6, 1))
    for u, c, rz in ((-.62, (0.02, 0.08, 0.07), .35), (.58, (0.42, 0.22, 0.04), -.3)):
        p = arc(u, .04)
        co = O._racine('coussin_pose')
        O._attacher(co, R)
        O._coussin(co, _tissu('coussin%d' % int(c[1] * 100), c), 0, 0, 0, .44, .42, .15, g, 14, .55,
                   M.metal('vieilor'))
        co.location = (p.x, p.y - .02, .70)
        co.rotation_euler = (PI / 2 - .25, g.uniform(-.25, .25), rz * .6)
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

    def livre(a, z, ep, h, p, c, pen):
        rr = rayon - prof + .03 + g.uniform(0, .03)
        bandes = ((0, c), (.12, c), (.125, dore), (.16, dore), (.165, c), (.74, c), (.745, dore), (.80, dore), (.805, c), (1, c))
        k = len(v)
        for u, cc in bandes:
            zz = z + u * h
            for da, r in ((-ep / 2, rr + p), (-ep / 2, rr + .012), (-ep * .28, rr), (ep * .28, rr), (ep / 2, rr + .012), (ep / 2, rr + p)):
                v.append(P(a + (da + pen * u * h) / rayon, r, zz))
                col.append(cc)
        for i in range(len(bandes) - 1):
            for j in range(6):
                x, y = k + i * 6 + j, k + i * 6 + (j + 1) % 6
                f.append((x, y, y + 6, x + 6))
        f.append(tuple(k + (len(bandes) - 1) * 6 + j for j in range(6)))
    for j in range(ny):
        z = .10 + j * hz + .002
        for a0, a1 in zip(montants, montants[1:]):
            s, fin = a0 * rayon + .055, a1 * rayon - .055
            while s < fin - .02:
                ep = g.uniform(.026, .062)
                if g.random() > remplissage:
                    s += ep * 2.5
                    continue
                h = g.uniform(.58, .86) * (hz - .05)
                pen = .22 if g.random() < .07 else g.uniform(-.015, .015)
                c = teintes[g.randrange(len(teintes))]
                livre((s + ep / 2) / rayon, z, ep - .003, h, g.uniform(.17, .22), tuple(x * g.uniform(.75, 1.25) for x in c), pen)
                s += ep + (abs(pen) * h if pen > .1 else .001)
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


def _porte_fonte(R, x, y, z, l, h, lueur=True):
    fer, laiton = _fonte(), M.metal('vieilor')
    cont = [(-l / 2, -h / 2), (l / 2, -h / 2), (l / 2, h / 2), (-l / 2, h / 2)]
    _prisme(R, fer, cont, -.018, .012, .008, (x, y, z))
    _profil(R, laiton, cont, _section(.022, .016, -.012), True, (x, y, z))
    if lueur:
        a = [(-l * .24, -h * .24)] + _ogive(l * .24, h * .02, h * .24, 8) + [(l * .24, -h * .24)]
        _prisme(R, _feu('lucarne', 1.6, (1.0, .25, .02)), a, -.021, -.014, 0.0, (x, y, z))
        _profil(R, laiton, a, _section(.012, .012, -.02), True, (x, y, z))
        for dx in (-l * .08, l * .08):
            O._tube(R, fer, [(x + dx, y - .028, z - h * .24), (x + dx, y - .028, z + h * .17)], .006, 2, 6)
    O._tube(R, laiton, [(x + l * .34, y - .04, z - h * .12), (x + l * .34, y - .04, z + h * .12)], .008, 2, 8)
    if not lueur and l > .15:
        for s_ in (-1, 1):
            pts = []
            for i in range(30):
                u = i / 29
                a = PI / 2 - s_ * u * TAU * 1.15
                rr = min(h * .30, l * .16) * (1 - .7 * u)
                pts.append((x + s_ * l * .14 + rr * math.cos(a) * s_, y - .028, z + rr * math.sin(a)))
            O._tube(R, laiton, pts, [.009, .004], 30, 6, 'volute')
        O._sphere(R, laiton, .018, (x, y - .03, z), 10, 8, (1, .7, 1.6))
    for dz in (-.12, .12):
        O._tube(R, laiton, [(x + l * .34, y - .012, z + h * dz), (x + l * .34, y - .04, z + h * dz)], .006, 2, 6)
        O._boite(R, laiton, (.07, .008, .022), (x - l * .45, y - .022, z + dz * h * 2), .003)


def fourneau(graine=115, largeur=1.6):
    """Fourneau de fonte à portes ajourées, barre de laiton, foyers et crédence."""
    g = random.Random(graine)
    R = O._racine('fourneau')
    fer, laiton, vieux = _fonte(), M.metal('laiton'), M.metal('vieilor')
    L, P, H = largeur, .70, .90
    for sx in (-1, 1):
        for sy in (-1, 1):
            _pied_galbe(R, vieux, sx * (L / 2 - .07), sy * (P / 2 - .07), .17, .048, sx * .5, sy)
    O._boite(R, fer, (L, P, H - .21), (0, 0, .16 + (H - .21) / 2), .02, 3)
    for z, e, h in ((.17, .03, .035), (H - .06, .02, .02), (H - .035, .05, .03)):
        O._boite(R, vieux if h < .03 else fer, (L + e * 2, P + e * 2, h), (0, 0, z), .010)
    _plateau(R, fer, L + .14, P + .10, H + .025, .045)
    yf = -P / 2 - .006
    _porte_fonte(R, -L * .30, yf, .56, L * .30, .28)
    _porte_fonte(R, -L * .30, yf, .30, L * .30, .17, False)
    _porte_fonte(R, .02, yf, .46, L * .24, .46)
    for j in range(3):
        _porte_fonte(R, L * .31, yf, .62 - j * .17, L * .28, .14, False)
    O._tube(R, laiton, [(-L / 2 - .04, -P / 2 - .09, H - .10), (L / 2 + .04, -P / 2 - .09, H - .10)], .016, 2, 12, 'barre')
    for x in (-L / 2 + .02, -L * .15, L * .15, L / 2 - .02):
        O._tube(R, vieux, [(x, -P / 2, H - .10), (x, -P / 2 - .09, H - .10)], .012, 2, 8)
    for s in (-1, 1):
        O._sphere(R, laiton, .028, (s * (L / 2 + .045), -P / 2 - .09, H - .10), 12, 8)
        for z in (.30, .50, .70):
            O._sphere(R, vieux, .016, (s * (L / 2 - .025), yf - .012, z), 8, 5)
    for x in (-L * .30, L * .04):
        for r in (.17, .12, .07):
            O._anneau(R, fer, r, .018, .022, (x, -.03, H + .032), seg=40)
        O._anneau(R, _feu('flamme_bleue', 6.0, (.10, .35, 1.0)), .15, .006, .012, (x, -.03, H + .028), seg=40)
    O._boite(R, fer, (L + .10, .05, .42), (0, P / 2 + .02, H + .23), .012)
    _plateau(R, fer, L + .18, .18, H + .47, .04, (0, P / 2 - .03))
    for i in range(9):
        x = -L / 2 + (i + .5) * L / 9
        _profil(R, vieux, [(x - .06, H + .10)] + _ogive(.06, H + .24, .10, 6) + [(x + .06, H + .10)] if False else
                [(x + a, z) for a, z in [(-.06, H + .10)] + _ogive(.06, H + .25, .10, 6) + [(.06, H + .10)]],
                _section(.016, .014, P / 2 - .006))
    O._tour(R, fer, [(.13, 0), (.13, .03), (.10, .04), (.10, 1.4)], 24, (L * .32, P / 2 - .16, H + .02))
    for z in (H + .5, H + 1.1):
        O._anneau(R, vieux, .105, .05, .014, (L * .32, P / 2 - .16, z), seg=32)
    for x in (-L * .3, L * .3):
        O._lampe_point(R, (x, -P / 2 - .12, .55), 2.0, (1.0, .35, .08), 'bougies', .06)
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
    """Poêle de fonte gothique, vitre rougeoyante, tuyau coudé."""
    g = random.Random(graine)
    R = O._racine('poele')
    fer, vieux = _fonte(), M.metal('vieilor')
    for sx in (-1, 1):
        for sy in (-1, 1):
            _pied_galbe(R, fer, sx * .25, sy * .18, .22, .045, sx, sy)
    _plateau(R, fer, .70, .54, .26, .05)
    O._boite(R, fer, (.58, .44, .66), (0, 0, .59), .03, 3)
    _plateau(R, fer, .68, .52, .97, .055)
    _plateau(R, vieux, .52, .38, 1.01, .03)
    yf = -.228
    a = [(-.18, .38)] + _ogive(.18, .66, .21, 14) + [(.18, .38)]
    _prisme(R, _feu('atre', 1.0, (1.0, .22, .012)), a, yf - .004, yf + .01, 0)
    _profil(R, vieux, a, _section(.045, .030, yf), True)
    for x in (-.09, 0, .09):
        _profil(R, fer, [(x, .38), (x, .80 - abs(x) * .9)], _section(.016, .016, yf - .008))
    _profil(R, fer, _ogive(.09, .66, .11, 8), _section(.014, .014, yf - .008))
    ecorce = M.uni('ecorce', (0.09, 0.04, 0.018), 0.9, 0, 1.0, 35)
    for i in range(3):
        O._tube(R, ecorce, [(-.13 + i * .03, yf - .008, .42 + i * .035), (.12 - i * .02, yf - .008, .44 + i * .03)], .022, 2, 8, 'buche')
    for s in (-1, 1):
        _balustre(R, fer, (s * .26, -.215, .27), .66, .032, 10)
        O._sphere(R, vieux, .030, (s * .29, -.20, 1.03), 10, 8, (1, 1, 1.4))
        O._boite(R, vieux, (.02, .05, .10), (s * .215, yf - .01, .58), .006)
    pts = [(0, .06, 1.0), (0, .06, 1.0 + tuyau * .6), (0, .11, 1.0 + tuyau * .72), (0, .27, 1.0 + tuyau * .75), (0, .42, 1.0 + tuyau * .75)]
    v, f = [], []
    O._tube_data(v, f, [V((0, .06, 1.0 + tuyau * .6 * i / 6)) for i in range(6)] + O._catmull(pts[1:], 20), .085, 20)
    O._maille('tuyau', v, f, fer, R, angle=60)
    for z in (1.06, 1.0 + tuyau * .3, 1.0 + tuyau * .58):
        O._anneau(R, vieux, .090, .04, .013, (0, .06, z), seg=32)
    for x in (-.08, .08):
        O._vide(R, 'flamme', (x, yf - .02, .47), .14, 'bougies')
    O._lampe_point(R, (0, yf - .10, .60), energie, (1.0, .38, .09), 'bougies', .10)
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
        O._sphere(R, mat, .030 if abs(i) < 2 else .025, o, 10, 8, (1, 1, .95))
    O._sphere(R, mat, .075, p + d * .035 + V((0, 0, .055)), 14, 10, (1, 1, .65))
    m = p + d * .045 + V((0, 0, .255))
    O._sphere(R, mat, .052, m, 14, 10, (1, 1, 1.1))
    lat = V((-d.y, d.x, 0))
    for i in range(12):
        a = TAU * i / 12
        v_ = lat * math.cos(a) + V((0, 0, math.sin(a)))
        O._tube(R, mat, [m + v_ * .04, m + v_ * .085 - d * .005, m + v_ * .10 + d * .0 + V((0, 0, -.025))], [.022, .014, .003], 7, 6, 'criniere')
    O._sphere(R, mat, .024, m + d * .052 + V((0, 0, -.012)), 8, 6)
    for s in (-1, 1):
        O._sphere(R, mat, .016, m + d * .038 + lat * s * .024 + V((0, 0, .022)), 8, 6)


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
    _grille(R, cu, coque, 96, 28, 'cuve', 60)
    for sx in (-1, 1):
        for sy in (-1, 1):
            _patte_lion(R, vieux, (sx * L * .31, sy * P * .33), sx * .55, sy)
    O._tube(R, vieux, [coque(i / 96, 7.6 / 14) for i in range(97)], .020, 120, 8, 'levre')
    _grille(R, M.verre('eau', (.70, .90, .90)), lambda u, v: (math.cos(u * TAU) * L / 2 * .90 * v, math.sin(u * TAU) * P / 2 * .90 * v, .66), 48, 3, 'eau')
    if mousse:
        ecume = M.uni('mousse', (.92, .90, .88), .35, 0, 0, 30, Subsurface_Weight=1.0, Subsurface_Scale=.05, Emission_Color=(.9, .88, .85, 1), Emission_Strength=.08)
        proto = O._sphere(R, ecume, 1.0, (0, 0, -10), 8, 5, nom='bulle')
        for i in range(900):
            bulle = proto.copy()
            O._lier(bulle)
            bulle.parent = R
            if i < 700:
                a, r = g.uniform(0, TAU), g.random() ** .5
                x, y = math.cos(a) * r * L * .44, math.sin(a) * r * P * .43
                z = .70 + (1 - r ** 3) * .24 * g.random() * max(0, .35 + noise.noise(V((x * 3.5, y * 3.5, 1.7))) * 1.8) + .04 * noise.noise(V((x * 9, y * 9, 0)))
            else:   # la mousse déborde
                x = (-.28 if i % 3 else .34) + g.gauss(0, .07 if i % 3 else .045)
                u = g.random()
                y, z = -P / 2 * (.99 + .10 * math.sin(u * PI)) - g.uniform(0, .025), .82 - u * .45
                x += g.gauss(0, .02)
            s = (.014 + .062 * g.random() ** 2.2) * (.75 if i >= 700 else 1)
            bulle.location = (x, y, z)
            bulle.scale = (s, s, s)
        bpy.data.objects.remove(proto)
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
    """Paillasse de laboratoire carrelée de faïence, meuble à tiroirs, verrerie et liquides."""
    g = random.Random(graine)
    R = O._racine('paillasse')
    b, bz = M.bois('acajou', 'x'), M.bois('acajou', 'z')
    L, P, H = longueur, .68, .92
    O._boite(R, M.bois('noyer', 'x'), (L - .06, P - .10, .10), (0, .02, .05), .012)
    O._boite(R, bz, (L - .05, P - .08, H - .19), (0, .02, .10 + (H - .19) / 2), .014)
    n = int(round(L / .55))
    w = (L - .10) / n
    for i in range(n):
        x = -L / 2 + .05 + (i + .5) * w
        _tiroir(R, x, -P / 2 + .045, H - .19, w - .06, .13)
        _tiroir(R, x, -P / 2 + .045, .40, w - .06, .46, bouton=False)
        O._bouton(R, (x + w * .28, -P / 2 + .02, .44), .018, M.metal('laiton'))
        _balustre(R, bz, (x - w / 2, -P / 2 + .03, .10), H - .22, .028, 10)
    _balustre(R, bz, (L / 2 - .05, -P / 2 + .03, .10), H - .22, .028, 10)
    _plateau(R, b, L + .02, P + .01, H - .025, .05)
    fa = _faience()
    nx, ny = int(L / .145), 4
    for i in range(nx):
        for j in range(ny):
            O._boite(R, fa, (L / nx - .006, P / ny - .006, .018), (-L / 2 + (i + .5) * L / nx, -P / 2 + (j + .5) * P / ny, H - .011 + g.uniform(-.0015, .0015)), .005)
    for i in range(nx):
        O._boite(R, fa, (L / nx - .006, .022, .075), (-L / 2 + (i + .5) * L / nx, -P / 2 - .012, H - .04), .006)
    if verrerie:
        verre = M.verre()
        laiton = M.metal('laiton')
        couleurs = [(.45, .03, .65), (.05, .65, .18), (.95, .32, .03), (.04, .42, .80), (.85, .05, .18)]
        x = -L / 2 + .16
        k = 0
        while x < L / 2 - .15:
            r = g.uniform(.085, .125)
            y = g.uniform(-.05, .18)
            forme = k % 3
            if forme == 0:      # ballon
                prof = [(r * .35, 0)] + [(r * math.sin(PI * (.12 + .76 * i / 10)), r - r * math.cos(PI * (.12 + .76 * i / 10))) for i in range(11)] + [(r * .26, r * 2.0), (r * .26, r * 3.0), (r * .34, r * 3.08)]
            elif forme == 1:    # erlenmeyer
                prof = [(r * .9, 0), (r, r * .12), (r * .28, r * 1.75), (r * .26, r * 2.5), (r * .34, r * 2.6)]
            else:
                r *= .6
                prof = [(r * .8, 0), (r, r * .3), (r, r * 3.4), (r * 1.1, r * 3.5)]
            o = O._tour(R, verre, prof, 24, (x, y, H), fond=False)
            o.visible_shadow = False
            c = couleurs[k % 5]
            liq = [(a * .93, min(z, r * 1.25 if forme < 2 else r * 2.2) + .004) for a, z in prof if z <= (r * 1.35 if forme < 2 else r * 3.4)]
            lq = O._tour(R, M.emissif('liquide%d' % (k % 5), c, .8, base=c, rugo=.08), liq, 24, (x, y, H))
            lq.visible_shadow = False
            if forme == 0:
                O._anneau(R, laiton, r * .75, .008, .012, (x, y, H + r * .3), seg=24)
            O._tour(R, M.uni('liege', (.35, .18, .06), .9, 0, 1.0, 120), [(.001, 0), (prof[-1][0] * .8, .0), (prof[-1][0] * .9, .03), (.001, .032)], 12, (x, y, H + prof[-1][1] - .008))
            x += r + g.uniform(.11, .17)
            k += 1
        pts = []
        for i in range(140):
            u = i / 139
            a = u * TAU * 7
            pts.append(V((L * .18 + .05 * math.cos(a), .22 + .05 * math.sin(a), H + .08 + .30 * u)))
        O._tube(R, verre, pts, .009, 160, 6, 'serpentin')
        O._tube(R, laiton, [(L * .18, .22, H), (L * .18, .22, H + .45)], .008, 2, 8)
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
