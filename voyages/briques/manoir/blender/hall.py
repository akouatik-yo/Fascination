"""Le hall du sablier. `construire(mode='reel', lod=0, argile=False)` bâtit la scène Blender ; `lod=1` : géométrie simplifiée (decor.glb).
Repère : X est, Y nord, Z haut, mètres, origine au pied du sablier. Faces k : 0 N, 1 NE, 2 E, 3 SE, 4 S, 5 SO, 6 O, 7 NO."""
import sys, os, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge import Forge, Repere, A, unit, gauchir, rect, coupe, dedans

PI = np.pi; APO = 8.96; DEMI = APO * math.tan(PI / 8); BORD = 6.5; RP = BORD / math.cos(PI / 8); H = 4.2; HAUT = 23.6
# les vues : position, regard (azimut depuis le nord vers l'est, hauteur), demi-champ horizontal (degrés)
VUES = dict(
    seuil=dict(pos=(0, -14.5, 1.7), az=0, el=14, champ=39), entree=dict(pos=(0, -8.2, 1.7), az=0, el=14, champ=48), pied=dict(pos=(2.9, -3.4, 1.1), az=320, el=32, champ=47),
    galerie=dict(pos=(-6.72, 1.1, 10.25), az=114, el=-16, champ=44),
    fauteuil=dict(pos=(-3.5, -5.3, .58), az=343, el=7, champ=47), ronde=dict(pos=(-3.4, 3.7, 1.25), az=312, el=8, champ=47), globe=dict(pos=(4.9, -7.2, 1.25), az=330, el=10, champ=46),
    chat=dict(pos=(6.3, 2.4, .25), az=250, el=10, champ=47), crocodile=dict(pos=(-2.2, -4.05, 6.6), az=346, el=4, champ=46), merveilles=dict(pos=(-6.64, -1.75, 5.75), az=322, el=-2, champ=47),
    volee=dict(pos=(-5.8, .8, 13.6), az=140, el=-21, champ=46), lustre=dict(pos=(5.05, -4.85, 13.95), az=315, el=6, champ=44), fenetre=dict(pos=(-4.1, -5.2, 14.1), az=254, el=5, champ=47), oeil=dict(pos=(0, -2.8, 20.4), az=0, el=-74, champ=41))

# l'endroit où l'on posera le pied (cercle de sable), et ce qu'en dit l'étiquette ; LIENS : d'où l'on va où, toujours aller et retour, cinq cercles au plus
PLACES = dict(seuil=((0, -13.2, .02), 'Reculer sur le seuil'), entree=((0, -7.6, .02), 'Vers l’entrée'), pied=((2.9, -3.4, .02), 'Au pied du sablier'), galerie=((-6.95, 1.1, 8.42), 'Monter à la galerie'),
              fauteuil=((-3.4, -5.1, .05), 'Le coin du fauteuil rouge'), ronde=((-3.6, 4., .02), 'Devant la porte ronde'), globe=((4.7, -7., .02), 'Derrière le globe'), chat=((6.2, 2.4, .02), 'Sous l’escalier, comme un chat'),
              crocodile=((-3.2, -2.55, 7.1), 'Nez à nez avec le crocodile'), merveilles=((-7.2, -1.6, 4.22), 'Le palier des merveilles'), volee=((-5.8, .8, 12.1), 'Au milieu du grand escalier'), lustre=((4.9, -4.7, 12.62), 'Derrière le lustre'),
              fenetre=((-4.6, -5.6, 12.62), 'La grande fenêtre'), oeil=((0, -2.7, 20.6), 'Tout en haut de la charpente'))
LIENS = [('seuil', 'entree'), ('seuil', 'globe'), ('seuil', 'fauteuil'), ('entree', 'pied'), ('entree', 'fauteuil'), ('entree', 'crocodile'), ('entree', 'chat'), ('globe', 'pied'), ('globe', 'chat'), ('pied', 'ronde'), ('pied', 'galerie'), ('pied', 'chat'), ('chat', 'ronde'),
         ('ronde', 'fauteuil'), ('ronde', 'merveilles'), ('fauteuil', 'merveilles'), ('merveilles', 'crocodile'), ('crocodile', 'galerie'), ('crocodile', 'volee'), ('galerie', 'lustre'), ('galerie', 'fenetre'), ('volee', 'lustre'), ('volee', 'fenetre'), ('volee', 'oeil'), ('lustre', 'fenetre'), ('lustre', 'oeil'), ('fenetre', 'oeil')]
def voisins(v): return [b if a == v else a for a, b in LIENS if v in (a, b)]
# quand l'endroit ne se voit pas de la vue (derrière un mur, hors du cadre), le cercle se pose sur le chemin : (écart d'azimut, hauteur depuis le centre du cadre, distance)
PASSAGES = {('seuil', 'entree'): (0, -19, 7.), ('seuil', 'globe'): (29, -16, 9.), ('seuil', 'fauteuil'): (-20, -17, 9.), ('entree', 'fauteuil'): (-38, -9, 6.), ('entree', 'pied'): (22, -12, 6.), ('entree', 'chat'): (33, -9, 10.), ('pied', 'ronde'): (-3, -20, 9.),
            ('galerie', 'pied'): (1, -20, 12.), ('galerie', 'lustre'): (3, 18, 11.), ('galerie', 'fenetre'): (35, 13, 6.), ('fauteuil', 'merveilles'): (-27, 17, 6.), ('ronde', 'merveilles'): (-36, 18, 5.), ('globe', 'pied'): (-29, -15, 6.), ('globe', 'chat'): (22, -17, 6.), ('chat', 'pied'): (-22, -7, 5.),
            ('crocodile', 'merveilles'): (-32, -17, 6.), ('crocodile', 'volee'): (-18, 18, 7.), ('merveilles', 'ronde'): (17, -17, 4.4), ('merveilles', 'crocodile'): (38, 3, 2.6), ('merveilles', 'fauteuil'): (35, -16, 2.4), ('volee', 'crocodile'): (4, -17, 5.), ('volee', 'oeil'): (-9, 20, 9.),
            ('lustre', 'galerie'): (-20, -17, 11.), ('lustre', 'oeil'): (14, 18, 9.), ('lustre', 'fenetre'): (-38, -12, 9.), ('fenetre', 'volee'): (38, -10, 5.), ('fenetre', 'galerie'): (28, -20, 3.5), ('fenetre', 'oeil'): (34, 16, 5.), ('oeil', 'lustre'): (26, -14, 9.), ('oeil', 'fenetre'): (-27, -15, 10.), ('oeil', 'volee'): (-27, 5, 9.)}
def viser(vue, da, e, d):
    """Point (Blender) à d mètres de la vue, dans la direction (azimut, hauteur) du cadre : l'inverse de `projeter`."""
    v = VUES[vue]; a, h = math.radians(v['az']), math.radians(v['el']); av = A(math.sin(a) * math.cos(h), math.cos(a) * math.cos(h), math.sin(h)); dr = A(math.cos(a), -math.sin(a), 0); ht = np.cross(dr, av); da, e = math.radians(da), math.radians(e)
    return A(*v['pos']) + d * (av * math.cos(da) * math.cos(e) + dr * math.sin(da) * math.cos(e) + ht * math.sin(e))
def cercles():
    """Ceux de lieux.json, en repère appareil."""
    app = lambda p: [round(float(p[0]), 3), round(float(p[2]), 3), round(-float(p[1]), 3)]; L = []
    for i, (q, n) in PLACES.items():
        d = [v for v in voisins(i) if (v, i) not in PASSAGES]; L += [dict(vers=i, de=d, pos=app(q))] if d else []; L += [dict(vers=i, de=[v], pos=app(viser(v, *PASSAGES[v, i]))) for v in voisins(i) if (v, i) in PASSAGES]
    return L

def face(k, apo=APO):
    a = k * PI / 4; n = A(math.sin(a), math.cos(a), 0); r = A(math.cos(a), -math.sin(a), 0)
    return Repere(n * apo, r, A(0, 0, 1), n)
def pol(az, r, z=0.): a = math.radians(az); return A(r * math.sin(a), r * math.cos(a), z)

# ---------------------------------------------------------------- contours d'ouvertures (base au milieu, origine en bas)
def ogive(w, h, n=9, p=1.):
    """Arc brisé ; p = rayon / largeur."""
    a = w / 2; R = w * p; cx = a - R; y = math.sqrt(R * R - cx * cx); t = np.linspace(0, math.atan2(y, -cx), n)
    d = np.c_[cx + R * np.cos(t), h - y + R * np.sin(t)]; g = d[::-1][1:] * (-1, 1)
    return np.vstack([(a, 0), d, g, (-a, 0)])
def plein(w, h, n=14):
    t = np.linspace(0, PI, n); return np.vstack([(w / 2, 0), np.c_[w / 2 * np.cos(t), h - w / 2 + w / 2 * np.sin(t)], (-w / 2, 0)])
def rond(r, n=28): t = np.arange(n) * 2 * PI / n; return np.c_[r * np.cos(t), r + r * np.sin(t)]
def carre(w, h): return A((w / 2, 0), (w / 2, h), (-w / 2, h), (-w / 2, 0))
def large(c, e):
    """Contour élargi de e (normales moyennes)."""
    c = np.asarray(c, float); d = np.roll(c, -1, 0) - np.roll(c, 1, 0); n = unit(np.c_[d[:, 1], -d[:, 0]])
    return c + n * e

