"""La cloison : à gauche la loutre, à droite l'être de mousse, le même mur entre eux.
   M/blender/bl.sh logis_cloison.py --sortie=DOSSIER [--l=640 --e=24 --quoi=image,parts,distances,volume] [--mousse=0]"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import boite
from boite import *                                                       # noqa: F401,F403
import decor_logis as D                                                    # noqa: E402
import logis_blaireau as LB                                                # noqa: E402

IMAGES = os.environ.get('MANOIR_IMAGES', '')
CX = .02                                                                   # la cloison, vue par la tranche
EP = .075


def mur(R, mat, x0, x1, y, z0=0., z1=1.72, n=40):
    P, uv = [], []
    for j in range(n):
        for i in range(n):
            u, v = i / (n - 1), j / (n - 1)
            x, z = x0 + (x1 - x0) * u, z0 + (z1 - z0) * v
            P.append((x, y + .004 * math.sin(x * 19 + z * 3) + .003 * math.sin(z * 23), z))
            uv.append((x / 1.05, z / 1.05))
    return maillage('mur', P, [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)], mat, uv=uv)


def lierre(R, g, points, n, mat, mat2, taille=.055):
    """Une liane qui court, ses feuilles en cœur tournées vers nous."""
    pts = O._catmull([Vector(p) for p in points], 60)
    O._tube(R, M.uni('liane', (.10, .085, .030), .8, 0, .3), pts, [.006, .0045, .002], 60, 6, 'liane')
    for lot, m in ((0, mat), (1, mat2)):
        v, f = [], []
        for k in range(n):
            if k % 2 != lot:
                continue
            p = pts[min(59, int((k + g.random()) / n * 60))]
            a = g.uniform(0, TAU)
            d = Vector((math.cos(a) * .9, -.35, math.sin(a) * .7 - .45)).normalized()
            b = p + d * .02
            l = taille * g.uniform(.6, 1.25)
            nrm = Vector((g.uniform(-.35, .35), -1, g.uniform(-.1, .5)))
            M2._feuille(v, f, b, d, nrm, l, l * .46, .16)
            for s in (-1, 1):                                       # les deux lobes du bas
                dd = (d * .25 + d.cross(nrm).normalized() * s).normalized()
                M2._feuille(v, f, b + d * l * .18, dd, nrm, l * .48, l * .22, .16)
        O._maille('feuilles', v, f, m, R, angle=80, recalc=False)


def tapis_tresse(R, x, y, rx, ry, couleurs, g, z=.012):
    """Tapis de chiffons tressés, en boudins."""
    n = 11
    for k in range(n):
        t = (k + .5) / n
        pts = []
        for i in range(61):
            a = TAU * i / 60
            pts.append((x + rx * (1 - t * .96) * math.cos(a), y + ry * (1 - t * .96) * math.sin(a), z + .004 * math.sin(a * 9 + k)))
        O._tube(R, M.uni('chiffon%d_%d' % (k % len(couleurs), int(couleurs[0][0] * 1000)), tuple(c * .72 for c in couleurs[k % len(couleurs)]), .95, 0, .8, 130, Sheen_Weight=.5), pts, rx * .046, 200, 8, 'tresse')


def coussin(R, x, y, z, l, h, rot, mat, g):
    o = O._coussin(R, mat, 0, 0, 0, l, l * .8, h, g, 16, .55, None)
    for q in (o if isinstance(o, (list, tuple)) else [o]):
        if q is not None and hasattr(q, 'location'):
            q.location, q.rotation_euler = (x, y, z), rot


def porte_logis(R, x, y, r, mat, clair):
    """La porte du palier : ronde à gauche, moussue à droite. Aucune vitre : on n'entend que ses gonds."""
    rx = (PI / 2, 0, 0)
    P = O._racine('porte')
    P.parent, P.location = R, (x, y, r + .05)
    O._tour(P, M.bois('noyer', 'z'), [(r * .98, -.02), (r * 1.02, .05), (r * 1.12, .065), (r * 1.20, .04), (r * 1.22, 0)], 64, (0, 0, 0), rot=rx, fond=False, nom='chambranle')
    for i in range(6):
        u0, u1 = -1 + 2 * i / 6, -1 + 2 * (i + 1) / 6
        h = [(u0 + (u1 - u0) * k / 8, math.sqrt(max(0, 1 - (u0 + (u1 - u0) * k / 8) ** 2))) for k in range(9)]
        c = [(a * r + (.003 if k == 0 else -.003 if k == 8 else 0), max(b * r, .002)) for k, (a, b) in enumerate(h)]
        MB._prisme(P, mat, c[::-1] + [(a, -b) for a, b in c], -.03, 0., .004, nom='planche')
    O._sphere(P, m_or(), .026, (r * clair * .72, -.06, -.02), 14, 9)
    O._tour(P, m_or(), [(.022, 0), (.026, .006), (.010, .014), (.010, .035)], 16, (r * clair * .72, -.03, -.02), rot=rx)


