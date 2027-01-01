"""Objets propres au salon du feu : cadres monumentaux sculptés, lampe à lave (cotes du module), voilages, coussins brodés, lustre de bois
mués, bouquet, pantoufles, pouf, plaid, flammes d'aperçu, trophée d'attente. Mêmes conventions que objets.py : mètres, face vers -Y, origine au sol ou au mur."""
import os, sys, math, random
import numpy as np, bpy
from mathutils import Vector as V, noise
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import objets as O, objets_matieres as M, mobilier as MB, mobilier2 as MB2, matieres as MA
PI, TAU = math.pi, math.tau
IMG = os.environ.get('SALON_IMAGES', '')
def image(nom): f = os.path.join(IMG, nom); return f if IMG and os.path.exists(f) else None

# ------------------------------------------------------------ matières
def _mat(nom, faire):
    m = bpy.data.materials.get(nom)
    return m or faire(nom)
def m_toile(chemin):
    """Huile vernie : craquelures fines, léger relief de pâte ; un souffle d'émission pour que la peinture se lise dans l'ombre."""
    def f(nom):
        n = MA.N(nom); im = bpy.data.images.load(chemin, check_existing=True); uv = n('TexCoord', 2); t = n('TexImage', _image=im, _extension='EXTEND', Vector=uv)
        c = n('TexVoronoi', _feature='DISTANCE_TO_EDGE', Vector=uv, Scale=85.); cr = n.rampe(c, (0, .72), (.035, 1)); col = n.mele(1., t, cr, 'MULTIPLY')
        n.p(Base_Color=col, Roughness=.46, Specular_IOR_Level=.3, Coat_Weight=.18, Coat_Roughness=.22, Emission_Color=col, Emission_Strength=.0, Normal=n.relief(n.bruit(uv, 160., 3.), .12, .002)); return n.m
    return _mat('huile-' + os.path.basename(chemin), f)
def m_textile(chemin, nom, rug=.95, sheen=.3):
    def f(nom):
        n = MA.N(nom); im = bpy.data.images.load(chemin, check_existing=True); uv = n('TexCoord', 2); t = n('TexImage', _image=im, Vector=uv); g = n.bruit(uv, 420., 2.)
        n.p(Base_Color=n.mele(.5, t, n.rampe(g, (.25, .7), (.75, 1.25)), 'MULTIPLY'), Roughness=rug, Sheen_Weight=sheen, Normal=n.relief(g, .35, .004)); return n.m
    return _mat(nom, f)
def m_voile(nom='voile'):
    """Mousseline : on voit au travers, les plis s'épaississent de biais, semis de brins d'argent."""
    def f(nom):
        n = MA.N(nom); uv = n('TexCoord', 2); lw = n('LayerWeight', 1, Blend=.35); w = n('TexWave', Vector=n.fois(uv, (3., 5., 1.)), _bands_direction='DIAGONAL', Scale=1.6, Distortion=6., Detail=2.); motif = n.rampe(w, (.62, 0), (.70, 1))
        d = n('BsdfDiffuse', Color=(.62, .72, .80)); tr = n('BsdfTranslucent', Color=(.55, .68, .80)); e = n('MixShader', i0=.55, i1=d, i2=tr); t = n('BsdfTransparent', Color=(.97, .98, 1.))
        a = n.math('ADD', .17, n.math('ADD', n.math('MULTIPLY', lw, .55), n.math('MULTIPLY', motif, .16)), borne=True); n.t.links.new(n('MixShader', i0=a, i1=t, i2=e), n.sortie.inputs[0]); return n.m
    return _mat(nom, f)
def m_cire_lave(nom='cire_lave'):
    """Cire de la palette du module (rouge orangé, chaude et jaune vers l'ampoule) ; coord. objet z de 0 (bas) à 1 (haut)."""
    def f(nom):
        n = MA.N(nom); z = n.attr('lueur'); c = n.rampe(z, (0, (1., .56, .14)), (.16, (1., .24, .035)), (.55, (.85, .07, .008)), (1, (.55, .03, .004)))
        fr = n('LayerWeight', 1, Blend=.4); n.p(Base_Color=(.5, .04, .01), Roughness=.35, Emission_Color=c, Emission_Strength=n.math('MULTIPLY', n.rampe(z, (0, 1.), (1, .36)), n.math('ADD', 1.5, n.math('MULTIPLY', fr, 1.6)))); return n.m
    return _mat(nom, f)
def m_liquide(nom='liquide_lave'):
    def f(nom):
        n = MA.N(nom); z = n.attr('lueur'); fr = n('LayerWeight', 1, Blend=.5); t = n('BsdfTransparent', Color=(1., .62, .34)); g = n('BsdfGlossy', Color=(1., .9, .8), Roughness=.04)
        e = n('Emission', Color=n.rampe(z, (0, (1., .30, .04)), (.5, (.72, .09, .012)), (1, (.38, .03, .006))), Strength=n.rampe(z, (0, .55), (1, .14)))
        a = n('MixShader', i0=n.math('MULTIPLY', n.math('POWER', fr, 3.), .5), i1=t, i2=g); n.t.links.new(n('AddShader', i0=a, i1=e), n.sortie.inputs[0]); return n.m
    return _mat(nom, f)