class Hall:
    def __init__(s, mode='reel', lod=0):
        s.mode, s.lod, s.f = mode, lod, Forge(lod); s.rg = np.random.default_rng(11); s.trous = {}; s.flammes, s.objets, s.feux, s.rayons = [], [], [], []
    def al(s, a=0., b=1.): return s.rg.uniform(a, b)      # hasard du PLAN : le même en détaillé et en simplifié
    def flamme(s, p, t=.05, g='bougies', w=None, chaud=None): s.flammes.append(dict(p=np.asarray(p, float), t=t, g=g, w=w, chaud=chaud))

    # ------------------------------------------------------------ murs
    def ouvrir(s, k, c, u, z): c = np.asarray(c) + (u, z); s.trous.setdefault(k, []).append(c); return c
    def mur(s, k, R=None, e=None, HAUT=HAUT):
        f = s.f; R = R or face(k); T = s.trous.get(k, []); e = e or DEMI + .1
        f.plan('mortier', R, [(-e, -.05), (e, -.05), (e, HAUT), (-e, HAUT)], [large(c, .03) for c in T], -.03 if s.lod else .045)
        if s.lod: return
        z = 0.
        while z < HAUT:
            h = s.f.al(.27, .50) if z < 9 else s.f.al(.34, .58); u = -e - s.f.al(0, .3); nul = z > 13
            while u < e:
                l = s.f.al(.34, .95) * (1.15 if nul else 1); s._taille(R, max(u, -e), min(u + l, e), z, min(z + h, HAUT), T, 0); u += l
            z += h
    def _taille(s, R, a, b, c, d, T, n):
        if b - a < .05 or d - c < .05: return
        u, z = np.meshgrid(np.linspace(a, b, 4), np.linspace(c, d, 4)); q = np.zeros(u.shape, bool)
        for t in T:
            if t[:, 0].min() - .1 > b or t[:, 0].max() + .1 < a or t[:, 1].min() - .1 > d or t[:, 1].max() + .1 < c: continue
            q |= dedans(large(t, .06), u, z)
        if q.all(): return
        if q.any():
            if n > 3: return
            m = (a + b) / 2, (c + d) / 2
            if b - a > d - c: s._taille(R, a, m[0], c, d, T, n + 1); s._taille(R, m[0], b, c, d, T, n + 1)
            else: s._taille(R, a, b, c, m[1], T, n + 1); s._taille(R, a, b, m[1], d, T, n + 1)
            return
        s.f.pierre('pierre', R, a, b, c, d, relief=s.f.al(.02, .05))
    def voussoirs(s, R, c, w=.2, pas=.3, v0=-.09, v1=.2, ferme=False, mat='taille'):
        """Encadrement de pierres taillées autour d'un contour."""
        c = np.asarray(c, float); cc = np.vstack([c, c[:1]]) if ferme else c
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(cc, axis=0), axis=1))]; n = max(3, int(round(L[-1] / (pas * (2.2 if s.lod else 1))))); t = np.linspace(0, L[-1], n + 1)
        P = np.c_[np.interp(t, L, cc[:, 0]), np.interp(t, L, cc[:, 1])]; D = np.gradient(P, axis=0)
        if ferme: D[0] = D[-1] = P[1] - P[-2]
        N = unit(np.c_[D[:, 1], -D[:, 0]])
        for i in range(n):
            g = .012; q = (P[i + 1] - P[i]) * g / max(np.linalg.norm(P[i + 1] - P[i]), .01); e = w * s.f.al(.88, 1.18)
            s.f.dalle(mat, R, [P[i] + q - N[i] * .01, P[i + 1] - q - N[i + 1] * .01, P[i + 1] - q + N[i + 1] * e, P[i] + q + N[i] * e], v0 - s.f.al(0, .03), v1, .018, creux=-.008)
    def niche(s, k, u, z, w=.95, h=1.75, prof=.5, forme=plein):
        R = face(k); c = s.ouvrir(k, forme(w, h), u, z); f = s.f
        f.bande('enduit', R, c, .0, prof, ferme=True); f.plan('enduit', R, c, (), prof); s.voussoirs(R, c, .15, .27, -.05, .12)
        f.dalle('taille', R, [(u - w / 2 - .16, z - .11), (u + w / 2 + .16, z - .11), (u + w / 2 + .16, z + .015), (u - w / 2 - .16, z + .015)], -.13, .2, .016)
        return R
    def fenetre(s, k, u, z, w=.9, h=2.1, rayon=0., claire=False):
        """Lancette à meneaux et vitres plombées ; grande : deux jumelles et une rose."""
        R = face(k); f = s.f; c = s.ouvrir(k, ogive(w, h), u, z); pr = .34
        f.bande('taille', R, c, -.02, pr + .1, ferme=True); f.plan('vitre_claire' if claire and not s.lod else 'vitre', R, c, (), pr); s.voussoirs(R, c, .17, .3, -.07, .12)
        f.dalle('taille', R, [(u - w / 2 - .2, z - .14), (u + w / 2 + .2, z - .14), (u + w / 2 + .2, z + .01), (u - w / 2 - .2, z + .01)], -.17, .3, .02)
        sec = lambda l: rect(l, .11, .03); b = max(.045, w * .042)
        def barre(P, l=b):
            if s.lod: return
            P = np.asarray(P); f.balaye('taille', R(P[:, 0], P[:, 1], pr - .05), *sec(l), haut=R.n, ch=0)
        barre(c, b * 1.5); y = h - w * .9; q = w / 2
        for d in (-1, 1): g = ogive(q * .94, y + q * .62) + (u + d * q / 2, z); barre(g)
        barre([(u, z), (u, z + y * .9)], b * 1.25)
        r = w * .155; o = rond(r) + (u, z + y + q * .62); barre(np.vstack([o, o[:1]]))
        if w > 1.5:
            for zz in np.arange(z + .75, z + y * .85, .75): barre([(u - w / 2, zz), (u + w / 2, zz)], b * .6)
            for a in np.arange(6) * PI / 3: barre([(u, z + y + q * .62 + r), (u + r * math.cos(a), z + y + q * .62 + r + r * math.sin(a))], b * .5)
        s.feux.append(dict(type='fenetre', R=R, u=u, z=z + h * .52, w=w, h=h)); 
        if rayon: s.rayons.append(dict(R=R, u=u, z=z, w=w, h=h, f=rayon))

    # ------------------------------------------------------------ portes
    def planches(s, mat, R, c, v=.16, l=.19, ep=.06):
        c = np.asarray(c, float); a, b = c[:, 0].min(), c[:, 0].max(); n = max(2, int(round((b - a) / l)))
        for i in range(n):
            q = coupe(coupe(c, (-1, 0), -(a + (b - a) * i / n) - .004), (1, 0), a + (b - a) * (i + 1) / n - .004)
            if q is not None: s.f.dalle(mat, R, q, v - s.f.al(0, .008), v + ep, .009, fil=1)
    def penture(s, R, u, z, l, d=1, v=.13, h=.075):
        if s.lod: return
        f = s.f; f.dalle('laiton', R, [(u, z - h / 2), (u + d * l, z - h * .28), (u + d * l, z + h * .28), (u, z + h / 2)], v, v + .03, .008)
        for g in (-1, 1):
            t = np.linspace(0, 1.45 * PI, 12); r = h * 1.25 * (1 - t / 7); f.tube('laiton', R(u + d * (l * .86 + r * np.sin(t)), z + g * (h * 1.25 - r * np.cos(t)), v), .013, 6, R.n)
            f.tube('laiton', R(u + d * (l * .35 + r * .8 * np.sin(t)), z + g * (h * 1. - r * .8 * np.cos(t)), v), .010, 6, R.n)
        f.boule('laiton', R(u + d * l * 1.07, z, v), h * .42, 8)
        for q in np.linspace(.08, .8, 4): f.boule('laiton', R(u + d * l * q, z, v), .017, 6)
    def anneau(s, R, u, z, r=.085, v=.10):
        t = np.linspace(0, 2 * PI, 20, endpoint=False); f = s.f; f.boule('laiton', R(u, z, v + .02), .045, 10)
        f.tube('laiton', R(u + r * np.sin(t), z - r + r * np.cos(t), v), .014, 7, R.n, ferme=True)
    def portes(s):
        f = s.f
        # 1. ronde, à vitrail (NO)
        R, u, r = face(7), 1.55, 1.3; c = s.ouvrir(7, rond(r, 36), u, .0); m = A(u, r)
        s.voussoirs(R, c, .30, .42, -.13, .2, True); f.bande('taille', R, c, -.02, .3, True); q = rond(r - .02, 36) + (u, .02); s.planches('bois_clair', R, q, .17, .2)
        t = np.linspace(0, 2 * PI, 41)[:-1]
        for rr, l, v in ((r - .09, .15, .12), (.66, .14, .09)): f.balaye('bois_clair', R(u + rr * np.cos(t), r + rr * np.sin(t), v), *rect(l, .09, .02), haut=R.n, ferme=True)
        f.tube('laiton', R(u + .585 * np.cos(t), r + .585 * np.sin(t), .06), .022, 8, R.n, ferme=True)
        V = lambda a, q: (u + q * math.cos(a), r + q * math.sin(a))
        for i in range(8):
            a, b = i * PI / 4 + .2, (i + 1) * PI / 4 + .2; P = [V(a, .22)] + [V(x, .58) for x in np.linspace(a, b, 5)] + [V(b, .22)]
            f.dalle('vitrail', R, P, .11, .12, .002, teinte=(i * .31 + .05) % 1); f.tube('laiton', R(*np.array([V(a, .2), V(a, .59)]).T, .10), .013, 6, R.n)
        f.dalle('vitrail', R, [V(x, .21) for x in t[::3]], .10, .12, .002, teinte=.5); f.tube('laiton', R(u + .215 * np.cos(t), r + .215 * np.sin(t), .10), .014, 6, R.n, ferme=True)
        s.penture(R, u - 1.16, .72, .62); s.penture(R, u - 1.16, 1.88, .62); s.anneau(R, u + .86, 1.35, .11, .05)
        s.feux.append(dict(type='vitrail', p=R(u, r, -.25), n=-R.n))
        # 2. minuscule (NE, côté nord)
        R, u = face(1), -2.75; c = s.ouvrir(1, plein(.92, 1.5), u, 0); s.voussoirs(R, c, .22, .3, -.1, .2); f.bande('taille', R, c, 0, .3); s.planches('pourpre', R, c, .16, .15)
        for i in range(6): a = i * PI / 3; f.dalle('vitrail', R, [(u, 1.02)] + [(u + .2 * math.cos(x), 1.02 + .2 * math.sin(x)) for x in np.linspace(a + .05, a + PI / 3 - .05, 4)], .13, .15, .002, teinte=.3 if i % 2 else .7)
        f.tube('laiton', R(u + .215 * np.cos(t), 1.02 + .215 * np.sin(t), .13), .018, 6, R.n, ferme=True); s.anneau(R, u + .3, .68, .05); s.penture(R, u - .44, .4, .3, h=.05)
        # 3. bien trop haute (NE, coin est) : neuf mètres, et des galeries qui s'écartent pour elle
        R, u, w, h = face(1), 2.62, 1.5, 9.9; c = s.ouvrir(1, ogive(w, h, 9, 1.15), u, 0); s.voussoirs(R, c, .34, .46, -.16, .2); f.bande('taille', R, c, 0, .3); s.planches('pourpre', R, c, .17, .215)
        for z in (1.2, 4.2, 7.3): s.penture(R, u - .72, z, .95, 1, .12, .15)
        s.anneau(R, u - .5, 1.5, .13, .08)
        # 4. de travers (NE), verte : le chambranle a renoncé
        R0 = face(1); u = .80; c = carre(.98, 2.05); R = R0.penche(u, .05, -.15); a, b = math.cos(-.15), math.sin(-.15)
        s.trous.setdefault(1, []).append(np.array([(u + x * a - y * b, .05 + x * b + y * a) for x, y in c]))
        f.bande('bois', R, c, -.1, .25, True); s.planches('vert', R, c, .10, .25, .05)
        for x0, x1, z0, z1 in ((-.40, -.05, .2, .88), (.05, .40, .2, .88), (-.40, -.05, 1.08, 1.86), (.05, .40, 1.08, 1.86)):
            P = A((x0, z0), (x1, z0), (x1, z1), (x0, z1)); f.dalle('vert', R, P, .075, .12, .02); f.balaye('vert', R(P[:, 0], P[:, 1], .07), *rect(.035, .04, .01), haut=R.n, ferme=True)
        for p, q in (((-.56, -.12), (-.56, 2.12)), ((.56, -.12), (.56, 2.12)), ((-.72, 2.15), (.72, 2.15))): f.poutre('bois_clair', R(*p, -.06), R(*q, -.06), .17, .2, R.n, .02)
        f.poutre('bois_clair', R(-.6, -.02, -.1), R(.6, -.02, -.1), .1, .25, R.n); f.boule('laiton', R(.38, 1., .02), .042, 12); f.dalle('laiton', R, A((.34, .84), (.42, .84), (.42, 1.1), (.34, 1.1)), .065, .09, .01)
        # 5. la face sud s'ouvre sur le porche par une arche haute de deux étages ; la porte double est au fond du porche
        c = ogive(6.7, 8.05, 14, .62); s.ouvrir(4, c, 0, 0); s.ouvrir('dos', c, 0, 0); R = face(4); s.voussoirs(R, c, .42, .55, -.16, .1); f.bande('taille', R, c, 0, .42)
        s.DOS = Repere(A(0, -APO - .45, 0), A(1, 0, 0), A(0, 0, 1), A(0, 1, 0)); s.voussoirs(s.DOS, c, .42, .55, -.14, .1)
        R = s.FOND = Repere(A(0, -18, 0), A(-1, 0, 0), A(0, 0, 1), A(0, -1, 0)); c = s.ouvrir('fond', ogive(2.6, 3.9), 0, 0); s.voussoirs(R, c, .32, .45, -.14, .2); f.bande('taille', R, c, 0, .35)
        for d in (-1, 1): s.planches('bois', R, coupe(c, (-d, 0), -.008), .2, .21); [s.penture(R, d * 1.25, z, .9, -d, .15, .11) for z in (.7, 2.2)]; s.anneau(R, d * .16, 1.45, .12)
        # 6. basse et large, coupée en deux (O)
        R = face(6); c = s.ouvrir(6, plein(1.7, 1.75), 1.9, 0); s.voussoirs(R, c, .24, .36); f.bande('taille', R, c, 0, .3)
        s.planches('bleu', R, coupe(c, (0, 1), .88), .15, .21); s.planches('bleu', R, coupe(c, (0, -1), -.9), .17, .21); s.penture(R, 1.1, .45, .8); s.penture(R, 1.1, 1.2, .7); s.anneau(R, 2.5, .75, .07)
        # 7. à l'envers, en haut d'une galerie (E, 1er) ; 8. triangulaire (SE, 2e)
        R = face(2); z = H + 1.05; c = plein(1.05, 2.2) * (1, -1) + (0, 2.2); c = s.ouvrir(2, c[::-1], -.2, z); s.voussoirs(R, c, .2, .32, ferme=True); f.bande('taille', R, c, 0, .3, True); s.planches('ocre', R, c, .15, .2); s.anneau(R, .12, z + 1.1, .06); s.penture(R, -.68, z + .75, .6); s.penture(R, -.68, z + 1.8, .6)
        R = face(3); z = 2 * H + .05; c = s.ouvrir(3, A((.95, 0), (.08, 2.7), (-.08, 2.7), (-.95, 0)), .1, z); s.voussoirs(R, c, .2, .34); f.bande('taille', R, c, 0, .3); s.planches('bleu', R, c, .15, .2); s.penture(R, -.62, z + .5, .75); s.anneau(R, .45, z + .85, .07)

    # ------------------------------------------------------------ bois
    PROF = A((0, .026), (.045, .040), (.06, .040), (.075, .026), (.11, .035), (.14, .023), (.24, .036), (.36, .046), (.46, .038), (.60, .021), (.70, .018), (.74, .031), (.77, .019), (.83, .032), (.90, .040), (.93, .025), (1, .030))
    def barreaux(s, P, h=.86, seg=10):
        if s.lod: seg = 5
        p = s.PROF if seg > 7 else s.PROF[[0, 1, 3, 5, 7, 9, 11, 13, 16]]
        V, Q, loc = s.f._tourne(np.c_[p[:, 1], p[:, 0] * h], seg); s.f.semis('bois_clair', V, Q, loc, P)
    MAIN = A((-.055, -.035), (-.04, -.05), (.04, -.05), (.055, -.035), (.05, -.012), (.072, .004), (.07, .03), (.045, .052), (0, .060), (-.045, .052), (-.07, .03), (-.072, .004), (-.05, -.012))
    def parapet(s, P, R, h=1.02):
        """Garde-corps plein, à panneaux sculptés : là où des barreaux passeraient trop près de l'œil (vue `galerie`)."""
        f = s.f; up = A(0, 0, 1); m = s.MAIN if not s.lod else A((-.06, -.05), (.06, -.05), (.06, .05), (-.06, .05)); f.balaye('bois_clair', P + up * h, m * 1.2, ch=0); L = np.linalg.norm(P[-1] - P[0]); n = max(1, int(round(L / .66)))
        for i in range(n):
            o = P[0] + (P[-1] - P[0]) * (i + .5) / n; w = L / n / 2; T = Repere(o, R.ex, up, R.n); q = lambda a, b, c, d: A((a, b), (c, b), (c, d), (a, d)); f.dalle('planche', T, q(-w, .03, w, h - .03), -.022, .022, .004)
            if s.lod: continue
            for z in (.09, h - .1): f.poutre('bois_clair', T(-w, z), T(w, z), .10, .11, ch=.016)
            f.poutre('bois_clair', T(-w, .05), T(-w, h - .05), .10, .085, R.ex, .016); z = h / 2 - .01
            for d in (-1, 1):
                v = lambda a: d * a; b = w - .05; f.dalle('bois', T, q(-b + .035, .18, b - .035, h - .19), v(.045), v(.01), .022); f.dalle('bois_clair', T, A((0, z - .25), (b * .68, z), (0, z + .25), (-b * .68, z)), v(.066), v(.03), .02); f.dalle('bois', T, A((0, z - .15), (b * .40, z), (0, z + .15), (-b * .40, z)), v(.078), v(.05), .014)
                f.boule('laiton', T(0, z, v(.082)), .026, 12)
                for sx in (-1, 1):
                    for sz in (-1, 1): f.boule('bois_clair', T(sx * b * .68, z + sz * .24, v(.047)), .024, 10)
        f.poutre('bois_clair', P[-1] + up * .05, P[-1] + up * (h - .05), .10, .085, R.ex, .016)
    def garde(s, P, h=1.02, pas=.215, seg=10, bas=.07, ech=1.2):
        """Garde-corps le long du chemin P (au niveau des pieds)."""
        P = np.asarray(P, float); f = s.f; up = A(0, 0, 1); m = s.MAIN if not s.lod else A((-.06, -.05), (.06, -.05), (.06, .05), (-.06, .05))
        L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = max(2, int(L[-1] / .55)); t = np.linspace(0, L[-1], n + 1); q = np.stack([np.interp(t, L, P[:, i]) for i in range(3)], 1)
        f.balaye('bois_clair', q + up * h, m * ech, ch=0); f.balaye('bois_clair', q + up * bas, *rect(.10, .07, .012), ch=0)
        k = max(1, int(L[-1] / pas)); t = (np.arange(k) + .5) * L[-1] / k; s.barreaux(np.stack([np.interp(t, L, P[:, i]) for i in range(3)], 1) + up * (bas + .03), h - bas - .08, seg)
    def pilastre(s, p, h=1.28, l=.17):
        """Poteau de départ, tourné, à boule."""
        p = np.asarray(p, float); f = s.f; d = A(*s.f.alea(p).normal(0, .012, 2), 1)
        if s.lod: f.poutre('bois', p, p + d * h * .92, l * .9, l * .9, (0, 1, 0)); f.tourne('bois', p + d * h * .92, A((.03, 0), (.075, .1), (.06, .18), (.001, .235)), 15); return
        f.poutre('bois_clair', p, p + d * h * .36, l, l, (0, 1, 0), .02); f.poutre('bois_clair', p + d * h * .66, p + d * h * .90, l, l, (0, 1, 0), .02)
        z = np.linspace(0, 1, 9); f.tourne('bois_clair', p + d * h * .35, np.c_[l * (.33 + .14 * np.sin(z * PI) + .05 * np.sin(z * 5 * PI)), z * h * .33], 14)
        f.poutre('bois_clair', p + d * h * .90, p + d * (h * .90 + .045), l * 1.35, l * 1.35, (0, 1, 0), .016); f.tourne('bois_clair', p + d * (h * .93), A((.035, 0), (.05, .02), (.03, .04), (.062, .075), (.078, .115), (.07, .155), (.04, .185), (.022, .2), (.026, .215), (.001, .235)) * (l / .17), 16)
    def console(s, a, b, l=.16, h=.19, creux=.34, mat='bois'):
        """Aisselier courbe de a (bas, contre le poteau) à b (haut, sous la poutre)."""
        a, b = np.asarray(a, float), np.asarray(b, float); t = np.linspace(0, 1, 8)[:, None]; c = A(a[0], a[1], b[2]) * (1 - creux) + (a + b) / 2 * creux; c = A(a[0], a[1], a[2] + (b[2] - a[2]) * .78) + (A(b[0], b[1], 0) - A(a[0], a[1], 0)) * .12
        P = (1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b; d = unit(A(b[0] - a[0], b[1] - a[1], 0)); cote = np.cross(d, (0, 0, 1))
        s.f.balaye(mat, P, *(rect(h, l, .03) if not s.lod else (rect(h, l, .03)[0][::2], np.zeros(4))), haut=cote, ch=.02, ech=1 + .22 * np.cos(2 * PI * t[:, 0]))
    def cheville(s, p, n, r=.03):
        if not s.lod: s.f.tourne('bois_clair', p, A((r, -.02), (r, .018), (r * .7, .03), (.001, .033)), 8, n)

    # intervalles de galerie absents (face, u0, u1 en fraction de la demi-face) pour la porte trop haute
    VIDE = {1: [(4, -1.01, 1.01), (3, .36, 1.01), (5, -1.01, -.36), (1, .30, 1.01), (2, -1.01, -.52)], 2: [(1, .30, 1.01), (2, -1.01, -.52)]}
    CREUX = (0, 3, 4, 7)          # faces N, SE, S, NO : aux deux premiers étages la rive recule, le sablier tourne là
    def rive(s, n, k, x):
        """Distance de la rive à l'axe, le long de la face (x de -1 à 1)."""
        x = np.asarray(x, float); return BORD + (1.04 * np.exp(-((x + .12) / .66) ** 4) * np.clip(1 - x * x, 0, 1) ** .25 if n in (1, 2) and k in s.CREUX else 0. * x)
    def rail(s, n, k, x, e=0.):
        """Point du plancher de galerie : e = 0 à la rive, 1 au mur."""
        x, e = np.broadcast_arrays(np.asarray(x, float), np.asarray(e, float)); v = s.rive(n, k, x); v = v + (APO - v) * e; return face(k, 0)(x * v * math.tan(PI / 8), n * H, v)
    # passages des escaliers dans le garde-corps : (étage, face) -> intervalles de x
    PASSE = {(1, 2): [(.47, .93)], (2, 2): [(-.01, .42)], (2, 1): [(-.76, -.30)], (2, 4): [(.28, .78)], (3, 6): [(.55, .97)], (1, 2, 'b'): []}
    def galerie(s, n):
        f = s.f; up = A(0, 0, 1); loin = n > 3; NB = 6; vide = s.VIDE.get(n, [])
        for k in range(8):
            g = [(-1., 1.)]
            for kk, a, b in vide:
                if kk == k: g = [(x, y) for p, q in g for x, y in ((p, min(q, a)), (max(p, b), q)) if y - x > .05]
            R, Rb = face(k), face(k, 0); courbe = n in (1, 2) and k in s.CREUX; P = lambda x, e=0.: s.rail(n, k, x, e); dehors = Rb.n
            R3 = Repere(Rb.o + up * n * H, Rb.ex, Rb.n, up); plan = lambda x, e: (lambda q: (q @ Rb.ex, q @ Rb.n))(P(x, e) * (1, 1, 0))
            for a, b in g:
                m = max(1, int(round((b - a) * NB / 2))); ns = (8 if not s.lod else 6) if courbe else 1; xs = np.linspace(a, b, ns + 1); fin = np.linspace(a, b, 17 if courbe and not s.lod else 9); np_ = 11
                for c0, c1 in zip(xs[:-1], xs[1:]):
                    if s.lod: f.dalle('planche', R3, [plan(c0, 0), plan(c1, 0), plan(c1, 1), plan(c0, 1)], 0, -.12, .01); continue
                    for i in range(np_):
                        e0, e1 = i / np_ + .003, (i + 1) / np_ - .003; c = [plan(c0, e0), plan(c1, e0), plan(c1, e1), plan(c0, e1)]; f.dalle('planche', R3, c, 0, -.05, .006 if ns == 1 else .002); f.dalle('plafond', R3, c, -.10, -.05, .012 if ns == 1 else .003)
                for i in range(m + 1):
                    x = np.clip(a + (b - a) * i / m, -.985, .985); f.poutre('bois', P(x, .02) - up * .2, P(x, 1.) - up * .2, .15 if i % 2 else .2, .22, n=2, ch=.022)
                for e in (.34, .67): f.balaye('bois', P(fin, e) - up * .17, *rect(.1, .14, .018), ch=0)
                f.poutre('bois', P(a, .97) - up * .22, P(b, .97) - up * .22, .18, .26, ch=.02)
                f.balaye('bois', P(fin) - up * .17, *rect(.24, .40, .03), ch=0)
                if not s.lod:
                    for dz, l, h in ((.20, .34, .055), (.13, .29, .035), (-.21, .30, .05)): f.balaye('bois_clair', P(fin) + up * (dz - .17), *rect(l, h, .014), ch=0)
                # garde-corps, interrompu où une volée arrive
                bouts = [a, b]; morceaux = [(a, b)]
                for c0, c1 in s.PASSE.get((n, k), []): morceaux = [(x, y) for p, q in morceaux for x, y in ((p, min(q, c0)), (max(p, c1), q)) if y - x > .04]; bouts += [c0, c1]
                for c0, c1 in morceaux: s.parapet(P(np.linspace(c0, c1, 9)) + dehors * .05, Rb) if (n, k) == (2, 6) else s.garde(P(np.linspace(c0, c1, 13 if courbe else 7)) + dehors * .05, seg=6 if loin else 10, pas=.26 if loin else .215)
                for x in [*bouts, *((-1 / 3, 1 / 3) if k != 6 else (-.52, .88))]:   # à l'ouest, rien devant la vue `galerie`
                    if a - .01 <= x <= b + .01 and abs(x) != 1 and not any(c0 < x < c1 for c0, c1 in s.PASSE.get((n, k), [])): s.pilastre(P(x) + dehors * .05, l=.15)
                for x, bout in ((a, a > -1), (b, b < 1)):
                    if bout: f.poutre('bois', P(x, 0) - up * .17, P(x, 1) - up * .17, .22, .38, ch=.03); s.garde(np.array([P(x, .04), P(x, .96)]))
                for x in (-1 / 3, 1 / 3):
                    if a < x < b and not (n == 1 and k in (1, 7)):
                        w0, w1 = P(x, .985), P(x, .30); s.console(w0 - up * 1.55, w1 - up * .32, .17, .2); f.poutre('bois', w0 - up * 1.75, w0 - up * .2, .2, .16, Rb.n, .02)
                        f.dalle('taille', R, A((-.17, 0), (.17, 0), (.21, .2), (-.21, .2)) + (x * DEMI, n * H - 1.96), -.24, .1, .03)
    def poteaux(s):
        f = s.f; up = A(0, 0, 1)
        for i in range(8):
            az = 22.5 + 45 * i; d = pol(az, 1); p = d * (RP + .02); t = np.linspace(0, 1, 13); tr = s.rg.normal(0, .018, (13, 2)); tr[0] = 0
            bas = 7.8 if i in (3, 4) else 0.; P = p + np.c_[tr, bas + t * (24.4 - bas)]
            if bas and not s.lod: f.tourne('bois_clair', p + up * (bas - .55), A((.001, 0), (.07, .05), (.13, .13), (.10, .22), (.06, .27), (.17, .36), (.24, .46), (.25, .55)), 20)
            f.balaye('bois', P, *rect(.36, .36, .045), haut=d, vrille=s.al(-.16, .16) * np.sin(t * 5 + i), ch=.02)
            if not s.lod:
                for z0, l, h in ((0, .52, .28), (.28, .46, .07), (2.55, .44, .06)) if not bas else (): f.poutre('bois', p + up * z0, p + up * (z0 + h), l, l, d, .03)
                for n in range(2 if bas else 1, 6): f.poutre('bois_clair', p + up * (n * H - .52), p + up * (n * H - .44), .47, .47, d, .02); f.poutre('bois_clair', p + up * (n * H + 1.02), p + up * (n * H + 1.1), .45, .45, d, .02)
            if bas: q = pol(az, APO / math.cos(PI / 8) - .2); s.console(q + up * (2 * H - 1.9), q * .82 + up * (2 * H - .3), .26, .3)
            for n in range(2 if bas else 1, 6):
                z = n * H; vide = lambda k, sgn: any(kk == k and a < sgn * .95 < b for kk, a, b in s.VIDE.get(n, []))
                for k, sgn in ((i, 1), ((i + 1) % 8, -1)):
                    if vide(k, sgn): continue
                    e = unit(s.rail(n, k, sgn * .46) * (1, 1, 0) - p); s.console(p + e * .14 + up * (z - 1.5), s.rail(n, k, sgn * .46) - up * .33, .17, .19)
                    if not s.lod:
                        for q in (.25, .8): s.cheville(p + e * (.14 + q * .5) + face(k).n * -.10 + up * (z - 1.25 + q * .75), -face(k).n)
                if not (vide(i, 1) and vide((i + 1) % 8, -1)): s.console(p + d * .14 + up * (z - 1.3), p + d * 1.35 + up * (z - .30), .17, .19)
            # pilastre de bois contre l'angle du mur
            q = d * (APO / math.cos(PI / 8) - .12); f.poutre('bois', q, q + up * 24, .34, .3, d, .04, n=6, tremble=.03)
            # grands arcs brisés de la charpente
            R_ = 13.4; a = np.linspace(0, 1, 15); r = lambda zz: RP - .1 - R_ + np.sqrt(R_ ** 2 - (zz - 9.7) ** 2); zz = 9.7 + (21.2 - 9.7) * a; P = d * 1. * r(zz)[:, None] + up * zz[:, None]
            f.balaye('bois', P, *rect(.34, .46, .05), haut=np.cross(d, up), ch=.02, vrille=s.al(-.05, .05))
            if not s.lod: f.balaye('bois_clair', P - unit(np.c_[np.gradient(P, axis=0)[:, 2:] * d[:2], -np.gradient(P, axis=0)[:, :2] @ d[:2]]) * .25, *rect(.07, .22, .02), haut=np.cross(d, up), ch=0)
            f.poutre('taille', p - d * .12 + up * 9.42, p - d * .22 + up * 9.8, .42, .5, d, .05)
            # faux entrait et contrefiche
            f.poutre('bois', d * 4.1 + up * 17.6, p + up * 17.6, .22, .28, n=2); s.console(d * 6.4 + up * 21.4, d * 4. + up * 23.6, .2, .24)
        t = np.arange(8) * PI / 4 + PI / 8
        for r, z, l, h in ((1.25, 21.3, .4, .5), (1.25, 20.95, .5, .14), (4.1, 17.6, .2, .2)): f.balaye('bois', np.c_[r * np.sin(t), r * np.cos(t), np.full(8, z)], *rect(l, h, .05), ferme=True)
    def porche(s):
        """Le porche (10 m x 9 m), d'où l'on découvre le hall : deux gros poteaux, des chevilles, deux bougies."""
        f = s.f; up = A(0, 0, 1); z1 = 8.35
        O, E = Repere(A(-5, -13.6, 0), A(0, 1, 0), up, A(-1, 0, 0)), Repere(A(5, -13.6, 0), A(0, -1, 0), up, A(1, 0, 0)); s.COTES = dict(ouest=O, est=E)
        s.mur('dos', s.DOS, 5.1, z1); s.mur('fond', s.FOND, 5.1, z1); s.mur('ouest', O, 4.5, z1); s.mur('est', E, 4.5, z1)
        for d in (-1, 1):
            p = A(d * 3.78, -APO - .78, 0); f.poutre('bois', p, p + up * z1, .46, .46, (0, 1, 0), .05, n=9, tremble=.07, vrille=d * .2)
            for z0, l, h in ((0, .64, .34), (.34, .56, .07), (1.9, .56, .07), (1.97, .62, .13), (2.1, .56, .06), (4.7, .56, .07)): f.poutre('bois_clair', p + up * z0, p + up * (z0 + h), l, l, (0, 1, 0), .03)
            s.console(p + A(-d * .15, 0, 4.9), p + A(-d * 2.5, 0, 7.6), .28, .34, mat='bois_clair'); s.console(p + A(0, -.15, 5.4), p + A(0, -1.9, 7.9), .24, .3)
            for z in (2.03, 3.1, 4.3, 5.3): s.cheville(p + A(-d * .12, -.25, z), (0, -1, 0), .055); s.cheville(p + A(-d * .25, .1, z), (-d, 0, 0), .05)
        for y in np.arange(-17.4, -9, 1.9): f.poutre('bois', A(-5, y, z1 - .25), A(5, y, z1 - .25), .28, .36, n=5, ch=.04)
        f.poutre('bois', A(-5, -APO - .78, z1 - .5), A(5, -APO - .78, z1 - .5), .42, .5, n=6, ch=.05)
        R = Repere(A(0, 0, z1 - .05), A(1, 0, 0), A(0, 1, 0), up)
        for i in range(26): y = -18 + 9 * i / 26; f.dalle('plafond', R, A((-5, y + .005), (5, y + .005), (5, y + .34), (-5, y + .34)), 0, .05, .01)

    # ------------------------------------------------------------ escaliers
    def volee(s, C, l=1.15, h=.176, mat='bois', casse=False, seg=10):
        """Volée le long d'une courbe C(t) -> point (pied au bas, t de 0 à 1) ; marches, limons, balustres des deux côtés."""
        f = s.f; up = A(0, 0, 1); t = np.linspace(0, 1, 41); P = np.array([C(x) for x in t]); n = max(3, int(round(abs(P[-1, 2] - P[0, 2]) / h))); u = np.linspace(0, 1, n + 1)
        at = lambda x: np.stack([np.interp(x, t, P[:, i]) for i in range(3)], -1)
        D = np.gradient(P, axis=0); D[:, 2] = 0; D = unit(D); S = np.cross(D, up); cote = lambda x: unit(np.stack([np.interp(x, t, S[:, i]) for i in range(3)], -1))
        q = at(t[::2]); c = cote(t[::2])
        for d in (-1, 1):
            f.balaye('bois', q + c * d * (l / 2 - .035) - up * .06, *(rect(.085, .36, .022) if not s.lod else (rect(.085, .36)[0][::2], np.zeros(4))), ch=.015)
            if not s.lod: f.balaye('bois_clair', q + c * d * (l / 2 - .03) + up * .12, *rect(.125, .05, .012), ch=0); f.balaye('bois_clair', q + c * d * (l / 2 - .03) - up * .245, *rect(.115, .045, .012), ch=0)
            s.garde(q + c * d * (l / 2 - .04) + up * .10, h=.98, pas=.235, seg=seg, bas=.04)
        if s.lod: V = np.vstack([q + c * l / 2, q - c * l / 2]); m = len(q); j = np.arange(m - 1); f.ajoute('bois', V, np.c_[j, j + 1, m + j + 1, m + j]); return
        for i in range(n):
            a, b = at(u[i]), at(u[i + 1]); g = cote((u[i] + u[i + 1]) / 2); dr = unit((b - a) * (1, 1, 0)); z = b[2] if P[-1, 2] > P[0, 2] else a[2]; m = (a + b) / 2; L = np.linalg.norm((b - a)[:2])
            R = Repere(A(m[0], m[1], z), g, dr, up); w = l / 2 - .07; f.dalle('bois_clair', R, A((-w, -L / 2 - .035), (w, -L / 2 - .035), (w, L / 2), (-w, L / 2)), .01, -.045, .012)
            lo = -1 if P[-1, 2] > P[0, 2] else 1; R = Repere(A(*(m + dr * lo * L / 2)[:2], z - h), g, up, dr * -lo); f.dalle('planche', R, A((-w, -.02), (w, -.02), (w, h - .04), (-w, h - .04)), 0, .03, .004)
        for x in (0, 1):
            for d in (-1, 1): s.pilastre(at(x) + cote(x) * d * (l / 2 - .04) + up * (-.1 if not casse else -.15), 1.42, .165)
    def escaliers(s):
        def corde(az, e, z0, z1, d, bombe=.25, a=1., b=1.):
            """Corde de l'octogone à e mètres de l'axe, d'une galerie à l'autre ; d=+1 monte vers la droite (vue de l'axe)."""
            n, r = pol(az, 1), pol(az + 90, 1)
            # longueur : rencontre des faces voisines du bord intérieur
            m1 = (BORD - e * math.cos(PI / 4)) / math.sin(PI / 4); x0, x1 = -d * m1 * a, d * m1 * b
            return lambda t: n * (e + bombe * math.sin(PI * t)) + r * (x0 + (x1 - x0) * t) + A(0, 0, z0 + (z1 - z0) * (t + .045 * math.sin(2 * PI * t)))
        def corde60(e, q0, q1, z0, z1, bombe=0.):
            """Volée parallèle au plan où tourne le sablier (azimut 330 / 150), à e mètres de l'axe : libre du volume balayé (|e| > 3,6)."""
            a, q = pol(60, 1), pol(330, 1); return lambda t: a * (e + bombe * math.sin(PI * t)) + q * (q0 + (q1 - q0) * t) + A(0, 0, z0 + (z1 - z0) * (t + .045 * math.sin(2 * PI * t)))
        V = [corde60(4.70, 4.55, -4.90, 0, H, .12), corde60(5.90, -2.85, 3.12, H, 2 * H, .12), corde60(-4.55, -4.92, 5.15, 2 * H, 3 * H, -.15), corde(0, 4.6, 3 * H, 4 * H, -1, .2), corde(-45, 4.4, 4 * H, 5 * H, 1, .2)]
        for c in V: s.volee(c)
        # la sixième s'arrête net, au-dessus du vide
        a, b = A(6.55, -.55, 2 * H), A(4.05, 1.55, 2 * H - 2.15); s.volee(lambda t: a + (b - a) * t + A(.0, .22 * math.sin(PI * t), .05 * math.sin(PI * t)), 1.1, casse=True)

    # ------------------------------------------------------------ sol, grille, voûte
    RG = 2.75
    def sol(s):
        f = s.f; up = A(0, 0, 1); R = Repere(A(0, 0, 0), A(1, 0, 0), A(0, 1, 0), up); c = .62; q = c / math.sqrt(2)
        f.plan('joint', R, [pol(22.5 + 45 * i, APO / math.cos(PI / 8) + .2)[:2] for i in range(8)], [[pol(i * 10, s.RG)[:2] for i in range(36)]], -.03)
        if s.lod: f.plan('joint', R, [(-5, -18), (5, -18), (5, -APO), (-5, -APO)], (), 0.); f.plan('joint', R, [pol(22.5 + 45 * i, APO / math.cos(PI / 8))[:2] for i in range(8)], [], 0.); return
        for i in range(-24, 25):
            for j in range(-24, 25):
                o = A((i - j) * q, (i + j) * q); r = np.hypot(*o)
                if r > 10.4 or r < s.RG - .5: continue
                g = .004; p = o + A((q - g, 0), (0, q - g), (-q + g, 0), (0, -q + g))
                for k in range(8):
                    if p is not None: p = coupe(p, pol(45 * k, 1)[:2], APO + .05)
                if p is not None and np.hypot(*p.T).min() < s.RG: d = -o / r; p = coupe(p, d, -s.RG)
                if p is None: continue
                n = unit(A(*f.r.normal(0, .0052, 2), 1)); dz = .012 * math.sin(.9 * o[0] + .5 * o[1]) + .012 * math.sin(.8 * o[1] - 1.1 * o[0] + 1) + f.r.normal(0, .0016)
                T = Repere(A(0, 0, dz + n[:2] @ o), A(1, 0, -n[0]), A(0, 1, -n[1]), n); f.dalle('clair' if (i + j) % 2 else 'sombre', T, p, 0., -.03, .0065, teinte=None)
        f.plan('joint', R, [(-5, -18), (5, -18), (5, -APO), (-5, -APO)], (), -.03)
        for i in range(-32, 33):
            for j in range(-46, 4):
                o = A((i - j) * q, (i + j) * q); g = .004
                if abs(o[0]) > 5.4 or o[1] > -APO + .5 or o[1] < -18.4: continue
                p = o + A((q - g, 0), (0, q - g), (-q + g, 0), (0, -q + g))
                for n, d in (((1, 0), 5), ((-1, 0), 5), ((0, 1), -APO - .052), ((0, -1), 18)):
                    if p is not None: p = coupe(p, n, d)
                if p is not None: dz = .012 * math.sin(.9 * o[0] + .5 * o[1]) + .012 * math.sin(.8 * o[1] - 1.1 * o[0] + 1) + f.r.normal(0, .0016); f.dalle('clair' if (i + j) % 2 else 'sombre', Repere(A(0, 0, dz), A(1, 0, 0), A(0, 1, 0), up), p, 0., -.03, .0065)
        # plinthe
        for k in range(8):
            a = [t for t in s.trous.get(k, []) if t[:, 1].min() < .2]; x = sorted([(t[t[:, 1] < .5][:, 0].min() - .25, t[t[:, 1] < .5][:, 0].max() + .25) for t in a]) + [(DEMI, DEMI)]; u = -DEMI
            for p, q_ in (x if k != 4 else []):
                if p - u > .15: f.poutre('taille', face(k)(u, .12, -.03), face(k)(p, .12, -.03), .16, .26, ch=.03)
                u = max(u, q_)
    def tapis(s):
        """Tapis rond sous le fauteuil : anneaux tissés, un peu ondulé, frange."""
        f = s.f; c = A(-4.3, -3.35, .034); nr, na = (22, 72) if not s.lod else (2, 24); r = np.linspace(0, 1.72, nr); a = np.arange(na) * 2 * PI / na; Rr, Aa = np.meshgrid(r, a, indexing='ij'); z = .006 + .010 * np.sin(Aa * 5 + Rr * 3) * (Rr / 1.7) ** 3 * .6
        V = np.stack([Rr * np.cos(Aa) * 1.12, Rr * np.sin(Aa), z], -1).reshape(-1, 3) + c; i, j = np.meshgrid(np.arange(nr - 1), np.arange(na), indexing='ij'); j2 = (j + 1) % na
        f.ajoute('tapis', V, np.stack([i * na + j, i * na + j2, (i + 1) * na + j2, (i + 1) * na + j], -1).reshape(-1, 4), None, np.stack([Rr, Aa, 0 * Rr], -1).reshape(-1, 3)); f.m['tapis']['loc'][-1] = np.stack([Rr, Aa, 0 * Rr], -1).reshape(-1, 3)
        if not s.lod:
            for a in np.arange(150) * 2 * PI / 150: d = A(1.12 * math.cos(a), math.sin(a), 0); f.tube('corde', c + np.array([d * 1.71 + (0, 0, .012), d * 1.78 + (0, 0, .010), d * 1.85 + (s.f.al(-.02, .02), s.f.al(-.02, .02), .004)]), .006, 5)
    def grille(s):
        f = s.f; up = A(0, 0, 1); t = np.arange(72) * 2 * PI / 72; C = lambda r, z: np.c_[r * np.cos(t), r * np.sin(t), np.full(72, z)]; r0 = s.RG
        f.balaye('taille', C(r0 + .17, .0), *rect(.42, .10, .025), ferme=True) if not s.lod else None
        f.balaye('laiton', C(r0 - .09, .055), *rect(.17, .09, .025), ferme=True)
        if s.lod: return
        for r, l, h in ((r0 - .24, .045, .05), (r0 * .70, .07, .06), (r0 * .64, .03, .04), (r0 * .36, .06, .06), (r0 * .17, .07, .07)): f.balaye('laiton', C(r, .04), *rect(l, h, .012), ferme=True)
        n = 32
        for i in range(n):
            a = i * 2 * PI / n; d = A(math.cos(a), math.sin(a), 0); e = A(-d[1], d[0], 0); f.poutre('laiton', d * r0 * (.17 if i % 2 == 0 else .36) + up * .035, d * (r0 - .12) + up * .035, .05, .045, ch=.01)
            b = a + PI / n; d = A(math.cos(b), math.sin(b), 0); e = A(-d[1], d[0], 0); x = np.linspace(0, PI, 9)
            for g in (-1, 1): f.tube('laiton', d * (r0 * .72 + (r0 * .18) * np.sin(x / 2)[:, None]) + e * (g * r0 * .088 * np.sin(x) * .9)[:, None] + up * .045, .014, 6)
            f.boule('laiton', d * (r0 - .165) + up * .05, .035, 8); f.boule('laiton', A(math.cos(a), math.sin(a), 0) * r0 * .70 + up * .075, .038, 8)
        f.tourne('laiton', A(0, 0, .02), A((.30, 0), (.31, .04), (.25, .06), (.16, .05), (.001, .07)), 24)
        t2 = np.arange(48) * 2 * PI / 48; f.ajoute('puits', np.vstack([np.c_[r0 * np.cos(t2), r0 * np.sin(t2), np.full(48, -.02)], np.c_[r0 * np.cos(t2), r0 * np.sin(t2), np.full(48, -1.3)]]), np.c_[np.arange(48), (np.arange(48) + 1) % 48, 48 + (np.arange(48) + 1) % 48, 48 + np.arange(48)])
        f.ajoute('fond_dore', np.vstack([np.c_[r0 * np.cos(t2), r0 * np.sin(t2), np.full(48, -.5)], [(0, 0, -.5)]]), None, np.c_[np.arange(48), (np.arange(48) + 1) % 48, np.full(48, 48)])
    def faisceaux(s):
        """Lumière froide qui descend des hautes fenêtres : lames à peine visibles, sans bruit de volume."""
        if s.lod: return
        for r in s.rayons:
            R = r['R']; L = 9.5 * r['f'] + 1.5; w, h = r['w'] * .82, r['h'] * .86; d = unit(-R.n * .72 - A(0, 0, .69)) * L; o = R(r['u'], r['z'] + .05, -.05); m = 5
            for i in range(m):
                e = (i + .5) / m - .5
                for a, b, c in ((R.ex * w * e, R.ey * 0, R.ey * h), (R.ey * h * (e + .5) - R.ex * w / 2, R.ex * 0, R.ex * w)):
                    P = [o + a + b, o + a + c, o + a + c * 1.5 - b + d, o + a * 1.5 - c * .25 + d]; t = len(P)
                    s.f.ajoute('faisceau', np.array(P), [[0, 1, 2, 3]], None, None, teinte=np.array([0., 0., 1., 1.]))
    def voute(s):
        f = s.f; up = A(0, 0, 1); r1, z1 = 2.3, 27.2
        for k in range(8):
            R = face(k, 0); m = 16; w = lambda e: (1 - e) * DEMI * 1.02 + e * r1 * math.tan(PI / 8); pt = lambda u, e: R.n * ((1 - e) * APO * 1.01 + e * r1) + R.ex * u + up * (HAUT + (z1 - HAUT) * (e + .12 * math.sin(PI * e)))
            for i in range(m if not s.lod else 4):
                mm = m if not s.lod else 4; e0, e1 = i / mm + .003, (i + 1) / mm - .003
                V = np.array([pt(-w(e0), e0), pt(w(e0), e0), pt(w(e1), e1), pt(-w(e1), e1)]); f.ajoute('plafond', V, [[0, 1, 2, 3]], None, np.c_[[-w(e0), w(e0), w(e1), -w(e1)], [e0 * 6, e0 * 6, e1 * 6, e1 * 6], np.zeros(4)])
            for x in (-.5, 0, .5): P = np.array([pt(x * 2 * w(e) * (1 if x == 0 else .66), e) - up * .12 for e in np.linspace(0, 1, 6)]); f.balaye('bois', P, *rect(.16, .22, .02), haut=R.n * .5 + up, ch=0)
            P = np.array([pt(w(e), e) - up * .16 for e in np.linspace(0, 1, 6)]); f.balaye('bois', P, *rect(.28, .34, .04), haut=up, ch=0)
            f.poutre('bois', R(-DEMI, HAUT - .1, APO - .15), R(DEMI, HAUT - .1, APO - .15), .36, .4, ch=.04)
            # lanterneau de verre
            a, b = pol(k * 45 - 22.5, r1 / math.cos(PI / 8), z1), pol(k * 45 + 22.5, r1 / math.cos(PI / 8), z1); c = A(0, 0, z1 + 1.9)
            f.ajoute('vitre', np.array([a, b, c]), None, [[0, 1, 2]], np.c_[[-1, 1, 0], [0, 0, 2.4], [0, 0, 0]]); f.poutre('bois', a, c, .1, .12); f.poutre('bois', a, b, .2, .22)
            for e in (.35, .68): f.poutre('bois', a + (c - a) * e, b + (c - b) * e, .05, .06)
        s.feux.append(dict(type='lanterneau', p=A(0, 0, 26.6)))

    # ------------------------------------------------------------ ce qui peuple les murs
    def pose(s, nom, p, az=0., tordu=True, **k): s.objets.append((nom, np.asarray(p, float), az, tordu, k))
    def au_mur(s, nom, k, u, z, v=-.06, **q): s.pose(nom, face(k)(u, z, v), 45 * k, **q)
    def contre(s, nom, k, u, z=0., v=-.42, da=0., **q): s.pose(nom, face(k)(u, z, v), 45 * k + da, **q)
    SUJETS = ['renard', 'effraie', 'cerf', 'macareux', 'ours', 'heron', 'pieuvre', 'lievre', 'herisson', 'chat', 'crapaud', 'blaireau']
    ETAGES = {1: ['FNF', 'FP.', 'F.N', 'NPF', '...', 'FNP', 'PNF', 'PNF'], 2: ['NFN', 'NF.', 'PFN', 'F.P', 'NFN', 'PFN', 'NFP', 'PFN'],
              3: ['NGN', 'PGN', 'NGP', 'PGN', 'NGN', 'PGN', 'NGP', 'NGP'], 4: ['.G.'] * 8}
    BIBELOTS = ['armillaire', 'livres', 'longuevue', 'ammonite', 'globe', 'horloge', 'corail', 'cloche', 'bateau', 'plante']
    def etages(s):
        suj, bib = 4, 0
        for n, faces in s.ETAGES.items():
            for k, mot in enumerate(faces):
                for u, c in zip((-2.5, 0, 2.5), mot):
                    z = n * H; u += s.al(-.07, .07)
                    if c == 'N':
                        s.niche(k, u, z + .92, .98, 1.72); w = face(k); b = s.BIBELOTS[bib % 10]; bib += 1
                        s.pose('bougie', w(u - .30, z + .94, .2), 45 * k, hauteur=.2); s.pose(b, w(u + .12, z + .94 + (.25 if b == 'plante' else 0), .2), 45 * k, grand=1.45)
                    elif c == 'F': s.fenetre(k, u, z + .78, .95, 2.35, .5 if n < 3 else 0)
                    elif c == 'G': s.fenetre(k, u, z + .62, 2.25, 3.25, 1., claire=(n, k) == (3, 5))
                    elif c == 'P':
                        o = s.al() < .28; s.au_mur('cadre', k, u, z + 1.95, v=-.115, sujet=s.SUJETS[suj % 12], forme='ovale' if o else 'rect', largeur=.82 if o else 1.0, hauteur=1.1 if o else 1.32); suj += 1
                    if c in 'PF' and n < 4: s.au_mur('applique', k, u + (.83 if u <= 0 else -.83), z + 1.75)
    def rez(s):
        w = face
        # NO : renard, hibou, lampe, meubles à tiroirs
        s.au_mur('cadre', 7, -2.62, 2.95, sujet='renard', largeur=1.42, hauteur=1.72); s.au_mur('cadre', 7, -.95, 2.75, sujet='effraie', forme='ovale', largeur=.72, hauteur=.98)
        s.contre('commode', 7, -3.05, taille='moyenne', graine=3); s.contre('commode', 7, -2.0, taille='grande', graine=4, grand=1.05); s.contre('commode', 7, -.78, taille='petite', graine=5)
        s.pose('cloche', w(7)(-2.15, 1.99, -.40), 300); s.pose('armillaire', w(7)(-1.72, 1.99, -.40), 300, grand=1.3); s.pose('corail', w(7)(-3.0, 1.36, -.42), 300, grand=1.2)
        s.pose('lampe', w(7)(-.72, .88, -.42), 300, grand=1.25); s.pose('livres', w(7)(-1.02, .88, -.4), 320)
        s.au_mur('applique', 7, 3.28, 1.85); s.au_mur('applique', 7, -1.55, 2.55)
        # NE : cerf, macareux
        s.au_mur('cadre', 1, -1.0, 2.55, sujet='cerf', largeur=1.34, hauteur=1.66); s.au_mur('cadre', 1, 1.02, 3.12, sujet='macareux', forme='ovale', largeur=.66, hauteur=.86)
        s.contre('commode', 1, -1.45, taille='petite', graine=6); s.contre('commode', 1, -.58, taille='petite', graine=7); s.pose('globe', w(1)(-1.5, .88, -.42), 50, grand=1.2); s.pose('horloge', w(1)(-.6, .88, -.42), 45); s.pose('bougie', w(1)(-1.0, .88, -.35), 45)
        s.au_mur('applique', 1, -2.02, 1.85); s.au_mur('applique', 1, -.08, 1.85)
        # N : fenêtres, pieuvre, dressoir
        s.fenetre(0, -2.45, 1.0, .95, 2.35, .4); s.fenetre(0, 2.45, 1.0, .95, 2.35, .4); s.au_mur('cadre', 0, 0, 2.5, sujet='pieuvre', largeur=1.1, hauteur=1.4); s.contre('commode', 0, -.5, taille='moyenne', graine=8); s.contre('commode', 0, .55, taille='moyenne', graine=9); s.pose('bateau', w(0)(.5, 1.36, -.42), 0, grand=1.3)
        s.au_mur('applique', 0, 1.35, 1.9)
        # E, SE, SO, O, S
        s.fenetre(2, -2.3, 1.0, .95, 2.35); s.niche(2, 2.5, .9, 1.0, 1.75); s.pose('ammonite', w(2)(2.5, .93, .2), 90, grand=1.6); s.au_mur('cadre', 2, .5, 2.4, sujet='heron', largeur=1.2, hauteur=1.6); s.contre('commode', 2, .5, taille='moyenne', graine=10); s.pose('bougie', w(2)(.25, 1.36, -.4), 90); s.au_mur('applique', 2, -1.1, 1.9)
        s.au_mur('cadre', 3, -2.5, 2.4, sujet='ours', largeur=1.3, hauteur=1.6); s.contre('commode', 3, -2.5, taille='petite', graine=11); s.niche(3, 2., .9, 1., 1.75); s.pose('bougie', w(3)(1.8, .93, .2), 135); s.au_mur('applique', 3, .2, 1.9); s.pose('longuevue', w(3)(-2.5, .88, -.42), 140, grand=1.2)
        s.fenetre(5, 0, .9, .95, 2.4); s.au_mur('cadre', 5, 2.3, 2.3, sujet='chat', largeur=1., hauteur=1.3); s.contre('commode', 5, -2.3, taille='grande', graine=12); s.au_mur('applique', 5, 1.2, 1.9); s.contre('commode', 5, 2.3, taille='petite', graine=13)
        s.au_mur('cadre', 6, -.1, 2.35, sujet='lievre', largeur=1.05, hauteur=1.35); s.contre('commode', 6, -.1, taille='moyenne', graine=14); s.au_mur('applique', 6, -1.7, 1.9); s.niche(6, -3.0, 1., .85, 1.6); s.pose('bougie', w(6)(-3.0, 1.03, .2), 270)
        # porche
        for d in (-1, 1): s.pose('applique', (d * 3.74, -APO - 1.03, 2.42), 0, graine=21, branches=1, grand=1.15); s.pose('applique', (d * 3.53, -APO - .82, 2.75), d * 90, graine=22, grand=1.25, branches=2)
        w = s.COTES['ouest']; s.pose('cadre', w(1.9, 2.3, -.06), -90, sujet='chat', largeur=1.1, hauteur=1.45); s.pose('applique', w(.6, 1.95, -.06), -90); s.pose('commode', w(1.9, 0, -.42), -90, taille='petite', graine=23); s.pose('plante', w(1.9, .9, -.4), -90, grand=1.2)
        w = s.COTES['est']; s.pose('cadre', w(-1.9, 2.3, -.06), 90, sujet='blaireau', largeur=1.1, hauteur=1.45); s.pose('applique', w(-.6, 1.95, -.06), 90); s.pose('commode', w(-1.9, 0, -.42), 90, taille='petite', graine=24); s.pose('horloge', w(-1.9, .88, -.4), 90, grand=1.2)
        # premiers plans de la vue d'entrée
        s.pose('fauteuil', (-4.75, -3.7, .040), 128 - 180, grand=1.1); s.pose('gueridon', (-3.75, -2.75, .040), 20, rayon=.52); s.pose('livres', (-3.85, -2.8, .78), 30, grand=1.15); s.pose('bougie', (-3.55, -2.65, .78), 0, hauteur=.16)
        s.pose('commode', (-5.35, -5.55, 0), 250, taille='grande', graine=17); s.pose('armillaire', (-5.35, -5.55, 1.90), 200, grand=1.9); s.pose('corail', (-5.1, -5.95, 1.90), 200, grand=1.2); s.pose('commode', (-4.35, -6.15, 0), 238, taille='petite', graine=18); s.pose('lampe', (-4.35, -6.15, .88), 200, grand=1.3)
        s.pose('livres', (-3.35, -4.35, .040), 60, grand=1.3, n=6, graine=31); s.pose('longuevue', (-6.15, -1.1, 0), 105, grand=2.2)
        s.pose('commode', (5.55, -3.55, 0), 72, taille='moyenne', graine=15, grand=1.18); s.pose('ammonite', (5.55, -3.55, 1.60), 20, grand=1.7); s.pose('commode', (4.85, -4.95, 0), 98, taille='petite', graine=16, grand=1.05); s.pose('bateau', (4.85, -4.95, .92), 20, grand=1.7)
        s.pose('horloge_parquet', face(0)(-1.42, 0, -.36), 0); s.pose('lutrin', (6.5, -1.3, 0), 60)
        s.pose('globe', (3.75, -5.9, 0), 20, grand=2.7); s.pose('commode', (5.35, -6.25, 0), 118, taille='grande', graine=19); s.pose('cloche', (5.35, -6.25, 1.90), 160, grand=1.35); s.pose('livres', (5.15, -5.75, 1.90), 140, graine=32); s.pose('plante', (5.6, -6.75, 1.95), 160, grand=1.5, retombee=1.1)
        # suspendus
        c, d = A(-4.55, -2.55, 9.72), A(1, 0, 0); s.pose('crocodile', c - (0, 0, .1), 0, longueur=4.0, corde=2.75)
        s.f.poutre('bois', c - d * 1.5, c + d * 1.5, .17, .2, n=4, ch=.03, tremble=.03)
        for p, c, q in (((-6.9, -.6, 2 * H - .3), 1.5, .56), ((2.3, 5.25, 4 * H - .2), 7.3, .6), ((5.45, -5.35, 2 * H - .3), 1.5, .62), ((-5.45, -5.35, 2 * H - .3), 1.5, .62), ((2.6, -3.0, 21.2), 5.8, .7)): s.pose('lustre', p, s.al(0, 40), chaine=c, rayon=q)
        # lumignons des rives : une applique sur un poteau sur deux, à chaque étage
        for n in range(0, 4):
            for i in range(8):
                if (i in (3, 4) and n < 2) or (i in (3, 7) and n in (1, 2)): continue
                if (i + n) % 2 == 0 or n == 0: d = pol(22.5 + 45 * i, RP - .18, n * H + 1.9); s.pose('applique', d, 22.5 + 45 * i, tordu=True)
        for n in (1, 2, 3):
            for k in (7, 0, 6, 3):
                if (n + k) % 2: s.pose('plante', s.rail(n, k, -.34) + face(k).n * .25 + A(0, 0, .02), 45 * k, grand=1.25, retombee=1.0)

    # ------------------------------------------------------------ autour des nouvelles vues
    def merveille(s, ident, p, az=0., grand=1., **k): s.pose('merveille', p, az, ident=ident, grand=grand, **k)
    def etoffer(s):
        """Ce que l'on découvre en s'approchant : meubles, merveilles, portraits. Rien n'est tiré au hasard du plan : les quatre premières vues ne bougent pas."""
        w, m = face, s.merveille; z1, z2, z3 = H, 2 * H, 3 * H
        # le coin du fauteuil rouge
        s.pose('tapis', (-4.3, -3.35, .030), 20, forme='rond', largeur=3.75)
        m('dragon-chauffe', (-4.12, -4.42, .045), -44, .60); m('herbier', (-4.52, -4.78, .045), -62, .52, pose=.03); m('theiere-nuage', (-3.62, -2.98, .775), -40, .85, pose=.02)
        # devant la porte ronde : le mur des portraits
        for u, z, suj, l, h, f in ((-1.63, 3.40, 'crapaud', .38, .50, 'rect'), (-.24, 3.28, 'taupe', .50, .68, 'ovale'), (-.33, 2.16, 'herisson', .36, .48, 'rect'), (3.17, 2.98, 'loutre', .74, .98, 'rect'), (1.56, 3.42, 'absent', .44, .58, 'rect')): s.au_mur('cadre', 7, u, z, sujet=suj, largeur=l, hauteur=h, forme=f, bord=.075)
        s.pose('tapis', w(7)(1.5, .030, -.72), 315 + 4, largeur=1.25, longueur=.72, graine=128); m('porte-manteau', w(7)(3.3, 0, -.50), 315 + 10); m('escargot-maison', w(7)(-.10, .0, -.42), 315 - 30, 1.15); m('f-soulier', w(7)(.42, .0, -.60), 315 + 35, .8, pose=.0)
        m('oeil-bocal', w(7)(-.50, .88, -.36), 315, .95); m('tentacule', w(7)(-3.32, 1.36, -.40), 315 - 10, .95)
        # nez à nez avec le crocodile : quelqu'un s'est posé sur son dos
        m('oiseau', (-3.72, -2.55, 7.03), 60, .8)
        # le palier des merveilles (O, 1er)
        s.pose('tapis', (-7.72, .1, z1 + .016), 90, largeur=5.8, longueur=1.15, image='chemin-h.png', graine=2, souple=True)
        s.contre('cabinet_curiosites', 6, 1.27, z1, -.34)
        s.contre('commode', 6, -1.10, z1, taille='petite', graine=41); m('meduse', w(6)(-1.28, z1 + .88, -.42), 270 + 20, 1.05); m('cristaux', w(6)(-.90, z1 + .88, -.36), 270 - 15, 1.)
        m('cochon-dinde', (-7.98, 2.86, z1 + .48), -17, 1., vues='merveilles'); s.pose('cage_oiseaux', w(7)(-.95, z1, -.52), 300, grand=.9)
        m('f-lanterne-meduse', w(7)(.0, z1 + .935, .12), 315, 1.2); m('pots', w(6)(2.55, z1 + .79, .10), 270, .9)
        # l'escalier interrompu (E, 2e)
        m('gargouille-innocente', (4.62, 1.07, z2 - 1.64), 128, .78); m('f-plumes-paon', w(2)(2.55, z2 + .935, .12), 90, 1.); m('orrery', w(1)(2.5, z2 + .935, .12), 45, 1.)
        # sous la charpente : un trois-mâts a jeté l'ancre
        s.pose('bateau', (-3.79, .0, 15.35), 78, grand=3.1, graine=51)
        # sous l'escalier : le monde d'un chat
        m('f-train', (4.72, 2.75, .005), 60, 1.25); m('f-toupie', (4.05, 1.18, .005), 20, .9); m('f-robot', (3.35, 2.75, .005), 105, .95); s.pose('livres', (5.35, .95, .0), 200, n=3, graine=61)
        # derrière le globe
        m('f-singe', (5.0, -4.72, .92), 200, 1.)
        # la fenêtre ogivale (SO, 3e)
        m('longue-vue', w(5)(1.52, z3, -.78), 150, 1.25, pose=.02); s.pose('bougie', w(5)(.80, z3 + .635, .10), 225, hauteur=.17, graine=23); s.pose('livres', w(5)(.46, z3 + .47, -.30), 215, n=3, graine=62); m('tasse-envers', w(5)(.05, z3 + .47, -.34), 225, .8, pose=.0)
        s.pose('plante', w(5)(-1.55, z3 + .55, -.25), 225, grand=1.3, retombee=.55)
    def toile_araignee(s, o, ex, ey, r, n=9, tours=11):
        """Un quart de toile tendu dans un angle : o le coin, ex et ey les deux bords."""
        if s.lod: return
        f = s.f; rg = f.alea(o); ex, ey = unit(ex), unit(ey); a = np.linspace(0, PI / 2, n); R_ = r * rg.uniform(.82, 1.08, n); D = np.cos(a)[:, None] * ex + np.sin(a)[:, None] * ey; creux = np.cross(ex, ey) * .03
        for d, q in zip(D, R_): f.tube('soie', np.array([o, o + d * q * .5 + creux, o + d * q]), .0011, 4)
        for i in range(1, tours + 1):
            t = (i / (tours + .5)) ** .85; P = []
            for j in range(n):
                P.append(o + D[j] * R_[j] * t + creux * math.sin(PI * t))
                if j < n - 1: q = (D[j] * R_[j] + D[j + 1] * R_[j + 1]) / 2; P.append(o + q * t * .955 + creux * math.sin(PI * t) - A(0, 0, .006 * t))
            f.tube('soie', np.array(P), .0008, 4)
    def desordre(s):
        """Un peu de désordre vivant : pelote, rubans, coussins, toiles d'araignée, sorcière au mur, cordages."""
        f = s.f; up = A(0, 0, 1); z1, z3 = H, 3 * H; rg = np.random.default_rng(5)
        # le piédouche de la cloche (palier des merveilles)
        f.tourne('bois_clair', A(-7.98, 2.86, z1 - .01), A((.001, 0), (.74, 0), (.76, .05), (.70, .08), (.62, .11), (.60, .19), (.66, .23), (.75, .27), (.76, .318), (.001, .318)), 64)
        # pelote et son fil, sous l'escalier
        c = A(5.15, 1.72, .125); t = np.linspace(0, 2 * PI, 25)[:-1]
        for i in range(46 if not s.lod else 5):
            n = unit(rg.normal(size=3)); x = unit(np.cross(n, (.3, .2, .9))); y = np.cross(n, x); f.tube('laine', c + .112 * (np.cos(t)[:, None] * x + np.sin(t)[:, None] * y) + n * rg.uniform(-.045, .045), .0075, 5, n, ferme=True)
        if not s.lod: q = np.linspace(0, 1, 40); f.tube('laine', np.c_[5.15 - 1.55 * q + .16 * np.sin(q * 9), 1.72 + .55 * q + .28 * np.sin(q * 6.5), np.full(40, .010)], .006, 5)
        # la sorcière : miroir bombé parmi les portraits, le sablier y brille
        R = face(7); o = (.52, 3.30); r = .185; a = np.linspace(0, .62, 9); q = r * np.sin(a) / math.sin(.62); h = r * (np.cos(a) - math.cos(.62)) / math.sin(.62)
        V, Q, loc = f._tourne(np.c_[np.maximum(q, 1e-4), h], 48 if not s.lod else 12); f.ajoute('miroir', R(o[0] + V[:, 0], o[1] + V[:, 1], -.055 - V[:, 2]), Q, None, loc)
        t = np.linspace(0, 2 * PI, 41)[:-1]
        for rr, e in ((r + .022, .026), (r + .062, .014)): f.tube('cadre', R(o[0] + rr * np.cos(t), o[1] + rr * np.sin(t), -.05), e, 8, R.n, ferme=True)
        for i in range(12 if not s.lod else 0): b = i * PI / 6; f.boule('cadre', R(o[0] + (r + .062) * math.cos(b), o[1] + (r + .062) * math.sin(b), -.055), .024, 10)
        # banc de la grande fenêtre, et ses coussins
        R = face(5); f.dalle('bois_clair', R, A((-1.24, z3 + .42), (1.24, z3 + .42), (1.24, z3 + .47), (-1.24, z3 + .47)), -.60, .0, .012); f.dalle('planche', R, A((-1.18, z3), (1.18, z3), (1.18, z3 + .42), (-1.18, z3 + .42)), -.52, -.47, .01)
        for u, v, l, e, mat, pen, tr in ((-.66, -.33, .25, .085, 'coussin', 0., .15), (-.98, -.10, .24, .095, 'velours_bleu', 1.15, -.16), (.99, -.12, .22, .09, 'coussin', 1.2, .2)):   # un à plat, deux appuyés à la fenêtre
            n_ = 20 if not s.lod else 8; x = np.linspace(-1, 1, n_); X, Y = np.meshgrid(x, x, indexing='ij'); g = np.clip((1 - X ** 4) * (1 - Y ** 4), 0, 1) ** .42; P = []
            for sg in (-1, 1): P.append(np.stack([X * l * (1 - .09 * (1 - Y ** 2)), Y * l * (1 - .09 * (1 - X ** 2)), sg * e * g], -1).reshape(-1, 3))
            i, j = np.meshgrid(np.arange(n_ - 1), np.arange(n_ - 1), indexing='ij'); Q = np.stack([i * n_ + j, (i + 1) * n_ + j, (i + 1) * n_ + j + 1, i * n_ + j + 1], -1).reshape(-1, 4); V = np.vstack(P); Q = np.vstack([Q[:, ::-1], Q + n_ * n_])
            X, Y = V[:, 0] * math.cos(tr) - V[:, 1] * math.sin(tr), V[:, 0] * math.sin(tr) + V[:, 1] * math.cos(tr); ca, sa = math.cos(pen), math.sin(pen); f.ajoute(mat, R(u + X, z3 + .47 + (e if not pen else l * 1.02) + Y * sa + V[:, 2] * ca, v + Y * ca - V[:, 2] * sa), Q, None, V)
        # le ciel peint, loin derrière la vitre claire
        if not s.lod: L, h_ = 42., 42. * 941 / 1672; zc = 14.2 - .11 * h_; s.ciel = [R(x * L / 2 + 5., zc + y * h_ / 2, 9.) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        # cordages du trois-mâts
        if not s.lod:
            for y in (-.62, .62):
                for x in (-.16, .16): f.tube('corde', np.array([A(-3.79 + x, y, 15.40), A(-3.79 + x * .5, y, 16.6), A(-3.79, y * .9, 17.55)]), .014, 6)
        # toiles d'araignée, dans des angles où l'on passe peu
        R = face(7); s.toile_araignee(R(3.62, 3.95, -.10), -R.ex, -up, .62); R = face(5); s.toile_araignee(R(3.40, z3 + 3.72, -.25), -R.ex, -up, .85); R = face(6); s.toile_araignee(R(-.52 + .03, z1 + .94 + 1.10, .34), R.ex, -up, .30, 7, 7)
        # ruban oublié sur la rambarde du palier
        if not s.lod: q = np.linspace(0, 1, 30); P = s.rail(1, 6, -.02) + A(.07, 0, 1.085); f.balaye('ruban', np.c_[P[0] + .02 * np.sin(q * 11), P[1] + .10 * np.sin(q * 5) * q, P[2] - .95 * q ** 1.15 + .03 * np.sin(q * 3)], *rect(.045, .0025, .0005), haut=(0, 1, 0), ch=0)

# ==================================================================== scène Blender
def construire(mode='reel', lod=0, argile=False, objets=True, lumiere=True):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import matieres, importlib; importlib.reload(matieres)
    h = Hall(mode, lod); h.portes(); h.porche(); h.rez(); h.etages()
    for k in range(8): h.mur(k)
    for n in range(1, 6): h.galerie(n)
    h.poteaux(); h.escaliers(); h.faisceaux(); h.sol(); h.grille(); h.voute(); h.etoffer(); h.desordre()
    M = None if lod else (matieres.argile() if argile else matieres.toutes())
    h.obs = h.f.objets(M); h.M = M
    for o in h.obs: o.lightgroup = dict(vitre='nuit', vitre_claire='nuit', ciel='nuit', vitrail='bougies', cire='bougies', fond_dore='sable', faisceau='nuit').get(o['mat'], '')
    for o in h.obs:
        if o['mat'] == 'faisceau': o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_transmission = False
    if objets: poser(h, lod); papiers(h, lod)
    if not lod: sablier(h)
    if lumiere and not lod: lumieres(h)
    return h

PORTRAITS = os.environ.get('MANOIR_PORTRAITS', '')     # dossier des portraits (<sujet>.png) ; absent : toile sombre
DECOR = os.environ.get('MANOIR_DECOR', '')             # dossier des autres peintures du hall (nuit-mer, lettres, chemin-h, portraits de plus)
_CAT = {}
def peinture(nom):
    for d in (PORTRAITS, DECOR):
        if d and os.path.exists(os.path.join(d, nom)): return os.path.join(d, nom)
def merveille(ident, pose=None):
    """Une merveille de la fabrique (merveilles_*.py), figée à l'instant `pose` : plus de clés, plus de lampes, maillages calculés."""
    import bpy, glob, importlib
    from mathutils import Matrix
    if not _CAT:
        for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'merveilles_*.py'))):
            try: _CAT.update(getattr(importlib.import_module(os.path.basename(f)[:-3]), 'MERVEILLES', {}))
            except Exception as e: print('merveilles ignorées', f, repr(e))
    e = _CAT[ident]; s = bpy.context.scene; n = e.get('images', 32); avant = set(bpy.data.objects); r = e['faire'](**e.get('k', {})); maj = e['action'](r, n) if e.get('action') else None
    t = e.get('pose', 0.) if pose is None else pose; i = 1 + t * (n if e.get('boucle', 'boucle') == 'boucle' else n - 1); s.frame_set(int(i), subframe=i - int(i))
    if maj: maj(t)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); R = bpy.data.objects.new('merveille-' + ident, None); s.collection.objects.link(R); inv = r.matrix_world.inverted(); mats = set(); garde = {R}
    for o in list(r.children_recursive):
        if o.type not in ('MESH', 'CURVE', 'FONT', 'CURVES', 'SURFACE') or o.hide_render or o.get('hors_cadre'): continue
        v = o.evaluated_get(dg); W = inv @ v.matrix_world
        if max(abs(x) for x in W.to_scale()) < 1e-3: continue
        d = o.data if o.type == 'CURVES' or (o.type == 'MESH' and not o.modifiers and not o.data.shape_keys) else bpy.data.meshes.new_from_object(v, preserve_all_data_layers=True, depsgraph=dg)
        if hasattr(d, 'vertices') and not len(d.vertices): continue
        q = bpy.data.objects.new('m-' + o.name, d); s.collection.objects.link(q); q.parent = R; q.matrix_basis = W; garde.add(q)
        for a in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow'): setattr(q, a, getattr(o, a))
        ms = [x for x in d.materials if x]; mats |= set(ms)
        if any(brille(x) for x in ms): q.lightgroup = 'bougies'
    bpy.data.batch_remove(ids=set(bpy.data.objects) - avant - garde)
    for x in mats:
        for y in (x, x.node_tree):
            if y and y.animation_data: y.animation_data_clear()
    s.frame_set(1); return R
