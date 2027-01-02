"""La grande verrière : le laboratoire du module Paillasse & Compagnie, repris tel quel sous les étages du manoir, et la serre qui s'ouvre devant lui.
`construire(reve=False, lod=0, argile=False)` bâtit la scène. Lancé seul (par bl.sh) :
  verriere.py --apercu=<vue,vue|tout> [--argile] [--rebatir] [--reve] [--l=640 --e=24 --t=45] [--sortie=…/%s.exr] [--pos= --az= --el= --fov=]
  verriere.py --vue=<vue,vue> [--l= --n= --e=]   passes du panorama (reprenable)      verriere.py --geometrie=<dossier>   decor.glb, lieux.json
Repère : X est, Y nord, Z haut, mètres ; origine au sol = (42 ; +1,5) du repère du hall. Laboratoire : x de -8,56 à -2, y de -10,5 à -1,3 (le mur du fond à l'ouest, le vitrage au sud). Serre : x de -2 à 14,5.
Dossiers : VERRIERE_TRAVAIL (scènes, passes), VERRIERE_IMAGES (peintures), VERRIERE_LABO (labo.json, labo.bin de verriere_labo.mjs).
Groupes de lampes : nuit ; bougies (réverbères, suspensions, pendules) ; sable (canal V : ce qui luit tout seul, eau, corail, orchidées, sable) ; lampe (verrerie, blob, étuve, repaire)."""
import sys, os, math, json, time, glob
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hall as HL
from hall import Hall, ogive, plein, rond, large
from forge import Forge, Repere, A, unit, gauchir, rect, coupe, dedans
PI, TAU = math.pi, math.tau
VUES = dict(
    seuil=dict(pos=(-9.62, -3.5, 1.62), az=91, el=5, champ=43, nom='Entrer par le laboratoire'),
    paillasse=dict(pos=(-.50, -7.75, 2.30), az=278, el=1, champ=48, nom='Le laboratoire'),
    verrerie=dict(pos=(-5.06, -4.99, 1.28), az=88, el=2, champ=46, nom='Entre les ballons'),
    arche=dict(pos=(-1.55, -2.9, 1.62), az=62, el=23, champ=48, nom='Là où le plafond s’arrête'),
    gelee=dict(pos=(-.92, .02, 1.24), az=78, el=-4, champ=44, nom='Le blob'),
    aimant=dict(pos=(.50, 2.36, 1.25), az=217, el=-5, champ=44, nom='L’aimant'),
    lois=dict(pos=(.55, 2.55, 1.35), az=44, el=13, champ=48, nom='L’aquarium des lois'),
    maladroits=dict(pos=(-.40, -8.17, .955), az=87, el=5, champ=46, nom='La table des maladroits'),
    nenuphar=dict(pos=(4.78, -2.52, .05), az=121, el=11, champ=48, nom='Au ras de l’eau'),
    aquareve=dict(pos=(6.0, -.35, 1.45), az=146, el=2, champ=46, nom='Le chevalet d’eau'),
    canopee=dict(pos=(9.3, 4.5, 9.3), az=233, el=-24, champ=48, nom='Dans les palmes'),
    fond=dict(pos=(13.15, 4.15, 1.52), az=255, el=12, champ=48, nom='Le coin du hamac'),
    # postes d'usage : même œil, même direction, même champ que dans l'expérience (pc-ouverture.js VUE ; pc-microscope.js VUES.droit) ; `retire` : ce que l'expérience dessine elle-même
    **{'usage-paillasse': dict(pos=(-4.659, -7.217, 1.435), az=276.9, el=3.7, champ=57.1, nom='Se mettre à la paillasse', retire='paillasse'),
       'usage-microscope': dict(pos=(-4.981, -9.301, 1.425), az=70, el=-25, champ=32, nom='Se pencher sur le microscope', net=(.38, .0045))},      # l'œil dans l'axe de l'oculaire, à 30 cm ; net : distance de netteté, ouverture (m)
    buee=dict(pos=(11.97, 5.26, 1.52), az=57, el=9, champ=45, nom='Le nez à la vitre'))
PIEDS = dict(**{'usage-paillasse': (-4.45, -7.3, .03), 'usage-microscope': (-5.1, -8.35, .03)}, seuil=(-8.1, -3.5, .03), paillasse=(-2.3, -6.4, .03), verrerie=(-5.3, -4.6, .03), arche=(-1.5, -2.9, .03), gelee=(-.95, .05, .03), aimant=(.9, 2.85, .03), lois=(.9, 3.0, .03), maladroits=(-.9, -7.2, .03), nenuphar=(4.55, -2.0, .03), aquareve=(5.9, .0, .03), canopee=(8.9, 4.4, 5.75), fond=(12.5, 3.6, .03), buee=(11.5, 5.1, .03))
LIENS = [('seuil', 'paillasse'), ('seuil', 'verrerie'), ('seuil', 'arche'), ('paillasse', 'verrerie'), ('paillasse', 'arche'), ('paillasse', 'maladroits'), ('arche', 'gelee'), ('arche', 'maladroits'), ('arche', 'lois'), ('gelee', 'aimant'), ('gelee', 'nenuphar'), ('aimant', 'lois'), ('paillasse', 'usage-paillasse'), ('verrerie', 'usage-paillasse'), ('usage-paillasse', 'usage-microscope'), ('verrerie', 'usage-microscope'), ('lois', 'aquareve'), ('lois', 'canopee'), ('maladroits', 'nenuphar'), ('nenuphar', 'aquareve'), ('aquareve', 'fond'), ('fond', 'buee'), ('fond', 'canopee'), ('buee', 'canopee'), ('fond', 'nenuphar')]
def voisins(v): return [b if a == v else a for a, b in LIENS if v in (a, b)]

# ------------------------------------------------------------ cotes de la serre
RA, EA, CA, RC = 10.5, 5.6, 1.607, 12.107; XN, XC = -2., 4.      # rayon, hauteur des gouttières, centre et rayon de l'arc ; pignon, centre de l'abside
TH = math.acos(CA / RC)
rho = lambda t: -CA + RC * np.cos(t); haut = lambda t: EA + RC * np.sin(t)
ABSIDE = [90 - 22.5 * k for k in range(9)]                       # nervures de l'abside, degrés depuis l'est
def base(k):
    """Pied de la nervure k : (x, y), direction vers l'intérieur. 0 à 2 : nef nord ; 2 à 10 : abside ; 10 à 12 : nef sud."""
    if k < 2: return A((-1.86, 1.05)[int(k)], RA), A(0, -1)
    if k > 10: return A((1.05, -1.86)[int(k) - 11], -RA), A(0, 1)
    a = math.radians(ABSIDE[int(k) - 2]); return A(XC + RA * math.cos(a), RA * math.sin(a)), -A(math.cos(a), math.sin(a))
NB = 13; BUEE = 4                                                  # la travée 4 (entre les nervures 4 et 5, 45° à 22,5°) porte la vitre embuée
def coque(k, t):
    """Point de la coque au-dessus du pied k (réel : entre deux nervures) pour l'angle t de l'arc (négatif : sous la gouttière, hauteur = EA + t)."""
    i = int(min(k, NB - 2)); u = k - i; P = []
    for j in (i, i + 1): b, d = base(j); P.append(A(*(b + d * (RA - rho(max(t, 0)))), haut(t) if t > 0 else EA + t))
    return P[0] * (1 - u) + P[1] * u
BAS = A(7.35, -3.55)
def rive(a, e=0.): r = 3.05 * (1 + .10 * np.sin(2 * a + .4) + .055 * np.sin(3 * a + 1.)) + e; return np.stack([BAS[0] + r * np.cos(a), BAS[1] + r * np.sin(a) * .92], -1)
def dans_bassin(p, e=0.): d = np.asarray(p, float) - BAS; a = math.atan2(d[1] / .92, d[0]); return np.linalg.norm(d * (1, 1 / .92)) < 3.05 * (1 + .10 * math.sin(2 * a + .4) + .055 * math.sin(3 * a + 1.)) + e
CHEMIN = [(-8.5, -3.5), (-5.2, -3.42), (-2., -3.2), (.9, -2.55), (3.0, -.55), (5.4, 1.15), (8.4, 1.55), (10.8, .95), (12.6, -.1)]
def pres_chemin(p, C): return np.min(np.linalg.norm(C[:, :2] - np.asarray(p, float), axis=1))
def azimut(nx, ny): return math.degrees(math.atan2(nx, ny))

