"""Le salon du feu. `construire(reve=False, lod=0, argile=False)` bâtit la scène Blender. Lancé seul (par bl.sh), il rend :
  salon.py --apercu=<vue,vue> [--argile] [--rebatir] [--reve] [--l=640 --e=24 --t=45] [--sortie=…/%s.exr]   aperçus
  salon.py --vue=<vue> [--l= --n= --e=]      une passe du panorama (reprenable)      salon.py --geometrie=<dossier>   decor.glb, lieux.json
Repère : X est, Y nord, Z haut, mètres, origine au sol au centre de la pièce (centre = (-18, -2) du repère du hall). Murs intérieurs x = ±9, y = ±7.
Ouest : la cheminée-chouette, face à l'entrée. Nord : les grands tableaux. Sud : la fenêtre sur la mer. Est : la porte basse du hall, sous la tribune.
Groupes de lampes : nuit, bougies, sable (= LE FEU, canal vivant des fichiers du contrat), lampe (verre coloré, lampe à lave)."""
import sys, os, math, json, time, glob
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hall as HL
from hall import Hall, ogive, plein, rond, carre, large, pol
from forge import Forge, Repere, A, unit, gauchir, rect, coupe, dedans
PI = np.pi; LX, LY = 9., 7.; Z1, ZC, ZF = 1.70, 6.35, 10.6     # lambris, corniche, faîte
IMG = os.environ.get('SALON_IMAGES', ''); MOB = os.environ.get('MANOIR_IMAGES', '')
def img(nom):
    for d in (IMG, MOB, HL.PORTRAITS, HL.DECOR):
        if d and os.path.exists(os.path.join(d, nom)): return os.path.join(d, nom)

VUES = dict(
    seuil=dict(pos=(6.75, 3.55, 1.62), az=257, el=9, champ=48, nom='Passer la porte basse'),
    tapis=dict(pos=(-.45, -.25, 1.50), az=271, el=13, champ=46, arrivee=(0, -5), nom='Au milieu du tapis'),
    ras=dict(pos=(-4.45, 1.42, .19), az=255, el=15, champ=47, nom='À hauteur de pantoufles'),
    foyer=dict(pos=(.27, 0., 2.16), az=270, el=0, champ=40, nom='Devant le feu'),
    chouette=dict(pos=(-4.75, -1.35, 3.60), az=292, el=4, champ=45, nom='Bec à nez avec la chouette'),
    manteau=dict(pos=(-8.10, .95, 6.06), az=99, el=-16, champ=48, nom='Sur la cheminée, entre les bougies'),
    chasse=dict(pos=(-1.2, .5, 1.65), az=356, el=13, champ=48, arrivee=(0, -7), nom='Devant les grands tableaux'),
    lave=dict(pos=(4.75, 2.15, 1.22), az=214, el=3, champ=45, nom='Près de la lampe à lave'),
    fenetre=dict(pos=(1.05, -5.15, 1.45), az=238, el=8, champ=47, arrivee=(5, -5), nom='Le banc de la fenêtre'),
    piano=dict(pos=(2.35, -2.75, 1.50), az=141, el=9, champ=47, arrivee=(0, -7), nom='Le coin du piano'),
    trophee=dict(pos=(7.12, 5.05, 1.74), az=71, el=3, champ=45, arrivee=(7, 1), nom='Nez à nez'),
    cabinet=dict(pos=(5.15, -.9, 1.45), az=88, el=5, champ=47, arrivee=(-4, -7), nom='Sous la tribune'),
    tribune=dict(pos=(7.02, 2.35, 5.55), az=252, el=-13, champ=48, nom='Monter à la tribune'))
VUES['foyer-feu'] = dict(pos=(.27, 0., 2.16), az=270, el=0, champ=26.3, nom='')   # réservée au module Feu : 3:2, de face, sans flammes ni bûches

# peintures : mur, u, z, largeur (3:2), cadre
TABLEAUX = dict(dejeuner=('N', -6.85, 3.30, 3.0, .24), chasse=('N', -2.25, 3.62, 4.35, .32), tonte=('N', 2.55, 3.30, 3.15, .24), peche=('N', 6.75, 3.30, 3.0, .24),
                bergere=('O', -5.05, 3.25, 2.65, .20), cartes=('S', -4.95, 3.28, 2.7, .22), canards=('S', 7.55, 3.25, 2.15, .17), loup=('E', -1.55, 2.62, 2.05, .16), corbeaux=('E', 2.65, 2.62, 2.05, .16), escargot=('E', -.6, 6.35, 4.5, .32))
# places des trophées : (x, y, z), az, largeur, hauteur, avancée, entier ?, identifiant voulu
TROPHEES = dict(honneur=((-8.42, 0., 7.55), 270, 3.0, 2.3, 1.5, 0, 'mammouth'), cathedrale=((-8.90, 4.9, 4.35), 270, 1.8, 1.5, 1., 0, 'morse'), coin=((-8.90, -5.05, 5.35), 270, 1.8, 1.3, .9, 0, 'autruche'),
                pilastre1=((-4.95, 6.72, 3.30), 0, 1., 1.7, 1.1, 0, 'lievre'), pilastre2=((.45, 6.72, 3.30), 0, 1., 1.7, 1.1, 0, 'cerf'), pilastre3=((4.65, 6.72, 3.30), 0, 1., 1.7, 1.1, 0, 'phacochere'),
                hautg=((-6.85, 6.85, 5.45), 0, 2.2, 1.3, 1., 0, 'truite'), vide=((8.93, 5.36, 2.06), 90, .74, .80, .3, 0, 'ecusson'), fenetre=((2.70, -6.80, 3.35), 180, .9, 1.5, 1., 0, ''), intime=((8.90, 6.26, 2.02), 90, 1.2, 1.55, 1., 0, 'licorne'),
                tribune=((7.05, -.30, 4.0), 90, 3.4, 1.3, .9, 0, 'dragon'), entiere=((5.6, 5.7, 0.), 20, 1.5, 1.8, 0, 1, ''),
                cloche=((8.56, -2.18, .875), 90, .62, .80, 0, 0, 'grenouille'), suspendu=((-2.2, -5.0, 3.95), 215, 1.05, 1.25, 0, 0, 'globe'))

MURS = dict(N=Repere(A(0, LY, 0), A(1, 0, 0), A(0, 0, 1), A(0, 1, 0)), S=Repere(A(0, -LY, 0), A(-1, 0, 0), A(0, 0, 1), A(0, -1, 0)), E=Repere(A(LX, 0, 0), A(0, -1, 0), A(0, 0, 1), A(1, 0, 0)), O=Repere(A(-LX, 0, 0), A(0, 1, 0), A(0, 0, 1), A(-1, 0, 0)))
AZ = dict(N=0, E=90, S=180, O=270); FX = (-4.95, .45, 4.65); ECH, HD = 1.60, .55       # fermes de la charpente ; échelle de la cheminée, saillie de la hotte
FEN = dict(u=1.55, l=8.0, h=6.05, prof=1.0)                                 # embrasure de la grande fenêtre (u sur le mur S : x = -u)

