"""Le cochon-dinde. « Cochon-dinde. Empaillé. » (Il retient son souffle.)

  M/blender/bl.sh cochon_dinde.py --vues=portrait,tete,cloche --px=480 --spp=32 [--poils=70000]
                  [--ctrl="roue=1,paup_g=.4"] [--sortie=dossier] [--nom=prefixe]
  M/blender/bl.sh cochon_dinde.py --action=craque --images=12 --px=300 [--vue=cloche]     (planche-contact)
  M/blender/bl.sh cochon_dinde.py --blend=f.blend                                          (le fichier animé)

Trois couches : `cochon_dinde_forme` (sculpture), `_pieces` (contrôles, yeux, caroncules, pattes),
`_plumes` (barbes, rangs, roue, duvet) ; ici les matières, la scène, les actions. Le vide racine porte
les contrôles en propriétés animables ; `appliquer(B)` les lit et remet tout le monde en place.
"""
import math
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
if ICI not in sys.path:
    sys.path.insert(0, ICI)

import bpy
import numpy as np
from mathutils import Matrix, Vector

import cochon_dinde_forme as C
import cochon_dinde_pieces as K
import cochon_dinde_plumes as U
import studio as S
from cochon_dinde_forme import A, F, lis

CACHE = os.path.join(os.path.dirname(ICI), 'merveilles', '_cache')


# ---------------------------------------------------------------- matières

class N:
    """Petit constructeur de nœuds."""

    def __init__(self, nom, principal=True):
        self.m = bpy.data.materials.new('cd_' + nom)
        self.m.use_nodes = True
        self.t = self.m.node_tree
        self.b = self.t.nodes['Principled BSDF']
        self.out = self.t.nodes['Material Output']

    def n(self, typ, **k):
        x = self.t.nodes.new('ShaderNode' + typ)
        for c, v in k.items():
            setattr(x, c, v)
        return x

    def l(self, a, b):
        if isinstance(a, (int, float)):
            b.default_value = a
        elif isinstance(a, tuple):
            b.default_value = (*a, 1) if len(a) == 3 and b.type == 'RGBA' else a
        else:
            self.t.links.new(a, b)

    def attr(self, nom, sortie='Fac'):
        return self.n('Attribute', attribute_name=nom).outputs[sortie]

    def math(self, op, a, b=None, c=None, clamp=False):
        x = self.n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is not None:
                self.l(v, x.inputs[i])
        return x.outputs[0]

    def borne(self, v, a, b, c=0., d=1., lisse=True):
        x = self.n('MapRange', interpolation_type='SMOOTHSTEP' if lisse else 'LINEAR')
        for i, z in zip(('Value', 'From Min', 'From Max', 'To Min', 'To Max'), (v, a, b, c, d)):
            self.l(z, x.inputs[i])
        return x.outputs['Result']

    def mix(self, f, a, b, mode='MIX'):
        x = self.n('Mix', data_type='RGBA', blend_type=mode)
        self.l(f, x.inputs[0])
        self.l(a, x.inputs[6])
        self.l(b, x.inputs[7])
        return x.outputs[2]

    def rampe(self, f, pts, mode='LINEAR'):
        x = self.n('ValToRGB')
        x.color_ramp.interpolation = mode
        e = x.color_ramp.elements
        while len(e) < len(pts):
            e.new(.5)
        for q, (p, c) in zip(e, pts):
            q.position = p
            q.color = (*c, 1)
        self.l(f, x.inputs[0])
        return x.outputs[0]

    def vec(self, v, ech):
        x = self.n('Mapping')
        self.l(v, x.inputs['Vector'])
        x.inputs['Scale'].default_value = ech
        return x.outputs[0]

    def obj(self):
        return self.n('TexCoord').outputs['Object']

    def bruit(self, v, ech, det=3., rug=.55, dist=0.):
        x = self.n('TexNoise')
        self.l(v, x.inputs['Vector'])
        for k, z in (('Scale', ech), ('Detail', det), ('Roughness', rug), ('Distortion', dist)):
            x.inputs[k].default_value = z
        return x.outputs[0]

    def voro(self, v, ech, trait='F1'):
        x = self.n('TexVoronoi', feature=trait)
        self.l(v, x.inputs['Vector'])
        x.inputs['Scale'].default_value = ech
        return x.outputs['Distance']

    def relief(self, h, force, dist, avant=None):
        x = self.n('Bump')
        x.inputs['Strength'].default_value = force
        x.inputs['Distance'].default_value = dist
        self.l(h, x.inputs['Height'])
        if avant:
            self.l(avant, x.inputs['Normal'])
        return x.outputs[0]

    def pose(self, **k):
        for c, v in k.items():
            self.l(v, self.b.inputs[c.replace('_', ' ')])
        return self


def m_peau():
    n = N('peau')
    o = n.obj()
    col = n.attr('col', 'Color')
    hum = n.attr('humide')
    f = n.bruit(o, 26, 4)
    col = n.mix(.55, col, n.rampe(f, ((.30, (.78, .70, .68)), (.52, (1, 1, 1)), (.72, (1.0, .84, .80)))), 'MULTIPLY')
    # marbrures fines et taches de son
    col = n.mix(n.borne(n.bruit(o, 130, 4, .65), .48, .70, 0, .38), col, (.56, .105, .085))
    tache = n.math('MULTIPLY', n.borne(n.voro(o, 125), .12, .26, 1, 0), n.attr('taches'))
    col = n.mix(n.math('MULTIPLY', tache, .75), col, (.30, .080, .042))
    pores = n.voro(o, 430)
    rides = n.bruit(n.vec(o, (1, 1.8, 1)), 95, 6, .66)
    craq = n.voro(n.vec(o, (1, 1.5, 1)), 210, 'DISTANCE_TO_EDGE')
    nr = n.relief(rides, .45, .0030)
    nr = n.relief(n.borne(craq, 0, .12), .28, .0008, nr)
    nr = n.relief(pores, .55, .0009, nr)
    nr = n.relief(n.math('MULTIPLY', n.voro(o, 230), hum), .42, .0030, nr)
    rug = n.borne(n.bruit(o, 60, 3), .3, .7, .40, .56)
    n.pose(Base_Color=col, Normal=nr, Roughness=n.math('SUBTRACT', rug, n.math('MULTIPLY', hum, .24)),
           Subsurface_Weight=.34, Subsurface_Scale=.0075, Subsurface_Radius=(1., .30, .18), IOR=1.42,
           Coat_Weight=n.math('MULTIPLY', hum, .55), Coat_Roughness=.16, Sheen_Weight=.12, Sheen_Roughness=.4, Sheen_Tint=(1., .72, .6))
    return n.m


