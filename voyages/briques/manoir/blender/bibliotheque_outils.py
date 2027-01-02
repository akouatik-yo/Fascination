"""Outils de la grande bibliothèque : matières propres, maillages à image, livres, rendus et géométrie d'échange.
Par le lanceur : bibliotheque_outils.py --apercu=<vue,vue> [--argile --l= --e= --t= --rebatir --sortie=… --reve --pos= --az= --el= --fov=]
                 bibliotheque_outils.py <vue> [--brouillon] [--l= --n= --e=]     une passe (reprenable) du panorama du contrat
                 bibliotheque_outils.py --geometrie=<dossier>                    decor.glb, lieux.json
Dossiers : BIBLIO_TRAVAIL (scène, passes), BIBLIO_IMAGES (cartes et peintures). Finition : finir.py."""
import sys, os, math, time, json, tempfile
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import numpy as np
import bpy
from forge import Forge, Repere, A, unit, gauchir, rect
import matieres as MT
from matieres import N
PI = np.pi
IMAGES = os.environ.get('BIBLIO_IMAGES', '')
def chemin(nom):
    f = os.path.join(IMAGES, nom) if nom else ''; return f if f and os.path.exists(f) else None

# ---------------------------------------------------------------- matières
def constante(n, f, *pts): o = n.rampe(f, *pts); o.node.color_ramp.interpolation = 'CONSTANT'; return o

def livre(nom='livre'):
    """Reliures : loc = (largeur 0..1, hauteur 0..1, hasard) ; teinte = famille de cuir."""
    n = N(nom); L = n.attr('loc', 1); u, z, r = (n('SeparateXYZ', i, Vector=L) for i in range(3)); t = n.attr('teinte')
    C = [(.115, .016, .012), (.020, .060, .032), (.020, .038, .090), (.185, .085, .030), (.055, .022, .012), (.200, .030, .018), (.030, .072, .078), (.290, .175, .070), (.075, .018, .040), (.018, .016, .016), (.130, .055, .018), (.040, .075, .020)]
    c = constante(n, t, *[(i / len(C), x) for i, x in enumerate(C)])
    O_ = n('TexCoord', 3); g = n.bruit(O_, 38., 4., .65); c = n.mele(.8, c, n.rampe(g, (.25, .55), (.75, 1.5)), 'MULTIPLY')
    dec = n.math('MULTIPLY', r, .05); zz = n.math('ADD', z, dec); q = lambda a, e: n.math('COMPARE', zz, a, e); oui = lambda s: n.math('GREATER_THAN', n.math('FRACT', n.math('MULTIPLY', r, 7.31)), s)
    b = n.math('MAXIMUM', n.math('MAXIMUM', q(.10, .0055), q(.135, .003)), n.math('MAXIMUM', q(.90, .0055), q(.865, .003)))
    b = n.math('MAXIMUM', b, n.math('MULTIPLY', oui(.45), n.math('MAXIMUM', n.math('MAXIMUM', q(.33, .004), q(.56, .004)), q(.79, .004))))
    fl = n.math('SQRT', n.math('ADD', n.math('POWER', n.math('MULTIPLY', n.math('SUBTRACT', u, .5), .8), 2.), n.math('POWER', n.math('MULTIPLY', n.math('SUBTRACT', zz, .45), 7.), 2.)))
    b = n.math('MAXIMUM', b, n.math('MULTIPLY', oui(.6), n.math('COMPARE', fl, .24, .05)))
    et = n.math('MULTIPLY', n.math('MULTIPLY', n.math('COMPARE', zz, .68, .075), n.math('COMPARE', u, .5, .44)), oui(.35))      # pièce de titre, vierge
    c = n.mele(et, c, n.mele(oui(.7), (.10, .012, .010), (.012, .012, .014)))
    b = n.math('MULTIPLY', b, n.rampe(n.bruit(O_, 90., 2.), (.30, .35), (.5, 1)))
    c = n.mele(b, c, (.78, .46, .14)); use = n.math('MULTIPLY', n.rampe(g, (.52, 0), (.72, .5)), n.math('SUBTRACT', 1., b)); c = n.mele(use, c, (.30, .19, .10))
    nerf = n.math('ADD', n.math('MULTIPLY', n.math('SINE', n.math('MULTIPLY', zz, 31.4)), .5), n.math('MULTIPLY', g, .8))
    n.p(Base_Color=c, Metallic=n.math('MULTIPLY', b, .9), Roughness=n.math('ADD', .36, n.math('MULTIPLY', g, .22)), Coat_Weight=.18, Coat_Roughness=.3, Normal=n.relief(nerf, .35, .004)); return n.m

def pages(nom='pages'):
    """Tranche de papier : feuillets serrés."""
    n = N(nom); O_ = n('TexCoord', 3); g = n.bruit(n.fois(O_, (30, 30, 260)), 1., 3., .6)
    n.p(Base_Color=n.rampe(g, (.25, (.33, .23, .12)), (.7, (.62, .49, .30))), Roughness=.85, Normal=n.relief(g, .5, .003)); return n.m

