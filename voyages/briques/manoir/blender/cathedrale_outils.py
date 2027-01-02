"""Outils de la cathédrale. Trois étages :
  1. vitraux peints par programme (numpy, hors de Blender) : `cathedrale_outils.py --vitraux=<dossier>` -> rosace.png, lancette.png
  2. sculptures de pierre et de bois (numpy, champs de distance de trophees.py) : bêtes musiciennes, oiseau-lyre ; gardées en .npz
  3. finition (hors de Blender) : celle du hall (finir.py), plus les faisceaux colorés de la rosace dans la poussière, calculés
     sans bruit depuis la profondeur : `cathedrale_outils.py --finir <exr> <sortie> --vue=<vue> [--parts= --poussiere= …]`."""
import os, sys, math
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
PI, TAU = math.pi, math.tau
MAT = os.environ.get('CATHEDRALE_MATIERES', '')      # dossier des vitraux et sculptures fabriqués
KALEIDO = os.path.join(ICI, '..', '..', 'kaleidoscope', 'images')
# la rosace : centre, rayon du verre ; la lampe qui la traverse
RC, RR = np.array([0., 26., 10.6]), 4.7
SOLEIL = np.array([6.5, 72., 41.])                  # loin derrière la rosace, un peu à l'est : la lumière glisse vers l'ouest de la nef

# ==================================================================== 1. vitraux
HEX = dict(saphir='#1238c8', azur='#1f8be8', turquoise='#10b8b0', emeraude='#0a9a52', rubis='#c8102c', rose='#f0408a', violet='#7a22c8', mauve='#b070f0', ambre='#f6980e', or_='#ffc83a', lait='#f4ecd8', nuit='#101a70', orange='#f0560e', menthe='#7ae8c0')
def lin(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.; return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
C_ = {k: lin(v) for k, v in HEX.items()}
class Peintre:
    """Peint pièce par pièce : chaque verre posé recouvre les précédents et apporte son plomb (L = distance au plomb le plus proche)."""
    def __init__(s, x, y): s.x, s.y = x, y; s.c = np.zeros((len(x), 3), 'f4'); s.L = np.full(len(x), 9., 'f4'); s.g = np.ones(len(x), 'f4')
    def pose(s, d, c, zone=None):
        i = d < 0
        if zone is not None: i &= zone; d = np.where(zone, d, np.abs(d))
        s.c[i] = c[i] if np.ndim(c) == 2 else c; s.L = np.where(i, -d, np.minimum(s.L, np.abs(d)) if zone is None else np.where(zone, np.minimum(s.L, np.abs(d)), s.L)).astype('f4')
    def rond(s, cx, cy, r, c, **k): s.pose(np.hypot(s.x - cx, s.y - cy) - r, c, **k)
    def lentille(s, cx, cy, a, l, e, c):
        """Amande : axe à l'angle a, demi-longueur l, demi-largeur e."""
        u, v = (s.x - cx) * math.cos(a) + (s.y - cy) * math.sin(a), -(s.x - cx) * math.sin(a) + (s.y - cy) * math.cos(a); R = (l * l + e * e) / (2 * e); s.pose(np.hypot(u, np.abs(v) + R - e) - R, c)
    def fleur(s, cx, cy, r, n, c, creux=.28, a0=0.):
        u, v = s.x - cx, s.y - cy; s.pose((np.hypot(u, v) - r * (1 - creux + creux * np.cos(n * (np.arctan2(v, u) - a0)))) * .8, c)
    def eclats(s, pts, couleurs, miroir=(), zone=None):
        """Voronoï : éclats de verre. `miroir` : angles des lignes de miroir (les éclats s'y replient)."""
        from scipy.spatial import cKDTree
        P = [pts]; idx = [np.arange(len(pts))]
        for a in miroir: c, q = math.cos(2 * a), math.sin(2 * a); P.append(pts @ np.array([[c, q], [q, -c]])); idx.append(idx[0])
        T = cKDTree(np.vstack(P)); idx = np.concatenate(idx); d, i = T.query(np.c_[s.x, s.y], k=2); e = (d[:, 1] - d[:, 0]) * .5; z = np.ones(len(s.x), bool) if zone is None else zone; e = np.where(idx[i[:, 0]] == idx[i[:, 1]], 9., e)
        s.c[z] = couleurs[idx[i[:, 0]]][z]; s.L[z] = e[z]
    def objet(s, im, cx, cy, a, t, teinte=(1, 1, 1), force=1.):
        """Un objet de la boîte du kaléidoscope (image détourée), pris dans le verre."""
        h, w = im.shape[:2]; k = max(h, w); u, v = (s.x - cx) * math.cos(a) + (s.y - cy) * math.sin(a), -(s.x - cx) * math.sin(a) + (s.y - cy) * math.cos(a); X = (u / t * k / 2 + w / 2); Y = (-v / t * k / 2 + h / 2); ok = (X > 0) & (X < w - 1) & (Y > 0) & (Y < h - 1); q = im[np.clip(Y, 0, h - 1).astype(int), np.clip(X, 0, w - 1).astype(int)]; al = q[:, 3] * ok * force
        s.c[:] = s.c * (1 - al[:, None]) + (q[:, :3] ** 2.2 * np.array(teinte)) * al[:, None]; s.L = np.where(al > .5, 9., s.L).astype('f4')
def _bruit(x, y, e, graine=0, o=4):
    """Bruit de valeur, sans dépendance."""
    r = np.random.default_rng(graine); T = r.uniform(0, 1, (64, 64)); s = 0; k = 1.; t = 0
    for i in range(o):
        X, Y = x * e * 2 ** i + 7.3 * i, y * e * 2 ** i + 3.1 * i; a, b = np.floor(X).astype(int), np.floor(Y).astype(int); f, g = X - a, Y - b; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g); v = lambda p, q: T[p % 64, q % 64]
        s = s + k * ((v(a, b) * (1 - f) + v(a + 1, b) * f) * (1 - g) + (v(a, b + 1) * (1 - f) + v(a + 1, b + 1) * f) * g); t += k; k *= .5
    return s / t
def _objets():
    import json
    from PIL import Image
    im = np.asarray(Image.open(os.path.join(KALEIDO, 'kc-planche-artisan.webp')).convert('RGBA'), 'f4') / 255; return {o['nom']: im[o['y']:o['y'] + o['h'], o['x']:o['x'] + o['w']] for o in json.load(open(os.path.join(KALEIDO, 'planche.json')))}
def _verre(P, x, y, plomb, graine):
    """Du dessin au verre : plomb, grisaille au bord, coulées, bulles, éclat inégal. Rend la transmission linéaire."""
    k = np.clip((P.L - plomb) / .0016, 0, 1); bord = np.clip((P.L - plomb) / .014, 0, 1); n = _bruit(x, y, 9., graine); fil = _bruit(x * .35 + n * .2, y * 3., 11., graine + 1, 3); c = P.c * (.45 + .55 * bord)[:, None] * (.62 + .55 * n + .35 * fil)[:, None] * P.g[:, None]
    bu = _bruit(x, y, 70., graine + 2, 1); c = c * (1 + .5 * np.clip((bu - .88) * 20, 0, 1))[:, None]; return np.clip(c, 0, 1) * k[:, None] + .0015
def _ecrire(f, c, h, w):
    from PIL import Image
    c = np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055); Image.fromarray((c.reshape(h, w, 3) * 255 + .5).clip(0, 255).astype('u1')).save(f); print('écrit', f)
NP = 12                                             # pétales de la rosace ; remplage de pierre : mêmes nombres dans cathedrale.py
def peindre_rosace(f, n=3072):
    """La lentille du kaléidoscope : un secteur de 15°, replié vingt-quatre fois. Les dessins tombent dans les jours du remplage."""
    O = _objets(); g = np.random.default_rng(5); v = (np.arange(n) + .5) / n * 2 - 1; X, Y = np.meshgrid(v, -v); r, t = np.hypot(X, Y).ravel(), np.arctan2(Y, X).ravel(); w = TAU / NP; q = np.abs((t + w / 2) % w - w / 2); x, y = r * np.cos(q), r * np.sin(q); P = Peintre(x, y); W = w / 2
    # le fond : des éclats, leur couleur suit le rayon comme un arc-en-ciel qui aurait bu
    pts = []
    while len(pts) < 230:
        a = math.sqrt(g.uniform(.02, 1.02)); b = g.uniform(0, W); p = np.array([a * math.cos(b), a * math.sin(b)])
        if all(np.hypot(*(p - z)) > .020 + .020 * a for z in pts): pts.append(p)
        elif g.uniform() < .0006: break
    pts = np.array(pts); ry = np.hypot(*pts.T); b = np.arctan2(pts[:, 1], pts[:, 0]) / W
    anneaux = [(.20, ('ambre', 'orange', 'or_')), (.30, ('rose', 'rubis', 'mauve')), (.42, ('violet', 'rose', 'mauve', 'saphir')), (.56, ('violet', 'saphir', 'azur')), (.70, ('azur', 'turquoise', 'saphir', 'menthe')), (.84, ('turquoise', 'emeraude', 'azur', 'nuit')), (.94, ('violet', 'rose', 'nuit', 'rubis')), (2, ('ambre', 'or_', 'orange'))]
    col = np.array([C_[(lambda L: L[int(g.integers(len(L)))])(next(L for m, L in anneaux if a + g.normal(0, .02) < m))] * g.uniform(.5, 1.25) for a in ry]); P.eclats(pts, col, (0., W))
    # dans le pétale : goutte, perles, amande, grande rosette
    P.lentille(.255, 0, 0, .075, .026, C_['ambre']); P.rond(.255, 0, .012, C_['lait'])
    for a, e, c in ((.345, .030, 'azur'), (.345, .019, 'lait'), (.345, .010, 'rubis')): P.rond(a, 0, e, C_[c])
    P.lentille(.435, 0, 0, .052, .034, C_['emeraude']); P.lentille(.435, 0, 0, .030, .014, C_['or_'])
    for s_ in (.055,): P.lentille(.405, s_, .55, .050, .016, C_['rose']); P.lentille(.475, s_ + .018, -.35, .046, .016, C_['or_'])
    P.rond(.615, 0, .118, C_['saphir']); P.fleur(.615, 0, .112, 8, C_['rose'], .20); P.fleur(.615, 0, .082, 8, C_['mauve'], .24, PI / 8); P.fleur(.615, 0, .055, 8, C_['or_'], .25); P.rond(.615, 0, .026, C_['rubis']); P.rond(.615, 0, .012, C_['lait'])
    # entre deux pétales : l'oculus à six feuilles ; au cœur : la fleur
    cx, cy = .815 * math.cos(W), .815 * math.sin(W); P.rond(cx, cy, .108, C_['nuit']); P.fleur(cx, cy, .100, 6, C_['turquoise'], .26, W); P.fleur(cx, cy, .066, 6, C_['ambre'], .26, W + PI / 6); P.rond(cx, cy, .030, C_['rose']); P.rond(cx, cy, .013, C_['lait'])
    P.lentille(.80, 0, 0, .050, .018, C_['lait']); P.lentille(.845, 0, PI / 2, .050, .020, C_['rubis'])
    P.rond(0, 0, .152, C_['rubis']); P.fleur(0, 0, .148, 12, C_['or_'], .13); P.fleur(0, 0, .108, 12, C_['orange'], .18, W); P.fleur(0, 0, .076, 12, C_['rose'], .16); P.rond(0, 0, .044, C_['lait']); P.rond(0, 0, .024, C_['ambre'])
    # le bord : des perles de verre, ambre et rubis
    for k in range(-1, 3): a = (k + .5) * W / 2; P.rond(.957 * math.cos(a), .957 * math.sin(a), .030, C_['or_' if k % 2 else 'rubis']); P.rond(.957 * math.cos(a), .957 * math.sin(a), .013, C_['lait'])
    # quelques trésors du tube, pris dans le verre
    for nom, a, b, an, e, te in (('plume', .505, .052, -.9, .050, (1.1, 1.5, 1.8)), ('aile de libellule', .735, .075, .55, .042, (1.3, 1.6, 1.8)), ('pétale de rose', .30, .052, .4, .032, (1.5, .8, 1.3)), ('étoile de mer', .905, .165, .2, .034, (1.8, 1.3, .7)), ('rouage de laiton', .885, .045, 0, .030, (2., 1.6, .7)), ('millefiori', .70, .135, 0, .022, (1.5, 1.5, 1.7))): P.objet(O[nom], a, b, an, e, te)
    i = r < 1.02; c = np.zeros((len(r), 3), 'f4'); Z = _verre(P, X.ravel(), Y.ravel(), .0026, 3); c[i] = Z[i]; _ecrire(f, c, n, n)