def brille(m):
    for x in (m.node_tree.nodes if m.node_tree else ()):
        if x.type == 'EMISSION': return True
        if x.type == 'BSDF_PRINCIPLED' and (x.inputs['Emission Strength'].is_linked or x.inputs['Emission Strength'].default_value > 0) and (x.inputs['Emission Color'].is_linked or max(x.inputs['Emission Color'].default_value[:3]) > 0): return True
    return False

def poser(h, lod=0):
    """Pose les objets de la bibliothèque (objets.py, mobilier*.py, merveilles) ; les semblables partagent leurs maillages."""
    import bpy, objets as O, mobilier as MB, mobilier2 as MB2
    cache = {}; vus = {}
    HAUT_C = dict(petite=.86, moyenne=1.32, grande=1.86); MURAUX = ('cadre', 'applique', 'lustre', 'crocodile')
    M_ = [(p, p[2] + (HAUT_C[k['taille']] if nom == 'commode' else .74) * k.get('grand', 1.)) for nom, p, az, t, k in h.objets if nom in ('commode', 'gueridon')]; DESSUS = np.array([(*p[:2], z) for p, z in M_])
    for nom, p, az, tordu, k in h.objets:
        k = dict(k); grand = k.pop('grand', 1.); vues = k.pop('vues', ''); souple = k.pop('souple', False); p = p.copy(); ecart = np.hypot(*(DESSUS[:, :2] - p[:2]).T) + 9. * (np.abs(DESSUS[:, 2] - p[2]) > .30) if len(DESSUS) else np.array([]); q = None
        if nom not in MURAUX and p[2] > .5 and len(ecart) and ecart.min() < .62:   # posé exactement sur le meuble
            i = ecart.argmin(); p[2] = DESSUS[i, 2]
            if p[2] > 3.: b = M_[i][0]; q = gauchir(b) + p - b
        if 'sujet' in k: k['image'] = peinture(k.pop('sujet') + '.png')
        elif 'image' in k: k['image'] = peinture(k['image'])
        vus[nom] = vus.get(nom, 0) + 1
        if 'graine' not in k and nom in ('applique', 'bougie', 'plante', 'livres', 'lustre'): k['graine'] = 20 + vus[nom] % (4 if nom != 'lustre' else 9)
        cle = (nom, tuple(sorted((a, str(b)) for a, b in k.items()))); q = q if q is not None else gauchir(p) if tordu else p; rz = -math.radians(az)
        try:
            if cle in cache: r = O.copier(cache[cle], tuple(q), rz, grand)
            else: r = merveille(**k) if nom == 'merveille' else getattr(next(m for m in (O, MB, MB2) if hasattr(m, nom)), nom)(**k); cache[cle] = r; r.location = q; r.rotation_euler = (0, 0, rz); r.scale = (grand,) * 3
        except Exception as e: print('objet', nom, k, repr(e)); continue
        r['bibelot'] = k.get('ident', nom)
        if nom == 'globe' and grand > 2. and not lod: globe_fin(r)
        for o in r.children_recursive if vues else (): o['vues'] = vues
        if souple:      # un tapis suit le plancher gauchi
            r.location = p; bpy.context.view_layer.update()
            for o in r.children_recursive:
                if o.type == 'MESH': W = np.array(o.matrix_world); I_ = np.linalg.inv(W); c = np.empty(len(o.data.vertices) * 3, 'f4'); o.data.vertices.foreach_get('co', c); c = gauchir(c.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]); o.data.vertices.foreach_set('co', (c @ I_[:3, :3].T + I_[:3, 3]).astype('f4').ravel()); o.data.update()
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o.type == 'EMPTY' and o.name.startswith('flamme'): h.flammes.append(dict(p=np.array(o.matrix_world.translation), t=float(o.get('taille', .05)) * o.matrix_world.to_scale()[2], g=o.get('groupe', 'bougies')))
        elif o.type == 'MESH' and not o.lightgroup and not lod and o not in h.obs and any(m and brille(m) for m in o.data.materials): o.lightgroup = 'bougies'