class Salon(Hall):
    def __init__(s, reve=False, lod=0): super().__init__('reve' if reve else 'reel', lod); s.reve = reve
    # ------------------------------------------------ boiseries
    def lambris(s, R, u0, u1, h=Z1, mat='bois'):
        """Soubassement gothique : plinthe, montants, arcs aveugles, boutons, cymaise."""
        f = s.f; q = lambda a, b, c, d: A((a, b), (c, b), (c, d), (a, d)); n = max(1, int(round((u1 - u0) / .74))); w = (u1 - u0) / n
        f.dalle(mat, R, q(u0, 0, u1, h), -.03, .06, .004)
        f.poutre('bois', R(u0, .13, -.06), R(u1, .13, -.06), .13, .26, ch=.02)
        if s.lod: f.poutre('bois', R(u0, h, -.06), R(u1, h, -.06), .2, .12); return
        f.poutre('bois_clair', R(u0, .285, -.075), R(u1, .285, -.075), .075, .045, ch=.014)
        for z, l, e, m in ((h - .05, .15, .10, 'bois'), (h + .015, .25, .05, 'bois_clair'), (h - .13, .09, .045, 'bois_clair'), (h + .055, .17, .03, 'bois')): f.poutre(m, R(u0, z, -l / 2 + .02), R(u1, z, -l / 2 + .02), l, e, ch=.014)
        for i in range(n + 1): u = min(max(u0 + w * i, u0 + .03), u1 - .03); f.poutre('bois', R(u, .28, -.05), R(u, h - .14, -.05), .09, .075, R.n, .014)
        for i in range(n):
            c = u0 + w * (i + .5); hh = h - .50; o = ogive(w - .15, hh, 8, .9) + (c, .335); P = R(o[:, 0], o[:, 1], -.055); f.balaye('bois_clair', P, *rect(.045, .055, .012), haut=R.n, ch=0)
            o = ogive(w - .30, hh - .11, 8, .9) + (c, .38); f.dalle('bois', R, o[::-1], -.060, .0, .022)
            z = .335 + hh - .30; f.boule('laiton', R(c, z, -.065), .020, 8); [f.boule('bois_clair', R(c + .055 * math.cos(a), z + .055 * math.sin(a), -.062), .020, 8) for a in np.arange(4) * PI / 2]
            for d in (-1, 1): x = c + d * (w / 2 - .11); t = np.linspace(0, 1, 7); f.tube('bois_clair', R(x - d * .09 * np.sin(t * PI), h - .165 - .13 * t, -.055), .011, 5, R.n)
    def pilastre_mur(s, R, u, z1=ZC - .25, l=.44, e=.26, bas=0.):
        """Pilastre à trois colonnettes, base et chapiteau feuillu."""
        f = s.f; p = lambda z, v=0., du=0.: R(u + du, z, v); f.poutre('bois', p(bas, -e / 2), p(z1, -e / 2), l, e, R.n, .03)
        if s.lod: return
        for z, k, h in ((bas + .16, .18, .32), (bas + .36, .10, .07), (Z1 + .02, .14, .13), (z1 - .62, .07, .05), (z1 - .10, .22, .20), (z1 - .25, .12, .08)): f.poutre('bois_clair', p(z - h / 2, -e / 2 - .01), p(z + h / 2, -e / 2 - .01), l + k, e + k * .8, R.n, .025)
        for du, r in ((-.13, .040), (0, .058), (.13, .040)):
            for a, b in ((bas + .40, Z1 - .06), (Z1 + .10, z1 - .66)): f.tourne('bois_clair', p(a, -e - .01, du), A((r * 1.5, 0), (r * 1.6, .03), (r, .07), (r * .92, (b - a) * .5), (r, b - a - .07), (r * 1.6, b - a - .03), (r * 1.5, b - a)), 12)
        for i in range(5): d = (i - 2) * .095; t = np.linspace(0, 1, 6); f.balaye('laiton', np.array([p(z1 - .58 + .28 * q, -e - .02 - .10 * q ** 2, d * (1 + .5 * q)) for q in t]), *rect(.085, .016, .005), haut=R.ex, ch=0, ech=[.5, .9, 1., .8, .6, .25])
    # ------------------------------------------------ murs
    def tenture(s, R, contour, trous=(), v=.0): s.f.plan('tenture', R, contour, trous, v)
    def murs(s):
        f = s.f; q = lambda a, b, c, d: A((a, b), (c, b), (c, d), (a, d)); N, S, E, W = (MURS[k] for k in 'NSEO')
        # nord : les tableaux
        s.tenture(N, q(-LX - .1, Z1 - .1, LX + .1, ZC + .2)); xs = [-LX + .22, *FX, LX - .22]
        for a, b in zip(xs[:-1], xs[1:]): s.lambris(N, a + .2, b - .2)
        for x in xs: s.pilastre_mur(N, x)
        # sud : la grande baie
        c = ogive(FEN['l'], FEN['h'], 16, .62) + (FEN['u'], .0); s.tenture(S, q(-LX - .1, Z1 - .1, LX + .1, ZC + .2), [large(c, .03)] if False else ()) if False else None
        s.baie = c; f.plan('tenture', S, q(-LX - .1, -.02, LX + .1, ZC + .25), [c], 0.); xs = [-(LX - .22), -4.65 - 1.9, -2.72, 5.82, LX - .22]
        s.lambris(S, xs[0] + .2, xs[1] - .2); s.lambris(S, xs[1] + .2, xs[2] - .2); s.lambris(S, xs[3] + .2, xs[4] - .2)
        for x in xs: s.pilastre_mur(S, x)
        # est : sous la tribune, la porte basse ; au-dessus, le pignon
        d = s.porte_hall(); f.plan('tenture', E, [(-LY - .1, -.02), (LY + .1, -.02), (LY + .1, ZC + .2), (-LY - .1, ZC + .2)], [d], 0.)
        for a, b in ((-LY + .05, -4.95), (-2.85, LY - .05)): s.lambris(E, a, b, 1.25)
        # ouest : la hotte et la chouette, la porte de la cathédrale
        d = s.porte_cathedrale(); bw, bh = s.TROU; f.plan('tenture', W, [(-LY - .1, -.02), (LY + .1, -.02), (LY + .1, ZC + .2), (-LY - .1, ZC + .2)], [d] + ([A((bw + .1, .1), (bw + .1, bh + .15), (-bw - .1, bh + .15), (-bw - .1, .1))] if s.reve else []), 0.)
        s.lambris(W, -LY + .1, -3.2); s.lambris(W, 3.2, 3.95); s.lambris(W, 5.85, LY - .1)
        for u in (-3.10, 3.10): s.pilastre_mur(W, u, l=.36)
        # corniche peinte, tout autour
        for R, L in ((N, LX), (S, LX), (E, LY), (W, LY)):
            for z, l, h, m in ((ZC + .02, .16, .10, 'bois_clair'), (ZC + .20, .12, .28, 'bois'), (ZC + .38, .30, .09, 'bois_clair'), (ZC + .46, .42, .08, 'bois')): f.poutre(m, R(-L, z, -l / 2), R(L, z, -l / 2), l, h, ch=.02, n=6)
            if not s.lod:
                for i in range(int(2 * L / .34)): u = -L + .17 + i * .34; f.dalle('ocre' if i % 2 else 'vert', R, A((u - .11, ZC + .10), (u + .11, ZC + .10), (u + .11, ZC + .25), (u, ZC + .31), (u - .11, ZC + .25)), -.145, -.10, .012)
        for R in (N, S): f.dalle('planche', R, A((-LX - .1, ZC + .1), (LX + .1, ZC + .1), (LX + .1, ZC + .95), (-LX - .1, ZC + .95)), .0, .08, .004)      # sablière : rien ne passe sous le toit
        # pignons de planches
        for R, L in ((E, LY), (W, LY)):
            toit = A((-L - .1, ZC + .1), (L + .1, ZC + .1), (L + .1, ZC + .5), (0, ZF), (-L - .1, ZC + .5)); m = int(2 * L / .30)
            for i in range(m):
                p = coupe(coupe(toit, (-1, 0), L - 2 * L * i / m - .004), (1, 0), -L + 2 * L * (i + 1) / m - .004)
                if p is not None: f.dalle('planche', R, p, .0 - s.f.al(0, .012), .06, .009, fil=1)
            for d in (-1, 1): f.poutre('bois', R(d * L, ZC + .5, -.14), R(0, ZF - .05, -.14), .26, .32, R.n, .03, n=4)
            f.poutre('bois', R(-2.9, 8.75, -.14), R(2.9, 8.75, -.14), .24, .28, ch=.03)
    def porte_hall(s):
        """La même petite porte bleue coupée en deux que dans le hall : on se baisse, et la pièce vous tombe dessus."""
        f = s.f; R = MURS['E']; u = -3.9; c = plein(1.7, 1.75) + (u, 0); s.voussoirs(R, c, .24, .36, -.10, .12, mat='taille'); f.bande('taille', R, c, 0, .32); s.planches('bleu', R, coupe(c, (0, 1), .88), .15, .21); s.planches('bleu', R, coupe(c, (0, -1), -.9), .17, .21)
        s.penture(R, u - .8, .45, .8); s.penture(R, u - .8, 1.2, .7); s.anneau(R, u + .6, .75, .07); f.dalle('fond_dore', R, [(u - .8, .0), (u + .8, .0), (u + .8, .016), (u - .8, .016)], .20, .21, .001); return c
    def porte_cathedrale(s):
        f = s.f; R = MURS['O']; u = 4.9; c = ogive(1.55, 3.15, 10) + (u, 0); s.voussoirs(R, c, .26, .36, -.12, .14); f.bande('taille', R, c, 0, .34); s.planches('pourpre', R, c, .17, .19); z = 2.2
        for a in np.arange(6) * PI / 3: f.dalle('vitrail', R, [(u + .07 * math.cos(a + .5), z + .07 * math.sin(a + .5))] + [(u + .34 * math.cos(x), z + .34 * math.sin(x)) for x in np.linspace(a + .05, a + PI / 3 - .05, 5)], .135, .15, .002, teinte=(.1 + .31 * a) % 1)
        t = np.linspace(0, 2 * PI, 41)[:-1]; f.tube('laiton', R(u + .36 * np.cos(t), z + .36 * np.sin(t), .13), .026, 8, R.n, ferme=True)
        for zz in (.55, 1.5): s.penture(R, u - .74, zz, .95, 1, .13, .11)
        s.anneau(R, u + .5, 1.18, .09, .09); f.dalle('vitrail', R, [(u - .72, .0), (u + .72, .0), (u + .72, .018), (u - .72, .018)], .22, .23, .001, teinte=.4); s.feux.append(dict(type='vitrail', p=R(u, z, -.3), n=-R.n)); return c
    # ------------------------------------------------ la grande fenêtre
    def fenetre_mer(s):
        f = s.f; R = MURS['S']; c = s.baie; u, P = FEN['u'], FEN['prof']; f.bande('taille', R, c, -.03, P + .1, teinte=.5); s.voussoirs(R, c, .34, .5, -.12, .12)
        L = []; C = [(u - 2.58, 2.28, 4.55), (u, 2.44, 5.72), (u + 2.58, 2.28, 4.55)]
        for x, w, h in C: L.append(ogive(w, h - .52, 12, .95) + (x, .52))
        for v in (P, P + .26): f.plan('taille', R, c, L, v)
        for o in L: f.bande('taille', R, o, P, P + .26, ferme=True); f.balaye('taille', R(o[:, 0], o[:, 1], P - .02), *rect(.10, .10, .03), haut=R.n, ch=0)
        v = P + .13
        for (x, w, h), o in zip(C, L):     # un meneau, deux jumelles, une rose ; peu de traverses, épaisses
            y = h - w * .98; br = lambda Q, l=.075: f.balaye('taille', R(np.asarray(Q)[:, 0], np.asarray(Q)[:, 1], v), *rect(l, .10, .025), haut=R.n, ch=0)
            br([(x, .52), (x, y + .10)], .095)
            for d in (-1, 1): br(ogive(w / 2 - .02, y + w * .30 - .52, 8, .95) + (x + d * w / 4, .52))
            r = w * .165; o2 = rond(r, 24) + (x, y + w * .30); br(np.vstack([o2, o2[:1]]), .06)
            for zz in (1.95, 3.25): br([(x - w / 2, zz), (x + w / 2, zz)], .035)
        if not s.lod: f.plan('verre_f', R, c, (), v + .06)
        # le banc : coffre de bois et assise de velours dans l'embrasure
        a, b = u - FEN['l'] / 2, u + FEN['l'] / 2; f.dalle('bois_clair', R, A((a, .44), (b, .44), (b, .52), (a, .52)), -.16, P, .02); s_ = MURS['S']; f.dalle('bois', R, A((a, .0), (b, .0), (b, .44), (a, .44)), -.02, .05, .006)
        n = 9
        for i in range(n): w = (b - a) / n; x = a + w * (i + .5); o = ogive(w - .14, .30, 6, .8) + (x, .09); f.balaye('bois_clair', R(o[:, 0], o[:, 1], -.035), *rect(.035, .04, .01), haut=R.n, ch=0); f.poutre('bois_clair', R(x - w / 2, .0, -.04), R(x - w / 2, .44, -.04), .07, .06, R.n, .012)
        H_ = Repere(R(0, .52, 0), R.ex, R.n, A(0, 0, 1))
        for i in range(4):
            w = (FEN['l'] - .5) / 4; x = a + .25 + w * (i + .5); nx, ny = 22, 12; X, Y = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(-1, 1, ny), indexing='ij'); g = np.clip((1 - X ** 6) * (1 - Y ** 6), 0, 1) ** .35; V = H_((x + X * (w / 2 - .015)).ravel(), (.42 + Y * .44).ravel(), (.015 + .10 * g + .012 * np.sin(X * 5 + i) * g).ravel())
            I, J = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1), indexing='ij'); f.ajoute('velours_bleu', V, np.stack([I * ny + J, (I + 1) * ny + J, (I + 1) * ny + J + 1, I * ny + J + 1], -1).reshape(-1, 4))
        s.feux.append(dict(type='baie', R=R, c=C))
    # ------------------------------------------------ la cheminée : hotte de pierre, plaque qui pivote
    TROU = .47 * ECH, 1.20 * ECH       # demi-largeur et sommet du passage, derrière la plaque
    def hotte(s):
        f = s.f; W = MURS['O']; D = HD; bw, bh = s.TROU; F = Repere(W.o - W.n * D, W.ex, W.ey, W.n); l = 2.92; [f.dalle('mortier', F, A((u0, z0), (u1, z0), (u1, z1), (u0, z1)), .05, D, .01) for u0, u1, z0, z1 in (((-l + .04, -bw, 0, 8.4), (bw, l - .04, 0, 8.4), (-bw, bw, bh, 8.4), (-bw, bw, 0, .17 * ECH)) if s.reve else ((-l + .04, l - .04, 0, 8.4),))]
        z = 0.
        while z < 8.3 and not s.lod:
            h = s.f.al(.30, .46); u = -l
            while u < l - .01:
                q = min(l, u + s.f.al(.42, .95)); q = l if l - q < .25 else q
                if not (s.reve and q > -bw - .05 and u < bw + .05 and z < bh + .1 and z + h > .15 * ECH): f.pierre('pierre', F, u, q, z, min(z + h, 8.4), relief=.035)
                u = q
            for d in (-1, 1): G = Repere(F(d * l, 0, 0), W.n * d, A(0, 0, 1), -W.ex * d); f.pierre('pierre', G, -.02 if d > 0 else -D, D if d > 0 else .02, z, min(z + h, 8.4), relief=.02)
            z += h
        for zz, e, h in ((6.15, .22, .16), (6.02, .12, .12), (8.42, .2, .18)): f.poutre('taille', F(-l - .06, zz, -e / 2 + .05), F(l + .06, zz, -e / 2 + .05), e + .1, h, ch=.03)
        # la plaque de fonte : un oisillon-chouette roulé en boule dans un soleil ; elle pivote (secret). `ouvre` en degrés
        ouvre = math.radians(-74 if s.reve else 5); k = ECH; p0 = A(-LX + D + (-.10 if s.reve else .135), -.455 * k, .20 * k); ex = A(math.sin(ouvre), math.cos(ouvre), 0); T = Repere(p0, ex, A(0, 0, 1), np.cross(A(0, 0, 1), ex)); w, hh = .92 * k, .98 * k; c = ogive(w, hh, 9, .75) + (w / 2, 0); f.dalle('fonte', T, c, -.022, .02, .014); f.balaye('fonte', T(c[:, 0], c[:, 1], -.03), *rect(.05, .035, .012), haut=T.n, ch=0)
        t = np.linspace(0, 2 * PI, 37)[:-1]; cx, cz = w / 2, hh * .46
        for r, e in ((.23 * k, .016), (.13 * k, .020)): f.tube('fonte', T(cx + r * np.cos(t), cz + r * np.sin(t), -.03), e, 8, T.n, ferme=True)
        for i in range(16): a = i * PI / 8; f.balaye('fonte', T(cx + np.array([.25, .30, .35]) * k * np.cos(a) , cz + np.array([.25, .30, .35]) * k * np.sin(a), -.03), *rect(.040, .022, .006), haut=T.n, ch=0, ech=[1., .8, .15])
        q = np.linspace(0, 1, 30); f.tube('fonte', T(cx + .11 * k * (1 - q * .9) * np.cos(q * 9), cz + .11 * k * (1 - q * .9) * np.sin(q * 9), -.035), .016, 8, T.n, ech=1 - .6 * q)
        if s.reve: s.passage_caves()
        # le fil de sable doré : il sort de sous la sole, déborde, et va vers la porte en suivant les joints
        x = -LX + D + 1.13 * k; P = [(x - .25, .42, .20 * 1), (x + .005, .44, .192), (x + .022, .445, .09), (x + .03, .45, .012), (x + .18, .50, .008), (x + .45, .38, .008)]
        P = np.array(P); t = np.linspace(0, 1, 40); tt = np.linspace(0, 1, len(P)); P = np.stack([np.interp(t, tt, P[:, i]) for i in range(3)], 1); f.balaye('sable_or', P, *rect(.050, .006, .002), haut=(0, 1, 0) if False else (.3, 0, 1), ch=0, ech=.6 + .5 * np.abs(np.sin(t * 9)))
        r = np.linspace(.001, .17, 8); f.tourne('sable_or', A(x + .10, .455, .0), np.c_[r, .040 * (1 - r / .17) ** 1.3 + .002][::-1], 30)
    def passage_caves(s):
        """Derrière la plaque : un couloir de pierre qui descend, et au fond la lueur bleu-vert des champignons."""
        f = s.f; up = A(0, 0, 1); bw, bh = s.TROU; x0, x1, z0 = -LX + HD - .03, -LX - 3.4, .17 * ECH
        for d in (-1, 1): G = Repere(A(x0, d * bw, 0), A(-d, 0, 0), up, A(0, d, 0)); [f.pierre('pierre', G, *sorted((-d * 0 + d * u0, d * (u0 + .48))), z, z + .36, relief=.03) for u0 in np.arange(0, 3.9, .48) for z in np.arange(-1.6, bh + .1, .36)] if not s.lod else f.dalle('mortier', G, A((min(0, d * 3.9), -1.6), (max(0, d * 3.9), -1.6), (max(0, d * 3.9), bh), (min(0, d * 3.9), bh)), 0, .1)
        f.dalle('pierre', Repere(A(0, 0, bh), A(1, 0, 0), A(0, 1, 0), up), A((x1, -bw), (x0, -bw), (x0, bw), (x1, bw)), 0, .12, .01)
        for i in range(9): x = x0 - .12 - i * .34; z = z0 - .03 - i * .19; f.dalle('taille', Repere(A(0, 0, z), A(1, 0, 0), A(0, 1, 0), up), A((x - .36, -bw), (x, -bw), (x, bw), (x - .36, bw)), 0, -.24, .025)
        f.dalle('fond_caves', Repere(A(x1, 0, 0), A(0, 1, 0), up, A(-1, 0, 0)), A((-bw, -1.7), (bw, -1.7), (bw, bh), (-bw, bh)), 0, .03, .002)
        for y, z, r in ((-.52, -.9, .10), (-.36, -1.05, .07), (.44, -.75, .12), (.58, -1.0, .08), (.12, -1.2, .06)): f.tourne('champignon', A(x1 + .25, y, z), A((.02, -.4), (.022, -.02), (r, 0), (r * .85, r * .45), (r * .4, r * .75), (.001, r * .82)), 18)
        for x, d, z, r in ((-9.6, 1, .62, .07), (-9.9, 1, 1.25, .05), (-10.5, 1, .9, .10), (-10.3, -1, 1.35, .06), (-11.2, -1, .55, .11), (-11.6, 1, 1.45, .08), (-11.9, -1, 1.05, .07)): f.tourne('champignon', A(x, d * (bw - .16), z), A((.012, -.14), (.014, -.01), (r, 0), (r * .85, r * .45), (r * .4, r * .75), (.001, r * .82)), 18, axe=(0, -d * .8, .6))      # et d'autres, accrochés aux murs
    # ------------------------------------------------ sol, charpente
    def dallage(s):
        f = s.f; up = A(0, 0, 1); R = Repere(A(0, 0, 0), A(1, 0, 0), A(0, 1, 0), up); f.plan('joint', R, [(-LX - .4, -LY - 1.2), (LX + .4, -LY - 1.2), (LX + .4, LY + .4), (-LX - .4, LY + .4)], (), -.022 if not s.lod else 0.)
        if s.lod: return
        y = -LY - .1; rg = np.random.default_rng(4)
        while y < LY + .1:
            h = rg.uniform(.62, .98); x = -LX - .2 - rg.uniform(0, .6)
            while x < LX + .2:
                l = rg.uniform(.62, 1.35); g = .009; j = lambda: rg.uniform(-.022, .022); p = A((x + g + j(), y + g + j()), (x + l - g + j(), y + g + j()), (x + l - g + j(), y + h - g + j()), (x + g + j(), y + h - g + j())); o = p.mean(0); n = unit(A(*rg.normal(0, .0045, 2), 1)); dz = .007 * math.sin(.9 * o[0] + .5 * o[1]) + rg.normal(0, .0018)
                f.dalle('dalle_sol', Repere(A(0, 0, dz - .003 + n[:2] @ o), A(1, 0, -n[0]), A(0, 1, -n[1]), n), p, 0., -.03, .012); x += l
            y += h
    def charpente(s):
        f = s.f; up = A(0, 0, 1); pente = (ZF - ZC - .5) / LY; n = 26
        for d in (-1, 1):
            o = A(0, d * LY, ZC + .55); ey = unit(A(0, -d * LY, ZF - ZC - .5)); L = math.hypot(LY, ZF - ZC - .5); R = Repere(o, A(1, 0, 0), ey, unit(np.cross(A(1, 0, 0), ey)) * -d * -1); R.n = R.n if R.n[2] > 0 else -R.n
            for i in range(n if not s.lod else 2):
                m = n if not s.lod else 2; z0, z1 = L * i / m + .004, L * (i + 1) / m - .004
                for a, b in ((-LX - .2, -4.95), (-4.95, .45), (.45, 4.65), (4.65, LX + .2)): (f.dalle('nuit_peinte', R, A((a, z0), (b, z0), (b, z1), (a, z1)), 0, .05, .010), f.dalle('puits', R, A((a, z0 - .1), (b, z0 - .1), (b, z0 + .1), (a, z0 + .1)), .052, .075, .004))
            for z in (L * .26, L * .52, L * .78): f.poutre('bois', R(-LX, z, -.10), R(LX, z, -.10), .17, .2, R.n, .025, n=6)
        f.poutre('bois', A(-LX, 0, ZF - .12), A(LX, 0, ZF - .12), .3, .34, ch=.04, n=6)
        for x in FX:
            for d in (-1, 1):
                t = np.linspace(0, 1, 15); q = t * PI / 2; P = np.c_[np.full(15, x), d * (LY - .36) * np.cos(q) ** .92, 4.95 + (ZF - 1.25 - 4.95) * np.sin(q)]; f.balaye('bois', P, *rect(.46, .32, .05), haut=(1, 0, 0), ch=.02)
                if not s.lod: f.balaye('bois_clair', P - np.c_[0 * t, d * np.cos(q) * .27, np.sin(q) * .27], *rect(.07, .24, .02), haut=(1, 0, 0), ch=0)
                f.poutre('bois', A(x, d * (LY - .1), ZC + .62), A(x, 0, ZF - .32), .30, .36, (1, 0, 0), .03, n=3); f.poutre('bois', A(x, d * 3.15, ZC + .62 + (LY - 3.15) * pente), A(x, d * 3.3, 7.25), .2, .2, (1, 0, 0), .02)
                if not s.lod: f.tourne('bois_clair', A(x, d * (LY - .42), 4.35), A((.001, 0), (.06, .03), (.11, .10), (.09, .18), (.16, .30), (.21, .42), (.22, .56)), 18)
            f.poutre('bois', A(x, -2.6, 9.0), A(x, 2.6, 9.0), .26, .30, ch=.04); f.tourne('bois_clair', A(x, 0, 8.25), A((.001, 0), (.05, .03), (.12, .10), (.08, .20), (.10, .30), (.17, .42), (.16, .62)), 18)
    # ------------------------------------------------ la tribune, au-dessus de la porte
    def tribune(s):
        f = s.f; up = A(0, 0, 1); x0, z, y0, y1 = 7.05, 3.95, -3.75, LY; R = Repere(A(x0, 0, 0), A(0, -1, 0), up, A(1, 0, 0)); H_ = Repere(A(0, 0, z), A(1, 0, 0), A(0, 1, 0), up)
        for i in range(8): a = x0 - .05 + 2. * i / 8; f.dalle('planche', H_, A((a + .004, y0), (a + .246, y0), (a + .246, y1), (a + .004, y1)), 0, -.05, .006, fil=1)
        for i in range(10): y = y0 + .15 + (y1 - y0 - .3) * i / 9; f.poutre('bois', A(x0, y, z - .17), A(LX, y, z - .17), .14, .22, ch=.02)
        f.dalle('plafond', H_, A((x0, y0), (LX, y0), (LX, y1), (x0, y1)), -.065, -.05, .004)
        f.poutre('bois', A(x0, y0, z - .22), A(x0, y1, z - .22), .30, .46, ch=.05, n=8, tremble=.02)
        if not s.lod:
            for dz, l, h in ((.05, .42, .06), (-.02, .36, .045), (-.44, .36, .05)): f.poutre('bois_clair', A(x0, y0 - .05, z + dz - .02), A(x0, y1, z + dz - .02), l, h, ch=.016, n=8)
            for i in range(21): u = -y1 + .35 + i * (y1 - y0 - .7) / 20; f.dalle('ocre' if i % 2 else 'vert', R, A((u - .13, z - .36), (u + .13, z - .36), (u + .13, z - .16), (u, z - .09), (u - .13, z - .16)), -.175, -.13, .014)
        for y in (y0 + .05, 1.95):
            p = A(x0, y, 0); f.poutre('bois', p, p + up * (z - .4), .30, .30, (0, 1, 0), .035, n=5, tremble=.02, vrille=.08)
            if s.lod: continue
            for a, l, h in ((0, .46, .30), (.30, .38, .07), (1.25, .38, .08), (z - .62, .42, .10)): f.poutre('bois_clair', p + up * a, p + up * (a + h), l, l, (0, 1, 0), .025)
            for d in (-1, 1): s.console(p + A(0, d * .13, z - 1.55), p + A(0, d * 1.25, z - .42), .18, .22)
        G = np.array([(x0 - .02, y1 - .1, z + .04), (x0 - .02, y0 + .06, z + .04)]); s.parapet(G, R, 1.0)
        # une porte minuscule, là-haut : la salle de jeu est juste derrière
        E = MURS['E']; c = plein(.66, 1.15) + (-5.6, z + .02); s.voussoirs(E, c, .14, .22, -.07, .1); f.dalle('ocre', E, c[::-1], -.02, .03, .01); f.boule('laiton', E(-5.38, z + .55, -.05), .03, 10)
    def bougeoir_mur(s, k, u, z): s.pose('applique', MURS[k](u, z, -.06), AZ[k])
    # ------------------------------------------------ ce qui peuple la pièce
    def contre(s, nom, k, u, z=0., v=-.42, da=0., **q): s.pose(nom, MURS[k](u, z, v), AZ[k] + da, **q)
    def peupler(s):
        m = s.merveille; p = s.pose
        for nom, (k, u, z, l, b) in TABLEAUX.items(): p('grand_cadre', MURS[k](u, z, -.12 if k != 'E' or z > 4 else -.06), AZ[k], toile=('reve-' if s.reve else '') + nom + '.png', largeur=l, hauteur=l / 1.5, bord=b, graine=len(nom))
        # le cercle du feu
        p('tapis', (-3.55, 0., .008), 90, forme='rond', largeur=6.0, image='tapis-foyer.png', tordu=False)
        p('fauteuil', (-5.30, 2.75, .02), 33, grand=1.12, trace=1); p('fauteuil_bleu', (-3.05, 3.05, .02), -8, grand=1.08, trace=1); p('bergere', (-1.75, -1.95, .02), 118, grand=1.10); p('canape', (-3.25, -3.15, .02), 163, grand=1.12)
        p('pouf', (-5.05, -1.25, .02), 10); p('gueridon', (-3.55, .30, .02), 15, rayon=.72, hauteur=.52); z = .54
        p('bouquet', (-3.62, .42, z), 0, grand=.95); m('theiere-nuage', (-3.25, .05, z), 60, .95, pose=.02); m('tasse-envers', (-3.95, -.02, z), 20, .8, pose=0.); p('livres', (-3.30, .72, z), 20, graine=31, n=3)
        p('coussin_brode', (-3.80, -3.20, .60), 163, motif=0, pen=1.15, taille=.50); p('coussin_brode', (-2.62, -3.02, .60), 150, motif=1, pen=1.10, taille=.46, graine=2); p('plaid', (-4.85, 2.32, .80), 33 + 90)
        p('pantoufles', (-5.55, 1.02, .035), 305, grand=1.25); m('dragon-chauffe', (-6.0, -2.35, .03), 215, .62); p('livres', (-4.75, 3.35, .02), 70, graine=8, n=5)
        if s.reve:      # les sièges se sont rapprochés et se sont tournés vers celui qui entre ; le thé flotte ; la cire est sortie de sa lampe
            o = s.objets; ou = dict(fauteuil=((-4.75, 1.75, .02), 285), fauteuil_bleu=((-3.15, 2.35, .30), 300), bergere=((-2.45, -1.75, .02), 255), canape=((-3.95, -2.55, .02), 205), pouf=((-4.30, -.55, .55), 10))
            for i, (nom, q, az, td, k) in enumerate(o):
                if nom in ou: o[i] = (nom, A(*ou[nom][0]), ou[nom][1], td, k)
                elif nom == 'merveille' and k['ident'] in ('theiere-nuage', 'tasse-envers') and q[0] < 0: o[i] = (nom, q + A(.1, .1, .75 if k['ident'][0] == 't' and 'h' in k['ident'] else .5), az, td, k)
                elif nom == 'plaid': o[i] = (nom, A(-5.35, 1.35, 1.25), az, td, k)
                elif nom == 'coussin_brode' and q[2] < .62 and q[0] < -2: o[i] = (nom, q + A(.2, .9, .9 + .3 * (i % 2)), az, td, k)
        # autour de la chouette
        p('horloge_parquet', MURS['O'](6.25, 0, -.34), 275, grand=1.08); p('commode', MURS['O'](-4.10, 0, -.44), 270, taille='moyenne', graine=5); p('lampe', MURS['O'](-3.90, 1.34, -.42), 250, grand=1.1); p('commode', MURS['O'](-5.25, 0, -.44), 270, taille='petite', graine=6); m('armure-dort', (3.05, -6.25, 0), 195, 1.)
        p('cloche', MURS['O'](-5.2, .88, -.42), 270, grand=1.1); m('globe' if False else 'f-globe', (-7.9, -5.9, 0), 300, 1.)
        # la lampe à lave, vedette
        p('gueridon', (4.15, 1.20, 0), 40, rayon=.50, hauteur=.76, ton='miel'); p('lampe_lave', (4.12, 1.12, .76), 0, tordu=True); p('livres', (4.45, 1.35, .76), 60, graine=12, n=2, grand=.9); m('tasse-envers', (3.90, 1.44, .76), 30, .8, pose=0.)
        p('tapis', (3.55, .55, .004), 78, largeur=4.3, longueur=2.9, image='tapis-rouge.png', tordu=False); p('fauteuil_vert', (4.35, -1.75, .0), 186, grand=1.05)
        p('gueridon', (.55, -3.55, 0), 10, rayon=.48); m('main-echecs', (.55, -3.55, .74), 200, 1., pose=.02); p('chaise', (-.25, -3.25, 0), 105, modele=0); p('chaise', (1.4, -3.75, 0), 282, modele=3)
        if s.reve: p('baleine_mer', (-3.4, -14.2, -.9), 200, grand=17., tordu=False)
        if s.reve: p('cire_echappee', (4.12, 1.12, .76), 0)
        # la fenêtre
        for x, c, so, gr, l in ((2.75, 1, .62, 1, 1.35), (-6.15, -1, 1.25, 2, 1.7), (-3.45, -1, .75, 3, 1.05)): p('voilage', (x, -6.72, .05), 180, reve=s.reve, graine=gr, cote=c, souffle=so, largeur=l, hauteur=5.35 if gr < 3 else 4.9)
        p('coussin_brode', (-.4, -7.35, .60), 200, motif=2, pen=1.1, taille=.5, graine=4); p('coussin_brode', (-1.0, -7.42, .60), 165, motif=3, pen=1.05, taille=.46, graine=5); p('livres', (-1.75, -7.2, .60), 190, graine=14, n=3); p('bougie', (-2.2, -7.05, .60), 0, hauteur=.16); m('longue-vue', (-3.9, -5.9, 0), 190, 1.35, pose=.02); m('voilier', (-4.9, -7.3, .58), 175, .9, pose=0.)
        # le piano sous la partie de cartes
        p('piano', (4.95, -6.50, 0), 180, grand=1.06); p('bouquet', (5.45, -6.62, 1.36), 20, graine=3, grand=.85); p('chandelier', (4.45, -6.62, 1.36), 180, grand=.9); m('gramophone-petales', (6.75, -6.2, 0), 205, 1.0); m('chat', (4.95, -6.62, 1.36), 190, .9, pose=0.)
        # sous la tribune
        p('cabinet_curiosites', MURS['E'](.55, 0, -.36), 90, grand=1.0); p('commode', MURS['E'](-1.55, 0, -.44), 90, taille='petite', graine=7, grand=1.0); p('commode', MURS['E'](2.15, 0, -.44), 90, taille='petite', graine=9); p('commode', MURS['E'](3.15, 0, -.44), 90, taille='petite', graine=10)
        m('oeil-bocal', MURS['E'](-1.35, .88, -.42), 90, .9); p('bougie', MURS['E'](-1.85, .88, -.4), 90); m('meduse', MURS['E'](3.3, .88, -.42), 90, .95); m('porte-manteau', (8.35, 2.55, 0), 100, 1.); p('commode', MURS['E'](-5.93, 0, -.40), 90, taille='petite', graine=12, grand=.92); m('theiere-nuage', MURS['E'](-6.12, .8, -.42), 120, .8, pose=.3); p('livres', MURS['E'](-5.72, .8, -.40), 80, graine=17, n=2, grand=.8); p('bougie', MURS['E'](-6.28, .8, -.3), 90, hauteur=.13)
        p('colimacon', (7.62, -5.45, 0), 200, grand=1.60)
        p('globe_sur_pied', (5.15, -3.3, 0), 30, grand=1.05); p('chaise', (6.35, 2.9, 0), 110, modele=5); m('escargot-maison', (2.2, 6.1, 0), 200, 1.1); p('malle', (1.5, 5.95, 0), 12, grand=1.0); p('commode', (-2.3, 6.5, 0), 0, taille='petite', graine=21, grand=1.05); p('commode', (-6.9, 6.5, 0), 0, taille='petite', graine=22); m('cristaux', (-6.9, 6.5, .88), 0, 1.); p('lampe', (-2.3, 6.5, .9), 10, grand=1.15); p('bateau', (-1.75, 6.5, .9), 10, grand=.9); p('commode', (6.9, 6.5, 0), 0, taille='petite', graine=23); p('ammonite', (6.9, 6.5, .88), 0, grand=1.3)
        # lumières de bougie
        for k, L in dict(N=((-4.95, 2.05), (.45, 2.05), (4.65, 2.05), (-8.6, 2.3), (8.55, 2.3)), S=((-2.72, 2.15), (5.95, 2.15), (-6.55, 2.2)), O=((-3.12, 2.15), (3.12, 2.15)), E=((-2.75, 1.95), (.0, 2.75) if False else (1.15, 2.95))).items():
            for u, z in L: p('applique', MURS[k](u, z, -.34 if k in 'NS' or abs(u) == 3.12 else -.06), AZ[k], branches=2 if k == 'N' else 1)
        for u in (-5.2, 2.4): p('applique', MURS['E'](u, 5.7, -.06), 90)
        p('lustre_bois', (-1.9, 0., 8.9), 15, rayon=1.15, chaine=2.35, tordu=False); p('lustre_bois', (4.65, .4, 8.25), 50, rayon=.72, chaine=2.6, bois=7, graine=4, tordu=False)
        p('chouette', (-LX + HD, 0, 0), 270, grand=ECH, tordu=False)
        for nom, (q, az, l, h, a, ent, ident) in TROPHEES.items(): p('trophee', q, az, place=nom, ident=ident, largeur=l, hauteur=h, avance=a, entier=bool(ent), tordu=nom == 'suspendu')
    def desordre_feu(s):
        """Pelote échappée d'un tricot, rubans, toiles d'araignée, cendres, bûches."""
        f = s.f; rg = np.random.default_rng(5); up = A(0, 0, 1); c = A(-5.95, 2.05, .115); t = np.linspace(0, 2 * PI, 25)[:-1]
        for i in range(46 if not s.lod else 5): n = unit(rg.normal(size=3)); x = unit(np.cross(n, (.3, .2, .9))); y = np.cross(n, x); f.tube('laine', c + .100 * (np.cos(t)[:, None] * x + np.sin(t)[:, None] * y) + n * rg.uniform(-.04, .04), .007, 5, n, ferme=True)
        if s.lod: return
        q = np.linspace(0, 1, 60); f.tube('laine', np.c_[-5.95 - .9 * q + .22 * np.sin(q * 9) * q, 2.05 - 1.5 * q + .25 * np.sin(q * 7), .022 + .006 * np.sin(q * 30)], .006, 5)
        f.tube('corde', np.array([(-2.2, -5.0, 3.93), (-2.19, -4.99, 5.9), (-2.2, -5.0, 8.1)]), .011, 7)      # le poisson-globe pend de la charpente
        # des pas de sable doré, pieds nus, des pantoufles jusqu'à la porte du hall : quelqu'un est sorti sans elles
        P = np.array([(-5.35, 1.35), (-3.9, 1.75), (-1.2, 1.15), (1.6, 2.55), (4.6, 3.55), (8.2, 3.85)]); u = np.linspace(0, 1, len(P)); tt = np.linspace(0, 1, 400); C = np.stack([np.interp(tt, u, np.convolve(np.pad(np.interp(tt, u, P[:, i]), 30, 'edge'), np.ones(61) / 61, 'valid')[np.linspace(0, 399, len(P)).astype(int)]) if False else np.convolve(np.pad(np.interp(tt, u, P[:, i]), 30, 'edge'), np.ones(61) / 61, 'valid') for i in range(2)], 1); Lg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; m = int(Lg[-1] / .58); V, T = [], []
        orteils = [(-.030, .128, .017), (-.008, .140, .013), (.011, .137, .012), (.028, .128, .011), (.042, .113, .010)]
        for i in range(m):
            l = (i + .5) * .58; c = A(np.interp(l, Lg, C[:, 0]), np.interp(l, Lg, C[:, 1])); d = unit(A(np.interp(l + .2, Lg, C[:, 0]) - c[0], np.interp(l + .2, Lg, C[:, 1]) - c[1])); g = A(-d[1], d[0]); sg = 1 if i % 2 else -1; c = c + g * sg * .085; n = int(330 * (1 - .55 * i / m)); q = rg.uniform((-.055, -.135), (.055, .155), (n * 5, 2)); x, y = q[:, 0] * sg * -1, q[:, 1]
            k = ((x / .038) ** 2 + ((y + .092) / .042) ** 2 < 1) | (((x - .018) / .026) ** 2 + ((y + .01) / .075) ** 2 < 1) | (((x - .002) / .050) ** 2 + ((y - .070) / .042) ** 2 < 1)
            for a, b, r_ in orteils: k |= (x - a) ** 2 + (y - b) ** 2 < r_ ** 2
            k |= rg.uniform(size=len(x)) < .012; q = q[k][:n]; z = .030 if np.hypot(c[0] + 3.55, c[1]) < 3. else .017
            for a, b in q: e = rg.uniform(.0035, .0070); o = A(*(c + g * a + d * b), z + rg.uniform(0, .002)); h_ = rg.uniform(0, 6.3); b0 = len(V); V += [o + A(e * math.cos(h_ + j * 2.094), e * math.sin(h_ + j * 2.094), -.001) for j in range(3)] + [o + A(0, 0, e * .8)]; T += [(b0, b0 + 1, b0 + 3), (b0 + 1, b0 + 2, b0 + 3), (b0 + 2, b0, b0 + 3)]
        f.ajoute('sable_pas', np.array(V), None, np.array(T))
        N, W, E = MURS['N'], MURS['O'], MURS['E']; s.toile_araignee(W(-LY + .05, ZC - .1, -.05), W.ex, -up, .9); s.toile_araignee(E(LY - .05, 3.5, -.05), -E.ex, -up, .7); s.toile_araignee(N(-LX + .45, ZC - .1, -.3), N.ex, -up, .7)