def m_caroncule():
    n = N('caroncule')
    o = n.obj()
    te = n.attr('teinte')
    creux = n.borne(n.n('NewGeometry').outputs['Pointiness'], .44, .56)
    rouge = n.mix(creux, (.30, .012, .016), (.70, .050, .040))
    bleu = n.mix(creux, (.13, .07, .20), (.34, .27, .46))
    col = n.mix(te, rouge, bleu)
    col = n.mix(n.borne(n.bruit(o, 210, 3), .5, .72, 0, .35), col, (.86, .30, .25))
    nr = n.relief(n.voro(o, 420), .35, .0009)
    n.pose(Base_Color=col, Normal=nr, Roughness=n.borne(n.bruit(o, 120), .3, .7, .24, .46), Subsurface_Weight=.45, Subsurface_Scale=.006,
           Subsurface_Radius=(1., .22, .14), Coat_Weight=.30, Coat_Roughness=.20)
    return n.m


def m_patte():
    n = N('patte')
    o = n.obj()
    pt = n.borne(n.n('NewGeometry').outputs['Pointiness'], .455, .535)
    col = n.rampe(n.bruit(o, 34, 4), ((.30, (.34, .135, .080)), (.55, (.50, .235, .145)), (.72, (.60, .31, .20))))
    col = n.mix(pt, (.085, .030, .020), col)
    n.pose(Base_Color=col, Roughness=n.borne(n.bruit(o, 90), .3, .7, .30, .5), Normal=n.relief(n.voro(o, 300), .30, .0008),
           Subsurface_Weight=.15, Subsurface_Scale=.004, Coat_Weight=.15, Coat_Roughness=.25)
    return n.m


def m_corne():
    n = N('corne')
    o = n.obj()
    f = n.bruit(n.vec(o, (1, 1, .18)), 190, 4)
    z = n.n('SeparateXYZ')
    n.l(o, z.inputs[0])
    col = n.rampe(f, ((.3, (.055, .030, .020)), (.55, (.15, .088, .058)), (.75, (.27, .18, .12))))
    col = n.mix(n.borne(z.outputs[2], .012, .060, 0, .55), col, (.34, .17, .12))
    n.pose(Base_Color=col, Roughness=.50, Coat_Weight=.10, Coat_Roughness=.3, Normal=n.relief(f, .35, .0015))
    return n.m


def _irise(n, zone, graine):
    """Couleur de structure : elle glisse du cuivre au vert selon le regard, et selon la plume."""
    g = n.n('NewGeometry')
    d = n.n('VectorMath', operation='DOT_PRODUCT')
    n.l(g.outputs['Incoming'], d.inputs[0])
    n.l(g.outputs['Normal'], d.inputs[1])
    f = n.math('ABSOLUTE', d.outputs['Value'])
    f = n.math('ADD', n.math('MULTIPLY', f, .44), n.math('ADD', n.math('MULTIPLY', graine, .16), n.math('MULTIPLY', zone, .42)))
    return n.rampe(f, ((.06, (.16, .030, .060)), (.20, (.34, .070, .022)), (.36, (.58, .150, .030)), (.54, (.47, .175, .034)), (.69, (.190, .215, .045)),
                       (.82, (.035, .30, .095)), (1.0, (.018, .20, .21))))


def m_plume(sorte):
    """sorte : 'manteau' (couvertures, duvet, aile), 'remige', 'rectrice', 'suscaudale'."""
    n = N('plume_' + sorte)
    uv = n.n('SeparateXYZ')
    n.l(n.n('UVMap', uv_map='uv').outputs[0], uv.inputs[0])
    x = n.math('MULTIPLY', n.math('ABSOLUTE', n.math('SUBTRACT', uv.outputs[0], .5)), 2.)
    y = uv.outputs[1]
    brin = n.attr('brin')
    info = n.n('ObjectInfo')
    c = n.n('SeparateColor')
    n.l(info.outputs['Color'], c.inputs[0])
    te, zone = c.outputs[0], c.outputs[1]
    al = info.outputs['Random']
    rach = n.math('LESS_THAN', brin, .02)
    # bord légèrement irrégulier d'une barbe à l'autre
    yb = n.math('ADD', y, n.math('MULTIPLY', n.math('SUBTRACT', brin, .5), .020))
    yb = n.math('SUBTRACT', yb, n.math('MULTIPLY', n.math('MULTIPLY', x, x), -.05 if sorte in ('manteau',) else .0))
    ir = _irise(n, zone, al)
    grain = n.borne(brin, 0, 1, .72, 1.22, False)
    if sorte == 'manteau':
        sombre = (.020, .012, .009)
        fond = n.mix(n.borne(yb, .20, .52), (.050, .030, .022), ir)
        # cœur irisé, ourlet noir de velours qui suit l'arrondi, mince liseré clair
        ro = n.math('ADD', yb, n.math('MULTIPLY', n.math('MULTIPLY', x, x), .10))
        fond = n.mix(n.math('MULTIPLY', n.borne(n.math('SUBTRACT', 1., x), .55, .0, 0, .55), 1.), fond, (.075, .034, .018))
        fond = n.mix(n.math('MULTIPLY', n.borne(ro, .875, .915), n.borne(ro, .965, .985, 1, 0)), fond, sombre)
        fond = n.mix(n.borne(ro, .975, 1.01, 0, .75), fond, n.mix(al, (.42, .17, .065), (.60, .34, .17)))
        rose = n.mix(n.borne(y, .05, .80), (.86, .45, .38), (.96, .68, .60))
        # la bascule se fait par la pointe : plume rose cernée de bronze, puis bronze à pied rose
        part = n.borne(n.math('ADD', n.math('MULTIPLY', te, 1.9), n.math('MULTIPLY', n.math('SUBTRACT', y, 1.0), .9)), .25, .75)
        col = n.mix(part, rose, fond)
        metal = n.math('MULTIPLY', part, n.borne(yb, .25, .55, .05, .50))
        rug, tl = n.borne(part, 0, 1, .60, .40), n.borne(part, 0, 1, .58, .10)
        quill = n.mix(part, (.90, .58, .50), (.20, .105, .055))
    elif sorte == 'remige':
        v = n.n('CombineXYZ')
        n.l(n.math('MULTIPLY', uv.outputs[0], 3.), v.inputs[0])
        n.l(n.math('MULTIPLY', y, 9.), v.inputs[1])
        n.l(n.math('MULTIPLY', al, 40.), v.inputs[2])
        o = n.math('ADD', n.math('MULTIPLY', y, 44.), n.math('ADD', n.math('MULTIPLY', x, -2.8), n.math('MULTIPLY', n.bruit(v.outputs[0], 1.4, 2), 5.)))
        b = n.borne(n.math('SINE', o), -.15, .35)
        col = n.mix(b, (.045, .027, .018), n.mix(x, (.27, .130, .060), (.44, .265, .145)))
        col = n.mix(.18, col, ir)
        col = n.mix(n.borne(yb, .955, .985), col, (.60, .42, .27))
        metal, rug, tl, quill = .05, .52, .16, (.42, .26, .15)
    else:
        v = n.n('CombineXYZ')
        n.l(n.math('MULTIPLY', uv.outputs[0], 7.), v.inputs[0])
        n.l(n.math('MULTIPLY', y, 95. if sorte == 'rectrice' else 70.), v.inputs[1])
        n.l(n.math('MULTIPLY', al, 60.), v.inputs[2])
        ond = n.math('ADD', n.math('MULTIPLY', y, 150. if sorte == 'rectrice' else 105.), n.math('ADD', n.math('MULTIPLY', n.bruit(v.outputs[0], .45, 3, .6, .4), 9.), n.math('MULTIPLY', x, -2.)))
        verm = n.borne(n.math('SINE', ond), -.15, .50)
        larges = n.borne(n.math('SINE', n.math('ADD', n.math('MULTIPLY', y, 46. if sorte == 'rectrice' else 34.), n.math('MULTIPLY', x, -1.2))), -.5, .6)
        rouille = n.mix(x, (.235, .066, .022), (.33, .112, .042))
        f = n.math('MULTIPLY', verm, n.borne(larges, 0, 1, .45, 1.0))
        col = n.mix(f, (.040, .019, .011), rouille)
        col = n.mix(n.borne(y, .10, .40, .75, 0), col, (.030, .017, .012))
        cu = n.math('MULTIPLY', n.borne(yb, .20, .50), n.borne(yb, .80, .82, 1, 0))
        col = n.mix(n.math('MULTIPLY', cu, .22 if sorte == 'rectrice' else .45), col, ir)
        col = n.mix(n.borne(yb, .805, .825), col, (.012, .008, .007))
        creme = n.mix(n.borne(yb, .90, .99), (.52, .215, .065), (.84, .60, .38))
        col = n.mix(n.borne(yb, .895, .915), col, creme)
        metal = n.math('MULTIPLY', cu, .12 if sorte == 'rectrice' else .28)
        rug, tl, quill = .52, n.borne(yb, .88, .92, .06, .34), (.34, .19, .095)
    g = n.n('VectorMath', operation='SCALE')
    n.l(col, g.inputs[0])
    n.l(grain, g.inputs['Scale'])
    col = n.mix(rach, g.outputs[0], quill)
    n.pose(Base_Color=col, Metallic=n.math('MULTIPLY', metal, n.math('SUBTRACT', 1, rach)) if not isinstance(metal, float) else metal,
           Roughness=rug, Specular_IOR_Level=.10 if sorte in ('rectrice', 'suscaudale') else .25)
    tr = n.n('BsdfTranslucent')
    n.l(col, tr.inputs[0])
    mx = n.n('MixShader')
    n.l(tl, mx.inputs[0])
    n.l(n.b.outputs[0], mx.inputs[1])
    n.l(tr.outputs[0], mx.inputs[2])
    n.l(mx.outputs[0], n.out.inputs[0])
    return n.m


