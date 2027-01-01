"""Le mobilier du manoir, seconde série (les grandes pièces à silhouette). Mêmes conventions que mobilier.py :
chaque fonction `nom(**k)` rend un VIDE parent, à l'origine, face vers -Y, en mètres, posé au sol ; `graine` change les
irrégularités ; flammes : vides « flamme* ». Voir NOMS en bas de fichier.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import objets as O
import objets_matieres as M
import mobilier as MB

TAU, PI = math.tau, math.pi
V = Vector


# ---------------------------------------------------------------- matières

def _patine(nom, teintes, ech=3.0, etire=(1, 1, 1), rugo=.4, metal=0.0, vernis=.3, grain=.3):
    """Matière usée : `teintes` = [(position, couleur)] le long d'un bruit ; crasse dans les creux (occlusion)."""
    nom = 'o_patine_' + nom
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m, nt, b = M._nouvelle(nom)
    vec = M._coord(nt, etire)
    col = M._rampe(nt, M._bruit(nt, vec, ech, 7, .68, .8), teintes)
    ao = M._n(nt, 'ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value = .05
    ao.samples = 4
    cr = M._rampe(nt, ao.outputs['AO'], ((.3, (.35, .3, .27)), (.9, (1.05, 1.03, 1.0))))
    mu = M._n(nt, 'ShaderNodeVectorMath', operation='MULTIPLY')
    nt.links.new(col, mu.inputs[0])
    nt.links.new(cr, mu.inputs[1])
    nt.links.new(mu.outputs[0], b.inputs['Base Color'])
    M._set(b, Roughness=rugo, Metallic=metal, Coat_Weight=vernis, Coat_Roughness=.2)
    if grain:
        M._relief(nt, b, M._bruit(nt, vec, ech * 12, 4), grain, .004)
    return m


def _bois_vieux():
    return _patine('acajou_use', ((.36, (.030, .006, .003)), (.50, (.135, .030, .010)), (.62, (.22, .058, .018)), (.70, (.40, .20, .065))),
                   2.6, (2.2, 2.2, .5))


def _bois_blond():
    return _patine('chene_use', ((.34, (.055, .020, .007)), (.50, (.19, .078, .022)), (.66, (.36, .17, .052))), 2.4, (.5, 4, 4), .45)


def _or_use():
    return _patine('or_use', ((.34, (.10, .048, .012)), (.52, (.52, .31, .075)), (.72, (.85, .58, .17))), 7.0, rugo=.33, metal=.9, vernis=0)


def _vertdegris():
    return _patine('vertdegris', ((.36, (.17, .075, .025)), (.45, (.055, .14, .11)), (.56, (.12, .30, .23)), (.72, (.28, .47, .36))),
                   5.0, rugo=.55, metal=.45, vernis=0, grain=.5)


def _bleu_ecaille():
    return _patine('bleu_ecaille', ((.33, (.28, .15, .055)), (.375, (.40, .28, .14)), (.40, (.008, .070, .085)), (.55, (.016, .125, .140)), (.72, (.045, .21, .21))),
                   4.5, (1.4, 1.4, .6), .45)


def _pierre_moussue():
    return _patine('pierre_mousse', ((.30, (.035, .075, .012)), (.40, (.10, .13, .04)), (.44, (.24, .19, .14)), (.58, (.40, .33, .25)), (.75, (.55, .46, .36))),
                   3.2, rugo=.8, vernis=0, grain=.8)


def _peint():
    return M.peint('decor2', .55, .25, 60, .08)


# ---------------------------------------------------------------- petites formes

def _t(R, mat, pts, r, n=16, c=8, nom='tige', aplati=1.0):
    return O._tube(R, mat, [V(p) for p in pts], r, n, c, nom, aplati)


def _lot(R, mat, tubes, c=6, nom='lot', angle=70):
    """Beaucoup de tubes dans un seul maillage : tubes = [(points, rayon, n)]."""
    v, f = [], []
    for pts, r, n in tubes:
        pts = [V(p) for p in pts]
        O._tube_data(v, f, O._catmull(pts, n) if n > 2 else pts, r, c)
    return O._maille(nom, v, f, mat, R, angle=angle)


def _dalle(R, mat, contour, z0, z1, chanfrein=.008, nom='dalle'):
    """Plateau horizontal de contour [(x, y)] entre z0 et z1."""
    return MB._prisme(R, mat, [(x, -y) for x, y in contour], z0, z1, chanfrein, rot=(PI / 2, 0, 0), nom=nom)


def _disque(R, mat, r, z0, z1, x=0.0, y=0.0, seg=32, nom='disque'):
    c = min(.012, (z1 - z0) * .3)
    return O._tour(R, mat, [(.001, z0), (r - c, z0), (r, z0 + c), (r, z1 - c), (r - c, z1), (.001, z1)], seg, (x, y, 0), nom=nom)


def _feuille(v, f, base, dirv, haut, long, larg, creux=.25, lobes=False):
    """Feuille à nervure bombée, du point `base` vers `dirv`, face tournée vers `haut`."""
    b, d = V(base), V(dirv).normalized()
    n = V(haut)
    n = (n - d * n.dot(d)).normalized()
    lat = d.cross(n)
    prof = ((0, .12), (.16, .95), (.30, .60), (.46, 1.0), (.62, .52), (.78, .56), (1.0, .02)) if lobes else \
           ((0, .15), (.18, .72), (.38, 1.0), (.58, .86), (.78, .55), (1.0, .02))
    k = len(v)
    for u, w in prof:
        c = b + d * long * u + n * long * creux * math.sin(u * PI) * .6 - n * long * creux * u * u * .5
        v += [c - lat * w * larg / 2, c + n * larg * .10 * (1 - u), c + lat * w * larg / 2]
    for i in range(len(prof) - 1):
        a = k + i * 3
        f += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]


def _feuillage(R, mat, liste, nom='feuilles'):
    v, f = [], []
    for args in liste:
        _feuille(v, f, *args)
    return O._maille(nom, v, f, mat, R, angle=75, recalc=False)


def _etoile(R, mat, c, r, ep=.012, branches=5, nom='etoile'):
    """Étoile bombée, face vers -Y."""
    x, y, z = c
    n = branches * 2
    v = []
    for i in range(n):
        a = TAU * i / n + PI / 2
        q = r if i % 2 == 0 else r * .42
        v.append((x + math.cos(a) * q, y, z + math.sin(a) * q))
    v += [(x, y - ep, z), (x, y + ep * .3, z)]
    f = []
    for i in range(n):
        f += [(i, (i + 1) % n, n), ((i + 1) % n, i, n + 1)]
    return O._maille(nom, v, f, mat, R, lisse=False)


def _perles(R, mat, pts, r, pas=None):
    """Rang de perles le long d'une courbe (maillage unique)."""
    pr = O._catmull([V(p) for p in pts], 60)
    pas = pas or r * 2.05
    bm = bmesh.new()
    d = 0.0
    for a, b in zip(pr, pr[1:]):
        L = (b - a).length
        while d < L:
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r, matrix=Matrix.Translation(a.lerp(b, d / L)))
            d += pas
        d -= L
    return _bm_objet(R, mat, bm, 'perles')


def _bm_objet(R, mat, bm, nom, angle=80):
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(angle))
    me.materials.append(mat)
    O._teinte(me)
    return O._attacher(O._lier(bpy.data.objects.new(nom, me)), R)


def _cailloux(R, mat, liste, sub=1, lisse=True, nom='grains'):
    """Petites boules en un maillage : liste = [(x, y, z, rayon)]."""
    bm = bmesh.new()
    for x, y, z, r in liste:
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r, matrix=Matrix.Translation((x, y, z)))
    o = _bm_objet(R, mat, bm, nom, 80 if lisse else 10)
    return o


def _gland(R, mat, x, y, z, h=.08):
    _t(R, mat, [(x, y, z), (x, y, z - h * .25)], .003, 2, 5, 'cordon')
    O._tour(R, mat, [(.001, -h * .22), (h * .13, -h * .30), (h * .10, -h * .40), (h * .14, -h * .44), (h * .22, -h), (h * .12, -h * .98), (.001, -h * .9)], 10, (x, y, z),
            module=lambda t, i: 1 + (.16 * math.sin(t * 5) if i > 3 else 0), nom='gland')


def _sans_ombre(o):
    o.visible_shadow = False
    return o


def _flacon(R, x, y, z, r, h, teinte, facettes=10, bouchon=True):
    """Flacon de verre teint (lumineux juste ce qu'il faut) à bouchon taillé."""
    m = M.emissif('flacon%d%d%d' % tuple(int(c * 99) for c in teinte), teinte, .20, base=tuple(c * .7 for c in teinte), rugo=.04)
    o = O._tour(R, m, [(r * .7, 0), (r, h * .16), (r * .96, h * .45), (r * .55, h * .66), (r * .22, h * .74), (r * .22, h * .86)], facettes, (x, y, z),
                module=lambda t, i: 1 + .07 * (int(t / TAU * facettes + .5) % 2), nom='flacon', angle=25)
    O._tour(R, _or_use(), [(r * .30, 0), (r * .34, h * .03), (r * .24, h * .05)], 12, (x, y, z + h * .84))
    if bouchon:
        O._tour(R, M.emissif('cristal_bouchon', (.75, .80, .90), .35, base=(.7, .75, .85), rugo=.02), [(r * .12, 0), (r * .42, h * .10), (r * .30, h * .17), (.001, h * .20)], 8, (x, y, z + h * .89), angle=20)
    return o


def _pied_volute(R, mat, x, y, h, dx, dy, r=.04, dore=None):
    """Pied galbé terminé en volute."""
    d = V((dx, dy, 0)).normalized()
    p = V((x, y, 0))
    up = V((0, 0, 1))
    _t(R, mat, [p + up * h - d * r * .5, p + d * r * 1.9 + up * h * .80, p + d * r * .4 + up * h * .46, p - d * r * .2 + up * h * .20,
                p + d * r * 1.2 + up * r * 1.25], [r * 1.05, r * 1.35, r * .75, r * .52, r * .60], 20, 10, 'pied')
    pts = []
    c = p + d * r * 2.05 + up * r * 1.15
    for i in range(18):
        u = i / 17
        a = PI * .95 - u * TAU * 1.15
        rr = r * 1.0 * (1 - .65 * u)
        pts.append(c + d * math.cos(a) * rr + up * math.sin(a) * rr)
    _t(R, mat, pts, [r * .55, r * .4, r * .2], 20, 8, 'volute')
    if dore:
        _feuillage(R, dore, [(p + d * r * 2.5 + up * h * .84, (d.x * .15, d.y * .15, -1), d, h * .30, r * 2.4, .25, True)], 'acanthe')


# ---------------------------------------------------------------- 1. le cabinet de curiosités