def m_flamme(nom='flamme_apercu', force=7., froid=False):
    """Cartes de feu (aperçus seulement : dans l'appareil la flamme est vivante). uv : x en travers, y en hauteur."""
    def f(nom):
        n = MA.N(nom); uv = n('TexCoord', 2); ob = n('ObjectInfo', 5); x = n('SeparateXYZ', 0, Vector=uv); y = n('SeparateXYZ', 1, Vector=uv)
        b = n('TexNoise', 1, Vector=n('CombineXYZ', X=n.math('MULTIPLY', x, 2.2), Y=n.math('MULTIPLY', y, 1.5), Z=n.math('MULTIPLY', ob, 40.)), Scale=1.6, Detail=4., Roughness=.55)
        bx = n('SeparateXYZ', 0, Vector=b); k = n.math('ABSOLUTE', n.math('ADD', n.math('SUBTRACT', x, .5), n.math('MULTIPLY', n.math('SUBTRACT', bx, .5), n.math('MULTIPLY', y, 1.25))))
        larg = n.rampe(y, (0, .34), (.14, .46), (.5, .24), (1, .0)); d = n.math('DIVIDE', k, n.math('MAXIMUM', larg, .002)); m = n.rampe(d, (.30, 1), (1., 0), lin=False)
        st = n.rampe(n.bruit(n('CombineXYZ', X=n.math('MULTIPLY', x, 9.), Y=n.math('MULTIPLY', y, 2.2), Z=n.math('MULTIPLY', ob, 90.)), 1.), (.30, .35), (.68, 1.2)); m = n.math('MULTIPLY', m, n.math('MULTIPLY', st, n.rampe(y, (.0, .2), (.07, 1), (.75, .75), (1, 0))))
        q = n.math('MULTIPLY', m, n.rampe(y, (0, 1), (1, .55))); c = n.rampe(q, (0, (.01, .10, .75)), (.35, (.03, .42, 1.)), (.72, (.12, .85, .95)), (1, (.60, 1., .92))) if froid else n.rampe(q, (0, (.75, .06, .003)), (.35, (1., .22, .015)), (.72, (1., .48, .065)), (1, (1., .74, .24)))
        n.t.links.new(n('AddShader', i0=n('BsdfTransparent'), i1=n('Emission', Color=c, Strength=n.math('MULTIPLY', m, force))), n.sortie.inputs[0]); return n.m
    return _mat(nom + ('_froide' if froid else ''), f)
def m_vitre(nom='vitre_f'):
    """Grands carreaux : presque rien, un reflet du feu quand on regarde de biais."""
    n = MA.N(nom); g = n('BsdfGlossy', Color=(.85, .92, 1.), Roughness=.06); t = n('BsdfTransparent', Color=(.97, .98, .99)); n.t.links.new(n('MixShader', i0=n.math('MULTIPLY', n.math('POWER', n('LayerWeight', 1, Blend=.5), 3.), .22), i1=t, i2=g), n.sortie.inputs[0]); return n.m

# ------------------------------------------------------------ cadres monumentaux
def grand_cadre(toile=None, largeur=4.8, hauteur=3.2, bord=.30, graine=1, theme='chene'):
    """Cadre de bois doré, trois moulures, feuilles de chêne et glands sur les côtés, volutes aux angles, cartouche vide en bas. Origine au mur, au centre."""
    g = random.Random(graine); R = O._racine('grand_cadre'); vo, oc = M.metal('vieilor', .34), M.metal('or', .26); bo = M.bois('noyer', 'x'); a, b, e = largeur / 2, hauteur / 2, bord
    sec = [(-.03, .035), (.0, .060), (.05 * e, .066), (.10 * e, .050), (.16 * e, .050), (.20 * e, .078), (.27 * e, .086), (.34 * e, .074), (.38 * e, .058), (.55 * e, .070), (.70 * e, .100), (.76 * e, .135), (.84 * e, .150), (.92 * e, .138), (.97 * e, .100), (e, .096), (1.05 * e, .06), (1.05 * e, 0), (-.03, 0)]
    def anneau(mat, s, nom):
        v, f = [], []; n = len(s)
        for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            for d, y in s: v.append((sx * (a + d), -y, sz * (b + d)))
        for k in range(4):
            for i in range(n - 1): p, q = k * n + i, ((k + 1) % 4) * n + i; f.append((p, q, q + 1, p + 1))
        O._maille(nom, v, f, mat, R, angle=28)
    anneau(vo, sec[:9], 'moulure_dedans'); anneau(bo, sec[8:11], 'gorge'); anneau(vo, sec[10:], 'moulure_dehors')
    # perles sur l'arête intérieure
    P = []
    for p, q in (((-a, -b), (a, -b)), ((a, -b), (a, b)), ((a, b), (-a, b)), ((-a, b), (-a, -b))):
        L = math.hypot(q[0] - p[0], q[1] - p[1]); m = int(L / .055)
        for i in range(m): t = (i + .5) / m; x, z = p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t; P.append((x + (.13 * e if abs(abs(x) - a) < 1e-6 else 0) * (1 if x > 0 else -1), -.056, z + (.13 * e if abs(abs(z) - b) < 1e-6 else 0) * (1 if z > 0 else -1), .016))
    MB2._cailloux(R, oc, P, 1)
    # rameaux de chêne dans la gorge : partent du milieu de chaque côté vers les angles
    F, T, B = [], [], []; w = .55 * e
    def rameau(o, d, n_, L):
        o, d, n_ = V(o), V(d), V(n_); m = max(4, int(L / .155)); pts = []
        for i in range(m + 1): t = i / m; pts.append(o + d * L * t + n_ * (math.sin(i * 1.9) * .018) + V((0, -.105, 0)))
        T.append((pts, [.016, .012, .006], m * 3))
        for i in range(m):
            p = pts[i]; s = 1 if i % 2 else -1; F.append((p, d * .8 + n_ * s * .75 + V((0, -.16, 0)), (0, -1, 0), e * g.uniform(.58, .74), e * g.uniform(.36, .46), .30, True))
            if i % 3 == 1: q = p - n_ * s * e * .16 + d * .03 + V((0, -.020, 0)); B.append((*q, .024)); B.append((*(q + d * .022), .019))
    for s in (-1, 1):
        for sz in (-1, 1): rameau((0, 0, sz * (b + w)), (s, 0, 0), (0, 0, sz), a * .93); rameau((s * (a + w), 0, 0), (0, 0, sz), (s, 0, 0), b * .90)
    # angles : coquille de feuilles et deux volutes
    for sx in (-1, 1):
        for sz in (-1, 1):
            c = V((sx * (a + w), -.135, sz * (b + w))); q = math.atan2(sz, sx)
            for i in range(7): t = q + (i - 3) * .42; F.append((c, (math.cos(t), -.10, math.sin(t)), (0, -1, 0), e * (.95 - .07 * abs(i - 3)), e * .46, .32, True))
            B.append((*c, e * .17))
            for k in (-1, 1): a0 = q + k * 2.2; T.append(([c + V((math.cos(a0 + k * u * 4.2) * e * .52 * (1 - u * .8) + math.cos(a0) * e * .34, -.02 - .02 * u, math.sin(a0 + k * u * 4.2) * e * .52 * (1 - u * .8) + math.sin(a0) * e * .34)) for u in [i / 9 for i in range(10)]], [e * .075, e * .055, e * .03], 26))
    # fronton : cor de chasse, d'où sort un bouquet de feuilles ; en bas, un cartouche sans texte
    z = b + e * .95; c = V((0, -.13, z)); k = e * 1.15
    T.append(([c + V((math.cos(t) * k * .62, -.03 * math.sin(t / 2), math.sin(t) * k * .50 + k * .42)) for t in [(-.35 + i * .22) * PI for i in range(13)]], [e * .05, e * .06, e * .10], 40))
    for i in range(9): t = PI * (i / 8); F.append((c + V((0, .02, k * .1)), (math.cos(t), -.08, .30 + math.sin(t) * .9), (0, -1, 0), e * (.9 + .35 * math.sin(t)), e * .46, .3, True))
    O._tour(R, oc, [(.001, 0), (.16 * k, .002), (.20 * k, .018), (.17 * k, .030), (.14 * k, .022), (.001, .040)], 28, (0, -.11, -(b + w)), (1.9, 1, 1), 'cartouche', rot=(PI / 2, 0, 0))
    for s in (-1, 1): O._sphere(R, vo, e * .10, (s * .46 * k, -.14, -(b + w)), 14, 8)
    MB2._lot(R, vo, T, 8, 'volutes'); MB2._feuillage(R, vo, F, 'feuilles'); MB2._cailloux(R, oc, B, 2)
    # la toile, un peu détendue
    n_ = 14; m = m_toile(toile) if toile else MA.toile('toile_attente'); im = bpy.data.images.load(toile, check_existing=True) if toile else None; r = (im.size[0] / im.size[1]) / (largeur / hauteur) if im else 1.; cu, cv = (1, r) if r < 1 else (1 / r, 1)
    MB._grille(R, m, lambda u, v: V(((u - .5) * (largeur + .05), -.030 + .010 * math.sin(u * PI) * math.sin(v * PI), (v - .5) * (hauteur + .05))), n_, n_, 'toile', uv=lambda u, v: (.5 + (u - .5) * cu, .5 + (v - .5) * cv))
    return R