def peindre_lancette(f, l=512, h=2304):
    """Verrière étroite (4,5 fois plus haute que large) : losanges clairs, bordure de perles, médaillons aux bêtes musiciennes… sans les bêtes : feuilles et oiseaux d'abord."""
    K = h / l; X, Y = np.meshgrid((np.arange(l) + .5) / l * 2 - 1, (h - np.arange(h) - .5) / l * 2); x, y = np.abs(X).ravel(), Y.ravel(); P = Peintre(x, y); g = np.random.default_rng(8); pal = [C_[k] for k in ('menthe', 'azur', 'lait', 'turquoise', 'mauve', 'saphir', 'or_')]
    u, v = (x + y * .62) * 2.6, (x - y * .62) * 2.6; fu, fv = np.abs(u % 1 - .5), np.abs(v % 1 - .5); cel = (np.floor(u).astype(int) * 7 + np.floor(v).astype(int) * 13) % 97; T = np.array([pal[int(g.choice(7, p=(.2, .2, .16, .2, .1, .08, .06)))] * g.uniform(.35, .85) for _ in range(97)]); P.c[:] = T[cel]; P.L = ((.5 - np.maximum(fu, fv)) / 2.6 * .8).astype('f4')
    for k in range(5):
        cy = K * 2 * (k + .5) / 5; c1, c2, c3 = (('rubis', 'or_', 'violet'), ('saphir', 'rose', 'or_'), ('emeraude', 'ambre', 'rubis'))[k % 3]; P.rond(0, cy, .60, C_[c1]); P.fleur(0, cy, .56, 8, C_[c2], .18, PI / 8); P.fleur(0, cy, .40, 8, C_[c3], .22); P.fleur(0, cy, .24, 6, C_['lait'], .25); P.rond(0, cy, .09, C_[c1])
        for s_ in (-1, 1): P.lentille(.0, cy + s_ * .78, PI / 2, .15, .07, C_['turquoise'])
    P.pose(.80 - x, C_['nuit']); m = (y * 5) % 1 - .5; P.pose(np.hypot(x - .90, m / 5) - .060, np.where((np.floor(y * 5) % 2 == 0)[:, None], C_['or_'], C_['rubis']).astype('f4')); _ecrire(f, _verre(P, X.ravel() * .5, Y.ravel() * .5, .012, 9), h, l)
def vitraux(d):
    os.makedirs(d, exist_ok=True); peindre_rosace(os.path.join(d, 'rosace.png')); peindre_lancette(os.path.join(d, 'lancette.png'))

# ==================================================================== 2. sculptures (numpy pur)
def _sculptures():
    """Les bêtes musiciennes (pierre) et l'oiseau-lyre (bois doré), face vers -Y, pieds en z = 0. {nom: (sommets, quads)}"""
    import trophees as TR, cochon_dinde_forme as C
    from cochon_dinde_forme import A, F, cone, ell, uni, ote, rotx, roty, rotz
    def cap(P, a, b, r, r2=None): return cone(P, a, b, r, r if r2 is None else r2)
    def tore(P, c, R, r, M=None): q = P - A(*c); q = q @ M if M is not None else q; return np.hypot(np.hypot(q[:, 0], q[:, 2]) - R, q[:, 1]) - r
    def cyl(P, c, r, h, M=None): q = P - A(*c); q = q @ M if M is not None else q; return np.maximum(np.hypot(q[:, 0], q[:, 1]) - r, np.abs(q[:, 2]) - h)
    def sym(P): Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); return Q
    def groupe(d, *autres, k=.03):
        for e in autres: d = uni(d, e, k)
        return d
    def assis(Q, l=.17, h=.28): return groupe(ell(Q, (0, .02, h), (l, l * .88, h)), ell(Q, (l * .78, -.04, .11), (.10, .15, .115)), cap(Q, (l * .62, -.10, .045), (l * .66, -.25, .04), .048, .042))
    def bras(Q, h, m, e=.20): return uni(cap(Q, (.14, -.03, h), (e, -.15, h - .09), .046, .038), cap(Q, (e, -.15, h - .09), m, .038, .034), .02)
    def yeux(d, Q, x, y, z, r=.02): return uni(ote(d, ell(Q, (x, y, z), (r * 1.3, r, r * .9)), .008), ell(Q, (x, y + r * .25, z), (r * .9, r * .8, r * .7)), .003)
    def lievre(P):
        Q = sym(P); d = groupe(assis(Q), ell(Q, (0, -.05, .62), (.110, .125, .120)), ell(Q, (.028, -.16, .575), (.045, .05, .04)), cap(Q, (0, 0, .48), (0, -.03, .56), .085), bras(Q, .46, (.08, -.25, .545)), ell(Q, (0, .18, .10), (.06, .06, .06)))
        for a, b in (((.045, -.01, .70), (.085, .045, .90)), ((.085, .045, .90), (.125, .0, 1.06))): d = uni(d, cap(Q, a, b, .036, .030), .02)
        d = ote(d, cap(Q, (.052, -.055, .76), (.09, .0, .92), .012, .016), .01); return uni(yeux(d, Q, .072, -.135, .645), cap(P, (-.16, -.255, .59), (.34, -.275, .535), .018), .006)
    def grenouille(P):
        Q = sym(P); d = groupe(ell(Q, (0, .0, .25), (.19, .17, .25)), ell(Q, (.19, -.02, .12), (.10, .17, .13)), cap(Q, (.17, -.10, .03), (.24, -.27, .025), .05, .035), ell(Q, (0, -.05, .53), (.175, .145, .105)), ell(Q, (.085, -.055, .625), (.055, .055, .055)))
        d = ote(d, ell(Q, (0, -.13, .505), (.17, .12, .010)), .012); d = ote(d, ell(Q, (.085, -.108, .630), (.028, .012, .006)), .006); M = roty(-.95)
        lu = groupe(ell(P, (.03, -.24, .28), (.115, .075, .155), M), k=.01); lu = np.maximum(lu, -(P[:, 1] + .285) * 1.); d = uni(d, lu, .006); d = uni(d, cap(P, (.03 - .11, -.265, .28 + .08), (-.36, -.27, .48), .020, .016), .01); d = uni(d, cap(P, (-.36, -.27, .48), (-.39, -.20, .50), .02, .016), .006); return groupe(d, cap(P, (-.16, -.04, .42), (-.27, -.17, .36), .042, .034), cap(P, (-.27, -.17, .36), (-.26, -.27, .42), .034, .03), cap(P, (.16, -.04, .42), (.23, -.17, .34), .042, .034), cap(P, (.23, -.17, .34), (.06, -.31, .29), .034, .028), k=.015)
    def ours(P):
        Q = sym(P); d = groupe(ell(Q, (0, .03, .34), (.215, .19, .32)), cap(Q, (.11, -.02, .05), (.12, -.13, .045), .075, .07), ell(Q, (0, -.02, .74), (.135, .13, .125)), ell(Q, (0, -.14, .70), (.065, .07, .055)), ell(Q, (0, -.205, .715), (.026, .018, .018)), ell(Q, (.105, .01, .845), (.045, .028, .045))); d = yeux(d, Q, .055, -.140, .765, .016)
        R_ = rotx(.10); cb = groupe(ell(P, (.10, -.30, .20), (.125, .045, .13), R_), ell(P, (.10, -.28, .39), (.095, .042, .10), R_), k=.05); cb = ote(cb, ell(P, (.10, -.335, .30), (.22, .02, .018)), .01); d = uni(d, cb, .008); d = uni(d, cap(P, (.10, -.28, .45), (.10, -.19, .86), .020, .016), .006); d = uni(d, tore(P, (.10, -.185, .885), .026, .011, rotz(PI / 2)), .006)
        return groupe(d, cap(P, (.17, -.02, .56), (.27, -.14, .60), .07, .055), cap(P, (.27, -.14, .60), (.13, -.23, .66), .055, .045), cap(P, (-.17, -.02, .56), (-.24, -.17, .42), .07, .055), cap(P, (-.24, -.17, .42), (-.04, -.35, .33), .055, .04), cap(P, (-.20, -.365, .28), (.28, -.365, .36), .010), k=.014)
    def chouette(P):
        Q = sym(P); d = groupe(ell(Q, (0, .02, .34), (.19, .17, .32)), ell(Q, (0, -.01, .62), (.165, .15, .135)), ell(Q, (.11, .0, .74), (.035, .03, .07), roty(-.35))); d = uni(d, ell(Q, (.18, .03, .34), (.055, .14, .25), roty(.12)), .02); d = ote(d, ell(Q, (.072, -.155, .635), (.060, .03, .060)), .012); d = uni(d, ell(Q, (.072, -.128, .635), (.045, .028, .045)), .006); d = ote(d, ell(Q, (.072, -.158, .628), (.045, .010, .005)), .004); d = uni(d, cap(Q, (0, -.14, .60), (0, -.185, .555), .022, .006), .01)
        d = ote(d, np.abs(np.sin(Q[:, 2] * 46 + 2.2 * np.cos(np.arctan2(Q[:, 0], -Q[:, 1]) * 9))) * .018 + np.where((Q[:, 2] > .10) & (Q[:, 2] < .50) & (Q[:, 1] < 0), np.abs(d) * 1., .09) - .006, .006)
        t = cyl(P, (0, -.30, .23), .165, .095, rotx(.22)); t = groupe(t, *[np.hypot(np.hypot(*((P - A(0, -.30, .23)) @ rotx(.22))[:, :2].T) - .168, ((P - A(0, -.30, .23)) @ rotx(.22))[:, 2] - z) - .014 for z in (-.085, .085)], k=.006); d = uni(d, t, .006); d = uni(d, cap(Q, (.08, -.16, .03), (.09, -.24, .02), .035, .03), .01)
        return groupe(d, cap(P, (.20, -.05, .42), (.17, -.22, .46), .04, .03), cap(P, (.17, -.22, .46), (.05, -.30, .42), .011), cap(P, (-.20, -.05, .42), (-.20, -.20, .52), .04, .03), cap(P, (-.20, -.20, .52), (-.10, -.32, .60), .011), ell(P, (.04, -.305, .415), (.022, .022, .02)), ell(P, (-.095, -.325, .608), (.022, .022, .02)), k=.008)
    def herisson(P):
        Q = sym(P); d = groupe(ell(Q, (0, .05, .29), (.20, .20, .27)), ell(Q, (0, -.03, .56), (.115, .12, .10)), cap(Q, (0, -.10, .545), (0, -.21, .535), .055, .020), ell(Q, (0, -.232, .54), (.02, .018, .017)), ell(Q, (.095, .0, .635), (.035, .022, .035)), cap(Q, (.09, -.07, .035), (.10, -.20, .03), .05, .042)); d = yeux(d, Q, .050, -.118, .588, .014); q = Q - A(0, .05, .33); r = np.linalg.norm(q, axis=1) + 1e-6; a, b = np.arctan2(q[:, 0], q[:, 1]), np.arcsin(np.clip(q[:, 2] / r, -1, 1)); pi_ = np.maximum(0, np.cos(a * 11) * np.cos(b * 13)) ** 2; dos = np.clip((Q[:, 1] + .02) / .05, 0, 1) * np.clip((Q[:, 2] - .08) / .05, 0, 1); d = d - .040 * pi_ * dos - .012 * dos
        M = rotz(-.5); c = tore(P, (.06, -.27, .30), .115, .020, M); c = uni(c, tore(P, (.06, -.25, .30), .085, .018, M), .006); c = uni(c, cap(P, (.16, -.28, .25), (.30, -.22, .16), .028, .085), .02); c = ote(c, ell(P, (.335, -.205, .135), (.075, .075, .045), rotz(-.3) @ roty(.9)), .008); c = uni(c, cap(P, (0, -.235, .515), (-.03, -.28, .41), .012, .016), .006); d = uni(d, c, .006); return groupe(d, cap(P, (.16, -.03, .42), (.20, -.17, .34), .045, .036), cap(P, (.20, -.17, .34), (.12, -.28, .36), .036, .03), cap(P, (-.16, -.03, .42), (-.19, -.16, .36), .045, .036), cap(P, (-.19, -.16, .36), (-.06, -.29, .33), .036, .03), k=.014)
    def lyre(P):
        """L'oiseau-lyre, 2,1 m : il se tient droit, la tête de profil, l'air d'avoir entendu une fausse note."""
        d = groupe(ell(P, (0, .05, .98), (.36, .36, .52), rotx(-.28)), ell(P, (0, -.10, .78), (.30, .28, .34)), cap(P, (0, -.02, 1.28), (.02, -.14, 1.70), .24, .15), k=.10); d = uni(d, ell(P, (.055, -.19, 1.83), (.185, .150, .150)), .06); d = uni(d, cap(P, (.19, -.22, 1.83), (.50, -.28, 1.775), .068, .018), .03); d = ote(d, cap(P, (.20, -.30, 1.800), (.52, -.33, 1.765), .012), .004)
        Q = sym(P); w = ell(Q, (.34, .10, .98), (.10, .32, .44), rotx(-.45)); q = (Q - A(.34, .10, .98)) @ rotx(-.45); w = w - .016 * np.abs(np.sin(q[:, 2] * 16 + 7 * q[:, 1] ** 2 + q[:, 1] * 5)) ** .6; d = uni(d, w, .03); a = np.arctan2(P[:, 0], -P[:, 1]); z = P[:, 2]; k = (z * 11) % 1; rg = np.floor(z * 11); ec = np.abs(((a * 4.2 + rg * .5) % 1) - .5) * 2; zone = np.clip((1.62 - z) / .2, 0, 1) * np.clip((z - .50) / .1, 0, 1) * np.clip((-P[:, 1] + .10) / .15, 0, 1) * (np.abs(P[:, 0]) < .34); d = d - zone * .022 * np.clip(1 - (ec ** 2.2 + (1 - k) ** 2 * .0) - k * .55, 0, 1)
        d = ote(d, ell(P, (.10, -.330, 1.865), (.056, .030, .040)), .008); d = uni(d, ell(P, (.10, -.318, 1.865), (.043, .028, .033)), .004); d = uni(d, cap(P, (.050, -.335, 1.905), (.160, -.345, 1.888), .018, .013), .008)
        d = uni(d, cap(Q, (.15, -.02, .50), (.17, -.08, .22), .085, .045), .05); d = uni(d, cap(Q, (.17, -.08, .22), (.17, -.13, .05), .040, .034), .01)
        for b in (-.11, 0., .11): d = uni(d, cap(Q, (.17, -.13, .05), (.17 + b, -.30, .03), .036, .022), .012)
        return d
    R = {}
    for nom, fct, lo, hi, pas in (('lievre', lievre, (-.34, -.40, -.02), (.42, .34, 1.14), .011), ('grenouille', grenouille, (-.56, -.40, -.02), (.40, .30, .76), .011), ('ours', ours, (-.42, -.46, -.03), (.42, .32, .98), .012), ('chouette', chouette, (-.36, -.52, -.03), (.36, .30, .88), .011), ('herisson', herisson, (-.36, -.46, -.06), (.52, .36, .76), .010), ('lyre', lyre, (-.62, -.62, -.02), (.66, .60, 2.16), .015)):
        P, Q = TR.sculpter(fct, lo, hi, pas); R[nom] = (np.asarray(P, 'f4'), np.asarray(Q, 'i4')); print('sculpté', nom, len(P))
    return R