class Verriere(Hall):
    def __init__(s, reve=False, lod=0): super().__init__('reve' if reve else 'reel', lod); s.reve = reve; s.libres = []
    def libre(s, fn, p, az=0., grand=1., **k): s.libres.append((fn, np.asarray(p, float), az, grand, k))
    # ------------------------------------------------ la serre
    def serre(s):
        f = s.f; fe = 'fer'; T = np.linspace(0, TH - .055, 15 if not s.lod else 9)
        for k in range(NB):            # nervures : fût, arc, moulure de cuivre vers l'intérieur
            b, d = base(k); P = np.vstack([[A(*b, .86)], [A(*b, 3.)], [coque(k, -.05)], *[[coque(k, t)] for t in T[1:]]]); H = A(-d[1], d[0], 0); gros = k in (0, 2, 4, 6, 8, 10, 12); f.balaye(fe, P, *rect(.30 if gros else .24, .17 if gros else .14, .03), haut=H, ch=0)
            if s.lod: continue
            f.balaye('cuivre', P + A(*d, 0) * .155, *rect(.045, .07, .012), haut=H, ch=0); q = A(*(b + d * .05), 0); f.tourne(fe, q, A((.001, .84), (.30, .84), (.32, .90), (.26, .98), (.20, 1.02), (.22, 1.10), (.15, 1.20)), 16); f.tourne('cuivre', q, A((.17, 4.86), (.20, 4.90), (.17, 4.96)), 16)
            for j in range(7): a = j * TAU / 7; e = A(math.cos(a), math.sin(a), 0); f.balaye(fe, [q + e * .12 + A(0, 0, 4.98), q + e * .17 + A(0, 0, 5.20), q + e * .30 + A(0, 0, 5.38), q + e * .36 + A(0, 0, 5.30)], *rect(.11, .02, .006), haut=(-math.sin(a), math.cos(a), 0), ch=0, ech=[.8, 1.1, .9, .3])
            for c in (.9, 1.7): t = np.linspace(0, 1, 9); f.balaye(fe, np.array([coque(k, -c * (1 - x)) + A(*d, 0) * (.10 + 1.15 * x ** 1.7 * c / 1.7) for x in t]), *rect(.07, .06, .014), haut=H, ch=0)      # consoles de la passerelle
        N = NB - 1
        for lv, (l, h) in ((-.02, (.26, .34)), (.30, (.07, .10)), (.60, (.09, .13)), (.90, (.07, .10)), (1.18, (.09, .12))):        # gouttière, pannes
            for k in range(N): f.poutre(fe, coque(k, lv), coque(k + 1, lv), l, h, ch=.02 if h > .2 else .01)
        if not s.lod:
            for k in range(N): L = np.linalg.norm(coque(k, 0) - coque(k + 1, 0)); n = int(L / .30); [f.boule('cuivre', coque(k + (i + .5) / n, -.10) + A(*base(k)[1], 0) * .15, .034, 8) for i in range(n)]
        for k in range(N):             # petits fers de la voûte, trois par travée, qui s'arrêtent avant le faîte
            for u, t1 in ((.5, 1.18), (.25, .90), (.75, .90)): f.balaye(fe, np.array([coque(k + u, t) for t in np.linspace(0, t1, 10)]), *rect(.075 if u == .5 else .05, .05, .01), haut=A(*(base(k + 1)[0] - base(k)[0]), 0), ch=0)
        top = A(XC, 0, haut(TH)); f.poutre(fe, A(XN, 0, haut(TH) - .05), A(XC, 0, haut(TH) - .05), .22, .34, ch=.03); t = np.linspace(0, TAU, 33)[:-1]; f.tube(fe, top + np.c_[.78 * np.cos(t), .78 * np.sin(t), 0 * t - .12], .13, 10, ferme=True); f.tourne('cuivre', top - A(0, 0, .2), A((.001, -.95), (.05, -.90), (.10, -.76), (.05, -.62), (.07, -.5), (.16, -.34), (.10, -.2), (.22, -.1), (.30, .0), (.001, .05)), 24)
        for k in range(N): s.travee(k)
        # le verre
        if not s.lod:
            TT = np.r_[np.linspace(0, TH - .06, 12)]
            for k in range(N):
                o = -A(*(base(k)[1] + base(k + 1)[1]), 0) / 2 * .045
                if s.reve and k in (3, 4, 5, 6, 7, 8): TT_ = TT[:3]
                else: TT_ = TT
                V = np.array([coque(k + u, t) + o for t in TT_ for u in (0, .5, 1)]); f.ajoute('vitrage', V, HL_grille(len(TT_), 3))
                if k != BUEE: f.ajoute('vitrage', np.array([coque(k, -EA + .9) + o, coque(k + 1, -EA + .9) + o, coque(k + 1, 0) + o, coque(k, 0) + o]), [(0, 1, 2, 3)])
    def travee(s, k):
        """Bas de la serre : muret de pierre, puis deux lancettes et une rose de fer par travée. La travée de la buée n'a qu'un grand carreau."""
        f = s.f; a, b = base(k)[0], base(k + 1)[0]; L = np.linalg.norm(b - a); ex = (b - a) / L; n = A(ex[1], -ex[0]) * 1.; n = n if n @ ((a + b) / 2 - A(1, 0)) > 0 else -n; ex = ex if ex[0] * n[1] - ex[1] * n[0] > 0 else -ex; R = Repere(A(*(a + b) / 2, 0), A(*ex, 0), A(0, 0, 1), A(*n, 0)); w = L / 2 - .06
        f.dalle('mortier', R, A((-L / 2, 0), (L / 2, 0), (L / 2, .84), (-L / 2, .84)), .02, .24, .004); f.dalle('taille', R, A((-L / 2, .82), (L / 2, .82), (L / 2, .94), (-L / 2, .94)), -.14, .28, .02)
        if not s.lod:
            z = 0.
            for h in (.30, .28, .25):
                u = -L / 2
                while u < L / 2 - .02: v = min(L / 2, u + s.al(.35, .72)); v = L / 2 if L / 2 - v < .2 else v; f.pierre('pierre', R, u, v, z, z + h, relief=.03); u = v
                z += h
        br = lambda Q, l=.055, m='fer': f.balaye(m, R(np.asarray(Q, float)[:, 0], np.asarray(Q, float)[:, 1], .02), *rect(l, .075, .014), haut=R.n, ch=0)
        if k == BUEE: br([(-w, 4.15), (w, 4.15)], .10); br([(-w, 1.02), (w, 1.02)], .10); [br([(x, 4.15), (x, EA - .1)], .06) for x in (-w * .5, 0, w * .5)]; return
        y = 3.55; br([(0, .94), (0, y)], .085)
        for d in (-1, 1): o = ogive(w, 1.55, 9, .9) + (d * w / 2, y - .35); br(o[1:-1], .06); br([(d * w / 2, .94), (d * w / 2, y + 1.17)], .042)
        r = w * .30; c = (0, EA - .25 - r); o = rond(r, 24) + (0, c[1] - r); br(np.vstack([o, o[:1]]), .055); g = ogive(2 * w, 2.35, 12, .8) + (0, y - .35); br(g[1:-1], .05)
        if not s.lod:
            for i in range(6): q = i * PI / 3 + .3; x = np.linspace(0, 1, 7); br(np.c_[c[0] + r * x * np.cos(q + .8 * np.sin(x * PI) * .5), c[1] + r * x * np.sin(q + .8 * np.sin(x * PI) * .5)], .030)
            for zz in (1.95, 2.95): br([(-w, zz), (w, zz)], .035)
            f.boule('cuivre', R(c[0], c[1], -.03), .05, 12)
    def passerelle(s):
        """Coursive de fer à hauteur des gouttières, tout autour de la serre ; on y monte par le colimaçon."""
        f = s.f; z = EA - .02; K = np.arange(0, NB - 1 + .01, .25 if not s.lod else .5); di = lambda e: np.array([A(*(base(int(k))[0] * (1 - k % 1) + base(min(NB - 1, int(k) + 1))[0] * (k % 1)) + unit(base(int(k))[1] * (1 - k % 1) + base(min(NB - 1, int(k) + 1))[1] * (k % 1)) * e, z) for k in K]); a, b = di(.20), di(1.22)
        for i in range(len(K) - 1):
            p = [a[i], a[i + 1], b[i + 1], b[i]]; c = np.mean(p, 0); R = Repere(A(0, 0, z), A(1, 0, 0), A(0, 1, 0), A(0, 0, 1)); m = 5 if not s.lod else 1
            for j in range(m): u, v = (j + .06) / m, (j + .94) / m; q = A(*[(x + (y - x) * w)[:2] for x, y, w in ((p[0], p[3], u), (p[1], p[2], u), (p[1], p[2], v), (p[0], p[3], v))]); f.dalle('fer', R, q, 0, -.03, .004)
        f.balaye('fer', b + A(0, 0, -.06), *rect(.06, .16, .012), ch=0); f.balaye('cuivre', b + A(0, 0, 1.0), *rect(.075, .05, .018), ch=0); f.balaye('fer', b + A(0, 0, .12), *rect(.04, .035, .008), ch=0); f.balaye('fer', b + A(0, 0, .82), *rect(.035, .03, .008), ch=0); s.bord = b
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(b, axis=0), axis=1))]; n = int(L[-1] / .155); t = (np.arange(n) + .5) * L[-1] / n; Q = np.stack([np.interp(t, L, b[:, i]) for i in range(3)], 1)
        if not s.lod:
            V, F, loc = f._tourne(A((.011, .0), (.011, .30), (.022, .33), (.011, .36), (.010, .98)), 6); f.semis('fer', V, F, loc, Q)
            for i in range(0, n - 1, 2): m = (Q[i] + Q[i + 1]) / 2 + A(0, 0, .66); d = unit(Q[i + 1] - Q[i]); q = np.linspace(0, TAU, 15)[:-1]; f.tube('cuivre', m + d * (.060 * np.cos(q))[:, None] + A(0, 0, 1) * (.060 * np.sin(q))[:, None], .008, 5, ferme=True, haut=np.cross(d, (0, 0, 1)))
    # ------------------------------------------------ le pignon du manoir
    def pignon(s):
        """La façade du manoir ferme la serre à l'ouest ; le laboratoire s'y ouvre de toute sa largeur ; plus haut, l'horloge et les fenêtres des chambres."""
        import verriere_outils as VO
        f = s.f; R = s.RP = Repere(A(XN, 0, 0), A(0, 1, 0), A(0, 0, 1), A(-1, 0, 0)); t = np.linspace(0, TH, 22); c = np.vstack([[(RA, 0)], np.c_[rho(t), haut(t)], np.c_[-rho(t), haut(t)][::-1][1:], [(-RA, 0)]]); y = lambda x: -7.05 + float(x) * VO.ECH; E = VO.ECH
        s.ouv = O_ = A((y(-300) - .02, -.02), (y(500) + .02, -.02), (y(500) + .02, 449 * E + .12), (y(148), 564 * E + .14), (y(-300) - .02, 226 * E + .12)); T = [O_]
        s.fen = [(1.9, 13.0, .95, 2.0), (-1.2, 13.25, .8, 1.7)]; F = [ogive(w, h, 9, .95) + (u, z) for u, z, w, h in s.fen]; T += F; porte = plein(1.25, 2.3) + (8.35, EA); T.append(porte); s.trous['P'] = T
        f.plan('mortier', R, c, [large(q, .03) for q in T], .05)
        if not s.lod:
            z = 0.
            while z < haut(TH) - .2:
                h = s.al(.30, .52) * (1.25 if z > 9 else 1); zm = z + h; e = RA if zm < EA else float(np.interp(zm, haut(t), rho(t))); u = -e - s.al(0, .4)
                while u < e: l = s.al(.42, 1.05) * (1.2 if z > 9 else 1); s._taille(R, max(u, -e), min(u + l, e), z, zm, T, 0); u += l
                z += h
        for q, (u, z, w, h) in zip(F, s.fen):
            f.bande('taille', R, q, -.02, .32, ferme=True); f.plan('vitre_lit', R, q, (), .28); s.voussoirs(R, q, .17, .3, -.08, .12); f.dalle('taille', R, A((u - w / 2 - .2, z - .15), (u + w / 2 + .2, z - .15), (u + w / 2 + .2, z), (u - w / 2 - .2, z)), -.18, .2, .02); br = lambda P, l: f.balaye('taille', R(np.asarray(P)[:, 0], np.asarray(P)[:, 1], .22), *rect(l, .1, .02), haut=R.n, ch=0); br([(u, z), (u, z + h * .9)], .07); [br([(u - w / 2, z + k), (u + w / 2, z + k)], .035) for k in (.5, 1.0)]
            s.feux.append(dict(type='lit', p=R(u, z + h * .5, -.25), n=-R.n))
        s.voussoirs(R, porte, .2, .3, -.08, .12); f.plan('ocre', R, porte, (), .14); f.boule('laiton', R(8.7, EA + 1.05, .10), .04, 10)
        for z in (7.15, 11.75):      # bandeaux de pierre, modillons
            e = float(np.interp(z, haut(t), rho(t))); f.poutre('taille', R(-e if z > 8 else -3.9, z, -.06), R(e, z, -.06), .26, .20, ch=.03)
            if not s.lod: [f.poutre('taille', R(u, z - .26, -.04), R(u, z - .09, -.10), .14, .20, R.ex, .02) for u in np.arange((-e if z > 8 else -3.9) + .3, e, .62)]
        if not s.lod: ho = np.c_[4. + 1.75 * np.cos(np.linspace(0, TAU, 25)), 9.1 + 1.75 * np.sin(np.linspace(0, TAU, 25))]; VO.lierre_mur(f, R, [(-.95, 0.), (-.6, 3.0), (6.2, .0), (9.6, .0), (8.9, 2.5)], 8.5, 2600, 3, .15, [large(q, .12) for q in T] + [ho]); VO.lierre_mur(f, R, [(-6.0, 6.9), (-4.2, 7.3), (-2.6, 7.3)], 6.0, 900, 5, .14, [large(q, .12) for q in T] + [ho])
        # encadrement de l'ouverture : poteaux et arbalétriers du laboratoire, côté serre
        for a, b in ((O_[0] + (.12, 0), O_[4] + (.12, 0)), (O_[1] - (.12, 0), O_[2] - (.12, 0)), (O_[4], O_[3]), (O_[3], O_[2])): f.poutre('bois', R(*a, -.02), R(*b, -.02), .34, .34, R.n, .04, n=4)
        if not s.lod:
            f.poutre('bois_clair', R(*(O_[4] + (0, .24)), -.06), R(*(O_[3] + (0, .24)), -.06), .46, .10, R.n, .03); f.poutre('bois_clair', R(*(O_[3] + (0, .24)), -.06), R(*(O_[2] + (.1, .20)), -.06), .46, .10, R.n, .03)
            f.tourne('cuivre', R(*(O_[3] + (0, .30)), -.10), A((.05, 0), (.09, .04), (.05, .10), (.03, .22), (.07, .30), (.07, .38), (.001, .46)), 16)
    def couloir(s):
        """Le passage voûté qui vient de la salle à manger ; il débouche dans le mur du fond du laboratoire, entre l'étuve et la hotte."""
        f = s.f; x0, x1, y, w, h = -15., -8.62, -3.5, 1.85, 2.72; t = np.linspace(0, PI, 13); S = np.vstack([[(w / 2, 0)], np.c_[w / 2 * np.cos(t), h - w / 2 + w / 2 * np.sin(t)], [(-w / 2, 0)]])
        for i in range(len(S) - 1): f.ajoute('enduit_v', np.array([(x0, y + S[i, 0], S[i, 1]), (x1, y + S[i, 0], S[i, 1]), (x1, y + S[i + 1, 0], S[i + 1, 1]), (x0, y + S[i + 1, 0], S[i + 1, 1])]), [(0, 1, 2, 3)])
        for d in (-1, 1):       # murs de pierre, voûte enduite ; l'arc vu du passage
            G = Repere(A(0, y + d * w / 2, 0), A(d, 0, 0), A(0, 0, 1), A(0, d, 0)); z = 0.
            while z < 1.72 and not s.lod:
                hh = s.al(.26, .42); u = x0
                while u < x1 - .02: v = min(x1, u + s.al(.4, .95)); v = x1 if x1 - v < .25 else v; f.pierre('pierre', G, *sorted((u * d, v * d)), z, min(z + hh, 1.80), relief=.035); u = v
                z += hh
            f.poutre('taille', A(x0, y + d * (w / 2 - .03), 1.84), A(x1, y + d * (w / 2 - .03), 1.84), .16, .12, ch=.02)
        H = Repere(A(0, 0, 0), A(1, 0, 0), A(0, 1, 0), A(0, 0, 1)); f.plan('mortier', H, [(x0, y - w / 2 - .1), (-8.5, y - w / 2 - .1), (-8.5, y + w / 2 + .1), (x0, y + w / 2 + .1)], (), -.03); u = x0
        while u < -8.5 and not s.lod:      # le dallage du passage
            v = min(u + s.al(.5, .8), -8.48); m = y + s.al(-.3, .3); [f.dalle('dalle_v', H, A((u + .008, a + .008), (v - .008, a + .008), (v - .008, b - .008), (u + .008, b - .008)), -.002, -.03, .012) for a, b in ((y - w / 2, m), (m, y + w / 2))]; u = v
        G = Repere(A(x1 - .02, 0, 0), A(0, -1, 0), A(0, 0, 1), A(1, 0, 0)); q = plein(1.55, 2.38) + (3.5, 0); s.voussoirs(G, q, .30, .34, -.10, .06); f.bande('mortier', G, large(q, .014), -.085, .30); f.plan('mortier', G, [(3.5 - 1.25, -.02), (3.5 + 1.25, -.02), (3.5 + 1.25, 3.), (3.5 - 1.25, 3.)], [large(q, .014)], -.080); f.plan('enduit_v', G, [(3.5 - 1.2, 0), (3.5 + 1.2, 0), (3.5 + 1.2, 3.), (3.5 - 1.2, 3.)], [large(q, .05)], .02)
        for d in (-1, 1): f.poutre('mortier', A(-8.615, y + d * 1.02, -.05), A(-8.615, y + d * 1.02, 1.75), .17, .46, (0, 1, 0), .004); f.poutre('mortier', A(-8.49, y + d * .87, -.05), A(-8.49, y + d * .87, 1.75), .14, .08, (0, 1, 0), .004)      # plein de mortier derrière les jambages
        for x in (-14.2, -12.2, -10.6): f.balaye('taille', np.c_[np.full(len(S), x), y + S[:, 0] * .98, S[:, 1] - .02], *rect(.16, .28, .03), haut=(1, 0, 0), ch=0)
        R = Repere(A(x0, y, 0), A(0, 1, 0), A(0, 0, 1), A(-1, 0, 0)); c = plein(1.5, 2.45); s.voussoirs(R, c, .2, .3, -.06, .1); s.planches('pourpre', R, c, .04, .19); [s.penture(R, -.72, z, .9, 1, .02, .10) for z in (.5, 1.7)]; s.anneau(R, .5, 1.1, .08, .02); f.dalle('fond_dore', R, A((-.7, 0), (.7, 0), (.7, .018), (-.7, .018)), .02, .03, .001)
    # ------------------------------------------------ le mur du fond du laboratoire, le mur droit et le repaire
    def murs_labo(s):
        import verriere_outils as VO
        f = s.f; E = VO.ECH; y = lambda x: -7.05 + x * E; W = Repere(A(-8.56, 0, 0), A(0, 1, 0), A(0, 0, 1), A(-1, 0, 0)); p = plein(1.55, 2.38) + (-3.5, 0); c = A((y(-300), 0), (y(500), 0), (y(500), 449 * E), (y(148), 564 * E), (y(-300), 226 * E)); f.plan('enduit_v', W, c, [p], .0); s.voussoirs(W, p, .22, .32, -.07, .05); f.bande('taille', W, p, 0, .2)
        D = Repere(A(0, y(500), 0), A(1, 0, 0), A(0, 0, 1), A(0, 1, 0)); x = lambda z: -8.56 + (z + 260) * E; q = plein(1.18, 2.22) + (x(-63), 0); f.plan('enduit_v', D, A((x(-260), 0), (x(312), 0), (x(312), 449 * E), (x(-260), 449 * E)), [q], .0); s.voussoirs(D, q, .18, .28, -.05, .12)
        # le repaire : une caisse de brique, son image au fond
        u = x(-63); f.bande('mortier', D, large(q, .02), 0, 1.35); s.repaire = (D, u); s.feux.append(dict(type='repaire', p=D(u, 1.5, .5), n=-D.n))
        # soubassement de planches, lisse ; poteaux
        for R, a, b in ((W, y(-300), -4.45), (W, -2.55, y(500)), (D, x(-5), x(312))):
            n = max(1, int((b - a) / .17)); [f.dalle('planche', R, A((a + (b - a) * i / n + .003, .0), (a + (b - a) * (i + 1) / n - .003, 0), (a + (b - a) * (i + 1) / n - .003, 1.12), (a + (b - a) * i / n + .003, 1.12)), -.022 - s.f.al(0, .004), 0, .006, fil=1) for i in range(n)]
            f.poutre('bois_clair', R(a, 1.14, -.03), R(b, 1.14, -.03), .07, .05, ch=.012); f.poutre('bois', R(a, .07, -.035), R(b, .07, -.035), .05, .14, ch=.01)
        # plancher
        H = Repere(A(0, 0, 0), A(1, 0, 0), A(0, 1, 0), A(0, 0, 1)); n = 48
        for i in range(n):
            a, b = y(-300) + (y(500) - y(-300)) * i / n, y(-300) + (y(500) - y(-300)) * (i + 1) / n; u = -8.56 - s.al(0, 1.5)
            while u < -1.95: v = min(u + s.al(1.4, 2.6), -1.92); f.dalle('planche', H, A((max(u, -8.56), a + .003), (v, a + .003), (v, b - .003), (max(u, -8.56), b - .003)), .004 + s.f.al(-.002, .002), -.03, .005) if v > max(u, -8.56) + .05 else None; u = v + .004
        f.poutre('taille', A(-1.90, y(-300), -.02), A(-1.90, y(500), -.02), .30, .09, ch=.02)      # seuil de pierre
    # ------------------------------------------------ le sol de la serre, le chemin, le bassin
    def sols(s):
        import verriere_outils as VO
        f = s.f; up = A(0, 0, 1); H = Repere(A(0, 0, 0), A(1, 0, 0), A(0, 1, 0), up); t = np.linspace(0, TAU, 81)[:-1]; a = np.linspace(-PI / 2, PI / 2, 25); c = np.vstack([[(XN, -RA)], np.c_[XC + RA * np.cos(a), RA * np.sin(a)], [(XN, RA)]]); f.plan('mousse', H, c, [rive(t)], -.014)
        s.C = C = VO.courbe([A(*p, 0) for p in CHEMIN], 220); rg = np.random.default_rng(4); y = -RA
        while y < RA and not s.lod:
            h = rg.uniform(.55, .95); x = XN + .1 - rg.uniform(0, .5)
            while x < XC + RA:
                l = rg.uniform(.60, 1.30); j = lambda: rg.uniform(-.03, .03); g = .016; p = A((max(x, XN + .05) + g, y + g + j()), (x + l - g + j(), y + g + j()), (x + l - g + j(), y + h - g + j()), (max(x, XN + .05) + g, y + h - g + j())); o = p.mean(0); x += l
                if x - XN < .3 or any(dans_bassin(e, .10) for e in p) or s.platebande(o) > .15 or pres_chemin(o, C) < .35 or (o[0] > XC and np.hypot(o[0] - XC, o[1]) > 10.2): continue
                n = unit(A(*rg.normal(0, .005, 2), 1)); dz = rg.normal(0, .002); f.dalle('dalle_v', Repere(A(0, 0, dz - .002 + n[:2] @ o), A(1, 0, -n[0]), A(0, 1, -n[1]), n), p, 0., -.03, .014)
            y += h
        # bassin : margelle, paroi, fond
        q = rive(t); f.plan('fond_eau', H, q, (), -1.05); f.ajoute('fond_eau', np.vstack([np.c_[q, 0 * t - .0], np.c_[q, 0 * t - 1.05]]), np.c_[np.arange(80), (np.arange(80) + 1) % 80, 80 + (np.arange(80) + 1) % 80, 80 + np.arange(80)]); k = 46
        for i in range(k if not s.lod else 20):
            k_ = k if not s.lod else 20; a0, a1 = TAU * i / k_ + .006, TAU * (i + 1) / k_ - .006; b0, b1 = rive(np.array([a0, a1]), -.05), rive(np.array([a0, a1]), .36 + .05 * math.sin(i * 2.1)); z = .035 + .02 * math.sin(i * 1.7); f.dalle('margelle', H, A(b0[0], b1[0], b1[1], b0[1]), z, -.16, .03)
        # rochers de la cascade, au fond (sud-est)
        for x, y, r, z, ap in ((9.9, -5.6, .85, .15, .8), (10.5, -4.6, .70, .1, .8), (9.2, -6.5, .75, .1, .75), (10.15, -5.3, .55, .85, .8), (9.75, -6.0, .50, .75, .8), (10.9, -5.7, .9, .35, .9), (10.35, -5.75, .5, 1.25, .7), (8.2, -6.85, .5, .05, .7), (10.9, -3.7, .5, .05, .7), (4.4, -5.0, .38, .02, .7), (4.05, -3.3, .26, .02, .6)): s.rocher(A(x, y, z), r, ap)
        P = VO.courbe([A(10.15, -5.42, 1.48), A(9.95, -5.20, 1.46), A(9.72, -4.98, 1.25), A(9.60, -4.86, .6), A(9.54, -4.80, -.16)], 18); d = unit(A(.70, -.72, 0)); [VO.lame(f, 'filet_eau', P + d * (.10 * i) + A(0, 0, .01 * (i % 2)), .17, S=d, forme=lambda u: .7 + .3 * np.sin(u * 9 + i), pli=.12, nv=2, onde=.06) for i in range(-2, 3)]
        # plates-bandes : terre et bordures
        for b in s.BEDS:
            q = np.asarray(b, float); f.plan('terre', H, q, (), .10); m = len(q)
            for i in range(m):
                p0, p1 = q[i], q[(i + 1) % m]
                if all(abs(abs(p[1]) - RA) < .2 and p[0] <= XC + .1 or p[0] > XC and np.hypot(p[0] - XC, p[1]) > 10.2 for p in (p0, p1)): continue
                L = np.linalg.norm(p1 - p0); n = max(1, int(L / .55)); e = unit(p1 - p0); [f.poutre('margelle', A(*(p0 + e * L * (j + .03) / n), .09 + .01 * math.sin(j * 3)), A(*(p0 + e * L * (j + .97) / n), .09 + .01 * math.sin(j * 3)), .17, .21, ch=.025) for j in range(n)]
    def rocher(s, c, r, ap=.8):
        import verriere_outils as VO
        from mathutils import noise, Vector
        t, p = np.meshgrid(np.linspace(0, TAU, 37 if not s.lod else 13), np.linspace(.001, PI - .001, 24 if not s.lod else 9), indexing='ij'); d = np.stack([np.sin(p) * np.cos(t), np.sin(p) * np.sin(t), np.cos(p)], -1); N_ = np.array([noise.fractal(Vector(q * 1.6 + c * .7), 1., 2., 5) + .5 * noise.noise(Vector(q * .8 + c)) for q in d.reshape(-1, 3)]).reshape(t.shape); N_[-1] = N_[0]; X = c + d * (r * (1 + .34 * N_))[..., None] * (1, 1, ap); VO.verser(s.f, 'roche', X.reshape(-1, 3), VO.grille(*t.shape), X.reshape(-1, 3), .5)
    ar = lambda a0, a1, r0, r1, n=7: [(XC + r1 * math.cos(math.radians(a)), r1 * math.sin(math.radians(a))) for a in np.linspace(a0, a1, n)] + [(XC + r0 * math.cos(math.radians(a)), r0 * math.sin(math.radians(a))) for a in np.linspace(a1, a0, n)]
    BEDS = [[(-.4, 10.4), (4.0, 10.4), (4.0, 9.0), (-.4, 9.0)], ar(89, 47, 8.6, 10.35), ar(21, 8, 8.9, 10.35, 4), ar(-9, -38, 9.0, 10.35, 5), ar(-46, -89, 8.5, 10.35), [(4.0, -10.4), (-1.8, -10.4), (-1.8, -9.25), (4.0, -9.25)]]
    def platebande(s, p): return max(float(dedans(np.asarray(b), np.array([p[0]]), np.array([p[1]]))[0]) for b in s.BEDS)
    # ------------------------------------------------ ce qui peuple
    def peupler(s):
        import verriere_outils as VO
        L = s.libre; m = s.merveille; p = s.pose; eau = -.14
        # le laboratoire : la chaîne de distillation sur l'îlot, étagères éclairées de la galerie, tableau
        L('comptoir', (-3.78, -4.95, 0), 0, longueur=2.5); L('paillasse_vive', (-3.78, -4.95, .935), 0)
        L('bocaux', A(-8.52, -6.55, 2.68), 270, L=4.3, rangs=4, h=.36, lum=1.5); L('bocaux', A(-5.2, -1.34, 2.68), 0, L=4.6, rangs=4, h=.36, graine=3, lum=1.3); L('bocaux', A(-4.35, -1.34, 1.35), 0, L=1.5, rangs=2, h=.34, graine=8, lum=1.2, livres=.1)
        m('mandragore', (-2.62, -1.72, .93), 20, 1.0); m('livre-molecules', VO.vers_monde(-178, 82, 204), 250, .75)
        for i, (x, y, z) in enumerate(((-240, 178, -178), (-196, 192, -178), (-96, 178, -178), (-232, 192, -60), (-226, 202, 60), (-238, 184, 190))): L('pendue', VO.vers_monde(x, y, z), i * 70, graine=1 + i % 3)
        J = json.load(open(os.path.join(os.environ['VERRIERE_LABO'], 'labo.json')))['poses'] if os.environ.get('VERRIERE_LABO') else []
        for i, q in enumerate([q for q in J if q['modele'] == 'fougere-pot' and q['lot'] not in ('cuisine', 'reserve')]): M = q['M']; x = M[3]; L('en_pot', VO.vers_monde(VO.decale(x), M[7], M[11]), i * 80, grand=float(np.linalg.norm(M[:3])) * 1.1, quoi='fougere', r=.10, mat=('pot', 'porcelaine', 'bleu_email')[i % 3], k=dict(graine=1 + i % 3, L=.42, n=14))
        for i, (y, z, l) in enumerate(((214, -176, 1.1), (226, -120, .8), (222, -62, 1.5), (226, 0, .9), (224, 58, 1.3), (226, 118, 1.0), (222, 172, 1.4), (300, -170, 1.6), (330, 40, 1.2), (310, 200, 1.5))): L('liane', VO.vers_monde(-290 + max(0, y - 228) / .755, y, z), i * 50, graine=1 + i % 4, L=l, l=.075, pas=.07)
        for q, x, y, z, a in ((0, -3.28, -1.33, 2.28, 0), (3, -2.56, -1.33, 2.20, 0), (1, -9.08, -2.66, 1.70, 0), (2, -9.08, -4.34, 1.70, 180)): L('affiche', (x, y, z), a, q=q)
        # blob, ferrofluide : le comptoir de faïence devant l'arche
        L('comptoir', (.02, 1.05, 0), 262, longueur=2.7); L('blob_sous_cloche', (.05, .26, .935), 150, grand=.92, reve=s.reve); L('ferrofluide', (-.02, 1.66, .935), 200, grand=.82, reve=s.reve); m('f-boussole-muette', (-.10, 2.18, .935), 250, .8)
        L('piste_des_maladroits', (1.55, -8.12, 0), 180, reve=s.reve); m('pots', (4.15, -8.5, 0), 200, 1.25)
        # lois : la sphère, l'onde de pendules derrière
        L('sphere_des_lois', (3.55, 5.55, .0), 0); L('onde_de_pendules', (2.55, 8.15, 4.05), -12)
        for d in (-1, 1): a = math.radians(-12); q = A(2.55 + d * 2.98 * math.cos(a), 8.15 - d * 2.98 * math.sin(a), 0); s.f.tourne('fer', q, A((.001, 0), (.16, 0), (.17, .05), (.10, .12), (.065, .30), (.055, 2.), (.075, 2.03), (.055, 2.08), (.05, 3.8), (.09, 3.92), (.11, 4.0), (.001, 4.14)), 18); s.f.boule('cuivre', q + A(0, 0, 4.2), .07, 12)
        # le bassin
        L('chevalet_d_eau', (8.35, -4.35, eau), 149 - 180 + 180, reve=s.reve); L('periscope', (6.0, -4.5, eau), 148); L('roseau_pinceau', (9.95, -2.15, eau), 0); L('roseau_pinceau', (5.45, -5.75, eau), 90, graine=2, h=1.35)
        if s.reve: [L('periscope', A(*rive(np.array([.5 + i * .55]), -.8 - .5 * (i % 3))[0], eau), i * 47) for i in range(11)]
        for x, y, r, g, b in ((5.85, -2.15, .44, 1, .06), (6.75, -3.55, .46, 2, .06), (5.35, -3.75, .30, 3, 0), (6.45, -1.75, .34, 4, 0), (7.15, -2.15, .42, 5, .055), (8.6, -1.85, .36, 6, 0), (9.25, -2.9, .50, 7, .07), (7.6, -5.6, .34, 8, 0), (6.35, -5.45, .44, 9, .06), (5.15, -2.35, .22, 10, 0), (8.05, -2.75, .25, 11, 0)): L('nenuphar', (x, y, eau + .004), g * 50, r=r, graine=g, bord=b)
        for x, y, r, g, mt, o in ((5.62, -3.25, .17, 1, 'lotus', 1.), (7.05, -2.75, .20, 2, 'rose', 1.), (6.55, -4.25, .15, 3, 'blanc', .55), (8.9, -2.35, .18, 4, 'turquoise', 1.), (5.1, -2.9, .10, 5, 'lotus', .2)): L('lotus', (x, y, eau + .02), 0, r=r, graine=g, mats=(mt,), ouvert=o)
        # plantes vedettes
        for i, (x, y, h, a, g) in enumerate(((4.15, -1.25, .74, 335, 1), (4.75, -.72, .55, 350, 2), (5.25, -.35, .40, 10, 3))): L('carnivore_en_pot', (x, y, 0), a + 180, h=h, graine=g, eveil=1. if s.reve else 0.)
        L('theier_en_pot', (-1.15, 3.35, 0), 0, grand=1.25); L('orchidee_lampion', (4.25, -4.95, .30), 0, graine=1, h=1.05, mats=('rose',)); L('orchidee_lampion', (10.55, -4.65, .62), 0, graine=2, h=1.1, mats=('lilas', 'rose')); L('orchidee_lampion', (9.35, -6.45, .60), 0, graine=3, h=.95, mats=('tigre',)); L('orchidee_lampion', (-.85, -1.05, 0), 0, graine=4, h=1.25, mats=('blanc', 'rose')); L('orchidee_lampion', (12.83, 5.10, .945), 150, graine=6, h=.78, mats=('rose',)); L('tasse', (12.22, 6.05, .945), 0); L('liane', (12.0, 7.0, 3.1), 40, graine=2, L=2.1); L('liane', (12.25, 6.75, 3.1), 190, graine=4, L=1.7); L('orchidee_lampion', (6.4, 8.8, .1), 0, graine=5, h=1.3, mats=('turquoise', 'lilas'))
        L('fougere', (1.35, 6.75, .0), 0, graine=7, L=.85, ressorts=5); L('fougere', (5.6, 3.15, .0), 0, graine=8, L=.7, ressorts=4)
        # palmiers, grands feuillages
        for x, y, h, pe, l, g in ((5.0, -9.35, 7.3, (-.5, 1.5), 3.3, 1), (8.35, 8.35, 8.3, (-1.3, -1.7), 3.5, 2), (12.55, -4.6, 7.2, (-1.5, .9), 3.2, 3), (1.2, 9.65, 5.2, (.3, -.6), 2.7, 4), (13.55, -2.25, 4.6, (-.8, .5), 2.3, 5), (8.9, -8.7, 5.0, (-.3, .6), 2.6, 6)): L('palmier', (x, y, .05), g * 40, h=h * ((2.15, 2.0, 1.9, 1.5, 1.6, 2.2)[g - 1] if s.reve else 1), penche=pe, L=l * (1.25 if s.reve else 1), graine=g)
        for x, y, g, e in ((6.0, 9.55, 1, 1.25), (10.4, -7.6, 2, 1.2), (2.9, -9.95, 3, 1.), (-1.25, 9.85, 4, 1.15), (13.5, 2.05, 2, .8)): L('bananier', (x, y, .08), g * 77, grand=e, graine=1 + g % 3)
        for x, y, g, e in ((3.4, 9.5, 1, 1.25), (10.35, 6.95, 2, 1.1), (7.0, -9.55, 1, 1.3), (11.9, -6.3, 2, 1.15), (-.95, -9.8, 1, .95), (-1.35, 5.6, 2, 1.1), (11.35, -3.05, 2, .9)): L('monstera', (x, y, .05), g * 90 + x * 30, grand=e, graine=g)
        rg = np.random.default_rng(6); n = 0
        for b in s.BEDS:        # fougères et touffes des plates-bandes
            q = np.asarray(b); lo, hi = q.min(0), q.max(0)
            for _ in range(60):
                x, y = rg.uniform(lo, hi)
                if not dedans(q, np.array([x]), np.array([y]))[0] or (x < 3.9 and y < -9 and y > -9.5): continue
                n += 1; k = n % 5; L('fougere' if k < 3 else 'touffe', (x, y, .09), rg.uniform(0, 360), grand=rg.uniform(.75, 1.35) * (1.0 if y > -9 or x > 4 else .7), graine=1 + n % 3) if n < 62 else None
        for a in np.linspace(0, TAU, 17)[:-1]:          # autour du bassin
            q = rive(np.array([a]), .62)[0]
            if pres_chemin(q, s.C) > 1.1 and abs(a - 2.75) > .45 and abs(a - 1.9) > .5: L('fougere' if int(a * 9) % 3 else 'touffe', (*q, .0), a * 60, grand=rg.uniform(.55, .95), graine=1 + int(a * 7) % 3)
        # lianes : gouttière, pannes, passerelle, pignon
        for i in range(46):
            k = rg.uniform(.05, NB - 1.05); t = (-.1, .30, .60, .90)[i % 4]
            if int(k) == BUEE and t < .2: continue
            q = coque(k, t) + A(*base(int(k))[1], 0) * (.10 if t > 0 else 1.2 * (i % 3 > 0)); L('liane', q, rg.uniform(0, 360), grand=rg.uniform(.7, 1.15), graine=1 + i % 5, L=(1.3, 2.1, 2.8, 1.7, 3.3)[i % 5])
        for i, (y, z) in enumerate(((-4.9, 7.2), (-3.3, 6.4), (-2.0, 6.0), (-.6, 9.6), (.9, 7.9), (6.6, 9.3), (7.4, 7.6), (2.4, 12.8), (-.2, 13.1), (3.9, 12.6), (5.6, 11.3), (-6.5, 6.6))): L('liane', (XN + .16, y, z), i * 40, grand=1.15, graine=1 + i % 5, L=(1.3, 2.1, 2.8, 1.7, 3.3)[i % 5])
        # pignon : l'horloge ; colimaçon ; une gargouille qui bâille au-dessus de l'ouverture, deux lanternes
        m('gargouille-baille', (XN + .35, -4.95, 7.25), 270, 1.15); m('gargouille-innocente', (XN + .35, 7.0, 7.25), 262, 1.0)
        for y in (-.75, 6.6): L('reverbere', (XN + .42, y, 2.75), 0, h=.42); s.f.poutre('fer', A(XN, y, 2.72), A(XN + .46, y, 2.72), .05, .05, ch=.01)
        L('horloge_de_flore', (XN + .18, 4.0, 9.1), 270, reve=s.reve); p('colimacon', (-.35, 8.25, 0), 100, grand=1.60)
        # le coin du hamac
        L('hamac', None, a=(10.45, 2.55, 1.95), b=(13.75, 1.75, 2.0)); p('fauteuil', (10.75, 5.15, .03), 352, grand=1.1); p('gueridon', (9.85, 4.45, .03), 20, rayon=.42); m('tasse-envers', (9.72, 4.36, .76), 30, .8, pose=0.); p('livres', (10.05, 4.50, .77), 30, n=3, graine=9); m('lampe-serre', (9.78, 4.66, .77), 250, 1.05); p('tapis', (10.5, 4.4, .022), 20, forme='rond', largeur=2.9, tordu=False); m('lotus', (12.0, .9, .03), 0, 1.1)
        L('parapluie', (3.05, 2.55, 3.55), 20); s.f.tube('corde', A((3.05, 2.55, 3.60), (3.07, 2.56, 9.), (3.05, 2.5, 15.9)), .008, 6); m('tasse-envers', (3.17, 2.55, .0), 0, .01) if False else L('tasse', (3.17, 2.55, .0), 0)
        # la guirlande de la passerelle, les pots, le désordre du jardinier
        L('guirlande', None, P=s.bord + A(0, 0, -.16))
        for q, x, y, r, mt, k, e, a in (('monstera', -1.25, .35, .24, 'porcelaine', dict(graine=1), .85, 0), ('fougere', -1.3, 1.55, .20, 'pot', dict(graine=2), .9, 50), ('touffe', -.95, 2.25, .16, 'pot', dict(graine=1), .9, 0), ('bananier', -1.15, 5.75, .30, 'pot', dict(graine=2), .8, 30), ('fougere', 2.15, -3.9, .22, 'pot', dict(graine=1), .95, 20), ('touffe', 2.55, -4.35, .17, 'porcelaine', dict(graine=2), 1., 0), ('monstera', 3.35, -6.35, .25, 'pot', dict(graine=2), .9, 100), ('fougere', 1.9, 1.2, .21, 'porcelaine', dict(graine=3), .9, 70), ('touffe', 6.7, 3.35, .18, 'pot', dict(graine=3), .95, 0), ('bananier', 9.0, 6.55, .30, 'porcelaine', dict(graine=3), .85, 160), ('fougere', 8.75, 3.35, .20, 'pot', dict(graine=1), .8, 10), ('fougere', 12.15, -.55, .22, 'pot', dict(graine=2), .9, 0), ('touffe', -1.1, -1.75, .17, 'pot', dict(graine=2), .9, 0), ('monstera', 11.55, 7.0, .24, 'pot', dict(graine=1), .8, 200), ('orchidee_lampion', 1.15, 4.35, .17, 'porcelaine', dict(graine=7, h=.95, mats=('tigre', 'rose')), 1., 0), ('orchidee_lampion', 7.45, 3.25, .17, 'pot', dict(graine=8, h=1.05, mats=('blanc', 'rose')), 1., 0)): L('en_pot', (x, y, .0), a, quoi=q, r=r, mat=mt, k=k, e=e)
        # lumières
        for x, y, h in ((1.35, -4.85, 3.3), (6.1, 2.75, 3.4), (10.45, 2.55, 3.2), (10.9, -7.0, 3.1), (-1.15, 4.45, 3.2)): L('reverbere', (x, y, 0), x * 40, h=h)
        for x, y, z, c, r in ((-5.95, -7.75, 4.55, 1.95, .30), (-5.15, -6.35, 4.55, 1.9, .30), (-4.1, -9.35, 3.9, 1.55, .24), (-3.4, -3.5, 4.6, 1.5, .26), (.55, -8.2, 5.5, 3.3, .28), (2.55, -8.2, 5.5, 3.25, .28)): L('suspension', (x, y, z), 0, chaine=c, r=r)
        for y, d in ((-2.80, 1), (-4.20, -1)): L('reverbere', (-10.9, y, 1.62), 0, h=.42); s.f.poutre('fer', A(-10.9, y + d * .24, 1.60), A(-10.9, y - d * .03, 1.60), .04, .04)
        if s.reve:
            s.pluie(); s.labo_reve()
            for i, (x, y, h, a) in enumerate(((.9, 9.3, 4.6, 200), (2.9, 9.4, 3.2, 170), (7.5, 8.6, 5.4, 215), (10.6, 6.9, 3.6, 235), (11.9, -5.4, 4.8, 300), (9.4, -7.9, 3.4, 330), (6.1, -8.9, 5.2, 340), (2.6, -9.9, 3.0, 20), (-1.2, -9.7, 4.0, 40), (-1.3, 5.4, 3.4, 95), (-1.3, 1.7, 2.6, 80), (13.2, -2.9, 2.9, 285), (5.3, 3.0, 2.3, 190), (4.6, -6.9, 3.8, 350))): L('fleur_cadran', (x, y, .05), a, graine=1 + i % 7, h=h, r=.26 + .05 * (i % 4))
            [L('rideau_d_aurore', None, pts=q, h=h) for q, h in AURORES]
            for i, (nom, q, az, g, k) in enumerate(s.libres):      # les fleurs du bassin sont montées respirer
                if nom in ('nenuphar', 'lotus'): s.libres[i] = (nom, q + A(0, 0, .5 + 1.9 * ((i * .37) % 1)), az, g, k)
    def pluie(s):
        """En rêve : il pleut vers le haut. L'eau du bassin s'étire en doigts, les gouttes montent, tête en haut, de plus en plus longues ; là où la voûte était, chacune fait une couronne, comme si le ciel était la surface."""
        if s.lod: return
        rg = np.random.default_rng(3); f = s.f; n = 0
        while n < 4200:
            x, y = rg.uniform(-1.8, 14.2), rg.uniform(-10.2, 10.2); r_ = np.hypot(x - XC, y) if x > XC else abs(y)
            if r_ > 10.1 or (x < -.4 and y < -2): continue
            if min(np.hypot(x - v['pos'][0], y - v['pos'][1]) for v in VUES.values()) < 1.5: continue      # pas de trait épais sous l'œil
            z = rg.uniform(.1, haut(math.acos(min(1., (r_ + CA) / RC))) - .2); l = (.07 + .020 * z) * rg.lognormal(0, .50); e = .90 * rg.lognormal(0, .40); f.tourne('filet_pluie', A(x, y, z), A((.0004, -l * 1.9), (.0035 * e, -l * .8), (.0075 * e, 0), (.0062 * e, .009 * e), (.0005, .014 * e)), 6, teinte=teinte_de_goutte(A(x, y, z), .14 + .50 * rg.random() ** 1.6)); n += 1
        for i in range(90):       # les doigts d'eau du bassin, et la goutte qui s'en détache
            a, e = rg.uniform(0, TAU), -rg.uniform(.25, 2.3); p = A(*rive(np.array([a]), e)[0], -.10); h = rg.uniform(.07, .34); f.tourne('filet_doigt', p, A((.085, 0), (.040, .018), (.014, h * .45), (.008, h * .8), (.011, h * .93), (.0005, h)), 10); f.tourne('filet_pluie', p + A(0, 0, h + .05), A((.0004, -.03), (.011, .012), (.009, .028), (.0005, .034)), 9, teinte=teinte_de_goutte(p, .45))
        for i in range(260):
            k, t = rg.uniform(0, NB - 1), math.acos(rg.uniform(.30, 1.)) * .98 + .04; c = coque(k, t); u, v = coque(min(k + .02, NB - 1), t) - coque(max(k - .02, 0), t), coque(k, t + .01) - coque(k, t - .01); u, v = HL.unit(u), HL.unit(v); m = np.cross(u, v); m = m if m @ (A(XC, 0, 4) - c) > 0 else -m; c = c + m * .22; q = np.linspace(0, TAU, 29); g = rg.uniform(.13, .30)
            w = .15 + .42 * rg.random() ** 1.5; te = lambda k_: teinte_de_goutte(c, w * k_)
            for rr, ep, k_ in ((g * .45, .006, 1.), (g, .009, .9), (g * 1.8, .006, .65), (g * 2.8, .0045, .42))[:2 + i % 3]: o = q * rg.uniform(.55, 1.) + rg.uniform(0, TAU); ep *= rg.lognormal(-.2, .35); h = ep * np.c_[np.cos(np.arange(5) * TAU / 5), np.sin(np.arange(5) * TAU / 5)]; f.balaye('filet_couronne', c + np.outer(rr * np.cos(o), u) + np.outer(rr * np.sin(o), v), h, teinte=te(k_), ch=0, ech=.15 + np.sin(np.linspace(0, PI, 29)) ** .5)
            for a in np.arange(7) * TAU / 7 + i + rg.uniform(-.3, .3, 7): e = u * math.cos(a) + v * math.sin(a); l = g * rg.uniform(.25, .9); d = rg.uniform(.004, .012); f.tourne('filet_couronne', c + e * g * rg.uniform(1.0, 1.35) + m * l, A((.0004, -d), (d, 0), (.0004, d)), 6, teinte=te(1.1))
    def labo_reve(s):
        """Le laboratoire rêve : la baleine-squelette nage sous la charpente, les verres flottent et versent vers le haut un fleuve de couleurs qui part vers la serre, les croquis de l'ardoise sont sortis en lumière."""
        L = lambda nom, **k: s.libres.append((nom, np.array(None), 0, 1., k))
        L('baleine_qui_nage', chemin=[(-2.5, -2.3, 2.75), (-3.0, -3.5, 3.10), (-3.6, -4.7, 3.30), (-4.2, -5.8, 3.10), (-4.75, -6.9, 2.85)], long=5.2)
        L('verres_en_l_air', fleuve=[(-6.1, -7.5, 1.95), (-5.7, -6.5, 2.20), (-5.0, -5.5, 2.45), (-4.3, -4.6, 2.35), (-3.3, -4.05, 2.45), (-1.9, -4.05, 3.05), (.2, -3.5, 4.1), (2.6, -2.3, 5.4), (4.8, -.6, 7.2), (5.6, 2.2, 9.6)],
          verres=[(-6.45, -8.25, 2.05, 200, 48, .14, 'ballon', 'violet'), (-6.85, -7.05, 2.10, 250, 50, .13, 'erlen', 'rose'), (-6.15, -6.15, 2.00, 290, 42, .12, 'tube', 'ambre'), (-4.45, -6.25, 1.95, 80, 50, .15, 'ballon', 'cyan'), (-5.45, -5.05, 1.80, 310, 52, .13, 'erlen', 'vert'), (-3.75, -5.25, 1.75, 100, 46, .12, 'tube', 'bleu'), (-4.55, -3.85, 1.80, 330, 55, .14, 'ballon', 'or_'), (-2.9, -4.65, 1.90, 120, 50, .13, 'erlen', 'rouge'), (-2.45, -3.05, 1.70, 20, 44, .12, 'ballon', 'violet')])
        L('croquis_de_lumiere', L=[((-8.05, -7.55, 2.05), .50, 'fiole', 90, 'or'), ((-7.7, -8.9, 2.55), .55, 'courbe', 92, 'bleue'), ((-6.9, -9.35, 1.95), .80, 'atome', 80, 'or'), ((-5.6, -9.45, 3.25), .95, 'fiole', 70, 'rose'), ((-7.2, -6.7, 3.15), .75, 'molecule', 98, 'bleue'), ((-3.9, -9.1, 2.35), .70, 'molecule', 68, 'or'), ((-2.2, -2.5, 1.95), .75, 'atome', 268, 'bleue'), ((-3.4, -4.15, 1.40), .46, 'fiole', 272, 'or'), ((-1.6, -4.5, 2.05), .70, 'molecule', 272, 'rose')])
