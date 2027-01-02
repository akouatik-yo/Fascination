"""La grande bibliothèque : tour de livres et salle des cartes. `construire(reve=False, lod=0, argile=False)` bâtit la scène ; lod=1 : géométrie simplifiée (decor.glb).
Repère : X est, Y nord, Z haut, mètres, origine au centre de la mosaïque. Seize travées de 22,5° : k = 0 au nord, puis vers l'est ; la porte du hall est au sud-est (k = 6).
Images par BIBLIO_IMAGES ; absentes, un parchemin nu les remplace. Rendus : bibliotheque_outils.py."""
import sys, os, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge import Forge, Repere, A, unit, gauchir, rect, coupe
import hall
from hall import pol, ogive, plein, rond, carre, large
import bibliotheque_outils as T
PI = np.pi; UP = A(0, 0, 1)
AV, MUR, RB = 9.36, 9.74, 7.65                 # devant des rayons, mur de pierre, garde-corps
Z = [0., 4.5, 8.2, 11.8]; LIBRE = [4.08, 3.30, 3.22, 3.10]; CORN = 15.1; RSOL = 4.9
ESC = 343.                                      # azimut de l'escalier en colimaçon
VUES = dict(
    entree=dict(pos=(5.95, -5.55, 1.7), az=312, el=13, champ=48), cartes=dict(pos=(-3.05, .45, 1.95), az=280, el=-1, champ=49), blanche=dict(pos=(-4.95, 2.05, 1.5), az=292.5, el=6, champ=46),
    fichier=dict(pos=(-5.25, -2.17, 1.5), az=247.5, el=7, champ=42), herbier=dict(pos=(-.95, -3.15, 1.42), az=212, el=-7, champ=47), graveur=dict(pos=(3.55, 3.05, 1.55), az=46, el=2, champ=47),
    cherche=dict(pos=(1.35, -5.75, 1.62), az=168, el=-9, champ=45), chat=dict(pos=(-3.50, 5.42, .36), az=151, el=9, champ=48), passage=dict(pos=(-5.17, 5.24, 1.66), az=314, el=-7, champ=48),
    galerie=dict(pos=(4.45, -5.65, 13.55), az=322, el=-57, champ=50), nid=dict(pos=(3.25, -8.10, 13.32), az=337, el=9, champ=50), coursive=dict(pos=(-6.05, -5.25, 6.2), az=325, el=2, champ=49),
    kraken=dict(pos=(-7.14, -.02, 2.0), az=270, el=9, champ=46), abysses=dict(pos=(-7.26, -.22, 6.3), az=282, el=1, champ=48))
PLACES = dict(entree=((5.6, -5.2, .02), 'Revenir vers la porte'), cartes=((-3.05, .45, .02), 'La salle des cartes'), blanche=((-4.95, 2.05, .02), 'Devant la carte blanche'), fichier=((-5.25, -2.17, .02), 'Le fichier des savoirs'),
    herbier=((-.95, -3.15, .02), 'L’herbier géant'), graveur=((3.55, 3.05, .02), 'La machine à rosaces'), cherche=((1.35, -5.75, .02), 'Le pupitre à la loupe'), chat=((-3.5, 5.42, .02), 'À hauteur de chat'),
    passage=((-5.17, 5.24, .02), 'Derrière les livres'), galerie=((6.3, -6.0, 11.82), 'Tout en haut'), nid=((3.35, -8.35, 11.82), 'Sous la voûte'), coursive=((-6.3, -5.5, 4.52), 'La première galerie'), kraken=((-7.14, -.02, .02), 'Tout près du kraken'), abysses=((-8.3, -.2, 4.52), 'Au bord des abysses'))
LIENS = [('entree', 'cartes'), ('entree', 'graveur'), ('entree', 'cherche'), ('entree', 'chat'), ('cartes', 'blanche'), ('cartes', 'fichier'), ('cartes', 'passage'), ('blanche', 'passage'), ('blanche', 'coursive'), ('fichier', 'herbier'), ('fichier', 'coursive'), ('herbier', 'cherche'),
         ('graveur', 'chat'), ('graveur', 'herbier'), ('chat', 'passage'), ('coursive', 'galerie'), ('coursive', 'nid'), ('galerie', 'nid'), ('entree', 'galerie'), ('cartes', 'kraken'), ('blanche', 'kraken'), ('fichier', 'kraken'), ('coursive', 'abysses'), ('galerie', 'abysses')]
def voisins(v): return [b if a == v else a for a, b in LIENS if v in (a, b)]
# ce que porte chaque travée : L livres, C carte, F grande fenêtre, f lancette, P porte, X passage, T tiroirs
PROG = ['FFFCCLPLCLLTCCXL', '...LCLLLCCLCCCLL', 'LLLLLLLCLLLLLLCL', 'LfLLLfLLLfLLLfLL']
CARTES = {(0, 3): ('tortue', 3.0, 2.0), (0, 4): ('encre', 3.1, 2.07), (0, 8): ('vents', 2.62, 2.62), (0, 12): ('kraken', 3.15, 2.1), (0, 13): ('blanche', 3.15, 2.1),
          (1, 4): ('serpent', 2.6, 1.73), (1, 8): ('horloges', 2.7, 1.8), (1, 9): ('foret', 2.1, 2.1), (1, 11): ('labyrinthe', 1.72, 2.58), (1, 12): ('abysses', 2.85, 1.9), (1, 13): ('iles', 2.85, 1.9), (2, 7): ('chat', 1.5, 2.25), (2, 14): ('nuages', 1.95, 1.3)}
VOILES = [('ville', 209., 8.02, 1.85, 2.78), ('serpent', 329., 8.02, 2.7, 1.8), ('dormeurs', 101., 8.02, 2.7, 1.8)]
NEUVES = ('kraken', 'iles', 'vents', 'encre', 'labyrinthe', 'foret', 'abysses')       # déjà patinées ; les autres le sont par la matière
REVES = ('iles', 'abysses', 'kraken', 'labyrinthe', 'dormeurs')        # cartes qui peuvent avoir une variante de rêve : carte-<nom>-reve.png
MODULES = ('phare eau abysses artifice sable murmuration refuge fourmiliere lucioles ruche arachnofolies feu lave cymatique iles sirop cherche herbier graveur kaleidoscope resonance lumiere sillage lutherie '
           'aquareve lois paillasse blob ferrofluide cristal chaos auberge bulles fracas badaboum patatras maladroits grenier rouages asteria nimbus egide mycelium - - - - -').split()

def face(k, apo=AV):
    a = math.radians(22.5 * k); n = A(math.sin(a), math.cos(a), 0); return Repere(n * apo, A(math.cos(a), -math.sin(a), 0), UP, n)
def table(z): return Repere(A(0, 0, z), A(1, 0, 0), A(0, 1, 0), UP)
def boite(u0, z0, u1, z1): return A((u0, z0), (u1, z0), (u1, z1), (u0, z1))
def etoile(r, n=8, creux=.4, a0=PI / 2): return np.array([(q * math.cos(a), q * math.sin(a)) for i in range(2 * n) for a, q in ((a0 + i * PI / n, r if i % 2 == 0 else r * creux),)])