# ==================================================================== scène Blender
def matieres_salon(argile=False, reve=False):
    import matieres as MA, salon_outils as SO
    M = MA.argile() if argile else MA.toutes(); g = M['bois']
    def tenture():
        n = MA.N('tenture'); f = img('tenture.png') or img('brocart.png'); import bpy
        im = bpy.data.images.load(f, check_existing=True); t = n('TexImage', _image=im, Vector=n.fois(n.attr('loc', 1), (1 / 1.55, 1 / 1.55, 1))); b = n.bruit(n.attr('loc', 1), 1.3, 4.)
        n.p(Base_Color=n.mele(1., t, n.rampe(b, (.3, .62), (.7, 1.25)), 'MULTIPLY'), Roughness=.62, Sheen_Weight=.35, Sheen_Tint=(.7, .8, .5), Normal=n.relief(n.bruit(n.attr('loc', 1), 180., 2.), .2, .002)); return n.m
    def nuit_peinte():
        """Plafond de planches bleu nuit, semé d'étoiles d'or à cinq branches très usées : points ronds irréguliers."""
        n = MA.N('nuit_peinte'); L = n.attr('loc', 1); o = n('TexCoord', 3); v = n('TexVoronoi', Vector=n.fois(o, (1, 1, .8)), Scale=2.5); al = n('TexWhiteNoise', 0, Vector=n('TexVoronoi', 2, Vector=n.fois(o, (1, 1, .8)), Scale=2.5)); fil = n.bruit(n.fois(L, (2, 45, 45)), 1., 3., .6); use = n.rampe(n.bruit(o, 2.2, 6., .7), (.40, 1), (.60, .15))
        e = n.math('MULTIPLY', n.math('LESS_THAN', v, n.math('MULTIPLY', al, .15)), use); c = n.mele(use, (.050, .024, .014), n.mele(.6, (.012, .030, .070), n.rampe(fil, (.2, .5), (.8, 1.4)), 'MULTIPLY'))
        n.p(Base_Color=n.mele(e, c, (.85, .52, .14)), Metallic=n.math('MULTIPLY', e, .8), Roughness=n.math('SUBTRACT', .62, n.math('MULTIPLY', e, .32)), Emission_Color=(1., .66, .26), Emission_Strength=n.math('MULTIPLY', e, 2.2 if reve else .10), Normal=n.relief(fil, .35, .006)); return n.m
    gris = MA.simple('gris_s', (.34, .33, .31), .75) if argile else None
    M['tenture'] = gris or tenture(); M['nuit_peinte'] = gris or nuit_peinte(); M['dalle_sol'] = gris or MA.carreau('dalle_sol', (.060, .047, .042), (.150, .112, .088), (.030, .022, .018), .24); M['fonte'] = gris or MA.simple('fonte_plaque', (.022, .018, .017), .46, Metallic=.6)
    M['fond_caves'] = MA.lueur('fond_caves', (.02, .42, .36), .55); M['champignon'] = MA.lueur('champignon', (.10, .95, .72), 3.2)
    M['sable_or'] = MA.simple('sable_or', (.75, .48, .14), .55) if argile else MA.lueur('sable_or', (1., .50, .09), .75); M['sable_pas'] = MA.simple('sable_pas', (.95, .62, .20), .45, Metallic=.15); M['verre_f'] = SO._mat('verre_f', SO.m_vitre); return M

