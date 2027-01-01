"""Les portes du manoir (Blender, module bpy) et leurs images d'écran de chargement.

Chaque `porte_x(ouverture=0..1)` rend un VIDE racine : origine au sol au milieu du seuil, face vers -Y, mètres.
Posée dans un décor : appeler `eclairer(True)` (la lumière de derrière est éteinte par défaut).
Le chambranle est fixe ; chaque vantail pend à un vide « gond-* » (rotation Z) ; `ouvrir(racine, u)` anime.
La lumière de derrière est un ensemble à part (objets à propriété `lueur`), réglé par `eclairer()`.

  bl.sh portes.py <id>... [--final] [--quoi=fermee,ouvre] [--sortie=dossier] [--refaire]
Sorties (PORTES_SORTIE, défaut ../portes/<id>/) : fermee.webp, lueur.webp (à AJOUTER), ouvre.webp (mosaïque), fiche.json.
Les PNG intermédiaires vont dans le dossier de travail (PORTES_TRAVAIL) : un rendu interrompu reprend.
Textures peintes facultatives (PORTES_IMAGES) : sans elles, du bruit les remplace.
"""
import json
import math
import os
import random
import sys
import time

import bpy
import bmesh
from mathutils import Matrix, Vector, noise

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ICI)
import objets as O
import objets_matieres as M

TAU = math.tau
HAUTEUR_VUE, CENTRE_Z = 3.45, 1.37          # cadre commun à toutes les portes (3 x 4)
DISTANCE, OEIL = 7.5, CENTRE_Z + 0.55       # place de la caméra de l'écran de chargement
TRAVAIL = os.environ.get('PORTES_TRAVAIL', '/tmp/claude-0/s/515063359715/scratchpad/manoir/G/r')
IMAGES = os.environ.get('PORTES_IMAGES', '/tmp/claude-0/s/515063359715/scratchpad/manoir/G/images')


# ---------------------------------------------------------------- matières

def _img(nt, fichier, vec, boite=True):
    p = os.path.join(IMAGES, fichier)
    if not os.path.exists(p):
        return None
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = bpy.data.images.load(p, check_existing=True)
    if boite:
        t.projection = 'BOX'
        t.projection_blend = 0.25
    nt.links.new(vec, t.inputs['Vector'])
    return t.outputs['Color']


def _math(nt, op, a, b=None):
    n = M._n(nt, 'ShaderNodeMath', operation=op)
    for i, x in enumerate((a, b)):
        if x is None:
            continue
        if isinstance(x, (int, float)):
            n.inputs[i].default_value = x
        else:
            nt.links.new(x, n.inputs[i])
    return n.outputs[0]


def _mix(nt, fac, a, b, mode='MIX'):
    n = M._n(nt, 'ShaderNodeMix', data_type='RGBA', blend_type=mode)
    for i, x in ((0, fac), (6, a), (7, b)):
        if isinstance(x, (int, float)):
            n.inputs[i].default_value = x
        elif isinstance(x, tuple):
            n.inputs[i].default_value = (*x, 1)
        else:
            nt.links.new(x, n.inputs[i])
    return n.outputs[2]


def peinture(nom, couleur, rugo=0.42, tex='tex-planches.png', ech=0.75, vernis=0.25, givre=None, relief=0.5):
    """Bois peint : la texture donne le fil et l'usure, la couleur vient d'ici. `givre` = (x0, z0, larg, haut)."""
    m, nt, b = M._nouvelle('p_' + nom)
    if nt is None:
        return m
    v = M._coord(nt, (ech, ech, ech))
    c = _img(nt, tex, v)
    if c is None:
        f = M._bruit(nt, M._coord(nt, (16, 16, 1.4)), 1.5, 6, 0.65, 0.8)
        c = M._rampe(nt, f, ((0.3, (0.25, 0.25, 0.25)), (0.72, (0.9, 0.9, 0.9))))
    gris = M._n(nt, 'ShaderNodeRGBToBW')
    nt.links.new(c, gris.inputs[0])
    val = _math(nt, 'ADD', _math(nt, 'MULTIPLY', gris.outputs[0], 0.68), 0.30)     # usure adoucie
    if tex == 'tex-acajou.png' and c.node.type == 'TEX_IMAGE':
        val = _math(nt, 'ADD', _math(nt, 'MULTIPLY', gris.outputs[0], 3.2), 0.25)
    base = _mix(nt, 1.0, couleur, val, 'MULTIPLY')
    a = M._n(nt, 'ShaderNodeAttribute', attribute_name='teinte')
    base = _mix(nt, 1.0, base, _math(nt, 'ADD', a.outputs['Fac'], 0.55), 'MULTIPLY')
    nt.links.new(base, b.inputs['Base Color'])
    M._set(b, Roughness=rugo, Coat_Weight=vernis, Coat_Roughness=0.2)
    M._relief(nt, b, gris.outputs[0], relief, 0.006)
    if givre and os.path.exists(os.path.join(IMAGES, 'tex-givre.png')):
        x0, z0, lx, lz = givre
        tc = M._n(nt, 'ShaderNodeTexCoord')
        sep = M._n(nt, 'ShaderNodeSeparateXYZ')
        nt.links.new(tc.outputs['Object'], sep.inputs[0])
        cmb = M._n(nt, 'ShaderNodeCombineXYZ')
        nt.links.new(_math(nt, 'DIVIDE', _math(nt, 'SUBTRACT', sep.outputs[0], x0), lx), cmb.inputs[0])
        nt.links.new(_math(nt, 'DIVIDE', _math(nt, 'SUBTRACT', sep.outputs[2], z0), lz), cmb.inputs[1])
        g = _img(nt, 'tex-givre.png', cmb.outputs[0], False)
        bw = M._n(nt, 'ShaderNodeRGBToBW')
        nt.links.new(g, bw.inputs[0])
        k = _math(nt, 'MINIMUM', _math(nt, 'MULTIPLY', bw.outputs[0], 1.7), 1.0)
        nt.links.new(_mix(nt, k, base, (0.82, 0.9, 1.0)), b.inputs['Base Color'])
        M._relief(nt, b, _math(nt, 'ADD', bw.outputs[0], _math(nt, 'MULTIPLY', gris.outputs[0], 0.3)), 0.7, 0.012)
    return m


def acajou(nom='cadre', couleur=(0.30, 0.085, 0.032)):
    return peinture(nom, couleur, 0.3, 'tex-acajou.png', 0.8, 0.45, relief=0.25)


def lisse(nom, couleur, rugo=0.4, metal=0.0, **k):
    m, nt, b = M._nouvelle('p_' + nom)
    if nt is None:
        return m
    M._set(b, Base_Color=(*couleur, 1), Roughness=rugo, Metallic=metal, **k)
    M._relief(nt, b, M._bruit(nt, M._coord(nt), 45, 3), 0.15, 0.003)
    return m


def neige():
    m = lisse('neige', (0.78, 0.85, 0.95), 0.55, Subsurface_Weight=1.0, Subsurface_Scale=0.03,
              Coat_Weight=0.3, Coat_Roughness=0.08)
    return m


def glace():
    return lisse('glace', (0.80, 0.92, 1.0), 0.06, Transmission_Weight=0.85, IOR=1.31, Coat_Weight=1.0,
                 Emission_Color=(0.35, 0.65, 1.0, 1), Emission_Strength=0.16)


