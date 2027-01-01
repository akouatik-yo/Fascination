"""Reprises (b) : la cape, le poisson dans l'ampoule, la plante en spirale, le poisson d'encre."""
import math
import os
import random

import bpy
from mathutils import Vector, Euler, noise

import objets as O
import objets_matieres as M
import merveilles_jouets as J
import merveilles_vivant2 as V2
import merveilles_voyages as Vy
from reprises_a import _nv, _maths, effacer, lisse, bosse, V3, PI, TAU, _longueur
from merveilles_vivant import cle, cle_val, cle_forme, cle_cache

ICI = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(ICI, '..', 'merveilles', '_images')


def pbr(nom, coul, rugo=0.4, metal=0.0, emis=0.0, emis_col=None, **k):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*coul, 1)
    b.inputs['Roughness'].default_value = rugo
    b.inputs['Metallic'].default_value = metal
    if emis:
        b.inputs['Emission Color'].default_value = (*(emis_col or coul), 1)
        b.inputs['Emission Strength'].default_value = emis
    for c, v in k.items():
        b.inputs[c.replace('_', ' ')].default_value = v
    return m


def lum(nom, coul, force):
    return pbr(nom, (0, 0, 0), 0.5, 0.0, force, coul, Specular_IOR_Level=0.0)


def maille(nom, v, f, mat, parent, col=None, alpha=None, lisser=True, uvs=None):
    me = bpy.data.meshes.new(nom)
    me.from_pydata([tuple(p) for p in v], [], f)
    if lisser:
        me.shade_smooth()
    if col is not None:
        a = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', [x for c in col for x in (c[0], c[1], c[2], 1.0)])
    if alpha is not None:
        a = me.attributes.new('alpha', 'FLOAT', 'POINT')
        a.data.foreach_set('value', list(alpha))
    if uvs is not None:
        l = me.uv_layers.new()
        for poly in me.polygons:
            for li in poly.loop_indices:
                l.data[li].uv = uvs[me.loops[li].vertex_index]
    me.materials.append(mat)
    o = O._lier(bpy.data.objects.new(nom, me))
    o.parent = parent
    return o


def grille(nu, nv, f, boucle=False):
    """Sommets f(u, v) et faces."""
    nnu = nu if boucle else nu + 1
    v = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nnu)]
    fc = []
    for j in range(nv):
        for i in range(nu):
            a, b = j * nnu + i, j * nnu + (i + 1) % nnu
            fc.append((a, b, b + nnu, a + nnu))
    return v, fc


def vide(parent, pos=(0, 0, 0), nom='pivot'):
    e = O._racine(nom)
    e.parent = parent
    e.location = pos
    return e


def voile_fin(nom, force=1.0, face=0.30, bord=0.9):
    """Voile translucide : couleur par sommet 'col', opacité par sommet 'alpha', plus dense en rasance."""
    m, nt, out = _nv('voile_' + nom)
    N, L = nt.nodes.new, nt.links.new
    col = N('ShaderNodeAttribute')
    col.attribute_name = 'col'
    al = N('ShaderNodeAttribute')
    al.attribute_name = 'alpha'
    lw = N('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.5
    g = _maths(nt, 'POWER', lw.outputs['Facing'], 2.0)
    em = N('ShaderNodeEmission')
    L(col.outputs['Color'], em.inputs['Color'])
    L(_maths(nt, 'MULTIPLY', _maths(nt, 'ADD', 0.75, g), force), em.inputs['Strength'])
    tr = N('ShaderNodeBsdfTransparent')
    mix = N('ShaderNodeMixShader')
    L(_maths(nt, 'MINIMUM', _maths(nt, 'MULTIPLY', al.outputs['Fac'], _maths(nt, 'ADD', face, _maths(nt, 'MULTIPLY', g, bord))), 1.0),
      mix.inputs[0])
    L(tr.outputs[0], mix.inputs[1])
    L(em.outputs[0], mix.inputs[2])
    L(mix.outputs[0], out.inputs['Surface'])
    return m


# ================================================================ 5. la cape

def _cape_pt(u, v, t, dr=0.0):
    """u : tour (0 et 1 = devant), v : 0 au col, 1 à l'ourlet."""
    a = -PI / 2 + u * TAU
    r = Vy_cles(v, ((0, 0.072), (0.055, 0.17), (0.12, 0.225), (0.30, 0.232), (0.60, 0.262), (0.85, 0.305), (1.0, 0.345)))
    # plis profonds, qui tombent droit
    p = math.sin(a * 9 + 1.9 * math.sin(a * 2 + 0.7) + 0.6 * v)
    p2 = math.sin(a * 17 + 2.0)
    amp = 0.052 * lisse(0.08, 0.75, v)
    devant = math.exp(-((a + PI / 2) / 0.42) ** 2) if a < PI / 2 else math.exp(-((a - 3 * PI / 2) / 0.42) ** 2)
    pli = (math.copysign(abs(p) ** 0.55, p) * amp + p2 * amp * 0.18) * (1 - 0.75 * devant)
    # un côté repose sur l'autre, devant : le bord droit couvre le gauche
    recouvre = 0.014 * devant * (1 if u < 0.5 else -0.3)
    souffle = bosse(0.46, 0.94, t)
    vent = max(0.0, math.cos(a + 0.15)) ** 2
    gonfle = 0.34 * souffle * vent * v ** 2.0 + 0.014 * v ** 1.5 * math.sin(a * 3 - TAU * 2 * t + v * 6) * (1 - devant)
    respire = 0.007 * math.sin(TAU * 2 * t) * math.exp(-((v - 0.2) / 0.12) ** 2)
    r += pli + recouvre + gonfle + respire + dr
    z = 1.30 - 1.255 * v + 0.19 * souffle * vent * v ** 3 + 0.018 * pli / 0.05 * lisse(0.9, 1.0, v) + 0.020 * devant * lisse(0.85, 1.0, v)
    haut = max(0.0, 1 - v / 0.12)
    z -= 0.035 * haut * abs(math.sin(a)) * (1 - haut)
    return V3((r * math.cos(a), r * math.sin(a) * (0.66 + 0.16 * v), z))


def Vy_cles(v, pts):
    if v <= pts[0][0]:
        return pts[0][1]
    for (a, x), (b, y) in zip(pts, pts[1:]):
        if v <= b:
            return x + (y - x) * lisse(a, b, v)
    return pts[-1][1]


def _capuche_pt(s, q, dr=0.0):
    """s : 0 au bord (autour du visage) -> 1 au fond de la capuche ; q : 0 bas gauche -> 1 bas droit, par le sommet."""
    w = -PI * 0.36 + q * (TAU * 0.5 + PI * 0.72)          # angle autour du visage
    cw, sw = math.cos(w), math.sin(w)
    haut = max(0.0, sw) ** 6                              # la pointe, au sommet
    # profil en cloche : le tissu s'évase derrière le bord puis se referme en pointe
    ample = Vy_cles(s, ((0, 1.0), (0.12, 1.28), (0.35, 1.48), (0.65, 1.22), (0.85, 0.70), (1.0, 0.02)))
    y = Vy_cles(s, ((0, -0.108), (0.12, -0.085), (0.35, -0.025), (0.65, 0.060), (1.0, 0.175))) - 0.022 * haut * (1 - s)
    zc = Vy_cles(s, ((0, 1.425), (0.65, 1.455), (1.0, 1.520)))
    p = V3((-0.108 * cw * ample, y, zc + (0.158 * sw + 0.046 * haut) * ample))
    if p.z < 1.27:
        p.z = 1.27 + (p.z - 1.27) * 0.25
    n = (p - V3((0, y, zc))).normalized()
    return p + n * (dr + 0.009 * math.sin(s * 11 + q * 13) * math.sin(PI * s))


def _velours(nom, coul, emis, sheen):
    m = pbr(nom, coul, 0.82, 0.0, 0.16, emis, Sheen_Weight=0.85, Sheen_Tint=(*sheen, 1), Sheen_Roughness=0.4,
            Specular_IOR_Level=0.15)
    nt = m.node_tree
    br = nt.nodes.new('ShaderNodeTexNoise')
    br.inputs['Scale'].default_value = 300
    nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Object'], br.inputs['Vector'])
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 0.35, 0.003
    nt.links.new(br.outputs['Fac'], bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])
    return m