def abat_jour(R, x, y, z, r, plafond, energie, nom, couleur=(1., .34, .045), cloche=True):
    """Suspension de verre ambré à côtes et franges de perles."""
    L = O._racine('suspension')
    L.parent, L.location = R, (x, y, z)
    v, f, col = [], [], []
    seg, nn = 120, 14
    prof = [(0, 1.), (.12, 1.04), (.4, .93), (.7, .66), (.92, .30), (1, .16)]
    for j in range(nn + 1):
        u = j / nn
        for i in range(seg):
            t = TAU * i / seg
            pan = abs(math.cos(t * 5))
            k = O._interp(prof, u) * r * (1 - .035 * (1 - pan ** .4))
            v.append((k * math.cos(t), k * math.sin(t), -.3 * r + .88 * r * u - (1 - u) ** 5 * .10 * r * pan ** .5))
            c = math.exp(-((u - .2) / .5) ** 2) * (.25 if pan < .07 or u > .95 or u < .05 else 1) * (.8 + .2 * math.sin(t * 31 + u * 9))
            col.append(tuple(q * c for q in couleur))
    for j in range(nn):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            f.append((a, b, b + seg, a + seg))
    o = O._maille('abatjour', v, f, M.abatjour(), L, angle=35, col=col, recalc=False)
    o.lightgroup, o.visible_shadow = 'lampe', False
    for i in range(0, seg, 3):
        O._sphere(L, M.metal('or'), .0055, Vector(v[i]) + Vector((0, 0, -.012)), 6, 4, (1, 1, 2.0)).visible_shadow = False
    O._tour(L, m_or(), [(.20 * r, .55 * r), (.12 * r, .66 * r), (.05 * r, .72 * r), (.09 * r, .80 * r), (.002, .88 * r)], 20)
    O._tube(L, M.metal('fer'), [(0, 0, .8 * r), (0, 0, plafond - z)], .005, 2, 6, 'chaine')
    point(nom, (x, y, z), energie, (1., .55, .20) if nom == 'lampe' else (1., .74, .32), 'lampe', .06)