def globe_fin(r, rayon=.20, graine=15, nu=900, nv=520):
    """Le grand globe se regarde de tout près (vue `globe`) : la même terre que objets.globe, maille par maille dix fois plus fine, côtes et méridiens nets."""
    import random, objets as O, objets_matieres as OM
    from mathutils import Vector, Euler, noise
    vieux = next(o for o in r.children_recursive if o.name.startswith('sphere') and len(o.data.vertices) > 2000); g = random.Random(graine); dec = Vector((g.uniform(0, 20), g.uniform(0, 20), 3)); c = Vector((0, 0, .17 + rayon * 1.14)); inc = Euler((0, math.radians(23), 0)).to_matrix(); v, col = [], []; V = Vector
    or_, cote, mer, fond = V((.62, .40, .13)), V((.80, .64, .33)), V((.045, .11, .11)), V((.022, .060, .068))
    for j in range(nv + 1):
        ph = -PI / 2 + PI * j / nv
        for i in range(nu):
            th = 2 * PI * i / nu; d = V((math.cos(ph) * math.cos(th), math.cos(ph) * math.sin(th), math.sin(ph))); n = noise.fractal(d * 1.9 + dec, .9, 2., 8); q = noise.fractal(d * 9. + dec, .8, 2., 4)
            if n > .08: k = V((.50, .30, .09)).lerp(V((.17, .16, .05)), min(1, (n - .08) * 2.2)) * (1 + .35 * q)
            elif n > .055: k = cote * (1 + .2 * q)
            elif n > .045: k = V((.10, .05, .02))
            else: k = mer.lerp(fond, min(1, max(0, (.03 - n) * 2.5))) * (1 + .3 * q) if (n * 26) % 1 > .10 or n < -.20 else mer * 1.7     # lignes d'eau le long des côtes
            e = min(abs(math.remainder(ph, PI / 8)), abs(math.remainder(th, PI / 6)) * math.cos(ph)); k = k.lerp(or_, .75 * max(0, 1 - e / .0065)) if e < .0065 else k
            v.append(c + inc @ (d * rayon * (1 + min(.10, max(0, n - .05)) * .03 + .0006 * q))); col.append(k)
    f = [(j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i) for j in range(nv) for i in range(nu)]
    o = O._maille('sphere', v, f, OM.peint('globe', .3, .1, 40, .7), r, angle=80, col=col); o.matrix_basis = vieux.matrix_basis.copy(); import bpy; bpy.data.objects.remove(vieux)

