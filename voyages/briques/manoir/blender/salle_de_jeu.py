"""La salle de jeu. `construire(reve=False, lod=0, argile=False)` bâtit la scène. Lancé seul (par bl.sh) :
  --apercu=<vue,…> [--argile] [--rebatir] [--l= --e= --t=] [--sortie=…/%s.exr]   --vue=<vue,…> [--l= --n= --e=]   passes du panorama (reprenables)
  --masques=<dossier>   parts visibles de chaque jeu      --controle=<dossier>   lieux.json, dégagement de la voie
  hors de Blender : --photos=<dossier>   --voie=<fichier>   --loin=<dossier> --exr=<motif %s>   --cercles=<dossier>
Repère : X est, Y nord, Z haut, mètres, sol de la pièce au centre. Murs x = ±9, y = ±7, plafond 7,75. Porte du hall : milieu du mur est ; souris : haut du mur est.
Ouest : la maison de poupée entre deux fenêtres. Nord : bornes, pince, flipper. Sud : cabane, petit monde, cabine. Centre : billard, tapis-étang.
Groupes de lampes : nuit, bougies, sable (= ce qui vit : maison de poupée, cabane), lampe (néons, écrans, cabine)."""
import sys, os, math, json, time, glob
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hall as HL, salon as SA, salle_de_jeu_outils as J
from hall import ogive, plein, rond
from forge import Forge, Repere, A, unit, gauchir, rect
from salle_de_jeu_outils import Atelier, img
PI = np.pi; LX, LY, ZP = 9., 7., 7.75; MURS, AZ = SA.MURS, SA.AZ; UP = A(0, 0, 1)
def au(p, az, q):          # point local d'un jeu -> pièce
    a = math.radians(az); return A(p[0] + q[0] * math.cos(a) + q[1] * math.sin(a), p[1] - q[0] * math.sin(a) + q[1] * math.cos(a), p[2] + q[2])
# ---- les jeux : origine du repère de jeu, azimut du regard du joueur
ETANG = (-3.0, -.35, .02); FORT = (.70, -4.62, 0.); AF = 205; ORDI = tuple(au(FORT, AF, (0, .62, .86)))
JEUX = dict(billard=((1.60, 2.00, .84), 0), echecs=((-5.75, 2.75, .74), 240), peche=(ETANG, 180), ordinateur=(ORDI, AF), fracas=((-4.70, 6.02, 0.), -14), badaboum=((-3.50, 6.22, 0.), 0), patatras=((-2.30, 6.02, 0.), 14), pince=((-.45, 6.05, 1.35), 0), flipper=((3.05, 5.50, .96), 0), petit_monde=((-5.40, -5.10, .78), 180), cabine=((-8.05, -6.00, 0.), 225), maison=((-6.95, 0., 0.), 270), diable=((6.35, -4.75, .52), 140))
VUES = dict(
    seuil=dict(pos=(7.95, -.1, 1.80), az=270, el=3.5, champ=44, nom='Entrer'),
    poupee=dict(pos=(-.62, .1, 2.9), az=270, el=4, champ=46, nom='Devant la maison de poupée'),
    petite=dict(pos=(-5.60, -1.74, 2.55), az=270, el=-2, champ=40, nom='Se pencher vers la petite salle de jeu'),
    billard=dict(pos=(1.60, .22, 2.45), az=0, el=-41, champ=44, nom='Le billard'),
    echecs=dict(pos=tuple(au((-5.75, 2.75, 0), 240, (0, -.80, 1.55))), az=240, el=-40, champ=38, nom='La table d’échecs'),
    peche=dict(pos=(-3.0, 1.98, 1.25), az=180, el=-17, champ=46, nom='S’asseoir au bord du tapis'),
    bornes=dict(pos=(-3.50, 3.35, 1.52), az=0, el=-3, champ=42, nom='Les trois bornes'),
    pince=dict(pos=(-.45, 3.85, 1.52), az=0, el=-3, champ=40, nom='La pince trop tendre'),
    flipper=dict(pos=(3.05, 4.33, 1.82), az=0, el=-37, champ=36, nom='Insomnie, le flipper'),
    cabane=dict(pos=tuple(au(FORT, AF, (-.34, .40, 1.04))), az=6, el=0, champ=50, nom='Se glisser dans la cabane'),
    ordinateur=dict(pos=tuple(au(FORT, AF, (0, -.42, 1.02))), az=AF, el=-8.5, champ=28, nom='Le vieil ordinateur'),
    monde=dict(pos=(-4.75, -2.62, 2.02), az=197, el=-21, champ=47, nom='Le petit monde et la cabine'),
    gare=dict(pos=(-4.99, -4.445, .925), az=8, el=15, champ=50, nom='Sur le quai, à l’échelle miette'),
    ras=dict(pos=(1.25, -2.15, .16), az=289, el=12, champ=49, nom='À plat ventre'),
    manege=dict(pos=(3.35, -2.75, 6.35), az=307, el=-22, champ=47, nom='Au plafond, près du manège'),
    diable=dict(pos=(5.22, -3.42, 1.20), az=141, el=-8, champ=45, nom='Le diable trop timide'),
    souris=dict(pos=(7.85, 4.35, 6.25), az=249, el=-25, champ=49, nom='Par le trou de la souris'))
PIEDS = dict(seuil=(7.6, .2, .02), poupee=(-1.1, 1.35, .02), petite=(-6.1, -1.6, .02), billard=(1.9, -.35, .02), echecs=(-4.9, 3.5, .02), peche=(-4.4, 1.6, .02), bornes=(-3.5, 4.6, .02), pince=(-.45, 4.7, .02), flipper=(3.0, 4.4, .02), cabane=(.3, -2.9, .02), ordinateur=(.6, -3.9, .02), monde=(-4.6, -3.1, .02), gare=(-7.3, -5.2, .02), ras=(1.3, -2.2, .02), manege=(3.6, -2.2, .02), diable=(5.4, -3.4, .02), souris=(8.0, 4.9, .02))
LIENS = [('seuil', 'poupee'), ('seuil', 'billard'), ('seuil', 'cabane'), ('seuil', 'diable'), ('poupee', 'petite'), ('poupee', 'peche'), ('poupee', 'echecs'), ('poupee', 'manege'), ('petite', 'echecs'), ('billard', 'bornes'), ('billard', 'pince'), ('billard', 'flipper'), ('echecs', 'peche'), ('echecs', 'bornes'), ('peche', 'monde'), ('bornes', 'pince'), ('pince', 'flipper'), ('flipper', 'souris'), ('cabane', 'ordinateur'), ('cabane', 'ras'), ('cabane', 'billard'), ('monde', 'gare'), ('monde', 'cabane'), ('ras', 'peche'), ('ras', 'diable'), ('diable', 'souris'), ('souris', 'manege')]
SORTIES = dict(hall=('hall/volee', 'Le hall', (8.6, 0., .02), ('seuil', 'diable', 'souris'), 'dm-passage'), salon=('salon/tribune', 'Le trou de la souris', (8.7, 5., 5.5), ('flipper',), 'dm-secret'))
OBJETS = {('hall', 'diable'): (8.8, -.3, .6)}
MAISON = (1.18, 1., 1.08)       # la maison de poupée, un peu plus grande que les 4,2 × 4,6 m de la conception : elle doit tenir la vue d'entrée
FEN = dict(w=2.15, h=5.15, z=.72, prof=.62); FENETRES = (('O', -5.0), ('O', 5.0), ('S', -.35), ('S', 5.55))      # u : O -> y ; S -> -x
K = ('rouge', 'email_bleu', 'jaune', 'email_vert', 'creme'); LIV = ('livre_r', 'livre_v', 'livre_b', 'livre_o')