def _etoile_or(parent, mat, centre, normale, r, nom='et'):
    n = V3(normale).normalized()
    a = n.cross(V3((0, 0, 1)))
    if a.length < 1e-3:
        a = V3((1, 0, 0))
    a.normalize()
    b = a.cross(n).normalized()
    v = [V3(n * r * 0.34), V3((0, 0, 0))]
    for i in range(10):
        q = PI / 2 + TAU * i / 10
        rr = r if i % 2 == 0 else r * 0.45
        v.append(a * (rr * math.cos(q)) + b * (rr * math.sin(q)))
    f = []
    for i in range(10):
        x, y = 2 + i, 2 + (i + 1) % 10
        f += [(0, x, y), (1, y, x)]
    o = maille(nom, v, f, mat, parent, lisser=False)
    o.location = centre
    return o


def cape():
    R = O._racine('cape')
    g = random.Random(4)
    bois, or_ = M.bois('acajou', 'z'), M.metal('laiton')
    or_br = pbr('or_brode', (1.0, 0.56, 0.12), 0.26, 1.0, 0.16, (1.0, 0.45, 0.05))
    velours = _velours('velours_nuit', (0.008, 0.016, 0.115), (0.003, 0.010, 0.085), (0.16, 0.28, 1.0))
    sombre = _velours('velours_dedans', (0.05, 0.002, 0.016), (0.015, 0.0, 0.006), (0.8, 0.1, 0.2))
    # le pied de bois tourné
    O._tour(R, bois, [(0.03, 0.02), (0.022, 0.10), (0.034, 0.18), (0.020, 0.3), (0.026, 1.28)], 20)
    for i in range(3):
        a = TAU * i / 3 - PI / 2
        d = V3((math.cos(a), math.sin(a), 0))
        O._tube(R, bois, [V3((0, 0, 0.115)), d * 0.10 + V3((0, 0, 0.065)), d * 0.20 + V3((0, 0, 0.012)), d * 0.27 + V3((0, 0, 0.028))],
                [0.030, 0.022, 0.019, 0.013], 24, 10)
    NU, NV = 180, 66

    def nappe_cape(t, dr=0.0):
        return grille(NU, NV, lambda u, v: _cape_pt(0.001 + u * 0.998, v * 0.965 + 0.0, t, dr))
    v, f = nappe_cape(0.0)
    ext = maille('cape', v, f, velours, R)
    vi, fi = nappe_cape(0.0, -0.008)
    intr = maille('doublure', vi, fi, sombre, R)
    pieces = []

    def ruban(mat, pts_f, n_, e, nom):
        o = O._tube(R, mat, [pts_f(i / (n_ - 1), 0.0) for i in range(n_)], e, n_, 8, nom)
        pieces.append((o, pts_f, n_, e))
    ruban(or_br, lambda k, t: _cape_pt(0.004, k * 0.965, t, 0.008), 60, 0.0085, 'galon_d')
    ruban(or_br, lambda k, t: _cape_pt(0.996, k * 0.965, t, 0.006), 60, 0.0070, 'galon_g')
    ruban(or_br, lambda k, t: _cape_pt(0.001 + 0.998 * k, 0.962, t, 0.006), 200, 0.0095, 'ourlet')
    ruban(or_br, lambda k, t: _cape_pt(0.001 + 0.998 * k, 0.885, t, 0.007), 200, 0.0028, 'filet')
    # rinceaux brodés le long du devant et au-dessus de l'ourlet
    for s in (0, 1):
        u0 = 0.045 if s == 0 else 0.955
        sg = 1 if s == 0 else -1
        ruban(or_br, lambda k, t, u0=u0, sg=sg: _cape_pt(u0 + sg * 0.020 * math.sin(k * 26), 0.16 + 0.70 * k, t, 0.009), 90, 0.0035, 'rinceau')
        for i in range(9):
            vk = 0.20 + i * 0.077
            sens = sg if i % 2 == 0 else -sg
            ruban(or_br, lambda k, t, u0=u0, vk=vk, sens=sens: _cape_pt(
                u0 + sens * (0.010 + 0.034 * math.sin(k * 3.6) * k ** 0.3), vk + 0.038 * (1 - math.cos(k * 3.6)) * 0.5, t, 0.010), 16, 0.0026, 'crosse')
    for i in range(20):
        u0 = 0.09 + 0.82 * i / 19
        ruban(or_br, lambda k, t, u0=u0: _cape_pt(u0 + 0.018 * math.sin(k * 4.6) * (1 - k * 0.5), 0.955 - 0.060 * k, t, 0.010), 14, 0.0030, 'feston')
    # la capuche
    vh, fh = grille(22, 60, lambda s, q: _capuche_pt(s, q))
    maille('capuche', vh, fh, velours, R)
    vh, fh = grille(22, 60, lambda s, q: _capuche_pt(s, q, -0.010))
    maille('capuche_d', vh, fh, sombre, R)
    O._tube(R, or_br, [_capuche_pt(0.005, i / 60, 0.004) for i in range(61)], 0.0095, 120, 10)
    O._tube(R, or_br, [_capuche_pt(0.16, i / 60, 0.005) for i in range(61)], 0.0028, 120, 6)
    # le fond noir de la capuche et deux yeux d'étoile
    noir = pbr('nuit_capuche', (0.0005, 0.0005, 0.002), 1.0, Specular_IOR_Level=0.0)
    O._sphere(R, noir, 0.10, (0, -0.030, 1.430), 32, 24, (1.02, 0.55, 1.35))
    yeux = []
    or_vif = lum('oeil_cape', (1.0, 0.62, 0.10), 5.0)
    for s in (-1, 1):
        Y = vide(R, (s * 0.038, -0.092, 1.440), 'oeil_c%d' % (s + 1))
        O._sphere(Y, or_vif, 0.015, (0, 0, 0), 20, 14, (1.0, 0.4, 0.72))
        O._sphere(Y, lum('glint_c', (1, 1, 0.9), 8), 0.0035, (-0.004, -0.007, 0.004), 8, 6)
        yeux.append(Y)
    # col, agrafe
    O._tube(R, or_br, [_cape_pt(i / 80, 0.018, 0, 0.012) for i in range(81)], 0.012, 140, 10, 'col')
    ag = V3((0, -0.175, 1.235))
    O._anneau(R, or_, 0.038, 0.013, 0.012, ag, (PI / 2, 0, 0), 32)
    for i in range(10):
        a = TAU * i / 10
        O._sphere(R, or_br, 0.009, ag + V3((0.046 * math.cos(a), -0.006, 0.046 * math.sin(a))), 10, 8)
    O._sphere(R, pbr('saphir', (0.005, 0.04, 0.35), 0.03, 0.4, 0.55, (0.03, 0.16, 1.0), Coat_Weight=1.0), 0.028, ag + V3((0, -0.012, 0)), 24, 16, (0.9, 0.6, 1.15))
    # les étoiles brodées : elles s'allument du bas vers le haut
    places = [(0.035, 0.72, 0.040), (0.965, 0.60, 0.036), (0.075, 0.45, 0.028), (0.93, 0.80, 0.044), (0.13, 0.82, 0.034), (0.87, 0.42, 0.026),
              (0.11, 0.62, 0.024), (0.89, 0.69, 0.022), (0.045, 0.31, 0.022), (0.955, 0.27, 0.020), (0.17, 0.52, 0.030), (0.83, 0.57, 0.032),
              (0.20, 0.72, 0.022), (0.80, 0.80, 0.026), (0.14, 0.31, 0.020), (0.86, 0.22, 0.018), (0.05, 0.86, 0.022), (0.24, 0.40, 0.020),
              (0.76, 0.36, 0.022), (0.22, 0.86, 0.026), (0.79, 0.65, 0.018)]
    etoiles = []
    for i, (u, vv, r) in enumerate(places):
        m = pbr('et_cape%d' % i, (1.0, 0.62, 0.14), 0.22, 0.9, 0.2, (1.0, 0.55, 0.05))
        p = _cape_pt(u, vv, 0, 0.012)
        n = (p - V3((0, 0, p.z))).normalized()
        o = _etoile_or(R, m, p, n, r, 'etoile%d' % i)
        etoiles.append((o, m, u, vv))
    for i, (s_, q) in enumerate(((0.30, 0.50), (0.35, 0.22), (0.45, 0.76), (0.55, 0.40), (0.24, 0.70), (0.25, 0.33))):
        p = _capuche_pt(s_, q, 0.006)
        m = pbr('et_cap%d' % i, (1.0, 0.62, 0.14), 0.22, 0.9, 0.2, (1.0, 0.55, 0.05))
        _etoile_or(R, m, p, p - V3((0, 0.02, 1.42)), 0.016 if i else 0.024, 'etc%d' % i)
        etoiles.append((None, m, 0.5, 0.05 * i))
    poudre = J.grains(R, lum('poudre_c', (1.0, 0.62, 0.15), 6), 60, 0.0052, lambda g_, k: (0, 0, 0), g)
    Vy._D[R.name] = dict(ext=ext, intr=intr, pieces=pieces, etoiles=etoiles, yeux=yeux, poudre=poudre, f=nappe_cape)
    return R