AURORES = (([(1.2, 3.4, 9.5), (4.5, 6.4, 7.6), (8.6, 5.0, 5.6), (10.6, .6, 4.2), (8.4, -4.2, 4.0), (3.8, -5.6, 5.2), (-.6, -2.2, 6.6)], 3.0), ([(13.5, 7.5, 15.), (9.5, 3.5, 12.5), (4.5, 1.2, 11.5), (1.5, -3.2, 12.8), (5.5, -6.8, 15.5)], 3.6))
FEUX = A((1.35, -4.85, 3.0), (6.1, 2.75, 3.1), (10.45, 2.55, 2.9), (10.9, -7.0, 2.8), (-1.15, 4.45, 2.9), (-1.58, -.75, 2.9), (-1.58, 6.6, 2.9), (.4, 8.2, 2.5))
def teinte_de_goutte(p, part, C=[]):
    """Ce qui éclaire une goutte en p (lampe proche, rideau d'aurore ou nuit) et sa part visible, en un seul nombre (voir _m_goutte)."""
    if not C: import verriere_outils as VO; C.append(np.vstack([VO.courbe(q, 60) + A(0, 0, h * v) for q, h in AURORES for v in (.1, .45, .8)]))
    a = np.exp(-(np.linalg.norm(C[0] - p, axis=1).min() / 1.9) ** 2); l = np.exp(-(np.linalg.norm(FEUX - p, axis=1).min() / 1.25) ** 2); return max(1, round(40 * min(.9, part))) + float(np.clip(.5 + .47 * a - .5 * l * (1 - a), .01, .98))