_SC = {}
def sculpture(nom):
    if not _SC:
        f = os.path.join(MAT, 'sculptures.npz') if MAT else ''
        if f and os.path.exists(f): z = np.load(f); _SC.update({k[2:]: (z[k], z['q_' + k[2:]]) for k in z.files if k.startswith('p_')})
        else:
            _SC.update(_sculptures())
            if f: np.savez_compressed(f, **{('p_' if i == 0 else 'q_') + k: v[i] for k, v in _SC.items() for i in (0, 1)})
    return _SC[nom]
def pose_sculpture(f, mat, nom, p, az=0., ech=1., leger=False):
    """`leger` : pour la géométrie, les mêmes points, allégés plus tard."""
    P, Q = sculpture(nom); a = -math.radians(az); R = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]); f.ajoute(mat, P * ech @ R.T + np.asarray(p, float), Q, None, P * ech, teinte=.55)

# ==================================================================== 3. ce qui peuple la nef (forge : tout se bâtit aussi sans Blender)
A = lambda *p: np.array(p, float)
UP = A(0, 0, 1)
def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def courbe(P, n=40):
    """Catmull-Rom par les points P."""
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); m = len(P) - 1; t = np.linspace(0, m, n); i = np.minimum(t.astype(int), m - 1); u = (t - i)[:, None]; a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
    return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)
def nappe(f, mat, V, ferme=False, **k):
    """Grille (na, nb, 3) de points ; `ferme` : la seconde dimension se referme."""
    a, b = V.shape[:2]; i, j = np.meshgrid(np.arange(a - 1), np.arange(b if ferme else b - 1), indexing='ij'); j2 = (j + 1) % b; f.ajoute(mat, V.reshape(-1, 3), np.stack([i * b + j, (i + 1) * b + j, (i + 1) * b + j2, i * b + j2], -1).reshape(-1, 4), **k)
def rep(o, az=0.):
    """Repère d'objet : face vers -Y à az = 0 ; u droite, z haut, v vers l'arrière."""
    from forge import Repere
    a = -math.radians(az); return Repere(A(*o), A(math.cos(a), math.sin(a), 0), UP, A(-math.sin(a), math.cos(a), 0))
def sec_(l, h, c=.02):
    from forge import rect
    return rect(l, h, c)
q4 = lambda a, b, c, d: A((a, b), (c, b), (c, d), (a, d))
def plume(f, mat, P, l, haut, creux=.0, n=9):
    """Plume souple le long de P : limbe effilé, rachis."""
    P = np.asarray(P, float); k = len(P); t = np.linspace(0, 1, k); T = unit(np.gradient(P, axis=0)); S = unit(np.cross(T, np.broadcast_to(haut, T.shape))); N = np.cross(S, T); w = l * np.sin(np.clip(t * .97 + .03, 0, 1) ** .75 * PI) ** .7; b = np.linspace(-1, 1, 7); nappe(f, mat, P[:, None] + S[:, None] * (b[None, :, None] * w[:, None, None] / 2) + N[:, None] * ((np.abs(b) ** 1.6)[None, :, None] * creux * w[:, None, None])); 