class Jeu(SA.Salon):
    def __init__(s, reve=False, lod=0):
        super().__init__(reve, lod); s.f = Atelier(lod, 7); s.g = Atelier(lod, 11); s.dyn = {}; s.feux = []; s.lampes = []; s.sombres = []; s.V = J.voie(); s.r = np.random.default_rng(4)
    def d(s, nom): return s.dyn.setdefault(nom, Atelier(s.lod, 23))         # un groupe qui s'efface dans la vue où il se joue
    def avec(s, *dd, p=(0, 0, 0), az=0., ech=1.):
        a = math.radians(-az); M = np.eye(4); M[:3, :3] = A((math.cos(a), -math.sin(a), 0), (math.sin(a), math.cos(a), 0), (0, 0, 1)) * np.asarray(ech, float); M[:3, 3] = p
        for x in dd: x.pile.append(x.pile[-1] @ M)
    def sans(s, *dd): [x.pile.pop() for x in dd]
    def po(s, nom, p, az=0., **k): s.pose(nom, p, az, False, **k)
    def me(s, ident, p, az=0., grand=1., **k): s.pose('merveille', p, az, False, ident=ident, grand=grand, **k)
    def lampe(s, p, e, col, g, t='POINT', vers=None, **k): s.lampes.append((t, p, e, col, g, vers, k))
    # ------------------------------------------------ l'enveloppe
    def piece(s):
        f = s.f; g = s.g
        for k, L in (('N', LX), ('S', LX), ('E', LY), ('O', LY)):
            R = MURS[k]; T = [ogive(FEN['w'], FEN['h'], 12, .9) + (u, FEN['z']) for w, u in FENETRES if w == k]
            if k == 'E': T = [plein(1.75, 2.55), plein(.56, .86) + (-5., 5.46)]
            C = A((-L - .1, -.02), (L + .1, -.02), (L + .1, ZP + .15), (-L - .1, ZP + .15)); f.plan('fresque', R, C, T, 0.); V = np.vstack([C, *T]); f.brut('fresque', np.c_[V, np.zeros(len(V))] + (dict(N=0, S=2.3, E=4.1, O=1.2)[k], 0, 0))
            tr = sorted([(c[:, 0].min(), c[:, 0].max()) for c in T if c[:, 1].min() < 1.5]); u = -L + .25
            for a, b in tr + [(L - .13, L)]:
                if a - u > .5: s.lambris(R, u, a - .12, 1.62)
                u = b + .12
            for zz, l, h, m in ((6.55, .16, .12, 'bois_clair'), (6.72, .12, .22, 'bois'), (6.88, .26, .09, 'bois_clair')): f.poutre(m, R(-L, zz, -l / 2), R(L, zz, -l / 2), l, h, ch=.02, n=6)
            f.poutre('bois', R(-L, ZP - .12, -.16), R(L, ZP - .12, -.16), .3, .24, ch=.03, n=6)
        for k, us in (('N', (-8.7, -5.75, -1.35, 1.0, 3.95, 8.75)), ('S', (-8.75, -2.45, 2.55, 3.95, 8.75)), ('E', (-6.75, -1.35, 1.35, 6.75)), ('O', (-6.75, -3.4, 3.4, 6.75))):
            for u in us: s.pilastre_mur(MURS[k], u, 6.50, .34, .20)
        # parquet ciré, plafond de planches peint en nuit, poutres
        P = Repere(A(0, 0, ZP), A(0, 1, 0), A(1, 0, 0), UP)
        if s.lod: g.quad('parquet', (-LX, -LY, 0), (LX, -LY, 0), (LX, LY, 0), (-LX, LY, 0)); f.dalle('nuit_peinte', P, A((-LY, -LX), (LY, -LX), (LY, LX), (-LY, LX)), 0, .05)
        else:
            H = Repere(A(0, 0, 0), A(1, 0, 0), A(0, 1, 0), A(0, 0, -1)); n = 58; w = 2 * LY / n
            for i in range(n):
                x = -LX - s.r.uniform(0, 1.5)
                while x < LX:
                    l = s.r.uniform(1.3, 2.9); a, b = max(x, -LX - .1), min(x + l, LX + .25); x += l
                    if b - a > .05: g.dalle('parquet', H, A((a + .0015, -LY + i * w + .0015), (b - .0015, -LY + i * w + .0015), (b - .0015, -LY + (i + 1) * w - .0015), (a + .0015, -LY + (i + 1) * w - .0015)), s.r.uniform(0, .0015), .03, .003)
            for i in range(44): a = -LX + i * 2 * LX / 44; f.dalle('nuit_peinte', P, A((-LY, a + .003), (LY, a + .003), (LY, a + 2 * LX / 44 - .003), (-LY, a + 2 * LX / 44 - .003)), s.r.uniform(0, .012), .06, .008)
        for x in (-6.3, -3.1, 2.55, 5.9):
            f.poutre('bois', A(x, -LY, ZP - .16), A(x, LY, ZP - .16), .28, .30, ch=.04, n=6)
            for d in (-1, 1):
                if (x, d) in ((2.55, 1), (5.9, 1), (5.9, -1)): continue        # la voie passe là
                t = np.linspace(0, 1, 9); f.balaye('bois', np.c_[np.full(9, x), d * (LY - .12 - 1.25 * np.sin(t * PI / 2)), 6.0 + 1.5 * (1 - np.cos(t * PI / 2))], *rect(.20, .16, .03), haut=(1, 0, 0), ch=.02)
        # la porte du hall
        R = MURS['E']; c = plein(1.75, 2.55); s.voussoirs(R, c, .24, .36, -.08, .10, mat='bois_clair'); f.bande('bois', R, c, 0, .30); s.planches('bleu', R, c, .16, .22)
        for z in (.5, 1.9): s.penture(R, -.82, z, .95, 1, .12, .10)
        s.anneau(R, .55, 1.1, .08, .09); f.dalle('fond_dore', R, [(-.8, 0), (.8, 0), (.8, .016), (-.8, .016)], .20, .21, .001)
        # le trou de la souris : arche, palier, lanterne
        c = plein(.56, .86) + (-5., 5.46); s.voussoirs(R, c, .09, .16, -.05, .06, mat='bois_clair'); f.bande('bois', R, c, 0, .3); f.dalle('fond_dore', R, c, .28, .30, .004); f.poutre('bois_clair', R(-5.45, 5.42, -.13), R(-4.5, 5.42, -.13), .28, .05)
        with g.en((8.80, 5.42, 5.46)): J.lanterne(g, .9)
    def fenetres(s):
        f = s.f
        for k, u in FENETRES:
            R = MURS[k]; w, h, z0, P = FEN['w'], FEN['h'], FEN['z'], FEN['prof']; c = ogive(w, h, 12, .9) + (u, z0); f.bande('taille', R, c, -.03, P + .1, ferme=True, teinte=.5); s.voussoirs(R, c, .20, .34, -.08, .08)
            o = ogive(w - .16, h - .14, 12, .9) + (u, z0 + .07); f.balaye('bois_clair', R(o[:, 0], o[:, 1], P), *rect(.09, .09, .02), haut=R.n, ch=0); br = lambda Q, l=.05: f.balaye('bois_clair', R(np.asarray(Q)[:, 0], np.asarray(Q)[:, 1], P), *rect(l, .07, .015), haut=R.n, ch=0); y = z0 + h - w * .95
            br([(u, z0), (u, y + .1)], .06)
            for d in (-1, 1): br(ogive(w / 2 - .06, y - z0 + w * .30, 8, .95) + (u + d * (w / 4 - .01), z0))
            q = rond(w * .15, 20) + (u, y + w * .32); br(np.vstack([q, q[:1]]), .045)
            for zz in (z0 + 1.35, z0 + 2.7): br([(u - w / 2, zz), (u + w / 2, zz)], .035)
            f.dalle('bois_clair', R, A((u - w / 2 - .12, z0 - .07), (u + w / 2 + .12, z0 - .07), (u + w / 2 + .12, z0), (u - w / 2 - .12, z0)), -.18, P, .015)
            if not s.lod: f.plan('verre_f', R, c, (), P + .05)
            s.feux.append(dict(type='fenetre', R=R, u=u))
            for d in (-1, 1):            # rideaux de velours, retenus par une embrasse
                x0 = u + d * (w / 2 + .33)
                def rid(a, b, x0=x0, d=d): zz = .12 + b * 6.1; l = .30 * (1 - .55 * np.exp(-((zz - 1.9) / .7) ** 2)); return R(x0 + d * .10 * np.exp(-((zz - 1.9) / .9) ** 2) + (a - .5) * 2 * l, zz, -.13 - .045 * np.sin(a * 30 + d) * (.6 + .4 * b) - .05 * np.exp(-((zz - 1.9) / .5) ** 2))
                s.g.toile('velours_r', rid, 40, 26); s.g.tube('jaune', R(x0 + d * .10 + A(-.17, 0, .17), 1.92, A(-.14, -.27, -.14)), .022, 6)
            f.tube('laiton', R(A(u - w / 2 - .75, u + w / 2 + .75), 6.27, -.16), .025, 8)
    # ------------------------------------------------ la maison de poupée : notre manoir en coupe
    def maison(s):
        g = s.gm = Atelier(s.lod, 31); p, az = JEUX['maison']; s.avec(g, p=p, az=az, ech=MAISON); b = g.boite; D = 1.75; W = g.monde
        b('bois', (.22, .90, .36), (6.2, 1.8, .70), .03); b('bois_clair', (.22, .88, .70), (6.34, 1.90, .05), .015); b('bois', (.22, .88, .05), (6.3, 1.86, .10), .02)      # commode-socle
        for i in range(6): x = -2.36 + i * 1.03; b('bois_clair', (x, -.012, .39), (.94, .03, .46), .012); b('bois', (x, -.028, .39), (.80, .02, .33), .012); g.tourne('laiton', (x, -.03, .39), A((.03, 0), (.012, .012), (.028, .03), (.001, .045)), 14, axe=(0, -1, 0))
        Z = (.74, 1.82, 2.90, 3.74); E = .055; AILES = ((-2.1, -.85), (.85, 2.1)); doux = dict(shadow_soft_size=.05)
        # murs de refend, planchers, colonnes et arcs de la façade
        for x in (-2.1, -.85, .85, 2.1):
            for i in (0, 1): b('pierre_t', (x, D / 2 + .03, (Z[i] + Z[i + 1]) / 2), (E, D - .1, Z[i + 1] - Z[i]), .006)
            b('pierre_t', (x, .0, (Z[0] + Z[3]) / 2), (.11, .10, Z[3] - Z[0]), .015); [b('creme', (x, -.01, z), (.15, .13, .05), .01) for z in Z]
        for z in Z[:3]:
            for a, c in AILES: b('bois_clair', ((a + c) / 2, D / 2, z), (c - a, D, .045), .006); b('creme', ((a + c) / 2, -.02, z - .02), (c - a + .06, .06, .09), .012)
        b('bois_clair', (0, D / 2, Z[0]), (1.7, D, .045)); b('creme', (0, -.02, Z[3]), (4.4, .12, .10), .02); b('bois_clair', (0, D / 2, Z[3]), (4.25, D, .06))
        for a, c in AILES:
            for i in range(3): w = c - a - .12; h = Z[i + 1] - Z[i] - .08; t = np.linspace(0, PI, 15); xs = (a + c) / 2 - np.cos(t) * w / 2; g.ajoute('creme', np.vstack([np.c_[xs, np.full(15, -.015), Z[i] + h * .80 + np.sin(t) * h * .20], np.c_[xs, np.full(15, -.015), np.full(15, Z[i + 1] - .03)]]), [(k, k + 1, k + 16, k + 15) for k in range(14)])
        dos = lambda k, a, c, z0, z1, y=D - .03: g.quad(k, (a + .03, y, z0), (c - .03, y, z0), (c - .03, y, z1), (a + .03, y, z1))
        def flancs(a, c, i, m): [g.quad(m, (x, .05, Z[i] + .02), (x, D - .05, Z[i] + .02), (x, D - .05, Z[i + 1] - .02), (x, .05, Z[i + 1] - .02)) for x in (a + .032, c - .032)]
        # le hall : galeries en fer à cheval, escaliers, le grand sablier
        dos('ph_hall', -.85, .85, Z[0], Z[3])
        for z in (1.50, 2.25):
            t = np.linspace(-.05, PI + .05, 25); P = np.c_[.66 * np.cos(t), .62 + .60 * np.sin(t), np.full(25, z)]; Q = np.c_[.84 * np.sign(np.cos(t)) * np.minimum(1, np.abs(np.cos(t)) * 3), .62 + .86 * np.sin(t), np.full(25, z)]
            g.ajoute('bois_clair', np.vstack([P, Q]), [(k, k + 1, k + 26, k + 25) for k in range(24)]); g.balaye('bois', P - (0, 0, .02), *rect(.03, .05, .006), ch=0); g.tube('bois_clair', P + (0, 0, .13), .012, 6); [g.poutre('bois_clair', q, q + (0, 0, .13), .012, .012, (1, 0, 0), .002) for q in P]
        for d in (-1, 1): t = np.linspace(0, 1, 12); [b('bois_clair', (d * (.74 - .30 * k), .25 + .22 * k, Z[0] + .05 + k * .70), (.20, .16, .035), .004) for k in t]; g.tube('bois', np.c_[d * (.64 - .30 * t), .18 + .22 * t, Z[0] + .18 + .70 * t], .012, 6, (1, 0, 0))
        g.tourne('laiton', (0, .55, Z[0] + .02), A((.001, .05), (.40, .05), (.42, .02), (.42, 0)), 40); s.me('sablier', W(A(0, .55, Z[0] + .07)), 270, 4.0); s.lampe(W(A(0, .05, 2.4)), 15., (1., .55, .18), 'sable', shadow_soft_size=.1); s.lampe(W(A(0, .55, 3.5)), 6., (1., .55, .18), 'sable', shadow_soft_size=.1)
        # à gauche : le salon à la chouette
        flancs(*AILES[0], 0, 'tenture'); dos('ph_salon', *AILES[0], Z[0], Z[1]); s.po('cheminee_chouette', W(A(-1.475, 1.62, Z[0] + .02)), 270, grand=.235); s.po('canape', W(A(-1.80, .75, Z[0] + .02)), 200, grand=.24); s.po('fauteuil', W(A(-1.16, .70, Z[0] + .02)), 330, grand=.26); g.tourne('velours_r', (-1.475, .8, Z[0] + .024), A((.001, .006), (.34, .006), (.35, 0)), 30)
        # au-dessus, LA PETITE SALLE DE JEU : au milieu, la maison de poupée de la maison de poupée
        flancs(*AILES[0], 1, 'nuit_peinte'); dos('ph_jeu', *AILES[0], Z[1], Z[2], 1.15); x, y, z = -1.475, .78, Z[1] + .026; b('velours_r', (x, .60, z - .002), (1.1, .9, .004), 0)
        s.petite_maison = W(A(x, .72, z)); b('fenetre_or', (x, .76, z + .125), (.028, .02, .09), 0)      # la maison elle-même, treize fois plus petite (posée par construire), et dans celle-là encore une
        b('velours_bleu', (x + .33, y - .22, z + .055), (.20, .11, .05), .01); [b('bois', (x + .33 + i * .08, y - .22 + j * .04, z + .015), (.014, .014, .03), 0) for i in (-1, 1) for j in (-1, 1)]; g.tourne('rouge', (x - .36, y - .2, z), A((.03, 0), (.045, .03), (.03, .06), (.001, .065)), 12); [b(c, (x - .42 + i * .05, y + .05, z + .02 + (i % 2) * .04), (.04, .04, .04), .003) for i, c in enumerate(('jaune', 'email_bleu', 'creme'))]
        s.place_petit = W(A(x + .02, .38, z)); s.lampe(W(A(x, .30, z + .75)), 3.6, (1., .58, .22), 'sable', **doux)
        # à droite : la bibliothèque ronde, la cathédrale
        dos('ph_biblio', *AILES[1], Z[0], Z[1]); flancs(*AILES[1], 0, 'bois'); s.po('rayonnage_courbe', W(A(1.475, 1.66, Z[0] + .02)), 270, grand=.37); s.po('globe_sur_pied', W(A(1.72, .62, Z[0] + .02)), 30, grand=.34); s.po('lutrin', W(A(1.20, .72, Z[0] + .02)), 300, grand=.30); g.tourne('email_vert', (1.475, .8, Z[0] + .024), A((.001, .006), (.40, .006), (.41, 0)), 30)
        dos('ph_cathedrale', *AILES[1], Z[1], Z[2], 1.1); flancs(*AILES[1], 1, 'pierre_t'); [b('velours_r', (1.475 + d * .24, .25 + i * .22, Z[1] + .09), (.22, .04, .14), .01) for d in (-1, 1) for i in range(3)]
        # l'étage du train : arcades claires ; la voie passe à 1,30 m de la façade
        for a, c in AILES:
            x = (a + c) / 2; dos('tenture' if a < 0 else 'pierre_t', a, c, Z[2], Z[3]); s.lampe(W(A(x, .5, Z[3] - .12)), 5., (1., .6, .24), 'sable', **doux)
            for i in range(4): xx = a + .16 + i * .31; g.tourne('bois_clair', (xx, .62, Z[2] + .02), A((.022, 0), (.014, .03), (.014, .16), (.022, .19)), 10); g.boule('ampoule', (xx, .62, Z[2] + .25), .018, 8)
            g.poutre('bois_clair', (a, .62, Z[2] + .20), (c, .62, Z[2] + .20), .02, .018); b('bois', (x - .2, .36, Z[2] + .07), (.34, .10, .10), .01); b('rouge', (x + .30, .34, Z[2] + .08), (.16, .12, .12), .01); b('cuir', (x + .31, .34, Z[2] + .17), (.12, .09, .05), .008)
            for j in range(2): s.lampe(W(A(x, .45, Z[j + 1] - .12)), (7., 5.5)[j], (1., .58, .22), 'sable', **doux)
        # toits : deux ailes à pignon (chambre, rosace)
        def toit(x0, x1, z, h, y0=-.06, y1=D + .02, rang=9):
            xm = (x0 + x1) / 2
            for d, xa in ((1, x0 - .08), (-1, x1 + .08)):
                a = A(xa, y0, z - .03); ex = A(0, 1, 0); ey = A(xm - xa, 0, h + .03); l = np.linalg.norm(ey); R = Repere(a, ex, unit(ey), unit(np.cross(ex, ey)) * (-1 if d > 0 else 1)); n = 16; g.quad('ardoise_t', a, a + ex * (y1 - y0), A(xm, y1, z + h), A(xm, y0, z + h))
                if not s.lod: [g.dalle('ardoise_t', R, A((q - .5 * (r % 2), r), (q + .96 - .5 * (r % 2), r), (q + .96 - .5 * (r % 2), r + 1.15), (q - .5 * (r % 2), r + 1.15)) * ((y1 - y0) / n, l / rang), .018, .004, .003) for r in range(rang) for q in range(n + 1)]
            g.poutre('laiton', (xm, y0, z + h + .015), (xm, y1, z + h + .015), .03, .03)
        F = Repere(A(0, 0, 0), A(1, 0, 0), UP, A(0, 1, 0))
        for (x0, x1), h in zip(AILES, (.98, 1.22)):
            toit(x0, x1, Z[3], h); xm = (x0 + x1) / 2; C = A((x0, Z[3]), (x1, Z[3]), (xm, Z[3] + h)); tr = rond(.36, 40) + (xm, Z[3] + .09) if x0 > 0 else ogive(.52, .62, 8, .9) + (xm, Z[3] + .05); g.plan('pierre_t', F, C, [tr], 0.); g.plan('pierre_t', F, C, [tr], .06); g.bande('creme', F, tr, -.01, .06, ferme=True); q = np.vstack([tr, tr[:1]]); g.tube('creme', F(q[:, 0], q[:, 1], -.01), .022, 6, (0, 1, 0))
            for xx in (x0, x1): g.poutre('creme', A(xx, -.03, Z[3]), A(xm, -.03, Z[3] + h), .07, .05, (0, 1, 0), .01)
            g.tourne('laiton', (xm, -.03, Z[3] + h), A((.03, 0), (.012, .03), (.025, .07), (.001, .16)), 10)
        c0 = A(1.475, Z[3] + .45); R = Repere(A(0, .03, 0), A(1, 0, 0), UP, A(0, 1, 0)); arc = lambda r, t: np.c_[c0[0] + r * np.cos(t), c0[1] + r * np.sin(t)]
        for k in range(12):            # la rosace
            a0, a1 = k * PI / 6 + .03, (k + 1) * PI / 6 - .03
            for r0, r1, t0 in ((.07, .17, 0), (.185, .26, 1), (.275, .345, 2)): t = np.linspace(a0, a1, 5); g.dalle('vitrail_r', R, np.vstack([arc(r1, t), arc(r0, t[::-1])]), 0, .01, .002, teinte=(k * .28 + t0 * .37) % 1.)
        g.dalle('vitrail_r', R, arc(.055, np.arange(20) * PI / 10), 0, .01, .002, teinte=.30)
        s.po('lit_baldaquin', W(A(-1.475, .9, Z[3] + .03)), 270, grand=.20); s.lampe(W(A(-1.475, .25, Z[3] + .5)), 4.5, (1., .58, .22), 'sable', **doux)
        # tour-lanterne du hall
        g.tourne('pierre_t', (0, .85, Z[3]), A((.80, 0), (.80, .10), (.70, .16), (.70, .62), (.78, .66), (.78, .74)), 8)
        def baie(c, a, r, w, h, z): n = A(math.cos(a), math.sin(a), 0); R = Repere(A(*c, 0) + n * r, A(-n[1], n[0], 0), UP, -n); o = ogive(w, h, 8, .9) + (0, z); g.dalle('fenetre_or', R, o, -.003, .004, .001); q = np.vstack([o, o[:1]]); g.tube('creme', R(q[:, 0], q[:, 1], -.01), .014, 5, n); g.poutre('creme', R(0, z, -.01), R(0, z + h * .95, -.01), .012, .012, n, .002)
        for k in range(8): baie((0, .85), (k + .5) * PI / 4, .70 * math.cos(PI / 8) + .006, .30, .40, Z[3] + .19)
        g.tourne('ardoise_t', (0, .85, Z[3] + .74), A((.86, 0), (.80, .06), (.46, .52), (.24, .86), (.10, 1.20), (.03, 1.42)), 8); g.tourne('laiton', (0, .85, Z[3] + 2.12), A((.04, 0), (.06, .05), (.02, .12), (.05, .18), (.012, .24), (.008, .44), (.001, .46)), 12)
        # la tour de l'horloge, à gauche
        c = (-2.55, .55); g.tourne('brique_t', (*c, Z[0]), A((.40, 0), (.40, .06), (.35, .10), (.35, 1.5), (.37, 1.52), (.37, 1.57), (.34, 1.6), (.34, 3.05), (.42, 3.14), (.42, 3.50), (.38, 3.52)), 24); [baie(c, -1.9 + .24 * k, .352, .13, .26, Z[0] + .25 + k * .38) for k in range(7)]
        g.tourne('creme', (*c, Z[0] + 3.50), A((.45, 0), (.45, .05), (.40, .07)), 24); g.tourne('ardoise_t', (*c, Z[0] + 3.55), A((.47, 0), (.28, .48), (.12, 1.0), (.03, 1.36)), 20); g.tourne('laiton', (*c, Z[0] + 4.88), A((.03, 0), (.045, .04), (.01, .09), (.006, .26), (.001, .27)), 10)
        R = Repere(A(c[0], c[1] - .425, Z[0] + 3.32), A(1, 0, 0), UP, A(0, 1, 0)); t = np.arange(32) * PI / 16; g.plan('cadran', R, np.c_[.16 * np.cos(t), .16 * np.sin(t)]); g.tube('laiton', R(.17 * np.cos(t), .17 * np.sin(t), 0), .018, 6, (0, 1, 0), ferme=True); g.poutre('noir', R(0, 0, -.012), R(.05, .07, -.012), .014, .006, (0, 1, 0), 0); g.poutre('noir', R(0, 0, -.014), R(-.04, .12, -.014), .010, .006, (0, 1, 0), 0)
        # la grande verrière, à droite
        c = (2.74, .58); r = .60; H = 1.15; g.tourne('pierre_t', (*c, Z[0]), A((r + .05, 0), (r + .05, .10), (r, .12)), 32); pr = np.array([(r, .1), (r, H)] + [(r * math.cos(a), H + r * .95 * math.sin(a)) for a in np.linspace(.12, PI / 2 - .05, 9)]); s.d('serre').tourne('verre_serre', W(A(*c, Z[0])), pr, 40)
        for k in range(16): a = k * PI / 8; g.tube('email_vert', np.c_[c[0] + pr[:, 0] * math.cos(a), c[1] + pr[:, 0] * math.sin(a), Z[0] + pr[:, 1]], .012, 6, (math.sin(a), -math.cos(a), 0))
        for z, q in ((.45, r), (.80, r), (H, r), (H + .32, r * .84), (H + .50, r * .5)): t = np.arange(40) * PI / 20; g.tube('email_vert', np.c_[c[0] + q * np.cos(t), c[1] + q * np.sin(t), np.full(40, Z[0] + z)], .010, 5, ferme=True)
        g.tourne('laiton', (*c, Z[0] + H + r * .95), A((.06, 0), (.03, .06), (.05, .10), (.001, .22)), 12); g.tourne('terre', (*c, Z[0] + .02), A((.001, .06), (r - .03, .05)), 24); r_ = np.random.default_rng(8); l6 = np.linspace(0, 1, 6)
        for k in range(26):
            a, q = r_.uniform(0, 6.28), r_.uniform(.08, .46); p0 = A(c[0] + q * math.cos(a), c[1] + q * math.sin(a), Z[0] + .07); h = r_.uniform(.25, .95) * (1.15 - q); g.tube('bois', A(p0, p0 + (.01, 0, h)), .010, 5, (1, 0, 0))
            for b_ in r_.uniform(0, 6.28, 6): g.balaye('feuille', p0 + np.c_[l6 * .24 * math.cos(b_), l6 * .24 * math.sin(b_), h + .10 * np.sin(l6 * 2.6) - .10 * l6 ** 2], *rect(.045, .004, .001), ch=0, ech=A(.4, .9, 1., .9, .6, .1))
        for k in range(5): g.boule(('pel_rose', 'jaune', 'pel_violet')[k % 3], (c[0] + .3 * math.cos(k * 1.3), c[1] - .25 + .1 * math.sin(k * 2.), Z[0] + .35 + .12 * k), .035, 8)
        s.lampe(W(A(c[0], c[1], Z[0] + 1.25)), 7., (.55, 1., .62), 'sable', shadow_soft_size=.08); s.lampe(W(A(c[0], c[1] - .2, Z[0] + .25)), 2.5, (1., .7, .35), 'sable', **doux)
        # balustrades, lustres, tentures, lierre : la maison est habitée
        for a, c in AILES:
            x = (a + c) / 2; w = c - a - .12
            for i in (1, 2):
                if (a, i) == (-2.1, 1): continue        # la petite salle reste ouverte : on s'y penche
                g.poutre('creme', (a + .06, -.02, Z[i] + .15), (c - .06, -.02, Z[i] + .15), .022, .018); [g.tourne('creme', (a + .10 + k * (w - .08) / 13, -.02, Z[i] + .03), A((.010, 0), (.014, .03), (.006, .06), (.010, .11)), 8) for k in range(14)]
            for i in (0, 1, 2):
                z1 = Z[i + 1] - .05; g.tube('laiton', A((x, .5, z1), (x, .5, z1 - .12)), .005, 5, (1, 0, 0)); t = np.arange(12) * PI / 6; g.tube('laiton', np.c_[x + .10 * np.cos(t), .5 + .10 * np.sin(t), np.full(12, z1 - .15)], .006, 5, ferme=True); [g.boule('ampoule', (x + .10 * math.cos(q), .5 + .10 * math.sin(q), z1 - .128), .011, 6) for q in t[::2]]
                for d in (-1, 1): g.toile(('velours_r', 'velours_bleu', 'velours_r')[i], lambda u, v, d=d: np.stack([x + d * (w / 2 - .02 - u * (.10 + .16 * v ** 3)), .03 + .018 * np.sin(u * 20), Z[i] + .03 + (Z[i + 1] - Z[i] - .12) * v], -1), 14, 8)
            b('creme', (x, .9, Z[2] + .02), (.02, .02, .02), 0); [b(('pierre_t', 'brique_t')[k % 2], (a - .01 if a < 0 else c + .01, .10 + k * .0, Z[0] + .07 + k * .145), (.07, .12, .13), .006) for k in range(20)]
        for k, (x, z0, z1, n) in enumerate(((-2.16, 2.2, .78, 120), (2.16, 3.6, 1.9, 130), (-2.9, 3.4, .8, 200), (.86, 3.7, 3.0, 50))): q = np.linspace(0, 1, 9); J.lierre(g, np.c_[x + .05 * np.sin(q * 7), np.full(9, -.07) + (.10 if k == 2 else 0) + .0 * q, z0 + (z1 - z0) * q], n, .045, k)
        for k in range(26): q = k / 25; [g.boule('ampoule', (xm + d * .66 * q, -.09, Z[3] + h * (1 - q) + .05), .011, 6) for xm, h in ((-1.475, .98), (1.475, 1.22)) for d in (-1, 1)] if k % 2 == 0 else None
        s.lampe(W(A(0, -1.9, Z[3] + 2.3)), 8., (1., .62, .30), 'sable', shadow_soft_size=.3)
        # devant : rampe d'ampoules, petites cheminées, drapeaux
        for k in range(40): g.boule('ampoule', (-2.1 + 4.2 * k / 39, -.085, Z[3] + .03), .012, 6)
        for x, y, h in ((-1.95, .9, .55), (-1.05, 1.3, .8), (1.0, 1.2, .7), (1.95, 1.3, .5)): b('brique_t', (x, y, Z[3] + .2 + h / 2), (.12, .16, h), .006); g.tourne('terre', (x, y, Z[3] + .2 + h), A((.04, 0), (.05, .08), (.035, .09)), 10)
        for x, y, z, k in ((-2.55, .55, Z[0] + 5.12, 0), (0, .85, Z[3] + 2.54, 1), (1.475, -.03, Z[3] + 1.36, 2)): g.ajoute(K[k], A((x, y, z), (x, y, z - .13), (x + .26, y - .03, z - .05)), None, [(0, 1, 2)])
        s.sans(g)
    # ------------------------------------------------ le petit monde et la cabine
    def monde(s):
        g = s.d('monde'); (cx, cy, z), _ = JEUX['petit_monde']; W, D = 3.5, 2.30; s.avec(g, p=(cx, cy, 0)); g.boite('bois', (0, 0, .70), (W, D, .12), .03); g.boite('bois_clair', (0, 0, .765), (W + .08, D + .08, .03), .012)
        for x in (-1, 1):
            for y in (-1, 1): g.tourne('bois', (x * (W / 2 - .14), y * (D / 2 - .14), 0), A((.05, 0), (.07, .03), (.05, .08), (.08, .22), (.05, .36), (.07, .52), (.09, .56), (.09, .66)), 20)
        VT = s.V['P'][s.V['P'][:, 2] < 1.1][:, :2] - (cx, cy); loin_voie = lambda x, y: float(np.hypot(*(VT - (x, y)).T).min())
        rg = np.random.default_rng(5); ph = rg.uniform(0, 6.3, 8)
        def H(x, y):
            m = .58 * np.exp(-(((x + .25) / .42) ** 2 + ((y + .05) / .30) ** 2)) + .34 * np.exp(-(((x + .85) / .36) ** 2 + ((y - .02) / .26) ** 2)) + .22 * np.exp(-(((x - .45) / .40) ** 2 + ((y + .12) / .22) ** 2)); b = .16 * np.abs(np.sin(x * 9 + ph[0] + y * 3)) - .12 * np.abs(np.sin(y * 13 + ph[1] - x * 4)) + .09 * np.sin(x * 23 + ph[2]) * np.sin(y * 19 + ph[3]) + .05 * np.abs(np.sin(x * 47 + y * 31)) + .03 * np.sin(x * 71) * np.sin(y * 83); plat = np.clip((np.minimum(.93 - np.abs(y), 1.68 - np.abs(x)) - .22) / .25, 0, 1)
            return (m * (1 + b * 1.6) + .020 * (1 + np.sin(x * 5 + ph[4]) * np.cos(y * 6))) * plat + .012
        def terrain(a, b): x, y = (a - .5) * (W - .06), (b - .5) * (D - .06); return np.stack([x, y, z + H(x, y)], -1)
        V = g.toile('relief_monde', terrain, 260, 156); g.brut('relief_monde', V); HH = lambda x, y: z + float(H(x, y))
        # lac, cascade, torrent
        g.tourne('eau_mini', (.55, .48, z + .030), A((.001, .006), (.30, .006)), 30); P = A((-.08, .16), (-.03, .26), (.02, .33), (.12, .40), (.30, .45)); q = np.linspace(0, 4, 24); P = np.stack([np.interp(q, np.arange(5), P[:, i]) for i in (0, 1)], 1); P = np.c_[P, [HH(x, y) + .012 for x, y in P]]; [g.balaye('ecume' if k % 3 else 'eau_mini', P + np.c_[rg.normal(0, .012) + .006 * np.sin(np.arange(24) * .9 + k), rg.normal(0, .010) * np.ones(24), rg.uniform(0, .008) * np.ones(24)], *rect(.014, .006, .002), ch=0, ech=np.linspace(.6, 1.3, 24)) for k in range(12)]; [g.boule('ecume', (P[-1, 0] + rg.normal(0, .035), P[-1, 1] + rg.normal(0, .03), z + .045), rg.uniform(.01, .022), 8) for _ in range(14)]
        def maisonnette(x, y, a, e, c, t):
            with g.en((x, y, HH(x, y) - .005), a, e): g.boite(c, (0, 0, .055), (.13, .10, .11), .003); [g.ajoute(t, A((-.08, d * .065, .105), (.08, d * .065, .105), (.08, 0, .185), (-.08, 0, .185)), [(0, 1, 2, 3)]) for d in (-1, 1)]; [g.ajoute(c, A((d * .064, -.05, .11), (d * .064, .05, .11), (d * .064, 0, .175)), None, [(0, 1, 2)]) for d in (-1, 1)]; [g.boite('fenetre_or', (x_, sy * .051, .06), (.028, .004, .035), 0) for x_ in (-.035, .035) for sy in (-1, 1)]; g.boite('brique_t', (.04, .02, .17), (.02, .02, .06), 0)
        for i, (x, y, a) in enumerate(((.92, .18, 20), (1.16, .02, -15), (1.34, .20, 60), (.90, -.04, 95), (1.28, -.05, 10), (1.10, -.28, 35), (1.34, -.22, 80), (.66, -.12, 0), (-.80, .47, 10), (-1.02, .38, 40), (-.90, .20, -20), (.20, -.52, 15), (-.10, -.55, -10))): maisonnette(x, y, a, rg.uniform(.9, 1.2), ('creme', 'pierre_t', 'ocre')[i % 3], ('rouge', 'ardoise_t', 'email_bleu')[i % 3])
        with g.en((1.12, .22, HH(1.12, .22))): g.boite('creme', (0, 0, .13), (.075, .075, .26), .003); g.tourne('ardoise_t', (0, 0, .26), A((.062, 0), (.001, .17)), 4); [g.boite('fenetre_or', (0, d * .039, .2), (.022, .003, .05), 0) for d in (-1, 1)]
        # la gare et son quai
        gx = .95; zg = z + .035; g.boite('pierre_t', (gx, .535, zg + .020), (.92, .12, .034), .004); g.boite('brique_t', (gx, .42, zg + .10), (.46, .12, .19), .005); [g.boite('fenetre_or', (gx - .17 + k * .085, .482, zg + .09), (.045, .004, .10), 0) for k in range(5)]; [g.ajoute('ardoise_t', A((gx - .27, .42 + d * .09, zg + .19), (gx + .27, .42 + d * .09, zg + .19), (gx + .27, .42, zg + .29), (gx - .27, .42, zg + .29)), [(0, 1, 2, 3)]) for d in (-1, 1)]; g.boite('ardoise_t', (gx, .53, zg + .185), (.60, .10, .008), .002); [g.tourne('email_vert', (gx - .28 + k * .14, .565, zg + .035), A((.008, 0), (.005, .01), (.005, .14), (.010, .148)), 8) for k in range(5)]; g.tourne('cadran', (gx, .484, zg + .235), A((.001, 0), (.026, 0)), 16, axe=(0, 1, 0))
        for x in np.linspace(-1.5, 1.5, 11): [(g.tourne('noir', (x, y, z + .02), A((.006, 0), (.003, .01), (.003, .10), (.001, .10)), 6), g.boule('ampoule', (x, y, z + .128), .009, 6)) for y in (1.10, -1.11) if loin_voie(x, y) > .24]
        for k in range(520):
            x, y = rg.uniform(-1.6, 1.6), rg.uniform(-.68, .62); h = H(x, y)
            if loin_voie(x, y) < .25 or h > .44 or (x - .55) ** 2 + (y - .48) ** 2 < .12 or (x > .75 and y > -.4) or np.min(np.hypot(P[:, 0] - x, P[:, 1] - y)) < .07: continue
            g.tourne('sapin', (x, y, z + h - .005), A((.008, 0), (.008, .015), (.034, .018), (.018, .05), (.027, .052), (.013, .085), (.018, .087), (.001, .13)) * rg.uniform(.5, 1.15), 7)
        s.sans(g); s.lampe((cx + .5, cy + .1, z + .95), 5., (1., .68, .35), 'bougies', shadow_soft_size=.12); s.lampe((cx - .9, cy + .3, z + .8), 3., (1., .68, .35), 'bougies', shadow_soft_size=.1)
        g = s.g; p, az = JEUX['cabine']; d = s.d('aiguille'); s.avec(g, d, p=p, az=az); J.cabine(g, d); s.lampe(g.monde(A(0, .1, 1.95)), 15., (1., .55, .20), 'lampe', shadow_soft_size=.15); s.lampe(g.monde(A(.1, -.95, 1.9)), 5., (1., .6, .28), 'lampe', shadow_soft_size=.1); s.sans(g, d)
    # ------------------------------------------------ la cabane et l'ordinateur
    def cabane(s):
        g = s.g; s.avec(g, p=FORT, az=AF); zf, zb = 2.28, 1.72; yf, yb = -1.30, 1.22
        g.tourne('bois_clair', (0, yb, 0), A((.028, 0), (.028, zb + .10), (.045, zb + .12), (.001, zb + .19)), 12); [g.tube('bois_clair', A((d * 1.56, yf, 0), (d * -.10, yf + d * .03, zf + .16)), .026, 10, (0, 1, 0)) for d in (-1, 1)]
        g.tube('corde', A((0, yf, zf), (0, 0, (zf + zb) / 2 - .04), (0, yb, zb)), .014, 6, (1, 0, 0))
        def pan(d, l, y0, y1, k=1., bas=.0, ph=0.):       # du faîte au sol : la toile pend en creux, plisse, traîne
            def fn(a, b): y = y0 + (y1 - y0) * a; zr = np.interp(y, (yf, yb), (zf, zb)) - .05 * np.sin((y - yf) / (yb - yf) * PI) + .012 * k; z = zr * (1 - b) ** 1.22 * (1 - bas) + bas * zr + .060 * np.sin(a * 23 + ph) * b * (1 - b); pl = .055 * np.sin(a * 19 + ph + b * 2) * b; return np.stack([d * (l * b + pl + .010 * k), y + .05 * np.sin(b * 7 + ph) * b, np.maximum(z, .012 + .03 * np.sin(a * 31) ** 2)], -1)
            return fn
        for m, d, l, y0, y1, k, bas, ph, uv in (('drap_fort', -1, 1.72, yf - .10, .35, 1., 0, 0, (1.6, 1.9)), ('toile_etoiles', -1, 1.80, .15, yb + .1, 2., 0, 2, (1.3, 2.1)), ('toile_etoiles', 1, 1.72, yf - .12, .10, 1., 0, 4, (1.5, 2.1)), ('drap_fort', 1, 1.80, -.15, yb + .1, 2., 0, 1, (1.4, 1.9)), ('dentelle', -1, 1.05, -.7, .6, 3., .40, 3, (2, 1.6))): g.toile(m, pan(d, l, y0, y1, k, bas, ph), 60, 40, uv)
        # écussons et étoiles cousus sur la toile bleue, des deux côtés
        for d, l, y0, y1, k, ph, L in ((1, 1.72, yf - .12, .10, 1., 4, ((.16, .30, 8), (.50, .36, 5), (.84, .28, 14), (.30, .62, 9), (.66, .66, 0), (.92, .58, 12))), (-1, 1.80, .15, yb + .1, 2., 2, ((.35, .34, 3), (.72, .58, 10)))):
            fn = pan(d, l, y0, y1, k, 0, ph); r = np.random.default_rng(12)
            for a0, b0, q in L:
                for c in (-1, 1): g.toile('medaille', lambda a, b: fn(a0 + (a - .5) * .165 * (1 if d > 0 else -1), b0 + (.5 - b) * .135) + A(-d * .75, 0, -.65) * .012 * c, 6, 6, (.25, .25), (q % 4 / 4, .75 - q // 4 / 4)); u = np.r_[np.linspace(0, 1, 7), np.ones(7), np.linspace(1, 0, 7), np.zeros(7)]; v = np.r_[np.zeros(7), np.linspace(0, 1, 7), np.ones(7), np.linspace(1, 0, 7)]; g.tube('toile_creme', fn(a0 + (u - .5) * .17, b0 + (v - .5) * .14) + A(-d * .75, 0, -.65) * .014 * c, .007, 5)
            for _ in range(46):
                a0, b0, e = r.uniform(.04, .96), r.uniform(.12, .9), r.uniform(.020, .042)
                if any(abs(a0 - x) < .12 and abs(b0 - y) < .11 for x, y, _q in L): continue
                t = np.arange(10) * PI / 5 + r.uniform(0, 1); q = np.where(np.arange(10) % 2, .42, 1.) * e; c0 = fn(A(a0), A(b0))[0]; U_ = unit(fn(A(a0 + .01), A(b0))[0] - c0); V_ = unit(fn(A(a0), A(b0 + .01))[0] - c0)
                for c in (-1, 1): g.ajoute('jaune', np.vstack([c0 + U_ * (q * np.cos(t))[:, None] + V_ * (q * np.sin(t))[:, None], c0]) + A(-d * .75, 0, -.65) * .010 * c, None, [(i, (i + 1) % 10, 10) for i in range(10)])
        g.toile('drap_fort', lambda a, b: np.stack([(a - .5) * 3.3 * (1 - b * .99), yb + .05 + .06 * np.sin(a * 22) * (1 - b), .01 + zb * b], -1), 50, 24, (1.8, 1.))         # le fond
        for k in range(17): t = k / 16; g.boule('ampoule', (.10 * math.sin(k * 2.3), yf + .1 + (yb - yf - .2) * t, np.interp(t, (0, 1), (zf, zb)) - .17 - .05 * math.sin(k * 1.7)), .018, 8)
        for d in (-1, 1): [g.boule('ampoule', (d * (.15 + 1.35 * t), yf - .16, (zf + .02) * (1 - (.15 + 1.35 * t) / 1.72) ** 1.22 + .02 - .05 * math.sin(t * PI)), .018, 8) for t in np.linspace(0, 1, 13)]
        for k in range(12): t = k / 11; b_ = .34 + .16 * math.sin(t * PI); y = yf + .15 + 2.0 * t; zr = np.interp(y, (yf, yb), (zf, zb)); g.boule('ampoule', (1.72 * b_ - .07, y, zr * (1 - b_) ** 1.22 - .07), .020, 8)
        J.peluche(g, (1.30, -1.05, .12), 'pel_miel', 1.2, 2, 60)
        g.boite('bois_clair', (0, .84, .22), (1.05, .62, .40), .012); g.boite('bois', (0, .80, .44), (1.20, .74, .035), .01); [g.boite('bois', (x, .525, .22), (.06, .02, .38), .004) for x in (-.5, 0, .5)]; s.sans(g)
        d = s.d('ecran-ordinateur'); s.avec(g, d, p=ORDI, az=AF); J.ordinateur(g, d); s.sans(g, d); w = lambda x, y, z=0.: tuple(au(FORT, AF, (x, y, z)))
        for i, (x, y, z, m, t, pen) in enumerate(((-.62, -.55, .02, 0, .56, 0.), (.66, -.35, .02, 2, .60, 0.), (-1.0, .15, .05, 3, .55, .9), (1.02, .45, .05, 1, .58, .9), (.95, -.75, .02, 0, .5, .2), (-.25, -.95, .01, 1, .5, 0.), (.40, -1.12, .02, 3, .5, 0.), (-.72, -1.05, .02, 2, .5, .1))): s.po('coussin_brode', w(x, y, z), AF + i * 47, motif=m, taille=t, graine=i + 3, pen=pen)
        g.toile('dentelle', lambda a, b: np.stack([FORT[0] + a * 1.25 * np.cos(b * 2 * PI), FORT[1] + .55 + a * np.sin(b * 2 * PI), .022 + .014 * np.sin(b * 2 * PI * 23) * np.sin(a * 29)], -1), 24, 60)
        for x, y, z in ((-.52, .78, .46), (.95, .95, .0)):
            with g.en(w(x, y, z)): J.lanterne(g, 1.25)
        s.me('f-bocal-billes', w(.50, .92, .46), 200, .72); s.po('livres', w(-.95, .78, .0), 40, n=5); s.po('livres', w(.72, .55, .0), 110, n=3)
        s.lampe(w(0, -.55, 1.70), 34., (1., .56, .20), 'sable', shadow_soft_size=.15); s.lampe(w(-.5, .55, .62), 5., (1., .52, .18), 'sable', shadow_soft_size=.06); s.lampe(w(.85, .55, .45), 7., (1., .52, .18), 'sable', shadow_soft_size=.08); s.lampe(w(0, .30, .86), 1.6, (.30, 1., .6), 'lampe', shadow_soft_size=.12)
    # ------------------------------------------------ les machines du mur nord, le billard, l'étang, les échecs
    def machines(s):
        g = s.g
        for i, (k, n, e, c) in enumerate((('fracas', 'neon_or', 'ecran_or', (1., .5, .10)), ('badaboum', 'neon_rose', 'ecran_rose', (1., .16, .60)), ('patatras', 'neon_cyan', 'ecran_cyan', (.10, .70, 1.)))): d = s.d('ecrans-bornes'); p, az = JEUX[k]; s.avec(g, d, p=p, az=az); J.borne(g, d, i, n, e, i); s.lampe(g.monde(A(0, -.45, 2.25)), 5.5, c, 'lampe', shadow_soft_size=.15); s.lampe(g.monde(A(0, -.62, 1.25)), 2.2, c, 'lampe', shadow_soft_size=.18); s.sans(g, d)
        p, az = JEUX['pince']; d, v = s.d('pince'), s.d('vitres'); s.avec(g, d, v, p=(p[0], p[1], 0), az=az); J.pince(g, d, v); s.lampe(g.monde(A(0, -.1, 1.88)), 34., (1., .74, .48), 'lampe', shadow_soft_size=.2); s.sans(g, d, v)
        p, az = JEUX['flipper']; d = s.d('flipper'); s.avec(d, p=(p[0], p[1], 0), az=az); J.flipper(d, d, None); s.lampe(d.monde(A(0, .35, 1.9)), 5., (.9, .5, 1.), 'lampe', shadow_soft_size=.2); s.sans(d)
        p, az = JEUX['billard']; c, d, b = s.d('cadre'), s.d('plateau'), s.d('boules'); s.avec(c, p=(p[0], p[1], 0)); J.billard_cadre(c); s.sans(c); s.avec(d, b, p=p); J.plateau_tapis(d, b); s.sans(d, b)
        p, az = JEUX['echecs']; d = s.d('pieces'); s.avec(g, d, p=(p[0], p[1], 0), az=az); J.table_echecs(g, d); s.sans(g, d); s.po('chaise', au((p[0], p[1], 0), az, (0, 1.02, 0)), az, modele=2); s.po('chaise', (-4.55, 3.95, 0), 120, modele=3)
        # le tapis-étang : il ondule à peine ; carpes brodées au repos, sauf pour la pêche
        (cx, cy, z), _ = JEUX['peche']; r = 2.2; V = g.toile('rug', lambda a, b: (lambda q, t: np.stack([cx + q * np.cos(t), cy + q * np.sin(t), z + .010 * np.sin(q * 8.5) * (q < 1.75) * (1 - np.exp(-((q - 1.75) / .1) ** 2)) + .006 * np.sin(t * 9) * q / r], -1))(a * r * .995, b * 2 * PI), 90, 160); V = (V - (cx, cy, 0)) / (2 * r); g.brut('rug', np.c_[V[:, :2] + .5, 0 * V[:, 2]])
        for k in range(150): t = k * 2 * PI / 150 + s.r.normal(0, .008); u = A(math.cos(t), math.sin(t), 0); w = A(-u[1], u[0], 0) * s.r.normal(0, .02); c = A(cx, cy, 0); g.tube('corde', A(c + u * (r - .02) + (0, 0, z), c + u * (r + .04) + w * .5 + (0, 0, .016), c + u * (r + .10) + w + (0, 0, .007)), .0055, 5)
        d = s.d('carpes')
        for k, (x, y, a, l) in enumerate(((-.75, .55, 20, .78), (.55, .75, 205, .66), (.85, -.35, 100, .74), (-.35, -.85, 310, .84), (-1.15, -.25, 75, .6), (.1, .05, 160, .68))): co, si = math.cos(math.radians(a)), math.sin(math.radians(a)); d.toile('carpe', lambda u, v: (lambda X, Y: np.stack([cx + x + X * co - Y * si, cy + y + X * si + Y * co, np.full(u.shape, z + .0165)], -1))((u - .5) * l, (v - .5) * l), 1, 1, (1 / 3, 1 / 2), (k % 3 / 3, .5 - .5 * (k // 3)))
        s.avec(g, p=(-3.0, 2.27, 0), az=180); J.barque(g); s.sans(g); s.lampe((-3.98, 2.27, 1.30), 4., (1., .58, .22), 'bougies', shadow_soft_size=.05); s.po('coussin_brode', (-2.25, 2.35, .50), 200, motif=1, taille=.42, graine=8, pen=1.0)
        with g.en((-1.35, 1.95, 0)):         # l'épuisette et le panier, sur la rive
            g.tourne('corde', (0, 0, 0), A((.001, .01), (.15, .01), (.19, .14), (.20, .22), (.185, .225), (.17, .14), (.13, .03)), 22); [g.tourne('corde', (0, 0, h), A((.16 + h * .2, 0), (.172 + h * .2, .012), (.16 + h * .2, .024)), 22) for h in (.03, .07, .11, .15)]; g.tube('bois_clair', A((.05, 0, .05), (.16, .12, .62), (.24, .2, 1.02)), .012, 6); t = np.arange(20) * PI / 10; g.tube('laiton', np.c_[.29 + .13 * np.cos(t), .25 + .05 * np.sin(t), 1.14 + .12 * np.sin(t)], .007, 6, ferme=True)
    # ------------------------------------------------ la voie, ses piles, la malle, la baleine, le manège
    def train(s):
        g = s.g; V = s.V; J.poser_voie(s.d('voie'), V, s.lod, s.d('monde')); P, T, H = V['P'], V['T'], V['H']; J.malle_tunnel(g, (-2.70, -6.07, .935), 97.); pr = lambda x, y, z: int(np.argmin(np.linalg.norm(P - A(x, y, z), axis=1)))
        i0, i1 = pr(-6.35, 4.38, 3.04), pr(-3.35, 4.34, 2.68)
        for c in J.baleine(g, P[np.linspace(i0, i1, 34).astype(int)]): g.tube('corde', A(c + UP * .80, (c[0] * .98, c[1], ZP - .2)), .018, 6, (1, 0, 0))
        # piles au sol sous la voie basse ; consoles aux murs ; étriers de laiton ailleurs
        for k, (x, y, z) in enumerate(((-.05, .12, .29), (-.30, -.9, .29), (-.55, -1.98, .34), (-1.3, -2.95, .5), (-2.05, -3.44, .63), (-2.85, -3.93, .78), (.95, .50, .34), (1.9, .58, .40), (2.9, .74, .48), (3.75, 1.07, .58), (4.22, 1.62, .70), (4.33, 2.35, .82), (3.75, 3.03, .93), (-.15, 3.36, 1.16), (-.95, 3.63, 1.52))): i = pr(x, y, z); J.pile(g, P[i, 0], P[i, 1], P[i, 2] - .085 - .16 * abs(T[i, 2]), k % 4, k)
        S0 = pr(-2.50, -3.30, 3.47) * V['pas']; S1 = pr(-3.62, -3.34, 3.42) * V['pas']; J.arcade(g, V, S0, S1, 1); J.train(s.d('train'), V, pr(-.86, -2.74, 3.52) * V['pas'])
        for k, (x, y, z, ge) in enumerate(((-7.5, -4.0, 3.29, 3), (-1.95, 4.02, 2.1, 0))): i = pr(x, y, z); J.pile(g, P[i, 0], P[i, 1], P[i, 2] - .085 - .16 * abs(T[i, 2]), ge, 40 + k)
        for i in range(0, len(P), int(.9 / V['pas'])):
            p = P[i]
            if p[0] < -2.2 or p[2] < 1.05 or (p[0] > 1.5 and p[1] < -6): continue
            e, d = min(((LY - abs(p[1]), A(0, np.sign(p[1]), 0)), (LX - p[0], A(1, 0, 0))), key=lambda x: x[0])
            if e < 1.: q = p - (0, 0, .075); g.poutre('bois', q - d * .14, q + d * e, .07, .06, ch=.01); c = np.linspace(0, 1, 9); g.balaye('bois_clair', q + d * .02 + d * (e - .05) * (1 - np.cos(c * PI / 2))[:, None] - UP * .55 * np.sin(c * PI / 2)[:, None] * min(1, e / .6), *rect(.05, .05, .01), haut=np.cross(d, UP), ch=0)
        for x, y, z in ((-.42, -2.0, 3.53), (-1.55, -3.14, 3.49), (-4.9, -3.4, 3.37), (-5.6, -3.5, 3.34), (-.02, 5.0, 6.6), (.28, 3.6, 5.45), (.28, 2.4, 4.35), (.28, 1.0, 3.6), (-7.75, 3.55, 3.05), (-2.75, 4.27, 2.48)):
            i = pr(x, y, z); S = unit(np.cross(T[i], UP)); q = P[i] - (0, 0, .09) - H[i] * .03; g.poutre('laiton', q - S * .30, q + S * .30, .03, .025); [g.tube('laiton', A(q + S * d * .30, (*(q + S * d * .30)[:2], ZP)), .008, 6, (1, 0, 0)) for d in (-1, 1)]
        B = J.BOUCLE; c = A(0, B['y'], B['z'])
        for d in (-1, 1): g.tube('laiton', A((d * .62, B['y'], ZP), (d * .62, B['y'], c[2] + 1.0), (d * .50, B['y'], c[2] + .42)), .016, 8, (0, 1, 0)); g.boule('laiton', (d * .62, B['y'], c[2] + 1.0), .035, 10); g.tourne('laiton', (d * .62, B['y'], ZP - .04), A((.001, 0), (.09, .01), (.11, .04)), 20)
        for a_ in (.9, 2 * PI - .9, 2.2, 2 * PI - 2.2):       # quatre tiges tiennent la boucle
            j = int(np.argmin(np.abs(P[:, 1] - (B['y'] - B['r'] * math.sin(a_))) + np.abs(P[:, 2] - (B['z'] - B['r'] * math.cos(a_))) + 9 * (np.abs(P[:, 0]) > .5))); q = P[j] - H[j] * .07; n_ = A(1. if a_ < PI else -1., 0, 0); g.tube('laiton', A(q, q + n_ * .30 - H[j] * .12, (q[0] + n_[0] * .36, q[1] - H[j][1] * .15, ZP)), .010, 6, (0, 1, 0))
        with g.en(c, 12): J.lustre_manege(g, s)
        s.lampe(c - (0, 0, 1.0), 34., (1., .60, .25), 'bougies', shadow_soft_size=.3); s.lampe(c + (0, 0, .62), 16., (1., .58, .22), 'bougies', shadow_soft_size=.4)
    # ------------------------------------------------ le sol : le jeu de l'oie en marqueterie
    def oie(s):
        g = s.g; C = [(8.35, -.45), (8.0, -1.9), (7.35, -3.5), (5.3, -3.95), (3.3, -3.85), (1.5, -3.15), (-.2, -3.05), (-1.9, -2.85), (-3.9, -2.95), (-5.5, -2.35), (-6.15, -.9), (-6.2, .7), (-5.55, 1.75), (-5.0, 2.45), (-4.6, 3.3), (-3.9, 4.25), (-2.3, 4.55), (-.6, 4.55), (1.2, 4.15), (3.0, 4.0), (4.9, 4.1), (6.3, 3.5), (7.3, 2.1), (6.7, .55)]; c0 = A(3.55, -1.10)
        t = np.linspace(0, 2.55 * 2 * PI, 120); r = np.linspace(2.15, .62, 120); C = np.array(C + [tuple(c0 + (r_ * math.cos(.35 - a), r_ * math.sin(.35 - a))) for a, r_ in zip(t, r)]); u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]
        q = np.arange(0, u[-1], .02); C = np.stack([np.interp(q, u, C[:, i]) for i in (0, 1)], 1); E = np.vstack([np.repeat(C[:1], 12, 0), C, np.repeat(C[-1:], 12, 0)]); C = np.stack([np.convolve(E[:, i], np.ones(25) / 25, 'valid') for i in (0, 1)], 1); u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; n = int(u[-1] / .50); w = .245; s.cases = []
        at = lambda x: np.stack([np.interp(x, u, C[:, i]) for i in (0, 1)], -1); nr = lambda x: (lambda d: np.stack([-d[..., 1], d[..., 0]], -1))(unit(at(x + .03) - at(x - .03)))
        for i in range(n):
            a = np.linspace(i * .5 + .006, (i + 1) * .5 - .006, 5); P, N_ = at(a), nr(a); k_ = (i * 7) % 16; cu, cv = (k_ % 4) / 4, .75 - (k_ // 4) / 4; e = np.linspace(0, .238, 5); g.ajoute('medaille', np.vstack([np.c_[P + N_ * w, np.full(5, .0045)], np.c_[P - N_ * w, np.full(5, .0045)]]), [(j, j + 5, j + 6, j + 1) for j in range(4)]); g.brut('medaille', np.r_[np.c_[np.full(5, cu + .006), cv + .006 + e, 0 * e], np.c_[np.full(5, cu + .244), cv + .006 + e, 0 * e]]); s.cases.append([round(float(x), 2) for x in at(a[2])])
        for d in (-1, 1): a = np.linspace(.03, n * .5 - .03, 900); P = at(a) + nr(a) * (w + .012) * d; g.balaye('rail', np.c_[P, np.full(900, .004)], A((-.009, 0), (.009, 0), (.009, .0015), (-.009, .0015)), ch=0)
        a = np.arange(16) * PI / 8; r = np.where(np.arange(16) % 2, .13, .30); g.tourne('pourpre', (*c0, 0), A((.33, .005), (.001, .005)), 40); g.tourne('laiton', (*c0, 0), A((.35, .0055), (.33, .0055)), 40); g.plan('laiton', Repere(A(*c0, .0062), A(1, 0, 0), A(0, 1, 0), UP), np.c_[r * np.cos(a), r * np.sin(a)])
    # ------------------------------------------------ étagères, jouets, guirlandes, désordre vivant
    def etagere(s, k, u0, u1, zs, prof, haut, jouets, graine):
        g = s.g; R = MURS[k]; az = AZ[k]; r = np.random.default_rng(graine + 7); n = max(1, round((u1 - u0) / 1.05)); w = (u1 - u0) / n; z1 = haut if callable(haut) else (lambda u: haut); q = 0
        for i in range(n + 1): u = u0 + i * w; zt = z1(u); g.dalle('bois', Repere(R(u - .022, 0, 0), -R.n, UP, R.ex), A((0, 0), (prof, 0), (prof, zt), (0, zt)), 0, .045, .008)
        for z in zs:
            for i in range(n):
                a, b = u0 + i * w, u0 + (i + 1) * w
                if z + .42 > min(z1(a), z1(b)): continue
                g.poutre('bois_clair', R(a, z, -prof / 2), R(b, z, -prof / 2), prof, .035, UP, .006); g.poutre('bois', R(a, z - .035, -prof), R(b, z - .035, -prof), .02, .05, UP, .004)
                if r.uniform() < .24:
                    x = a + .05
                    while x < b - .10: e, h = r.uniform(.03, .065), r.uniform(.22, .34); g.boite(LIV[int(r.integers(0, 4))], R(x + e / 2, z + .018 + h / 2, -prof * .45), (e, .24, h) if az in (0, 180) else (.24, e, h), .006); x += e + .003
                else: m, e = jouets[q % len(jouets)]; q += 1; s.me(m, R((a + b) / 2 + r.uniform(-.08, .08), z + .018, -prof * .52), az + r.uniform(-18, 18), e)
                if r.uniform() < .62: s.po('bougie', R(b - .12, z + .018, -prof * .78), 0, hauteur=.16, chandelier=False, graine=20 + int(r.integers(0, 4)))
    def peupler(s):
        g = s.g; Q = s.V['P'][(s.V['P'][:, 1] < -6.1) & (s.V['P'][:, 0] > -2)]; zr = lambda x: float(np.interp(x, Q[:, 0], Q[:, 2])) - .10
        T1 = [('f-robot', 1.1), ('zeppelin', .95), ('f-maison', .95), ('elephant', 1.05), ('p-phare', 1.1), ('f-cube', 1.05), ('p-chateau', 1.0), ('f-dragon', 1.05), ('escargot-metronome', .95), ('p-montgolfiere', .72), ('magicien', .95), ('f-toupie', 1.3), ('p-boite-hibou', 1.0), ('f-globe', 1.05), ('p-narval', .85)]; T2 = [('p-theatre', 1.15), ('f-singe', 1.15), ('manege-cloche', .95), ('p-lit', .85), ('f-pantin', .8), ('voilier', .62), ('bocaux-bonbons', .95), ('p-pelote', 1.1), ('p-serpent', 1.15), ('escargot-maison', 1.2), ('f-train', .85), ('f-coffre-jungle', .85), ('p-gobelets', 1.1), ('scaphandre-bocal', .8)]; ZS = (.48, 1.14, 1.80, 2.46, 3.12, 3.78)
        s.etagere('N', 4.15, 8.35, ZS, .42, 4.45, T1, 1); s.etagere('E', -4.35, -1.60, ZS, .38, 4.4, T2, 2); s.etagere('S', -8.3, -3.05, ZS, .36, lambda u: zr(-u), T2[5:] + T1[3:8], 3)
        # coin sud-est : théâtre, diable, cheval à bascule, ballon ; premier plan de l'entrée
        s.po('estrade_theatre', (7.70, -5.55, 0), 140, grand=.80); p, az = JEUX['diable']; s.avec(g, p=(p[0], p[1], 0), az=az); g.tourne('bois', (0, 0, 0), A((.20, 0), (.21, .03), (.08, .07), (.06, .30), (.12, .46), (.33, .485), (.34, .52), (.001, .52)), 32)
        s.sans(g); d = s.d('diable'); s.avec(d, p=p, az=az + 12); J.diable(d); s.sans(d); s.lampe((5.5, -4.1, 2.2), 15., (1., .60, .26), 'bougies', shadow_soft_size=.15)
        with g.en((3.85, -2.95, 0), 285, 1.05): J.cheval(g)
        with g.en((3.15, -2.0, .245), 20): J.ballon(g)
        s.po('gueridon', (5.35, 1.95, 0), 20); s.po('livres', (5.28, 1.88, .74), 25, n=4, grand=1.25); s.me('f-globe', (5.30, 1.90, .97), 20, 1.05); s.po('bougie', (5.58, 2.08, .74), 0, hauteur=.20, chandelier=True); s.po('livres', (5.0, 2.6, 0), 60, n=5, grand=1.3)
        for k, (x, y, z, a) in enumerate(((2.55, -3.55, 0, 20), (2.9, -3.75, 0, 60), (2.72, -3.62, .22, 40), (-.95, -1.1, 0, 12), (1.0, -1.15, 0, 70), (4.6, 4.9, 0, 10), (4.95, 4.95, 0, 50), (4.75, 4.9, .22, 30), (-6.2, -2.1, 0, 30))):
            with g.en((x, y, z), a): g.boite('bois_clair', (0, 0, .11), (.215, .215, .215), .016); [g.boite(K[(k + j) % 5], (.109 * p, .109 * q, .11), (.15 if q else .004, .004 if q else .15, .15), .001) for j, (p, q) in enumerate(((1, 0), (-1, 0), (0, 1), (0, -1)))]; g.boite(K[(k + 2) % 5], (0, 0, .2195), (.15, .15, .004), .001)
        for k in range(34): g.boule(K[k % 5] if k % 4 else 'miroir', (s.r.normal(.3, .7), s.r.normal(-1.75, .35), .016), .016, 12)          # des billes échappées
        for k, (x, y, c, a) in enumerate(((4.55, 5.55, 0, 30), (5.45, 5.6, 1, 10), (5.0, 5.35, 2, -15), (-1.38, 5.95, 3, 10), (.52, 5.85, 4, -20), (8.2, 1.2, 1, 250), (-4.5, 3.2, 2, 200))): J.peluche(g, (x, y, .12 if k != 6 else .11), ('pel_rose', 'pel_bleu', 'pel_miel', 'pel_violet', 'pel_creme')[c], 1.15, k + 2, a)        # les gagnées restent assises
        for k, u, z in (('N', -7.6, 2.3), ('N', -1.35, 3.0), ('E', -1.35, 2.5), ('E', 1.35, 2.5), ('E', 4.5, 2.5), ('S', 2.55, 2.4), ('S', 7.9, 2.6), ('O', 6.6, 2.6), ('O', -6.6, 2.6)): s.po('applique', MURS[k](u, z, -.20 if abs(u) in (1.35, 2.55, 2.98, 3.40) else -.06), AZ[k])
        def guirlande(a, b, creux, n, fan=False):
            a, b = A(*a), A(*b); pt = lambda t: a + (b - a) * np.asarray(t)[..., None] - UP * (creux * 4 * np.asarray(t) * (1 - np.asarray(t)))[..., None]; g.tube('noir', pt(np.linspace(0, 1, 40)), .005, 5); d = unit(b - a)
            for k in range(n):
                p = pt((k + .5) / n)
                if fan: g.ajoute(K[k % 5], A(p - d * .11, p + d * .11, p - (0, 0, .30)), None, [(0, 1, 2)])
                else: g.tourne('noir', p - (0, 0, .03), A((.010, 0), (.012, .03)), 6); g.boule('ampoule', p - (0, 0, .052), .024, 8)
        for a, b, c, n in (((-8.6, 6.75, 5.6), (-.9, 6.8, 5.6), .45, 22), ((1.2, 6.8, 5.2), (8.3, 6.6, 5.2), .4, 20), ((-8.5, -6.8, 5.2), (-2.5, -6.8, 5.2), .4, 16)): guirlande(a, b, c, n)
        guirlande((-6.8, -6.7, 6.9), (-1.2, -2.2, 7.1), .9, 20, True); guirlande((5.3, -6.6, 6.9), (6.2, 5.2, 6.95), .8, 30, True)
        for k, (P, n, c) in enumerate(((((-3.1, -6.8, 7.45), (-3.1, -4.9, 7.42), (-3.1, -3.6, 7.38)), 260, .9), (((-6.3, 6.8, 7.4), (-6.3, 5.2, 7.4), (-6.3, 3.9, 7.36)), 260, .8), (((2.55, -6.8, 7.4), (2.55, -5.4, 7.4), (2.55, -4.2, 7.36)), 220, .8), (((-2.0, 6.85, 6.75), (-.2, 6.8, 6.7), (1.0, 6.8, 6.72)), 300, .9), (((-8.8, 3.45, 6.6), (-8.78, 3.4, 5.0), (-8.8, 3.5, 3.4)), 200, .3), (((-8.8, -3.45, 6.6), (-8.78, -3.4, 5.2), (-8.8, -3.5, 4.0)), 180, .3), (((4.1, 6.5, 4.5), (6.2, 6.5, 4.52), (8.3, 6.5, 4.5)), 260, .6))): J.lierre(g, P, n, .085, k + 9, c)
        # le dragon cerf-volant
        n = 22; t = np.linspace(0, 1, n); D = np.c_[-1.9 - 3.4 * t, 2.1 - 1.7 * t + .45 * np.sin(t * 9), 6.25 + .35 * np.cos(t * 8) - .25 * t]; Tt = unit(np.gradient(D, axis=0)); T0 = Tt[0]; S_ = unit(np.cross(T0, UP)); h_ = D[0] - T0 * .18; r0 = D[4]
        for i in range(n): r = .21 * (1 - .8 * t[i] ** 1.3); g.tourne(('rouge', 'jaune')[i % 2], D[i], A((.001, 0), (r, .0), (r * 1.02, .02), (r * .9, .03)), 20, axe=Tt[i]); g.ajoute('email_bleu', A(D[i] + (0, 0, r), D[i] + (0, 0, r + .13) + Tt[i] * .07, D[i] + (0, 0, r) + Tt[i] * .12), None, [(0, 1, 2)])
        g.tube('toile_creme', D, .05, 8, ech=1 - .7 * t); g.boule('rouge', h_, .23, 16, .85); g.boule('jaune', h_ - T0 * .2 - (0, 0, .04), .10, 12, .7)
        for d in (-1, 1):
            g.boule('porcelaine', h_ + S_ * d * .11 - T0 * .13 + (0, 0, .11), .065, 12); g.boule('gros_oeil', h_ + S_ * d * .125 - T0 * .185 + (0, 0, .12), .032, 10); g.tube('jaune', A(h_ + S_ * d * .08 + (0, 0, .15), h_ + S_ * d * .16 + (0, 0, .36) + T0 * .1, h_ + S_ * d * .26 + (0, 0, .42) + T0 * .2), .022, 6); g.tube('jaune', A(h_ + S_ * d * .05 - T0 * .2 - (0, 0, .05), h_ + S_ * d * .2 - T0 * .35 - (0, 0, .2), h_ + S_ * d * .35 - T0 * .3 - (0, 0, .35)), .008, 5)
            g.toile('jaune', lambda a, b, d=d: r0 + S_ * d * (.15 + b * .95)[..., None] + Tt[4] * ((a - .3) * .75 * (1 - .75 * b) + .35 * b)[..., None] + UP * (.20 + .45 * b - .10 * np.abs(np.sin(a * 3 * PI)) * b)[..., None], 12, 8); [g.tube('bois', A(r0 + S_ * d * .15 + (0, 0, .2), r0 + S_ * d * 1.1 + Tt[4] * (q + .2) * .5 + (0, 0, .65 - .1 * q)), .010, 5) for q in (0, .5, 1)]
        g.tube('corde', A(D[6], (-3.5, 1.3, ZP)), .004, 4, (1, 0, 0)); g.tube('corde', A(D[16], (-4.6, .9, ZP)), .004, 4, (1, 0, 0)); s.me('p-montgolfiere', (3.6, -4.9, 4.9), 200, 1.9); g.tube('corde', A((3.55, -4.95, 6.1), (3.55, -4.95, ZP)), .006, 4, (1, 0, 0))
        # renforts sans flamme
        for p, e, q in (((5.2, 0, 5.6), 70., .7), ((-1.6, 2.2, 3.1), 20., .4), ((-5.9, 3.3, 2.15), 7., .15), ((6.6, 4.9, 3.0), 18., .3), ((6., -5.2, 3.6), 16., .3)): s.lampe(p, e, (1., .61, .29), 'bougies', shadow_soft_size=q)
        s.lampe((1.6, 2.0, 3.5), 42., (1., .68, .38), 'bougies', 'AREA', (0, 0, -1), shape='RECTANGLE', size=1.6, size_y=.5)

def vitrail_r():
    import matieres as MA
    n = MA.N('vitrail_r'); c = n.rampe(n.attr('teinte'), (0, (.55, .06, .42)), (.2, (.08, .22, .75)), (.38, (.95, .45, .08)), (.55, (.05, .55, .50)), (.75, (.80, .10, .30)), (1, (.25, .12, .70))); n.p(Base_Color=c, Emission_Color=c, Emission_Strength=3.2, Roughness=.2); return n.m
def relief_monde():
    import matieres as MA
    n = MA.N('relief_monde'); L = n.attr('loc', 1); z = n('SeparateXYZ', 2, Vector=L); b = n.bruit(L, 9., 5., .65); h = n.math('ADD', n.math('SUBTRACT', z, .78), n.math('MULTIPLY', n.math('SUBTRACT', b, .5), .16)); c = n.rampe(h, (.02, (.085, .15, .035)), (.12, (.060, .11, .030)), (.20, (.19, .16, .125)), (.44, (.25, .22, .19)), (.52, (.78, .82, .86))); n.p(Base_Color=c, Roughness=.95, Normal=n.relief(n.bruit(L, 60., 4.), .5, .006)); return n.m
CACHE = {'carpes': 'peche', 'pieces': 'echecs', 'cadre': 'billard', 'plateau': 'billard', 'boules': 'billard', 'pince': 'pince', 'flipper': 'flipper', 'diable': 'diable', 'ecrans-bornes': 'bornes', 'ecran-ordinateur': 'ordinateur'}      # groupe -> vue où il manque (le billard y laisse son ombre)
_merveille = HL.merveille; _TOUT, _NEUVES = {}, []
def merveille(ident, pose=None):
    """Les merveilles coûtent cinq secondes pièce à bâtir, et dix à rouvrir une par une : gardées ensemble dans SALLE_CACHE/tout.blend (effacer le fichier pour les refaire)."""
    import bpy
    d = os.environ.get('SALLE_CACHE'); f = f'{d}/tout.blend' if d else ''
    if not _TOUT and f and os.path.exists(f):
        with bpy.data.libraries.load(f) as (x, y): y.objects = list(x.objects)
        for o in y.objects:
            o.use_fake_user = True          # certaines fabriques purgent les orphelins
            if o.parent is None and o.name.startswith('merveille-'): _TOUT[o.name[10:].split('.')[0]] = o
    if ident in _TOUT: r = _TOUT[ident]; [bpy.context.scene.collection.objects.link(o) for o in (r, *r.children_recursive)]; return r
    r = _merveille(ident, pose); _NEUVES.append(r); return r
HL.merveille = merveille
def construire(reve=False, lod=0, argile=False, lumiere=True):
    import bpy, matieres as MA
    bpy.ops.wm.read_factory_settings(use_empty=True); h = Jeu(reve, lod)
    for k in ('piece', 'fenetres', 'maison', 'monde', 'cabane', 'machines', 'train', 'oie', 'peupler'): getattr(h, k)()
    M = None
    if not lod:
        M = J.matieres(argile); M['vitrail_r'] = M['vitrail'] if argile else vitrail_r(); M['relief_monde'] = M['bois'] if argile else relief_monde(); M.setdefault('pages', MA.simple('pages', (.55, .46, .32), .8))
        for q in (h.f, h.g, h.gm, *h.dyn.values()):
            for k in q.m:
                if k not in M: print('matière absente', k); M[k] = MA.simple(k, (.3, .2, .1))
    h.M = M; h.obs = h.f.objets(M, True, 'murs') + h.g.objets(M, False, 'jeu'); G = dict(J.GROUPES, vitrail_r='sable', cire='bougies', fond_dore='bougies')
    M0 = h.gm.objets(M, False, 'maison'); h.obs += M0
    if not lod:
        from mathutils import Matrix, Vector
        k = .077; q = Matrix.Translation(Vector(h.petite_maison)) @ Matrix.Scale(k, 4) @ Matrix.Translation(-Vector(JEUX['maison'][0]))
        for m in (q, q @ q):
            for o in M0: c = o.copy(); c.matrix_world = m; bpy.context.scene.collection.objects.link(c); h.obs.append(c)
    for k, d in h.dyn.items():
        for o in d.objets(M, False, 'dyn-' + k):
            o['groupe'] = k; h.obs.append(o)
            if k in CACHE: o['sauf'] = CACHE[k]
    for o in h.obs:
        o.lightgroup = G.get(o['mat'], '')
        if o['mat'] in ('verre_f', 'verre_vitrine', 'verre_serre'): o.visible_shadow = o.visible_diffuse = False
    SA.poser(h)
    if _NEUVES and os.environ.get('SALLE_CACHE'): os.makedirs(os.environ['SALLE_CACHE'], exist_ok=True); bpy.data.libraries.write(os.environ['SALLE_CACHE'] + '/tout.blend', {o for r in (*_TOUT.values(), *_NEUVES) for o in (r, *r.children_recursive)}, compress=False)
    for o in list(bpy.data.objects):
        o.use_fake_user = False
        if not o.users_collection: bpy.data.objects.remove(o)
    if lumiere and not lod: lumieres(h)
    return h
REG = dict(nuit=42., bougie=60., monde=1.25, k=dict(bougies=9.5, sable=10., lampe=3.))
def lumieres(h, reg=None):
    import bpy
    r = dict(REG, **(reg or {})); s = bpy.context.scene; vl = s.view_layers[0]
    for g in ('nuit', 'bougies', 'sable', 'lampe'): vl.lightgroups.add(name=g)
    for o in list(s.objects):
        if o.type != 'LIGHT': continue
        racine = o
        while racine.parent: racine = racine.parent
        if o.matrix_world.to_scale()[0] < .6 or racine.get('bibelot') in ('cheminee_chouette', 'estrade_theatre'): bpy.data.objects.remove(o); continue
        o.visible_camera = False; o.data.energy = r['bougie']; o.data.shadow_soft_size = .035; o.data.color = (1., .47, .13); o.lightgroup = 'bougies'
    for i, (t, p, e, c, g, v, k) in enumerate(h.lampes): o = HL.lampe(f'{g}-{i}', t, tuple(p), e * r['k'][g], c, g, v, **k); o.visible_glossy = e < 12 and g != 'lampe'
    for q in h.feux: R = q['R']; HL.lampe('nuit', 'AREA', R(q['u'], FEN['z'] + 2.5, FEN['prof'] - .10), r['nuit'], (.13, .46, .95), 'nuit', -R.n + A(0, 0, -.25), shape='RECTANGLE', size=FEN['w'] * .8, size_y=4.2)
    f = img('mer-salon.png')
    if f: SA.REG['dehors'] = r['monde']; ciel(s, f)
def ciel(s, chemin):
    """La mer vide et l'aurore, tendues sur l'horizon : le milieu de la peinture passe du sud au sud-ouest (225°)."""
    SA.m_monde(s, chemin); t = s.world.node_tree; a = next(n for n in t.nodes if n.type == 'MATH' and n.operation == 'ARCTAN2'); dst = next(l for l in t.links if l.from_node == a).to_socket; m = t.nodes.new('ShaderNodeMath'); m.operation = 'ADD'; m.inputs[1].default_value = PI / 4; t.links.new(a.outputs[0], m.inputs[0]); t.links.new(m.outputs[0], dst)
def camera(vue, pano=True, fov=None, pos=None, az=None, el=None): HL.VUES[vue] = VUES[vue]; return HL.camera(vue, pano, fov or 2 * VUES[vue]['champ'], pos, az, el)

# ==================================================================== hors de Blender
def photos(D):
    """Les pièces finies, recadrées en perspective pour les murs du fond de la maison de poupée."""
    from PIL import Image
    S = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scenes'); H = os.environ.get('SCENE_HALL', S + '/hall')
    for k, (f, az, el, champ, asp) in dict(salon=(S + '/salon/seuil', 0, 2, 34, 1.16), biblio=(S + '/bibliotheque/entree', 0, 4, 46, 1.16), cathedrale=(S + '/cathedrale/nef', 0, 6, 33, 1.16), hall=(H + '/galerie', -14, 0, 24, .57), jeu=(os.environ.get('SCENE_JEU', S + '/salle-de-jeu') + '/seuil', 0, 3, 42, 1.16)).items():
        if not os.path.exists(f + '.webp'): print('absente', f); continue
        im = np.asarray(Image.open(f + '.webp').convert('RGB')); h_, l_ = im.shape[:2]; n = 720; m = round(n / asp); tx = math.tan(math.radians(champ)); X, Y = np.meshgrid(((np.arange(n) + .5) / n * 2 - 1) * tx, (1 - (np.arange(m) + .5) / m * 2) * tx / asp); a, e = math.radians(az), math.radians(el); y1, z1 = math.cos(e) - Y * math.sin(e), math.sin(e) + Y * math.cos(e); d = np.stack([X * math.cos(a) + y1 * math.sin(a), y1 * math.cos(a) - X * math.sin(a), z1], -1); d /= np.linalg.norm(d, axis=-1, keepdims=True)
        j = ((np.degrees(np.arctan2(d[..., 0], d[..., 1])) + 75) / 150 * l_).astype(int).clip(0, l_ - 1); i = ((42 - np.degrees(np.arcsin(d[..., 2]))) / 84 * h_).astype(int).clip(0, h_ - 1); Image.fromarray(im[i, j]).save(f'{D}/ph-{k}.png'); print(k)
def ecrire_voie(f):
    V = J.voie(); R = lambda X: [[round(float(a), 4) for a in p] for p in X]; q = dict(repere='pièce : x est, y nord, z haut, mètres, sol au centre ; appareil = (x, z, -y)', longueur=round(float(V['L']), 3), pas=round(float(V['pas']), 5), points=len(V['P']), ferme=True, ecartement=.14, gabarit=.25, note='courbe fermée, abscisse s = i × pas ; P : axe entre les rails, à leur sommet ; H : haut du wagon (unitaire, perpendiculaire à la voie) ; v : vitesse conseillée (m/s)', sequences=J.sequences(V), P=R(V['P']), H=R(V['H']), v=[round(float(x), 2) for x in V['v']]); json.dump(q, open(f, 'w'), ensure_ascii=False, separators=(',', ':')); print(q['longueur'], 'm', q['sequences'], 'rayon mini', round(1 / V['k'].max(), 2), 'à', V['P'][V['k'].argmax()].round(2), 'z', V['P'][:, 2].min().round(2), V['P'][:, 2].max().round(2), 'durée', round(float(np.sum(V['pas'] / V['v']))), 's, vitesse max', V['v'].max().round(1))
ZONES = dict(billard=[('boite', 'billard', (0, 0, -.22), (3.6, 1.8, 1.24))], echecs=[('boite', 'echecs', (0, 0, .09), (.74, .74, .18))], peche=[('disque', 'peche', (0, 0, .028), 2.19)], ordinateur=[('boite', 'ordinateur', (0, 0, 0), (.36, .03, .27))], bornes=[('boite', k, (0, -.072, 1.305), (.56, .02, .46)) for k in ('fracas', 'badaboum', 'patatras')], pince=[('boite', 'pince', (0, 0, .0), (1.08, .94, 1.16))], flipper=[('aire', 'flipper', (0, 0, .03), (.62, 1.2, .06))], petite=[('silhouette', None, (0, 0, .09), (.11, .02, .18))])
def controle(D, s, dit):
    """lieux.json, et dégagement de la voie : rien à moins de 25 cm du train (au-dessus du rail)."""
    import bpy
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    os.makedirs(D, exist_ok=True); V = J.voie(); P, T, H = V['P'], V['T'], V['H']; S = unit(np.cross(T, H)); gene = {}; C = P + H * .13; cases = np.unique([(np.floor(C / .5).astype(int) + 60 + (a, b, c)) @ (1, 200, 40000) for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1)])
    for o in s.objects:
        if o.type != 'MESH' or o.get('groupe') in ('voie', 'train') or any(m and m.name in ('rail', 'traverse') for m in o.data.materials) or o.hide_render or not len(o.data.polygons): continue
        W = np.array(o.matrix_world); c = np.array([W[:3, :3] @ np.array(q) + W[:3, 3] for q in o.bound_box]); a, b = c.min(0) - .3, c.max(0) + .3; I = np.where(np.all((C > a) & (C < b), 1))[0][::2]
        if not len(I): continue
        n = len(o.data.vertices); co = np.empty(n * 3, 'f4'); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]; pres = np.isin((np.floor(co / .5).astype(int) + 60) @ (1, 200, 40000), cases); o.data.calc_loop_triangles(); F = np.empty(len(o.data.loop_triangles) * 3, 'i4'); o.data.loop_triangles.foreach_get('vertices', F); F = F.reshape(-1, 3); F = F[pres[F].any(1) | (np.ptp(co[F], axis=1).max(1) > .4)]
        if not len(F): continue
        u_, F_ = np.unique(F, return_inverse=True); t = BVHTree.FromPolygons(co[u_].tolist(), F_.reshape(-1, 3).tolist())
        for i in I:
            for p, nn, f, d in t.find_nearest_range(Vector(C[i]), .27):
                q = np.array(p) - P[i]; h, l, k = q @ H[i], abs(q @ S[i]), abs(q @ T[i])
                if -.02 < h < .25 and l < .20 and k < .1:
                    r = o
                    while r.parent: r = r.parent
                    gene.setdefault((r.get('bibelot', r.name), o.name), []).append((round(float(i * V['pas']), 1), round(float(l), 2), round(float(h), 2)))
    for k, v in sorted(gene.items()): dit('GÊNE', k, 'de', v[0], 'à', v[-1], len(v), 'le plus près', min(v, key=lambda x: x[1]), 'vers', P[int(min(v, key=lambda x: x[1])[0] / V['pas'])].round(2).tolist())
    dit('voie dégagée' if not gene else f'{len(gene)} objets à moins de 20 cm du train'); app = lambda p: [round(float(p[0]), 3), round(float(p[2]), 3), round(-float(p[1]), 3)]; L = lambda i, c, r, e, **q: dict(id=i, centre=app(c), rayon=r, etiquette=e, **q); c = lambda k, q: au(*JEUX[k], q)
    t = [L('maison', (-6.95, 0, 2.8), 2.6, 'Notre manoir, en plus petit', de=['seuil', 'souris', 'manege']), L('petite-salle', (-6.7, -1.74, 2.5), .5, 'Quelqu’un regarde', de=['poupee', 'petite']), L('billard', (1.6, 2., .9), 1.1, 'Le billard'), L('echecs', (-5.75, 2.75, .85), .5, 'Le Réveil contre le Sommeil'), L('peche', ETANG, 1.6, 'Ça mord sous la laine'), L('ordinateur', ORDI, .35, 'Il ronronne'), L('fracas', c('fracas', (0, -.07, 1.35)), .4, 'Fracas'), L('badaboum', c('badaboum', (0, -.07, 1.35)), .4, 'Badaboum'), L('patatras', c('patatras', (0, -.07, 1.35)), .4, 'Patatras'), L('pince', (-.45, 6.05, 1.35), .65, 'La pince trop tendre'), L('flipper', (3.05, 5.5, 1.2), .6, 'Insomnie'), L('petit-monde', (-5.4, -5.1, 1.0), 1.1, 'La Compagnie du Grenier'), L('cabine', (-8.05, -6., 1.3), .8, 'De « moi » à « miette »'), L('diable', (6.35, -4.75, .8), .4, 'Il n’ose pas'), L('baleine', (-4.6, 4.45, 3.1), 1.0, 'Elle a avalé le train'), L('manege', (0, -.2, 4.85), .9, 'Le manège dort la tête en bas'), L('cheval', (3.85, -2.95, .8), .6, 'Il est encore chaud'), L('porte-hall', (9., 0, 1.3), .9, 'Le hall', de=['diable', 'souris']), L('souris', (9., 5., 5.9), .4, 'Le trou de la souris')]
    json.dump(dict(origine=[-18, 12.6, 2], vues=[dict(id=i, nom=v['nom'], pos=app(v['pos']), az=v['az'], el=v['el'], champ=v['champ'], **(dict(arrivee=list(v['arrivee'])) if 'arrivee' in v else {})) for i, v in VUES.items()], flammes=[dict(p=app(f['p']), t=round(f['t'], 3), g='bougies') for f in json.loads(s['flammes'])], touches=t, cercles=[], sorties=[]), open(f'{D}/lieux.json', 'w'), ensure_ascii=False, separators=(',', ':')); dit('lieux.json')
def masques(D, s, l, dit):
    """<vue>-jeu.png : blanc où l'espace du jeu se voit, noir où le décor passe devant (même panorama que la vue)."""
    import bpy, matieres as MA
    os.makedirs(D, exist_ok=True); k = MA.N('noir'); k.t.links.new(k('Emission', Color=(0, 0, 0), Strength=0.), k.sortie.inputs[0]); b = MA.lueur('blanc', (1, 1, 1), 1.); s.world = None; seul = k.m; A_ = {}
    for o in s.objects:
        if o.type == 'LIGHT': o.hide_render = True
        elif o.type in ('MESH', 'CURVES') and o.data.materials:
            if any(m and ('verre' in m.name or 'vitre' in m.name) for m in o.data.materials): o.hide_render = True; continue
            for i, m in enumerate(o.data.materials):
                if m and m.name.startswith('carpe'): continue
                o.data.materials[i] = seul
    Z = {}
    for v, L in ZONES.items():
        g = Atelier(0)
        for t, j, c, d in L:
            p, az = JEUX[j] if j else (json.loads(s['place']), 270); g.pile = [np.eye(4)]; g.pile.append(np.eye(4)); g.pile.pop()
            with g.en(p, az, x=7. if t == 'aire' else 0.):
                if t == 'disque': a = np.arange(96) * PI / 48; g.ajoute('b', np.vstack([np.c_[d * np.cos(a), d * np.sin(a), 0 * a + c[2]], [(0, 0, c[2])]]), None, [(i, (i + 1) % 96, 96) for i in range(96)])
                else: g.boite('b', c, d, 0)
        Z[v] = g.objets(dict(b=b), False, 'zone-' + v)
    s.cycles.max_bounces = 0; s.cycles.samples = 16; s.cycles.use_adaptive_sampling = False; s.view_settings.view_transform = 'Raw'; w = s.view_layers[0]; w.use_pass_mist = False; w.cycles.denoising_store_passes = False; i = s.render.image_settings; i.media_type = 'IMAGE'; i.file_format = 'PNG'; i.color_mode = 'BW'; i.color_depth = '8'; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = l, round(l * 2294 / 4096), 100
    for v in ZONES:
        for q, O in Z.items():
            for o in O: o.hide_render = q != v
        for o in s.objects:
            if 'sauf' in o: o.hide_render = v in o['sauf'].split(','); o.visible_camera = True
        camera(v, True); s.render.filepath = f'{D}/{v}-jeu.png'; bpy.ops.render.render(write_still=True); dit('masque', v)
def loin(D, motif):
    """Hors de Blender : <vue>-loin.webp depuis la passe de brume des panoramas (distance / 40 m), même écriture que loin.mjs ; et <vue>-devant.webp, noire (pas de sablier ici)."""
    import finir as F; from PIL import Image
    for v in VUES:
        if not glob.glob(motif.replace('%s', v)): continue
        d, im = F.lire(motif.replace('%s', v)); c = d['Mist']; m = np.asarray(next(iter(c.values())), float); dist = np.clip(m * 40., .02, 4000.); dist[m > .97] = 400.; q = np.minimum(4095., 4095 * np.sqrt(1 / (2 * dist))).round().astype(int); p = np.pad(q, 1, mode='edge'); q = np.max([p[1 + a:p.shape[0] - 1 + a, 1 + b:p.shape[1] - 1 + b] for a in (-1, 0, 1) for b in (-1, 0, 1)], 0)
        I = Image.fromarray(np.stack([q >> 4, (q & 15) * 16, 0 * q], -1).astype('u1')); I = I if I.size == (2048, 1147) else I.resize((2048, 1147), 0); I.save(f'{D}/{v}-loin.webp', lossless=True); Image.new('RGB', (1024, 574)).save(f'{D}/{v}-devant.webp', quality=50); print(v, 'de', dist.min().round(2), 'à', np.percentile(dist, 99).round(1), 'm')
# ==================================================================== lancement
def principal():
    opt = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
    if 'photos' in opt: return photos(opt['photos'])
    if 'voie' in opt: return ecrire_voie(opt['voie'])
    if 'loin' in opt: return loin(opt['loin'], opt['exr'])
    if 'cercles' in opt: SA.VUES, SA.PIEDS, SA.LIENS, SA.SORTIES, SA.OBJETS = VUES, PIEDS, LIENS, SORTIES, OBJETS; [print(v, *c, sep='\n   ') for v, c in SA.cercles_au_sol(opt['cercles']).items()]; return
    import bpy, tempfile, bibliotheque_outils as BO
    T = os.environ.get('SALLE_TRAVAIL', os.path.join(tempfile.gettempdir(), 'salle-de-jeu')); os.makedirs(T + '/exr', exist_ok=True); t0 = time.time(); dit = lambda *a: print(f'[{time.time() - t0:6.1f}s]', *a, flush=True); reve = 'reve' in opt
    def scene():
        b = f"{T}/salle{'-argile' if 'argile' in opt else ''}.blend"
        if 'rebatir' in opt or not os.path.exists(b):
            h = construire(reve, 0, 'argile' in opt); s = bpy.context.scene; tr = {}
            for o in s.objects:
                if o.type == 'MESH':
                    r = o
                    while r.parent: r = r.parent
                    k = r.get('bibelot', 'pièce'); tr[k] = tr.get(k, 0) + len(o.data.polygons)
            dit('bâti', sum(tr.values()), 'faces', sorted(tr.items(), key=lambda x: -x[1])[:10], len(h.flammes), 'flammes', sum(1 for o in s.objects if o.type == 'LIGHT'), 'lampes'); s['flammes'] = json.dumps([dict(p=[round(float(x), 4) for x in f['p']], t=round(f['t'], 4), g=f['g']) for f in h.flammes if not f.get('feu')]); s['place'] = json.dumps([float(x) for x in h.place_petit]); s['cases'] = json.dumps(h.cases); bpy.ops.wm.save_as_mainfile(filepath=b, compress=False); dit('enregistré')
            opt.pop('rebatir', None)
        else: bpy.ops.wm.open_mainfile(filepath=b); dit('rouvert')
        return bpy.context.scene
    def choisir(s, v):
        for o in s.objects:
            if 'sauf' not in o: continue
            absent = v in o['sauf'].split(',')
            if o['sauf'] in ('billard', 'flipper', 'diable'): o.visible_camera = o.visible_glossy = not absent         # le jeu dessine tout le meuble ; son ombre reste
            else: o.hide_render = absent
    if 'apercu' in opt:
        s = scene(); l = int(opt.get('l', 640)); BO.cycles(s, l, int(l * .5), int(opt.get('e', 24)), float(opt.get('t', 45)), .04); BO.flammes_apercu(s)
        for v in (VUES if opt['apercu'] == 'toutes' else opt['apercu'].split(',')): choisir(s, v); camera(v, 'pano' in opt); BO.passes(s, opt.get('sortie', f'{T}/ap-%s.exr').replace('%s', v)); bpy.ops.render.render(write_still=True); dit('écrit', v)
    if 'vue' in opt:
        s = scene(); l, n, e = int(opt.get('l', 2048)), int(opt.get('n', 2)), int(opt.get('e', 8)); BO.cycles(s, l, round(l * 2294 / 4096), e, 0, .01); s.cycles.use_adaptive_sampling = False
        for v in (VUES if opt['vue'] == 'toutes' else opt['vue'].split(',')):
            choisir(s, v); camera(v, True)
            for g in range(n):
                f = f'{T}/exr/salle-{v}-{l}-{g:02d}.exr'
                if os.path.exists(f): continue
                s.cycles.seed = g * 7919 + 1; q = f'{T}/exr/encours-{os.getpid()}.exr'; BO.passes(s, q); bpy.ops.render.render(write_still=True); os.replace(q, f); dit('écrit', f)
    if 'env-table' in opt:       # ciel du petit monde : 360° au centre de la table, 4 cm au-dessus du plateau, table, paysage et train retirés
        s = scene(); l = int(opt.get('l', 4096)); BO.cycles(s, l, l // 2, int(opt.get('e', 12)), 0, .01); s.cycles.use_adaptive_sampling = False; (cx, cy, z), _ = JEUX['petit_monde']; HL.VUES['table'] = dict(pos=(cx, cy, z + .04), az=0, el=0); c = HL.camera('table', True); c.data.longitude_min, c.data.longitude_max, c.data.latitude_min, c.data.latitude_max = -PI, PI, -PI / 2, PI / 2
        for o in s.objects:
            if o.get('groupe') == 'monde': o.hide_render = True
        BO.passes(s, opt['env-table']); bpy.ops.render.render(write_still=True); dit('env-table')
        for o in s.objects:
            if o.get('groupe') == 'monde': o.hide_render = False
    if 'env' in opt:         # tour complet 1024 × 512, nord au centre, entre le billard et l'étang
        s = scene(); BO.cycles(s, 1024, 512, 24, 0, .02); HL.VUES['env'] = dict(pos=(-.6, .9, 1.7), az=0, el=0); c = HL.camera('env', True); c.data.longitude_min, c.data.longitude_max, c.data.latitude_min, c.data.latitude_max = -PI, PI, -PI / 2, PI / 2; BO.passes(s, opt['env']); bpy.ops.render.render(write_still=True); dit('env')
    if 'controle' in opt: controle(opt['controle'], scene() if 'env' not in opt else bpy.context.scene, dit)
    if 'masques' in opt: s = bpy.context.scene if 'controle' in opt else scene(); BO.cycles(s, 2048, 1147, 16); masques(opt['masques'], s, int(opt.get('l', 2048)), dit)
if __name__ == '__main__': principal()
