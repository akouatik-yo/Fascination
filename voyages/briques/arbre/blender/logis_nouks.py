"""La grande chambre des trois nouks : ils dorment dans les pantoufles des autres.
   M/blender/bl.sh logis_nouks.py --sortie=DOSSIER [--l=640 --e=24 --quoi=image,parts,distances,volume] [--mousse=0]"""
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
import logis_cloison as LC                                                 # noqa: E402

FLOCON = ['....x....', '.x..x..x.', '..x.x.x..', '...xxx...', 'xxxx.xxxx', '...xxx...', '..x.x.x..', '.x..x..x.', '....x....']
FLEUR = ['.........', '....x....', '.xx.x.xx.', '.xxx.xxx.', '...xox...', '.xxx.xxx.', '.xx.x.xx.', '....x....', '.........']
RAMEAU = ['....x....', '..x.x.x..', '...xxx...', '.x..x..x.', '..x.x.x..', '...xxx...', '....x....', '....x....', '.........']
ROUGE, CREME, BLEU, JAUNE, VERT = (.42, .030, .028), (.62, .52, .38), (.035, .095, .190), (.60, .31, .030), (.085, .130, .030)
MOTIFS = dict(rouge=(CREME, ROUGE, ROUGE, FLOCON), bleue=(BLEU, CREME, CREME, FLEUR), jaune=(JAUNE, VERT, ROUGE, RAMEAU))


def forme(t, v, e=1., large=1., haut=1.):
    """Le dessus d'une pantoufle : t tourne (0 = la pointe, vers nous), v monte du sol au bord de l'ouverture."""
    c, s = np.cos(t), np.sin(t)
    av = .5 + .5 * c
    P0 = np.stack([.175 * s, -.070 - .265 * c, .012 + 0 * t], -1)
    P1 = np.stack([.235 * s, -.070 - .325 * c, .115 + .02 * av], -1)
    zr = .205 + .265 * (1 - av) ** 1.25
    P2 = np.stack([.190 * s, -.02 - .250 * c, zr * (.80 + .36 * av)], -1)
    P3 = np.stack([.158 * s, .035 - .140 * c, zr], -1)
    v = v[..., None]
    P = (1 - v) ** 3 * P0 + 3 * v * (1 - v) ** 2 * P1 + 3 * v * v * (1 - v) * P2 + v ** 3 * P3
    return P * np.array([e * large, e, e * haut])


def nappe_forme(nt, nv, e, dehors=0., **k):
    t, v = np.meshgrid(np.linspace(0, TAU, nt, endpoint=False), np.linspace(0, 1, nv), indexing='ij')
    f = lambda a, b: forme(a, b, e, **k)                                   # noqa: E731
    P = f(t, v)
    h = 1e-3
    N = np.cross(f(t + h, v) - f(t - h, v), f(t, np.minimum(v + h, 1)) - f(t, np.maximum(v - h, 0)))
    N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
    P = P + N * dehors
    i, j = np.meshgrid(np.arange(nt), np.arange(nv - 1), indexing='ij')
    i, j = i.ravel(), j.ravel()
    q = (i + 1) % nt
    return P.reshape(-1, 3), np.stack([i * nv + j, q * nv + j, q * nv + j + 1, i * nv + j + 1], -1), N.reshape(-1, 3)


def colorier(ob, col):
    a = ob.data.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.concatenate([np.asarray(col, 'f4'), np.ones((len(col), 1), 'f4')], 1).ravel())


def m_laine():
    import matieres as H
    n = H.N('laine_mailles')
    L = n.loc('objet')
    c = n.attr('col', 0)
    b = n.bruit(L, 260., 4., .7)
    c = n.mele(n.rampe(b, (.35, 0), (.7, 1)), n.mele(.45, c, (.02, .012, .008)), c)
    n.p(Base_Color=c, Roughness=.95, Specular_IOR_Level=.12, Sheen_Weight=.55, Sheen_Roughness=.4, Normal=n.relief(b, .6, .0015))
    return n.m