def parchemin(nom='parchemin', c=(.60, .45, .25)):
    n = N(nom); O_ = n('TexCoord', 3); g = n.bruit(O_, 6., 5., .62); n.p(Base_Color=n.mele(.7, c, n.rampe(g, (.25, .6), (.75, 1.3)), 'MULTIPLY'), Roughness=.8, Normal=n.relief(g, .2, .004)); return n.m

def carte(nom, image, rug=.62, vernis=0., lum=0., dos=None, patine=0.):
    """Carte peinte : parchemin, grain, or qui brille un peu. uv de l'image."""
    n = N(nom); uv = n('TexCoord', 2); im = bpy.data.images.load(image, check_existing=True); c = n('TexImage', _image=im, Vector=uv, _interpolation='Cubic', _extension='EXTEND')
    if patine:       # pigments passés : moins de couleur, parchemin bruni, taches, bords sombres
        h_ = n('HueSaturation', Color=c, Saturation=1 - .42 * patine, Value=1 - .10 * patine); b = n.mele(1., h_, tuple(1 - patine * x for x in (.10, .22, .40)), 'MULTIPLY'); ta = n.bruit(uv, 3.2, 6., .7, .6); b = n.mele(n.math('MULTIPLY', n.rampe(ta, (.50, 0), (.72, 1)), .5 * patine), b, n.mele(1., b, (.62, .46, .28), 'MULTIPLY'))
        x, y = (n.math('ABSOLUTE', n.math('SUBTRACT', n('SeparateXYZ', i, Vector=uv), .5)) for i in (0, 1)); e = n.rampe(n.math('ADD', n.math('MAXIMUM', x, y), n.math('MULTIPLY', ta, .06)), (.455, 0), (.545, .75 * patine)); c = n.mele(e, b, n.mele(1., b, (.45, .32, .18), 'MULTIPLY'))
    g = n.bruit(n('TexCoord', 3), 14., 5., .65); hsv = n('SeparateColor', 1, Color=c, _mode='HSV'); hu = n('SeparateColor', 0, Color=c, _mode='HSV'); va = n('SeparateColor', 2, Color=c, _mode='HSV')
    orr = n.math('MULTIPLY', n.math('MULTIPLY', n.math('COMPARE', hu, .105, .035), n.rampe(hsv, (.55, 0), (.75, 1))), n.rampe(va, (.35, 0), (.6, 1)))
    n.p(Base_Color=c, Roughness=n.math('SUBTRACT', rug, n.math('MULTIPLY', orr, .32)), Metallic=n.math('MULTIPLY', orr, .55), Coat_Weight=vernis, Coat_Roughness=.12, Normal=n.relief(g, .22, .004))
    if lum: n.p(Emission_Color=c, Emission_Strength=lum)
    if dos is not None:
        f = n('NewGeometry', 6); e = n('BsdfDiffuse', Color=dos); n.t.links.new(n('MixShader', i0=f, i1=n.bsdf.outputs[0], i2=e), n.sortie.inputs[0])
    return n.m

def mosaique(nom, image, taille=.026, R=4.9):
    """Le sol : chaque tesselle prend la couleur de la carte en son centre ; joints creux, or qui luit, marbre usé. uv de l'image (diamètre = 1)."""
    n = N(nom); uv = n('TexCoord', 2); ech = 2 * R / taille; v = n('TexVoronoi', Vector=uv, Scale=ech, Randomness=.62); v.node.voronoi_dimensions = '2D'; pos_ = v.node.outputs['Position']; h = v.node.outputs['Color']
    d = n('TexVoronoi', _feature='DISTANCE_TO_EDGE', Vector=uv, Scale=ech, Randomness=.62); d.node.voronoi_dimensions = '2D'
    im = bpy.data.images.load(image, check_existing=True); c = n('TexImage', _image=im, Vector=pos_, _extension='EXTEND'); va0 = n('SeparateXYZ', 0, Vector=h); va1 = n('SeparateXYZ', 1, Vector=h)
    c = n.mele(1., c, n.rampe(va0, (0, .62), (1, 1.32)), 'MULTIPLY'); sa = n('SeparateColor', 1, Color=c, _mode='HSV'); hu = n('SeparateColor', 0, Color=c, _mode='HSV'); vl = n('SeparateColor', 2, Color=c, _mode='HSV')
    orr = n.math('MULTIPLY', n.math('MULTIPLY', n.math('COMPARE', hu, .105, .04), n.rampe(sa, (.55, 0), (.68, 1))), n.rampe(vl, (.25, 0), (.4, 1)))
    veine = n.bruit(n.fois(uv, (ech * .5,) * 3), 1., 4., .6, .8); c = n.mele(.45, c, n.rampe(veine, (.3, .7), (.7, 1.25)), 'MULTIPLY'); joint = n.rampe(d, (.03, 1), (.07, 0)); c = n.mele(joint, c, (.035, .030, .026))
    use = n.bruit(uv, 9., 5., .65); rug = n.math('ADD', n.math('ADD', .10, n.math('MULTIPLY', va1, .12)), n.math('MULTIPLY', n.rampe(use, (.38, 0), (.7, 1)), .20))
    h_ = n.math('ADD', n.rampe(d, (.0, 0), (.14, 1)), n.math('MULTIPLY', va0, .25))
    n.p(Base_Color=c, Metallic=n.math('MULTIPLY', orr, .85), Roughness=n.math('MAXIMUM', rug, n.math('MULTIPLY', joint, .8)), Specular_IOR_Level=.6, Normal=n.relief(h_, .28, .004)); return n.m