def m_poil():
    n = N('poil')
    n.t.nodes.remove(n.b)
    h = n.n('BsdfHairPrincipled')
    h.parametrization = 'COLOR'
    i = n.n('HairInfo')
    col = n.mix(i.outputs['Random'], (.80, .53, .38), (.91, .74, .58))
    col = n.mix(n.math('MULTIPLY', n.attr('rose'), .85), col, (.90, .42, .34))
    n.l(col, h.inputs['Color'])
    for k, v in (('Roughness', .34), ('Radial Roughness', .42)):
        h.inputs[k].default_value = v
    n.l(h.outputs[0], n.out.inputs[0])
    return n.m


def m_oeil():
    n = N('oeil')
    o = n.obj()
    s = n.n('SeparateXYZ')
    n.l(o, s.inputs[0])
    u = n.attr('iris')
    ang = n.math('ARCTAN2', s.outputs[0], s.outputs[2])
    v = n.n('CombineXYZ')
    n.l(n.math('MULTIPLY', n.math('SINE', ang), 9.), v.inputs[0])
    n.l(n.math('MULTIPLY', n.math('COSINE', ang), 9.), v.inputs[1])
    n.l(n.math('MULTIPLY', u, 1.6), v.inputs[2])
    fib = n.borne(n.bruit(v.outputs[0], 1.6, 4, .65), .32, .68)
    iris = n.mix(fib, (.16, .050, .010), (.66, .30, .055))
    iris = n.mix(n.borne(u, .42, .62, .75, 0), iris, (.80, .46, .11))
    iris = n.mix(n.borne(u, .78, .98), iris, (.030, .012, .006))
    col = n.mix(n.borne(u, .385, .41, 1, 0), iris, (.002, .002, .002))
    vein = n.math('MULTIPLY', n.borne(n.voro(n.vec(o, (1, 1, 1)), 260, 'DISTANCE_TO_EDGE'), 0, .05, 1, 0), n.borne(u, 1.15, 1.9, 0, .30))
    blanc = n.mix(n.borne(u, 1.0, 2.1), (.86, .80, .74), (.80, .46, .40))
    blanc = n.mix(vein, blanc, (.62, .08, .06))
    col = n.mix(n.borne(u, .985, 1.03), col, blanc)
    n.pose(Base_Color=col, Roughness=.28, Subsurface_Weight=.0, Coat_Weight=.7, Coat_Roughness=.03, Specular_IOR_Level=.5)
    return n.m


def m_cornee():
    n = N('cornee')
    n.t.nodes.remove(n.b)
    tr, gl, lw, mx = n.n('BsdfTransparent'), n.n('BsdfGlossy'), n.n('Fresnel'), n.n('MixShader')
    gl.inputs['Roughness'].default_value = .012
    lw.inputs['IOR'].default_value = 1.45
    n.l(lw.outputs[0], mx.inputs[0])
    n.l(tr.outputs[0], mx.inputs[1])
    n.l(gl.outputs[0], mx.inputs[2])
    n.l(mx.outputs[0], n.out.inputs[0])
    return n.m


def uni_(nom, col, rug=.5, **k):
    n = N(nom)
    n.pose(Base_Color=col, Roughness=rug, **k)
    return n.m


# ---------------------------------------------------------------- objets