def bulle():
    """Bulle de savon : film mince sur une pellicule presque invisible."""
    m, nt, b = M._nouvelle('p_bulle')
    if nt is None:
        return m
    nt.nodes.remove(b)
    tr = M._n(nt, 'ShaderNodeBsdfTransparent')
    gl = M._n(nt, 'ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = 0.02
    lw = M._n(nt, 'ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    irise = M._rampe(nt, M._bruit(nt, M._coord(nt), 7, 2, 0.5, 1.5),
                     ((0.35, (1.0, 0.35, 0.65)), (0.45, (0.35, 0.8, 1.0)), (0.55, (0.5, 1.0, 0.55)),
                      (0.65, (1.0, 0.85, 0.4))))
    nt.links.new(irise, gl.inputs['Color'])
    em = M._n(nt, 'ShaderNodeEmission')
    nt.links.new(irise, em.inputs['Color'])
    nt.links.new(_math(nt, 'MULTIPLY', _math(nt, 'POWER', lw.outputs['Facing'], 2.0), 1.1), em.inputs['Strength'])
    mix = M._n(nt, 'ShaderNodeMixShader')
    nt.links.new(_math(nt, 'ADD', _math(nt, 'MULTIPLY', lw.outputs['Fresnel'], 0.8), 0.04), mix.inputs['Fac'])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(gl.outputs[0], mix.inputs[2])
    add = M._n(nt, 'ShaderNodeAddShader')
    nt.links.new(mix.outputs[0], add.inputs[0])
    nt.links.new(em.outputs[0], add.inputs[1])
    nt.links.new(add.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def lumiere(nom, couleur, force, tex=None, boite=None):
    """Émissif réglable par `eclairer` : les forces (sans lueur, avec lueur) sont gardées sur la matière."""
    m, nt, b = M._nouvelle('p_lum_' + nom)
    if nt is None:
        return m
    nt.nodes.remove(b)
    em = M._n(nt, 'ShaderNodeEmission', name='em')
    em.inputs['Color'].default_value = (*couleur, 1)
    if tex:
        x0, z0, lx, lz = boite
        tc = M._n(nt, 'ShaderNodeTexCoord')
        mp = M._n(nt, 'ShaderNodeMapping', vector_type='TEXTURE')
        mp.inputs['Location'].default_value = (x0, z0, 0)
        mp.inputs['Scale'].default_value = (lx, lz, 1)
        sep = M._n(nt, 'ShaderNodeSeparateXYZ')
        nt.links.new(tc.outputs['Object'], sep.inputs[0])
        cmb = M._n(nt, 'ShaderNodeCombineXYZ')
        nt.links.new(sep.outputs[0], cmb.inputs[0])
        nt.links.new(sep.outputs[2], cmb.inputs[1])
        nt.links.new(cmb.outputs[0], mp.inputs['Vector'])
        c = _img(nt, tex, mp.outputs[0], False)
        if c is not None:
            c = _mix(nt, 1.0, c, (0.30, 0.22, 0.55), 'MULTIPLY')
        if c is None:
            c = M._rampe(nt, M._bruit(nt, M._coord(nt), 5, 2, 0.5, 1.0),
                         ((0.35, (0.9, 0.3, 0.6)), (0.5, (0.2, 0.75, 0.85)), (0.65, (0.95, 0.75, 0.4))))
        # facettes de verre : chaque éclat a sa force
        vo = M._n(nt, 'ShaderNodeTexVoronoi')
        vo.inputs['Scale'].default_value = 17
        nt.links.new(M._coord(nt), vo.inputs['Vector'])
        bw = M._n(nt, 'ShaderNodeRGBToBW')
        nt.links.new(vo.outputs['Color'], bw.inputs[0])
        gam = M._n(nt, 'ShaderNodeGamma')
        gam.inputs['Gamma'].default_value = 1.5
        nt.links.new(c, gam.inputs[0])
        nt.links.new(_mix(nt, 1.0, gam.outputs[0], _math(nt, 'ADD', bw.outputs[0], 0.45), 'MULTIPLY'),
                     em.inputs['Color'])
    else:
        vo = M._n(nt, 'ShaderNodeTexVoronoi')
        vo.inputs['Scale'].default_value = 24
        nt.links.new(M._coord(nt), vo.inputs['Vector'])
        bw = M._n(nt, 'ShaderNodeRGBToBW')
        nt.links.new(vo.outputs['Color'], bw.inputs[0])
        val = _math(nt, 'ADD', _math(nt, 'POWER', bw.outputs[0], 2.0),
                    _math(nt, 'ADD', _math(nt, 'MULTIPLY', M._bruit(nt, M._coord(nt), 9, 3), 0.8), 0.0))
        if nom.startswith('vit_'):
            nt.links.new(_mix(nt, 1.0, couleur, val, 'MULTIPLY'), em.inputs['Color'])
    nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    m['f0'], m['f1'] = (force if isinstance(force, tuple) else (0.0, force))
    em.inputs['Strength'].default_value = m['f0']
    return m


# ---------------------------------------------------------------- formes

def clarte(nom, couleur, force, z0, largeur):
    """Le fond lumineux : cœur presque blanc, couleur franche vers les bords, avec des volutes."""
    m, nt, b = M._nouvelle('p_lum_' + nom)
    nt.nodes.remove(b)
    em = M._n(nt, 'ShaderNodeEmission', name='em')
    tc = M._n(nt, 'ShaderNodeTexCoord')
    mp = M._n(nt, 'ShaderNodeMapping')
    mp.inputs['Location'].default_value = (0, 0, -z0 * 0.62 / largeur)
    mp.inputs['Scale'].default_value = (1 / largeur, 0, 0.62 / largeur)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    d = M._n(nt, 'ShaderNodeVectorMath', operation='LENGTH')
    nt.links.new(mp.outputs[0], d.inputs[0])
    t = _math(nt, 'ADD', d.outputs['Value'],
              _math(nt, 'MULTIPLY', _math(nt, 'SUBTRACT', M._bruit(nt, M._coord(nt), 2.6, 4, 0.6, 1.6), 0.5), 0.9))
    blanc = tuple(0.8 + 0.2 * v for v in couleur)
    moyen = tuple(0.22 + 0.78 * v for v in couleur)
    bord = tuple(v * 0.55 for v in couleur)
    nt.links.new(M._rampe(nt, t, ((0.05, blanc), (0.34, moyen), (0.80, bord))), em.inputs['Color'])
    nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    m['f0'], m['f1'] = 0.0, force
    return m


def ogive(w, h, zs, n=24):
    """Contour d'une porte en arc brisé, du pied gauche au pied droit en passant par le haut."""
    d = h - zs
    c = (d * d - w * w / 4) / w
    r = c + w / 2
    a1 = math.atan2(d, -c)
    g = [(c + r * math.cos(math.pi + (a1 - math.pi) * i / n), zs + r * math.sin(math.pi + (a1 - math.pi) * i / n))
         for i in range(n + 1)]
    return [(-w / 2, 0.0), (-w / 2, zs / 2)] + g + [(-x, z) for x, z in reversed(g[:-1])] + [(w / 2, zs / 2), (w / 2, 0.0)]


def courbe(pts, n=60):
    """Contour libre : courbe lisse par des points (x, z)."""
    return [(p.x, p.z) for p in O._catmull([(x, 0, z) for x, z in pts], n)]


def haut(contour, x):
    z = 0.0
    for (a, za), (b, zb) in zip(contour, contour[1:]):
        if a != b and min(a, b) <= x <= max(a, b):
            z = max(z, za + (zb - za) * (x - a) / (b - a))
    return z


def plaque(parent, mat, pts, y0, y1, ch=0.006, nom='plaque', seg=2):
    """Prisme chanfreiné : polygone (x, z) étiré de y0 (devant) à y1."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y0, z)) for x, z in pts]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, vec=(0, y1 - y0, 0), verts=[e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if ch > 0:
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > 0.6], offset=ch, segments=seg,
                        profile=0.6, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(50))
    me.materials.append(mat)
    a = me.attributes.new('teinte', 'FLOAT', 'POINT')
    t = 0.35 + 0.25 * ((len(me.vertices) * 0.137 + pts[0][0] * 7.31 + pts[0][1] * 3.7) % 1.0)
    a.data.foreach_set('value', [t] * len(me.vertices))
    return O._attacher(O._lier(bpy.data.objects.new(nom, me)), parent)


def moulure(parent, mat, chemin, section, ferme=False, nom='moulure'):
    """Balaie une section [(u vers l'extérieur, y)] le long d'un chemin (x, z), à onglets."""
    P = [Vector((x, z)) for x, z in chemin]
    P = [p for i, p in enumerate(P) if i == 0 or (p - P[i - 1]).length > 1e-4]
    n, s = len(P), len(section)
    v, f = [], []
    for i, p in enumerate(P):
        a = (p - P[i - 1]).normalized() if (i or ferme) else (P[1] - p).normalized()
        b = (P[(i + 1) % n] - p).normalized() if (i < n - 1 or ferme) else a
        na, nb = Vector((-a.y, a.x)), Vector((-b.y, b.x))
        m = (na + nb).normalized()
        k = 1 / max(0.35, m.dot(na))
        for u, y in section:
            q = p + m * (u * k)
            v.append((q.x, y, q.y))
    for i in range(n if ferme else n - 1):
        for j in range(s - 1):
            a, b = i * s + j, ((i + 1) % n) * s + j
            f.append((a, b, b + 1, a + 1))
    if not ferme:
        f.append(tuple(range(s)))
        f.append(tuple(range((n - 1) * s, n * s))[::-1])
    return O._maille(nom, v, f, mat, parent, angle=35)


def brin(parent, mat, pts, y, rayon, n=40, cotes=8, aplati=0.6, nom='brin'):
    """Ornement en relief : tube aplati suivant des points (x, z) à la profondeur y."""
    return O._tube(parent, mat, [(x, y, z) for x, z in pts], rayon, n=n, cotes=cotes, nom=nom, aplati=1.0)


def ruban(parent, mat, ctrl, larg, y, ep=0.016, nom='ruban', filet=None):
    """Lame sculptée à plat, de largeur variable le long d'une courbe (flamme, vague, pétale)."""
    pts = [Vector((p.x, p.z)) for p in O._catmull([(x, 0, z) for x, z in ctrl], 64)]
    v, f = [], []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        n = Vector((-t.y, t.x))
        w = O._interp(larg, i / (len(pts) - 1)) / 2
        # bombé, avec une gorge au milieu, comme une lame taillée à la gouge
        for k, dy in ((-1, 0.012), (-0.82, -ep * 0.5), (-0.42, -ep), (0, -ep * 0.55), (0.42, -ep), (0.82, -ep * 0.5),
                      (1, 0.012)):
            q = p + n * (w * k)
            v.append((q.x, y + dy, q.y))
    for i in range(len(pts) - 1):
        for j in range(6):
            a = i * 7 + j
            f.append((a, a + 1, a + 8, a + 7))
    O._maille(nom, v, f, mat, parent, angle=60)
    if filet:
        brin(parent, filet, [tuple(p) for p in pts[::5]] + [tuple(pts[-1])], y - ep * 0.62, [0.0055, 0.004, 0.001], 60, 6)


def volute(x, z, r, sens=1, depart=0.0, tours=1.4, n=12):
    return [(x + r * (1 - 0.8 * i / n) * math.cos(depart + sens * TAU * tours * i / n),
             z + r * (1 - 0.8 * i / n) * math.sin(depart + sens * TAU * tours * i / n)) for i in range(n + 1)]


def feuille(parent, mat, x, z, angle, l, y, nom='feuille'):
    c, s = math.cos(angle), math.sin(angle)
    pts = [(0, 0), (0.25, 0.2), (0.55, 0.24), (0.85, 0.12), (1.05, 0), (0.82, -0.14), (0.5, -0.22), (0.22, -0.16)]
    plaque(parent, mat, [(x + (u * c - v * s) * l, z + (u * s + v * c) * l) for u, v in pts], y - l * 0.14, y + 0.005,
           l * 0.08, nom)
    brin(parent, mat, [(x, z), (x + c * l * 0.5, z + s * l * 0.5), (x + c * l * .85, z + s * l * .85)], y - l * 0.15,
         [l * 0.045, l * 0.01], 8, 5)


def etoile(parent, mat, x, z, r, y, n=4, creux=0.24, ang=math.pi / 2):
    pts = [(x + (r if i % 2 == 0 else r * creux) * math.cos(ang + i * math.pi / n),
            z + (r if i % 2 == 0 else r * creux) * math.sin(ang + i * math.pi / n)) for i in range(2 * n)]
    plaque(parent, mat, pts, y - 0.02, y + 0.01, r * 0.07, 'etoile')
    O._sphere(parent, mat, r * 0.13, (x, y - 0.022, z), 12, 8, (1, 0.6, 1))


def grumeau(parent, mat, pos, r, ech=(1, 1, 1), bosse=0.35, sub=3, nom='grumeau'):
    """Boule bosselée : neige, mousse, pierre."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    d = Vector((pos[0] * 13.1, pos[2] * 7.7, pos[0] + pos[2]))
    for v in bm.verts:
        k = 1 + bosse * noise.noise(v.co / r * 1.6 + d) + bosse * 0.4 * noise.noise(v.co / r * 5 + d)
        v.co = Vector((v.co.x * k * ech[0], v.co.y * k * ech[1], v.co.z * k * ech[2]))
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.materials.append(mat)
    o = O._lier(bpy.data.objects.new(nom, me))
    o.location = pos
    return O._attacher(o, parent)


def perle(parent, mat, pos, r, seg=12):
    return O._sphere(parent, mat, r, pos, seg, 8)


# ---------------------------------------------------------------- le commun

class Porte:
    """Chambranle, vantail sur son gond, planches, ferrures et lumière de derrière."""

    def __init__(self, nom, contour, couleur_lum, graine=1):
        self.R = O._racine(nom)
        self.c = contour
        CONTOURS[self.R.name] = contour
        self.w = max(x for x, z in contour) - min(x for x, z in contour)
        self.h = max(z for x, z in contour)
        self.g = random.Random(graine)
        self.lum = couleur_lum
        self.F = O._attacher(O._racine('chambranle'), self.R)
        hx = min(x for x, z in contour) + 0.01
        gond = O._attacher(O._racine('gond-g'), self.R)
        gond.location.x = hx
        gond['sens'] = 1.0
        self.V = O._attacher(O._racine('vantail'), gond)
        self.V.location.x = -hx
        self.R['largeur'], self.R['hauteur'] = self.w, self.h
        self.R['lumiere'] = list(couleur_lum)

    def planches(self, mat, n=6, jeu=0.016, y0=-0.022, y1=0.045, bas=0.028):
        x0, x1 = min(x for x, z in self.c) + jeu, max(x for x, z in self.c) - jeu
        lw = (x1 - x0) / n
        # âme sombre : la lumière ne passe qu'autour du vantail, pas entre les planches
        dos = [(x * (1 - jeu / (self.w / 2)), max(bas, z - jeu)) for x, z in self.c]
        plaque(self.V, lisse('ame', (0.012, 0.008, 0.006), 0.8), dos, 0.012, 0.04, 0, 'ame')
        for i in range(n):
            a, b = x0 + i * lw + 0.0015, x0 + (i + 1) * lw - 0.0015
            xs = [a + (b - a) * k / 8 for k in range(9)]
            top = [(x, haut(self.c, x) - jeu) for x in reversed(xs)]
            plaque(self.V, mat, [(a, bas), (b, bas)] + top, y0 + self.g.uniform(-0.002, 0.002), y1, 0.007, 'planche')

    def cadre(self, mat, metal, larg=0.19, perles=True, chapiteaux=True, socles=True):
        """Chambranle mouluré en trois ressauts, filet doré, socles et chapiteaux."""
        k = larg / 0.19
        sec = [(0.0, 0.10), (0.0, -0.045), (0.012, -0.060), (0.030, -0.060), (0.036 * k, -0.082), (0.055 * k, -0.095),
               (0.075 * k, -0.082), (0.082 * k, -0.062), (0.095 * k, -0.062), (0.105 * k, -0.105), (0.125 * k, -0.135),
               (0.150 * k, -0.140), (0.170 * k, -0.125), (0.178 * k, -0.100), (0.19 * k, -0.095), (0.19 * k, 0.10),
               (0.0, 0.10)]
        moulure(self.F, mat, self.c, sec)
        moulure(self.F, metal, self.c, [(0.086 * k, -0.062), (0.087 * k, -0.072), (0.093 * k, -0.072),
                                         (0.094 * k, -0.062)], nom='filet')
        if perles:
            pts = [Vector((x, 0, z)) for x, z in self.c]
            L = [0]
            for a, b in zip(pts, pts[1:]):
                L.append(L[-1] + (b - a).length)
            s = 0.06
            while s < L[-1] - 0.05:
                i = max(j for j in range(len(L)) if L[j] <= s)
                i = min(i, len(pts) - 2)
                d = (pts[i + 1] - pts[i]).normalized()
                p = pts[i] + d * (s - L[i]) + Vector((-d.z, 0, d.x)) * 0.024
                perle(self.F, mat, (p.x, -0.062, p.z), 0.0115, 8)
                s += 0.033
        pied = [self.c[0], self.c[-1]]
        for (x, _), sx in zip(pied, (-1, 1)):
            cx = x + sx * larg / 2
            if socles:
                O._boite(self.F, mat, (larg + 0.05, 0.30, 0.20), (cx, -0.025, 0.10), 0.018, 3)
                O._boite(self.F, mat, (larg + 0.02, 0.28, 0.055), (cx, -0.025, 0.225), 0.02, 3)
                O._boite(self.F, mat, (larg - 0.07, 0.03, 0.12), (cx, -0.178, 0.105), 0.012, 2)
        if chapiteaux:
            zs = self.naissance
            for (x, _), sx in zip(pied, (-1, 1)):
                cx = x + sx * larg / 2
                for dz, dx, dy, hz in ((0, 0.05, 0.31, 0.035), (0.035, 0.015, 0.28, 0.04), (0.072, 0.07, 0.33, 0.03)):
                    O._boite(self.F, mat, (larg + dx, dy, hz), (cx, -0.02, zs + dz), 0.014, 3)
                O._sphere(self.F, metal, 0.03, (cx, -0.185, zs + 0.036), 14, 10, (1, 0.6, 1))
                etoile(self.F, metal, cx, zs + 0.036, 0.062, -0.165, 4, 0.35, math.pi / 4)

    def sculpte(self, mat, larg=0.19, pas=0.085, l=0.072, y=-0.142):
        """Rinceau de feuilles taillées qui monte des deux pieds jusqu'à la pointe."""
        k = max(range(len(self.c)), key=lambda i: self.c[i][1])
        for cote, moitie in ((1, self.c[:k + 1]), (-1, self.c[k:][::-1])):
            pts = [Vector((x, z)) for x, z in moitie]
            tige, s_, reste = [], 0.0, 0.30
            for i, (a, b) in enumerate(zip(pts, pts[1:])):
                d = b - a
                L = d.length
                if L < 1e-5:
                    continue
                d /= L
                n = Vector((-d.y, d.x)) * cote
                while reste < L:
                    onde = 0.012 * math.sin(s_ / pas * math.pi)
                    p = a + d * reste + n * (larg * 0.73 + onde)
                    if p.y > 0.28:
                        tige.append((p.x, p.y))
                        ang = math.atan2(d.y, d.x)
                        signe = 1 if len(tige) % 2 else -1
                        feuille(self.F, mat, p.x, p.y, ang + signe * 0.62, l * self.g.uniform(0.85, 1.12), y)
                        if len(tige) % 4 == 2:
                            perle(self.F, mat, (p.x - n.x * 0.02 * signe, y - 0.01, p.y - n.y * 0.02 * signe), 0.014, 8)
                    reste += pas
                    s_ += pas
                reste -= L
            if len(tige) > 2:
                brin(self.F, mat, tige, y, 0.0085, 90, 6)

    def palmette(self, mat, metal, larg=0.19):
        """Fleuron de faîte : éventail de feuilles sculptées sur deux volutes."""
        x = max(self.c, key=lambda p: p[1])[0]
        z = self.h + larg * 0.72
        for i, (a, l) in enumerate(((0, 0.23), (0.55, 0.185), (-0.55, 0.185), (1.1, 0.14), (-1.1, 0.14))):
            feuille(self.F, mat, x, z, math.pi / 2 + a, l, -0.135 - 0.004 * (i == 0))
        for s in (-1, 1):
            brin(self.F, mat, [(x, z - 0.03), (x + s * 0.12, z - 0.035)]
                 + volute(x + s * 0.18, z - 0.06, 0.055, -s, math.pi / 2, 1.2, 12), -0.135, [0.022, 0.018, 0.006], 50)
        perle(self.F, metal, (x, -0.17, z), 0.042, 20)
        O._anneau(self.F, metal, 0.055, 0.016, 0.012, (x, -0.158, z), (math.pi / 2, 0, 0), 32)

    def crete(self, mat, metal, larg=0.19, sens=1):
        """Fleuron sculpté à la pointe : deux volutes et une flèche recourbée."""
        x = max(self.c, key=lambda p: p[1])[0]
        z = self.h + larg * 0.86
        for s in (-1, 1):
            pts = [(x + s * 0.30, z - 0.20), (x + s * 0.18, z - 0.06), (x + s * 0.06, z + 0.02)]
            brin(self.F, mat, pts + volute(x + s * 0.075, z - 0.035, 0.055, -s, math.pi / 2, 1.1, 10)[1:], -0.09,
                 [0.022, 0.032, 0.012], 48)
        brin(self.F, mat, [(x, z - 0.06), (x, z + 0.10), (x + 0.015 * sens, z + 0.19), (x + 0.075 * sens, z + 0.225),
                           (x + 0.105 * sens, z + 0.185), (x + 0.075 * sens, z + 0.16)], -0.07,
             [0.05, 0.035, 0.022, 0.014, 0.008], 40)
        perle(self.F, metal, (x, -0.15, z - 0.02), 0.036, 16)
        etoile(self.F, metal, x, z - 0.02, 0.105, -0.135, 4, 0.3)

    def bouton(self, metal, x=None, z=1.02, serrure=True):
        """Longue plaque de laiton découpée, bouton tourné, trou de serrure."""
        x = (max(a for a, b in self.c) - 0.13) if x is None else x
        pl = [(-0.035, -0.17), (0, -0.21), (0.035, -0.17), (0.028, -0.10), (0.048, -0.04), (0.048, 0.07),
              (0.028, 0.12), (0.035, 0.17), (0, 0.21), (-0.035, 0.17), (-0.028, 0.12), (-0.048, 0.07),
              (-0.048, -0.04), (-0.028, -0.10)]
        plaque(self.V, metal, [(x + a, z + b) for a, b in pl], -0.04, -0.02, 0.006, 'platine')
        prof = [(0.030, 0), (0.034, 0.008), (0.014, 0.016), (0.013, 0.035), (0.030, 0.048), (0.048, 0.064),
                (0.050, 0.078), (0.040, 0.092), (0.018, 0.100), (0.001, 0.102)]
        O._tour(self.V, metal, prof, 28, (x, -0.038, z + 0.03), rot=(math.radians(90), 0, 0), nom='bouton', angle=60)
        if serrure:
            noir = lisse('trou', (0.002, 0.001, 0.001), 0.8)
            perle(self.V, noir, (x, -0.038, z - 0.09), 0.012)
            plaque(self.V, noir, [(x - 0.006, z - 0.09), (x + 0.006, z - 0.09), (x + 0.011, z - 0.125),
                                  (x - 0.011, z - 0.125)], -0.043, -0.03, 0, 'fente')
        for dz in (0.17, -0.17):
            perle(self.V, metal, (x, -0.04, z + dz), 0.009)

    def gonds(self, metal, zs=(0.38, 1.55)):
        x = min(a for a, b in self.c) + 0.018
        for z in zs:
            O._tour(self.F, metal, [(0.001, -0.09), (0.014, -0.08), (0.019, -0.065), (0.019, 0.065), (0.014, 0.08),
                                    (0.001, 0.095)], 16, (x - 0.012, -0.055, z), nom='fiche')
            plaque(self.V, metal, [(x, z - 0.045), (x + 0.09, z - 0.028), (x + 0.115, z), (x + 0.09, z + 0.028),
                                   (x, z + 0.045)], -0.035, -0.02, 0.004, 'penture')
            for dx in (0.03, 0.075):
                perle(self.V, metal, (x + dx, -0.036, z), 0.008)

    def seuil(self, mat):
        x0, x1 = self.c[0][0], self.c[-1][0]
        O._boite(self.F, mat, (x1 - x0 + 0.46, 0.34, 0.035), ((x0 + x1) / 2, -0.03, -0.0175), 0.012, 2)

    def derriere(self, force=1.0):
        """Panneau de lumière, trait dans le jeu du vantail, et lampes rasantes qui lèchent le sol et le cadre."""
        c = self.lum
        x0, x1 = self.c[0][0], self.c[-1][0]
        # au ras du chambranle pour les décors ; `reculer` l'éloigne quand le vantail doit s'ouvrir devant
        x_ = [(x * 1.02, z) for x, z in self.c]
        pan = plaque(self.R, clarte(self.R.name + '_fond', c, 1.3 * force, self.h * 0.45, self.w), x_, 0.115, 0.125,
                     0, 'fond')
        pan['lueur'] = 1
        trait = lumiere(self.R.name + '_trait', c, (0.0, 2.2 * force))
        t = O._tube(self.R, trait, [(x0 + 0.01, 0.03, 0.012), (0, 0.03, 0.012), (x1 - 0.01, 0.03, 0.012)], 0.011,
                    n=8, cotes=6, nom='trait')
        t['lueur'] = 1
        dedans = [(x * (1 - 0.014 / max(0.3, self.w / 2)), z - 0.007) for x, z in self.c]
        t = O._tube(self.R, trait, [(x, 0.03, z) for x, z in dedans], 0.007, n=120, cotes=6, nom='tour-lumiere')
        t['lueur'] = 1
        for nom, pos, tx, ty, e, rx in (('sol', (0, -0.075, 0.03), self.w * 0.96, 0.025, 7.0, math.radians(35)),
                                        ('sol2', (0, -0.22, 0.06), self.w * 0.9, 0.05, 2.5, math.radians(20))):
            L = bpy.data.lights.new('lueur-' + nom, 'AREA')
            L.shape, L.size, L.size_y, L.color = 'RECTANGLE', tx, ty, c
            o = O._lier(bpy.data.objects.new(L.name, L))
            o.location, o.rotation_euler = pos, (-rx, 0, 0)
            o['e'] = e * force
            o.visible_camera = False
            L.energy = 0
            O._attacher(o, self.R)


CONTOURS = {}


def contour_de(racine):
    """Le bord du vantail, du pied gauche au pied droit (pour que l'écran fasse monter la lumière)."""
    c = CONTOURS[racine.name]
    pas = max(1, len(c) // 40)
    return c[:-1:pas] + [c[-1]]


def reculer(racine, yf=1.25):
    """Éloigne le fond lumineux (le vantail le traverserait), agrandi selon la perspective de l'écran de
    chargement pour rester caché par le chambranle. Sans effet s'il est déjà reculé."""
    for o in racine.children:
        if o.type == 'MESH' and o.name.startswith('fond') and not o.get('recule'):
            k = (DISTANCE + yf) / (DISTANCE + 0.1) * 1.015 / 1.02
            for v in o.data.vertices:
                x, y, z = v.co
                v.co = (x * k, yf + (y - 0.115), 0.0 if z < 0.05 else OEIL + (z - OEIL) * k)
            o['recule'] = 1


def ouvrir(racine, u):
    if u > 0:
        reculer(racine)
    for o in racine.children:
        if o.name.startswith('gond'):
            o.rotation_euler.z = o.get('sens', 1.0) * u * math.radians(108)
    bpy.context.view_layer.update()


# ---------------------------------------------------------------- les portes

def porte_givre(ouverture=0.0, graine=1):
    """La porte de givre : fougères de glace, neige sur les traverses, stalactites."""
    P = Porte('porte-givre', ogive(1.10, 2.42, 1.55), (0.18, 0.62, 1.0), graine)
    g = P.g
    bois = peinture('givre', (0.16, 0.30, 0.46), givre=(-0.55, 0.0, 1.1, 2.42))
    argent = lisse('argent', (0.62, 0.70, 0.80), 0.25, 1.0)
    cad = peinture('cadre_givre', (0.20, 0.13, 0.12), 0.32, 'tex-acajou.png', 0.8, 0.4, relief=0.3)
    n, gl = neige(), glace()
    gv = lisse('givre_relief', (0.88, 0.94, 1.0), 0.28, Coat_Weight=1.0, Emission_Color=(0.45, 0.68, 1.0, 1),
               Emission_Strength=0.13)
    P.naissance = 1.55
    P.planches(bois, 6)
    P.cadre(cad, argent, perles=False)
    P.sculpte(gv)
    P.palmette(gv, argent)
    # grand flocon à six branches
    for i in range(6):
        a = math.pi / 2 + TAU * i / 6
        _flocon(P.V, gv, 0.0, 2.02 - 0.02, a, 0.25)
    for dx, dz, r_ in ((-0.30, 1.52, 0.07), (0.22, 0.98, 0.055)):
        for i in range(6):
            _flocon(P.V, gv, dx, dz, math.pi / 2 + TAU * i / 6, r_)
    perle(P.V, gl, (0, -0.06, 2.0), 0.04, 8)
    P.seuil(cad)
    for z in (0.80, 1.72):
        plaque(P.V, bois, [(-0.52, z - 0.05), (0.52, z - 0.05), (0.52, z + 0.05), (-0.52, z + 0.05)], -0.05, -0.02,
               0.012, 'traverse')
        x = -0.50
        while x < 0.50:
            r = g.uniform(0.018, 0.04)
            grumeau(P.V, n, (x, -0.05, z + 0.052), r, (1.6, 0.9, 0.55), 0.4, 2)
            if g.random() < 0.65:
                _stalactite(P.V, gl, (x, -0.055, z - 0.045), g.uniform(0.04, 0.17), g.uniform(0.008, 0.016), g)
            x += r * 1.7
    # fougères de givre en relief, montant du bas et des bords
    for x, z, a, l in ((-0.30, 0.04, 1.75, 0.66), (0.02, 0.04, 1.50, 0.52), (0.33, 0.04, 1.30, 0.44),
                       (-0.50, 0.86, 1.10, 0.62), (0.49, 1.22, 2.25, 0.48), (-0.24, 1.78, 1.70, 0.46),
                       (0.24, 1.78, 1.40, 0.40), (-0.50, 0.25, 0.75, 0.38), (0.50, 0.35, 2.45, 0.40),
                       (-0.14, 0.04, 2.05, 0.38), (0.18, 0.04, 1.10, 0.34), (0.50, 0.90, 2.10, 0.50),
                       (-0.50, 1.28, 0.95, 0.38), (-0.06, 0.88, 1.35, 0.55), (0.12, 1.18, 1.75, 0.46),
                       (-0.46, 1.90, 1.0, 0.30), (0.46, 1.90, 2.15, 0.30)):
        _fougere(P.V, gv, x, z, a, l, -0.028, g, 0)
    for x in (-0.54, 0.54):          # liseré de givre sur les bords
        for i in range(34):
            z = 0.05 + i * 0.045
            grumeau(P.V, n, (x * g.uniform(0.94, 0.99), -0.022, z), g.uniform(0.008, 0.024), (1, 0.45, 1.5), 0.9, 2)
    # bourrelet de neige continu sur l'arc
    pts = [Vector((x, -0.06, z)) for x, z in ogive(1.47, 2.66, 1.55, 60)[12:-12]]
    pts = [p + Vector((0, 0, 0.012 * noise.noise(p * 14))) for p in pts]
    O._tube(P.F, n, pts, [0.006, 0.028, 0.040, 0.052, 0.040, 0.028, 0.006], n=240, cotes=12, nom='bourrelet')
    # neige et glace sur le chambranle
    for x, z in ogive(1.40, 2.62, 1.55, 40)[4:-4]:
        if z > 1.62 and g.random() < 0.55:
            grumeau(P.F, n, (x * g.uniform(0.98, 1.02), -0.10, z + 0.01), g.uniform(0.018, 0.035), (1.3, 0.8, 0.7), 0.7, 3)
    for i in range(38):
        x = -0.53 + 1.06 * i / 37 + g.uniform(-0.010, 0.010)
        z = haut(P.c, x)
        _stalactite(P.F, gl, (x, -0.105, z + 0.03), g.uniform(0.06, 0.17) + (0.22 if i % 7 == 3 else 0),
                    g.uniform(0.012, 0.027), g)
    for sx in (-1, 1):
        for i in range(16):
            grumeau(P.F, n, (sx * g.uniform(0.48, 0.86), g.uniform(-0.26, -0.16), g.uniform(-0.01, 0.025)),
                    g.uniform(0.04, 0.10), (1.3, 1.0, 0.5), 0.4, 3)
        for i in range(4):
            _stalactite(P.F, gl, (sx * (0.74 + 0.05 * i), -0.17, 1.55), g.uniform(0.05, 0.15), 0.012, g)
    P.gonds(argent)
    P.bouton(M.metal('laiton'))
    P.derriere()
    ouvrir(P.R, ouverture)
    return P.R


def _stalactite(parent, mat, pos, l, r, g):
    x, y, z = pos
    O._tube(parent, mat, [(x, y, z + 0.008), (x + g.uniform(-.004, .004), y, z - l * 0.4),
                          (x + g.uniform(-.006, .006), y, z - l)], [r, r * 0.75, r * 0.5, r * 0.28, 0.001],
            n=10, cotes=7, nom='stalactite')


def _flocon(parent, mat, x, z, a, l, y=-0.045):
    c, s = math.cos(a), math.sin(a)
    brin(parent, mat, [(x, z), (x + c * l, z + s * l)], y, [l * 0.050, l * 0.022], 6, 6)
    for t, k in ((0.38, 0.38), (0.62, 0.28), (0.82, 0.16)):
        for d in (-1, 1):
            px, pz = x + c * l * t, z + s * l * t
            brin(parent, mat, [(px, pz), (px + math.cos(a + d * 0.9) * l * k, pz + math.sin(a + d * 0.9) * l * k)], y,
                 [l * 0.030, l * 0.006], 4, 5)


def _fougere(parent, mat, x, z, a, l, y, g, niveau):
    courb = g.uniform(-0.5, 0.5)
    pts = [(x, z)]
    for i in range(1, 7):
        t = i / 6
        ang = a + courb * t
        pts.append((pts[-1][0] + math.cos(ang) * l / 6, pts[-1][1] + math.sin(ang) * l / 6))
    r = 0.0085 if niveau == 0 else 0.0042
    brin(parent, mat, pts, y, [r, r * 0.6, r * 0.15], 14 if niveau == 0 else 7, 5)
    if niveau < 2:
        for i in range(1, 6 if niveau == 0 else 4):
            px, pz = pts[i] if niveau == 0 else pts[i + 1]
            ll = l * (0.34 if niveau == 0 else 0.40) * (1 - i / 7.5)
            for s in (-1, 1):
                _fougere(parent, mat, px, pz, a + courb * i / 6 + s * 0.85, ll, y - 0.001 * niveau, g, niveau + 1)


def porte_mousse(ouverture=0.0, graine=2):
    """La porte de mousse : liane dorée, feuilles, champignons, lichen."""
    contour = courbe([(-0.53, 0), (-0.55, 0.6), (-0.55, 1.35), (-0.46, 1.9), (-0.22, 2.26), (0.06, 2.46)], 40)
    contour += courbe([(0.06, 2.46), (0.18, 2.18), (0.44, 1.92), (0.55, 1.4), (0.55, 0.6), (0.53, 0)], 40)[1:]
    P = Porte('porte-mousse', contour, (0.42, 1.0, 0.16), graine)
    g = P.g
    bois = peinture('mousse', (0.19, 0.25, 0.055), 0.5)
    trav = peinture('mousse_trav', (0.33, 0.22, 0.07), 0.5)
    orv = lisse('liane', (0.52, 0.36, 0.055), 0.36, 0.85)
    vert = lisse('feuillage', (0.16, 0.28, 0.035), 0.45, 0.25, Coat_Weight=0.3)
    mm = peinture('mousse_vraie', (0.45, 0.75, 0.16), 0.9, 'tex-mousse.png', 3.0, 0.0, relief=1.0)
    cad = acajou()
    P.naissance = 1.38
    P.planches(bois, 6)
    P.cadre(cad, orv, perles=False)
    bois_sculpte = acajou('sculpte', (0.50, 0.24, 0.075))
    P.sculpte(bois_sculpte)
    P.palmette(bois_sculpte, orv)
    P.seuil(cad)
    for z in (0.66,):
        plaque(P.V, trav, [(-0.53, z - 0.075), (0.53, z - 0.05), (0.53, z + 0.06), (-0.53, z + 0.035)], -0.048,
               -0.02, 0.012, 'traverse')
        for x in (-0.45, -0.15, 0.15, 0.45):
            perle(P.V, orv, (x, -0.05, z + x * 0.012), 0.015)
    # la grande liane : un tronc qui ondule, des rameaux en volutes
    tronc = [(-0.16, 0.03), (-0.31, 0.38), (-0.12, 0.72), (0.08, 1.08), (-0.10, 1.48), (-0.20, 1.80), (-0.02, 2.08),
             (0.05, 2.30)]
    brin(P.V, orv, tronc, -0.038, [0.030, 0.024, 0.017, 0.006], 90, 10)
    brin(P.V, vert, [(x + 0.04 * math.sin(i * 2.4), z) for i, (x, z) in enumerate(tronc)], -0.047,
         [0.010, 0.008, 0.003], 90, 6)
    for i, (x, z, cx, cz, r, s) in enumerate(((-0.25, 0.52, -0.32, 0.98, 0.14, -1), (0.0, 0.95, 0.27, 1.18, 0.16, 1),
                                               (-0.02, 1.35, -0.30, 1.45, 0.13, -1), (-0.15, 1.70, 0.17, 1.76, 0.15, 1),
                                               (-0.10, 1.98, -0.24, 2.02, 0.09, -1), (-0.25, 0.25, 0.20, 0.38, 0.11, 1))):
        v = volute(cx, cz, r, s, math.pi if cx > x else 0.0, 1.25, 12)
        brin(P.V, orv, [(x, z), ((x + v[0][0]) / 2, (z + v[0][1]) / 2 + 0.07)] + v, -0.036,
             [0.015, 0.011, 0.007, 0.003], 70, 8)
        for k in (1, 3, 5, 8):
            px, pz = v[k]
            feuille(P.V, vert if (i + k) % 3 else orv, px, pz, math.atan2(pz - cz, px - cx) + g.uniform(-.5, .5),
                    g.uniform(0.085, 0.13), -0.034)
    for t in range(1, len(tronc) - 1):
        for s in (-1, 1):
            feuille(P.V, vert, tronc[t][0], tronc[t][1], (0.5 if s > 0 else 2.6) + g.uniform(-.4, .4), 0.115, -0.036)
    # champignons
    chap = lisse('chapeau', (0.62, 0.17, 0.035), 0.3, Coat_Weight=0.6, Subsurface_Weight=0.5, Subsurface_Scale=0.02,
                 Emission_Color=(0.8, 0.28, 0.04, 1), Emission_Strength=0.12)
    pied = lisse('pied', (0.72, 0.56, 0.36), 0.5, Subsurface_Weight=1.0, Subsurface_Scale=0.02)
    pois = lisse('pois', (0.85, 0.78, 0.60), 0.5)
    for x, y, h, r in ((-0.40, -0.13, 0.36, 0.135), (-0.22, -0.15, 0.20, 0.085), (-0.53, -0.20, 0.17, 0.07),
                       (-0.66, -0.21, 0.28, 0.08), (0.60, -0.20, 0.13, 0.055), (0.70, -0.19, 0.21, 0.065)):
        dx = g.uniform(-0.03, 0.03)
        O._tube(P.F, pied, [(x, y, 0), (x + dx * 0.4, y, h * 0.5), (x + dx, y, h)], [r * 0.34, r * 0.22, r * 0.2],
                n=10, cotes=10, nom='tige')
        prof = [(0.001, h - r * 0.02), (r * 0.5, h - r * 0.06), (r * 0.96, h - r * 0.18), (r, h - r * 0.06),
                (r * 0.88, h + r * 0.22), (r * 0.6, h + r * 0.46), (r * 0.28, h + r * 0.6), (0.001, h + r * 0.64)]
        O._tour(P.F, chap, prof, 32, (x + dx, y, 0), nom='chapeau', fond=False, angle=70)
        for k in range(9):
            a, e = g.uniform(math.pi, TAU), g.uniform(0.25, 1.15)
            perle(P.F, pois, (x + dx + r * 0.86 * math.cos(e) * math.cos(a), y + r * 0.86 * math.cos(e) * math.sin(a),
                              h + r * (0.60 * math.sin(e) + 0.01)), r * g.uniform(0.04, 0.085), 8)
    # mousse : au pied, sur les chapiteaux et par plaques sur le cadre
    brin_m = lisse('brin_mousse', (0.20, 0.42, 0.04), 0.7)

    def touffe(parent, x, y, z, r):
        grumeau(parent, mm, (x, y, z), r, (1.25, 0.8, 0.65), 0.5, 3, 'mousse')
        for k in range(int(r * 420)):
            a, e = g.uniform(0, TAU), g.uniform(-0.2, 1.4)
            perle(parent, brin_m, (x + r * 1.25 * math.cos(a) * math.cos(e), y + r * 0.8 * math.sin(a) * math.cos(e),
                                   z + r * 0.68 * math.sin(e)), g.uniform(0.005, 0.009), 6)
    for i in range(26):
        x = g.uniform(-0.85, 0.85)
        if abs(x) > 0.42:
            touffe(P.F, x, g.uniform(-0.23, -0.15), 0.0, g.uniform(0.03, 0.075))
    for x, z in contour[10:-10:3]:
        if g.random() < 0.55:
            touffe(P.F, x * 1.24, -0.125, z + (0.07 if abs(x) < 0.3 else 0), g.uniform(0.025, 0.055))
    for x, y, z, rr in ((-0.70, -0.17, 0.25, 0.085), (-0.78, -0.18, 0.08, 0.11), (0.74, -0.18, 0.06, 0.10),
                        (-0.66, -0.13, 1.47, 0.075), (-0.60, -0.14, 1.68, 0.09), (-0.52, -0.14, 1.88, 0.085),
                        (-0.40, -0.14, 2.06, 0.08), (-0.26, -0.15, 2.22, 0.065), (0.62, -0.14, 1.46, 0.055)):
        touffe(P.F, x, y, z, rr)
    for x in (-0.50, -0.38, 0.47):
        touffe(P.V, x, -0.03, 0.06, g.uniform(0.03, 0.05))
    P.gonds(orv)
    P.bouton(M.metal('laiton'), x=0.40, z=1.04)
    P.derriere()
    ouvrir(P.R, ouverture)
    return P.R


def porte_coquille(ouverture=0.0, graine=3):
    """La porte à la coquille : nacre, filigrane de vagues, bulles de savon."""
    P = Porte('porte-coquille', ogive(1.10, 2.40, 1.52), (1.0, 0.16, 0.38), graine)
    g = P.g
    bois = peinture('rose', (0.62, 0.075, 0.17), 0.36, vernis=0.45)
    rose_or = lisse('orrose', (0.80, 0.34, 0.24), 0.24, 1.0)
    nacre = lisse('nacre', (0.86, 0.36, 0.36), 0.22, 0.35, Coat_Weight=1.0, Coat_Roughness=0.06,
                  Thin_Film_Thickness=480.0, Thin_Film_IOR=1.35)
    perl = lisse('perle', (0.90, 0.82, 0.80), 0.12, 0.3, Coat_Weight=1.0, Thin_Film_Thickness=380.0)
    cad = acajou('cadre_rose', (0.34, 0.060, 0.045))
    P.naissance = 1.52
    P.planches(bois, 7)
    P.cadre(cad, rose_or, perles=False)
    P.sculpte(rose_or, pas=0.095)
    P.palmette(nacre, perl)
    P.seuil(cad)
    # trois rangs de vagues qui s'enroulent
    for rang, (z0, mat_, ht, dec) in enumerate(((0.50, rose_or, 0.17, 0.0), (0.31, perl, 0.20, 0.155),
                                                (0.11, nacre, 0.23, 0.0))):
        x = -0.50 + dec
        if dec:
            ruban(P.V, mat_, [(-0.51, z0 + ht * 0.5), (-0.44, z0 + ht * 0.15), (x, z0)], [0.002, 0.05, 0.03], -0.040)
        while x < 0.34:
            r_ = ht * 0.30
            cx, cz_ = x + 0.22, z0 + ht - r_
            ruban(P.V, mat_, [(x, z0), (x + 0.10, z0 + ht * 0.22), (x + 0.15, z0 + ht * 0.80)]
                  + volute(cx, cz_, r_, -1, math.pi / 2, 1.05, 12),
                  [0.028, 0.064, 0.046, 0.024, 0.002], -0.044 - 0.006 * rang, ep=0.02)
            brin(P.V, mat_, [(x + 0.05, z0 - 0.015), (x + 0.20, z0 + ht * 0.10), (x + 0.31, z0)], -0.036,
                 [0.004, 0.014, 0.004], 20, 7)
            x += 0.31
    # la coquille : éventail côtelé et bombé, charnière à oreilles
    cz, R = 1.52, 0.45
    v, f = [], []
    nr, na, cotes = 28, 176, 13
    a0, a1 = math.radians(2), math.radians(178)
    for i in range(nr + 1):
        t = i / nr
        for j in range(na + 1):
            u = j / na
            a = a0 + (a1 - a0) * u
            onde = abs(math.sin(math.pi * u * cotes))
            r = 0.04 + R * t * (1 + 0.075 * onde ** 0.7 * t) * (0.93 + 0.07 * math.sin(math.pi * u))
            y = -0.032 - (0.115 * math.sin(math.pi * min(1, t * 0.93 + 0.07)) ** 0.8 * math.sin(math.pi * u) ** 0.5
                          + 0.030 * onde ** 0.6 * t ** 0.5) - 0.004 * math.sin(t * 38) * t
            v.append((r * math.cos(a), y, cz + r * math.sin(a)))
    for i in range(nr):
        for j in range(na):
            a = i * (na + 1) + j
            f.append((a, a + 1, a + na + 2, a + na + 1))
    o = O._maille('coquille', v, f, nacre, P.V, angle=80, recalc=False)
    o.modifiers.new('e', 'SOLIDIFY').thickness = 0.012
    for s in (-1, 1):
        plaque(P.V, nacre, [(0, cz - 0.01), (s * 0.20, cz - 0.015), (s * 0.165, cz + 0.07), (0, cz + 0.07)], -0.085,
               -0.02, 0.018, 'oreille')
    brin(P.V, rose_or, [(-0.22, cz - 0.02), (0, cz - 0.035), (0.22, cz - 0.02)], -0.09, 0.018, 24, 10)
    perle(P.V, perl, (0, -0.15, cz + 0.015), 0.055, 24)
    for j in range(cotes + 1):
        a = a0 + (a1 - a0) * j / cotes
        perle(P.V, perl, ((R + 0.035) * math.cos(a) * 0.99, -0.06, cz + (R + 0.035) * math.sin(a) * 0.97), 0.017)
    # vagues et filigrane en bas
    for k, (z, amp) in ():
        pts = [(-0.50 + i / 16, z + amp * math.sin(i / 16 * TAU * 2 + k * 2)) for i in range(17)]
        brin(P.V, rose_or, pts, -0.028, [0.004, 0.012, 0.004], 70, 7)
        for i in (2, 6, 10, 14):
            x, zz = pts[i]
            brin(P.V, rose_or, [(x, zz)] + volute(x + 0.065, zz + 0.055, 0.055, 1, math.pi * 1.25, 1.2, 10), -0.028,
                 [0.009, 0.004], 40, 6)
    for x, h, s in ():
        brin(P.V, rose_or, [(x, 0.66), (x + 0.07 * s, 0.66 + h * 0.4), (x - 0.03 * s, 0.66 + h * 0.75)]
             + volute(x + 0.04 * s, 0.66 + h * 0.8, 0.07, -s, math.pi if s > 0 else 0, 1.15, 10), -0.028,
             [0.012, 0.008, 0.003], 60, 7)
    for _ in range(46):
        x, z = g.uniform(-0.47, 0.47), g.uniform(0.08, 1.36)
        r = g.uniform(0.008, 0.026) ** 1.0
        if g.random() < 0.5:
            perle(P.V, perl, (x, -0.024, z), r * 0.6)
        else:
            O._anneau(P.V, rose_or, r * 1.5, 0.006, 0.005, (x, -0.027, z), (math.pi / 2, 0, 0), 24)
    # bulles
    bu = bulle()
    for x, y, z, r in ((-0.62, -0.30, 1.96, 0.085), (-0.48, -0.42, 2.20, 0.052), (-0.70, -0.25, 2.27, 0.035),
                       (0.40, -0.36, 1.10, 0.095), (0.56, -0.30, 0.84, 0.050), (0.28, -0.48, 0.74, 0.032),
                       (0.60, -0.28, 1.38, 0.040), (-0.36, -0.40, 0.46, 0.060), (-0.56, -0.30, 0.66, 0.030),
                       (0.68, -0.30, 2.05, 0.060), (0.12, -0.50, 2.40, 0.028), (-0.16, -0.42, 1.18, 0.045)):
        perle(P.F, bu, (x, y, z), r, 40)
    # coquillages au pied
    for x, r in ((-0.74, 0.10), (-0.52, 0.055), (0.72, 0.085)):
        for k in range(9):
            a = math.radians(15 + 150 * k / 8)
            O._tube(P.F, nacre, [(x, -0.23, 0.0), (x + r * 0.7 * math.cos(a), -0.25, r * 0.65 * math.sin(a)),
                                 (x + r * 1.1 * math.cos(a), -0.23, r * math.sin(a))], [r * 0.06, r * 0.15, r * 0.12],
                    n=10, cotes=8, nom='coque')
        perle(P.F, perl, (x, -0.25, 0.02), r * 0.22)
    P.gonds(rose_or)
    P.bouton(M.metal('laiton'), z=0.98)
    P.derriere()
    ouvrir(P.R, ouverture)
    return P.R


def porte_soleil(ouverture=0.0, graine=4):
    """La porte du soleil : un astre d'or aux rayons droits et flammés, sur bois orange."""
    P = Porte('porte-soleil', ogive(1.10, 2.44, 1.50), (1.0, 0.40, 0.025), graine)
    bois = peinture('orange', (0.74, 0.17, 0.012), 0.42, vernis=0.35)
    orv = lisse('orsoleil', (0.95, 0.55, 0.08), 0.22, 1.0)
    orc = lisse('orclair', (1.0, 0.72, 0.22), 0.16, 1.0)
    ambre = lisse('ambre', (1.0, 0.45, 0.04), 0.05, 0.0, Transmission_Weight=0.5, Coat_Weight=1.0,
                  Emission_Color=(1.0, 0.32, 0.01, 1), Emission_Strength=0.5)
    cad = acajou('cadre_soleil', (0.38, 0.095, 0.025))
    P.naissance = 1.50
    P.planches(bois, 6)
    P.cadre(cad, orv, perles=False)
    P.sculpte(orv, pas=0.095)
    P.palmette(orv, orc)
    P.seuil(cad)
    cz = 1.48

    def pol(a, r):
        return (r * math.cos(a), cz + r * math.sin(a))
    for i in range(12):
        a = math.pi / 2 + TAU * i / 12
        plaque(P.V, orv, [pol(a - 0.135, 0.19), pol(a, 0.46), pol(a + 0.135, 0.19)], -0.05, -0.02, 0.010, 'rayon')
        brin(P.V, orc, [pol(a, 0.20), pol(a, 0.41)], -0.055, [0.009, 0.002], 6, 6)
        b = a + TAU / 24
        brin(P.V, orc, [pol(b, 0.19), pol(b + 0.07, 0.245), pol(b - 0.05, 0.31), pol(b + 0.015, 0.375)], -0.036,
             [0.019, 0.014, 0.008, 0.001], 20, 8)
        perle(P.V, orc, (pol(b, 0.43)[0], -0.03, pol(b, 0.43)[1]), 0.012)
    O._tour(P.V, orv, [(0.215, 0), (0.212, 0.022), (0.19, 0.036), (0.17, 0.028), (0.155, 0.044), (0.13, 0.05),
                       (0.115, 0.04), (0.105, 0.046)], 64, (0, -0.02, cz), rot=(math.pi / 2, 0, 0), nom='astre',
            fond=False)
    O._sphere(P.V, ambre, 0.108, (0, -0.062, cz), 40, 20, (1, 0.45, 1))
    for i in range(28):
        a = TAU * i / 28
        perle(P.V, orc, (pol(a, 0.17)[0], -0.056, pol(a, 0.17)[1]), 0.009, 8)
    # bandes ciselées et soleils secondaires
    for z in (0.17, 0.84):
        plaque(P.V, orv, [(-0.52, z - 0.035), (0.52, z - 0.035), (0.52, z + 0.035), (-0.52, z + 0.035)], -0.038,
               -0.02, 0.006, 'bande')
        for i in range(11):
            x = -0.45 + 0.09 * i
            if i % 2:
                etoile(P.V, orc, x, z, 0.028, -0.034, 4, 0.4)
            else:
                perle(P.V, orc, (x, -0.038, z), 0.016)
    for x, h, s_, r_ in ((-0.34, 0.60, 1, 0.030), (-0.19, 0.44, -1, 0.022), (-0.03, 0.66, 1, 0.034),
                         (0.14, 0.46, 1, 0.024), (0.31, 0.62, -1, 0.032)):
        ruban(P.V, orv, [(x, 0.19), (x + 0.07 * s_, 0.20 + h * 0.28), (x - 0.055 * s_, 0.20 + h * 0.60),
                         (x + 0.025 * s_, 0.20 + h * 0.84), (x - 0.01 * s_, 0.20 + h)],
              [r_ * 2.4, r_ * 2.2, r_ * 1.1, 0.002], -0.040, filet=orc)
        ruban(P.V, orc, [(x + 0.04 * s_, 0.20), (x + 0.125 * s_, 0.20 + h * 0.22), (x + 0.07 * s_, 0.20 + h * 0.46),
                         (x + 0.115 * s_, 0.20 + h * 0.58)], [r_ * 1.0, r_ * 0.7, 0.001], -0.034)
    for s in (-1, 1):
        brin(P.V, orv, [(s * 0.04, 2.02), (s * 0.18, 2.04)] + volute(s * 0.22, 1.98, 0.065, -s, math.pi / 2, 1.2, 10),
             -0.032, [0.012, 0.008, 0.003], 36, 7)
    etoile(P.V, orc, 0, 2.13, 0.08, -0.03, 4, 0.22)
    for x, z in ((-0.40, 1.88), (0.40, 1.88), (-0.41, 1.06), (0.41, 1.06)):
        etoile(P.V, orc, x, z, 0.038, -0.026, 4, 0.22)
    P.gonds(orv)
    P.bouton(M.metal('laiton'), z=1.02)
    P.derriere()
    ouvrir(P.R, ouverture)
    return P.R


def porte_etoiles(ouverture=0.0, graine=5):
    """La porte violette : étoiles d'or, deux grandes courbes et une poussière de clous."""
    P = Porte('porte-etoiles', ogive(1.08, 2.50, 1.55), (0.50, 0.16, 1.0), graine)
    g = P.g
    bois = peinture('violet', (0.17, 0.040, 0.31), 0.38, vernis=0.45)
    orv = lisse('oretoile', (0.93, 0.62, 0.17), 0.2, 1.0)
    email = lisse('email', (0.012, 0.010, 0.085), 0.12, 0.2, Coat_Weight=1.0)
    gemme = lisse('gemme', (0.55, 0.25, 1.0), 0.03, Transmission_Weight=0.7, IOR=1.6,
                  Emission_Color=(0.35, 0.12, 0.9, 1), Emission_Strength=0.6)
    cad = acajou('cadre_violet', (0.22, 0.055, 0.060))
    P.naissance = 1.55
    P.planches(bois, 7)
    P.cadre(cad, orv, perles=False)
    P.sculpte(orv, pas=0.095)
    P.palmette(orv, gemme)
    P.seuil(cad)
    for pts, r_ in ((((-0.47, 0.06), (-0.30, 0.55), (-0.40, 1.00), (-0.22, 1.42), (0.05, 1.55), (0.30, 1.50)), 0.022),
                    (((-0.44, 0.10), (0.00, 0.30), (0.18, 0.70), (0.08, 1.02)), 0.017),
                    (((-0.36, 0.70), (-0.08, 0.98), (-0.12, 1.30)), 0.012),
                    (((-0.30, 0.16), (0.16, 0.18), (0.42, 0.42)), 0.013)):
        (xa, za), (xb, zb) = pts[-2], pts[-1]
        a_ = math.atan2(zb - za, xb - xa)
        rv = 0.05 + r_ * 2
        cx, cz_ = xb - rv * math.cos(a_ - math.pi / 2), zb - rv * math.sin(a_ - math.pi / 2)
        brin(P.V, orv, list(pts) + volute(cx, cz_, rv, 1, a_ - math.pi / 2, 1.2, 14)[1:], -0.034,
             [r_ * 0.6, r_, r_ * 0.6, 0.004], 120, 8)
    # médaillon d'émail : ciel étoilé
    O._tour(P.V, email, [(0.20, 0), (0.19, 0.022), (0.12, 0.036), (0.001, 0.042)], 64, (0, -0.02, 1.86),
            rot=(math.pi / 2, 0, 0), nom='email', fond=False)
    for R in (0.205, 0.245):
        O._anneau(P.V, orv, R, 0.022, 0.013, (0, -0.036, 1.86), (math.pi / 2, 0, 0), 72)
    for i in range(24):
        a = TAU * i / 24
        perle(P.V, orv, (0.225 * math.cos(a), -0.032, 1.86 + 0.225 * math.sin(a)), 0.008, 8)
    etoile(P.V, orv, 0, 1.86, 0.17, -0.07, 4, 0.18)
    etoile(P.V, orv, 0, 1.86, 0.10, -0.064, 4, 0.22, math.pi / 4)
    perle(P.V, gemme, (0, -0.10, 1.86), 0.03, 10)
    etoile(P.V, orv, -0.02, 1.33, 0.20, -0.03, 4, 0.16)
    for x, z, r in ((-0.30, 2.14, 0.045), (0.31, 2.12, 0.038), (0.12, 2.28, 0.028), (-0.27, 1.40, 0.055),
                    (0.22, 1.08, 0.040), (-0.18, 0.92, 0.07), (0.35, 0.34, 0.06), (-0.10, 0.17, 0.038),
                    (0.08, 0.66, 0.030), (-0.41, 1.05, 0.028), (0.40, 1.55, 0.035)):
        etoile(P.V, orv, x, z, r, -0.028, 4, 0.2)
    for _ in range(70):
        x = g.uniform(-0.48, 0.48)
        z = g.uniform(0.07, haut(P.c, x) - 0.09)
        perle(P.V, orv, (x, -0.022, z), g.uniform(0.0035, 0.007), 6)
    # clous-gemmes sur le chambranle
    for x, z in ogive(1.40, 2.74, 1.55, 24)[5:-5:4]:
        perle(P.F, gemme, (x, -0.13, z), 0.020, 8)
        O._anneau(P.F, orv, 0.026, 0.014, 0.009, (x, -0.128, z), (math.pi / 2, 0, 0), 20)
    P.gonds(orv)
    P.bouton(M.metal('laiton'), x=0.37, z=1.02)
    P.derriere()
    ouvrir(P.R, ouverture)
    return P.R


def porte_vitrail(ouverture=0.0, graine=6):
    """La porte de vitrail : verre irisé tenu par des lianes de bois, sous un arc de travers."""
    contour = courbe([(-0.55, 0), (-0.59, 0.55), (-0.53, 1.15), (-0.56, 1.70), (-0.42, 2.12), (-0.15, 2.38),
                      (0.20, 2.56)], 48)
    contour += courbe([(0.20, 2.56), (0.28, 2.28), (0.52, 2.02), (0.59, 1.55), (0.54, 0.9), (0.58, 0.4),
                       (0.55, 0)], 48)[1:]
    P = Porte('porte-vitrail', contour, (1.0, 0.48, 0.80), graine)
    g = P.g
    bois = acajou('liane_bois', (0.48, 0.17, 0.050))
    cad = acajou('cadre_vitrail', (0.36, 0.105, 0.034))
    orv = lisse('orvitrail', (0.85, 0.60, 0.22), 0.22, 1.0)
    P.naissance = 1.50
    verre = lumiere('vitrail', (1, 1, 1), (0.55, 1.3), 'tex-vitrail.png', (-0.6, 0.0, 1.2, 2.56))
    dedans = [(x * 0.965, max(0.03, z - 0.02)) for x, z in contour]
    plaque(P.V, verre, dedans, -0.005, 0.005, 0, 'verre')
    plomb = lisse('plomb', (0.20, 0.13, 0.055), 0.35, 1.0)
    teintes = dict(or_=(1.0, 0.55, 0.03), rose=(0.95, 0.03, 0.28), violet=(0.24, 0.03, 0.80), bleu=(0.01, 0.22, 0.85),
                   turq=(0.0, 0.55, 0.45), vert=(0.18, 0.60, 0.02), rouge=(0.85, 0.06, 0.01))
    verres = {k: lumiere('vit_' + k, v, (0.85, 1.9)) for k, v in teintes.items()}
    for x, z, a, l, t in ((0.0, 1.60, 90, 0.62, 'or_'), (-0.02, 1.52, 122, 0.54, 'rose'), (0.02, 1.52, 58, 0.54, 'violet'),
                          (-0.04, 1.28, 148, 0.48, 'bleu'), (0.04, 1.30, 32, 0.48, 'rose'), (-0.06, 1.00, 138, 0.52, 'turq'),
                          (0.06, 0.98, 44, 0.52, 'or_'), (-0.06, 0.72, 160, 0.42, 'violet'), (0.06, 0.70, 18, 0.42, 'turq'),
                          (-0.05, 0.40, 130, 0.52, 'rouge'), (0.05, 0.38, 52, 0.52, 'bleu'), (0.0, 0.30, 90, 0.50, 'vert'),
                          (-0.01, 0.98, 100, 0.48, 'vert'), (0.01, 0.94, 78, 0.48, 'rouge')):
        a = math.radians(a)
        c_, s_ = math.cos(a), math.sin(a)
        prof = [(0, 0), (0.18, 0.17), (0.45, 0.26), (0.72, 0.18), (1.0, 0.0), (0.72, -0.18), (0.45, -0.26), (0.18, -0.17)]
        pts = [(x + (u * c_ - w_ * s_) * l, z + (u * s_ + w_ * c_) * l) for u, w_ in prof]
        k = ((abs(x) * 7 + z * 13 + l) % 1.0) * 0.003
        plaque(P.V, verres[t], pts, -0.012 - k, -0.006, 0, 'vitre')
        O._tube(P.V, plomb, [(px, -0.016, pz) for px, pz in pts + [pts[0]]], 0.0075, n=60, cotes=6, nom='plomb')
        O._tube(P.V, plomb, [(x, -0.017, z), (x + c_ * l, -0.017, z + s_ * l)], 0.0045, n=4, cotes=5, nom='nervure')
    # encadrement du vantail et remplage en lianes
    moulure(P.V, bois, dedans, [(0.004, 0.03), (0.004, -0.035), (-0.02, -0.052), (-0.055, -0.052), (-0.075, -0.035),
                                 (-0.08, 0.0), (-0.08, 0.03), (0.004, 0.03)])
    plaque(P.V, bois, [(-0.55, 0.028), (0.55, 0.028), (0.55, 0.22), (0.20, 0.19), (-0.55, 0.30)], -0.046, 0.03, 0.02,
           'plinthe')

    def liane(pts, r, y=-0.034):
        brin(P.V, bois, pts, y, r, 80, 12)
    liane([(-0.05, 0.16), (0.03, 0.62), (-0.04, 1.05), (0.02, 1.52)], [0.045, 0.034, 0.022, 0.012], -0.042)
    liane([(-0.48, 0.24), (-0.40, 0.80), (-0.52, 1.35), (-0.36, 1.90), (-0.06, 2.30)], [0.034, 0.028, 0.018, 0.008])
    liane([(0.48, 0.18), (0.38, 0.75), (0.52, 1.30), (0.36, 1.88), (0.18, 2.48)], [0.034, 0.028, 0.018, 0.008])
    for s_, x, z in ((1, -0.36, 1.90), (-1, 0.36, 1.88), (1, -0.41, 0.72), (-1, 0.40, 0.66)):
        liane(volute(x + s_ * 0.06, z, 0.065, -s_, math.pi if s_ > 0 else 0.0, 1.25, 12), [0.016, 0.009, 0.004])
    for x, z in ((0.02, 1.52), (-0.04, 1.05), (0.03, 0.62), (-0.36, 1.90), (0.36, 1.88)):
        O._sphere(P.V, orv, 0.028, (x, -0.085, z), 16, 10, (1, 0.6, 1))
    for i in range(4, len(contour) - 4, 7):     # feuilles sur la torsade du cadre
        x, z = contour[i]
        x2, z2 = contour[i + 1]
        n_ = Vector((-(z2 - z), x2 - x)).normalized()
        signe = 1 if x2 >= x and z2 >= z else -1
        feuille(P.F, orv, x + n_.x * 0.17, z + n_.y * 0.17,
                math.atan2(z2 - z, x2 - x) + (0.9 if i % 2 else -0.9), 0.11, -0.16)
    # chambranle : deux brins de bois enroulés, sans perles
    P.cadre(cad, orv, 0.20, perles=False, chapiteaux=False)
    for k, (u, y, r) in enumerate(((0.035, -0.105, 0.030), (0.165, -0.125, 0.026))):
        pts = []
        for i in range(2, len(contour) - 2):
            (xa, za), (x, z), (xb, zb) = contour[i - 1], contour[i], contour[i + 1]
            n = Vector((-(zb - za), xb - xa)).normalized()
            onde = 0.018 * math.sin(i * 0.42 + k * 2.5)
            pts.append((x + n.x * (u + onde), y, z + n.y * (u + onde)))
        O._tube(P.F, cad, pts, r, n=220, cotes=10, nom='torsade')
    x, z = 0.20, 2.76
    brin(P.F, cad, [(-0.22, 2.56), (0.02, 2.70), (x, z), (0.34, 2.90), (0.44, 2.86), (0.40, 2.78), (0.35, 2.82)],
         -0.09, [0.028, 0.045, 0.040, 0.022, 0.014, 0.008], 60, 10)
    brin(P.F, cad, [(0.52, 2.40), (0.36, 2.62), (x, z), (0.06, 2.84), (0.03, 2.78), (0.08, 2.76)], -0.08,
         [0.024, 0.040, 0.030, 0.012, 0.007], 50, 10)
    perle(P.F, orv, (x, -0.15, 2.72), 0.035, 16)
    P.seuil(cad)
    P.gonds(orv)
    P.bouton(M.metal('laiton'), x=0.39, z=1.02)
    P.derriere(0.9)
    ouvrir(P.R, ouverture)
    return P.R


PORTES = {
    'givre': (porte_givre, 'La porte de givre'),
    'mousse': (porte_mousse, 'La porte de mousse'),
    'coquille': (porte_coquille, 'La porte à la coquille'),
    'soleil': (porte_soleil, 'La porte du soleil'),
    'etoiles': (porte_etoiles, 'La porte aux étoiles'),
    'vitrail': (porte_vitrail, 'La porte de vitrail'),
}


# ---------------------------------------------------------------- studio, éclairage, rendus



def studio(porte):
    s = bpy.context.scene
    w = bpy.data.worlds.new('noir')
    s.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0, 0, 0, 1)
    # sol sombre et verni qui se perd dans le noir
    m, nt, b = M._nouvelle('p_sol')
    M._set(b, Base_Color=(0.022, 0.016, 0.014, 1), Roughness=0.2, Specular_IOR_Level=0.4)
    sombre = _img(nt, 'tex-acajou.png', M._coord(nt, (0.6, 0.6, 0.6)))
    if sombre:
        nt.links.new(_mix(nt, 1.0, sombre, (0.11, 0.09, 0.09), 'MULTIPLY'), b.inputs['Base Color'])
    tc = M._n(nt, 'ShaderNodeTexCoord')
    d = M._n(nt, 'ShaderNodeVectorMath', operation='DISTANCE')
    mul = M._n(nt, 'ShaderNodeVectorMath', operation='MULTIPLY')
    mul.inputs[1].default_value = (0.8, 0.7, 1)
    nt.links.new(tc.outputs['Object'], mul.inputs[0])
    nt.links.new(mul.outputs[0], d.inputs[0])
    d.inputs[1].default_value = (0, -0.1, 0)
    r = M._n(nt, 'ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
    r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = 0.45, 1.05
    nt.links.new(d.outputs['Value'], r.inputs['Value'])
    noir = M._n(nt, 'ShaderNodeEmission')
    noir.inputs['Strength'].default_value = 0
    mix = M._n(nt, 'ShaderNodeMixShader')
    nt.links.new(r.outputs[0], mix.inputs['Fac'])
    nt.links.new(b.outputs[0], mix.inputs[1])
    nt.links.new(noir.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    plaque(None, m, [(-4, 0), (4, 0), (4, 0.01), (-4, 0.01)], -4, 1.25, 0, 'sol').location.z = -0.05
    o = bpy.context.scene.objects['sol']
    o.location.z = -0.046

    def lampe(nom, pos, vise, e, c, taille, ty=None):
        L = bpy.data.lights.new(nom, 'AREA')
        L.color, L.size, L.energy = c, taille, e
        if ty:
            L.shape, L.size_y = 'RECTANGLE', ty
        o = O._lier(bpy.data.objects.new(nom, L))
        o.location = pos
        o.rotation_euler = (Vector(vise) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
        o['e'] = e
        o.visible_camera = False
        o['studio'] = 1
    lampe('cle', (-2.3, -2.2, 3.7), (0, 0, 1.3), 140, (1.0, 0.76, 0.52), 1.1)
    lampe('froid', (2.1, -0.65, 2.2), (0.3, 0, 1.3), 48, (0.36, 0.55, 1.0), 0.35, 2.2)
    lampe('rasant', (-1.7, -0.55, 1.1), (0, 0, 1.4), 12, (1.0, 0.62, 0.38), 0.25, 1.6)
    lampe('doux', (0.5, -4.0, 1.6), (0, 0, 1.3), 36, (0.85, 0.86, 1.0), 3.0)
    cam = bpy.data.cameras.new('cam')
    c = O._lier(bpy.data.objects.new('cam', cam))
    s.camera = c
    D = DISTANCE
    c.location = (0, -D, CENTRE_Z)
    c.rotation_euler = (math.pi / 2, 0, 0)
    cam.sensor_fit = 'VERTICAL'
    cam.sensor_height = 32
    cam.lens = 32 * D / HAUTEUR_VUE
    # caméra légèrement haute pour voir le sol : décalage plutôt que bascule
    c.location.z = CENTRE_Z + 0.55
    cam.shift_y = -0.55 / HAUTEUR_VUE
    s.render.engine = 'CYCLES'
    cy = s.cycles
    cy.device = 'CPU'
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.02
    cy.use_denoising = True
    cy.denoiser = 'OPENIMAGEDENOISE'
    cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces, cy.transmission_bounces = 7, 3, 4, 6
    cy.transparent_max_bounces = 24
    cy.caustics_reflective = cy.caustics_refractive = False
    cy.sample_clamp_indirect = 4.0
    cy.blur_glossy = 0.5
    s.render.use_persistent_data = True
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.render.image_settings.file_format = 'PNG'


def eclairer(allume, jour=1.0, plein=0.0):
    """allume : lumière de derrière ; jour : lampes du studio ; plein : montée à l'ouverture."""
    for m in bpy.data.materials:
        if 'f1' in m:
            f = m['f1'] if allume else m['f0']
            if allume:
                f *= 1 + plein * (0.9 if '_fond' in m.name else 0.6)
            m.node_tree.nodes['em'].inputs['Strength'].default_value = f
    for o in bpy.context.scene.objects:
        if o.type == 'LIGHT' and 'e' in o:
            if 'studio' in o:
                o.data.energy = o['e'] * jour
            else:
                o.data.energy = o['e'] * (1 + plein * 5) if allume else 0


def rendre(f, larg, haut_, ech):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = larg, haut_
    s.cycles.samples = ech
    s.render.filepath = f + '.tmp.png'
    t = time.time()
    bpy.ops.render.render(write_still=True)
    os.replace(f + '.tmp.png', f)
    print(f'{os.path.basename(f)} {time.time() - t:.0f}s', flush=True)


def seuil_ecran(larg, haut_):
    """Repères à l'écran (fractions, origine en haut à gauche) pour la progression."""
    from bpy_extras.object_utils import world_to_camera_view as w2c
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y = larg, haut_
    bpy.context.view_layer.update()

    def p(x, z):
        v = w2c(s, s.camera, Vector((x, 0, z)))
        return [round(v.x, 4), round(1 - v.y, 4)]
    return p


def produire(cle, final=False, quoi=('fermee', 'ouvre'), sortie=None, refaire=False):
    from PIL import Image, ImageChops
    fab, titre = PORTES[cle]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    t0 = time.time()
    R = fab()
    reculer(R)
    studio(R)
    tri = O.triangles(R)
    dest = sortie or os.path.join(ICI, '..', 'portes', cle)
    tmp = os.path.join(TRAVAIL, cle + ('-final' if final else ''))
    os.makedirs(dest, exist_ok=True)
    os.makedirs(tmp, exist_ok=True)
    L, H = (960, 1280) if final else (480, 640)
    lo, ho = (480, 640) if final else (240, 320)
    n_ouv, col = 14, 7

    def besoin(f):
        return refaire or not os.path.exists(f)
    if 'fermee' in quoi:
        a, ab = f'{tmp}/fermee.png', f'{tmp}/allumee.png'
        if besoin(a):
            eclairer(False)
            rendre(a, L, H, 96 if final else 40)
        if besoin(ab):
            eclairer(True)
            rendre(ab, L, H, 96 if final else 40)
        A, B = Image.open(a).convert('RGB'), Image.open(ab).convert('RGB')
        A.save(f'{dest}/fermee.webp', quality=92, method=6)
        ImageChops.subtract(B, A).save(f'{dest}/lueur.webp', quality=92, method=6)
    if 'ouvre' in quoi:
        mos = Image.new('RGB', (lo * col, ho * ((n_ouv + col - 1) // col)))
        for i in range(n_ouv):
            f = f'{tmp}/ouvre-{i:02d}.png'
            if besoin(f):
                u = i / (n_ouv - 1)
                e = u * u * (3 - 2 * u)
                ouvrir(R, e)
                eclairer(True, 1.0, e ** 2)
                rendre(f, lo, ho, 48 if final else 16)
            mos.paste(Image.open(f).convert('RGB'), ((i % col) * lo, (i // col) * ho))
        mos.save(f'{dest}/ouvre.webp', quality=88, method=6)
        ouvrir(R, 0)
    p = seuil_ecran(L, H)
    w, c = R['largeur'], list(R['lumiere'])
    fiche = dict(id=cle, titre=titre, couleur=[round(255 * v ** (1 / 2.2)) for v in c], triangles=tri,
                 images=n_ouv, colonnes=col, duree=0.9, l=L, h=H, lo=lo, ho=ho,
                 sol=p(0, 0.01), contour=[p(*q) for q in contour_de(R)])
    json.dump(fiche, open(f'{dest}/fiche.json', 'w'), ensure_ascii=False)
    base = os.path.dirname(os.path.normpath(dest))
    tout = [json.load(open(f'{base}/{d}/fiche.json')) for d in PORTES if os.path.exists(f'{base}/{d}/fiche.json')]
    open(f'{base}/fiches.js', 'w').write('window.FICHES=' + json.dumps(tout, ensure_ascii=False) + ';\n')
    print(cle, 'fait en', round(time.time() - t0), 's,', tri, 'triangles', flush=True)


if __name__ == '__main__':
    opt = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
    ids = [a for a in sys.argv[1:] if not a.startswith('--')] or list(PORTES)
    for cle in ids:
        produire(cle, 'final' in opt, opt.get('quoi', 'fermee,ouvre').split(','), opt.get('sortie'), 'refaire' in opt)
