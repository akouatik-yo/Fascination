"""Outils des merveilles mécaniques (matières et formes communes à merveilles_meca*.py)."""
import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

import objets as O

TAU = math.tau
V = Vector
IMAGES = os.environ.get('MERVEILLES_IMAGES', '')     # dossier des images générées (hors dépôt)
TEXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'merveilles', '_textures')


# ---------------------------------------------------------------- matières

def mat(nom, couleur, rugo=0.4, metal=0.0, emis=0.0, emis_col=None, **k):
    """Principled en une ligne ; les clés k sont les noms d'entrées avec _ pour l'espace."""
    m = bpy.data.materials.get('d_' + nom)
    if m:
        return m
    m = bpy.data.materials.new('d_' + nom)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*couleur, 1)
    b.inputs['Roughness'].default_value = rugo
    b.inputs['Metallic'].default_value = metal
    if emis:
        b.inputs['Emission Color'].default_value = (*(emis_col or couleur), 1)
        b.inputs['Emission Strength'].default_value = emis
    for c, v in k.items():
        b.inputs[c.replace('_', ' ')].default_value = v
    return m


def laiton():
    return O.M.metal('laiton', 0.24)


def vieux():
    return O.M.metal('vieilor', 0.34)


def fer():
    return O.M.metal('fer', 0.42)


def orpoli():
    return mat('orpoli', (0.95, 0.62, 0.20), 0.16, 1.0)


def email(nom, couleur, rugo=0.16):
    return mat('email_' + nom, couleur, rugo, 0.0, Coat_Weight=0.8, Coat_Roughness=0.05)


def nacre(nom, couleur, film=420.0, rugo=0.2, metal=0.6):
    return mat('nacre_' + nom, couleur, rugo, metal, Thin_Film_Thickness=film, Thin_Film_IOR=1.45,
               Coat_Weight=0.5, Coat_Roughness=0.08)


def cristal(nom='cristal', couleur=(0.96, 0.98, 0.98), rugo=0.015, ior=1.45):
    return mat(nom, couleur, rugo, 0.0, Transmission_Weight=1.0, IOR=ior)


def verre():
    return O.M.verre()


def bois(ton='acajou'):
    return O.M.bois(ton, 'x')


def lueur(nom, couleur, force):
    return mat('lueur_' + nom, (0, 0, 0), 0.5, 0.0, force, couleur)


def force_lueur(m, f):
    m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = f


def peinture(nom, fichier, repli=(0.75, 0.66, 0.48), rugo=0.25, emis=0.0, vernis=0.6):
    """Image plein cadre sur les UV (cadrans, toiles). Copiée dans merveilles/_textures ; uni si absente."""
    m = bpy.data.materials.get('d_img_' + nom)
    if m:
        return m
    m = bpy.data.materials.new('d_img_' + nom)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rugo
    b.inputs['Coat Weight'].default_value = vernis
    b.inputs['Coat Roughness'].default_value = 0.04
    local = os.path.join(TEXTURES, fichier.replace('.png', '.webp'))
    src = os.path.join(IMAGES, fichier)
    if not os.path.exists(local) and os.path.exists(src):
        from PIL import Image
        os.makedirs(TEXTURES, exist_ok=True)
        im = Image.open(src).convert('RGB')
        im.thumbnail((1024, 1024))
        im.save(local, 'WEBP', quality=92)
    if os.path.exists(local):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(local)
        t.extension = 'EXTEND'
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if emis:
            nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
            b.inputs['Emission Strength'].default_value = emis
    else:
        b.inputs['Base Color'].default_value = (*repli, 1)
        print('image absente :', fichier)
    return m


# ---------------------------------------------------------------- formes

def maille(par, nom, v, f, m, lisse=True, angle=42, recalc=True):
    return O._maille(nom, v, f, m, par, lisse=lisse, angle=angle, recalc=recalc)


def tour(par, m, profil, seg=48, pos=(0, 0, 0), rot=(0, 0, 0), ech=(1, 1, 1), angle=40, fond=True, module=None):
    return O._tour(par, m, profil, seg, pos, ech, 'tour', rot, fond=fond, angle=angle, module=module)


def boite(par, m, dim, pos=(0, 0, 0), ch=0.004, rot=(0, 0, 0), taper=1.0):
    return O._boite(par, m, dim, pos, ch, 3, rot, 'boite', taper)


def tube(par, m, pts, rayon, n=24, cotes=10, aplati=1.0):
    return O._tube(par, m, [V(p) for p in pts], rayon, n, cotes, 'tube', aplati)