class Biblio(hall.Hall):
    def __init__(s, reve=False, lod=0): super().__init__('reve' if reve else 'reel', lod); s.reve = reve; s.toiles, s.spots, s.meubles = [], [], []; s.contours = {}        # contours : (meuble, objet) -> points, repère du meuble

    # ------------------------------------------------------------ rayonnages
    def casier(s, R, w, zb, zt, pas=.385, arc=None, graine=0, loin=False, prof=.30):
        """Étagères pleines de livres entre -w et w ; `arc(u)` : dessous de l'arcade."""
        f = s.f; lim = arc or (lambda u: zt); n = max(1, int(round((lim(0) - .12 - zb) / pas))); dz = (lim(0) - .12 - zb) / n if not arc else pas
        f.dalle('fond', R, boite(-w, zb, w, lim(0) + .02), prof + .02, prof + .06, .004)
        for d in (-1, 1): f.poutre('bois', R(d * (w + .025), zb, prof / 2), R(d * (w + .025), zt if not arc else lim(d * w) + .1, prof / 2), .05, prof, R.n, .01)
        z = zb; i = 0
        while z + .17 < lim(0):
            if i: f.poutre('bois', R(-w, z - .02, prof / 2 + .01), R(w, z - .02, prof / 2 + .01), prof, .04, ch=.008); f.poutre('bois_clair', R(-w, z - .02, .0), R(w, z - .02, .0), .022, .05, ch=.007) if not s.lod else None
            T.rang(f, R, -w + .01, w - .01, z, lambda u, z=z: min(dz - .05, lim(u) - z - .012), .035, prof - .06, graine=(graine, i)); z += dz; i += 1
    def rayonnage(s, k, n, R=None):
        """Travée de livres sous son arcade de bois."""
        f = s.f; R = R or face(k); z0, zt = Z[n], Z[n] + LIBRE[n]; w = 1.60; zb = z0 + (.66 if n == 0 else .30); za = zt - .20; zs = za - .46
        arc = lambda u: zs + (za - zs) * math.sqrt(max(0., 1 - (u / w) ** 2)) if abs(u) < w else zs
        s.casier(R, w, zb, zt, .385 if n == 0 else .372, arc, k * 7 + n, n > 1); s.arcade(R, w, z0, zb, zs, za, zt, n)
    def arcade(s, R, w, z0, zb, zs, za, zt, n):
        f = s.f; t = np.linspace(0, PI, 17 if not s.lod else 7); c = np.c_[w * np.cos(t), zs + (za - zs) * np.sin(t)]; e = w + .24
        f.plan('bois', R, np.vstack([[(e, zs)], c, [(-e, zs), (-e, zt), (e, zt)]]), (), -.012)
        if not s.lod:
            f.bande('bois_clair', R, c, -.012, .07); f.tube('bois_clair', R(c[:, 0], c[:, 1], -.02), .030, 7, R.n); f.tube('cadre', R(c[:, 0] * 1.035, zs + (c[:, 1] - zs) * 1.09, -.016), .010, 5, R.n)
            for d in (-1, 1): f.tourne('cadre', R(d * (w - .06), zt - .20, -.012), A((.10, 0), (.11, .012), (.085, .02), (.05, .016), (.045, .034), (.001, .04)), 14, -R.n)
            f.tourne('bois_clair', R(0, za + .035, -.02), A((.085, 0), (.09, .03), (.05, .05), (.06, .075), (.001, .09)), 10, -R.n)
        # soubassement : trois vantaux à pointe de diamant ; simple plinthe aux étages
        f.dalle('bois', R, boite(-e, z0, e, z0 + .10), -.075, .30, .02)
        if n: f.dalle('planche', R, boite(-e, z0 + .08, e, zb), -.01, .3, .01); f.poutre('bois_clair', R(-e, zb - .02, .0), R(e, zb - .02, .0), .07, .05); return
        f.dalle('planche', R, boite(-e, z0 + .08, e, zb - .03), -.03, .3, .01); f.poutre('bois_clair', R(-e, zb - .025, -.02), R(e, zb - .025, -.02), .16, .055, ch=.014)
        if s.lod: return
        for i in range(3):
            u = (i - 1) * 2 * e / 3.02; b = e / 3 - .05; f.dalle('bois', R, boite(u - b, z0 + .14, u + b, zb - .09), -.052, -.02, .016); f.dalle('bois_clair', R, boite(u - b + .07, z0 + .20, u + b - .07, zb - .15), -.072, -.04, .03); f.boule('laiton', R(u, (z0 + zb) / 2 + .02, -.085), .020, 8)
    def pilastre_mur(s, a, z0, zt, mat='bois', l=.40):
        """Pilastre entre deux travées : base, fût à cannelures, chapiteau à feuilles, rosette."""
        f = s.f; n = pol(a, 1); ex = A(n[1], -n[0], 0); R = Repere(n * 9.33, ex, UP, n); m2 = 'bois_clair' if mat == 'bois' else mat
        f.poutre(mat, R(0, z0, .15), R(0, zt, .15), l, .36, n, .02)
        if s.lod: return
        for h0, h1, x, v in ((0, .30, .06, .05), (.30, .36, .03, .03), (zt - z0 - .46, zt - z0 - .41, .03, .03), (zt - z0 - .16, zt - z0 - .06, .07, .07), (zt - z0 - .06, zt - z0, .12, .12)): f.poutre(m2, R(0, z0 + h0, .13 - v / 2), R(0, z0 + h1, .13 - v / 2), l + 2 * x, .36 + v, n, .014)
        for u in (-.10, 0, .10): f.tube(m2, R([u, u], [z0 + .44, zt - .50], [-.03, -.03]), .026, 8, n)
        for u, z, r in ((-.10, zt - .28, .07), (0, zt - .30, .09), (.10, zt - .28, .07)): f.boule('cadre', R(u, z, -.05), r * .8, 10, 1.5)
        f.tourne('cadre', R(0, z0 + .17, -.085), A((.07, 0), (.075, .012), (.05, .02), (.03, .016), (.028, .034), (.001, .04)), 12, -n)

    # ------------------------------------------------------------ cartes
    def image(s, nom):
        if nom is None: return None
        if s.reve and nom in REVES and T.chemin(f'carte-{nom}-reve.png'): return f'carte-{nom}-reve.png'
        return f'carte-{nom}.png'
    def patine(s, nom): return 0. if nom in NEUVES else .7 if nom == 'blanche' else .8
    def toile(s, nom, image, V, F, UV, **k): s.toiles.append((nom, image, V, F, UV, k))
    def carte_cadre(s, R, u, z, l, h, nom, forme='rect', lampe=True, bord=.15, penche=0., force=1.):
        """Grande carte encadrée d'or et de bois, sa petite lampe au-dessus."""
        f = s.f; Q = R.penche(u, z, penche); a, b = l / 2, h / 2; rg = f.alea((u, z, l))
        if forme == 'rond':
            t = np.linspace(0, 2 * PI, 65)[:-1]; fn = lambda p, q: Q((p * 2 - 1) * a, (q * 2 - 1) * a, -.045)
            r, th = np.meshgrid(np.linspace(0, 1, 9), np.linspace(0, 2 * PI, 49), indexing='ij'); V = Q(r * np.cos(th) * a, r * np.sin(th) * a, -.045).reshape(-1, 3); i, j = np.meshgrid(np.arange(8), np.arange(48), indexing='ij'); F = np.stack([i * 49 + j, (i + 1) * 49 + j, (i + 1) * 49 + j + 1, i * 49 + j + 1], -1).reshape(-1, 4); UV = np.stack([.5 + r * np.cos(th) * .5, .5 + r * np.sin(th) * .5], -1).reshape(-1, 2)
            for rr, e, m in ((a + .02, .035, 'cadre'), (a + .085, .060, 'bois'), (a + .15, .032, 'cadre')): f.tube(m, Q(rr * np.cos(t), rr * np.sin(t), -.05), e, 10 if not s.lod else 5, R.n, ferme=True)
            for i in range(16 if not s.lod else 0): t_ = i * PI / 8; f.boule('cadre', Q((a + .085) * math.cos(t_), (a + .085) * math.sin(t_), -.115), .030 if i % 4 else .055, 10)
        else:
            fn = lambda p, q: Q((p * 2 - 1) * a, (q * 2 - 1) * b, -.040 - .012 * np.sin(p * 7 + rg.uniform(0, 6)) * np.sin(q * 5 + 1) * np.sin(PI * p) * np.sin(PI * q)); V, F, UV = T.grille(fn, 14, 10)
            e = bord
            for d in (-1, 1):       # montants et traverses : bois mouluré, filet d'or, perles
                for p0, p1, hh in ((Q(-a - e, d * (b + e / 2), -.05), Q(a + e, d * (b + e / 2), -.05), R.n), (Q(d * (a + e / 2), -b, -.05), Q(d * (a + e / 2), b, -.05), R.n)):
                    f.poutre('bois', p0, p1, e, .09, hh, .022)
                if s.lod: continue
                for x, m, r in ((.018, 'cadre', .024), (e - .018, 'cadre', .020)):
                    f.tube(m, Q([-a - x, a + x], [d * (b + x)] * 2, -.098), r, 8, R.n); f.tube(m, Q([d * (a + x)] * 2, [-b - x, b + x], -.098), r, 8, R.n)
            if not s.lod:
                for d in (-1, 1):
                    for g in (-1, 1): c = Q(d * (a + e / 2), g * (b + e / 2), -.09); f.tourne('cadre', c, A((.095, 0), (.105, .02), (.07, .035), (.05, .03), (.052, .055), (.03, .07), (.001, .075)) * (e / .15), 16, -R.n)
                for g in (-1, 1):       # fronton et coquille
                    for i in range(-3, 4): th = i * .33; f.tube('cadre', Q([0, .17 * math.sin(th)], [g * (b + e * .55), g * (b + e * .55 + .17 * math.cos(th) * (1 if g > 0 else .7))], [-.10, -.075]), .026, 7, R.n)
                    f.boule('cadre', Q(0, g * (b + e * .6), -.12), .042, 12)
        s.toile(f'carte-{nom}', s.image(nom), V, F, UV, patine=s.patine(nom))
        if lampe:
            zt = b + bord + .13 if forme != 'rond' else a + .34; L_ = min(l * .42, 1.0)
            if not s.lod:
                for d in (-1, 1): f.tube('laiton', np.array([Q(d * L_ * .3, zt - .12, -.06), Q(d * L_ * .3, zt + .03, -.10), Q(d * L_ * .3, zt + .05, -.26), Q(d * L_ * .3, zt, -.32)]), .009, 6, R.ex)
                f.tube('laiton', Q([-L_ / 2, L_ / 2], [zt + .012] * 2, [-.335] * 2), .030, 10, R.n); f.tube('ampoule', Q([-L_ / 2 + .02, L_ / 2 - .02], [zt - .008] * 2, [-.328] * 2), .018, 8, R.n)
            s.spots.append(dict(p=Q(0, zt - .03, -.42), vers=Q(0, -b * .28, .0) - Q(0, zt - .03, -.42), w=L_, e=7.5 * l * h * force, c=(1., .74, .44)))
    def baie_carte(s, k, n, nom, l, h):
        """Travée tendue d'étoffe sombre, lambris bas, la carte au milieu."""
        f = s.f; R = face(k); z0, zt = Z[n], Z[n] + LIBRE[n]; e = 1.86; zl = z0 + (.92 if n == 0 else .46)
        f.dalle('tenture', R, boite(-e, zl, e, zt), .03, .09, .002); f.dalle('planche', R, boite(-e, z0, e, zl), -.0, .09, .01); f.dalle('bois', R, boite(-e, z0, e, z0 + .13), -.055, .05, .02); f.poutre('bois_clair', R(-e, zl, -.02), R(e, zl, -.02), .11, .06, ch=.014); f.poutre('bois', R(-e, zt - .07, .0), R(e, zt - .07, .0), .12, .15, ch=.02)
        if not s.lod:
            m = 5
            for i in range(m): u = (i - (m - 1) / 2) * 2 * 1.62 / m; b = 1.62 / m - .035; f.dalle('bois', R, boite(u - b, z0 + .18, u + b, zl - .07), -.022, .0, .012); f.dalle('bois_clair', R, boite(u - b + .05, z0 + .23, u + b - .05, zl - .12), -.038, -.01, .02)
        zc = z0 + (2.40 if n == 0 else 1.90 if h < 2.3 else 1.76); s.carte_cadre(R, 0, zc, l, h, nom, force=.45 if nom == 'blanche' else 1.15 if nom == 'kraken' else 1., penche=f.alea((k, n)).normal(0, .006))
    def voile(s, nom, az, z, l, h, r=7.42):
        """Carte sur rouleau, pendue à la galerie comme une voile."""
        f = s.f; n = pol(az, 1); R = Repere(n * r, A(n[1], -n[0], 0), UP, n); rg = f.alea((az, z)); ph = rg.uniform(0, 6)
        pr = lambda p, q: .05 * np.sin(q * 3.1 + ph) * (1 - q) + .035 * np.sin(p * 2 * PI + ph) * (1 - q * .6) + .10 * (1 - q) ** 6
        V, F, UV = T.grille(lambda p, q: R((p - .5) * l, z - .22 - h + q * h, pr(p, q)), 18, 26); s.toile(f'voile-{nom}', s.image(nom), V, F, UV, dos=(.36, .25, .13), patine=s.patine(nom))
        for zz, rr, v in ((z - .20, .030, 0.), (z - .24 - h, .045, .10)):
            f.tube('bois_clair', R([-l / 2 - .09, l / 2 + .09], [zz] * 2, [v] * 2), rr, 10, n)
            for d in (-1, 1): f.tourne('cadre', R(d * (l / 2 + .08), zz, v), A((rr, 0), (rr * 1.5, .02), (rr * .9, .05), (rr * 1.6, .09), (rr * 1.2, .13), (.001, .16)), 10, R.ex * d)
        for d in (-1, 1):
            f.tube('corde', R(np.array([d * l * .36, d * l * .30]), np.array([z - .17, z + .12]), np.array([0, .10])), .010, 6, n)
            if not s.lod: f.tube('ruban', R([d * l * .47, d * l * .48, d * l * .46], [z - .24 - h, z - .5 - h, z - .74 - h], [.06, .05, .08]), .012, 6, n); f.tourne('cadre', R(d * l * .46, z - .74 - h, .08), A((.012, 0), (.02, -.02), (.028, -.10), (.001, -.11)), 8)
        s.spots.append(dict(p=R(0, z + .0, -.75), vers=R(0, z - .2 - h * .62, 0) - R(0, z, -.75), w=.7, e=26., c=(1., .72, .42)))
    def rideau_cartes(s, nom, az, z0, z1, demi, r=8.86):
        """Très large carte sur tringle de laiton, devant les rayons : elle coulisse."""
        f = s.f; l = 2 * r * math.radians(demi); aa = lambda p: az - demi + 2 * demi * p
        def fn(p, q):
            a = np.radians(aa(p)); rr = r + .022 * np.sin(p * 2 * PI * 9) * (.35 + .65 * q) + .01 * np.sin(q * 4); return np.stack([rr * np.sin(a), rr * np.cos(a), z0 + (z1 - z0) * q], -1)
        V, F, UV = T.grille(fn, 110 if not s.lod else 30, 12); s.toile(f'carte-{nom}', s.image(nom), V, F, UV, dos=(.36, .25, .13), patine=s.patine(nom)); t = np.linspace(-.06, 1.06, 30); arc = lambda z, e=0.: np.array([pol(aa(x), r + e, z) for x in t])
        f.tube('laiton', arc(z1 + .10), .024, 10); f.tube('bois_clair', arc(z0 - .015), .028, 8)
        for x in (t[0], t[-1]): f.boule('laiton', pol(aa(x), r, z1 + .10), .055, 12)
        for x in np.linspace(.01, .99, 19): p = pol(aa(x), r, z1 + .07); d = pol(aa(x), 1); q = np.linspace(0, 2 * PI, 11)[:-1]; f.tube('laiton', p + .042 * np.cos(q)[:, None] * d + .042 * np.sin(q)[:, None] * UP, .006, 5, np.cross(d, UP), ferme=True) if not s.lod else None
        for x in (.02, .5, .98): f.tube('laiton', np.array([pol(aa(x), r, z1 + .10), pol(aa(x), r + .25, z1 + .16), pol(aa(x), AV + .1, z1 + .14)]), .012, 6)
        for x in (.18, .5, .82): p = pol(aa(x), r - .62, z1 + .05); s.spots.append(dict(p=p, vers=pol(aa(x), r, z0 + .5) - p, w=.9, e=17., c=(1., .74, .44)))

    # ------------------------------------------------------------ murs de pierre et fenêtres
    def mur(s, k, z0, z1, trous=(), e=2.0):
        f = s.f; R = face(k, MUR); f.plan('mortier', R, boite(-e, z0, e, z1), [large(c, .03) for c in trous], .045 if not s.lod else -.02)
        if s.lod: return
        z = z0
        while z < z1:
            h = s.f.al(.28, .48); u = -e - s.f.al(0, .3)
            while u < e: l = s.f.al(.34, .9); s._taille(R, max(u, -e), min(u + l, e), z, min(z + h, z1), list(trous), 0); u += l
            z += h
    def fenetre(s, k, u, z, w, h, claire=False):
        """Lancette ; la grande : deux jumelles trilobées, traverse, rose à six feuilles."""
        R = face(k, MUR); f = s.f; c = ogive(w, h) + (u, z); pr = .30; grand = w > 1.5
        f.bande('taille', R, c, -.02, pr + .14, ferme=True); f.plan('vitre_claire' if claire and not s.lod else 'vitre', R, c, (), pr); s.voussoirs(R, c, .19, .32, -.10, .12); f.dalle('taille', R, boite(u - w / 2 - .24, z - .15, u + w / 2 + .24, z + .01), -.20, .3, .02)
        b = max(.045, w * .034)
        def barre(P, l=b):
            if not s.lod: P = np.asarray(P); f.balaye('taille', R(P[:, 0], P[:, 1], pr - .05), *rect(l, .13, .034), haut=R.n, ch=0)
        barre(c, b * 1.6); y = h - w * (.95 if grand else .9); q = w / 2
        for d in (-1, 1):
            barre(ogive(q * .94, y + q * .62) + (u + d * q / 2, z))
            if grand:
                barre([(u + d * q / 2, z), (u + d * q / 2, z + y + q * .30)], b * .6)
                for g in (-1, 1): t = np.linspace(0, PI, 9); barre(np.c_[u + d * q / 2 + g * q * .235 + q * .235 * np.cos(t), z + y * .98 + q * .25 * np.sin(t)], b * .5)
        barre([(u, z), (u, z + y * .95)], b * 1.3); r = w * .175; o = rond(r) + (u, z + y + q * .66); barre(np.vstack([o, o[:1]])); co = A(u, z + y + q * .66 + r)
        if grand:
            for zz in (.33, .66): barre([(u - w / 2, z + y * zz), (u + w / 2, z + y * zz)], b * (1. if zz > .5 else .7))
            for i in range(6): a = i * PI / 3 + PI / 6; t = np.linspace(0, 2 * PI, 11); barre(co + np.c_[r * .5 * math.cos(a) + r * .36 * np.cos(t), r * .5 * math.sin(a) + r * .36 * np.sin(t)], b * .4)
        s.feux.append(dict(R=R, u=u, z=z + h * .52, w=w, h=h, claire=claire))

    # ------------------------------------------------------------ galeries
    PARAPET = {1: (10, 11, 12, 13)}
    def coursive(s, n):
        f = s.f; z = Z[n]; B = [k for k in range(16) if not (n == 1 and k in (0, 1, 2))]; R3 = Repere(UP * z, A(1, 0, 0), A(0, 1, 0), UP); pl = lambda a, r: pol(a, r)[:2]; loin = n > 1
        for k in B:
            a0 = 22.5 * k - 11.25; m = 3 if not s.lod else 2
            for i in range(m):
                a, b = a0 + 22.5 * i / m, a0 + 22.5 * (i + 1) / m; np_ = 8 if not s.lod else 1; rr = np.linspace(RB, 9.5, np_ + 1)
                for r0, r1 in [*zip(rr[:-1], rr[1:]), (9.5, 10.06)]:
                    e = .05 if not s.lod else .0; q = [pl(a + e, r0 + .004), pl(b - e, r0 + .004), pl(b - e, r1 - .004), pl(a + e, r1 - .004)]; f.dalle('planche', R3, q, 0, -.05, .005); f.dalle('plafond', R3, q, -.11, -.05, .010)
                f.poutre('bois', pol(a, RB + .05, z - .20), pol(a, 9.4, z - .20), .20 if i == 0 else .13, .20, ch=.02)
            aa = np.linspace(a0, a0 + 22.5, 7); arc = lambda r, dz: np.array([pol(a, r, z + dz) for a in aa]); f.balaye('bois', arc(RB + .02, -.19), *rect(.22, .40, .03), ch=0); f.balaye('bois', arc(8.55, -.17), *rect(.10, .14, .02), ch=0)
            if not s.lod:
                for r, dz, l, h in ((RB - .02, .02, .34, .055), (RB - .03, -.05, .29, .035), (RB - .02, -.39, .30, .05)): f.balaye('bois_clair', arc(r, dz), *rect(l, h, .014), ch=0)
                f.balaye('cadre', arc(RB - .105, -.20), *rect(.02, .035, .006), ch=0)
                for a in np.linspace(a0, a0 + 22.5, 9)[:-1] + 1.4: f.tourne('cadre', pol(a, RB - .10, z - .29), A((.03, 0), (.032, .008), (.016, .02), (.001, .026)), 8, -pol(a, 1))
            if not (n == 1 and a0 in (236.25, 258.75)): s.console(pol(a0, 9.22, z - 1.45), pol(a0, RB + .30, z - .34), .19, .24)        # rien devant la sirène
            if not s.lod and not (n == 1 and a0 in (236.25, 258.75)): f.tourne('bois_clair', pol(a0, 9.16, z - 1.62), A((.001, -.10), (.05, -.07), (.03, -.03), (.10, .04), (.12, .14), (.001, .16)), 12); f.tourne('cadre', pol(a0, RB + .10, z - .40), A((.07, 0), (.05, -.05), (.065, -.08), (.03, -.14), (.001, -.17)), 12)
        # garde-corps, ouvert devant l'escalier, plein là où l'œil s'approche
        G = (ESC - 3.7, ESC + 3.7); tours = [(0., 360.)] if n > 1 else [(56.25, 348.75)]; tours = [(x, y) for p, q in tours for x, y in ((p, min(q, G[0])), (max(p, G[1]), q)) if y - x > .5]
        for p, q in tours:
            plein_ = s.PARAPET.get(n, ()); cuts = [p]
            if plein_: a, b = 22.5 * plein_[0] - 11.25, 22.5 * plein_[-1] + 11.25; cuts += [a, b] if p < a and q > b else []
            cuts.append(q)
            for i, (a, b) in enumerate(zip(cuts[:-1], cuts[1:])):
                if len(cuts) == 4 and i == 1:
                    for k in plein_: P = np.array([pol(22.5 * k - 11.25, RB, z), pol(22.5 * k + 11.25, RB, z)]); s.parapet(P, face(k))
                else: m = max(2, int((b - a) / 7.5)); s.garde(np.array([pol(x, RB, z) for x in np.linspace(a, b, m + 1)]), seg=6 if loin else 10, pas=.26 if loin else .225, h=1.02)
                for x in np.arange(math.ceil((a - 11.25) / 22.5) * 22.5 + 11.25, b + .1, 22.5): s.pilastre(pol(x, RB, z), 1.22, .15)
            for x in (p, q):
                if x not in (0., 360.): s.pilastre(pol(x, RB, z), 1.25, .16)
        if n == 1:
            for a in (56.25, 348.75): s.garde(np.array([pol(a, RB + .05, z), pol(a, 9.3, z)])); f.poutre('bois', pol(a, RB, z - .2), pol(a, 9.4, z - .2), .24, .40, ch=.03)
    def colimacon(s):
        """Escalier de laiton et de bois, du sol à la dernière galerie, à l'intérieur du vide."""
        f = s.f; c = pol(ESC, RB - 1.0); ro, ri = .90, .07; A0 = math.radians(ESC + 180); vers = lambda a, r, z: c + A(r * math.sin(a), r * math.cos(a), z); i0 = 0; H = []
        f.tourne('bois', c, A((.16, 0), (.17, .06), (.11, .12), (.085, .2), (.075, .3), (.075, Z[3] + .2), (.10, Z[3] + .9), (.06, Z[3] + .96), (.09, Z[3] + 1.05), (.06, Z[3] + 1.15), (.001, Z[3] + 1.2)), 16)
        for n, tour in ((1, 3 * PI), (2, 2 * PI), (3, 2 * PI)):
            z0, z1 = Z[n - 1], Z[n]; m = int(round((z1 - z0) / .178)); a0 = A0 if n == 1 else A0 + PI; da = tour / m
            for i in range(m):
                a, z = a0 + da * (i + .5), z0 + (z1 - z0) * (i + 1) / m; e = da * .58; R3 = Repere(c + UP * z, A(1, 0, 0), A(0, 1, 0), UP); q = [(ri * math.sin(a - e), ri * math.cos(a - e)), (ro * math.sin(a - e), ro * math.cos(a - e)), (ro * 1.03 * math.sin(a), ro * 1.03 * math.cos(a)), (ro * math.sin(a + e), ro * math.cos(a + e)), (ri * math.sin(a + e), ri * math.cos(a + e))]
                f.dalle('bois_clair', R3, q, 0, -.045, .008)
                if s.lod: continue
                f.tube('laiton', np.array([vers(a + e * .9, .10, z - .06), vers(a + e * .9, .5, z - .075), vers(a + e * .9, ro - .02, z - .055)]), .012, 6); p = vers(a, ro - .035, z); f.tube('laiton', np.array([p, p + UP * .46, p + UP * .93]), .0095, 6, ech=A(1.2, 1., .9)); f.boule('laiton', p + UP * .50, .022, 8); f.boule('laiton', p + UP * .02, .020, 6)
            H += [(a0 + tour * x, z0 + (z1 - z0) * x) for x in np.linspace(0, 1, 40)[: None if n == 3 else -1]]
        P = np.array([vers(a, ro - .035, z + .97) for a, z in H]); f.tube('laiton', P, .027, 8); P = np.array([vers(a, ro - .01, z - .02) for a, z in H]); f.balaye('bois', P, *rect(.045, .15, .012), ch=0)
        for z in (.02,): f.tourne('laiton', c + UP * z, A((1.02, 0), (1.03, .02), (.98, .035), (.001, .035)), 40)

    # ------------------------------------------------------------ sol et voûte
    def sol(s):
        f = s.f; R3 = Repere(A(0, 0, 0), A(1, 0, 0), A(0, 1, 0), UP)
        if not s.reve:
            r, t = np.meshgrid(np.linspace(0, RSOL, 14), np.linspace(0, 2 * PI, 97), indexing='ij'); V = np.stack([r * np.cos(t), r * np.sin(t), 0 * r], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(13), np.arange(96), indexing='ij')
            s.toile('sol', 'sol-carte.png', V, np.stack([i * 97 + j, (i + 1) * 97 + j, (i + 1) * 97 + j + 1, i * 97 + j + 1], -1).reshape(-1, 4), np.stack([.5 + .496 * r * np.cos(t) / RSOL, .5 + .496 * r * np.sin(t) / RSOL], -1).reshape(-1, 2), mat='mosaique')
        else: s.mer()
        C = lambda r, z, n=128: np.array([pol(a, r, z) for a in np.arange(n) * 360 / n]); f.balaye('bronze', C(RSOL + .03, -.005), *rect(.07, .03, .006), ferme=True); f.balaye('bronze', C(RSOL + .52, -.008), *rect(.04, .03, .006), ferme=True)
        f.ajoute('joint', np.vstack([np.array([pol(a, RSOL, -.02) for a in np.arange(64) * 5.625]), np.array([pol(a, 9.9, -.02) for a in np.arange(64) * 5.625])]), np.c_[np.arange(64), (np.arange(64) + 1) % 64, 64 + (np.arange(64) + 1) % 64, 64 + np.arange(64)][:, ::-1])
        pl = lambda a, r: pol(a, r)[:2]
        for i in range(64):         # frise de marbres : losanges clairs et rouges
            a, b = i * 5.625, (i + 1) * 5.625; r0, r1 = RSOL + .07, RSOL + .49; m = (a + b) / 2; rm = (r0 + r1) / 2; L = [pl(m, r0), pl(b, rm), pl(m, r1), pl(a, rm)]
            f.dalle('clair' if i % 2 else 'porphyre', R3, [L[0], L[1], L[2], L[3]], 0, -.03, .006)
            if not s.lod:
                for q in ((pl(a, r0), L[0], L[3]), (L[0], pl(b, r0), L[1]), (L[1], pl(b, r1), L[2]), (L[2], pl(a, r1), L[3])): f.dalle('sombre', R3, q, 0, -.03, .004)
        rr = [RSOL + .55, 6.05, 6.75, 7.5, 8.25, 9.02, 9.5]
        for i, (r0, r1) in enumerate(zip(rr[:-1], rr[1:])):
            n = 48 if i < 3 else 64
            for j in range(n):
                a, b = (j + .5 * (i % 2)) * 360 / n, (j + 1 + .5 * (i % 2)) * 360 / n; g = .045; z = s.f.al(-.003, .002); f.dalle('ardoise', R3, [pl(a + g, r0 + .005), pl(b - g, r0 + .005), pl(b - g, r1 - .005), pl(a + g, r1 - .005)], z, -.04, .010)
        for i in range(16 if not s.lod else 0):        # rayons de la rose des vents, jusqu'aux travées
            a = i * 22.5; f.poutre('laiton', pol(a, RSOL + .56, .001), pol(a, 7.3 if i % 2 else 8.9, .001), .022 if i % 2 else .035, .008, ch=.002); f.dalle('laiton', Repere(pol(a, 7.3 if i % 2 else 8.9), pol(a + 90, 1), pol(a, 1), UP), A((-.09, 0), (0, -.10), (.09, 0), (0, .28)), .005, -.01, .004)
    def mer(s):
        """Rêve : la mosaïque est devenue la mer ; les navires de plomb ont grandi, le serpent a sorti ses anneaux."""
        f = s.f; r, t = np.meshgrid(np.linspace(0, RSOL, 70 if not s.lod else 16), np.linspace(0, 2 * PI, 181 if not s.lod else 49), indexing='ij'); nr, nt = r.shape; x, y = r * np.cos(t), r * np.sin(t); i, j = np.meshgrid(np.arange(nr - 1), np.arange(nt - 1), indexing='ij'); F = np.stack([i * nt + j, (i + 1) * nt + j, (i + 1) * nt + j + 1, i * nt + j + 1], -1).reshape(-1, 4); UV = np.stack([.5 + .496 * x / RSOL, .5 + .496 * y / RSOL], -1).reshape(-1, 2)
        s.toile('sol', 'sol-carte.png', np.stack([x, y, 0 * r - .62], -1).reshape(-1, 3), F, UV, mat='mosaique'); b = np.clip((RSOL - r) / .5, 0, 1); z = -.05 + b * (.055 * np.sin(x * 1.9 + .7 * np.sin(y * 1.1)) + .035 * np.sin(y * 3.1 + x * 1.3) + .018 * np.sin(x * 6.3 - y * 4.2)); f.ajoute('eau', np.stack([x, y, z], -1).reshape(-1, 3), F)
        q = np.arange(97) * 2 * PI / 96; f.ajoute('taille', np.vstack([np.c_[RSOL * np.cos(q), RSOL * np.sin(q), 0 * q], np.c_[RSOL * np.cos(q), RSOL * np.sin(q), 0 * q - .7]]), np.c_[np.arange(96), np.arange(96) + 1, 98 + np.arange(96), 97 + np.arange(96)])
        for c, a, l in (((-1.3, .9, -.16), 118, 1.35), ((1.5, 2.6, -.13), 150, 1.05), ((2.0, -1.7, -.15), 95, 1.2), ((-3.3, -1.4, -.12), 70, .85)): navire(f, c, a - 90, l, 'bois_clair', 'parchemin')
        for k, (cx, cy, h_, r_) in enumerate(((-.9, -2.7, .75, .19), (.45, -2.35, .95, .21), (1.75, -3.0, .6, .16), (2.75, -3.1, .35, .11))):       # anneaux du serpent
            q = np.linspace(-.15, PI + .15, 26); P = np.c_[cx + .62 * np.cos(q), cy + .10 * np.cos(q), h_ * np.sin(q) - .1]; f.tube('ecailles', P, r_, 20, (0, 1, 0), ech=1 - .12 * np.cos(q))
            for m in range(3, 23, 2): d = unit(A(math.cos(q[m]), 0, math.sin(q[m]) * h_ / .62)); p = P[m] + d * r_ * .9; f.dalle('ecailles', Repere(p, unit(P[m + 1] - P[m - 1]), d, np.cross(unit(P[m + 1] - P[m - 1]), d)), A((-.07, 0), (.07, 0), (.03, .16)), -.008, .008, .004)
    def livre_monde(s, c, vers, h_, ga, dr, fam=0, flotte=0.):
        """Rêve : un grand livre ouvert, debout ; chaque page est une pièce où l'on pourrait entrer. `vers` : le point qu'il regarde."""
        f = s.f; c = A(*c); d = A(vers[0] - c[0], vers[1] - c[1], 0); n = unit(d); ex = A(-n[1], n[0], 0); l = h_ * .66; up = unit(UP + n * flotte * .2 + ex * flotte * .12)
        for g, im in ((-1, ga), (1, dr)):
            pr = lambda p: (.16 * p ** 1.1 + .17 * np.sin(PI * np.maximum(p, 1e-6) ** .55)) * l            # les pages s'ouvrent vers celui qui regarde
            for m0, m1, e, pap in ((0., .97, 0., 1), (.07, .86, .006, 0)):        # la feuille de papier, puis la pièce peinte dans ses marges
                V, F, UV = T.grille(lambda p, q: c + (g * (m0 + (m1 - m0) * p) * l)[..., None] * ex + (pr(m0 + (m1 - m0) * p) + e)[..., None] * n + (h_ * (.02 + .96 * ((.055 + .89 * q) if not pap else q)))[..., None] * up, 18, 10); F = F if g > 0 else F[:, ::-1]
                if pap: f.ajoute('parchemin', V, F)
                else: s.toile('monde-' + im, 'monde-' + im + '.png', V, F, np.c_[UV[:, 0] if g > 0 else 1 - UV[:, 0], UV[:, 1]], lum=.42, rug=.9)
            q_ = np.linspace(0, 1, 10)
            for z0, z1, e, m in ((.0, 1., -.030, 'livre'), (.012, .988, -.012, 'pages')):
                x = q_ * (1.03 if m == 'livre' else .985); P0 = c + np.outer(g * x * l, ex) + np.outer(pr(np.minimum(q_, 1)) + e * l * 1.2, n); V = np.vstack([P0 + up * h_ * z0, P0 + up * h_ * z1]); j = np.arange(9); f.ajoute(m, V, np.c_[j, j + 1, 11 + j, 10 + j], teinte=(fam + .5) / 12)
                if m == 'livre': f.m[m]['loc'][-1] = np.tile(A(.2, .22, .31), (20, 1))
    def debordement(s):
        """Rêve : le kraken a quitté sa carte ; l'eau passe par-dessus les cadres et coule au mur."""
        f = s.f; l, h_ = 5.1, 3.4; az0, zc = 279., 2.95
        def fn(p, q): a = np.radians(az0 + np.degrees((p - .5) * l / 8.8)); rr = 9.06 - .30 - .50 * np.sin(PI * p) * np.sin(PI * q) ** .8 - .10 * np.sin(p * 9) * np.cos(q * 5); return np.stack([rr * np.sin(a), rr * np.cos(a), zc + (q - .5) * h_], -1)
        V, F, UV = T.grille(fn, 60, 40); s.toile('kraken-sorti', 'kraken-sorti.png', V, F, UV, decoupe=True)
        for im, c, az, l, r_, on, tg in (('bete-cachalot', (-1.6, 3.2, 6.35), 322, 5.2, 548 / 183, .34, .10), ('bete-raie', (1.9, -2.0, 11.6), 300, 4.0, 438 / 210, .55, -.9), ('bete-raie', (-3.3, 4.6, 14.1), 40, 2.6, 438 / 210, .5, -.6), ('bete-crabe', (-4.7, -2.55, .42), 300, 1.15, 393 / 186, .10, .0), ('bete-crabe', (-6.9, -4.6, 5.62), 200, .8, 393 / 186, .10, .0)):       # les bêtes des abysses nagent dans l'air de la pièce
            a = -math.radians(az); ex, ey = A(math.cos(a), math.sin(a), 0), A(-math.sin(a), math.cos(a), 0); hz = l / r_; c = A(*c); V, F, UV = T.grille(lambda p, q: c + ((p - .5) * l)[..., None] * ex + ((q - .5) * hz)[..., None] * (UP * math.cos(tg) + ey * math.sin(tg)) + (l * .12 * np.sin(p * 2 * PI * .9 + .4) * on * 2 - .10 * l * np.cos(PI * (q - .5)) * .6)[..., None] * (ey * math.cos(tg) - UP * math.sin(tg)), 40, 16); s.toile(im, im + '.png', V, F, UV, decoupe=True)
        V_ = VUES; cam = lambda v: V_[v]['pos']
        for c, v, h_, ga, dr, fam, fl in ((pol(229, 7.9, .03), (-1., -1.), 2.1, 'livre', 'haute', 0, 0), (pol(329, 8.15, .03), (-3.6, 3.6), 1.9, 'eau', 'mousse', 2, 0), (pol(285, 8.15, Z[1] + .03), cam('coursive'), 1.75, 'paupiere', 'terrier', 7, 0), ((.35, -3.6, 13.35), cam('nid'), 1.7, 'givre', 'soleil', 1, 1), (pol(113, 8.3, .03), (-2., 2.), 2.0, 'ronde', 'travers', 9, 0), ((.9, 4.6, 3.1), cam('entree'), 1.9, 'hublot', 'minuscule', 4, 1)): s.livre_monde(c, v, h_, ga, dr, fam, fl)
        for k, n, u0, u1, z1, z0 in ((12, 0, -1.62, 1.55, 1.25, .02), (13, 1, -1.40, 1.25, Z[1] + .84, Z[1] + .02), (8, 0, -1.30, 1.34, 1.02, .02)):       # la mer gravée déborde du cadre et coule sur le lambris, comme de l'encre
            R = face(k); V, F, UV = T.grille(lambda p, q: R(u0 + (u1 - u0) * p, z0 + (z1 - z0) * q, -.088 - .018 * np.sin(p * 21 + 3 * np.sin(q * 4)) * (1 - q)), 50, 24); s.toile('coulee', 'coulee.png', V, F, UV if k != 8 else UV * (-1, 1) + (1, 0), decoupe=2)
    def coupole(s):
        """Voûte peinte : carte du ciel, seize nervures dorées, clef pendante."""
        f = s.f; zb = CORN + .28; prof = lambda t: (9.5 * math.cos(t * PI / 2 * .97) ** .92, zb + 5.1 * math.sin(t * PI / 2 * .97)); tt = np.linspace(0, 1, 20); na = 97
        V = np.array([pol(a, *prof(t)) for t in tt for a in np.linspace(0, 360, na)]); i, j = np.meshgrid(np.arange(19), np.arange(na - 1), indexing='ij'); F = np.stack([i * na + j, i * na + j + 1, (i + 1) * na + j + 1, (i + 1) * na + j], -1).reshape(-1, 4)
        UV = np.array([(.5 + .492 * (1 - t) * math.sin(math.radians(a)), .5 - .492 * (1 - t) * math.cos(math.radians(a))) for t in tt for a in np.linspace(0, 360, na)]); s.toile('voute', 'voute-ciel.png', V, F, UV, mat='voute')
        for k in range(16):
            a = 22.5 * k + 11.25; P = np.array([pol(a, prof(t)[0] - .06, prof(t)[1] - .03) for t in np.linspace(0, .97, 14)]); d = pol(a, 1); gros = k % 2 == 0; f.balaye('bois', P, *rect(.20 if gros else .12, .18 if gros else .10, .03), haut=np.cross(d, UP), ch=0) if not s.lod else None
            f.tube('cadre', P - unit(d) * .09 - UP * .05, .030 if gros else .018, 7, np.cross(d, UP))
            if not s.lod:
                for t in (.3, .55, .76): q = prof(t); f.tourne('cadre', pol(a, q[0] - .14, q[1] - .07), A((.10, 0), (.11, .02), (.06, .04), (.05, .07), (.001, .09)) * (1 if gros else .6), 10, -unit(pol(a, q[0]) + UP * (q[1] - 13)))
        f.tourne('cadre', A(0, 0, zb + 5.0), A((.75, .05), (.72, -.05), (.55, -.10), (.50, -.20), (.30, -.24), (.26, -.40), (.10, -.48), (.001, -.60)), 32)
        C = lambda r, z: np.array([pol(a, r, z) for a in np.arange(96) * 3.75])        # corniche
        f.balaye('bois', C(9.72, CORN + .20), *rect(.95, .12, .02), ferme=True)
        for r, z, l, h, m in ((9.20, CORN + .02, .55, .16, 'bois'), (9.08, CORN + .14, .62, .09, 'bois_clair'), (9.02, CORN + .24, .74, .08, 'bois'), (9.28, CORN - .12, .32, .10, 'bois_clair')): f.balaye(m, C(r, z), *rect(l, h, .02), ferme=True)
        if not s.lod:
            f.balaye('cadre', C(8.76, CORN + .14), *rect(.03, .05, .008), ferme=True)
            for a in np.arange(64) * 5.625: f.poutre('bois_clair', pol(a, 9.26, CORN + .03), pol(a, 8.80, CORN + .05), .11, .13, ch=.02)

    # ------------------------------------------------------------ le passage derrière les livres
    def passage(s, k=14):
        f = s.f; R = face(k); w = .84; zt = 3.0; e = 1.86; top = LIBRE[0]
        # côtés fixes et dessus
        for d in (-1, 1): s.casier(Repere(R.o + R.ex * d * 1.30, R.ex, UP, R.n), .37, .66, zt + .02, graine=90 + d); f.dalle('planche', Repere(R.o + R.ex * d * 1.30, R.ex, UP, R.n), boite(-.43, 0, .43, .66), -.03, .3, .012); f.poutre('bois', R(d * .895, 0, .1), R(d * .895, zt, .1), .09, .30, R.n, .016)
        f.poutre('bois_clair', R(-e, zt + .05, .02), R(e, zt + .05, .02), .20, .12, ch=.02); s.casier(R, 1.60, zt + .14, top - .12, graine=95); f.poutre('bois', R(-e, top - .06, .0), R(e, top - .06, .0), .14, .14, ch=.02)
        # la bibliothèque qui pivote : poussée vers le dedans, ses gonds à droite
        b = math.radians(69 if not s.reve else 84); ex = R.ex * math.cos(b) - R.n * math.sin(b); n = R.n * math.cos(b) + R.ex * math.sin(b); P = Repere(R(w, 0, .02) - ex * w, ex, UP, n); s.pivot = P
        s.casier(P, w - .06, .60, zt - .10, graine=97); f.dalle('bois', P, boite(-w, .02, w, .60), -.03, .34, .02); f.dalle('bois_clair', P, boite(-w + .12, .14, w - .12, .48), -.055, -.02, .03); f.poutre('bois_clair', P(-w, zt - .06, .15), P(w, zt - .06, .15), .36, .10, ch=.02); f.dalle('planche', P, boite(-w, .02, w, zt - .1), .36, .40, .01)
        for d in (-1, 1): f.poutre('bois_clair', P(d * (w - .02), .02, .0), P(d * (w - .02), zt - .1, .0), .07, .07, P.n, .016)
        for z in (.35, 1.5, 2.6): f.tube('laiton', P([w + .03] * 2, [z - .09, z + .09], [.0] * 2), .028, 10)
        # le livre rouge, à moitié tiré : c'est lui la poignée
        L = Repere(P(-.30, 0, 0), ex, UP, n); z = .60 + 3 * ((zt - .10 - .12 - .60) / int(round((zt - .22 - .60) / .385))) * 0 + 1.37
        s.rouge = L(0, z + .18, -.12); f.dalle('livre_rouge', L, boite(-.045, z, .045, z + .36), -.17, .10, .014); [f.dalle('cadre', L, boite(-.047, z + q, .047, z + q + .010), -.174, .10, .002) for q in (.04, .06, .29, .31)]; f.dalle('etoile_or', L, etoile(.034, 8, .45) + (0, z + .18), -.179, -.17, .002)
        # derrière : un court couloir voûté, puis un puits de pierre où l'escalier s'enroule et descend ; le sable y coule de marche en marche
        c = plein(1.88, 2.96); f.bande('taille_sombre', R, c, .31, 1.12); f.plan('taille_sombre', R, boite(-.97, -.02, .97, 3.1), [c], .32); f.bande('bois_clair', R, c, .26, .33); f.dalle('taille_sombre', Repere(R.o, R.ex, R.n, UP), boite(-.95, .2, .95, 1.02), .0, -.2, .01)
        C = R(0, 0, 2.48); rp = 1.50; pa = .18; na = 16; bas = -pa * 30; at = lambda a, r, z: C + R.ex * (r * math.sin(a)) - R.n * (r * math.cos(a)) + UP * z       # a = 0 : vers l'entrée ; on descend par la gauche
        for i in range(20):
            a0, a1 = -PI + 2 * PI * i / 20, -PI + 2 * PI * (i + 1) / 20; am = (a0 + a1) / 2; o = at(am, rp, 0); n_ = unit(o - C); ex_ = np.cross(UP, n_) * -1; W_ = Repere(o, ex_, UP, n_); w_ = rp * math.tan(PI / 20) + .01; porte = abs(am) < .62
            f.plan('mortier', W_, boite(-w_, bas - .6 if not porte else 2.9, w_, 3.5), (), .05)
            if porte: f.plan('mortier', W_, boite(-w_, bas - .6, w_, -.02), (), .05)
            z = bas
            while z < 3.4 and not s.lod:
                hh = .30 + .06 * math.sin(z * 9)
                if not (porte and z + hh > .0 and z < 2.9): s.f.pierre('pierre_sombre', W_, -w_, w_, z, z + hh, .0, .035)
                z += hh
        f.plan('taille_sombre', Repere(C + UP * 3.3, R.ex, R.n, UP), np.array([(1.6 * math.cos(x), 1.6 * math.sin(x)) for x in np.arange(20) * PI / 10]), (), 0); f.tourne('taille_sombre', C + UP * (bas - .5), A((.17, 0), (.17, 3.6 - bas), (.24, 3.7 - bas), (.24, 3.9 - bas)), 18); filet = []
        for i in range(30):
            a0, a1 = -.30 - 2 * PI * i / na, -.30 - 2 * PI * (i + 1) / na; z = -pa * (i + 1) + (0 if i else .0); e = .03; q = np.array([((r_ * math.sin(x)), -(r_ * math.cos(x))) for r_, x in ((.12, a0 + e), (rp + .03, a0 + e), (rp + .03, (a0 + a1) / 2), (rp + .03, a1), (.12, a1))]); f.dalle('marche', Repere(C + UP * z, R.ex, R.n, UP), q, .0, -.24, .018)
            filet += [at(a0 - .01, .80, z + .012), at((a0 + a1) / 2, .78 + .05 * math.sin(i * 2), z + .012), at(a1 + .03, .80, z + .014), at(a1 - .005, .80, z - .02)]
        entree_ = np.array([R(.10 * math.sin(v * 3), .010, v) for v in np.linspace(.45, 1.02, 6)]); filet = np.vstack([entree_, filet]); f.balaye('sable_or', filet, *rect(.016, .008, .003), ch=0, ech=1 + .45 * np.sin(np.arange(len(filet)) * 1.3)); gs = np.random.default_rng(21); Lf = np.r_[0, np.cumsum(np.linalg.norm(np.diff(filet, axis=0), axis=1))]
        for q_ in gs.uniform(0, 1, 2600 if not s.lod else 0) ** 1.6 * Lf[-1] * .7: p = np.array([np.interp(q_, Lf, filet[:, j]) for j in range(3)]); f.boule('sable_or', p + A(gs.normal(0, .030), gs.normal(0, .030), gs.uniform(-.004, .003)), gs.uniform(.0016, .0045), 4)
        s.lueurs = [at(-.30 - 2 * PI * (i + .5) / na, .80, -pa * (i + 1) + .34) for i in (0, 2, 4, 7, 11, 16)] + [R(-.15, .16, .8)]
        rg = f.alea((1, 2, 3))
        for i in range(260 if not s.lod else 0): v = rg.uniform(-1.3, 1.0); u = rg.normal(0, .16) + .10 * math.sin(v * 3); f.boule('sable_or', R(u, .004, v), rg.uniform(.003, .007), 4)
    
    # ------------------------------------------------------------ oiseaux de papier
    def livre_ouvert(s, c, az, ouvre=.5, roulis=0., tangage=0., l=.17, h=.25, fam=0, f=None):
        """Un livre ouvert, pages bombées comme des ailes. ouvre : 0 à plat, 1 ailes hautes."""
        f = f or s.f; a = -math.radians(az); M = lambda ax, t: (lambda K: np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K)(np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]], float))
        W = M((0, 0, 1), a) @ M((1, 0, 0), tangage) @ M((0, 1, 0), roulis); c = np.asarray(c, float); n = 8 if not s.lod else 3; th = .15 + 1.15 * ouvre
        for d in (-1, 1):
            q = np.linspace(0, 1, n + 1); ang = th * (1 - .75 * q ** .8); dx = np.cos(ang) / n * l; dz = np.sin(ang) / n * l; x = np.r_[0, np.cumsum(dx[:-1])] * d; z = np.r_[0, np.cumsum(dz[:-1])]
            for mat, off, k, ex in (('pages', .022, .94, 1), ('pages', .004, .94, 1), ('livre', .0, 1., 0)):
                ep = off * np.sin(np.clip(q * 6, 0, PI / 2)); V = np.array([(xx * k, y * h / 2 * (1 if not ex else .95), zz + e) for xx, zz, e in zip(x, z, ep) for y in (-1, 1)]) @ W.T + c; i = np.arange(n) * 2; Q = np.c_[i, i + 1, i + 3, i + 2]
                f.ajoute(mat, V, Q[:, ::-1] if d > 0 else Q, teinte=(fam + .5) / 12)
                if mat == 'livre': f.m[mat]['loc'][-1] = np.tile(A(.2, .22, .31), (len(V), 1))
    def nid(s, c, r=.34, n=90, petits=2):
        """Nid de bandes de papier, de rubans et de brindilles ; dedans, de tout petits livres."""
        f = s.f; rg = f.alea(c); c = np.asarray(c, float)
        for i in range(n * 3 if not s.lod else 12):
            a0 = rg.uniform(0, 6.3); da = rg.uniform(.6, 1.9); t = np.linspace(0, 1, 9); h_ = rg.uniform(0, 1); rr = r * (.74 + .30 * h_ + rg.uniform(-.07, .07) + .07 * np.sin(t * 5 + a0)); z = .17 * h_ ** .8 + .018 * np.sin(t * 7 + a0 * 3) + rg.uniform(-.01, .02); P = c + np.c_[rr * np.cos(a0 + da * t), rr * np.sin(a0 + da * t), z]
            m = ('parchemin', 'bois', 'pages', 'bois_clair', 'parchemin', 'bois', 'pages', 'bois', 'ruban_sombre')[i % 9]; w = rg.uniform(.007, .017) if 'bois' not in m else rg.uniform(.005, .009); f.balaye(m, P, *rect(.0016 if 'bois' not in m else w, w, .0004), ch=0, vrille=rg.uniform(-1.2, 1.2))
        f.tourne('planche', c, A((.001, .03), (r * .6, .04), (r * .82, .11)), 14)
        for i in range(petits): a = rg.uniform(0, 1) + i * 2.1; s.livre_ouvert(c + A(r * .42 * math.cos(a), r * .42 * math.sin(a), .165 + .02 * i), rg.uniform(0, 360), .85, rg.uniform(-.25, .25), rg.uniform(-.5, .2), .085, .13, int(rg.integers(0, 12)))