def m_monde(s, chemin, maree=0.):
    """Le dehors : la peinture de mer tendue sur l'horizon sud (130° de large), étoiles nettes ajoutées. N'éclaire pas : les lampes de la baie le font."""
    import bpy, matieres as MA
    w = bpy.data.worlds.new('dehors'); s.world = w; w.use_nodes = True; t = w.node_tree; n = MA.N.__new__(MA.N); n.t = t; n.m = None; out = t.nodes['World Output']; d = n('NewGeometry', 4) if False else n('TexCoord', 0); X, Y, Z = (n('SeparateXYZ', i, Vector=d) for i in range(3))
    az = n.math('ARCTAN2', X, n.math('MULTIPLY', Y, -1.)); el = n.math('ARCSINE', Z); K = 1 / math.radians(130); u = n.math('ADD', .5, n.math('MULTIPLY', az, -K)); v = n.math('ADD', .3275 - maree * K * 1.5, n.math('MULTIPLY', el, K * 1.5)); im = bpy.data.images.load(chemin, check_existing=True)
    tx = n('TexImage', _image=im, _extension='MIRROR', Vector=n('CombineXYZ', X=u, Y=v)); vo = n('TexVoronoi', Vector=d, Scale=95.); al = n('TexWhiteNoise', 0, Vector=n('TexVoronoi', 2, Vector=d, Scale=95.)); et = n.math('MULTIPLY', n.rampe(vo, (.05, 1), (.16, 0)), n.rampe(al, (.80, 0), (1., 1))); et = n.math('MULTIPLY', et, n.rampe(n.math('SUBTRACT', Z, math.sin(maree)), (.02, 0), (.12, 1)))
    c = n.mele(et, tx, (2.2, 2.5, 2.8), 'ADD'); cam = n('LightPath', 0); gl = n('LightPath', 3); f = n.math('ADD', n.math('MULTIPLY', cam, REG['dehors']), n.math('MULTIPLY', gl, REG['dehors'] * .5)); e = n('Background', Color=c, Strength=f); t.links.new(e, out.inputs[0]); w.lightgroup = 'nuit'