def cabinet_curiosites(graine=201, energie=3.0):
    """Cabinet vitré ventru (l 1,5, h 2,5) : fronton de rinceaux, coquillages, cristaux, papillons, clés ; pieds à griffes."""
    g = random.Random(graine)
    R = O._racine('cabinet_curiosites')
    bois, ord_ = _bois_vieux(), _or_use()
    laiton = M.metal('laiton')
    velours = MB._tissu('fond_cabinet', (.075, .012, .018))
    XT = [(.22, .58), (.30, .68), (.48, .74), (.68, .69), (.84, .66), (.92, .61), (1.15, .69), (1.35, .71), (1.62, .63), (1.90, .55), (2.16, .58)]
    DT = [(.22, .30), (.30, .38), (.48, .43), (.68, .39), (.84, .37), (.92, .32), (1.15, .38), (1.35, .39), (1.62, .34), (1.90, .29), (2.16, .31)]

    def X(z):
        return O._interp(XT, z)

    def D(z):
        return O._interp(DT, z)
    for s in (-1, 1):       # flancs galbés
        def flanc(u, v, s=s):
            z = .22 + 1.94 * v
            return V((s * X(z), -D(z) * (1 - u), z))
        MB._grille(R, bois, flanc, 3, 40, 'flanc', 60)
        for y_ in (1.0, 0.0):
            _t(R, bois, [(s * X(z), -D(z) * y_, z) for z in [.22 + 1.94 * i / 24 for i in range(25)]], .026, 40, 8, 'arete')
        # rameau doré sur la joue
        pts = [(s * (X(z) + .012), -D(z) * (.50 + .22 * math.sin(z * 6)), z) for z in [.95 + 1.1 * i / 12 for i in range(13)]]
        _t(R, ord_, pts, [.006, .016, .010, .003], 40, 6, 'rameau')
        _feuillage(R, ord_, [(V(pts[i]), (s * .1, (-1) ** i * .8, .7), (s, 0, 0), .15 - i * .005, .085, .15, True) for i in range(1, 12)])
    MB._grille(R, velours, lambda u, v: V(((u * 2 - 1) * X(.86 + 1.3 * v), -.012, .86 + 1.3 * v)), 4, 20, 'fond', 60)

    # ---- la commode du bas : façade en serpentine, tiroirs, tablier
    def face(x, z, sortie=0.0):
        return V((x, -D(z) - .022 * math.cos(x / X(z) * PI * 2.4) - sortie, z))
    MB._grille(R, bois, lambda u, v: face((u * 2 - 1) * X(.30 + .55 * v), .30 + .55 * v), 48, 14, 'facade', 70)
    for j, (z0, z1) in enumerate(((.335, .545), (.575, .775))):
        for a, b_ in ((-.94, -.40), (-.36, .36), (.40, .94)):
            def tiroir(u, v, a=a, b_=b_, z0=z0, z1=z1):
                z = z0 + (z1 - z0) * v
                bord = min(u, 1 - u, v, 1 - v)
                return face((a + (b_ - a) * u) * X(z) * .97, z, .030 if bord > 0 else .004)
            MB._grille(R, bois, tiroir, 12, 8, 'tiroir', 40)
            tour = [tiroir(i / 10, 0) + V((0, -.028, .012)) for i in range(11)] + [tiroir(1, i / 4) + V((-.012, -.028, 0)) for i in range(1, 4)] + \
                   [tiroir(1 - i / 10, 1) + V((0, -.028, -.012)) for i in range(11)] + [tiroir(0, 1 - i / 4) + V((.012, -.028, 0)) for i in range(1, 5)]
            _lot(R, ord_, [(tour + tour[:1], .0065, 2)], 5, 'filet')
            p = tiroir(.5, .5)
            O._tour(R, laiton, [(.030, 0), (.032, .006), (.012, .014), (.012, .022), (.030, .034), (.026, .047), (.001, .052)], 16, (p.x, p.y - .002, p.z), rot=(PI / 2, 0, 0), nom='bouton')
    for z, r in ((.305, .026), (.805, .022), (.865, .034)):
        _t(R, bois, [face(x * X(z), z, .004) for x in [-1.02 + 2.04 * i / 24 for i in range(25)]], r, 50, 10, 'cordon')
    _dalle(R, bois, [(-X(.84) - .03, 0)] + [(x * X(.84) * 1.04, face(x * X(.84), .84).y - .02) for x in [-1 + i / 12 for i in range(25)]] + [(X(.84) + .03, 0)], .825, .862)
    tablier = [(-.62, .30)] + [(x, .235 - .055 * abs(math.sin(x * PI / .62)) - .065 * math.exp(-(x / .13) ** 2)) for x in [-.58 + 1.16 * i / 48 for i in range(49)]] + [(.62, .30)]
    MB._prisme(R, bois, tablier, -D(.28) - .01, -D(.28) + .04, .012, nom='tablier')
    _t(R, ord_, [(x, -D(.28) - .022, z + .008) for x, z in tablier[1:-1:2]], .008, 60, 6, 'filet')
    _feuillage(R, ord_, [(V((0, -D(.28) - .03, .19)), (a, 0, b_), (0, -1, 0), .13, .07, .2, True) for a, b_ in ((0, 1), (1, .5), (-1, .5), (.5, -.35), (-.5, -.35))] +
               [(V((s * .56, -D(.28) - .02, .25)), (s * a, 0, b_), (0, -1, 0), .12, .065, .2, True) for s in (-1, 1) for a, b_ in ((.2, 1), (-1, .2), (.4, -.6))])
    for sx in (-1, 1):
        for sy in (0, 1):
            x, y = sx * .56, -.30 if sy == 0 else -.05
            _t(R, bois, [(sx * .54, y * .9, .30), (x + sx * .07, y - (.04 if not sy else 0), .19), (x + sx * .02, y - (.01 if not sy else 0), .10), (x + sx * .06, y - (.05 if not sy else 0), .05)], [.085, .065, .042, .048], 18, 10, 'jambe')
            p = V((x + sx * .065, y - (.055 if not sy else 0), .040))
            O._sphere(R, ord_, .052, p, 14, 8, (1.05, 1.05, .8))
            for i in range(-2, 2):
                a = -PI / 2 + sx * .55 + (i + .5) * .42
                q = V((math.cos(a), math.sin(a), 0))
                _t(R, ord_, [p + q * .03 + V((0, 0, .005)), p + q * .072 + V((0, 0, -.006)), p + q * .092 + V((0, 0, -.032))], [.022, .019, .004], 8, 7, 'griffe')

    # ---- le haut : intérieur et collection
    for z in (1.17, 1.48, 1.79):
        _dalle(R, bois, [(-X(z) + .03, -.015), (-X(z) + .03, -D(z) + .075), (X(z) - .03, -D(z) + .075), (X(z) - .03, -.015)], z - .016, z, .004, 'tablette')
    _t(R, bois, [(0, -D(z) + .09, z) for z in (.86, 1.5, 2.12)], .016, 2, 6, 'refend')
    nacre = M.uni('nacre_rose', (.80, .45, .30), .22, 0, .3, 30, Coat_Weight=.8, Emission_Color=(.8, .4, .25, 1), Emission_Strength=.04)
    ivoire = M.uni('ivoire', (.75, .62, .40), .35, 0, .6, 40)
    # coquille Saint-Jacques et conques (en haut à gauche)
    def pecten(u, v):
        a = PI * (.10 + .80 * u)
        cot = 1 + .045 * abs(math.sin(u * PI * 11))
        r = .15 * v * cot * (.86 + .14 * math.sin(u * PI))
        return V((-.40 + math.cos(PI - a) * r * 1.05, -.16 - .035 * math.sin(v * PI * .8) - .012 * abs(math.sin(u * PI * 11)) * v, 1.81 + math.sin(a) * r))
    MB._grille(R, nacre, pecten, 66, 10, 'coquille', 50)
    for x0, mat, k in ((-.20, ivoire, 1.0), (-.05, nacre, .62)):
        pts, rr = [], []
        for i in range(70):
            u = i / 69
            a = u * TAU * 2.6
            q = .062 * k * (1 - u) ** 1.0
            pts.append(V((x0 - .09 * k * u + .0, -.17 + math.cos(a) * q * .6, 1.815 + .052 * k + math.sin(a) * q)))
            rr.append(.048 * k * (1 - u) + .005)
        v, f = [], []
        O._tube_data(v, f, pts, rr, 10)
        O._maille('conque', v, f, mat, R, angle=45)
        for i in range(2, 30, 5):
            d = (pts[i] - V((x0 - .03, -.17, 1.815 + .05 * k))).normalized()
            _t(R, mat, [pts[i] + d * rr[i] * .7, pts[i] + d * (rr[i] + .035 * k)], [.012 * k, .002], 2, 6, 'pointe')
    # cristaux lumineux sur leur gangue
    for x0, coul, n_ in ((-.44, (.05, .75, .85), 9), (-.19, (.10, .85, .60), 6)):
        lum = M.emissif('cristal%d' % n_, coul, 1.1, base=tuple(c * .6 for c in coul), rugo=.06)
        _cailloux(R, _patine('gangue', ((.4, (.02, .025, .02)), (.65, (.11, .09, .06))), 20, rugo=.8, vernis=0),
                  [(x0 + g.uniform(-.09, .09), -.17 + g.uniform(-.05, .05), 1.50 + g.uniform(0, .02), g.uniform(.022, .042)) for _ in range(12)], 1, False)
        for i in range(n_):
            h = g.uniform(.06, .13) if i else .19
            r = h * .13 + .006
            O._tour(R, lum, [(r * .75, 0), (r, h * .78), (.001, h)], 6, (x0 + (g.uniform(-.08, .08) if i else 0), -.17 + g.uniform(-.04, .04), 1.505),
                    rot=(g.uniform(-.25, .3), g.uniform(-.55, .55) if i else .1, g.uniform(0, 1)), nom='cristal', angle=20)
    # bocaux
    verre = M.verre()
    liege = M.uni('liege', (.35, .18, .06), .9, 0, 1.0, 120)

    def bocal(x, z, r, h, contenu):
        y = -.17
        _sans_ombre(O._tour(R, verre, [(r * .9, 0), (r, .012), (r, h * .75), (r * .7, h * .86), (r * .7, h * .93)], 18, (x, y, z), fond=False))
        O._tour(R, liege, [(.001, 0), (r * .68, 0), (r * .76, .028), (.001, .03)], 14, (x, y, z + h * .91))
        for zz in (.012, h * .75):
            O._anneau(R, verre, r, .004, .004, (x, y, z + zz), seg=20)
        _t(R, M.emissif('reflet', (.75, .85, 1.0), .6), [(x - r * .72, y - r * .72, z + h * .15), (x - r * .74, y - r * .74, z + h * .68)], .0022, 2, 4, 'reflet')
        if contenu == 'perles':
            _cailloux(R, M.uni('perle', (.85, .76, .62), .12, 0, Coat_Weight=1.0), [(x + g.uniform(-.6, .6) * r, y + g.uniform(-.6, .6) * r, z + .02 + g.random() * h * .38, .016) for _ in range(36)])
        elif contenu == 'petales':
            _cailloux(R, M.uni('petales', (.42, .025, .030), .7, 0, .4, 40), [(x + g.uniform(-.6, .6) * r, y + g.uniform(-.6, .6) * r, z + .02 + g.random() * h * .45, .018) for _ in range(34)], 1, False)
        elif contenu == 'or':
            _cailloux(R, M.emissif('poudre_or', (1.0, .55, .10), .5, base=(.6, .34, .06)), [(x + g.uniform(-.65, .65) * r, y + g.uniform(-.65, .65) * r, z + .015 + g.random() * h * .3, .009) for _ in range(70)], 1, False)
        elif contenu == 'corail':
            co = M.uni('corail_blanc', (.80, .66, .52), .6)
            for i in range(7):
                a = g.uniform(-.9, .9)
                q = V((x + a * r * .6, y + g.uniform(-.4, .4) * r, z + h * g.uniform(.4, .68)))
                _t(R, co, [(x, y, z + .01), (x + a * r * .2, y, z + h * .3), q], [.010, .006, .004], 8, 5, 'corail')
                _t(R, co, [(x + a * r * .2, y, z + h * .3), q + V((g.uniform(-.03, .03), 0, -.01))], [.005, .003], 2, 5, 'corail')
    bocal(-.52, 1.17, .070, .23, 'corail')
    bocal(-.35, 1.17, .063, .26, 'or')
    bocal(-.20, 1.17, .056, .18, 'petales')
    bocal(-.08, 1.17, .048, .24, 'perles')
    bocal(.17, .86, .085, .25, 'perles')
    bocal(.36, .86, .080, .22, 'petales')
    bocal(.52, .86, .065, .23, 'or')
    # ammonite et géodes (en bas à gauche)
    am = _patine('ammonite2', ((.35, (.20, .09, .04)), (.52, (.70, .48, .26)), (.70, (.85, .74, .55))), 14, rugo=.25, vernis=.5)
    pts, rr = [], []
    for i in range(110):
        u = i / 109
        a = u * TAU * 2.7
        q = .012 * math.exp(a * .125)
        pts.append(V((-.42 + math.cos(a) * q, -.18, .995 + math.sin(a) * q)))
        rr.append((.006 + q * .40) * (1 + .11 * (i % 3 == 0)))
    v, f = [], []
    O._tube_data(v, f, pts, rr, 10, True, .65)
    O._maille('ammonite', v, f, am, R, angle=35)
    for x0, coul in ((-.22, (.45, .10, .70)), (-.09, (.08, .55, .40))):
        lum = M.emissif('geode%d' % int(coul[0] * 100), coul, .6, base=coul, rugo=.08)
        for i in range(9):
            h = g.uniform(.04, .09)
            O._tour(R, lum, [(h * .22, 0), (h * .28, h * .6), (.001, h)], 5, (x0 + g.uniform(-.05, .05), -.18 + g.uniform(-.04, .04), .862), rot=(g.uniform(-.5, .5), g.uniform(-.7, .7), 0), angle=20)
    # papillons sous cloche
    def papillon(x, z, e, c):
        bo = M.emissif('aile%d%d' % (int(c[0] * 9), int(c[2] * 9)), c, .35, base=c, rugo=.4)
        noir = M.uni('aile_bord', (.012, .008, .006), .5)
        y = -.17
        for s in (-1, 1):
            for forme in (((.0, .01), (.055, .085), (.10, .095), (.105, .05), (.075, .012), (.01, -.005)),
                          ((.01, -.005), (.075, -.012), (.082, -.048), (.05, -.068), (.02, -.055), (.0, -.02))):
                pts_ = [(x + s * a_ * e, y - a_ * e * .3, z + b_ * e) for a_, b_ in forme]
                v = pts_ + [(sum(p[0] for p in pts_) / 6, y - .03 * e, sum(p[2] for p in pts_) / 6)]
                O._maille('aile', v, [(i, (i + 1) % 6, 6) for i in range(6)], bo, R, lisse=False)
                _lot(R, noir, [(pts_ + pts_[:1], .0045 * e, 2)] + [([v[6], pts_[i]], .0016 * e, 2) for i in (1, 2, 3)], 4, 'nervure')
        _t(R, noir, [(x, y - .005, z - .05 * e), (x, y - .005, z + .03 * e)], .008 * e, 2, 6, 'corps')
        for s in (-1, 1):
            _t(R, noir, [(x, y, z + .03 * e), (x + s * .03 * e, y, z + .085 * e)], .0018, 2, 4, 'antenne')

    def cloche(x, z, r, h, c, e):
        O._tour(R, ord_, [(.001, 0), (r * 1.12, 0), (r * 1.16, .014), (r, .028), (.001, .030)], 22, (x, -.17, z))
        _sans_ombre(O._tour(R, verre, [(r, .03), (r, h * .68), (r * .82, h * .88), (r * .45, h * .98), (.012, h)], 22, (x, -.17, z), fond=False))
        O._anneau(R, verre, r, .004, .004, (x, -.17, z + .032), seg=22)
        O._sphere(R, verre, .018, (x, -.17, z + h + .012), 10, 6)
        _t(R, M.emissif('reflet', (.75, .85, 1.0), .6), [(x - r * .72, -.17 - r * .72, z + .06), (x - r * .74, -.17 - r * .74, z + h * .65), (x - r * .45, -.17 - r * .6, z + h * .9)], .0022, 8, 4, 'reflet')
        _t(R, liege, [(x, -.17, z + .02), (x, -.17, z + h * .38)], .004, 2, 5, 'epingle')
        papillon(x, z + h * .46, e, c)
    cloche(.21, 1.17, .105, .27, (.95, .68, .05), 1.0)
    cloche(.44, 1.17, .065, .19, (.80, .05, .12), .62)
    cloche(.20, 1.48, .105, .265, (.95, .25, .01), 1.0)
    cloche(.43, 1.48, .065, .20, (.03, .30, .90), .62)
    # clés pendues
    _t(R, laiton, [(.07, -.17, 2.09), (.47, -.17, 2.09)], .007, 2, 6, 'tringle')
    for i, x in enumerate((.12, .21, .31, .41)):
        z = 2.05 - .02 * (i % 2)
        L = g.uniform(.13, .17)
        _t(R, laiton, [(x, -.17, 2.09), (x, -.17, z)], .0022, 2, 4, 'fil')
        _lot(R, laiton, [([(x + .018 * math.cos(a), -.17, z - .022 + .022 * math.sin(a)) for a in [TAU * k / 10 for k in range(11)]], .0055, 2),
                         ([(x, -.17, z - .04), (x, -.17, z - L)], .0065, 2), ([(x, -.17, z - L + .01), (x + .025, -.17, z - L + .01)], .0055, 2),
                         ([(x, -.17, z - L + .035), (x + .018, -.17, z - L + .035)], .0055, 2)] +
             [([(x + .022 * math.cos(a), -.17, z - .022 + .022 * math.sin(a)), (x + .030 * math.cos(a), -.17, z - .022 + .030 * math.sin(a))], .006, 2) for a in (0, PI / 2, PI)], 5, 'cle')
    for x, z, coul in ((-.36, 2.08, (1.0, .55, .18)), (.34, 1.44, (1.0, .65, .30)), (-.30, 1.43, (1.0, .6, .25)), (.30, 2.08, (1.0, .6, .3)), (-.25, 1.10, (1.0, .6, .3))):
        O._lampe_point(R, (x, -D(z) + .12, z), energie * .85, coul, 'bougies', .05)

    # ---- les portes : cadres galbés, petits carreaux, vitre, paumelles
    def yp(z):
        return -D(z) + .035

    def haut(x):       # cintre des portes
        a = abs(x) / .6
        return 2.17 - .15 * max(0.0, a - .35) ** 1.5 - .035 * math.cos(a * PI)
    zs = [.89 + 1.15 * i / 20 for i in range(21)]
    for s in (-1, 1):
        cadre = [(s * .022, yp(z), z) for z in (.89, 1.2, 1.5, 1.8, haut(0) - .02)]
        bord = [(s * (X(z) - .045), yp(z), z) for z in zs if z < haut(s * (X(z) - .045))]
        _lot(R, bois, [(cadre, .028, 24), (bord, .034, 30), ([(s * x, yp(haut(x)) - .002, haut(x)) for x in [.02 + (X(2.02) - .07) * i / 12 for i in range(13)]], .030, 24),
                       ([(s * x, yp(.90), .90) for x in [.02 + (X(.9) - .07) * i / 8 for i in range(9)]], .030, 10)], 8, 'porte')
        pet = [([(s * .5 * (X(z) - .03), yp(z) - .004, z) for z in [.89 + (haut(.3) - .89) * i / 10 for i in range(11)]], .0095, 20)]
        for z in (1.17, 1.48, 1.79):
            pet.append(([(s * x, yp(z) - .004, z) for x in [.02 + (X(z) - .07) * i / 6 for i in range(7)]], .0095, 8))
        _lot(R, bois, pet, 5, 'petits_bois')
        _lot(R, ord_, [([(s * (X(z) - .078), yp(z) - .030, z) for z in zs if z < haut(s * (X(z) - .08)) - .02], .0045, 30),
                       ([(s * .052, yp(z) - .030, z) for z in (.93, 1.5, 2.08)], .0045, 2)], 5, 'filet')
        for z in (1.02, 1.55, 1.90):
            _t(R, laiton, [(s * (X(z) - .012), yp(z) - .03, z - .055), (s * (X(z) - .012), yp(z) - .03, z + .055)], .012, 2, 8, 'paumelle')
        MB._prisme(R, laiton, [(-.012, -.09), (.012, -.09), (.018, -.03), (.010, .03), (.018, .09), (0, .11), (-.018, .09), (-.010, .03), (-.018, -.03)],
                   -.006, .006, .004, (s * .045, yp(1.40) - .034, 1.40))
        O._sphere(R, laiton, .022, (s * .045, yp(1.40) - .06, 1.40), 12, 8)
    vitre = M.verre('vitre_cab', (.97, .99, .99))
    _sans_ombre(MB._grille(R, vitre, lambda u, v: V(((u * 2 - 1) * (X(.9 + 1.13 * v) - .05), yp(.9 + 1.13 * v) + .012, .9 + 1.13 * v)), 6, 16, 'vitre', 60))
    # ---- le fronton : corniche chantournée et rinceaux
    corn = [(x, 2.17 + .10 * math.exp(-(x / .30) ** 2) - .02 * abs(x)) for x in [-.64 + 1.28 * i / 32 for i in range(33)]]
    for dz, dy, r in ((0, 0, .036), (.045, -.02, .022)):
        _t(R, bois, [(x * (1 + dy * -2), -D(2.16) + dy, z + dz) for x, z in corn], r, 48, 10, 'corniche')
    MB._prisme(R, bois, [(-.60, 2.10)] + corn[2:-2] + [(.60, 2.10)], -D(2.1) + .03, -D(2.1) + .08, .008, nom='imposte')
    _dalle(R, bois, [(-.62, 0), (-.62, -D(2.16)), (.62, -D(2.16)), (.62, 0)], 2.16, 2.19, .006)
    y = -D(2.16) - .005
    for s, k in ((-1, .86), (1, 1.06)):
        tiges = []
        for cx, cz, r, a0, tours, sens in ((.16, 2.40, .11, -PI * .9, 1.3, -1), (.40, 2.34, .085, -PI * .4, 1.35, 1), (.58, 2.27, .055, PI * .9, 1.2, -1)):
            pts = []
            for i in range(22):
                u = i / 21
                a = a0 + sens * u * tours * TAU
                rr_ = r * k * (1 - .72 * u)
                pts.append((s * (cx + rr_ * math.cos(a)), y - .012 * u, 2.18 + (cz - 2.18) * k + rr_ * math.sin(a)))
            tiges.append((pts, [.026, .020, .006], 30))
        tiges.append(([(s * .02, y, 2.28), (s * .16, y, 2.29 * 1.0), (s * .30, y, 2.40 * (.98 + .02 * k)), (s * .42, y, 2.43), (s * .62, y, 2.22)], [.028, .024, .010], 24))
        _lot(R, bois, tiges, 8, 'rinceaux')
        _lot(R, ord_, [([(p[0], p[1] - .022, p[2]) for p in pts], .0055, 30) for pts, _, _ in tiges], 5, 'filet')
        _feuillage(R, ord_, [(V((s * x, y - .03, z)), (s * a, 0, b_), (0, -1, 0), L_ * k, L_ * .55, .25, True) for x, z, a, b_, L_ in
                             ((.07, 2.30, -.15, 1, .17), (.28, 2.38, .3, 1, .16), (.47, 2.37, .8, .6, .15), (.64, 2.23, 1, -.2, .13), (.20, 2.28, .9, .35, .10), (.52, 2.25, -.3, -1, .09))])
    _feuillage(R, ord_, [(V((0, y - .04, 2.30)), (a, 0, b_), (0, -1, 0), L_, L_ * .5, .3, True) for a, b_, L_ in ((0, 1, .24), (.7, .6, .17), (-.7, .6, .17), (.9, -.2, .10), (-.9, -.2, .10))])
    O._sphere(R, ord_, .038, (0, y - .055, 2.30), 14, 8)
    O._guingois(R, g, .55, 2.5)
    return R


# ---------------------------------------------------------------- 2. la coiffeuse