# ==================================================================== meubles (repère propre : origine au sol, devant = -Y)
def courbe_(pts, n=24):
    """Courbe lisse par des points (Catmull-Rom)."""
    p = np.asarray(pts, float); p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); m = len(p) - 3; u = np.linspace(0, m, n); k = np.minimum(u.astype(int), m - 1); t = (u - k)[:, None]; a, b, c, d = p[k], p[k + 1], p[k + 2], p[k + 3]
    return .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)
def pied_tourne(f, p, h, r=.07, mat='bois'):
    f.tourne(mat, p, np.array([(.8, 0), (1., .03), (.9, .07), (.45, .10), (.5, .14), (1.15, .24), (1.0, .34), (.55, .42), (.5, .60), (.62, .72), (.5, .80), (.95, .86), (.95, 1.)]) * (r, h), 14)
def navire(f, c, az, L=.20, mat='plomb', voile=None):
    """Petit navire de plomb : coque, trois mâts, voiles gonflées."""
    a = -math.radians(az); W = lambda P: np.asarray(c, float) + np.asarray(P, float) * L @ np.array([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1]])
    t = np.linspace(0, 1, 9); S = []
    for x in t: w = .13 * (math.sin(PI * min(1, x * 1.05 + .10)) if x < .85 else .25 * (1 - x) / .15 + .02) ** .6; z = .20 + .10 * (2 * x - 1) ** 2; S.append([(x - .5, 0, .02 + .05 * abs(2 * x - 1) ** 3), (x - .5, w * .7, .08), (x - .5, w, z), (x - .5, w * .7, z), (x - .5, 0, z - .03), (x - .5, -w * .7, z), (x - .5, -w, z), (x - .5, -w * .7, .08)])
    V = W(np.array(S).reshape(-1, 3)); i, j = np.meshgrid(np.arange(8), np.arange(8), indexing='ij'); j2 = (j + 1) % 8; f.ajoute(mat, V, np.stack([i * 8 + j, (i + 1) * 8 + j, (i + 1) * 8 + j2, i * 8 + j2], -1).reshape(-1, 4), [(0, k + 1, k) for k in range(1, 7)] + [(64, 64 + k, 64 + k + 1) for k in range(1, 7)])
    for x, h in ((-.24, .62), (.02, .78), (.26, .58)):
        f.tube(mat, W([(x, 0, .18), (x, 0, .18 + h)]), .010 * L / .2, 6); f.ajoute(mat, W([(x, 0, .18 + h), (x, 0, .11 + h), (x - .13, .03, .15 + h)]), None, [(0, 1, 2)])
        for z0, z1, w in ((.26, .18 + h * .55, .19), (.18 + h * .60, .18 + h * .93, .13)): V, F, _ = T.grille(lambda p, q: W(np.stack([x + .09 * np.sin(PI * q) * np.sin(PI * p) + .02 + (p - .5) * 1.5 * w * (1 - .2 * q), (p - .5) * 1.5 * w * (1 - .2 * q), z0 + (z1 - z0) * q], -1).reshape(-1, 3)), 5, 4); f.ajoute(voile or mat, V, F)
    f.tube(mat, W([(.48, 0, .28), (.68, 0, .40)]), .008 * L / .2, 5)