def trophee(place, ident, largeur, hauteur, avance, entier, graine=1, reve=False):
    """Le trophée de l'atelier des trophées (trophees*.py : CONSTRUCTEURS, Montage) s'il existe, sinon un volume simple."""
    import bpy, salon_outils as SO, importlib
    la = lambda i: any(i in getattr(importlib.import_module(os.path.basename(f)[:-3]), 'CONSTRUCTEURS', {}) for f in glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'trophees*.py')))
    if ident == 'ecusson' and not la(ident): return SO.ecusson_vide()
    for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'trophees*.py'))):
        try:
            X = importlib.import_module(os.path.basename(f)[:-3]); C = getattr(X, 'CONSTRUCTEURS', {})
            if not ident or ident not in C: continue
            import trophees as TR
            Tr = C[ident](); R = bpy.data.objects.new('trophee-' + ident, None); bpy.context.scene.collection.objects.link(R); m = TR.Montage(Tr, parent=R); m.appliquer(Tr.controles(Tr.duree * INSTANT.get(ident, .5), True) if reve else Tr.controles(0., False)); bpy.context.view_layer.update(); return R
        except Exception as e: print('trophée ignoré', f, ident, repr(e))
    return SO.trophee_attente(sum(map(ord, place)), largeur, hauteur, avance, entier) if os.environ.get('SALON_ATTENTE') else None
INSTANT = dict(cerf=.14, licorne=.47, lievre=.45, mammouth=.55, truite=.45, dragon=.40, ecusson=.46, autruche=.46, morse=.57, phacochere=.45, grenouille=.45, globe=.45)      # instant du rêve montré par chaque trophée (fraction de sa boucle)
# l'autruche monte à 0,69 m en rêve (M/T/LISTE.md) ; on garde sa cote réelle ici pour que le réel et le rêve aient la même échelle : à sa place, il reste 0,9 m au-dessus d'elle
COTES = dict(cerf=(.77, .95), licorne=(.42, 1.05), lievre=(.37, .60), mammouth=(.52, .81), truite=(.64, .45), dragon=(.51, .51), ecusson=(.52, .57), autruche=(.55, .96), morse=(.53, .66), phacochere=(.49, .68), grenouille=(.45, .52), globe=(.62, .66))      # largeur, hauteur, mouvement compris (M/T/LISTE.md)
PENCHE = dict(honneur=24, hautg=12, hautd=12, coin=12, cathedrale=14, pilastre1=7, pilastre2=7, pilastre3=7, fenetre=7, intime=0)      # accrochés haut, ils se penchent vers la pièce (degrés)
def baleine_mer():
    """En rêve, la mer monte plus haut que la fenêtre et une baleine passe derrière les vitres : celle des merveilles, sans son village ni son socle."""
    import bpy
    R = HL.merveille('p-baleine', .1)
    for o in list(R.children_recursive):
        n = ' '.join(m.name for m in o.data.materials if m) if o.type == 'MESH' else ''
        if o.type == 'MESH' and not ('bal' in n or o.name.startswith(('m-corps_bal', 'm-caudale', 'm-aileron', 'm-astre', 'm-constel'))): bpy.data.objects.remove(o)
        elif o.type == 'MESH': o.lightgroup = ''
    return R
def chouette(reve=False):
    import bpy, mobilier as MB, objets as O
    R = MB.cheminee_chouette()
    for o in list(R.children_recursive):
        if o.type == 'LIGHT':
            if o.location.z < 3.: bpy.data.objects.remove(o)      # le feu a ses lampes à lui ; les bougies de la tablette gardent les leurs
            continue
        if o.type == 'EMPTY' and o.name.startswith('flamme') and .2 < o.location.z < 1.4: o['groupe'] = 'sable'; o['feu'] = 1
        if o.type == 'MESH':
            n = ' '.join(m.name for m in o.data.materials if m)
            if 'braise' in n: o.lightgroup = 'sable'
            if o.name.startswith(('buche', 'cerne', 'braise', 'tige')): o['buches'] = 1
    if reve:
        import salon_outils as SO; e = SO.oeil_ouvert(R, 1); e.lightgroup = 'lampe'; bw, bh = Salon.TROU[0] / ECH, Salon.TROU[1] / ECH; cadre_ = HL.ogive(2 * bw, bh - .20, 9, .75) + (0, .20)
        for o in list(R.children):           # le cœur de briques s'ouvre en ogive : le fond de boîte part, et les briques qui bouchaient le passage
            if o.type != 'MESH' or not o.name.startswith(('brique', 'boite')): continue
            P = np.array([tuple(o.matrix_local @ v.co) for v in o.data.vertices]); c, t = P.mean(0), np.ptp(P, axis=0)
            if (t[0] > 1.8 and t[2] > 1.8 and abs(c[1]) < .05) or (o.name.startswith('brique') and dedans(cadre_, [c[0]], [c[2]])[0]): bpy.data.objects.remove(o)
    return R

def construire(reve=False, lod=0, argile=False, lumiere=True):
    import bpy, importlib
    bpy.ops.wm.read_factory_settings(use_empty=True)
    h = Salon(reve, lod); h.sombres = []; h.murs(); h.fenetre_mer(); h.hotte(); h.dallage(); h.charpente(); h.tribune(); h.peupler(); h.desordre_feu()
    M = None if lod else matieres_salon(argile, reve); h.M = M; h.obs = h.f.objets(M, prefixe='salon')
    for o in h.obs:
        o.lightgroup = dict(fond_caves='lampe', champignon='lampe', vitrail='bougies', cire='bougies', fond_dore='sable', sable_or='sable').get(o['mat'], '')
        if o['mat'] == 'verre_f': o.visible_shadow = o.visible_diffuse = False
    poser(h)
    if lumiere and not lod: lumieres(h)
    if reve and lumiere and not lod: HL.lampe('lampe_caves', 'POINT', (-LX - 2.2, 0, -.1), 34., (.10, .95, .75), 'lampe', shadow_soft_size=.2)
    return h

def poser(h):
    """Comme hall.poser, avec en plus les objets du salon (salon_outils) et les assises qui gardent la forme de quelqu'un."""
    import bpy, objets as O, mobilier as MB, mobilier2 as MB2, salon_outils as SO
    from mathutils import Vector as V_
    cache = {}; vus = {}; HC = dict(petite=.86, moyenne=1.32, grande=1.86); locaux = dict(baleine_mer=baleine_mer, chouette=lambda: chouette(h.reve), trophee=lambda **k: trophee(reve=h.reve, **k), fauteuil_bleu=lambda **k: fauteuil_couleur('bleu'), fauteuil_vert=lambda **k: fauteuil_couleur('vert'))
    dessus = [(p, p[2] + (HC[k['taille']] if nom == 'commode' else k.get('hauteur', .74)) * k.get('grand', 1.), .62 if nom == 'commode' else k.get('rayon', .46)) for nom, p, az, t, k in h.objets if nom in ('commode', 'gueridon')]
    for nom, p, az, tordu, k in h.objets:
        k = dict(k); grand = k.pop('grand', 1.); vues = k.pop('vues', ''); trace = k.pop('trace', 0); p = p.copy()
        if p[2] > .3 and nom not in ('grand_cadre', 'applique', 'trophee', 'lustre_bois'):
            for b, z, r in dessus:
                if np.hypot(*(b - p)[:2]) < r and abs(z - p[2]) < .2: p[2] = z
        for c in ('toile', 'image'):
            if c in k: k[c] = img(k[c]) or (img(k[c].replace('reve-', '')) if c == 'toile' else None)
        vus[nom] = vus.get(nom, 0) + 1
        if 'graine' not in k and nom in ('applique', 'bougie', 'plante', 'livres'): k['graine'] = 20 + vus[nom] % 4
        if 'graine' not in k and nom == 'trophee': k['graine'] = 1
        cle = (nom, trace, tuple(sorted((a, str(b)) for a, b in k.items()))); q = gauchir(p) if tordu else p; rz = -math.radians(az)
        try:
            if cle in cache and nom != 'trophee': r = O.copier(cache[cle], tuple(q), rz, grand)
            else:
                if nom == 'merveille': r = HL.merveille(**k)
                elif nom in locaux: r = locaux[nom](**k)
                else: r = getattr(next(m for m in (SO, O, MB, MB2) if hasattr(m, nom)), nom)(**k)
                if trace: SO.empreinte(r)
                if r is None: continue
                cache[cle] = r; r.location = q; r.rotation_mode = 'XYZ'; r.rotation_euler = (0, 0, rz); r.scale = (grand,) * 3
        except Exception as e: import traceback; print('objet', nom, k, repr(e), traceback.format_exc()[-400:]); continue
        r['bibelot'] = k.get('ident', nom) or nom
        if nom == 'trophee' and r.name.startswith('trophee-') and not r.get('ajuste'):     # ramené à la taille de sa place
            bpy.context.view_layer.update(); I = r.matrix_world.inverted(); P = np.array([tuple(I @ o.matrix_world @ V_(c)) for o in r.children_recursive if o.type in ('MESH', 'CURVES') for c in o.bound_box]); d = np.ptp(P, axis=0); l_, h_ = COTES.get(r.name[8:].split('.')[0], (d[0], d[2])); e = min(k['largeur'] / l_, k['hauteur'] / h_, 3.2); r.scale = (e,) * 3; r['ajuste'] = 1; print('trophée', k['ident'], np.round(d, 2).tolist(), 'x', round(e, 2))
            b = math.radians(PENCHE.get(k['place'], 0)); n_ = A(math.sin(math.radians(az)), math.cos(math.radians(az)), 0); r.rotation_euler = (b, 0, rz); r.location = V_(tuple(np.array(q) - n_ * math.sin(b) * .45 * h_ * e)); h.sombres.append((np.array(r.location), n_, e * h_, k['place']))
        for o in r.children_recursive if vues else (): o['vues'] = vues
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o.type == 'EMPTY' and o.name.startswith('flamme'): h.flammes.append(dict(p=np.array(o.matrix_world.translation), t=float(o.get('taille', .05)) * o.matrix_world.to_scale()[2], g=o.get('groupe', 'bougies'), feu=int(o.get('feu', 0))))
        elif o.type == 'MESH' and not o.lightgroup and not h.lod and o not in h.obs and any(m and HL.brille(m) for m in o.data.materials): o.lightgroup = 'bougies'