def cape_action(R, n):
    d = Vy._D[R.name]
    cle_forme(d['ext'], lambda t: d['f'](t)[0], n)
    cle_forme(d['intr'], lambda t: d['f'](t, -0.008)[0], n)
    for o, pts_f, n_, e in d['pieces']:
        def geo(t, pts_f=pts_f, n_=n_, e=e):
            v, f = [], []
            O._tube_data(v, f, O._catmull([pts_f(i / (n_ - 1), t) for i in range(n_)], n_), e, 8)
            return v
        cle_forme(o, geo, n)
    for o, m, u, vv in d['etoiles']:
        retard = (1 - vv) * 0.30
        allume = lambda t, retard=retard: lisse(0.03 + retard, 0.10 + retard, t) - lisse(0.80 + retard * 0.4, 0.92 + retard * 0.2, t)
        s = m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
        J.anime_val(s, lambda t, a=allume: 0.0 + 4.0 * a(t), n)
        if o:
            J.anime(o, 'location', lambda t, u=u, vv=vv: _cape_pt(u, vv, t, 0.012), n)
            J.anime(o, 'scale', lambda t, a=allume: (0.75 + 0.95 * a(t),) * 3, n)
    ouvert = lambda t: (lisse(0.30, 0.40, t) - lisse(0.80, 0.88, t)) * (1 - bosse(0.62, 0.68, t))
    for i, Y in enumerate(d['yeux']):
        J.anime(Y, 'scale', lambda t, i=i: (1.0, 1.0, max(0.02, ouvert(t) * (1 - (i == 1) * bosse(0.70, 0.78, t)))), n)
        s = -1 if i == 0 else 1
        J.anime(Y, 'location', lambda t, s=s: (s * 0.038 + 0.016 * math.sin(TAU * t * 1.5), -0.092, 1.440), n)
    for i, o in enumerate(d['poudre']):
        ph = i / len(d['poudre'])

        def pos(t, ph=ph, i=i):
            w = (ph + t * 2) % 1
            a = i * 2.39996 + TAU * t
            r = 0.30 + 0.10 * math.sin(PI * w)
            return (r * math.cos(a), r * math.sin(a) * 0.7, 0.10 + 1.25 * w)
        J.anime(o, 'location', pos, n)
        J.anime(o, 'scale', lambda t, ph=ph: (max(0.001, bosse(0.20, 0.95, t) * math.sin(PI * ((ph + t * 2) % 1))),) * 3, n)


# ================================================================ 6. le poisson rouge de l'ampoule

AC, AR = V2._AC, V2._AR