def voute(nom, image, lum=.10):
    """Ciel peint de la coupole : bleu velouté, traits d'or métallique, étoiles qui accrochent la lumière."""
    n = N(nom); uv = n('TexCoord', 2); im = bpy.data.images.load(image, check_existing=True); c = n('TexImage', _image=im, Vector=uv, _interpolation='Cubic', _extension='EXTEND'); vl = n('SeparateColor', 2, Color=c, _mode='HSV'); hu = n('SeparateColor', 0, Color=c, _mode='HSV')
    orr = n.math('MULTIPLY', n.rampe(vl, (.28, 0), (.55, 1)), n.math('COMPARE', hu, .11, .07)); g = n.bruit(n('TexCoord', 3), 3., 5., .6)
    n.p(Base_Color=n.mele(.5, c, n.rampe(g, (.3, .7), (.7, 1.3)), 'MULTIPLY'), Metallic=n.math('MULTIPLY', orr, .6), Roughness=n.math('SUBTRACT', .7, n.math('MULTIPLY', orr, .35)), Emission_Color=c, Emission_Strength=lum, Normal=n.relief(g, .15, .01)); return n.m

def medaille(nom, image, emaux):
    """Médaillons des tiroirs : relief doré sur émail ; uv dans la planche de symboles, teinte = émail."""
    n = N(nom); im = bpy.data.images.load(image, check_existing=True); im.colorspace_settings.name = 'Non-Color'; h = n('TexImage', _image=im, Vector=n('TexCoord', 2), _interpolation='Cubic'); m = n.rampe(h, (.16, 0), (.30, 1))
    e = constante(n, n.attr('teinte'), *[(i / len(emaux), c) for i, c in enumerate(emaux)])
    n.p(Base_Color=n.mele(m, e, (.90, .58, .20)), Metallic=m, Roughness=n.math('ADD', .16, n.math('MULTIPLY', m, .14)), Coat_Weight=n.math('SUBTRACT', 1., m), Coat_Roughness=.08, Normal=n.relief(h, .9, .012)); return n.m

def verre_vert(nom='verre_vert', force=1.6):
    """Abat-jour d'opaline verte : vert au-dehors, blanc chaud au-dedans (teinte : 1 près de l'ampoule)."""
    n = N(nom); t = n.attr('teinte'); f = n('NewGeometry', 6); c = n.mele(t, (.010, .16, .035), (.10, .62, .16))
    n.p(Base_Color=(.012, .20, .05), Roughness=.12, Coat_Weight=.6, Emission_Color=n.mele(f, c, (1., .80, .48)), Emission_Strength=n.math('MULTIPLY', n.mele(f, n.math('ADD', .25, n.math('MULTIPLY', t, .9)), (3.2, 3.2, 3.2)), force)); return n.m

def ardoise(nom='ardoise'): return MT.carreau(nom, (.030, .034, .040), (.085, .088, .092), (.17, .13, .08), .17)
def damas(nom='tenture', a=(.012, .050, .052), b=(.022, .085, .080)):
    """Tenture de mur : velours frappé, ramages à peine visibles."""
    n = N(nom); L = n.attr('loc', 1); w = n.math('MULTIPLY', n.math('SINE', n('SeparateXYZ', 0, Vector=n.fois(L, (44, 1, 1)))), n.math('SINE', n.math('ADD', n('SeparateXYZ', 1, Vector=n.fois(L, (1, 27, 1))), n.math('SINE', n('SeparateXYZ', 0, Vector=n.fois(L, (22, 1, 1)))))))
    m = n.rampe(w, (.12, 0), (.2, 1)); n.p(Base_Color=n.mele(m, a, b), Roughness=n.math('SUBTRACT', .9, n.math('MULTIPLY', m, .3)), Sheen_Weight=.4, Sheen_Tint=(.4, .9, .8), Normal=n.relief(m, .2, .003)); return n.m