def rouleau_(f, a, b, r=.035, mat='parchemin', ruban=True):
    """Carte roulée, creuse aux deux bouts."""
    a, b = np.asarray(a, float), np.asarray(b, float); d = unit(b - a); L = np.linalg.norm(b - a); f.tourne(mat, a, A((r * .25, .02), (r * .6, .0), (r, .003), (r, L / 2), (r, L - .003), (r * .6, L), (r * .25, L - .02)), 16, d)
    if ruban: f.tourne('ruban', (a + b) / 2, A((r + .002, -.012), (r + .005, -.008), (r + .005, .008), (r + .002, .012)), 16, d)
def loupe_(f, c, r, manche, n=UP, verre='verre'):
    c, n = np.asarray(c, float), unit(n); x = unit(np.cross(n, (0, .01, 1) if abs(n[2]) < .9 else (0, 1, 0))); y = np.cross(n, x); t = np.linspace(0, 2 * PI, 41)[:-1]; f.tube('laiton', c + r * np.cos(t)[:, None] * x + r * np.sin(t)[:, None] * y, r * .085, 8, n, ferme=True)
    if manche is not None: m = np.asarray(manche, float); d = unit(m - c); L = np.linalg.norm(m - c); f.tourne('laiton', c + d * r, A((.008, 0), (.012, .02), (.009, .035)), 10, d); f.tourne('bois_clair', c + d * (r + .03), A((.010, 0), (.016, .02), (.011, .05), (.015, L - r - .05), (.001, L - r - .03)), 12, d)
    if verre: f.tourne(verre, c, np.array([(.001, .07), (.5, .05), (.95, .0), (.5, -.05), (.001, -.07)]) * r, 28, n)

def fichier(h, f, R):
    """Le fichier des savoirs : huit colonnes, six rangs ; chaque tiroir a son émail, son symbole, son étiquette vierge et sa poignée."""
    F = Repere(A(0, -.52, 0), A(1, 0, 0), UP, A(0, 1, 0)); W, H, x0, zb = .40, .30, -1.6, .42; zt = zb + 6 * H; e = 1.72; rg = np.random.default_rng(3); h.tiroirs = []
    f.dalle('bois', F, boite(-e, .0, e, zt + .05), .02, .50, .02); f.dalle('bois', F, boite(-e - .06, 0, e + .06, .15), -.06, .5, .03); f.dalle('bois_clair', F, boite(-e - .02, .17, e + .02, zb - .05), -.01, .4, .02)
    for z, l, hh, m in ((zb - .03, .12, .05, 'bois_clair'), (zt + .035, .14, .06, 'bois_clair'), (zt + .10, .22, .07, 'bois'), (zt + .165, .28, .05, 'bois_clair')): f.poutre(m, F(-e - l * .35, z, .16 - l * .5), F(e + l * .35, z, .16 - l * .5), .18 + l, hh, ch=.014)
    for i in range(7 if not f.lod else 0): u = (i - 3) * .46; f.dalle('bois', F, A((u - .17, .27), (u, .20), (u + .17, .27), (u, .34)), -.035, .0, .014)
    fr = np.array([(-1.5, 0), (1.5, 0), (1.35, .05), (1.0, .07), (.75, .12), (.52, .13), (.30, .24), (0, .29), (-.30, .24), (-.52, .13), (-.75, .12), (-1.0, .07), (-1.35, .05)]) * (1, .72) + (0, zt + .19)
    f.plan('bois', F, fr, (), -.03); f.bande('bois_clair', F, fr, -.03, .14, ferme=True)
    if not f.lod: f.tube('cadre', F(fr[1:, 0], fr[1:, 1] + .006, -.035), .014, 7, F.n)
    f.dalle('cadre', F, etoile(.085, 12, .5) + (0, zt + .285), -.06, -.03, .01); f.boule('cadre', F(0, zt + .285, -.06), .030, 10)
    for d in (-1, 1):       # colonnes torses
        f.poutre('bois_clair', F(d * (e - .035), zb + .10, -.03), F(d * (e - .035), zt - .10, -.03), .075, .075, F.n, .02, n=40, vrille=9 * PI * d); f.boule('cadre', F(d * (e - .035), zb + .06, -.03), .052, 12); f.boule('cadre', F(d * (e - .035), zt - .06, -.03), .052, 12)
    MV, MF, MU, MT_ = ([[] for _ in range(4)] for _ in range(4))
    for i in range(48):
        r, c = divmod(i, 8); u, z = x0 + W * (c + .5), zt - H * (r + .5); ouvert = .235 if i == 17 else (.03 if i == 44 else 0.) if not h.reve else (.30 * (.35 + .65 * abs(math.sin(i * 2.3))) if i % 3 != 1 else 0.); a, b = W / 2 - .010, H / 2 - .010; G = Repere(F.o + A(0, -ouvert, 0), F.ex, UP, F.n); q = lambda m: boite(u - a + m, z - b + m, u + a - m, z + b - m); te = rg.uniform()
        h.tiroirs.append(dict(i=i, rang=r + 1, colonne=c + 1, coins=[tuple(G(x, y, -.03)) for x, y in boite(u - W / 2, z - H / 2, u + W / 2, z + H / 2)]))
        f.dalle('bois_clair', G, q(0), -.030, .012, .012, teinte=te)
        if not f.lod:
            f.dalle('planche', G, q(.030), -.034, -.01, .006, teinte=te); x, y = a - .028, b - .028
            for p0, p1 in ((G(u - x, z - y, -.036), G(u + x, z - y, -.036)), (G(u - x, z + y, -.036), G(u + x, z + y, -.036)), (G(u - x, z - y, -.036), G(u - x, z + y, -.036)), (G(u + x, z - y, -.036), G(u + x, z + y, -.036))): f.poutre('bois', p0, p1, .016, .012, F.n, .004)
        if ouvert:
            for d in (-1, 1): f.poutre('planche', G(u + d * (a - .02), z - .02, .0), G(u + d * (a - .02), z - .02, .45), .014, H - .08, ch=.003)
            f.dalle('planche', G, boite(u - a + .02, z - b + .02, u + a - .02, z - b + .035), .0, .45, .003)
            if ouvert > .1:
                f.dalle('lueur_or', G, boite(u - a + .03, z - b + .04, u + a - .03, z + .05), .02, .30, .01)
                for j in range(9): x = u - .12 + .03 * j; f.dalle('parchemin' if j % 3 else 'pages', Repere(G(x, z + .02, .05 + .02 * (j % 4)), G.ex, unit(UP + G.n * rg.uniform(-.2, .3)), G.n), boite(-.06, -.05, .07, rg.uniform(.085, .15)), .0, .002, .001)
                h.tiroir_or = G(u, z + .18, .10)
        # médaillon
        cu, cz = u - .082, z + .002; t = np.linspace(0, 2 * PI, 33)[:-1]; rr = .098
        f.tube('laiton', G(cu + (rr + .006) * np.cos(t), cz + (rr + .006) * np.sin(t), -.040), .0095, 8 if not f.lod else 4, F.n, ferme=True); k, (cy, cx) = i // 12, divmod(i % 12, 4); n0 = sum(len(x) for x in MV[k]); MV[k].append(np.vstack([G(cu, cz, -.040)[None], G(cu + rr * np.cos(t), cz + rr * np.sin(t), -.040)])); MF[k] += [(n0, n0 + 1 + (j + 1) % 32, n0 + 1 + j) for j in range(32)]
        uc, vc = (cx + .5) / 4, 1 - (cy + .5) / 3; MU[k].append(np.vstack([[(uc, vc)], np.c_[uc + .118 * np.cos(t), vc + .157 * np.sin(t)]])); MT_[k] += [(int(rg.integers(0, 8)) + .5) / 8] * 33
        # porte-étiquette et poignée
        lu, lz = u + .100, z + .052
        if not f.lod:
            for p0, p1 in ((G(lu - .066, lz - .024, -.042), G(lu + .066, lz - .024, -.042)), (G(lu - .066, lz + .024, -.042), G(lu + .066, lz + .024, -.042)), (G(lu - .062, lz - .024, -.042), G(lu - .062, lz + .024, -.042)), (G(lu + .062, lz - .024, -.042), G(lu + .062, lz + .024, -.042))): f.poutre('laiton', p0, p1, .008, .008, F.n, .002)
        f.dalle('parchemin', G, boite(lu - .060, lz - .021, lu + .060, lz + .021), -.0385, -.03, .001); pu, pz = u + .100, z - .050; mat = ('laiton', 'porcelaine', 'cuivre', 'email_vert', 'laiton', 'email_bleu', 'ivoire', 'plomb')[int(rg.integers(0, 8))]; P0 = G(pu, pz, -.036); g = i % 12
        f.tourne('laiton', P0, A((.030, 0), (.031, .004), (.022, .008), (.008, .010), (.007, .020)), 14, -F.n)
        if g == 1: t2 = np.linspace(0, 2 * PI, 25)[:-1]; f.tube(mat, G(pu + .030 * np.sin(t2), pz - .026 + .030 * np.cos(t2), -.060), .0065, 7, F.n, ferme=True); f.boule('laiton', G(pu, pz, -.060), .013, 10)
        elif g == 3: f.dalle(mat, G, etoile(.036, 5, .45) + (pu, pz), -.072, -.052, .006)
        elif g == 5: [f.tube(mat, G(pu + np.array([0, .034 * math.sin(x)]), pz + .016 - np.array([0, .046 * math.cos(x)]), [-.066, -.058]), .009, 6, F.n) for x in np.linspace(-1., 1., 7)]
        elif g == 7: t2 = np.linspace(.3, 4.2 * PI, 40); f.tube(mat, G(pu + .034 * t2 / 13.2 * np.cos(t2), pz + .034 * t2 / 13.2 * np.sin(t2), -.060 - .010 * (1 - t2 / 13.2)), .0055, 6, F.n)
        elif g == 9: f.dalle(mat, G, np.array([(0, .034), (.028, .0), (0, -.040), (-.028, 0)]) + (pu, pz), -.078, -.052, .016)
        elif g == 10: [f.boule(mat, G(pu + .020 * math.cos(x), pz + .020 * math.sin(x), -.062), .0125, 8) for x in np.arange(6) * PI / 3]; f.boule('laiton', G(pu, pz, -.064), .013, 8)
        else: q_ = np.linspace(0, 1, 8); ra = .010 + .018 * np.abs(np.sin(q_ * rg.uniform(2, 5) + rg.uniform(0, 3))); ra[-1] = .001; f.tourne(mat, P0 - F.n * .018, np.c_[ra, q_ * rg.uniform(.022, .042)], 14, -F.n)
    for k in range(4):
        o = T.uvmaille(f'symboles-{k}', np.vstack(MV[k]), MF[k], np.vstack(MU[k]), h.M and h.M[f'symboles-{k}'], parent=R, gauche=False); a_ = o.data.attributes.new('teinte', 'FLOAT', 'POINT'); a_.data.foreach_set('value', MT_[k])