def _poisson(parent):
    P = vide(parent, nom='rouge2')
    ecailles = pbr('ecailles2', (1, 1, 1), 0.20, 0.45, 0.22, (1, 0.3, 0.02), Coat_Weight=1.0)
    nt = ecailles.node_tree
    b = nt.nodes['Principled BSDF']
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'col'
    vo = nt.nodes.new('ShaderNodeTexVoronoi')
    vo.inputs['Scale'].default_value = 210
    nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Object'], vo.inputs['Vector'])
    rp = nt.nodes.new('ShaderNodeMapRange')
    rp.inputs['From Max'].default_value = 0.8
    rp.inputs['To Min'].default_value, rp.inputs['To Max'].default_value = 1.35, 0.55
    nt.links.new(vo.outputs['Distance'], rp.inputs['Value'])
    mul = nt.nodes.new('ShaderNodeVectorMath')
    mul.operation = 'SCALE'
    nt.links.new(at.outputs['Color'], mul.inputs[0])
    nt.links.new(rp.outputs['Result'], mul.inputs['Scale'])
    nt.links.new(mul.outputs[0], b.inputs['Base Color'])
    nt.links.new(mul.outputs[0], b.inputs['Emission Color'])
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 0.7, 0.002
    bp.invert = True
    nt.links.new(vo.outputs['Distance'], bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    # corps rond, museau vers +X
    profil = ((0.047, 0.002, 0.004), (0.043, 0.010, -0.001), (0.033, 0.019, -0.001), (0.018, 0.028, -0.002), (0.000, 0.031, -0.004),
              (-0.016, 0.026, -0.002), (-0.030, 0.015, 0.001), (-0.042, 0.008, 0.003), (-0.052, 0.0065, 0.004))
    pts = O._catmull([V3((x, h, c)) for x, h, c in profil], 40)
    v, col, fc = [], [], []
    m_ = 32
    for i, p in enumerate(pts):
        x, h, c = p
        h = max(0.0015, h)
        for j in range(m_):
            q = TAU * j / m_
            v.append(V3((x, h * 0.72 * math.cos(q), c + h * math.sin(q))))
            ventre = lisse(0.1, -0.9, math.sin(q))
            base = V3((0.95, 0.10, 0.002)).lerp(V3((1.0, 0.52, 0.03)), lisse(-0.2, 0.5, -math.sin(q)))
            base = base.lerp(V3((1.0, 0.86, 0.55)), ventre * 0.8)
            base = base.lerp(V3((1.0, 0.35, 0.01)), lisse(0.022, 0.045, x))
            col.append(base)
    for i in range(len(pts) - 1):
        for j in range(m_):
            fc.append((i * m_ + j, i * m_ + (j + 1) % m_, (i + 1) * m_ + (j + 1) % m_, (i + 1) * m_ + j))
    maille('corps_p', v, fc, ecailles, P, col=col)
    for s in (-1, 1):
        O._sphere(P, pbr('iris_p', (1.0, 0.55, 0.03), 0.15, 0.6, 0.35), 0.0095, (0.029, s * 0.0150, 0.006), 24, 16, (1, 0.6, 1))
        O._sphere(P, pbr('pup_p', (0.002, 0.002, 0.004), 0.03), 0.0062, (0.030, s * 0.0196, 0.006), 20, 14, (1, 0.5, 1))
        O._sphere(P, lum('gl_p', (1, 1, 1), 4), 0.0017, (0.0325, s * 0.0232, 0.0085), 8, 6)
        O._tube(P, pbr('opercule', (0.75, 0.10, 0.005), 0.25, 0.5), [(0.016, s * 0.0205, 0.016), (0.010, s * 0.0226, 0.000), (0.016, s * 0.0200, -0.017)],
                [0.0004, 0.0012, 0.0004], 16, 6)
    O._anneau(P, pbr('levre_p', (1.0, 0.30, 0.10), 0.3, 0.0, 0.2), 0.0042, 0.0022, 0.0022, (0.0475, 0, 0.002), (0, PI / 2, 0), 20)
    return P


def _nageoire(t, racine0, racine1, a0, a1, long_, plis, amp, y0, ph, nu=22, nv=34, tombe=0.0):
    """Voile (plan XZ) entre deux points d'attache, rayons d'angle a0..a1 ; ondule vers le bord."""
    v, col, al = [], [], []
    b0, b1 = V3(racine0), V3(racine1)
    for j in range(nv + 1):
        w = j / nv
        a = a0 + (a1 - a0) * w
        lg = long_(w)
        for i in range(nu + 1):
            u = i / nu
            q = b0.lerp(b1, w) + V3((math.cos(a), 0, math.sin(a))) * lg * u
            q.y = y0 * (0.2 + u) + amp * u ** 1.3 * math.sin(plis * w * PI + u * 5.5 - TAU * 3 * t + ph) + 0.25 * amp * u * math.sin(19 * w + TAU * 2 * t)
            q.x += 0.25 * amp * u * u * math.sin(u * 6 - TAU * 3 * t + w * 5 + ph)
            q.z += 0.5 * amp * u * u * math.sin(u * 5 - TAU * 3 * t + w * 7 + ph) - tombe * u * u
            v.append(q)
            rayon = max(0.0, math.sin(w * nv * PI / 2.6)) ** 8
            c = V3((1.0, 0.16, 0.003)).lerp(V3((1.0, 0.50, 0.10)), lisse(0.1, 0.6, u)).lerp(V3((1.0, 0.86, 0.72)), lisse(0.55, 1.0, u))
            col.append(c.lerp(V3((1.0, 0.92, 0.7)), 0.5 * rayon * u))
            al.append((0.95 - 0.55 * u) + 0.6 * rayon * (1 - 0.3 * u))
    f = []
    for j in range(nv):
        for i in range(nu):
            k = j * (nu + 1) + i
            f.append((k, k + 1, k + nu + 2, k + nu + 1))
    return v, f, col, al


_NAGEOIRES = (
    ('queue_h', dict(racine0=(-0.048, 0, 0.012), racine1=(-0.050, 0, 0.004), a0=2.05, a1=3.05, long_=lambda w: 0.076 + 0.012 * math.sin(w * 9), plis=3, amp=0.018, y0=-0.006, ph=0.0, tombe=-0.004)),
    ('queue_b', dict(racine0=(-0.050, 0, 0.004), racine1=(-0.046, 0, -0.006), a0=3.15, a1=4.25, long_=lambda w: 0.086 - 0.020 * w + 0.010 * math.sin(w * 11), plis=3, amp=0.018, y0=0.006, ph=1.7, tombe=0.022)),
    ('dorsale', dict(racine0=(0.012, 0, 0.026), racine1=(-0.026, 0, 0.018), a0=1.75, a1=2.70, long_=lambda w: 0.030 + 0.016 * math.sin(PI * w * 0.8), plis=2, amp=0.006, y0=0.0, ph=0.6, nu=12, nv=22)),
    ('ventrale', dict(racine0=(0.000, 0, -0.030), racine1=(-0.028, 0, -0.016), a0=4.35, a1=3.85, long_=lambda w: 0.036 + 0.012 * w, plis=2, amp=0.007, y0=0.0, ph=2.6, nu=10, nv=16)),
    ('pec_d', dict(racine0=(0.012, -0.022, -0.008), racine1=(0.008, -0.021, -0.020), a0=3.6, a1=4.45, long_=lambda w: 0.027, plis=1, amp=0.006, y0=-0.012, ph=3.3, nu=10, nv=12)),
    ('pec_g', dict(racine0=(0.012, 0.022, -0.008), racine1=(0.008, 0.021, -0.020), a0=3.6, a1=4.45, long_=lambda w: 0.027, plis=1, amp=0.006, y0=0.012, ph=5.0, nu=10, nv=12)),
)

_COIL = V3((0.0, 0.004, AC + 0.050))


def _algue(t, x0, y0, h, larg, ph):
    z0 = AC - 0.078

    def f(a, b):
        s = 2 * b - 1
        w = larg * math.sin(PI * min(0.97, a * 0.9 + 0.06)) ** 0.8
        tw = a * 2.6 + ph
        x = x0 * (1 + 0.35 * a) + 0.016 * a * math.sin(a * 5 + ph) + 0.007 * a * math.sin(TAU * 2 * t + a * 4 + ph)
        y = y0 + 0.006 * a * math.cos(a * 4 + ph)
        return V3((x + s * w * math.cos(tw), y + s * w * math.sin(tw) * 0.7 + 0.003 * s * s, z0 + h * a + 0.002 * math.sin(a * 40 + s * 2)))
    return grille(8, 26, lambda b, a: f(a, b))


def poisson_ampoule():
    R = V2.poisson_ampoule()
    effacer([o for o in R.children if o.name.startswith(('rouge', 'algue', 'embrasement', 'ba', 'etin'))])
    g = random.Random(12)
    algues = []
    m = voile_fin('algue', 0.75, 0.75, 0.5)
    for k, (x0, y0, h, larg, ph) in enumerate(((-0.048, 0.030, 0.150, 0.0115, 0.0), (-0.022, 0.044, 0.118, 0.009, 2.0), (0.046, 0.036, 0.138, 0.0105, 4.0),
                                                (0.028, 0.050, 0.086, 0.008, 1.0), (-0.062, 0.004, 0.078, 0.007, 3.0))):
        v, f = _algue(0.0, x0, y0, h, larg, ph)
        col = [V3((0.012, 0.085, 0.012)).lerp(V3((0.30, 0.55, 0.03)), (i // 9) / 26 + 0.25 * (i % 9 == 4)) for i in range(len(v))]
        algues.append((maille('algue%d' % k, v, f, m, R, col=col, alpha=[1.0] * len(v)), (x0, y0, h, larg, ph)))
    # les galets
    for i in range(46):
        a, d = g.uniform(0, TAU), math.sqrt(g.random()) * 0.052
        c = g.choice(((0.42, 0.34, 0.24), (0.16, 0.13, 0.11), (0.55, 0.50, 0.40), (0.30, 0.16, 0.07), (0.08, 0.14, 0.16)))
        O._sphere(R, pbr('galet%d' % i, c, 0.35, 0.0, 0.05, Coat_Weight=0.5), g.uniform(0.008, 0.015),
                  (d * math.cos(a), d * math.sin(a), AC - 0.082 + 0.016 * (1 - d / 0.052) + g.uniform(-0.004, 0.004)), 14, 10, (1.15, 1, 0.62))
    # la monture intérieure : deux fils, une tige de verre et un filament en spirale
    fil = pbr('fil_cuivre', (0.75, 0.40, 0.12), 0.25, 1.0, 0.08)
    for s in (-1, 1):
        O._tube(R, fil, [(s * 0.010, 0.020, AC - 0.080), (s * 0.012, 0.042, AC - 0.02), (s * 0.024, 0.028, AC + 0.035), (s * 0.030, 0.004, AC + 0.050)],
                0.0013, 30, 6)
    fm = pbr('filament2', (0.8, 0.4, 0.05), 0.25, 0.8, 1.2, (1.0, 0.42, 0.02))
    pts = [_COIL + V3((-0.030 + 0.060 * i / 160, 0.0065 * math.cos(i / 160 * TAU * 11), 0.0065 * math.sin(i / 160 * TAU * 11) + 0.007 * math.sin(PI * i / 160)))
           for i in range(161)]
    O._tube(R, fm, pts, 0.0017, 320, 7)
    halo = J.volume('halo_fil', lambda nt, vec: ((1.0, 0.45, 0.03), J._maths(nt, 'MULTIPLY', J._maths(nt, 'POWER', J._maths(
        nt, 'MAXIMUM', J._maths(nt, 'SUBTRACT', 1.0, _longueur(nt, vec)), 0.0), 2.2), 1.0)))
    H = O._sphere(R, halo, 1.0, (0, 0, 0), 24, 16)
    H.location, H.scale, H.visible_shadow = _COIL, (0.075, 0.06, 0.05), False
    rayons = vide(R, _COIL, 'rayons')
    mr = lum('rayon_amp', (1.0, 0.60, 0.08), 3.0)
    for i in range(18):
        a = TAU * i / 18 + 0.1
        d = V3((math.cos(a), 0, math.sin(a)))
        r0, r1 = 0.118, 0.148 + 0.022 * (i % 2)
        if d.z < -0.55:
            continue
        O._tube(rayons, mr, [d * r0 - V3((0, 0, 0.050)), d * (r0 + r1) / 2 - V3((0, 0, 0.050)), d * r1 - V3((0, 0, 0.050))], [0.0003, 0.0034, 0.0003], 10, 6)
    P = _poisson(R)
    P.scale = (0.80,) * 3
    mv = voile_fin('poisson', 1.05, 0.55, 0.7)
    noms = []
    for nom, k in _NAGEOIRES:
        v, f, col, al = _nageoire(0.0, **k)
        noms.append((maille(nom, v, f, mv, P, col=col, alpha=al), k))
    bm_ = J.verre_lisible('bulle2', (0.97, 0.99, 1.0), (0.7, 0.9, 1.0), 2.4)
    bulles = [O._sphere(R, bm_, g.uniform(0.0025, 0.0062), (0, 0, 0), 14, 10) for i in range(18)]
    l = bpy.data.lights.new('lf', 'POINT')
    l.energy, l.color, l.shadow_soft_size = 0.3, (1.0, 0.6, 0.15), 0.012
    lo = O._lier(bpy.data.objects.new('lf', l))
    lo.parent, lo.location = R, _COIL + V3((0, -0.02, 0))
    lo.visible_camera = lo.visible_glossy = lo.visible_transmission = False
    Vy._D[R.name] = dict(P=P, nag=noms, algues=algues, fm=fm, halo=halo, rayons=rayons, lf=lo, bulles=bulles)
    return R


def _chemin(u):
    a = TAU * u - PI / 2
    rond = V3((0.016 + 0.026 * math.cos(a), -0.030 + 0.016 * math.sin(a), AC - 0.004 + 0.014 * math.sin(a * 2 + 0.6)))
    baiser = lisse(0.34, 0.50, u) - lisse(0.58, 0.72, u)
    return rond.lerp(V3((-0.036, -0.008, AC + 0.034)), baiser)


def poisson_ampoule_action(R, n):
    d = Vy._D[R.name]
    allume = lambda u: bosse(0.48, 0.90, u) ** 0.5 if 0.48 < u < 0.90 else 0.0
    cle(d['P'], 'location', _chemin, n)

    def cap(u):
        a = TAU * u
        tourne = V3((0.0, 0.0, 0.0))
        # de profil pour l'essentiel ; il se retourne en bout de course
        face = math.cos(a - PI / 2 + PI / 2)
        yaw = PI * lisse(0.18, 0.34, u) - PI * lisse(0.72, 0.92, u)
        baiser = lisse(0.34, 0.50, u) - lisse(0.58, 0.72, u)
        yaw = yaw * (1 - baiser)           # au baiser : le nez vers la droite, vers le filament
        monte = -0.35 * baiser
        return V3((0, monte + 0.08 * math.sin(TAU * 2 * u), yaw))
    cle(d['P'], 'rotation_euler', cap, n)
    for o, k in d['nag']:
        cle_forme(o, lambda u, k=k: _nageoire(u, **k)[0], n)
    for o, k in d['algues']:
        cle_forme(o, lambda u, k=k: _algue(u, *k)[0], n)
    J.anime_val(d['fm'].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'], lambda u: 1.0 + 9 * allume(u), n)
    J.anime_val(J.gain_de(d['halo']), lambda u: 0.6 + 16 * allume(u), n)
    J.anime(d['lf'].data, 'energy', lambda u: 0.10 + 1.4 * allume(u), n)
    J.anime(d['rayons'], 'scale', lambda u: (max(0.001, 0.7 + 0.3 * allume(u)) if allume(u) > 0.05 else 0.001,) * 3, n)
    g = random.Random(5)
    for i, o in enumerate(d['bulles']):
        x, y, ph = g.uniform(-0.065, 0.065), g.uniform(-0.05, 0.03), g.random()
        J.anime(o, 'location', lambda u, x=x, y=y, ph=ph: (x * (1 - 0.3 * ((u * 2 + ph) % 1)) + 0.005 * math.sin(TAU * (u * 5 + ph)), y,
                                                          AC - 0.060 + 0.132 * ((u * 2 + ph) % 1)), n)


# ================================================================ 7. la plante en spirale

def _feuille_mat():
    chemin = os.path.join(IMG, 'p-feuille.png')
    m = pbr('feuille_vel', (0.03, 0.10, 0.015), 0.55, 0.0, 0.07, Sheen_Weight=0.5, Sheen_Tint=(0.5, 1.0, 0.5, 1))
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    if os.path.exists(chemin):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(chemin, check_existing=True)
        t.extension = 'EXTEND'
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 0.8, 0.004
        nt.links.new(t.outputs['Color'], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
        gris = nt.nodes.new('ShaderNodeRGBToBW')
        nt.links.new(t.outputs['Color'], gris.inputs[0])
        al = nt.nodes.new('ShaderNodeMapRange')
        al.inputs['From Min'].default_value, al.inputs['From Max'].default_value = 0.003, 0.006
        nt.links.new(gris.outputs[0], al.inputs['Value'])
        nt.links.new(al.outputs['Result'], b.inputs['Alpha'])
    return m


def _feuille(L, W, cambre, ondule):
    """Nappe qui porte la feuille peinte entière (découpée par sa transparence), galbée en volume."""
    NA, NB = 46, 40
    v, uv = [], []
    for i in range(NA + 1):
        t = 0.06 + 0.94 * i / NA
        a = (t - 0.275) / 0.715
        for k in range(NB + 1):
            s = 2 * k / NB - 1
            x = s * W * 1.12
            y = a * L
            z = cambre * L * math.sin(PI * max(0, min(1, a)) * 0.85) * 0.55 - cambre * L * max(0, a - 0.55) ** 2 * 1.5
            z += 0.34 * W * s * s * math.sin(PI * min(1, max(0, a) * 0.8 + 0.15))
            z += ondule * W * abs(s) ** 2.5 * math.sin(a * 17 + s * 2)
            z -= cambre * L * 0.4 * max(0, -a)
            v.append(V3((x, y, z)))
            uv.append((k / NB, t))
    f = []
    for i in range(NA):
        for k in range(NB):
            q = i * (NB + 1) + k
            f.append((q, q + 1, q + NB + 2, q + NB + 1))
    return v, f, uv


# (azimut, hauteur de la boucle, portée, sens, taille de la spirale, retard)
_CROSSES = ((0.10, 0.330, 0.020, 1, 0.062, 0.00), (-1.15, 0.255, 0.095, -1, 0.046, 0.07), (1.25, 0.230, 0.105, 1, 0.043, 0.04),
            (2.6, 0.290, 0.070, -1, 0.040, 0.10), (-2.5, 0.215, 0.080, 1, 0.034, 0.05))


def _crosse_axe(par, ouv, t):
    az, h, portee, sens, r, _ = par
    d = V3((math.sin(az), -math.cos(az) * 0.55, 0))
    lat = V3((math.cos(az), math.sin(az), 0))
    if abs(d.x) < 0.5:
        lat = V3((1, 0, 0))
    else:
        lat = V3((1 if d.x > 0 else -1, 0, 0))
    base = d * 0.028 + V3((0, 0, 0.140))
    haut = base + d * portee + V3((0.004 * math.sin(TAU * t * 2 + az), 0, h - 0.140 + 0.022 * ouv))
    pts = O._catmull([base, base.lerp(haut, 0.35) + V3((0, 0, 0.040)) - d * 0.012, base.lerp(haut, 0.75) + V3((0, 0, 0.020)), haut], 22)
    # la crosse : spirale dans un plan vertical face à la caméra, qui se déroule avec `ouv`
    p = pts[-1].copy()
    tg = (pts[-1] - pts[-2]).normalized()
    ang = math.atan2(tg.z, tg.x if abs(tg.x) > 0.01 else 0.01 * sens)
    tours = 2.05 - 1.05 * ouv
    long_ = r * 5.2
    N_ = 54
    for i in range(1, N_ + 1):
        u = i / N_
        ang_i = ang + sens * tours * TAU * u ** 1.55
        pas = long_ / N_ * (1 - 0.35 * u)
        p = p + V3((math.cos(ang_i) * pas, 0, math.sin(ang_i) * pas))
        pts.append(p.copy())
    return pts


def _crosse_geo(i, ouv, t):
    pts = _crosse_axe(_CROSSES[i], ouv, t)
    v, f, col = [], [], []
    m_ = 12
    n = len(pts)
    ray = []
    for k, ((tg, a, b), p) in enumerate(zip(O._reperes(pts), pts)):
        u = k / (n - 1)
        r = 0.0088 * (1 - u) ** 0.6 + 0.0026
        ray.append((p, a, b, r))
        for j in range(m_):
            q = TAU * j / m_
            v.append(p + (a * math.cos(q) + b * math.sin(q)) * r)
            c = V3((0.055, 0.115, 0.008)).lerp(V3((0.28, 0.48, 0.03)), u)
            col.append(c.lerp(V3((0.22, 0.05, 0.03)), max(0, 0.5 - u * 2)))
    for k in range(n - 1):
        for j in range(m_):
            f.append((k * m_ + j, k * m_ + (j + 1) % m_, (k + 1) * m_ + (j + 1) % m_, (k + 1) * m_ + j))
    # poils roux et dorés, et petits lobes de fougère le long du dos
    g = random.Random(11 + i)
    for h in range(520):
        k = g.randrange(2, n - 1)
        p, a, b, r = ray[k]
        q = g.uniform(0, TAU)
        d = a * math.cos(q) + b * math.sin(q)
        tg = (pts[k + 1] - pts[k]).normalized() if k + 1 < n else d
        q0 = p + d * r * 0.85
        q1 = q0 + d * (0.0085 * g.uniform(0.6, 1.3)) + tg * 0.003
        e = tg * 0.00055
        base = len(v)
        v += [q0 - e, q0 + e, q1]
        col += [V3((0.40, 0.30, 0.05))] * 2 + [V3((1.0, 0.75, 0.30))]
        f.append((base, base + 1, base + 2))
    axe = O._reperes(pts)
    for k in range(10, n - 14, 4):
        tg, a, b = axe[k]
        p = pts[k]
        dehors = V3((-tg.z, 0, tg.x)) * (-_CROSSES[i][3])
        for s in (1.0,):
            c = p + dehors.normalized() * (0.0115 * (1 - k / n) + 0.006)
            rr = 0.0078 * (1 - k / n) + 0.0026
            base = len(v)
            ring = [c + tg * (rr * 0.75 * math.cos(TAU * j / 8)) + dehors.normalized() * (rr * math.sin(TAU * j / 8)) for j in range(8)]
            v += ring + [c + V3((0, -rr * 0.7, 0)), c + V3((0, rr * 0.7, 0))]
            col += [V3((0.20, 0.42, 0.02))] * 8 + [V3((0.36, 0.60, 0.05))] * 2
            for j in range(8):
                f.append((base + j, base + (j + 1) % 8, base + 8))
                f.append((base + (j + 1) % 8, base + j, base + 9))
    return v, f, col


def plante_spirale():
    R = V2.plante_spirale()
    effacer([o for o in R.children if o.name.startswith(('fe', 'crosse', 'bouton'))])
    fm = _feuille_mat()
    feuilles = []
    for i, (az, incl, L, W, cambre, h) in enumerate(((-0.62, 0.20, 0.155, 0.070, 0.62, 0.0), (0.80, 0.34, 0.140, 0.063, 0.70, 0.008),
                                                     (-1.75, 0.46, 0.130, 0.058, 0.60, 0.015), (1.90, 0.55, 0.135, 0.060, 0.55, 0.02),
                                                     (2.75, 0.85, 0.135, 0.060, 0.40, 0.03), (-2.80, 0.95, 0.125, 0.055, 0.40, 0.03),
                                                     (0.12, -0.10, 0.100, 0.046, 0.75, -0.004))):
        F = vide(R, (0.045 * math.sin(az), -0.045 * math.cos(az), 0.146 + h), 'feu%d' % i)
        F.rotation_euler = (incl, 0, az + PI)
        v, f, uv = _feuille(L, W, cambre, 0.10)
        maille('limbe%d' % i, v, f, fm, F, uvs=uv)
        O._tube(F, pbr('petiole%d' % i, (0.16, 0.05, 0.03), 0.4, 0.0, 0.08), [(0, -0.05, -0.022), (0, -0.008, -0.006), (0, 0.022, 0.012)], [0.0055, 0.004, 0.0025], 12, 8)
        feuilles.append((F, incl, az + PI))
    cm = J.grenu('crosse2', (1, 1, 1), 0.65, 0.0, 10)
    cm = pbr('crosse_vel', (1, 1, 1), 0.6, 0.0, 0.14, Sheen_Weight=0.6, Sheen_Tint=(0.8, 1.0, 0.4, 1))
    nt = cm.node_tree
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'col'
    for e in ('Base Color', 'Emission Color'):
        nt.links.new(at.outputs['Color'], nt.nodes['Principled BSDF'].inputs[e])
    crosses = []
    for i in range(len(_CROSSES)):
        v, f, col = _crosse_geo(i, 0.0, 0.0)
        crosses.append(maille('crosse2_%d' % i, v, f, cm, R, col=col))
    # le bouton de rose caché dans la grande spirale
    B = vide(R, (0, 0, 0), 'bouton2')
    rose = pbr('petale_r', (0.85, 0.07, 0.22), 0.42, 0.0, 0.22, (0.9, 0.06, 0.2), Sheen_Weight=0.6)
    clair = pbr('petale_c', (1.0, 0.40, 0.50), 0.42, 0.0, 0.30, (1.0, 0.28, 0.40), Sheen_Weight=0.6)
    petales = []
    for couche, (nb, lg, wd, mat, e0) in enumerate(((5, 0.052, 0.022, rose, 0.20), (5, 0.043, 0.018, clair, 0.10), (3, 0.034, 0.014, clair, 0.02))):
        for i in range(nb):
            P = vide(B, (0, 0, 0), 'pet%d_%d' % (couche, i))
            v, f = grille(10, 16, lambda s, a, lg=lg, wd=wd: V3((
                (2 * s - 1) * wd * math.sin(PI * min(0.93, a * 0.86 + 0.07)) ** 0.75,
                -0.020 * math.sin(PI * a * 0.9) + 0.012 * a * a - 0.005 * (2 * s - 1) ** 2 * -1 + 0.0,
                lg * a)))
            maille('lame', v, f, mat, P)
            petales.append((P, couche, TAU * i / nb + couche * 0.6, e0))
    sepale = pbr('sepale', (0.10, 0.26, 0.02), 0.5, 0.0, 0.12)
    for i in range(5):
        a = TAU * i / 5
        O._tube(B, sepale, [(0, 0, -0.008), (0.018 * math.cos(a), 0.018 * math.sin(a), 0.006), (0.022 * math.cos(a), 0.022 * math.sin(a), 0.032)],
                [0.006, 0.0045, 0.0003], 12, 7, aplati=0.35)
    coeur = vide(B, (0, 0, 0.018), 'coeur_r')
    for i in range(14):
        a = i * 2.4
        O._sphere(coeur, lum('pollen_r', (1.0, 0.58, 0.04), 4), 0.0036, (0.009 * math.cos(a), 0.009 * math.sin(a), 0.004 * (i % 3)), 8, 6)
    g = random.Random(3)
    pollen = J.grains(R, lum('spore_r', (1.0, 0.75, 0.25), 5), 30, 0.0030, lambda g_, k: (0, 0, 0), g)
    Vy._D[R.name] = dict(feuilles=feuilles, crosses=crosses, B=B, petales=petales, coeur=coeur, pollen=pollen)
    return R


def plante_spirale_action(R, n):
    d = Vy._D[R.name]
    ouv = lambda u, k: lisse(0.10 + k, 0.40 + k, u) - lisse(0.66 + k, 0.94, u)
    for i, o in enumerate(d['crosses']):
        k = _CROSSES[i][5]
        cle_forme(o, lambda u, i=i, k=k: _crosse_geo(i, ouv(u, k), u)[0], n)
    for i, (F, incl, az) in enumerate(d['feuilles']):
        cle(F, 'rotation_euler', lambda u, incl=incl, az=az, i=i: V3((incl - 0.24 * ouv(u, 0.015 * i) * (1 if i != 6 else 0.3) + 0.04 * math.sin(TAU * (u * 2 + i / 7)), 0, az)), n)
    par = _CROSSES[0]
    # le bouton monte au bout de la grande crosse qui se déroule, puis s'ouvre
    cle(d['B'], 'location', lambda u: V3((0.002 + 0.004 * math.sin(TAU * u), -0.030, 0.258 + 0.082 * ouv(u, 0.0))), n)
    cle(d['B'], 'scale', lambda u: V3((1, 1, 1)) * (0.35 + 1.05 * (lisse(0.22, 0.44, u) - lisse(0.74, 0.94, u))), n)
    epan = lambda u: lisse(0.40, 0.58, u) - lisse(0.70, 0.86, u)
    for P, couche, a, e0 in d['petales']:
        ouvre = (1.20, 0.85, 0.45)[couche]
        cle(P, 'rotation_euler', lambda u, a=a, e0=e0, ouvre=ouvre: Euler((e0 + ouvre * epan(u), 0, a), 'XYZ'), n)
    cle(d['coeur'], 'scale', lambda u: V3((1, 1, 1)) * (0.2 + 1.0 * epan(u)), n)
    for i, o in enumerate(d['pollen']):
        a = i * 2.39996
        age = lambda u, i=i: (u - 0.52 - (i % 5) * 0.012) / 0.26
        cle(o, 'location', lambda u, a=a, age=age, i=i: V3((0.002, -0.035, 0.365)) + V3((math.cos(a) * 0.13 * max(0, age(u)) ** 0.6, -0.01, math.sin(a) * 0.08 * max(0, age(u)) ** 0.6 + 0.06 * max(0, age(u)))), n)
        cle(o, 'scale', lambda u, age=age: V3((1, 1, 1)) * (1 - age(u) if 0 <= age(u) < 1 else 0.001), n)


# ================================================================ 8. le poisson d'encre

def _flacon(R):
    """Cristal taillé : des pans et des pointes de diamant, qui renvoient la lumière par éclats."""
    m, nt, out = _nv('cristal_taille')
    N, L = nt.nodes.new, nt.links.new
    tr = N('ShaderNodeBsdfTransparent')
    tr.inputs['Color'].default_value = (0.90, 0.94, 1.0, 1)
    gl = N('ShaderNodeBsdfGlossy')
    gl.inputs['Roughness'].default_value = 0.01
    fr = N('ShaderNodeLayerWeight')
    fr.inputs['Blend'].default_value = 0.45
    mix = N('ShaderNodeMixShader')
    L(_maths(nt, 'ADD', 0.06, _maths(nt, 'MULTIPLY', fr.outputs['Fresnel'], 0.9)), mix.inputs[0])
    L(tr.outputs[0], mix.inputs[1])
    L(gl.outputs[0], mix.inputs[2])
    # chaque facette a son éclat, selon son orientation
    geo = N('ShaderNodeNewGeometry')
    vo = N('ShaderNodeVectorMath')
    vo.operation = 'MULTIPLY'
    L(geo.outputs['True Normal'], vo.inputs[0])
    vo.inputs[1].default_value = (7.3, 5.1, 9.7)
    wn = N('ShaderNodeTexWhiteNoise')
    wn.noise_dimensions = '3D'
    snap = N('ShaderNodeVectorMath')
    snap.operation = 'SNAP'
    L(vo.outputs[0], snap.inputs[0])
    snap.inputs[1].default_value = (0.5, 0.5, 0.5)
    L(snap.outputs[0], wn.inputs['Vector'])
    em = N('ShaderNodeEmission')
    rp = N('ShaderNodeValToRGB')
    el = rp.color_ramp.elements
    el.new(0.5)
    el.new(0.8)
    for e, (p, c) in zip(el, ((0.0, (0.0, 0.0, 0.01)), (0.55, (0.02, 0.05, 0.20)), (0.82, (0.22, 0.42, 1.0)), (1.0, (1.0, 0.92, 0.8)))):
        e.position, e.color = p, (*c, 1)
    L(wn.outputs['Value'], rp.inputs['Fac'])
    L(rp.outputs['Color'], em.inputs['Color'])
    em.inputs['Strength'].default_value = 0.42
    add = N('ShaderNodeAddShader')
    L(mix.outputs[0], add.inputs[0])
    L(em.outputs[0], add.inputs[1])
    L(add.outputs[0], out.inputs['Surface'])
    n8 = 12
    anneaux = ((0.060, 0.000, 0.0), (0.098, 0.006, 0.5), (0.122, 0.030, 0.0), (0.108, 0.056, 0.5), (0.120, 0.080, 0.0), (0.095, 0.106, 0.5),
               (0.056, 0.120, 0.0), (0.043, 0.124, 0.0), (0.042, 0.134, 0.0))
    pts = [[V3((r * math.cos(TAU * (j + ph) / n8), r * math.sin(TAU * (j + ph) / n8), z)) for j in range(n8)] for r, z, ph in anneaux]
    v = [p for a in pts for p in a]
    f = []
    for i in range(len(anneaux) - 1):
        for j in range(n8):
            a, b, c, d_ = i * n8 + j, i * n8 + (j + 1) % n8, (i + 1) * n8 + j, (i + 1) * n8 + (j + 1) % n8
            if anneaux[i][2] == anneaux[i + 1][2]:
                f.append((a, b, d_, c))
            elif anneaux[i][2] < anneaux[i + 1][2]:
                f += [(a, b, c), (b, d_, c)]
            else:
                f += [(a, b, d_), (a, d_, c)]
    o = maille('cristal2', v, f, m, R, lisser=False)
    o.visible_shadow = False
    arete = lum('arete2', (0.62, 0.78, 1.0), 0.55)
    aretes = set()
    for face in f:
        for a, b in zip(face, face[1:] + face[:1]):
            aretes.add(tuple(sorted((a, b))))
    for a, b in aretes:
        O._tube(R, arete, [v[a], v[b]], 0.00065, 2, 4)
    g = random.Random(9)
    eclat = lum('eclat_cr', (0.85, 0.92, 1.0), 7)
    for a, b in g.sample(sorted(aretes), 6):
        if v[a].y < 0:
            p = v[a]
            for d_ in (V3((1, 0, 0)), V3((0, 0, 1))):
                O._tube(R, eclat, [p - d_ * 0.008, p, p + d_ * 0.008], [0.0001, 0.0011, 0.0001], 8, 4)


def encrier_poisson():
    R = J.encrier_poisson()
    bpy.context.scene.cycles.transparent_max_bounces = 64
    effacer([o for o in R.children if o.name.startswith(('cristal', 'arete', 'encre'))
             or (o.data is not None and getattr(o.data, 'materials', None) and o.data.materials and o.data.materials[0]
                 and o.data.materials[0].name.startswith(('f_lum_arete', 'f_arete')))])
    _flacon(R)
    p = J.parties(R)
    mv = voile_fin('encre', 1.15, 0.14, 1.0)
    corps = voile_fin('encre_corps', 1.0, 0.72, 0.4)
    for o in p['poisson'].children:
        if o.name.startswith('corps_encre'):
            col = []
            for vv in o.data.vertices:
                k = lisse(-0.03, 0.03, vv.co.z)
                raie = 0.5 + 0.5 * math.sin(vv.co.x * 420 + math.sin(vv.co.z * 300))
                col.append(V3((0.10, 0.40, 1.0)).lerp(V3((0.005, 0.03, 0.40)), k) * (0.75 + 0.45 * raie ** 4))
            a = o.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
            a.data.foreach_set('color', [x for c in col for x in (c[0], c[1], c[2], 1.0)])
            o.data.attributes.new('alpha', 'FLOAT', 'POINT').data.foreach_set('value', [1.0] * len(col))
            o.data.materials[0] = corps
    voiles = {}
    for nom in ('queue', 'dorsale', 'ventrale', 'pec_g', 'pec_d', 'barbe'):
        voiles[nom] = p[nom]
    # encre qui tournoie dans le flacon
    tourb = vide(R, (0, 0, 0.012), 'tourbillon')
    v, col, al, f = [], [], [], []
    for k in range(5):
        nu, nv = 8, 60
        base = len(v)
        for j in range(nv + 1):
            w = j / nv
            a = TAU * (k / 5 + w * 1.4)
            r = 0.090 * (1 - w) ** 0.6 + 0.012
            for i in range(nu + 1):
                s = i / nu - 0.5
                v.append(V3((r * math.cos(a + s * 0.5), r * math.sin(a + s * 0.5), 0.004 + 0.108 * w + s * 0.030 * (1 - w))))
                col.append(V3((0.004, 0.02, 0.40)).lerp(V3((0.10, 0.35, 1.0)), w * (0.3 + 0.7 * abs(s * 2))))
                al.append(1.0 - 0.6 * abs(s * 2) + 0.3)
        for j in range(nv):
            for i in range(nu):
                q = base + j * (nu + 1) + i
                f.append((q, q + 1, q + nu + 2, q + nu + 1))
    maille('encre_dedans', v, f, mv, tourb, col=col, alpha=al)
    fil = lum('fil_encre', (0.18, 0.42, 1.0), 1.4)
    fils = []
    for i in range(14):
        o = J.vide_maille(R, 'filament%d' % i)
        fils.append(o)
    Vy._D[R.name] = dict(mv=mv, tourb=tourb, fils=fils, film=fil)
    return R


def _teinte(u, w):
    c = V3((0.003, 0.008, 0.25)).lerp(V3((0.008, 0.07, 0.85)), min(1, u * 1.8))
    c = c.lerp(V3((0.14, 0.45, 1.0)), lisse(0.5, 0.95, u))
    rayon = max(0.0, math.sin(w * 140 + 2.0 * math.sin(w * 17))) ** 10
    return c.lerp(V3((0.55, 0.80, 1.0)), rayon * lisse(0.1, 0.5, u) * 0.9), rayon


def encrier_poisson_action(R, n):
    p = J.parties(R)
    d = Vy._D[R.name]
    mv = d['mv']
    nait = lambda t: lisse(0.04, 0.30, t) - lisse(0.80, 0.98, t)
    pointes = []

    def eventail(o, t, base0, base1, a0, a1, long_, ondes, y0, amp, nu=34, nv=64, chute=0.0):
        v, col, al, f = [], [], [], []
        b0, b1 = V3(base0), V3(base1)
        for j in range(nv + 1):
            w = j / nv
            a = a0 + (a1 - a0) * w
            lg = long_(w)
            dr = V3((math.cos(a), 0, math.sin(a)))
            nr = V3((-dr.z, 0, dr.x))
            for i in range(nu + 1):
                u = i / nu
                q = b0.lerp(b1, w) + dr * lg * u
                q += nr * (amp * 1.1 * u ** 1.5 * math.sin(u * 5.5 - TAU * 2 * t + w * 3.0))
                q.y = y0 * (1 + u) + amp * 1.6 * u ** 1.2 * math.sin(ondes * w * PI + u * 6.0 - TAU * 3 * t) + 0.35 * amp * u * math.sin(31 * w + TAU * 2 * t)
                q.z += 0.4 * amp * u * math.sin(u * 7 - TAU * 3 * t + w * 11) - chute * u * u
                v.append(q)
                c, rayon = _teinte(u, w)
                col.append(c)
                al.append(max(0.0, 1.0 - 0.75 * u ** 0.8) + 0.9 * rayon * (1 - 0.4 * u))
        for j in range(nv):
            for i in range(nu):
                k = j * (nu + 1) + i
                f.append((k, k + 1, k + nu + 2, k + nu + 1))
        J._me(o, v, f, mv, True, col)
        at = o.data.attributes.new('alpha', 'FLOAT', 'POINT')
        at.data.foreach_set('value', al)

    def maj(t):
        s = max(0.001, nait(t))
        eventail(p['queue'], t, (0.056, 0, 0.006), (0.056, 0, -0.012), 1.15, -1.25,
                 lambda w: 0.170 + 0.030 * math.sin(w * 9) + 0.022 * math.sin(w * 23), 3, 0, 0.030, 40, 90, 0.055)
        eventail(p['dorsale'], t, (-0.038, 0, 0.030), (0.034, 0, 0.014), 1.95, 0.45,
                 lambda w: 0.050 + 0.105 * w ** 1.4 + 0.009 * math.sin(w * 29), 2, 0, 0.018, 26, 50, 0.020)
        eventail(p['ventrale'], t, (-0.030, 0, -0.026), (0.040, 0, -0.012), -1.85, -0.55,
                 lambda w: 0.060 + 0.110 * w + 0.012 * math.sin(w * 33), 2, 0, 0.018, 26, 50, 0.028)
        for c_, y in (('pec_g', -0.021), ('pec_d', 0.021)):
            eventail(p[c_], t + (0.17 if y > 0 else 0), (-0.032, 0, -0.002), (-0.028, 0, -0.018), -0.35, -1.35,
                     lambda w: 0.062 + 0.012 * math.sin(PI * w), 1, y, 0.010 * (1 if y > 0 else -1), 14, 16)
        eventail(p['barbe'], t, (-0.052, 0, -0.022), (-0.040, 0, -0.028), -1.75, -1.30, lambda w: 0.060, 1, 0, 0.008, 12, 10)
        c = V3((-0.020 + 0.020 * math.sin(TAU * t), -0.005, 0.150 + 0.170 * s ** 0.7 + 0.012 * math.sin(TAU * 2 * t)))
        P = p['poisson']
        P.location = c
        P.scale = (s * 1.05,) * 3
        P.rotation_euler = (0.10 * math.sin(TAU * t), -0.20 * bosse(0.30, 0.55, t) + 0.10 * math.sin(TAU * 2 * t + 1),
                            0.35 * math.sin(TAU * t))
        # la colonne d'encre : un voile qui monte en s'enroulant jusqu'au ventre du poisson
        pied = V3((0, 0, 0.136))
        v, col, al, f = [], [], [], []
        queue = c + V3((0.035 * s, 0, -0.020 * s))
        coupe = lisse(0.40, 0.55, t) - lisse(0.70, 0.80, t)
        nu, nv = 14, 50
        for j in range(nv + 1):
            u = j / nv * (1 - 0.55 * coupe)
            m = pied.lerp(queue, u) + V3((0.038 * math.sin(PI * u) * math.cos(u * 5 - TAU * 2 * t), 0.022 * math.sin(PI * u) * math.sin(u * 7 - TAU * 2 * t), 0))
            larg = (0.040 * (1 - u) ** 1.5 + 0.012 + 0.016 * math.sin(PI * u)) * s
            for i in range(nu + 1):
                q = i / nu * TAU + u * 7 - TAU * t
                rr = larg * (1 + 0.45 * math.sin(3 * q + u * 11))
                v.append(m + V3((rr * math.cos(q), rr * math.sin(q), 0)))
                col.append(_teinte(u * 0.7, i / nu)[0])
                al.append(0.75 - 0.35 * u)
        for j in range(nv):
            for i in range(nu):
                k = j * (nu + 1) + i
                f.append((k, k + 1, k + nu + 2, k + nu + 1))
        J._me(p['jet'], v, f, mv, True, col)
        p['jet'].data.attributes.new('alpha', 'FLOAT', 'POINT').data.foreach_set('value', al)
        # longs filaments qui traînent derrière le poisson
        mx = P.rotation_euler.to_matrix()
        for i, o in enumerate(d['fils']):
            w = i / (len(d['fils']) - 1)
            a = 0.9 - 2.4 * w
            base = c + mx @ V3((0.055, 0, -0.003)) * s
            pts = []
            for k in range(20):
                u = k / 19
                pts.append(base + mx @ V3((math.cos(a) * (0.12 + 0.11 * math.sin(i * 2.1) ** 2) * u + 0.04 * u * u,
                                           0.028 * u * math.sin(u * 8 + i - TAU * 3 * t),
                                           math.sin(a) * 0.13 * u - 0.09 * u * u + 0.022 * u * math.sin(u * 7 + i * 1.7 - TAU * 2 * t))) * s)
            v2, f2 = [], []
            O._tube_data(v2, f2, pts, [0.00085, 0.0006, 0.00015], 4)
            J._me(o, v2, f2, d['film'])
        d['tourb'].rotation_euler = (0, 0, TAU * t)
        for o in p['gouttes'].children:
            k = o['k']
            a = TAU * (t + k * 0.381)
            if k < 16:
                u = (2 * t + k / 16) % 1
                q = V3((0.075 * u * math.cos(k * 2.4), 0.06 * u * math.sin(k * 2.4), 0.142 + 0.14 * u * (1 - u) * (1 + k % 3 / 2)))
                e = math.sin(PI * u) * 0.8
            else:
                r = 0.13 + 0.07 * ((k * 0.618) % 1)
                q = c + V3((r * math.cos(a), 0.05 * math.sin(a * 2), r * 0.85 * math.sin(a))) * s
                e = s * (0.25 + 0.45 * math.sin(TAU * 2 * t + k) ** 2)
            o.location = q
            o.scale = (max(0.001, e),) * 3
    maj(0.5)
    return maj


# ---------------------------------------------------------------- catalogue

REPRISES = {
    'cape': dict(Vy.MERVEILLES['cape'], faire=cape, action=cape_action, etiquette="Une cape d'étoiles brodées. Il y a quelqu'un, dedans.",
                 effet='étoiles qui s\'allument, deux yeux dans la capuche', az=14, el=7, pose=0.55, marge=1.05),
    'poisson-ampoule': dict(V2.MERVEILLES['poisson-ampoule'], faire=poisson_ampoule, action=poisson_ampoule_action, az=0, el=7, pose=0.58),
    'plante-spirale': dict(V2.MERVEILLES['plante-spirale'], faire=plante_spirale, action=plante_spirale_action, az=0, el=14, pose=0.55),
    'f-encrier-poisson': dict(J.MERVEILLES['f-encrier-poisson'], faire=encrier_poisson, action=encrier_poisson_action),
}