def boule(par, m, r, pos=(0, 0, 0), ech=(1, 1, 1), seg=24, ann=16):
    return O._sphere(par, m, r, pos, seg, ann, ech)


def tore(par, m, R, r, pos=(0, 0, 0), rot=(0, 0, 0), seg=64, cotes=10):
    v, f = [], []
    for i in range(seg):
        a = TAU * i / seg
        for j in range(cotes):
            q = TAU * j / cotes
            d = R + r * math.cos(q)
            v.append((d * math.cos(a), d * math.sin(a), r * math.sin(q)))
    for i in range(seg):
        for j in range(cotes):
            x, y = i * cotes + j, i * cotes + (j + 1) % cotes
            u, w = ((i + 1) % seg) * cotes + j, ((i + 1) % seg) * cotes + (j + 1) % cotes
            f.append((x, u, w, y))
    o = maille(par, 'tore', v, f, m, angle=70)
    o.location, o.rotation_euler = pos, rot
    return o


def plaque(par, m, contour, ep, pos=(0, 0, 0), rot=(0, 0, 0), ch=None):
    """Découpe plate : contour [(x, z)] dans le plan XZ, épaisseur selon Y, bords chanfreinés."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, -ep / 2, z)) for x, z in contour]
    face = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[face])
    for e in r['geom']:
        if isinstance(e, bmesh.types.BMVert):
            e.co.y += ep
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    c = ep * 0.22 if ch is None else ch
    if c:
        bords = [e for e in bm.edges if abs(e.verts[0].co.y - e.verts[1].co.y) < 1e-7]
        bmesh.ops.bevel(bm, geom=bords, offset=c, segments=2, profile=0.6, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new('plaque')
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(40))
    me.materials.append(m)
    o = bpy.data.objects.new('plaque', me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = par
    o.location, o.rotation_euler = pos, rot
    return o


def etoile_pts(n, R, r, ph=math.pi / 2):
    return [((R if i % 2 == 0 else r) * math.cos(ph + TAU * i / (2 * n)),
             (R if i % 2 == 0 else r) * math.sin(ph + TAU * i / (2 * n))) for i in range(2 * n)]


def engrenage(par, m, r, dents=24, ep=0.006, pos=(0, 0, 0), rot=(0, 0, 0), rayons=5):
    """Roue dentée ajourée dans le plan XZ (axe Y). Rend un vide qui tourne avec rotation_euler.y."""
    e = O._racine('roue')
    e.parent = par
    e.location, e.rotation_euler = pos, rot
    h = r * 0.11
    n = dents * 6
    ext = [(r - h * 0.5, r - h * 0.5, r + h * 0.5, r + h * 0.5, r - h * 0.5, r - h * 0.5)[i % 6] for i in range(n)]
    ri = r - h * 2.2
    v, f = [], []
    for y in (-ep / 2, ep / 2):
        for rr in (ext, [ri] * n):
            for i in range(n):
                a = TAU * i / n
                v.append((rr[i] * math.cos(a), y, rr[i] * math.sin(a)))
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, n + j, n + i), (2 * n + i, 3 * n + i, 3 * n + j, 2 * n + j),
              (i, 2 * n + i, 2 * n + j, j), (n + i, n + j, 3 * n + j, 3 * n + i)]
    maille(e, 'couronne', v, f, m, angle=30)
    for k in range(rayons):
        a = TAU * k / rayons
        tube(e, m, [(0, 0, 0), (ri * 0.5 * math.cos(a + 0.18), 0, ri * 0.5 * math.sin(a + 0.18)),
                    (ri * 1.02 * math.cos(a), 0, ri * 1.02 * math.sin(a))], r * 0.055, 8, 8, aplati=ep / r * 5)
    tour(e, m, [(r * 0.17, -ep * 0.9), (r * 0.17, ep * 0.9)], 20, rot=(math.pi / 2, 0, 0))
    boule(e, fer(), r * 0.07, (0, -ep, 0), seg=12, ann=8)
    return e


def disque(par, m, r, pos=(0, 0, 0), seg=72, bombe=0.0):
    """Disque face à -Y avec UV plein cadre (cadran)."""
    v, f, uv = [(0, -bombe, 0)], [], [(0.5, 0.5)]
    for k in (0.5, 1.0):
        for i in range(seg):
            a = TAU * i / seg
            v.append((r * k * math.cos(a), -bombe * (1 - k * k), r * k * math.sin(a)))
            uv.append((0.5 + 0.5 * k * math.cos(a), 0.5 + 0.5 * k * math.sin(a)))
    for i in range(seg):
        j = (i + 1) % seg
        f.append((0, 1 + i, 1 + j))
        f.append((1 + i, 1 + seg + i, 1 + seg + j, 1 + j))
    o = maille(par, 'cadran', v, f, m, recalc=False, angle=70)
    o.location = pos
    uvs(o, uv)
    return o


def uvs(o, uv):
    couche = o.data.uv_layers.new(name='uv')
    for p in o.data.polygons:
        for li in p.loop_indices:
            couche.data[li].uv = uv[o.data.loops[li].vertex_index]


def aiguille(par, m, long, larg, pos, ep=0.003):
    """Aiguille partant du centre vers +Z ; tourner rotation_euler.y (sens horaire vu de face : +)."""
    e = O._racine('aig')
    e.parent = par
    e.location = pos
    c = [(-larg * 0.35, -long * 0.22), (0, -long * 0.30), (larg * 0.35, -long * 0.22), (larg * 0.18, 0),
         (larg * 0.25, long * 0.62), (larg * 0.75, long * 0.70), (0, long), (-larg * 0.75, long * 0.70),
         (-larg * 0.25, long * 0.62), (-larg * 0.18, 0)]
    plaque(e, m, c, ep)
    boule(e, orpoli(), larg * 0.55, (0, -ep, 0), (1, 0.6, 1), 14, 10)
    return e


def lunette(par, m, r, pos=(0, 0, 0), ep=None, grains=0):
    """Cerclage mouluré de cadran (axe Y)."""
    ep = ep or r * 0.09
    o = tour(par, m, [(r - ep * 0.2, 0), (r, ep * 0.9), (r + ep * 0.35, ep * 0.55), (r + ep * 0.6, ep * 0.95),
                      (r + ep, ep * 0.5), (r + ep, -ep * 0.4), (r - ep * 0.2, -ep * 0.4), (r - ep * 0.2, 0)],
             96, pos, (math.pi / 2, 0, 0), fond=False, angle=50)
    for i in range(grains):
        a = TAU * i / grains
        boule(par, orpoli(), ep * 0.15, V(pos) + V((math.cos(a) * (r + ep * 0.6), -ep * 0.95, math.sin(a) * (r + ep * 0.6))),
              seg=8, ann=6)
    return o


def plume(par, long, larg, couleurs, pos=(0, 0, 0), courbe=0.12, barbes=60, graine=1, nom='plume'):
    """Vraie plume : rachis et barbes ; part de l'origine vers +Z, dans le plan XZ."""
    g = random.Random(graine)
    e = O._racine(nom)
    e.parent = par
    e.location = pos

    def axe(u):
        return V((courbe * long * u * u, 0, long * u))

    tube(e, mat('rachis', (0.78, 0.66, 0.46), 0.3), [axe(u) for u in (0, .3, .6, .85, 1)],
         [long * 0.010, long * 0.007, long * 0.001], 20, 7)
    lots = [([], []) for _ in couleurs]
    for s in (-1, 1):
        for i in range(barbes):
            u = 0.17 + 0.83 * (i + g.random() * 0.4) / barbes
            w = larg * math.sin(math.pi * min(0.97, (u - 0.12) / 0.9)) ** 0.6 * g.uniform(0.88, 1.06)
            k = min(len(couleurs) - 1, int((u - 0.17) / 0.831 * len(couleurs)))
            v, f = lots[k]
            base = len(v)
            ep = long * 0.83 / barbes * 0.95
            for j, t in enumerate((0, 0.35, 0.7, 1.0)):
                p = axe(min(1.0, u + t * w / long * 0.9)) * 1.0
                p.x = axe(u).x + s * w * t + courbe * long * t * t * w / long
                p.z = long * u + t * w * 0.85 - t * t * w * 0.10
                p.y = -0.10 * w * math.sin(math.pi * t) + g.uniform(-1, 1) * long * 0.0015
                d = ep * (1 - t * 0.75)
                v += [p + V((0, 0, -d / 2)), p + V((0, 0, d / 2))]
            for j in range(3):
                a = base + 2 * j
                f.append((a, a + 2, a + 3, a + 1))
    for (v, f), c in zip(lots, couleurs):
        if v:
            maille(e, 'barbes', v, f, c, lisse=True, angle=80, recalc=False)
    return e