# lettres et enveloppes : (x, y, z, azimut, taille, morceau de la peinture) ; morceaux : (u0, v0, u1, v1), v vers le haut
MORCEAUX = dict(feuille=(.27, .34, .60, .72), pli=(.035, .03, .225, .30), cachet=(.72, .36, .90, .60), timbre=(.745, .70, .99, .97))
LETTRES = [(-3.45, -4.72, .052, 20, .20, 'feuille'), (-3.25, -4.45, .052, 75, .15, 'cachet'), (-4.95, -5.1, .050, -30, .19, 'pli'),
           *[(*face(7)(u, z, v), a, t, m) for u, z, v, a, t, m in ((1.1, .050, -.55, 30, .17, 'timbre'), (1.5, .052, -.95, -20, .20, 'feuille'), (2.0, .052, -.62, 80, .16, 'cachet'), (2.35, .018, -1.05, 10, .17, 'pli'), (.7, .018, -1.25, 130, .2, 'feuille'))],
           (4.35, .30, .016, 40, .18, 'timbre'), (4.6, .55, .018, 110, .2, 'feuille'), (4.25, -6.35, .018, 70, .2, 'feuille'), (4.0, -6.75, .016, 15, .17, 'pli'), (-7.4, -1.35, 4.24, 20, .2, 'feuille'), (-7.1, -.75, 4.24, 100, .17, 'cachet')]