def orgue(h):
    """L'orgue-oiseau-lyre : buffet de bois, oiseau doré debout au-dessus de la console, et sa queue relevée en lyre, dont les tuyaux sont les plumes."""
    from forge import Repere, coupe
    from hall import ogive
    f = h.f; z0 = 1.05; R = Repere(A(8.2, 16.7, z0), A(0, -1, 0), UP, A(1, 0, 0)); D = 1.30
    # buffet : trois corps, celui du milieu s'avance
    for a, b, d, hh in ((-2.35, -1.25, 1.05, 2.15), (-1.25, 1.25, 1.35, 2.35), (1.25, 3.25, 1.05, 2.15)):
        f.dalle('bois', R, q4(a, 0, b, hh), -d, .05, .02); n = max(2, int(round((b - a) / .48))); w = (b - a) / n
        for zz, l, e, m in ((.10, .14, .20, 'bois'), (.24, .09, .05, 'bois_clair'), (hh - .05, .22, .10, 'bois_clair'), (hh + .03, .32, .06, 'bois'), (hh - .20, .12, .06, 'or_')): f.poutre(m, R(a - .04, zz, -d - l / 2 + .03), R(b + .04, zz, -d - l / 2 + .03), l, e, ch=.014)
        if h.lod: continue
        for i in range(n + 1): u = a + w * i; f.poutre('bois_clair', R(u, .26, -d - .03), R(u, hh - .22, -d - .03), .09, .08, R.n, .016)
        for i in range(n):
            c = a + w * (i + .5)
            if abs(c) < .95: continue
            o = ogive(w - .15, hh - .80, 8, .9) + (c, .40); f.balaye('bois_clair', R(o[:, 0], o[:, 1], -d - .03), *sec_(.05, .06, .014), haut=R.n, ch=0); o = ogive(w * .40, .66, 7, .9) + (c, .50); f.balaye('or_', R(o[:, 0], o[:, 1], -d - .02), *sec_(.025, .03, .008), haut=R.n, ch=0); f.boule('or_', R(c, hh - .62, -d - .02), .05, 10)
    # les tuyaux : bouches alignées en vague, sommets qui dessinent la queue
    def tuyau(u, zb, zt, r, v, mat='etain', bouche=True):
        p = R(u, zb, v); L = zt - zb; f.tourne(mat, p, [(r * .28, 0), (r * .45, .03), (r, .36), (r, .38), (r * .985, .40), (r, .42), (r, L - .03), (r * 1.10, L - .02), (r * 1.10, L), (r * .9, L)], 18 if not h.lod else 24)
        if bouche and not h.lod: o = ogive(r * 1.25, r * 3.0, 6, 1.) + (u, zb + .42); f.dalle('or_', R, o, v - r * 1.04, v - r * .80, .004); f.dalle('noir', R, q4(u - r * .5, zb + .395, u + r * .5, zb + .43), v - r * 1.05, v - r * .8, .002)
    n = 27; h.tuyaux = []
    for i in range(n):
        u = -2.55 + 5.10 * i / (n - 1); a = abs(u) / 2.55; r = .070 + .018 * a; zb = 2.42 + .18 * math.cos(u * 2.2); zt = 5.35 + 3.05 * a ** 1.7; tuyau(u, zb, zt, r, -.72); h.tuyaux.append((u, zt))
    for i in range(20): u = -2.35 + 4.7 * i / 19; a = abs(u) / 2.35; tuyau(u, 2.4, 7.0 + 2.1 * math.cos(u * .9) - .6 * a, .095, -.34, 'etain_sombre', False)
    for u, zt, r in ((2.98, 7.4, .17),): tuyau(u, 2.25, zt, r, -.62)
    # la queue : deux grandes plumes en S, à bandes d'or et de brun, retournées en volute
    for d in (-1, 1):
        P = courbe([(d * .30, 2.45, -1.0), (d * 1.25, 2.95, -1.02), (d * 2.45, 4.0, -1.0), (d * 3.10, 5.5, -.96), (d * 3.02, 7.0, -.92), (d * 2.62, 8.3, -.88), (d * 2.55, 9.3, -.86), (d * 2.95, 10.05, -.88), (d * 3.45, 9.95, -.94), (d * 3.50, 9.45, -.98), (d * 3.18, 9.30, -1.0), (d * 3.10, 9.55, -1.0)], 120); W = R(P[:, 0], P[:, 1], P[:, 2]); t = np.linspace(0, 1, 120); e = np.interp(t, (0, .1, .45, .75, .9, 1), (.35, .7, 1.25, 1., .6, .25)); f.balaye('bois_dore', W, *sec_(.10, .11, .03), haut=-R.n, ch=0, ech=e); T = unit(np.gradient(W, axis=0)); S = np.cross(T, -R.n)
        for k in range(3, 116, 1 if not h.lod else 3):      # les barbes : lames couchées l'une sur l'autre
            for s_ in (-1, 1): l = e[k] * (.40 if s_ * d * -1 > 0 else .33); b = W[k] + S[k] * s_ * .03; q = np.linspace(0, 1, 5)[:, None]; B = b + S[k] * s_ * l * q + T[k] * (.16 * q ** 1.5) + R.n * (-.05 * np.sin(q * PI) + .03 * q); f.balaye('bois_clair' if (k // 9) % 2 else 'bois_dore', B, *sec_(.105 if not h.lod else .16, .016, .004), haut=-R.n, ch=0, ech=[1, 1.1, 1., .8, .3])
        # les filets : seize fils fins qui débordent au-dessus des tuyaux
        for i in range(8 if not h.lod else 0):
            a = .05 + .11 * i; zt = 9.9 - .22 * i; Q = courbe([(d * .12, 2.6, -1.05), (d * (.2 + a * .9), 4.6, -1.12), (d * (.28 + a * 1.7), 7.0, -1.05), (d * (.55 + a * 2.1), zt - .5, -1.0), (d * (.95 + a * 2.2), zt + .1, -1.12), (d * (1.3 + a * 2.1), zt - .25, -1.25)], 46); W2 = R(Q[:, 0], Q[:, 1], Q[:, 2]); f.tube('or_', W2, .017, 6, ech=np.linspace(1.3, .5, 46)); T2 = unit(np.gradient(W2, axis=0)); S2 = np.cross(T2, -R.n)
            for k in range(20, 46):
                for s_ in (-1, 1): q = np.linspace(0, 1, 3)[:, None]; f.tube('or_', W2[k] + S2[k] * s_ * .15 * q + T2[k] * .10 * q ** 1.6, .0045, 4)
    # l'oiseau et sa huppe
    f0 = R(0, 2.28, -1.10); pose_sculpture(f, 'bois_dore', 'lyre', f0 - A(0, 0, .12), 90, 1.18); H = rep(f0 - A(0, 0, .12), 90)
    for i in range(7): t = i / 6; q = np.linspace(0, 1, 8); b = A(-.02 - .07 * t, 1.96 - .05 * t, -.16 + .10 * t) * 1.18; P = b + np.c_[-(.10 + .30 * t) * q ** 1.2, (.46 - .24 * t) * q - .10 * q ** 3, .10 * q * t]; plume(f, 'or_', H(P[:, 0], P[:, 1], P[:, 2]), .10, H.n)
    f.boule('noir', H(.118, 2.198, -.409), .012, 8)
    # la console : trois claviers, des boutons de faïence, un pupitre, la lampe
    c = -D - .10
    for d in (-1, 1): f.dalle('bois', Repere(R(d * .92, 0, c - .28), R.n, UP, R.ex * d), q4(-.42, 0, .55, 1.32), -.05, .05, .02); f.poutre('bois_clair', R(d * .92, 1.34, c - .72), R(d * .92, 1.34, c + .2), .13, .06, ch=.015)
    f.dalle('bois', R, q4(-.9, 1.25, .9, 1.95), c - .02, c + .1, .02)
    for m in range(3):
        y = .78 + .135 * m; v = c - .62 + .17 * m; f.poutre('bois', R(-.88, y - .05, v + .05), R(.88, y - .05, v + .05), .24, .07, ch=.01)
        if h.lod: continue
        for k in range(36):
            u = -.78 + 1.56 * (k + .5) / 36; f.poutre('ivoire', R(u, y, v - .08), R(u, y - (.008 if (k * 7 + m * 5) % 31 == 3 else 0), v + .09), .040, .022, ch=.003)
            if k % 7 not in (2, 6): f.poutre('noir', R(u + .0217, y + .016, v - .01), R(u + .0217, y + .016, v + .09), .020, .018, ch=.003)
        for d in (-1, 1): [f.tourne('ivoire', R(d * (.96 + .0), .86 + .16 * j, c - .62 + .16 * m), A((.001, 0), (.026, .004), (.030, .016), (.012, .024), (.010, .05)), 14, R.ex * -d if False else R.n) for j in range(0)]
    for d in (-1, 1):
        for i in range(4 if not h.lod else 0):
            for j in range(3): f.tourne('ivoire', R(d * (.48 + .11 * i), 1.36 + .13 * j, c - .075), A((.001, 0), (.024, .004), (.028, .014), (.012, .022), (.010, .07)), 14, R.n)
    f.dalle('papier', R.penche(0, 1.52, .03), q4(-.30, -.02, .28, .36), c - .06, c - .05, .002); f.poutre('bois_clair', R(-.42, 1.47, c - .09), R(.42, 1.47, c - .09), .08, .03, ch=.008)
    for k in range(25 if not h.lod else 0): u = -.75 + 1.5 * k / 24; f.poutre('bois_clair' if k % 7 in (1, 3, 5) else 'bois', R(u, .10, c - .95), R(u, .06, c - .15), .035, .035, ch=.006)
    f.poutre('bois', R(-.62, .62, c - 1.18), R(.62, .62, c - 1.18), .36, .06, ch=.02); f.poutre('velours', R(-.60, .68, c - 1.18), R(.60, .68, c - 1.18), .34, .09, ch=.03); [f.poutre('bois', R(d * .52, .0, c - 1.18), R(d * .52, .60, c - 1.18), .30, .07, R.ex, .02) for d in (-1, 1)]
    for d in (-1, 1): h.cierge(R(d * .78, 1.38, c - .35), .022, .15, 1.2)
    # le tuyau-porte : assez gros pour qu'on y entre, entrebâillé, la lampe de la bibliothèque au fond
    u, v, r, H_ = -2.92, -.62, .44, 7.9; a0 = np.radians(np.linspace(-62, 62, 13)); P = lambda a, z, rr=r: R(u + rr * np.sin(a), z, v - rr * np.cos(a)); t = np.radians(np.linspace(62, 298, 25)); g = np.linspace(0, TAU, 37)
    nappe(f, 'etain', np.stack([P(t, 0 * t + z) for z in (.06, 2.2)], 0)); nappe(f, 'etain', np.stack([P(g, 0 * g + z, rr) for z, rr in ((2.2, r), (2.24, r * 1.03), (2.28, r), (2.9, r), (H_, r), (H_ + .02, r * 1.07), (H_ + .06, r * 1.07), (H_ + .06, r * .9))], 0)); nappe(f, 'fond_dore', np.stack([P(t, 0 * t + z, r * .97) for z in (.06, 2.2)], 0)[::-1])
    ou = math.radians(-58); ch = P(np.array([a0[0]]), np.array([0.]))[0] * (1, 1, 0) + A(0, 0, z0); M = np.array([[math.cos(ou), -math.sin(ou), 0], [math.sin(ou), math.cos(ou), 0], [0, 0, 1]])
    for rr, m in ((r * 1.005, 'etain'), (r * .96, 'bois')): V = np.stack([P(a0, 0 * a0 + z, rr) for z in (.07, .5, 1., 1.5, 2.17)], 0); nappe(f, m, (V - ch) @ M.T + ch)
    o = ogive(.50, .95, 8, 1.) + (u, 2.95); f.dalle('or_', R, o, v - r - .02, v - r * .75, .01); f.dalle('noir', R, q4(u - .2, 2.88, u + .2, 2.97), v - r - .03, v - r * .6, .004); f.boule('laiton', (P(np.array([a0[-2]]), np.array([1.05]), r * 1.05)[0] - ch) @ M.T + ch, .035, 10)
    for zz in (.35, .9, 1.45, 1.95): [f.poutre(m, R(u + x, zz, v + .24), R(u + x, zz + .24 + .05 * math.sin(x * 40 + zz * 7), v + .24), .045, .12, R.n, .006) for x, m in zip(np.linspace(-.24, .24, 10), ['rideau', 'bois', 'velours_bleu', 'or_', 'bois_clair'] * 2)]; f.poutre('bois', R(u - .34, zz - .02, v + .24), R(u + .34, zz - .02, v + .24), .2, .03)
    h.feux.append(dict(type='secret', p=R(u, 1.7, v - .1)))

def onde(h):
    """Résonance : un pavillon de cuivre en liseron, et le son qui en sort, arrêté : huit anneaux, tantôt d'or, tantôt de verre lumineux."""
    f = h.f; L = h.lod; o = A(6.75, 9.35, 0); az = 70; R = rep(o, az)      # le coffre de résonance
    f.dalle('bois', R, q4(-.62, .12, .62, .92), -.55, .55, .03)
    for zz, l in ((.08, 1.34), (.95, 1.36)): f.dalle('bois_clair', R, q4(-l / 2, zz - .05, l / 2, zz + .04), -.60, .60, .02)
    for k in (-1, 1): [f.boule('laiton', R(k * .52, .05, e * .45), .07, 12) for e in (-1, 1)]
    t = np.arange(40) * TAU / 40
    for r, m in ((.27, 'or_'), (.20, 'bois_clair')): f.tube(m, R(r * np.cos(t), .52 + r * np.sin(t), -.56), .022, 8, R.n, ferme=True)
    for k in range(8): a = k * TAU / 8; q = np.linspace(0, 1, 9); f.tube('or_', R(.19 * q * np.cos(a + q * 1.3), .52 + .19 * q * np.sin(a + q * 1.3), -.565), .009, 6, R.n)
    M = A(4.55, 8.6, 2.55); P = courbe([(6.75, 9.35, .95), (6.78, 9.40, 1.55), (7.15, 9.10, 2.25), (7.25, 8.55, 2.95), (6.75, 8.25, 3.28), (6.25, 8.55, 3.05), (6.35, 9.0, 2.55), (6.62, 8.95, 2.22), (6.3, 8.72, 2.20), (5.75, 8.63, 2.40), (5.2, 8.60, 2.50), M], 120); t = np.linspace(0, 1, 120); r = .045 + .07 * t ** 1.2 + .10 * np.clip((t - .55) / .45, 0, 1) ** 2 + 1.05 * np.clip((t - .80) / .20, 0, 1) ** 3.2
    T = unit(np.gradient(P, axis=0)); S = np.zeros_like(T); S[0] = unit(np.cross(T[0], (.3, 1, 0)))
    for i in range(1, 120): S[i] = unit(S[i - 1] - T[i] * (S[i - 1] @ T[i]))
    U = np.cross(T, S); na = 90 if not L else 24; a = np.arange(na) * TAU / na; lob = np.clip((t - .84) / .16, 0, 1) ** 1.5
    for k, m in ((1., 'cuivre'), (.0, 'or_')):
        rr = (r[:, None] - (0 if k else .014)) * (1 + .085 * lob[:, None] * np.cos(a * 9)[None]); ev = .14 * lob[:, None] * (np.cos(a * 9)[None] * -.5 + .0); V = P[:, None] + S[:, None] * (rr * np.cos(a))[..., None] + U[:, None] * (rr * np.sin(a))[..., None] + T[:, None] * ev[..., None]; V = V if k else V[92:]; nappe(f, m, V, True)
    c = .5 * 0; b = V[-1]; f.tube('or_', b, .022, 7, ferme=True)
    for i in (8, 30, 62, 78): q = P[i] + S[i] * (r[i] * 1.25 * np.cos(a))[:, None] + U[i] * (r[i] * 1.25 * np.sin(a))[:, None]; f.tube('or_', q, .016, 6, ferme=True)
    f.poutre('laiton', A(5.75, 8.63, .0), A(5.75, 8.63, 2.26), .05, .05, (0, 1, 0), .01); f.tourne('laiton', A(5.75, 8.63, 0), A((.26, 0), (.26, .03), (.10, .07), (.05, .2), (.03, .24)), 20)
    h.onde = []; d = unit(A(-1, -.02, .0)); f = h.vif('resonance')
    for i in range(8):
        s = .62 + .93 * i; c = M + d * s; R0 = 1.22 + .085 * i; n = 120 if not L else 48; a = np.arange(n) * TAU / n; rr = R0 * (1 + .030 * np.sin(9 * a + i * .9)); x = .075 * np.sin(9 * a + i * .9 + 1.2); y_, z_ = np.cross(UP, d), np.cross(d, np.cross(UP, d)); Q = c + rr[:, None] * (np.cos(a)[:, None] * unit(y_) + np.sin(a)[:, None] * unit(z_)) + x[:, None] * d; f.tube('onde' if i % 2 else 'or_', Q, (.030 if i % 2 else .022) * (1 - .06 * i), 9, haut=d, ferme=True); h.onde.append((c, R0))
        if i % 2 == 0 and not L: Q2 = c + (rr * .93)[:, None] * (np.cos(a)[:, None] * unit(y_) + np.sin(a)[:, None] * unit(z_)) + x[:, None] * d * .8; f.tube('onde', Q2, .010, 6, haut=d, ferme=True)
    h.feux.append(dict(type='onde', p=M + d * .25, n=d))

PROJ, PRISME = A(-6.72, 8.55, 2.12), A(-2.05, 14.28, 2.62)      # Lumière : la lentille, le prisme
EVENTAIL = [(a, c) for a, c in zip(np.linspace(54, 79, 7), ('#ff2a1a', '#ff7a10', '#ffd21e', '#28d84a', '#14c8d8', '#2a50ff', '#9a2cff'))]      # azimut de chaque couleur
def projecteur(h):
    """Lumière : un projecteur de théâtre ancien sur trépied, sa roue de verres, et le prisme sur la scène."""
    from forge import Repere
    f = h.f; d = unit(PRISME - PROJ); x = unit(np.cross(d, UP)); y = np.cross(x, d); B = Repere(PROJ, x, y, d); g = A(PROJ[0], PROJ[1], 0) - d * (1, 1, 0) * .30; t = np.arange(30) * TAU / 30
    for a in (.3, 2.4, 4.5): p = g + A(.62 * math.cos(a), .62 * math.sin(a), 0); f.poutre('bois_clair', p, g + A(.07 * math.cos(a), .07 * math.sin(a), 1.25), .07, .06, (math.sin(a), -math.cos(a), 0), .012); f.boule('laiton', p + A(0, 0, .03), .045, 10)
    f.tourne('laiton', g, A((.001, .55), (.05, .56), (.05, 1.15), (.12, 1.20), (.13, 1.30), (.05, 1.34), (.04, 1.62), (.001, 1.62)), 20)
    q = np.linspace(-.25, PI + .25, 15); f.balaye('laiton', B(.42 * np.cos(q), -.42 * np.sin(q) * 1.05 - .0, -.34), *sec_(.06, .03, .01), haut=d, ch=0)
    prof = A((.001, -.95), (.16, -.95), (.20, -.90), (.30, -.86), (.345, -.80), (.345, -.20), (.36, -.18), (.36, -.14), (.31, -.13), (.31, .02), (.335, .03), (.335, .09), (.30, .10), (.29, .06)); f.tourne('cuivre', PROJ, prof, 40, d)
    for v in (-.78, -.5, -.22): f.tourne('laiton', PROJ, A((.35, v - .02), (.365, v - .01), (.365, v + .01), (.35, v + .02)), 40, d)
    for k in range(10 if not h.lod else 0): f.poutre('noir', B(.26 * math.cos(k * .63) * 1.34, .26 * math.sin(k * .63) * 1.34, -.70), B(.26 * math.cos(k * .63) * 1.34, .26 * math.sin(k * .63) * 1.34, -.56), .05, .012, A(math.cos(k), .3, 1))
    f.tourne('cuivre', B(0, .33, -.55), A((.08, 0), (.08, .16), (.13, .18), (.13, .22), (.06, .30), (.10, .32), (.10, .35), (.001, .40)), 20, UP)        # cheminée : il chauffe
    r = np.linspace(.29, .0, 9); z = .05 + .07 * (1 - (r / .29) ** 2); f.tourne('lentille', PROJ, np.c_[np.maximum(r, .001), z], 40, d)
    for k in (.24, .18, .11): f.tourne('lentille', PROJ, A((k, .05 + .07 * (1 - (k / .29) ** 2) - .002), (k - .012, .05 + .07 * (1 - (k / .29) ** 2) + .012), (k - .02, .05 + .07 * (1 - (k / .29) ** 2))), 40, d)
    f = h.vif('lumiere'); W = B(.40, .28, .16); R = Repere(W, x, y, d); f.tube('laiton', R(.30 * np.cos(t), .30 * np.sin(t), 0), .014, 8, d, ferme=True)      # la roue des couleurs, à côté du rayon
    for k in range(6): a = k * TAU / 6 + .2; c = R(.19 * math.cos(a), .19 * math.sin(a), 0); S = Repere(c, x, y, d); f.tube('laiton', S(.082 * np.cos(t), .082 * np.sin(t), 0), .008, 6, d, ferme=True); f.dalle('gel%d' % k, S, np.c_[.080 * np.cos(t[::2]), .080 * np.sin(t[::2])], -.003, .003, .001); f.poutre('laiton', W, R(.11 * math.cos(a), .11 * math.sin(a), 0), .014, .010, d, .002)
    f.poutre('laiton', W - d * .12, W + d * .04, .04, .04); f.poutre('laiton', W - d * .1, B(.28, .18, .04), .03, .02)
    # le prisme, dans sa griffe de laiton, sur un guéridon
    p = PRISME; n = 3; a = np.arange(3) * TAU / 3 + .42; T = np.c_[.21 * np.cos(a), .21 * np.sin(a)]; h.vif('lumiere').dalle('prisme', Repere(p - UP * .30, A(1, 0, 0), A(0, 1, 0), UP), T, 0, .60, .006); f = h.f; b = A(p[0], p[1], 1.05)
    f.tourne('laiton', b, A((.30, 0), (.30, .03), (.12, .07), (.05, .14), (.035, .5), (.06, .56), (.035, .62), (.035, .95), (.10, 1.02), (.24, 1.10), (.25, 1.13), (.001, 1.13)), 28)
    for i in range(3): e = p + A(.20 * math.cos(a[i]), .20 * math.sin(a[i]), 0); f.tube('laiton', courbe([e - UP * .42 - A(.05 * math.cos(a[i]), .05 * math.sin(a[i]), 0), e - UP * .30 + A(.05 * math.cos(a[i]), .05 * math.sin(a[i]), 0), e - UP * .16 + A(.015 * math.cos(a[i]), .015 * math.sin(a[i]), 0)], 9), .012, 6, haut=(0, .1, 1) if False else (1, .2, 0))
    f.tourne('laiton', p + UP * .30, A((.10, 0), (.11, .02), (.03, .05), (.045, .10), (.001, .16)), 16)
    h.feux.append(dict(type='projecteur'))

NAVIRE = A(1.35, 3.1, 8.75)
def vaisseau(h):
    """Sillage : un violon gréé en trois-mâts, et derrière lui la portée de cinq fils d'or qui ondule jusqu'à la rosace ; des oiseaux pour notes."""
    from forge import Repere
    f = h.f; L = h.lod; K = 1.75; az = math.radians(200); d = A(math.sin(az), math.cos(az), 0); d = unit(d + A(0, 0, .07)); x = unit(np.cross(d, UP)); y = np.cross(x, d); R = Repere(NAVIRE, d * K, y * K, x * K)      # u vers la proue, z haut, v tribord
    tb = [0, .02, .08, .18, .30, .40, .48, .56, .66, .78, .90, .97, 1.]; wb = [.0, .16, .30, .375, .345, .262, .235, .262, .318, .325, .255, .13, .0]; t = np.linspace(0, 1, 50); w = np.interp(t, tb, wb); w = np.convolve(np.pad(w, 2, 'edge'), [.1, .2, .4, .2, .1], 'valid'); w[0] = w[-1] = .004; s = np.linspace(-1, 1, 25); Lg = 1.55; X = (t - .5) * Lg
    bas = -.40 * np.sin(np.clip(t * .9 + .07, 0, 1) * PI) ** .6; V = R(np.repeat(X[:, None], 25, 1), bas[:, None] * np.sqrt(np.clip(1 - np.abs(s) ** 2.4, 0, 1))[None] - .03, w[:, None] * s[None]); nappe(f, 'vernis', V); V = R(np.repeat(X[:, None], 25, 1), .055 * np.sin(np.clip(t, 0, 1) * PI)[:, None] * (1 - s ** 2)[None], w[:, None] * s[None]); nappe(f, 'vernis_clair', V[::-1])
    for sg in (-1, 1):
        e = w * sg * 1.01; f.balaye('bois', R(X, 0 * X - .012, e), *sec_(.030 * K, .045 * K, .01), haut=y, ch=0); q = courbe([(-.16, .175), (-.13, .135), (-.06, .150), (.02, .155), (.10, .165), (.17, .195), (.15, .225), (.12, .205)], 30); f.tube('noir', R(q[:, 0], .046 - .0 * q[:, 1], sg * (q[:, 1] - .02)), .012 * K, 6, haut=y, ech=np.r_[np.linspace(1.3, .6, 6), np.full(18, .8), np.linspace(.6, 1.3, 6)])
    f.poutre('vernis', R(.60, .03, 0), R(1.42, .20, 0), .085 * K, .09 * K, y, .03); f.poutre('noir', R(.28, .095, 0), R(1.40, .262, 0), .075 * K, .018 * K, y, .008)      # le manche, la touche ; au bout, la volute
    q = np.linspace(0, 1, 40); a = 3.4 * PI * q; r = .15 * (1 - .82 * q); C = A(1.60, .235); f.balaye('vernis', R(C[0] - r * np.cos(a + .6) * .9, C[1] + r * np.sin(a + .6) * .9, 0 * q), *sec_(.10 * K, .04 * K, .012), haut=x, ch=0, ech=1.1 - .5 * q); f.poutre('vernis', R(1.40, .205, 0), R(1.50, .19, 0), .08 * K, .08 * K, y, .02)
    for i in range(4): u = 1.38 + .035 * i; f.tourne('bois', R(u, .215, 0), A((.001, -.17), (.030, -.15), (.034, -.11), (.012, -.09), (.012, .09), (.034, .11), (.030, .15), (.001, .17)) * (K if False else 1.2), 10, x)
    f.poutre('bois', R(-.06, .05, -.09), R(-.06, .05, .09), .022 * K, .03 * K, y, .006); f.poutre('bois', R(-.06, .12, -.07), R(-.06, .12, .07), .016 * K, .05 * K, y, .006); f.poutre('noir', R(-.72, .05, 0), R(-.42, .09, 0), .10 * K, .02 * K, y, .008)
    for i in range(4): v = (i - 1.5) * .027; f.tube('laiton', R([-.42, -.06, 1.38], [.10, .155, .285], [v * .8, v, v * .6]), .0035 * K, 5, haut=y)
    # la mâture
    for u, H_, n in ((.36, 1.30, 3), (-.20, 1.55, 3), (-.58, 1.02, 2)):
        f.tourne('bois_clair', R(u, .04, 0), np.array([(.030, 0), (.026, H_ * .6), (.014, H_), (.022, H_ + .01), (.001, H_ + .04)]) * K, 12, y)
        for j in range(n):
            z0 = .26 + (H_ - .32) * j / n; z1 = z0 + (H_ - .32) / n * .88; l = (.50 - .11 * j) * (1 if u != -.58 else .72); f.tourne('bois_clair', R(u + .02, z1, -l), A((.001, 0), (.012, .01), (.018, l), (.012, 2 * l - .01), (.001, 2 * l)) * K, 8, x); g = np.linspace(0, 1, 13); a, b = np.meshgrid(g, g, indexing='ij'); ll = l * (1.10 - .14 * b); nappe(f, 'voile', R(u + .03 + .17 * np.sin(b * PI) ** .8 * np.sin(a * PI) ** .6, z0 + (z1 - z0) * b + .03 * np.sin(a * PI) * (1 - b), (a * 2 - 1) * ll))
        for sg in (-1, 1):
            for e in (-.10, .02, .14): f.tube('corde', R([u, u + e - .04], [H_ * .93, .03], [0, sg * max(.10, float(np.interp((u + e) / Lg + .5, t, w))) * .97]), .0045 * K, 5, haut=x)
    f.tube('corde', R([.36, 1.52], [1.28, .32], [0, 0]), .004 * K, 5, haut=x); f.tube('corde', R([-.20, .36], [1.5, 1.0], [0, 0]), .004 * K, 5, haut=x)
    p = R(-.80, .22, 0); f.tourne('laiton', p, A((.03, -.10), (.055, -.08), (.055, .08), (.02, .14), (.001, .17)) * 1.1, 8, y); h.flamme(p + A(0, 0, .01), .05, w=.8); f.poutre('laiton', R(-.76, -.05, 0), R(-.80, .17, 0), .02 * K, .02 * K, x, .004)
    for u, v in ((.45, -.22), (.45, .22), (-.5, -.24), (-.5, .24)):       # suspendu à la voûte
        p = R(u, .0, v); q = NAVIRE + (p - NAVIRE) * (.35, .35, 0) + A(0, 0, 4.2); f.tube('corde', np.array([p, q]), .012, 6, haut=(1, 0, 0))
    q = NAVIRE + A(0, 0, 4.2); f.boule('laiton', q, .07, 12); f.tube('corde', np.array([q, q + A(0, 0, 4.6)]), .016, 6, haut=(1, 0, 0))
    # le sillage
    f = h.vif('sillage'); s = np.linspace(0, 1, 150); P0 = R(-.84, -.05, 0); Y = P0[1] + (20.8 - P0[1]) * s; am = np.minimum(1, s * 4); X = P0[0] + (-1.35 - P0[0]) * s ** .8 + 1.25 * np.sin(s * 9.4 + .2) * am * (1 - .35 * s); Z = P0[2] + 5.6 * s ** 1.15 + .55 * np.sin(s * 13. + 1.) * am; h.sillage = np.c_[X, Y, Z]; T = unit(np.gradient(h.sillage, axis=0)); S = unit(np.cross(T, UP)); inc = .9 * np.sin(s * 7.); N = np.cross(S, T) * np.cos(inc)[:, None] + S * np.sin(inc)[:, None]
    for i in range(5): e = (i - 2) * (.045 + .20 * np.minimum(1, s * 3.2)) * (1 + .12 * np.sin(s * 21 + i)); f.tube('fil_or', h.sillage + N * e[:, None], .012, 6, haut=UP, ech=np.clip(1.25 - .8 * s, .3, 1.2))
    rg = np.random.default_rng(6)
    for j in range(13):      # les notes : de petits oiseaux de papier doré, posés ou qui s'envolent
        k = 22 + j * 9 + int(rg.integers(0, 4)); i = int(rg.integers(0, 5)); e = (i - 2) * .245; c = h.sillage[k] + N[k] * (e + .05); u = unit(-T[k] + A(0, 0, rg.uniform(-.1, .4))); l = unit(np.cross(u, N[k])); o = np.cross(l, u); k_ = .17 * rg.uniform(.85, 1.25); lev = rg.uniform(.15, .9); G = lambda a, b, cc: c + (u * a + l * b + o * cc) * k_
        V = np.array([G(1.0, 0, .12), G(.55, 0, .30), G(-.2, 0, .22), G(-1.1, .18, .18), G(-1.1, -.18, .18), G(.1, 0, -.16), G(.25, 1.25, .25 + lev), G(-.35, .95, .2 + lev * .7), G(.25, -1.25, .25 + lev), G(-.35, -.95, .2 + lev * .7), G(.35, 0, .18)]); f.ajoute('papier_or', V, None, np.array([(0, 1, 5), (1, 2, 5), (2, 3, 5), (2, 5, 4), (2, 3, 4), (10, 6, 7), (10, 7, 2), (10, 9, 8), (10, 2, 9)]), lisse=False)

def orchestre(h):
    """La lutherie : l'orchestre impossible, accordé, sans ses musiciens."""
    from forge import Repere
    from hall import ogive
    f = h.f; z = 1.05; L = h.lod; C = A(.55, 17.1, z)
    def H(x, y, az): return rep((x, y, z), az)
    # 1. la harpe-arche : un arc de bois noueux planté comme un arbre, douze cordes d'or, des feuilles
    R = H(-5.0, 20.2, -32); q = courbe([(-1.15, 0, 0), (-1.25, .9, .02), (-1.05, 2.0, .0), (-.35, 2.95, -.02), (.55, 3.02, .0), (1.20, 2.25, .02), (1.35, 1.1, 0), (1.25, 0, 0)], 70); f.tube('bois_clair', R(q[:, 0], q[:, 1], q[:, 2]), .10, 12, R.n, ech=1.45 - .65 * np.sin(np.linspace(0, 1, 70) * PI) + .08 * np.sin(np.linspace(0, 40, 70)))
    f.tourne('bois', R(.05, 0, 0), A((1.55, 0), (1.55, .05), (1.35, .14), (.3, .18), (.001, .18)), 40); q0 = courbe([(-1.2, .25, 0), (-.5, .42, 0), (.4, .40, 0), (1.28, .22, 0)], 30); f.tube('bois', R(q0[:, 0], q0[:, 1], q0[:, 2]), .09, 10, R.n)
    for i in range(14 if not L else 5): u = -.98 + 2.05 * i / (13 if not L else 4); zt = float(np.interp(u, q[10:60, 0], q[10:60, 1])); zb = float(np.interp(u, q0[:, 0], q0[:, 1])); h.vif('lutherie').tube('corde_or', R([u, u], [zb, zt], [0, 0]), .006, 5, R.ex); f.boule('or_', R(u, zb + .06, -.02), .018, 8)
    for i in range(26 if not L else 0): k = 20 + i * 1.4; p = q[int(k)]; a = i * 2.4; b = R(p[0], p[1], p[2]); dr = unit(R.ex * math.cos(a) + UP * (.5 + .5 * math.sin(a)) + R.n * math.sin(a * 1.7)); t = np.linspace(0, 1, 6)[:, None]; plume(f, 'or_', b + dr * .24 * t + UP * -.05 * t ** 2, .075, R.n)
    # 2. les verres chantants : une table tournante de coupes, chacune son eau
    R = H(-2.35, 21.6, -12); f.dalle('bois_clair', Repere(R(0, .82, 0), R.ex, R.n, UP), np.c_[1.05 * np.cos(np.arange(40) * TAU / 40), .62 * np.sin(np.arange(40) * TAU / 40)], 0, -.07, .02); f.tourne('bois', R(0, 0, 0), A((.42, 0), (.42, .05), (.15, .12), (.07, .25), (.10, .45), (.07, .6), (.22, .76), (.001, .76)), 24)
    for i in range(9): a = PI * (1.12 + .76 * i / 8) if i < 9 else 0; b = R(.86 * math.cos(a) * 1.0, .82, .46 * math.sin(a) + .10); verre(h, b, .060 + .014 * math.sin(i * 1.3), .26 + .03 * i * (i % 2), .25 + .07 * i, i)
    verre(h, R(.10, .82, .28), .12, .52, .5, 3); verre(h, R(-.38, .82, .33), .10, .42, .7, 6)
    # 3. deux cors en colimaçon, qui se regardent
    for (x, y, az, sg, k) in ((-6.55, 17.1, -70, 1, 1.), (-3.35, 18.9, -40, -1, .85)):
        R = H(x, y, az); q = np.linspace(0, 1, 120); a = 5.2 * PI * q; r = (.50 - .36 * (1 - q)) * k; cz = 1.15 * k; P = np.c_[sg * r * np.cos(a), cz + r * np.sin(a), .10 * (1 - q) - .03]; e = courbe([P[-1], P[-1] + (sg * .02, .25 * k, 0), P[-1] + (sg * .18, .62 * k, -.08), P[-1] + (sg * .46, .86 * k, -.28)], 40); P = np.vstack([P, e[1:]]); t = np.linspace(0, 1, len(P)); rr = (.016 + .05 * t + .22 * np.clip((t - .84) / .16, 0, 1) ** 2.4) * k; T = unit(np.gradient(P, axis=0)); N = A(0, 0, 1); S = unit(np.cross(T, N)); U = np.cross(S, T); al = np.arange(20) * TAU / 20; V = P[:, None] + S[:, None] * (rr[:, None] * np.cos(al))[..., None] + U[:, None] * (rr[:, None] * np.sin(al))[..., None]; nappe(f, 'cor', R(V[..., 0], V[..., 1], V[..., 2]), True); b = V[-1]; f.tube('or_', R(b[:, 0], b[:, 1], b[:, 2]), .012, 6, ferme=True)
        f.poutre('laiton', R(0, .03, .06), R(0, cz - .5 * k, .03), .035, .035, R.ex, .006); [f.poutre('laiton', R(0, .22, .06), R(.34 * math.cos(b_), .0, .06 + .34 * math.sin(b_)), .025, .025, UP if False else R.ex, .005) for b_ in (.5, 2.6, 4.7)]
    # 4. les timbales, et une qui sert de lit à un coussin
    for (x, y, r, m) in ((.35, 22.5, .46, 'cuivre'), (1.45, 22.2, .38, 'cuivre')):
        p = A(x, y, z); f.tourne(m, p, A((.001, .22), (r * .45, .26), (r * .82, .42), (r, .68), (r * 1.01, .80), (r * 1.06, .80), (r * 1.06, .84), (r * .98, .85)), 36); f.tourne('peau', p, A((r * .99, .852), (.001, .858)), 36); [f.poutre('laiton', p + A(r * 1.07 * math.cos(a), r * 1.07 * math.sin(a), .5), p + A(r * 1.07 * math.cos(a), r * 1.07 * math.sin(a), .88), .02, .02, (math.cos(a), math.sin(a), 0), .004) for a in np.arange(6) * TAU / 6]; [f.poutre('laiton', p + A(r * .5 * math.cos(a), r * .5 * math.sin(a), .34), p + A(r * 1.05 * math.cos(a), r * 1.05 * math.sin(a), 0), .03, .03, (math.sin(a), -math.cos(a), 0), .006) for a in (.4, 2.5, 4.6)]
    # 5. le xylophone aux lames de bois, d'os et de pierre
    R = H(3.35, 21.1, 28)
    for i in range(13): l = .62 - .030 * i; u = -.90 + .15 * i; h.vif('lutherie').poutre(('bois_clair', 'ivoire', 'taille')[i % 3], R(u, .86, -l / 2), R(u, .86, l / 2), .115, .045, UP, .012); f.tourne('laiton', R(u, .82, 0), A((.040, -.45 + .025 * i), (.040, 0), (.036, 0), (.036, -.44 + .025 * i)), 12)
    for d in (-1, 1): f.poutre('bois', R(-1.02, .80, d * .24), R(1.02, .80, d * .14), .05, .06, ch=.012); [f.poutre('bois', R(u, 0, d * .30), R(u * .97, .82, d * .18), .05, .05, R.ex, .01) for u in (-.95, .95)]
    for d, a in ((-1, .5), (1, -.3)): p = R(.15 * d, .93, -.05); q = p + unit(R.ex * math.cos(a) * d + R.n * -.5) * .42; f.tube('bois_clair', np.array([p, q + UP * .01]), .008, 6); f.boule('rideau', p, .032, 10)
    # 6. les galets choristes, sur leur gradin : cinq bouches ouvertes sur un « o »
    R = H(5.15, 22.5, 42)
    for k in range(2): f.dalle('bois', R, q4(-1.15, 0, 1.15, .24 + .24 * k), -.25 + .42 * k, .17 + .42 * k, .02)
    for i, (u, k, r) in enumerate(((-.78, 0, .22), (.0, 0, .27), (.76, 0, .19), (-.42, 1, .24), (.42, 1, .21))): galet(h, R(u, .24 + .24 * k, -.04 + .42 * k), r, i, 42)
    # 7. le carillon en arbre
    p = A(4.75, 20.0, z); f.tourne('bois_clair', p, A((.34, 0), (.34, .04), (.10, .12), (.045, .4), (.035, 2.2), (.05, 2.25), (.001, 2.5)), 18)
    for i in range(12):
        a = i * 2.4; l = .62 - .030 * i; zz = .95 + .115 * i; d = A(math.cos(a), math.sin(a), 0); f.tube('bois_clair', p + np.array([UP * zz, d * l * .6 + UP * (zz + .12), d * l + UP * (zz + .05)]), .016, 7, ech=[1.3, 1, .6]); c = p + d * l + UP * (zz - .04); r = .085 - .004 * i; h.vif('lutherie').tourne('or_', c, A((.001, 0), (r * .35, -.005), (r * .5, -.03), (r * .6, -.09), (r * 1.05, -.15), (r, -.155), (r * .5, -.08)), 16); f.boule('or_', c - UP * .155, r * .25, 8)
    # le pupitre du chef, sa bougie, sa baguette ; l'estrade ronde ; les pupitres des musiciens
    f.tourne('bois', A(C[0], C[1], z), A((.62, 0), (.62, .16), (.58, .19), (.001, .19)), 36); f.tube('or_', A(C[0], C[1], z + .15) + np.c_[.625 * np.cos(np.arange(40) * TAU / 40), .625 * np.sin(np.arange(40) * TAU / 40), np.zeros(40)], .012, 6, ferme=True)
    pupitre(h, A(C[0], C[1] + .85, z), 0, 1.12, grand=1.35, bougie=True, baguette=True)
    for x, y, az, b in ((-2.3, 19.5, -38, 1), (-1.0, 20.4, -15, 1), (.55, 20.7, 2, 0), (2.05, 20.0, 22, 1), (-4.9, 18.2, -66, 0), (3.5, 18.6, 52, 1)): pupitre(h, A(x, y, z), az + 180, 1.02, bougie=bool(b))
def verre(h, p, r, haut, plein, i=0):
    """Verre à pied, de l'eau dedans."""
    f = h.f; t = np.linspace(0, 1, 9); b = haut * .42; prof = np.vstack([[(r * .8, .0), (r * .8, .006), (r * .18, .014), (r * .10, .04), (r * .10, b)], np.c_[r * (.12 + .88 * np.sin(t[1:] * 1.75) ** .8), b + (haut - b) * t[1:]]]); f.tourne('cristal', p, prof, 22 if not h.lod else 24)
    if not h.lod: k = prof[:, 1] <= b + (haut - b) * plein; q = prof[k][4:] * (.94, 1); h.vif('lutherie').tourne('eau%d' % (i % 3), p, np.vstack([q, (.001, q[-1, 1])]), 22)
def galet(h, p, r, i, az):
    """Un galet choriste : pierre ronde, la bouche en o, les yeux fermés par l'effort."""
    import cochon_dinde_forme as C, trophees as TR
    f = h.vif('lutherie'); k = ('galet', i)
    if k not in _SC:
        g = np.random.default_rng(i); e = np.array([1.05 + .15 * g.uniform(-1, 1), .85, .95 + .25 * g.uniform(-1, 1)]) * r; ou = g.uniform(.8, 1.3)
        def ch(P):
            d = C.ell(P, (0, 0, e[2]), e) + .006 * np.sin(P[:, 0] * 14 + i) * np.sin(P[:, 2] * 12); Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); d = C.ote(d, C.ell(P, (0, -e[1] * .98, e[2] * .78), (r * .22 * ou, r * .40, r * .25 * ou)), .012); d = C.uni(d, C.ell(Q, (r * .36, -e[1] * .80, e[2] * 1.28), (r * .20, r * .10, r * .10)), .015); return C.ote(d, C.cone(Q, (r * .20, -e[1] * .96, e[2] * 1.25), (r * .52, -e[1] * .84, e[2] * 1.22), r * .022, r * .022), .006)
        _SC[k] = TR.sculpter(ch, (-r * 1.4, -r * 1.15, -.01), (r * 1.4, r * 1.1, r * 2.6), r * .055)
    P, Q = _SC[k]; a = -math.radians(az); M = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]); f.ajoute('galet', P @ M.T + p, Q, None, P + i, teinte=(.1, .5, .8, .3, .95)[i])