def sable(nom='sable_or', force=2.2):
    n = N(nom); O_ = n('TexCoord', 3); g = n.bruit(O_, 75., 4., .75); n.p(Base_Color=(.85, .52, .12), Roughness=.45, Metallic=.3, Emission_Color=n.mele(n.rampe(g, (.35, 0), (.65, 1)), (.75, .20, .015), (1., .58, .15)), Emission_Strength=force, Normal=n.relief(g, .6, .003)); return n.m

def ciel(nom, image, force=1.5):
    """Le dehors peint : n'éclaire pas ; aurore adoucie, ciel plus bleu."""
    n = N(nom); im = bpy.data.images.load(image, check_existing=True); c = n('TexImage', _image=im, _extension='MIRROR', _interpolation='Cubic', Vector=n('TexCoord', 2)); c = n.mele(1., n('HueSaturation', Color=c, Saturation=.80), (1.30, .86, 1.10), 'MULTIPLY'); n.t.links.new(n('Emission', Color=c, Strength=force), n.sortie.inputs[0]); return n.m
def etain(nom='plomb'): return MT.laiton(nom, (.66, .66, .66), (.20, .20, .21), rug=.34)
def gres(nom='gres', poil=.45):
    """Pierre sculptée, usée par les caresses : grain, piqûres, lichen dans les creux."""
    n = N(nom); L = n('TexCoord', 3); g = n.bruit(L, 9., 6., .68); f = n.bruit(L, 110., 4., .7); tr = n.rampe(n('TexVoronoi', Vector=L, Scale=58.), (.05, 0), (.22, 1)); creux = n.rampe(n('NewGeometry', 7), (.44, 1), (.50, 0))
    po = n('TexWave', Vector=L, Scale=17., Distortion=7., Detail=3., Detail_Scale=1.6); c = n.rampe(g, (.28, (.13, .125, .11)), (.5, (.225, .212, .182)), (.74, (.33, .31, .26))); c = n.mele(n.math('MULTIPLY', creux, .85), c, (.030, .030, .020)); c = n.mele(n.math('MULTIPLY', n.rampe(n.bruit(L, 6., 6., .78), (.53, 0), (.62, 1)), .7), c, (.070, .095, .032)); c = n.mele(n.rampe(n('NewGeometry', 7), (.53, 0), (.60, .6)), c, (.42, .39, .32))
    h = n.math('ADD', n.math('MULTIPLY', g, .7), n.math('ADD', n.math('MULTIPLY', po, poil), n.math('ADD', n.math('MULTIPLY', f, .35), n.math('MULTIPLY', tr, .55)))); n.p(Base_Color=c, Roughness=.78, Specular_IOR_Level=.35, Normal=n.relief(h, 1., .010)); return n.m
def velours_use(nom='coussin_rouge'):
    n = N(nom); L = n('TexCoord', 3); g = n.bruit(L, 7., 5., .7); f = n.bruit(L, 260., 2., .7); n.p(Base_Color=n.mele(g, (.085, .006, .010), (.24, .018, .020)), Roughness=.85, Sheen_Weight=.35, Sheen_Tint=(1., .35, .25), Normal=n.relief(n.math('ADD', g, n.math('MULTIPLY', f, .5)), .5, .003)); return n.m
def eau(nom='eau', vive=False):
    """Eau : bleue, claire, ridée ; vive : une nappe qui coule, filets d'écume."""
    n = N(nom); O_ = n('TexCoord', 3); g = n.bruit(n.fois(O_, (1, 1, 1) if not vive else (9, 9, 1.1)), 2.4 if not vive else 1.6, 5., .6, .8)
    ec = n.rampe(g, (.60, 0), (.72, 1)) if vive else n.rampe(g, (.70, 0), (.80, .5)); n.p(Base_Color=n.mele(ec, (.10, .46, .50) if not vive else (.25, .60, .62), (.85, .92, .90)), Roughness=n.math('ADD', .03, n.math('MULTIPLY', ec, .5)), Transmission_Weight=n.math('SUBTRACT', .92 if not vive else .88, n.math('MULTIPLY', ec, .8)), IOR=1.2, Normal=n.relief(g, .5, .03)); return n.m
def ecailles(nom='ecailles'):
    n = N(nom); L = n('TexCoord', 3); v = n('TexVoronoi', Vector=L, Scale=26.); n.p(Base_Color=n.rampe(v, (.0, (.05, .16, .09)), (.6, (.015, .05, .035)), (.9, (.35, .24, .07))), Roughness=.28, Coat_Weight=.5, Normal=n.relief(n.math('SUBTRACT', 1., v), .8, .02)); return n.m
def decoupe(nom, image, mouille=False):
    """Un monstre sorti de sa carte : papier peint, découpé par sa transparence."""
    m = carte(nom, image, rug=.55 if not mouille else .22, lum=.10 if not mouille else .03, vernis=0. if not mouille else .8); t = m.node_tree; im = next(x for x in t.nodes if x.type == 'TEX_IMAGE'); t.links.new(im.outputs['Alpha'], t.nodes['Principled BSDF'].inputs['Alpha']); return m