def papiers(h, lod=0):
    """Courrier tombé çà et là, et le ciel peint derrière la grande fenêtre."""
    import bpy, matieres as m
    if lod or not peinture('lettres.png'): return
    V, F, UV = [], [], []; n = 7
    for x, y, z, az, t, mo in LETTRES:
        a = math.radians(-az); u0, v0, u1, v1 = MORCEAUX[mo]; r = (v1 - v0) * 1024 / ((u1 - u0) * 1536); g = Forge.alea((x, y, t)); k = g.uniform(.2, 1.); b = len(V); i, j = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n), indexing='ij')
        X, Y = i * t / 2, j * t / 2 * r; Z = .004 + .10 * t * k * np.clip(i * .8 + j * .5 - .35, 0, 2) ** 2 + .003 * np.cos(i * 4 + j * 3)
        V += gauchir(np.stack([x + X * math.cos(a) - Y * math.sin(a), y + X * math.sin(a) + Y * math.cos(a), z + Z], -1).reshape(-1, 3)).tolist(); UV += np.stack([u0 + (i + 1) / 2 * (u1 - u0), v0 + (j + 1) / 2 * (v1 - v0)], -1).reshape(-1, 2).tolist()
        F += [(b + p * n + q, b + (p + 1) * n + q, b + (p + 1) * n + q + 1, b + p * n + q + 1) for p in range(n - 1) for q in range(n - 1)]
    def pose(nom, V, F, UV, mat, lg=''):
        me = bpy.data.meshes.new(nom); me.from_pydata(V, [], F); uv = me.uv_layers.new(name='uv'); uv.data.foreach_set('uv', np.array([UV[i] for f in F for i in f], 'f4').ravel()); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.materials.append(mat); o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); o.lightgroup = lg; return o
    p = m.image('lettres', peinture('lettres.png'), .8); p.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = 0.; pose('lettres', V, F, UV, p)
    if peinture('nuit-mer.png'): o = pose('ciel', [tuple(v) for v in h.ciel], [(0, 1, 2, 3)], [(0, 0), (1, 0), (1, 1), (0, 1)], m.ciel('ciel', peinture('nuit-mer.png')), 'nuit'); o.visible_shadow = o.visible_diffuse = False