def maille(nom, P, Q, mat, par, **attrs):
    me = bpy.data.meshes.new('cd_' + nom)
    P, Q = np.asarray(P, F), np.asarray(Q, np.int32)
    me.vertices.add(len(P))
    me.vertices.foreach_set('co', P.ravel())
    me.loops.add(Q.size)
    me.loops.foreach_set('vertex_index', Q.ravel())
    me.polygons.add(len(Q))
    me.polygons.foreach_set('loop_start', np.arange(0, Q.size, 4, dtype=np.int32))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', np.ones(len(Q), bool))
    for k, v in attrs.items():
        v = np.asarray(v, F)
        if k == 'uv':
            l = me.uv_layers.new(name='uv')
            l.uv.foreach_set('vector', v[Q.ravel()].ravel())
        elif v.ndim == 2:
            a = me.attributes.new(k, 'FLOAT_COLOR', 'POINT')
            a.data.foreach_set('color', np.concatenate([v, np.ones((len(v), 1), F)], 1).ravel())
        else:
            a = me.attributes.new(k, 'FLOAT', 'POINT')
            a.data.foreach_set('value', v)
    me.materials.append(mat)
    if par is None:
        return me
    o = bpy.data.objects.new('cd_' + nom, me)
    bpy.context.scene.collection.objects.link(o)
    o.parent = par
    return o


def bouger(o, P):
    o.data.vertices.foreach_set('co', np.asarray(P, F).ravel())
    o.data.update()


def couleurs_peau(P, pl):
    """Couleur, humidité, taches de son par sommet (au repos)."""
    H = C.vers_tete(P)
    x, f, z = np.abs(H[:, 0]), -H[:, 1], H[:, 2]
    X = np.stack([x, H[:, 1], z], -1)
    c = np.tile(A(.68, .270, .205), (len(P), 1))

    def vers(c, w, t):
        return c + (A(*t) - c) * np.clip(w, 0, 1)[:, None]
    c = vers(c, .55 * lis(.30, .20, P[:, 2]), (.66, .25, .19))
    tete = np.linalg.norm(H, axis=1) < .24
    joue = K.gs(X, (.085, -.060, -.030), (.045, .05, .038))
    c = vers(c, .75 * joue, (.74, .170, .140))
    groin = lis(.165, .190, f) * (z > -.050) * tete
    c = vers(c, .85 * groin, (.68, .175, .145))
    or_ = (x > .070) & (z > .075) & tete
    N = C.normales(P, CORPS_Q[0])
    ded = np.clip(N @ (C.RT @ A(0, -1, 0)) * 1.6, 0, 1) * lis(.075, .100, z) * lis(.066, .085, x) * tete
    c = vers(c, .85 * ded, (.64, .165, .130))
    # lèvres et fond de la bouche
    bo = np.abs(z - C.levre(x, f)) * (f > .050) + (f <= .050) * 1.
    c = vers(c, .75 * np.exp(-(bo / .0070) ** 2) * tete, (.50, .105, .090))
    inter = np.clip(1.6 - bo / .0016, 0, 1) * tete
    c = vers(c, inter * .9, (.27, .034, .034))
    # paupières, tour de l'œil
    oe = np.linalg.norm(X - C.OEIL, axis=1)
    c = vers(c, .60 * lis(.058, .036, oe), (.66, .185, .165))
    # narines
    q = (X - C.GROIN) @ C.RG
    nar = np.exp(-(np.hypot(q[:, 0] - .0185, q[:, 2] - .001) / .0095) ** 2) * (q[:, 1] > -.008) * (f > .17)
    c = vers(c, nar * .9, (.16, .025, .025))
    # gorge : elle rougit puis bleuit autour des barbillons
    g = np.exp(-(((np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], -1) - A(.030, -.335, .535)) / A(.075, .06, .060)) ** 2).sum(-1))
    c = vers(c, .80 * g, (.58, .100, .090))
    g = np.exp(-(((np.stack([np.abs(P[:, 0]), P[:, 1], P[:, 2]], -1) - A(.088, -.285, .575)) / A(.028, .034, .034)) ** 2).sum(-1))
    c = vers(c, .65 * g, (.33, .215, .36))
    # genoux, boulets
    c = vers(c, .5 * np.exp(-((P[:, 2] - .15) / .025) ** 2) * (P[:, 1] < -.1), (.66, .190, .150))
    co, te = pl.couvert(P, True)
    c = vers(c, .92 * co * lis(.15, .5, te), (.095, .042, .026))
    c = vers(c, .7 * co * (1 - lis(.15, .5, te)), (.60, .215, .175))
    tach = lis(.06, .12, f) * (1 - lis(.17, .18, f)) * lis(-.03, .01, z) + .8 * joue + .25 * (P[:, 2] > .3) * (1 - tete)
    hum = groin * .55 + .8 * inter + .25 * lis(.046, .036, oe)
    return c.astype(F), hum.astype(F), np.clip(tach, 0, 1).astype(F)


CORPS_Q = [None]