# ---------------------------------------------------------------- maillages à image
def uvmaille(nom, V, F, UV, mat, lg='', gauche=True, parent=None):
    """Maillage simple avec uv par sommet."""
    me = bpy.data.meshes.new(nom); V = np.asarray(V, float).reshape(-1, 3); V = gauchir(V) if gauche else V; F = [tuple(int(i) for i in f) for f in F]; me.from_pydata([tuple(v) for v in V], [], F)
    UV = np.asarray(UV, 'f4').reshape(-1, 2); uv = me.uv_layers.new(name='uv'); uv.data.foreach_set('uv', UV[np.array([i for f in F for i in f])].ravel()); me.polygons.foreach_set('use_smooth', [True] * len(F))
    if mat: me.materials.append(mat)
    o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); o.lightgroup = lg
    if parent: o.parent = parent
    return o
def grille(fn, na, nb):
    """fn(a, b) -> points, pour a et b de 0 à 1 ; rend V, F, UV (a = u, b = v)."""
    a, b = np.meshgrid(np.linspace(0, 1, na + 1), np.linspace(0, 1, nb + 1), indexing='ij'); V = np.asarray(fn(a, b)).reshape(-1, 3); i, j = np.meshgrid(np.arange(na), np.arange(nb), indexing='ij'); m = nb + 1
    return V, np.stack([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1], -1).reshape(-1, 4), np.stack([a, b], -1).reshape(-1, 2)

# ---------------------------------------------------------------- livres en rang
SEC = A((-.5, 1, 0), (-.5, 0, .011), (-.34, 0, .003), (0, 0, 0), (.34, 0, .003), (.5, 0, .011), (.5, 1, 0))      # (largeur, part de profondeur, retrait)
def rang(f, R, u0, u1, z, haut, v0=.05, prof=.24, plein=.95, graine=(0, 0), petit=False):
    """Une tablette de livres. `haut(u)` : hauteur libre. Chaque livre : dos arrondi, tête de pages."""
    g = np.random.default_rng([int(abs(x) * 97) + 3 for x in (*graine, z * 10, u0 * 10 + 50)]); B = []; u = u0 + g.uniform(0, .05)
    while u < u1 - .03:
        h0 = haut(u + .05)
        if h0 < .13: u += .06; continue
        s = g.uniform()
        if s > plein: u += g.uniform(.10, .34); continue          # un vide : un bibelot peut s'y poser
        if s < .07 and h0 > .16 and u + .30 < u1:                 # une pile à plat
            zz = z; l = g.uniform(.22, .29)
            for _ in range(int(g.integers(2, 6))):
                e = g.uniform(.026, .055)
                if zz + e > z + min(h0, haut(u + l)) - .01: break
                B.append((u + l / 2 + g.uniform(-.012, .012), zz, e, l * g.uniform(.86, 1.), 'plat', g.uniform(-.10, .10), g.integers(0, 12), g.uniform())); zz += e
            u += l + .012; continue
        serie = g.uniform() < .30; fam = g.integers(0, 12); hh = g.uniform(.20, .33); ee = g.uniform(.022, .058); rr = g.uniform()
        for i in range(int(g.integers(4, 15))):
            e = ee if serie else float(np.clip(g.normal(.038, .013), .016, .078)); h = (hh if serie else g.uniform(.17, .35)) * (1 if not petit else .9)
            if u + e > u1 or haut(u + e) < .13: u += e; break
            h = min(h, haut(u) - .012, haut(u + e) - .012); B.append((u + e / 2, z, e - .0015, h, 'droit', 0., fam if serie else g.integers(0, 12), rr if serie else g.uniform())); u += e
        if g.uniform() < .30 and u + .12 < u1 and haut(u + .1) > .2:  # le dernier s'appuie
            a = g.uniform(.10, .30); e = g.uniform(.03, .05); h = min(g.uniform(.20, .28), haut(u + .1) - .05); B.append((u + e / 2 + h * math.sin(a) + .004, z, e, h, 'penche', -a, g.integers(0, 12), g.uniform())); u += e + h * math.sin(a) + .02
    if not B: return
    n = len(B); m = len(SEC); V = np.empty((n, 2 * m, 3)); L = np.empty((n, 2 * m, 3)); te = np.empty((n, 2 * m))
    for i, (x, zz, e, h, genre, a, fam, r) in enumerate(B):
        p = prof * (.78 + .22 * r); v = v0 + (.018 * math.sin(r * 40) + .018 if genre != 'plat' else .01); su = SEC[:, 0] * e; sv = v + SEC[:, 1] * p + SEC[:, 2] * min(1.5, e / .03)
        uu = np.r_[su, su]; zz_ = np.r_[np.zeros(m), np.full(m, h)]; vv = np.r_[sv, sv]
        if genre == 'plat': U, Z = zz_ - h / 2, uu + e / 2; c, q = math.cos(a * .3), math.sin(a * .3); U, vv = U * c, vv + U * q * .3
        elif a: c, q = math.cos(a), math.sin(a); uu = uu - e / 2; U, Z = uu * c + zz_ * q + e / 2 - h * math.sin(-a) * 0, zz_ * c - uu * q; 
        else: U, Z = uu, zz_
        V[i] = R(x + U, zz + Z, vv); L[i] = np.c_[np.r_[SEC[:, 0], SEC[:, 0]] + .5, np.r_[np.zeros(m), np.ones(m)], np.full(2 * m, r)]; te[i] = (fam + .5) / 12
    j = np.arange(m - 1); q = np.stack([j, j + 1, m + j + 1, m + j], -1); b = (np.arange(n) * 2 * m)[:, None, None]
    f.ajoute('livre', V.reshape(-1, 3), (q[None] + b).reshape(-1, 4), None, L.reshape(-1, 3), teinte=te.reshape(-1)); f.m['livre']['loc'][-1] = L.reshape(-1, 3)
    if not f.lod:
        T = np.array([(0, k, k + 1) for k in range(1, m - 1)]); H = V[:, m:] + (V[:, :m] - V[:, m:]) * .018; bb = (np.arange(n) * m)[:, None, None]; f.ajoute('pages', H.reshape(-1, 3), None, (T[None] + bb).reshape(-1, 3))