def HL_grille(m, k): i, j = np.meshgrid(np.arange(m - 1), np.arange(k - 1), indexing='ij'); return np.stack([i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1], -1).reshape(-1, 4)

# ------------------------------------------------------------ montage
FORGE = ('verre', 'filet_eau')
def construire(reve=False, lod=0, argile=False, lumiere=True):
    import bpy, verriere_outils as VO, matieres as MA
    bpy.ops.wm.read_factory_settings(use_empty=True); VO.MAT.clear(); VO._H.clear(); VO.ARGILE = argile
    import objets_matieres as OM
    h = Verriere(reve, lod); h.serre(); h.passerelle(); h.pignon(); h.couloir(); h.murs_labo(); h.sols(); h.peupler()
    VO.FAB.update(dalle_v=lambda n: MA.carreau(n, (.045, .052, .055), (.115, .118, .108), (.030, .040, .034), .20), margelle=lambda n: MA.pierre(n, (.125, .130, .110), (.200, .190, .150), (.085, .100, .085), (.17, .15, .11)), roche=lambda n: MA.pierre(n, (.085, .095, .080), (.150, .145, .115), (.060, .075, .065), (.13, .115, .085), coord='objet'), eau=VO.m_eau(((9.54, -4.80, 1.), (8.0, -3.9, .45), (8.8, -4.35, .45), (6.0, -4.5, .35), (5.9, -3.3, .2))))
    for d in h.f.m.values():      # rien n'est tout à fait droit dans la serre ; le laboratoire garde ses cotes
        for i, V in enumerate(d['V']): w = np.clip((V[:, 0] + 1.6) / 3., 0, 1)[:, None]; d['V'][i] = V + (gauchir(V) - V) * w * .8
    h.obs = h.f.objets(None if lod else VO.MAT, False, 'verriere')
    for o in h.obs: o.lightgroup = VO.groupe(o['mat']); VO._ombres(o)
    poser(h); surfaces(h)
    if lumiere and not lod: lumieres(h)
    return h
