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
IMAGES = os.environ.get('MANOIR_IMAGES', '/tmp/claude-0/s/515063359715/scratchpad/manoir/E/images')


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
    L.shadow_soft_size = rayon
    o = O._lier(bpy.data.objects.new('l', L))
    o.location = pos
    o.parent = parent
    o.visible_glossy = False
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


# ================================================================ 1. tentacule

def _tentacule_geo(u, z0=0.035):
    deroule = bosse(0.06, 0.36, 0.80, 0.97, u)
    salut = bosse(0.36, 0.44, 0.70, 0.80, u)
    fond_ = [V3((0.035, 0.035, z0)), V3((-0.050, 0.030, z0 + 0.004)), V3((-0.068, -0.018, z0 + 0.040)),
             V3((-0.028, -0.040, z0 + 0.088)), V3((0.030, -0.016, z0 + 0.112)), V3((0.036, 0.004, z0 + 0.165)),
             V3((0.018, 0.0, z0 + 0.212))]
    pts = O._catmull(fond_, 34)
    L, N = 0.31, 46
    ds = L / (N - 1)
    p = pts[-1].copy()
    d0 = (pts[-1] - pts[-2]).normalized()
    a0 = math.atan2(d0.x, d0.z)
    for i in range(1, N):
        s = i / (N - 1)
        roule = a0 + 0.5 * s + 10.0 * s ** 1.5
        droit = a0 * (1 - s) + 1.25 * math.sin(PI * s * 0.85) * s + 5.8 * s ** 3.6
        phi = roule + (droit - roule) * deroule
        phi += salut * 0.85 * math.sin(TAU * (u - 0.36) / 0.12) * doux(0.25, 0.8, s)
        phi += 0.08 * math.sin(TAU * (u * 2 - s * 1.5)) * s
        p += V3((math.sin(phi), -0.25 * math.sin(PI * s), math.cos(phi))).normalized() * ds
        pts.append(p.copy())
    N = len(pts)
    ts = [(pts[min(i + 1, N - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(N)]
    ds = 0.0078
    ray = [0.040 * (1 - s) ** 0.85 + 0.0042 for s in (i / (N - 1) for i in range(N))]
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
    V = verre()
    paroi(R, V, [(0.100, z), (0.122, z + 0.012), (0.128, z + 0.05), (0.128, z + 0.17), (0.118, z + 0.20),
                 (0.098, z + 0.218), (0.098, z + 0.245), (0.106, z + 0.252)], 0.005)
    for h, e in ((0.226, 0.012), (0.244, 0.005)):
        O._anneau(R, laiton(), 0.102, e, 0.006, (0, 0, z + h))
    eau = verre('eau_tentacule', (0.55, 0.93, 0.88), 1.08, 0.02)
    O._tour(R, eau, [(0.001, z + 0.006), (0.100, z + 0.008), (0.1215, z + 0.03), (0.1215, z + 0.145),
                     (0.118, z + 0.149), (0.001, z + 0.147)], 48, nom='eau', fond=False)
    g = random.Random(graine)
    for i in range(34):       # galets au fond et bulles
        a, d = g.uniform(0, TAU), g.uniform(0.02, 0.095)
        boule((d * math.cos(a), d * math.sin(a), z + 0.014), g.uniform(0.008, 0.016), R,
              mat('galet%d' % (i % 3), [(0.05, 0.09, 0.10), (0.18, 0.11, 0.06), (0.02, 0.15, 0.13)][i % 3], 0.25),
              8, (1, 1, 0.65))
    m = mat('chair_tentacule', col=True, rugo=0.24, Coat_Weight=0.7, Coat_Roughness=0.08,
            Subsurface_Weight=0.35, Subsurface_Scale=0.02, Emission_Strength=0.07)
    v, f, col = _tentacule_geo(0)
    t = O._maille('bras', v, f, m, R, col=col, angle=70)
    t.location.z = z - 0.02
    # couvercle à charnière, ouvert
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
    # le couvercle s'ouvre, puis claque presque à la fin
    cle(objets['charniere'], 'rotation_euler',
        lambda u: -(0.28 + 0.75 * bosse(0.02, 0.22, 0.86, 0.93, u) + 0.12 * math.sin((u - .93) * 60) * (u > .93)), n, 1)
    g = random.Random(7)
    V = verre('goutte', (0.8, 0.97, 1.0), 1.33)
    for i in range(16):
        a, d = g.uniform(0, TAU), g.uniform(0.02, 0.08)
        vx, vy, t0, h = d * math.cos(a), d * math.sin(a), g.uniform(0.36, 0.66), g.uniform(0.09, 0.19)
        o = hors(boule((0, 0, 0), g.uniform(0.0045, 0.009), R, V, 10))
        def pos(u, vx=vx, vy=vy, t0=t0, h=h):
            p = (u - t0) / 0.2
            return V3((0.03 + vx * (1 + p * 1.6), vy * (1 + p), z + 0.2 + h * 4 * p * (1 - p) * 1.2))
        cle(o, 'location', pos, n)
        cle_cache(o, lambda u, t0=t0: t0 <= u < t0 + 0.2, n)
    for i in range(22):       # bulles dans l'eau
        x, y, ph = g.uniform(-0.09, 0.09), g.uniform(-0.08, 0.06), g.random()
        o = boule((0, 0, 0), g.uniform(0.0025, 0.006), R, verre('bulle', (1, 1, 1), 0.75), 8)
        cle(o, 'location', lambda u, x=x, y=y, ph=ph: V3((x + 0.006 * math.sin(TAU * (u * 3 + ph)), y,
                                                          z + 0.02 + 0.115 * ((u * 2 + ph) % 1))), n)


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
    rp = O.M._rampe(nt, lw.outputs['Facing'], [(0.0, [c * 0.10 for c in couleur]), (0.6, [c * 0.5 for c in couleur]), (1.0, bord)])
    nt.links.new(rp, b.inputs['Emission Color'])
    valeur(m, 'force', force, 'Emission Strength')
    return m


def _une_meduse(R, nom, R0, H, z0, long_, teinte, bord, n_fil=22):
    gl = _gelee('gelee_' + nom, teinte, bord, 1.0)
    v, f = _cloche_geo(0, R0, H, z0)
    dome = O._maille(nom + '_dome', v, f, gl, R, angle=80)
    coeur = lumiere('coeur_' + nom, (1.0, 0.45, 0.75), 3.0)
    valeur(coeur, 'force', 3.0, 'Emission Strength')
    petits = []
    for i in range(4):      # les quatre anneaux du cœur
        a = TAU * i / 4 + 0.4
        pts = [V3((R0 * .30 * math.cos(a) + R0 * .2 * math.cos(q), R0 * .30 * math.sin(a) + R0 * .2 * math.sin(q),
                   z0 + H * 0.52 - 0.004 * math.sin(q))) for q in [TAU * j / 20 for j in range(21)]]
        petits.append(O._tube(R, coeur, pts, R0 * 0.03, 24, 6, nom=nom + '_coeur'))
    fil = lumiere('fil_' + nom, bord, 1.4)
    valeur(fil, 'force', 1.4, 'Emission Strength')
    fils, bras = [], []
    for i in range(n_fil):
        v, f = _filament_geo(0, i / n_fil, R0 * 0.94, z0 + H * 0.02, long_ * (0.65 + 0.35 * ((i * 7) % 5) / 4), R0 * 0.013, 0)
        fils.append(O._maille(nom + '_fil', v, f, fil, R, angle=70))
    br = _gelee('bras_' + nom, (1.0, 0.6, 0.8), (1.0, 0.35, 0.65), 1.2)
    for i in range(4):
        v, f = _filament_geo(0, i / 4 + 0.1, R0 * 0.22, z0 + H * 0.4, long_ * 0.8, R0 * 0.14, 0, 8, 0.5, R0 * 0.075)
        bras.append(O._maille(nom + '_bras', v, f, br, R, angle=70))
    lum = point(R, (0, 0, z0 + H * 0.35), 0.4, (0.55, 0.65, 1.0), 0.03)
    return dict(dome=dome, fils=fils, bras=bras, lum=lum, mats=(gl, coeur, fil, br), R0=R0, H=H, z0=z0, long_=long_,
                petits=petits)


info('meduse', 'La méduse s’illumine.', 'bocaux', 'souffle d’eau et carillon grave qui enfle', 'lumière qui pulse, paillettes bleues',
     'laboratoire, étagère des spécimens', moment=0.52, az=0, el=8)


def meduse(graine=2):
    R = O._racine('meduse')
    z = socle(R, 0.16, 0.05)
    O._tour(R, laiton(), [(0.150, z), (0.150, z + 0.014), (0.140, z + 0.018), (0.001, z + 0.018)], 48, angle=30)
    v = verre('cloche_meduse', (0.97, 0.99, 1.0), 1.2)
    prof = [(0.140, z + 0.015), (0.138, z + 0.24)]
    prof += [(0.138 * math.cos(a), z + 0.24 + 0.138 * math.sin(a)) for a in [PI / 2 * i / 10 for i in range(1, 10)]]
    prof += [(0.012, z + 0.379), (0.018, z + 0.395), (0.001, z + 0.402)]
    O._tour(R, v, prof, 56, fond=False, angle=70)
    O._anneau(R, laiton(), 0.140, 0.012, 0.006, (0, 0, z + 0.022))
    R._m = None
    R['z'] = z
    _MED[R.name] = [_une_meduse(R, 'grande', 0.088, 0.058, z + 0.245, 0.20, (0.35, 0.55, 1.0), (0.35, 0.75, 1.0)),
                    _une_meduse(R, 'petite', 0.030, 0.022, z + 0.085, 0.06, (0.9, 0.4, 0.8), (1.0, 0.45, 0.8), 10)]
    _MED[R.name][1]['decal'] = V3((0.078, -0.04, 0))
    for o in [_MED[R.name][1]['dome'], _MED[R.name][1]['lum'], *_MED[R.name][1]['fils'], *_MED[R.name][1]['bras'], *_MED[R.name][1]['petits']]:
        o.location += V3((0.078, -0.04, 0))
    g = random.Random(graine)
    pm = lumiere('plancton', (0.5, 0.8, 1.0), 2.5)
    for i in range(45):
        a, d = g.uniform(0, TAU), g.uniform(0.01, 0.12)
        boule((d * math.cos(a), d * math.sin(a), z + g.uniform(0.04, 0.32)), g.uniform(0.0008, 0.002), R, pm, 6, nom='pl')
    return R


_MED = {}


def meduse_action(R, n):
    for i, m in enumerate(_MED[R.name]):
        ph = 0.0 if i == 0 else 0.22
        bat = lambda u, ph=ph: max(0.0, math.sin(TAU * (u * 2 - ph))) ** 1.5
        haut = lambda u, ph=ph, i=i: (0.016 if i == 0 else 0.012) * math.sin(TAU * (u * 2 - ph) - 1.2)
        cle_forme(m['dome'], lambda u: [p + V3((0, 0, haut(u))) for p in _cloche_geo(bat(u), m['R0'], m['H'], m['z0'])[0]], n)
        nf = len(m['fils'])
        for j, o in enumerate(m['fils']):
            lg = m['long_'] * (0.65 + 0.35 * ((j * 7) % 5) / 4)
            cle_forme(o, lambda u, j=j, lg=lg: [p + V3((0, 0, haut(u))) for p in _filament_geo(
                u, j / nf, m['R0'] * 0.94, m['z0'] + m['H'] * 0.02, lg, m['R0'] * 0.013, bat(u))[0]], n)
        for j, o in enumerate(m['bras']):
            cle_forme(o, lambda u, j=j: [p + V3((0, 0, haut(u))) for p in _filament_geo(
                u, j / 4 + 0.1, m['R0'] * 0.22, m['z0'] + m['H'] * 0.4, m['long_'] * 0.8, m['R0'] * 0.14, bat(u), 8, 0.5,
                m['R0'] * 0.075)[0]], n)
        t = 0.52 if i == 0 else 0.72
        eclat = lambda u, t=t: math.exp(-((u - t) / 0.13) ** 2)
        gl, coeur, fil, br = m['mats']
        cle_val(gl, 'force', lambda u: 0.22 + 2.3 * eclat(u), n)
        cle_val(coeur, 'force', lambda u: 0.8 + 9 * eclat(u), n)
        cle_val(fil, 'force', lambda u: 0.35 + 3.5 * eclat(u - 0.04), n)
        cle_val(br, 'force', lambda u: 0.25 + 1.6 * eclat(u - 0.02), n)
        cle(m['lum'].data, 'energy', lambda u, i=i: (0.08 + 1.6 * eclat(u)) * (1 if i == 0 else 0.3), n)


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
            nac = V3((0.46 + 0.20 * math.sin(h), 0.43 + 0.17 * math.sin(h + 2.1), 0.42 + 0.22 * math.sin(h + 4.2)))
            col.append(tuple(nac.lerp(V3((0.25, 0.050, 0.012)), k)))
    for i in range(NT - 1):
        for j in range(NQ):
            x, y = i * NQ + j, i * NQ + (j + 1) % NQ
            f.append((x, y, y + NQ, x + NQ))
    m = mat('nacre', col=True, rugo=0.17, Metallic=0.6, Coat_Weight=1.0, Coat_Roughness=0.05)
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
        w = (0.052 * (1 - a) ** 0.7 + 0.002) * (0.5 + 0.5 * doux(0, 0.25, a))
        q = TAU * b
        e = 0.0045 * (1 - a) + 0.0012 + 0.0025 * math.sin(a * 40 - q)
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
    eau = verre('eau_vague', (0.50, 0.88, 0.96), 1.33, 0.02)
    b_ = eau.node_tree.nodes['Principled BSDF']
    b_.inputs['Emission Color'].default_value = (0.03, 0.22, 0.38, 1)
    b_.inputs['Emission Strength'].default_value = 0.25
    v, f = _vague_geo(1, cz)
    O._maille('vague', v, f, eau, R, angle=70)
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
    ec = lumiere('ecume', (0.75, 0.92, 1.0), 1.1)
    c, r = _spirale(1.5 * PI)
    for i in range(45):
        t0 = g.uniform(0.28, 0.68)
        org = c + V3((g.uniform(0.07, 0.16), g.uniform(-0.035, 0.035), cz + g.uniform(0.01, 0.14)))
        vit = V3((g.uniform(-0.03, 0.06), g.uniform(-0.04, 0.04), g.uniform(0.0, 0.07)))
        o = hors(boule((0, 0, 0), g.uniform(0.0012, 0.0045), R, ec, 6))
        cle(o, 'location', lambda u, t0=t0, org=org, vit=vit: org + vit * ((u - t0) / .2) + V3((0, 0, -0.07 * ((u - t0) / .2) ** 2)), n)
        cle_cache(o, lambda u, t0=t0: t0 <= u < t0 + 0.2, n)
    # un petit poisson saute de la vague
    P = O._racine('poisson')
    P.parent = R
    orange = mat('poisson', (0.95, 0.28, 0.03), 0.2, Metallic=0.6, Emission_Color=(0.8, 0.2, 0.0), Emission_Strength=0.25)
    O._sphere(P, orange, 0.022, (0, 0, 0), 16, 10, (1.35, 0.55, 0.78))
    for s in (-1, 1):
        O._maille('queue', [V3((-0.026, 0, 0)), V3((-0.052, 0, 0.022 * s)), V3((-0.043, 0, 0.002 * s))], [(0, 1, 2)], orange, P)
        boule((0.016, -0.0105 * s, 0.005), 0.0045, P, mat('noir', (0.005, 0.005, 0.005), 0.05), 8)
    saut = lambda u: min(1, max(0, (u - 0.45) / 0.35))
    cle(P, 'location', lambda u: V3((0.10 + 0.13 * saut(u), -0.03, cz + 0.04 + 0.13 * 4 * saut(u) * (1 - saut(u)))), n)
    cle(P, 'rotation_euler', lambda u: -1.1 + 2.3 * saut(u), n, 1)
    for o in P.children_recursive:
        hors(o)
        cle_cache(o, lambda u: 0.45 < u < 0.8, n)
    cle(objets['coquille'], 'rotation_euler', lambda u: 0.0, n, 1)


# ================================================================ 4. bateau en bouteille

_RB = 0.118          # rayon intérieur
_XB = (-0.20, 0.145)  # longueur utile


def _houle(x, y, u):
    return (0.017 * math.sin(x * 38 - TAU * u * 2 + y * 9) + 0.010 * math.sin(x * 75 + TAU * u * 3 - y * 31)
            + 0.005 * math.sin(x * 140 - TAU * u * 4 + y * 60)
            + 0.014 * max(0, math.sin(x * 27 - TAU * u + 1.0)) ** 4)


def _mer_geo(u, cz):
    NX, NS, NA = 90, 30, 14
    rm = _RB * 0.975
    niv = -0.038
    v, f = [], []
    for i in range(NX):
        x = _XB[0] + 0.004 + (_XB[1] - _XB[0] - 0.008) * i / (NX - 1)
        w = math.sqrt(rm * rm - niv * niv)
        bords = []
        for j in range(NS):
            y = -w + 2 * w * j / (NS - 1)
            att = math.sin(PI * j / (NS - 1)) ** 0.35
            h = niv + _houle(x, y, u) * att
            yy = max(-1, min(1, y / w)) * math.sqrt(max(1e-6, rm * rm - h * h)) if j in (0, NS - 1) else y
            bords.append(V3((x, yy, cz + h)))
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
    m = mat('mer', (0.005, 0.11, 0.15), 0.06, Transmission_Weight=0.25, IOR=1.33,
            Emission_Color=(0.0, 0.08, 0.11), Emission_Strength=0.5)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sx = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], sx.inputs[0])
    nz = M._bruit(nt, tc.outputs['Object'], 55.0, 6.0, 0.7)
    ad = nt.nodes.new('ShaderNodeMath')
    ad.operation = 'MULTIPLY_ADD'
    nt.links.new(nz, ad.inputs[0])
    ad.inputs[1].default_value = 0.075
    nt.links.new(sx.outputs['Z'], ad.inputs[2])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.interpolation_type = 'SMOOTHSTEP'
    mr.inputs['From Min'].default_value = cz + 0.008
    mr.inputs['From Max'].default_value = cz + 0.026
    nt.links.new(ad.outputs[0], mr.inputs['Value'])
    mix = nt.nodes.new('ShaderNodeBsdfDiffuse')
    mix.inputs['Color'].default_value = (0.85, 0.93, 0.95, 1)
    ms = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(mr.outputs['Result'], ms.inputs['Fac'])
    nt.links.new(b.outputs[0], ms.inputs[1])
    nt.links.new(mix.outputs[0], ms.inputs[2])
    nt.links.new(ms.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def _navire(parent):
    N = O._racine('navire')
    N.parent = parent
    coque, pont = M.bois('acajou', 'x'), M.bois('miel', 'x')

    def sec(a, b):
        x = -0.075 + 0.15 * a
        w = 0.030 * math.sin(PI * min(0.97, a * 0.80 + 0.12)) + 0.002
        h = 0.024 + 0.022 * max(0, 0.3 - a) + 0.012 * max(0, a - 0.75)
        q = PI * (b - 0.5)
        return V3((x + 0.01 * max(0, a - 0.7) * abs(math.cos(q)), w * math.sin(q), h - (h + 0.016) * math.cos(q) ** 0.7
                   if abs(math.cos(q)) > 1e-6 else h))
    v, f = grille(24, 16, sec)
    O._maille('coque', v, f, coque, N, angle=60)
    for b in (0.0, 1.0):
        O._tube(N, laiton(), [sec(i / 10, b) for i in range(11)], 0.0022, 20, 6)
    v, f = grille(24, 2, lambda a, b: sec(a, b) + V3((0, 0, -0.004)))
    O._maille('pont', v, f, pont, N)
    voile = mat('voile', (0.86, 0.74, 0.50), 0.8, Emission_Color=(0.5, 0.35, 0.15), Emission_Strength=0.12)
    for x, h, lv in ((-0.040, 0.105, 0.036), (0.004, 0.130, 0.044), (0.046, 0.100, 0.034)):
        O._tube(N, coque, [(x, 0, 0.015), (x, 0, h)], [0.0028, 0.0015], 4, 6)
        etages = 2 if h < 0.12 else 3
        for e in range(etages):
            zt = h - 0.006 - e * (h - 0.038) / etages
            zb = zt - (h - 0.038) / etages + 0.006
            w = lv * (0.62 + 0.38 * e / max(1, etages - 1))
            v, f = grille(8, 8, lambda a, b, zt=zt, zb=zb, w=w, x=x: V3((
                x + 0.017 * math.sin(PI * b) * (1 - 0.3 * (2 * a - 1) ** 2) + 0.003,
                (2 * a - 1) * w * (0.9 + 0.1 * b), zb + (zt - zb) * (1 - b))))
            O._maille('voile', v, f, voile, N, angle=80)
            O._tube(N, coque, [(x, -w, zt), (x, w, zt)], 0.0014, 2, 5)
    O._maille('fanion', [V3((0.004, 0, 0.130)), V3((-0.030, 0, 0.124)), V3((0.004, 0, 0.118))], [(0, 1, 2)],
              mat('rouge_vif', (0.6, 0.02, 0.01), 0.4), N)
    O._tube(N, coque, [(0.07, 0, 0.026), (0.115, 0, 0.048)], 0.0018, 3, 5)
    for x in (-0.066, -0.052):
        boule((x, -0.027, 0.028), 0.0028, N, lumiere('hublot', (1.0, 0.55, 0.12), 12), 8)
    point(N, (-0.07, -0.04, 0.06), 0.06, (1.0, 0.6, 0.2), 0.008)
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
    V = verre('bouteille', (0.93, 0.99, 0.98), 1.12)
    r = _RB
    prof = [(0.001, _XB[0] - 0.022), (r * 0.6, _XB[0] - 0.02), (r * 0.94, _XB[0] - 0.008), (r + 0.004, _XB[0] + 0.015),
            (r + 0.004, _XB[1] - 0.03), (r * 0.92, _XB[1]), (r * 0.62, _XB[1] + 0.028), (0.036, _XB[1] + 0.052),
            (0.034, _XB[1] + 0.105), (0.043, _XB[1] + 0.11), (0.043, _XB[1] + 0.128), (0.033, _XB[1] + 0.132)]
    O._tour(R, V, prof, 64, (0, 0, cz), rot=(0, PI / 2, 0), nom='verre', fond=False, angle=60)
    liege = mat('liege', (0.38, 0.21, 0.09), 0.9)
    O._tour(R, liege, [(0.031, 0), (0.034, 0.055), (0.001, 0.056)], 20, (_XB[1] + 0.105, 0, cz), rot=(0, PI / 2, 0))
    O._tour(R, lt, [(0.036, 0), (0.038, 0.012), (0.035, 0.016)], 32, (_XB[1] + 0.07, 0, cz), rot=(0, PI / 2, 0), fond=False)
    v, f = _mer_geo(0, cz)
    O._maille('mer', v, f, _eau_mer(cz), R, angle=75)
    # le ciel d'orage, peint sur la moitié arrière
    ciel = mat_image('ciel', 'ciel.png', emission=0.75, rugo=1.0)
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
    objets = {o.name.split('.')[0]: o for o in R.children_recursive}
    cle_forme(objets['mer'], lambda u: _mer_geo(u, cz)[0], n)
    N = objets['navire']
    x0 = -0.045
    h = lambda x, u: _houle(x, -0.015, u)
    cle(N, 'location', lambda u: V3((x0 + 0.012 * math.sin(TAU * u), -0.015, cz - 0.034 + (h(x0, u) + h(x0 + .04, u) + h(x0 - .04, u)) / 3)), n)
    cle(N, 'rotation_euler', lambda u: V3((0.20 * math.sin(TAU * u * 2 + 1), -math.atan2(h(x0 + .05, u) - h(x0 - .05, u), 0.1) * 0.9, -0.12)), n)
    # éclairs
    g = random.Random(9)
    ec = lumiere('eclair', (0.65, 0.55, 1.0), 30)
    quand = [(lambda u: 0.30 <= u < 0.38), (lambda u: 0.66 <= u < 0.70)]
    for k, x in enumerate((0.06, -0.12)):
        pts = [V3((x, 0.068, cz + 0.093))]
        for i in range(1, 11):
            pts.append(V3((x + g.uniform(-0.018, 0.018) + 0.002 * i, 0.068, cz + 0.093 - 0.0125 * i)))
        v, f = [], []
        O._tube_data(v, f, pts, [0.0026, 0.0009], 5)
        O._tube_data(v, f, [pts[4], pts[5] + V3((0.025, 0, 0)), pts[7] + V3((0.04, 0, 0))], [0.0015, 0.0005], 5)
        o = O._maille('eclair%d' % k, v, f, ec, R)
        cle_cache(o, quand[k], n)
        l = point(R, (x, 0.0, cz + 0.05), 0.0, (0.7, 0.65, 1.0), 0.03)
        cle(l.data, 'energy', lambda u, k=k: 1.3 if quand[k](u) else 0.0, n)
    ecm = lumiere('embrun', (0.8, 0.92, 1.0), 0.8)
    for i in range(70):       # embruns à l'étrave
        ph, y = g.random(), g.uniform(-0.06, 0.05)
        x, z = g.uniform(-0.16, 0.11), g.uniform(0.01, 0.045)
        o = boule((0, 0, 0), g.uniform(0.0009, 0.0028), R, ecm, 6)
        cle(o, 'location', lambda u, x=x, y=y, z=z, ph=ph: V3((x + 0.02 * ((u * 3 + ph) % 1), y,
              cz - 0.04 + _houle(x, y, u) + z * math.sin(PI * ((u * 3 + ph) % 1)))), n)


# ================================================================ 5. salamandre

def _salamandre_geo(u):
    bat = math.sin(TAU * u * 2) * bosse(0.35, 0.5, 0.75, 0.92, u)
    tete = bosse(0.15, 0.35, 0.8, 0.95, u)
    souffle = 1 + 0.035 * math.sin(TAU * u * 2)
    # museau -> bout de la queue
    ctrl = [(0.175, -0.085, 0.105 + 0.022 * tete), (0.150, -0.068, 0.108 + 0.022 * tete), (0.112, -0.040, 0.095 + 0.010 * tete),
            (0.078, -0.012, 0.072), (0.030, 0.010, 0.066), (-0.025, 0.020, 0.068), (-0.078, 0.016, 0.052),
            (-0.130, -0.005, 0.040), (-0.170, 0.010, 0.046), (-0.198, 0.032, 0.085 + 0.012 * bat),
            (-0.180 + 0.018 * bat, 0.034, 0.135 + 0.014 * bat), (-0.140 + 0.030 * bat, 0.022, 0.160),
            (-0.118 + 0.034 * bat, 0.010, 0.137 - 0.008 * bat)]
    ray = [(0, 0.016), (0.04, 0.038), (0.10, 0.047), (0.18, 0.027), (0.25, 0.040), (0.34, 0.046), (0.44, 0.040),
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
        large = 1.0 + 0.25 * bosse(0.0, 0.06, 0.12, 0.17, s)
        for j in range(cotes):
            q = TAU * j / cotes
            z = math.sin(q)
            v.append(c + cote * (r * large * math.cos(q) * souffle) + haut * (r * (0.82 if z > 0 else 0.6) * z * souffle))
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
        coude = c + n_ * 0.072 + V3((0, 0, 0.002)) - t * (0.012 if avant else -0.016)
        pied = c + n_ * 0.083 + t * (0.018 if avant else -0.004)
        pied.z = 0.033
        O._tube_data(v, f, O._catmull([ep, coude, pied], 12), [0.019, 0.012, 0.008], 10)
        dv = (V3((n_.x, n_.y, 0)) + t * (-0.7)).normalized()
        for k in (-0.8, -0.25, 0.3, 0.85):
            d = Matrix.Rotation(k, 3, 'Z') @ dv
            bout = pied + d * 0.027
            bout.z = 0.030
            O._tube_data(v, f, [pied, pied + d * 0.015 + V3((0, 0, 0.003)), bout], [0.0065, 0.0042, 0.0032], 6)
    return v, f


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
        return V3((0.200 * r * d * math.cos(q) - 0.008, 0.112 * r * d * math.sin(q),
                   0.028 - (0.028 * math.cos(t) if b > 0.5 else 0.058 * math.cos(t)) - 0.030 * (b < 0.5) * 0 + (0.008 * noise.noise(p_ * 4) if b > 0.5 else 0)))
    v, f = grille(72, 26, roc, True)
    O._maille('roc', v, f, pierre, R, angle=35)
    oeil = lumiere('oeil_sal', (1.0, 0.36, 0.01), 1.4)
    noir = mat('noir', (0.005, 0.005, 0.005), 0.05)
    yeux = []
    for ex, ey in ((0.144, -0.099), (0.178, -0.043)):
        E = O._racine('oeil')
        E.parent = R
        E.location = (ex - 0.004, ey + 0.004, 0.132)
        boule((0, 0, 0), 0.0125, E, oeil, 20)
        boule((0.0062, -0.0095, 0.0), 0.0042, E, noir, 12, (0.55, 0.7, 2.0))
        boule((0.0072, -0.0140, 0.005), 0.0017, E, lumiere('eclat', (1, 1, 1), 6), 8)
        yeux.append(E)
    R['y'] = [e.name for e in yeux]
    for x, y, z, e in ((0.02, 0.0, 0.17, 0.5), (-0.02, -0.10, 0.06, 0.25), (-0.16, 0.08, 0.12, 0.3)):
        point(R, (x, y, z), e, (1.0, 0.30, 0.03), 0.06)
    return R


def salamandre_action(R, n):
    objets = {o.name.split('.')[0]: o for o in R.children_recursive}
    cle_forme(objets['corps'], lambda u: _salamandre_geo(u)[0], n)
    m = bpy.data.materials['fonte_braise']
    chaud = lambda u: bosse(0.1, 0.55, 0.65, 0.98, u)
    cle_val(m, 'phase', lambda u: -TAU * u * 2, n)
    cle_val(m, 'force', lambda u: 2.0 + 7.5 * chaud(u), n)
    tete = lambda u: 0.022 * bosse(0.15, 0.35, 0.8, 0.95, u)
    for nom in R['y']:
        E = R.children[nom] if hasattr(R.children, 'keys') else bpy.data.objects[nom]
        p = E.location.copy()
        cle(E, 'location', lambda u, p=p: p + V3((0, 0, tete(u))), n)
        cle(E, 'scale', lambda u: V3((1, 1, 0.08 if 0.66 <= u < 0.70 else 1)), n)
    g = random.Random(3)
    br = lumiere('etincelle', (1.0, 0.36, 0.03), 14)
    for i in range(45):
        ph = g.random()
        x, y = g.uniform(-0.19, 0.16), g.uniform(-0.06, 0.08)
        o = hors(boule((0, 0, 0), g.uniform(0.0007, 0.0016), R, br, 6))
        cle(o, 'location', lambda u, x=x, y=y, ph=ph: V3((x + 0.025 * math.sin(TAU * (u + ph) * 2), y,
                                                          0.06 + 0.24 * ((u + ph) % 1))), n)
        cle_cache(o, lambda u, ph=ph: ((u + ph) % 1) < 0.25 + 0.6 * chaud(u), n)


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