def livre_couche(f, mat, c, az, l, p, e, teinte, ouvert=False):
    """Un volume à plat (centre du dessous, azimut, largeur, profondeur, épaisseur)."""
    a = -math.radians(az); ex, ey = A(math.cos(a), math.sin(a), 0), A(-math.sin(a), math.cos(a), 0); c = np.asarray(c, float); up = A(0, 0, 1)
    R = Repere(c, ex, ey, up); q = lambda a_, b_: A((-a_, -b_), (a_, -b_), (a_, b_), (-a_, b_))
    f.dalle('pages', R, q(l / 2 - .012, p / 2 - .010), e - .008, .008, .002)
    for z in (0, e - .009): f.dalle(mat, R, q(l / 2, p / 2), z + .009, z, .003, teinte=teinte)
    f.poutre(mat, R(-l / 2 + .004, -p / 2, e / 2), R(-l / 2 + .004, p / 2, e / 2), .014, e, teinte=teinte, ch=.003)

# ---------------------------------------------------------------- dessins à la plume
def rosace(fichier, n=2048, graine=1):
    """Rosace de pendules, tracée finement (Pillow absent : numpy seul)."""
    rg = np.random.default_rng(graine); K = 2; W = n * K; im = np.zeros((W, W), 'f4'); t = np.linspace(0, 2 * PI * 47, 1500000)
    k = rg.integers(5, 13); a = np.exp(-t / 420.); b = .44 + rg.uniform(-.06, .06); w1, w2 = 1., -(k - 1) + .0045
    x = (1 - b) * np.cos(w1 * t) * a + b * np.cos(w2 * t) * a; y = (1 - b) * np.sin(w1 * t) * a + b * np.sin(w2 * t) * a; X = ((x * .46 + .5) * W).astype(int); Y = ((y * .46 + .5) * W).astype(int)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1): im[np.clip(Y + dy, 0, W - 1), np.clip(X + dx, 0, W - 1)] = 1
    im = im.reshape(n, K, n, K).mean((1, 3)); gg = np.linspace(0, 24, n); gr = rg.normal(size=(26, 26)); ii = gg.astype(int); fr = gg - ii; fr = fr * fr * (3 - 2 * fr); L1 = gr[ii] * (1 - fr[:, None]) + gr[ii + 1] * fr[:, None]; br = L1[:, ii] * (1 - fr) + L1[:, ii + 1] * fr; pap = A(.93, .86, .70)[None, None] * (1 - .035 * br[..., None] - .012 * rg.normal(size=(n, n))[..., None]); enc = A(.07, .08, .24) if graine % 2 else A(.30, .05, .06); c = pap * (1 - im[..., None]) + enc * im[..., None]
    q = bpy.data.images.new('rosace', n, n); q.pixels.foreach_set(np.concatenate([np.clip(c, 0, 1), np.ones((n, n, 1))], -1).astype('f4').ravel()); q.filepath_raw = fichier; q.file_format = 'PNG'; q.save(); bpy.data.images.remove(q); return fichier