def chez_la_loutre(R, W, g, tmp):
    """La mer à la maison : filet, bocaux, bateaux, photos de famille, tricots partout."""
    lai = D.m_laine()
    BLEU, CREME, BRIQUE, VERT, OCRE = (.045, .105, .190), (.56, .46, .32), (.34, .060, .040), (.050, .150, .130), (.46, .25, .050)
    # le mur de gauche, au-dessus de la porte : le filet et ses flotteurs
    D.filet(R, ((-1.36, 1.44), (-.60, 1.50), .30), .060, (22, 9), g, W - .01)
    # les étagères et leurs trésors
    LB.etagere(R, -.60, -.045, 1.20, W, .19)
    LB.etagere(R, -.60, -.045, .965, W, .17)
    D.merveille(R, 'bateau-bouteille', -.44, W - .10, 1.20, large=.27)
    D.bocal(R, -.245, W - .09, 1.20, .040, .130, g, 'coquillages')
    D.bocal(R, -.150, W - .11, 1.20, .034, .100, g, 'sable', 'tissu')
    D.bocal(R, -.080, W - .08, 1.20, .030, .145, g, 'perles')
    D.merveille(R, 'nautile', -.535, W - .09, .965, haut=.155)
    D.merveille(R, 'corail-orange', -.405, W - .085, .965, haut=.165)
    D.bocal(R, -.305, W - .09, .965, .036, .105, g, 'coquillages', 'tissu')
    D.merveille(R, 'boussole', -.205, W - .09, .965, haut=.115, rz=.3)
    lv = D.objet(R, 'livres', -.105, W - .085, .965, haut=.085, graine=41, n=5, rz=.2)
    # le mur près de la cloison : photos, coquillages encadrés
    for k, (x, z, w, h) in enumerate(((-.50, .775, .105, .135), (-.365, .760, .120, .155), (-.225, .785, .095, .120))):
        D.photo_cadre(R, x, W - .004, z, w, h, D.photo(os.path.join(tmp, 'photo%d.png' % k), k), (.05, -.03, .06)[k])
    for x, z, r in ((-.105, .775, .052), (-.115, .630, .040)):
        O._tour(R, M.bois('acajou', 'z'), [(r * .9, 0), (r, .016), (r * 1.18, .012), (r * 1.2, 0)], 40, (x, W - .004, z), rot=(PI / 2, 0, 0), fond=False)
        O._tour(R, M.uni('carton', (.46, .36, .22), .8), [(.001, .003), (r * .95, .003)], 32, (x, W - .004, z), rot=(PI / 2, 0, 0))
        for k in range(9):
            a = PI * (k + .5) / 9
            O._tube(R, M.uni('coquille', (.70, .42, .30), .3, 0, .2, 60, Coat_Weight=.5), [(x, W - .012, z - r * .45), (x + math.cos(a) * r * .55, W - .020, z - r * .45 + math.sin(a) * r * .95)], [r * .03, r * .12], 8, 7, 'cote')
    # la petite commode, et ce qui s'y pose
    D.objet(R, 'commode', -.330, W - .135, .0, haut=.475, taille='petite', graine=4, ton='miel')
    D.merveille(R, 'lampe', -.475, W - .13, .475, haut=.175)
    D.merveille(R, 'lettres', -.335, W - .14, .475, haut=.125, rz=.2)
    D.bocal(R, -.195, W - .12, .475, .040, .110, g, 'coquillages')
    D.plaid(R, -.50, -.28, W - .02, .470, .0, g, [CREME, BLEU, BRIQUE], lai, (4, 4), .26)
    # contre la cloison : la pagaie, le ciré
    x0 = CX - EP / 2 - .045
    O._tube(R, M.bois('miel', 'z'), [(x0, .62, .0), (x0 - .01, .66, .55), (x0 - .005, .70, 1.10)], .011, 12, 10, 'pagaie')
    O._tour(R, M.bois('miel', 'z'), [(.001, 0), (.030, .01), (.046, .08), (.045, .17), (.028, .24), (.012, .27)], 26, (x0 - .004, .695, 1.06), (1, .30, 1))
    # ce qui sèche à la poutre
    for k, x in enumerate((-.33, -.245, -.155)):
        D.chaussette(R, x, .36, 1.515 + .012 * k, 1.0, ([BRIQUE, CREME], [BLEU, CREME, OCRE], [VERT, CREME])[k], g)
    # à gauche, le rideau de la fenêtre et la corbeille à laine
    D.pan(R, -1.44, -1.24, -.72, .06, 1.44, 4, [BLEU, CREME, BLEU, BLEU, OCRE], g, lai, 30, .022, .30)
    D.merveille(R, 'p-pelote', -1.20, -.64, .012, haut=.235, rz=.35)
    D.plaid(R, -1.37, -1.02, -.26, .255, .22, g, [BRIQUE, CREME, BLEU, VERT, OCRE], lai, (6, 6), .24)
    D.bocal(R, -1.085, .235, .438, .038, .100, g, 'coquillages', 'tissu')
    D.objet(R, 'livres', -1.20, .20, .215, haut=.10, graine=12, n=4)
    O._boite(R, M.bois('noyer', 'x'), (.40, .30, .018), (-1.20, .20, .205), .006)
    D.objet(R, 'bateau', -1.20, W - .085, 1.155, large=.30, graine=12)
    LB.etagere(R, -1.40, -1.02, 1.155, W, .17)