def surfaces(h):
    """Ce qui porte une image ou une matière à part : chemin, eau, repaire, vitre embuée et ses gouttes, planches."""
    import bpy, verriere_outils as VO, bibliotheque_outils as BO
    M = VO.MAT if not h.lod else None; mat = lambda k: M[k] if M is not None else None; C = h.C; T = unit(np.gradient(C, axis=0)); S = np.c_[-T[:, 1], T[:, 0], 0 * T[:, 0]]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; W = 1.62; v = np.linspace(-.5, .5, 7)
    k = C[:, 0] > -1.75; C_, S_, L_ = C[k], S[k], L[k]; V = (C_[:, None] + S_[:, None] * (v * W)[None, :, None] + A(0, 0, .016)).reshape(-1, 3); UV = np.stack(np.broadcast_arrays(L_[:, None] / (W * 1.5), v[None] + .5), -1).reshape(-1, 2); BO.uvmaille('chemin', V, VO.grille(len(C_), 7)[:, ::-1], UV, mat('mosaique'), '', False)
    t = np.linspace(0, TAU, 97)[:-1]; q = rive(t, .04); n = 26; r = np.linspace(0, 1, n); X = (BAS[None, None] + (q - BAS)[None] * r[:, None, None]).reshape(-1, 2); F = [(a, b, c, d) for i in range(n - 1) for j in range(96) for a, b, c, d in [(i * 96 + j, (i + 1) * 96 + j, (i + 1) * 96 + (j + 1) % 96, i * 96 + (j + 1) % 96)]]; BO.uvmaille('eau', np.c_[X, np.full(len(X), -.14)], F, X, mat('eau'), '', False)
    D, u = h.repaire; V, F, UV = BO.grille(lambda a, b: D(u + (a - .5) * 2.05, b * 2.32 + .0, 1.30), 2, 2); UV = UV * (.62, .92) + (.19, .0); BO.uvmaille('repaire', V, F, UV, mat('repaire'), 'lampe', False)
    # la vitre embuée
    a, b = coque(BUEE, -EA + .9), coque(BUEE + 1, -EA + .9); ex = unit(b - a); m = (a + b) / 2; nn = -A(*(base(BUEE)[1] + base(BUEE + 1)[1]), 0); nn = unit(nn); Lg = np.linalg.norm(b - a); cote = 1.15; 
    P = lambda x, z: m + ex * x + A(0, 0, z) + nn * .03; V = np.array([P(-Lg / 2, 0), P(Lg / 2, 0), P(Lg / 2, 4.7), P(-Lg / 2, 4.7)]); gauche = np.cross(ex, (0, 0, 1)) @ nn; sg = 1 if gauche > 0 else -1; UV = [(.5 + sg * x / cote, (z - .10) / cote) for x, z in ((-Lg / 2, 0), (Lg / 2, 0), (Lg / 2, 4.7), (-Lg / 2, 4.7))]; o = BO.uvmaille('vitre', V, [(0, 1, 2, 3)], UV, mat('vitre_buee'), '', False); o.visible_shadow = o.visible_diffuse = False
    if h.lod: return
    im = np.asarray(__import__('PIL.Image', fromlist=['x']).open(VO.image('buee.png')).convert('L'), float) / 255; rg = np.random.default_rng(9); f = Forge(0, 9); n = 0      # gouttes : plus nombreuses dans le voile, perlées sous les traits essuyés
    while n < 2600:
        x, z = rg.uniform(-.85, .85), rg.uniform(.10, 1.75); px, pz = (.5 + sg * x / cote), (z - .10) / cote; es = im[int((1 - pz) * im.shape[0]), int(px * im.shape[1])] if 0 <= px < 1 and 0 < pz < 1 else 0.
        if es > .3 and rg.random() > .12: continue
        r_ = (.0013 + .0045 * rg.random() ** 3) * (1.5 if es > .3 else 1); ph = np.linspace(0, PI / 2 * .98, 5); f.tourne('goutte', P(x, z) - nn * .002, np.c_[r_ * np.cos(ph), r_ * .62 * np.sin(ph)], 8, -nn); n += 1
    VO.FAB['goutte'] = VO.m_verre((1, 1, 1), 1.33); VO.fini(f, 'gouttes')