def pantoufle(R, x, y, rot, sorte, g, e=1., mat=None):
    """Tricotée maille à maille : chaque maille est un petit V de laine, colorié par son motif."""
    K = O._racine('pantoufle')
    K.parent, K.location, K.rotation_euler = R, (x, y, .012), (0, 0, rot)
    fond, mo, bande, dessin = MOTIFS[sorte]
    sombre = M.uni('doublure_' + sorte, tuple(c * .30 for c in fond), .95, 0, .4, 90)
    for d, nom in ((-.005, 'fond'), (-.020, 'doublure')):
        P, Q, _ = nappe_forme(72, 24, e, d)
        maillage(nom, P, Q if d > -.01 else Q[:, ::-1], sombre if d > -.01 else M.uni('molleton', (.50, .38, .24), .95, 0, .9, 150, Sheen_Weight=.6)).parent = K
    nt, nv = 72, 32
    tt, vv = np.meshgrid(np.arange(nt), np.arange(nv), indexing='ij')
    tt, vv = tt.ravel(), vv.ravel()
    sph = [(math.sin(PI * i / 4) * math.cos(TAU * j / 6), math.sin(PI * i / 4) * math.sin(TAU * j / 6), math.cos(PI * i / 4)) for i in range(5) for j in range(6)]
    S = np.array(sph)
    F0 = np.array([(i * 6 + j, i * 6 + (j + 1) % 6, (i + 1) * 6 + (j + 1) % 6, (i + 1) * 6 + j) for i in range(4) for j in range(6)])
    Pt, Ft, Ct = [], [], []
    rg = np.random.default_rng(len(sorte))
    for s in (-1, 1):
        t = (tt + .5 + s * .24) / nt * TAU
        v = (vv + .5) / nv
        h = 2e-3
        c = forme(t, v, e)
        a = forme(t + s * .20 / nt * TAU, np.minimum(v + .5 / nv, 1), e) - forme(t - s * .20 / nt * TAU, np.maximum(v - .5 / nv, 0), e)
        du = forme(t + h, v, e) - forme(t - h, v, e)
        dv = forme(t, np.minimum(v + h, 1), e) - forme(t, np.maximum(v - h, 0), e)
        N = np.cross(du, dv)
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        la = np.linalg.norm(a, axis=1, keepdims=True)
        A_ = a / la
        B = np.cross(N, A_)
        larg = np.linalg.norm(forme(t + TAU / nt, v, e) - forme(t, v, e), axis=1)[:, None]
        q = c[:, None] + S[None, :, 2:3] * (A_ * la * .66)[:, None] + S[None, :, 0:1] * (B * larg * .33)[:, None] + S[None, :, 1:2] * (N * .0062)[:, None]
        Pt.append(q.reshape(-1, 3))
        Ft.append((np.arange(len(t))[:, None, None] * 30 + F0[None]).reshape(-1, 4) + len(t) * 30 * (0 if s < 0 else 1))
        # le motif : une frise de dessins à mi-hauteur, des rangs de couleur dessous et dessus
        li, co = (vv - 9), (tt + 4) % 12
        col = np.tile(np.array(fond), (len(tt), 1))
        D = np.array([[{'x': 1, 'o': 2}.get(ch, 0) for ch in r] + [0, 0, 0] for r in dessin])
        ok = (li >= 0) & (li < 9)
        k = np.where(ok, D[np.clip(8 - li, 0, 8), co], 0)
        col[k == 1], col[k == 2] = mo, bande
        rang = (vv == 5) | (vv == 22) | ((vv == 7) & (tt % 2 == 0)) | ((vv == 20) & (tt % 2 == 0)) | (vv <= 1)
        col[rang] = bande
        col *= rg.uniform(.82, 1.12, len(col))[:, None]
        Ct.append(np.repeat(col, 30, 0))
    ob = maillage('mailles', np.concatenate(Pt), np.concatenate(Ft), mat)
    ob.parent = K
    colorier(ob, np.concatenate(Ct))
    # le bord : un gros bourrelet de côtes, en torsade
    a = np.linspace(0, TAU, 181)
    bord = forme(a, np.ones(181), e)
    brd = M.uni('bord_' + sorte, tuple(min(1, c * 1.05) for c in (CREME if sorte != 'jaune' else JAUNE)), .95, 0, .9, 220, Sheen_Weight=.55)
    for k in (0, 1):
        w = a * 21 + k * PI
        ray = bord - np.array([0, .035 * e, 0])
        ray[:, 2] = 0
        ray /= np.linalg.norm(ray, axis=1, keepdims=True)
        p = bord + ray * (np.cos(w) * .0105 * e)[:, None] + np.stack([0 * a, 0 * a, np.sin(w) * .0105 * e + .004], -1)
        O._tube(K, brd, [Vector(q) for q in p], .0135 * e, 400, 8, 'bourrelet')
    O._tour(K, M.uni('semelle', (.16, .075, .030), .7, 0, .3, 60), [(.001, 0), (1., 0), (1.02, .05), (.97, .09)], 48, (0, -.070 * e, -.010), (.180 * e, .272 * e, .22))