class Bete:
    def __init__(self, poils=70000, cache=CACHE):
        t0 = time.time()
        os.makedirs(cache, exist_ok=True)
        self.P, self.Q = C.corps(cache)
        CORPS_Q[0] = self.Q
        g = K.sculptures(cache)
        self.g = g
        self.R = R = bpy.data.objects.new('cochon_dinde', None)
        bpy.context.scene.collection.objects.link(R)
        for k, v in K.REPOS.items():
            R[k] = float(v)
        self.pl = U.Plumage()
        c = K.pose()
        peau, car, pat, cor = m_peau(), m_caroncule(), m_patte(), m_corne()
        cil = uni_('cils', (.008, .005, .004), .32)
        col, hum, tach = couleurs_peau(self.P, self.pl)
        self.corps = maille('corps', self.P, K.fendre(self.P, self.Q), peau, R, col=col, humide=hum, taches=tach)
        a, l = K.bouche(c)
        self.bouche = [maille('palais', *a, uni_('palais', (.085, .008, .010), .30, Coat_Weight=.4), R),
                       maille('langue', *l, uni_('langue', (.48, .085, .080), .30, Subsurface_Weight=.3, Subsurface_Scale=.005, Coat_Weight=.5, Coat_Roughness=.15), R)]
        self.grap = {n: maille(n, P, Q, car, R, teinte=te) for n, (P, Q, t, te) in g['g'].items()}
        self.paire = {}
        gr = K.griffes()
        (e, eq, I), (k, kq) = K.globe()
        mo, mc = m_oeil(), m_cornee()
        brun = uni_('sous_plume', (.16, .062, .038), .8)
        for s in (1, -1):
            d = {}
            r = (lambda q: q) if s > 0 else (lambda q: q[:, ::-1])
            d['sabot'] = maille('sabot', g['s'][0] * A(s, 1, 1), r(g['s'][1]), cor, R)
            d['patte'] = maille('patte', g['p'][0], r(g['p'][1]), pat, R)
            d['griffes'] = maille('griffes', gr[0], r(gr[1]), cor, R)
            for h in (True, False):
                P, Q = K.paupiere(c, s, h)
                u = np.repeat(np.arange(K.NP), K.NB)
                cc = np.where((u < 5)[:, None], A(.55, .13, .11), A(.70, .215, .185)) * np.ones((len(P), 3), F)
                d['lid', h] = maille('paupiere', P, Q, peau, R, col=cc, humide=.25 + .65 * (u < 5), taches=np.zeros(len(P)))
            d['cils'] = maille('cils', *K.cils(c, s), cil, R)
            d['oeil'] = maille('oeil', e, eq, mo, R, iris=I)
            d['cornee'] = maille('cornee', k, kq, mc, R)
            d['cornee'].visible_shadow = False
            d['moignon'] = maille('moignon', *self.pl.moignon(c, s), brun, R)
            self.paire[s] = d
        P, Q = K.tire_bouchon(c)
        cq = np.tile(A(.72, .25, .20), (len(P), 1))
        self.tire = maille('tire_bouchon', P, Q, peau, R, col=cq, humide=np.zeros(len(P)) + .1, taches=np.zeros(len(P)))
        # plumes : maillages partagés, un objet par plume
        ma = {k: m_plume(k) for k in ('manteau', 'remige', 'rectrice', 'suscaudale')}
        self.mailles = {}
        for t, L in U.TYPES.items():
            for i, k in enumerate(L):
                P, Q, uv, b = U.plume(**k)
                self.mailles[t, i] = maille('plume_%s_%d' % (t, i), P, Q, ma.get(t, ma['suscaudale'] if t == 'croupion' else ma['manteau']), None, uv=uv, brin=b)
        self.plumes = []
        base = self.pl.R['P']
        for i, (t, v) in enumerate(self.pl.liste):
            o = bpy.data.objects.new('plume', self.mailles[t, v])
            bpy.context.scene.collection.objects.link(o)
            o.parent = R
            te, h = self.pl.couleur[i]
            # zone verte : haut du dos ; cuivre en descendant
            zone = math.exp(-((base[i][1] - .05) / .11) ** 2) * float(lis(.50, .62, base[i][2])) * .95 if i < len(base) else (.02 + .22 * float(h) ** 3 if t == 'aile' else .05)
            o.color = (float(te), zone, float(h), 1)
            self.plumes.append(o)
        self.nb_tri = sum(2 * len(o.data.polygons) for o in R.children_recursive if o.type == 'MESH')
        self.poils = None
        if poils:
            self.duvet = U.duvet(self.P, self.Q, self.pl, poils)
            h = bpy.data.hair_curves.new('cd_duvet')
            n = self.duvet['pts']
            h.add_curves([n] * poils)
            self.poils = bpy.data.objects.new('cd_duvet', h)
            bpy.context.scene.collection.objects.link(self.poils)
            self.poils.parent = R
            h.materials.append(m_poil())
            t = np.linspace(0, 1, n)
            ra = .00019 * (1 - .85 * t ** 1.5)[None] * (.75 + .5 * self.duvet['h'])[:, None]
            a = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT')
            a.data.foreach_set('value', ra.astype(F).ravel())
            h.attributes.new('rose', 'FLOAT', 'CURVE').data.foreach_set('value', self.duvet['rose'])
        print('bête construite', round(time.time() - t0, 1), 's ;', len(self.plumes), 'plumes ;', self.nb_tri, 'triangles', flush=True)
        self.appliquer()

    def controles(self):
        return {k: float(self.R[k]) for k in K.REPOS}

    def appliquer(self, **force):
        c = self.controles()
        for k, v in force.items():
            self.R[k] = float(v)
            c[k] = float(v)
        bouger(self.corps, K.deformer(self.P, c))
        for n, (P, Q, t, te) in self.g['g'].items():
            bouger(self.grap[n], K.caroncule_pose(n, P, t, c))
        for o, (p, _) in zip(self.bouche, K.bouche(c)):
            bouger(o, p)
        gr = K.griffes()[0]
        for s, d in self.paire.items():
            bouger(d['sabot'], K.deformer(self.g['s'][0] * A(s, 1, 1), c))
            bouger(d['patte'], K.poser_patte(self.g['p'][0], c, s))
            bouger(d['griffes'], K.poser_patte(gr, c, s))
            for h in (True, False):
                bouger(d['lid', h], K.paupiere(c, s, h)[0])
            bouger(d['cils'], K.cils(c, s)[0])
            m = Matrix(K.matrice_oeil(c, s).tolist())
            d['oeil'].matrix_basis = m
            d['cornee'].matrix_basis = m
            bouger(d['moignon'], self.pl.moignon(c, s)[0])
        bouger(self.tire, K.tire_bouchon(c)[0])
        M = self.pl.matrices(c)
        for o, m in zip(self.plumes, M):
            o.matrix_basis = Matrix(m.tolist())
        if self.poils:
            h = self.poils.data
            h.attributes['position'].data.foreach_set('vector', U.duvet_pose(self.duvet, c).ravel())
            h.update_tag()
        if getattr(self, 'buee', None):
            self.buee.default_value = c['buee']
        return c


# ---------------------------------------------------------------- la vitrine

AZ_PLAQUE = 36