def coiffeuse(graine=202, tabouret=True):
    """Coiffeuse au grand miroir ovale penché, cadre de rinceaux et d'étoiles, flacons, perles, tiroir ouvert, tabouret à glands."""
    g = random.Random(graine)
    R = O._racine('coiffeuse')
    bois, ord_ = _bois_vieux(), _or_use()
    laiton = M.metal('laiton')
    L, H = 1.40, .80

    def bord_av(x):
        return -.30 - .055 * math.cos(x / .70 * PI * 2.2) - .015
    xs = [-L / 2 + L * i / 48 for i in range(49)]
    plan = [(-L / 2, .24)] + [(x, bord_av(x)) for x in xs] + [(L / 2, .24)]
    _dalle(R, bois, plan, H - .045, H, .014, 'plateau')
    _t(R, bois, [(x, y - .004, H - .024) for x, y in plan], .022, 100, 8, 'jonc')
    _lot(R, ord_, [([(x, y - .022, H - .012) for x, y in plan], .0045, 90)], 5, 'filet')

    def tiroir(x0, x1, z0, z1, sorti=0.0, cintre=0.0):
        xm = [x0 + (x1 - x0) * i / 12 for i in range(13)]

        def face(x, sort=0.0):
            return bord_av(x) + .055 - sort - sorti
        _dalle(R, bois, [(x, face(x)) for x in xm] + [(x, face(x) + .03) for x in xm[::-1]], z0, z1, .008, 'tiroir')
        pts = [(x, face(x) - .012, z0 + .018) for x in xm[1:-1]] + [(x, face(x) - .012, z1 - .018) for x in xm[-2:0:-1]]
        _lot(R, ord_, [(pts + pts[:1], .0042, 2)], 5, 'filet')
        c = (x0 + x1) / 2
        zc = (z0 + z1) / 2
        O._tour(R, laiton, [(.020, 0), (.012, .012), (.026, .026), (.022, .038), (.001, .042)], 16, (c, face(c) - .004, zc), rot=(PI / 2, 0, 0), nom='bouton')
        if x1 - x0 > .35:
            for s in (-1, 1):
                _lot(R, ord_, [([(c + s * a, face(c + s * a) - .012, zc + b_) for a, b_ in ((.035, 0), (.07, .028), (.11, .005), (.15, -.022), (.16, .012), (.14, .018))], .0045, 24)], 5, 'arabesque')
                _feuillage(R, ord_, [(V((c + s * .08, face(c + s * .08) - .014, zc + .016)), (s * .6, 0, 1), (0, -1, 0), .05, .028, .1),
                                     (V((c + s * .12, face(c + s * .12) - .014, zc - .006)), (s * .6, 0, -1), (0, -1, 0), .05, .028, .1)])
        else:
            _lot(R, ord_, [([(c + s * .045, face(c) - .012, zc), (c + s * .09, face(c) - .012, zc + .018), (c + s * .11, face(c) - .012, zc - .004)], .0038, 10) for s in (-1, 1)], 5, 'arabesque')
        return face
    for s in (-1, 1):
        a, b_ = sorted((s * .64, s * .36))
        tiroir(a, b_, H - .135, H - .050)
        if s > 0:
            tiroir(a, b_, H - .232, H - .142)
        MB._prisme(R, bois, [(-.012, -.20), (.012, -.20), (.012, 0), (-.012, 0)], -.25, .22, .004, (s * .645, 0, H - .04))
    # le tiroir ouvert, débordant
    face = tiroir(-.64, -.36, H - .232, H - .142, .15)
    for x in (-.635, -.365):
        _dalle(R, bois, [(x - .008, face(x) + .02), (x + .008, face(x) + .02), (x + .008, -.20), (x - .008, -.20)], H - .228, H - .152, .004, 'joue')
    _dalle(R, bois, [(-.63, face(-.63) + .02), (-.37, face(-.37) + .02), (-.37, -.20), (-.63, -.20)], H - .232, H - .222, .002, 'fond_tiroir')
    perle = M.uni('perle', (.85, .76, .62), .12, 0, Coat_Weight=1.0, Emission_Color=(.8, .7, .6, 1), Emission_Strength=.05)
    dentelle = M.uni('dentelle', (.62, .50, .33), .8, 0, .8, 130)
    for i in range(3):
        cx = -.56 + i * .065
        MB._grille(R, dentelle if i != 1 else MB._tissu('fane', (.16, .015, .03)), lambda u, v, cx=cx, i=i: V((cx + (u - .5) * .11 + .02 * noise.noise(V((u * 4, v * 4, i))), face(cx) + .03 + v * .10, H - .165 + .035 * math.sin(u * PI) * math.sin(v * PI) + .012 * noise.noise(V((u * 7, v * 7, i))))), 8, 8, 'linge', 80)
    _perles(R, perle, [(-.47, face(-.47) + .09, H - .14), (-.45, face(-.45) + .02, H - .128), (-.44, face(-.44) - .025, H - .19), (-.445, face(-.44) - .028, H - .33)], .009)
    O._sphere(R, perle, .018, (-.445, face(-.44) - .028, H - .352), 12, 8, (1, 1, 1.4))
    # ceinture chantournée sous le tiroir du milieu
    haut_m = H - .050
    feston = [(-.355, haut_m)] + [(x, H - .175 - .035 * abs(math.sin(x / .355 * PI * 1.0)) - .03 * math.exp(-(x / .08) ** 2)) for x in [-.355 + .71 * i / 36 for i in range(37)]] + [(.355, haut_m)]
    MB._prisme(R, bois, feston, -.305, -.27, .01, nom='ceinture')
    _t(R, ord_, [(x, -.312, z + .012) for x, z in feston[1:-1]], .005, 50, 5, 'filet')
    tiroir(-.30, .30, H - .155, H - .055, .0)
    for s in (-1, 1):
        MB._prisme(R, bois, [(-.012, H - .23), (.012, H - .23), (.012, H - .045), (-.012, H - .045)], -.25, .22, .004, (s * .352, 0, 0))
    _dalle(R, bois, [(-.64, .19), (.64, .19), (.64, .23), (-.64, .23)], H - .23, H - .045)
    for sx in (-1, 1):
        _pied_volute(R, bois, sx * .64, -.30, H - .09, sx * .8, -1, .045, ord_)
        _pied_volute(R, bois, sx * .64, .19, H - .09, sx, .5, .040)
        for p in (-1, 1):
            O._sphere(R, ord_, .016, (sx * (.645 + .02 * p), -.345, H - .075 - .03 * (p > 0)), 8, 6)
    # ---- le miroir ovale, penché
    m = O._racine('miroir_pose')
    O._attacher(m, R)
    m.location = (0, .17, H + .02)
    m.rotation_euler = (-.10, .035, 0)
    rx, rz, zc = .31, .43, .52

    def ov(a, k=1.0, y=0.0):
        return (math.cos(a) * rx * k, y, zc + math.sin(a) * rz * k)
    glace = _patine('glace', ((.36, (.20, .15, .09)), (.50, (.45, .46, .50)), (.75, (.75, .78, .82))), 3.0, rugo=.11, metal=1.0, vernis=0, grain=0)
    if not glace.node_tree.nodes.get('voile'):
        nt = glace.node_tree
        b = nt.nodes['Principled BSDF']
        vec = M._coord(nt)
        halo = M._rampe(nt, M._bruit(nt, vec, 2.2, 6, .7, 1.2), ((.40, (.05, .03, .015)), (.55, (.22, .14, .06)), (.72, (.55, .42, .22))))
        halo.node.name = 'voile'
        nt.links.new(halo, b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = .45
    v = [ov(TAU * i / 48, 1.0, .01) for i in range(48)] + [(0, -.004, zc)]
    O._maille('glace', v, [(i, (i + 1) % 48, 48) for i in range(48)], glace, m, angle=80)
    for k, r, y, mat in ((1.06, .040, .0, bois), (1.015, .010, -.032, ord_), (1.17, .022, .012, bois)):
        _t(m, mat, [ov(TAU * i / 40, k, y) for i in range(41)], r, 80, 10, 'cadre')
    _perles(m, ord_, [ov(TAU * i / 30, 1.105, -.022) for i in range(31)], .008, .022)
    volutes = []

    def vol(cx, cz, r, a0, sens, s, ep=.022, tours=1.25):
        pts = []
        for i in range(22):
            u = i / 21
            a = a0 + sens * u * tours * TAU
            rr = r * (1 - .74 * u)
            pts.append((s * (cx + rr * math.cos(a)), .005 - .012 * u, cz + rr * math.sin(a)))
        volutes.append((pts, [ep, ep * .8, ep * .25], 28))
    for s in (-1, 1):
        vol(.43, .26, .095, PI * .9, 1, s)
        vol(.42, .52, .075, -PI * .65, 1, s, .019)
        vol(.36, .80, .080, PI * 1.15, -1, s, .020)
        vol(.17, .99, .065, -PI * .2, 1, s, .018)
        vol(.52, .09, .065, PI * .3, -1, s, .022)
        volutes.append(([(s * .28, 0, .11), (s * .44, 0, .14), (s * .46, 0, .36), (s * .36, 0, .55), (s * .43, 0, .70), (s * .31, 0, .83), (s * .24, 0, .96), (s * .06, 0, 1.01)], [.028, .022, .018, .014], 40))
        _feuillage(m, ord_, [(V((s * x, -.015, z)), (s * a, 0, b_), (0, -1, 0), l_, l_ * .55, .3, True) for x, z, a, b_, l_ in
                             ((.45, .40, 1, .4, .13), (.43, .66, 1, .6, .12), (.34, .88, .7, 1, .11), (.46, .16, 1, -.3, .14), (.10, 1.01, .5, 1, .10), (.38, .17, -.4, 1, .10))])
        _etoile(m, ord_, (s * .435, -.045, .63 if s < 0 else .57), .062, .022)
    _lot(m, bois, volutes, 8, 'rinceaux')
    _lot(m, ord_, [([(p[0], p[1] - .019, p[2]) for p in pts], .0045, n) for pts, _, n in volutes], 5, 'filet')
    _etoile(m, ord_, (0, -.055, 1.035), .095, .03)
    for pts in ([(-.02, -.06, .995), (-.15, -.07, .84), (-.24, -.075, .80), (-.33, -.065, .87)],
                [(-.16, -.065, .91), (-.27, -.08, .70), (-.33, -.07, .62), (-.41, -.055, .68)],
                [(-.30, -.065, .93), (-.335, -.08, .70), (-.33, -.07, .46)],
                [(-.44, -.05, .59), (-.44, -.05, .44)]):
        _perles(m, perle, pts, .0105)
    for x, z in ((-.33, .445), (-.44, .425)):
        O._sphere(m, perle, .020, (x, -.07, z), 12, 8, (1, 1, 1.45))
    # ---- ce qui traîne dessus
    _flacon(R, -.42, -.07, H, .095, .23, (.55, .08, .28), 14)
    _flacon(R, -.32, .06, H, .044, .32, (.01, .17, .30), 8)
    _flacon(R, -.24, -.04, H, .038, .19, (.45, .06, .01), 8)
    _flacon(R, .46, .08, H, .080, .31, (.48, .02, .09), 16)
    _flacon(R, .60, .05, H, .048, .24, (.24, .08, .42), 10)
    _flacon(R, .34, -.03, H, .075, .16, (.01, .20, .28), 16)
    argent = M.uni('argent', (.62, .60, .58), .22, 1.0, .5, 45)
    O._tour(R, argent, [(.06, .012), (.072, .02), (.07, .055), (.075, .06), (.05, .085), (.012, .095), (.018, .11), (.001, .115)], 28, (-.15, -.17, H), module=lambda t, i: 1 + .05 * abs(math.sin(t * 7)), nom='boite_argent')
    for i in range(3):
        O._sphere(R, argent, .012, (-.15 + .05 * math.cos(TAU * i / 3), -.17 + .05 * math.sin(TAU * i / 3), H + .01), 8, 5)
    O._sphere(R, argent, 1.0, (.10, -.19, H + .072), 28, 12, (.115, .062, .030))
    _lot(R, ord_, [([(.10 + .115 * .8 * math.cos(a), -.19 + .062 * .8 * math.sin(a), H + .092) for a in [TAU * i / 20 for i in range(21)]], .006, 2)], 5, 'liseré')
    _t(R, argent, [(.19, -.19, H + .068), (.27, -.20, H + .055), (.34, -.21, H + .045)], [.020, .014, .024], 14, 10, 'manche')
    crin = M.uni('crin', (.70, .52, .25), .8)
    _lot(R, crin, [([(.10 + a * .022, -.19 + b_ * .018, H + .05), (.10 + a * .025, -.19 + b_ * .020, H + .002)], .0035, 2) for a in range(-4, 5) for b_ in range(-2, 3)], 4, 'crins')
    O._tour(R, ord_, [(.06, 0), (.068, .05), (.064, .055)], 20, (.46, -.22, H))
    _cailloux(R, perle, [(.46 + g.uniform(-.04, .04), -.22 + g.uniform(-.04, .04), H + .045 + g.uniform(0, .02), .011) for _ in range(22)])
    _perles(R, perle, [(.48, -.23, H + .065), (.52, -.29, H + .03), (.54, -.355, H - .02), (.545, -.37, H - .13), (.56, -.365, H - .06), (.57, -.33, H + .008)], .0085)
    # un verre d'or et trois fleurs qui penchent
    O._tour(R, ord_, [(.035, 0), (.012, .015), (.009, .05), (.02, .065), (.038, .12), (.042, .15)], 20, (-.60, -.03, H))
    tige = M.uni('tige_verte', (.05, .09, .02), .7)
    petale = M.uni('petale_mauve', (.30, .045, .20), .6, 0, .3, 60)
    coeur = M.emissif('coeur_fleur', (1.0, .55, .05), .4)
    for dx, h, r in ((-.07, .32, .040), (.02, .36, .055), (.085, .27, .036)):
        bout = V((-.60 + dx, -.07, H + h))
        _t(R, tige, [(-.60, -.03, H + .13), (-.60 + dx * .3, -.04, H + h * .95), tuple(bout)], .004, 10, 5)
        _feuillage(R, petale, [(bout, (math.cos(a), -.25, math.sin(a)), (0, -1, 0), r, r * .85, .25) for a in [TAU * i / 6 + dx * 9 for i in range(6)]])
        O._sphere(R, coeur, r * .22, tuple(bout + V((0, -.01, 0))), 8, 5)
    for i in range(14):
        x, y = g.uniform(-.55, .05), g.uniform(-.28, -.12)
        _feuillage(R, petale, [(V((x, y, H + .004)), (g.uniform(-1, 1), g.uniform(-1, 1), 0), (0, 0, 1), .035, .028, .2)])

    def napperon(u, v):       # la dentelle qui pend à gauche
        x = -.70 + u * .22
        prof = -.10 - v * .50
        yb = bord_av(x) - .012
        feston = .018 * abs(math.sin(u * PI * 5)) * (v > .9)
        if prof > yb:
            return V((x, prof, H + .004))
        d = yb - prof
        return V((x, yb - .012 - .012 * math.sin(u * 18) * min(1, d * 8), H - d * 1.25 * (.55 + .45 * math.sin(u * PI)) - feston))
    MB._grille(R, dentelle, napperon, 30, 24, 'napperon', 80)
    _perles(R, dentelle, [napperon(i / 20, 1.0) for i in range(21)], .007)
    # ---- le tabouret
    if tabouret:
        t = O._racine('tabouret_pose')
        O._attacher(t, R)
        t.location = (.20, -.56, 0)
        t.rotation_euler = (0, 0, -.14)
        vel = MB._velours_rase('prune', (.14, .008, .030))
        _dalle(t, bois, [(-.22, -.16), (.22, -.16), (.22, .16), (-.22, .16)], .37, .43, .016, 'caisse')
        O._coussin(t, vel, 0, 0, .475, .47, .35, .11, g, 18, .55, ord_)
        for i in range(44):
            a = i / 44 * 4
            k = int(a)
            u = a - k
            x, y = ((-.22 + .44 * u, -.17), (.23, -.16 + .32 * u), (.22 - .44 * u, .17), (-.23, .16 - .32 * u))[k]
            _gland(t, MB._tissu('frange_rose', (.40, .10, .09)) if i % 2 else MB._tissu('frange_or', (.38, .20, .05)), x, y - (.008 if k == 0 else 0), .428, .085 + .01 * (i % 2))
        _t(t, ord_, [(-.23, -.17, .43), (.23, -.17, .43), (.23, .17, .43), (-.23, .17, .43), (-.23, -.17, .43)], .012, 60, 8, 'galon')
        for sx in (-1, 1):
            for sy in (-1, 1):
                _pied_volute(t, bois, sx * .19, sy * .13, .40, sx, sy, .030)
        _etoile(t, ord_, (0, -.185, .385), .048, .016)
    O._guingois(R, g, .35, 1.9)
    return R


# ---------------------------------------------------------------- 3. le berceau de jardin d'hiver

def gloriette(graine=203, rayon=1.25, energie=4.0):
    """Berceau de fer vert-de-gris à coupole ajourée (l 2,9, h 3,5) : banc rond, lanternes, lierre et roses, dalles moussues."""
    g = random.Random(graine)
    R = O._racine('gloriette')
    fer = _vertdegris()
    pierre = _pierre_moussue()
    ro = rayon
    for i in range(22):
        a0, a1 = TAU * i / 22 + .008, TAU * (i + 1) / 22 - .008
        r1 = ro + .24 + g.uniform(-.012, .012)
        pts = [((ro - .16) * math.cos(a0), (ro - .16) * math.sin(a0))] + [(r1 * math.cos(a0 + (a1 - a0) * k / 4), r1 * math.sin(a0 + (a1 - a0) * k / 4)) for k in range(5)] + \
              [((ro - .16) * math.cos(a1), (ro - .16) * math.sin(a1))]
        _dalle(R, pierre, pts, 0, .17 + g.uniform(-.008, .008), .022, 'margelle')
    for (r0, r1, n) in ((.40, .74, 9), (.76, ro - .17, 14)):
        for i in range(n):
            a0, a1 = TAU * i / n + .01 / r0 + r0, TAU * (i + 1) / n - .01 / r0 + r0
            pts = [(r0 * math.cos(a0 + (a1 - a0) * k / 3), r0 * math.sin(a0 + (a1 - a0) * k / 3)) for k in range(4)] + \
                  [(r1 * math.cos(a1 - (a1 - a0) * k / 3), r1 * math.sin(a1 - (a1 - a0) * k / 3)) for k in range(4)]
            _dalle(R, pierre, pts, .10, .155 + g.uniform(-.006, .006), .012, 'dalle_sol')
    _disque(R, pierre, .385, .10, .158)
    z0 = .16
    zc = 2.20

    def P(a, r, z):        # a : 0 = face (vers -Y)
        return V((r * math.sin(a), -r * math.cos(a), z))
    angs = [math.radians(d) for d in (-40, 40, 90, 142, 180, 218, 270)]
    for a in angs:
        o = P(a, ro, z0)
        O._tour(R, fer, [(.055, 0), (.06, .06), (.035, .10), (.030, .16), (.026, .95), (.045, .99), (.028, 1.04), (.024, 1.72), (.045, 1.76), (.040, 1.80), (.026, 1.84), (.026, zc - z0)], 10, tuple(o), nom='poteau')
    for z, r in ((zc, .038), (zc + .09, .016), (zc - .09, .012)):
        _t(R, fer, [P(TAU * i / 40, ro, z) for i in range(41)], r, 48, 6, 'ceinture')
    volutes = []

    def spir(a, z, r, a0, sens, ep=.012, rr0=ro, tours=1.2, n=13):
        pts = []
        for i in range(n):
            u = i / (n - 1)
            q = a0 + sens * u * tours * TAU
            k = r * (1 - .75 * u)
            pts.append(P(a + k * math.cos(q) / rr0, rr0, z + k * math.sin(q)))
        volutes.append((pts, ep, n))
    arcs = []
    paires = list(zip(angs, angs[1:] + [angs[0] + TAU]))
    for i, (a0, a1) in enumerate(paires):
        d = a1 - a0
        am = (a0 + a1) / 2
        # arche entre deux poteaux
        arcs.append(([P(am - d / 2 * math.cos(t), ro, 1.72 + .42 * math.sin(t)) for t in [PI * k / 12 for k in range(13)]], .018, 24))
        for s in (-1, 1):
            spir(am + s * (d / 2 - .17 / ro), 2.01, .115, -PI / 2 if s < 0 else -PI / 2, -s)
        spir(am - .07, zc - .135, .05, 0, 1, .008)
        spir(am + .07, zc - .135, .05, PI, -1, .008)
        if i == 0:       # l'entrée reste ouverte
            continue
        for z in (.30, .95, 1.06):
            volutes.append(([P(a0 + d * k / 10, ro, z) for k in range(11)], .016 if z != 1.06 else .010, 12))
        nb = max(2, int(round(d * ro / .36)))
        for k in range(nb):
            a = a0 + d * (k + .5) / nb
            w = d * ro / nb
            for s in (-1, 1):
                spir(a + s * w * .22 / ro, .52, min(.11, w * .30), PI / 2, s, .010)
                spir(a + s * w * .20 / ro, .77, min(.09, w * .26), -PI / 2, -s, .010)
            arcs.append(([P(a, ro, .30), P(a, ro, .95)], .010, 2))
        # frise au-dessus du banc
        for k in range(nb):
            a = a0 + d * (k + .5) / nb
            for s in (-1, 1):
                spir(a + s * .07, 1.16, .075, -PI / 2, s, .008)
    _lot(R, fer, volutes, 4, 'volutes')
    _lot(R, fer, arcs, 5, 'arches')
    # la coupole : douze côtes, deux cercles, volutes et fleuron
    ht = .95

    def dome(a, t):        # t : 0 à la ceinture, 1 au sommet
        return P(a, ro * math.cos(t * PI / 2 * .93) ** .85, zc + .09 + ht * math.sin(t * PI / 2 * .93))
    cotes = []
    for i in range(12):
        a = TAU * i / 12 + math.radians(15)
        cotes.append(([dome(a, k / 12) for k in range(13)], .022, 24))
        for s in (-1, 1):
            pts = []
            for k in range(20):
                u = k / 19
                q = -PI / 2 + s * u * TAU * 1.2
                e = .10 * (1 - .72 * u)
                pts.append(dome(a + s * (.15 + e * math.cos(q) / ro * 1.2), .30 + (e * math.sin(q) + .10 * .9) * .75))
            cotes.append((pts, .010, 20))
    for t in (.30, .66):
        cotes.append(([dome(TAU * i / 36, t) for i in range(37)], .012, 72))
    _lot(R, fer, cotes, 5, 'coupole')
    top = zc + .09 + ht * math.sin(PI / 2 * .93)
    O._tour(R, fer, [(.17, -.04), (.19, 0), (.13, .03), (.05, .06), (.035, .12), (.07, .16), (.03, .20), (.018, .30), (.04, .34), (.001, .46)], 16, (0, 0, top))
    for s in (-1, 1):
        _t(R, fer, [(0, 0, top + .16), (s * .09, 0, top + .24), (s * .14, 0, top + .34), (s * .09, 0, top + .38), (s * .06, 0, top + .32)], [.016, .012, .005], 18, 7, 'fleur')
    # ---- le banc rond, ouvert devant
    A0, A1 = math.radians(66), math.radians(294)
    vel = MB._velours_rase('vieux_rose', (.20, .040, .045))

    def siege(u, v):
        a = A0 + (A1 - A0) * u
        t = v * TAU
        c, s = math.cos(t), math.sin(t)
        pli = 1 - .16 * (1 - abs(math.sin(u * PI * 7)) ** .35)
        bout = min(1, min(u, 1 - u) * 30) ** .5
        return P(a, ro - .30 + math.copysign(abs(c) ** .45, c) * .21 * bout, .575 + math.copysign(abs(s) ** .6, s) * .072 * bout * (pli if s > 0 else 1))
    MB._grille(R, vel, siege, 90, 14, 'assise', 80)
    jambes = [([P(A0 + (A1 - A0) * k / 30, r, .49) for k in range(31)], .024, 50) for r in (ro - .52, ro - .09)]
    for i in range(12):
        a = A0 + (A1 - A0) * i / 11
        jambes.append(([P(a, ro - .52, z0), P(a, ro - .52, .50)], .020, 2))
        if i < 11:
            am = a + (A1 - A0) / 22
            jambes.append(([P(a + (A1 - A0) / 11 * (.5 - .5 * math.cos(t)), ro - .52, .27 + .18 * math.sin(t)) for t in [PI * k / 8 for k in range(9)]], .012, 14))
            jambes.append(([P(am + .05 * math.cos(q) * (1 - q / 9), ro - .52, .29 + .06 * math.sin(q) * (1 - q / 9)) for q in [k * .55 for k in range(14)]], .007, 20))
    _lot(R, fer, jambes, 6, 'pietement')
    brod = MB._image_ou(MB._image_defaut(None, 'brocart.png'), MB._tissu('brode', (.30, .09, .03)))
    mats = [MB._velours_rase('prune', (.14, .008, .030)), brod, MB._velours_rase('mousse_v', (.07, .095, .020)), MB._velours_rase('vieux_rose', (.20, .040, .045)), brod,
            MB._velours_rase('canard', (.012, .085, .075))]
    for i, a in enumerate((100, 124, 150, 178, 208, 236, 262)):
        c = O._racine('coussin_pose')
        O._attacher(c, R)
        O._coussin(c, mats[i % 6], 0, 0, 0, .33, .31, .13, g, 9, .65, _or_use())
        a_ = math.radians(a)
        c.location = P(a_, ro - .16, .80)
        c.rotation_euler = (PI / 2 - .20, g.uniform(-.25, .25), a_ + PI + g.uniform(-.15, .15))
    for a in (A0 + .10, A1 - .10):
        p, q = P(a, ro - .50, .70), P(a, ro - .10, .70)
        _t(R, mats[3], [p, p.lerp(q, .5), q], [.085, .095, .085], 8, 16, 'traversin')
        O._sphere(R, _or_use(), .022, tuple(p), 10, 6)
        _gland(R, MB._tissu('frange_or', (.38, .20, .05)), p.x, p.y, p.z, .14)

    def plaid(u, v):
        a = math.radians(74) + math.radians(30) * u
        k = v * 1.0
        r = ro - .16 - min(k, .48) * .90
        z = .662 if k < .48 else .662 - (k - .48) * .85
        if k >= .48:
            r -= .035
        z += .015 * noise.noise(V((u * 7, v * 5, 1))) + .008 * math.sin(u * 22) * min(1, max(0, k - .4) * 5)
        return P(a, r + .02 * math.sin(u * 22) * max(0, k - .5), z - .03 * u * max(0, k - .5))
    laine = MB._tissu('plaid', (.35, .14, .07))
    MB._grille(R, laine, plaid, 24, 28, 'plaid', 80)
    _lot(R, laine, [([plaid(i / 30, 1.0), plaid(i / 30, 1.0) + V((0, 0, -.08))], .004, 2) for i in range(31)], 4, 'franges')
    # ---- les lanternes
    noir = _or_use()
    lueur = M.emissif('lanterne', (1.0, .52, .12), 5.0, base=(.5, .25, .05))
    for x, y, z, k in ((0, -.80, 1.82, 1.15), (-.70, .15, 1.62, .9), (.72, .10, 1.55, .9)):
        _t(R, noir, [(x, y, zc + .1 + (.55 if y > -.5 else .25)), (x, y, z + .17 * k)], .006, 2, 5, 'chaine')
        for i in range(6):
            q = TAU * i / 6
            _t(R, noir, [(x + .055 * k * math.cos(q), y + .055 * k * math.sin(q), z - .09 * k), (x + .072 * k * math.cos(q), y + .072 * k * math.sin(q), z + .06 * k)], .006 * k, 2, 5, 'montant')
        _sans_ombre(O._tour(R, lueur, [(.046 * k, -.08 * k), (.060 * k, .055 * k)], 6, (x, y, z), fond=False, angle=20))
        O._tour(R, noir, [(.09 * k, .055 * k), (.075 * k, .075 * k), (.03 * k, .125 * k), (.012 * k, .15 * k), (.02 * k, .175 * k), (.001, .19 * k)], 6, (x, y, z), angle=20)
        O._tour(R, noir, [(.001, -.17 * k), (.02 * k, -.14 * k), (.06 * k, -.095 * k), (.065 * k, -.08 * k)], 6, (x, y, z), angle=20)
        O._lampe_point(R, (x, y, z - .02), energie, (1.0, .55, .18), 'bougies', .05)
        O._vide(R, 'flamme', (x, y, z - .045), .07 * k, 'bougies')
    # ---- le lierre et les roses
    sarment = M.uni('sarment', (.085, .045, .018), .85, 0, 1.0, 50)
    verts = [M.uni('lierre%d' % i, c, .45, 0, .5, 35, Coat_Weight=.25, Emission_Color=(*c, 1), Emission_Strength=.03)
             for i, c in enumerate(((.035, .115, .020), (.085, .21, .030), (.17, .30, .055), (.022, .070, .018)))]
    feuilles = [[] for _ in verts]
    tiges = []

    def liane(pts, dens, taille):
        pts = O._catmull([V(p) for p in pts], 30)
        tiges.append((pts, [.018, .012, .004], 2))
        tiges.append(([p + V((math.sin(i * .9) * .04, math.cos(i * .7) * .04, 0)) for i, p in enumerate(pts)], [.009, .007, .003], 2))
        for i in range(int(dens)):
            p = pts[g.randrange(len(pts))]
            dehors = V((p.x, p.y, .25)).normalized()
            p2 = p + dehors * g.uniform(.01, .09) + V((g.uniform(-.09, .09), g.uniform(-.09, .09), g.uniform(-.10, .08)))
            d = V((g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(-1.2, .4)))
            n = dehors + V((g.uniform(-.5, .5), g.uniform(-.5, .5), g.uniform(-.2, .6)))
            feuilles[g.randrange(4)].append((p2, d, n, taille * g.uniform(.7, 1.3), taille * g.uniform(.75, 1.15), .2, True))
    a = angs[0]
    liane([P(a - .14, ro + .10, .16), P(a + .04, ro + .06, .7), P(a - .12, ro + .04, 1.3), P(a + .02, ro + .06, 1.9), P(a - .08, ro + .05, 2.3), dome(a - .1, .35), dome(a + .2, .6)], 210, .115)
    liane([P(a - .55, ro + .06, .16), P(a - .42, ro + .05, .9), P(a - .60, ro + .06, 1.5), P(a - .35, ro + .04, 2.0), dome(a - .6, .25), dome(a - .2, .45)], 130, .11)
    liane([P(angs[-1], ro + .06, .16), P(angs[-1] - .15, ro + .05, 1.2), P(angs[-1] + .05, ro + .06, 2.2), dome(angs[-1] - .3, .5)], 100, .10)
    liane([dome(a, .40), dome(a + .35, .72), dome(a + .9, .80), dome(a + 1.5, .62)], 60, .095)
    liane([P(angs[1] + .02, ro + .08, .16), P(angs[1] + .14, ro + .05, .8), P(angs[1] - .02, ro + .06, 1.5), P(angs[1] + .10, ro + .05, 2.2), dome(angs[1] + .05, .42), dome(angs[1] - .35, .64)], 110, .095)
    liane([dome(a + .3, .35), dome(a + .45, .10) + V((0, 0, -.3)), dome(a + .5, .0) + V((0, 0, -.62))], 16, .08)
    _lot(R, sarment, tiges, 4, 'sarments')
    for mat, lst in zip(verts, feuilles):
        _feuillage(R, mat, lst, 'lierre')
    roses = [M.uni('rose%d' % i, c, .55, 0, .2, 50, Emission_Color=(*c, 1), Emission_Strength=.05) for i, c in enumerate(((.80, .24, .22), (.85, .40, .30), (.62, .07, .17)))]

    def rose(p, k, mat):
        d = V((p.x, p.y, .35 * ro)).normalized()
        u = d.orthogonal().normalized()
        w = d.cross(u)
        lst = []
        for rang, (n, lg, ouv) in enumerate(((3, .040, .15), (5, .058, .45), (5, .072, .80), (6, .080, 1.15))):
            for i in range(n):
                q = TAU * i / n + rang * .7 + g.uniform(-.2, .2)
                rad = u * math.cos(q) + w * math.sin(q)
                dirv = d * math.cos(ouv) + rad * math.sin(ouv)
                lst.append((p + rad * .006 * rang * k - d * .004 * rang, dirv, rad * -1 + d * .6, lg * k, lg * k * 1.05, -.35))
        _feuillage(R, mat, lst, 'rose')
        _feuillage(R, verts[0], [(p - d * .012, u * math.cos(q) + w * math.sin(q), d, .10 * k, .05 * k, .2) for q in (0.5, 2.6, 4.4)])
    for i, (a_, z, k) in enumerate(((a - .10, 1.12, 1.25), (a + .06, 1.55, .8), (angs[1] + .05, 2.30, 1.35), (angs[1] + .15, 1.35, 1.0),
                                    (angs[1] - .02, .75, 1.1), (angs[1] + .2, .95, .8), (angs[1] + .08, 1.80, .75), (a - .5, 1.9, .9), (angs[-1], 1.5, .8))):
        rose(P(a_, ro + .12, z), k, roses[i % 3])
    for i, (a_, t, k) in enumerate(((angs[1] + .02, .22, 1.35), (angs[1] - .28, .58, 1.2), (angs[1] - .42, .68, .9), (angs[1] - .1, .46, .75), (a - .2, .52, .85))):
        p = dome(a_, t)
        rose(p + V((p.x, p.y, .5)).normalized() * .05, k, roses[i % 2])
    for i in range(46):       # pétales et mousse au sol
        aa, r = g.uniform(0, TAU), g.uniform(.3, ro + .18)
        _feuillage(R, roses[g.randrange(2)], [(V((r * math.cos(aa), r * math.sin(aa), .176)), (g.uniform(-1, 1), g.uniform(-1, 1), 0), (0, 0, 1), .045, .038, .15)])
    _cailloux(R, M.uni('mousse_v', (.055, .11, .012), .95, 0, 1.0, 90), [((ro + .235) * math.cos(aa) + g.uniform(-.03, .03), (ro + .235) * math.sin(aa) + g.uniform(-.03, .03), g.uniform(.01, .10), g.uniform(.015, .04))
                                                                for aa in [g.choice((3.9, 4.6, 5.6, 2.9, .3)) + g.gauss(0, .15) for _ in range(90)]], 1, False)
    O._guingois(R, g, .3, 3.4)
    return R


def _rouage(R, mat, c, r, dents, ep, rot):
    """Roue dentée légère : une couronne dentée d'un seul maillage, cinq rayons, un moyeu."""
    e = O._racine('engrenage')
    O._attacher(e, R)
    e.location = c
    e.rotation_euler = rot
    n = dents * 4
    v, f = [], []
    for i in range(n):
        a = TAU * i / n
        q = r * (1.07 if i % 4 in (1, 2) else .91)
        for rr, y in ((q, -ep / 2), (q, ep / 2), (r * .70, ep / 2), (r * .70, -ep / 2)):
            v.append((math.cos(a) * rr, y, math.sin(a) * rr))
    for i in range(n):
        for k in range(4):
            a, b = i * 4 + k, i * 4 + (k + 1) % 4
            f.append((a, b, ((i + 1) % n) * 4 + (k + 1) % 4, ((i + 1) % n) * 4 + k))
    O._maille('couronne', v, f, mat, e, angle=30)
    _lot(e, mat, [([(0, 0, 0), (math.cos(TAU * i / 5) * r * .74, 0, math.sin(TAU * i / 5) * r * .74)], r * .06, 2) for i in range(5)], 5, 'rayons')
    O._tour(e, mat, [(.001, -ep), (r * .2, -ep * .8), (r * .2, ep * .8), (.001, ep)], 10, rot=(PI / 2, 0, 0), nom='moyeu')


# ---------------------------------------------------------------- 4. l'établi d'horloger

def _montre(R, x, y, z, r, g):
    """Montre à gousset face vers -Y."""
    O._tour(R, _or_use(), [(.001, 0), (r * .9, 0), (r, r * .18), (r * .92, r * .34), (r * .80, r * .30)], 18, (x, y, z), rot=(PI / 2, 0, 0), nom='boitier')
    O._tour(R, MB._faience(), [(.001, 0), (r * .80, .001)], 24, (x, y - r * .30, z), rot=(PI / 2, 0, 0), nom='cadran')
    noir = M.uni('aiguille', (.012, .01, .01), .4, .5)
    yy = y - r * .34
    for a, l in ((g.uniform(0, TAU), .5), (g.uniform(0, TAU), .68)):
        _t(R, noir, [(x, yy, z), (x + math.cos(a) * r * l, yy, z + math.sin(a) * r * l)], r * .035, 2, 4, 'aiguille')
    O._anneau(R, _or_use(), r * .16, r * .08, r * .07, (x, y - r * .15, z + r * 1.14), (PI / 2, 0, 0), 10)


def etabli_horloger(graine=204, energie=8.0):
    """Établi d'horloger (l 1,9, h 2,1) : muraille de petits tiroirs, grand cadran, montres pendues, loupe, lampe, rouages."""
    g = random.Random(graine)
    R = O._racine('etabli_horloger')
    bois, blond, ord_ = _bois_vieux(), _bois_blond(), _or_use()
    laiton = M.metal('laiton')
    L, H = 1.84, .92
    _dalle(R, blond, [(-L / 2, -.40), (-.34, -.40)] + [(x, -.40 + .11 * math.cos(x / .34 * PI / 2) ** .6) for x in [-.33 + .66 * i / 20 for i in range(21)]] + [(.34, -.40), (L / 2, -.40), (L / 2, .34), (-L / 2, .34)], H - .085, H, .018, 'plateau')
    _lot(R, laiton, [([(-L / 2 - .008, -.40, H - .045), (-.34, -.408, H - .045)], .008, 2), ([(.34, -.408, H - .045), (L / 2 + .008, -.40, H - .045)], .008, 2)], 6, 'jonc')
    for s in (-1, 1):       # deux corps de tiroirs sous le plateau
        x = s * .66
        O._boite(R, bois, (.46, .64, .68), (x, -.02, .49), .016)
        for j, h in enumerate((.115, .115, .155, .19)):
            z = .165 + sum((.115, .115, .155, .19)[:j][::1]) + h / 2 if False else .17 + (0, .20, .37, .50)[j] + (.19, .16, .12, .11)[j] / 2
            hh = (.185, .155, .115, .105)[j]
            MB._tiroir(R, x + g.uniform(-.004, .004), -.345 - (.07 if (s, j) == (1, 2) else 0), z, .39, hh, 'acajou')
        for sx in (-1, 1):
            for sy in (-1, 1):
                O._tour(R, bois, [(.028, 0), (.048, .03), (.028, .07), (.052, .12), (.045, .155)], 16, (x + sx * .19, -.02 + sy * .28, 0), nom='pied')
    _t(R, bois, [(-.43, .22, .18), (.43, .22, .18)], .030, 2, 8, 'traverse')
    # la muraille du fond : montants tournés, petits tiroirs sur les côtés, panneau central
    O._boite(R, bois, (L, .05, 1.10), (0, .33, H + .55), .012)
    for s in (-1, 1):
        MB._balustre(R, bois, (s * (L / 2 - .02), .20, H), 1.12, .040)
        MB._balustre(R, bois, (s * .45, .20, H), 1.02, .030)
        O._sphere(R, ord_, .044, (s * (L / 2 - .02), .20, H + 1.16), 14, 8, (1, 1, 1.3))
        for i in range(3):
            for j in range(7):
                x = s * (.555 + i * .125)
                z = H + .065 + j * .108
                out = .05 if g.random() < .07 else 0
                O._boite(R, bois, (.112, .14 + out * 0, .095), (x, .24 - out, z), .007, 1)
                O._tour(R, ord_, [(.010, 0), (.006, .008), (.014, .018), (.001, .024)], 8, (x, .17 - out, z - .005), rot=(PI / 2, 0, 0), nom='bouton')
                O._boite(R, MB._faience(), (.045, .004, .020), (x, .169 - out, z + .026), .001, 1)
        _dalle(R, bois, [(s * .47, .14), (s * .93, .14), (s * .93, .33), (s * .47, .33)][::s], H + .805, H + .84, .008, 'tablette')
    # fronton et grand cadran
    corn = [(x, H + 1.10 + .20 * math.exp(-(x / .36) ** 4) - .05 * abs(x)) for x in [-.96 + 1.92 * i / 48 for i in range(49)]]
    MB._prisme(R, bois, [(-.92, H + 1.0)] + corn[1:-1] + [(.92, H + 1.0)], .24, .32, .012, nom='fronton')
    _t(R, bois, [(x, .24, z) for x, z in corn], .034, 80, 10, 'corniche')
    _lot(R, ord_, [([(x, .22, z - .035) for x, z in corn], .007, 70)], 5, 'filet')
    cz = H + .86
    O._tour(R, bois, [(.001, 0), (.33, 0), (.36, .03), (.33, .055), (.30, .045)], 56, (0, .30, cz), rot=(PI / 2, 0, 0), nom='lunette')
    O._tour(R, MB._faience(), [(.001, 0), (.29, .002)], 56, (0, .252, cz), rot=(PI / 2, 0, 0), nom='cadran')
    O._anneau(R, ord_, .295, .03, .022, (0, .24, cz), (PI / 2, 0, 0), 56)
    O._anneau(R, ord_, .20, .006, .008, (0, .249, cz), (PI / 2, 0, 0), 56)
    noir = M.uni('aiguille', (.012, .01, .01), .4, .5)
    for i in range(12):
        a = TAU * i / 12
        for k in range((1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 1, 2)[i]):
            b_ = a + (k - ((1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 1, 2)[i] - 1) / 2) * .05
            _t(R, noir, [(math.cos(b_) * .215, .247, cz + math.sin(b_) * .215), (math.cos(b_) * .27, .247, cz + math.sin(b_) * .27)], .006, 2, 4, 'chiffre')
    for a, l, r in ((2.55, .14, .010), (.55, .235, .007)):
        _lot(R, noir, [([(0, .232, cz), (math.cos(a) * l, .232, cz + math.sin(a) * l)], r, 2), ([(0, .232, cz), (-math.cos(a) * .05, .232, cz - math.sin(a) * .05)], r, 2)], 6, 'aiguille')
        _etoile(R, noir, (math.cos(a) * l * .8, .231, cz + math.sin(a) * l * .8), .022, .006, 4)
    O._sphere(R, ord_, .022, (0, .226, cz), 12, 8)
    for x, z, r, d in ((-.20, H + 1.20, .085, 14), (-.07, H + 1.28, .055, 10), (.21, H + 1.21, .10, 16)):
        _rouage(R, ord_, (x, .215, z), r, d, .018, (0, g.random(), 0))
    # montres pendues et outils accrochés
    for x, l, r in ((-.41, .20, .048), (-.33, .36, .036), (.35, .17, .040), (.42, .34, .052), (.31, .50, .033)):
        z = H + .78 - l
        _lot(R, ord_, [([(x, .27, H + .78), (x + .004, .26, z + .10), (x, .25, z + r * 1.25)], .0028, 8)], 4, 'chainette')
        _montre(R, x, .255, z, r, g)
    for i, x in enumerate((-.28, -.21, -.14, .06, .13, .21, .28)):
        h = g.uniform(.13, .20)
        z = H + .36
        O._tour(R, blond, [(.008, 0), (.018, .015), (.020, .06), (.010, .075)], 10, (x, .275, z - .08), nom='manche')
        _t(R, M.uni('acier', (.45, .45, .48), .25, 1.0), [(x, .275, z - .08), (x + g.uniform(-.01, .01), .275, z - .08 - h)], .0055 + .002 * (i % 2), 2, 6, 'outil')
    _t(R, laiton, [(-.33, .28, H + .36), (.33, .28, H + .36)], .010, 2, 8, 'barre')
    # la lampe de laiton à abat-jour vert et la loupe sur bras
    x, y = .62, .04
    O._tour(R, ord_, [(.09, 0), (.095, .015), (.05, .035), (.018, .06), (.014, .075)], 24, (x, y, H))
    _t(R, laiton, [(x, y, H + .06), (x + .02, y + .03, H + .34), (x - .08, y - .03, H + .52), (x - .20, y - .10, H + .50)], .011, 24, 8, 'col')
    emai = M.uni('email_vert', (.012, .11, .065), .12, .2, Coat_Weight=.8)
    O._tour(R, emai, [(.115, 0), (.105, .035), (.07, .075), (.03, .095), (.018, .11)], 28, (x - .22, y - .11, H + .40), rot=(0, .25, 0), fond=False, nom='abatjour')
    O._anneau(R, laiton, .115, .012, .010, (x - .22, y - .11, H + .40), (0, .25, 0), 28)
    amp = O._sphere(R, M.emissif('ampoule_etabli', (1.0, .66, .28), 10.0), .030, (x - .215, y - .11, H + .43), 12, 8)
    _sans_ombre(amp)
    O._lampe_point(R, (x - .22, y - .12, H + .36), energie, (1.0, .60, .25), 'lampe', .05)
    x = -.62
    O._boite(R, ord_, (.08, .08, .05), (x, .05, H + .025), .008)
    _t(R, laiton, [(x, .05, H + .04), (x - .04, .06, H + .34), (x + .12, -.14, H + .36)], .010, 2, 8, 'bras')
    _t(R, laiton, [(x - .04, .06, H + .34), (x + .12, -.14, H + .36)], .012, 2, 8, 'bras')
    for p in ((x - .04, .06, H + .34), (x + .12, -.14, H + .36)):
        O._sphere(R, ord_, .022, p, 10, 6)
    c = (x + .16, -.20, H + .27)
    O._anneau(R, ord_, .10, .024, .018, c, (1.0, .2, 0), 32)
    _sans_ombre(O._tour(R, M.verre('loupe', (.86, .95, 1.0)), [(.001, -.012), (.06, -.008), (.092, 0), (.06, .008), (.001, .012)], 32, c, rot=(1.0, .2, 0), nom='lentille'))
    # le mouvement ouvert, les rouages épars, la loupe d'horloger, la soucoupe de vis
    O._tour(R, ord_, [(.001, 0), (.15, 0), (.16, .012), (.15, .02), (.14, .016)], 40, (-.04, -.07, H), nom='platine')
    for dx, dy, dz, r, d in ((-.06, .02, .030, .065, 14), (.05, .03, .040, .048, 11), (.03, -.07, .030, .055, 12), (-.02, -.02, .058, .030, 8)):
        _rouage(R, laiton if d % 2 else ord_, (-.04 + dx, -.07 + dy, H + dz), r, d, .009, (PI / 2, g.random(), 0))
        _t(R, M.uni('acier', (.45, .45, .48), .25, 1.0), [(-.04 + dx, -.07 + dy, H), (-.04 + dx, -.07 + dy, H + dz + .022)], .006, 2, 6, 'axe')
    O._tour(R, M.emissif('rubis', (.9, .02, .06), .7, base=(.4, .0, .02), rugo=.05), [(.012, 0), (.008, .01), (.001, .012)], 10, (.02, -.04, H + .06))
    for x, y, r, d in ((-.38, -.22, .055, 12), (-.30, -.30, .030, 9), (.22, -.22, .038, 10), (.34, .02, .070, 15)):
        _rouage(R, ord_, (x, y, H + .007), r, d, .012, (PI / 2, 0, g.random()))
    _montre(R, .24, -.28, H + .06, .055, g)
    O._tour(R, noir, [(.032, 0), (.036, .02), (.026, .045), (.030, .075)], 16, (-.50, -.24, H), fond=False)
    O._tour(R, MB._faience(), [(.04, 0), (.065, .025), (.06, .028)], 20, (.46, -.25, H))
    _cailloux(R, laiton, [(.46 + g.uniform(-.035, .035), -.25 + g.uniform(-.035, .035), H + .022, .007) for _ in range(30)])
    for i, (x, y) in enumerate(((-.80, -.20), (-.74, -.27), (.78, -.24), (.70, .10))):
        h = .10 + .05 * (i % 2)
        _sans_ombre(O._tour(R, M.verre(), [(.04, 0), (.045, .01), (.045, h), (.03, h + .02)], 18, (x, y, H), fond=False))
        _cailloux(R, ord_, [(x + g.uniform(-.025, .025), y + g.uniform(-.025, .025), H + .012 + g.random() * h * .5, .011) for _ in range(20)], 1, False)
        O._tour(R, blond, [(.001, 0), (.034, 0), (.036, .025), (.001, .028)], 14, (x, y, H + h + .012))
    # le filet de sable doré qui tombe de la roue et s'amasse au sol
    sable = M.emissif('filet_sable', (1.0, .50, .04), .7, base=(.7, .4, .05))
    _t(R, sable, [(.40, -.38, H - .09), (.41, -.40, .5), (.40, -.39, .06)], [.0022, .0016, .003], 12, 5, 'filet')
    O._tour(R, sable, [(.085, 0), (.045, .02), (.012, .045), (.001, .048)], 20, (.40, -.39, 0))
    _cailloux(R, sable, [(.40 + g.gauss(0, .045), -.39 + g.gauss(0, .045), .006 + .5 * max(0, .04 - abs(g.gauss(0, .03))), .004) for _ in range(60)])
    _cailloux(R, sable, [(.402 + g.gauss(0, .006), -.392, .06 + i * .029, .0035) for i in range(26)])
    _rouage(R, ord_, (.40, -.33, H - .05), .045, 10, .012, (0, 0, 0))
    # le tabouret haut, un peu tiré
    x, y = -.18, -.72
    vel = MB._velours_rase('cuir_brun', (.16, .045, .010))
    O._tour(R, vel, [(.001, .645), (.14, .648), (.19, .665), (.20, .69), (.17, .725), (.001, .74)], 32, (x, y, 0), nom='assise')
    MB._clous(R, [(x + .197 * math.cos(a), y + .197 * math.sin(a), .668) for a in [TAU * i / 40 for i in range(41)]], .008, .035)
    O._tour(R, bois, [(.001, .61), (.18, .615), (.19, .648)], 28, (x, y, 0))
    for i in range(3):
        a = TAU * i / 3 + .4
        _t(R, bois, [(x + .10 * math.cos(a), y + .10 * math.sin(a), .63), (x + .20 * math.cos(a), y + .20 * math.sin(a), .25), (x + .23 * math.cos(a), y + .23 * math.sin(a), 0)], [.032, .022, .030], 14, 10, 'jambe')
    O._anneau(R, ord_, .182, .02, .022, (x, y, .26), seg=36)
    O._guingois(R, g, .4, 2.1)
    return R


# ---------------------------------------------------------------- 5. la table à cartes

def table_cartes(graine=205, energie=5.0):
    """Table à cartes inclinée (l 1,8) : carte marine et céleste peinte, compas, casiers à rouleaux, lanterne, sphère."""
    g = random.Random(graine)
    R = O._racine('table_cartes')
    bois, ord_ = _bois_vieux(), _or_use()
    laiton = M.metal('laiton')
    L, P = 1.76, 1.06
    z_av, z_ar = .86, 1.17

    def S(u, w, h=0.0):       # point du plateau incliné, u, w dans [-1, 1], h au-dessus
        return V((u * L / 2, w * P / 2, (z_av + z_ar) / 2 + w * (z_ar - z_av) / 2 + h))
    pente = math.atan2(z_ar - z_av, P)
    o = O._boite(R, bois, (L + .08, P / math.cos(pente) + .06, .055), (0, 0, (z_av + z_ar) / 2 - .035), .016, rot=(pente, 0, 0))
    del o
    for u0, u1, w0, w1 in ((-1.05, 1.05, -1.07, -.975), (-1.05, 1.05, .975, 1.06), (-1.05, -.965, -1.0, 1.0), (.965, 1.05, -1.0, 1.0)):
        _t(R, bois, [S(u0, w0 if u1 - u0 > .5 else w0, .012), S(u1 if u1 - u0 > .5 else u0, w0 if u1 - u0 > .5 else w1, .012)], .028, 2, 8, 'rebord')
    _t(R, laiton, [S(-1.03, -1.06, .04), S(1.03, -1.06, .04)], .012, 2, 8, 'butee')
    # la carte : parchemin peint (couleurs par sommet)
    d0 = V((g.random() * 9, g.random() * 9, 0))

    def terre(x, y):
        return noise.noise(V((x * 2.6, y * 2.6, 0)) + d0) + .5 * noise.noise(V((x * 7, y * 7, 3)) + d0) + .25 * noise.noise(V((x * 17, y * 17, 5)))

    def coul(a, b):
        u, w = a * 2 - 1, b * 2 - 1
        x, y = u * .8, w * .45
        t = terre(x, y)
        parch = V((.62, .45, .22))
        c = V((.52, .42, .25))
        if t > .16:
            c = V((.55, .33, .10)) if t < .42 else V((.22, .22, .06))
        elif t > .12:
            c = V((.07, .035, .012))
        elif t > .02:
            c = V((.14, .22, .22))
        else:
            c = parch.lerp(V((.22, .30, .28)), .55)
        if x > .30:      # la moitié céleste
            k = min(1, (x - .30 + .06 * noise.noise(V((y * 7, 0, 0)))) * 14)
            if k > 0:
                c = c.lerp(V((.012, .030, .095)) * (1 + .7 * max(0, noise.noise(V((x * 5, y * 5, 9))))), k)
        bord = max(abs(u), abs(w))
        c *= (1 - .55 * max(0, (bord - .82) / .18) ** 2) * (1 + .18 * noise.noise(V((x * 12, y * 12, 2))))
        return tuple(c)

    def carte(a, b):
        u, w = (a * 2 - 1) * .92, (b * 2 - 1) * .90
        onde = .006 * noise.noise(V((u * 3, w * 3, 7))) + .012 * max(0, a - .93) / .07 * max(0, .3 - b) / .3
        return S(u, w, .008 + onde)
    MB._grille(R, _peint(), carte, 124, 78, 'carte', 80, col=coul)
    encre = M.uni('encre_brune', (.07, .03, .012), .6)
    orv = M.emissif('dorure_carte', (.95, .62, .12), .35, base=(.7, .45, .08), rugo=.25)
    traits = []
    for k in range(-3, 4):
        traits.append(([S(-.92, k * .25, .016), S(.28, k * .25, .016)], .0016, 2))
        traits.append(([S(-.40 + k * .21, -.90, .016), S(-.40 + k * .21, .90, .016)], .0016, 2))
    cu, cw = -.42, -.22
    for i in range(16):
        a = TAU * i / 16
        traits.append(([S(cu, cw, .018), S(cu + math.cos(a) * .50, cw + math.sin(a) * .85, .018)], .0011, 2))
    _lot(R, encre, traits, 3, 'traits')
    for r in (.115, .075):
        _lot(R, encre, [([S(cu + math.cos(a) * r, cw + math.sin(a) * r * 1.65, .02) for a in [TAU * i / 36 for i in range(37)]], .003, 2)], 4, 'rose_vents')
    pts = [S(cu, cw, .024)]
    for i in range(16):
        a = TAU * i / 16 + PI / 2
        r = .16 if i % 4 == 0 else (.095 if i % 2 == 0 else .032)
        pts.append(S(cu + math.cos(a) * r, cw + math.sin(a) * r * 1.65, .022))
    O._maille('rose_etoile', pts, [(0, 1 + i, 1 + (i + 1) % 16) for i in range(16)], orv, R, lisse=False)
    _lot(R, M.uni('encre_rouge', (.35, .02, .01), .5), [([S(x, y, .022) for x, y in ((-.80, .55), (-.62, .38), (-.55, .10), (-.40, .02), (-.18, .22), (-.02, -.18), (.14, -.30), (.22, -.55))], .0045, 60)], 4, 'route')
    # constellations
    for amas in (((.48, .55), (.58, .38), (.66, .46), (.78, .30), (.74, .62)), ((.44, -.20), (.56, -.05), (.62, -.35), (.75, -.28), (.86, -.52)), ((.46, -.66), (.58, -.72), (.66, -.58))):
        _lot(R, orv, [([S(*amas[i], .018), S(*amas[i + 1], .018)], .0022, 2) for i in range(len(amas) - 1)], 4, 'constellation')
        for u, w in amas:
            c = S(u, w, .022)
            r = g.uniform(.018, .032)
            v = [c + V((math.cos(TAU * i / 8) * (r if i % 2 == 0 else r * .35), math.sin(TAU * i / 8) * (r if i % 2 == 0 else r * .35), 0)) for i in range(8)] + [c + V((0, 0, .008))]
            O._maille('astre', v, [(i, (i + 1) % 8, 8) for i in range(8)], orv, R, lisse=False)
    _cailloux(R, orv, [(*S(g.uniform(.34, .90), g.uniform(-.86, .84), .012), g.uniform(.003, .007)) for _ in range(70)])
    # compas à pointes sèches, règle, loupe, presse-papiers
    a, b, c = S(-.08, .46, .03), S(.10, .02, .03), S(.22, .50, .03)
    tete = S(.05, .42, .17)
    for p in (a, b):
        _t(R, laiton, [tete, tete.lerp(p, .55) + V((0, 0, .02)), p], [.014, .010, .002], 10, 8, 'branche')
    O._sphere(R, ord_, .030, tuple(tete), 14, 8)
    _t(R, ord_, [tete, tete + V((0, .01, .07))], [.010, .007], 2, 8, 'poignee')
    O._boite(R, _bois_blond(), (.62, .055, .012), tuple(S(.04, -.70, .03)), .003, 1, rot=(pente, 0, .10))
    for i in range(25):
        p = S(.04, -.70, .037) + V((-.29 + i * .024, -.29 * .10 * 0 + (-.29 + i * .024) * .10 - .018, 0))
        O._boite(R, encre, (.003, .018 if i % 5 == 0 else .010, .002), tuple(p), 0, 1, rot=(pente, 0, .10))
    for u, w in ((-.86, .80), (.86, .82), (-.88, -.78)):
        O._tour(R, ord_, [(.045, 0), (.048, .02), (.022, .035), (.030, .055), (.020, .075), (.001, .08)], 20, tuple(S(u, w, .004)))
    # un bout de carte qui pend sur la droite
    def pend(a, b):
        y = -.34 + a * .42 + .02 * math.sin(b * 6) * a
        if b < .18:
            p = S(.80 + b / .18 * .22, y / (P / 2), .03)
        else:
            k = (b - .18) / .82
            p = S(1.02, y / (P / 2), .03) + V((.09 * math.sin(k * 1.8), 0, -.46 * k))
        return p
    MB._grille(R, _peint(), pend, 20, 30, 'parchemin', 80, col=lambda a, b: tuple(V((.60, .42, .19)) * (1 + .3 * noise.noise(V((a * 6, b * 9, 1))) - .35 * (b > .93 or a < .05 or a > .95) - .6 * (abs(noise.noise(V((a * 3, b * 4, 5)))) < .04))))
    _t(R, _bois_blond(), [pend(-.08, 1.0), pend(1.08, 1.0)], .024, 2, 10, 'baton')
    # piètement : quatre pieds tournés, traverses, casiers à rouleaux
    for sx in (-1, 1):
        for sy, zt in ((-1, z_av), (1, z_ar)):
            x, y = sx * .76, sy * .40
            zt2 = (z_av + z_ar) / 2 + (y / (P / 2)) * (z_ar - z_av) / 2 - .06
            h = zt2
            O._tour(R, bois, [(.045, 0), (.062, .04), (.040, .08), (.030, .11), (.075, .22), (.050, .30), (.028, .36), (.032, h * .62), (.060, h * .70), (.040, h * .74), (.055, h * .78), (.055, h)], 20, (x, y, 0), nom='pied')
            O._sphere(R, ord_, .060, (x, y, h * .70), 16, 8, (1, 1, .35))
    for s in (-1, 1):
        _t(R, bois, [(s * .76, -.40, .16), (s * .76, .40, .16)], .030, 2, 8, 'traverse')
    _t(R, bois, [(-.76, 0, .16), (.76, 0, .16)], .036, 2, 10, 'entretoise')
    O._boite(R, bois, (1.44, .74, .035), (0, .02, .40), .008)
    O._boite(R, bois, (1.44, .74, .035), (0, .02, .66), .008)
    for i in range(7):
        x = -.72 + i * .24
        O._boite(R, bois, (.022, .72, .25), (x, .02, .53), .004, 1)
    parch = M.uni('parchemin', (.62, .44, .21), .75, 0, .6, 60)
    rouge = M.uni('ruban_rouge', (.28, .015, .012), .6)
    for i in range(6):
        for z, n in ((.47, g.randrange(2, 4)), (.54, g.randrange(0, 2))):
            for k in range(n):
                x = -.64 + i * .24 + (k - (n - 1) / 2) * .072
                y0 = -.38 - g.uniform(0, .14)
                r = g.uniform(.028, .036)
                O._tour(R, parch, [(r * .35, .03), (r * .40, 0), (r, .004), (r, .62), (r * .4, .62)], 16, (x, y0 + .62, z), rot=(PI / 2, 0, 0), fond=False, nom='rouleau')
                _lot(R, encre, [([(x + math.cos(t) * r * (1 - t / 22), y0 - .004, z + math.sin(t) * r * (1 - t / 22)) for t in [j * .55 for j in range(22)]], .0022, 2)], 3, 'spirale')
                if g.random() < .5:
                    O._anneau(R, rouge, r + .002, .018, .005, (x, y0 + .08, z), (PI / 2, 0, 0), 16)
    for i in range(7):        # des livres et une caisse sur le bas
        pass
    # la lanterne sur son bras et la sphère armillaire
    x, y = -.80, .50
    _t(R, ord_, [(x, y, z_ar), (x, y, 1.72), (x + .05, y - .04, 1.82), (x + .22, y - .16, 1.80), (x + .24, y - .18, 1.72)], .016, 30, 8, 'potence')
    _lot(R, ord_, [([(x + .0, y, 1.62), (x + .10, y - .07, 1.66), (x + .10, y - .08, 1.74), (x + .06, y - .05, 1.73)], .008, 20)], 5, 'volute')
    c = V((x + .24, y - .18, 1.56))
    for i in range(6):
        q = TAU * i / 6
        _t(R, ord_, [c + V((.062 * math.cos(q), .062 * math.sin(q), -.08)), c + V((.080 * math.cos(q), .080 * math.sin(q), .07))], .007, 2, 5, 'montant')
    _sans_ombre(O._tour(R, M.emissif('lanterne', (1.0, .52, .12), 5.0, base=(.5, .25, .05)), [(.052, -.07), (.066, .065)], 6, tuple(c), fond=False, angle=20))
    O._tour(R, ord_, [(.105, .065), (.085, .09), (.035, .13), (.014, .15), (.022, .165), (.001, .17)], 6, tuple(c), angle=20)
    O._tour(R, ord_, [(.001, -.14), (.03, -.12), (.07, -.085), (.072, -.07)], 6, tuple(c), angle=20)
    O._lampe_point(R, tuple(c), energie, (1.0, .55, .18), 'bougies', .06)
    O._vide(R, 'flamme', tuple(c + V((0, 0, -.035))), .075, 'bougies')
    sp = O.armillaire(graine=11, rayon=.15)
    O._attacher(sp, R)
    p = S(.74, .70, .005)
    _disque(R, bois, .14, p.z - .04, p.z + .03, p.x, p.y)
    sp.location = (p.x, p.y, p.z + .03)
    O._guingois(R, g, .35, 1.7)
    return R


# ---------------------------------------------------------------- 6. l'escalier de bibliothèque

def colimacon(graine=206, energie=4.0):
    """Escalier de bibliothèque en colimaçon (h 3,4) : marches en éventail chargées de livres, rampe à volutes, palier à lanterne, roulettes."""
    g = random.Random(graine)
    R = O._racine('colimacon')
    bois, blond, ord_ = _bois_vieux(), _bois_blond(), _or_use()
    laiton = M.metal('laiton')
    ri, ro = .09, .86
    n, hm = 13, .172
    A = math.radians(24)
    a0 = math.radians(-118)
    noir = M.uni('fonte_noire', (.03, .022, .016), .4, .8, .4, 30)

    def P(a, r, z):
        return V((r * math.cos(a), r * math.sin(a), z))
    # le socle roulant
    _disque(R, bois, ro + .06, .09, .15, seg=48)
    O._anneau(R, ord_, ro + .065, .035, .025, (0, 0, .12), seg=56)
    for i in range(5):
        a = TAU * i / 5 + .3
        c = P(a, ro - .06, .055)
        O._tour(R, noir, [(.001, -.022), (.04, -.024), (.055, -.012), (.055, .012), (.04, .024), (.001, .022)], 18, tuple(c), rot=(PI / 2, 0, a), nom='roulette')
        _lot(R, ord_, [([c + P(a + PI / 2, .03, 0), c + P(a + PI / 2, .025, .05), c + V((0, 0, .06))], .009, 8), ([c - P(a + PI / 2, .03, 0), c - P(a + PI / 2, .025, -.05), c + V((0, 0, .06))], .009, 8)], 5, 'chape')
    ht = .15 + n * hm
    # le noyau
    O._tour(R, bois, [(.11, .15), (.12, .22), (.085, .28)] + [(r, .28 + i * hm) for i in range(1, n) for r in (.075, .095, .075)] + [(.08, ht + .02), (.11, ht + .06), (.06, ht + .10), (.045, ht + 1.02), (.07, ht + 1.05)], 24, nom='noyau')
    O._sphere(R, ord_, .085, (0, 0, ht + 1.12), 20, 10)
    O._tour(R, ord_, [(.03, 0), (.045, .03), (.012, .06), (.001, .14)], 12, (0, 0, ht + 1.18))
    rampe = []
    balustres = []
    filets = []
    for i in range(n):
        z = .15 + (i + 1) * hm
        a = a0 + i * A
        arc_ = [P(a + A * 1.16 * k / 7, ro + .012 * math.sin(k * PI / 7), 0) for k in range(8)]
        _dalle(R, blond, [(p.x, p.y) for p in (P(a, ri, 0), *arc_, P(a + A * 1.16, ri, 0))], z - .06, z, .016, 'marche')
        _lot(R, laiton, [([P(a, ri + .02, z - .006), P(a, ro, z - .006)], .011, 2)], 6, 'nez')
        _t(R, bois, [P(a + .04, ri, z - .17), P(a + .06, ro * .45, z - .075), P(a + .06, ro * .9, z - .058)], [.035, .030, .016], 10, 8, 'console')
        am = a + A * .55
        balustres.append(am)
        pb = P(am, ro - .045, z)
        O._tour(R, ord_, [(.020, 0), (.032, .03), (.013, .08), (.023, .40), (.038, .45), (.013, .52), (.014, .80), (.026, .86)], 10, tuple(pb), nom='barreau')
        _etoile(R, ord_, tuple(P(a + A * .58, ro + .035, z - .085)), .048, .014)
        # volute de fer entre deux barreaux
        pts = []
        for k in range(30):
            u = k / 29
            q = -PI / 2 + u * TAU * 1.5
            rr = .095 * (1 - .68 * u)
            pts.append(P(am + A * .52 + rr * math.cos(q) / ro, ro - .045, z + .36 + hm * .5 + rr * math.sin(q) * 1.25))
        filets.append((pts, .0065, 2))
        filets.append(([P(am + A * .52, ro - .045, z + .36 + hm * .5 - .12), P(am + A * .62, ro - .045, z + .19), P(am + A, ro - .045, z + .20)], .0065, 8))
        rampe.append(P(am, ro - .045, z + .88))
        # contremarche ajourée
        filets.append(([P(a + .015, ri + .10 + k * .06, z - hm + .02 + .07 * math.sin(k * PI / 3) ** 2) for k in range(12)], .006, 24))
    d = [rampe[0] + V((.10, -.06, -.16))] + rampe + [P(a0 + n * A + .15, ro - .045, ht + .90)]
    _t(R, bois, d, .048, 140, 10, 'main_courante')
    _lot(R, ord_, [([p + V((0, 0, .031)) for p in d], .008, 100)], 5, 'filet')
    pts = []
    c = d[0]
    for k in range(26):
        u = k / 25
        q = PI / 2 + u * TAU * 1.4
        rr = .10 * (1 - .6 * u)
        pts.append(c + V((0, 0, -.10)) + P(a0 - PI / 2, rr * math.cos(q), rr * math.sin(q)))
    _t(R, bois, pts, [.034, .028, .015], 40, 10, 'crosse')
    _lot(R, ord_, filets, 5, 'ferronnerie')
    # le limon : un ruban de bois qui porte le bout des marches

    def limon(u, v):
        k = u * n * 1.0
        a = a0 + k * A
        z = .15 + k * hm + .015 - .155 * v
        return P(a, ro + .004 + .012 * math.sin(v * PI), max(.15, z))
    MB._grille(R, bois, limon, 90, 3, 'limon', 40)
    for v_ in (0.0, 1.0):
        _t(R, ord_ if not v_ else bois, [limon(i / 60, v_) for i in range(61)], .016 if v_ else .010, 90, 6, 'bord_limon')
    # le palier, sa rambarde et la lanterne
    a = a0 + n * A
    sect = [P(a + math.radians(105) * k / 14, ro, 0) for k in range(15)]
    _dalle(R, blond, [(0, 0)] + [(p.x, p.y) for p in sect], ht - .02, ht + .035, .012, 'palier')
    _t(R, bois, [P(p_, ro, ht) for p_ in [a + math.radians(105) * k / 14 for k in range(15)]], .030, 30, 8, 'bord')
    for k in range(1, 7):
        aa = a + math.radians(105) * k / 6.2
        O._tour(R, noir, [(.016, 0), (.024, .03), (.010, .08), (.018, .40), (.028, .45), (.010, .52), (.011, .86), (.020, .90)], 10, tuple(P(aa, ro - .03, ht + .035)), nom='barreau')
        pts = [P(aa - .11 + .055 * math.cos(q) * (1 - q / 11), ro - .03, ht + .50 + .09 * math.sin(q) * (1 - q / 11)) for q in [j * .45 for j in range(20)]]
        _lot(R, noir, [(pts, .0065, 2)], 5, 'ferronnerie')
    _t(R, bois, [P(a + math.radians(105) * k / 10, ro - .03, ht + .96) for k in range(11)], .034, 30, 10, 'main_courante')
    for z in (ht + .15,):
        _t(R, noir, [P(a + math.radians(105) * k / 10, ro - .03, z) for k in range(11)], .010, 20, 6, 'lisse')
    p0 = P(a + math.radians(100), ro - .03, ht + .96)
    _t(R, ord_, [p0, p0 + V((0, 0, .42)), p0 + V((p0.x * .12, p0.y * .12, .52)), p0 + V((p0.x * .24, p0.y * .24, .46))], .014, 24, 8, 'potence')
    c = p0 + V((p0.x * .24, p0.y * .24, .28))
    _t(R, ord_, [c + V((0, 0, .18)), c + V((0, 0, .12))], .005, 2, 4, 'anneau')
    for i in range(6):
        q = TAU * i / 6
        _t(R, ord_, [c + V((.06 * math.cos(q), .06 * math.sin(q), -.09)), c + V((.078 * math.cos(q), .078 * math.sin(q), .07))], .007, 2, 5, 'montant')
    _sans_ombre(O._tour(R, M.emissif('lanterne', (1.0, .52, .12), 5.0, base=(.5, .25, .05)), [(.050, -.08), (.065, .065)], 6, tuple(c), fond=False, angle=20))
    O._tour(R, ord_, [(.10, .065), (.08, .09), (.03, .13), (.012, .15), (.001, .16)], 6, tuple(c), angle=20)
    O._tour(R, ord_, [(.001, -.17), (.03, -.13), (.068, -.09)], 6, tuple(c), angle=20)
    O._lampe_point(R, tuple(c), energie * 1.5, (1.0, .55, .18), 'bougies', .07)
    O._vide(R, 'flamme', tuple(c + V((0, 0, -.04))), .08, 'bougies')
    # les livres : piles sur les marches, au pied, et un ouvert
    teintes = [(.22, .018, .012), (.018, .085, .062), (.025, .040, .13), (.20, .085, .018), (.095, .015, .055), (.28, .17, .05), (.012, .13, .16), (.36, .13, .012)]
    covers = [M.uni('reliure%d' % i, c, .45, 0, .4, 70, Coat_Weight=.15) for i, c in enumerate(teintes)]
    pages = M.uni('tranche', (.62, .50, .30), .8, 0, .6, 200)

    def pile(x, y, z, nb, k=1.0):
        for i in range(nb):
            w, p, e = g.uniform(.15, .23) * k, g.uniform(.11, .16) * k, g.uniform(.028, .052)
            rz = g.uniform(-.5, .5)
            m_ = covers[g.randrange(len(covers))]
            mx = Matrix.Rotation(rz, 4, 'Z')
            O._boite(R, pages, (w - .012, p - .010, e - .010), (x, y, z + e / 2), .002, 1, rot=(0, 0, rz))
            for dz in (.003, e - .003):
                O._boite(R, m_, (w, p, .007), (x, y, z + dz), .002, 1, rot=(0, 0, rz))
            dos = mx @ V((-w / 2 + .004, 0, 0))
            O._boite(R, m_, (.012, p, e), (x + dos.x, y + dos.y, z + e / 2), .005, 1, rot=(0, 0, rz))
            for dy in (-p * .32, p * .32):
                q = mx @ V((-w / 2 - .003, dy, 0))
                O._boite(R, ord_, (.004, .008, e), (x + q.x, y + q.y, z + e / 2), .001, 1, rot=(0, 0, rz))
            z += e
    for i, nb, r in ((0, 5, .58), (1, 3, .40), (2, 2, .66), (3, 5, .50), (4, 3, .66), (5, 2, .68), (6, 4, .45), (7, 2, .64), (8, 5, .56), (10, 3, .52), (11, 4, .62)):
        p = P(a0 + i * A + A * .62, r, 0)
        pile(p.x, p.y, .15 + (i + 1) * hm, nb, .95)
    for x, y, nb in ((.35, -.72, 7), (.62, -.55, 4), (-.75, .15, 5), (-.52, -.62, 3)):
        pile(x, y, .15, nb)
    p = P(a0 + A * 2.6, .55, .15 + 3 * hm)
    papier = M.uni('page', (.72, .60, .38), .75, 0, .3, 120)
    for s in (-1, 1):
        MB._grille(R, papier, lambda u, v, s=s: p + V((s * u * .15, (v - .5) * .20, .016 + .035 * math.sin(u * PI * .8) * (1 - u * .4))), 8, 4, 'page', 80)
    _lot(R, covers[0], [([p + V((-.16, -.11, .008)), p + V((.16, -.11, .008))], .006, 2), ([p + V((-.16, .11, .008)), p + V((.16, .11, .008))], .006, 2)], 5, 'couverture')
    p = P(a0 + A * 5.5, .46, .15 + 6 * hm)
    O._tour(R, ord_, [(.05, 0), (.055, .01), (.015, .022), (.012, .05), (.03, .06)], 16, tuple(p))
    O._cierge(R, (p.x, p.y, p.z + .055), .022, .10, g, .8)
    O._guingois(R, g, .35, 3.4)
    return R


# ---------------------------------------------------------------- 7. le vaisselier penché

def vaisselier(graine=207):
    """Vaisselier de cuisine penché (l 1,6, h 2,6), bleu canard écaillé : assiettes, tasses pendues, cuivres, bocaux, herbes."""
    g = random.Random(graine)
    R = O._racine('vaisselier')
    bleu, blond, ord_ = _bleu_ecaille(), _bois_blond(), _or_use()
    laiton = M.metal('laiton')
    cu = MB._cuivre()
    creme = _patine('creme', ((.34, (.30, .20, .09)), (.46, (.68, .58, .36)), (.75, (.78, .68, .46))), 5, rugo=.5)
    L = 1.52
    # le bas
    O._boite(R, bleu, (L, .54, .76), (0, 0, .52), .022)
    for s in (-1, 1):
        for y in (-.22, .20):
            O._tour(R, bleu, [(.04, 0), (.075, .04), (.068, .09), (.045, .11), (.062, .14)], 18, (s * .68, y, 0), nom='pied')
    _dalle(R, blond, [(-L / 2 - .07, -.33), (L / 2 + .07, -.33), (L / 2 + .07, .28), (-L / 2 - .07, .28)], .90, .955, .018, 'plan')
    _t(R, bleu, [(-L / 2 - .02, -.28, .885), (L / 2 + .02, -.28, .885)], .022, 2, 10, 'gorge')
    MB._prisme(R, bleu, [(-.70, .145)] + [(x, .085 - .045 * abs(math.sin(x * PI / .35))) for x in [-.64 + 1.28 * i / 48 for i in range(49)]] + [(.70, .145)], -.28, -.23, .008, nom='tablier')
    noir = M.uni('creux', (.008, .005, .004), .9)
    for i, x in enumerate((-.50, 0, .50)):
        MB._tiroir(R, x, -.275 - (.06 if i == 2 else 0), .80, .44, .13, 'acajou', False)
        O._boite(R, bleu, (.40, .012, .095), (x, -.305 - (.06 if i == 2 else 0), .80), .004, 1)
        for s in (-1, 1):
            O._tour(R, MB._faience(), [(.016, 0), (.012, .012), (.028, .028), (.018, .040), (.001, .043)], 14, (x + s * .11, -.312 - (.06 if i == 2 else 0), .80), rot=(PI / 2, 0, 0), nom='bouton')
        # porte à coeur ajouré
        O._boite(R, bleu, (.46, .032, .54), (x, -.278, .44), .010)
        MB._profil(R, bleu, [(x - .18, .21), (x + .18, .21), (x + .18, .67), (x - .18, .67)], MB._section(.035, .030, -.292), True)
        coeur = [(x + .085 * (math.sin(t) ** 3), .47 + .075 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16) for t in [TAU * k / 40 for k in range(40)]]
        MB._prisme(R, noir, coeur, -.298, -.294, 0)
        _lot(R, ord_, [([(a, -.300, b_) for a, b_ in coeur + coeur[:1]], .006, 2)], 5, 'liseré')
        s = 1 if i == 0 else -1
        O._tour(R, MB._faience(), [(.014, 0), (.010, .012), (.024, .026), (.015, .036), (.001, .04)], 14, (x + s * .17, -.296, .45), rot=(PI / 2, 0, 0), nom='bouton')
        for z in (.27, .61):
            _t(R, laiton, [(x - s * .225, -.30, z - .045), (x - s * .225, -.30, z + .045)], .011, 2, 8, 'paumelle')
    # le haut : joues chantournées, fond de planches, trois tablettes
    def joue(s):
        pts = [(-.24, .955), (-.24, 1.12), (-.13, 1.24), (-.12, 1.45), (-.21, 1.60), (-.22, 1.72), (-.14, 1.86), (-.14, 2.06), (-.23, 2.20), (-.23, 2.34), (.06, 2.34), (.22, 2.34), (.22, .955)]
        e = O._racine('joue')
        O._attacher(e, R)
        e.location = (s * (L / 2 - .02), 0, 0)
        e.rotation_euler = (0, 0, PI / 2)
        MB._prisme(e, bleu, pts, -.032, .032, .012)
    joue(-1)
    joue(1)
    for i in range(9):
        x = -L / 2 + .06 + i * (L - .12) / 8.6
        O._boite(R, creme, ((L - .12) / 9 - .002, .025, 1.40), (x + .012, .20, 1.655), .008, 1)
    for z, prof in ((1.36, .34), (1.74, .34), (2.12, .34)):
        _dalle(R, bleu, [(-L / 2, .21 - prof), (L / 2, .21 - prof), (L / 2, .21), (-L / 2, .21)], z - .03, z, .008, 'tablette')
        _t(R, ord_, [(-L / 2 + .03, -.125, z + .028), (L / 2 - .03, -.125, z + .028)], .007, 2, 6, 'retenue')
    corn = [(x, 2.42 + .17 * math.exp(-(x / .30) ** 2) + .03 * math.cos(x * 9)) for x in [-.80 + 1.60 * i / 56 for i in range(57)]]
    MB._prisme(R, bleu, [(-.76, 2.30)] + corn[1:-1] + [(.76, 2.30)], -.19, -.13, .012, nom='fronton')
    _t(R, bleu, [(x, -.18, z) for x, z in corn], .040, 90, 10, 'corniche')
    _dalle(R, bleu, [(-L / 2 - .04, -.25), (L / 2 + .04, -.25), (L / 2 + .04, .22), (-L / 2 - .04, .22)], 2.32, 2.37, .012, 'ciel')
    _etoile(R, ord_, (0, -.205, 2.45), .085, .025)
    for s in (-1, 1):
        pts = []
        for i in range(24):
            u = i / 23
            q = PI / 2 + s * PI / 2 + s * u * TAU * 1.25
            rr = .10 * (1 - .7 * u)
            pts.append((s * .30 + rr * math.cos(q), -.198, 2.43 + rr * math.sin(q)))
        _lot(R, ord_, [(pts, .011, 2)], 6, 'volute')
        _feuillage(R, ord_, [(V((s * x, -.20, z)), (s, 0, b_), (0, -1, 0), .14, .06, .25, True) for x, z, b_ in ((.10, 2.44, .5), (.42, 2.41, .2), (.55, 2.40, -.1))])
    # assiettes dressées, peintes d'un décor bleu et or
    def assiette(x, y, z, r, sorte):
        def c(t, i):
            base = (.72, .64, .45)
            if i in (2,):
                return (.015, .06, .24)
            if i == 3:
                return (.55, .34, .05) if sorte else base
            if i == 4:
                return (.015, .06, .24) if int(t / TAU * 24) % 2 else base
            if i in (6, 7):
                k = int(t / TAU * 16)
                return (.02, .08, .28) if (k % 2 == 0) == (i == 6) else ((.35, .02, .02) if sorte == 2 else base)
            return base
        prof = [(.001, .012), (r * .25, .012), (r * .36, .012), (r * .40, .012), (r * .50, .012), (r * .58, .012), (r * .66, .012), (r * .76, .020), (r * .90, .030), (r, .036), (r * .98, .028), (r * .6, .0), (.001, 0)]
        O._tour(R, _peint(), prof, 32, (x, y, z + r), rot=(PI / 2 - .12, 0, 0), col=c, nom='assiette', angle=50)
    for i, (x, r, s) in enumerate(((-.54, .15, 1), (-.20, .17, 2), (.16, .15, 0), (.50, .165, 1))):
        assiette(x, .14, 1.742, r, s)
    for x, r, s in ((-.58, .11, 0), (.55, .12, 2)):
        assiette(x, .15, 1.362, r, s)
    emaux = [M.uni('tasse%d' % i, c, .12, 0, .1, 8, Coat_Weight=.8) for i, c in enumerate(((.02, .07, .26), (.72, .62, .40), (.40, .04, .03), (.55, .30, .02), (.03, .18, .14)))]

    def tasse(p, mat, penche):
        e = O._racine('tasse_pose')
        O._attacher(e, R)
        e.location = p
        e.rotation_euler = (penche * .5, penche, g.uniform(-.6, .6))
        O._tour(e, mat, [(.030, -.115), (.038, -.108), (.050, -.075), (.056, -.035), (.052, -.032), (.046, -.07), (.028, -.10)], 20, fond=False)
        O._tour(e, mat, [(.001, -.104), (.030, -.115)], 20)
        _t(e, mat, [(0, 0, -.002), (.012, 0, -.032), (.050, 0, -.052)], .008, 10, 6, 'anse')
        _t(e, ord_, [(-.056, 0, -.035), (0, -.056, -.035), (.056, 0, -.035), (0, .056, -.035), (-.056, 0, -.035)], .004, 24, 4, 'or')
    for i, x in enumerate((-.62, -.44, -.26, -.08, .10, .28, .46, .63)):
        z = 2.085
        _t(R, laiton, [(x, -.09, z), (x, -.10, z - .028), (x, -.115, z - .022)], .004, 8, 5, 'crochet')
        if i != 5:
            tasse(V((x, -.10, z - .025)), emaux[(i * 2) % 5], g.uniform(-.25, .25))
    # théières et casseroles de cuivre
    def theiere(x, y, z, k, mat):
        O._tour(R, mat, [(.05 * k, 0), (.06 * k, .012 * k), (.115 * k, .06 * k), (.12 * k, .10 * k), (.085 * k, .16 * k), (.05 * k, .175 * k)], 28, (x, y, z), nom='theiere')
        O._tour(R, mat, [(.058 * k, 0), (.04 * k, .022 * k), (.010 * k, .03 * k), (.022 * k, .055 * k), (.001, .062 * k)], 20, (x, y, z + .173 * k))
        _t(R, mat, [(x + .10 * k, y, z + .06 * k), (x + .17 * k, y, z + .09 * k), (x + .17 * k, y, z + .17 * k), (x + .215 * k, y, z + .19 * k)], [.027 * k, .016 * k, .010 * k], 16, 10, 'bec')
        _t(R, mat, [(x - .09 * k, y, z + .15 * k), (x - .18 * k, y, z + .16 * k), (x - .18 * k, y, z + .06 * k), (x - .10 * k, y, z + .04 * k)], .013 * k, 20, 8, 'anse')
    theiere(-.40, -.06, .955, 1.25, cu)
    theiere(-.06, .04, 1.36, 1.0, emaux[0])
    theiere(.27, -.10, .955, .8, emaux[1])
    theiere(.46, .02, 2.37, 1.1, cu)
    for x, r, h in ((-.52, .11, .14), (-.24, .08, .11)):
        O._tour(R, cu, [(r * .85, 0), (r, .015), (r, h), (r * 1.08, h + .012), (r * .95, h + .012), (r * .94, .02)], 28, (x, .02, 2.37), fond=True)
        _t(R, laiton, [(x - r, .02, 2.37 + h * .75), (x - r - .14, -.02, 2.37 + h * .9)], [.012, .016], 2, 8, 'queue')
    # bocaux et pot de cuillères
    verre = M.verre()
    liege = M.uni('liege', (.35, .18, .06), .9, 0, 1.0, 120)
    for x, y, z, r, h, coul in ((.20, .03, 1.36, .062, .20, (.55, .09, .02)), (.35, -.01, 1.36, .050, .15, (.12, .22, .02)), (-.40, .02, 1.36, .055, .17, (.75, .38, .03)),
                                (-.26, .0, 1.36, .046, .22, (.20, .05, .14)), (.50, -.06, .955, .07, .19, (.70, .45, .10))):
        _sans_ombre(O._tour(R, verre, [(r, 0), (r, h * .8), (r * .72, h * .9), (r * .72, h)], 20, (x, y, z), fond=False))
        _cailloux(R, M.uni('grain%d' % int(coul[0] * 99), coul, .6, 0, .5, 60), [(x + g.uniform(-.68, .68) * r, y + g.uniform(-.68, .68) * r, z + .015 + g.random() * h * .55, .017) for _ in range(30)], 1, False)
        O._tour(R, liege, [(.001, 0), (r * .70, 0), (r * .78, .03), (.001, .033)], 14, (x, y, z + h - .008))
        _t(R, M.emissif('reflet', (.75, .85, 1.0), .6), [(x - r * .72, y - r * .72, z + h * .12), (x - r * .74, y - r * .74, z + h * .72)], .0022, 2, 4, 'reflet')
    x, y = .62, -.09
    O._tour(R, emaux[3], [(.055, 0), (.075, .05), (.065, .15), (.072, .165), (.060, .165)], 24, (x, y, .955))
    for i in range(6):
        a = g.uniform(-.5, .5)
        b_ = V((x + g.uniform(-.03, .03), y + g.uniform(-.03, .03), 1.02))
        t = b_ + V((math.sin(a) * .22, g.uniform(-.05, .02), .24 + g.uniform(-.02, .05)))
        _t(R, blond, [b_, t], .009, 2, 7, 'cuillere')
        O._sphere(R, blond, .026, tuple(t), 10, 6, (1, .35, 1.4))
    # le pain, la planche et des pommes
    _dalle(R, blond, [(-.05, -.30), (.16, -.30), (.16, -.14), (-.05, -.14)], .955, .975, .006, 'planche')
    O._sphere(R, _patine('croute', ((.4, (.18, .055, .010)), (.6, (.45, .20, .05)), (.75, (.68, .44, .18))), 14, rugo=.75, vernis=0), 1.0, (.055, -.22, 1.02), 24, 14, (.11, .075, .052))
    pom = M.uni('pomme', (.45, .05, .02), .25, 0, .3, 30, Coat_Weight=.5)
    for x, y, z in ((-.66, -.14, 1.0), (-.58, -.20, 1.0), (-.60, -.09, 1.0), (-.615, -.15, 1.07)):
        O._sphere(R, pom, .046, (x, y, z), 16, 10, (1, 1, .92))
        _t(R, blond, [(x, y, z + .035), (x + .01, y, z + .062)], .0035, 2, 4, 'queue')
    # les herbes pendues et le torchon
    vert = [M.uni('herbe%d' % i, c, .8) for i, c in enumerate(((.16, .17, .06), (.09, .14, .04), (.28, .12, .14)))]
    for k, x in enumerate((-.84, -.83, .84)):
        y = -.17 + .16 * (k == 1)
        top = V((x, y, 2.22 - .05 * k))
        _t(R, blond, [top + V((0, 0, .06)), top], .004, 2, 4, 'ficelle')
        O._anneau(R, M.uni('ruban_rouge', (.28, .015, .012), .6), .022, .022, .008, tuple(top), seg=14)
        lst = []
        tiges = []
        for i in range(16):
            bout = top + V((g.uniform(-.09, .09), g.uniform(-.07, .05), -g.uniform(.22, .40)))
            tiges.append(([top, (top + bout) / 2 + V((0, 0, .02)), bout], .0028, 6))
            for j in range(4):
                p = top.lerp(bout, .45 + .18 * j)
                lst.append((p, (g.uniform(-1, 1), g.uniform(-1, 1), -.7), (0, -1, 0), .07, .022, .2))
        _lot(R, vert[k], tiges, 4, 'tiges')
        _feuillage(R, vert[k], lst, 'herbes')

    def torchon(u, v):
        x = .17 + u * .26 + .012 * math.sin(v * 7)
        return V((x, -.345 - .018 * math.sin(u * 14) * v - .004, .945 - v * .40 - .03 * math.sin(u * PI) * v)) if v > .04 else V((x, -.345 + (.04 - v) * 2, .962))
    MB._grille(R, _peint(), torchon, 30, 40, 'torchon', 80, col=lambda u, v: (.45, .03, .02) if .74 < v < .80 or .84 < v < .87 else (.72, .64, .45))
    O._guingois(R, g, .5, 2.6)
    # il penche franchement
    for o in R.children_recursive:
        if o.type == 'MESH' and o.parent == R:
            mx = o.matrix_basis
            mi = mx.inverted()
            for s in o.data.vertices:
                p = mx @ s.co
                p.x += .055 * (p.z / 2.5) ** 2 * 2.5
                s.co = mi @ p
        elif o.parent == R:
            o.location.x += .055 * (o.location.z / 2.5) ** 2 * 2.5
    return R


# ---------------------------------------------------------------- 8. la cage-palais

def cage_oiseaux(graine=208):
    """Cage à oiseaux en palais à coupoles (h 2,3), sur pied tourné à trois pattes ; porte ouverte, balançoire, plumes bleues."""
    g = random.Random(graine)
    R = O._racine('cage_oiseaux')
    ord_, laiton = _or_use(), M.metal('laiton')
    bois = _bois_vieux()
    z0 = .92
    # le pied
    O._tour(R, ord_, [(.06, .30), (.085, .34), (.05, .38), (.035, .44), (.075, .54), (.06, .60), (.028, .68), (.024, .80), (.045, .84), (.03, .87), (.09, .90), (.11, .915)], 24, nom='fut')
    for i in range(3):
        a = TAU * i / 3 - PI / 2
        d = V((math.cos(a), math.sin(a), 0))
        up = V((0, 0, 1))
        _t(R, ord_, [up * .36 + d * .03, d * .17 + up * .36, d * .24 + up * .20, d * .30 + up * .05, d * .40 + up * .035], [.035, .042, .030, .024, .028], 24, 10, 'patte')
        pts = [d * .40 + up * .07 + (d * math.cos(q) + up * math.sin(q)) * .04 * (1 - .6 * k / 15) for k, q in ((k, -PI / 2 + k * .45) for k in range(16))]
        _t(R, ord_, pts, [.024, .016, .007], 24, 8, 'volute')
        pts = [d * .16 + up * .50 + (d * math.cos(q) + up * math.sin(q)) * .10 * (1 - .7 * k / 21) for k, q in ((k, PI + k * .4) for k in range(22))]
        _t(R, ord_, pts, [.012, .008, .004], 30, 6, 'volute')
        _t(R, ord_, [up * .62 + d * .04, d * .10 + up * .58, d * .06 + up * .50], .010, 12, 6, 'lien')
    # le plateau festonné et son tiroir
    O._tour(R, bois, [(.001, z0 - .01), (.44, z0 - .005), (.47, z0 + .03), (.455, z0 + .085), (.48, z0 + .105), (.44, z0 + .12), (.001, z0 + .12)], 48, nom='bac')
    for z, r in ((z0 + .02, .47), (z0 + .11, .475)):
        O._anneau(R, ord_, r, .016, .016, (0, 0, z), seg=56)
    _lot(R, ord_, [([((.463 - .0) * math.cos(a), .463 * math.sin(a), z0 + .062 + .028 * abs(math.sin(a * 12))) for a in [TAU * i / 192 for i in range(193)]], .0065, 2)], 5, 'feston')
    O._tour(R, MB._faience(), [(.013, 0), (.009, .01), (.022, .025), (.001, .032)], 14, (0, -.47, z0 + .06), rot=(PI / 2, 0, 0))
    zs = z0 + .125
    barreaux, cercles = [], []

    def corps(cx, cy, r, h, nb, dome, porte=None, fleche=True):
        for i in range(nb):
            a = TAU * i / nb - PI / 2 + TAU / nb / 2
            if porte is not None and abs(math.remainder(a + PI / 2, TAU)) < porte:
                continue
            x, y = cx + r * math.cos(a), cy + r * math.sin(a)
            barreaux.append(([(x, y, zs), (x, y, zs + h)], .0048, 2))
        for z in (zs + .02, zs + h * .42, zs + h - .02, zs + h):
            cercles.append(([(cx + r * math.cos(a), cy + r * math.sin(a), z) for a in [TAU * i / 40 for i in range(41)]], .007 if z < zs + h else .016, 2))
        for i in range(nb):
            a = TAU * i / nb
            p = lambda t: (cx + r * math.cos(a + TAU / nb * t), cy + r * math.sin(a + TAU / nb * t))
            cercles.append(([(*p(t), zs + h - .085 + .06 * math.sin(t * PI)) for t in (0, .25, .5, .75, 1)], .0038, 2))
        top = zs + h
        for i in range(nb):
            a = TAU * i / nb - PI / 2 + TAU / nb / 2
            pts = []
            for k in range(11):
                t = k / 10
                rr = r * math.cos(t * PI / 2) ** .7 * (1 + .22 * math.sin(t * PI) * (1 - t)) + .006
                pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a), top + dome * (math.sin(t * PI / 2) * .8 + .2 * t ** 3)))
            barreaux.append((pts, .0046, 2))
        zz = top + dome
        O._tour(R, ord_, [(r * .22, -.02), (r * .18, .01), (r * .07, .03), (r * .12, .06), (.012, .09), (.022, .11), (.008, .13), (.001, .19 if fleche else .14)], 16, (cx, cy, zz), nom='epi')
        O._anneau(R, ord_, r + .008, .03, .018, (cx, cy, top), seg=40)
        for i in range(nb):
            a = TAU * i / nb - PI / 2
            O._sphere(R, ord_, .013, (cx + (r + .012) * math.cos(a), cy + (r + .012) * math.sin(a), top + .03), 8, 5, (1, 1, 1.5))
    corps(0, .02, .27, .52, 30, .30, porte=.50)
    for s in (-1, 1):
        corps(s * .33, 0, .11, .34, 16, .17, fleche=False)
        corps(s * .18, .22, .09, .62, 12, .14)
    _lot(R, ord_, barreaux, 5, 'barreaux')
    _lot(R, laiton, cercles, 5, 'cercles')
    # lanterneau sur la grande coupole et étoile
    _etoile(R, ord_, (0, .02, zs + .52 + .30 + .23), .06, .018)
    # la porte ouverte
    e = O._racine('porte_cage')
    O._attacher(e, R)
    r = .27
    a = -PI / 2 - .50
    e.location = (r * math.cos(a), .02 + r * math.sin(a), 0)
    e.rotation_euler = (0, 0, -1.9)
    l, h = .25, .34
    cadre = [(0, 0, zs + .03), (0, 0, zs + h - .09)] + [(l / 2 - l / 2 * math.cos(t), 0, zs + h - .09 + .10 * math.sin(t)) for t in [PI * i / 10 for i in range(11)]] + [(l, 0, zs + .03), (0, 0, zs + .03)]
    _lot(e, ord_, [(cadre, .010, 2)] + [([(l * k / 6, 0, zs + .03), (l * k / 6, 0, zs + h - .09 + .10 * math.sin(math.acos(1 - 2 * k / 6)))], .0046, 2) for k in range(1, 6)] +
         [([(0, 0, zs + .15), (l, 0, zs + .15)], .006, 2)], 5, 'porte')
    O._sphere(e, ord_, .016, (l - .02, -.012, zs + .17), 10, 6)
    # l'intérieur : perchoirs, balançoire, mangeoires
    brun = _bois_blond()
    _t(R, brun, [(-.25, .02, zs + .16), (.25, .06, zs + .18)], .013, 2, 8, 'perchoir')
    _t(R, brun, [(-.14, .22, zs + .36), (.18, -.14, zs + .33)], .011, 2, 8, 'perchoir')
    for s in (-1, 1):
        _t(R, laiton, [(s * .07, -.04, zs + .70), (s * .075, -.05, zs + .44)], .0035, 2, 4, 'suspente')
    _t(R, brun, [(-.09, -.05, zs + .44), (.09, -.05, zs + .44)], .012, 2, 8, 'balancoire')
    porcelaine = MB._faience()
    for x, y, grain in ((-.14, -.13, (.72, .45, .08)), (.17, -.10, None)):
        O._tour(R, porcelaine, [(.030, 0), (.055, .018), (.068, .045), (.060, .047), (.048, .022), (.001, .016)], 24, (x, y, zs))
        O._anneau(R, M.uni('bleu_roi', (.015, .04, .24), .2), .064, .006, .006, (x, y, zs + .043), seg=28)
        if grain:
            _cailloux(R, M.uni('graines', grain, .6), [(x + g.uniform(-.03, .03), y + g.uniform(-.03, .03), zs + .028 + g.uniform(0, .008), .007) for _ in range(40)])
    # plumes bleues, dedans et tombées
    bleus = [M.emissif('plume_bleue%d' % i, c, .12, base=c, rugo=.5) for i, c in enumerate(((.01, .13, .55), (.02, .36, .60)))]
    rachis = M.uni('rachis', (.65, .55, .35), .6)
    for i, (p, d) in enumerate((((.05, -.20, zs + .008), (1, -.3, 0)), ((-.10, .0, zs + .188), (.4, -.8, -.5)), ((.11, -.05, zs + .455), (.7, -.3, .6)),
                                ((.30, -.30, z0 + .13), (.2, -1, -.15)), ((-.42, -.30, .012), (1, .3, 0)), ((.30, -.46, .012), (-.6, -1, 0)), ((-.36, -.18, z0 + .128), (-1, -.4, 0)))):
        p, d = V(p), V(d).normalized()
        n = (0, -.35, 1)
        lst = [(p, d, n, .11, .034, .22)]
        _feuillage(R, bleus[i % 2], lst, 'plume')
        _t(R, rachis, [p - d * .018, p + d * .04 + V((0, 0, .009)), p + d * .10], [.0025, .0018, .0008], 8, 4, 'rachis')
    O._guingois(R, g, .45, 2.3)
    return R