def sabot(R, x, y, rot, e, mat, dedans):
    K = O._racine('sabot')
    K.parent, K.location, K.rotation_euler = R, (x, y, .012), (0, 0, rot)
    for d, m in ((0., mat), (-.014, dedans)):
        P, Q, _ = nappe_forme(64, 24, e, d, large=.80, haut=.52)
        maillage('sabot', P, Q if d == 0 else Q[:, ::-1], m).parent = K


def botte(R, x, y, rot, e):
    """Une vieille botte lacée, à qui il manque sa sœur."""
    K = O._racine('botte')
    K.parent, K.location, K.rotation_euler, K.scale = R, (x, y, .012), (0, 0, rot), (e, e, e)
    cuir, semelle = M.uni('cuir_botte', (.095, .038, .016), .42, 0, .5, 26, Coat_Weight=.15), M.uni('semelle_b', (.030, .018, .010), .7, 0, .3)
    O._tour(K, cuir, [(.070, .06), (.078, .12), (.074, .20), (.084, .30), (.098, .40), (.104, .43), (.094, .435), (.085, .40), (.070, .28)], 40, (0, .03, 0), fond=False, module=lambda t, i: 1 + .02 * math.sin(t * 5 + i) + .02 * math.sin(t * 9))
    O._tube(K, cuir, [(0, .07, .065), (0, .0, .085), (0, -.09, .080), (0, -.19, .058), (0, -.235, .045)], [.060, .078, .066, .064, .030], 40, 18, 'pied')
    O._boite(K, semelle, (.125, .33, .022), (0, -.075, .012), .010)
    O._boite(K, semelle, (.115, .11, .05), (0, .055, .020), .008)
    lac = M.uni('lacet', (.40, .28, .13), .9)
    for k in range(6):
        z = .13 + .048 * k
        for s in (-1, 1):
            O._tube(K, lac, [(-s * .032, -.045 - .004 * k, z), (0, -.060 - .004 * k, z + .020), (s * .034, -.045 - .005 * k, z + .042)], .004, 10, 6, 'lacet')
    O._tube(K, lac, [(.02, -.065, .41), (.06, -.10, .36), (.05, -.11, .26), (.07, -.10, .20)], .0038, 24, 6, 'lacet')