def vitrine(B, rayon=.650, haut=1.085, plinthe=.165):
    avance = .050                                   # il se tient un peu en avant : sa roue a besoin de place
    """Socle d'acajou, cloche, plaque gravée ; la buée est un contrôle du cochon-dinde."""
    import merveilles_outils as O
    par = bpy.data.objects.new('vitrine', None)
    bpy.context.scene.collection.objects.link(par)
    par.parent = B.R
    par.location = (0, avance, 0)
    lai = O.laiton()
    b = N('acajou')                                  # acajou verni au tampon, sombre et rouge
    v = b.vec(b.obj(), (2.2, 15, 15))
    f = b.bruit(v, 2.0, 7, .62, 1.1)
    b.pose(Base_Color=b.rampe(f, ((.32, (.020, .0045, .0025)), (.50, (.070, .0145, .0060)), (.70, (.150, .038, .0135)))),
           Roughness=.36, Coat_Weight=.65, Coat_Roughness=.07, Normal=b.relief(f, .10, .002))
    boi = b.m
    r = rayon
    O.tour(par, boi, [(r + .075, -plinthe), (r + .078, -plinthe + .012), (r + .078, -plinthe + .040), (r + .066, -plinthe + .050), (r + .070, -plinthe + .058),
                      (r + .058, -plinthe + .072), (r + .040, -plinthe + .092), (r + .030, -plinthe + .115), (r + .030, -.040), (r + .044, -.031), (r + .046, -.020),
                      (r + .036, -.010), (r + .020, -.006), (r + .018, -.0035), (r - .012, -.0030), (r - .016, -.0005), (0, -.0005)], 160)
    O.tore(par, lai, r + .004, .0045, (0, 0, .001), seg=160)
    zc = haut - r * .74
    prof = [(r, .0)] + [(r, zc * k / 8) for k in range(1, 9)] + [(r * math.cos(a), zc + (haut - zc) * math.sin(a)) for a in np.linspace(.06, math.pi / 2, 26)]
    prof[-1] = (0, haut)
    v = O.tour(par, O.verre(), prof, 128, fond=False)
    v.visible_shadow = False
    # la buée : une peau à l'intérieur du verre
    n = N('buee')
    o = n.obj()
    d = n.n('VectorMath', operation='DISTANCE')
    n.l(o, d.inputs[0])
    d.inputs[1].default_value = (-.06, -r + .03, .690)
    val = n.n('Value')
    B.buee = val.outputs[0]
    val.outputs[0].default_value = 0
    tache = n.math('SUBTRACT', n.math('MULTIPLY', val.outputs[0], 1.25), n.math('ADD', n.math('MULTIPLY', d.outputs['Value'], 4.3), n.math('MULTIPLY', n.bruit(o, 7, 4), .55)))
    f = n.borne(tache, .0, .75, 0, .42)
    f = n.math('MULTIPLY', f, n.borne(n.voro(o, 150), .0, .5, 1, .78))
    tr, mx = n.n('BsdfTransparent'), n.n('MixShader')
    n.pose(Base_Color=(.80, .84, .88), Roughness=.9, Subsurface_Weight=0.)
    tl, m2 = n.n('BsdfTranslucent'), n.n('MixShader')
    tl.inputs[0].default_value = (.85, .88, .92, 1)
    m2.inputs[0].default_value = .5
    n.l(n.b.outputs[0], m2.inputs[1])
    n.l(tl.outputs[0], m2.inputs[2])
    n.l(f, mx.inputs[0])
    n.l(tr.outputs[0], mx.inputs[1])
    n.l(m2.outputs[0], mx.inputs[2])
    n.l(mx.outputs[0], n.out.inputs[0])
    w = O.tour(par, n.m, [(a * .992, b * .995) for a, b in prof], 128, fond=False)
    w.visible_shadow = False
    # la plaque
    a = math.radians(AZ_PLAQUE)
    e = bpy.data.objects.new('plaque', None)
    bpy.context.scene.collection.objects.link(e)
    e.parent = par
    e.rotation_euler = (math.radians(-9), 0, a)
    e.location = (math.sin(a) * (r + .078), -math.cos(a) * (r + .078), -.080)
    O.boite(e, lai, (.300, .010, .078), (0, 0, 0), .003)
    for x in (-.136, .136):
        O.boule(e, O.vieux(), .0042, (x, -.006, 0), (1, .6, 1))
    grave = uni_('grave', (.030, .014, .006), .6)
    for t, z, c in (('Cochon-dinde', .0140, .0270), ('Empaillé.', -.0170, .0225)):
        cu = bpy.data.curves.new('texte', 'FONT')
        cu.offset = .0003
        cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y = t, c, .0006, 'CENTER', 'CENTER'
        x = bpy.data.objects.new('texte', cu)
        bpy.context.scene.collection.objects.link(x)
        x.parent = e
        x.location = (0, -.0056, z)
        x.rotation_euler = (math.pi / 2, 0, 0)
        cu.materials.append(grave)
    for o, (t, _) in zip(B.plumes, B.pl.liste):       # pas de roue fantôme dans la voûte du verre
        if t in ('rectrice', 'suscaudale', 'croupion'):
            o.visible_glossy = False
    return plinthe


# ---------------------------------------------------------------- les actions

IPS = 24
EMPAILLE = dict(roue=.58, lacet=-7, tangage=5, regard_x=-16, regard_z=5, paup_g=.30, paup_d=.30, souffle=.45, sourire=.3, oreille_g=0, oreille_d=0)
REFIGE = dict(EMPAILLE, roue=.70, lacet=2, tangage=1, roulis=5, oreille_g=24, sourire=.8, regard_x=-10, regard_z=10, paup_g=.18, paup_d=.30, souffle=.55, buee=.30, gland=-10)


def _lit(c, t):
    """Suite de (instant, valeur) amortie."""
    return S.courbe(t, c)


def _retient(t):
    c = dict(EMPAILLE)
    w = 2 * math.pi * t / 6
    c['souffle'] = .45 + .015 * math.sin(w) + .02 * _lit([(4.5, 0), (4.8, 1), (5.4, 0)], t)
    c['caroncule'] = 2.2 * _lit([(2.0, 0), (2.1, 1), (2.9, 0)], t) * math.sin(t * 26)
    c['frisson'] = .22 * _lit([(3.9, 0), (4.0, 1), (4.5, 0)], t)
    c['gland'] = 1.5 * math.sin(w * 2) * _lit([(0, 0), (1, 1), (5, 1), (6, 0)], t)
    c['groin'] = .25 * _lit([(5.0, 0), (5.08, 1), (5.2, 0), (5.28, .8), (5.45, 0)], t)
    c['t'] = t
    return c


def _coup_oeil(t):
    c = dict(EMPAILLE)
    a = _lit([(.10, 0), (.28, 1), (.95, 1), (1.12, 0)], t)
    c['regard_x'] = -16 + 52 * a
    c['regard_z'] = 5 - 9 * a
    c['paup_g'] = .30 + .14 * a + .5 * _lit([(1.16, 0), (1.22, 1), (1.32, 0)], t)
    c['paup_d'] = .30 + .14 * a + .5 * _lit([(1.16, 0), (1.22, 1), (1.32, 0)], t)
    c['sourcil'] = .5 * _lit([(.3, 0), (.5, 1), (.9, 1), (1.1, 0)], t)
    c['sourire'] = .3 + .25 * a
    c['caroncule'] = 2.0 * _lit([(.95, 0), (1.05, 1), (1.45, 0)], t) * math.sin(t * 30)
    c['t'] = t
    return c