def donnees_sablier():
    """Le sablier de l'appareil, calculé par ses propres fichiers (mr-tas.js, mr-laiton.js) : verre, sable de départ, monture."""
    import subprocess, tempfile, json
    f = os.path.join(tempfile.gettempdir(), f'sablier-{os.getpid()}.json'); subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sablier.cjs'), f], check=True); d = json.load(open(f)); os.remove(f); return d
def en_place(p):
    """Repère du verre (axe Y, col à 0, bras sur X) -> Blender : bras à l'azimut 60°, col à 6,8 m."""
    p = np.asarray(p, float).reshape(-1, 3); x = pol(60, 1); z = np.cross(x, (0, 0, 1)); return p[:, :1] * x + p[:, 2:] * z + A(0, 0, 1) * (p[:, 1:2] + 6.8)
def sablier(h):
    """Doublure du sablier : elle éclaire et se reflète, la caméra ne la voit pas (le vrai vit dans l'appareil)."""
    import bpy, matieres as m
    d = h.verre = donnees_sablier(); f = Forge(0); col = A(0, 0, 6.8); f.tourne('verre', col, d['verre'], 72); ray = lambda y: np.interp(y, [q[1] for q in d['verre']], [q[0] for q in d['verre']]) - d['epais']
    hs = np.array(d['haut']); hb = np.array(d['bas']); ys = hs[-1, 1]; y = np.linspace(.0, 1, 30); lim = max(q for q in np.linspace(.2, 6, 200) if q < np.interp(ray(q), hs[:, 0], hs[:, 1]))
    f.tourne('sable', col, np.vstack([np.c_[ray(y * lim), y * lim], [q for q in hs[::-1] if q[0] < ray(lim)], (.001, hs[0, 1])]), 48)
    yb = -d['bout'] + hb[:, 1]; f.tourne('sable', col, np.vstack([[(ray(q), q) for q in np.linspace(-d['bout'], -d['bout'] + .12, 4)], [(a, b) for a, b in zip(hb[::-1, 0], yb[::-1]) if a < 1.05], (.001, yb[0])]), 48)
    f.tourne('filet', col, A((.035, -d['bout'] + hb[0, 1]), (.04, -2.5), (.07, .05)), 10)
    for nom in ('tournant', 'fixe'): f.ajoute('monture', en_place(d[nom]['pos']), None, np.array(d[nom]['ind']).reshape(-1, 3))
    M = dict(verre=m.verre_mince(), sable=m.lueur('sable', (1., .40, .055), 1.), filet=m.lueur('filet', (1., .46, .08), 12.), monture=m.laiton('laiton_s')); h.sablier = f.objets(M, False, 'sablier')
    for o in h.sablier:
        o.lightgroup = 'sable' if o['mat'] in ('sable', 'filet') else ''; o.visible_camera = False
        if o['mat'] == 'verre': o.visible_shadow = False