def edredon(R, x0, x1, y, z, g, mat):
    """Un plaid de carrés tricotés, à moitié tombé du banc."""
    n, m = 150, 110
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij')
    pl = bruit(np.stack([u.ravel() * 5, v.ravel() * 4, 0 * u.ravel()], -1), 4).reshape(u.shape) - .5
    x = x0 + (x1 - x0) * u + .03 * np.sin(v * 7)
    s = v * .78                                                          # longueur le long du drap : sur le banc, puis il pend
    bord = .34
    yy = np.where(s < bord, y - s, y - bord - .018 * np.sin((s - bord) * 9) - .03 * np.sin(u * 23 + 1) * np.clip((s - bord) * 4, 0, 1))
    zz = np.where(s < bord, z + .045 + .050 * np.sin(u * 11 + v * 5) * np.sin(v * 9 + 1) + .06 * pl, z + .035 - np.clip(s - bord, 0, 1) * .86)
    c, l = np.floor(u * 11).astype(int), np.floor(v * 7).astype(int)
    T = np.array([(.36, .035, .035), (.10, .060, .120), (.44, .21, .030), (.055, .115, .095), (.48, .33, .17), (.20, .045, .060)])
    col = T[(c * 5 + l * 3 + (c * l) % 4) % 6]
    b = np.minimum(np.abs(u * 11 - np.round(u * 11)), np.abs(v * 7 - np.round(v * 7)))
    col = np.where((b < .07)[..., None], np.array([.50, .40, .26]), col)
    zz = zz + .006 * np.sin(u * 11 * 9 * PI) * np.sin(v * 7 * 9 * PI)
    P = np.stack([x, yy, zz], -1).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing='ij')
    i, j = i.ravel(), j.ravel()
    ob = maillage('plaid', P, np.stack([i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j], -1), mat)
    colorier(ob, col.reshape(-1, 3))


def lanterne(R, x, y, z, r, plafond, energie):
    """Une lanterne de papier orange, à côtes, suspendue bas."""
    L = O._racine('lanterne')
    L.parent, L.location = R, (x, y, z)
    v, f, col = [], [], []
    seg, nn = 96, 26
    for j in range(nn + 1):
        u = j / nn
        b = PI * (.06 + .88 * u)
        for i in range(seg):
            t = TAU * i / seg
            c = abs(math.cos(t * 6))
            k = math.sin(b) ** .85 * r * (1 - .045 * (1 - c ** .5))
            v.append((k * math.cos(t), k * math.sin(t), -math.cos(b) * r * 1.18))
            e = (.30 if c < .08 else 1.) * (.55 + .45 * math.exp(-((u - .42) / .30) ** 2))
            col.append((1. * e, .25 * e, .030 * e))
    for j in range(nn):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            f.append((a, b, b + seg, a + seg))
    o = O._maille('lanterne', v, f, M.abatjour(), L, angle=60, col=col, recalc=False)
    o.lightgroup, o.visible_shadow = 'lampe', False
    for s in (-1, 1):
        O._tour(L, m_or(), [(.001, 0), (.24 * r, 0), (.26 * r, .05 * r), (.16 * r, .12 * r), (.05 * r, .2 * r), (.001, .22 * r)], 24, (0, 0, s * 1.14 * r), rot=(0 if s > 0 else PI, 0, 0))
    O._tube(L, M.metal('fer'), [(0, 0, 1.2 * r), (0, 0, plafond - z)], .005, 2, 6, 'chaine')
    point('lampe', (x, y, z), energie, (1., .50, .17), 'lampe', .07)