def herbier(h, f, R):
    """L'herbier géant, sur son pupitre gothique ; du pli coule un filet de sable d'or."""
    W, D = 1.22, .52; F = Repere(A(0, -D, 0), A(1, 0, 0), UP, A(0, 1, 0)); a = math.radians(33)
    f.dalle('bois', F, boite(-W, 0, W, .12), -.05, 2 * D + .05, .03); f.dalle('planche', F, boite(-W + .06, .1, W - .06, .84), .05, 2 * D, .01); f.dalle('bois', F, boite(-W - .02, .82, W + .02, .90), -.03, 2 * D + .02, .02)
    for i in range(4):       # arcatures
        u = (i - 1.5) * .56; c = ogive(.44, .58, 7) + (u, .16); f.plan('creux', F, c, (), .045); f.tube('bois_clair', F(c[:, 0], c[:, 1], .02), .022, 7, F.n); q = ogive(.20, .40, 6)
        for d in (-1, 1): g = q * (.95, 1) + (u + d * .108, .16); f.tube('bois_clair', F(g[:, 0], g[:, 1], .025), .013, 6, F.n)
        t = np.linspace(0, 2 * PI, 15); f.tube('bois_clair', F(u + .065 * np.cos(t), .585 + .065 * np.sin(t), .025), .012, 6, F.n); f.boule('cadre', F(u, .76, .01), .022, 8)
    for i in range(5): u = max(-W + .05, min(W - .05, (i - 2) * .56)); f.poutre('bois_clair', F(u, .12, .03), F(u, .82, .03), .07, .09, F.n, .016); f.boule('cadre', F(u, .80, -.02), .028, 8)
    o = A(0, -D - .10, .96); ey = A(0, math.cos(a), math.sin(a)); n = A(0, -math.sin(a), math.cos(a)); L = Repere(o, A(1, 0, 0), ey, n); P = 1.10; Hh = 1.52
    for d in (-1, 1): f.dalle('bois', Repere(A(d * (W - .09), 0, 0), A(0, 1, 0), UP, A(1, 0, 0)), np.array([(-D - .02, .88), (D, .88), (D, 1.66), (D - .1, 1.66)]), -.04, .04, .01)
    f.dalle('bois', L, boite(-W, -.03, W, Hh + .05), -.055, -.10, .02); f.poutre('bois_clair', L(-W, -.035, .0), L(-.14, -.035, .0), .07, .12, n); f.poutre('bois_clair', L(.14, -.035, .0), L(W, -.035, .0), .07, .12, n)
    f.dalle('cuir_rouge', L, boite(-P - .05, -.01, P + .05, Hh + .03), -.022, -.055, .014)
    lev = lambda s_, t_: .045 + .185 * np.sin(PI * np.clip(s_, 1e-6, 1) ** .52) * (1 - .30 * s_) + .010 * np.sin(t_ * 5 + s_ * 4) * s_ + .07 * np.clip(s_ - .78, 0, 1) * np.clip(.22 - t_, 0, 1) * 6
    for d in (-1, 1):
        V, Fa, UV = T.grille(lambda p, q: L(d * (.012 + P * .965 * p), q * (Hh - .03) + .010, lev(p, q)), 30, 16); UV = np.c_[.5 + d * .5 * UV[:, 0], UV[:, 1]]; Fa = Fa if d > 0 else Fa[:, ::-1]
        T.uvmaille('herbier-page', V, Fa, UV, h.M and h.M['herbier'], parent=R, gauche=False); s_ = np.linspace(0, 1, 31)
        for e, t_ in ((.010, 0.), (Hh - .02, 1.)): top = L(d * (.012 + P * .965 * s_), np.full(31, e), lev(s_, t_) - .003); bas = L(d * (.012 + P * .965 * s_), np.full(31, e), -.02); j = np.arange(30); f.ajoute('pages', np.vstack([top, bas]), np.c_[j, j + 1, 32 + j, 31 + j])
        t_ = np.linspace(0, 1, 17); x = d * (.012 + P * .965); top = L(np.full(17, x), t_ * (Hh - .03) + .010, lev(np.ones(17), t_) - .003); bas = L(np.full(17, x), t_ * (Hh - .03) + .010, -.02); j = np.arange(16); f.ajoute('pages', np.vstack([top, bas]), np.c_[j, j + 1, 18 + j, 17 + j])
        for q in (.02, Hh): f.dalle('cadre', L, np.array([(d * (P + .06), q), (d * (P - .14), q), (d * (P + .06), q + (.20 if q < 1 else -.20))]), -.008, -.03, .004)
    if h.reve:       # les plantes peintes se sont levées de la page : papier découpé, qui ploie
        for nom, x, y, l, rapport, pied, phi, dos in (('fougere', -.62, .50, 1.45, .73, .11, .10, .0), ('fougere', -.20, .95, 1.15, -.73, .11, -.25, .15), ('crosse', .34, .42, .80, .67, .5, .12, .05), ('doree', .70, .80, 1.05, .75, .55, -.20, .1), ('rameau', -.98, .95, 1.0, -.715, .15, .30, .1), ('doree', -.02, .30, .55, .75, .55, .35, .0), ('crosse', .98, .55, .48, -.67, .5, -.3, .0)):
            w = l * rapport; X = A(math.cos(phi), math.sin(phi), 0); B_ = L(x, y, float(lev(abs(x) / P, y / Hh)) - .01); U = unit(UP + A(0, .20 - dos, 0)); V_ = np.cross(X, U)
            V, Fa, UV = T.grille(lambda p, q: B_ + ((p - pied) * w)[..., None] * X + (q * l * (1 - .10 * q * q))[..., None] * U - (.30 * l * q ** 2.2 + .10 * abs(w) * np.sin((p - pied) * 3.) * q)[..., None] * A(0, 1, 0) + (.03 * np.sin(q * 7 + p * 5) * l * q)[..., None] * V_, 20, 28); T.uvmaille('feuille-' + nom, V, Fa, UV, h.M and h.M['feuille-' + nom], parent=R, gauche=False)
    for g, im in ((-1, 'page-gauche'), (1, 'page-droite')): h.contours[('herbier_geant', im)] = [L(g * (.012 + P * .965 * x), y * (Hh - .03) + .010, lev(x, y)) for x, y in ((((1, 0), (.02, 0), (.02, 1), (1, 1)) if g < 0 else ((.02, 0), (1, 0), (1, 1), (.02, 1))))]
    # lierre d'or le long des montants, fermoirs
    for d in (-1, 1):
        c = courbe_([F(d * (W + .02), .1, .05), F(d * (W + .09), .6, .0), F(d * (W + .03), 1.1, .15), F(d * (W + .10), 1.55, .55), F(d * (W + .02), 1.95, .80)], 40); f.tube('cadre', c, .017, 7)
        for i in range(5, 39, 5): g = 1 if i % 10 else -1; fe = np.array([(0, 0), (.045, .05), (.050, .10), (0, .19), (-.050, .10), (-.045, .05)]); ey_ = unit(A(d * .35 * g, -.25, .8)); x = unit(np.cross(ey_, (0, 1, 0))); f.dalle('cadre', Repere(c[i], x, ey_, np.cross(x, ey_)), fe, -.012, .004, .010)
        f.dalle('laiton', L, boite(d * .62 - .06, -.06, d * .62 + .06, .03), -.0, -.06, .01)
    # le sable
    g0 = np.linspace(.62, 0, 24); f.balaye('sable_or', L(.012 * np.sin(g0 * 14), g0, .052 - .004 * g0), *rect(.055, .030, .012), haut=n, ch=0, ech=np.linspace(.15, 1, 24)); p0 = L(0, -.012, .05); q = np.linspace(0, 1, 30); z = p0[2] + .024 * np.sin(q * PI) - (p0[2] - .10) * q ** 1.6; y = p0[1] - .07 * np.minimum(1, q * 3.2) ** .7
    f.tube('filet_or', np.c_[.004 * np.sin(q * 20), y, z], .012, 8, (1, 0, 0), ech=np.linspace(1.7, .75, 30)); h.sable = A(0, p0[1] - .07, 0); rg = np.random.default_rng(4)
    rr = np.linspace(0, 1, 16); t = np.arange(48) * 2 * PI / 48; Rr, Tt = np.meshgrid(rr, t, indexing='ij'); rad = .46 * (1 + .10 * np.sin(Tt * 3 + 1) + .06 * np.sin(Tt * 7)) * Rr; zz = .215 * np.maximum(0, 1 - Rr) ** 1.12 + .004 * np.sin(Tt * 9 + Rr * 20) * Rr + .002; V = np.stack([h.sable[0] + rad * np.cos(Tt), h.sable[1] + rad * np.sin(Tt) * .9, zz], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(15), np.arange(48), indexing='ij'); j2 = (j + 1) % 48; f.ajoute('sable_or', V, np.stack([i * 48 + j, (i + 1) * 48 + j, (i + 1) * 48 + j2, i * 48 + j2], -1).reshape(-1, 4))
    for i in range(900 if not f.lod else 0):
        r = .40 + abs(rg.normal(0, .26)); b = rg.uniform(0, 2 * PI); p = h.sable + A(r * math.cos(b), r * math.sin(b) * .9, .003)
        if p[1] < -D - .06 or abs(p[0]) > W: f.boule('sable_or', p, rg.uniform(.002, .006), 4)
    for i in range(70 if not f.lod else 0): f.boule('filet_or', h.sable + A(rg.normal(0, .035), rg.normal(0, .03), rg.uniform(.15, .95)), rg.uniform(.0015, .004), 4)

def graveur(h, f, R):
    """La machine à rosaces : deux pendules, des bras de laiton, un stylo, une roue ; la feuille en cours."""
    L, D, H = 1.28, .68, .84; B = table(H); F = Repere(A(0, -D, 0), A(1, 0, 0), UP, A(0, 1, 0))
    f.dalle('bois_clair', B, boite(-L, -D, L, D), 0, -.06, .02); f.dalle('bois', B, boite(-L + .05, -D + .05, L - .05, D - .05), -.06, -.20, .01)
    for x in (-1, 1):
        for y in (-1, 1): pied_tourne(f, (x * (L - .13), y * (D - .13), 0), H - .18, .085)
        f.poutre('bois', (x * (L - .13), -D + .13, .16), (x * (L - .13), D - .13, .16), .06, .07)
    f.poutre('bois', (-L + .13, 0, .16), (L - .13, 0, .16), .07, .07)
    for i in range(3): u = (i - 1) * .78; f.dalle('bois_clair', F, boite(u - .35, H - .19, u + .35, H - .075), .03, .08, .012); f.boule('laiton', F(u, H - .13, .015), .018, 10)
    Q = Repere(A(-.05, -.16, H + .055), A(1, 0, 0), A(0, math.cos(.10), math.sin(.10)), A(0, -math.sin(.10), math.cos(.10))); f.dalle('bois', Q, boite(-.60, -.48, .60, .48), -.004, -.035, .01); V, Fa, UV = T.grille(lambda p, q: Q((p - .5) * .94, (q - .5) * .94, .002 + .035 * np.clip(p - .86, 0, 1) * np.clip(.2 - q, 0, 1) * 20), 12, 12); T.uvmaille('rosace', V, Fa, UV, h.M and h.M['rosace'], parent=R, gauche=False)
    h.contours[('graveur', 'feuille')] = [Q(x, y, .002) for x, y in ((-.47, -.47), (.47, -.47), (.47, .47), (-.47, .47))]
    for x in (-.52, .52):
        for y in (-.40, .40): f.tourne('laiton', Q(x, y, .0), A((.040, 0), (.042, .012), (.022, .02), (.020, .035), (.028, .045), (.001, .055)), 12, Q.n)
    if h.reve:        # la rosace a quitté la feuille : un fil d'or en suspens
        t = np.linspace(0, 2 * PI * 6, 1400); P = Q(.0, .0, .0) + UP * .78 + np.c_[(.30 * np.cos(t) + .24 * np.cos(-5.5 * t)), .22 * np.sin(t * 3.25) * np.cos(t * .5), (.30 * np.sin(t) + .24 * np.sin(-5.5 * t))]; f.tube('filet_or', P, .0035, 5)
    y = .40; zt = H + 1.02        # portique
    for x in (-.86, .86):
        f.tourne('laiton', (x, y, H), A((.085, 0), (.09, .02), (.05, .04), (.030, .07), (.022, .12), (.022, .46), (.036, .48), (.036, .53), (.022, .55), (.020, .94), (.036, .96), (.030, 1.0), (.050, 1.04), (.030, 1.09), (.001, 1.12)), 18); f.poutre('bois', (x, y - .22, H + .01), (x, y + .22, H + .01), .12, .03, ch=.008)
    f.tube('laiton', A((-.86, y, H + .50), (.86, y, H + .50)), .018, 10); t = np.linspace(0, PI, 25); f.tube('laiton', np.c_[.86 * np.cos(t), np.full(25, y), zt - .04 + .24 * np.sin(t)], .020, 10, (0, 1, 0)); f.tube('laiton', A((-.86, y, zt - .04), (.86, y, zt - .04)), .013, 8)
    for x, dz in ((-.27, .0), (.10, -.03)):
        zz = zt - .04 + .24 * math.sqrt(1 - (x / .86) ** 2); f.boule('laiton', (x, y, zz), .045, 12); M_ = 'mobile-'; f.tube(M_ + 'laiton', A((x, y, zz), (x + .02, y - .02, H + .47 + dz)), .008, 6); f.boule(M_ + 'cadre', (x + .022, y - .022, H + .40 + dz), .088, 28); f.tourne(M_ + 'laiton', (x + .022, y - .022, H + .29 + dz), A((.001, -.05), (.012, -.02), (.008, .02), (.02, .03)), 10)
    # bras et stylo
    pen = Q(.10, .02, .0); tip = pen + Q.n * .004; ax = unit(A(.30, .12, .9)); f.tourne('mobile-laiton', tip, A((.0008, 0), (.006, .030), (.010, .05), (.007, .055)), 10, ax); f.tourne('mobile-email_noir', tip + ax * .055, A((.010, 0), (.014, .03), (.016, .10), (.013, .17)), 12, ax); f.tourne('mobile-laiton', tip + ax * .225, A((.014, 0), (.016, .01), (.010, .05), (.014, .06), (.001, .075)), 12, ax); m = tip + ax * .13
    f.boule('mobile-laiton', m, .024, 10); f.tube('mobile-laiton', courbe_([m, A(-.10, .18, H + .30), A(-.86, y - .02, H + .50)], 14), .010, 8); f.tube('mobile-laiton', courbe_([m, A(.45, .16, H + .32), A(.86, y - .02, H + .50)], 14), .010, 8); f.tube('mobile-laiton', courbe_([m, A(.06, .2, H + .36), A(.12, y - .02, H + .50)], 10), .007, 6)
    for p in (A(-.86, y - .03, H + .50), A(.86, y - .03, H + .50), A(.12, y - .02, H + .50)): f.boule('laiton', p, .034, 12)
    # roue à rayons et engrenages
    c = A(.99, .30, H + .34)
    for r, e in ((.27, .016), (.235, .008)): a = np.linspace(0, 2 * PI, 49)[:-1]; f.tube('laiton', c + np.c_[0 * a, r * np.cos(a), r * np.sin(a)], e, 8, (1, 0, 0), ferme=True)
    for i in range(10): a = i * PI / 5; f.tube('laiton', np.array([c, c + A(0, .25 * math.cos(a), .25 * math.sin(a))]), .007, 6)
    f.tourne('laiton', c - A(.07, 0, 0), A((.02, 0), (.045, .03), (.045, .11), (.02, .14)), 16, (1, 0, 0)); f.tube('laiton', np.array([c, c - A(.16, 0, 0), c - A(.16, .12, -.02)]), .011, 6); f.tourne('bois_clair', c + A(-.16, -.12, .02), A((.012, 0), (.022, .03), (.016, .08), (.001, .09)), 12, (-1, 0, 0)); f.poutre('bois', (.99, .30, H), (.99, .30, H + .30), .09, .06, (1, 0, 0))
    for cy, cz, r, n_ in ((.02, H + .20, .13, 20), (-.14, H + .11, .075, 12)):
        a = np.arange(n_ * 4) * 2 * PI / (n_ * 4); rr = r * (1 + .09 * np.array([1, 1, -1, -1] * n_)); G = Repere(A(1.0, cy, cz), A(0, 1, 0), UP, A(1, 0, 0)); cn = np.c_[rr * np.cos(a), rr * np.sin(a)]; f.plan('laiton', G, cn, [np.c_[r * .22 * np.cos(a) + r * .55 * math.cos(b), r * .22 * np.sin(a) + r * .55 * math.sin(b)][::4] for b in (0, PI / 2, PI, 3 * PI / 2)], -.012); f.bande('laiton', G, cn, -.012, .012, ferme=True); f.tourne('laiton', G(0, 0, -.05), A((.012, 0), (.02, .02), (.02, .08)), 10, (1, 0, 0))
    # encrier, plumes, loupe, rouleaux, essais
    c = A(.72, -.42, H); f.poutre('verre', c, c + UP * .075, .085, .085, (0, 1, 0), .012); f.poutre('encre', c + UP * .008, c + UP * .05, .066, .066, (0, 1, 0), .008); f.tourne('email_noir', c + UP * .075, A((.024, 0), (.024, .02), (.034, .024), (.036, .045), (.02, .055), (.001, .06)), 14)
    c = A(-.95, -.05, H); f.tourne('terre', c, A((.045, 0), (.055, .02), (.050, .08), (.058, .12), (.050, .12), (.044, .02)), 16)
    for i in range(7): a = i * .9; d = unit(A(.25 * math.cos(a), .25 * math.sin(a), 1)); f.tube(('bois_clair', 'bois', 'laiton')[i % 3], np.array([c + UP * .02 + d * .02, c + UP * .02 + d * (.20 + .02 * (i % 4))]), .005, 6)
    loupe_(f, (-.80, -.46, H + .022), .095, (-1.10, -.56, H + .02))
    for i in range(3): z = H + .037 + (.06 if i == 2 else 0); rouleau_(f, (-1.12, .18 + (.085 * i if i < 2 else .042), z), (-.60, .20 + (.085 * i if i < 2 else .042), z), .034)
    for i, (x, yy, az_) in enumerate(((.30, -.56, .2), (.62, -.05, -.35))): V, Fa, UV = T.grille(lambda p, q: A(x, yy, H + .004 + .002 * i) + np.stack([(p - .5) * .30 * math.cos(az_) - (q - .5) * .30 * math.sin(az_), (p - .5) * .30 * math.sin(az_) + (q - .5) * .30 * math.cos(az_), .18 * np.clip(p - .7, 0, 1) ** 2], -1), 8, 8); T.uvmaille('rosace2', V, Fa, UV, h.M and h.M['rosace2'], parent=R, gauche=False)