def note(par, m, t=0.03, pos=(0, 0, 0)):
    """Petite note de musique."""
    e = O._racine('note')
    e.parent = par
    e.location = pos
    boule(e, m, t * 0.34, (0, 0, 0), (1.25, 0.8, 0.9), 14, 10)
    tube(e, m, [(t * 0.36, 0, 0), (t * 0.38, 0, t * 1.25)], t * 0.07, 3, 8)
    tube(e, m, [(t * 0.38, 0, t * 1.25), (t * 0.75, 0, t * 0.95), (t * 0.80, 0, t * 0.55)], [t * 0.12, t * 0.02], 10, 8)
    return e


def etincelle(par, m, r, pos=(0, 0, 0)):
    """Éclat à quatre branches."""
    e = O._racine('eclat')
    e.parent = par
    e.location = pos
    plaque(e, m, etoile_pts(4, r, r * 0.13), r * 0.08, ch=0)
    return e


def montrer(o, oui):
    """Montre ou cache un objet et sa descendance."""
    for x in [o] + list(o.children_recursive):
        x.hide_render = not oui
        x.hide_viewport = not oui


def arrondir(objs, voxel, lisser=8, m=None, par=None):
    """Fond des volumes en une seule peau douce (corps d'animaux) ; rend le nouvel objet."""
    bm = bmesh.new()
    bpy.context.view_layer.update()
    for o in objs:
        me = o.data.copy()
        me.transform(o.matrix_basis)
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new('peau')
    bm.to_mesh(me)
    bm.free()
    for o in objs:
        bpy.data.objects.remove(o)
    o = bpy.data.objects.new('peau', me)
    bpy.context.scene.collection.objects.link(o)
    r = o.modifiers.new('r', 'REMESH')
    r.mode = 'VOXEL'
    r.voxel_size = voxel
    r.use_smooth_shade = True
    s = o.modifiers.new('s', 'SMOOTH')
    s.factor = 0.6
    s.iterations = lisser
    dg = bpy.context.evaluated_depsgraph_get()
    fini = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = fini
    fini.materials.clear()
    fini.materials.append(m)
    o.parent = par
    return o