def foisonne(R, W, g, lai, tmp):
    """Tout ce que laissent les pensionnaires : patères, jouets, tricots, valises, souliers sans leur frère."""
    W -= .020
    BLEU, CREME, BRIQUE, VERT, OCRE = (.045, .105, .190), (.56, .46, .32), (.34, .060, .040), (.050, .150, .130), (.46, .25, .050)
    # les patères au-dessus de la porte : écharpe, sac, chapeau
    O._boite(R, M.bois('noyer', 'x'), (.84, .022, .070), (-1.03, W - .012, 1.235), .008)
    for k, x in enumerate((-1.38, -1.21, -1.03, -.85, -.68)):
        O._tube(R, m_or(), [(x, W - .02, 1.235), (x, W - .065, 1.225), (x, W - .080, 1.255)], .0075, 10, 7, 'patere')
    D.pan(R, -1.43, -1.31, W - .085, .90, 1.24, 2, [BRIQUE, CREME], g, lai, 12, .012)
    D.pan(R, -.735, -.625, W - .085, .965, 1.24, 2, [VERT, CREME, OCRE], g, lai, 16, .012)
    D.merveille(R, 'cape', -1.20, W - .10, .930, haut=.30)
    fe = M.uni('feutre', (.10, .075, .050), .95, 0, .5, 90, Sheen_Weight=.5)
    O._tour(R, fe, [(.001, .085), (.050, .082), (.064, .050), (.068, .006), (.120, -.004), (.122, -.010), (.066, -.004)], 40, (-1.03, W - .10, 1.235), (1, .8, 1), rot=(.25, 0, 0), fond=False)
    O._tour(R, M.uni('ruban_ch', BRIQUE, .6), [(.0695, .004), (.0685, .022)], 40, (-1.03, W - .10, 1.235), (1, .8, 1), rot=(.25, 0, 0), fond=False)
    # l'étagère du vase, puis deux autres, chargées
    D.objet(R, 'livres', -.48, W - .10, 1.06, haut=.10, graine=23, n=5, rz=.1)
    D.bocal(R, -.355, W - .09, 1.06, .040, .115, g, 'perles', 'tissu')
    D.bocal(R, -.265, W - .11, 1.06, .030, .085, g, 'graines')
    LB.etagere(R, .10, .80, 1.235, W, .18)
    LB.etagere(R, .10, .80, .975, W, .18)
    for ident, x, z, h in (('f-maison', .185, 1.235, .165), ('f-boite-musique-cygne', .365, 1.235, .165), ('f-toupie', .500, 1.235, .100), ('p-montgolfiere', .655, 1.235, .215), ('f-sablier', .165, .975, .165), ('f-train', .345, .975, .105), ('p-boite-hibou', .545, .975, .150), ('f-pantin', .715, .975, .185)):
        D.merveille(R, ident, x, W - .09, z, haut=h)
    D.bocal(R, .255, W - .08, .975, .028, .090, g, 'perles')
    # les dessins épinglés
    for k, x, z, w, h in ((3, .96, 1.06, .135, .165), (4, 1.135, 1.02, .130, .160), (3, -.42, .84, .105, .130), (4, -.24, .815, .110, .135)):
        D.photo_cadre(R, x, W - .002, z, w, h, D.photo(os.path.join(tmp, 'dessin%d.png' % k), k), g.uniform(-.06, .06))
    # la lessive de toute la pension, à la poutre
    O._tube(R, M.uni('ficelle', (.42, .30, .15), .9), [(-1.30, .34, 1.46), (-.5, .33, 1.475), (.3, .33, 1.47), (.84, .34, 1.50)], .0035, 30, 5, 'fil')
    tr = [[BRIQUE, CREME], [BLEU, CREME, OCRE], [VERT, CREME], [OCRE, BRIQUE], [CREME, (.20, .11, .17)], [BLEU, CREME]]
    for k in range(13):
        x = -1.20 + k * .158
        if k in (4, 9):
            D.pan(R, x - .055, x + .055, .335, 1.30, 1.466, 2, [g.choice([CREME, OCRE])], g, lai, 6, .010)
        else:
            D.chaussette(R, x, .335, 1.462, g.uniform(.72, .95), tr[k % 6], g)
    # sous le banc : valises, panier ; au sol : des souliers, des coussins
    D.objet(R, 'malle', .64, .56, .0, haut=.235, graine=3, ouverte=False)
    D.merveille(R, 'p-pelote', 1.10, .50, .0, haut=.225)
    for px, py, a, s, e in ((-.50, .58, .5, 'jaune', .42), (-.33, .60, .1, 'jaune', .42), (.17, .60, -.2, 'rouge', .46), (.33, .57, -.5, 'rouge', .46), (-.06, .62, .0, 'bleue', .38)):
        pantoufle(R, px, py, a, s, g, e, lai)
    LC.coussin(R, 1.30, -.28, .075, .40, .15, (.0, .05, .4), M.uni('coussin_v', VERT, .95, 0, .6, 120, Sheen_Weight=.5), g)
    LC.coussin(R, 1.33, -.22, .190, .34, .13, (.25, .15, 1.0), M.uni('coussin_b', BRIQUE, .95, 0, .6, 120, Sheen_Weight=.5), g)
    D.merveille(R, 'f-parapluie-neige', -1.38, .02, .0, haut=.52)
    D.pan(R, 1.20, 1.42, -.72, .05, 1.42, 4, [(.20, .050, .060), (.20, .050, .060), OCRE, (.20, .050, .060), CREME], g, lai, 34, .022, .30)