def pupitre(h, f, R):
    """Cherche et trouve : une grande image foisonnante sous une loupe à bras articulé."""
    a = math.radians(30); W = 1.0; o = A(0, -.56, .86); ey = A(0, math.cos(a), math.sin(a)); n = A(0, -math.sin(a), math.cos(a)); L = Repere(o, A(1, 0, 0), ey, n); Hh = 1.14; F = Repere(A(0, -.42, 0), A(1, 0, 0), UP, A(0, 1, 0))
    f.dalle('bois', L, boite(-W, 0, W, Hh), -.0, -.05, .018); f.poutre('bois_clair', L(-W, .012, .02), L(W, .012, .02), .05, .07, n, .012)
    for d in (-1, 1): pied_tourne(f, (d * .82, -.36, 0), .84, .075); pied_tourne(f, (d * .82, .32, 0), 1.22, .075); f.poutre('bois', (d * .82, -.36, .18), (d * .82, .32, .18), .06, .07); f.dalle('bois', Repere(A(d * .82, 0, 0), A(0, 1, 0), UP, A(1, 0, 0)), np.array([(-.44, .80), (.40, .80), (.40, 1.28)]), -.03, .03, .01)
    f.poutre('bois', (-.82, 0, .18), (.82, 0, .18), .07, .07); f.dalle('planche', F, boite(-.80, .60, .80, .82), .02, .06, .01); f.dalle('bois', table(.34), boite(-.80, -.34, .80, .30), 0, -.03, .01)
    for i in range(2): u = (i - .5) * .76; f.dalle('bois_clair', F, boite(u - .34, .64, u + .34, .79), -.0, .03, .012); f.boule('laiton', F(u, .715, -.015), .018, 10)
    l = 1.70; hh = l * 9 / 16; V, Fa, UV = T.grille(lambda p, q: L((p - .5) * l, .10 + q * hh, .006), 4, 4); T.uvmaille('cherche', V, Fa, UV, h.M and h.M['cherche'], parent=R, gauche=False); g, d, b, t_ = -l / 2 - .015, l / 2 + .015, .085, .115 + hh
    for p0, p1 in ((L(g - .015, b, .01), L(d + .015, b, .01)), (L(g - .015, t_, .01), L(d + .015, t_, .01)), (L(g, b, .01), L(g, t_, .01)), (L(d, b, .01), L(d, t_, .01))): f.poutre('cadre', p0, p1, .03, .024, n, .006)
    # la loupe : l'image y est vraiment agrandie
    cu, cv = .16, .52; c = L(cu, .10 + cv * hh, .20); r = .165; k = 2.3; t = np.linspace(0, 2 * PI, 49)[:-1]; x, y = A(1, 0, 0), ey; rr = np.linspace(0, 1, 9); V = np.array([c + (q * r * math.cos(s_)) * x + (q * r * math.sin(s_)) * y + n * .022 * (1 - q * q) for q in rr for s_ in t]); i, j = np.meshgrid(np.arange(8), np.arange(48), indexing='ij'); j2 = (j + 1) % 48; u0, v0 = cu / l + .5, cv
    UV = np.array([(u0 + q * r * math.cos(s_) / l / k * (1 + .25 * q * q), v0 + q * r * math.sin(s_) / hh / k * (1 + .25 * q * q)) for q in rr for s_ in t]); T.uvmaille('loupe', V, np.stack([i * 48 + j, (i + 1) * 48 + j, (i + 1) * 48 + j2, i * 48 + j2], -1).reshape(-1, 4), UV, h.M and h.M['loupe'], parent=R, gauche=False); h.contours[('pupitre', 'tableau')] = [L(a_ * l / 2, .10 + b_ * hh, .006) for a_, b_ in ((-1, 0), (1, 0), (1, 1), (-1, 1))]; h.contours[('pupitre', 'loupe')] = [c + r * math.cos(s_) * x + r * math.sin(s_) * y for s_ in t[::2]]
    for e, q in ((.018, r + .010), (.009, r + .032)): f.tube('laiton', c + q * np.cos(t)[:, None] * x + q * np.sin(t)[:, None] * y, e, 10, n, ferme=True)
    s0, s1, s2 = L(W - .05, Hh - .08, .02), L(W - .03, Hh * .62, .50), L(.55, .55, .36); f.tourne('laiton', s0, A((.07, 0), (.075, .015), (.04, .03), (.022, .06), (.022, .10)), 16, n)
    for p0, p1 in ((s0 + n * .08, s1), (s1, s2), (s2, c + unit(s2 - c) * (r + .02))): f.tube('laiton', np.array([p0, p1]), .012, 8); f.tube('laiton', np.array([p0, p1]) + UP * .034, .007, 6)
    for p in (s0 + n * .08, s1, s2): f.tourne('laiton', p - A(0, .03, 0), A((.02, 0), (.034, .008), (.034, .055), (.02, .063)), 14, (0, 1, 0))
    f.poutre('crayon', L(-.55, .05, .040), L(-.34, .052, .040), .012, .012, n); f.poutre('crayon2', L(-.20, .048, .040), L(.02, .050, .040), .012, .012, n); [rouleau_(f, (-.7 + .1 * i, -.28, .38), (-.66 + .1 * i, .25, .38), .036) for i in range(5)]

def table_marine(h, f, R):
    """Grande table à cartes : carte dépliée, compas, loupe, flottille de plomb, livres en presse-papiers."""
    L, D, H = 1.25, .74, .86; B = table(H); f.dalle('bois_clair', B, boite(-L, -D, L, D), 0, -.06, .02); f.dalle('bois', B, boite(-L + .06, -D + .06, L - .06, D - .06), -.06, -.19, .01)
    for x in (-1, 1):
        for y in (-1, 1): pied_tourne(f, (x * (L - .15), y * (D - .15), 0), H - .17, .095)
    f.dalle('planche', table(.30), boite(-L + .12, -D + .12, L - .12, D - .12), 0, -.035, .01); [f.boule('laiton', (x, -D + .035, H - .12), .018, 10) for x in (-.6, 0, .6)]
    ca, sa = math.cos(.06), math.sin(.06); fn = lambda p, q: (lambda x, y, z: np.stack([x * ca - y * sa - .03, x * sa + y * ca - .02, H + z], -1))((p - .5) * 1.86, (q - .5) * 1.24, .004 + 1.5 * np.clip(p - .86, 0, 1) ** 1.3 * np.clip(q - .6, 0, 1) + .003 * np.sin(p * 9) * np.sin(q * 7)); V, Fa, UV = T.grille(fn, 30, 22); h.contours[('table_marine', 'carte-table')] = [V[i_] for i_ in (0, 30 * 23, 31 * 23 - 1, 22)]; T.uvmaille('carte-table', V, Fa, UV, h.M and h.M['carte-table'], parent=R, gauche=False)
    for x, y, a, l in ((-.42, -.18, 70, .23), (-.16, -.33, 82, .17), (.12, -.12, 60, .26), (.38, .14, 75, .18), (-.62, .22, 110, .19), (.02, .27, 95, .15), (.52, -.34, 40, .16)): navire(f, (x, y, H + .008), a - 90, l * 1.2)
    t0 = A(.60, .02, H + .25); f.boule('laiton', t0, .020, 12); f.tourne('laiton', t0, A((.012, 0), (.008, .03), (.012, .05), (.001, .06)), 10)
    for p in (A(.50, -.10, H + .008), A(.72, .12, H + .008)): f.tube('laiton', np.array([t0, t0 + (p - t0) * .55, p]), .008, 8, ech=A(1.2, 1., .25))
    loupe_(f, (-.72, -.44, H + .020), .105, (-.98, -.60, H + .018)); f.poutre('bois_clair', (.20, -.56, H + .012), (.78, -.50, H + .012), .05, .010, ch=.002)
    for i, (x, y, a, e, k) in enumerate(((1.04, -.45, 15, .05, 1), (1.05, -.44, 4, .04, 7), (1.02, -.46, 22, .035, 3))): T.livre_couche(f, 'livre', (x, y, H + .003 + sum((.05, .04, .035)[:i])), a, .20, .28, e, (k + .5) / 12)
    [rouleau_(f, (-1.06 + .09 * i, -.1 + .03 * i, .345), (-1.0 + .09 * i, .55 - .02 * i, .345), .038) for i in range(6)]; [rouleau_(f, (-.95 + .09 * i, -.35, .415), (-.95 + .09 * i, .3, .415), .036) for i in range(4)]
    for i in range(7): T.livre_couche(f, 'livre', (.55 + .03 * math.sin(i), -.05, .302 + .05 * i), 10 * math.sin(i * 2), .30, .40, .047, ((i * 5) % 12 + .5) / 12)
    c = A(-1.05, .50, H); f.tourne('porcelaine', c, A((.03, 0), (.075, .010), (.085, .018), (.03, .012), (.028, .02), (.045, .03), (.052, .075), (.049, .075), (.040, .03), (.001, .025)), 24); f.tourne('encre', c, A((.045, .062), (.001, .062)), 18); t = np.linspace(-1.3, 1.3, 10); f.tube('porcelaine', c + np.c_[.048 + .024 * np.cos(t), 0 * t, .050 + .020 * np.sin(t)], .005, 6, (0, 1, 0))

def globe_geant(h, f, R):
    """Le globe d'un monde qui n'existe pas."""
    c, r = A(0, 0, 1.18), .60; inc = math.radians(23); ax = A(math.sin(inc), 0, math.cos(inc)); x = A(math.cos(inc), 0, -math.sin(inc)); y = A(0, 1, 0)
    V, Fa, UV = T.grille(lambda p, q: c + r * (np.cos((q - .5) * PI)[..., None] * (np.cos(p * 2 * PI + 2.2)[..., None] * x + np.sin(p * 2 * PI + 2.2)[..., None] * y) + np.sin((q - .5) * PI)[..., None] * ax), 72, 36); T.uvmaille('globe', V, Fa, UV, h.M and h.M['globe'], parent=R, gauche=False)
    t = np.linspace(0, 2 * PI, 73)[:-1]; C = np.c_[np.cos(t), np.sin(t), 0 * t]; f.balaye('laiton', c + .665 * (np.cos(t)[:, None] * ax + np.sin(t)[:, None] * x), *rect(.055, .022, .005), haut=(0, 1, 0), ferme=True); f.balaye('bois', c + .76 * C, *rect(.16, .05, .014), ferme=True); f.balaye('laiton', c + .76 * C + UP * .027, *rect(.10, .008, .002), ferme=True)
    for s_ in (-1, 1): f.tourne('laiton', c + ax * s_ * r, A((.05, 0), (.05, .02), (.02, .04), (.018, .09), (.03, .11), (.001, .13)), 12, ax * s_)
    for i in range(4):
        a = i * PI / 2 + PI / 4; d = A(math.cos(a), math.sin(a), 0); P = courbe_([d * .76 + UP * 1.16, d * .70 + UP * .95, d * .42 + UP * .62, d * .30 + UP * .40, d * .48 + UP * .14, d * .62 + UP * .035], 22); f.tube('bois', P, .038, 10, np.cross(d, UP), ech=1 + .25 * np.sin(np.linspace(0, 9, 22))); f.boule('cadre', d * .30 + UP * .40, .05, 10); f.boule('laiton', d * .62 + UP * .03, .04, 10)
    f.tourne('bois', (0, 0, .36), A((.001, -.06), (.16, -.04), (.30, 0), (.32, .03), (.16, .05), (.06, .10), (.10, .16), (.001, .2)), 24)
    navire(f, c + .76 * A(-.5, -.86, 0) + UP * .032, 60, .20, 'laiton')

def opaline(f, p, t_, c, k=40, feston=.035):
    """Abat-jour d'opaline verte à festons (p : profil rayon, hauteur)."""
    t = np.arange(k) * 2 * PI / k; r1 = p[-1][0]; V = np.array([c + A(a * (1 + feston * abs(math.sin(4 * x)) * (a / r1) ** 2) * math.cos(x), a * (1 + feston * abs(math.sin(4 * x)) * (a / r1) ** 2) * math.sin(x), z - .07 * r1 * abs(math.sin(4 * x)) * (a / r1) ** 3) for a, z in p for x in t]); i, j = np.meshgrid(np.arange(len(p) - 1), np.arange(k), indexing='ij'); j2 = (j + 1) % k
    f.ajoute('verre_vert', V, np.stack([i * k + j, i * k + j2, (i + 1) * k + j2, (i + 1) * k + j], -1).reshape(-1, 4)[:, ::-1], teinte=np.repeat(A(*t_), k))
def lampe_verte(h, f, R):
    import objets as O
    f.tourne('laiton', (0, 0, 0), A((.095, 0), (.10, .012), (.085, .024), (.05, .032), (.030, .05), (.018, .08), (.022, .12), (.013, .15), (.013, .34), (.024, .36), (.012, .38), (.012, .44), (.026, .455), (.016, .47), (.02, .49), (.001, .51)), 24)
    opaline(f, A((.022, .455), (.06, .448), (.10, .43), (.140, .395), (.168, .350), (.180, .315)), (1., .9, .75, .5, .3, .2), A(0, 0, 0)); f.boule('ampoule', (0, 0, .365), .024, 12, 1.3); f.tube('laiton', A((.07, 0, .34), (.07, 0, .25)), .0016, 4); f.boule('laiton', (.07, 0, .245), .008, 6)
    O._lampe_point(R, (0, 0, .345), 9., (1., .72, .36), 'lampe', .035)
def applique_verte(h, f, R):
    """La même opaline, au bout d'un col de cygne, contre le mur (origine au mur)."""
    import objets as O
    f.tourne('laiton', (0, 0, 0), A((.05, 0), (.055, .012), (.03, .025), (.02, .04)), 16, (0, -1, 0)); f.tube('laiton', courbe_([(0, -.03, 0), (0, -.14, .10), (0, -.30, .12), (0, -.34, .02)], 16), .010, 8, (1, 0, 0)); c = A(0, -.34, -.10)
    opaline(f, A((.018, .14), (.055, .13), (.095, .10), (.125, .055), (.135, .01)), (1., .85, .6, .35, .2), c, 28); f.tourne('laiton', c + UP * .14, A((.02, 0), (.024, .015), (.01, .04)), 12); f.boule('ampoule', c + UP * .055, .020, 10)
    O._lampe_point(R, tuple(c + UP * .035), 7., (1., .72, .36), 'lampe', .03)

def planetaire(h, f, R):
    """Planétaire suspendu (origine au centre) : un soleil en étoile, sept mondes de fantaisie, des anneaux qui se croisent."""
    import objets as O
    f.boule('ampoule', (0, 0, 0), .15, 24); rg = np.random.default_rng(8)
    for i in range(16): a = i * PI / 8; l = .42 if i % 2 == 0 else .29; d = A(math.cos(a), 0, math.sin(a)); f.tourne('cadre', d * .14, A((.030, 0), (.022, .06), (.001, l - .14)), 6, d)
    for i in range(6): a = i * PI / 3 + .3; d = A(0, math.cos(a), math.sin(a)); f.tourne('cadre', d * .14, A((.026, 0), (.018, .05), (.001, .20)), 6, d)
    t = np.linspace(0, 2 * PI, 97)[:-1]; ROT = []
    for i, (r, inc, az, e) in enumerate(((1.85, .10, 0, .038), (1.62, .42, 1.2, .026), (1.40, 1.25, .5, .024), (1.16, -.35, 2.2, .022), (.92, .85, 3.6, .018), (.70, .20, 4.5, .016), (1.62, PI / 2, 2.0, .020))):
        n = A(math.sin(inc) * math.cos(az), math.sin(inc) * math.sin(az), math.cos(inc)); x = unit(np.cross(n, (.3, .2, 1) if abs(n[2]) < .9 else (0, 1, 0))); y = np.cross(n, x); ROT.append((r, x, y, n)); f.balaye('laiton', r * (np.cos(t)[:, None] * x + np.sin(t)[:, None] * y), *rect(e * .6, e * 1.5, .004), haut=n, ferme=True)
        if i == 0: [f.boule('cadre', r * (math.cos(b) * x + math.sin(b) * y), .030, 8) for b in np.arange(16) * PI / 8]
    for i, (k, b, r, m) in enumerate(((0, 2.3, .17, 'email_bleu'), (1, .4, .13, 'email_vert'), (2, 3.8, .11, 'cuivre'), (3, 1.5, .10, 'porphyre_lisse'), (4, 5.0, .085, 'ivoire'), (0, 5.3, .14, 'email_ocre'), (5, 2.6, .06, 'email_bleu'))):
        rr, x, y, n = ROT[k]; p = rr * (math.cos(b) * x + math.sin(b) * y); f.boule(m, p, r, 28); q = np.linspace(0, 2 * PI, 41)[:-1]
        if i in (0, 5, 2): w = unit(A(.3, .2, 1) + n * .4); u = unit(np.cross(w, (1, .1, 0))); v = np.cross(w, u); f.balaye('cadre', p + r * 1.55 * (np.cos(q)[:, None] * u + np.sin(q)[:, None] * v), *rect(r * .42, .007, .002), haut=w, ferme=True)
        elif i == 1: [f.tourne('porphyre_lisse' if j % 2 else 'ivoire', p + r * .97 * d, A((.012, 0), (.012, .03), (.018, .032), (.001, .07)), 6, d) for j, d in enumerate(unit(rg.normal(size=3)) for _ in range(9))]
        else: f.balaye('cadre', p + r * 1.01 * (np.cos(q)[:, None] * x + np.sin(q)[:, None] * n), *rect(.010, .008, .002), haut=y, ferme=True)
    f.tube('laiton', A((0, 0, .15), (0, 0, 2.0)), .022, 10); f.tourne('laiton', (0, 0, 1.85), A((.02, -.1), (.09, 0), (.10, .03), (.04, .06), (.03, .12), (.06, .16), (.02, .2)), 20)
    O._lampe_point(R, (0, 0, -.30), 60., (1., .62, .24), 'bougies', .18)