def comptoir(longueur=2.7):
    import mobilier as MB, verriere_outils as VO
    R = MB.paillasse(longueur=longueur, verrerie=False); f = Forge(0, 4); n = max(2, round(longueur / .68)); y = .335      # le dos : des panneaux, car on en fait le tour
    for i in range(n):
        a, b = -longueur / 2 + .04 + (longueur - .08) * i / n, -longueur / 2 + .04 + (longueur - .08) * (i + 1) / n; T = Repere(A(0, y, 0), A(1, 0, 0), A(0, 0, 1), A(0, -1, 0)); f.dalle('bois', T, A((a + .07, .20), (b - .07, .20), (b - .07, .74), (a + .07, .74)), -.016, .01, .014)
        for p, q in (((a + .035, .12), (a + .035, .84)), ((a + .035, .145), (b - .035, .145)), ((a + .035, .80), (b - .035, .80)), ((b - .035, .12), (b - .035, .84))): f.poutre('bois_clair', T(*p, -.012), T(*q, -.012), .07, .030, T.n, .008)
        f.boule('laiton', T((a + b) / 2, .47, -.022), .016, 10)
    for z, e in ((.075, .05), (.855, .035)): f.poutre('bois_clair', A(-longueur / 2, y + .012, z), A(longueur / 2, y + .012, z), .035, e, ch=.008)
    q = VO.fini(f, 'comptoir-dos', R); return R
def carnivore_en_pot(h=.6, graine=1, eveil=0.):
    import verriere_outils as VO, objets as O
    R = O._racine('pot'); f = Forge(0, graine); z = VO.pot(f, (0, 0, 0), h * .36); VO.fini(f, 'pot-m', R); c = VO.carnivore(graine, h, eveil); c.parent = R; c.location = (0, 0, z); return R
def theier_en_pot():
    import verriere_outils as VO, objets as O
    R = O._racine('pot'); f = Forge(0, 5); z = VO.pot(f, (0, 0, 0), .27, .42, 'porcelaine'); VO.fini(f, 'pot-m', R); c = VO.theier(2, 1.0); c.parent = R; c.location = (0, 0, z); return R
def tasse():
    import verriere_outils as VO
    f = Forge(0, 2); f.tourne('porcelaine', A(0, 0, 0), A((.001, .006), (.05, .004), (.085, .014), (.088, .016), (.05, .010), (.03, .012), (.042, .03), (.052, .07), (.050, .07), (.038, .03), (.001, .020)), 32); f.tourne('verre', A(0, 0, .055), A((.001, 0), (.046, 0), (.046, .003), (.001, .003)), 24); return VO.fini(f, 'tasse')
LOC = dict(comptoir=comptoir, carnivore_en_pot=carnivore_en_pot, theier_en_pot=theier_en_pot, tasse=tasse)
LOURDS = ('vitrage',)
def garder_labo(p):
    """Du laboratoire d'origine, ce qui part : la cuisine, le couloir, la porte vers la cuisine, et quelques objets qui barreraient la travée de la porte."""
    return p['lot'] != 'cuisine' and not (p['lot'] == 'ilot' and p['modele'] not in ('faience-ilot', 'tiroirs-ilot', 'barre-torchon')) and p['modele'] not in ('porte-battant', 'patere-blouse', 'seau', 'balai', 'corde-panier', 'affiche-roulee', 'marchepied', 'fauteuil', 'lierre', 'fougere-pendue', 'fougere-pot') and not (p['modele'] in ('coffre-ouvert', 'feuilles-eparses') and p['lot'] == 'sol') and not (p['lot'] == 'droite' and 235 < p['M'][3] < 262 and p['M'][7] == 90)
def deplacer_labo(p, reve=False):
    from mathutils import Matrix
    AJ = 200.
    M = p['M']; x, z = M[3], M[11]; m = p['modele']; T = lambda a, b=0, c=0: Matrix.Translation((a, b, c))
    if m == 'bibliotheque-pivot' or (p['lot'] == 'droite' and -119 < z < -7 and x > 262 and m != 'extincteur'):      # l'étagère a pivoté : entrouverte sur le repaire (charnière en z = -8)
        a = math.radians(78 if reve else 46); H = T(300 + 200, 0, -8); return H @ Matrix.Rotation(a, 4, 'Y') @ T(-300, 0, 8)
    if m == 'squelette-baleine': return T(95, -8, -10)
    if m == 'planetaire': return T(70, 0, 20)
    if m in ('marchepied', 'rouleau-cable', 'cables', 'coffre-ouvert') and p['lot'] == 'sol': return T(-22 if x > 160 else 0)
    return T(AJ if x > 205 else 0)
def poser(h):
    import bpy, objets as O, mobilier as MB, mobilier2 as MB2, verriere_outils as VO
    cache = {}; vus = {}; HC = dict(petite=.86, moyenne=1.32, grande=1.86)
    for nom, p, az, tordu, k in h.objets:       # bibliothèque commune (objets, mobilier, merveilles)
        k = dict(k); grand = k.pop('grand', 1.); vues = k.pop('vues', ''); vus[nom] = vus.get(nom, 0) + 1
        if 'graine' not in k and nom in ('applique', 'bougie', 'plante', 'livres'): k['graine'] = 20 + vus[nom] % 4
        cle = (nom, tuple(sorted((a, str(b)) for a, b in k.items()))); rz = -math.radians(az)
        try:
            if cle in cache: r = O.copier(cache[cle], tuple(p), rz, grand)
            else: r = HL.merveille(**k) if nom == 'merveille' else getattr(next(m for m in (O, MB, MB2) if hasattr(m, nom)), nom)(**k); cache[cle] = r; r.location = p; r.rotation_mode = 'XYZ'; r.rotation_euler = (0, 0, rz); r.scale = (grand,) * 3
        except Exception as e: import traceback; print('objet', nom, k, repr(e), traceback.format_exc()[-400:]); continue
        r['bibelot'] = k.get('ident', nom) or nom
        for o in r.children_recursive if vues else (): o['vues'] = vues
    for nom, p, az, grand, k in h.libres:       # objets de la verrière
        cle = (nom, tuple(sorted((a, str(b)) for a, b in k.items()))); fn = LOC.get(nom) or getattr(VO, nom)
        try:
            if cle in cache: r = O.copier(cache[cle])
            else: r = cache[cle] = fn(**k)
        except Exception as e: import traceback; print('objet', nom, k, repr(e), traceback.format_exc()[-700:]); continue
        r['bibelot'] = nom
        if p is not None and p.ndim: r.location = tuple(p); r.rotation_mode = 'XYZ'; r.rotation_euler = (0, 0, -math.radians(az)); r.scale = (grand,) * 3
    d = os.environ.get('VERRIERE_LABO', '')
    if d:
        R, R2, L = VO.labo(d, (lambda p: garder_labo(p) and p['modele'] != 'squelette-baleine') if h.reve else garder_labo, lambda p: deplacer_labo(p, h.reve), chanfrein=not h.lod); R['bibelot'] = 'labo'; R2['bibelot'] = 'manip'; V = VO.verres_du_labo([v for v in L if not (v['lot'] == 'ilot')]); V['bibelot'] = 'verres-labo'
        r = [o for o in R.children if o.get('modele') == 'rambarde'][0]; bpy.context.view_layer.update()
        for i in (5, 6): q = r.copy(); bpy.context.scene.collection.objects.link(q); q.parent = R; q.matrix_basis = VO.Matrix.Translation((0, VO.ECH * 100 * i, 0)) @ r.matrix_basis
        for o in R.children:
            if o.type == 'MESH' and any(m and m.name == 'v-labo_vif' for m in o.data.materials): o.lightgroup = 'lampe'
    vivants(bpy.context.scene); bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o.type == 'EMPTY' and o.name.startswith('flamme'): h.flammes.append(dict(p=np.array(o.matrix_world.translation), t=float(o.get('taille', .05)) * o.matrix_world.to_scale()[2], g=o.get('groupe', 'bougies')))
        elif o.type == 'MESH' and not o.lightgroup and not h.lod and o not in h.obs and o.parent and 'mat' not in o and 'modele' not in o and any(m and HL.brille(m) for m in o.data.materials): o.lightgroup = 'bougies'

VIVANT = dict(manip=('paillasse', None), ferrofluide=('ferrofluide', ('ferro',)), blob_sous_cloche=('blob', ('gelee',)), sphere_des_lois=('lois', ('corail', 'bulle')), onde_de_pendules=('pendules', None), chevalet_d_eau=('aquareve', ('aquareve', 'filet')), piste_des_maladroits=('maladroits', 'maladroit-'), paillasse_vive=('distillation', None))
def vivants(s):
    """Chaque expérience a son interrupteur : ce qu'elle animera porte o['vivant'] = son nom ; `--sans=blob,lois…` rend la vue sans lui, sans rien rebâtir."""
    for r in [o for o in s.objects if not o.parent and o.get('bibelot') in VIVANT]:
        n, q = VIVANT[r['bibelot']]
        for o in r.children_recursive:
            m = [x.name[2:] for x in getattr(o.data, 'materials', ()) if x] if o.type == 'MESH' else []
            if q is None or (isinstance(q, str) and any(a.name.startswith(q) for a in remonter(o))) or (not isinstance(q, str) and any(a.startswith(q) for a in m)) or (o.type == 'LIGHT' and not isinstance(q, str)): o['vivant'] = n
def remonter(o):
    while o: yield o; o = o.parent