def tapisserie(toile=None, largeur=3., hauteur=2., graine=1):
    """Grande tapisserie à franges pendue à une tringle : plis verticaux lents."""
    g = random.Random(graine); R = O._racine('tapisserie'); la, bo = M.metal('vieilor', .3), M.bois('noyer', 'x'); a, b = largeur / 2, hauteur / 2
    f = lambda u, v: V(((u - .5) * largeur, -.09 - .030 * math.sin(u * 17 + 1.5 * v) * (1.15 - v) - .02 * math.sin(u * 7 + 2), (v - .5) * hauteur - .015 * math.sin(u * PI) * (1 - v)))
    MB._grille(R, m_textile(toile, 'tapisserie-' + os.path.basename(toile)) if toile else MA.toile('toile_attente'), f, 60, 24, 'tapisserie', uv=lambda u, v: (u, v))
    or_ = M.uni('frange', (.62, .34, .06), .42, .35, .3, 60); MB2._lot(R, or_, [([f(i / 90, 0), f(i / 90, 0) + V((g.uniform(-.008, .008), g.uniform(-.006, .006), -.11))], .0055, 2) for i in range(91)], 4, 'franges')
    O._tube(R, bo, [(-a - .14, -.09, b + .03), (a + .14, -.09, b + .03)], .030, 2, 14); [O._sphere(R, la, .058, (s * (a + .17), -.09, b + .03), 16, 10) for s in (-1, 1)]
    for i in range(int(largeur / .3)): x = -a + .12 + i * (largeur - .24) / (int(largeur / .3) - 1); O._anneau(R, la, .036, .012, .008, (x, -.09, b + .03), (0, PI / 2, 0), 20)
    return R