def _craque(t):
    a, b = EMPAILLE, REFIGE
    c = {}
    for k in set(a) | set(b):                     # fond : de la pose de départ à la pose d'arrivée
        c[k] = a.get(k, K.REPOS[k]) + (b.get(k, K.REPOS[k]) - a.get(k, K.REPOS[k])) * lis(3.3, 4.3, np.float64(t))
    L = lambda *p: float(_lit(list(p), t))
    # il se retient…
    c['regard_x'] += L((0, 0), (.12, 50), (.55, 50), (.95, 46), (1.3, 20), (2.9, 10), (3.02, 46), (3.45, 46), (3.75, 0))
    c['regard_z'] += L((0, 0), (.12, -9), (3.0, -9), (3.05, -6), (3.5, -6), (3.8, 0))
    c['joues'] = L((.15, 0), (.55, 1), (1.00, 1.15), (1.16, 0), (1.7, .25), (3.0, .1), (3.2, .55), (3.6, .45), (4.2, 0))
    c['souffle'] += L((.1, 0), (.6, .4), (1.0, .5), (1.18, -.4), (1.6, .55), (3.0, .2), (3.15, .5), (4.2, 0))
    c['frisson'] = L((.35, 0), (.9, .7), (1.0, .8), (1.5, 1.), (2.6, .6), (3.02, 0), (3.5, 0), (3.7, .5), (4.3, 0))
    # il cligne deux fois, puis lâche tout
    cli = L((.58, 0), (.64, 1), (.72, 0), (.80, 1), (.90, 0))
    large = L((1.0, 0), (1.15, 1), (1.6, .2), (2.9, .1), (3.02, 1.15), (3.5, 1.15), (3.9, 0))
    yeux = L((1.55, 0), (1.75, .42), (2.75, .42), (2.95, 0))
    for k in ('paup_g', 'paup_d'):
        c[k] = min(1, max(-.12, c[k] + cli * .75 - large * .40 + yeux))
    c['sourcil'] = L((.1, 0), (.3, .5), (1.0, .4), (1.2, 1), (2.8, .7), (3.0, 1.4), (3.5, 1.3), (3.9, 0))
    c['gonfle'] = L((.9, 0), (1.45, 1.05), (2.8, .95), (3.05, .85), (3.3, .8), (4.1, 0))
    c['roue'] += L((.45, 0), (.98, -.12), (1.55, .46), (1.75, .42), (3.1, .42), (3.35, .28), (4.3, 0))
    c['aile'] = L((1.0, 0), (1.5, 1), (2.9, .9), (3.3, .8), (4.15, 0))
    c['tire'] = L((1.0, 1), (1.3, .62), (1.9, 1.08), (3.0, 1), (3.1, .8), (3.4, 1))
    c['corps_z'] = L((.3, 0), (.95, -.006), (1.3, .010), (1.8, .004), (3.2, .002), (4.2, 0))
    c['corps_tangage'] = L((.9, 0), (1.35, 3.5), (2.8, 3), (3.2, 2), (4.2, 0))
    # glouglou-groin
    g = L((1.55, 0), (1.72, 1), (2.75, 1), (2.95, 0))
    o = math.sin((t - 1.55) * 2 * math.pi * 5.2)
    c['machoire'] = L((1.05, 0), (1.15, .5), (1.4, .1), (3.0, 0)) + g * (.50 + .42 * o)
    c['tangage'] += L((.3, 0), (.95, -5), (1.3, 10), (2.8, 8), (3.05, -2), (3.6, 0)) + g * 2.6 * o
    c['lacet'] += L((1.0, 0), (1.5, 8), (2.8, 10), (3.05, 24), (3.5, 24), (4.1, 0))
    c['roulis'] = c.get('roulis', 0) + g * 4 * math.sin((t - 1.55) * 2 * math.pi * 2.6)
    am = L((1.05, 0), (1.3, 1), (2.9, 1), (3.5, 0))
    c['caroncule'] = L((.35, 0), (.9, 1), (1.1, 0)) * 2.5 * math.sin(t * 50) + am * 15 * math.sin((t - 1.55) * 2 * math.pi * 5.2 - .9)
    c['caroncule_x'] = am * 11 * math.sin((t - 1.55) * 2 * math.pi * 2.6 - .7)
    c['gland'] += am * 12 * math.sin((t - 1.55) * 2 * math.pi * 5.2 - 1.3)
    c['groin'] = g * .8 * math.sin((t - 1.55) * 2 * math.pi * 5.2 + 1.2) + L((.5, 0), (.6, .8), (.7, 0), (.8, .8), (.95, 0))
    for k, s in (('oreille_g', 1), ('oreille_d', -1)):
        c[k] += L((.2, 0), (.9, -10), (1.25, 16), (1.7, 4), (2.9, 0), (3.02, -20), (3.5, -18), (4.0, 0)) + g * 7 * math.sin((t - 1.55) * 2 * math.pi * 2.6 + s)
    c['sourire'] += L((1.3, 0), (1.7, .7), (2.8, .7), (3.05, -.3), (4.2, 0))
    c['buee'] = max(c.get('buee', 0), 0) * 0 + L((1.05, 0), (1.3, .35), (1.6, .30), (2.8, 1.0), (3.4, .95), (5, .30 / .3 * .55))
    c['t'] = t
    return c


def _promenade(t):
    T = 1.2
    p = t / T
    w = 2 * math.pi * p
    c = dict(roue=.62 + .035 * math.sin(w), souffle=.3 + .15 * math.sin(w), regard_x=8 * math.sin(w), regard_z=0, paup_g=.30, paup_d=.30, sourire=.5)
    st = .60                                              # part du pas au sol
    for k, ph, pas, lv in (('avg', 0., .115, .042), ('ard', .04, .125, .062), ('avd', .5, .115, .042), ('arg', .54, .125, .062)):
        u = (p + ph) % 1
        if u < st:
            y, z = -pas / 2 + pas * u / st, 0
        else:
            v = (u - st) / (1 - st)
            y = pas / 2 - pas * (v * v * (3 - 2 * v))
            z = lv * math.sin(math.pi * v) ** .9
        c[k + '_y'], c[k + '_z'] = y, z
    c['corps_z'] = -.004 + .0065 * math.cos(2 * w + .5)
    c['corps_roulis'] = 4.5 * math.sin(w + .5)             # le dandinement
    c['corps_x'] = -.010 * math.sin(w + .5)
    c['corps_lacet'] = 3.5 * math.cos(w + .3)
    c['corps_tangage'] = 1.0 * math.sin(2 * w)
    c['tangage'] = -3 + 6.5 * math.cos(2 * w + 1.0)         # le cou du dindon bat la mesure
    c['lacet'] = -3.0 * math.cos(w + .3)
    c['roulis'] = -4.0 * math.sin(w + .5)
    c['caroncule'] = 9 * math.cos(2 * w - .2)
    c['caroncule_x'] = -9 * math.sin(w - .2)
    c['gland'] = 7 * math.cos(2 * w - .5)
    c['oreille_g'] = 7 * math.sin(2 * w + .4)
    c['oreille_d'] = 7 * math.sin(2 * w + .9)
    c['aile'] = .06 + .05 * math.cos(2 * w)
    c['tire'] = .95 + .10 * math.sin(2 * w)
    c['gonfle'] = .05
    c['t'] = t
    return c