def chat(h, f, R):
    """Chat de pierre, endormi en rond sur son coussin rouge."""
    import decor_insolite as D
    pr = A((.001, 0), (.40, .0), (.49, .030), (.53, .085), (.505, .130), (.44, .156), (.36, .166), (.24, .162), (.12, .160), (.001, .158)); tt = np.arange(96) * 2 * PI / 96; V = np.array([(q_ * (1 - .035 * (abs(math.sin(x * 9)) ** 3) * (q_ > .3)) * math.cos(x), q_ * (1 - .035 * (abs(math.sin(x * 9)) ** 3) * (q_ > .3)) * math.sin(x), z_ - .012 * (abs(math.sin(x * 9)) ** 4) * (.15 < q_ < .5) * (z_ > .1)) for q_, z_ in pr for x in tt]); i, j = np.meshgrid(np.arange(len(pr) - 1), np.arange(96), indexing='ij'); j2 = (j + 1) % 96; f.ajoute('coussin_rouge', V, np.stack([i * 96 + j, i * 96 + j2, (i + 1) * 96 + j2, (i + 1) * 96 + j], -1).reshape(-1, 4)); t = np.linspace(0, 2 * PI, 65)[:-1]; f.tube('corde_or', np.c_[.528 * np.cos(t), .528 * np.sin(t), np.full(64, .086)], .012, 7, ferme=True)
    for i in range(4): a = i * PI / 2 + .6; c = A(.545 * math.cos(a), .545 * math.sin(a), .08); f.boule('corde_or', c, .024, 10); f.tourne('corde_or', c, A((.016, 0), (.026, -.02), (.034, -.075), (.001, -.078)), 12)
    m = h.M['gres'] if h.M else None; z = .155
    corps = [('m', [(-.20, .12, z + .10), (-.26, -.04, z + .11), (-.16, -.19, z + .11), (.02, -.235, z + .105), (.18, -.16, z + .11), (.25, .01, z + .125), (.19, .16, z + .13), (.04, .21, z + .125), (-.10, .18, z + .12)], [.085, .105, .118, .122, .135, .150, .152, .138, .105]), ('b', (.16, .12, z + .13), .155, (1, 1, .95)), ('b', (-.02, .0, z + .06), .20, (1, 1, .45)),
             ('b', (.215, -.13, z + .085), .105, (1., 1., .95)), ('m', [(.20, -.24, z + .045), (.06, -.315, z + .040), (-.06, -.32, z + .036)], [.052, .042, .036]), ('b', (-.085, -.322, z + .034), .040, (1.3, .95, .85)),
             ('m', [(.24, .17, z + .06), (.33, .02, z + .045), (.31, -.16, z + .042), (.18, -.31, z + .040), (.0, -.385, z + .040), (-.15, -.37, z + .042), (-.235, -.31, z + .046)], [.060, .050, .044, .040, .037, .034, .026])]
    o = A(-.205, -.165, z + .165); ax = unit(A(-.20, -.98, 0)); g_ = np.cross(UP, ax); pt = lambda a, d, h_: tuple(o + ax * a + g_ * d + UP * h_)          # devant de la tête, et sa droite
    tete = [('b', tuple(o), .118, (1.10, 1.0, .92)), ('b', pt(.088, .030, -.034), .044, (1, 1, .8)), ('b', pt(.088, -.030, -.034), .044, (1, 1, .8)), ('b', pt(.080, 0, -.062), .034, (1.2, 1, .7)), ('b', pt(.090, 0, .004), .030, (.8, 1, 1.1)), ('b', pt(.045, .078, -.030), .050), ('b', pt(.045, -.078, -.030), .050)]
    for s_ in (-1, 1): tete += [('m', [pt(-.005, s_ * .072, .062), pt(-.004, s_ * .088, .104), pt(-.006, s_ * .096, .158)], [.056, .036, .009])]
    for n_, fo, vx in (('chat-corps', corps, .0085), ('chat-tete', tete, .0060)): D._ebreche(D._sculpte(R, m if n_ == 'chat-corps' or not h.M else h.M['gres_tete'], fo, vx, 3, n_), .0055 if n_ == 'chat-corps' else .0025, .060)
    for s_ in (-1, 1):       # paupières closes, sourire, moustaches gravées
        if h.reve and s_ > 0: f.boule('oeil_ambre', pt(.098, .052, .006), .021, 16); f.boule('trait', pt(.1165, .052, .006), .0065, 10, 2.); continue
        q = np.linspace(-1, 1, 9); f.tube('trait', np.array([pt(.1125 - .010 * x * x - .006 * s_ * x, s_ * .050 + x * .026, .010 - .012 * (1 - x * x)) for x in q]), .0044, 6)
        f.tube('trait', np.array([pt(.129 - .016 * x, s_ * .034 * x, -.046 - .009 * math.sin(x * PI * .8)) for x in np.linspace(0, 1, 8)]), .0032, 5)
    f.boule('trait', pt(.1215, 0, -.016), .0090, 8, .7)

MEUBLES = dict(fichier=fichier, herbier_geant=herbier, graveur=graveur, pupitre=pupitre, table_marine=table_marine, globe_geant=globe_geant, lampe_verte=lampe_verte, applique_verte=applique_verte, planetaire=planetaire, chat_pierre=chat)
LUEURS = dict(vitre='nuit', vitre_claire='nuit', vitrail='bougies', cire='bougies', verre_vert='lampe', ampoule='lampe', sable_or='sable', filet_or='sable', lueur_or='sable', fond_dore='sable')
def meubler(h):
    """Bâtit chaque meuble une fois, puis le copie aux autres places."""
    import objets as O
    faits = {}
    for nom, p, az, grand, vues in h.meubles:
        if nom in faits: r = O.copier(faits[nom])
        else:
            r = faits[nom] = O._racine(nom); f = Forge(h.lod, len(faits) + 31); MEUBLES[nom](h, f, r)
            for o in f.objets(h.M, False, nom): o.parent = r; o.lightgroup = ('bougies' if nom == 'planetaire' else LUEURS[o['mat']]) if o['mat'] in LUEURS else ''
        r.location = gauchir(A(*p)); r.rotation_euler = (0, 0, -math.radians(az)); r.scale = (grand,) * 3; r['bibelot'] = nom
        if vues:
            for o in r.children_recursive: o['vues'] = vues
    return faits

# ==================================================================== ce qui peuple la pièce
def implanter(h):
    """Place des meubles, des objets et du désordre. Repères : azimut depuis le nord, rayon."""
    m = lambda nom, p, az, grand=1., vues='': h.meubles.append((nom, tuple(p), az, grand, vues)); w = h.merveille; P = lambda a, r, z=.012: pol(a, r, z)
    m('fichier', P(247.5, 9.42, 0), 247.5); m('herbier_geant', P(207, 6.05), 207); m('graveur', P(46, 6.55), 46); m('pupitre', P(165, 7.25), 165); m('table_marine', P(271, 5.75), 268); m('globe_geant', P(111, 5.75), 80); m('planetaire', (0, 0, 8.35), 0); m('chat_pierre', P(326, 5.25), 134)
    # lampes vertes
    T_ = lambda nom, az, r, x, y, z: pol(az, r, z) + A(math.cos(math.radians(az)), -math.sin(math.radians(az)), 0) * x + A(math.sin(math.radians(az)), math.cos(math.radians(az)), 0) * y
    for p, a in ((T_('', 46, 6.55, 1.04, -.30, .84), 20), (T_('', 247.5, 9.42, -1.35, -.30, 2.42), 0), (T_('', 268, 5.75, 1.02, .44, .872), 0), (P(17, 7.15, .755), 0)): m('lampe_verte', p, a)
    m('lampe_verte', T_('', 165, 7.25, -1.15, .05, .755), 0)
    for n, L in ((0, (78.75, 191.25, 258.75, 281.25)), (1, (78.75, 146.25, 213.75, 258.75, 326.25)), (2, (11.25, 56.25, 123.75, 191.25, 258.75, 303.75, 348.75)), (3, (33.75, 101.25, 168.75, 236.25, 281.25, 326.25))):
        for a in L: m('applique_verte', pol(a, 9.25, Z[n] + 2.25), a)
    for n, L in ((0, (56.25, 101.25, 123.75, 146.25, 168.75, 213.75, 236.25, 303.75, 326.25, 348.75)), (1, (56.25, 101.25, 123.75, 168.75, 191.25, 281.25, 303.75, 348.75)), (2, tuple(x for x in np.arange(16) * 22.5 + 11.25)), (3, tuple(x for x in np.arange(16) * 22.5 + 11.25))):
        for a in L: h.pose('applique', pol(a, 9.27, Z[n] + (2.05 if n < 2 else 1.75)), a, branches=1 if n == 1 else 2)
    for a in (11.25, 33.75): h.pose('applique', pol(a, 9.20, 2.5), a, branches=2, grand=1.15)
    # coin de lecture, sous les grandes fenêtres
    h.pose('fauteuil', P(4, 6.55), 4 + 14, grand=1.08); h.pose('fauteuil', P(28.5, 7.35), 28 - 8, grand=1.05, graine=5); h.pose('gueridon', P(17, 7.15), 20, rayon=.44); h.pose('tapis', P(14, 6.3, .016), 10, forme='rond', largeur=2.9); h.pose('livres', P(18.6, 7.05, .75), 30, n=3, graine=71)
    h.pose('table_cartes', P(91, 8.1, .012), 91); h.pose('tapis', P(46, 5.35, .016), 46, largeur=2.3, longueur=1.45, graine=127, image='tapis-rouge.png')
    h.pose('chaise', P(171, 5.95), 171 + 196, modele=2, grand=.98); h.pose('echelle', P(228, 8.75, .012), 228, hauteur=3.25); h.pose('echelle', pol(119, 8.85, Z[2] + .02), 119, hauteur=2.7); h.pose('echelle', pol(300, 8.85, Z[3] + .02), 300, hauteur=2.6); h.pose('echelle', P(341, 8.72, .012), 341, hauteur=3.25, graine=4)
    h.pose('gueridon', P(301, 7.75), 20, rayon=.30, graine=8)
    # merveilles : chacune à sa vue
    w('astrolabe', T_('', 247.5, 9.42, 1.28, -.26, 2.42), 247.5 - 14, .85); h.pose('armillaire', T_('', 247.5, 9.42, .80, -.24, 2.42), 247.5, grand=1.15); w('boussole', T_('', 268, 5.75, -.62, .50, .872), 268 + 14, .62); w('longue-vue', P(33.75, 8.35), 200, 1.25, pose=.02)
    w('cadenas', P(301, 7.75, .75), 301 + 8, .62, vues='blanche,cartes,passage,entree'); w('gargouille-baille', pol(281.25, 7.72, Z[2] + .03), 281.25, .9); h.pose('longuevue', pol(306, 8.9, Z[1] + .02), 330, grand=1.9); h.pose('armillaire', pol(11.25, 7.95, Z[3] + .02), 200, grand=2.4)
    h.pose('gueridon', T_('', 165, 7.25, -1.15, .05, .012), 0, rayon=.34, graine=9)
    h.pose('plante', pol(236, 7.9, Z[1] + .02), 236, grand=1.3, retombee=1.); h.pose('plante', pol(56, 8.0, Z[2] + .02), 56, grand=1.5, retombee=1.2); h.pose('plante', pol(160, 7.95, Z[3] + .02), 160, grand=1.4, retombee=1.)
    h.pose('malle', P(190, 8.3), 190 + 8, grand=.9); h.pose('livres', P(223, 7.9), 20, n=6, grand=1.25, graine=33); h.pose('livres', P(199.5, 4.9), 60, n=4, grand=1.2, graine=34); h.pose('livres', P(309, 6.55), 110, n=5, grand=1.2, graine=35); h.pose('livres', P(322, 7.9), 10, n=7, grand=1.25, graine=36); h.pose('livres', P(345, 8.5), 80, n=5, grand=1.2, graine=37)
    h.pose('bougie', P(301.6, 7.55, .75), 0, hauteur=.15, graine=24); h.pose('bougie', T_('', 268, 5.75, -1.08, -.42, .872), 0, hauteur=.20, graine=25); h.pose('bougie', T_('', 46, 6.55, -1.12, -.10 - .25, .842), 0, hauteur=.16, graine=26)
    h.pose('livres', pol(267, 8.9, Z[1] + .02), 40, n=6, grand=1.25, graine=38); h.pose('livres', pol(309, 8.1, Z[1] + .02), 100, n=3, grand=1.2, graine=39)

TORCHERE = A(-5.289, -1.2654, .0)
LETTRES = [(-3.9, 3.0, .020, 20, .20, 'feuille'), (-5.9, 3.1, .020, 100, .17, 'pli'), (-6.55, 4.35, .020, -30, .20, 'feuille'), (-5.15, 5.9, .018, 60, .17, 'cachet'), (-2.2, 5.6, .020, 15, .20, 'feuille'), (-2.75, 5.95, .018, 80, .16, 'timbre'), (-4.3, 4.3, .020, 140, .18, 'pli'), (-1.9, -4.45, .020, 30, .20, 'feuille'), (-3.55, -4.0, .018, -50, .17, 'cachet'), (-6.6, -2.1, .020, 75, .2, 'feuille'), (-6.3, -3.0, .018, 10, .17, 'pli'), (.7, -5.5, .020, 40, .2, 'feuille'), (3.1, 3.9, .034, 25, .2, 'feuille'), (4.0, 3.2, .020, 110, .18, 'timbre'), (-8.3, -2.9, 4.53, 20, .2, 'feuille'), (-8.35, -.6, 4.53, 70, .17, 'cachet')]
def desordre(h):
    """Papiers, rubans, feuilles volantes, nids et livres en vol, traînée de sable d'or."""
    f = h.f; g = np.random.default_rng(12); C = ('parchemin', 'pages')
    for i in range(34 if not h.lod else 0):       # cartes et feuillets qui traînent, un coin relevé
        a, r = g.uniform(0, 360), g.uniform(5.2, 8.7); t = g.uniform(.12, .24); an = g.uniform(0, 6.3); c = pol(a, r, .006 + .0006 * i); k = g.uniform(.0, .05); V, F, _ = T.grille(lambda p, q: c + np.stack([((p - .5) * math.cos(an) - (q - .5) * 1.35 * math.sin(an)) * t, ((p - .5) * math.sin(an) + (q - .5) * 1.35 * math.cos(an)) * t, k * np.clip(p + q - 1.2, 0, 1) ** 2 * 2 + .002 * np.sin(p * 6)], -1), 5, 5); f.ajoute(C[i % 2], V, F)
    for a, r, l in ((233, 8.35, .9), (230, 8.5, 1.1), (199, 8.6, .8), (96, 7.2, .9), (52, 8.2, 1.0), (320, 8.55, .7)):        # rouleaux de cartes au sol
        b = g.uniform(0, 360); p = pol(a, r, .05); rouleau_(f, p - pol(b, l / 2), p + pol(b, l / 2), .045)
    for a in (236.25, 56.25, 303.75, 168.75):           # grands rouleaux debout contre les pilastres
        for j in range(3): p = pol(a + (j - 1) * .9, 8.92 - .06 * (j % 2), .01); rouleau_(f, p, p + pol(a + (j - 1) * .5, .30 + .05 * j, 1.35 + .25 * j), .045)
    f.tourne('bois_clair', TORCHERE, A((.15, 0), (.155, .025), (.10, .045), (.045, .07), (.060, .10), (.032, .14), (.026, .30), (.040, .36), (.026, .42), (.022, .62), (.042, .70), (.028, .74), (.055, .80), (.092, .835), (.095, .868), (.001, .870)), 24)        # le guéridon d'une seule bougie, au coin de la table marine
    # le fil du sable : du pupitre vers le passage
    c = courbe_([(-2.95, -4.75, .003), (-3.4, -3.2, .003), (-3.0, -.8, .003), (-3.8, 1.3, .003), (-4.2, 3.4, .003), (-5.9, 5.9, .003)], 700)
    for p in c if not h.lod else (): f.boule('sable_or', p + A(g.normal(0, .035), g.normal(0, .035), 0), g.uniform(.0015, .0045), 4) if g.uniform() < .8 else None
    # livres perchés et nids sous la voûte
    for a, r, z, pt in ((338, 8.83, CORN + .29, 3), (352.5, 8.86, CORN + .29, 2), (11, 8.84, CORN + .29, 2), (30, 8.84, CORN + .29, 3), (305, 8.84, CORN + .29, 2), (281, 8.84, CORN + .29, 2), (250, 8.84, CORN + .29, 3), (55, 8.84, CORN + .29, 2)): h.nid(pol(a, r, z), g.uniform(.30, .40), 80, pt)
    h.nid(pol(163.6, 7.66, Z[3] + 1.10), .235, 130, 3); h.nid(pol(151.5, 7.66, Z[3] + 1.10), .20, 110, 2); h.livre_ouvert(pol(166.6, 7.68, Z[3] + 1.16), 20, .55, .1, -.45, .17, .25, 0)        # ceux que l'on voit de près, sur la rambarde
    for a in (345, 2, 20, 38, 321, 294, 262, 229, 75, 140): h.livre_ouvert(pol(a + g.uniform(-2, 2), 8.72, CORN + .32), a + 180 + g.uniform(-40, 40), g.uniform(.35, .8), g.uniform(-.15, .15), g.uniform(-.3, .1), .15, .22, int(g.integers(0, 12)))
    V = [((-1.9, 2.6, 5.6), 40, .55, .35, -.2, 0), ((2.3, 1.5, 6.7), 300, .7, -.35, -.15, 6), ((1.15, -4.3, 14.15), 25, .5, .3, -.1, 2), ((-1.8, -.9, 15.4), 110, .65, -.3, -.25, 3), ((3.4, -3.2, 14.9), 330, .45, .25, -.1, 0)]
    if h.reve: V += [((lambda a, r, z: tuple(pol(a, r, z)))(i * 23. + 9 * math.sin(i), 2.3 + 2.6 * abs(math.sin(i * 1.7)), 3.4 + 10.5 * i / 46), g.uniform(0, 360), g.uniform(.2, .9), g.uniform(-.6, .6), g.uniform(-.4, .2), int(g.integers(0, 12))) for i in range(46)]
    for c_, az, o, ro, ta, fam in V: h.livre_ouvert(c_, az, o, ro, ta, .30, .44, fam)
    # toiles d'araignée où l'on passe peu
    for a, z in ((348.75, 7.7), (56.25, 7.8), (123.75, CORN - .3)): R = face(int(round((a - 11.25) / 22.5)) % 16); h.toile_araignee(pol(a, 9.15, z), -R.ex, -UP, .55)

def peindre(h):
    """Pose les images : cartes, mosaïque, voûte."""
    M = {}
    for nom, image, V, F, UV, k in h.toiles:
        k = dict(k); mat = k.pop('mat', 'carte'); c = T.chemin(image); cle = (mat, image, str(k))
        if h.M is None: m = None
        elif h.argile_: m = h.M['taille']
        elif cle in M: m = M[cle]
        elif c is None: print('image absente', image); m = h.M['parchemin'] if mat == 'carte' else h.M['ardoise' if mat == 'mosaique' else 'velours_bleu']
        else: m = M[cle] = T.mosaique(nom, c, R=RSOL) if mat == 'mosaique' else T.voute(nom, c) if mat == 'voute' else T.decoupe(nom, c, k['decoupe'] == 2) if k.get('decoupe') else T.carte(nom, c, **k)
        o = T.uvmaille(nom, V, F, UV, m, 'nuit' if mat == 'voute' else '')