# ------------------------------------------------------------ la lampe à lave du module (mêmes profils que lave-rendu.js : G.baseR, glassR, capR)
def _mix(a, b, t): return a + (b - a) * max(0., min(1., t))
def _ss(a, b, x): t = max(0., min(1., (x - a) / (b - a))); return t * t * (3 - 2 * t)
def _base(y): lo = _mix(.415, .214, y / .6); up = _mix(.214, .391, (y - .6) / .305); r = lo + (up - lo) * _ss(.555, .645, y); return r + .0048 * math.exp(-((y - .016) * 75) ** 2) + .0052 * math.exp(-((y - .892) * 85) ** 2) - .0022 * math.exp(-((y - .6) * 110) ** 2)
def _verre(y): t = max(0., min(1., (y - .88) / 1.62)); return .376 * (1 - t) + .228 * t + .042 * math.sin(max(t, 1e-4) ** .58 * PI) - .018 * (1 - t) ** 7
def _verre_i(y): t = max(0., min(1., (y - .88) / 1.62)); return max(.08, _verre(y) - (.025 * (1 - t) + .021 * t + .006 * (1 - t) ** 4))
def _chapeau(y): t = max(0., min(1., (y - 2.485) / .465)); return .237 + (.168 - .237) * t + .0036 * math.exp(-(t * 24) ** 2)
def lampe_lave(graine=1, taille=.84):
    """La lampe du module, en vrai : socle en sablier et chapeau de métal tourné, verre effilé, cire rouge et liquide ambre. Hauteur `taille`."""
    R = O._racine('lampe_lave'); k = taille / 2.95; S = 72; alu = M.uni('alu_tourne', (.83, .74, .60), .22, 1., .0, 30)
    y = np.linspace(0, .905, 46); O._tour(R, alu, [(.001, 0)] + [(_base(q) * k, q * k) for q in y] + [(.34 * k, .905 * k), (.33 * k, .88 * k)], S, nom='socle', angle=60)
    y = np.linspace(2.485, 2.95, 12); O._tour(R, alu, [(.20 * k, 2.485 * k)] + [(_chapeau(q) * k, q * k) for q in y] + [(.155 * k, 2.962 * k), (.001, 2.965 * k)], S, nom='chapeau', angle=50)
    y = np.linspace(.88, 2.5, 44); o = O._tour(R, _mat('verre_lave', MA.verre_mince), [(_verre(q) * k, q * k) for q in y], S, nom='verre', fond=False, angle=80); o.visible_shadow = False
    y = np.linspace(.915, 2.435, 40); pr = [(.001, .915 * k)] + [((_verre_i(q) - .004) * k, q * k) for q in y] + [(.001, 2.44 * k)]; o = O._tour(R, m_liquide(), pr, S, nom='liquide', fond=False, angle=80); o.visible_shadow = False; o.lightgroup = 'lampe'
    a = o.data.attributes.new('lueur', 'FLOAT', 'POINT'); a.data.foreach_set('value', [(v.co.z / k - .915) / 1.52 for v in o.data.vertices])
    # la cire : un bassin au fond, une colonne qui s'étire, des gouttes
    mb = bpy.data.metaballs.new('cire_lave'); mb.resolution = mb.render_resolution = .016; mb.threshold = .55; ob = bpy.data.objects.new('cire_lave', mb); bpy.context.scene.collection.objects.link(ob)
    def goutte(x, y_, z, r, sz=1.): e = mb.elements.new(type='ELLIPSOID'); e.co = (x * k * 1, y_ * k, z * k); e.radius = r * k * 1.55; e.size_x = e.size_y = 1.; e.size_z = sz; e.stiffness = 2.
    for x, y_, z, r, s in ((0, 0, .98, .33, .42), (.05, .03, 1.16, .20, .9), (.07, .02, 1.34, .135, 1.3), (-.15, .06, 1.48, .135, 1.05), (.10, -.06, 1.74, .155, 1.0), (-.08, .05, 1.97, .085, 1.0), (.03, .0, 2.16, .135, .95), (-.10, -.05, 1.25, .07, 1.), (.11, .04, 2.34, .075, .8), (-.05, 0, 2.40, .12, .5)): goutte(x, y_, z, r, s)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); bpy.data.objects.remove(ob); me.materials.clear(); me.materials.append(m_cire_lave()); me.shade_smooth()
    o = O._attacher(O._lier(bpy.data.objects.new('cire', me)), R); o.lightgroup = 'lampe'; a = me.attributes.new('lueur', 'FLOAT', 'POINT'); a.data.foreach_set('value', [max(0, min(1, (v.co.z / k - .915) / 1.52)) for v in me.vertices])
    O._lampe_point(R, (0, 0, 1.15 * k), 8., (1., .22, .035), 'lampe', .07); O._lampe_point(R, (0, 0, 1.9 * k), 5., (1., .14, .02), 'lampe', .07)
    return R

def cire_echappee(graine=5):
    """En rêve la cire a quitté la lampe : des gouttes de lumière rouge montent en spirale autour d'elle."""
    g = random.Random(graine); R = O._racine('cire_echappee'); m = m_cire_lave()
    for i in range(15):
        a = i * 1.05; z = .15 + i * .105; r = .20 + .055 * i * g.uniform(.7, 1.1); q = g.uniform(.022, .060) * (1.25 - i / 22); o = O._sphere(R, m, q, (math.cos(a) * r, math.sin(a) * r, z), 28, 16, (1, 1, g.uniform(1., 1.5)), 'goutte'); o.lightgroup = 'lampe'
        at = o.data.attributes.new('lueur', 'FLOAT', 'POINT'); at.data.foreach_set('value', [.25 + .5 * i / 15] * len(o.data.vertices))
    return R

# ------------------------------------------------------------ étoffes
def voilage(graine=1, largeur=1.5, hauteur=5.6, souffle=1.3, cote=1, reve=False):
    """Grand voile pendu (origine au sol, tringle en haut) qu'un courant d'air gonfle vers la pièce (-Y) et emporte de côté."""
    g = random.Random(graine); R = O._racine('voilage'); f0 = g.uniform(0, 6)
    def f(u, v):
        h = 1 - v; w = largeur * (1 - .34 * math.sin(h * PI * .85)); x = (u - .5) * w; s = h ** 1.7; pli = .055 * math.sin(u * 34 + f0 + 1.4 * math.sin(h * 4)) * (1 - .35 * h) + .03 * math.sin(u * 13 + h * 3)
        b = souffle * s * (1 + .35 * math.sin(h * 6.5 + f0 + u * 2.)) ; return V((x + cote * (.95 * s * souffle * .55 + .16 * math.sin(h * 7 + f0) * h), -.10 - pli - b * .62, hauteur * (1 - h * (1 - .10 * souffle * s)) + .10 * math.sin(h * 8 + u * 5 + f0) * s))
    o = MB._grille(R, m_voile(), f, 150, 60, 'voile', uv=lambda u, v: (u * largeur, v * hauteur)); o.data.shade_smooth()
    if reve:      # il est tenu par le bas et flotte vers le plafond
        for q in o.data.vertices: q.co.z = hauteur * 1.02 - q.co.z
        o.data.flip_normals()
    return R