def fauteuil_couleur(c):
    """Le fauteuil crapaud, autre velours (les matières partagées ne sont pas touchées)."""
    import objets as O, mobilier as MB
    R = O.fauteuil(graine=7 if c == 'bleu' else 9); v = MB._velours_rase('salon_' + c, dict(bleu=(.030, .050, .085), vert=(.030, .055, .018))[c])
    for o in R.children_recursive:
        if o.type == 'MESH':
            for i, m in enumerate(o.data.materials):
                if m and 'velours' in m.name: o.data.materials[i] = v
    return R

# réglages de lumière (watts Blender)
REG = dict(feu=430., feu_sol=340., feu_haut=190., baie=15., baie_haut=6., bougie=15., lustre=17., lampe=34., lave=1., tableau=12., dehors=1.15, tribune=26., trophee=15.)
def lumieres(h, reg=None):
    import bpy
    r = dict(REG, **(reg or {})); s = bpy.context.scene; vl = s.view_layers[0]; L = HL.lampe
    for g in ('nuit', 'bougies', 'sable', 'lampe'): vl.lightgroups.add(name=g)
    for o in list(s.objects):
        if o.type == 'LIGHT':
            o.visible_camera = False; racine = o
            while racine.parent: racine = racine.parent
            b = racine.get('bibelot', '')
            if 'flamme' in o.name and b in COTES: o.lightgroup = 'bougies'; o.data.energy *= 6.; continue
            if b == 'lampe_lave': o.lightgroup = 'lampe'; o.data.energy *= r['lave']; continue
            if o.lightgroup == 'lampe': o.data.energy = r['lampe'] if b == 'lampe' else min(o.data.energy, 12.); continue
            o.data.energy = r['lustre'] if 'lustre' in b else r['bougie']; o.data.shadow_soft_size = .035; o.data.color = (1., .47, .13); o.lightgroup = 'bougies'
    F = ((.10, .62, 1.), (.05, .46, 1.), (.16, .78, .95)) if h.reve else ((1., .40, .095), (1., .36, .075), (1., .42, .11))      # flammes froides, en rêve
    x = -LX + HD                # le feu : au cœur de l'âtre, au ras de la sole, et une nappe devant qui monte sur la chouette
    L('feu', 'POINT', (x + .46 * ECH, .0, .80 * ECH), r['feu'], F[0], 'sable', shadow_soft_size=.30); L('feu_sol', 'AREA', (x + .76 * ECH, 0, .39 * ECH), r['feu_sol'], F[1], 'sable', (1., 0, .12), shape='RECTANGLE', size=1.25 * ECH, size_y=.4 * ECH); L('feu_haut', 'AREA', (x + 1.30 * ECH, 0, .32 * ECH), r['feu_haut'], F[2], 'sable', (-.62, 0, 1.), shape='RECTANGLE', size=1.7 * ECH, size_y=.3 * ECH)
    for f in h.feux:
        if f['type'] == 'baie':
            R = f['R']
            for u, w, z in f['c']: L('nuit', 'AREA', R(u, .52 + (z - .5) * .5, FEN['prof'] - .12), r['baie'] * w * (z - .5), (.13, .46, .95), 'nuit', -R.n + A(0, 0, -.30), shape='RECTANGLE', size=w * .8, size_y=(z - .5) * .85)
            L('nuit_haut', 'AREA', A(-1.5, -4.2, 8.6), r['baie_haut'] * 20, (.11, .36, .85), 'nuit', (0, .35, -1), shape='RECTANGLE', size=9., size_y=3.)
        elif f['type'] == 'vitrail': L('bougies_vitrail', 'AREA', f['p'], 9., (1., .5, .2), 'bougies', f['n'], shape='DISK', size=.7)
    for nom, (k, u, z, l, b) in TABLEAUX.items():
        R = MURS[k]; e = l / 1.5; L('bougies_tableau', 'AREA', gauchir(R(u, z + e * .5 + b + .30, -.85)), r['tableau'] * l, (1., .80, .58), 'bougies', R.n * .55 - A(0, 0, .80), shape='RECTANGLE', size=l * .8, size_y=.14)
    for q, n, e, place in h.sombres:      # bougies de trophée : une lueur par-devant et de côté, sinon le poil se perd dans l'ombre
        d = np.cross(n, (0, 0, 1)); o = L('bougies_trophee', 'AREA', q - n * (.75 + .55 * e) + d * .55 * e + A(0, 0, .35 * e), r['trophee'] * e ** 1.6, (1., .70, .42), 'bougies', n * 1. - d * .45 - A(0, 0, .25), shape='DISK', size=.35 * e); o.visible_glossy = False      # pas de rond blanc dans le verre ni dans le vernis
    L('bougies_tribune', 'POINT', (7.9, 1.0, 3.2), r['tribune'], (1., .52, .18), 'bougies', shadow_soft_size=.25); L('bougies_tribune2', 'POINT', (7.9, -1.9, 3.2), r['tribune'] * .8, (1., .52, .18), 'bougies', shadow_soft_size=.25)
    if h.reve: L('nuit_mer', 'AREA', (-3., -12.5, 9.5), 2600., (.16, .55, 1.), 'nuit', (0, -.25, -1), shape='RECTANGLE', size=12., size_y=4.); L('nuit_mer2', 'AREA', (4., -9.2, 2.), 500., (.25, .75, 1.), 'nuit', (-.75, -.6, .15), shape='DISK', size=3.)
    f = img('mer-salon.png')
    if f: m_monde(s, f, math.radians(27) if h.reve else 0.)      # en rêve, la mer est plus haute que la fenêtre

def camera(vue, pano=True, fov=None, pos=None, az=None, el=None):
    import bpy
    HL.VUES[vue] = VUES[vue]; return HL.camera(vue, pano, fov or 2 * VUES[vue]['champ'], pos, az, el)

# ==================================================================== lancement (par bl.sh)
def principal():
    opt = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
    if 'finir-foyer' in opt: import finir as F; return finir_foyer(opt['finir-foyer'], opt['sortie'], dict(F.DOSE, **{k: float(opt[k]) for k in F.DOSE if k in opt}))
    if 'cercles' in opt: [print(v, *c, sep='\n   ') for v, c in cercles_au_sol(opt['cercles']).items()]; return
    if 'env' in opt: print('env.webp, part devinée :', environnement(opt['env'])); return
    import bpy, tempfile, importlib
    T = os.environ.get('SALON_TRAVAIL', os.path.join(tempfile.gettempdir(), 'salon')); os.makedirs(T, exist_ok=True); t0 = time.time(); dit = lambda *a: print(f'[{time.time() - t0:6.1f}s]', *a, flush=True); reve = 'reve' in opt
    def scene():
        b = f"{T}/salon{'-reve' if reve else ''}{'-argile' if 'argile' in opt else ''}.blend"
        if 'rebatir' in opt or not os.path.exists(b):
            h = construire(reve, 0, 'argile' in opt); dit('bâti', sum(h.f.compte().values()), 'triangles d’architecture', len(h.flammes), 'flammes', sum(1 for o in bpy.context.scene.objects if o.type == 'LIGHT'), 'lampes'); s = bpy.context.scene
            tr = {}
            for o in s.objects:
                if o.type == 'MESH':
                    r = o
                    while r.parent: r = r.parent
                    o.data.calc_loop_triangles(); tr[r.get('bibelot', 'architecture')] = tr.get(r.get('bibelot', 'architecture'), 0) + len(o.data.loop_triangles)
            dit('triangles', sum(tr.values()), sorted(tr.items(), key=lambda x: -x[1])[:14]); s['flammes'] = json.dumps([dict(p=[round(float(x), 4) for x in f['p']], t=round(f['t'], 4), g=f['g'], feu=f['feu']) for f in h.flammes]); bpy.ops.wm.save_as_mainfile(filepath=b, compress=False); dit('enregistré')
        else: bpy.ops.wm.open_mainfile(filepath=b); dit('rouvert')
        return bpy.context.scene
    def cycles(s, l, h, e, t=0, seuil=.04):
        s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = e; c.time_limit = t; c.use_adaptive_sampling = bool(t); c.adaptive_threshold = seuil; c.use_denoising = False; c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 6; c.transparent_max_bounces = 48; c.caustics_reflective = c.caustics_refractive = False
        c.sample_clamp_indirect = 4.; c.sample_clamp_direct = 0.; c.blur_glossy = .6; c.use_light_tree = True; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = l, h, 100; s.render.use_persistent_data = True; s.view_settings.view_transform = 'AgX'
    def passes(s, f):
        v = s.view_layers[0]; v.use_pass_mist = True; v.cycles.denoising_store_passes = True; w = s.world.mist_settings; w.start, w.depth, w.falloff = 0., 40., 'LINEAR'; i = s.render.image_settings; i.media_type = 'MULTI_LAYER_IMAGE'; i.file_format = 'OPEN_EXR_MULTILAYER'; i.color_depth = '16'; i.exr_codec = 'ZIP'; s.render.filepath = f
    def choisir(s, vue):
        for o in s.objects:
            if 'vues' in o: o.hide_render = vue not in o['vues'].split(',')
            if 'buches' in o or 'fente_braise' in ' '.join(m.name for m in getattr(o.data, 'materials', ()) if m): o.hide_render = True      # ni bûche ni braise peinte : le feu de la pièce les apporte
            if vue == 'ras' and o.name.startswith('salon-sable_pas'): o.hide_render = True      # l'œil est au milieu des pas : les grains y seraient des cailloux
            if opt.get('place') == 'vide' and o.type == 'LIGHT' and o.name.startswith('bougies'): o.visible_glossy = False      # pas de tache blanche sur le vernis de l'écusson vide
            if 'sans-cire' in opt and o.type == 'MESH' and o.parent and o.parent.name.startswith('lampe_lave') and o.name.startswith('cire'): o.hide_render = True
            if vue == 'foyer-feu' and o.name.startswith(('feu_apercu', 'ap-')): o.hide_render = True
    def temoins(s):
        """Flammes de juge, pour les aperçus."""
        import matieres, salon_outils as SO, bpy
        m = matieres.lueur('flamme_ap', (1., .55, .16), 22.); f = Forge(0)
        for q in json.loads(s['flammes']):
            if q.get('feu'): continue
            r = q['t'] * .24; f.tourne('f', q['p'], [(.001, 0), (r * .8, r * .7), (r, r * 1.5), (r * .6, r * 3), (.001, r * 4.6)], 8)
        for o in f.objets(dict(f=m), False, 'ap'): o.visible_diffuse = o.visible_shadow = False
        R = bpy.data.objects.new('brasier', None); s.collection.objects.link(R); SO.flammes(R, (0, 0, 0), 1.30 * ECH, 1.30 * ECH, froid=reve); R.rotation_euler = (0, 0, PI / 2); R.location = (-LX + HD + .46 * ECH, 0, .27 * ECH)
    if 'apercu' in opt:
        s = scene(); l = int(opt.get('l', 640)); cycles(s, l, int(l * .5625), int(opt.get('e', 24)), float(opt.get('t', 45)))
        if 'nu' not in opt: temoins(s)
        for v in opt['apercu'].split(','):
            if v not in VUES: continue
            choisir(s, v); c = camera(v, 'pano' in opt, float(opt['fov']) if 'fov' in opt else None, [float(x) for x in opt['pos'].split(',')] if 'pos' in opt else None, float(opt['az']) if 'az' in opt else None, float(opt['el']) if 'el' in opt else None); passes(s, opt.get('sortie', f'{T}/ap-%s.exr').replace('%s', v)); bpy.ops.render.render(write_still=True); dit('écrit', v)
    if 'foyer' in opt:      # module Feu : l'image (toutes lampes, séparées), puis le masque de ce qui laisse voir la flamme
        s = scene(); l = int(opt.get('l', 1536)); h = l * 2 // 3; cycles(s, l, h, int(opt.get('e', 32))); choisir(s, 'foyer-feu'); camera('foyer-feu', False); d = opt['foyer']; os.makedirs(d, exist_ok=True); passes(s, f'{d}/foyer-feu.exr'); bpy.ops.render.render(write_still=True); dit('écrit foyer-feu'); masque_foyer(s, f'{d}/foyer-masque.png'); dit('masque')
    for v in [x for x in opt.get('vue', '').split(',') if x]:      # plusieurs vues : toutes leurs passes, dans un seul lancement
        s = scene() if v == opt['vue'].split(',')[0] else bpy.context.scene; l = int(opt.get('l', 4096)); n, e = int(opt.get('n', 5)), int(opt.get('e', 8)); cycles(s, l, round(l * 2294 / 4096), e); choisir(s, v); camera(v, True); bord = [float(x) for x in opt['bord'].split(',')] if 'bord' in opt else (fenetre_place(v, opt['place']) if 'place' in opt else fenetre_atre(v) if 'atre' in opt else fenetre_lave(v) if 'sans-cire' in opt else None); s.render.use_border = bool(bord); s.render.use_crop_to_border = False
        if bord: s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = bord[0], bord[2], 1 - bord[3], 1 - bord[1]; dit('fenêtre', v, np.round(bord, 4).tolist())
        d = f'{T}/exr'; os.makedirs(d, exist_ok=True); sc = ('salon-reve' if reve else 'salon') + ('-bord' if 'bord' in opt else '-place-' + opt['place'] if 'place' in opt else '-atre' if 'atre' in opt else '-sanscire' if 'sans-cire' in opt else '')
        for g in range(n):
            f = f'{d}/{sc}-{v}-{l}-{g:02d}.exr'
            if os.path.exists(f): continue
            s.cycles.seed = g * 7919 + 1; q = f'{d}/encours-{os.getpid()}.exr'; passes(s, q); c0 = time.process_time(); bpy.ops.render.render(write_still=True); os.replace(q, f); dit('écrit', f, 'processeur', round(time.process_time() - c0), 's')
            if ',' not in opt['vue']: break
        else: dit('complet', v)
    if 'geometrie' in opt: geometrie(opt['geometrie'], int(opt.get('tri', 900000)), dit, reve)

