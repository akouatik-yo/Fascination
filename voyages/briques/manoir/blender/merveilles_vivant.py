"""Merveilles vivantes du manoir : bocaux, vivant, minéraux, fioles, eau et feu.

Pour chaque merveille : `nom()` construit (vide parent, posé à l'origine, face vers -Y, en mètres) et
`nom_action(obj, n)` pose les images clés 1..n ; `INFOS[nom]` décrit la fiche. Les boucles se ferment
à l'image n+1. Les objets marqués `hors_cadre` (étincelles, gouttes) ne comptent pas dans le cadrage.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import objets as O
import objets_matieres as M

TAU = math.tau
PI = math.pi
V3 = Vector
INFOS = {}
MERVEILLES = {}
IMAGES = os.environ.get('MANOIR_IMAGES', os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                                                     'merveilles', '_tex'))


def info(nom, etiquette, famille, son, effet, lieu, moment=0.5, boucle='boucle', cadence=12, **k):
    INFOS[nom] = dict(etiquette=etiquette, famille=famille, son=son, effet=effet, lieu=lieu, moment=moment,
                      boucle=boucle, cadence=cadence, **k)


# ---------------------------------------------------------------- rythme

def doux(a, b, u):
    t = min(1.0, max(0.0, (u - a) / (b - a)))
    return t * t * (3 - 2 * t)


def bosse(a, b, c, d, u):
    """0, monte de a à b, tient, redescend de c à d."""
    return doux(a, b, u) * (1 - doux(c, d, u))


def cle(cible, chemin, fct, n, index=-1):
    """Une image clé par image : fct(u) avec u dans [0, 1[."""
    for f in range(1, n + 1):
        v = fct((f - 1) / n)
        if index < 0:
            setattr(cible, chemin, v)
        else:
            getattr(cible, chemin)[index] = v
        cible.keyframe_insert(chemin, index=index, frame=f)


def cle_cache(o, fct, n):
    """fct(u) -> visible ?"""
    cle(o, 'hide_render', lambda u: not fct(u), n)


def cle_val(mat, nom, fct, n):
    """Anime un noeud « Value » nommé d'une matière."""
    s = mat.node_tree.nodes[nom].outputs[0]
    for f in range(1, n + 1):
        s.default_value = fct((f - 1) / n)
        s.keyframe_insert('default_value', frame=f)


def cle_forme(o, geo, n):
    """Déformation : geo(u) -> sommets (même topologie que l'objet), une clé de forme par image."""
    o.shape_key_add(name='b', from_mix=False)
    for f in range(1, n + 1):
        k = o.shape_key_add(name='f%d' % f, from_mix=False)
        k.data.foreach_set('co', [x for p in geo((f - 1) / n) for x in p])
        for g, val in ((f - 1, 0.0), (f, 1.0), (f + 1, 0.0)):
            if 1 <= g <= n:
                k.value = val
                k.keyframe_insert('value', frame=g)


def forme(parent, mat, geo, nom, n=None, col=None, angle=60):
    """Maillage décrit par geo(u) -> (sommets, faces) ; rend l'objet (à animer avec anime_forme)."""
    v, f = geo(0.0)
    o = O._maille(nom, v, f, mat, parent, col=col, angle=angle)
    return o


# ---------------------------------------------------------------- matières

def mat(nom, couleur=(0.5, 0.5, 0.5), rugo=0.5, col=False, **k):
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*couleur, 1)
    b.inputs['Roughness'].default_value = rugo
    for c, v in k.items():
        s = b.inputs[c.replace('_', ' ')]
        s.default_value = (*v, 1) if s.type == 'RGBA' else v
    if col:
        a = nt.nodes.new('ShaderNodeAttribute')
        a.attribute_name = 'col'
        nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
        if 'Emission_Strength' in k:
            nt.links.new(a.outputs['Color'], b.inputs['Emission Color'])
    return m


def valeur(m, nom, v, vers=None):
    n = m.node_tree.nodes.new('ShaderNodeValue')
    n.name = nom
    n.outputs[0].default_value = v
    if vers:
        m.node_tree.links.new(n.outputs[0], m.node_tree.nodes['Principled BSDF'].inputs[vers])
    return n.outputs[0]


def verre(nom='verre_m', teinte=(0.95, 0.98, 0.97), ior=1.45, rugo=0.0):
    """Verre dont l'ombre reste transparente (l'intérieur des bocaux est éclairé)."""
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = mat(nom, teinte, rugo, Transmission_Weight=1.0, IOR=ior)
    nt = m.node_tree
    lp = nt.nodes.new('ShaderNodeLightPath')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    tr.inputs['Color'].default_value = (*[0.6 + 0.4 * c for c in teinte], 1)
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Shadow Ray'], mx.inputs['Fac'])
    nt.links.new(nt.nodes['Principled BSDF'].outputs[0], mx.inputs[1])
    nt.links.new(tr.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def lumiere(nom, couleur, force):
    return mat(nom, (0, 0, 0), 0.5, Emission_Color=couleur, Emission_Strength=force)


def laiton():
    return mat('laiton_m', (0.75, 0.47, 0.16), 0.24, Metallic=1.0)


def bois_sombre():
    return M.bois('noyer', 'x')


def mat_image(nom, fichier, emission=0.0, rugo=0.4, repli=(0.1, 0.1, 0.15)):
    m = mat(nom, repli, rugo)
    p = os.path.join(IMAGES, fichier)
    if os.path.exists(p):
        nt = m.node_tree
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(p)
        t.extension = 'EXTEND'
        b = nt.nodes['Principled BSDF']
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if emission:
            nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
            b.inputs['Emission Strength'].default_value = emission
    return m


# ---------------------------------------------------------------- formes

def grille(nu, nv, f, ferme_u=False):
    """Surface f(i/(nu), j/(nv)) -> point."""
    v = [f(i / (nu if ferme_u else nu - 1), j / (nv - 1)) for i in range(nu) for j in range(nv)]
    faces = []
    for i in range(nu if ferme_u else nu - 1):
        a, b = i * nv, ((i + 1) % nu) * nv
        for j in range(nv - 1):
            faces.append((a + j, b + j, b + j + 1, a + j + 1))
    return v, faces


def ajoute(v, f, v2, f2):
    d = len(v)
    v.extend(v2)
    f.extend(tuple(i + d for i in x) for x in f2)


def boule(p, r, parent, m, seg=12, ech=(1, 1, 1), nom='b'):
    return O._sphere(parent, m, r, (0, 0, 0), seg, max(6, seg * 2 // 3), ech, nom) if p is None else \
        _placer(O._sphere(parent, m, r, (0, 0, 0), seg, max(6, seg * 2 // 3), ech, nom), p)


def _placer(o, p):
    o.location = p
    return o


def point(parent, pos, energie, couleur, rayon=0.02):
    L = bpy.data.lights.new('l', 'POINT')
    L.energy = energie
    L.color = couleur
    L.shadow_soft_size = 0.0          # ponctuelle : jamais vue à travers le verre
    o = O._lier(bpy.data.objects.new('l', L))
    o.location = pos
    o.parent = parent
    o.visible_glossy = o.visible_camera = o.visible_transmission = False
    return o


def paroi(parent, m, profil, ep, seg=48, nom='paroi', pos=(0, 0, 0)):
    """Récipient de verre à paroi épaisse : profil extérieur (r, z) de bas en haut, ouvert en haut."""
    dedans = [(max(0.001, r - ep), z + (ep if i < 2 else 0)) for i, (r, z) in enumerate(profil)]
    pr = [(0.001, profil[0][1])] + list(profil) + dedans[::-1] + [(0.001, dedans[0][1])]
    return O._tour(parent, m, pr, seg, pos, nom=nom, fond=False, angle=50)


def socle(R, r, h=0.03, z=0.0, m=None, laiton_=True):
    O._tour(R, m or bois_sombre(), [(r, 0), (r * 1.02, h * .3), (r * .96, h * .5), (r * .93, h * .85),
                                    (r * .88, h), (0.001, h)], 48, (0, 0, z), angle=35)
    if laiton_:
        O._anneau(R, laiton(), r * 0.965, h * 0.16, 0.006, (0, 0, z + h * 0.52))
    return z + h


def hors(o):
    o['hors_cadre'] = True
    return o


# ---------------------------------------------------------------- lueurs, gouttes, reflets

def _halo_m(couleur, force, nom=None, puiss=3.0):
    """Lueur douce : transparente, émissive au centre, rien au bord (jamais un disque)."""
    nom = nom or 'halo_%02x%02x%02x_%d_%d' % (*[int(255 * min(1, c)) for c in couleur], int(force * 100), int(puiss * 10))
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes['Principled BSDF'])
    N, L = nt.nodes.new, nt.links.new
    lw = N('ShaderNodeLayerWeight')
    un = N('ShaderNodeMath')
    un.operation = 'SUBTRACT'
    un.inputs[0].default_value = 1.0
    L(lw.outputs['Facing'], un.inputs[1])
    pw = N('ShaderNodeMath')
    pw.operation = 'POWER'
    L(un.outputs[0], pw.inputs[0])
    pw.inputs[1].default_value = puiss
    k = N('ShaderNodeValue')
    k.name = 'force'
    k.outputs[0].default_value = force
    mu = N('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    L(pw.outputs[0], mu.inputs[0])
    L(k.outputs[0], mu.inputs[1])
    em = N('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*couleur, 1)
    L(mu.outputs[0], em.inputs['Strength'])
    tr = N('ShaderNodeBsdfTransparent')
    ad = N('ShaderNodeAddShader')
    L(tr.outputs[0], ad.inputs[0])
    L(em.outputs[0], ad.inputs[1])
    L(ad.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def _sphere_data(r, seg=10, ann=7, ech=(1, 1, 1), c=(0, 0, 0)):
    v, f = [], []
    for i in range(ann + 1):
        t = PI * i / ann
        rr = max(1e-5, r * math.sin(t))
        v += [V3((c[0] + rr * math.cos(TAU * j / seg) * ech[0], c[1] + rr * math.sin(TAU * j / seg) * ech[1],
                  c[2] - r * math.cos(t) * ech[2])) for j in range(seg)]
    for i in range(ann):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            f.append((a, b, b + seg, a + seg))
    return v, f


def lueur(parent, r, couleur, force=1.8, k=3.6, halo=0.55, nom='lueur'):
    """Point de lumière coloré et son halo, en un seul objet."""
    v, f = _sphere_data(r)
    n1 = len(f)
    ajoute(v, f, *_sphere_data(r * k, 14, 10))
    coul = tuple(c * 0.9 for c in couleur)
    m = mat('coeur_lueur_%02x%02x%02x_%d' % (*[int(255 * min(1, c)) for c in couleur], int(force * 10)), (0.02, 0.01, 0.01), 0.4,
            Emission_Color=coul, Emission_Strength=force)
    o = O._maille(nom, v, f, m, parent, recalc=False, angle=80)
    o.data.materials.append(_halo_m(couleur, halo))
    for p in o.data.polygons:
        if p.index >= n1:
            p.material_index = 1
    o.visible_shadow = False
    return o


def goutte(parent, r, teinte, force=0.5, nom='goutte'):
    """Goutte de verre teinté, en larme, avec un filet de lumière."""
    prof = [(1e-4, -r), (r * .65, -r * .78), (r * .98, -r * .2), (r * .85, r * .45), (r * .45, r * 1.15), (r * .16, r * 1.8), (1e-4, r * 2.1)]
    m = mat('goutte_%02x%02x%02x_%d' % (*[int(255 * c) for c in teinte], int(force * 10)), teinte, 0.02, Transmission_Weight=0.9,
            IOR=1.33, Emission_Color=teinte, Emission_Strength=force)
    return O._tour(parent, m, prof, 14, nom=nom, fond=False, angle=80)


def reflet(parent, r, z0, z1, az=-48, large=15, force=0.55, teinte=(0.75, 0.80, 1.0), carreaux=2, pos=(0, 0, 0), nom='reflet'):
    """Reflet de fenêtre peint sur un verre : un voile lumineux, courbe, aux bords fondus."""
    m = bpy.data.materials.get('reflet_m')
    if not m:
        m = bpy.data.materials.new('reflet_m')
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.remove(nt.nodes['Principled BSDF'])
        at = nt.nodes.new('ShaderNodeAttribute')
        at.attribute_name = 'col'
        em = nt.nodes.new('ShaderNodeEmission')
        nt.links.new(at.outputs['Color'], em.inputs['Color'])
        em.inputs['Strength'].default_value = 1.0
        tr = nt.nodes.new('ShaderNodeBsdfTransparent')
        ad = nt.nodes.new('ShaderNodeAddShader')
        nt.links.new(tr.outputs[0], ad.inputs[0])
        nt.links.new(em.outputs[0], ad.inputs[1])
        nt.links.new(ad.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    NU, NV = 10, 24
    v, f, col = [], [], []
    for i in range(NU):
        a = i / (NU - 1)
        q = math.radians(az + large * (a - 0.5)) - PI / 2
        for j in range(NV):
            b = j / (NV - 1)
            v.append(V3((pos[0] + r * math.cos(q), pos[1] + r * math.sin(q), z0 + (z1 - z0) * b + pos[2])))
            bord = math.sin(PI * a) ** 0.6 * doux(0, 0.15, b) * doux(0, 0.3, 1 - b)
            vitre = 1.0 if carreaux < 2 else 1 - 0.85 * math.exp(-((b - 0.62) / 0.035) ** 2)
            k = force * bord * vitre * (0.45 + 0.55 * b)
            col.append((teinte[0] * k, teinte[1] * k, teinte[2] * k))
    for i in range(NU - 1):
        for j in range(NV - 1):
            f.append((i * NV + j, (i + 1) * NV + j, (i + 1) * NV + j + 1, i * NV + j + 1))
    o = O._maille(nom, v, f, m, parent, col=col, recalc=False, angle=80)
    o.visible_shadow = o.visible_diffuse = False
    return o


def lisere(m, force=0.35, couleur=(0.40, 0.55, 1.0), puiss=4.0):
    """Liseré lumineux au bord d'un verre (le bocal se lit sur le noir)."""
    if m.get('lisere'):
        return m
    m['lisere'] = True
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    sortie = nt.nodes['Material Output'].inputs['Surface']
    avant = sortie.links[0].from_socket
    lw = N('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.5
    pw = N('ShaderNodeMath')
    pw.operation = 'POWER'
    L(lw.outputs['Facing'], pw.inputs[0])
    pw.inputs[1].default_value = puiss
    mu = N('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    L(pw.outputs[0], mu.inputs[0])
    mu.inputs[1].default_value = force
    em = N('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*couleur, 1)
    L(mu.outputs[0], em.inputs['Strength'])
    ad = N('ShaderNodeAddShader')
    L(avant, ad.inputs[0])
    L(em.outputs[0], ad.inputs[1])
    L(ad.outputs[0], sortie)
    return m


def bulle_nette(nom='bulle_nette', couleur=(0.65, 1.0, 0.95), force=1.1, puiss=3.0):
    """Bulle dessinée : un cercle clair au bord, transparente au centre."""
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = _halo_m(couleur, 0.04, nom)
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    lw = N('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.5
    pw = N('ShaderNodeMath')
    pw.operation = 'POWER'
    L(lw.outputs['Facing'], pw.inputs[0])
    pw.inputs[1].default_value = puiss
    em = N('ShaderNodeEmission')
    em.inputs['Color'].default_value = (*couleur, 1)
    mu = N('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    L(pw.outputs[0], mu.inputs[0])
    mu.inputs[1].default_value = force
    L(mu.outputs[0], em.inputs['Strength'])
    tr = N('ShaderNodeBsdfTransparent')
    ad = N('ShaderNodeAddShader')
    L(tr.outputs[0], ad.inputs[0])
    L(em.outputs[0], ad.inputs[1])
    L(ad.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


# ================================================================ 1. tentacule

def _tentacule_geo(u, z0=0.035):
    deroule = bosse(0.08, 0.34, 0.80, 0.98, u)
    salut = bosse(0.34, 0.42, 0.72, 0.82, u)
    fond_ = [V3((0.040, 0.038, z0)), V3((-0.052, 0.034, z0 + 0.004)), V3((-0.072, -0.018, z0 + 0.034)),
             V3((-0.030, -0.046, z0 + 0.070)), V3((0.034, -0.024, z0 + 0.088)), V3((0.040, 0.012, z0 + 0.130)),
             V3((0.012, 0.0, z0 + 0.185 + 0.035 * deroule))]
    pts = O._catmull(fond_, 34)
    L, N = 0.37, 50
    ds = L / (N - 1) * (0.40 + 0.66 * deroule)
    p = pts[-1].copy()
    d0 = (pts[-1] - pts[-2]).normalized()
    a0 = math.atan2(d0.x, d0.z)
    for i in range(1, N):
        s = i / (N - 1)
        roule = a0 + 2.2 * s + 13.0 * s ** 1.4           # lové dans le bocal
        droit = a0 * (1 - s) + 0.55 * math.sin(PI * s * 0.9) + 5.4 * s ** 5
        phi = roule + (droit - roule) * deroule ** 0.8
        coucou = math.sin(TAU * (u - 0.34) / 0.16)
        phi += salut * 1.25 * coucou * doux(0.10, 0.75, s) + salut * 0.5 * math.sin(TAU * (u - 0.34) / 0.16 - 1.2) * s * s * 2
        phi += 0.08 * math.sin(TAU * (u * 2 - s * 1.5)) * s
        p += V3((math.sin(phi), -0.22 * math.sin(PI * s) * (1 - deroule * 0.6), math.cos(phi))).normalized() * ds
        if p.z < 0.28:                                     # dans le bocal : on ne traverse pas le verre
            r = math.hypot(p.x, p.y)
            if r > 0.084:
                p.x *= 0.084 / r
                p.y *= 0.084 / r
            p.z = max(p.z, z0 + 0.01)
        pts.append(p.copy())
    N = len(pts)
    ts = [(pts[min(i + 1, N - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(N)]
    ds = 0.0078
    ray = [0.041 * (1 - s) ** 0.80 + 0.0045 for s in (i / (N - 1) for i in range(N))]
    v, f, col = [], [], []
    cotes = 16
    devant = V3((0, -1, 0))
    vent = V3((0.80, -0.60, 0))     # côté des ventouses, de trois quarts
    for i, (c, t) in enumerate(zip(pts, ts)):
        b = t.cross(devant).normalized()
        devant_ = b.cross(t)
        for j in range(cotes):
            q = TAU * j / cotes
            k = 1 + 0.035 * math.sin(i * 1.9) * (1 - i / N)
            v.append(c + (devant_ * math.cos(q) + b * math.sin(q)) * ray[i] * k)
            d = max(0.0, math.cos(q) * 0.6 + math.sin(q) * (0.8 if b.x > 0 else -0.8)) ** 3
            n = 0.5 + 0.5 * noise.noise((i * 0.45, j * 0.8, 0))
            col.append((0.075 + 0.26 * d + 0.08 * n, 0.006 + 0.055 * d, 0.095 + 0.07 * d + 0.07 * n))
    for i in range(N - 1):
        for j in range(cotes):
            x, y = i * cotes + j, i * cotes + (j + 1) % cotes
            f.append((x, y, y + cotes, x + cotes))
    f.append(tuple(range((N - 1) * cotes, N * cotes)))
    # ventouses : deux rangs de petites coupes
    for i in range(4, N - 2, 2):
        t, r = ts[i], ray[i]
        b = t.cross(devant)
        for cote in (-1, 1):
            q = 0.45 * cote
            b2 = t.cross(vent).normalized()
            nr = ((vent - t * vent.dot(t)).normalized() * math.cos(q) + b2 * math.sin(q)).normalized()
            c = pts[i] + nr * r * 0.96 + t * ds * (0.55 if cote > 0 else -0.35)
            a1 = t
            a2 = nr.cross(t).normalized()
            anneaux = [(0.50, -0.05), (0.46, 0.22), (0.30, 0.30), (0.17, 0.14), (0.02, 0.08)]
            base = len(v)
            for rr, h in anneaux:
                for j in range(9):
                    w = TAU * j / 9
                    v.append(c + (a1 * math.cos(w) + a2 * math.sin(w)) * rr * r + nr * h * r)
                    col.append((0.56, 0.20, 0.23) if rr > 0.2 else (0.16, 0.02, 0.09))
            for a in range(len(anneaux) - 1):
                for j in range(9):
                    x, y = base + a * 9 + j, base + a * 9 + (j + 1) % 9
                    f.append((x, y, y + 9, x + 9))
    return v, f, col


info('tentacule', 'Le tentacule se déroule et te fait coucou.', 'bocaux', 'glouglou, deux « plop » et le couvercle qui claque',
     'gouttes et bulles', 'laboratoire, étagère des spécimens', moment=0.54, az=10, el=10)


def tentacule(graine=1):
    R = O._racine('tentacule')
    z = socle(R, 0.15, 0.035)
    V = lisere(verre(), 0.5)
    paroi(R, V, [(0.100, z), (0.122, z + 0.012), (0.128, z + 0.05), (0.128, z + 0.17), (0.118, z + 0.20),
                 (0.098, z + 0.218), (0.098, z + 0.245), (0.106, z + 0.252)], 0.005)
    for h, e in ((0.226, 0.012), (0.244, 0.005)):
        O._anneau(R, laiton(), 0.102, e, 0.006, (0, 0, z + h))
    eau = verre('eau_tentacule', (0.48, 0.90, 0.84), 1.08, 0.02)
    b_ = eau.node_tree.nodes['Principled BSDF']
    b_.inputs['Emission Color'].default_value = (0.02, 0.30, 0.24, 1)
    b_.inputs['Emission Strength'].default_value = 0.10
    O._tour(R, eau, [(0.001, z + 0.006), (0.100, z + 0.008), (0.1215, z + 0.03), (0.1215, z + 0.142),
                     (0.117, z + 0.138), (0.001, z + 0.137)], 48, nom='eau', fond=False)
    O._anneau(R, lumiere('menisque', (0.25, 0.85, 0.75), 0.8), 0.1213, 0.0028, 0.0022, (0, 0, z + 0.141))
    reflet(R, 0.1295, z + 0.045, z + 0.165, -50, 17, 0.6)
    reflet(R, 0.1295, z + 0.05, z + 0.16, 58, 6, 0.5, (0.35, 0.55, 1.0), 1)
    g = random.Random(graine)
    for i in range(34):       # galets au fond
        a, d = g.uniform(0, TAU), g.uniform(0.02, 0.095)
        boule((d * math.cos(a), d * math.sin(a), z + 0.014), g.uniform(0.008, 0.016), R,
              mat('galet%d' % (i % 3), [(0.05, 0.09, 0.10), (0.18, 0.11, 0.06), (0.02, 0.15, 0.13)][i % 3], 0.25),
              8, (1, 1, 0.65))
    m = mat('chair_tentacule', col=True, rugo=0.24, Coat_Weight=0.7, Coat_Roughness=0.08,
            Subsurface_Weight=0.35, Subsurface_Scale=0.02, Emission_Strength=0.07)
    v, f, col = _tentacule_geo(0)
    t = O._maille('bras', v, f, m, R, col=col, angle=70)
    t.location.z = z - 0.02
    ch = O._racine('charniere')
    ch.parent = R
    ch.location = (-0.108, 0.01, z + 0.253)
    O._tour(ch, laiton(), [(0.001, 0), (0.108, 0), (0.112, 0.008), (0.106, 0.018), (0.075, 0.024), (0.028, 0.028),
                           (0.012, 0.038), (0.02, 0.052), (0.001, 0.058)], 48, (0.108, 0, 0), nom='couvercle')
    point(R, (0.02, -0.05, z + 0.03), 0.35, (0.35, 1.0, 0.85))
    point(R, (-0.05, 0.08, z + 0.20), 0.5, (0.9, 0.45, 1.0))
    R['z'] = z
    return R


def tentacule_action(R, n):
    z = R['z']
    objets = {o.name.split('.')[0]: o for o in R.children_recursive}
    cle_forme(objets['bras'], lambda u: _tentacule_geo(u)[0], n)
    cle(objets['charniere'], 'rotation_euler',
        lambda u: -(0.02 + 1.25 * bosse(0.04, 0.18, 0.90, 0.96, u) + 0.10 * math.sin((u - .96) * 90) * (u > .96)), n, 1)
    g = random.Random(7)
    for i in range(12):       # gouttes arrachées par le coucou
        a, d = g.uniform(0, TAU), g.uniform(0.03, 0.10)
        vx, vy, t0, h = d * math.cos(a) * 1.4, d * math.sin(a), g.uniform(0.34, 0.66), g.uniform(0.04, 0.12)
        o = hors(goutte(R, g.uniform(0.0035, 0.0065), (0.25, 0.85, 0.85), 0.55, 'goutte%02d' % i))

        def pos(u, vx=vx, vy=vy, t0=t0, h=h):
            p = (u - t0) / 0.2
            return V3((0.03 + vx * (0.6 + p * 1.4), vy * (1 + p), z + 0.30 + h * 4 * p * (1 - p) - 0.05 * p * p))
        cle(o, 'location', pos, n)
        cle_cache(o, lambda u, t0=t0: t0 <= u < t0 + 0.2, n)
    for i in range(22):       # bulles dans l'eau
        x, y, ph = g.uniform(-0.09, 0.09), g.uniform(-0.09, 0.02), g.random()
        o = boule((0, 0, 0), g.uniform(0.0028, 0.007), R, bulle_nette('bulle_eau', (0.6, 1.0, 0.92), 0.9), 10)
        cle(o, 'location', lambda u, x=x, y=y, ph=ph: V3((x + 0.006 * math.sin(TAU * (u * 3 + ph)), y,
                                                          z + 0.02 + 0.112 * ((u * 2 + ph) % 1))), n)


# ================================================================ 2. méduse

def _cloche_geo(bat, R0, H, z0, festons=12):
    """Ombrelle : bat dans [0, 1] = contractée."""
    def f(a, b):
        q = TAU * a
        t = b * 1.72
        r = R0 * math.sin(min(t, 1.62)) * (1 - 0.22 * bat * doux(0.4, 1.0, b))
        z = z0 + H * math.cos(t) * (1 + 0.22 * bat)
        ond = math.cos(q * festons)
        r *= 1 + 0.07 * ond * doux(0.65, 1.0, b)
        z -= H * 0.09 * abs(math.sin(q * festons / 2)) * doux(0.75, 1.0, b)
        return V3((r * math.cos(q) + 1e-4 * math.cos(q), r * math.sin(q) + 1e-4 * math.sin(q), z))
    return grille(96, 20, f, True)


def _filament_geo(u, k, R0, z0, long_, ray, bat, cotes=5, ampl=1.0, frise=0.0):
    a = TAU * k
    pts = []
    for i in range(22):
        s = i / 21
        r = R0 * (1 - 0.25 * bat * (1 - s)) * (1 - 0.45 * math.sin(PI * s * 0.7))
        w = math.sin(TAU * (s * 1.6 - u * 2) + k * 17)
        r += 0.013 * w * s * ampl
        aa = a + 0.5 * math.sin(TAU * (s * 0.9 - u) + k * 9) * s * ampl
        pts.append(V3((r * math.cos(aa), r * math.sin(aa), z0 - long_ * s * (1 - 0.12 * bat) + 0.012 * bat)))
    v, f = [], []
    O._tube_data(v, f, pts, [ray, ray * 0.6, ray * 0.15], cotes)
    if frise:
        for i in range(len(v)):
            p = v[i]
            s = (z0 - p.z) / long_
            p.x += frise * math.sin(s * 55 + k * 5) * min(1, s * 4)
            p.y += frise * math.cos(s * 47 + k * 3) * min(1, s * 4)
    return v, f


def _gelee(nom, couleur, bord, force):
    m = mat(nom, couleur, 0.08, Transmission_Weight=0.92, IOR=1.08)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    lw = nt.nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.42
    rp = O.M._rampe(nt, lw.outputs['Facing'], [(0.0, [c * 0.06 for c in couleur]), (0.6, [c * 0.35 for c in couleur]), (1.0, bord)])
    nt.links.new(rp, b.inputs['Emission Color'])
    valeur(m, 'force', force, 'Emission Strength')
    return m


def _une_meduse(R, nom, R0, H, z0, long_, teinte, bord, n_fil=22):
    gl = _gelee('gelee_' + nom, teinte, bord, 1.0)
    gl.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.30
    gl.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0.15
    v, f = _cloche_geo(0, R0, H, z0)
    dome = O._maille(nom + '_dome', v, f, gl, R, angle=80)
    coeur = lumiere('coeur_' + nom, (1.0, 0.30, 0.55), 3.0)
    valeur(coeur, 'force', 3.0, 'Emission Strength')
    petits = []
    for i in range(4):      # les quatre anneaux du cœur
        a = TAU * i / 4 + 0.4
        pts = [V3((R0 * .30 * math.cos(a) + R0 * .2 * math.cos(q), R0 * .30 * math.sin(a) + R0 * .2 * math.sin(q),
                   z0 + H * 0.52 - 0.004 * math.sin(q))) for q in [TAU * j / 20 for j in range(21)]]
        petits.append(O._tube(R, coeur, pts, R0 * 0.045, 24, 6, nom=nom + '_coeur'))
    canal = lumiere('canal_' + nom, tuple(0.35 * a + 0.65 * b for a, b in zip((1.0, 0.75, 0.9), bord)), 1.4)
    valeur(canal, 'force', 1.4, 'Emission Strength')
    canaux = []
    for k in range(16):
        v, f = _canal_geo(k, 0, R0, H, z0)
        canaux.append(O._maille(nom + '_canal', v, f, canal, R, angle=70))
    v, f = _cloche_geo(0, R0, H, z0)
    ourlet = [v[i * 20 + 19] for i in range(96)]
    v_, f_ = [], []
    O._tube_data(v_, f_, ourlet + ourlet[:1], R0 * 0.022, 6, False)
    bordure = O._maille(nom + '_ourlet', v_, f_, canal, R, angle=70)
    fil = lumiere('fil_' + nom, bord, 1.4)
    valeur(fil, 'force', 1.4, 'Emission Strength')
    fils, bras = [], []
    for i in range(n_fil):
        v, f = _filament_geo(0, i / n_fil, R0 * 0.94, z0 + H * 0.02, long_ * (0.65 + 0.35 * ((i * 7) % 5) / 4), R0 * 0.013, 0)
        fils.append(O._maille(nom + '_fil', v, f, fil, R, angle=70))
    br = _gelee('bras_' + nom, (1.0, 0.45, 0.55), (1.0, 0.16, 0.30), 1.2)
    for i in range(4):
        v, f = _filament_geo(0, i / 4 + 0.1, R0 * 0.22, z0 + H * 0.4, long_ * 0.8, R0 * 0.14, 0, 8, 0.5, R0 * 0.075)
        bras.append(O._maille(nom + '_bras', v, f, br, R, angle=70))
    lum = point(R, (0, 0, z0 + H * 0.35), 0.4, (0.55, 0.65, 1.0) if nom == 'grande' else (1.0, 0.4, 0.7), 0.03)
    return dict(dome=dome, fils=fils, bras=bras, lum=lum, mats=(gl, coeur, fil, br, canal), R0=R0, H=H, z0=z0, long_=long_,
                petits=petits, canaux=canaux, bordure=bordure)


info('meduse', 'La méduse s’illumine.', 'bocaux', 'souffle d’eau et carillon grave qui enfle', 'lumière qui pulse, paillettes bleues',
     'laboratoire, étagère des spécimens', moment=0.52, az=0, el=8)


def meduse(graine=2):
    R = O._racine('meduse')
    z = socle(R, 0.16, 0.05)
    O._tour(R, mat('velours_noir', (0.006, 0.005, 0.012), 1.0, Specular_IOR_Level=0.03), [(0.144, z), (0.144, z + 0.016), (0.001, z + 0.017)], 48, angle=30)
    O._anneau(R, laiton(), 0.150, 0.016, 0.012, (0, 0, z + 0.008))
    v = lisere(verre('cloche_meduse', (0.97, 0.99, 1.0), 1.2), 0.5)
    prof = [(0.140, z + 0.015), (0.138, z + 0.24)]
    prof += [(0.138 * math.cos(a), z + 0.24 + 0.138 * math.sin(a)) for a in [PI / 2 * i / 10 for i in range(1, 10)]]
    prof += [(0.012, z + 0.379), (0.018, z + 0.395), (0.001, z + 0.402)]
    O._tour(R, v, prof, 56, fond=False, angle=70)
    O._anneau(R, laiton(), 0.140, 0.012, 0.006, (0, 0, z + 0.022))
    reflet(R, 0.1405, z + 0.05, z + 0.245, -55, 13, 0.4)
    R['z'] = z
    _MED[R.name] = [_une_meduse(R, 'grande', 0.090, 0.060, z + 0.250, 0.20, (0.18, 0.34, 1.0), (0.08, 0.48, 1.0)),
                    _une_meduse(R, 'petite', 0.040, 0.029, z + 0.095, 0.065, (1.0, 0.30, 0.65), (1.0, 0.22, 0.55), 12)]
    q = _MED[R.name][1]
    for o in [q['dome'], q['lum'], q['bordure'], *q['canaux'], *q['fils'], *q['bras'], *q['petits']]:
        o.location += V3((0.074, -0.045, 0))
    g = random.Random(graine)
    for i in range(30):
        a, d = g.uniform(0, TAU), g.uniform(0.01, 0.12)
        lueur(R, g.uniform(0.0008, 0.0016), (0.2, 0.55, 1.0), 2.2, 3.5, 0.5, 'pl%02d' % i).location = (d * math.cos(a), d * math.sin(a), z + g.uniform(0.04, 0.32))
    return R


_MED = {}


def meduse_action(R, n):
    for i, m in enumerate(_MED[R.name]):
        ph = 0.0 if i == 0 else 0.22
        bat = lambda u, ph=ph: max(0.0, math.sin(TAU * (u * 2 - ph))) ** 1.5
        haut = lambda u, ph=ph, i=i: (0.016 if i == 0 else 0.014) * math.sin(TAU * (u * 2 - ph) - 1.2) + (
            0.045 * bosse(0.62, 0.76, 0.86, 1.0, u) if i == 1 else 0.0)        # la petite répond : elle monte
        cle_forme(m['dome'], lambda u: [p + V3((0, 0, haut(u))) for p in _cloche_geo(bat(u), m['R0'], m['H'], m['z0'])[0]], n)
        for k, o in enumerate(m['canaux']):
            cle_forme(o, lambda u, k=k: _canal_geo(k, bat(u), m['R0'], m['H'], m['z0'], haut(u))[0], n)

        def bord(u):
            v = _cloche_geo(bat(u), m['R0'], m['H'], m['z0'])[0]
            v_, f_ = [], []
            pts = [v[j * 20 + 19] + V3((0, 0, haut(u))) for j in range(96)]
            O._tube_data(v_, f_, pts + pts[:1], m['R0'] * 0.022, 6, False)
            return v_
        cle_forme(m['bordure'], bord, n)
        nf = len(m['fils'])
        for j, o in enumerate(m['fils']):
            lg = m['long_'] * (0.65 + 0.35 * ((j * 7) % 5) / 4)
            cle_forme(o, lambda u, j=j, lg=lg: [p + V3((0, 0, haut(u))) for p in _filament_geo(
                u, j / nf, m['R0'] * 0.94, m['z0'] + m['H'] * 0.02, lg, m['R0'] * 0.013, bat(u))[0]], n)
        for j, o in enumerate(m['bras']):
            cle_forme(o, lambda u, j=j: [p + V3((0, 0, haut(u))) for p in _filament_geo(
                u, j / 4 + 0.1, m['R0'] * 0.22, m['z0'] + m['H'] * 0.4, m['long_'] * 0.8, m['R0'] * 0.14, bat(u), 8, 0.5,
                m['R0'] * 0.075)[0]], n)
        for o in m['petits']:
            p0 = o.location.copy()
            cle(o, 'location', lambda u, p0=p0: p0 + V3((0, 0, haut(u))), n)
        t = 0.42 if i == 0 else 0.76
        eclat = lambda u, t=t: math.exp(-((u - t) / 0.12) ** 2)
        gl, coeur, fil, br, canal = m['mats']
        cle_val(gl, 'force', lambda u: 0.04 + (1.05 if i == 0 else 1.5) * eclat(u), n)
        cle_val(coeur, 'force', lambda u: 0.25 + 3.5 * eclat(u), n)
        cle_val(canal, 'force', lambda u: 0.10 + 2.0 * eclat(u - 0.02), n)
        cle_val(fil, 'force', lambda u: 0.07 + 1.7 * eclat(u - 0.04), n)
        cle_val(br, 'force', lambda u: 0.12 + 0.7 * eclat(u - 0.02), n)
        cle(m['lum'].data, 'energy', lambda u, i=i: (0.04 + (0.9 if i == 0 else 0.45) * eclat(u)), n)


# ================================================================ 3. nautile

def _spirale(th, fin=1.5 * PI):
    r = 0.105 * math.exp(0.175 * (th - fin))
    return V3((r * math.cos(th), 0, r * math.sin(th))), r


def _coquille(R, cz):
    fin = 1.5 * PI
    deb = fin - 5.2 * PI
    NT, NQ = 220, 36
    v, f, col = [], [], []
    for i in range(NT):
        s = i / (NT - 1)
        th = deb + (fin - deb) * s
        c, r = _spirale(th, fin)
        rad = V3((math.cos(th), 0, math.sin(th)))
        rib = 1 + 0.022 * math.sin(th * 22) * doux(0.2, 0.6, s) + 0.10 * doux(0.93, 1.0, s)
        for j in range(NQ):
            q = TAU * j / NQ
            a = r * 0.56 * rib
            p = c + rad * a * math.cos(q) + V3((0, 1, 0)) * a * 0.92 * math.sin(q) + V3((0, 0, cz))
            v.append(p)
            ext = doux(-0.9, -0.1, math.cos(q))
            ray = doux(0.05, 0.45, math.sin(th * 11 + math.sin(q * 3) * 1.3 + noise.noise((th * 2, q, 0)) * 2))
            k = ext * ray * (1 - 0.6 * doux(0.75, 1.0, s))
            h = th * 1.3 + q * 1.6 + 2.2 * noise.noise((th * 1.5, q * 1.2, 3))
            nac = V3((0.66 + 0.11 * math.sin(h), 0.58 + 0.09 * math.sin(h + 2.1), 0.54 + 0.13 * math.sin(h + 4.2)))
            col.append(tuple(nac.lerp(V3((0.36, 0.085, 0.018)), k)))
    for i in range(NT - 1):
        for j in range(NQ):
            x, y = i * NQ + j, i * NQ + (j + 1) % NQ
            f.append((x, y, y + NQ, x + NQ))
    m = mat('nacre', col=True, rugo=0.19, Metallic=0.45, Coat_Weight=1.0, Coat_Roughness=0.05)
    b = m.node_tree.nodes['Principled BSDF']
    nt = m.node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = M._bruit(nt, tc.outputs['Object'], 16.0, 3.0)
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = 0.3, 0.7
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 250, 750
    nt.links.new(nz, mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], b.inputs['Thin Film Thickness'])
    o = O._maille('coquille', v, f, m, R, col=col, angle=60, recalc=False)
    # intérieur nacré visible par l'ouverture, et bourrelet
    c, r = _spirale(fin, fin)
    rad = V3((0, 0, -1))
    ouv = [c + V3((0, 0, cz)) + rad * r * 0.56 * 1.1 * math.cos(q) + V3((0, 1, 0)) * r * 0.56 * 1.1 * 0.92 * math.sin(q)
           for q in [TAU * j / 40 for j in range(41)]]
    O._tube(R, mat('levre', (0.85, 0.55, 0.38), 0.12, Metallic=0.4, Thin_Film_Thickness=420.0), ouv, 0.0045, 60, 8)
    return o


def _frange_geo(k, cz):
    """Écume : un chapelet de perles sur les deux bords de la lame."""
    v0, _ = _vague_geo(k, cz)
    base = _sphere_data(1.0, 6, 4)
    v, f = [], []
    g = random.Random(12)
    for i in range(3, 70):
        for j in (0, 8):
            for m_ in range(2):
                p = v0[i * 17 + j] + V3((g.gauss(0, 0.0018), g.gauss(0, 0.002), g.gauss(0, 0.0018)))
                r = g.uniform(0.0006, 0.0022) * (0.3 + doux(0.2, 0.9, i / 70)) * min(1, k * 4 + 0.05)
                ajoute(v, f, [p + q * r for q in base[0]], base[1])
    return v, f


def _vague_geo(k, cz):
    """Ruban d'eau qui sort de la coquille et s'enroule ; k = longueur déployée."""
    c, r = _spirale(1.5 * PI)
    dep = c + V3((-0.005, 0, cz + 0.004))
    ctrl = [dep, dep + V3((0.065, -0.005, -0.012)), dep + V3((0.130, -0.012, 0.022)), dep + V3((0.142, -0.008, 0.095)),
            dep + V3((0.104, 0, 0.150)), dep + V3((0.062, 0.004, 0.128)), dep + V3((0.080, 0.002, 0.097)),
            dep + V3((0.100, 0, 0.108))]
    pts = O._catmull(ctrl, 90)

    def f(a, b):
        i = a * max(0.02, k) * 89
        i0 = min(88, int(i))
        p = pts[i0].lerp(pts[i0 + 1], i - i0)
        t = (pts[i0 + 1] - pts[i0]).normalized()
        nor = V3((-t.z, 0, t.x))
        w = (0.036 * (1 - a) ** 0.6 + 0.002) * (0.5 + 0.5 * doux(0, 0.25, a)) * (1 + 0.18 * math.sin(a * 31))
        q = TAU * b
        e = 0.0022 * (1 - a) + 0.0006 + 0.0010 * math.sin(a * 40 - q)
        return p + V3((0, 1, 0)) * w * math.cos(q) + nor * (e * math.sin(q) + 0.005 * math.sin(a * 22 + b * 7) * a)
    v, faces = grille(70, 17, f)
    return v, faces


info('nautile', 'Un nautile nacré : on entend la mer.', 'mer', 'ressac qui monte, puis « plouf »', 'écume et embruns',
     'salle des curiosités, manteau de la cheminée', moment=0.55, az=-8, el=9)


def nautile(graine=3):
    R = O._racine('nautile')
    z = socle(R, 0.115, 0.032)
    cz = z + 0.185
    lt = laiton()
    for s in (-1, 1):       # berceau de laiton à volutes
        for y in (-0.052, 0.052):
            O._tube(R, lt, [(0.085 * s, y * 1.3, z + 0.004), (0.072 * s, y * 1.15, z + 0.028), (0.048 * s, y, z + 0.046),
                            (0.062 * s, y, z + 0.066), (0.085 * s, y, z + 0.078), (0.093 * s, y, z + 0.066),
                            (0.084 * s, y, z + 0.059)], [0.0065, 0.0055, 0.003], 30, 8)
            boule((0.085 * s, y * 1.3, z + 0.006), 0.009, R, lt, 10)
        O._tube(R, lt, [(0.048 * s, -0.052, z + 0.046), (0.048 * s, 0, z + 0.040), (0.048 * s, 0.052, z + 0.046)], 0.005, 12, 8)
    _coquille(R, cz)
    eau = verre('eau_vague', (0.72, 0.96, 1.0), 1.15, 0.02)
    b_ = eau.node_tree.nodes['Principled BSDF']
    b_.inputs['Emission Color'].default_value = (0.02, 0.30, 0.42, 1)
    b_.inputs['Emission Strength'].default_value = 0.10
    lisere(eau, 0.9, (0.45, 0.85, 1.0), 2.0)
    v, f = _vague_geo(1, cz)
    O._maille('vague', v, f, eau, R, angle=70)
    v, f = _frange_geo(1, cz)
    O._maille('frange', v, f, mat('ecume_vague', (0.85, 0.95, 1.0), 0.5, Emission_Color=(0.55, 0.85, 1.0), Emission_Strength=0.35), R, recalc=False)
    R['cz'] = cz
    point(R, (0.12, -0.03, cz - 0.05), 0.25, (0.5, 0.85, 1.0))
    point(R, (-0.02, -0.12, cz + 0.05), 0.15, (1.0, 0.75, 0.5))
    return R


def nautile_action(R, n):
    cz = R['cz']
    objets = {o.name.split('.')[0]: o for o in R.children_recursive}
    k = lambda u: bosse(0.05, 0.48, 0.72, 0.95, u)
    cle_forme(objets['vague'], lambda u: _vague_geo(k(u), cz)[0], n)
    cle_cache(objets['vague'], lambda u: k(u) > 0.03, n)
    g = random.Random(5)
    cle_forme(objets['frange'], lambda u: _frange_geo(k(u), cz)[0], n)
    cle_cache(objets['frange'], lambda u: k(u) > 0.03, n)
    c, r = _spirale(1.5 * PI)
    for i in range(34):
        t0 = g.uniform(0.28, 0.68)
        org = c + V3((g.uniform(0.07, 0.16), g.uniform(-0.035, 0.035), cz + g.uniform(0.01, 0.14)))
        vit = V3((g.uniform(-0.03, 0.06), g.uniform(-0.04, 0.04), g.uniform(0.0, 0.07)))
        o = hors(goutte(R, g.uniform(0.0016, 0.0042), (0.35, 0.80, 0.95), 0.5, 'perle%02d' % i))
        cle(o, 'location', lambda u, t0=t0, org=org, vit=vit: org + vit * ((u - t0) / .2) + V3((0, 0, -0.07 * ((u - t0) / .2) ** 2)), n)
        cle_cache(o, lambda u, t0=t0: t0 <= u < t0 + 0.2, n)
    # un petit poisson saute de la vague
    P = O._racine('poisson')
    P.parent = R
    orange = mat('poisson', (0.95, 0.28, 0.03), 0.2, Metallic=0.6, Emission_Color=(0.8, 0.2, 0.0), Emission_Strength=0.25)
    O._sphere(P, orange, 0.022, (0, 0, 0), 16, 10, (1.35, 0.55, 0.78))
    for s in (-1, 1):
        O._maille('queue', [V3((-0.026, 0, 0)), V3((-0.052, 0, 0.022 * s)), V3((-0.043, 0, 0.002 * s))], [(0, 1, 2)], orange, P)
        boule((0.016, -0.0100 * s, 0.005), 0.0050, P, mat('blanc_poisson', (0.9, 0.9, 0.85), 0.1), 12)
        boule((0.0175, -0.0135 * s, 0.005), 0.0027, P, mat('noir', (0.005, 0.005, 0.005), 0.05), 8)
        voile_p = mat('voile_poisson', (1.0, 0.45, 0.08), 0.3, Transmission_Weight=0.5, IOR=1.05, Emission_Color=(1.0, 0.35, 0.03), Emission_Strength=0.45)
        v, f = grille(10, 7, lambda a, b: V3((-0.026 - 0.032 * a * (1 - 0.35 * math.sin(PI * b)), 0.004 * math.sin(a * 7 + b * 9) * a,
                                              (2 * b - 1) * (0.004 + 0.022 * a))))
        O._maille('caudale', v, f, voile_p, P, recalc=False)
        O._maille('dorsale', [V3((0.012, 0, 0.015)), V3((-0.006, 0, 0.032)), V3((-0.022, 0, 0.026)), V3((-0.016, 0, 0.011))], [(0, 1, 2, 3)], voile_p, P, recalc=False)
        O._maille('pect', [V3((0.004, -0.012 * s, -0.004)), V3((-0.016, -0.024 * s, -0.018)), V3((-0.010, -0.014 * s, -0.004))], [(0, 1, 2)], voile_p, P, recalc=False)
        for k in range(4):
            O._tube(P, orange, [(0.004 - 0.008 * k, -0.0121 * s * (1 - 0.1 * k), 0.012), (-0.001 - 0.008 * k, -0.0125 * s * (1 - 0.1 * k), 0.0), (0.004 - 0.008 * k, -0.0121 * s * (1 - 0.1 * k), -0.012)], 0.0009, 10, 5)
    saut = lambda u: min(1, max(0, (u - 0.40) / 0.45))
    cle(P, 'location', lambda u: V3((0.055 + 0.080 * saut(u), -0.045, cz + 0.02 + 0.10 * 4 * saut(u) * (1 - saut(u)))), n)
    cle(P, 'rotation_euler', lambda u: -1.1 + 2.3 * saut(u), n, 1)
    for o in P.children_recursive:
        cle_cache(o, lambda u: 0.40 < u < 0.85, n)
    cle(objets['coquille'], 'rotation_euler', lambda u: 0.0, n, 1)


# ================================================================ 4. bateau en bouteille

_RB = 0.118          # rayon intérieur
_XB = (-0.20, 0.145)  # longueur utile


def _houle(x, y, u):
    h = 1.6 * (0.015 * math.sin(x * 40 - TAU * u * 2 + y * 11) + 0.007 * math.sin(x * 82 + TAU * u * 3 - y * 37)
               + 0.0030 * math.sin(x * 160 - TAU * u * 4 + y * 74)
               + 0.012 * max(0, math.sin(x * 29 - TAU * u + 1.0 + y * 8)) ** 5)
    # la grande lame qui se dresse à gauche
    c = -0.140 + 0.016 * math.sin(TAU * u)
    d = (x - c) / (0.034 if x < c else 0.017)
    return h + (0.058 + 0.020 * math.sin(TAU * u - 0.6)) * math.exp(-d * d) * (1 - 2.5 * y * y / 0.118 ** 2 * 0.3)


def _mer_geo(u, cz):
    NX, NS, NA = 110, 30, 14
    rm = _RB * 0.975
    niv = -0.040
    v, f = [], []
    for i in range(NX):
        x = _XB[0] + 0.004 + (_XB[1] - _XB[0] - 0.008) * i / (NX - 1)
        w = math.sqrt(rm * rm - niv * niv)
        bords = []
        for j in range(NS):
            y = -w + 2 * w * j / (NS - 1)
            att = 0.62 + 0.38 * math.sin(PI * j / (NS - 1))
            h = min(niv + _houle(x, y, u) * att, rm * 0.62)
            yy = max(-1, min(1, y / w)) * math.sqrt(max(1e-6, rm * rm - h * h)) if j in (0, NS - 1) else y
            bords.append(V3((min(_XB[1] - 0.004, x + _deferle(x, y, u) * att), yy, cz + h)))
        v += bords
        a0, a1 = math.atan2(bords[-1].z - cz, bords[-1].y), math.atan2(bords[0].z - cz, bords[0].y)
        if a1 > a0:
            a1 -= TAU
        for j in range(1, NA + 1):
            a = a0 + (a1 - a0) * j / (NA + 1)
            v.append(V3((x, rm * math.cos(a), cz + rm * math.sin(a))))
    K = NS + NA
    for i in range(NX - 1):
        for j in range(K):
            a, b = i * K + j, i * K + (j + 1) % K
            f.append((a, b, b + K, a + K))
    f.append(tuple(range(K)))
    f.append(tuple(range((NX - 1) * K, NX * K))[::-1])
    return v, f


def _eau_mer(cz):
    m = mat('mer', (0.06, 0.38, 0.42), 0.03, Transmission_Weight=0.92, IOR=1.22, Emission_Color=(0.0, 0.14, 0.17), Emission_Strength=0.18)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    M._relief(nt, b, M._bruit(nt, tc.outputs['Object'], 70.0, 4.0, 0.65), 0.8, 0.006)
    return m


def _navire(parent):
    N = O._racine('navire')
    N.parent = parent
    coque, pont = M.bois('acajou', 'x'), M.bois('miel', 'x')
    lt = laiton()
    corde = mat('corde', (0.035, 0.022, 0.012), 0.8)

    def sec(a, b):
        x = -0.075 + 0.15 * a
        w = 0.030 * math.sin(PI * min(0.97, a * 0.80 + 0.12)) + 0.002
        h = 0.024 + 0.026 * max(0, 0.3 - a) + 0.016 * max(0, a - 0.75)
        q = PI * (b - 0.5)
        return V3((x + 0.01 * max(0, a - 0.7) * abs(math.cos(q)), w * math.sin(q), h - (h + 0.016) * math.cos(q) ** 0.7
                   if abs(math.cos(q)) > 1e-6 else h))
    v, f = grille(24, 16, sec)
    O._maille('coque', v, f, coque, N, angle=60)
    for b in (0.0, 1.0):
        O._tube(N, lt, [sec(i / 10, b) for i in range(11)], 0.0022, 20, 6)
    for b in (0.09, 0.17, 0.83, 0.91):      # bordés et préceinte
        O._tube(N, lt if b in (0.17, 0.83) else corde, [sec(i / 10, b) for i in range(11)], 0.0009, 24, 5)
    v, f = grille(24, 2, lambda a, b: sec(a, b) + V3((0, 0, -0.004)))
    O._maille('pont', v, f, pont, N)
    for b, s in ((0.125, -1), (0.875, 1)):
        for i in range(7):                    # sabords éclairés
            p = sec(0.16 + 0.11 * i, b)
            O._boite(N, lumiere('sabord', (1.0, 0.45, 0.06), 3.0), (0.0055, 0.0015, 0.0042), tuple(p + V3((0, s * 0.0006, 0))), 0.0004)
    O._boite(N, coque, (0.030, 0.044, 0.018), (-0.062, 0, 0.040), 0.003)
    for y in (-0.012, 0.0, 0.012):
        boule((-0.079, y, 0.042), 0.0030, N, lumiere('sabord', (1.0, 0.45, 0.06), 3.0), 8)
    voile = mat('voile', (0.86, 0.74, 0.50), 0.8, Emission_Color=(0.5, 0.35, 0.15), Emission_Strength=0.14)
    mats_ = ((-0.040, 0.105, 0.036), (0.004, 0.135, 0.044), (0.046, 0.102, 0.034))
    for x, h, lv in mats_:
        O._tube(N, coque, [(x, 0, 0.015), (x, 0, h + 0.006)], [0.0028, 0.0012], 4, 6)
        etages = 2 if h < 0.12 else 3
        for e in range(etages):
            zt = h - 0.006 - e * (h - 0.038) / etages
            zb = zt - (h - 0.038) / etages + 0.006
            w = lv * (0.62 + 0.38 * e / max(1, etages - 1))
            v, f = grille(8, 8, lambda a, b, zt=zt, zb=zb, w=w, x=x: V3((
                x + 0.019 * math.sin(PI * b) * (1 - 0.3 * (2 * a - 1) ** 2) + 0.003,
                (2 * a - 1) * w * (0.9 + 0.1 * b), zb + (zt - zb) * (1 - b) + 0.004 * math.sin(PI * a) * b)))
            O._maille('voile', v, f, voile, N, angle=80)
            O._tube(N, coque, [(x, -w, zt), (x, w, zt)], 0.0014, 2, 5)
        for bx, by in ((x - 0.022, -0.028), (x - 0.022, 0.028), (x + 0.004, -0.030), (x + 0.004, 0.030)):
            O._tube(N, corde, [(x, 0, h), (bx, by, 0.027)], 0.0005, 2, 4)
    for a, b in (((0.125, 0, 0.052), (0.046, 0, 0.102)), ((0.046, 0, 0.102), (0.004, 0, 0.135)), ((0.004, 0, 0.135), (-0.040, 0, 0.105)),
                 ((-0.040, 0, 0.105), (-0.078, 0, 0.055)), ((0.115, 0, 0.048), (0.046, 0, 0.065))):
        O._tube(N, corde, [a, b], 0.0005, 2, 4)
    O._maille('foc', [V3((0.118, 0, 0.052)), V3((0.052, 0.002, 0.092)), V3((0.056, 0.006, 0.040))], [(0, 1, 2)], voile, N)
    O._maille('fanion', [V3((0.004, 0, 0.150)), V3((-0.034, 0, 0.143)), V3((0.004, 0, 0.136))], [(0, 1, 2)],
              mat('rouge_vif', (0.6, 0.02, 0.01), 0.4, Emission_Color=(0.6, 0.02, 0.01), Emission_Strength=0.4), N)
    O._tube(N, coque, [(0.004, 0, 0.135), (0.004, 0, 0.152)], 0.001, 2, 5)
    O._tube(N, coque, [(0.07, 0, 0.026), (0.125, 0, 0.052)], 0.0018, 3, 5)
    N.scale = (1.22, 1.22, 1.22)
    point(N, (-0.07, -0.04, 0.06), 0.06, (1.0, 0.6, 0.2), 0.008)
    point(N, (0.03, -0.08, 0.09), 0.05, (1.0, 0.8, 0.55), 0.008)
    return N


info('bateau-bouteille', 'Le bateau en bouteille, pris dans sa tempête.', 'mer', 'vent, vagues, un coup de tonnerre lointain',
     'éclair et embruns', 'salle des curiosités, manteau de la cheminée', moment=0.34, az=-9, el=8)


def bateau_bouteille(graine=4):
    R = O._racine('bateau_bouteille')
    bo = bois_sombre()
    O._boite(R, bo, (0.40, 0.17, 0.032), (-0.015, 0, 0.016), 0.01, 3)
    O._boite(R, bo, (0.43, 0.20, 0.012), (-0.015, 0, 0.006), 0.004)
    cz = 0.032 + 0.05 + _RB
    lt = laiton()
    for x in (-0.15, 0.10):
        for y in (-0.062, 0.062):
            O._tour(R, lt, [(0.012, 0), (0.007, 0.008), (0.005, 0.045), (0.009, 0.052), (0.004, 0.062)], 14, (x, y * 1.08, 0.032))
            boule((x, y * 1.08, 0.032 + 0.066), 0.009, R, lt, 10)
        O._tube(R, lt, [(x, 0.074 * math.sin(a), cz - 0.125 * math.cos(a)) for a in [-0.66 + 1.32 * i / 8 for i in range(9)]],
                0.005, 16, 8)
    V = lisere(verre('bouteille', (0.88, 0.98, 0.97), 1.14), 0.7, (0.35, 0.65, 1.0))
    r = _RB
    prof = [(0.001, _XB[0] - 0.022), (r * 0.6, _XB[0] - 0.02), (r * 0.94, _XB[0] - 0.008), (r + 0.004, _XB[0] + 0.015),
            (r + 0.004, _XB[1] - 0.03), (r * 0.92, _XB[1]), (r * 0.62, _XB[1] + 0.028), (0.036, _XB[1] + 0.052),
            (0.034, _XB[1] + 0.105), (0.043, _XB[1] + 0.11), (0.043, _XB[1] + 0.128), (0.033, _XB[1] + 0.132)]
    O._tour(R, V, prof, 64, (0, 0, cz), rot=(0, PI / 2, 0), nom='verre', fond=False, angle=60)
    liege = mat('liege', (0.38, 0.21, 0.09), 0.9)
    O._tour(R, liege, [(0.031, 0), (0.034, 0.055), (0.001, 0.056)], 20, (_XB[1] + 0.105, 0, cz), rot=(0, PI / 2, 0))
    O._tour(R, lt, [(0.036, 0), (0.038, 0.012), (0.035, 0.016)], 32, (_XB[1] + 0.07, 0, cz), rot=(0, PI / 2, 0), fond=False)
    # deux longs reflets le long de la bouteille
    for haut_, force, larg in ((0.80, 0.35, 0.012), (-0.86, 0.18, 0.006)):
        L_ = _XB[1] - _XB[0] - 0.06
        zz = (r + 0.005) * math.sin(haut_)
        v_, f_ = grille(24, 6, lambda a, b: V3((_XB[0] + 0.02 + L_ * a, -math.sqrt(max(0, (r + 0.005) ** 2 - (zz + larg * (b - .5)) ** 2)), cz + zz + larg * (b - .5))))
        col = [(0.75 * k, 0.82 * k, 1.0 * k) for i in range(24) for j in range(6) for k in [force * math.sin(PI * i / 23) ** 0.5 * math.sin(PI * j / 5)]]
        reflet(R, 0.001, 0, 0.001, nom='amorce', force=0.0).hide_render = True
        o = O._maille('reflet_long', v_, f_, bpy.data.materials['reflet_m'], R, col=col, recalc=False)
        o.visible_shadow = False
    v, f = _mer_geo(0, cz)
    O._maille('mer', v, f, _eau_mer(cz), R, angle=75)
    g = random.Random(graine)
    germes = []
    for i in range(900):
        x = g.uniform(_XB[0] + 0.015, _XB[1] - 0.015) if i % 3 else g.gauss(-0.138, 0.018)
        x = max(_XB[0] + 0.01, x)
        germes.append((x, g.uniform(-0.95, 0.95), g.uniform(0.0012, 0.0036), g.gauss(0, 0.003), g.uniform(-0.002, 0.004), False))
    for i in range(160):
        germes.append((g.uniform(_XB[0] + 0.01, _XB[1] - 0.01), 0, g.uniform(0.0008, 0.0022), 0, g.uniform(-0.004, 0.002), True))
    R['germes'] = repr(germes)
    v, f = _ecume_geo(0, cz, germes)
    O._maille('ecume', v, f, mat('ecume_mer', (0.80, 0.92, 0.95), 0.6, Emission_Color=(0.55, 0.80, 0.90), Emission_Strength=0.28), R, recalc=False)
    ciel = mat_image('ciel', 'e-ciel.png', emission=0.45, rugo=1.0, repli=(0.05, 0.04, 0.10))
    v, f = grille(30, 20, lambda a, b: V3((_XB[0] + 0.012 + (_XB[1] - _XB[0] - 0.024) * a,
                                           _RB * 0.955 * math.cos(-0.33 + 1.75 * b),
                                           cz + _RB * 0.955 * math.sin(-0.33 + 1.75 * b))))
    o = O._maille('ciel', v, f, ciel, R, angle=80)
    uv = o.data.uv_layers.new(name='UVMap')
    for p in o.data.polygons:
        for li in p.loop_indices:
            co = o.data.vertices[o.data.loops[li].vertex_index].co
            uv.data[li].uv = ((co.x - _XB[0]) / (_XB[1] - _XB[0]), math.atan2(co.z - cz, co.y) / 1.5 + 0.22)
    _navire(R)
    R['cz'] = cz
    point(R, (-0.06, -0.02, cz + 0.07), 0.18, (0.65, 0.75, 1.0), 0.02)
    return R


def bateau_bouteille_action(R, n):
    cz = R['cz']
    germes = eval(R['germes'])
    objets = {o.name.split('.')[0]: o for o in R.children_recursive}
    cle_forme(objets['mer'], lambda u: _mer_geo(u, cz)[0], n)
    cle_forme(objets['ecume'], lambda u: _ecume_geo(u, cz, germes)[0], n)
    N = objets['navire']
    x0 = -0.030
    h = lambda x, u: _houle(x, -0.015, u)
    cle(N, 'location', lambda u: V3((x0 + 0.012 * math.sin(TAU * u), -0.020, cz - 0.030 + (h(x0, u) + h(x0 + .04, u) + h(x0 - .04, u)) / 3 * 0.8)), n)
    cle(N, 'rotation_euler', lambda u: V3((0.22 * math.sin(TAU * u * 2 + 1), -math.atan2(h(x0 + .05, u) - h(x0 - .05, u), 0.1) * 0.75, -0.42)), n)
    ec = lumiere('eclair', (0.55, 0.42, 1.0), 7)
    quand = [(lambda u: 0.28 <= u < 0.40), (lambda u: 0.62 <= u < 0.72)]
    for k, x in enumerate((0.075, -0.075)):
        br = _eclair_geo(V3((x, 0.066, cz + 0.098)), 9 + k, 0.13)
        v, f, vh, fh = [], [], [], []
        for pts, ray in br:
            O._tube_data(v, f, pts, [ray, ray * 0.4], 5)
            O._tube_data(vh, fh, pts, [ray * 7, ray * 4], 8)
        for nom, vv, ff, mm in (('eclair%d' % k, v, f, ec), ('halo_eclair%d' % k, vh, fh, _halo_m((0.45, 0.30, 1.0), 0.45, 'halo_eclair', 2.0))):
            o = O._maille(nom, vv, ff, mm, R)
            cle_cache(o, quand[k], n)
        l = point(R, (x, 0.0, cz + 0.05), 0.0, (0.7, 0.65, 1.0), 0.03)
        cle(l.data, 'energy', lambda u, k=k: 1.3 if quand[k](u) else 0.0, n)


# ================================================================ 5. salamandre

def _salamandre_geo(u):
    bat = math.sin(TAU * u * 2) * bosse(0.35, 0.5, 0.75, 0.92, u)
    tete = bosse(0.15, 0.35, 0.8, 0.95, u)
    souffle = 1 + 0.035 * math.sin(TAU * u * 2)
    # museau -> bout de la queue
    vire = math.sin(TAU * u) * tete          # la tête se tourne vers nous puis se détourne
    fouet = math.sin(TAU * u * 2 + 1.2)
    ctrl = [(0.178 - 0.012 * vire, -0.086 - 0.022 * vire, 0.128 + 0.034 * tete), (0.150 - 0.004 * vire, -0.068 - 0.010 * vire, 0.132 + 0.030 * tete),
            (0.112, -0.040, 0.112 + 0.012 * tete), (0.078, -0.012, 0.082), (0.030, 0.010, 0.070), (-0.025, 0.020, 0.070), (-0.078, 0.016, 0.056),
            (-0.130, -0.005 - 0.012 * fouet, 0.042), (-0.172, 0.006 - 0.028 * fouet, 0.048), (-0.208, 0.030 - 0.040 * fouet, 0.086 + 0.020 * bat),
            (-0.196 + 0.048 * bat, 0.034 - 0.044 * fouet, 0.145 + 0.028 * bat), (-0.148 + 0.066 * bat, 0.012 - 0.050 * fouet, 0.178),
            (-0.116 + 0.070 * bat, -0.004 - 0.056 * fouet, 0.148 - 0.020 * bat)]
    ray = [(0, 0.012), (0.03, 0.030), (0.065, 0.036), (0.10, 0.047), (0.135, 0.038), (0.18, 0.027), (0.25, 0.040), (0.34, 0.046), (0.44, 0.040),
           (0.53, 0.027), (0.62, 0.020), (0.75, 0.013), (0.88, 0.008), (1.0, 0.002)]
    pts = O._catmull(ctrl, 80)
    v, f = [], []
    cotes = 20
    reps = O._reperes(pts)
    for i, (c, (t, a, b)) in enumerate(zip(pts, reps)):
        s = i / 79
        cote = V3((-t.y, t.x, 0)).normalized()
        haut = t.cross(cote)
        if haut.z < 0:
            haut = -haut
        r = O._interp(ray, s)
        large = 1.0 + 0.45 * bosse(0.0, 0.05, 0.12, 0.18, s)
        for j in range(cotes):
            q = TAU * j / cotes
            z = math.sin(q)
            k = 1.0
            if s < 0.115:                       # la bouche : un sillon sous le museau
                k -= 0.22 * math.exp(-((z + 0.20) / 0.17) ** 2) * (1 - doux(0.08, 0.115, s))
            k += 0.34 * math.exp(-((s - 0.088) / 0.022) ** 2 - ((z - 0.74) / 0.22) ** 2)   # arcades des yeux
            v.append(c + (cote * (r * large * math.cos(q) * souffle) + haut * (r * (0.74 if z > 0 else 0.56) * z * souffle)) * k)
    for i in range(79):
        for j in range(cotes):
            x, y = i * cotes + j, i * cotes + (j + 1) % cotes
            f.append((x, y, y + cotes, x + cotes))
    f.append(tuple(range(cotes))[::-1])
    f.append(tuple(range(79 * cotes, 80 * cotes)))
    # crête de petites pointes
    for i in range(12, 66, 3):
        t = reps[i][0]
        r = O._interp(ray, i / 79)
        base = pts[i] + V3((0, 0, r * 0.75))
        O._tube_data(v, f, [base, base + V3((0, 0, r * 0.30)), base + V3((0, 0, r * 0.52)) - t * 0.004],
                     [r * 0.26, r * 0.13, 0.0006], 6)
    # pattes
    for i, cote_, avant in ((20, -1, True), (20, 1, True), (43, -1, False), (43, 1, False)):
        c, t = pts[i], reps[i][0]
        n_ = V3((-t.y, t.x, 0)).normalized() * cote_
        if n_.y * cote_ > 0 and cote_ < 0:
            pass
        ep = c + n_ * 0.028
        coude = c + n_ * 0.082 + V3((0, 0, 0.020 if avant else 0.012)) - t * (0.014 if avant else -0.020)
        pied = c + n_ * 0.094 + t * (-0.016 if avant else -0.002)
        pied.z = 0.035
        O._tube_data(v, f, O._catmull([ep, (ep + coude) / 2 + V3((0, 0, 0.012)), coude, (coude + pied) / 2, pied], 20),
                     [(0, 0.024), (0.3, 0.019), (0.55, 0.013), (0.8, 0.012), (1.0, 0.0095)], 12)
        dv = (V3((n_.x, n_.y, 0)) + t * (-0.7)).normalized()
        for k in (-0.8, -0.25, 0.3, 0.85):
            d = Matrix.Rotation(k, 3, 'Z') @ dv
            bout = pied + d * 0.040
            bout.z = 0.030
            O._tube_data(v, f, [pied, pied + d * 0.024 + V3((0, 0, 0.008)), bout], [0.0085, 0.0058, 0.0052], 8)
            O._tube_data(v, f, [bout, bout + d * 0.007 + V3((0, 0, -0.001)), bout + d * 0.010 + V3((0, 0, -0.006))], [0.0036, 0.0022, 0.0003], 6)
    return [V3((p.x * 1.18, p.y * 1.18, 0.03 + (p.z - 0.03) * 1.18)) for p in v], f


def _mat_braise(nom, ech, fond=(0.055, 0.036, 0.030), largeur=0.055):
    m = mat(nom, fond, 0.33, Metallic=0.85)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = ech * 0.7
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    ad = nt.nodes.new('ShaderNodeVectorMath')
    ad.operation = 'MULTIPLY_ADD'
    nt.links.new(nz.outputs['Color'], ad.inputs[0])
    ad.inputs[1].default_value = (0.022, 0.022, 0.022)
    nt.links.new(tc.outputs['Object'], ad.inputs[2])
    vo = nt.nodes.new('ShaderNodeTexVoronoi')
    vo.feature = 'DISTANCE_TO_EDGE'
    vo.inputs['Scale'].default_value = ech
    nt.links.new(ad.outputs[0], vo.inputs['Vector'])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = largeur * 1.6, 0.0
    nt.links.new(vo.outputs['Distance'], mr.inputs['Value'])
    # la braise n'affleure que par plaques
    pl = nt.nodes.new('ShaderNodeMapRange')
    pl.inputs['From Min'].default_value, pl.inputs['From Max'].default_value = 0.44, 0.60
    nt.links.new(M._bruit(nt, tc.outputs['Object'], 17.0, 2.0), pl.inputs['Value'])
    fo = nt.nodes.new('ShaderNodeMath')
    fo.operation = 'MULTIPLY'
    nt.links.new(mr.outputs['Result'], fo.inputs[0])
    nt.links.new(pl.outputs['Result'], fo.inputs[1])
    rp = M._rampe(nt, fo.outputs[0], [(0.0, (0, 0, 0)), (0.45, (0.35, 0.012, 0.0)), (0.75, (1.0, 0.16, 0.005)),
                                               (1.0, (1.0, 0.62, 0.10))])
    nt.links.new(rp, b.inputs['Emission Color'])
    # onde de chaleur qui court le long du corps
    sx = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], sx.inputs[0])
    ph = valeur(m, 'phase', 0.0)
    force = valeur(m, 'force', 5.0)
    def calc(op, a, b_=None):
        x = nt.nodes.new('ShaderNodeMath')
        x.operation = op
        for i, val in enumerate((a, b_)):
            if val is None:
                continue
            if isinstance(val, (int, float)):
                x.inputs[i].default_value = val
            else:
                nt.links.new(val, x.inputs[i])
        return x.outputs[0]
    onde = calc('SINE', calc('ADD', calc('MULTIPLY', sx.outputs['X'], 28.0), ph))
    onde = calc('ADD', calc('MULTIPLY', onde, 0.45), 0.75)
    nt.links.new(calc('MULTIPLY', onde, force), b.inputs['Emission Strength'])
    rl = M._bruit(nt, tc.outputs['Object'], 220.0, 3.0)
    M._relief(nt, b, rl, 0.8, 0.004)
    return m


info('salamandre', 'La salamandre de fonte rougeoie.', 'feu', 'braise qui crépite, petit « tss » de métal chaud',
     'étincelles montantes, halo orange', 'salle des curiosités, manteau de la cheminée', moment=0.55, az=12, el=19, marge=1.12)


def salamandre(graine=5):
    R = O._racine('salamandre')
    m = _mat_braise('fonte_braise', 46.0)
    v, f = _salamandre_geo(0)
    O._maille('corps', v, f, m, R, angle=55)
    g = random.Random(graine)
    # pierre plate
    pierre = _mat_braise('pierre_braise', 15.0, (0.050, 0.038, 0.032), 0.012)
    pierre.node_tree.nodes['force'].outputs[0].default_value = 1.6
    pierre.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0.0
    pierre.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.8

    def roc(a, b):
        q, t = TAU * a, PI * b
        r = math.sin(t) ** 0.45 if 0 < b < 1 else 0.0
        p_ = V3((math.cos(q) * r * 2.6, math.sin(q) * r * 2.6, b * 3))
        d = 1 + 0.22 * noise.noise(p_) + 0.10 * noise.noise(p_ * 3.1) + 0.05 * noise.noise(p_ * 8)
        return V3((0.205 * r * d * math.cos(q) + 0.002, 0.135 * r * d * math.sin(q) - 0.008,
                   0.028 - (0.028 * math.cos(t) if b > 0.5 else 0.058 * math.cos(t)) + (0.008 * noise.noise(p_ * 4) if b > 0.5 else 0)))
    v_, f_ = grille(72, 26, roc, True)
    O._maille('roc', v_, f_, pierre, R, angle=35)
    fonte = mat('fonte_paupiere', (0.06, 0.030, 0.022), 0.34, Metallic=0.8)
    oeil = mat('oeil_sal', (0.85, 0.28, 0.0), 0.04, Coat_Weight=1.0, Emission_Color=(1.0, 0.33, 0.005), Emission_Strength=0.9)
    rond = mat('oeil_sal_bord', (0.30, 0.04, 0.0), 0.05, Coat_Weight=1.0, Emission_Color=(0.6, 0.06, 0.0), Emission_Strength=0.6)
    noir = mat('noir', (0.005, 0.005, 0.005), 0.05)
    noms = []
    for k, j in enumerate((3, 7)):
        pos, rot = _oeil_sal_pose(v, j)
        E = O._racine('oeil_s%d' % k)
        E.parent = R
        E.location, E.rotation_euler = pos, rot
        boule((0, 0, 0), 0.0128, E, rond, 24)
        boule((0, -0.0048, 0), 0.0102, E, oeil, 24, (1, 0.9, 1))
        boule((0, -0.0133, 0), 0.0030, E, noir, 14, (0.55, 0.45, 2.7))
        boule((-0.0036, -0.0142, 0.0042), 0.0016, E, lumiere('eclat', (1, 1, 1), 5), 8)
        O._tube(E, fonte, [(0.0138 * math.cos(a), -0.0045, 0.0138 * math.sin(a)) for a in [TAU * i / 12 for i in range(13)]],
                0.0031, 36, 8, nom='bord')
        # paupière du haut : calotte qui descend pour le clin d'œil
        P = O._racine('paupiere%d' % k)
        P.parent = E
        P.rotation_euler = (-0.75, 0, 0)
        O._tour(P, fonte, [(0.0144 * math.sin(t), 0.0144 * math.cos(t)) for t in [PI / 2 * i / 8 for i in range(8, -1, -1)]], 28,
                nom='calotte', fond=False, angle=80)
        noms.append(E.name)
    # narines
    for j in (3, 7):
        centre = sum((v[2 * 20 + q] for q in range(20)), V3()) / 20
        boule(centre + (v[2 * 20 + j] - centre) * 0.97, 0.0040, R, noir, 10, nom='narine%d' % j)
    R['y'] = noms
    for x, y, z, e in ((0.02, 0.0, 0.17, 0.5), (-0.02, -0.10, 0.06, 0.25), (-0.16, 0.08, 0.12, 0.3)):
        point(R, (x, y, z), e, (1.0, 0.30, 0.03), 0.06)
    point(R, (0.16, -0.22, 0.22), 0.25, (1.0, 0.72, 0.45), 0.02)
    return R


def salamandre_action(R, n):
    objets = {o.name.split('.')[0]: o for o in R.children}
    cle_forme(objets['corps'], lambda u: _salamandre_geo(u)[0], n)
    m = bpy.data.materials['fonte_braise']
    chaud = lambda u: bosse(0.1, 0.55, 0.65, 0.98, u)
    cle_val(m, 'phase', lambda u: -TAU * u * 2, n)
    cle_val(m, 'force', lambda u: 0.9 + 4.6 * chaud(u), n)
    geos = [_salamandre_geo(f / n)[0] for f in range(n)]
    for k, nom in enumerate(R['y']):
        E = bpy.data.objects[nom]
        j = (3, 7)[k]
        pose = lambda u, j=j: _oeil_sal_pose(geos[int(round(u * n)) % n], j)
        cle(E, 'location', lambda u: pose(u)[0], n)
        cle(E, 'rotation_euler', lambda u: pose(u)[1], n)
        P = [o for o in E.children if o.name.startswith('paupiere')][0]
        cle(P, 'rotation_euler', lambda u: V3((-0.75 + 2.0 * bosse(0.62, 0.66, 0.70, 0.74, u) + 0.25 * bosse(0.0, 0.05, 0.12, 0.2, u), 0, 0)), n)
    for nom, o in objets.items():
        if nom.startswith('narine'):
            j = int(nom[6:])

            def pos(u, j=j):
                v = geos[int(round(u * n)) % n]
                centre = sum((v[2 * 20 + q] for q in range(20)), V3()) / 20
                return centre + (v[2 * 20 + j] - centre) * 0.97
            cle(o, 'location', pos, n)
    g = random.Random(3)
    for i in range(34):
        ph = g.random()
        x, y = g.uniform(-0.19, 0.16), g.uniform(-0.06, 0.08)
        o = hors(lueur(R, g.uniform(0.0008, 0.0017), (1.0, 0.24 + 0.14 * g.random(), 0.01), 3.0, 3.6, 0.6, 'etincelle%02d' % i))
        cle(o, 'location', lambda u, x=x, y=y, ph=ph: V3((x + 0.025 * math.sin(TAU * (u + ph) * 2), y,
                                                          0.06 + 0.24 * ((u + ph) % 1))), n)
        cle(o, 'scale', lambda u, ph=ph: V3((1, 1, 1 + 1.2 * ((u + ph) % 1))) * max(0.05, 1 - 0.8 * ((u + ph) % 1)), n)
        cle_cache(o, lambda u, ph=ph: ((u + ph) % 1) < 0.25 + 0.6 * chaud(u), n)


# ================================================================ 6. fleur de cristal

def _gemme(parent, m, L, W, ep, nom='petale', facettes=6):
    """Pétale taillé à facettes, pied à l'origine, pointe vers +Z."""
    sec = [(0.0, 0.10), (0.18, 0.55), (0.42, 0.95), (0.62, 1.0), (0.82, 0.68), (1.0, 0.0)]
    v, f = [], []
    for i, (t, w) in enumerate(sec[:-1]):
        for j in range(facettes):
            q = TAU * (j + 0.5 * (i % 2)) / facettes
            v.append(V3((math.cos(q) * W * w, math.sin(q) * ep * w - 0.010 * math.sin(PI * t) ** 1.0, L * t)))
    v.append(V3((0, 0, L)))
    n = len(sec) - 1
    for i in range(n - 1):
        for j in range(facettes):
            a, b = i * facettes + j, i * facettes + (j + 1) % facettes
            c, d = a + facettes, b + facettes
            if i % 2 == 0:
                f += [(a, b, c), (b, d, c)]
            else:
                f += [(a, d, c), (a, b, d)]
    top = (n - 1) * facettes
    f += [(top + j, top + (j + 1) % facettes, len(v) - 1) for j in range(facettes)]
    f.append(tuple(range(facettes))[::-1])
    return O._maille(nom, v, f, m, parent, lisse=False)


info('fleur-cristal', 'Une fleur de cristal, un cœur de lumière.', 'minéraux', 'arpège de verre qui monte',
     'éclats dorés en orbite, cœur qui s’embrase', 'laboratoire, étagère des spécimens', moment=0.55, az=0, el=24)


def fleur_cristal(graine=6):
    R = O._racine('fleur_cristal')
    z = socle(R, 0.085, 0.030)
    lt = laiton()
    for i in range(6):      # feuilles de laiton et pieds
        a = TAU * i / 6 + 0.25
        ca, sa = math.cos(a), math.sin(a)
        O._tube(R, lt, [(0.012 * ca, 0.012 * sa, z), (0.040 * ca, 0.040 * sa, z + 0.022), (0.086 * ca, 0.086 * sa, z + 0.040),
                        (0.115 * ca, 0.115 * sa, z + 0.026), (0.104 * ca, 0.104 * sa, z + 0.012)], [0.012, 0.009, 0.0015], 24, 8, aplati=0.35)
        boule((0.082 * ca, 0.082 * sa, z - 0.022), 0.010, R, lt, 10)
    O._tour(R, lt, [(0.030, 0), (0.016, 0.02), (0.012, 0.045), (0.030, 0.062), (0.022, 0.075), (0.001, 0.076)], 24, (0, 0, z))
    c = z + 0.075
    cristal = verre('cristal_petale', (0.90, 0.84, 1.0), 1.65, 0.01)
    b = cristal.node_tree.nodes['Principled BSDF']
    b.inputs['Thin Film Thickness'].default_value = 430.0
    b.inputs['Emission Color'].default_value = (1.0, 0.55, 0.25, 1)
    valeur(cristal, 'force', 0.02, 'Emission Strength')
    rose = verre('cristal_rose', (1.0, 0.72, 0.86), 1.55, 0.03)
    rose.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1.0, 0.25, 0.45, 1)
    valeur(rose, 'force', 0.08, 'Emission Strength')
    for rang, (nb, L, W, m) in enumerate(((7, 0.138, 0.034, cristal), (6, 0.108, 0.028, cristal), (5, 0.072, 0.019, rose))):
        for i in range(nb):
            P = O._racine('pivot%d' % rang)
            P.parent = R
            a = TAU * (i + 0.37 * rang) / nb
            P.location = (0.020 * (1 - rang * .25) * math.sin(a), -0.020 * (1 - rang * .25) * math.cos(a), c + rang * 0.006)
            P.rotation_euler = (1.0 - rang * .3, 0, a)
            _gemme(P, m, L, W, W * 0.32)
    or_ = lumiere('coeur_or', (1.0, 0.58, 0.14), 5)
    valeur(or_, 'force', 5.0, 'Emission Strength')
    boule((0, 0, c + 0.022), 0.017, R, or_, 20)
    g = random.Random(graine)
    for i in range(14):
        a = TAU * i / 14
        d = g.uniform(0.018, 0.034)
        bout = V3((d * math.cos(a), d * math.sin(a), c + g.uniform(0.055, 0.080)))
        O._tube(R, or_, [(0, 0, c + 0.02), bout * 0.45 + V3((0, 0, c * 0.55 + 0.012)), bout], 0.0011, 8, 5)
        boule(bout, 0.0042, R, or_, 8)
    point(R, (0, 0, c + 0.045), 0.5, (1.0, 0.65, 0.25), 0.025)
    ec = lumiere('eclat_or', (1.0, 0.75, 0.35), 7)
    for i in range(24):
        o = hors(boule((0, 0, 0), g.uniform(0.0011, 0.0028), R, ec, 6))
        o.name = 'mote%02d' % i
    R['c'] = c
    return R


def fleur_cristal_action(R, n):
    c = R['c']
    ouvre = lambda u: bosse(0.05, 0.48, 0.72, 0.98, u)
    for o in R.children:
        if o.name.startswith('pivot'):
            rang = int(o.name[5])
            ferme, ouvert = ((0.34, 1.22), (0.22, 0.85), (0.10, 0.42))[rang]
            az = o.rotation_euler.z
            d = rang * 0.05
            cle(o, 'rotation_euler', lambda u, a=ferme, b=ouvert, az=az, d=d: V3((a + (b - a) * ouvre(u - d * (u < .7)), 0, az)), n)
    eclat = lambda u: math.exp(-((u - 0.55) / 0.14) ** 2)
    cle_val(bpy.data.materials['coeur_or'], 'force', lambda u: 1.0 + 4.5 * eclat(u), n)
    cle_val(bpy.data.materials['cristal_petale'], 'force', lambda u: 0.005 + 0.025 * eclat(u - 0.04), n)
    cle_val(bpy.data.materials['cristal_rose'], 'force', lambda u: 0.03 + 0.20 * eclat(u - 0.02), n)
    lum = [o for o in R.children if o.type == 'LIGHT'][0]
    cle(lum.data, 'energy', lambda u: 0.08 + 0.45 * eclat(u), n)
    g = random.Random(8)
    for o in R.children:
        if o.name.startswith('mote'):
            r, h, ph, sens = g.uniform(0.08, 0.19), g.uniform(0.0, 0.17), g.random(), g.choice((1, 1, -1))
            cle(o, 'location', lambda u, r=r, h=h, ph=ph, s=sens: V3((r * math.cos(TAU * (ph + s * u / 2)) * (0.4 + 0.6 * ouvre(u)),
                                                                      r * math.sin(TAU * (ph + s * u / 2)) * 0.6, c + h + 0.015 * math.sin(TAU * (u + ph)))), n)
            cle_cache(o, lambda u, ph=ph: ouvre(u) > 0.35 + 0.4 * ph, n)


# ================================================================ 7. papillons

def _aile(parent, contour, m, sens, ech, nom='aile'):
    """Aile plate dans le plan XZ, attachée à l'axe du corps ; couleurs en anneaux et nervures."""
    pts = O._catmull([V3((x, 0, z)) for x, z in contour + [contour[0]]], 72)
    racine = V3((0.002, 0, contour[0][1]))
    NR = 18
    v, f, col = [], [], []
    for i in range(NR):
        r = i / (NR - 1)
        for j, p in enumerate(pts):
            q = racine.lerp(p, r)
            q.y = -0.006 * math.sin(PI * r) + 0.0005
            v.append(V3((q.x * sens * ech, q.y * ech, q.z * ech)))
            nerv = 1 - 0.55 * doux(0.80, 1.0, math.cos(j * TAU / 72 * 13)) * doux(0.15, 0.4, r)
            bleu = V3((0.01, 0.10, 0.55)).lerp(V3((0.02, 0.55, 0.95)), doux(0.05, 0.45, r))
            bleu = bleu.lerp(V3((0.08, 0.04, 0.75)), doux(0.55, 0.78, r)) * nerv
            noir = V3((0.004, 0.003, 0.006))
            c = bleu.lerp(noir, doux(0.76, 0.86, r))
            if i == NR - 3 and j % 6 == 2:
                c = V3((0.75, 0.80, 0.90))
            col.append(tuple(c))
    for i in range(NR - 1):
        for j in range(len(pts) - 1):
            a = i * len(pts) + j
            f.append((a, a + 1, a + 1 + len(pts), a + len(pts)))
    return O._maille(nom, v, f, m, parent, col=col, angle=80, recalc=False)


def _papillon(R, pos, ech, penche, nom):
    P = O._racine(nom)
    P.parent = R
    P.location = pos
    P.rotation_euler = (0, penche, 0)
    m = mat('morpho', col=True, rugo=0.22, Metallic=0.75, Thin_Film_Thickness=380.0, Emission_Strength=0.22)
    haut = [(0.002, 0.008), (0.020, 0.040), (0.052, 0.062), (0.078, 0.062), (0.074, 0.038), (0.060, 0.012), (0.035, -0.002)]
    bas = [(0.002, -0.002), (0.034, -0.002), (0.056, -0.014), (0.052, -0.038), (0.032, -0.052), (0.016, -0.044), (0.006, -0.022)]
    ailes = []
    for s in (-1, 1):
        A = O._racine('aile_%s' % ('g' if s < 0 else 'd'))
        A.parent = P
        _aile(A, haut, m, s, ech)
        _aile(A, bas, m, s, ech)
        ailes.append(A)
    corps = mat('corps_pap', (0.015, 0.008, 0.005), 0.55)
    O._sphere(P, corps, 0.006 * ech, (0, -0.002, -0.006 * ech), 10, 10, (1, 1, 5.0))
    boule((0, -0.003, 0.028 * ech), 0.0062 * ech, P, corps, 10)
    for s in (-1, 1):
        O._tube(P, corps, [(0.002 * s, -0.003, 0.030 * ech), (0.012 * s * ech, -0.007, 0.052 * ech), (0.024 * s * ech, -0.006, 0.066 * ech)], 0.0007, 8, 4)
        boule((0.024 * s * ech, -0.006, 0.066 * ech), 0.0016 * ech, P, corps, 6)
    return P, ailes


def _epingle(R, pos, lt):
    x, y, z = pos
    O._tube(R, mat('acier', (0.6, 0.6, 0.65), 0.2, Metallic=1.0), [(x, y + 0.02, z), (x, y - 0.016, z)], 0.0008, 3, 5)
    boule((x, y - 0.018, z), 0.0038, R, lt, 10)


info('papillons', 'Des papillons bleus épinglés… l’un a bougé.', 'vivant', 'un froissement d’ailes, puis le silence',
     'poussière d’écailles bleues', 'salle des curiosités, vitrines bombées', moment=0.47, az=16, el=6)


def papillons(graine=7):
    R = O._racine('papillons')
    bo, lt = bois_sombre(), laiton()
    W, H, z0 = 0.50, 0.46, 0.012
    cz = z0 + H / 2
    O._boite(R, mat('velours_nuit', (0.003, 0.008, 0.045), 1.0, Specular_IOR_Level=0.05), (W - 0.03, 0.012, H - 0.03), (0, 0.032, cz), 0.001)
    for x, y, z, dx, dz in ((0, 0, z0, W, 0.032), (0, 0, z0 + H, W, 0.032), (-W / 2 + .016, 0, cz, 0.032, H), (W / 2 - .016, 0, cz, 0.032, H)):
        O._boite(R, bo, (dx, 0.062, dz), (x, 0.008, z), 0.009, 3)
    for k, (dx, dz) in enumerate(((W - 0.062, 0.004), (0.004, H - 0.062))):
        for s in (-1, 1):
            O._boite(R, lt, (dx, 0.004, dz), (0 if k == 0 else s * (W / 2 - .033), -0.024, cz if k else cz + s * (H / 2 - .018)), 0.001)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * (W / 2 - 0.012), cz + sz * (H / 2 - 0.008)
            boule((x, -0.026, z), 0.014, R, lt, 16, (1, 0.6, 1))
            for a in (0, 1):
                d = (-sx, 0) if a == 0 else (0, -sz)
                O._tube(R, lt, [(x, -0.027, z), (x + d[0] * 0.04 + d[1] * 0.01, -0.028, z + d[1] * 0.04 + d[0] * 0.0),
                                (x + d[0] * 0.075, -0.027, z + d[1] * 0.075)], [0.007, 0.004, 0.001], 10, 6)
    places = [(-0.132, cz + 0.115, 0.95, 0.22), (0.135, cz + 0.120, 0.90, -0.18), (-0.135, cz - 0.118, 0.88, -0.15),
              (0.128, cz - 0.118, 0.98, 0.25), (0.0, cz + 0.150, 0.48, 0.05), (0.002, cz - 0.155, 0.45, -0.3)]
    for i, (x, z, e, a) in enumerate(places):
        _papillon(R, (x, 0.018, z), e, a, 'fixe%d' % i)
        _epingle(R, (x, 0.012, z + 0.006), lt)
    P, ailes = _papillon(R, (0.0, 0.016, cz + 0.004), 1.30, 0.0, 'vif')
    _epingle(R, (0.0, 0.010, cz + 0.010), lt)
    R['cz'] = cz
    point(R, (0, -0.08, cz), 0.12, (0.35, 0.55, 1.0), 0.05)
    g = random.Random(graine)
    po = lumiere('ecaille', (0.15, 0.55, 1.0), 6)
    for i in range(34):
        o = hors(boule((0, 0, 0), g.uniform(0.0008, 0.0022), R, po, 6))
        o.name = 'ecaille%02d' % i
    return R


def papillons_action(R, n):
    cz = R['cz']
    P = [o for o in R.children if o.name.startswith('vif')][0]
    ailes = [o for o in P.children if o.name.startswith('aile_')]
    vol = lambda u: bosse(0.28, 0.46, 0.62, 0.84, u)
    chemin = lambda u: V3((0.17 * vol(u) * math.sin(TAU * (u - 0.28) * 1.4), 0.016 - 0.17 * vol(u),
                           cz + 0.004 + 0.05 * vol(u) + 0.035 * vol(u) * math.sin(TAU * u * 3)))
    cle(P, 'location', chemin, n)
    cle(P, 'rotation_euler', lambda u: V3((-0.55 * vol(u), 0.5 * vol(u) * math.sin(TAU * (u - .2) * 1.5), -0.35 * vol(u) * math.sin(TAU * u))), n)

    def bat(u):
        frisson = 0.55 * math.exp(-((u - 0.14) / 0.025) ** 2) + 0.9 * math.exp(-((u - 0.23) / 0.03) ** 2)
        frisson += 0.6 * math.exp(-((u - 0.93) / 0.022) ** 2)
        enl = bosse(0.26, 0.31, 0.80, 0.86, u)
        return frisson + enl * (0.70 - 0.68 * math.cos(TAU * (u - 0.28) * 9.3))
    for A in ailes:
        s = -1 if A.name.startswith('aile_g') else 1
        cle(A, 'rotation_euler', lambda u, s=s: s * bat(u), n, 2)
    g = random.Random(12)
    for o in R.children:
        if o.name.startswith('ecaille'):
            t0 = g.uniform(0.28, 0.75)
            dec = V3((g.uniform(-0.03, 0.03), g.uniform(-0.02, 0.02), g.uniform(-0.03, 0.02)))
            cle(o, 'location', lambda u, t0=t0, dec=dec: chemin(t0) + dec + V3((0, 0, -0.05 * max(0, u - t0) / .2)), n)
            cle_cache(o, lambda u, t0=t0: t0 <= u < t0 + 0.2, n)


# ================================================================ 8. lotus

def _petale(parent, m, L, W, nom='petale'):
    def f(a, b):
        t = a
        w = W * math.sin(PI * min(0.985, t * 0.86 + 0.07)) ** 0.8 * (1 - doux(0.72, 1.0, t))
        s = 2 * b - 1
        return V3((s * (w + 0.0004), -0.30 * L * math.sin(PI * t * 0.82) + 0.55 * w * s * s - 0.08 * L * doux(0.8, 1, t), L * t))
    v, faces = grille(16, 11, f)
    col = []
    for i in range(16):
        for j in range(11):
            t, s = i / 15, abs(j / 5 - 1)
            veine = 1 - 0.20 * (0.5 + 0.5 * math.cos(j * 2.4)) * doux(0.1, 0.5, t)
            c = V3((0.93, 0.74, 0.62)).lerp(V3((0.90, 0.30, 0.42)), doux(0.12, 0.6, t + 0.15 * s))
            c = c.lerp(V3((0.68, 0.035, 0.20)), doux(0.62, 1.0, t + 0.1 * s))
            col.append(tuple(c * veine))
    return O._maille(nom, v, faces, m, parent, col=col, angle=80, recalc=False)


def _feuille(parent, m, r, pos, fente, g):
    NR, NA = 10, 48
    v, f, col = [], [], []
    for i in range(NR):
        k = i / (NR - 1)
        for j in range(NA):
            a = fente + 0.25 + (TAU - 0.5) * j / (NA - 1)
            d = r * k * (1 + 0.04 * math.sin(a * 7) * k)
            v.append(V3(pos) + V3((d * math.cos(a), d * math.sin(a), 0.004 * k ** 3 + 0.002 * k * math.sin(a * 5))))
            veine = math.cos(a * 11) > 0.93 and k > 0.05
            col.append((0.16, 0.30, 0.05) if veine else (0.020 + 0.03 * k, 0.11 + 0.05 * k, 0.025))
    for i in range(NR - 1):
        for j in range(NA - 1):
            a = i * NA + j
            f.append((a, a + NA, a + NA + 1, a + 1))
    O._maille('feuille', v, f, m, parent, col=col, angle=70, recalc=False)
    for i in range(6):
        a, d = fente + g.uniform(0.6, 5.6), g.uniform(0.4, 0.85) * r
        boule((pos[0] + d * math.cos(a), pos[1] + d * math.sin(a), pos[2] + 0.005), g.uniform(0.003, 0.0065), parent,
              verre('goutte', (0.8, 0.97, 1.0), 1.33), 12, (1, 1, 0.65))


info('lotus', 'Le bourgeon rose s’entrouvre.', 'eau', 'goutte d’eau puis note claire qui s’épanouit',
     'luciole qui s’élève, perles d’eau', 'serre de l’arrière-cour, le bassin', moment=0.55, az=0, el=24)


def lotus(graine=8):
    R = O._racine('lotus')
    g = random.Random(graine)
    lt = laiton()
    z = 0.014
    O._tour(R, lt, [(0.115, 0), (0.10, 0.008), (0.085, 0.014), (0.001, 0.015)], 48)
    for i in range(12):
        a = TAU * i / 12
        boule((0.122 * math.cos(a), 0.122 * math.sin(a), 0.012), 0.012, R, lt, 10)
    V = verre('coupe', (0.90, 0.98, 0.97), 1.18)
    prof = [(0.09, z), (0.155, z + 0.018), (0.188, z + 0.052), (0.196, z + 0.090)]
    paroi(R, V, prof, 0.006, 64)
    O._anneau(R, lt, 0.194, 0.012, 0.010, (0, 0, z + 0.090))
    eau = verre('eau_lotus', (0.62, 0.90, 0.88), 1.06, 0.0)
    O._tour(R, eau, [(0.001, z + 0.007), (0.09, z + 0.008), (0.152, z + 0.023), (0.184, z + 0.054), (0.188, z + 0.070), (0.001, z + 0.070)], 64, nom='eau', fond=False, angle=35)
    fm = mat('feuille_m', col=True, rugo=0.28, Coat_Weight=0.5)
    s = z + 0.074
    _feuille(R, fm, 0.100, (-0.060, -0.055, s), -1.0, g)
    _feuille(R, fm, 0.078, (0.088, 0.035, s - 0.001), 0.9, g)
    _feuille(R, fm, 0.060, (-0.050, 0.095, s - 0.002), 2.6, g)
    pm = mat('petale_lotus', col=True, rugo=0.34, Subsurface_Weight=0.5, Subsurface_Scale=0.015, Coat_Weight=0.25,
             Emission_Strength=0.07)
    c = s + 0.018
    for rang, (nb, L, W) in enumerate(((9, 0.118, 0.040), (8, 0.108, 0.034), (6, 0.090, 0.028))):
        for i in range(nb):
            P = O._racine('pivot%d' % rang)
            P.parent = R
            a = TAU * (i + 0.5 * rang) / nb
            d = 0.030 - rang * 0.008
            P.location = (d * math.sin(a), -d * math.cos(a), c + rang * 0.004)
            P.rotation_euler = (0.5, 0, a)
            _petale(P, pm, L, W)
    O._tour(R, mat('tige', (0.05, 0.16, 0.03), 0.5), [(0.008, z + 0.01), (0.011, s), (0.034, c), (0.001, c + 0.002)], 16)
    O._tour(R, mat('receptacle', (0.75, 0.55, 0.03), 0.4, Emission_Color=(0.9, 0.55, 0.05), Emission_Strength=1.0),
            [(0.012, 0), (0.021, 0.020), (0.018, 0.026), (0.001, 0.027)], 20, (0, 0, c))
    or_ = lumiere('etamine', (1.0, 0.60, 0.08), 2.5)
    for i in range(30):
        a, d = TAU * i / 30, g.uniform(0.022, 0.031)
        bout = (d * math.cos(a), d * math.sin(a), c + g.uniform(0.030, 0.045))
        O._tube(R, or_, [(0.015 * math.cos(a), 0.015 * math.sin(a), c + 0.005), bout], 0.0008, 4, 4)
        boule(bout, 0.0026, R, or_, 6)
    L = O._racine('luciole')
    L.parent = R
    lueur(L, 0.005, (1.0, 0.62, 0.08), 2.4, 4.2, 0.9)
    point(L, (0, 0, 0), 0.22, (1.0, 0.78, 0.3), 0.008)
    for s_ in (-1, 1):
        O._sphere(L, verre('aile_luciole', (0.9, 0.97, 1.0), 1.05), 0.010, (0.010 * s_, 0.002, 0.006), 10, 8, (1, 0.45, 0.12))
    R['c'] = c
    point(R, (0, 0, c + 0.06), 0.07, (1.0, 0.55, 0.3), 0.02)
    return R


def lotus_action(R, n):
    c = R['c']
    ouvre = lambda u: bosse(0.06, 0.50, 0.74, 0.97, u)
    for o in R.children:
        if o.name.startswith('pivot'):
            rang = int(o.name[5])
            ferme, ouvert = ((0.18, 1.38), (0.06, 0.95), (-0.04, 0.50))[rang]
            az = o.rotation_euler.z
            cle(o, 'rotation_euler', lambda u, a=ferme, b=ouvert, az=az, d=rang * 0.04: V3((a + (b - a) * ouvre(u - d * (u < .7)), 0, az)), n)
    L = [o for o in R.children if o.name.startswith('luciole')][0]
    monte = lambda u: bosse(0.38, 0.60, 0.72, 0.92, u)
    cle(L, 'location', lambda u: V3((0.07 * monte(u) * math.sin(TAU * u * 2), -0.03 * monte(u), c + 0.032 + 0.11 * monte(u))), n)


# ================================================================ bocaux ouvragés

def nacre_m():
    return mat('nacre_orn', (0.80, 0.76, 0.82), 0.14, Metallic=0.55, Thin_Film_Thickness=430.0, Coat_Weight=1.0)


def _ornements(R, r, z, nb=6):
    """Rinceaux de laiton et écailles de nacre au pied d'un bocal."""
    lt = laiton()
    for i in range(nb):
        a = TAU * i / nb - PI / 2
        def pt(da, h, k=1.012):
            return V3((r * k * math.cos(a + da), r * k * math.sin(a + da), z + h))
        for s in (-1, 1):
            O._tube(R, lt, [pt(0, 0.004), pt(0.22 * s, 0.012), pt(0.38 * s, 0.036), pt(0.30 * s, 0.062), pt(0.20 * s, 0.052)],
                    [0.0045, 0.0032, 0.0008], 20, 6)
            O._tube(R, lt, [pt(0.20 * s, 0.014), pt(0.20 * s, 0.040), pt(0.40 * s, 0.074)], [0.003, 0.0045, 0.0005], 10, 6, aplati=0.4)
        for k, (da, h, e) in enumerate(((0, 0.022, 1.0), (-0.09, 0.015, 0.7), (0.09, 0.015, 0.7))):
            o = boule(pt(da, h), 0.012 * e, R, nacre_m(), 12, (0.75, 0.4, 1.35))
            o.rotation_euler = (0, -da * 7, a + PI / 2)


def _bocal(R, z, r, h, verre_, lid=True):
    paroi(R, verre_, [(r * 0.80, z), (r * 0.97, z + h * 0.06), (r, z + h * 0.16), (r, z + h * 0.72), (r * 0.93, z + h * 0.84),
                      (r * 0.74, z + h * 0.92), (r * 0.74, z + h)], 0.0045, 56)
    lt = laiton()
    O._anneau(R, lt, r * 0.76, 0.014, 0.008, (0, 0, z + h * 0.975))
    O._anneau(R, lt, r * 0.97, 0.010, 0.008, (0, 0, z + h * 0.035))
    if lid:
        C = O._racine('couvercle')
        C.parent = R
        C.location = (0, 0, z + h)
        O._tour(C, lt, [(r * 0.79, 0), (r * 0.80, 0.014), (r * 0.70, 0.020), (r * 0.48, 0.034), (r * 0.20, 0.040),
                        (r * 0.10, 0.052), (r * 0.16, 0.058), (0.001, 0.060)], 48, angle=35)
        boule((0, 0, 0.076), r * 0.15, C, nacre_m(), 20)
        for i in range(8):
            a = TAU * i / 8
            boule((r * 0.62 * math.cos(a), r * 0.62 * math.sin(a), 0.027), 0.007, C, nacre_m(), 10, (1, 1, 0.6))


def _bulles(R, nb, g, zone, r, nom='bulle', vit=2, ior=0.75):
    """Bulles qui montent en boucle ; zone(g) -> (x, y, z0, z1)."""
    out = []
    for i in range(nb):
        x, y, z0, z1 = zone(g)
        bm_ = verre(nom + '_v', (1, 1, 1), ior)
        bm_.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (0.75, 0.95, 1.0, 1)
        bm_.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0.28
        o = boule((0, 0, 0), g.uniform(*r), R, bm_, 10)
        o.name = '%s%02d' % (nom, i)
        out.append((o, x, y, z0, z1, g.random()))
    return out


def _monter(bulles, n, vit=2):
    for o, x, y, z0, z1, ph in bulles:
        cle(o, 'location', lambda u, x=x, y=y, z0=z0, z1=z1, ph=ph: V3((x + 0.004 * math.sin(TAU * (u * 3 + ph)), y,
                                                                          z0 + (z1 - z0) * ((u * vit + ph) % 1))), n)


_MEM = {}


# ================================================================ 9. l'œil dans son bocal

info('oeil-bocal', 'Un grand œil, dans son bocal, te suit du regard.', 'bocaux', 'petit « bloup » curieux, grelot discret',
     'reflets nacrés, bulles', 'laboratoire, étagère des spécimens', moment=0.80, az=0, el=8)


def oeil_bocal(graine=9):
    R = O._racine('oeil_bocal')
    z = socle(R, 0.135, 0.022, m=laiton())
    V = verre('bocal_oeil', (0.95, 0.99, 0.98), 1.14)
    _bocal(R, z, 0.120, 0.25, V)
    _ornements(R, 0.120, z)
    E = O._racine('globe')
    E.parent = R
    re_ = 0.078
    E.location = (0, 0, z + 0.120)
    blanc = mat('opale', (0.80, 0.76, 0.72), 0.12, Coat_Weight=1.0, Coat_Roughness=0.02, Thin_Film_Thickness=480.0,
                Metallic=0.15, Emission_Color=(0.8, 0.6, 0.5), Emission_Strength=0.05)
    O._sphere(E, blanc, re_, (0, 0, 0), 48, 32)
    iris = mat_image('iris_m', 'e-iris.png', emission=0.35, rugo=0.03, repli=(0.35, 0.18, 0.02))
    iris.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 1.0

    def calotte(a_max, ray, m, nom, uv_r=0.485):
        def f(a, b):
            t = a_max * max(0.002, a)
            q = TAU * b
            bombe = 1 + 0.05 * math.cos(PI / 2 * a) ** 2
            return V3((ray * bombe * math.sin(t) * math.cos(q), -ray * bombe * math.cos(t), ray * bombe * math.sin(t) * math.sin(q)))
        v, faces = grille(20, 61, f)
        o = O._maille(nom, v, faces, m, E, angle=80)
        uv = o.data.uv_layers.new(name='UVMap')
        s_ = ray * math.sin(a_max) * 1.05
        for poly in o.data.polygons:
            for li in poly.loop_indices:
                co = o.data.vertices[o.data.loops[li].vertex_index].co
                uv.data[li].uv = (0.5 + uv_r * co.x / s_, 0.5 + uv_r * co.z / s_)
        return o
    calotte(0.62, re_ * 1.006, iris, 'iris')
    noir = mat('pupille', (0.002, 0.002, 0.002), 0.02, Coat_Weight=1.0)
    calotte(0.19, re_ * 1.020, noir, 'pupille')
    boule((-0.022, -re_ * 1.055, 0.022), 0.0065, R, lumiere('eclat', (1, 1, 1), 6), 10).location.z += z + 0.120
    g = random.Random(graine)
    _MEM[R.name] = _bulles(R, 16, g, lambda g: (g.choice((-1, 1)) * g.uniform(0.060, 0.095), g.uniform(-0.05, 0.05), z + 0.02, z + 0.22), (0.002, 0.0055))
    point(R, (-0.06, -0.04, z + 0.19), 0.12, (1.0, 0.75, 0.45))
    point(R, (0.07, 0.04, z + 0.05), 0.2, (0.35, 0.7, 1.0))
    R['z'] = z
    return R


def oeil_bocal_action(R, n):
    z = R['z']
    E = [o for o in R.children if o.name.startswith('globe')][0]
    def regard(u):
        pts = [(0, 0, 0), (0.10, 0, 0), (0.20, -0.05, 0.62), (0.34, -0.08, 0.62), (0.46, 0.12, -0.60), (0.60, 0.10, -0.60),
               (0.72, -0.28, 0.05), (0.78, 0.0, 0.0), (1.0, 0.0, 0.0)]
        for (a, x0, z0), (b, x1, z1) in zip(pts, pts[1:]):
            if u <= b:
                k = doux(a, b, u)
                return V3((x0 + (x1 - x0) * k, 0, z0 + (z1 - z0) * k))
        return V3((0, 0, 0))
    cle(E, 'rotation_euler', regard, n)
    cle(E, 'location', lambda u: V3((0, 0, z + 0.120 + 0.006 * math.sin(TAU * u * 2) + 0.012 * bosse(0.76, 0.80, 0.82, 0.86, u))), n)
    pu = [o for o in E.children if o.name.startswith('pupille')][0]
    cle(pu, 'scale', lambda u: V3((1 + 0.55 * bosse(0.72, 0.80, 0.90, 0.98, u), 1,
                                                                      1 + 0.55 * bosse(0.72, 0.80, 0.90, 0.98, u))), n)
    C = [o for o in R.children if o.name.startswith('couvercle')][0]
    cle(C, 'location', lambda u: V3((0, 0, z + 0.25 + 0.018 * bosse(0.80, 0.84, 0.85, 0.90, u))), n)
    _monter(_MEM[R.name], n)


# ================================================================ 10. fiole turquoise

def _liquide(nom, couleur, force, ior=1.12):
    m = mat(nom, couleur, 0.02, Transmission_Weight=0.85, IOR=ior, Emission_Color=couleur, Emission_Strength=force)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = M._bruit(nt, tc.outputs['Object'], 28.0, 3.0, 0.6, 1.2)
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = 0.40, 0.75
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = force * 0.25, force * 2.2
    nt.links.new(nz, mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], b.inputs['Emission Strength'])
    return m


def _ballon_fiole(R, cz, r, niveau, V, liq, col_h=0.085, col_r=0.026):
    """Ballon rond à col, avec son liquide jusqu'à `niveau` (-1..1 du rayon)."""
    a0 = math.asin(min(0.99, col_r / r))
    prof = [(max(0.001, r * math.sin(PI - t)), cz + r * math.cos(PI - t)) for t in [(PI - a0) * i / 24 for i in range(25)]]
    top = prof[-1][1]
    prof += [(col_r * 0.9, top + 0.012), (col_r * 0.86, top + col_h), (col_r * 1.18, top + col_h + 0.004), (col_r * 1.15, top + col_h + 0.016), (col_r * 0.80, top + col_h + 0.018)]
    O._tour(R, V, prof, 64, fond=False, angle=70)
    ri = r * 0.975
    a1 = math.acos(-niveau)
    pl = [(max(0.001, ri * math.sin(a1 * i / 20)), cz - ri * math.cos(a1 * i / 20)) for i in range(21)]
    pl += [(0.001, cz + ri * niveau + 0.002)]
    O._tour(R, liq, pl, 64, nom='liquide', fond=False, angle=35)
    return top + col_h + 0.018


def _trepied(R, cz, r, z0):
    lt = laiton()
    O._anneau(R, lt, r * 0.80, 0.020, 0.010, (0, 0, cz - r * 0.62))
    O._anneau(R, lt, r * 0.80, 0.005, 0.016, (0, 0, cz - r * 0.75))
    for i in range(3):
        a = TAU * i / 3 - PI / 2
        d = V3((math.cos(a), math.sin(a), 0))
        def p(k, z):
            return d * (r * k) + V3((0, 0, z))
        O._tube(R, lt, [p(0.80, cz - r * 0.62), p(1.02, cz - r * 0.95), p(0.88, cz - r * 1.35), p(1.00, z0 + 0.018),
                        p(1.24, z0 + 0.008), p(1.30, z0 + 0.030), p(1.15, z0 + 0.032)], [0.010, 0.008, 0.007, 0.004], 40, 8)
        boule(p(0.80, cz - r * 0.70), 0.013, R, nacre_m(), 12, (1, 1, 1.5))


info('fiole-turquoise', 'Des bulles montent dans le liquide turquoise.', 'fioles', 'gargouillis puis « pop » du bouchon',
     'bulles, lueur turquoise', 'alcôve, étagère des bocaux', moment=0.62, az=0, el=10)


def fiole_turquoise(graine=10):
    R = O._racine('fiole_turquoise')
    r = 0.100
    cz = r * 1.75
    V = lisere(verre('fiole_v', (0.95, 0.99, 0.99), 1.15), 0.5, (0.35, 0.8, 1.0))
    liq = mat('liq_turquoise', (0.0, 0.40, 0.40), 0.02, Transmission_Weight=0.9, IOR=1.05, Emission_Color=(0.0, 0.5, 0.45), Emission_Strength=0.3)
    nt = liq.node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sx = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], sx.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = cz - r, cz + r * 0.4
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 0.85, 0.08
    nt.links.new(sx.outputs['Z'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], nt.nodes['Principled BSDF'].inputs['Emission Strength'])
    haut = _ballon_fiole(R, cz, r, 0.38, V, liq)
    _trepied(R, cz, r, 0.0)
    for h, e in ((haut - 0.002, 0.008), (haut - 0.075, 0.012)):
        O._anneau(R, laiton(), 0.026, e, 0.006, (0, 0, h))
    reflet(R, r * 1.015, cz - r * 0.35, cz + r * 0.72, -48, 20, 0.75)
    reflet(R, r * 1.015, cz - r * 0.3, cz + r * 0.5, 62, 7, 0.6, (0.4, 0.7, 1.0), 1)
    L = O._racine('bouchon')
    L.parent = R
    L.location = (0, 0, haut - 0.008)
    O._tour(L, mat('liege', (0.38, 0.21, 0.09), 0.9), [(0.019, 0), (0.027, 0.040), (0.025, 0.043), (0.001, 0.044)], 20)
    g = random.Random(graine)
    niv = cz + r * 0.975 * 0.38
    # bulles bien dessinées, devant le liquide
    bm_ = bulle_nette('bulle_fiole', (0.70, 1.0, 0.95), 1.6, 2.4)
    _MEM[R.name] = []
    for i in range(30):
        ray = g.choice((0.004, 0.0055, 0.007, 0.009, 0.013, 0.017))
        a = g.uniform(-1.25, 1.25)
        x = r * 0.74 * math.sin(a) * g.uniform(0.25, 1.0)
        bas = cz - math.sqrt(max(0, (r * 0.86) ** 2 - x * x))
        o = boule((0, 0, 0), ray, R, bm_, 18)
        o.name = 'bulle%02d' % i
        ec = boule((-ray * 0.35, -ray * 0.88, ray * 0.38), ray * 0.16, o, lumiere('eclat_bulle', (0.8, 1.0, 1.0), 2.0), 8)
        _MEM[R.name].append((o, x, bas, niv - ray, g.random()))
    for i in range(34):       # collier de mousse au bord
        a = TAU * i / 34
        d = math.sqrt(r * r * 0.90 - (niv - cz) ** 2)
        boule((d * g.uniform(0.82, 1.0) * math.cos(a), d * g.uniform(0.82, 1.0) * math.sin(a), niv + g.uniform(-0.006, 0.004)), g.uniform(0.002, 0.0062), R, bm_, 10)
    _MEM[R.name + 'jet'] = []
    for i in range(16):
        o = hors(boule((0, 0, 0), g.uniform(0.004, 0.010), R, bm_, 14))
        _MEM[R.name + 'jet'].append((o, g.uniform(0.34, 0.62), g.uniform(-0.07, 0.07), g.uniform(0.04, 0.13)))
    point(R, (0, 0.02, cz - 0.02), 0.4, (0.1, 1.0, 0.85), 0.04)
    R['haut'], R['niv'] = haut, niv
    return R


def fiole_turquoise_action(R, n):
    haut = R['haut']
    for o, x, z0, z1, ph in _MEM[R.name]:
        prof = math.sqrt(max(0.0, 0.097 ** 2 - x * x))
        def pos(u, x=x, z0=z0, z1=z1, ph=ph):
            k = (u * 2 + ph) % 1
            zz = z0 + (z1 - z0) * k
            y = -math.sqrt(max(0.0, 0.094 ** 2 - x * x - (zz - (z1 - 0.035)) ** 2 * 0.0 - (zz - 0.175) ** 2))
            return V3((x + 0.004 * math.sin(TAU * (u * 3 + ph)), y, zz))
        cle(o, 'location', pos, n)
    B = [o for o in R.children if o.name.startswith('bouchon')][0]
    saut = lambda u: min(1, max(0, (u - 0.48) / 0.34))
    cle(B, 'location', lambda u: V3((0.045 * math.sin(PI * saut(u)), 0, haut - 0.008 + 0.115 * math.sin(PI * saut(u))
                                     + 0.004 * math.sin(u * 150) * bosse(0.30, 0.40, 0.46, 0.48, u))), n)
    cle(B, 'rotation_euler', lambda u: TAU * doux(0, 1, saut(u)), n, 1)
    for o, t0, x, h in _MEM[R.name + 'jet']:
        cle(o, 'location', lambda u, t0=t0, x=x, h=h: V3((x * (u - t0) / 0.25, -0.005, haut + h * (u - t0) / 0.25)), n)
        cle_cache(o, lambda u, t0=t0: 0.48 < u and t0 + 0.14 <= u < t0 + 0.36, n)


# ================================================================ 11. le cœur de fumée

def _fumee(nom, couleur, densite, force):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes['Principled BSDF'])
    pv = nt.nodes.new('ShaderNodeVolumePrincipled')
    pv.inputs['Color'].default_value = (*couleur, 1)
    pv.inputs['Emission Color'].default_value = (*couleur, 1)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nz = M._bruit(nt, tc.outputs['Object'], 34.0, 4.0, 0.65, 2.2)
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = 0.42, 0.72
    nt.links.new(nz, mr.inputs['Value'])
    k = nt.nodes.new('ShaderNodeValue')
    k.name = 'dens'
    k.outputs[0].default_value = 1.0
    for cible, f in (('Density', densite), ('Emission Strength', force)):
        mu = nt.nodes.new('ShaderNodeMath')
        mu.operation = 'MULTIPLY'
        nt.links.new(mr.outputs['Result'], mu.inputs[0])
        mu2 = nt.nodes.new('ShaderNodeMath')
        mu2.operation = 'MULTIPLY'
        mu2.inputs[1].default_value = f
        nt.links.new(k.outputs[0], mu2.inputs[0])
        nt.links.new(mu2.outputs[0], mu.inputs[1])
        nt.links.new(mu.outputs[0], pv.inputs[cible])
    nt.links.new(pv.outputs[0], nt.nodes['Material Output'].inputs['Volume'])
    return m


def _coeur_pts(ech, n=60, dec=0.0):
    pts = []
    for i in range(n + 1):
        t = PI + TAU * i / n          # départ et retour à la pointe basse
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append(V3((x / 16 * ech, dec * math.sin(3 * t), (z + 17) / 16 * ech)))
    return pts


info('melange', 'Tu mélanges : pouf ! une petite fumée rose en forme de cœur.', 'fioles', 'clapotis, « pouf », grelot',
     'fumée rose, paillettes', 'laboratoire, la paillasse', moment=0.66, az=0, el=8)


def melange(graine=11):
    R = O._racine('melange')
    lt = laiton()
    r = 0.088
    cz = r + 0.025
    z = socle(R, 0.075, 0.020)
    V = verre('ballon_v', (0.97, 0.98, 0.99), 1.13)
    liq = _liquide('liq_rose', (0.85, 0.03, 0.22), 0.5)
    haut = _ballon_fiole(R, cz, r, -0.12, V, liq, 0.040, 0.030)
    for h, e in ((haut - 0.004, 0.010), (haut - 0.040, 0.012)):
        O._anneau(R, lt, 0.030, e, 0.007, (0, 0, h))
    for s_ in (-1, 1):        # rameaux d'or et feuilles de nacre
        pts = []
        for i in range(14):
            k = i / 13
            t = 0.35 + 2.0 * k
            ph = -PI / 2 + s_ * (1.35 - 0.75 * math.sin(PI * k) * k)
            pts.append(V3((r * 1.02 * math.sin(t) * math.cos(ph), r * 1.02 * math.sin(t) * math.sin(ph), cz - r * 1.02 * math.cos(t))))
        O._tube(R, lt, pts, [0.0045, 0.0035, 0.001], 40, 8)
        for i in range(2, 13, 2):
            o = boule(pts[i] * 1.0 + V3((0.012 * s_ * (1 if i % 4 else -1), -0.002, 0.006)), 0.011, R, nacre_m(), 12, (0.5, 0.25, 1.4))
            o.rotation_euler = (0, s_ * (0.7 if i % 4 else -0.7), 0)
    # la petite éprouvette verseuse
    P = O._racine('eprouvette')
    P.parent = R
    P.location = (-0.140, -0.01, haut - 0.010)
    O._tour(P, V, [(0.001, -0.055), (0.012, -0.050), (0.015, -0.04), (0.015, 0.045), (0.019, 0.05)], 24, fond=False)
    O._tour(P, _liquide('liq_bleu', (0.02, 0.20, 0.95), 1.0), [(0.001, -0.052), (0.011, -0.047), (0.013, -0.038), (0.013, 0.005), (0.001, 0.006)], 20)
    O._anneau(P, lt, 0.017, 0.008, 0.006, (0, 0, 0.048))
    goutte = boule((0, 0, 0), 0.008, R, _liquide('liq_bleu2', (0.02, 0.20, 0.95), 2.0), 12, (0.8, 0.8, 1.5))
    goutte.name = 'goutte'
    # le cœur
    C = O._racine('coeur')
    C.parent = R
    C.location = (0, 0, haut - 0.005)
    for ech, ray, dens, force, dec in ((0.085, 0.022, 45.0, 14.0, 0.008), (0.083, 0.010, 80.0, 30.0, -0.006)):
        m = _fumee('fumee%d' % int(ray * 1000), (1.0, 0.10, 0.32), dens, force)
        pts = _coeur_pts(ech, 64, dec)
        v, f = [], []
        O._tube_data(v, f, pts, [(0, ray * 0.35), (0.2, ray), (0.5, ray * 0.7), (0.8, ray), (1.0, ray * 0.35)], 10)
        O._maille('volute', v, f, m, C)
    g = random.Random(graine)
    _MEM[R.name] = _bulles(R, 20, g, lambda g: (g.uniform(-0.05, 0.05), g.uniform(-0.05, 0.02), cz - r * 0.75, cz - r * 0.14), (0.002, 0.007), 'br')
    pm = lumiere('paillette_rose', (1.0, 0.35, 0.55), 9)
    for i in range(30):
        o = hors(boule((0, 0, 0), g.uniform(0.0008, 0.0022), R, pm, 6))
        o.name = 'paillette%02d' % i
    point(R, (0, 0, cz - 0.01), 0.3, (1.0, 0.15, 0.35), 0.04)
    R['haut'] = haut
    return R


def melange_action(R, n):
    haut = R['haut']
    e = {o.name.split('.')[0]: o for o in R.children}
    verse = lambda u: bosse(0.05, 0.20, 0.34, 0.48, u)
    cle(e['eprouvette'], 'location', lambda u: V3((-0.140 + 0.088 * verse(u), -0.01, haut - 0.010 + 0.064 * verse(u))), n)
    cle(e['eprouvette'], 'rotation_euler', lambda u: 0.35 + 1.75 * verse(u), n, 1)
    chute = lambda u: (u - 0.22) / 0.12
    cle(e['goutte'], 'location', lambda u: V3((-0.012 + 0.012 * chute(u), -0.01, haut + 0.055 - 0.10 * chute(u) ** 2)), n)
    cle_cache(e['goutte'], lambda u: 0.22 <= u < 0.34, n)
    pousse = lambda u: doux(0.34, 0.56, u)
    rebond = lambda u: pousse(u) * (1 + 0.14 * math.sin(PI * doux(0.46, 0.64, u)))
    cle(e['coeur'], 'scale', lambda u: V3((0.12 + 0.88 * rebond(u), 0.5 + 0.5 * pousse(u), 0.12 + 0.88 * rebond(u))), n)
    cle(e['coeur'], 'location', lambda u: V3((0, 0, haut - 0.005 + 0.07 * doux(0.76, 1.0, u))), n)
    vit = lambda u: pousse(u) * (1 - doux(0.80, 0.97, u))
    for o in e['coeur'].children:
        cle_val(o.data.materials[0], 'dens', vit, n)
        cle_cache(o, lambda u: vit(u) > 0.02, n)
    _monter(_MEM[R.name], n, 2)
    g = random.Random(4)
    for o in R.children:
        if o.name.startswith('paillette'):
            a, v, t0 = g.uniform(-1.4, 1.4), g.uniform(0.05, 0.16), g.uniform(0.34, 0.6)
            cle(o, 'location', lambda u, a=a, v=v, t0=t0: V3((v * math.sin(a) * (u - t0) / .25, -0.02, haut + v * 1.3 * math.cos(a) * (u - t0) / .25)), n)
            cle_cache(o, lambda u, t0=t0: t0 <= u < t0 + 0.25, n)


# ================================================================ 12. météorite

def _veine(p):
    n_ = V3((-0.55, -0.25, 0.80)).normalized()
    return p.dot(n_) + 0.22 * noise.noise(p * 2.6) + 0.08 * noise.noise(p * 7.0)


info('meteorite', 'Une météorite polie, une veine verte brille.', 'minéraux', 'bourdonnement grave qui s’allume',
     'lueur verte qui court, cailloux en lévitation', 'salle des curiosités, vitrines bombées', moment=0.5, az=0, el=12)


def meteorite(graine=12):
    R = O._racine('meteorite')
    z = socle(R, 0.095, 0.026)
    lt = laiton()
    for i in range(3):
        a = TAU * i / 3 - PI / 2 + 0.5
        ca, sa = math.cos(a), math.sin(a)
        O._tube(R, lt, [(0.075 * ca, 0.075 * sa, z), (0.060 * ca, 0.060 * sa, z + 0.022), (0.070 * ca, 0.070 * sa, z + 0.050)],
                [0.009, 0.006, 0.002], 16, 8)
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1.0)
    g = random.Random(graine)
    crat = [(V3((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized(), g.uniform(0.10, 0.34)) for _ in range(46)]
    v, lueur, col = [], [], []
    for s_ in bm.verts:
        d = s_.co.copy().normalized()
        k = 1 + 0.28 * noise.noise(d * 1.4 + V3((3, 1, 7))) + 0.12 * noise.noise(d * 3.5)
        for c, rc in crat:
            dist = (d - c).length
            if dist < rc:
                k -= rc * 0.28 * (1 - (dist / rc) ** 2)
            elif dist < rc * 1.25:
                k += rc * 0.04
        dv = abs(_veine(d))
        creux = 1 - doux(0.05, 0.16, dv)
        k -= creux * (0.15 - 0.07 * noise.noise(d * 14))
        v.append(V3((d.x * k * 0.125, d.y * k * 0.085, d.z * k * 0.095)))
        lueur.append(1 - doux(0.06, 0.125, dv))
    f = [tuple(x.index for x in face.verts) for face in bm.faces]
    bm.free()
    m = mat('fer_meteorite', (0.16, 0.13, 0.11), 0.24, Metallic=1.0)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'lueur'
    nz = M._bruit(nt, tc.outputs['Object'], 60.0, 5.0, 0.6, 1.0)
    rp = M._rampe(nt, nz, [(0.35, (0.0, 0.05, 0.015)), (0.52, (0.01, 0.55, 0.16)), (0.72, (0.35, 1.0, 0.55))])
    nt.links.new(rp, b.inputs['Emission Color'])
    force = valeur(m, 'force', 4.0)
    mu = nt.nodes.new('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    nt.links.new(at.outputs['Fac'], mu.inputs[0])
    nt.links.new(force, mu.inputs[1])
    nt.links.new(mu.outputs[0], b.inputs['Emission Strength'])
    M._relief(nt, b, M._bruit(nt, tc.outputs['Object'], 120.0, 4.0), 0.5, 0.003)
    P = O._racine('pierre')
    P.parent = R
    P.location = (0, 0, z + 0.135)
    o = O._maille('roc', v, f, m, P, lueur=lueur, angle=34, recalc=False)
    for i in range(16):
        c = hors(boule((0, 0, 0), g.uniform(0.004, 0.011), R, m, 6, (1, 0.8, 0.9)))
        c.name = 'caillou%02d' % i
    point(R, (0, -0.10, z + 0.15), 0.18, (0.15, 1.0, 0.45), 0.05)
    R['z'] = z
    return R


def meteorite_action(R, n):
    z = R['z']
    P = [o for o in R.children if o.name.startswith('pierre')][0]
    leve = lambda u: bosse(0.15, 0.45, 0.70, 0.94, u)
    cle(P, 'location', lambda u: V3((0, 0, z + 0.135 + 0.035 * leve(u))), n)
    cle(P, 'rotation_euler', lambda u: 0.22 * math.sin(TAU * u), n, 2)
    eclat = lambda u: math.exp(-((u - 0.52) / 0.17) ** 2)
    cle_val(bpy.data.materials['fer_meteorite'], 'force', lambda u: 0.8 + 5.5 * eclat(u) + 0.6 * math.sin(TAU * u * 4) * eclat(u), n)
    lum = [o for o in R.children if o.type == 'LIGHT'][0]
    cle(lum.data, 'energy', lambda u: 0.03 + 0.45 * eclat(u), n)
    g = random.Random(5)
    i = 0
    for o in R.children:
        if o.name.startswith('caillou'):
            r, ph, h = g.uniform(0.15, 0.20), i / 16 + g.uniform(-0.03, 0.03), g.uniform(-0.04, 0.05)
            cle(o, 'location', lambda u, r=r, ph=ph, h=h: V3((r * math.cos(TAU * (ph + u / 4)), r * 0.55 * math.sin(TAU * (ph + u / 4)),
                                                              z + 0.006 + (0.13 + h) * leve(u))), n)
            i += 1


# ================================================================ 13. cristaux (famille)

def _prisme(parent, m, L, r, nom, graine=0):
    """Cristal : six pans inégaux, pointe de travers au bout usé, arêtes adoucies."""
    g = random.Random(graine * 31 + int(L * 1000))
    ir = [g.uniform(0.78, 1.18) for _ in range(6)]
    v, f = [], []
    anneaux = [(0.0, r * 0.82), (L * 0.35, r * 0.94), (L * 0.70, r), (L * 0.73, r * 0.96)]
    for k, (z, ray) in enumerate(anneaux):
        for j in range(6):
            zz = z + (g.uniform(-0.045, 0.045) * L if k >= 2 else 0)
            v.append(V3((ray * ir[j] * math.cos(TAU * j / 6), ray * ir[j] * math.sin(TAU * j / 6), zz)))
    dx, dy = g.uniform(-0.25, 0.25) * r, g.uniform(-0.25, 0.25) * r
    for j in range(6):              # bout usé : un petit pan coupé
        a = TAU * j / 6
        v.append(V3((dx + r * 0.16 * math.cos(a), dy + r * 0.16 * math.sin(a), L - 0.10 * r * math.cos(a))))
    nb = len(anneaux) + 1
    for i in range(nb - 1):
        for j in range(6):
            a, b = i * 6 + j, i * 6 + (j + 1) % 6
            f.append((a, b, b + 6, a + 6))
    f.append(tuple(range((nb - 1) * 6, nb * 6)))
    f.append(tuple(range(6))[::-1])
    o = O._maille(nom, v, f, m, parent, lisse=False)
    mod = o.modifiers.new('biseau', 'BEVEL')
    mod.width = r * 0.07
    mod.segments = 2
    return o


def _cristaux(teinte, pale, lueur_, nom, graine):
    R = O._racine(nom)
    z = socle(R, 0.130, 0.040)
    O._anneau(R, nacre_m(), 0.1275, 0.015, 0.006, (0, 0, 0.019))
    g = random.Random(graine)
    roche = mat('gangue', (0.15, 0.105, 0.070), 0.85)
    if not roche.get('fait'):
        roche['fait'] = True
        nt = roche.node_tree
        tc = nt.nodes.new('ShaderNodeTexCoord').outputs['Object']
        bs = nt.nodes['Principled BSDF']
        nt.links.new(M._rampe(nt, M._bruit(nt, tc, 45.0, 8.0, 0.75), [(0.32, (0.030, 0.022, 0.018)), (0.50, (0.17, 0.115, 0.07)), (0.70, (0.48, 0.38, 0.26))]),
                     bs.inputs['Base Color'])
        M._relief(nt, bs, M._bruit(nt, tc, 130.0, 6.0, 0.7), 1.0, 0.006)
    _roche_geo(R, roche, (0, 0, z + 0.004), 0.100, 0.085, 0.032, graine)
    for i in range(26):
        a = g.uniform(0, TAU)
        d = g.uniform(0.065, 0.104)
        o = _roche_geo(R, roche, (0, 0, 0), g.uniform(0.010, 0.022), g.uniform(0.009, 0.018), g.uniform(0.008, 0.017), graine * 50 + i, nom='eclat_r')
        o.location = (d * math.cos(a), d * math.sin(a), z + 0.008 + 0.012 * (1 - d / 0.105))
        o.rotation_euler = (g.uniform(-.6, .6), g.uniform(-.6, .6), g.uniform(0, 3))
    places = [(0.005, 0.015, 0.215, 0.032, 0.02, 0.05), (-0.045, 0.0, 0.150, 0.025, -0.38, 0.0), (0.050, 0.005, 0.160, 0.024, 0.40, 0.0),
              (-0.075, -0.015, 0.085, 0.019, -0.85, 0.15), (0.078, -0.01, 0.095, 0.020, 0.82, 0.1), (-0.020, -0.045, 0.095, 0.021, -0.25, 0.55),
              (0.035, -0.050, 0.070, 0.017, 0.35, 0.70), (-0.052, 0.045, 0.110, 0.018, -0.30, -0.50), (0.040, 0.050, 0.125, 0.020, 0.25, -0.45)]
    for i, (x, y, L, r, ry, rx) in enumerate(places):
        m = _quartz('%s_%d' % (nom, i), teinte, pale)
        o = _prisme(R, m, L, r, 'prisme%d' % i, i)
        o.location = (x, y, z + 0.014)
        o.rotation_euler = (rx, ry, g.uniform(0, 1))
        # l'âme : une lueur floue au pied, jamais un bâton
        am = _halo_m(lueur_, 0.3, '%s_ame%d' % (nom, i), 1.6)
        v_, f_ = _sphere_data(r * 0.62, 14, 10, (1, 1, L * 0.34 / (r * 0.62)), (0, 0, L * 0.36))
        c = O._maille('ame%d' % i, v_, f_, am, R, angle=80)
        c.location, c.rotation_euler = o.location, o.rotation_euler
        for k in range(3):          # petites aiguilles à la racine
            p = _prisme(R, m, L * g.uniform(0.18, 0.32), r * g.uniform(0.28, 0.45), 'aiguille', i * 5 + k)
            p.location = (x + g.uniform(-0.022, 0.022), y + g.uniform(-0.022, 0.012), z + 0.018)
            p.rotation_euler = (rx + g.uniform(-.6, .6), ry + g.uniform(-.6, .6), g.uniform(0, 3))
    point(R, (0, -0.02, z + 0.07), 0.12, lueur_, 0.04)
    point(R, (0.02, 0.10, z + 0.12), 0.35, lueur_, 0.04)
    for i in range(7):
        o = hors(boule((0, 0, 0), 0.0035, R, lumiere(nom + '_etoile', tuple(0.5 + 0.5 * c for c in lueur_), 6), 6, (0.18, 0.18, 2.8)))
        o.name = 'etoile%d' % i
        hors(boule((0, 0, 0), 0.0035, o, lumiere(nom + '_etoile', (1, 1, 1), 6), 6, (15, 1, 0.065)))
    R['nom'] = nom
    return R


def _cristaux_action(R, n):
    nom, z = R['nom'], 0.040
    ordre = (3, 1, 5, 7, 0, 8, 6, 2, 4)
    eclat = lambda u, i: math.exp(-((((u - 0.12 - 0.074 * ordre.index(i)) + 0.5) % 1 - 0.5) / 0.065) ** 2)
    tout = lambda u: math.exp(-((u - 0.86) / 0.06) ** 2)
    for i in range(9):
        cle_val(bpy.data.materials['%s_%d' % (nom, i)], 'force', lambda u, i=i: 0.008 + 0.16 * eclat(u, i) + 0.06 * tout(u), n)
        cle_val(bpy.data.materials['%s_ame%d' % (nom, i)], 'force', lambda u, i=i: 0.03 + 1.5 * eclat(u, i) + 0.5 * tout(u), n)
    pr = {o.name.split('.')[0]: o for o in R.children}
    for k in range(7):
        i = ordre[(k * 2) % 9] if k < 6 else 0
        o = pr['prisme%d' % i]
        bout = Matrix.Translation(o.location) @ o.rotation_euler.to_matrix().to_4x4() @ V3((0, 0, max(v.co.z for v in o.data.vertices)))
        e = pr['etoile%d' % k]
        e.location = bout + V3((0, -0.006, 0))
        cle(e, 'scale', lambda u, i=i: V3((0.18, 0.18, 2.8)) * max(0.001, eclat(u, i) ** 2), n)


info('cristal', 'Un cristal turquoise sur l’étagère.', 'cristaux', 'tintement de pointe en pointe, puis accord',
     'la lumière passe de pointe en pointe', 'salle des curiosités, vitrines bombées', moment=0.86, az=0, el=14)
info('cristaux', 'Des cristaux roses.', 'cristaux', 'carillon aigu, puis accord', 'la lumière passe de pointe en pointe',
     'alcôve, étagère des bocaux', moment=0.86, az=-18, el=16)


def cristal():
    return _cristaux((0.07, 0.62, 0.60), (0.55, 0.94, 0.90), (0.0, 0.70, 0.58), 'cristal_t', 13)


def cristaux():
    return _cristaux((0.88, 0.22, 0.48), (1.0, 0.70, 0.84), (1.0, 0.08, 0.38), 'cristal_r', 31)


cristal_action = cristaux_action = _cristaux_action


# ================================================================ 14. alambic

def _cuivre():
    m = mat('cuivre_martele', (0.72, 0.24, 0.10), 0.24, Metallic=1.0)
    if not m.get('fait'):
        m['fait'] = True
        nt = m.node_tree
        tc = nt.nodes.new('ShaderNodeTexCoord')
        vo = nt.nodes.new('ShaderNodeTexVoronoi')
        vo.feature = 'SMOOTH_F1'
        vo.inputs['Scale'].default_value = 120.0
        nt.links.new(tc.outputs['Object'], vo.inputs['Vector'])
        M._relief(nt, nt.nodes['Principled BSDF'], vo.outputs['Distance'], 0.6, 0.003)
    return m


info('alambic', 'L’alambic de cuivre siffle doucement.', 'fioles', 'sifflement qui monte, « ploc » de la goutte',
     'bouffées de vapeur, flamme bleue', 'laboratoire, la paillasse', moment=0.52, az=0, el=10)


def alambic(graine=14):
    R = O._racine('alambic')
    lt, cu = laiton(), _cuivre()
    xp, xs = -0.075, 0.105
    O._tour(R, cu, [(0.030, 0), (0.060, 0.010), (0.082, 0.045), (0.086, 0.075), (0.076, 0.110), (0.052, 0.130), (0.046, 0.140)], 48, (xp, 0, 0.055))
    for i in range(3):
        a = TAU * i / 3 - PI / 2
        d = V3((math.cos(a), math.sin(a), 0))
        O._tube(R, lt, [V3((xp, 0, 0.082)) + d * 0.060, V3((xp, 0, 0.040)) + d * 0.082, V3((xp, 0, 0.004)) + d * 0.095],
                [0.009, 0.006, 0.009], 12, 8)
    for s_ in (-1, 1):
        O._anneau(R, lt, 0.019, 0.006, 0.006, (xp + s_ * 0.092, 0, 0.122), rot=(PI / 2, 0, 0))
    for h, ray in ((0.194, 0.050), (0.132, 0.0875)):
        O._anneau(R, lt, ray, 0.012, 0.006, (xp, 0, h))
    T = O._racine('chapiteau')
    T.parent = R
    T.location = (xp, 0, 0.198)
    O._tour(T, cu, [(0.049, 0), (0.056, 0.022), (0.050, 0.045), (0.028, 0.060), (0.016, 0.080), (0.014, 0.100)], 40)
    O._anneau(T, lt, 0.015, 0.012, 0.006, (0, 0, 0.100))
    O._anneau(T, lt, 0.050, 0.010, 0.006, (0, 0, 0.004))
    v, f = _col_geo(0, xp, xs)
    O._maille('col', v, f, cu, R, angle=60)
    V = lisere(verre('alambic_v', (0.96, 0.99, 0.99), 1.15), 0.5)
    O._tour(R, V, [(0.014, 0.172), (0.044, 0.188), (0.044, 0.285), (0.014, 0.302)], 40, (xs, 0, 0), fond=False, angle=70)
    for h in (0.302, 0.168):
        O._tour(R, lt, [(0.017, 0), (0.017, 0.014), (0.001, 0.015)], 24, (xs, 0, h - 0.008))
    serp = [V3((xs + 0.028 * math.cos(TAU * 4 * i / 130), 0.028 * math.sin(TAU * 4 * i / 130), 0.292 - 0.108 * i / 130)) for i in range(131)]
    O._tube(R, verre('serpentin_v', (0.90, 0.98, 1.0), 1.35), serp, 0.0065, 200, 10)
    reflet(R, 0.046, 0.19, 0.28, -40, 20, 0.5, pos=(xs, 0, 0))
    O._tube(R, cu, [(xs, 0, 0.168), (xs, 0, 0.150), (xs - 0.004, 0, 0.142)], [0.007, 0.005], 10, 10)
    O._tube(R, cu, [(xs + 0.04, 0.02, 0.172), (xs + 0.045, 0.025, 0.08), (xs + 0.04, 0.02, 0.006)], 0.005, 20, 8)
    O._anneau(R, cu, 0.046, 0.006, 0.008, (xs, 0, 0.172))
    # ballon qui reçoit, plus bas : la goutte tombe à l'air libre
    rb = 0.032
    avant = set(R.children)
    _ballon_fiole(R, rb + 0.008, rb, -0.05, V, _liquide('liq_or', (1.0, 0.42, 0.01), 0.8), 0.010, 0.014)
    for o in set(R.children) - avant:
        o.location.x = xs - 0.004
    O._anneau(R, mat('liege', (0.38, 0.21, 0.09), 0.9), 0.026, 0.012, 0.012, (xs - 0.004, 0, 0.006))
    reflet(R, rb * 1.02, 0.025, 0.060, -40, 25, 0.6, carreaux=1, pos=(xs - 0.004, 0, 0))
    # brûleur et flamme bleue
    O._tour(R, lt, [(0.040, 0), (0.030, 0.012), (0.010, 0.020), (0.012, 0.032), (0.001, 0.034)], 28, (xp, 0, 0))
    fl = mat('flamme_bleue', (0, 0, 0), 0.5, Transmission_Weight=1.0, IOR=1.0, Emission_Color=(0.03, 0.22, 1.0), Emission_Strength=4.0)
    F = O._racine('flamme_b')
    F.parent = R
    F.location = (xp, 0, 0.033)
    for i, (dx, e) in enumerate(((0, 1.0), (-0.014, 0.65), (0.014, 0.7))):
        O._tour(F, fl, [(0.001, 0), (0.008 * e, 0.007 * e), (0.007 * e, 0.016 * e), (0.001, 0.034 * e)], 12, (dx, 0, 0))
    G = goutte(R, 0.009, (1.0, 0.45, 0.02), 2.0, 'goutte')
    G.location = (xs - 0.004, 0, 0.13)
    e = lueur(G, 0.0015, (1.0, 0.55, 0.05), 2.0, 11, 0.5, 'eclat_goutte')
    for i in range(6):
        v, f = _volute_geo(0, i % 3, xp, 0.3, 1 if i < 3 else -1)
        vm_ = _halo_m((0.62, 0.72, 1.0), 0.085, 'vapeur_douce', 2.6)
        if not vm_.get('flou'):
            vm_['flou'] = True
            nt_ = vm_.node_tree
            mu_ = nt_.nodes.new('ShaderNodeMath')
            mu_.operation = 'MULTIPLY'
            mr_ = nt_.nodes.new('ShaderNodeMapRange')
            mr_.inputs['From Min'].default_value, mr_.inputs['From Max'].default_value = 0.38, 0.66
            mr_.inputs['To Max'].default_value = 0.17
            nt_.links.new(M._bruit(nt_, nt_.nodes.new('ShaderNodeNewGeometry').outputs['Position'], 55.0, 4.0, 0.65, 1.5), mr_.inputs['Value'])
            nt_.links.new(mr_.outputs['Result'], mu_.inputs[0])
            mu_.inputs[1].default_value = 1.0
            nt_.links.new(mu_.outputs[0], [x for x in nt_.nodes if x.type == 'MATH' and x.operation == 'MULTIPLY' and x != mu_][0].inputs[1])
        o = O._maille('volute%d' % i, v, f, _halo_m((0.62, 0.72, 1.0), 0.085, 'vapeur_douce', 2.6), R, angle=80)
        o.visible_shadow = False
    point(R, (xp, -0.01, 0.035), 0.12, (0.15, 0.35, 1.0), 0.01)
    point(R, (xs - 0.05, -0.08, 0.13), 0.08, (1.0, 0.7, 0.3), 0.01)
    R['xp'], R['xs'] = xp, xs
    return R


def alambic_action(R, n):
    xp, xs = R['xp'], R['xs']
    e = {o.name.split('.')[0]: o for o in R.children}
    chauffe = lambda u: bosse(0.05, 0.30, 0.72, 0.92, u)
    cle(e['flamme_b'], 'scale', lambda u: V3((1, 1, 0.8 + 1.0 * chauffe(u) + 0.18 * math.sin(TAU * u * 8))), n)
    saut = lambda u: chauffe(u) * abs(math.sin(TAU * u * 3.0 + 0.4))
    cle(e['chapiteau'], 'location', lambda u: V3((xp, 0, 0.198 + 0.042 * saut(u))), n)
    cle(e['chapiteau'], 'rotation_euler', lambda u: 0.24 * chauffe(u) * math.sin(TAU * u * 4), n, 1)
    cle_forme(e['col'], lambda u: _col_geo(0.042 * saut(u), xp, xs)[0], n)
    chute = lambda u: ((u * 2 + 0.25) % 1)
    cle(e['goutte'], 'location', lambda u: V3((xs - 0.004, 0, 0.138 - 0.062 * doux(0.45, 1.0, chute(u)) ** 1.5)), n)
    cle(e['goutte'], 'scale', lambda u: V3((1, 1, 1)) * (0.35 + 0.65 * doux(0, 0.4, chute(u))), n)
    for i in range(6):
        sens = 1 if i < 3 else -1
        cle_forme(e['volute%d' % i], lambda u, i=i, sens=sens: _volute_geo(u, i % 3, xp, 0.292 + 0.042 * saut(u), sens)[0], n)


# ================================================================ 15. l'œuf

def _coque_oeuf(parent, m, haut, dent, nom):
    NQ, NT = 56, 22
    coupe = lambda j: 0.40 * PI + dent * (0.13 if j % 4 == 0 else -0.10 if j % 4 == 2 else 0.01) * (1 + 0.5 * noise.noise((j * 0.7, 1, 2)))
    v, f = [], []
    for i in range(NT):
        k = i / (NT - 1)
        for j in range(NQ):
            t = coupe(j) * max(0.004, k) if haut else coupe(j) + (PI - coupe(j)) * min(0.996, k)
            q = TAU * j / NQ
            r = 0.056 * math.sin(t) * (1 + 0.06 * math.cos(t) * -1)
            v.append(V3((r * math.cos(q), r * math.sin(q), 0.074 * math.cos(t))))
    for i in range(NT - 1):
        for j in range(NQ):
            a, b = i * NQ + j, i * NQ + (j + 1) % NQ
            f.append((a, a + NQ, b + NQ, b))
    o = O._maille(nom, v, f, m, parent, angle=35, recalc=True)
    mod = o.modifiers.new('epais', 'SOLIDIFY')
    mod.thickness = 0.0045
    mod.offset = -1
    return o


info('oeuf', 'Un œuf moucheté sous cloche.', 'vivant', 'toc toc, petit craquement, « piou »', 'lueur dorée par la fêlure',
     'salle des curiosités, vitrines bombées', moment=0.62, az=0, el=11)


def oeuf(graine=15):
    R = O._racine('oeuf')
    z = socle(R, 0.118, 0.045)
    g = random.Random(graine)
    mousses = [mat('mousse%d' % i, c, 0.8, Emission_Color=c, Emission_Strength=0.05) for i, c in
               enumerate(((0.05, 0.14, 0.01), (0.14, 0.27, 0.02), (0.22, 0.30, 0.03)))]
    for i in range(3):
        v, f = [], []
        for _ in range(420):
            a, d = g.uniform(0, TAU), 0.032 + math.sqrt(g.random()) * 0.060
            p = V3((d * math.cos(a), d * math.sin(a), z + g.uniform(0, 0.022 * (1 - (d - 0.03) / 0.07))))
            q = p + V3((g.uniform(-0.011, 0.011), g.uniform(-0.011, 0.011), g.uniform(0.006, 0.022)))
            O._tube_data(v, f, [p, (p + q) / 2 + V3((0, 0, 0.004)), q], [0.0024, 0.0017, 0.0005], 4)
        O._maille('brins%d' % i, v, f, mousses[i], R)
    coq = mat('coquille_oeuf', (0.72, 0.62, 0.42), 0.42, Coat_Weight=0.2)
    nt = coq.node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord')
    a = M._bruit(nt, tc.outputs['Object'], 75.0, 3.0, 0.6)
    b_ = M._bruit(nt, tc.outputs['Object'], 210.0, 1.0)
    ad = nt.nodes.new('ShaderNodeMath')
    ad.operation = 'MULTIPLY_ADD'
    nt.links.new(b_, ad.inputs[0])
    ad.inputs[1].default_value = 0.35
    nt.links.new(a, ad.inputs[2])
    nt.links.new(M._rampe(nt, ad.outputs[0], [(0.70, (0.74, 0.63, 0.42)), (0.755, (0.16, 0.055, 0.015))]),
                 nt.nodes['Principled BSDF'].inputs['Base Color'])
    E = O._racine('oeuf_c')
    E.parent = R
    E.location = (0, 0, z + 0.008)
    bas = _coque_oeuf(E, coq, False, 1.0, 'bas')
    bas.location.z = 0.074
    H = O._racine('calot')
    H.parent = E
    H.location = (0, 0, 0.074)
    _coque_oeuf(H, coq, True, 1.0, 'haut')
    # dedans : le noir doré et deux yeux
    O._sphere(E, mat('dedans', (0.02, 0.008, 0.002), 0.9, Emission_Color=(1.0, 0.45, 0.05), Emission_Strength=0.9), 0.049, (0, 0, 0.072), 24, 14, (1, 1, 0.52))
    for s_ in (-1, 1):
        Y = O._racine('yeux%d' % (s_ + 1))
        Y.parent = E
        Y.location = (0.017 * s_, -0.040, 0.100)
        boule((0, 0, 0), 0.0135, Y, mat('blanc_oeil', (0.9, 0.86, 0.75), 0.15, Emission_Color=(0.9, 0.8, 0.6), Emission_Strength=0.2), 20)
        boule((-0.002 * s_, -0.011, 0.001), 0.0068, Y, mat('noir', (0.005, 0.005, 0.005), 0.05), 16, (1, 0.6, 1))
        boule((-0.004 * s_ - 0.003, -0.0165, 0.005), 0.0022, Y, lumiere('eclat', (1, 1, 1), 6), 8)
    duv = mat('duvet', (0.95, 0.66, 0.10), 0.9, Emission_Color=(0.9, 0.55, 0.05), Emission_Strength=0.35)
    D = O._racine('duvet_o')
    D.parent = E
    v, f = [], []
    for s_ in (-1, 1):
        for i in range(150):
            a = g.uniform(0, TAU)
            d = g.uniform(0.0125, 0.021)
            p = V3((0.017 * s_ + d * math.cos(a), -0.036 + 0.006 * g.random(), 0.100 + d * math.sin(a) * 0.9))
            q = p + V3((math.cos(a) * 0.006 + g.gauss(0, 0.002), -g.uniform(0.001, 0.006), math.sin(a) * 0.006 + g.gauss(0, 0.002)))
            O._tube_data(v, f, [p, q], [0.0007, 0.0002], 4)
    for i in range(60):           # la houppe
        p = V3((g.gauss(0, 0.006), -0.036 + g.gauss(0, 0.004), 0.117 + g.gauss(0, 0.002)))
        O._tube_data(v, f, [p, p + V3((g.gauss(0, 0.006), g.gauss(0, 0.004), g.uniform(0.006, 0.016)))], [0.0008, 0.0002], 4)
    O._maille('plumes', v, f, duv, D)
    bec = mat('bec', (0.9, 0.35, 0.01), 0.35, Emission_Color=(0.8, 0.3, 0.0), Emission_Strength=0.2)
    O._tube(D, bec, [(0, -0.038, 0.088), (0, -0.050, 0.086), (0, -0.056, 0.083)], [0.0062, 0.0035, 0.0004], 10, 10)
    reflet(R, 0.1045, z + 0.035, z + 0.135, -50, 20, 0.55)
    V = lisere(verre('cloche_oeuf', (0.97, 0.99, 1.0), 1.16), 0.5)
    prof = [(0.104, z), (0.103, z + 0.135)]
    prof += [(0.103 * math.cos(t), z + 0.135 + 0.085 * math.sin(t)) for t in [PI / 2 * i / 10 for i in range(1, 10)]]
    prof += [(0.014, z + 0.221), (0.012, z + 0.232), (0.022, z + 0.245), (0.018, z + 0.260), (0.001, z + 0.264)]
    O._tour(R, V, prof, 56, fond=False, angle=70)
    O._anneau(R, laiton(), 0.105, 0.010, 0.006, (0, 0, z + 0.004))
    point(R, (0.05, -0.05, z + 0.17), 0.09, (1.0, 0.8, 0.5), 0.02)
    R['z'] = z
    return R


def oeuf_action(R, n):
    z = R['z']
    E = [o for o in R.children if o.name.startswith('oeuf_c')][0]
    def branle(u):
        return math.sin(u * 95) * (0.10 * bosse(0.08, 0.10, 0.15, 0.19, u) + 0.17 * bosse(0.24, 0.27, 0.33, 0.37, u))
    cle(E, 'rotation_euler', lambda u: V3((0, branle(u), 0)), n)
    sort = lambda u: bosse(0.40, 0.52, 0.78, 0.86, u)
    H = [o for o in E.children if o.name.startswith('calot')][0]
    cle(H, 'location', lambda u: V3((0, 0, 0.074 + 0.032 * sort(u) * (1 + 0.15 * math.sin(PI * doux(.46, .6, u))))), n)
    cle(H, 'rotation_euler', lambda u: 0.22 * sort(u) * math.sin(TAU * (u - .3)), n, 1)
    for Y in E.children:
        if Y.name.startswith('yeux'):
            p = Y.location.copy()
            cle(Y, 'location', lambda u, p=p: p + V3((0.006 * math.sin(TAU * doux(.56, .76, u)), 0, 0.012 * sort(u) - 0.012)), n)
            cle(Y, 'scale', lambda u: V3((1, 1, 0.08 if 0.66 <= u < 0.70 else 1)), n)
            for o in Y.children:
                cle_cache(o, lambda u: sort(u) > 0.15, n)
    D = [o for o in E.children if o.name.startswith('duvet')][0]
    cle(D, 'location', lambda u: V3((0.006 * math.sin(TAU * doux(.56, .76, u)), 0, 0.012 * sort(u) - 0.012)), n)
    for o in D.children:
        cle_cache(o, lambda u: sort(u) > 0.15, n)


# ================================================================ 16. la mandragore

info('mandragore', 'La mandragore soupire dans son bocal.', 'bocaux', 'long soupir endormi, feuilles qui bruissent',
     'buée et lucioles de mousse', 'alcôve, étagère des bocaux', moment=0.55, az=0, el=12)


def mandragore(graine=16):
    R = O._racine('mandragore')
    z = socle(R, 0.150, 0.022, m=laiton())
    V = lisere(verre('bocal_mandragore', (0.96, 0.99, 0.98), 1.10), 0.55)
    _bocal(R, z, 0.136, 0.295, V)
    _ornements(R, 0.136, z)
    reflet(R, 0.1375, z + 0.055, z + 0.215, -52, 17, 0.55)
    reflet(R, 0.1375, z + 0.07, z + 0.20, 60, 5, 0.6, (0.35, 0.55, 1.0), 1)
    g = random.Random(graine)
    # terre et mousse
    terre = mat('terre_m', (0.028, 0.014, 0.006), 0.9)

    def sol(a, b):
        q = TAU * a
        r = 0.122 * max(0.004, b)
        p = V3((r * math.cos(q), r * math.sin(q), 0))
        p.z = z + 0.028 + 0.028 * (1 - b ** 2) * (1 - 0.3 * math.sin(q) * -1) + 0.010 * noise.noise(p * 45) + 0.004 * noise.noise(p * 160)
        if b > 0.98:
            p.z = z + 0.006
        return p
    v, f = grille(72, 20, sol, True)
    O._maille('terre', v, f, terre, R, angle=30, recalc=False)
    verts = [mat('mousse_%d' % i, c, 0.95, Emission_Color=c, Emission_Strength=0.07) for i, c in
             enumerate(((0.030, 0.075, 0.006), (0.085, 0.17, 0.010), (0.19, 0.27, 0.025)))]
    paquets = [([], []) for _ in range(3)]
    for _ in range(46):
        a, d = g.uniform(0, TAU), g.uniform(0.055, 0.118)
        cen = sol(a / TAU, d / 0.122)
        if math.sin(a) < -0.5 and g.random() < 0.6:
            continue
        for _ in range(34):
            p = cen + V3((g.gauss(0, 0.007), g.gauss(0, 0.007), g.uniform(-0.002, 0.006)))
            k = g.randrange(3)
            ajoute(*paquets[k], *_sphere_data(g.uniform(0.0016, 0.0038), 6, 4, c=tuple(p)))
    for k, (v, f) in enumerate(paquets):
        O._maille('mousse%d' % k, v, f, verts[k], R, angle=60, recalc=False)
    # ---- la racine
    peau = mat('ecorce_m', col=True, rugo=0.52, Subsurface_Weight=0.15, Subsurface_Scale=0.008, Coat_Weight=0.15, Emission_Strength=0.035)
    C = O._racine('corps_m')
    C.parent = R
    C.location = (0, 0.006, z + 0.040)
    v, f = [], []
    ajoute(v, f, *_sphere_data(0.050, 28, 20, (1.0, 0.85, 1.10), (0.0, 0.016, 0.045)))
    for s_ in (-1, 1):
        for ctrl, ray in (
                ([(0.024 * s_, 0.012, 0.020), (0.040 * s_, -0.026, 0.026), (0.030 * s_, -0.054, 0.052)], [0.028, 0.025, 0.019]),
                ([(0.030 * s_, -0.054, 0.052), (0.048 * s_, -0.068, 0.026), (0.060 * s_, -0.078, 0.004)], [0.019, 0.012, 0.008]),
                ([(0.034 * s_, 0.012, 0.074), (0.066 * s_, -0.020, 0.055), (0.058 * s_, -0.050, 0.060)], [0.021, 0.017, 0.014]),
                ([(0.058 * s_, -0.050, 0.060), (0.028 * s_, -0.066, 0.064), (-0.012 * s_, -0.064 - 0.006 * s_, 0.060 + 0.004 * s_)], [0.014, 0.011, 0.007])):
            O._tube_data(v, f, O._catmull(ctrl, 24), ray, 14)
        for k in range(3):      # doigts et orteils en radicelles
            O._tube_data(v, f, O._catmull([(-0.010 * s_, -0.064, 0.060), (-0.026 * s_, -0.070, 0.052 - 0.006 * k), (-0.030 * s_ - 0.006 * k * s_, -0.068, 0.036 - 0.006 * k)], 10), [0.0062, 0.0045, 0.002], 8)
            O._tube_data(v, f, O._catmull([(0.060 * s_, -0.076, 0.008), ((0.072 + 0.008 * k) * s_, -0.088 + 0.012 * k, -0.002), ((0.092 + 0.008 * k) * s_, -0.082 + 0.028 * k, -0.012)], 10), [0.0075, 0.0045, 0.0015], 8)
    _sculpte(C, v, f, peau, 0.0022, _ecorce(), 'tronc')
    for i in range(34):         # radicelles qui plongent dans la terre
        a = g.uniform(0, TAU)
        d = V3((math.cos(a), math.sin(a) * 0.85, 0))
        dep = d * g.uniform(0.030, 0.050) + V3((0, 0.005, g.uniform(0.008, 0.050)))
        m1 = d * g.uniform(0.065, 0.085) + V3((g.gauss(0, 0.008), 0, g.uniform(-0.004, 0.022)))
        m2 = d * g.uniform(0.088, 0.108) + V3((g.gauss(0, 0.010), g.gauss(0, 0.010), g.uniform(-0.014, -0.004)))
        O._tube(C, peau, [dep, m1, m2], [0.0036, 0.0018, 0.0004], 16, 5, col=(0.38, 0.23, 0.10))
    # ---- la tête
    T = O._racine('tete_m')
    T.parent = C
    T.location = (0.002, -0.006, 0.086)
    c = V3((-0.002, -0.026, 0.034))
    v, f = [], []

    def vol(r, ech, p):
        ajoute(v, f, *_sphere_data(r, 28, 20, ech, tuple(c + V3(p))))
    vol(0.049, (1.10, 0.95, 0.94), (0, 0, 0))
    for s_ in (-1, 1):
        vol(0.018, (1.15, 0.80, 0.90), (0.027 * s_, -0.033, -0.017))      # joues
        vol(0.013, (1.30, 0.70, 0.80), (0.021 * s_, -0.041, 0.003))       # paupières
        vol(0.010, (1.9, 0.75, 0.55), (0.022 * s_, -0.039, 0.017))        # arcades
    vol(0.0095, (1.05, 1.0, 0.95), (0, -0.048, -0.010))
    vol(0.012, (1.2, 0.8, 0.7), (0, -0.033, -0.034))
    for ctrl, ray in (([(0.005, 0.004, 0.04), (0.012, 0.006, 0.062), (0.008, 0.004, 0.082)], [0.016, 0.009, 0.004]),
                      ([(-0.018, 0.004, 0.04), (-0.028, 0.006, 0.056), (-0.044, 0.002, 0.066)], [0.012, 0.007, 0.003])):
        O._tube_data(v, f, O._catmull([c + V3(p) for p in ctrl], 16), ray, 10)
    face = c + V3((0, -0.045, -0.006))
    tete = _sculpte(T, v, f, peau, 0.0016, _ecorce((0.50, 0.30, 0.13), masque=lambda p: 0.18 + 0.82 * doux(0.026, 0.055, (p - face).length)), 'crane')
    attr = tete.data.attributes.get('col')
    for i, x in enumerate(tete.data.vertices):
        for s_ in (-1, 1):
            k = math.exp(-((x.co - (c + V3((0.030 * s_, -0.046, -0.019)))).length / 0.012) ** 2)
            if k > 0.05 and attr:
                a = attr.data[i].color
                rose = (0.55, 0.14, 0.09)
                attr.data[i].color = (*[a[j] * (1 - 0.7 * k) + rose[j] * 0.7 * k for j in range(3)], 1)
    from mathutils.bvhtree import BVHTree
    arbre = BVHTree.FromPolygons([x.co.copy() for x in tete.data.vertices], [tuple(p.vertices) for p in tete.data.polygons])

    def surf(x, zz, recul=0.0009):
        hit = arbre.ray_cast(c + V3((x, -0.3, zz)), V3((0, 1, 0)))
        p = hit[0] if hit[0] else c + V3((x, -0.046, zz))
        return p + V3((0, -recul, 0))
    trait = mat('trait', (0.030, 0.010, 0.003), 0.55)
    for s_ in (-1, 1):
        cils = O._tube(T, trait, [surf(s_ * 0.034, 0.003), surf(s_ * 0.022, -0.0055), surf(s_ * 0.009, 0.001)], [0.0007, 0.0022, 0.0009], 20, 6,
                       nom='cils%d' % (s_ + 1))
        for k, x in enumerate((0.031, 0.025, 0.018)):
            O._tube(T, trait, [surf(s_ * x, -0.0045), surf(s_ * (x + 0.004), -0.0105)], [0.0008, 0.0002], 4, 4, nom='cil%d' % (s_ + 1))
        O._tube(T, trait, [surf(s_ * 0.034, 0.019), surf(s_ * 0.022, 0.023), surf(s_ * 0.011, 0.018)], [0.0005, 0.0013, 0.0006], 14, 5)
    bouche = [surf(-0.0115, -0.0235), surf(0.0, -0.0275), surf(0.0115, -0.0235)]
    O._tube(T, trait, bouche, [0.0007, 0.0019, 0.0007], 20, 6, nom='sourire')
    o_ = boule(surf(0, -0.027, 0.0), 0.0062, T, trait, 16, (1.1, 0.55, 1.0))
    o_.name = 'bouche_o'
    E = O._racine('clin')
    E.parent = T
    E.location = surf(0.021, -0.001, -0.0025)
    boule((0, 0, 0), 0.0078, E, mat('blanc_clin', (0.85, 0.75, 0.55), 0.1, Emission_Color=(0.9, 0.7, 0.3), Emission_Strength=0.3), 18, (1.05, 0.6, 0.85))
    boule((0.001, -0.0042, 0), 0.0046, E, mat('iris_clin', (0.30, 0.11, 0.005), 0.05, Emission_Color=(0.6, 0.25, 0.0), Emission_Strength=0.5), 16, (1, 0.4, 1))
    boule((0.001, -0.0058, 0), 0.0024, E, mat('noir', (0.005, 0.005, 0.005), 0.05), 12, (1, 0.4, 1))
    boule((-0.0012, -0.0068, 0.0018), 0.0009, E, lumiere('eclat', (1, 1, 1), 6), 8)
    for i in range(16):         # chevelu qui pend des tempes
        s_ = 1 if i % 2 else -1
        dep = c + V3((s_ * g.uniform(0.030, 0.046), g.uniform(-0.012, 0.018), g.uniform(-0.005, 0.034)))
        m1 = dep + V3((s_ * g.uniform(0.012, 0.032), g.gauss(0, 0.006), g.uniform(-0.030, 0.004)))
        m2 = m1 + V3((s_ * g.uniform(-0.004, 0.016), g.gauss(0, 0.008), g.uniform(-0.050, -0.018)))
        O._tube(T, peau, [dep, m1, m2], [0.0028, 0.0014, 0.0003], 18, 5, col=(0.40, 0.25, 0.11))
    vert = mat('feuille_mandra', col=True, rugo=0.34, Coat_Weight=0.25, Emission_Strength=0.09, Subsurface_Weight=0.2, Subsurface_Scale=0.008)
    for i, (incl, L, courbe_, dy) in enumerate(((-1.42, 0.088, -0.9, -0.012), (-0.74, 0.078, -0.45, 0.012), (-0.08, 0.052, 0.25, 0.018),
                                               (0.58, 0.072, 0.45, 0.004), (1.28, 0.090, 0.9, -0.014))):
        F = O._racine('pousse%d' % i)
        F.parent = T
        F.location = c + V3((0.012 * math.sin(incl), dy, 0.046))
        F.rotation_euler = (0, incl, 0)
        _feuille_mandra(F, vert, L, courbe_, (-1) ** i * 0.35, g)
        F['incl'] = incl
    b = boule((0, 0, 0), 1.0, R, _bulle_irisee(), 32)
    b.name = 'souffle'
    e1 = boule((-0.45, -0.75, 0.48), 0.085, b, lumiere('eclat_bulle', (1, 1, 1), 2.0), 12, (1.4, 1, 0.8))
    point(R, (-0.07, -0.09, z + 0.20), 0.30, (1.0, 0.75, 0.42), 0.02)
    point(R, (0.09, 0.02, z + 0.14), 0.25, (0.35, 0.60, 1.0), 0.02)
    R['z'] = z
    return R


def mandragore_action(R, n):
    z = R['z']
    e = {o.name.split('.')[0]: o for o in R.children}
    C = e['corps_m']
    inspire = lambda u: bosse(0.06, 0.34, 0.42, 0.72, u)
    cle(C, 'scale', lambda u: V3((1 + 0.13 * inspire(u), 1 + 0.10 * inspire(u), 1 + 0.17 * inspire(u) - 0.05 * bosse(0.62, 0.74, 0.80, 0.92, u))), n)
    T = [o for o in C.children if o.name.startswith('tete_m')][0]
    cle(T, 'rotation_euler', lambda u: V3((-0.30 * inspire(u) + 0.06 * bosse(0.62, 0.74, 0.80, 0.92, u),
                                           0.24 - 0.30 * inspire(u) + 0.10 * bosse(0.62, 0.78, 0.9, 1.0, u), 0)), n)
    tout = {o.name.split('.')[0]: o for o in T.children}
    for k, F in tout.items():
        if k.startswith('pousse'):
            i0 = F['incl']
            cle(F, 'rotation_euler', lambda u, i0=i0: V3((0, i0 * (1 - 0.50 * inspire(u) + 0.34 * bosse(0.54, 0.70, 0.82, 1.0, u)), 0)), n)
    ouvre_b = lambda u: bosse(0.40, 0.46, 0.60, 0.68, u)
    cle(tout['bouche_o'], 'scale', lambda u: V3((1.1, 0.55, 1.0)) * max(0.001, ouvre_b(u)), n)
    cle_cache(tout['sourire'], lambda u: ouvre_b(u) < 0.5, n)
    clin = lambda u: 0.80 <= u < 0.94
    cle_cache(tout['cils2'], lambda u: not clin(u), n)
    for o in T.children:
        if o.name.startswith('cil2') or o.name == 'cil2':
            cle_cache(o, lambda u: not clin(u), n)
    for o in tout['clin'].children:
        cle_cache(o, clin, n)
    age = lambda u: min(1.0, max(0.0, (u - 0.44) / 0.46))
    s = e['souffle']
    cle(s, 'location', lambda u: V3((0.012 + 0.066 * age(u) + 0.008 * math.sin(age(u) * 9), -0.100 - 0.04 * math.sin(PI * age(u)), z + 0.115 + 0.12 * age(u) ** 1.2)), n)
    cle(s, 'scale', lambda u: V3((1, 1, 1)) * (0.005 + 0.031 * age(u) ** 0.5), n)
    cle_cache(s, lambda u: 0.44 < u < 0.92, n)
    for o in s.children:
        cle_cache(o, lambda u: 0.44 < u < 0.92, n)


def _col_geo(dz, xp, xs):
    """Col de cygne : le départ suit le chapiteau, l'arrivée reste sur le serpentin."""
    ctrl = [(xp, 0, 0.292 + dz), (xp + 0.006, 0, 0.345 + dz * 0.9), (xp + 0.055, 0, 0.372 + dz * 0.6), (xp + 0.12, 0, 0.355 + dz * 0.2),
            (xs - 0.03, 0, 0.338), (xs, 0, 0.330), (xs, 0, 0.306)]
    v, f = [], []
    O._tube_data(v, f, O._catmull(ctrl, 60), [0.013, 0.010, 0.008], 12)
    return v, f


def _volute_geo(u, k, x0, z0, sens):
    """Une volute de vapeur : ruban rond qui monte, s'enroule en crosse et s'effile."""
    age = (u * 2 + k / 3 + (0.17 if sens < 0 else 0.0)) % 1
    long_ = (0.06 + 0.16 * doux(0, 0.8, age)) * (1.0 if sens > 0 else 0.68) * (1 - 0.12 * k)
    x0 += 0.012 * math.sin(k * 5 + sens)
    pts = []
    for i in range(40):
        s = i / 39
        phi = sens * (0.35 + 0.5 * math.sin(k * 2.1) + 6.5 * s ** 2.2 * (0.5 + 0.5 * age))
        p = pts[-1] if pts else V3((x0 + sens * 0.03 * age, -0.004 * k, z0 + 0.07 * age))
        pts.append(p + V3((math.sin(phi), 0.12 * math.sin(s * 9 + k), math.cos(phi) * 0.9 + 0.1)) * (long_ / 39))
    ep = 0.019 * (0.35 + doux(0, 0.6, age)) * (1 - doux(0.75, 1.0, age))
    v, f = [], []
    O._tube_data(v, f, pts, [(0, 0.002), (0.25, ep * 0.6), (0.6, ep), (0.85, ep * 0.7), (1.0, 0.001)], 10, False)
    return v, f


def _sculpte(parent, v, f, m, voxel, deplace, nom='sculpte'):
    """Fond des volumes en une seule matière (remaillage), puis sculpte : deplace(p, n) -> (d, couleur)."""
    brut = O._maille(nom + '_brut', v, f, m, parent, recalc=True)
    mod = brut.modifiers.new('r', 'REMESH')
    mod.mode = 'VOXEL'
    mod.voxel_size = voxel
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(brut.evaluated_get(dg))
    bpy.data.objects.remove(brut)
    pts = [x.co.copy() for x in me.vertices]
    nor = [x.normal.copy() for x in me.vertices]
    faces = [tuple(p.vertices) for p in me.polygons]
    bpy.data.meshes.remove(me)
    nv, col = [], []
    for p, n in zip(pts, nor):
        d, c = deplace(p, n)
        nv.append(p + n * d)
        col.append(c)
    return O._maille(nom, nv, faces, m, parent, col=col, angle=50, recalc=False)


def _ecorce(clair=(0.46, 0.27, 0.11), fonce=(0.115, 0.052, 0.018), ampl=1.0, masque=None):
    def f(p, n):
        k = masque(p) if masque else 1.0
        tord = 0.006 * noise.noise(p * 38)
        pli = 1 - min(1.0, abs(noise.noise(V3((p.x * 42, p.y * 42, (p.z + tord) * 190)))) * 4.0)
        fin = 1 - min(1.0, abs(noise.noise(V3((p.x * 150 + 5, p.y * 150, p.z * 90)))) * 4.5)
        gros = noise.noise(p * 55)
        d = (-0.0022 * pli ** 2 - 0.0008 * fin ** 2) * ampl * k + 0.0018 * gros * ampl
        t = max(0.0, min(1.0, 0.85 * pli ** 2 * (0.35 + 0.65 * k) + 0.35 * fin * k - 0.15 * gros))
        c = V3(clair).lerp(V3(fonce), t)
        c *= 1.0 + 0.25 * noise.noise(p * 130)
        return d, tuple(c)
    return f


def _bulle_irisee(nom='bulle_irisee'):
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = _halo_m((1, 1, 1), 0.05, nom)
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    lw = N('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.5
    tc = N('ShaderNodeTexCoord')
    nz = M._bruit(nt, tc.outputs['Object'], 1.6, 2.0)
    rp = M._rampe(nt, nz, [(0.30, (1.0, 0.25, 0.65)), (0.44, (1.0, 0.75, 0.20)), (0.56, (0.20, 1.0, 0.60)), (0.70, (0.20, 0.50, 1.0))])
    pw = N('ShaderNodeMath')
    pw.operation = 'POWER'
    L(lw.outputs['Facing'], pw.inputs[0])
    pw.inputs[1].default_value = 2.2
    mu = N('ShaderNodeMath')
    mu.operation = 'MULTIPLY_ADD'
    L(pw.outputs[0], mu.inputs[0])
    mu.inputs[1].default_value = 1.3
    mu.inputs[2].default_value = 0.03
    em = N('ShaderNodeEmission')
    L(rp, em.inputs['Color'])
    L(mu.outputs[0], em.inputs['Strength'])
    tr = N('ShaderNodeBsdfTransparent')
    ad = N('ShaderNodeAddShader')
    L(tr.outputs[0], ad.inputs[0])
    L(em.outputs[0], ad.inputs[1])
    L(ad.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def _feuille_mandra(F, m, L, courbe_, torsion, g):
    """Une feuille pointue, pliée sur sa nervure, nervures en relief et en clair."""
    NA, NB = 34, 25

    def axe(a):
        th = courbe_ * a * a
        return V3((L * a * math.sin(th * 0.6) if courbe_ else 0.0, -0.022 * math.sin(PI * a * 0.9), L * a * math.cos(th * 0.6)))
    v, col = [], []
    for i in range(NA):
        a = i / (NA - 1)
        dent = 1 + 0.045 * abs(math.sin(a * 38))
        w = L * 0.34 * max(0.0, math.sin(PI * min(0.999, a ** 0.78 * 0.93 + 0.03))) ** 0.95 * (1 - 0.35 * a ** 3) * dent * doux(0.10, 0.30, a)
        w = max(w, 0.0016)
        for j in range(NB):
            s = 2 * j / (NB - 1) - 1
            mid = math.exp(-(s / 0.07) ** 2)
            lat = abs(((a * 6.5 - abs(s) * 1.7) % 1) - 0.5)
            lat = math.exp(-(lat / 0.09) ** 2) * (1 - abs(s)) * (a > 0.2)
            p = axe(a) + V3((s * w, 0.30 * w * abs(s) ** 1.3 - 0.0025 * mid - 0.0018 * lat + 0.002 * noise.noise((a * 30, s * 8, 0)), 0))
            p.y += torsion * s * w * a
            v.append(p)
            base = V3((0.020, 0.115, 0.008)).lerp(V3((0.115, 0.27, 0.018)), a * 0.8 + 0.2 * noise.noise((a * 9, s * 4, 1)))
            col.append(tuple(base.lerp(V3((0.42, 0.52, 0.10)), max(mid, lat * 0.8))))
    faces = [(i * NB + j, (i + 1) * NB + j, (i + 1) * NB + j + 1, i * NB + j + 1) for i in range(NA - 1) for j in range(NB - 1)]
    O._maille('lame', v, faces, m, F, col=col, angle=70, recalc=False)
    O._tube(F, m, [axe(0) + V3((0, -0.001, 0)), axe(0.14) + V3((0, -0.002, 0)), axe(0.55) + V3((0, -0.003, 0))], [0.0038, 0.0024, 0.0005], 18, 7,
            nom='petiole', col=(0.24, 0.30, 0.05))


def _oeil_sal_pose(v, j):
    """Position et orientation d'un œil d'après le maillage (anneau 7, côté j)."""
    centre = sum((v[7 * 20 + q] for q in range(20)), V3()) / 20
    p = v[7 * 20 + j]
    nor = (p - centre).normalized()
    t = (sum((v[3 * 20 + q] for q in range(20)), V3()) / 20 - centre).normalized()    # vers le museau
    regard = (nor + t * 0.25 + V3((0, -0.10, 0))).normalized()
    return centre + nor * ((p - centre).length - 0.0050), regard.to_track_quat('-Y', 'Z').to_euler()


def _roche_geo(R, m, pos, rx, ry, rz, graine, sub=4, nom='roc', plat=False):
    """Roche brute anguleuse : boule bosselée par des plans de cassure."""
    g = random.Random(graine)
    v, f = _sphere_data(1.0, 40, 28)
    plans = []
    for _ in range(26):
        d = V3((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized()
        plans.append((d, g.uniform(0.72, 1.02)))
    out = []
    for p in v:
        d = p.normalized()
        r = 1.15
        for n_, h in plans:
            c = d.dot(n_)
            if c > 0.2:
                r = min(r, h / c)
        r *= 1 + 0.10 * noise.noise(d * 3.5 + V3((graine, 0, 0))) + 0.06 * noise.noise(d * 9)
        out.append(V3((d.x * r * rx, d.y * r * ry, d.z * r * rz)) + V3(pos))
    return O._maille(nom, out, f, m, R, lisse=False)


def _quartz(nom, teinte, pale):
    """Verre teinté à inclusions : voiles laiteux, stries, coeur plus sombre."""
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = verre(nom, teinte, 1.54, 0.01)
    nt = m.node_tree
    N, L = nt.nodes.new, nt.links.new
    b = nt.nodes['Principled BSDF']
    tc = N('ShaderNodeTexCoord').outputs['Object']
    voile = M._bruit(nt, tc, 34.0, 6.0, 0.72, 1.6)
    L(M._rampe(nt, voile, [(0.34, [c * 0.55 for c in teinte]), (0.52, teinte), (0.68, pale)]), b.inputs['Base Color'])
    mr = N('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = 0.52, 0.70
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 0.0, 0.16
    L(voile, mr.inputs['Value'])
    L(mr.outputs['Result'], b.inputs['Roughness'])
    mp = N('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (0.15, 0.15, 1.0)
    L(tc, mp.inputs['Vector'])
    M._relief(nt, b, M._bruit(nt, mp.outputs['Vector'], 420.0, 2.0), 0.35, 0.0012)
    mu = N('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    inc = N('ShaderNodeMapRange')
    inc.inputs['From Min'].default_value, inc.inputs['From Max'].default_value = 0.42, 0.72
    inc.inputs['To Min'].default_value, inc.inputs['To Max'].default_value = 0.08, 2.0
    L(M._bruit(nt, tc, 60.0, 4.0, 0.65, 2.0), inc.inputs['Value'])
    L(inc.outputs['Result'], mu.inputs[0])
    L(valeur(m, 'force', 0.15), mu.inputs[1])
    L(mu.outputs[0], b.inputs['Emission Strength'])
    return m


def _canal_geo(k, bat, R0, H, z0, haut=0.0, n=16):
    """Canal radiaire : suit l'ombrelle, se ramifie près du bord."""
    def sur(a, b):
        q = TAU * a
        t = b * 1.72
        r = R0 * math.sin(min(t, 1.62)) * (1 - 0.22 * bat * doux(0.4, 1.0, b)) * (1 + 0.07 * math.cos(q * 12) * doux(0.65, 1.0, b)) * 1.018
        z = z0 + H * math.cos(t) * (1 + 0.22 * bat) - H * 0.09 * abs(math.sin(q * 6)) * doux(0.75, 1.0, b) + 0.0008
        return V3((r * math.cos(q), r * math.sin(q), z + haut))
    v, f = [], []
    a0 = k / n
    O._tube_data(v, f, [sur(a0 + 0.004 * math.sin(i * 1.7 + k), 0.12 + 0.86 * i / 14) for i in range(15)], [R0 * 0.006, R0 * 0.016, R0 * 0.010], 5)
    for s in (-1, 1):
        O._tube_data(v, f, [sur(a0 + s * 0.028 * (i / 6) ** 0.8, 0.55 + 0.43 * i / 6) for i in range(7)], [R0 * 0.008, R0 * 0.005], 4)
    return v, f


def _deferle(x, y, u):
    """Décalage en x des crêtes : la lame s'enroule vers le bateau."""
    c = -0.140 + 0.016 * math.sin(TAU * u)
    h = _houle(x, y, u) - 0.022
    return 0.75 * max(0.0, h) if abs(x - c) < 0.05 else 0.0


def _ecume_geo(u, cz, germes):
    """Écume : des paquets de perles qui ne vivent que sur les crêtes et la ligne de flottaison."""
    v, f = [], []
    base = _sphere_data(1.0, 6, 4)
    rm = _RB * 0.975
    w = math.sqrt(rm * rm - 0.04 ** 2)
    for x, yk, r, dx, dz, front in germes:
        y = -w * 0.97 if front else yk * w
        att = 0.62 if front else 0.62 + 0.38 * math.sin(PI * (yk + 1) / 2)
        h = _houle(x, y if not front else -w, u)
        k = 1.0 if front else doux(0.012, 0.030, h + 0.004 * math.sin(x * 400))
        if front:
            k = 0.45 + 0.55 * doux(-0.01, 0.03, h)
        c = V3((x + dx + _deferle(x, y, u) * att, y + (-0.006 if front else 0), cz + min(-0.040 + h * att, rm * 0.62) + dz))
        ajoute(v, f, [c + p * (r * max(0.02, k)) for p in base[0]], base[1])
    return v, f


def _eclair_geo(depart, graine, long_=0.13):
    """Éclair ramifié : déplacement du milieu, trois branches."""
    g = random.Random(graine)

    def brise(a, b, ecart, niv):
        if niv == 0:
            return [a, b]
        m = (a + b) / 2 + V3((g.uniform(-ecart, ecart), 0, g.uniform(-ecart, ecart) * 0.5))
        return brise(a, m, ecart * 0.55, niv - 1)[:-1] + brise(m, b, ecart * 0.55, niv - 1)
    tronc = brise(depart, depart + V3((g.uniform(-0.03, 0.03), 0, -long_)), 0.022, 4)
    branches = [(tronc, 0.0012)]
    for i in (4, 7, 11):
        a = tronc[i]
        s = g.choice((-1, 1))
        branches.append((brise(a, a + V3((s * g.uniform(0.025, 0.05), 0, -g.uniform(0.02, 0.045))), 0.010, 3), 0.0007))
    return branches


# ---------------------------------------------------------------- registre pour studio.py

def _registre():
    for ident, i in INFOS.items():
        f = ident.replace('-', '_')
        MERVEILLES[ident] = dict(
            etiquette=i['etiquette'], famille=i['famille'], son=i['son'], effet=i['effet'], lieu=i['lieu'],
            faire=globals()[f], action=globals()[f + '_action'], images=30, cadence=i['cadence'], boucle=i['boucle'],
            az=i.get('az', 10), el=i.get('el', 12), pose=i['moment'], marge=i.get('marge', 1.10),
            **{k: i[k] for k in ('k', 'sol', 'expo', 'cle', 'contre', 'env', 'poussiere') if k in i})


_registre()