def coussin_brode(motif=0, taille=.48, graine=1, pen=0.):
    """Coussin au petit point : motif 0 à 3 dans coussins.png ; couché sur le dos, `pen` le redresse (radians)."""
    g = random.Random(graine); R = O._racine('coussin_brode'); im = image('coussins.png'); m = m_textile(im, 'coussins') if im else M.uni('coussin_attente', (.3, .14, .05), .9); dos = M.velours('vert' if motif % 2 else 'rouge'); u0, v0 = (motif % 2) * .5, .5 - (motif // 2) * .5; l = taille / 2; c, s = math.cos(pen), math.sin(pen)
    def f(sg):
        def h(u, v):
            x, y = u * 2 - 1, v * 2 - 1; e = max(0., (1 - x ** 4) * (1 - y ** 4)) ** .42 * taille * .17; X, Y, Z = x * l * (1 - .08 * (1 - y * y)), y * l * (1 - .08 * (1 - x * x)), sg * e + .008 * noise.noise(V((x * 2, y * 2, graine * 3.)))
            return V((X, Y * c + Z * -s, Y * s + Z * c + l * s + taille * .10 * c))
        return h
    MB._grille(R, m, f(1), 24, 24, 'face', uv=lambda u, v: (u0 + .012 + u * .476, v0 + .012 + v * .476)); MB._grille(R, dos, f(-1), 24, 24, 'dos')
    t = [i / 40 for i in range(40)]; bord = [f(1)(u, 0) for u in t] + [f(1)(1, u) for u in t] + [f(1)(1 - u, 1) for u in t] + [f(1)(0, 1 - u) for u in t]; v_, f_ = [], []; O._tube_data(v_, f_, bord + bord[:1], .009, 6, False); O._maille('cordon', v_, f_, M.metal('vieilor', .5), R)
    for p in (bord[0], bord[40], bord[80], bord[120]): MB2._lot(R, M.uni('frange', (.62, .34, .06), .42, .35, .3, 60), [([p, p + V((g.uniform(-.02, .02), g.uniform(-.02, .02) - .01, -.055))], .004, 2) for _ in range(9)], 4, 'gland')
    return R
def plaid(graine=1, largeur=.62, chute=.85):
    """Couverture jetée sur un accoudoir : tombe des deux côtés, franges. Origine sur l'accoudoir, chute devant selon -Y."""
    g = random.Random(graine); R = O._racine('plaid')
    def m(nom):
        n = MA.N(nom); uv = n('TexCoord', 2); x, y = n('SeparateXYZ', 0, Vector=uv), n('SeparateXYZ', 1, Vector=uv); a = n('TexWave', Vector=uv, _bands_direction='X', Scale=3.2); b = n('TexWave', Vector=uv, _bands_direction='Y', Scale=3.2); c = n.mele(n.rampe(a, (.45, 0), (.5, 1)), (.045, .075, .10), (.16, .20, .22)); c = n.mele(n.math('MULTIPLY', n.rampe(b, (.45, 0), (.5, 1)), .5), c, (.34, .20, .075)); g_ = n.bruit(uv, 260., 2.)
        n.p(Base_Color=n.mele(.6, c, n.rampe(g_, (.25, .6), (.75, 1.3)), 'MULTIPLY'), Roughness=.97, Sheen_Weight=.5, Normal=n.relief(g_, .5, .005)); return n.m
    L = chute * 1.5
    def f(u, v):
        s = (v - .35) * L; r = .12; x = (u - .5) * largeur * (1 + .12 * abs(s)); p = .020 * math.sin(u * 15 + s * 3) * min(1, abs(s) * 3)
        if abs(s) < r * PI / 2: a = s / r; return V((x, -r * math.sin(a), r * math.cos(a) - r + .012))
        q = abs(s) - r * PI / 2; sg = 1 if s > 0 else -1; return V((x + .03 * math.sin(q * 5), -sg * (r + .01 + p + .05 * q), -r - q))
    MB._grille(R, _mat('plaid', m), f, 40, 60, 'plaid', uv=lambda u, v: (u, v * L / largeur)); fr = M.uni('frange_laine', (.30, .24, .15), .95)
    MB2._lot(R, fr, [([f(i / 30, v), f(i / 30, v) + V((g.uniform(-.01, .01), g.uniform(-.01, .01), -.075))], .0042, 2) for i in range(31) for v in (0, 1)], 4, 'franges'); return R
def pouf(graine=1, rayon=.33, hauteur=.40):
    g = random.Random(graine); R = O._racine('pouf'); ve = MB._velours_rase('prune', (.085, .010, .030)) if hasattr(MB, '_velours_rase') else M.velours('rouge'); fr = M.uni('frange', (.62, .34, .06), .42, .35, .3, 60); b = M.bois('noyer', 'z'); h, r = hauteur, rayon
    O._tour(R, ve, [(r * .96, h * .48), (r, h * .56), (r * 1.02, h * .74), (r * .97, h * .84), (r * .80, h * .95), (r * .45, h * 1.02), (r * .10, h * .985), (.001, h * .955)], 64, nom='assise', angle=80, module=lambda t, i: 1 + (.018 * math.cos(t * 16) if 1 < i < 6 else 0)); O._sphere(R, M.metal('vieilor'), .018, (0, 0, h * .965), 12, 8)
    for z, e in ((h * .50, .013), (h * .82, .008)): O._anneau(R, fr, r * 1.01, .016, e, (0, 0, z), seg=64)
    MB2._lot(R, fr, [([V((math.cos(t) * r, math.sin(t) * r, h * .49)), V((math.cos(t) * r * 1.02, math.sin(t) * r * 1.02, h * .30)), V((math.cos(t) * r * 1.03 + g.uniform(-.006, .006), math.sin(t) * r * 1.03, h * .18))], [.007, .005, .008], 4) for t in [i * TAU / 110 for i in range(110)]], 5, 'franges')
    for i in range(4): a = i * PI / 2 + .78; O._tour(R, b, [(.012, 0), (.026, .02), (.018, .05), (.032, .10), (.030, h * .5)], 12, (math.cos(a) * r * .72, math.sin(a) * r * .72, 0))
    return R
def pantoufles(graine=1):
    """Deux pantoufles de feutre, pompon, posées comme si l'on venait d'en sortir. Longueur 0,29."""
    g = random.Random(graine); R = O._racine('pantoufles'); fe = M.uni('feutre', (.050, .085, .135), .95, 0, .8, 90, Sheen_Weight=.5); mo = M.uni('mouton', (.62, .52, .38), .98, 0, 1.2, 60, Sheen_Weight=.8); se = M.uni('semelle', (.20, .10, .045), .8, 0, .5, 50)
    for s, (x, y, a) in ((-1, (-.10, 0, .22)), (1, (.11, -.06, -.34))):
        P = O._attacher(O._lier(bpy.data.objects.new('pantoufle', None)), R); P.location = (x, y, 0); P.rotation_euler = (0, 0, a); lg = lambda t: .052 * (1 - .22 * math.exp(-((t - .38) / .16) ** 2)) * max(.0, 1 - (2 * t - 1) ** 6) ** .5
        MB._grille(P, se, lambda u, v: V(((u * 2 - 1) * lg(v) * 1.06, .145 - .29 * v, .004 + .010 * (1 - (u * 2 - 1) ** 2))), 12, 30, 'semelle'); MB._grille(P, mo, lambda u, v: V(((u * 2 - 1) * lg(v), .145 - .29 * v, .016 + .006 * noise.noise(V((u * 9, v * 20, s))))), 14, 30, 'dedans')
        def dessus(u, v): t = .40 + .595 * v; q = (u * 2 - 1); h = .072 * math.sin(min(1., (1 - v) * 1.15 + .18) * PI / 2) * (1 - .0 * v) * (1 if v < .96 else .6); return V((q * lg(t) * 1.07 * (1 + .05 * math.cos(q * PI / 2)), .145 - .29 * t, .008 + h * max(0., 1 - abs(q) ** 2.6) ** .6))
        MB._grille(P, fe, dessus, 26, 22, 'dessus'); b_ = [dessus(i / 20, 0) + V((0, .004, .002)) for i in range(21)]; v_, f_ = [], []; O._tube_data(v_, f_, b_, .013, 8); O._maille('bourrelet', v_, f_, mo, P); MB2._cailloux(P, mo, [(math.cos(i * 2.4) * .016 * (i % 3) / 2, -.055 + math.sin(i * 2.4) * .016 * (i % 3) / 2, .078 + .010 * math.cos(i * 1.3), .013) for i in range(16)], 1)
    return R
def bouquet(graine=1, couleurs=((.42, .10, .22), (.30, .14, .42), (.50, .20, .26))):
    """Hortensias dans un vase de terre vernissée."""
    g = random.Random(graine); R = O._racine('bouquet'); va = M.uni('vase_vert', (.035, .075, .050), .18, 0, .2, 12, Coat_Weight=.8); O._tour(R, va, [(.055, 0), (.075, .012), (.060, .03), (.095, .09), (.105, .15), (.085, .21), (.055, .245), (.062, .262), (.050, .262), (.045, .24)], 40, angle=70); fe = []; L = M.uni('feuille_h', (.045, .12, .030), .5, 0, .3, 30); T = []; cols = [M.uni('petale%d%d' % (graine, i), c, .7, 0, .2, 60, Sheen_Weight=.3) for i, c in enumerate(couleurs)]; PT = [([], []) for _ in cols]
    for i in range(8):
        a = i * 2.4; rr = .0 if i == 0 else .115 + .03 * (i % 2); c = V((math.cos(a) * rr, math.sin(a) * rr, .40 - rr * .75 + g.uniform(-.01, .02))); r = g.uniform(.066, .082); v, f = PT[i % len(cols)]; T.append(([V((0, 0, .22)), c * .5 + V((0, 0, .14)), c], .005, 6))
        for j in range(120):
            z = 1 - 2 * (j + .5) / 120; t = j * 2.39996; n = V((math.sqrt(1 - z * z) * math.cos(t), math.sqrt(1 - z * z) * math.sin(t), z * .85)); p = c + n * r * g.uniform(.90, 1.08); x = n.cross(V((.3, .2, 1))).normalized(); y = n.cross(x); q = g.uniform(0, 1.6); b = len(v); v.append(p + n * .002)
            for m in range(8): an = q + m * TAU / 8; e = .0175 if m % 2 else .0085; v.append(p + (x * math.cos(an) + y * math.sin(an)) * e + n * (.005 if m % 2 else 0))
            f += [(b, b + 1 + m, b + 1 + (m + 1) % 8) for m in range(8)]
        for j in range(2): t = a + .8 * (j * 2 - 1); fe.append((c * .75 + V((0, 0, .05)), (math.cos(t), math.sin(t), -.15), (0, 0, 1), .15, .085, .3, False))
    for (v, f), m in zip(PT, cols): O._maille('fleurs', v, f, m, R, angle=60, recalc=False)
    MB2._lot(R, L, T, 6, 'tiges'); MB2._feuillage(R, L, fe); return R

# ------------------------------------------------------------ bois de cerf mués, qui bourgeonnent
def _ramure(T, F, B, base, d, up, L, g, tines=4, feuilles=True):
    """Ajoute un bois : merrain courbe et andouillers ; bourgeons et feuilles au bout. Rend les pointes."""
    base, d, up = V(base), V(d).normalized(), V(up).normalized(); P = [base + d * L * t + up * L * (.62 * t ** 1.8) + d.cross(up) * L * .05 * math.sin(t * 5) for t in [i / 7 for i in range(8)]]; r = L * .034; T.append((P, [r * 1.25, r, r * .85, r * .55, r * .16], 26)); pts = [P[-1]]
    for i in range(tines):
        p = P[1 + i * 5 // tines]; q = (up * 1.0 + d * (.10 + .2 * i) + d.cross(up) * (.55 if i % 2 else -.55)).normalized(); l = L * g.uniform(.24, .36) * (1 - .10 * i); Q = [p, p + q * l * .55 + d * l * .10, p + q * l + up * l * .16 - d * l * .05]; T.append((Q, [r * .75, r * .5, r * .12], 12)); pts.append(Q[-1])
    if feuilles:
        for p in pts:
            for _ in range(2): F.append((p, (g.uniform(-1, 1), g.uniform(-1, 1), g.uniform(-.1, .8)), (0, 0, 1), L * g.uniform(.085, .13), L * .06, .3, False))
            B.append((*p, L * .012))
    return pts
def lustre_bois(graine=1, rayon=.95, chaine=2., bois=9, energie=3.):
    """Couronne de bois mués tressés, feuilles neuves au bout des andouillers, une bougie sur chaque. Origine au crochet, couronne à -chaine."""
    g = random.Random(graine); R = O._racine('lustre_bois'); co = M.uni('corne', (.30, .19, .10), .55, 0, .6, 26); fv = M.uni('feuille_neuve', (.10, .26, .035), .45, 0, .2, 40); la, fe = M.metal('vieilor'), M.uni('fer_forge', (.03, .024, .02), .5, .8, .3, 40); T, F, B = [], [], []; z = -chaine
    for i in range(bois):
        a = TAU * i / bois; p = V((math.cos(a) * rayon * .62, math.sin(a) * rayon * .62, z + .05 * (i % 2))); t = V((-math.sin(a), math.cos(a), 0)); rad = V((math.cos(a), math.sin(a), 0)); _ramure(T, F, B, p, t * .75 + rad * .5, rad * .32 + V((0, 0, .80)), rayon * .92, g)
        q = p + rad * rayon * .30 + V((0, 0, .03)); O._tour(R, la, [(.012, -.05), (.018, -.02), (.055, .0), (.060, .012), (.022, .012)], 16, tuple(q)); O._cierge(R, (q.x, q.y, q.z + .012), .018, g.uniform(.10, .17), g, energie)
    for k in (.60, .66): O._anneau(R, fe, rayon * k, .030, .018, (0, 0, z - .02), seg=64)
    for i in range(3): a = TAU * i / 3 + .4; T.append(([V((math.cos(a) * rayon * .62, math.sin(a) * rayon * .62, z)), V((math.cos(a) * rayon * .3, math.sin(a) * rayon * .3, z + .55)), V((0, 0, z + 1.0))], .012, 10))
    n = int((chaine - 1.) / .075); O._sphere(R, la, .055, (0, 0, z + 1.0), 16, 10)
    for i in range(n): O._tour(R, fe, [(.020, -.006), (.030, -.006), (.030, .006), (.020, .006), (.020, -.006)], 12, (0, 0, z + 1.06 + i * .075), (1, 1.6, 1), 'maillon', rot=(PI / 2, 0, (i % 2) * PI / 2), fond=False)
    MB2._lot(R, co, T, 9, 'bois'); MB2._feuillage(R, fv, F, 'feuilles'); MB2._cailloux(R, fv, B, 1); return R

def trophee_attente(graine=1, largeur=1., hauteur=1.5, avance=1., entier=False):
    """Volume simple à la place d'un trophée (les vrais viennent de trophees.py)."""
    g = random.Random(graine); R = O._racine('trophee_attente'); b, p, c = M.bois('noyer', 'z'), M.uni('pelage%d' % (graine % 3), ((.16, .085, .04), (.24, .15, .08), (.10, .09, .085))[graine % 3], .9, 0, .9, 50, Sheen_Weight=.4), M.uni('corne', (.30, .19, .10), .55, 0, .6, 26)
    if entier: O._tour(R, b, [(.001, 0), (.55, 0), (.55, .06), (.50, .12), (.001, .12)], 40); O._sphere(R, p, .42, (0, .1, .72), 24, 16, (.8, 1.2, .9)); O._sphere(R, p, .2, (0, -.45, 1.25), 20, 12); O._tube(R, p, [(0, -.2, .95), (0, -.38, 1.2)], .15, 6, 14); return R
    l, h = min(.62, largeur * .55), min(.85, hauteur * .55); MB._prisme(R, b, [(-l / 2, h * .30), (-l / 2, -h * .05), (0, -h * .55), (l / 2, -h * .05), (l / 2, h * .30), (0, h * .45)], -.05, 0, .015)
    O._tube(R, p, [(0, -.03, -h * .1), (0, -avance * .35, .0), (0, -avance * .55, h * .28)], [l * .36, l * .27, l * .24], 12, 20); O._sphere(R, p, l * .27, (0, -avance * .62, h * .32), 24, 14, (1, 1.15, 1)); O._tube(R, p, [(0, -avance * .68, h * .28), (0, -avance, h * .16)], [l * .22, l * .11], 8, 16)
    T, F, B = [], [], []
    for s in (-1, 1): O._tube(R, p, [(s * l * .2, -avance * .55, h * .45), (s * l * .55, -avance * .5, h * .58)], [l * .09, l * .02], 8, 8, aplati=.4); _ramure(T, F, B, (s * l * .12, -avance * .58, h * .55), (s, .15, .25), (0, 0, 1), min(largeur * .46, hauteur * .5), g, 3, False)
    MB2._lot(R, c, T, 8, 'bois'); return R

def ecusson_vide(graine=1):
    """Un écusson dont le locataire est sorti : le bois plus clair là où était la tête, deux clous, une plaque sans nom."""
    R = O._racine('ecusson_vide'); b, c, la = M.bois('noyer', 'z'), M.bois('miel', 'z'), M.metal('vieilor'); k = 1.5; P = [(-.30, .28), (-.34, .05), (-.22, -.28), (0, -.46), (.22, -.28), (.34, .05), (.30, .28), (.12, .34), (0, .42), (-.12, .34)]
    MB._prisme(R, b, [(x * k, z * k) for x, z in P], -.07, 0, .03); MB._prisme(R, b, [(x * k * .84, z * k * .84) for x, z in P], -.105, -.06, .025); O._tour(R, c, [(.001, 0), (.20, 0), (.205, .004), (.001, .006)], 40, (0, -.104, .06), rot=(PI / 2, 0, 0), nom='trace')
    for s in (-1, 1): O._tube(R, la, [(s * .05, -.10, .12), (s * .05, -.16, .12), (s * .05, -.165, .16)], .008, 6, 8)
    O._boite(R, la, (.26, .016, .07), (0, -.115, -.34), .008); return R

# ------------------------------------------------------------ gestes
def empreinte(R, force=1.):
    """Quelqu'un vient de se lever : l'assise et le dossier gardent sa forme (deux cuisses, un dos, une épaule plus lourde que l'autre)."""
    bpy.context.view_layer.update(); inv = R.matrix_world.inverted(); fait = set()
    for o in R.children_recursive:
        if o.type != 'MESH' or o.data.name in fait: continue
        W = inv @ o.matrix_world; I = W.inverted(); fait.add(o.data.name)
        for s in o.data.vertices:
            p = W @ s.co; d = 0.; e = 0.
            if .40 < p.z < .72 and abs(p.x) < .30 and -.42 < p.y < .22: w = _ss(.40, .50, p.z); d = (.060 * math.exp(-((p.x - .10) / .085) ** 2 - ((p.y + .10) / .22) ** 2) + .066 * math.exp(-((p.x + .10) / .085) ** 2 - ((p.y + .08) / .24) ** 2) + .035 * math.exp(-(p.x / .2) ** 2 - ((p.y - .10) / .12) ** 2)) * w
            if p.z > .56 and abs(p.x) < .30 and p.y > .10: e = .050 * math.exp(-((p.x + .03) / .17) ** 2 - ((p.z - .80) / .20) ** 2)
            if d or e: s.co = I @ V((p.x, p.y + e * force, p.z - d * force))
        o.data.update()
    return R
def flammes(R, pos, l=1.4, h=1.5, n=9, graine=3, froid=False):
    """Brasier d'aperçu : cartes dressées face à -Y, décalées en profondeur."""
    g = random.Random(graine); m = m_flamme(froid=froid); out = []
    for i in range(n):
        x = (i / (n - 1) - .5) * l * .9 + g.uniform(-.05, .05); k = 1 - 1.15 * abs(x / l) ** 1.1 * 1.3; w, hh = l * g.uniform(.42, .60), h * max(.3, k) * g.uniform(.75, 1.1)
        o = MB._grille(R, m, lambda u, v: V((pos[0] + x + (u - .5) * w, pos[1] + g.uniform(0, 0) + (i % 3 - 1) * .09, pos[2] + v * hh)), 1, 1, 'feu_apercu', uv=lambda u, v: (u, v)); o.visible_shadow = o.visible_diffuse = False; o.lightgroup = 'sable'; out.append(o)
    return out

def oeil_ouvert(R, s=1, ouverture=1.):
    """La chouette ouvre un œil (rêve) : la lourde paupière du haut remonte, un œil d'ambre grand comme une assiette regarde vers le bas et vers vous."""
    cx, cz = s * MB._CH_OEIL[0], MB._CH_OEIL[1]; W, HT, HB = .50, .31, .28; pr = MB._ch_pierre('claire')
    for o in list(R.children):
        if o.type == 'MESH' and o.name.split('.')[0] in ('paupiere', 'levre', 'fente', 'cils', 'levre_basse'):
            x = sum(v.co.x for v in o.data.vertices) / max(1, len(o.data.vertices))
            if x * s > 0: bpy.data.objects.remove(o)
    haut = lambda u: cz + HT * max(0., 1 - u * u) ** .5 - .015; lig = lambda u: cz - .015 - .125 * max(0., 1 - u * u) ** .8; bord = lambda u: lig(u) + (haut(u) - lig(u)) * .74 * ouverture * max(0., 1 - u * u) ** .35 + .02 * u * s; bombe = lambda u: .23 * max(0., 1 - u * u) ** .5; D = MB._ch_D
    def f(u_, t): u = math.sin((u_ - .5) * PI); z = haut(u) + (bord(u) - haut(u)) * t; return V((cx + u * W, -(D(cx + u * W, z) + bombe(u) * math.sin((.25 + .55 * t) * PI * .78) + .02), z))
    o = MB._grille(R, pr, f, 44, 12, 'paupiere_ouverte', col=lambda a, b: (*MB._ch_col(cx, cz, 1.08), 1.)[:3]); us = [math.sin((i / 20 - .5) * PI) for i in range(21)]
    v_, f_ = [], []; O._tube_data(v_, f_, O._catmull([f(i / 20, 1.) for i in range(21)], 44), [.018, .034, .018], 8); O._maille('levre_o', v_, f_, pr, R, angle=70, col=[MB._ch_col(q[0], q[2], 1.2) for q in v_])
    for i in range(9): a = f(.12 + i * .095, 1.); O._tube(R, pr, [a, a + V(((i - 4) * .012, -.05, .035)), a + V(((i - 4) * .026, -.09, .085))], [.014, .010, .002], 8, 6, 'cil')
    def m(nom):
        n = MA.N(nom); c = n('TexCoord', 3); x, z = n('SeparateXYZ', 0, Vector=c), n('SeparateXYZ', 2, Vector=c); r = n.math('SQRT', n.math('ADD', n.math('MULTIPLY', x, x), n.math('MULTIPLY', z, z))); an = n.math('ARCTAN2', z, x)
        st = n.bruit(n('CombineXYZ', X=n.math('MULTIPLY', n.math('SINE', an), 6.), Y=n.math('MULTIPLY', n.math('COSINE', an), 6.), Z=n.math('MULTIPLY', r, 5.)), 2., 4., .6)
        iris = n.mele(.75, n.rampe(r, (.07, (1., .62, .10)), (.15, (.95, .36, .03)), (.23, (.45, .09, .008))), n.rampe(st, (.3, .35), (.7, 1.5)), 'MULTIPLY'); col = n.mele(n.rampe(r, (.235, 0), (.25, 1)), iris, (.035, .020, .012)); pu = n.rampe(r, (.100, 1), (.112, 0)); col = n.mele(pu, col, (.002, .002, .002))
        n.p(Base_Color=col, Roughness=.08, Coat_Weight=1., Coat_Roughness=.02, Emission_Color=col, Emission_Strength=.55); return n.m
    y0 = D(cx, cz - .05); e = O._sphere(R, _mat('oeil_chouette', m), 1., (cx, -y0 + .075, cz - .02), 64, 40, (.45, .30, .30), 'oeil'); me = e.data; I = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', I)
    return e