class Souple:
    """Maillages déformables : garde les points au repos (repère du parent) et applique f(P) -> P."""

    def __init__(self, objs):
        bpy.context.view_layer.update()
        self.l = []
        for o in objs:
            if o.type != 'MESH':
                continue
            m = o.matrix_basis.copy()
            o.data.transform(m)
            o.matrix_basis = Matrix.Identity(4)
            p = np.empty(len(o.data.vertices) * 3, np.float32)
            o.data.vertices.foreach_get('co', p)
            self.l.append((o, p.reshape(-1, 3).copy()))

    def __call__(self, f):
        for o, p in self.l:
            o.data.vertices.foreach_set('co', np.asarray(f(p.copy()), np.float32).ravel())
            o.data.update()


def rinceau(par, m, pos, t, rot=(0, 0, 0), ep=None):
    """Fleuron symétrique (deux volutes et une palmette), face à -Y, largeur ~ 2 t."""
    e = O._racine('rinceau')
    e.parent = par
    e.location, e.rotation_euler = pos, rot
    ep = ep or t * 0.085
    for s in (-1, 1):
        pts = [(s * t * x, 0, t * z) for x, z in ((0.08, -0.08), (0.40, 0.14), (0.78, 0.12), (1.0, -0.08),
                                                   (0.86, -0.25), (0.70, -0.14), (0.78, -0.04))]
        tube(e, m, pts, [ep, ep * 0.8, ep * 0.35], 28, 7)
        tube(e, m, [(s * t * 0.30, 0, t * 0.08), (s * t * 0.44, 0, t * 0.34), (s * t * 0.62, 0, t * 0.36), (s * t * 0.62, 0, t * 0.24)],
             [ep * 0.7, ep * 0.25], 14, 6)
    for i in (-2, -1, 0, 1, 2):
        a = i * 0.42
        l = t * (0.48 - 0.07 * abs(i))
        boule(e, m, t * 0.075, (math.sin(a) * l * 0.62, 0, math.cos(a) * l * 0.62 - t * 0.04), (0.9, 0.6, 2.3), 10, 8)
        e.children[-1].rotation_euler.y = a
    boule(e, m, t * 0.12, (0, 0, -t * 0.08), (1, 0.7, 1), 14, 10)
    return e


def pieds(par, m, r, n=3, z=0.0, t=0.016, ph=-math.pi / 2):
    """Pieds boules sous un socle (l'objet repose à z, le socle commence à z + t * 1.6)."""
    for k in range(n):
        a = ph + TAU * k / n + math.pi / n
        boule(par, m, t, (r * math.cos(a), r * math.sin(a), z + t * 0.8), (1, 1, 0.8), 20, 14)
        tore(par, m, t * 0.62, t * 0.22, (r * math.cos(a), r * math.sin(a), z + t * 1.5), seg=24, cotes=6)