def fenetre_atre(v):
    """Rectangle du panorama (x0, y0, x1, y1, depuis le haut gauche) qui contient l'intérieur de l'âtre et le devant de la sole."""
    HL.VUES[v] = VUES[v]; P = np.array([HL.projeter((x, y, z), v) for x in (-LX + HD, -LX + HD + .45 * ECH, -LX + HD + .80 * ECH) for y in (-.92 * ECH, .92 * ECH) for z in (.14 * ECH, 1.84 * ECH if x < -LX + HD + .7 else .14 * ECH)]); return [*(P.min(0) - .006), *(P.max(0) + .006)]
def fenetre_place(v, place):
    """Rectangle du panorama autour d'un trophée et de son ombre : pour ne recalculer que lui."""
    HL.VUES[v] = VUES[v]; p, az, l, h, av, *_r = TROPHEES[place]; a = math.radians(az); n = A(math.sin(a), math.cos(a), 0); d = A(math.cos(a), -math.sin(a), 0); P = np.array([HL.projeter(A(*p) + d * i * (l * .5 + .35) - n * j * (av + .1) + A(0, 0, k * (h * .6 + .35)), v) for i in (-1, 1) for j in (0, 1) for k in (-1, 1)]); return [*np.clip(P.min(0), 0, 1), *np.clip(P.max(0), 0, 1)]
def fenetre_lave(v):
    HL.VUES[v] = VUES[v]; P = np.array([HL.projeter((4.12 + x, 1.12 + y, .76 + z), v) for x in (-.13, .13) for y in (-.13, .13) for z in (.22, .74)]); return [*(P.min(0) - .004), *(P.max(0) + .004)]
def masque_foyer(s, f):
    """Blanc là où l'on voit une flamme dressée au milieu de l'âtre ; noir partout où la pierre, le bec ou les chenets passent devant."""
    import bpy, matieres as MA
    k = MA.N('noir'); k.t.links.new(k('Emission', Color=(0, 0, 0), Strength=0.), k.sortie.inputs[0]); b = MA.lueur('blanc', (1, 1, 1), 1.); s.world = None
    for o in s.objects:
        if o.type == 'LIGHT': o.hide_render = True
        elif o.type == 'MESH':
            for i in range(len(o.data.materials)): o.data.materials[i] = k.m
    x = -LX + HD + .33 * ECH; me = bpy.data.meshes.new('ecran'); me.from_pydata([(x, -1.55, -.1), (x, 1.55, -.1), (x, 1.55, 3.4), (x, -1.55, 3.4)], [], [(0, 1, 2, 3)]); me.materials.append(b); o = bpy.data.objects.new('ecran', me); s.collection.objects.link(o)
    s.cycles.max_bounces = 0; s.cycles.samples = 32; s.view_settings.view_transform = 'Raw'; v = s.view_layers[0]; v.use_pass_mist = False; i = s.render.image_settings; i.media_type = 'IMAGE'; i.file_format = 'PNG'; i.color_mode = 'BW'; i.color_depth = '8'; s.render.filepath = f; bpy.ops.render.render(write_still=True)
def finir_foyer(exr, d, dose):
    """Hors de Blender : foyer-ambiance (tout sauf le feu), foyer-lumiere (le feu seul), foyer-matiere (couleur propre), foyer-apercu (somme). Lumière linéaire, encodée en racine (gamma 2), échelles dans foyer.json."""
    import finir as F; from PIL import Image
    _, im = F.lire(exr); al, no = im('Denoising Albedo'), im('Denoising Normal'); g = {k: F.debruite(im('Combined_' + k), al, no) * dose.get(k, 1.) for k in F.G}; g['nuit'] = g['nuit'] * np.array([.50, 1.08, .86], 'f4'); J = {}
    def ecrire(nom, a, e): J[nom] = round(float(e), 4); Image.fromarray((np.sqrt(np.clip(a / e, 0, 1)) * 255 + .5).astype('u1')).save(f'{d}/{nom}.webp', quality=92, method=6)
    amb = g['nuit'] + g['bougies'] + g['lampe']; ecrire('foyer-ambiance', amb, max(.05, np.percentile(amb, 99.8))); ecrire('foyer-lumiere', g['sable'], max(.05, np.percentile(g['sable'], 99.7))); ecrire('foyer-matiere', al, 1.)
    Image.fromarray((F.agx((amb + g['sable']) * 2 ** dose['expo'], dose['sat'], dose['puiss']) * 255).clip(0, 255).astype('u1')).save(f'{d}/foyer-apercu.png'); json.dump(J, open(f'{d}/foyer.json', 'w'))

# cercles de sable : où l'on arrive (PIEDS), d'où l'on va où (LIENS, aller et retour), et les portes (SORTIES) ; cinq au plus par vue, sorties comprises.
# Leur place exacte dans chaque vue est cherchée par `cercles_au_sol` sur les dalles réellement visibles.
PIEDS = dict(seuil=(6.75, 3.55, .02), tapis=(-1.9, -.2, .04), foyer=(-2.2, -1.6, .04), ras=(-4.9, 2.1, .04), chouette=(-6.3, -2.9, .02), manteau=(-6.3, 3.2, .02), chasse=(-1.2, 4.6, .02), lave=(4.9, 2.6, .02), fenetre=(-.6, -4.9, .02), piano=(3.4, -4.4, .02), trophee=(7.4, 5.4, .02), cabinet=(6.4, -.9, .02), tribune=(7.35, 1.6, 4.0))
OBJETS = {('cathedrale', 'chouette'): (-8.85, 4.9, 2.25), ('hall', 'trophee'): (8.85, 4.5, 1.4), ('fenetre', 'tapis'): (-5.8, -5.6, 2.3), ('lave', 'piano'): (4.05, -5.15, .03), ('lave', 'fenetre'): (-3.0, -5.15, .03), ('tapis', 'ras'): (-5.35, 1.62, .03), ('hall', 'cabinet'): (8.85, 3.9, .7), ('manteau', 'chouette'): (-7.7, 1.45, 5.7), ('manteau', 'tribune'): (-7.7, 1.45, 5.7), ('manteau', 'fenetre'): (-7.7, 1.45, 5.7), ('tribune', 'manteau'): (7.1, 1.6, 4.9), ('tribune', 'chasse'): (7.1, 1.6, 4.9), ('tribune', 'piano'): (7.4, -4.6, 2.3)}      # pas de dalle en vue : le cercle se pose devant l'objet
LIENS = [('seuil', 'tapis'), ('seuil', 'lave'), ('seuil', 'trophee'), ('seuil', 'cabinet'), ('tapis', 'ras'), ('tapis', 'foyer'), ('tapis', 'chasse'), ('tapis', 'fenetre'), ('foyer', 'ras'), ('foyer', 'chouette'), ('ras', 'chouette'), ('chouette', 'manteau'), ('manteau', 'tribune'), ('manteau', 'fenetre'), ('chasse', 'tribune'),
         ('lave', 'fenetre'), ('lave', 'piano'), ('lave', 'cabinet'), ('piano', 'cabinet'), ('piano', 'tribune'), ('cabinet', 'trophee')]
SORTIES = dict(hall=('hall/fauteuil', 'Le hall', (8.5, 3.9, .02), ('seuil', 'cabinet', 'trophee'), 'dm-passage'), cathedrale=('cathedrale/transept', 'La cathédrale', (-8.2, 4.9, .02), ('foyer', 'chasse', 'chouette'), 'dm-passage'),
               caves=('caves/cheminee', 'Derrière la plaque', (-6.85, -1.5, .24), ('foyer', 'ras'), 'dm-secret'), jeu=('salle-de-jeu/seuil', 'La porte de souris', (8.3, 5.4, 3.98), ('tribune',), 'dm-secret'))