def pupitre(h, p, az, haut, grand=1., bougie=False, baguette=False):
    """Pupitre de laiton, partition en dessins (des oiseaux sur des fils), bougie à bras."""
    from forge import Repere
    f = h.f; R = rep(p, az); [f.tube('laiton', R(np.array([0, .12 * math.cos(a), .24 * math.cos(a)]), np.array([.18, .10, .01]), np.array([0, .12 * math.sin(a), .24 * math.sin(a)])), .010, 6) for a in (.5, 2.6, 4.7)]; f.tourne('laiton', p, A((.012, .12), (.012, haut * .55), (.02, haut * .56), (.02, haut * .62), (.009, haut * .63), (.009, haut)), 10)
    i = .42; T = Repere(R(0, haut, 0), R.ex, UP * math.cos(i) + R.n * math.sin(i), R.n * math.cos(i) - UP * math.sin(i)); w, l = .27 * grand, .34 * grand; f.dalle('bois', T, q4(-w, 0, w, l), 0, .012, .004); f.poutre('laiton', T(-w, .0, -.02), T(w, .0, -.02), .05, .014, ch=.003)
    for s in (-1, 1): g = np.linspace(0, 1, 9); a, b = np.meshgrid(g, np.linspace(0, 1, 5), indexing='ij'); nappe(f, 'papier', T(s * a * w * .92, .02 + b * l * .92, -.012 - .020 * np.sin(a * PI) ** .7 * (1 - .3 * a))[::s])
    if not h.lod:
        for s in (-1, 1):
            for k in range(4): zz = l * (.20 + .19 * k); [f.tube('noir', T(s * np.array([.10, .84]) * w, np.array([zz + j * .008 * grand] * 2), -.036), .0006, 3) for j in range(5)]; [f.boule('noir', T(s * u * w, zz + .008 * grand * ((int(u * 97) * 3) % 5), -.037), .0042 * grand, 5) for u in np.linspace(.16, .78, 7)]
    if bougie: b = R(w + .10, haut - .02, -.02); f.tube('laiton', np.array([R(0, haut * .80, 0), R(w * .7, haut * .74, 0), b - UP * .02]), .007, 6); f.tourne('laiton', b, A((.001, -.02), (.035, -.012), (.045, .0), (.040, .004), (.001, .004)), 14); h.cierge(b, .013, .11, .9)
    if baguette: f.tube('ivoire', np.array([T(-.20, .03, -.05), T(.16, .045, -.055)]), .0045, 6, ech=[1.2, .5]); f.boule('bois', T(-.21, .03, -.05), .013, 8)