def matieres_():
    """Matières du hall, plus celles de la pièce."""
    import matieres as MT
    M = MT.toutes(); s = MT.simple; im = lambda n, **k: T.carte(n.split('.')[0], T.chemin(n), **k) if T.chemin(n) else s(n, (.5, .4, .25))
    M.update(livre=T.livre(), pages=T.pages(), parchemin=T.parchemin(), fond=s('fond', (.022, .010, .007), .8), tenture=T.damas(), ardoise=T.ardoise(), porphyre=MT.carreau('porphyre', (.09, .012, .014), (.20, .035, .032), (.32, .18, .12), .16), plomb=T.etain(), verre=s('verre_plein', (1, 1, 1), .02, Transmission_Weight=1., IOR=1.45), verre_vert=T.verre_vert(),
             ampoule=MT.lueur('ampoule', (1., .62, .27), 9.), sable_or=T.sable(force=.85), filet_or=MT.lueur('filet_or', (1., .46, .08), 9.), lueur_or=MT.lueur('lueur_or', (1., .46, .09), 4.5), encre=s('encre', (.004, .006, .030), .06, Coat_Weight=1.), email_noir=s('email_noir', (.010, .010, .013), .12, Coat_Weight=1.), email_bleu=T.N and MT.carreau('email_bleu', (.010, .045, .16), (.03, .13, .30), (.5, .38, .12), .10),
             email_vert=MT.carreau('email_vert', (.010, .085, .050), (.03, .20, .11), (.5, .38, .12), .10), email_ocre=MT.carreau('email_ocre', (.42, .17, .03), (.62, .32, .08), (.16, .05, .02), .12), porphyre_lisse=s('porphyre_lisse', (.28, .030, .028), .14, Coat_Weight=.8), ivoire=s('ivoire', (.66, .56, .38), .28, Coat_Weight=.4), porcelaine=s('porcelaine', (.78, .75, .68), .10, Coat_Weight=1.), cuivre=MT.laiton('cuivre', (.72, .26, .11), (.10, .035, .02), rug=.24),
             terre=s('terre', (.24, .10, .05), .75), creux=s('creux', (.012, .006, .004), .9), cuir_rouge=s('cuir_rouge', (.13, .014, .012), .42, Coat_Weight=.25), livre_rouge=s('livre_rouge', (.55, .010, .012), .30, Coat_Weight=.7, Emission_Color=(1., .03, .02, 1), Emission_Strength=.06), etoile_or=MT.lueur('etoile_or', (1., .58, .10), 1.6), corde_or=s('corde_or', (.55, .33, .09), .6), crayon=s('crayon', (.55, .06, .03), .4, Coat_Weight=.5), crayon2=s('crayon2', (.05, .20, .32), .4, Coat_Weight=.5),
             gres=T.gres(), gres_tete=T.gres('gres_tete', .10), coussin_rouge=T.velours_use(), trait=s('trait', (.022, .018, .014), .9), eau=T.eau(), herbier=im('herbier-pages.png', rug=.8), globe=im('globe-monde.png', rug=.35, vernis=.6), cherche=im('cherche.png', rug=.5, patine=.4), loupe=im('cherche.png', rug=.25, vernis=1., lum=.10, patine=.25), bronze=MT.laiton('bronze', (.46, .26, .09), (.10, .055, .022), rug=.46), **{'carte-table': im('carte-encre.png')})
    M.update(ruban_sombre=s('ruban_sombre', (.16, .014, .016), .5), pierre_sombre=MT.pierre('pierre_sombre', (.055, .058, .056), (.10, .095, .080), (.035, .042, .044), (.085, .075, .060)), taille_sombre=MT.pierre('taille_sombre', (.075, .075, .068), (.13, .12, .10), (.055, .058, .055)), marche=MT.pierre('marche', (.09, .085, .075), (.15, .14, .115), (.065, .065, .060), rug=.6), eau_vive=T.eau('eau_vive', True), bois_navire=M['bois_clair'], ecailles=T.ecailles(), **{'feuille-' + n: T.decoupe('feuille-' + n, T.chemin(f'feuille-{n}.png')) for n in ('fougere', 'crosse', 'doree', 'rameau') if T.chemin(f'feuille-{n}.png')}, oeil_ambre=MT.lueur('oeil_ambre', (1., .48, .05), 2.2))
    M.update({'mobile-' + k: M[k] for k in ('laiton', 'cadre', 'email_noir')})
    E = [(.02, .07, .17), (.14, .016, .018), (.018, .095, .055), (.24, .105, .018), (.07, .022, .10), (.020, .11, .12), (.018, .018, .024), (.17, .045, .05)]
    for i, l in enumerate('abcd'): c = T.chemin(f'symboles-{l}.png'); M[f'symboles-{i}'] = T.medaille(f'symboles-{i}', c, E) if c else M['laiton']
    for i, n in enumerate(('rosace', 'rosace2')):
        c = T.chemin(n + '-trait.png') or (T.rosace(os.path.join(T.IMAGES, n + '-trait.png'), graine=i + 1) if T.IMAGES else None); M[n] = T.carte(n, c, rug=.8) if c else M['parchemin']
    return M

# ==================================================================== scène
def construire(reve=False, lod=0, argile=False):
    import bpy, matieres, portes, portes2
    bpy.ops.wm.read_factory_settings(use_empty=True); h = Biblio(reve, lod); h.argile_ = argile; h.M = None if lod else matieres_()
    if argile:
        g = matieres.simple('argile', (.34, .33, .31), .75); h.M = {k: (m if k in LUEURS or k in ('braise', 'faisceau') else g) for k, m in h.M.items()}
    # travées
    for n in range(4):
        for k in range(16):
            c = PROG[n][k]; R = face(k)
            if c == 'L': h.rayonnage(k, n)
            elif c == 'C': h.baie_carte(k, n, *CARTES[(n, k)])
            elif c == 'F': w = (0, .95, 2.55, 6.35); h.mur(k, 0, 8.15, [ogive(w[2], w[3]) + w[:2]]); h.fenetre(k, *w, claire=True); h.f.dalle('bois_clair', R, boite(-1.62, .44, 1.62, .50), -.16, .36, .015); h.f.dalle('planche', R, boite(-1.58, 0, 1.58, .44), -.06, .0, .01)
            elif c == 'f': w = (0, Z[3] + .55, 1.2, 2.35); h.mur(k, Z[3], CORN, [ogive(w[2], w[3]) + w[:2]]); h.fenetre(k, *w)
            elif c == 'P': h.mur(k, 0, 4.3)
            elif c == 'X': h.passage(k)
            elif c == 'T': h.f.dalle('planche', R, boite(-1.86, 0, 1.86, LIBRE[0]), .05, .12, .01)
            h.pilastre_mur(22.5 * k + 11.25, 0 if (n == 0) else Z[n], (8.0 if (n == 0 and k in (0, 1)) else Z[n] + LIBRE[n]), 'taille' if k in (0, 1) and n == 0 else 'bois', .52 if k in (0, 1) and n == 0 else .40) if not (n == 1 and k in (0, 1)) else None
    for k in range(16):
        R = face(k, 10.06); c = PROG[0][k]
        for z0, u0, u1 in (((8.1, -2.05, 2.05),) if c == 'F' else ((3.1, -2.05, 2.05), (-.1, -2.05, -.96), (-.1, .96, 2.05)) if c == 'X' else ((-.1, -2.05, 2.05),)): h.f.plan('mortier', R, boite(u0, z0, u1, CORN + .6 if u1 - u0 > 3 else 3.1), (), 0)
    for n in (1, 2, 3): h.coursive(n)
    h.colimacon(); h.sol(); h.coupole(); h.rideau_cartes('sirene', 247.5, 2.74, 4.16, 13.7)
    for v in VOILES: h.voile(*v)
    f = h.f; f.tube('laiton', np.array([(0, 0, 10.35), (0, 0, 19.9)]), .016, 8)
    if not lod: [f.boule('laiton', (0, 0, z), .045, 10) for z in np.arange(10.6, 19.8, .55)]
    for a, b in ((202.5, 236.), (328., 348.)): aa = np.linspace(a, b, 9); f.tube('laiton', np.array([pol(x, 9.12, 3.28) for x in aa]), .018, 8)        # rail des échelles
    implanter(h); desordre(h)
    if reve: h.debordement()
    h.obs = f.objets(h.M, True, 'biblio')
    for o in h.obs: o.lightgroup = LUEURS.get(o['mat'], '')
    peindre(h); h.faits = meubler(h)
    # la porte vers le hall : un grand livre relié, entre ses propres rayons
    r = portes2.porte_livre(.0); r.location = gauchir(pol(135, 9.50, .0)); r.rotation_euler = (0, 0, -math.radians(135)); r.scale = (1.12,) * 3; r['bibelot'] = 'porte-hall'
    hall.DECOR, hall.PORTRAITS, hall.LETTRES = T.IMAGES, '', LETTRES; hall.poser(h, lod); hall.papiers(h, lod)
    if not lod:       # la nuit, dehors : mer vide, aurore
        c = T.chemin('nuit-large.png'); V, F, UV = T.grille(lambda p, q: np.stack([32 * np.sin(np.radians(-50 + 145 * p)), 32 * np.cos(np.radians(-50 + 145 * p)), -24.7 + 83.2 * q], -1), 40, 8); UV = UV * (.675, 2.08) + (.10, -.33)
        o = T.uvmaille('ciel', V, F, UV, T.ciel('ciel', c, 1.5) if c else matieres.lueur('ciel', (.02, .10, .2), 1.), 'nuit', gauche=False); o.visible_shadow = o.visible_diffuse = False; lumieres(h)
    return h

REG = dict(nuit=24., bougie=42., lampe=1., carte=1., sable=1., monde=.012)
def lumieres(h, reg=None):
    """Groupes : nuit (fenêtres, voûte), bougies (appliques, planétaire), lampe (opalines vertes, lampes des cartes), sable (filet, tiroir, passage)."""
    import bpy
    r = dict(REG, **(reg or {})); s = bpy.context.scene; vl = s.view_layers[0]; L = hall.lampe; G = gauchir
    for g in ('nuit', 'bougies', 'sable', 'lampe'): vl.lightgroups.add(name=g)
    vues_ = set()
    for o in list(s.objects):
        if o.type == 'LIGHT':
            o.visible_camera = False
            if not o.lightgroup: o.lightgroup = 'bougies'
            if o.data.name in vues_: continue        # les copies partagent leur lampe
            vues_.add(o.data.name)
            if o.lightgroup == 'bougies' and o.data.energy < 30: o.data.energy = r['bougie']; o.data.shadow_soft_size = .035; o.data.color = (1., .47, .13)
            elif o.lightgroup == 'lampe': o.data.energy *= r['lampe'] * 2.2
    for f in h.feux:
        R = f['R']; L('nuit', 'AREA', G(R(f['u'], f['z'], -.14)), r['nuit'] * f['w'] * f['h'] * (.55 if f['claire'] else .8), (.13, .54, .90), 'nuit', -R.n + A(0, 0, -.30), shape='RECTANGLE', size=f['w'] * .8, size_y=f['h'] * .8)
    for q in h.spots: L('carte', 'AREA', G(q['p']), q['e'] * r['carte'], q['c'], 'lampe', q['vers'], shape='RECTANGLE', size=q['w'], size_y=.10, spread=math.radians(150))
    M = lambda nom, p: np.array(h.faits[nom].matrix_world) @ np.r_[p, 1.]; L('sable', 'POINT', M('herbier_geant', h.sable + A(0, -.10, .34))[:3], 34. * r['sable'], (1., .52, .12), 'sable', shadow_soft_size=.16); L('sable_page', 'POINT', M('herbier_geant', h.sable + A(0, -.05, 1.25))[:3], 9. * r['sable'], (1., .55, .15), 'sable', shadow_soft_size=.06)
    L('tiroir', 'POINT', M('fichier', h.tiroir_or)[:3], 3.4 * r['sable'], (1., .52, .13), 'sable', shadow_soft_size=.06)
    for i, p in enumerate(h.lueurs): L('passage', 'POINT', G(p), (16., 20., 24., 26., 26., 26., 3.)[i] * r['sable'], (1., .46, .09), 'sable', shadow_soft_size=.07)        # dans le puits, la seule lueur du sable
    for a in range(0, 360, 45): L('corniche', 'AREA', pol(a + 8, 8.5, CORN + .5), 26., (1., .56, .22), 'bougies', -pol(a + 8, .55) + UP, shape='DISK', size=.5, spread=math.radians(140))     # la voûte, éclairée d'en bas
    q = L('mosaique', 'AREA', (0, 0, 7.6), 330., (1., .60, .28), 'bougies', (0, 0, -1), shape='DISK', size=1.2, spread=math.radians(110)); q.visible_glossy = False; L('renfort_centre', 'POINT', (0, 0, 5.4), 50., (1., .54, .20), 'bougies', shadow_soft_size=.5); L('nids', 'AREA', pol(159, 9.0, 14.7), 14., (1., .60, .27), 'bougies', pol(159, -1.4) - UP * 1.5, shape='DISK', size=.4); L('chat', 'AREA', (-4.9, 5.3, 2.0), 46., (1., .62, .30), 'bougies', (1.95, -1.0, -1.75), shape='DISK', size=.45); L('renfort_haut', 'POINT', (1.5, 1.5, 12.4), 110., (1., .54, .20), 'bougies', shadow_soft_size=.6)
    if h.reve:        # la mer du sol luit d'en dessous
        for x, y in ((-2., 1.8), (2.2, 1.2), (.3, -2.6), (-2.6, -1.9)): q = L('fond', 'POINT', (x, y, -.38), 16., (.18, .80, .85), 'nuit', shadow_soft_size=.3); q.visible_glossy = q.visible_transmission = False
    w = bpy.data.worlds.new('nuit'); s.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.10, .32, .60, 1); b.inputs[1].default_value = r['monde']; w.lightgroup = 'nuit'

def tiroirs(h):
    """Les quarante-huit tiroirs : module, rang, colonne, coins (repère Blender) et coins dans la vue `fichier` (fractions du panorama)."""
    hall.VUES = VUES; W = np.array(h.faits['fichier'].matrix_world); out = []
    for t in h.tiroirs: c = [(W @ np.r_[p, 1.])[:3] for p in t['coins']]; out.append(dict(id=MODULES[t['i']] if MODULES[t['i']] != '-' else f"reserve-{t['i'] - 42}", rang=t['rang'], colonne=t['colonne'], coins=c, vue=[[round(float(x), 5) for x in hall.projeter(p, 'fichier')] for p in c]))
    return out
USAGE = {'carte-kraken': 'kraken', 'carte-blanche': 'blanche', 'carte-vents': 'cherche', 'carte-labyrinthe': 'coursive', 'carte-abysses': 'abysses', 'carte-iles': 'abysses', 'carte-tortue': 'graveur', 'carte-encre': 'graveur', 'carte-sirene': 'fichier', 'carte-horloges': 'chat', 'carte-foret': 'chat', 'voile-serpent': 'coursive', 'voile-dormeurs': 'chat', 'voile-ville': 'entree',
         'page-gauche': 'herbier', 'page-droite': 'herbier', 'feuille': 'graveur', 'tableau': 'cherche', 'loupe': 'cherche', 'carte-table': 'cartes'}
def traversees(h, monde):
    """Ce que l'on traverse : coins (bas gauche, bas droite, haut droite, haut gauche) ou contour, en mètres et dans la vue d'usage (fractions du panorama) ; `large` : largeur à l'écran, en points d'un panorama de 2048. `monde(meuble, p)` -> point."""
    hall.VUES = VUES; out = []; vus = set()
    def note(i, P, forme='coins'):
        v = USAGE[i]; q = np.array([hall.projeter(p, v) for p in P]); out.append(dict(id=i, vue=v, forme=forme, points=[[float(x) for x in p] for p in P], ecran=[[round(float(a), 5), round(float(b), 5)] for a, b in q], large=int(round(float(np.ptp(q[:, 0])) * 2048))))
    for nom, im, V, F, UV, k in h.toiles:
        if nom in USAGE and nom not in vus: vus.add(nom); UV = np.asarray(UV); V = np.asarray(V).reshape(-1, 3); note(nom, [gauchir(V[int(np.argmin(np.abs(UV - c).sum(1)))]) for c in ((0, 0), (1, 0), (1, 1), (0, 1))])
    for (m, i), P in h.contours.items(): note(i, [monde(m, p) for p in P], 'contour' if i == 'loupe' else 'coins')
    for i, c, r, v in (('globe', monde('globe_geant', A(0, 0, 1.18)), .60, 'entree'),):        # silhouette de la sphère, vue de l'œil
        o = A(*VUES[v]['pos']); d = c - o; L = np.linalg.norm(d); d = d / L; x = unit(np.cross(d, UP)); y = np.cross(x, d); a = math.asin(r / L); USAGE[i] = v; note(i, [o + L * math.cos(a) * (d * math.cos(a) + (x * math.cos(b) + y * math.sin(b)) * math.sin(a)) for b in np.arange(24) * PI / 12], 'contour')
    USAGE['mosaique'] = 'galerie'; note('mosaique', [pol(b, RSOL, 0) for b in np.arange(32) * 11.25], 'contour'); return out
def lieux(h, app):
    """Objets touchés, cercles, tiroirs et sable, pour lieux.json."""
    import bpy
    M = lambda nom, p: (np.array(h.faits[nom].matrix_world) @ np.r_[p, 1.])[:3]; to = lambda i, p, r, e, de=None, **k: dict(id=i, centre=app(p), rayon=r, etiquette=e, **({'de': de} if de else {}), **k)
    J = dict(piece='bibliotheque', calques={} if h.reve else dict(graveur=dict(sans='graveur-sans', masque='graveur-machine', quoi='pendules, bras et stylo')), touches=[to('herbier', M('herbier_geant', A(0, -.2, 1.3)), 1.1, 'L’herbier géant', module='herbier'), to('graveur', M('graveur', A(0, 0, 1.2)), .9, 'La machine à rosaces', module='graveur'), to('cherche', M('pupitre', A(0, 0, 1.15)), .8, 'Cherche et trouve', module='cherche'), to('chat', M('chat_pierre', A(0, 0, .25)), .5, 'Le chat de pierre. Il dort depuis le début.'),
        to('globe', M('globe_geant', A(0, 0, 1.18)), .75, 'Un globe. Mais de quel monde ?'), to('planetaire', A(0, 0, 8.35), 1.9, 'Le planétaire'), to('livre-rouge', gauchir(h.rouge), .25, 'Le livre rouge', ['passage', 'cartes', 'blanche']), to('carte-blanche', face(13)(0, 2.4, 0), 1.3, 'Cette carte attend la suite.', ['blanche', 'cartes', 'passage']), to('porte-hall', pol(135, 9.3, 1.4), 1.3, 'Vers le hall', ['entree', 'chat', 'graveur', 'herbier'], vers='hall')],
        cercles=[dict(vers=i, de=voisins(i), pos=app(q)) for i, (q, n) in PLACES.items()], sable=dict(haut=app(M('herbier_geant', h.sable + A(0, .07, 1.)), ), bas=app(M('herbier_geant', h.sable))), tiroirs=[dict(t, coins=[app(c) for c in t['coins']]) for t in tiroirs(h)], traversees=[dict(t, points=[app(c) for c in t['points']]) for t in traversees(h, M)])
    from mathutils import Vector
    for o in bpy.context.scene.objects:
        if o.name.startswith('merveille-'): b = [q.matrix_world @ Vector(c) for q in o.children_recursive if q.type == 'MESH' for c in q.bound_box]; lo, hi = np.min(b, 0), np.max(b, 0); J['touches'].append(to(o['bibelot'], (lo + hi) / 2, round(float(np.max(hi - lo)) * .45, 2), hall._CAT[o['bibelot']]['etiquette']))
    return J