# ================================================================ rendus
def cycles(s, l, h, e, t=0, seuil=.02, opt={}):
    s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = e; c.time_limit = t; c.use_adaptive_sampling = True; c.adaptive_threshold = seuil; c.use_denoising = False
    c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 6; c.transparent_max_bounces = 32; c.caustics_reflective = False; c.caustics_refractive = False
    c.sample_clamp_indirect = 4.; c.sample_clamp_direct = 0.; c.blur_glossy = .6; c.use_light_tree = True
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = l, h, 100; s.render.use_persistent_data = True; s.render.threads_mode = 'AUTO'; s.view_settings.view_transform = 'AgX'

def passes(s, f):
    v = s.view_layers[0]; v.use_pass_mist = True; v.cycles.denoising_store_passes = True; w = s.world.mist_settings; w.start, w.depth, w.falloff = 0., 40., 'LINEAR'
    i = s.render.image_settings; i.media_type = 'MULTI_LAYER_IMAGE'; i.file_format = 'OPEN_EXR_MULTILAYER'; i.color_depth = '16'; i.exr_codec = 'ZIP'; s.render.filepath = f

def flammes_apercu(s, lod=0):
    m = MT.lueur('flamme_ap', (1., .55, .16), 22.); f = Forge(0)
    for q in json.loads(s['flammes']): r = q['t'] * .24; f.tourne('f', q['p'], [(.001, 0), (r * .8, r * .7), (r, r * 1.5), (r * .6, r * 3), (.001, r * 4.6)], 8)
    for o in f.objets(dict(f=m), False, 'ap') if f.m else (): o.visible_diffuse = o.visible_shadow = False

def choisir(s, vue):
    for o in s.objects:
        if 'vues' in o: o.hide_render = vue not in o['vues'].split(',')
        if 'sauf' in o: o.hide_render = vue in o['sauf'].split(',')

def app(p): return [round(float(p[0]), 3), round(float(p[2]), 3), round(-float(p[1]), 3)]

def principal():
    import bibliotheque as B, hall
    t0 = time.time(); T = os.environ.get('BIBLIO_TRAVAIL', os.path.join(tempfile.gettempdir(), 'biblio')); os.makedirs(T, exist_ok=True)
    opt = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--')); pos = [a for a in sys.argv[1:] if not a.startswith('--')]; reve = 'reve' in opt
    dit = lambda *a: print(f'[{time.time() - t0:6.1f}s]', *a, flush=True); hall.VUES = B.VUES; sc = 'bibliotheque' + ('-reve' if reve else '')
    def scene():
        b = os.path.join(T, sc + ('-argile' if 'argile' in opt else '') + '.blend')
        if 'rebatir' in opt or not os.path.exists(b):
            h = B.construire(reve=reve, argile='argile' in opt); dit('bâti', {k: v for k, v in h.f.compte().items()}, 'total', sum(h.f.compte().values())); s = bpy.context.scene
            s['flammes'] = json.dumps([dict(p=[round(float(x), 4) for x in f['p']], t=round(f['t'], 4), g=f['g']) for f in h.flammes]); bpy.ops.wm.save_as_mainfile(filepath=b, compress=False); dit('enregistré', len(h.flammes), 'flammes', len(s.objects), 'objets', sum(1 for o in s.objects if o.type == 'LIGHT'), 'lampes')
        else: bpy.ops.wm.open_mainfile(filepath=b); dit('rouvert')
        return bpy.context.scene
    if 'apercu' in opt:
        s = scene(); l = int(opt.get('l', 640)); cycles(s, l, int(l * float(opt.get('q', .5625))), int(opt.get('e', 24)), float(opt.get('t', 45)), .04); flammes_apercu(s)
        for v in (list(B.VUES) if opt['apercu'] in ('1', 'tout') else opt['apercu'].split(',')):
            choisir(s, v); c = hall.camera(v, False, float(opt.get('fov', 2 * B.VUES[v]['champ'])), *[([float(x) for x in opt[k].split(',')] if k == 'pos' else float(opt[k])) if k in opt else None for k in ('pos', 'az', 'el')])
            f = opt.get('sortie', f'{T}/ap-%s.exr').replace('%s', v); passes(s, f); bpy.ops.render.render(write_still=True); dit('écrit', f)
    elif pos:       # passes du panorama : une par appel, ou toutes celles de plusieurs vues dans la limite de --duree=s
        b = 'brouillon' in opt; s = scene(); l = int(opt.get('l', 2048 if b else 4096)); n = int(opt.get('n', 3 if b else 5)); d = f'{T}/exr'; os.makedirs(d, exist_ok=True); duree = float(opt.get('duree', 0))
        cycles(s, l, round(l * 2294 / 4096), int(opt.get('e', 8))); s.cycles.use_adaptive_sampling = False
        for g in range(n):
            for v in pos[0].split(','):
                f = f'{d}/{sc}-{v}-{l}-{g:02d}.exr'
                if 'bord' in opt:       # retouche : seulement la fenêtre autour d'un objet (B.TORCHERE) ; même graine, donc même grain ; recollée ensuite
                    f = f'{d}/bord-{v}-{l}-{g:02d}.exr'; q = np.array([hall.projeter(B.TORCHERE + A(x, y, z), v) for x in (-.3, .3) for y in (-.3, .3) for z in (0, 1.15)]); r_ = s.render; r_.use_border = True; r_.use_crop_to_border = False; (x0, y0), (x1, y1) = q.min(0) - .004, q.max(0) + .004; r_.border_min_x, r_.border_max_x, r_.border_min_y, r_.border_max_y = max(0, x0), min(1, x1), max(0, 1 - y1), min(1, 1 - y0); dit('bord', v, np.round([x0, y0, x1, y1], 4).tolist())
                if os.path.exists(f): continue
                hall.camera(v.removesuffix('-sans') if v != 'env' else 'entree', True); choisir(s, v.removesuffix('-sans'))
                for o in s.objects:
                    if 'mobile-' in o.name: o.hide_render = v.endswith('-sans')        # <vue>-sans : la même image, sans ce que l'expérience anime elle-même
                if v == 'env': c = s.camera; c.location = (0, 0, 2.6); c.rotation_euler = (math.pi / 2, 0, 0); k = c.data; k.longitude_min, k.longitude_max, k.latitude_min, k.latitude_max = -math.pi, math.pi, -math.pi / 2, math.pi / 2; s.render.resolution_y = l // 2        # tour complet, centre au nord
                e = f'{d}/encours-{os.getpid()}.exr'; s.cycles.seed = g * 7919 + 1; passes(s, e); c0 = time.process_time(); c1 = time.time(); bpy.ops.render.render(write_still=True); os.replace(e, f); dit('écrit', f, 'processeur', round(time.process_time() - c0), 's, durée', round(time.time() - c1), 's')
                if time.time() - t0 > duree: return
        dit('complet')
    if 'geometrie' in opt: geometrie(B, hall, opt, dit, reve)