def lanterne(h, x, y):
    """Lanterne d'allée : pied de laiton, cage à six pans, flamme."""
    f = h.f; p = A(x, y, 0); f.tourne('laiton', p, A((.15, 0), (.15, .025), (.06, .05), (.03, .10), (.022, .55), (.045, .58), (.022, .62), (.022, .76), (.085, .82), (.095, .84), (.001, .84)), 18); a = np.arange(6) * TAU / 6
    for i in range(6): d0, d1 = A(math.cos(a[i]), math.sin(a[i]), 0), A(math.cos(a[i] + TAU / 6), math.sin(a[i] + TAU / 6), 0); P = [p + d0 * .075 + UP * .84, p + d0 * .115 + UP * 1.02, p + d0 * .06 + UP * 1.16]; f.tube('laiton', np.array(P), .007, 5); f.tube('laiton', np.array([P[1], p + d1 * .115 + UP * 1.02]), .006, 5); f.ajoute('verre_l', np.array([P[0], p + d1 * .075 + UP * .84, p + d1 * .115 + UP * 1.02, P[1], p + d1 * .06 + UP * 1.16, P[2]]), np.array([(0, 1, 2, 3), (3, 2, 4, 5)])) if not h.lod else None
    f.tourne('laiton', p, A((.075, 1.15), (.08, 1.17), (.03, 1.23), (.02, 1.26), (.03, 1.28), (.001, 1.31)), 12); h.cierge(p + UP * .845, .020, .09, .9)