def chez_la_mousse(R, W, g, feu, feu2):
    """Un sous-bois sous abat-jour : racines, pots, pluie en bocal, et la collection."""
    rac = M.uni('racine_fine', (.115, .068, .036), .85, 0, .9, 60)
    D.racines_pendantes(R, [(.13, .58, 1.60, .24), (.30, .42, 1.60, .16), (.50, .55, 1.61, .30), (.72, .40, 1.61, .18), (.90, .62, 1.58, .22), (1.18, .50, 1.55, .26), (1.32, .30, 1.50, .34), (1.36, .62, 1.48, .5)], g, rac)
    LB.etagere(R, .11, .53, 1.215, W, .18)
    LB.etagere(R, .11, .53, .945, W, .18)
    D.merveille(R, 'f-bocal-orage', .215, W - .095, 1.215, haut=.205)
    D.merveille(R, 'plante-spirale', .375, W - .095, 1.215, haut=.190)
    D.bocal(R, .480, W - .09, 1.215, .032, .100, g, 'graines', 'tissu')
    D.merveille(R, 'p-champignons', .215, W - .095, .945, haut=.205)
    D.merveille(R, 'pots', .360, W - .095, .945, haut=.180)
    D.bocal(R, .470, W - .09, .945, .038, .110, g, 'mousse')
    # la collection : chaque caillou a sa feuille
    D.casier(R, .320, W - .002, .640, .400, .300, 4, 3, g, feu2)
    D.merveille(R, 'escargot-maison', 1.10, W - .050, .855, haut=.150, rz=-.15)
    D.merveille(R, 'p-nenuphars', 1.335, .30, .0, haut=.150)
    # des plantes qui pendent, des pots au sol
    D.objet(R, 'plante', .585, .40, 1.300, large=.24, graine=21, retombee=.55, brins=12)
    D.objet(R, 'plante', 1.325, -.02, 1.230, large=.22, graine=24, retombee=.70, brins=12)
    for x, y, z, l in ((.585, .40, 1.44, .17), (1.325, -.02, 1.40, .18)):
        for s in (-1, 0, 1):
            O._tube(R, M.uni('ficelle', (.42, .30, .15), .9), [(x, y, z + l), (x + s * .042, y - .010, z - .02)], .0030, 2, 5, 'ficelle')
    # les champignons du mur et du pied de la cloison
    champignons(R, .135, .60, .005, g, 5, .85)
    champignons(R, 1.28, .56, .005, g, 4, 1.05)
    champignons(R, .46, .66, .005, g, 3, .7)
    bra, pied = M.uni('amadou', (.36, .20, .095), .7, 0, .4, 26), M.uni('amadou_b', (.56, .42, .26), .7, 0, .2, 30)
    for k, (x, z, r) in enumerate(((1.385, .98, .060), (1.36, 1.07, .045), (1.395, .86, .040), (.585, .575, .034), (.560, .625, .025))):
        y = W - .002 if x < 1 else .46
        O._tour(R, bra, [(.001, .018), (r * .6, .016), (r, .003), (r * .97, -.006)], 30, (x, y, z), (1, .85, 1), fond=False)
        O._tour(R, pied, [(r * .97, -.006), (r * .5, -.014), (.001, -.016)], 30, (x, y, z), (1, .85, 1), fond=False)
    # la mousse gagne : au pied des murs, autour des étagères, sur les plinthes
    n_ = (0, -1, .25)
    D.coussin_mousse([(.10 + .012 * k, W - .01, .02 + .01 * (k % 3), .050 + .018 * ((k * 7) % 4) / 4, .8, (0, -.6, .8)) for k in range(4)] + [(.60, W - .01, .03, .065, .7, (0, -.6, .8)), (.70, W, .02, .05, .7, (0, -.6, .8)), (1.44, .55, .05, .11, .6, (-.7, -.5, .6)), (1.40, .30, .02, .08, .6, (-.6, -.3, .8)),
                      (.585, W - .01, 1.02, .040, .5, n_), (.560, W - .01, .90, .050, .45, n_), (.60, W - .01, 1.33, .055, .4, n_), (.085, W - .01, 1.08, .045, .5, n_), (.10, W - .01, 1.40, .060, .4, n_), (.80, W - .01, 1.22, .050, .35, n_), (1.30, W - .01, 1.02, .060, .4, n_), (1.24, W - .01, 1.14, .040, .4, n_)], 26000, 6)
    lierre(R, g, [(.085, .30, 1.56), (.095, .22, 1.30), (.085, .30, 1.02), (.095, .20, .78)], 30, feu, feu2, .040)