# ---------------------------------------------------------------- 9. la fontaine aux poissons

def _eau():
    m, nt, b = M._nouvelle('o_eau_fontaine')
    if nt is None:
        return m
    nt.nodes.remove(b)
    tr = M._n(nt, 'ShaderNodeBsdfTransparent')
    tr.inputs['Color'].default_value = (.45, .80, .82, 1)
    gl = M._n(nt, 'ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = .03
    lw = M._n(nt, 'ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = .4
    mix = M._n(nt, 'ShaderNodeMixShader')
    k = M._n(nt, 'ShaderNodeMapRange')
    k.inputs['To Min'].default_value = .18
    k.inputs['To Max'].default_value = .85
    nt.links.new(lw.outputs['Fresnel'], k.inputs['Value'])
    nt.links.new(k.outputs['Result'], mix.inputs['Fac'])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(gl.outputs[0], mix.inputs[2])
    bp = M._n(nt, 'ShaderNodeBump')
    bp.inputs['Strength'].default_value = .35
    bp.inputs['Distance'].default_value = .03
    nt.links.new(M._bruit(nt, M._coord(nt), 11, 3, .5, 1.2), bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], gl.inputs['Normal'])
    nt.links.new(mix.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def fontaine(graine=209):
    """Fontaine d'intérieur (Ø 2,3, h 2,4) : bassin octogonal émaillé, deux vasques portées par trois poissons, filets d'eau, nénuphars."""
    g = random.Random(graine)
    R = O._racine('fontaine')
    pierre, vdg, ord_ = _pierre_moussue(), _vertdegris(), _or_use()
    claire = _patine('pierre_claire', ((.34, (.20, .16, .11)), (.52, (.48, .40, .30)), (.75, (.66, .57, .43))), 4, rugo=.7, vernis=0, grain=.6)
    eau = _eau()
    jet, nt_, b_ = M._nouvelle('o_jet_eau2')
    if nt_ is not None:
        M._set(b_, Base_Color=(.5, .8, .9, 1), Roughness=.04, Alpha=.34, Emission_Color=(.45, .80, 1.0, 1), Emission_Strength=.28)
    n8 = [TAU * i / 8 + PI / 8 for i in range(8)]
    ro = 1.10

    def oct_(r, z):
        return [V((r * math.cos(a), r * math.sin(a), z)) for a in n8]
    for i in range(8):      # parois : pierre, carreaux émaillés bleu et or, margelle
        a0, a1 = n8[i], n8[(i + 1) % 8]
        p0, p1 = V((math.cos(a0), math.sin(a0), 0)), V((math.cos(a1), math.sin(a1), 0))
        _dalle(R, pierre, [tuple((p0 * (ro + .07))[:2]), tuple((p1 * (ro + .07))[:2]), tuple((p1 * (ro - .16))[:2]), tuple((p0 * (ro - .16))[:2])], 0, .10, .02, 'socle')
        _dalle(R, claire, [tuple((p0 * ro)[:2]), tuple((p1 * ro)[:2]), tuple((p1 * (ro - .12))[:2]), tuple((p0 * (ro - .12))[:2])], .10, .42, .012, 'paroi')
        _dalle(R, claire, [tuple((p0 * (ro + .08))[:2]), tuple((p1 * (ro + .08))[:2]), tuple((p1 * (ro - .17))[:2]), tuple((p0 * (ro - .17))[:2])], .42, .50, .03, 'margelle')
        O._tour(R, claire, [(.05, .08), (.058, .12), (.04, .16), (.04, .36), (.058, .40), (.05, .42)], 12, tuple(p0 * ro), nom='pilastre')
        O._sphere(R, ord_, .038, tuple(p0 * ro + V((0, 0, .52))), 12, 8, (1, 1, .8))
        am = (a0 + a1) / 2
        t = (p1 - p0).normalized()
        nrm = V((math.cos(am), math.sin(am), 0))
        dist = ro * math.cos(PI / 8)
        larg = 2 * ro * math.sin(PI / 8) - .14
        bleus = [M.uni('email_bleu%d' % k, c, .08, 0, .25, 30, Coat_Weight=.8) for k, c in enumerate(((.01, .04, .22), (.015, .11, .38), (.02, .20, .30)))]
        for ix in range(7):
            for iz in range(3):
                c = nrm * (dist + .004) + t * ((ix - 3) * larg / 7) + V((0, 0, .17 + iz * .085))
                O._boite(R, bleus[(ix + iz * 2 + i) % 3], (larg / 7 - .008, .018, .076), tuple(c), .006, 1, rot=(0, 0, am + PI / 2))
        c = nrm * (dist + .020) + V((0, 0, .255))
        v = []
        for k in range(16):
            q = TAU * k / 16
            rr = .10 if k % 4 == 0 else (.065 if k % 2 == 0 else .03)
            v.append(c + t * math.cos(q) * rr + V((0, 0, math.sin(q) * rr)))
        v.append(c + nrm * .016)
        O._maille('etoile', v, [(k, (k + 1) % 16, 16) for k in range(16)], ord_, R, lisse=False)
    _dalle(R, M.uni('fond_bassin', (.01, .10, .12), .3, 0, .6, 12), [tuple(p[:2]) for p in oct_(ro - .11, 0)], .10, .16, .004, 'fond')
    _sans_ombre(O._tour(R, eau, [(.001, .38), (.3, .38), (.6, .38), (ro - .13, .38)], 48, fond=False, nom='eau'))
    # le fût et les trois poissons
    O._tour(R, claire, [(.30, .16), (.31, .30), (.22, .40), (.16, .48), (.14, .62), (.11, .95), (.13, 1.10), (.17, 1.18), (.12, 1.22)], 28, nom='fut')
    ecaille = _vertdegris()
    for k in range(3):
        a = TAU * k / 3 - PI / 2
        d = V((math.cos(a), math.sin(a), 0))
        lat = V((-d.y, d.x, 0))
        up = V((0, 0, 1))
        ctrl = [d * .40 + up * .46, d * .38 + up * .62, d * .25 + up * .80, d * .19 + up * .98, d * .27 + up * 1.12, d * .38 + up * 1.14]
        pts = O._catmull(ctrl, 26)
        rad = [(0, .075), (.14, .115), (.34, .125), (.58, .085), (.80, .045), (1, .030)]
        v, f = [], []
        cote = 22
        reps = O._reperes(pts)
        for i, (tg, x_, y_) in enumerate(reps):
            r = O._interp(rad, i / 25)
            for j in range(cote):
                q = TAU * j / cote
                k_ = 1 + (.055 if (i + j) % 2 else -.035) * (2 < i < 22)
                v.append(pts[i] + (x_ * math.cos(q) + y_ * math.sin(q)) * r * k_)
        for i in range(25):
            for j in range(cote):
                x_, y_ = i * cote + j, i * cote + (j + 1) % cote
                f.append((x_, y_, y_ + cote, x_ + cote))
        f += [tuple(range(cote - 1, -1, -1)), tuple(range(25 * cote, 26 * cote))]
        O._maille('poisson', v, f, ecaille, R, angle=30)
        tete = pts[0]
        # lèvres en O, yeux ronds, nageoires, queue en éventail
        O._anneau(R, ord_, .055, .035, .025, tuple(tete + d * .035 - up * .045), (.6 * -1, 0, a + PI / 2), 20)
        for s in (-1, 1):
            oe = tete + lat * s * .095 + up * .07 + d * .0
            O._sphere(R, claire, .038, tuple(oe), 14, 8)
            O._sphere(R, M.uni('oeil_noir', (.008, .006, .004), .08), .020, tuple(oe + (lat * s + d * .5 + up * .2).normalized() * .028), 10, 6)
            _feuillage(R, ecaille, [(pts[5] + lat * s * .10, d * .3 + lat * s - up * .5, up + d, .22, .14, .3, True)], 'nageoire')
        _feuillage(R, ecaille, [(pts[7] + d * .07, d * .6 + up * .9, d - up * .3, .20, .13, .2, True), (pts[13] + d * .03, d + up * .5, lat, .17, .09, .2, True)], 'crete')
        _feuillage(R, ecaille, [(pts[-2], d * q + up * h + lat * w, d * -.3 + up, .24, .11, .3, True) for q, h, w in ((.9, .5, .7), (1, .6, 0), (.9, .5, -.7))], 'queue')
        # le jet qui sort de la bouche
        b0 = tete + d * .06 - up * .055
        _sans_ombre(_t(R, jet, [b0, b0 + d * .14 + up * .02, b0 + d * .27 - up * .03, V((*(b0 + d * .34)[:2], .385))], [.018, .013, .011, .019], 22, 8, 'jet'))
        for r_ in (.05, .10, .16):
            c = V((*(b0 + d * .34)[:2], .383))
            _sans_ombre(_t(R, jet, [c + V((math.cos(q) * r_, math.sin(q) * r_, 0)) for q in [TAU * i / 20 for i in range(21)]], .0025, 30, 4, 'ride'))
    # les deux vasques
    def vasque(z, r, ncot):
        O._tour(R, claire, [(.10, z - .02), (.16, z), (r * .55, z + .05), (r * .88, z + .12), (r, z + .19), (r * 1.05, z + .205), (r * 1.03, z + .235), (r * .96, z + .23), (r * .90, z + .17), (r * .5, z + .11), (.08, z + .09)],
                ncot, module=lambda t, i: 1 + (.06 * abs(math.sin(t * 9)) if 2 <= i <= 8 else 0), nom='vasque')
        O._anneau(R, vdg, r * 1.052, .022, .016, (0, 0, z + .218), seg=ncot)
        _sans_ombre(O._tour(R, eau, [(.001, z + .212), (r * .5, z + .212), (r * .955, z + .212)], 40, fond=False, nom='eau'))
        for k in range(8):
            a = TAU * k / 8 + z
            d = V((math.cos(a), math.sin(a), 0))
            up = V((0, 0, 1))
            p = d * (r * 1.02) + up * (z + .225)
            bas = .39 if z < 1.5 else 1.43
            _sans_ombre(_t(R, jet, [p, p + d * .055 - up * .04, p + d * .085 - up * (p.z - bas) * .5, p + d * .095 - up * (p.z - bas)], [.007, .0045, .0035, .006], 14, 6, 'filet'))
    vasque(1.22, .50, 56)
    O._tour(R, claire, [(.13, 1.29), (.09, 1.42), (.065, 1.62), (.09, 1.72), (.11, 1.76)], 20, nom='fut')
    vasque(1.76, .31, 40)
    O._tour(R, vdg, [(.08, 1.85), (.05, 1.96), (.09, 2.02), (.075, 2.08), (.03, 2.12), (.05, 2.17), (.02, 2.22), (.001, 2.36)], 24, module=lambda t, i: 1 + (.10 * abs(math.sin(t * 4)) if 1 < i < 5 else 0))
    _etoile(R, ord_, (0, 0, 2.40), .075, .022)
    for a in (0, 1.9, 4.2):
        _sans_ombre(_t(R, jet, [(0, 0, 2.20), (.09 * math.cos(a), .09 * math.sin(a), 2.25), (.17 * math.cos(a), .17 * math.sin(a), 2.14), (.20 * math.cos(a), .20 * math.sin(a), 1.975)], [.007, .005, .006], 18, 6, 'filet'))
    # nénuphars et fleurs
    feu = M.uni('nenuphar', (.04, .17, .045), .35, 0, .4, 30, Coat_Weight=.4)
    for i in range(13):
        a = g.uniform(0, TAU)
        rr = g.uniform(.52, .88)
        c = V((rr * math.cos(a), rr * math.sin(a), .390))
        r = g.uniform(.06, .12)
        b0 = g.uniform(0, TAU)
        v = [c] + [c + V((math.cos(b0 + .35 + (TAU - .7) * k / 16) * r, math.sin(b0 + .35 + (TAU - .7) * k / 16) * r, .006 + .004 * math.sin(k))) for k in range(17)]
        O._maille('feuille_eau', v, [(0, k, k + 1) for k in range(1, 17)], feu, R, angle=80, recalc=False)
        if i % 3 == 0:
            lot = []
            for rang, (nb, lg, ouv) in enumerate(((8, .08, .35), (7, .065, .8), (5, .05, 1.2))):
                for k in range(nb):
                    q = TAU * k / nb + rang
                    lot.append((c + V((0, 0, .008)), (math.cos(q) * math.cos(ouv), math.sin(q) * math.cos(ouv), math.sin(ouv)), (-math.cos(q), -math.sin(q), .6), lg, lg * .42, -.25))
            _feuillage(R, M.emissif('lotus%d' % (i % 2), ((.85, .25, .38), (.90, .75, .55))[i % 2], .10, base=((.75, .18, .30), (.85, .68, .45))[i % 2]), lot, 'lotus')
            O._sphere(R, M.emissif('coeur_fleur', (1.0, .55, .05), .4), .018, tuple(c + V((0, 0, .03))), 10, 6)
    # robinet de laiton et mousse
    for a in (n8[5] + PI / 8,):
        d = V((math.cos(a), math.sin(a), 0))
        d2 = ro * math.cos(PI / 8)
        _t(R, vdg, [d * d2 + V((0, 0, .34)), d * (d2 + .13) + V((0, 0, .36)), d * (d2 + .17) + V((0, 0, .27))], .028, 14, 10, 'robinet')
        _lot(R, ord_, [([d * (d2 + .09) + V((0, 0, .36)), d * (d2 + .09) + V((0, 0, .45))], .012, 2), ([d * (d2 + .09) + V((-.06, 0, .45)), d * (d2 + .09) + V((.06, 0, .45))], .012, 2)], 8, 'clef')
    _cailloux(R, M.uni('mousse_v', (.055, .11, .012), .95, 0, 1.0, 90), [((ro + .05) * math.cos(aa) + g.uniform(-.04, .04), (ro + .05) * math.sin(aa) + g.uniform(-.04, .04), g.uniform(.08, .12) if g.random() < .6 else g.uniform(.46, .50), g.uniform(.012, .036))
                                                                 for aa in [g.choice((3.9, 4.6, 5.6, 2.6, .5)) + g.gauss(0, .14) for _ in range(130)]], 1, False)
    O._guingois(R, g, .25, 2.4)
    return R


# ---------------------------------------------------------------- 10. l'estrade de théâtre

def estrade_theatre(graine=210, energie=8.0):
    """Petite estrade (l 2,6, h 3,1) : arche dorée, rideaux de velours, rampe de coquilles lumineuses, toile de mer étoilée."""
    g = random.Random(graine)
    R = O._racine('estrade_theatre')
    bois, ord_ = _bois_vieux(), _or_use()
    rouge_b = _patine('rouge_peint', ((.34, (.30, .14, .05)), (.40, (.16, .010, .010)), (.62, (.26, .018, .014)), (.75, (.36, .04, .025))), 4, rugo=.4)
    creux = _patine('vert_peint', ((.36, (.25, .15, .05)), (.42, (.006, .045, .045)), (.70, (.012, .10, .09))), 4, rugo=.45)
    L, H = 2.40, .46
    blond = _bois_blond()
    for i in range(12):
        x = -L / 2 + i * L / 12
        _dalle(R, blond, [(x + .004, -.52), (x + L / 12 - .004, -.52), (x + L / 12 - .004, .55), (x + .004, .55)], H - .035, H + g.uniform(-.004, .004), .006, 'planche')
    O._boite(R, rouge_b, (L - .02, 1.02, H - .06), (0, .03, (H - .035) / 2), .016)
    for i in range(5):
        x = -L / 2 + .24 + i * (L - .48) / 4
        MB._profil(R, ord_, [(x - .19, .09), (x + .19, .09), (x + .19, .35), (x - .19, .35)], MB._section(.035, .028, -.48), True)
        _etoile(R, ord_, (x, -.50, .22), .07 if i % 2 == 0 else .05, .018)
    for z, r in ((.03, .035), (H - .06, .025)):
        _t(R, bois, [(-L / 2, -.49, z), (L / 2, -.49, z)], r, 2, 10, 'plinthe')
    for k in range(3):     # trois marches arrondies
        w, d = .52 - .06 * k, .14 * (3 - k)
        pts = [(-w, -.50)] + [(w * math.cos(PI + PI * i / 20) , -.50 - d * math.sin(PI * i / 20)) for i in range(21)][1:-1] + [(w, -.50)]
        _dalle(R, blond, pts, k * .135 + .09 * 0, k * .135 + .135, .015, 'marche')
        _lot(R, ord_, [([(x, y - .008, k * .135 + .115) for x, y in pts], .007, 30)], 5, 'nez')
    # la toile du fond : ciel étoilé, mer, sillage d'étoile
    def toile_c(u, v):
        x, z = (u - .5) * 2.1, v * 2.1
        if z > .82:
            t = (z - .82) / 1.3
            c = V((.10, .17, .30)).lerp(V((.006, .012, .065)), min(1, t * 1.5))
            nu = noise.noise(V((x * 2.2, z * 3.5, 1))) + .4 * noise.noise(V((x * 6, z * 8, 2)))
            if nu > .25:
                c = c.lerp(V((.16, .18, .30)), min(1, (nu - .25) * 2) * (1 - t))
            d = math.hypot(x - .35, z - 1.42)
            c += V((.9, .6, .2)) * math.exp(-(d / .11) ** 2)
        else:
            h = (.82 - z) / .82
            vague = math.sin(z * 46 + 2.5 * math.sin(x * 7 + z * 13) + noise.noise(V((x * 4, z * 9, 0))) * 3)
            c = V((.012, .11, .17)).lerp(V((.004, .035, .075)), h)
            if vague > .72:
                c = c.lerp(V((.20, .45, .48)), .7 * (1 - h * .6))
            if abs(x - .35) < .06 + .20 * h and vague > .2:
                c = c.lerp(V((.90, .58, .18)), .8)
        return tuple(c * (1 + .12 * noise.noise(V((x * 15, z * 15, 4)))))
    MB._grille(R, _peint(), lambda u, v: V(((u - .5) * 2.1, .46, H + v * 2.1)), 76, 84, 'toile', 60, col=toile_c)
    orv = M.emissif('astre_toile', (1.0, .75, .30), 2.2, base=(.8, .55, .15))
    for i in range(26):
        x, z = g.uniform(-.80, .80), g.uniform(H + 1.05, H + 1.95)
        _etoile(R, orv, (x, .445, z), g.uniform(.012, .030), .004, 4 if i % 3 else 5, 'astre')
    _etoile(R, orv, (.35, .44, H + 1.42), .085, .012, 8, 'astre')
    # vagues découpées devant la toile et une île
    for k, (y, z0_, coul) in enumerate(((.30, .42, (.012, .12, .18)), (.16, .24, (.010, .17, .22)), (.02, .10, (.016, .24, .27)))):
        pts = [(-.92, H)] + [(x, H + z0_ - .11 + .11 * abs(math.sin((x + k * .17) * PI / .34)) ** .45 + .02 * math.sin(x * 5)) for x in [-.92 + 1.84 * i / 80 for i in range(81)]] + [(.92, H)]
        MB._prisme(R, _patine('vague%d' % k, ((.4, tuple(c * .7 for c in coul)), (.65, coul)), 6, rugo=.5), pts, y, y + .03, .006, nom='vague')
        _lot(R, MB._faience(), [([(x, y - .004, z) for x, z in pts[1:-1]], .0095, 2)], 5, 'ecume')
    ile = [(-.80, H + .40), (-.74, H + .62), (-.62, H + .66), (-.58, H + .90), (-.52, H + .92), (-.50, H + 1.08), (-.45, H + 1.12), (-.42, H + .92), (-.33, H + .74), (-.24, H + .70), (-.16, H + .40)]
    MB._prisme(R, M.uni('ile_peinte', (.055, .045, .085), .7, 0, .6, 12), ile, .37, .40, .008, nom='ile')
    for x, z in ((-.475, 1.0), (-.48, .92), (-.64, .58), (-.38, .66)):
        O._boite(R, orv, (.026, .004, .040), (x, .365, H + z), .002, 1)
    MB._prisme(R, M.uni('toit_peint', (.22, .02, .015), .5), [(-.56, H + 1.07), (-.47, H + 1.25), (-.39, H + 1.07)], .355, .37, .004)
    # les piliers et l'arche sculptée
    xa = 1.05
    for s in (-1, 1):
        x = s * (xa + .10)
        O._boite(R, creux, (.22, .22, .26), (x, -.30, H + .13), .018)
        MB._torse(R, ord_, x, -.30, H + .26, H + 1.72, .085, 4.5, 10)
        O._tour(R, ord_, [(.08, 0), (.11, .03), (.07, .06), (.10, .10), (.13, .15), (.13, .19), (.001, .19)], 20, (x, -.30, H + 1.70), nom='chapiteau')
        _etoile(R, ord_, (x, -.42, H + .13), .07, .02)
        O._tour(R, ord_, [(.05, 0), (.085, .04), (.04, .10), (.06, .14), (.025, .20), (.001, .34)], 16, (s * (xa + .10), -.30, H + 2.16), nom='pot')

    def arche(r_x, r_z):
        return [(-r_x * math.cos(t), H + 1.89 + r_z * math.sin(t)) for t in [PI * i / 40 for i in range(41)]]
    dedans, dehors = arche(1.02, .42), arche(1.28, .70)
    MB._prisme(R, creux, [(-1.28, H + 1.89)] + dehors[1:-1] + [(1.28, H + 1.89), (1.02, H + 1.89)] + dedans[::-1][1:-1] + [(-1.02, H + 1.89)], -.36, -.26, .01, nom='arche')
    for pts, r in ((dedans, .040), (dehors, .052)):
        _t(R, ord_, [(x, -.37, z) for x, z in pts], r, 70, 10, 'moulure')
    _perles(R, ord_, [(x, -.40, z) for x, z in arche(1.07, .47)], .018, .055)
    volutes, feu = [], []
    for s in (-1, 1):
        for i in range(5):
            t = PI * (.10 + i * .078)
            cx, cz = -s * 1.15 * math.cos(t) * 1.0, H + 1.89 + .56 * math.sin(t)
            pts = []
            for k in range(20):
                u = k / 19
                q = (t if s > 0 else PI - t) + s * u * TAU * 1.2
                rr = .095 * (1 - .72 * u)
                pts.append((cx + rr * math.cos(q), -.375 - .02 * u, cz + rr * math.sin(q)))
            volutes.append((pts, [.018, .012, .005], 2))
            d = V((cx, 0, cz - H - 1.6)).normalized()
            feu.append((V((cx, -.39, cz)), (d.x * .5 - s * d.z, 0, d.z * .5 + s * d.x), (0, -1, 0), .16, .085, .3, True))
    _lot(R, ord_, volutes, 7, 'rinceaux')
    _feuillage(R, ord_, feu)
    # le cartouche et sa grande étoile
    zc = H + 2.62
    O._tour(R, creux, [(.001, 0), (.16, 0), (.175, .03), (.14, .05)], 36, (0, -.34, zc), ech=(1.25, 1, 1), rot=(PI / 2, 0, 0), nom='cartouche')
    O._anneau(R, ord_, .175, .035, .028, (0, -.38, zc), (PI / 2, 0, 0), 40)
    _etoile(R, ord_, (0, -.40, zc), .145, .045, 8)
    _feuillage(R, ord_, [(V((s * .17, -.37, zc - .02)), (s, 0, b_), (0, -1, 0), .30 - .04 * k, .12, .3, True) for s in (-1, 1) for k, b_ in enumerate((.55, .05, -.45))])
    _feuillage(R, ord_, [(V((0, -.37, zc + .15)), (a, 0, 1), (0, -1, 0), .18, .09, .25, True) for a in (-.8, 0, .8)])
    # les rideaux relevés et leur lambrequin
    vel = MB._velours_rase('grenat_scene', (.19, .004, .012))
    cordon = _or_use()

    def rideau(s):
        def f(u, v):
            z = H + .02 + 2.22 * v
            serre = O._interp([(0, .34), (.20, .26), (.36, .13), (.55, .34), (.80, .78), (1, 1.0)], v)
            x = s * (1.05 - u * .99 * serre)
            plis = math.sin(u * 9 * TAU * (1) * .75 + math.sin(v * 5) * .8)
            y = -.215 - .062 * plis * (.55 + .45 * serre) + .05 * (1 - serre)
            z -= .10 * u * math.sin(max(0, v - .36) * PI / .64) * (1 - v * .5)
            if v < .03:
                z += .025 * math.sin(u * 31)
            return V((x, y, z))
        MB._grille(R, vel, f, 66, 34, 'rideau', 80)
        pts = [f(u, .36) + V((0, -.085, -.02 * math.sin(u * PI))) for u in [i / 10 for i in range(11)]]
        pts.append(V((s * 1.10, -.25, H + .92)))
        _t(R, cordon, pts, .022, 40, 8, 'embrasse')
        p = f(1.0, .36) + V((0, -.11, -.01))
        O._sphere(R, cordon, .035, tuple(p), 14, 8)
        _gland(R, cordon, p.x, p.y, p.z, .26)
        _lot(R, cordon, [([f(1.0, v) + V((0, -.006, 0)) for v in [i / 30 for i in range(31)]], .010, 2)], 6, 'galon')
    rideau(-1)
    rideau(1)

    def lambrequin(u, v):
        x = (u - .5) * 2.06
        haut = H + 1.89 + .42 * math.sqrt(max(0, 1 - (x / 1.03) ** 2))
        bas = H + 1.94 - .14 * abs(math.sin(u * PI * 5)) ** .7
        z = bas + (max(haut, bas + .04) - bas) * v
        return V((x, -.24 - .045 * abs(math.sin(u * PI * 5)) * (1 - v) - .012 * math.sin(u * 90), z))
    MB._grille(R, vel, lambrequin, 120, 8, 'lambrequin', 80)
    _t(R, cordon, [lambrequin(i / 100, 0) for i in range(101)], .013, 100, 6, 'galon')
    for i in range(1, 5):
        p = lambrequin(i / 5, 0)
        _gland(R, cordon, p.x, p.y - .012, p.z, .15)
    # la rampe de coquilles
    lum = M.emissif('rampe', (1.0, .62, .22), 7.0, base=(.6, .35, .08))
    for i in range(7):
        x = -.90 + i * .30
        if abs(x) < .16:
            x = .0

        def coque(u, v, x=x):
            a = PI * (.06 + .88 * u)
            r = .095 * v * (1 + .09 * abs(math.sin(u * PI * 8)))
            return V((x - math.cos(a) * r, -.505 - .045 * math.sin(v * PI * .6), H + .005 + math.sin(a) * r * 1.05))
        MB._grille(R, M.emissif('coquille_rampe', (1.0, .45, .10), .45, base=(.75, .50, .14), rugo=.3), coque, 32, 6, 'coquille', 40)
        _sans_ombre(O._sphere(R, lum, .022, (x, -.47, H + .04), 10, 6))
        O._vide(R, 'flamme', (x, -.47, H + .045), .05, 'bougies')
        O._lampe_point(R, (x, -.41, H + .10), energie * .18, (1.0, .6, .22), 'bougies', .03)
    O._lampe_point(R, (0, -.02, H + 1.9), energie * .5, (1.0, .62, .28), 'bougies', .10)
    O._guingois(R, g, .25, 3.2)
    return R


# ---------------------------------------------------------------- 11. le métier à tisser la lumière

def metier_tisser(graine=211):
    """Métier à tisser (l 2,1, h 2,3) : fils de chaîne en lumière dorée, étoffe bleu nuit étoilée à demi tissée, navettes, pelotes, banc."""
    g = random.Random(graine)
    R = O._racine('metier_tisser')
    bois, blond, ord_ = _bois_vieux(), _bois_blond(), _or_use()
    laiton = M.metal('laiton')
    X = .92
    for s in (-1, 1):
        x = s * X
        for y, h in ((0, 2.12), (.62, 1.30)):
            O._boite(R, bois, (.13, .13, h), (x, y, h / 2), .02)
            O._tour(R, bois, [(.085, 0), (.095, .03), (.055, .07), (.09, .12), (.001, .16)], 20, (x, y, h - .01), nom='chapeau')
            O._sphere(R, ord_, .045, (x, y, h + .18), 14, 8)
            _etoile(R, ord_, (x, y - .075, h - .16), .055, .018)
        _dalle(R, bois, [(x - .09, -.42), (x + .09, -.42), (x + .09, .78), (x - .09, .78)], 0, .11, .025, 'patin')
        for a_ in (-.42, .78):
            _lot(R, bois, [([(x, a_, .06), (x, a_ + (.06 if a_ > 0 else -.06), .09), (x, a_ + (.08 if a_ > 0 else -.08), .15), (x, a_ + (.04 if a_ > 0 else -.04), .17)], [.06, .04, .018], 14)], 10, 'crosse')
        _t(R, bois, [(x, 0, .42), (x, .62, .42)], .045, 2, 8, 'traverse')
        _t(R, bois, [(x, .62, 1.18), (x, .22, 1.50), (x, 0, 1.92)], [.040, .035, .040], 20, 10, 'jambe_force')
        pts = []
        for i in range(24):
            u = i / 23
            q = PI + u * TAU * 1.2
            rr = .14 * (1 - .7 * u)
            pts.append((s * (X - .20 - rr * math.cos(q) * .9), 0, 1.86 + rr * math.sin(q)))
        _t(R, bois, pts, [.035, .028, .012], 36, 8, 'volute')
        MB._roue(R, ord_, (x + s * .10, .62, 1.16), .11, 16, .025, (0, 0, PI / 2))
        _t(R, laiton, [(x + s * .10, .62, 1.16), (x + s * .19, .62, 1.16), (x + s * .19, .56, 1.04), (x + s * .26, .56, 1.04)], .016, 12, 8, 'manivelle')
    # ensouples et traverse haute
    for y, z, r in ((0, 2.00, .075), (0, .50, .085), (.62, 1.16, .065)):
        _t(R, blond, [(-X, y, z), (X, y, z)], r, 2, 20, 'ensouple')
        for s in (-1, 1):
            O._anneau(R, ord_, r + .01, .05, .024, (s * (X - .09), y, z), (0, PI / 2, 0), 24)
    corn = [(x, 2.16 + .15 * math.cos(x / X * PI / 2) ** 2 + .035 * math.cos(x * 12)) for x in [-X + 2 * X * i / 48 for i in range(49)]]
    MB._prisme(R, bois, [(-X, 2.02)] + corn + [(X, 2.02)], -.05, .04, .012, nom='fronton')
    _t(R, bois, [(x, -.01, z) for x, z in corn], .035, 70, 10, 'corniche')
    _lot(R, ord_, [([(x, -.06, z - .045) for x, z in corn], .007, 60)], 5, 'filet')
    for x, r in ((0, .085), (-.34, .045), (.36, .05), (-.60, .028), (.62, .03)):
        _etoile(R, ord_, (x, -.07, 2.10 + .07 * math.cos(x / X * PI / 2) ** 2), r, .022)
    # les fils de chaîne, en lumière
    fil = M.emissif('fil_lumiere', (1.0, .38, .012), 1.7, base=(.5, .25, .02))
    fil2 = M.emissif('fil_clair', (1.0, .62, .10), 3.0, base=(.7, .45, .1))
    chaine, clairs = [], []
    n = 58
    for i in range(n):
        x = -.74 + 1.48 * i / (n - 1)
        pair = i % 2
        pts = [(x, -.015 - .03 * pair, 1.25), (x * .99, -.065, 1.60), (x, -.075, 1.96)]
        (clairs if i % 7 == 3 else chaine).append((pts, .0019, 12))
        if i % 3 == 0:
            chaine.append(([(x, .075, 2.0), (x, .35, 1.65), (x, .62, 1.225)], .0018, 2))
    _sans_ombre(_lot(R, fil, chaine, 4, 'chaine'))
    _sans_ombre(_lot(R, fil2, clairs, 4, 'chaine_claire'))
    # des fils échappés qui s'envolent et retombent
    libres = []
    for i in range(4):
        x = g.uniform(-.7, .7)
        pts = [(x, -.06, 1.9 - .4 * g.random())]
        for k in range(1, 6):
            pts.append((x + math.copysign(.06 * k, x) + g.uniform(-.05, .05), -.08 - .06 * k + g.uniform(-.03, .03), pts[0][2] - .09 * k * k * .35 - .04 * k))
        libres.append((pts, [.0018, .0013, .0004], 20))
    _sans_ombre(_lot(R, fil, libres, 4, 'fils_libres'))
    O._lampe_point(R, (0, -.25, 1.65), 6.0, (1.0, .62, .18), 'sable', .35)
    # l'étoffe tissée : nuit bleue et constellations, bord du haut effiloché
    semis = [(g.uniform(-.68, .68), g.uniform(.60, 1.14), g.uniform(.008, .020)) for _ in range(26)]

    def haut(x):
        return 1.26 + .045 * noise.noise(V((x * 5, 0, 0))) + .02 * math.sin(x * 23)

    def pos(u, v):
        x = (u - .5) * 1.50
        z = .55 + (haut(x) - .55) * v
        return V((x, -.088 + .045 * v ** 3 + .010 * math.sin(x * 11) * math.sin(z * 7), z))

    def coul(u, v):
        x, z = (u - .5) * 1.50, .55 + .72 * v
        c = V((.008, .016, .075)).lerp(V((.02, .06, .18)), max(0, noise.noise(V((x * 2.5, z * 3.5, 2))) + .2))
        trame = 1 + .25 * math.sin(z * 520) * .5 + .18 * noise.noise(V((x * 60, z * 160, 0)))
        if abs(abs(x) - .68) < .022 or abs(z - .66) < .012:
            c = V((.62, .38, .06))
        if abs(abs(x) - .635) < .007 or abs(z - .70) < .005:
            c = V((.40, .22, .04))
        return tuple(c * trame)
    MB._grille(R, _peint(), pos, 150, 90, 'etoffe', 80, col=coul)
    orv = M.emissif('astre_toile', (1.0, .75, .30), 2.2, base=(.8, .55, .15))
    for x, z, r in semis:
        _etoile(R, orv, (x * .9, pos(.5 + x * .6, (z - .55) / .72).y - .012, max(.74, z)), r, .004, 4, 'astre')
    for amas in (((-.45, .88), (-.30, 1.02), (-.14, .95), (-.06, 1.10)), ((.15, .80), (.30, .92), (.48, .86), (.52, 1.05))):
        _lot(R, orv, [([(x, -.10, z) for x, z in amas], .0018, 2)], 4, 'constellation')
        for x, z in amas:
            _etoile(R, orv, (x, -.102, z), .026, .006, 4, 'astre')
    # le peigne, la navette engagée et les pédales
    for z in (1.31, 1.40):
        _t(R, bois, [(-.84, -.085, z), (.84, -.085, z)], .022, 2, 8, 'battant')
    for i in range(30):
        x = -.74 + 1.48 * i / 29
        O._boite(R, blond, (.006, .012, .07), (x, -.095, 1.355), .001, 1)
    for s in (-1, 1):
        _t(R, bois, [(s * .84, -.085, 1.36), (s * .86, -.02, 2.0)], .016, 2, 8, 'epee')

    def navette(p, rz, coul):
        e = O._racine('navette')
        O._attacher(e, R)
        e.location = p
        e.rotation_euler = (0, 0, rz)
        v, f = [], []
        O._tube_data(v, f, [V((-.17 + .34 * i / 12, 0, 0)) for i in range(13)], [.002, .020, .030, .034, .030, .020, .002], 12, True, .55)
        O._maille('navette', v, f, blond, e, angle=60)
        _t(e, M.uni('fil_%d' % int(coul[2] * 99), coul, .6, 0, 1.0, 200), [(-.055, 0, .015), (.055, 0, .015)], [.012, .018, .012], 5, 12, 'canette')
    navette((.22, -.12, 1.295), .05, (.02, .05, .30))
    for i, x in enumerate((-.25, 0, .25)):
        _t(R, blond, [(x, -.40, .13 + .03 * (i == 1)), (x * .7, .30, .17)], .028, 2, 8, 'pedale')
        _lot(R, M.uni('corde', (.40, .26, .10), .85), [([(x * .7, .30, .17), (x * .7, .12, .50)], .006, 2)], 5, 'corde')
    # le banc
    vel = MB._velours_rase('canard', (.012, .085, .075))
    O._boite(R, bois, (1.05, .34, .07), (-.08, -.70, .47), .015)
    O._coussin(R, vel, -.08, -.70, .545, 1.0, .32, .09, g, 20, .5, ord_)
    for sx in (-1, 1):
        for sy in (-1, 1):
            _pied_volute(R, bois, -.08 + sx * .46, -.70 + sy * .12, .45, sx, sy * .6, .032)
    _t(R, bois, [(-.54, -.70, .17), (.38, -.70, .17)], .026, 2, 8, 'entretoise')
    navette((-.35, -.72, .615), .5, (.55, .32, .03))
    # le panier de pelotes
    paille = _patine('osier', ((.4, (.09, .040, .010)), (.6, (.30, .16, .045))), 30, rugo=.7, vernis=0)
    cx, cy = .84, -.52
    brins = []
    for j in range(9):
        z = .02 + j * .028
        r = .17 + .06 * (j / 8) ** .7
        brins.append(([(cx + (r + .010 * math.sin(k * 1.0 * PI + j * PI)) * math.cos(TAU * k / 28), cy + (r + .010 * math.sin(k * PI + j * PI)) * math.sin(TAU * k / 28), z) for k in range(29)], .014, 2))
    brins += [([(cx + .17 * math.cos(a), cy + .17 * math.sin(a), 0), (cx + .235 * math.cos(a), cy + .235 * math.sin(a), .27)], .009, 2) for a in [TAU * k / 14 for k in range(14)]]
    brins.append(([(cx + .235 * math.cos(a), cy + .235 * math.sin(a), .27) for a in [TAU * k / 40 for k in range(41)]], .022, 2))
    _lot(R, paille, brins, 6, 'panier')

    def pelote(c, r, coul, lueur=0.0):
        m = M.emissif('laine%d%d' % (int(coul[0] * 99), int(coul[2] * 99)), coul, lueur, base=coul, rugo=.8)
        c = V(c)
        O._sphere(R, m, r * .90, tuple(c), 16, 10)
        tours = []
        for k in range(11):
            ax = V((g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(-1, 1))).normalized()
            u = ax.orthogonal().normalized()
            w = ax.cross(u)
            tours.append(([c + (u * math.cos(TAU * i / 18) + w * math.sin(TAU * i / 18)) * r * (.92 + .02 * k / 10) for i in range(19)], r * .085, 2))
        _lot(R, m, tours, 4, 'laine')
    pelote((cx - .07, cy - .05, .27), .095, (.015, .045, .28))
    pelote((cx + .09, cy, .28), .085, (1.0, .52, .07), 1.2)
    pelote((cx, cy + .10, .27), .080, (.30, .012, .025))
    pelote((cx + .01, cy - .09, .35), .068, (.015, .20, .17))
    pelote((cx - .42, cy - .22, .065), .065, (1.0, .52, .07), 1.2)
    _sans_ombre(_t(R, fil, [(cx - .42, cy - .22, .005), (cx - .30, cy - .35, .005), (cx - .55, cy - .38, .005), (cx - .75, cy - .30, .005), (cx - .90, cy - .36, .005)], .004, 40, 4, 'fil_sol'))
    O._guingois(R, g, .35, 2.3)
    return R


NOMS = ['cabinet_curiosites', 'coiffeuse', 'gloriette', 'etabli_horloger', 'table_cartes', 'colimacon', 'vaisselier', 'cage_oiseaux', 'fontaine',
        'estrade_theatre', 'metier_tisser']