def souris(h):
    """Le premier rang : neuf chaises de souris, leur tapis, leurs deux chandelles dans des dés à coudre, et la dixième place, renversée."""
    f = h.f; z = .006; R0 = A(-.10, 8.55, 0)
    h.pose('tapis', (R0[0], R0[1], .004), 0, False, forme='rect', largeur=1.95, longueur=.62, image='tapis-rouge.png')
    for i in range(9):
        a = (i - 4) * .19; c = A(R0[0] + a, R0[1] + .05 - .20 * (a / .8) ** 2, z + .008); chaisette(h, c, 180 + (i - 4) * -4.5 + (8 if i == 6 else 0), .155 * (1 + .12 * math.sin(i * 2.1)), i)
    for d in (-1, 1): p = A(R0[0] + d * .90, R0[1] - .16, z + .008); f.tourne('etain', p, A((.019, 0), (.0175, .018), (.0155, .030), (.008, .034), (.001, .034)), 20); h.cierge(p + UP * .034, .0065, .060, .25)
    p = A(R0[0] + .42, R0[1] + .33, 0); t = np.linspace(-1, 1, 16); f.ajoute('fromage', np.array([p + A(0, 0, .0), p + A(.14, .03, 0), p + A(.10, .13, 0), p + A(0, 0, .062), p + A(.14, .03, .062), p + A(.10, .13, .062)]), np.array([(0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)]), np.array([(3, 4, 5), (0, 2, 1)]))
def chaisette(h, c, az, k, i):
    """Chaise de souris : allumettes et bouton de velours."""
    f = h.f; R = rep(c, az); m = ('velours', 'velours_bleu', 'velours_vert', 'velours')[i % 4]; l = .36 * k / 1.
    for u in (-1, 1): f.poutre('bois_clair', R(u * l / 2, 0, -l / 2), R(u * l / 2, .42 * k, -l / 2), .05 * k, .05 * k, R.ex, .006 * k); f.poutre('bois_clair', R(u * l / 2, 0, l / 2), R(u * l / 2 * 1.06, 1.0 * k, l / 2 + .07 * k), .05 * k, .05 * k, R.ex, .006 * k); f.boule('or_', R(u * l / 2 * 1.06, 1.02 * k, l / 2 + .07 * k), .035 * k, 8)
    f.tourne(m, R(0, .41 * k, 0), np.array([(.001, 0), (.24, 0), (.27, .04), (.25, .09), (.15, .115), (.001, .10)]) * k, 18); f.boule('or_', R(0, .515 * k, 0), .022 * k, 6); o = np.linspace(0, TAU, 19)[:-1]; f.ajoute(m, np.vstack([R(.15 * k * np.cos(o), .78 * k + .17 * k * np.sin(o), l / 2 + .035 * k), R(0, .78 * k, l / 2 + .0 * k)[None]]), None, np.c_[np.arange(18), (np.arange(18) + 1) % 18, np.full(18, 18)]); f.tube('bois_clair', R(.16 * k * np.cos(o), .78 * k + .18 * k * np.sin(o), l / 2 + .045 * k), .022 * k, 6, R.n, ferme=True)

def exposition(h):
    """Ce qui s'installe contre le mur ouest : trois grands cadres encore voilés, un qui laisse voir un coin de couleur."""
    from forge import Repere
    f = h.f
    for (y, l, hh, pen, g) in ((-8.5, 2.5, 1.85, .16, 1), (-6.9, 1.5, 2.1, .20, 2), (2.95, 2.6, 1.75, .15, 3)):
        p = A(-7.15 if y != -6.9 else -6.85, y, .02); n = unit(A(-math.cos(pen), 0, -0 - math.sin(pen) * 0)); R = Repere(p, A(0, 1, 0), unit(A(-math.sin(pen), 0, math.cos(pen))), unit(A(-math.cos(pen), 0, -math.sin(pen)))); P = q4(-l / 2, 0, l / 2, hh); f.balaye('or_', R(P[:, 0], P[:, 1], 0), *sec_(.14, .09, .03), haut=R.n, ferme=True); f.balaye('or_', R(P[:, 0] * .93, P[:, 1] * .9 + hh * .05, -.02), *sec_(.05, .05, .015), haut=R.n, ferme=True); f.dalle('lancette_' if g == 3 else 'bois', R, P, .01, .03, .004)
        a, b = np.meshgrid(np.linspace(0, 1, 50), np.linspace(0, 1, 34), indexing='ij'); u = (a - .5) * l * 1.10; zz = hh * 1.06 - b * hh * (1.08 if g != 3 else .30 + .75 * a); x = -.09 - .035 * np.sin(a * 23 + g) * b ** .7 - .05 * b * np.sin(a * 9 + g * 2) - .03 * b; V = R(u, np.maximum(zz, .01), x); nappe(f, 'drap', V)

def loge_garnie(h):
    """Le rebord de la loge de la vue `loge` : jumelles de nacre, chocolats entamés, bougie, un éventail oublié."""
    f = h.f; z = LOGE[2]; yb = LOGE[1]; x = 7.17
    def bord(u): return A(-8.2 + .05 + .95 * math.sqrt(max(0, 1 - (u / 1.42) ** 4)), yb - u, z + 1.045)
    c = bord(.10) + A(-.02, 0, .05); R = rep(c, 75)
    for d in (-1, 1): f.tourne('nacre', R(d * .034, 0, 0), A((.018, -.045), (.020, -.040), (.017, -.02), (.021, .015), (.028, .045), (.029, .052), (.026, .052)), 22, R.n); f.tourne('or_', R(d * .034, 0, 0), A((.0185, -.047), (.021, -.046), (.021, -.041), (.0185, -.040)), 22, R.n); f.tourne('or_', R(d * .034, 0, 0), A((.029, .046), (.031, .048), (.031, .054), (.0285, .055)), 22, R.n); f.tourne('lentille', R(d * .034, 0, 0), A((.027, .050), (.001, .052)), 18, R.n)
    f.poutre('or_', R(-.03, .0, .0), R(.03, 0, .0), .012, .010, ch=.002); f.tourne('or_', R(0, .0, -.01), A((.007, -.02), (.009, -.018), (.009, -.004), (.006, 0)), 14, R.n)
    # la boîte de chocolats
    c = bord(-.38) + A(-.03, 0, .0); R = rep(c, 100); f.dalle('velours_bleu', R, q4(-.11, 0, .11, .025), -.06, .06, .004); f.dalle('papier', R, q4(-.105, .0255, .105, .027), -.055, .055, .001); g = np.random.default_rng(2)
    for i in range(6):
        for j in range(3):
            p = R(-.085 + .034 * i, .027, -.036 + .036 * j); f.tourne('papier_or', p, A((.008, 0), (.0135, .007), (.0125, .007), (.007, .001)), 12)
            if (i * 3 + j) not in (1, 4, 5, 9, 12, 13): f.tourne('chocolat', p, [A((.010, .002), (.011, .010), (.008, .015), (.001, .016)), A((.0105, .002), (.0105, .012), (.001, .012))][(i + j) % 2], 14 if (i + j) % 2 == 0 else 4)
    T = rep(bord(-.56) + A(-.06, 0, .0), 70); f.dalle('velours_bleu', T.penche(0, 0, .0), q4(-.11, 0, .11, .13), .03, .038, .003); f.tube('or_', T(np.array([-.10, .10]), np.array([.065, .065]), .028), .003, 5)
    p = bord(-.80); f.tourne('laiton', p, A((.055, 0), (.058, .006), (.030, .010), (.020, .02), (.020, .035), (.001, .035)), 18); h.cierge(p + UP * .03, .017, .14, 2.2)
LOGE = (-8.2, 13.05, 3.35)

def peupler(h):
    f = h.f; p = h.pose; m = h.merveille; rg = np.random.default_rng(12)
    for o in (orgue, onde, projecteur, vaisseau, orchestre, souris, exposition, loge_garnie): o(h)
    from cathedrale import TRONCS, XP, voute
    for y in np.arange(-10.4, 6.5, 2.75): [lanterne(h, d * 1.52, y) for d in (-1, 1)]
    # les bêtes de pierre, sur leurs consoles ; l'une est descendue : il reste son triangle
    B = ['ours', 'lievre', 'grenouille', 'chouette', 'herisson', 'ours', 'lievre', None, 'grenouille', 'chouette']
    for (x, y), b in zip(TRONCS, B): s = np.sign(x); q = A(x - s * .86, y, 3.32); az = 90 * s + (180 if s < 0 else 180) * 0; (pose_sculpture(f, 'statue', b, q, 90 * s, 1.0) if b else [f.tube('or_', q + np.array([(0, -.13, .012), (0, .13, .012), (.0, .0, .24), (0, -.10, .03)]) @ np.diag([1, 1, 1.]), .008, 6)])
    # cierges au pied des troncs, appliques
    for i, (x, y) in enumerate(TRONCS):
        s = np.sign(x); h.cierges(A(x - s * .95, y - .62 if i % 2 else y + .55, .0), 7 + i % 3, .24, i, .62); [p('applique', (x + dx * .60, y + dy * .60, 2.35), az, branches=2) for dx, dy, az in ((0, -1, 0), (s * 0, 1, 180))]
    for a, r, n in ((-7.3, 21.0, 9), (-2.9, 24.0, 6), (6.9, 21.6, 7)): h.cierges(A(a, r, 1.05), n, .24, int(r), .7)
    # lustres
    for x, y, zb, g in ((-3.05, .2, 7.1, 1.75), (4.05, 8.9, 9.1, 1.5), (-3.9, 13.6, 9.0, 1.5), (-.0, -7.6, 9.9, 1.35)): z = float(voute(x, y)) - .1; c = max(.2, (z - zb) / g - 1.1); p('lustre_pampilles', (x, y, z), 20 * x, grand=g, chaine=round(c, 2), tordu=False)
    # les fauteuils : deux cents, dépareillés, tournés vers la scène
    k = 0; PRIS = [(-3.7, -5.9, .95), (3.06, 1.1, 1.25), (-2.38, 5.4, .5), (3.74, -6.9, .6), (1.7, 5.4, .45)]
    for r, y in enumerate(np.arange(-10.1, 6.0, 1.10)):
        for d in (-1, 1):
            for c in range(5):
                x = d * (1.98 + .70 * c); yy = y + .030 * x * x * .55; kx = k; k += 1
                if min(math.hypot(x - a, yy - b) for a, b in TRONCS) < 1.16 or any(abs(x - a) < t and abs(yy - b) < .6 for a, b, t in PRIS): continue
                v = int(rg.choice(8, p=(.34, .20, .11, .10, .09, .06, .05, .05))); az = 180 - math.degrees(math.atan2(x, 21 - yy)) * -1 * -.8 + rg.normal(0, 2.); p('fauteuil_nef', (x + rg.normal(0, .015), yy + rg.normal(0, .02), .012), az, modele=v, grand=round(1.02 * (1 + .03 * int(rg.integers(-2, 4))), 2), tordu=False)
    # ceux qui disent qui va venir
    p('fauteuil_girafe', (-3.7, -5.9, .01), 186, tordu=False); p('canape_elephant', (3.06, 1.25, .01), 174, grand=1.15, tordu=False); p('fauteuil_poisson', (-2.38, 5.5, .012), 184, grand=1.03, tordu=False); p('fauteuil_dormeur', (1.7, 5.5, .012), 176, grand=1.05, tordu=False); p('fauteuil_parapluie', (3.74, -6.8, .012), 172, grand=1.03, tordu=False)
    z = float(voute(-2.3, -3.2)); p('fauteuil_chauve_souris', (-2.3, -3.2, z - .10), 160, grand=1., tordu=False)
    p('pantoufles', (.62, 9.30, .012), 205, grand=1.15, tordu=False); [p('applique', (d * 2.75, -13.86, 2.5), 180, branches=2) for d in (-1, 1)]; p('pantoufles', (-3.1, 24.78, 1.055), 4, graine=3, grand=1.35, tordu=False)
    m('escargot-metronome', (2.25, 15.2, 1.055), 215, 1.1); m('chat', (-1.15, 16.05, 1.06), 200, 1., pose=0.); p('gueridon', (-1.35, 17.6, 1.055), 20, rayon=.36, hauteur=.62); m('f-boite-musique-cygne', (-1.35, 17.6, 1.675), 190, 1.5); m('gramophone-petales', (-7.25, -2.6, 0), 300, 1.1); m('porte-manteau', (6.9, -12.2, 0), 250, 1.)
    p('echelle', (-6.9, -4.1, 0), 262, hauteur=3.4); p('chaise', (-3.9, 21.4, 1.06), 325, modele=5); p('chaise', (1.6, 19.3, 1.06), 200, modele=2); p('chaise', (-5.9, 18.4, 1.06), 290, modele=0); p('chaise', (4.3, 21.2, 1.06), 220, modele=7); p('malle', (-6.6, 23.0, 1.06), 320)