def balaye_par_le_sablier(P, d, marge=.0):
    """Vrai pour les points que la monture heurterait en tournant."""
    V = np.array(d['tournant']['pos']).reshape(-1, 3); a = np.abs(V[:, 0]); ro = np.hypot(V[:, 1], V[:, 2]); b = np.linspace(0, a.max() + 1e-6, 90); m = np.zeros(91); np.maximum.at(m, np.searchsorted(b, a), ro); m = np.maximum(m, np.maximum(np.roll(m, 1), np.roll(m, -1)))
    P = np.asarray(P, float); x, q = pol(60, 1), pol(330, 1); i = np.searchsorted(b, np.abs(P @ x)); r_ = np.hypot(P @ q, P[:, 2] - 6.8); return (np.abs(P @ x) < b[-1] + marge) & (r_ < np.where(i < 91, m[np.minimum(i, 90)], 0) + marge) & (P[:, 2] > .16)

def lampe(nom, type, p, e, col, groupe, vers=None, **k):
    import bpy
    from mathutils import Vector
    L = bpy.data.lights.new(nom, type); L.energy = e; L.color = col
    for a, v in k.items(): setattr(L, a, v)
    o = bpy.data.objects.new(nom, L); bpy.context.scene.collection.objects.link(o); o.location = p; o.lightgroup = groupe
    if vers is not None: o.rotation_euler = Vector(vers).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = False; return o

# réglages de lumière (watts Blender)
REG = dict(nuit=17., lanterneau=430., bougie=39., lustre=34., lampe=115., cadre=9., sable=640., monde=.010)
def lumieres(h, reg=None):
    import bpy
    r = dict(REG, **(reg or {})); s = bpy.context.scene; vl = s.view_layers[0]
    for g in ('nuit', 'bougies', 'sable', 'lampe'): vl.lightgroups.add(name=g)
    for o in list(s.objects):
        if o.type == 'LIGHT':       # lampes livrées avec les objets : on garde la place, on règle la force
            g = o.lightgroup; o.visible_camera = False
            if g == 'lampe': o.data.energy = r['lampe']
            else: o.data.energy = r['lustre'] if o.parent and 'lustre' in o.parent.name else r['bougie']; o.data.shadow_soft_size = .035; o.data.color = (1., .47, .13)
    for f in h.feux:
        if f['type'] == 'fenetre': R = f['R']; lampe('nuit', 'AREA', gauchir(R(f['u'], f['z'], -.16)), r['nuit'] * f['w'] * f['h'], (.13, .54, .90), 'nuit', -R.n + A(0, 0, -.35), shape='RECTANGLE', size=f['w'] * .8, size_y=f['h'] * .8)
        elif f['type'] == 'lanterneau': lampe('nuit_haut', 'AREA', f['p'], r['lanterneau'], (.12, .50, .88), 'nuit', (0, 0, -1), shape='DISK', size=4.)
    lampe('sable_bas', 'AREA', (0, 0, .06), r['sable'] * .5, (1., .50, .12), 'sable', (0, 0, 1), shape='DISK', size=3.2)
    lampe('sable_col', 'POINT', (0, 0, 6.2), r['sable'] * .6, (1., .52, .14), 'sable', shadow_soft_size=.25); lampe('sable_ventre', 'POINT', (0, 0, 2.2), r['sable'] * .9, (1., .50, .12), 'sable', shadow_soft_size=.4)
    lampe('sable_haut', 'POINT', (0, 0, 9.), r['sable'] * .7, (1., .52, .14), 'sable', shadow_soft_size=.9)
    lampe('bougies_croco', 'POINT', (-3.75, -4.2, 5.9), 60., (1., .50, .16), 'bougies', shadow_soft_size=.35); lampe('bougies_arche', 'POINT', (0, -10.6, 5.6), 45., (1., .48, .14), 'bougies', shadow_soft_size=.5)   # deux renforts, sans flamme
    for nom, p, az, tordu, k in h.objets:
        if nom == 'cadre': n = pol(az, 1); lampe('bougies_cadre', 'AREA', gauchir(p) - n * .55 + A(0, 0, k['hauteur'] * .5 + .35), r['cadre'] * k['hauteur'], (1., .58, .26), 'bougies', n * .62 - A(0, 0, .78), shape='RECTANGLE', size=k['largeur'] * .8, size_y=.12)
    lampe('bougies_tapis', 'POINT', (-3.9, -4.3, 2.5), 45., (1., .52, .18), 'bougies', shadow_soft_size=.3); lampe('bougies_droite', 'POINT', (4.1, -4.9, 2.6), 45., (1., .52, .18), 'bougies', shadow_soft_size=.3)
    lampe('bougies_cloche', 'AREA', (-7.35, 1.75, H + 2.75), 11., (1., .60, .28), 'bougies', (-.55, 1.1, -1.75), shape='DISK', size=.35)   # le cochon-dinde sous sa cloche
    w = bpy.data.worlds.new('nuit'); s.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.10, .32, .60, 1); b.inputs[1].default_value = r['monde']; w.lightgroup = 'nuit'

def camera(vue, pano=True, fov=78., pos=None, az=None, el=None):
    """Caméra d'une vue. Panorama : 150° x 84°, centré sur le regard (sphère inclinée avec la caméra)."""
    import bpy
    v = dict(VUES.get(vue, {})); s = bpy.context.scene; c = bpy.data.objects.get('cam') or bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    if not c.users_collection: s.collection.objects.link(c)
    c.location = pos or v['pos']; az = v['az'] if az is None else az; el = v['el'] if el is None else el
    c.rotation_mode = 'XYZ'; c.rotation_euler = (math.radians(90 + el), 0, -math.radians(az)); d = c.data; d.clip_start = .02; d.clip_end = 200; s.camera = c
    if pano:
        d.type = 'PANO'; d.panorama_type = 'EQUIRECTANGULAR'; d.longitude_min, d.longitude_max = -math.radians(75), math.radians(75); d.latitude_min, d.latitude_max = -math.radians(42), math.radians(42)
    else: d.type = 'PERSP'; d.sensor_fit = 'HORIZONTAL'; d.angle = math.radians(fov)
    return c

def projeter(p, vue):
    """Point (Blender) -> (x, y) dans le panorama, en fraction 0..1 depuis le coin haut gauche."""
    v = VUES[vue]; d = unit(np.asarray(p, float) - A(*v['pos'])); a, e = math.radians(v['az']), math.radians(v['el'])
    av = A(math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)); dr = A(math.cos(a), -math.sin(a), 0); ht = np.cross(dr, av)
    return (math.degrees(math.atan2(d @ dr, d @ av)) + 75) / 150, (42 - math.degrees(math.asin(d @ ht))) / 84