def geometrie(B, hall, opt, dit, reve):
    """decor.glb (un maillage, positions seules) et lieux.json, en repère appareil."""
    import bmesh
    from mathutils import Vector
    D = opt['geometrie']; os.makedirs(D, exist_ok=True); h = B.construire(reve=reve, lod=1); arch = h.obs; obj = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o not in arch and o.name != 'ciel' and 'vues' not in o]; tri = lambda me: (me.calc_loop_triangles(), len(me.loop_triangles))[1]; parts = []
    def prendre(o, ratio):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world); me = bpy.data.meshes.new('p'); bm.to_mesh(me); bm.free()
        for a in list(me.attributes):
            if a.name in ('loc', 'teinte', 'arete', 'col', 'lueur'): me.attributes.remove(a)
        me.materials.clear(); q = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(q)
        if ratio < 1: m = q.modifiers.new('d', 'DECIMATE'); m.ratio = ratio
        parts.append(q)
    V = [np.array(v['pos']) for v in B.VUES.values()]; taille = {}
    for o in obj: c = np.array([o.matrix_world @ Vector(b) for b in o.bound_box]); m = c.mean(0); taille[o] = np.linalg.norm(np.ptp(c, axis=0)) / max(.5, min(np.linalg.norm(m - v) for v in V))
    gros = [o for o in obj if taille[o] > .008]; na = sum(tri(o.data) for o in arch); reste = max(2e5, int(opt.get('tri', 900000)) - na); dit('architecture', na, 'objets', len(gros), 'sur', len(obj)); k = 2e4
    for _ in range(40): k *= min(1.5, max(.5, reste / max(1, sum(min(tri(o.data), max(12, k * taille[o])) for o in gros))))
    for o in arch: prendre(o, 1)
    for o in gros: n = tri(o.data); prendre(o, min(1, max(12, k * taille[o]) / max(1, n)))
    bpy.ops.object.select_all(action='DESELECT')
    for q in parts: q.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o = bpy.context.object; o.name = o.data.name = 'decor'; o.parent = None
    for uv in list(o.data.uv_layers): o.data.uv_layers.remove(uv)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.002); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.export_scene.gltf(filepath=f'{D}/decor.glb', use_selection=True, export_normals=False, export_texcoords=False, export_materials='NONE', export_yup=True); dit('decor.glb', tri(o.data), 'triangles', os.path.getsize(f'{D}/decor.glb') // 1024, 'Kio')
    J = dict(vues=[dict(id=i, nom=B.PLACES[i][1], pos=app(v['pos']), az=v['az'], el=v['el'], champ=v['champ']) for i, v in B.VUES.items()], flammes=[dict(p=app(f['p']), t=round(f['t'], 3), g=f['g']) for f in h.flammes], **B.lieux(h, app))
    json.dump(J, open(f'{D}/lieux.json', 'w'), ensure_ascii=False, separators=(',', ':')); dit('lieux.json', len(h.flammes), 'flammes')

if __name__ == '__main__': principal()