ACTIONS = {'retient': (_retient, 6., True), 'coup_oeil': (_coup_oeil, 1.5, False), 'craque': (_craque, 5., False), 'promenade': (_promenade, 1.2, True)}


def etat(nom, t):
    c = dict(K.REPOS)
    c.update({k: float(v) for k, v in ACTIONS[nom][0](t).items()})
    return c


def poser_actions(B):
    """Les quatre actions en images clés sur les propriétés du vide racine (24 i/s)."""
    R = B.R
    R.animation_data_create()
    for nom, (f, duree, boucle) in ACTIONS.items():
        a = bpy.data.actions.new(nom)
        a.use_fake_user = True
        R.animation_data.action = a
        n = round(duree * IPS)
        for i in range(n + 1):
            c = etat(nom, (i % n if boucle else i) / IPS)
            for k, v in c.items():
                R[k] = v
                R.keyframe_insert('["%s"]' % k, frame=i + 1)
    return list(ACTIONS)


def brancher(B):
    """Chaque changement d'image rejoue la pose (aperçu comme rendu)."""
    def suit(scene, dg=None):
        B.appliquer()
    bpy.app.handlers.frame_change_post.append(suit)


# ---------------------------------------------------------------- scène et vues

VUES = {  # azimut (vers sa gauche), hauteur, cible, largeur cadrée, focale
    'portrait': (38, 7, (.025, .0, .478), 1.11, 85),
    'tete': (33, 2, (.0, -.315, .640), .50, 100),
    'profil': (90, 4, (0, -.02, .490), 1.24, 85),
    'face': (0, 4, (0, 0, .490), 1.24, 85),
    'marche': (58, 7, (0, .03, .455), 1.30, 85),
    'dos': (205, 14, (0, 0, .490), 1.24, 85),
    'flanc': (70, 14, (.10, .02, .460), .52, 100),
    'cloche': (36, 6, (0, .050, .455), 1.62, 85),
}


def scene(px, spp):
    s = bpy.context.scene
    S._regler(s)
    s.render.resolution_x = s.render.resolution_y = px
    s.cycles.samples = spp
    s.cycles.max_bounces = 8
    s.cycles.transparent_max_bounces = 24
    s.cycles.transmission_bounces = 6
    s.render.use_persistent_data = False
    try:
        s.cycles_curves.shape = 'RIBBONS'
    except Exception as e:
        print(e)
    return s


def studio(s, R=.62, sol=0., env=1., cle=1.05, contre=.56):
    so = S._sol(s, Vector((0, 0, .45)), sol, R) if sol is not None else None
    S._monde(s, env)
    S._lampes(s, Vector((0, 0, .47)), R, dict(cle=cle, contre=contre), so)
    return so


def camera(s, vue, B, **k):
    az, el, cible, l, foc = VUES[vue]
    for n, v in k.items():
        az, el, cible, l, foc = [v if n == m else w for m, w in zip(('az', 'el', 'cible', 'l', 'foc'), (az, el, cible, l, foc))]
    B.R.rotation_euler = (0, 0, -math.radians(az))      # c'est lui qui tourne : la lumière reste
    c = s.camera
    if c is None:
        c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        s.collection.objects.link(c)
        s.camera = c
    c.data.lens, c.data.sensor_width = foc, 36
    e = math.radians(el)
    v = Vector((0, -math.cos(e), math.sin(e)))
    d = l / 2 / (18 / foc)
    bpy.context.view_layer.update()
    c.location = B.R.matrix_world @ Vector(cible) + v * d
    c.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
    c.data.clip_start, c.data.clip_end = .05, 60


def rendre(s, f):
    t = time.time()
    brut = f + '.brut.png'
    s.render.filepath = brut
    bpy.ops.render.render(write_still=True)
    S._finir(brut, f, s.render.resolution_x)
    os.remove(brut)
    print(os.path.basename(f), round(time.time() - t, 1), 's', flush=True)


def mosaique(fs, sortie, col):
    from PIL import Image
    ims = [Image.open(f).convert('RGB') for f in fs]
    w = ims[0].width
    m = Image.new('RGB', (col * w, w * ((len(ims) + col - 1) // col)))
    for i, im in enumerate(ims):
        m.paste(im, ((i % col) * w, (i // col) * w))
    m.save(sortie, quality=90)


def main(argv):
    opt = dict((a[2:].split('=', 1) + [''])[:2] for a in argv if a.startswith('--'))
    px, spp = int(opt.get('px') or 420), int(opt.get('spp') or 24)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = scene(px, spp)
    B = Bete(int(opt.get('poils') or 70000))
    ou = opt.get('sortie') or os.path.join(os.path.dirname(ICI), 'merveilles', 'cochon-dinde')
    os.makedirs(ou, exist_ok=True)
    nom = opt.get('nom', '')
    vues = (opt.get('vues') or opt.get('vue') or 'portrait').split(',')
    cloche = 'cloche' in vues or 'cloche' in opt
    plinthe = vitrine(B) if cloche else 0.
    sol = studio(s, sol=-plinthe)
    if 'blend' in opt:
        print('actions :', poser_actions(B))
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(opt['blend']))
        return
    if opt.get('action'):
        f, duree, boucle = ACTIONS[opt['action']]
        n = int(opt.get('images') or 12)
        fs = []
        ts = eval('[' + opt['instants'] + ']') if opt.get('instants') else [duree * i / (n if boucle else n - 1) for i in range(n)]
        for i, t in enumerate(ts):
            g = os.path.join(ou, '%s%s-%02d.png' % (nom, opt['action'], i))
            fs.append(g)
            if 'reprise' in opt and os.path.exists(g):
                continue
            B.appliquer(**etat(opt['action'], t))
            camera(s, vues[0], B)
            rendre(s, g)
        mosaique(fs, os.path.join(ou, nom + opt['action'] + '.jpg'), int(opt.get('col') or 4))
        return
    c = eval('dict(' + opt.get('ctrl', '') + ')')
    for v in vues:
        B.appliquer(**dict(K.REPOS, **dict(EMPAILLE if v == 'cloche' or 'empaille' in opt else {}, **c)))
        if cloche:                                    # la vitrine ne sert qu'à la vue « cloche »
            for o in bpy.data.objects['vitrine'].children_recursive:
                o.hide_render = v != 'cloche'
            sol.location.z = -plinthe if v == 'cloche' else -.001
        camera(s, v, B)
        rendre(s, os.path.join(ou, nom + v + '.png'))


if __name__ == '__main__':
    a = sys.argv
    main(a[a.index('--') + 1:] if '--' in a else a[1:])