def construire(o):
    g = random.Random(5)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    nuit_dehors()
    boite.NOEUDS[:] = [(-1.80, 1.78, .17), (1.90, 1.55, .21), (-1.98, .62, .20), (1.80, .18, .15), (-.55, 2.02, .15), (.70, -.42, .15), (-1.25, -.44, .14)]
    racines = [
        ([(-2.7, -1.45, 1.9), (-1.95, -1.66, 1.75), (-1.74, -1.72, 1.0), (-1.70, -1.74, .15), (-1.25, -1.78, -.36), (-.4, -1.72, -.70)], [.24, .20, .17, .19, .22, .30]),
        ([(2.6, -1.45, 2.5), (1.98, -1.62, 1.9), (1.72, -1.68, 1.2), (1.84, -1.72, .5), (1.70, -1.74, -.20), (2.2, -1.66, -.8)], [.28, .22, .17, .18, .22, .30]),
        ([(-2.4, -1.50, 2.35), (-1.0, -1.68, 1.84), (.1, -1.74, 1.96), (1.0, -1.66, 1.83), (1.8, -1.55, 2.2), (2.6, -1.45, 2.3)], [.20, .15, .14, .16, .18, .24]),
        ([(-2.3, -1.50, -.20), (-1.1, -1.70, -.27), (-.1, -1.74, -.33), (.9, -1.72, -.25), (1.7, -1.66, -.33), (2.6, -1.50, -.2)], [.20, .15, .15, .16, .17, .22]),
        ([(-.9, -1.62, 2.5), (-1.15, -1.76, 2.0), (-1.62, -1.80, 1.62), (-1.98, -1.80, 1.1), (-2.4, -1.6, .6)], [.14, .11, .09, .09, .13]),
    ]
    foug = [((1.28, -1.72, 1.80), (-.5, -.35, -.15), .46), ((1.32, -1.70, 1.84), (.35, -.5, -.2), .44), ((-1.66, -1.84, -.06), (-.25, -.5, .7), .42), ((-1.62, -1.84, -.08), (.5, -.45, .45), .38),
            ((1.74, -1.84, -.08), (.5, -.4, .6), .44), ((1.70, -1.84, -.08), (-.35, -.5, .6), .36)]
    C = boite_arbre(7, racines, int(o.get('mousse', 210000)), foug)
    R = O._racine('logis')
    coque(C, m_ecorce('coque', .0))
    plancher(R, C, g, M.bois('miel', 'y'))
    FOND = .78
    W = FOND - .006
    # ---- les deux murs, et la cloison
    tmp = o['sortie']
    os.makedirs(tmp, exist_ok=True)
    pap = mur(R, m_image('papier_ecailles', D.papier_ecailles(os.path.join(tmp, 'papier.png')), .85, (1.02, .98, .92), .62, tissu=False), -1.62, CX, FOND)
    O._boite(R, M.bois('noyer', 'x'), (1.60, .030, .110), (-.82, W - .012, .055), .006)
    O._boite(R, M.bois('noyer', 'x'), (1.60, .030, .030), (-.82, W - .010, 1.475), .006)
    pv = M.uni('planche_verte', (.020, .050, .034), .7, 0, .5, 30)
    x = CX + EP / 2
    while x < 1.62:
        l = g.uniform(.11, .16)
        O._boite(R, pv, (l - .006, .03, 1.75), (x + l / 2, FOND + .004, .87), .007)
        x += l
    for s, m in ((-1, M.bois('noyer', 'z')), (1, M.bois('noyer', 'z'))):
        for y0, y1, h in ((-.90, -.52, 1.72), (-.515, -.10, 1.72), (-.095, .34, 1.72), (.345, .80, 1.72)):
            O._boite(R, m, (EP / 2 - .002, y1 - y0, h), (CX + s * EP / 4, (y0 + y1) / 2, h / 2 + .012), .006)
    O._boite(R, M.bois('miel', 'z'), (EP + .030, .070, 1.72), (CX, -.93, .87), .012)                # le poteau de tête, usé par deux épaules
    O._boite(R, M.bois('noyer', 'y'), (EP + .06, 1.70, .035), (CX, -.07, 1.585), .01)
    for s in (-1, 1):
        O._boite(R, M.bois('noyer', 'y'), (.016, 1.66, .07), (CX + s * (EP / 2 + .008), -.07, .035), .005)     # la plinthe : le mot passe dessous
    for y in (.45, -.35):
        O._tube(R, M.bois('noyer', 'x'), [(-1.6, y, 1.50), (-.5, y, 1.605), (.55, y, 1.61), (1.6, y, 1.51)], [.062, .052, .062], 30, 12, 'poutre')
    # la pendule commune, à cheval sur la cloison
    F = [dict(pendule(R, CX, 1.33, .098, 'baroque', -.965, g), id='commune')]

    # ======== chez la loutre
    porte_logis(R, -.98, FOND, .36, M.bois('miel', 'z'), 1)
    tapis_tresse(R, -.66, -.42, .56, .36, [(.36, .035, .030), (.56, .36, .20), (.20, .030, .035), (.50, .14, .06)], g)
    LB.suspension(R, -.80, -.30, 1.30, 1.62, 40.)
    chez_la_loutre(R, W, g, tmp)
    # une table basse : cruche, fleurs de coton, ouvrage
    tb = M.bois('noyer', 'x')
    O._boite(R, tb, (.44, .34, .035), (-1.20, .20, .42), .01)
    for sx in (-1, 1):
        for sy in (-1, 1):
            O._tour(R, tb, [(.020, 0), (.026, .05), (.016, .2), (.024, .40)], 12, (-1.20 + sx * .17, .20 + sy * .12, 0))
    cr = M.uni('cruche', (.66, .55, .42), .30, 0, .25, 60, Coat_Weight=.4)
    O._tour(R, cr, [(.045, 0), (.070, .025), (.078, .07), (.055, .125), (.040, .150), (.050, .175)], 34, (-1.22, .16, .438), fond=False)
    O._tube(R, cr, [(-1.17, .16, .59), (-1.115, .15, .58), (-1.115, .15, .51), (-1.155, .15, .49)], .009, 20, 8, 'anse')
    cot, tg = M.uni('coton', (.74, .66, .55), .95, 0, .8, 60, Sheen_Weight=.6), M.uni('tige_c', (.16, .11, .05), .8)
    for i in range(8):
        a = TAU * i / 8
        p0, p1 = Vector((-1.22, .16, .60)), Vector((-1.22 + .12 * math.cos(a), .14 + .05 * math.sin(a), .74 + .07 * ((i * 5) % 3)))
        O._tube(R, tg, [p0, p0.lerp(p1, .6) + Vector((0, 0, .02)), p1], .0035, 10, 5, 'tige')
        for k in range(4):
            b = TAU * k / 4 + i
            O._sphere(R, cot, .019, p1 + Vector((.014 * math.cos(b), -.006, .014 * math.sin(b))), 10, 7)
    # coussins, panier de galets, gravures de vagues
    coussin(R, -1.18, -.44, .085, .42, .16, (.0, .0, .5), M.uni('coussin_r', (.34, .050, .040), .95, 0, .6, 120, Sheen_Weight=.5), g)
    coussin(R, -1.24, -.36, .20, .36, .13, (.5, .2, .9), M.uni('coussin_o', (.55, .30, .07), .95, 0, .6, 120, Sheen_Weight=.5), g)
    M2._cailloux(R, M.uni('galet', (.22, .24, .25), .35, 0, .2, 30), [(-.655 + g.uniform(-.05, .05), .60 + g.uniform(-.05, .05), .03 + .02 * k, g.uniform(.018, .030)) for k in range(4) for _ in range(5)], 2)
    O._tour(R, M.uni('osier', (.38, .22, .08), .8, 0, .9, 160), [(.07, 0), (.10, .02), (.115, .07), (.11, .085)], 30, (-.655, .60, .0), fond=False, module=lambda t, i: 1 + .03 * math.sin(t * 24))

    # ======== chez l'être de mousse
    porte_logis(R, 1.06, FOND, .36, M.bois('noyer', 'z'), -1)
    tapis_tresse(R, .66, -.42, .54, .36, [(.20, .17, .055), (.40, .30, .16), (.10, .13, .035), (.34, .20, .09)], g)
    vf, vf2 = M.uni('lierre', (.085, .205, .028), .45, 0, 0, 20, Sheen_Weight=.1), M.uni('lierre2', (.16, .29, .045), .45, 0, 0, 20, Sheen_Weight=.1)
    lierre(R, g, [(.10, W - .03, 1.58), (.35, W - .05, 1.52), (.56, W - .05, 1.40), (.58, W - .05, 1.15), (.56, W - .04, .84)], 40, vf, vf2)
    lierre(R, g, [(.55, W - .04, 1.58), (.78, W - .05, 1.42), (1.02, W - .05, 1.36), (1.25, W - .06, 1.12), (1.30, W - .06, .8)], 48, vf, vf2)
    lierre(R, g, [(.15, .2, 1.56), (.30, .1, 1.40), (.26, .05, 1.18)], 20, vf, vf2, .05)
    lierre(R, g, [(1.28, -.2, 1.40), (1.33, -.3, 1.10), (1.27, -.3, .75), (1.32, -.25, .45)], 34, vf, vf2)
    LB.etagere(R, .60, 1.02, 1.02, W, .18)
    chez_la_mousse(R, W, g, vf, vf2)
    # la cloche à mousse (son jardin) et les trois cailloux
    O._tour(R, M.bois('noyer', 'x'), [(.001, 0), (.095, 0), (.10, .012), (.09, .022), (.001, .024)], 34, (.72, W - .095, 1.02))
    rg = np.random.default_rng(3)
    Pm = np.array([(.72 + .07 * math.cos(a) * r, W - .095 + .07 * math.sin(a) * r, 1.045 + .045 * (1 - r * r) + .008 * math.sin(a * 5)) for a, r in zip(rg.uniform(0, TAU, 2600), rg.uniform(0, 1, 2600) ** .5)])
    brins('jardin', Pm, np.tile([0., -.1, 1.], (len(Pm), 1)), len(Pm), .030, m_mousse(), 5, .0013, .5)
    O._sphere(R, M.uni('terre', (.07, .045, .02), .9), .068, (.72, W - .095, 1.045), 18, 10, (1, 1, .55))
    O._tour(R, M.verre('cloche'), [(.082, .024), (.084, .05), (.082, .15), (.062, .20), (.030, .222), (.001, .226)], 36, (.72, W - .095, 1.02), fond=False).visible_shadow = False
    O._sphere(R, M.verre('cloche'), .012, (.72, W - .095, 1.255), 12, 8)
    # l'arrosoir, un rondin pour s'asseoir, un pot de trèfle
    # (l'arrosoir et les trois cailloux sont joués en direct)
    O._tour(R, M.uni('ecorce_rondin', (.075, .045, .026), .9, 0, .9, 40), [(.150, 0), (.158, .05), (.150, .18), (.145, .235)], 40, (.28, .50, 0), module=lambda t, i: 1 + .03 * math.sin(t * 17) + .02 * math.sin(t * 31))
    O._tour(R, M.bois('miel', 'x'), [(.001, .238), (.140, .236), (.146, .230)], 40, (.28, .50, 0))
    O._tour(R, M.uni('terrecuite', (.36, .13, .06), .75, 0, .3, 50), [(.045, 0), (.062, .085), (.070, .088), (.068, .105), (.058, .105)], 28, (.60, .56, 0), fond=False)
    v, f = [], []
    for i in range(16):
        a, h = g.uniform(0, TAU), g.uniform(.07, .17)
        b = Vector((.60 + .035 * math.cos(a), .56 + .035 * math.sin(a), .095))
        p = b + Vector((.05 * math.cos(a), .05 * math.sin(a) - .02, h))
        O._tube(R, vf2, [b, b.lerp(p, .6) + Vector((0, 0, .012)), p], .0025, 8, 5, 'tige')
        for k in range(3):
            q = TAU * k / 3 + i
            M2._feuille(v, f, p, Vector((math.cos(q), -.2, math.sin(q) * .55 + .1)), Vector((0, -.8, .9)), .034, .016, .1)
    O._maille('trefle', v, f, vf, R, angle=80, recalc=False)
    abat_jour(R, 1.00, -.34, 1.36, .115, 1.62, 21., 'lampe2', (1., .58, .12))
    # au bord : champignons, baies
    champignons(R, -1.46, -1.66, -.18, g, 4, 1.35)
    champignons(R, 1.10, -1.64, -.24, g, 3, .8)
    baies(R, 1.58, -1.72, .05, g, 14, -1)
    aire('foyer', (-1.35, -1.0, .7), (-.4, .3, .6), .5, 3.5, (1., .42, .14), 'lampe')
    aire('poteau', (CX - .10, -1.62, .92), (CX, -.95, 1.22), .22, 1.7, (1., .62, .26), 'lampe')     # la pendule commune et le poteau
    aire('sousbois', (1.35, -1.0, .8), (.4, .3, .6), .6, 7.0, (.95, .93, .55), 'lampe')

    return dict(pendules=F, flammes=[], lampe=[-.80, -.30, 1.34], lampe2=[1.00, -.34, 1.36], coupe=CX, cloison=[CX, EP, -.965], rondin=[.28, .50, .238], tablebasse=[-1.20, .20, .438],
                portes=[[-.98, FOND, .41, .36], [1.06, FOND, .41, .36]], cailloux=[[.88, .026], [.93, .019], [.965, .014]], arrosoir=[1.17, .02], bornes=[[-1.4, -1.25, 0.], [1.4, .75, 1.55]], fond=FOND)


if __name__ == '__main__':
    o = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
    f = construire(o)
    print('objets', len(bpy.data.objects), 'faces', sum(len(m.polygons) for m in bpy.data.meshes))
    cuire(f, o['sortie'], o)