# réglages (watts Blender)
REG = dict(ciel=1250., aurore=560., aurore_s=620., labo_ciel=170., reverbere=120., suspension=120., guirlande=34., bougie=18., lit=40., repaire=8., eau=85., etuve=60., ecran=4., labo=210., horloge=90., palme=70., dehors=1.45)
def lumieres(h, reg=None):
    import bpy, verriere_outils as VO
    r = dict(REG, **(reg or {})); s = bpy.context.scene; vl = s.view_layers[0]; L = HL.lampe
    for g in ('nuit', 'bougies', 'sable', 'lampe'): vl.lightgroups.add(name=g)
    for o in list(s.objects):
        if o.type != 'LIGHT': continue
        o.visible_camera = False; racine = o
        while racine.parent: racine = racine.parent
        b = racine.get('bibelot', '')
        if o.get('regle'): continue
        o.data.energy = r['reverbere'] if b == 'reverbere' else r['suspension'] if b == 'suspension' else r['guirlande'] if b == 'guirlande' else r['bougie'] if o.lightgroup != 'lampe' else min(o.data.energy, 12.); o.data.shadow_soft_size = max(.04, o.data.shadow_soft_size); o.data.color = (1., .50, .16) if o.lightgroup != 'lampe' else o.data.color; o.lightgroup = o.lightgroup or 'bougies'
        if b in ('blob_sous_cloche',): o.lightgroup = 'lampe'
    # la nuit : le zénith bleu, l'aurore verte à l'est et au nord-est, un bleu froid au sud pour le laboratoire
    L('nuit_zenith', 'AREA', (5., 0, 16.4), r['ciel'], (.20, .36, 1.1), 'nuit', (-.12, 0, -1), shape='DISK', size=9.); L('nuit_aurore', 'AREA', (13.6, 3.6, 9.2), r['aurore'], (.12, .72, .55), 'nuit', (-.86, -.25, -.48), shape='RECTANGLE', size=9., size_y=6.); L('nuit_sud', 'AREA', (8.0, -9.3, 9.6), r['aurore_s'], (.18, .42, 1.), 'nuit', (-.35, .75, -.55), shape='RECTANGLE', size=8., size_y=5.)
    L('nuit_labo', 'AREA', (-5.3, -9.85, 3.55), r['labo_ciel'], (.16, .48, .95), 'nuit', (.05, .72, -.55), shape='RECTANGLE', size=5.4, size_y=2.2); L('nuit_labo2', 'AREA', (-5.3, -10.35, 1.75), r['labo_ciel'] * .5, (.14, .50, .85), 'nuit', (0, 1, -.1), shape='RECTANGLE', size=5.4, size_y=1.4)
    for f in h.feux:
        if f['type'] == 'lit': L('bougies_lit', 'AREA', f['p'], r['lit'], (1., .55, .2), 'bougies', f['n'] + A(0, 0, -.4), shape='DISK', size=.7)
        if f['type'] == 'repaire': L('lampe_repaire', 'AREA', f['p'], r['repaire'] * .6, (.62, .95, .30), 'lampe', f['n'] + A(0, 0, -.2), shape='DISK', size=.8); L('lampe_repaire2', 'POINT', f['p'] + A(.2, .3, .5), r['repaire'] * .6, (1., .55, .2), 'lampe', shadow_soft_size=.15)
    L('bougies_hotte', 'POINT', (-7.6, -2.2, 2.2), 22., (1., .56, .22), 'bougies', shadow_soft_size=.2); L('bougies_passage', 'POINT', (-10.3, -3.5, 2.2), 30., (1., .54, .20), 'bougies', shadow_soft_size=.2)
    L('sable_eau', 'AREA', (7.2, -3.6, -.9), r['eau'], (.08, .80, .78), 'sable', (0, 0, 1), shape='DISK', size=4.4)
    if h.reve:      # l'étagère est grande ouverte : la lueur du repaire coule sur le parquet
        for f in h.feux:
            if f['type'] == 'repaire': L('lampe_repaire_r', 'AREA', f['p'] + f['n'] * .5 + A(0, 0, .5), 190., (.95, .86, .22), 'lampe', f['n'] + A(.25, 0, -.45), shape='RECTANGLE', size=1.1, size_y=1.6); L('lampe_repaire_r2', 'POINT', f['p'] + f['n'] * 1.0 + A(0, 0, .6), 26., (.62, 1., .30), 'lampe', shadow_soft_size=.25)
        L('nuit_baleine', 'AREA', (-3.9, -5.0, 3.9), 34., (.25, .70, 1.), 'nuit', (0, 0, -1), shape='DISK', size=1.8)
    E = VO.vers_monde(99, 110, -224); L('lampe_etuve', 'AREA', E + A(.30, 0, .1), r['etuve'], (1., .56, .18), 'lampe', (1, 0, -.1), shape='RECTANGLE', size=1.1, size_y=1.5); L('lampe_etuve_d', 'POINT', E + A(.05, 0, .25), r['etuve'] * .35, (1., .60, .22), 'lampe', shadow_soft_size=.2); L('lampe_ecran', 'POINT', VO.vers_monde(-196, 128, -170), r['ecran'], (.15, 1., .30), 'lampe', shadow_soft_size=.1)
    L('bougies_labo', 'POINT', (-5.4, -6.8, 4.3), r['labo'], (1., .56, .22), 'bougies', shadow_soft_size=.5); L('bougies_labo2', 'POINT', (-3.6, -3.3, 2.1), r['labo'] * .35, (1., .54, .20), 'bougies', shadow_soft_size=.3)
    L('bougies_horloge', 'AREA', (1.3, 2.6, 7.2), r['horloge'], (1., .62, .28), 'bougies', (-2.6, 1.3, 1.9), shape='DISK', size=.6); L('bougies_pignon', 'AREA', (.6, .6, 3.6), r['horloge'] * .8, (1., .55, .2), 'bougies', (-1.9, .6, 2.6), shape='DISK', size=.5)
    for x, y in ((6.6, 7.6), (4.6, -8.0), (11.6, -3.9), (1.6, 8.9), (9.0, -7.6), (12.2, 6.3)): L('bougies_palme', 'AREA', (x, y, .5), r['palme'], (1., .66, .26), 'bougies', (0, 0, 1), shape='DISK', size=.5)
    for p, d, sx, sy, e, c, g in (((-.9, 1.1, 2.15), (.75, .45, -1.), .9, .30, 26., (1., .62, .28), 'bougies'), ((1.05, 1.0, 1.75), (-1., .6, -.65), .7, .5, 14., (.25, .6, 1.), 'nuit'), ((.15, 2.75, 1.55), (-.1, -1., -.45), .45, .12, 4., (1., .75, .45), 'bougies')): L(g + '_aimant', 'AREA', p, e, c, g, d, shape='RECTANGLE', size=sx, size_y=sy)
    monde(s, r['dehors'])
    for o in s.objects:
        if o.type == 'LIGHT': o.visible_transmission = False
        if o.type == 'LIGHT' and o.name.startswith(('sable_eau', 'lampe_repaire', 'bougies_hotte', 'bougies_passage', 'bougies_palme', 'bougies_horloge', 'bougies_pignon', 'nuit_sud', 'nuit_aurore')): o.visible_glossy = False
def monde(s, force):
    """Le ciel peint (tour complet) : vu directement, dans les reflets et au travers des verres ; il n'éclaire pas, les lampes de nuit s'en chargent."""
    import bpy, matieres as MA, verriere_outils as VO
    w = bpy.data.worlds.new('dehors'); s.world = w; w.use_nodes = True; t = w.node_tree; n = MA.N.__new__(MA.N); n.t = t; n.m = None; d = n('TexCoord', 0); X, Y, Z = (n('SeparateXYZ', i, Vector=d) for i in range(3)); u = n.math('FRACT', n.math('DIVIDE', n.math('ARCTAN2', X, Y), TAU)); v = n.math('ADD', .5, n.math('DIVIDE', n.math('ARCSINE', Z), PI)); im = bpy.data.images.load(VO.image('ciel.png'), check_existing=True); c = n('TexImage', _image=im, _extension='EXTEND', _interpolation='Linear', Vector=n('CombineXYZ', X=u, Y=v)); c = n.mele(1., c, (1.55, .80, 1.22), 'MULTIPLY')
    f = n.math('MAXIMUM', n.math('MAXIMUM', n('LightPath', 0), n.math('MULTIPLY', n('LightPath', 3), .8)), n('LightPath', 6)); f = n.math('ADD', n.math('MULTIPLY', f, force), .0); t.links.new(n('Background', Color=c, Strength=f), t.nodes['World Output'].inputs[0]); w.lightgroup = 'nuit'; w.cycles.sampling_method = 'NONE'

def camera(vue, pano=True, fov=None, pos=None, az=None, el=None):
    import bpy
    HL.VUES[vue] = VUES[vue]; r = HL.camera(vue, pano, fov or 2 * VUES[vue]['champ'], pos, az, el); d = bpy.context.scene.camera.data.dof; n = VUES[vue].get('net'); d.use_dof = bool(n)
    if n: d.focus_distance = n[0]; d.aperture_fstop = bpy.context.scene.camera.data.lens * 1e-3 / n[1]
    return r
def mesures_microscope(v='usage-microscope'):
    """Contours utiles à l'expérience, dans la pièce (mètres) et dans le panorama (fractions 0..1, depuis le coin haut gauche) : lentille, platine, lame, coupe, molettes. Sans Blender."""
    import verriere_outils as VO
    HL.VUES[v] = VUES[v]; D = VO.droit_monde; c, s = math.cos(VO._TH), math.sin(VO._TH); d = VO._OC + 5.4; oc = lambda r, a, h=d: (r * math.cos(a), 24.6 + h * c + r * math.sin(a) * s, -h * s + r * math.sin(a) * c)
    def lot(Q): W = [D(q) for q in Q]; return dict(monde=[[round(float(x), 4) for x in w] for w in W], image=[[round(float(x), 5) for x in HL.projeter(w, v)] for w in W])
    rond = lambda f, n=32: [f(i * TAU / n) for i in range(n)]; mol = lambda x, y, z, r: lot(rond(lambda a: (x, y + r * math.cos(a), z + r * math.sin(a)))); ax = VO.unit(D(oc(0, 0, d + 1)) - D(oc(0, 0, d)))
    return dict(vue=v, pos=VUES[v]['pos'], az=VUES[v]['az'], el=VUES[v]['el'], demi_champ=VUES[v]['champ'], panorama=[150, 84], centimetre=VO.ECH, lentille=dict(centre=lot([oc(0, 0)]), axe=[round(float(x), 4) for x in ax], rayon_m=round(1.27 * VO.ECH, 4), contour=lot(rond(lambda a: oc(1.27, a)))), oeilleton=lot(rond(lambda a: oc(1.98, a, d + .35))), platine=lot([(x, 13.9, z) for x, z in ((-6.6, -5.3), (6.6, -5.3), (6.6, 6.3), (-6.6, 6.3))]), lame=lot([(x, 14.05, z) for x, z in ((-3.8, -1.3), (3.8, -1.3), (3.8, 1.3), (-3.8, 1.3))]), coupe=lot(rond(lambda a: (.98 * math.cos(a), 14.06, .98 * math.sin(a)), 16)),
                macro=dict(rayon_m=round(3 * VO.ECH, 4), proche=mol(-3.95, 26.6, -8.4, 3.), loin=mol(3.95, 26.6, -8.4, 3.)), micro=dict(rayon_m=round(1.75 * VO.ECH, 4), proche=mol(-3.95, 20.4, -11.2, 1.75), loin=mol(3.95, 20.4, -11.2, 1.75)))

# ==================================================================== lancement (par bl.sh)
def principal():
    opt = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
    import bpy, tempfile
    T = os.environ.get('VERRIERE_TRAVAIL', os.path.join(tempfile.gettempdir(), 'verriere')); os.makedirs(T, exist_ok=True); t0 = time.time(); dit = lambda *a: print(f'[{time.time() - t0:6.1f}s]', *a, flush=True); reve = 'reve' in opt
    def scene():
        b = f"{T}/verriere{'-reve' if reve else ''}{'-argile' if 'argile' in opt else ''}.blend"
        if 'rebatir' in opt or not os.path.exists(b):
            h = construire(reve, 0, 'argile' in opt); dit('bâti', sum(h.f.compte().values()), 'triangles d’architecture', len(h.flammes), 'flammes', sum(1 for o in bpy.context.scene.objects if o.type == 'LIGHT'), 'lampes', len(bpy.context.scene.objects), 'objets'); s = bpy.context.scene; tr = {}; uni = {}
            for o in s.objects:
                if o.type == 'MESH':
                    r = o
                    while r.parent: r = r.parent
                    if o.data.name not in uni: o.data.calc_loop_triangles(); uni[o.data.name] = len(o.data.loop_triangles)
                    k = r.get('bibelot', 'architecture'); tr[k] = tr.get(k, 0) + uni[o.data.name]
            dit('triangles', sum(tr.values()), 'dont', sum(uni.values()), 'en mémoire', sorted(tr.items(), key=lambda x: -x[1])[:16]); s['flammes'] = json.dumps([dict(p=[round(float(x), 4) for x in f['p']], t=round(f['t'], 4), g=f['g']) for f in h.flammes]); bpy.ops.wm.save_as_mainfile(filepath=b, compress=False); dit('enregistré')
        else: bpy.ops.wm.open_mainfile(filepath=b); dit('rouvert')
        return bpy.context.scene
    def cycles(s, l, h, e, t=0, seuil=.04, v=''):
        s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = e; c.time_limit = t; c.use_adaptive_sampling = bool(t); c.adaptive_threshold = seuil; c.use_denoising = False; g = v in ('verrerie', 'gelee'); c.max_bounces = 14 if g else 8; c.diffuse_bounces = 3; c.glossy_bounces = 4; c.transmission_bounces = 14 if g else 7; c.transparent_max_bounces = 40; c.caustics_reflective = c.caustics_refractive = False
        c.sample_clamp_indirect = 4.; c.sample_clamp_direct = 0.; c.blur_glossy = .6; c.use_light_tree = True; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = l, h, 100; s.render.use_persistent_data = True; s.view_settings.view_transform = 'AgX'
    def passes(s, f):
        v = s.view_layers[0]; v.use_pass_mist = True; v.cycles.denoising_store_passes = True; w = s.world.mist_settings; w.start, w.depth, w.falloff = 0., 40., 'LINEAR'; i = s.render.image_settings; i.media_type = 'MULTI_LAYER_IMAGE'; i.file_format = 'OPEN_EXR_MULTILAYER'; i.color_depth = '16'; i.exr_codec = 'ZIP'; s.render.filepath = f
    def choisir(s, vue):
        sans = set((opt.get('sans', '') + ',' + VUES.get(vue, {}).get('retire', '')).split(','))
        for o in s.objects:
            if 'vues' in o: o.hide_render = vue not in o['vues'].split(',')
            elif 'vivant' in o: o.hide_render = o['vivant'] in sans
    def temoins(s):
        import matieres
        m = matieres.lueur('flamme_ap', (1., .55, .16), 22.); f = Forge(0)
        for q in json.loads(s['flammes']): r = q['t'] * .24; f.tourne('f', q['p'], [(.001, 0), (r * .8, r * .7), (r, r * 1.5), (r * .6, r * 3), (.001, r * 4.6)], 8)
        for o in f.objets(dict(f=m), False, 'ap') if f.m else (): o.visible_diffuse = o.visible_shadow = False
    if 'apercu' in opt:
        s = scene(); l = int(opt.get('l', 640)); temoins(s)
        for v in (list(VUES) if opt['apercu'] in ('1', 'tout') else opt['apercu'].split(',')):
            if v not in VUES: continue
            cycles(s, l, int(l * .5625), int(opt.get('e', 24)), float(opt.get('t', 45)), v=v); choisir(s, v); camera(v, 'pano' in opt, float(opt['fov']) if 'fov' in opt else None, [float(x) for x in opt['pos'].split(',')] if 'pos' in opt else None, float(opt['az']) if 'az' in opt else None, float(opt['el']) if 'el' in opt else None); passes(s, opt.get('sortie', f'{T}/ap-%s.exr').replace('%s', v)); bpy.ops.render.render(write_still=True); dit('écrit', v)
    V = [x for x in opt.get('vue', '').split(',') if x]
    for i, v in enumerate(V):
        s = scene() if not i else bpy.context.scene; l = int(opt.get('l', 2048)); n, e = int(opt.get('n', 2)), int(opt.get('e', 8)); d = f'{T}/exr'; os.makedirs(d, exist_ok=True); sc = 'verriere-reve' if reve else 'verriere'
        for g in range(n):
            f = f'{d}/{sc}-{v}-{l}-{g:02d}.exr'
            if os.path.exists(f): continue
            cycles(s, l, round(l * 2294 / 4096), e, v=v); choisir(s, v); camera(v, True); s.cycles.seed = g * 7919 + 1; q = f'{d}/encours-{os.getpid()}.exr'; passes(s, q); c0, c1 = time.process_time(), time.time(); bpy.ops.render.render(write_still=True); os.replace(q, f); dit('écrit', f, 'processeur', round(time.process_time() - c0), 's, durée', round(time.time() - c1), 's')
        dit('complet', v)
    if 'env' in opt:       # tour complet au milieu de la serre, pour les reflets : <fichier.exr>
        s = scene(); cycles(s, 1024, 512, 64); choisir(s, 'arche'); camera('arche', True); c = s.camera; c.location = (3.2, .6, 2.6); c.rotation_euler = (PI / 2, 0, 0); k = c.data; k.longitude_min, k.longitude_max, k.latitude_min, k.latitude_max = -PI, PI, -PI / 2, PI / 2; passes(s, opt['env']); bpy.ops.render.render(write_still=True); dit('env')
    if 'usage' in opt: usage(scene(), opt['usage'], cycles, passes, choisir, dit)
    if 'geometrie' in opt: geometrie(opt['geometrie'], int(opt.get('tri', 1100000)), dit, reve, [x for x in opt.get('sans', '').split(',') if x], opt.get('fichier', 'decor.glb'))