def construire(o):
    g = random.Random(9)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    nuit_dehors()
    boite.NOEUDS[:] = [(-1.86, 1.52, .20), (1.82, 1.80, .17), (1.98, .55, .20), (-1.80, .15, .15), (.45, 2.00, .15), (-.60, -.42, .15), (1.30, -.44, .14)]
    racines = [
        ([(-2.7, -1.45, 2.3), (-1.90, -1.62, 1.85), (-1.70, -1.70, 1.1), (-1.82, -1.72, .45), (-1.66, -1.74, -.22), (-2.1, -1.66, -.8)], [.27, .21, .17, .18, .22, .30]),
        ([(2.6, -1.45, 1.8), (1.95, -1.64, 1.66), (1.73, -1.70, 1.0), (1.74, -1.74, .2), (1.28, -1.78, -.34), (.5, -1.72, -.70)], [.25, .21, .17, .18, .22, .30]),
        ([(-2.5, -1.50, 2.25), (-1.1, -1.66, 1.86), (.0, -1.74, 1.93), (1.1, -1.66, 1.84), (1.9, -1.55, 2.25), (2.6, -1.45, 2.4)], [.20, .15, .14, .16, .18, .24]),
        ([(-2.3, -1.50, -.25), (-1.0, -1.70, -.30), (.1, -1.74, -.26), (1.0, -1.72, -.31), (1.8, -1.66, -.24), (2.6, -1.50, -.2)], [.20, .15, .15, .16, .17, .22]),
        ([(1.0, -1.62, 2.5), (1.20, -1.76, 2.0), (1.64, -1.80, 1.60), (2.0, -1.80, 1.1), (2.4, -1.6, .6)], [.14, .11, .09, .09, .13]),
    ]
    foug = [((-1.30, -1.72, 1.82), (.5, -.35, -.15), .46), ((-1.34, -1.70, 1.84), (-.35, -.5, -.2), .44), ((1.68, -1.84, -.06), (.25, -.5, .7), .42), ((1.64, -1.84, -.08), (-.5, -.45, .45), .38), ((-1.74, -1.84, -.08), (-.4, -.4, .6), .42)]
    C = boite_arbre(11, racines, int(o.get('mousse', 210000)), foug)
    R = O._racine('logis')
    coque(C, m_ecorce('coque', .0))
    plancher(R, C, g, M.bois('miel', 'y'))
    FOND = .78
    W = FOND - .006
    br = M.uni('planche_brune', (.150, .060, .026), .7, 0, .5, 30)
    x = -1.62
    while x < 1.62:
        l = g.uniform(.10, .15)
        O._boite(R, br, (l - .006, .03, 1.75), (x + l / 2, FOND + .004 + g.uniform(0, .006), .87), .007)
        x += l
    O._boite(R, M.bois('noyer', 'x'), (3.2, .030, .10), (0, W - .010, .05), .006)
    O._boite(R, M.bois('noyer', 'x'), (3.2, .034, .045), (0, W - .012, .66), .008)
    for y in (.45, -.35):
        O._tube(R, M.bois('noyer', 'x'), [(-1.6, y, 1.50), (-.5, y, 1.605), (.55, y, 1.61), (1.6, y, 1.51)], [.062, .052, .062], 30, 12, 'poutre')
    os.makedirs(o['sortie'], exist_ok=True)
    LC.mur(R, m_image('papier_semis', D.papier_semis(os.path.join(o['sortie'], 'papier.png')), .85, (1.1, 1., 1.), 1.15, tissu=False), -1.62, 1.62, FOND - .022, .66, 1.72)
    LC.porte_logis(R, -1.02, FOND - .02, .38, M.bois('miel', 'z'), 1)

    # les trois pantoufles, et ceux qui attendent leur pied
    lai = m_laine()
    for (px, py, a), s in zip(PANTOUFLES, ('rouge', 'bleue', 'jaune')):
        pantoufle(R, px, py, a, s, g, 1., lai)
    botte(R, -1.20, .22, .45, .92)
    for px, py, a in ((1.22, .22, -.5), (1.38, .16, -.8)):
        sabot(R, px, py, a, .50, M.bois('miel', 'y'), M.uni('creux_s', (.07, .035, .015), .8))
    LC.tapis_tresse(R, 0., -.34, 1.10, .38, [(.36, .035, .030), (.54, .38, .20), (.085, .100, .130), (.50, .24, .045), (.20, .030, .035)], g)

    # le banc, le plaid, les oreillers ; les livres et le vase de baies
    O._boite(R, M.bois('noyer', 'x'), (1.30, .42, .045), (.92, .55, .33), .010)
    for px in (.34, 1.48):
        O._boite(R, M.bois('noyer', 'z'), (.045, .36, .32), (px, .55, .16), .008)
    edredon(R, .36, 1.16, W - .03, .345, g, lai)
    for (px, pz, l, h, rot, c) in ((.62, .50, .42, .17, (.9, .05, .1), (.20, .11, .17)), (.98, .48, .38, .16, (.8, -.1, -.1), (.36, .18, .05))):
        LC.coussin(R, px, W - .10, pz, l, h, rot, M.uni('oreiller%d' % (pz * 100), c, .95, 0, .6, 120, Sheen_Weight=.5), g)
    LB.etagere(R, -.58, -.02, 1.06, W, .19)
    O._tour(R, M.verre('vase'), [(.030, 0), (.046, .01), (.050, .07), (.036, .115), (.040, .135)], 30, (-.12, W - .10, 1.06), fond=False).visible_shadow = False
    ti, ba = M.uni('tige_v', (.12, .060, .025), .8), M.uni('baie_v', (.50, .022, .020), .25, 0, 0, 20, Coat_Weight=.5)
    grappes = []
    for i, (dx, dz, c) in enumerate(((-.14, .22, .03), (-.05, .30, .0), (.06, .29, .0), (.13, .20, -.01), (-.19, -.02, .07))):
        p0, p2 = Vector((-.12, W - .10, 1.10)), Vector((-.12 + dx, W - .13 - c, 1.17 + dz))
        p1 = Vector((-.12 + dx * .55, W - .11, 1.22 + dz * .55))
        pts = O._catmull([p0, p1, p2], 24)
        O._tube(R, ti, pts, [.0035, .0018], 24, 5, 'tige')
        for k in range(9):
            q = pts[9 + int(k * 1.7)] + Vector((g.uniform(-.018, .018), g.uniform(-.018, .012), g.uniform(-.016, .016)))
            O._sphere(R, ba, g.uniform(.0085, .012), q, 10, 7)
        grappes.append([round(float(c_), 4) for c_ in p2])
    lanterne(R, 1.04, -.16, 1.27, .165, 1.62, 62.)
    foisonne(R, W, g, lai, o['sortie'])
    champignons(R, 1.48, -1.66, -.16, g, 4, 1.35)
    champignons(R, -1.14, -1.64, -.24, g, 3, .8)
    baies(R, -1.60, -1.72, .05, g, 14, 1)
    aire('foyer', (-1.25, -1.0, .8), (-.2, .2, .4), .7, 8.5, (1., .44, .15), 'lampe')
    return dict(pendules=[], flammes=[], lampe=[1.04, -.16, 1.27], pantoufles=[[a, b, c] for a, b, c in PANTOUFLES], porte=[-1.02, FOND, .43, .38], grappe=grappes[4], banc=[.28, 1.55, .34, .36],
                botte=[-1.20, .22], bornes=[[-1.4, -1.25, 0.], [1.4, .75, 1.55]], fond=FOND)


PANTOUFLES = ((-.77, -.30, .18), (.11, -.34, .0), (.66, -.30, -.16))

if __name__ == '__main__':
    o = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
    f = construire(o)
    print('objets', len(bpy.data.objects), 'faces', sum(len(m.polygons) for m in bpy.data.meshes))
    cuire(f, o['sortie'], o)