# ==================================================================== 4. finition (hors de Blender, avec finir.py : OpenEXR, oidn)
POUSSIERE = dict(poussiere=1., rayons=1., grains=1.)
def _directions(vue, h, w, pano):
    """Origine, direction de chaque point de l'image ; mêmes angles que hall.camera."""
    from cathedrale import VUES
    v = VUES[vue]; a, e = math.radians(v['az']), math.radians(v['el']); av = A(math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)); dr = A(math.cos(a), -math.sin(a), 0); ht = np.cross(dr, av)
    if pano: x = np.radians(((np.arange(w) + .5) / w - .5) * 150); y = np.radians((.5 - (np.arange(h) + .5) / h) * 84); D = (np.cos(y)[:, None] * np.cos(x))[..., None] * av + (np.cos(y)[:, None] * np.sin(x))[..., None] * dr + (np.sin(y)[:, None] * np.ones(w))[..., None] * ht
    else: k = math.tan(math.radians(v['champ'])); x = ((np.arange(w) + .5) / w * 2 - 1) * k; y = (1 - (np.arange(h) + .5) / h * 2) * k * h / w; D = unit(av + x[None, :, None] * dr + y[:, None, None] * ht)
    return A(*v['pos']), D.astype('f4'), (av, dr, ht)
def _gobo():
    """La rosace telle que la lumière la porte : nette près du verre, fondue au loin."""
    from PIL import Image, ImageFilter
    im = Image.open(os.path.join(MAT, 'rosace.png')).convert('RGB').resize((512, 512), Image.BOX); out = []
    for s in (2., 6., 11.): a = np.asarray(im.filter(ImageFilter.GaussianBlur(s)), 'f4') / 255; out.append(np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype('f4'))
    l = [a @ np.array([.2126, .7152, .0722], 'f4') for a in out]; return [np.maximum(0, b[..., None] + (a - b[..., None]) * 1.55) * (b[..., None] / max(1e-6, float(b.mean()))) ** .35 for a, b in zip(out, l)]
def faisceaux(vue, L, pano, n=44):
    """La rosace dans la poussière : somme, le long du regard et jusqu'au décor, de la couleur que la lampe porte en chaque point. Sans bruit de tirage."""
    h, w = L.shape; O, D, axes = _directions(vue, h, w, pano); G = _gobo(); S = SOLEIL.astype('f4'); out = np.zeros((h, w, 3), 'f4'); rg = np.random.default_rng(3); k = (RC - SOLEIL) / np.linalg.norm(RC - SOLEIL)
    for y0 in range(0, h, 64):
        d = D[y0:y0 + 64]; l = np.minimum(L[y0:y0 + 64], 36.); j = rg.uniform(0, 1, l.shape).astype('f4'); ph = (d @ k.astype('f4')); pha = .55 + 1.5 * np.clip(-ph, 0, 1) ** 3 + .35 * np.clip(ph, 0, 1) ** 2; acc = np.zeros((*l.shape, 3), 'f4')
        for i in range(n):
            s = ((i + j) / n) ** 1.35; ds = l * 1.35 * s ** (.35 / 1.35) / n; p = O.astype('f4') + d * (l * s)[..., None]; q = (26. - S[1]) / np.minimum(p[..., 1] - S[1], -1.); x, z = S[0] + (p[..., 0] - S[0]) * q, S[2] + (p[..., 2] - S[2]) * q - RC[2]; r2 = (x * x + z * z) / RR ** 2; ok = (r2 < 1.) & (p[..., 1] < 25.9) & (p[..., 2] > 0)
            if not ok.any(): continue
            X, Y = np.clip((x / RR + 1) * 256, 0, 511).astype(int), np.clip((1 - z / RR) * 256, 0, 511).astype(int); loin = np.clip((26 - p[..., 1]) / 22, 0, 1)[..., None]; c = G[0][Y, X] * np.clip(1 - 2 * loin, 0, 1) + G[1][Y, X] * (1 - np.abs(2 * loin - 1)) + G[2][Y, X] * np.clip(2 * loin - 1, 0, 1)
            f = .75 + .25 * np.sin(p[..., 0] * 1.1 + 1.7 * np.sin(p[..., 1] * .5) + p[..., 2] * .8) + .22 * np.sin(p[..., 1] * 1.3 - p[..., 2] * 1.9 + 2.); acc += c * (ok * ds * f * np.exp(-.02 * l * s))[..., None]
        out[y0:y0 + 64] = acc * pha[..., None]
    return out, (O, D, axes)
def rayons(L, O, D):
    """Le rayon blanc du projecteur, puis l'éventail : intégrale exacte d'un pinceau gaussien."""
    out = np.zeros((*L.shape, 3), 'f4')
    def pinceau(P, u, lg, s0, s1, c, k):
        u = unit(u).astype('f4'); w0 = (O - P).astype('f4'); b = D @ u; d0 = D @ w0; e0 = float(u @ w0); den = np.maximum(1 - b * b, 1e-3); tr = np.clip((e0 - b * d0) / den, 0, lg); ta = np.clip(b * tr - d0, 0, None); dist = np.linalg.norm(w0 + D * ta[..., None] - u * tr[..., None], axis=-1); sg = s0 + (s1 - s0) * tr / lg; vu = np.clip((L - ta) / .25 + .5, 0, 1); bord = np.clip((lg - tr) / .05, 0, 1)
        out[:] += (k / np.sqrt(den) * s0 / sg * np.exp(-(dist / sg) ** 2) * vu * bord)[..., None] * np.asarray(c, 'f4')
    u = unit(PRISME - PROJ); pinceau(PROJ + u * .1, u, np.linalg.norm(PRISME - PROJ) - .1, .13, .10, (1., .93, .80), .55); pinceau(PROJ + u * .1, u, np.linalg.norm(PRISME - PROJ) - .1, .045, .04, (1., .97, .9), .7)
    for a, c in EVENTAIL:
        b = math.radians(a); c_ = lin(c); c_ = c_ / max(c_); lg = 9.2
        for e in (3, 10, 17, 24): g = math.radians(e); u = A(math.sin(b) * math.cos(g), math.cos(b) * math.cos(g), math.sin(g)); pinceau(PRISME + u * .12, u, lg, .035, .42, c_, .34)
    return out
def grains(vue, L, O, D, axes, pano, n=1500, graine=2):
    """Poussières prises dans la lumière de la rosace : chacune a la couleur de l'endroit où elle passe."""
    h, w = L.shape; out = np.zeros((h, w, 3), 'f4'); rg = np.random.default_rng(graine); G = _gobo()[0]; av, dr, ht = axes; P = rg.uniform((-8, -12, .2), (8, 25, 14), (n * 9, 3)); d = P - O; r = np.linalg.norm(d, axis=1); P, d, r = P[(r > .7) & (r < 15)], d[(r > .7) & (r < 15)], r[(r > .7) & (r < 15)]; q = (26. - SOLEIL[1]) / (P[:, 1] - SOLEIL[1]); x, z = SOLEIL[0] + (P[:, 0] - SOLEIL[0]) * q, SOLEIL[2] + (P[:, 2] - SOLEIL[2]) * q - RC[2]; ok = x * x + z * z < RR ** 2; P, d, r, x, z = P[ok], d[ok], r[ok], x[ok], z[ok]; c = G[np.clip((1 - z / RR) * 256, 0, 511).astype(int), np.clip((x / RR + 1) * 256, 0, 511).astype(int)]; d = d / r[:, None]
    from cathedrale import VUES
    a, e = d @ dr, d @ av; f = d @ ht
    if pano: X, Y = (np.degrees(np.arctan2(a, e)) / 150 + .5) * w, (.5 - np.degrees(np.arcsin(np.clip(f, -1, 1))) / 84) * h
    else: k = math.tan(math.radians(VUES[vue]['champ'])); X, Y = (a / e / k + 1) * w / 2, (1 - f / e / k * w / h) * h / 2
    u = w / (2048. if pano else 1280.)
    for i in np.nonzero((X > 4) & (X < w - 5) & (Y > 4) & (Y < h - 5) & (e > .05))[0][:n]:
        if L[int(Y[i]), int(X[i])] < r[i]: continue
        s = max(.55, rg.uniform(.7, 1.5) * u * (1 + 2.2 / r[i])); m = int(3 * s) + 1; yy, xx = np.mgrid[int(Y[i]) - m:int(Y[i]) + m + 1, int(X[i]) - m:int(X[i]) + m + 1]
        if yy.min() < 0 or xx.min() < 0 or yy.max() >= h or xx.max() >= w: continue
        out[yy, xx] += np.exp(-((xx + .5 - X[i]) ** 2 + (yy + .5 - Y[i]) ** 2) / (s * s))[..., None] * (c[i] + .10) * rg.uniform(.3, 1.) * min(1.5, 5 / r[i])
    return out
def finir(f, sortie, vue, pano, parts, opt):
    import finir as F
    from PIL import Image
    r = dict(F.DOSE, **POUSSIERE); r.update(opt); d, im = F.lire(f); m = d['Mist']; m = np.clip(m[[*m][0]], 0, 1) * 40.; al, no = im('Denoising Albedo'), im('Denoising Normal'); g = {k: F.debruite(im('Combined_' + k), al, no) * r[k] for k in F.G}; h, w = m.shape; g['nuit'] = g['nuit'] * np.array([.50, 1.08, .86], 'f4'); a = (1 - np.exp(-np.maximum(m - 3, 0) / 60. * r['brume']))[..., None]
    for k in F.G: c = np.minimum(g[k], 12.); gr, pt = F.flou(c, w * .055), F.flou(c, w * .012); g[k] = g[k] * (1 - .45 * a) + gr * a * (1.25 if k == 'nuit' else .9) + (gr * .035 + pt * .05) * r['halo']
    g['nuit'] = g['nuit'] + a ** 1.4 * np.array([.0010, .0070, .0125]) * r['air']
    if vue != 'env': b, (O, D, ax) = faisceaux(vue, m, pano); g['sable'] = g['sable'] + b * .050 * r['poussiere'] + grains(vue, m, O, D, ax, pano) * .55 * r['grains']; g['lampe'] = g['lampe'] + rayons(m, O, D) * .55 * r['rayons']
    t = sum(g.values()); i = F.agx(t * 2. ** r['expo'], r['sat'], r['puiss']); I = Image.fromarray((i * 255 + np.random.default_rng(1).uniform(0, 1, i.shape)).clip(0, 255).astype('u1')); I.save(sortie, quality=92, method=6) if sortie.endswith('webp') else I.save(sortie)
    if parts: l = {k: v @ np.array([.2126, .7152, .0722]) for k, v in g.items()}; q = sum(l.values()) + 1e-6; Image.fromarray((np.clip(np.stack([l[k] / q for k in ('bougies', 'sable', 'lampe')], -1), 0, 1) * 255 + .5).astype('u1')).resize((2048, 1147), Image.LANCZOS).save(parts, quality=90, method=6)
    print('fini', sortie, {k: round(float(v.mean()), 4) for k, v in g.items()})

def calques(exr, d, vue, opt):
    """Poste d'une expérience : ambiance (tout sauf la rosace), lumiere (la rosace seule), matiere, apercu ; lumière linéaire / échelle, codée en racine carrée (décodage : t * t * échelle)."""
    import finir as F, json
    from PIL import Image
    r = dict(F.DOSE); r.update({k: v for k, v in opt.items() if k in r}); _, im = F.lire(exr); al, no = im('Denoising Albedo'), im('Denoising Normal'); g = {k: F.debruite(im('Combined_' + k), al, no) * r[k] for k in F.G}; g['nuit'] = g['nuit'] * np.array([.50, 1.08, .86], 'f4'); J = {}
    def ecrire(nom, a, e): J[nom] = round(float(e), 4); Image.fromarray((np.sqrt(np.clip(a / e, 0, 1)) * 255 + .5).astype('u1')).save(f'{d}/{vue}-{nom}.webp', quality=92, method=6)
    amb = g['nuit'] + g['bougies'] + g['lampe']; ecrire('ambiance', amb, max(.05, np.percentile(amb, 99.8))); ecrire('lumiere', g['sable'], max(.05, np.percentile(g['sable'], 99.7))); ecrire('matiere', al, 1.); Image.fromarray((F.agx((amb + g['sable']) * 2 ** r['expo'], r['sat'], r['puiss']) * 255).clip(0, 255).astype('u1')).save(f'{d}/{vue}-apercu.png')
    m = np.asarray(Image.open(f'{d}/{vue}-masque.png').convert('L')); y, x = np.nonzero(m > 128); h, w = m.shape; from cathedrale import VUES; J['mesures'] = dict(centre=[round(float(x.min() + x.max() + 1) / 2 / w, 4), round(float(y.min() + y.max() + 1) / 2 / h, 4)], boite=[round(float(v), 4) for v in (x.min() / w, y.min() / h, (x.max() + 1) / w, (y.max() + 1) / h)], camera=VUES[vue], verre=dict(centre=RC.tolist(), rayon=RR), lampe=SOLEIL.tolist()); json.dump(J, open(f'{d}/{vue}.json', 'w'), default=float); print(J)

if __name__ == '__main__':
    opt = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
    if 'vitraux' in opt: vitraux(opt['vitraux'])
    if 'sculptures' in opt: sculpture('lyre')
    if 'calques' in opt: P = [a for a in sys.argv[1:] if not a.startswith('--')]; calques(P[0], P[1], opt['vue'], {k: float(v) for k, v in opt.items() if k not in ('calques', 'vue')})
    if 'finir' in opt: P = [a for a in sys.argv[1:] if not a.startswith('--')]; finir(P[0], P[1], opt['vue'], 'pano' in opt, opt.get('parts'), {k: float(v) for k, v in opt.items() if k not in ('finir', 'vue', 'pano', 'parts')})