def usage(s, D, cycles, passes, choisir, dit):
    """Pour l'expérience de la paillasse : env.exr (tour complet pris au-dessus du ballon, sans les verres joués), masque.png (blanc : où un objet posé sur l'îlot se voit), mesures.json."""
    import bpy, verriere_outils as VO
    os.makedirs(D, exist_ok=True); v = 'usage-paillasse'; camera(v, True); choisir(s, v); cycles(s, 1024, 512, 96); c = s.camera; c.location = tuple(VO.vers_monde(-8, 112, 14)); c.rotation_euler = (PI / 2, 0, 0); k = c.data; k.longitude_min, k.longitude_max, k.latitude_min, k.latitude_max = -PI, PI, -PI / 2, PI / 2; passes(s, f'{D}/env.exr'); bpy.ops.render.render(write_still=True); dit('env'); choisir(s, 'arche'); c.location = (3.2, .6, 2.6); passes(s, f'{D}/env-serre.exr'); bpy.ops.render.render(write_still=True); dit('env-serre')
    camera(v, True); ci, si = math.cos(-.35), math.sin(-.35); I = lambda x, y, z: VO.vers_monde(x * ci + z * si, y, -x * si + z * ci); pj = lambda p: [round(float(x), 5) for x in HL.projeter(p, v)]; VUES_ = VUES[v]
    J = dict(vue=v, pos=VUES_['pos'], az=VUES_['az'], el=VUES_['el'], demi_champ=VUES_['champ'], panorama=[150, 84], centimetre=VO.ECH, origine_labo=dict(x0=float(VO.ORI[0] + 260 * VO.ECH), y0=float(VO.ORI[1])), plan_de_travail=round(float(I(0, 92, 0)[2]), 4),
             ilot=dict(coins_monde=[[round(float(x), 4) for x in I(a, 92, b)] for a, b in ((-108, 39), (108, 39), (108, -39), (-108, -39))], coins_image=[pj(I(a, 92, b)) for a, b in ((-108, 39), (108, 39), (108, -39), (-108, -39))]), ballon=dict(pied_image=pj(VO.vers_monde(-8, 92, 14)), dix_cm_plus_haut=pj(VO.vers_monde(-8, 102, 14))), libre=dict(coins_image=[pj(I(a, 92, b)) for a, b in ((-55, 39), (55, 39), (55, -22), (-55, -22))]),
             lampes=[dict(p=[round(float(x), 3) for x in o.matrix_world.translation], w=round(o.data.energy, 1), c=[round(float(x), 3) for x in o.data.color], g=o.lightgroup) for o in s.objects if o.type == 'LIGHT' and (o.matrix_world.translation - c.location).length < 6.5 and o.data.energy > 8]); J['microscope'] = mesures_microscope(); json.dump(J, open(f'{D}/mesures.json', 'w'), ensure_ascii=False, indent=1)
    import matieres as MA
    n = MA.N('noir'); n.t.links.new(n('Emission', Color=(0, 0, 0), Strength=0.), n.sortie.inputs[0]); t = MA.N('clair_'); t.t.links.new(t('BsdfTransparent'), t.sortie.inputs[0]); b = MA.lueur('blanc', (1, 1, 1), 1.); s.world = None
    for o in s.objects:
        if o.type == 'LIGHT': o.hide_render = True
        elif o.type == 'MESH':
            for i, x in enumerate(o.data.materials): o.data.materials[i] = t.m if x and any(w in x.name for w in ('verre', 'vitr', 'fumee')) else n.m
    P = [I(a, y, c_) for y in (92.2, 152) for a, c_ in ((-106, 38), (106, 38), (106, -38), (-106, -38))]; me = bpy.data.meshes.new('boite'); me.from_pydata([tuple(p) for p in P], [], [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); me.materials.append(b); o = bpy.data.objects.new('boite', me); s.collection.objects.link(o)
    s.cycles.max_bounces = 0; s.cycles.samples = 16; s.render.resolution_x, s.render.resolution_y = 2048, 1147; s.view_settings.view_transform = 'Raw'; s.view_layers[0].use_pass_mist = False; i = s.render.image_settings; i.media_type = 'IMAGE'; i.file_format = 'PNG'; i.color_mode = 'BW'; i.color_depth = '8'; s.render.filepath = f'{D}/volume.png'; bpy.ops.render.render(write_still=True)
    for q in s.objects:
        if q is not o: q.hide_render = True
    s.render.filepath = f'{D}/volume-plein.png'; bpy.ops.render.render(write_still=True); dit('masque')
def geometrie(D, total, dit, reve=False, sans=(), fichier='decor.glb'):
    """decor.glb (un maillage, positions seules, sans flammes) et lieux.json, en repère appareil. sans, fichier : la même géométrie sans ce qu'une expérience dessine (postes d'usage)."""
    import bpy
    from mathutils import Vector
    os.makedirs(D, exist_ok=True); h = construire(reve, 1, False, False); s = bpy.context.scene; app = lambda p: [round(float(p[0]), 3), round(float(p[2]), 3), round(-float(p[1]), 3)]; VV, TT, n0 = [], [], [0]; tri = lambda me: (me.calc_loop_triangles(), len(me.loop_triangles))[1]
    banc = bpy.data.scenes.new('banc'); etau = bpy.data.objects.new('etau', bpy.data.meshes.new('vide')); banc.collection.objects.link(etau); mod = etau.modifiers.new('d', 'DECIMATE'); fait = {}
    def prendre(o, ratio):
        cle = (o.data.name, round(ratio, 2))
        if cle not in fait:
            me = o.data
            if ratio < .99: etau.data = me; mod.ratio = ratio; banc.view_layers[0].update(); me = etau.evaluated_get(banc.view_layers[0].depsgraph).data
            n = tri(me); v = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', v); t = np.empty(n * 3, 'i4'); me.loop_triangles.foreach_get('vertices', t); fait[cle] = (v.reshape(-1, 3), t.reshape(-1, 3))
        v, t = fait[cle]; M = np.array(o.matrix_world); VV.append(v @ M[:3, :3].T + M[:3, 3]); TT.append(t + n0[0]); n0[0] += len(v)
    hors = ('fumee', 'vitrage', 'filet_eau', 'filet_pluie', 'filet_couronne', 'dome_oeil', 'eau_teinte'); dehors = ('vitre', 'gouttes', 'fumees')
    arch = [o for o in h.obs if o['mat'] not in hors]; obj = [o for o in s.objects if o.type == 'MESH' and o not in h.obs and not o.hide_render and o.get('mat') not in hors and not o.name.startswith(dehors) and o.get('vivant') not in sans]; V = [np.array(v['pos']) for v in VUES.values()]; taille = {}
    for o in obj: c = np.array([o.matrix_world @ Vector(b) for b in o.bound_box]); m = c.mean(0); taille[o] = np.linalg.norm(np.ptp(c, axis=0)) / max(.35, min(np.linalg.norm(m - v) for v in V))
    gros = [o for o in obj if taille[o] > .008]; na = sum(tri(o.data) for o in arch); reste = max(2e5, total - na); k = 2e4; nb = np.array([tri(o.data) for o in gros]); ta = np.array([taille[o] for o in gros]); dit('architecture', na, 'objets', len(gros), 'sur', len(obj), 'triangles', nb.sum())
    for _ in range(40): k *= min(1.5, max(.5, reste / np.minimum(nb, np.maximum(12, k * ta)).sum()))
    for o in arch: prendre(o, 1)
    for o, n in zip(gros, nb): prendre(o, min(1, max(12, k * taille[o]) / max(n, 1)))
    me = bpy.data.meshes.new('decor'); me.from_pydata(np.vstack(VV), [], np.vstack(TT)); o = bpy.data.objects.new('decor', me); s.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.002); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.export_scene.gltf(filepath=f'{D}/{fichier}', use_selection=True, export_normals=False, export_texcoords=False, export_materials='NONE', export_yup=True); dit(fichier, tri(o.data), 'triangles', os.path.getsize(f'{D}/{fichier}') // 1024, 'Kio')
    if sans: return
    T = lambda i, c, r, e, **q: dict(id=i, centre=app(c), rayon=r, etiquette=e, **q)
    J = dict(origine=[42, 0, -1.5], vues=[dict(id=i, nom=v['nom'], pos=app(v['pos']), az=v['az'], el=v['el'], champ=v['champ'], **(dict(usage=v.get('retire', 'microscope')) if 'usage' in i else {})) for i, v in VUES.items()], flammes=[dict(p=app(f['p']), t=round(f['t'], 3), g=f['g']) for f in h.flammes],
             touches=[T('paillasse', (-5.57, -7.05, 1.35), .9, 'Paillasse & Compagnie', module='paillasse'), T('blob', (.05, .26, 1.15), .40, 'Le blob s’évade', module='blob'), T('ferrofluide', (-.02, 1.66, 1.15), .40, 'L’aimant', module='ferrofluide'), T('lois', (3.55, 5.55, 2.2), 1.2, 'L’aquarium des lois', module='lois'), T('pendules', (2.55, 8.15, 2.9), 1.3, 'Quinze pendules', module='lois'), T('maladroits', (1.55, -8.12, .95), 1.3, 'Les maladroits', module='maladroits'), T('aquareve', (8.35, -4.35, 1.4), 1.3, 'Aquarêve', module='aquareve'),
                      T('horloge', (-1.8, 4., 9.1), 1.7, 'L’horloge de Flore'), T('etagere', (-6.3, -1.6, 1.2), .8, 'L’étagère a bougé ?'), T('periscope', (6.0, -4.5, .35), .3, 'On vous regarde'), T('porte-salle-a-manger', (-14.9, -3.5, 1.2), .95, 'La salle à manger'), T('buee', (12.95, 5.95, 1.7), .6, 'Quelqu’un a dessiné ici'), T('theier', (-1.15, 3.35, 1.1), .5, 'Le théier est en fruits'), T('carnivores', (4.7, -.75, .4), .6, 'À table'), T('parapluie', (3.1, 2.55, 2.6), .6, 'Il y a une fuite')], cercles=[dict(vers=i, de=voisins(i), pos=app(q)) for i, q in PIEDS.items()])
    json.dump(J, open(f'{D}/lieux.json', 'w'), ensure_ascii=False, separators=(',', ':')); dit('lieux.json', len(J['flammes']), 'flammes')
if __name__ == '__main__': principal()