def voisins(v): return [b if a == v else a for a, b in LIENS if v in (a, b)]
def cercles_au_sol(D, l=1333, h=657):
    """Hors de Blender, après loin.mjs : pour chaque vue, pose chaque cercle sur une dalle que l'on voit vraiment (carte des distances), au plus près de la vraie place, sans chevauchement ; écrit `cercles` et `sorties` dans lieux.json."""
    from PIL import Image
    app = lambda p: [round(float(p[0]), 3), round(float(p[2]), 3), round(-float(p[1]), 3)]; C, S, bilan = [], [], {}
    for v, q in VUES.items():
        if v == 'foyer-feu': continue
        m = np.asarray(Image.open(f'{D}/{v}-loin.webp').convert('RGB')).astype(int); dist = .5 * (4095. / np.maximum(m[..., 0] * 16 + m[..., 1] // 16, 1)) ** 2; H_, L_ = dist.shape; o = A(*q['pos']); a, e = math.radians(q['az']), math.radians(q['el'])
        av = A(math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)); dr = A(math.cos(a), -math.sin(a), 0); ht = np.cross(dr, av); tx = math.tan(math.radians(q['champ'])); ty = tx * h / l; ar = q.get('arrivee', (0, 0)); a2, e2 = math.radians(q['az'] + ar[0]), math.radians(q['el'] + ar[1]); av2 = A(math.sin(a2) * math.cos(e2), math.cos(a2) * math.cos(e2), math.sin(e2)); dr2 = A(math.cos(a2), -math.sin(a2), 0); ht2 = np.cross(dr2, av2)
        def vu(P):           # distance lue dans la direction de P, et place à l'écran (0 à 1, y vers le haut)
            d = np.asarray(P, float) - o; n = np.linalg.norm(d, axis=-1); z = d @ av; x, y = d @ dr, d @ ht; i = ((np.degrees(np.arctan2(x, z)) + 75) / 150 * L_).astype(int).clip(0, L_ - 1); j = ((42 - np.degrees(np.arcsin(np.clip(y / n, -1, 1)))) / 84 * H_).astype(int).clip(0, H_ - 1); k_ = dist[j, i]; z, x, y = d @ av2, d @ dr2, d @ ht2; return k_, n, np.where(z > .05, .5 + .5 * x / np.maximum(z, .05) / tx, 9.), np.where(z > .05, .5 + .5 * y / np.maximum(z, .05) / ty, 9.)
        zs = [3.975] if v == 'tribune' else []; G = [np.stack(np.meshgrid(np.arange(-8.7, 8.8, .12), np.arange(-6.3, 6.8, .12), [.03, .24, *zs], indexing='ij'), -1).reshape(-1, 3)][0]; G = G[((G[:, 2] < .1) & ((G[:, 0] > -6.4) | (np.abs(G[:, 1]) > 2.8))) | ((G[:, 2] > 1) & (G[:, 0] > 7.15)) | ((np.abs(G[:, 2] - .24) < .01) & (G[:, 0] > -7.1) & (G[:, 0] < -6.55) & (np.abs(G[:, 1]) < 2.3))]      # dalles, sole de la cheminée, plancher de la tribune
        k, n, x, y = vu(G); ok = (np.abs(k - n) < .05 + .03 * n) & (x > .06) & (x < .94) & (y > .068) & (y < .9) & ~((y < .155) & ((x < .105) | (x > .895)))
        for dx, dy in ((.16, 0), (-.16, 0), (0, .16), (0, -.16)): kk, nn, _, _ = vu(G + A(dx, dy, 0)); ok &= np.abs(kk - nn) < .10 + .05 * nn      # rien ne mord sur le disque
        G, x, y, n = G[ok], x[ok], y[ok], n[ok]; faits = []; buts = [(w, A(*PIEDS[w]), None) for w in voisins(v)] + [(s, A(*SORTIES[s][2]), s) for s in SORTIES if v in SORTIES[s][3]]
        if v == 'tribune': buts = [(w, p if s != 'jeu' else A(8.3, 5.4, 3.98), s) for w, p, s in buts]
        def gene(p):          # d'abord ce qui est devant nous, puis le reste
            d = p - o; return abs((math.degrees(math.atan2(d[0], d[1])) - q['az'] + 180) % 360 - 180)
        cadre = lambda p: (lambda z: (float(z[2]), float(z[3])))(vu(np.asarray(p, float)[None]) if False else [u[0] for u in vu(np.asarray(p, float)[None])])
        for w, p, s in sorted(buts, key=lambda b: ((b[0], v) not in OBJETS, gene(b[1]))):
            ou = ''
            if (w, v) in OBJETS: c = A(*OBJETS[w, v]); X, Y = cadre(c); faits.append((X, Y)); ou = 'devant l’objet'
            else:
                d = p - o; az = (math.degrees(math.atan2(d[0], d[1])) - q['az'] - ar[0] + 180) % 360 - 180; X, Y = cadre(p); devant = .04 < X < .96 and .04 < Y < .95; bx = X if devant else (.5 + .5 * math.tan(math.radians(az)) / tx if abs(az) < q['champ'] else (.06 if az < 0 else .94)); loin_ = np.hypot(*(G[:, :2] - p[:2]).T) if len(G) else np.zeros(0)
                cout = 3.2 * np.abs(x - bx) + (.10 * loin_ if abs(az) < q['champ'] + 4 else 2. * y + .05 * n); libre = (np.abs(x - bx) < .16) if abs(az) < q['champ'] else (np.abs(x - bx) < .24) & (n < 7.)
                for X, Y in faits: libre &= ~((np.abs(x - X) * l < 165) & (np.abs(y - Y) * h < 74))
                if abs(az) < 125 and libre.any(): i = np.where(libre, cout, 1e9).argmin(); c = G[i]; faits.append((x[i], y[i])); ou = 'au sol'
                else: c = p; ou = 'au bord (hors du cadre, à %d°)' % az
            bilan.setdefault(v, []).append((w, ou, *[round(t_, 2) for t_ in cadre(c)], [round(float(t_), 2) for t_ in c]))
            if s: S.append(dict(vers=SORTIES[s][0], nom=SORTIES[s][1], pos=app(c), de=[v], classe=SORTIES[s][4]))
            else: C.append(dict(vers=w, de=[v], pos=app(c)))
    J = json.load(open(f'{D}/lieux.json')); J['cercles'], J['sorties'] = C, S
    for w in J['vues']:
        w.pop('arrivee', None)
        if 'arrivee' in VUES[w['id']]: w['arrivee'] = list(VUES[w['id']]['arrivee'])
    json.dump(J, open(f'{D}/lieux.json', 'w'), ensure_ascii=False, separators=(',', ':')); return bilan
def environnement(D):
    """Hors de Blender : env.webp, tour complet 1024 x 512 (nord au centre) vu du milieu du tapis, à hauteur d'œil. `tapis` d'abord, les autres vues pour ce qu'elle ne voit pas : chaque direction est portée sur la pièce, puis lue là où une vue voit ce point."""
    from PIL import Image
    L_, H_ = 1024, 512; lo, la = np.meshgrid((np.arange(L_) + .5) / L_ * 2 * PI - PI, PI / 2 - (np.arange(H_) + .5) / H_ * PI); d = np.stack([np.sin(lo) * np.cos(la), np.cos(lo) * np.cos(la), np.sin(la)], -1); o = A(-1.2, 0, 1.7); pente = (ZF - ZC - .5) / LY
    T = np.full(d.shape[:2], 1e9)           # murs, sol, deux pans du toit
    for n, c in ((A(1, 0, 0), LX), (A(-1, 0, 0), LX - HD), (A(0, 1, 0), LY), (A(0, -1, 0), LY), (A(0, 0, -1), 0.), (unit(A(0, pente, 1)), ZF / math.hypot(1, pente)), (unit(A(0, -pente, 1)), ZF / math.hypot(1, pente))):
        k = d @ n; t = (c - o @ n) / np.where(k > 1e-4, k, 1e-9); T = np.where((k > 1e-4) & (t > 0), np.minimum(T, t), T)
    P = o + d * T[..., None]; som = np.zeros((H_, L_, 3)); poids = np.zeros((H_, L_)); ordre = ['tapis', 'foyer', 'seuil', 'manteau', 'chasse', 'fenetre', 'piano', 'cabinet', 'lave', 'tribune', 'trophee']
    for v in ordre:
        q = VUES[v]; im = np.asarray(Image.open(f'{D}/{v}.webp').convert('RGB').resize((1024, 574), 1)).astype(float); m = np.asarray(Image.open(f'{D}/{v}-loin.webp').convert('RGB')).astype(int); dist = .5 * (4095. / np.maximum(m[..., 0] * 16 + m[..., 1] // 16, 1)) ** 2; a, e = math.radians(q['az']), math.radians(q['el']); av = A(math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)); dr = A(math.cos(a), -math.sin(a), 0); ht = np.cross(dr, av); w = P - A(*q['pos']); n = np.linalg.norm(w, axis=-1)
        U = (np.degrees(np.arctan2(w @ dr, w @ av)) + 75) / 150; V = (42 - np.degrees(np.arcsin(np.clip((w @ ht) / n, -1, 1)))) / 84; dans = (U > .01) & (U < .99) & (V > .01) & (V < .99); k = dist[(V.clip(0, .999) * dist.shape[0]).astype(int), (U.clip(0, .999) * dist.shape[1]).astype(int)]; bord = np.minimum(np.minimum(U, 1 - U), np.minimum(V, 1 - V)).clip(0, .12) / .12
        p = dans * bord * np.exp(-np.abs(np.log(np.maximum(k, .1) / n)) * 3.) * (4. if v == 'tapis' else 1.) ** 2; p = p ** 2 + 1e-12 * dans; c = im[(V.clip(0, .999) * 574).astype(int), (U.clip(0, .999) * 1024).astype(int)]; som += c * p[..., None]; poids += p
    E = som / np.maximum(poids, 1e-30)[..., None]; vide = poids <= 0
    if vide.any():           # ce qu'aucune vue ne voit : la couleur des environs
        r_ = np.where(vide, 0, 1.); f = E * r_[..., None]
        for _ in range(60): f = (f + np.roll(f, 2, 1) + np.roll(f, -2, 1) + np.vstack([f[2:], f[-2:]]) + np.vstack([f[:2], f[:-2]])) / 5; r_ = (r_ + np.roll(r_, 2, 1) + np.roll(r_, -2, 1) + np.vstack([r_[2:], r_[-2:]]) + np.vstack([r_[:2], r_[:-2]])) / 5
        E = np.where(vide[..., None], f / np.maximum(r_, 1e-6)[..., None], E)
    Image.fromarray(E.clip(0, 255).astype('u1')).save(f'{D}/env.webp', quality=88, method=6); return round(float(vide.mean()), 4)
REVEES = dict(chouette='Elle vous a vu', feu='Il est froid', plaque='Des marches', lave='La cire est sortie', pantoufles='Parties sans prévenir', dejeuner='Le bal', chasse='Le veneur change d’avis', tonte='Plus léger que l’air', peche='La rivière a pris de la hauteur', bergere='La grande couverture', cartes='Revanche du gibier', canards='La migration', loup='Il dort enfin', corbeaux='L’épouvantail danse', escargot='La poursuite continue')
def etiquettes():
    try: import merveilles_trophees as X; return {k: v[0] for k, v in X._T.items()}
    except Exception: return {}
def geometrie(D, total, dit, reve=False):
    """decor.glb (un maillage, positions seules, sans flammes ni bûches qui bougent) et lieux.json, en repère appareil."""
    import bpy, bmesh
    from mathutils import Vector
    os.makedirs(D, exist_ok=True); h = construire(reve, 1, False, False); arch, obj = h.obs, [o for o in bpy.context.scene.objects if o.type in ('MESH', 'CURVES') and o not in h.obs]; app = lambda p: [round(float(p[0]), 3), round(float(p[2]), 3), round(-float(p[1]), 3)]
    obj = [o for o in obj if o.type == 'MESH' and not o.hide_render and 'buches' not in o]
    poses = set(obj); V = [np.array(v['pos']) for k, v in VUES.items() if k != 'foyer-feu']; P, F = [], []; n0 = 0; lus = {}
    def lire(me):
        if me.name not in lus: me.calc_loop_triangles(); c = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', c); f = np.empty(len(me.loop_triangles) * 3, 'i4'); me.loop_triangles.foreach_get('vertices', f); lus[me.name] = (c.reshape(-1, 3), f.reshape(-1, 3))
        return lus[me.name]
    for o in [o for o in arch if o['mat'] not in ('fond_dore', 'verre_f', 'soie', 'sable_pas')] + obj:      # sommets regroupés par cases d'un point d'image, vues de la caméra la plus proche
        c, f = lire(o.data)
        if not len(f): continue
        W = np.array(o.matrix_world, 'f8'); c = c @ W[:3, :3].T + W[:3, 3]; b = np.array([c.min(0), c.max(0)])
        if o in poses:
            d = min(np.linalg.norm(np.maximum(np.maximum(b[0] - v, v - b[1]), 0)) for v in V); g = max(.0012, d * .0016)
            if np.ptp(b, axis=0).max() < g * 2: continue
            q = np.round(c / g).astype(np.int64); _, i, j = np.unique(q, axis=0, return_index=True, return_inverse=True); c = c[i]; f = j.reshape(-1)[f]; f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]; f = f[np.unique(np.sort(f, 1), axis=0, return_index=True)[1]] if len(f) else f
        P.append(c); F.append(f + n0); n0 += len(c)
    P, F = np.vstack(P).astype('f4'), np.vstack(F); dit('géométrie', len(obj), 'objets', len(F), 'triangles'); me = bpy.data.meshes.new('decor'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.ravel()); me.loops.add(len(F) * 3); me.loops.foreach_set('vertex_index', F.ravel().astype('i4')); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(len(F), dtype='i4') * 3); me.update(calc_edges=True); me.validate(); o = bpy.data.objects.new('decor', me); bpy.context.scene.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.export_scene.gltf(filepath=f'{D}/decor.glb', use_selection=True, export_normals=False, export_texcoords=False, export_materials='NONE', export_yup=True); dit('decor.glb', os.path.getsize(f'{D}/decor.glb') // 1024, 'Kio')
    vues = {i: v for i, v in VUES.items() if i != 'foyer-feu'}; T = lambda i, c, r, e, **q: dict(id=i, centre=app(c), rayon=r, etiquette=e, **q)
    J = dict(origine=[-18, 0, 2], vues=[dict(id=i, nom=v['nom'], pos=app(v['pos']), az=v['az'], el=v['el'], champ=v['champ'], **(dict(arrivee=list(v['arrivee'])) if 'arrivee' in v else {})) for i, v in vues.items()], flammes=[dict(p=app(f['p']), t=round(f['t'], 3), g='bougies') for f in h.flammes if not f['feu']],
             foyer=dict(centre=app((-LX + HD + .33 * ECH, 0, .31 * ECH)), largeur=round(1.5 * ECH, 2), hauteur=round(1.4 * ECH, 2), profondeur=round(.5 * ECH, 2), flammes=[dict(p=app(f['p']), t=round(f['t'], 3)) for f in h.flammes if f['feu']]),
             touches=[T('chouette', (-8.0, 0, 3.15), 1.5, 'La chouette dort'), T('feu', (-8.1, 0, 1.1), 1.2, 'Le feu'), T('plaque', (-8.5, 0, 1.0), .5, 'La plaque a bougé ?', de=['chouette', 'ras', 'foyer']), T('lave', (4.12, 1.12, 1.2), .45, 'La lampe à lave'), T('porte-hall', (LX, 3.9, .9), .95, 'La porte du hall'), T('porte-cathedrale', (-LX, 4.9, 1.6), 1.1, 'La cathédrale'), T('pantoufles', (-6.05, 1.05, .1), .25, 'Encore tièdes'), T('piano', (4.95, -6.5, .9), .8, 'Le piano')] + [T(n, MURS[k](u, z, -.1), round(l * .42, 2), e) for (n, (k, u, z, l, b)), e in zip(TABLEAUX.items(), ('Le déjeuner de chasse', 'La chasse à courre', 'La tonte', 'La pêche miraculeuse', 'La sieste', 'La belote du soir', 'L’affût', 'L’insomnie', 'Le thé de l’épouvantail', 'La poursuite'))] + [T('trophee-' + n, q, .6, etiquettes().get(_r[5], 'Il dort, je crois')) for n, (q, *_r) in TROPHEES.items() if _r[5]],
             cercles=[], sorties=[])
    if reve:
        for t_ in J['touches']: t_['etiquette'] = REVEES.get(t_['id'], t_['etiquette'])
    #      # posés ensuite par --cercles, sur les cartes de distances
    json.dump(J, open(f'{D}/lieux.json', 'w'), ensure_ascii=False, separators=(',', ':')); dit('lieux.json', len(J['flammes']), 'flammes')
if __name__ == '__main__': principal()
