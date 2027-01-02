"""La cathédrale : salle de spectacle, d'exposition et de célébrations. `construire(reve=False, lod=0, argile=False)` bâtit la scène Blender.
Lancé seul (par bl.sh) :
  cathedrale.py --apercu=<vue,vue> [--argile] [--rebatir] [--reve] [--l=640 --e=24 --t=45] [--sortie=…/%s.exr]   aperçus
  cathedrale.py --vue=<vue,vue> [--l= --n= --e=]   passes du panorama (reprenable)      --geometrie=<dossier>   decor.glb, lieux.json
Repère : X est, Y nord, Z haut, mètres, sol à 0 ; origine au milieu de la largeur, Y comme dans le hall (origine = (-39,5 ; 0) du hall).
Nef : |x| < 8,2, y de -14 (porche) à 26 (rosace). Groupes de lampes : nuit, bougies, sable (= LA ROSACE, canal vivant), lampe (projecteur, onde, sillage)."""
import sys, os, math, json, time, glob
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hall as HL
from hall import Hall, ogive, plein, rond, carre, large
from forge import Forge, Repere, A, unit, gauchir, rect, coupe, dedans
import cathedrale_outils as CO
from cathedrale_outils import RC, RR, NP
PI = np.pi; UP = A(0, 0, 1); LX, YS, YN = 8.2, -14., 26.; SCENE = 1.05       # demi-largeur, bouts, plancher de la scène
XP = 5.3; ROWS = (-11.35, -5.65, .05, 5.75, 11.45)                            # troncs de pierre
COIN = 20.                                                                    # au nord de là, les murs se resserrent vers la rosace
VUES = dict(
    seuil=dict(pos=(3.75, 1.35, 1.70), az=347, el=14, champ=47, nom='Pousser la porte du salon'),
    nef=dict(pos=(.20, -9.6, 1.78), az=359, el=13, champ=42, nom='Au dernier rang'),
    ras=dict(pos=(-.50, 7.86, .135), az=8, el=11, champ=47, nom='Au rang des souris'),
    scene=dict(pos=(1.75, 19.7, 3.1), az=185, el=-1, champ=49, nom='À la place du chef'),
    orgue=dict(pos=(1.35, 19.1, 3.3), az=108, el=20, champ=48, nom='Devant l’oiseau-lyre'),
    hauteurs=dict(pos=(3.0, -8.4, 13.1), az=338, el=-21, champ=48, nom='Dans les palmes de pierre'),
    rosace=dict(pos=(-2.9, 21.7, 8.7), az=24, el=10, champ=47, nom='La galerie du verrier'),
    verre=dict(pos=(0., 17.9, 10.6), az=0, el=0, champ=44, nom='Face à la rosace'),
    onde=dict(pos=(-3.35, 8.45, 2.24), az=90, el=3, champ=45, nom='Dans l’onde'),
    prisme=dict(pos=(-7.75, 6.05, 2.62), az=42, el=6, champ=46, nom='Le rayon et le prisme'),
    sillage=dict(pos=(3.45, -1.55, 7.0), az=333, el=12, champ=47, arrivee=(-3, 7), nom='Le vaisseau-violon'),
    pupitre=dict(pos=(.9, 16.15, 1.95), az=318, el=5, champ=47, nom='Parmi les instruments'),
    loge=dict(pos=(-8.0, 12.55, 4.74), az=57, el=5, champ=47, nom='La loge d’avant-scène'))
# matières de la maquette sans Blender (couleurs d'étude)
COULEURS = dict(pierre=(.55, .53, .48), taille=(.72, .69, .60), mortier=(.35, .34, .32), dalle_sol=(.62, .58, .50), voute=(.22, .28, .46), nervure=(.75, .72, .62), bois=(.36, .18, .09), bois_clair=(.50, .28, .14), planche=(.40, .22, .11), or_=(.95, .68, .22),
                rosace=(.75, .25, .75), lancette=(.3, .55, .75), verre_f=(.15, .28, .55), velours=(.60, .05, .07), velours_loge=(.5, .05, .06), rideau=(.62, .04, .06), cire=(.95, .85, .6), bronze=(.55, .38, .16), etain=(.78, .76, .70), laiton=(.9, .62, .22), onde=(.4, .9, .9), fil_or=(1., .8, .3), joint=(.15, .13, .12), corde=(.5, .4, .25), vernis=(.62, .22, .06), vernis_clair=(.85, .45, .14), voile=(.85, .8, .65), cuivre=(.85, .42, .20), cor=(.95, .7, .25), bois_dore=(.85, .6, .22), statue=(.75, .72, .63), corde_or=(1., .8, .3), papier=(.9, .85, .7), papier_or=(1., .8, .35), galet=(.5, .5, .48), cristal=(.7, .85, .9), plancher=(.48, .29, .15), drap=(.8, .76, .68), etain_sombre=(.55, .5, .42), tapis_souris=(.5, .1, .1), prisme=(.8, .95, 1.), ivoire=(.9, .85, .7), toile=(.85, .80, .68), pourpre=(.35, .06, .10), noir=(.05, .05, .05), fond_dore=(1., .7, .3))
BOITES = dict(fauteuil_nef=(.66, .6, 1.12), lustre_pampilles=(1.6, 1.6, 2.1), applique=(.2, .25, .4), bete=(.5, .5, .9), lyre=(1.3, 1.6, 2.6), console=(1.9, 1.3, 1.5), tapis=(1.95, .62, .01), pantoufles=(.3, .3, .1))
q4 = lambda a, b, c, d: A((a, b), (c, b), (c, d), (a, d))
lis = lambda a, b, x: (lambda u: u * u * (3 - 2 * u))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
n_ne, n_no = unit(A(6, 2, 0)), unit(A(-6, 2, 0))
MURS = dict(N=Repere(A(0, YN, 0), A(1, 0, 0), UP, A(0, 1, 0)), S=Repere(A(0, YS, 0), A(-1, 0, 0), UP, A(0, -1, 0)), E=Repere(A(LX, 0, 0), A(0, -1, 0), UP, A(1, 0, 0)), O=Repere(A(-LX, 0, 0), A(0, 1, 0), UP, A(-1, 0, 0)),
            NE=Repere(A(7.2, 23, 0), unit(A(2, -6, 0)), UP, n_ne), NO=Repere(A(-7.2, 23, 0), unit(A(2, 6, 0)), UP, n_no))
AZ = dict(N=0, E=90, S=180, O=270, NE=math.degrees(math.atan2(n_ne[0], n_ne[1])), NO=math.degrees(math.atan2(n_no[0], n_no[1])))
TRONCS = [(d * XP, y) for y in ROWS for d in (-1, 1)]
NAISS = TRONCS + [(d * LX, y) for y in (YS, *ROWS, COIN) for d in (-1, 1)] + [(d * XP, YS) for d in (-1, 1)] + [(d * 6.2, YN) for d in (-1, 1)]      # d'où partent les palmes
NA = np.array(NAISS)
def voute(x, y):
    """Hauteur de la voûte : autour de chaque naissance, la même palme ; on garde la plus proche."""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float)); d = np.min(np.hypot(x[..., None] - NA[:, 0], y[..., None] - NA[:, 1]), -1); u = np.clip((d - .5) / 7.4, 0, 1)
    return 7.6 + 1.1 * lis(17, 25, y) + 9.9 * np.sqrt(1 - (1 - u) ** 2) * (1 - .36 * lis(XP + .1, LX, np.abs(x)) * (1 - lis(12, 18, y))) 

class Nef(Hall):
    def __init__(s, reve=False, lod=0): super().__init__('reve' if reve else 'reel', lod); s.reve = reve; s.vifs = {}
    def vif(s, nom):
        """Forge à part : ce que l'expérience `nom` anime elle-même. L'image se rend avec ou sans (--sans=<nom>)."""
        return s.vifs.setdefault(nom, Forge(s.lod, 7 + len(nom)))
    # ------------------------------------------------ murs et baies
    def mur_(s, k, u0, u1, H):
        """Mur de pierres de taille, percé des contours de s.trous[k] ; derrière, le mortier."""
        f = s.f; R = MURS[k]; T = s.trous.get(k, []); f.plan('mortier', R, [(u0 - .05, -.05), (u1 + .05, -.05), (u1 + .05, H), (u0 - .05, H)], [large(c, .03) for c in T], -.03 if s.lod else .20)
        if s.lod: return
        z = 0.
        while z < H:
            h = s.f.al(.30, .52) if z < 6 else s.f.al(.42, .70); u = u0 - s.f.al(0, .3)
            while u < u1: l = s.f.al(.45, 1.05) * (1.25 if z > 6 else 1); s._taille(R, max(u, u0), min(u + l, u1), z, min(z + h, H), T, 0); u += l
            z += h
    def ouvre(s, k, c, u, z): c = np.asarray(c) + (u, z); s.trous.setdefault(k, []).append(c); return c
    def baie(s, k, u, z, w, h, verre, jours=2, P=.50, groupe='nuit', pw=.9):
        """Grande baie à lancettes et rose de tête, ébrasée, profonde."""
        R = MURS[k]; f = s.f; o = ogive(w + .5, h + .30, 12, pw) + (0, -.05); s.ouvre(k, o, u, z); o = o + (u, z); c = ogive(w, h, 12, pw) + (u, z); m = len(c)
        V = np.vstack([R(o[:, 0], o[:, 1], -.02), R(c[:, 0], c[:, 1], P - .1)]); j = np.arange(m - 1); f.ajoute('taille', V, np.c_[j, j + 1, m + j + 1, m + j], None, np.r_[np.c_[o, np.zeros(m)], np.c_[c, np.full(m, .5)]]); f.bande('taille', R, c, P - .1, P + .25, ferme=True); s.voussoirs(R, o, .24, .42, -.08, .08)
        f.dalle('taille', R, q4(u - w / 2 - .5, z - .24, u + w / 2 + .5, z + .0), -.16, .02, .02); f.dalle('taille', R, q4(u - w / 2 - .30, z - .10, u + w / 2 + .30, z + .02), .0, P + .2, .01)
        f.plan(verre, R, c, (), P + .16) if verre != 'lancette' else s.verriere(R, c, u, z, w, h, P + .16, jours)
        sec = lambda l: rect(l, .16, .035) if not s.lod else (rect(l, .16, .03)[0][::2], np.zeros(4)); br = lambda Q, l: f.balaye('taille', R(np.asarray(Q)[:, 0], np.asarray(Q)[:, 1], P), *sec(l), haut=R.n, ch=0); br(c, .13)
        hs = math.sqrt(max(.1, (w * pw) ** 2 - (w * pw - w / 2) ** 2)); y = h - hs; p = w / jours
        for i in range(1, jours): br([(u - w / 2 + p * i, z), (u - w / 2 + p * i, z + y + p * .3)], .125)
        for i in range(jours): br(ogive(p * .98, y + p * .78, 8, .9) + (u - w / 2 + p * (i + .5), z), .085)
        r = w * .17; q = rond(r, 24) + (u, z + y + p * .78 - r * .15); br(np.vstack([q, q[:1]]), .09); s.feux.append(dict(type=groupe, R=R, u=u, z=z + h * .5, w=w, h=h, P=P))
        for i in range(8 if jours < 4 else 0): a = i * PI / 4; cx, cz = u, z + y + p * .78 + r * .85; br([(cx + r * .28 * math.cos(a), cz + r * .28 * math.sin(a)), (cx + r * math.cos(a), cz + r * math.sin(a))], .045)
        for zz in np.arange(z + 1.9, z + y, 1.9): br([(u - w / 2, zz), (u + w / 2, zz)], .045)
    def verriere(s, R, c, u, z, w, h, v, jours):
        """Le verre peint d'une lancette : une bande d'image par jour."""
        s.verres.append((R, c, u, z, w, h, v, jours)); s.f.plan('lancette', R, c, (), v) if s.etude or s.lod else None
    def respond(s, k, u, z1, l=.34):
        """Demi-colonnette contre le mur : elle porte sa palme."""
        f = s.f; R = MURS[k]; p = R(u, 0, -.10)
        if s.lod: f.poutre('taille', p, p + UP * z1, .42, .36, R.n); return
        for zz, e, h in ((0, .74, .34), (.34, .62, .10), (.44, .52, .10)): f.poutre('taille', p + UP * zz, p + UP * (zz + h), e, e * .9, R.n, .03)
        for du, r, v in ((-.15, .085, -.02), (0, .12, -.12), (.15, .085, -.02)): f.tourne('taille', R(u + du, .5, -.10 + v), A((r * 1.5, 0), (r * 1.6, .04), (r, .10), (r, z1 - 1.0), (r * 1.25, z1 - .95), (r, z1 - .9), (r * 1.1, z1 - .75), (r * 2.1, z1 - .52)), 14)
        f.poutre('taille', p + UP * (z1 - .05), p + UP * (z1 + .09), .62, .50, R.n, .03)
    def murs(s):
        f = s.f; HM = 13.6
        for y in (-8.5, -2.8, 2.9, 8.6): s.baie('O', y, 2.5, 3.35, 8.6, 'verre_f', 2)
        s.baie('O', 17.1, 2.6, 4.3, 10.0, 'verre_f', 2); [s.loge(13.05, z, 'O') for z in (3.35, 7.15)]
        s.porte_tour()
        # est : deux étages de loges, la porte du salon sous une verrière, la verrière de l'onde, l'orgue
        for y in (-8.5, -2.8):
            for z in (3.35, 7.15): s.loge(y, z)
        s.porte_salon(); s.baie('E', -2.9, 5.0, 2.9, 6.1, 'lancette', 2, groupe='vitrail'); s.baie('E', -8.6, 2.5, 3.35, 8.6, 'lancette', 2, groupe='vitrail')
        for k, d in (('NO', -1), ('NE', 1)):
            for u in (-1.35, 1.35): s.baie(k, u, 5.4 if k == 'NO' else 7.4, 1.75, 8.2 if k == 'NO' else 6.2, 'lancette', 1, groupe='vitrail')
        # sud : la grande porte fermée, la grande baie sur la nuit
        s.grande_porte(); s.baie('S', 0, 6.3, 7.2, 8.9, 'verre_f', 4)
        # nord : la rosace
        q = rond(RR + .10, 72) - (0, RR + .10); s.ouvre('N', q, 0, RC[2])
        s.mur_('O', YS, COIN, HM + 3); s.mur_('E', -COIN, -YS, HM + 3)
        for k in ('NO', 'NE'): s.mur_(k, -3.17, 3.17, 16.5)
        s.mur_('N', -6.25, 6.25, 19.); s.mur_('S', -LX, LX, 18.4)
        for k, sg in (('O', 1), ('E', -1)):
            for y in (*ROWS, COIN): s.respond(k, sg * y, 7.5 + (.5 if y == COIN else 0))
        for d in (-1, 1): s.respond('N', d * 6.1, 8.5); s.respond('S', d * XP, 7.5)
        # cordon de feuillage sous les baies
        if not s.lod:
            for k, a, b in (('O', YS + .8, COIN), ('S', -LX, -2.3), ('S', 2.3, LX)):
                R = MURS[k]; f.poutre('taille', R(a, 2.12, -.05), R(b, 2.12, -.05), .24, .13, ch=.03, n=8); f.poutre('taille', R(a, 2.02, -.03), R(b, 2.02, -.03), .14, .10, ch=.03, n=8)
    def porte_salon(s):
        """La même ogive pourpre à vitrail que dans le salon ; une lueur de cheminée passe dessous."""
        f = s.f; R = MURS['E']; u = -2.9; c = s.ouvre('E', ogive(1.55, 3.15, 10), u, 0); s.voussoirs(R, c, .30, .38, -.16, .14); f.bande('taille', R, c, 0, .34); s.planches('pourpre', R, c, .17, .19); z = 2.2
        for a in np.arange(6) * PI / 3: f.dalle('vitrail', R, [(u + .07 * math.cos(a + .5), z + .07 * math.sin(a + .5))] + [(u + .34 * math.cos(x), z + .34 * math.sin(x)) for x in np.linspace(a + .05, a + PI / 3 - .05, 5)], .135, .15, .002, teinte=(.1 + .31 * a) % 1)
        t = np.linspace(0, 2 * PI, 41)[:-1]; f.tube('laiton', R(u + .36 * np.cos(t), z + .36 * np.sin(t), .13), .026, 8, R.n, ferme=True)
        for zz in (.55, 1.5): s.penture(R, u + .74, zz, .95, -1, .13, .11)
        s.anneau(R, u - .5, 1.18, .09, .09); f.dalle('fond_dore', R, q4(u - .72, 0, u + .72, .02), .20, .22, .001)
    def porte_tour(s):
        """Étroite, ferrée, un éclair de laiton pour heurtoir : l'escalier de la tour de la foudre."""
        f = s.f; R = MURS['O']; u = -12.7; c = s.ouvre('O', ogive(1.15, 2.6, 9), u, 0); s.voussoirs(R, c, .26, .36, -.14, .14); f.bande('taille', R, c, 0, .30); s.planches('bleu', R, c, .15, .19)
        for zz in (.5, 1.6): s.penture(R, u + .55, zz, .8, -1, .12, .10)
        P = A((.05, .34), (-.12, .02), (-.01, .02), (-.07, -.30), (.14, .08), (.02, .08)) + (u - .12, 1.35); f.dalle('laiton', R, P[[0, 1, 2, 5]], .09, .13, .006); f.dalle('laiton', R, P[[5, 2, 3, 4]], .09, .13, .006); f.dalle('onde', R, q4(u - .5, 0, u + .5, .018), .18, .20, .001)
    def grande_porte(s):
        f = s.f; R = MURS['S']; c = s.ouvre('S', ogive(3.0, 4.9, 12, .8), 0, 0); s.voussoirs(R, c, .42, .5, -.24, .1); f.bande('taille', R, c, 0, .4); s.voussoirs(R, large(c, .42), .26, .45, -.14, .1)
        for d in (-1, 1):
            s.planches('bois', R, coupe(c, (-d, 0), -.010), .2, .24); [s.penture(R, d * 1.46, z, 1.1, -d, .15, .13) for z in (.8, 2.2, 3.4)]; s.anneau(R, d * .2, 1.5, .15, .14)
        f.poutre('bois_clair', R(-1.6, 1.15, .05), R(1.6, 1.15, .05), .14, .20, ch=.03)      # la barre : le public n'entre pas encore
    def loge(s, y, z, k='E'):
        """Une loge : arc dans le mur, balcon de bois galbé, rideau rouge, une bougie."""
        f = s.f; R = MURS[k]; u = -y if k == 'E' else y; w, h = (2.9 if k == 'E' else 2.6), 2.75; c = s.ouvre(k, ogive(w, h, 10, .72), u, z); s.voussoirs(R, c, .24, .36, -.10, .1); f.bande('enduit', R, c, .0, 1.0); f.plan('velours_loge', R, c, (), 1.0)
        f.dalle('planche', Repere(R(0, z, 0), R.ex, R.n, UP), q4(u - w / 2, -.1, u + w / 2, 1.05), -.05, .02, .004); n = 15; t = np.linspace(-1, 1, n); X = u + t * (w / 2 + .12); V = -.05 - .95 * np.sqrt(np.clip(1 - t ** 4, 0, 1)); P = lambda zz, e=0.: R(X + 0 * t, zz, V - e); haut = UP
        sec = lambda l, hh: rect(l, hh, .02) if not s.lod else (rect(l, hh, .02)[0][::2], np.zeros(4)); H_ = Repere(R(0, z, 0), R.ex, R.n, UP)
        for i in range(n - 1): f.dalle('planche', H_, A((X[i], V[i]), (X[i + 1], V[i + 1]), (X[i + 1], .05), (X[i], .05)), -.0, -.09, .002)
        f.balaye('bois', P(z - .12, -.02), *sec(.16, .20), ch=0); f.balaye('bois_clair', P(z - .0, .03), *sec(.10, .05), ch=0); f.balaye('bois_clair', P(z + .93), *sec(.20, .09), ch=0); f.balaye('velours', P(z + 1.0), *sec(.17, .07), ch=0); f.balaye('bois_clair', P(z + .82, .0), *sec(.10, .05), ch=0)
        for i in range(n - 1):      # panneaux galbés, arcs aveugles
            a, b = P(0.)[i], P(0.)[i + 1]; L_ = np.linalg.norm(b - a)
            if L_ < .05: continue
            ex = (b - a) / L_; no = np.cross(ex, UP); T = Repere((a + b) / 2, ex, UP, -no if no @ R.n < 0 else no); m = L_ / 2; f.dalle('bois', T, q4(-m, z + .04, m, z + .90), -.02, .03, .004)
            if not s.lod and L_ > .12: o = ogive(L_ * .72, .62, 6, .9) + (0, z + .14); f.balaye('bois_clair', T(o[:, 0], o[:, 1], -.035), *rect(.03, .035, .01), haut=T.n, ch=0)
        if s.lod: return
        for d in (-1, 1): s.console(R(u + d * .9, z - 1.05, -.03), R(u + d * .9, z - .18, -.80), .15, .2); f.tourne('bois_clair', R(u + d * .9, z - 1.25, -.10), A((.001, 0), (.05, .03), (.09, .1), (.07, .2), (.11, .28)), 12)
        for d in (-1, 1):       # rideaux tirés
            t = np.linspace(0, 1, 40); Zs = np.linspace(0, 1, 12); U_, Z_ = np.meshgrid(t, Zs, indexing='ij'); serre = np.interp(Z_, (0, .35, .45, .6, 1), (.42, .30, .24, .36, .62)); X_ = u + d * (w / 2 - .02 - U_ * serre * w / 2 * 1.05); H_x = h - (np.abs(X_ - u) / (w / 2)) ** 1.7 * h * .52; Vv = .12 + .055 * np.sin(U_ * 30) * (1 - .4 * (serre < .3)); V3 = R(X_.ravel(), (z + Z_ * H_x).ravel(), Vv.ravel()); I, J = np.meshgrid(np.arange(39), np.arange(11), indexing='ij'); f.ajoute('rideau', V3, np.stack([I * 12 + J, (I + 1) * 12 + J, (I + 1) * 12 + J + 1, I * 12 + J + 1], -1).reshape(-1, 4)); f.tube('or_', R(u + d * np.array([w / 2, w / 2 - .18, w / 2 - .38]), z + h * .43, np.array([.06, .02, .05])), .03, 8)
        s.feux.append(dict(type='loge', p=R(u, z + 1.9, .55)))
    # ------------------------------------------------ les troncs et la voûte
    def troncs(s):
        f = s.f
        for i, (x, y) in enumerate(TRONCS):
            p = A(x, y, 0)
            if s.lod: f.tourne('taille', p, A((.95, 0), (.95, .3), (.72, .4), (.60, .8), (.56, 7.4), (.80, 7.9), (.62, 8.1), (.55, 11)), 30); continue
            o = np.arange(8) * PI / 4 + PI / 8
            for r, z0, z1 in ((1.0, 0, .20), (.90, .20, .42)): f.dalle('taille', Repere(p + UP * z1, A(1, 0, 0), A(0, 1, 0), UP), np.c_[r * np.cos(o), r * np.sin(o)], 0, z0 - z1, .02)
            f.tourne('taille', p, A((.80, .42), (.84, .48), (.84, .56), (.74, .64), (.70, .70), (.74, .76), (.68, .84), (.50, .90)), 32); f.tourne('taille', p, A((.47, .8), (.45, 4), (.45, 7.4), (.48, 9), (.42, 11.5)), 24)
            tours = (.30 if i < 8 else 1.25) * (1 if x > 0 else -1) * PI; t = np.linspace(0, 1, 26)      # le fil du bois : toutes tournent un peu, les deux de la scène franchement
            for j in range(10): a = j * TAU_ / 10 + tours * t; r = .47 + .03 * np.cos(t * PI * 2); q = np.c_[x + r * np.cos(a), y + r * np.sin(a), .86 + t * 6.5]; f.tube('taille', q, .125 if j % 2 else .095, 9, haut=(.1, .2, 1) if False else (1, 0, 0))
            for zz, r, e in ((.90, .62, .05), (3.05, .625, .055), (3.16, .60, .035), (7.22, .625, .05)): a = np.arange(36) * TAU_ / 36; f.tube('taille', np.c_[x + r * np.cos(a), y + r * np.sin(a), np.full(36, zz)], e, 8, ferme=True)
            f.tourne('taille', p, A((.52, 7.25), (.56, 7.4), (.66, 7.62), (.80, 7.82), (.84, 7.90), (.84, 8.02), (.60, 8.06)), 32)
            for rg, (z0, n, e) in enumerate(((7.30, 10, .42), (7.50, 10, .46))):       # deux rangs de feuilles qui se retournent
                for j in range(n): a = (j + .5 * rg) * TAU_ / n; d = A(math.cos(a), math.sin(a), 0); q = np.linspace(0, 1, 7); P = p + d * (.57 + .07 * rg + .10 * q + .40 * q ** 2.6)[:, None] + UP * (z0 - .06 + (e + .10) * np.sin(q * 2.0))[:, None]; f.balaye('taille', P, *rect(.30, .045, .016), haut=d, ch=0, ech=[.8, 1.05, 1.2, 1.15, .95, .65, .30]); f.balaye('taille', P + d * .030, *rect(.05, .03, .010), haut=d, ch=0, ech=[1., 1., 1., .9, .8, .6, .4]); f.boule('taille', P[-1], .060, 10)
            # la console d'un musicien de pierre, tournée vers la nef
            s.console(p + A(-np.sign(x) * .50, 0, 2.55), p + A(-np.sign(x) * 1.02, 0, 3.18), .30, .2, mat='taille'); f.dalle('taille', Repere(p + A(-np.sign(x) * .86, 0, 3.32), A(1, 0, 0), A(0, 1, 0), UP), np.c_[.34 * np.cos(o), .34 * np.sin(o)], 0, -.12, .02)
    def voutes(s):
        f = s.f; pas = .125 if not s.lod else .30; xs = np.arange(-8.45, 8.46, pas); ys = np.arange(-14.25, 26.3, pas); X, Y = np.meshgrid(xs, ys, indexing='ij'); Z = voute(X, Y) + .05; a, b = X.shape; I, J = np.meshgrid(np.arange(a - 1), np.arange(b - 1), indexing='ij'); m = np.hypot(X[..., None] - NA[:, 0], Y[..., None] - NA[:, 1]); k = m.argmin(-1); d = m.min(-1); an = np.arctan2(Y - NA[k, 1], X - NA[k, 0])
        f.ajoute('voute', np.stack([X, Y, Z], -1).reshape(-1, 3), np.stack([I * b + J, I * b + J + 1, (I + 1) * b + J + 1, (I + 1) * b + J], -1).reshape(-1, 4), None, np.stack([X, Y, Z], -1).reshape(-1, 3), teinte=(d / 8.).ravel())
        # nervures : seize par tronc, jusqu'à la rencontre de la palme voisine
        n = 16; clefs = []
        for i, (x, y) in enumerate(NAISS):
            for j in range(n):
                a = j * TAU_ / n + (PI / n if i < 10 else 0); c, q = math.cos(a), math.sin(a); r = np.linspace(.50, 8.4, 160); P = np.c_[x + c * r, y + q * r]; m = np.hypot(P[:, None, 0] - NA[:, 0], P[:, None, 1] - NA[:, 1]); ok = (m.argmin(1) == i) & (np.abs(P[:, 0]) < LX + .05) & (P[:, 1] > YS - .05) & (P[:, 1] < YN + .05) & (np.abs(P[:, 0]) < LX + .05 - np.clip(P[:, 1] - COIN, 0, 9) / 3)
                e = len(ok) if ok.all() else int(np.argmin(ok))
                if e < 6: continue
                r = r[:e]; u = np.linspace(0, 1, 15 if not s.lod else 7) ** 1.35; rr = r[0] + (r[-1] - r[0]) * u; Q = np.c_[x + c * rr, y + q * rr]; Q = np.c_[Q, voute(Q[:, 0], Q[:, 1]) - .055]; gros = j % 2 == 0
                f.balaye('nervure', Q, *(rect(.17 if gros else .11, .20 if gros else .14, .04) if not s.lod else (rect(.17, .2, .03)[0][::2], np.zeros(4))), haut=A(-q, c, 0), ch=0)
                if gros and not s.lod: f.balaye('nervure', Q - A(0, 0, .11), *rect(.075, .07, .02), haut=A(-q, c, 0), ch=0)
        # liernes et clefs
        q = np.linspace(YS, YN, 90); f.balaye('nervure', np.c_[0 * q, q, voute(0 * q, q) - .05], *rect(.15, .18, .04), ch=0); mi = [(a + b) / 2 for a, b in zip((YS, *ROWS[:-1]), ROWS)]
        for y in mi[1:]: q = np.linspace(-LX, LX, 50); f.balaye('nervure', np.c_[q, 0 * q + y, voute(q, 0 * q + y) - .05], *rect(.11, .15, .03), ch=0)
        if s.lod: return
        for y in (*mi[1:], *ROWS, 15.7, 20.2): z = float(voute(0., y)) - .10; g = .36 if y in mi or y > 14 else .24; f.tourne('or_', A(0, y, z - .16), A((.001, 0), (g * .3, .01), (g * .5, .04), (g, .07), (g * 1.05, .12), (g * .8, .18)), 24); [f.boule('or_', A(g * .8 * math.cos(a), y + g * .8 * math.sin(a), z - .10), g * .17, 8) for a in np.arange(8) * PI / 4]
    # ------------------------------------------------ sol
    def dallage(s):
        """Grandes dalles pâles : la toile où se peint la rosace. L'allée est bordée d'un filet de laiton."""
        f = s.f; R = Repere(A(0, 0, 0), A(1, 0, 0), A(0, 1, 0), UP); f.plan('joint', R, [(-LX - .3, YS - .3), (LX + .3, YS - .3), (LX + .3, 15.2), (-LX - .3, 15.2)], (), -.022 if not s.lod else 0.)
        if s.lod: return
        rg = np.random.default_rng(4)
        def rangee(x0, x1, y0, y1, l0, l1, dec):
            x = x0 - dec
            while x < x1 - .05:
                l = rg.uniform(l0, l1); a, b = max(x, x0), min(x + l, x1); b = x1 if x1 - b < .36 else b; x = b if b == x1 else x + l
                if b - a < .12: continue
                g = .008; j = lambda: rg.uniform(-.010, .010); p = A((a + g + j(), y0 + g + j()), (b - g + j(), y0 + g + j()), (b - g + j(), y1 - g + j()), (a + g + j(), y1 - g + j())); o = p.mean(0); n = unit(A(*rg.normal(0, .0035, 2), 1)); dz = .005 * math.sin(.9 * o[0] + .5 * o[1]) + rg.normal(0, .0014); f.dalle('dalle_sol', Repere(A(0, 0, dz - .003 + n[:2] @ o), A(1, 0, -n[0]), A(0, 1, -n[1]), n), p, 0., -.03, .010)
        for a, b, l0, l1 in ((-LX - .1, -1.28, .75, 1.35), (-1.22, 1.22, .70, 1.2), (1.28, LX + .1, .75, 1.35)):
            y = YS - .1
            while y < 15.: h = rg.uniform(.62, .95); rangee(a, b, y, y + h, l0, l1, rg.uniform(0, .6)); y += h
        for d in (-1, 1): f.poutre('laiton', A(d * 1.25, YS, .000), A(d * 1.25, 11.3, .000), .045, .012, ch=.002)
    # ------------------------------------------------ la scène
    def bord(s, x): return 14.75 - 1.55 * np.cos(np.clip(np.asarray(x, float) / 6.4, -1, 1) * PI / 2) ** 1.2
    def plateau(s):
        f = s.f; z = SCENE; n = 46; xs = np.linspace(-LX, LX, n + 1); R = Repere(A(0, 0, z), A(1, 0, 0), A(0, 1, 0), UP); al = np.random.default_rng(3)
        mur = lambda x: min(YN, COIN + max(0, (LX - abs(x)) * 3) + .1)
        for i in range(n):
            a, b = xs[i] + .004, xs[i + 1] - .004; y0a, y0b = float(s.bord(a)), float(s.bord(b)); y1 = min(mur(a), mur(b)); ys = [max(y0a, y0b) + .0, *np.sort(al.uniform(15.5, y1 - .3, 3 if not s.lod else 0)), y1]; P = [(y0a, y0b), *[(y, y) for y in ys[1:]]]
            for (p0, p1), (r0, r1) in zip(P[:-1], P[1:]): f.dalle('plancher', R, A((a, p0 + .004), (b, p1 + .004), (b, r1 - .004), (a, r0 - .004)), al.uniform(-.003, .003), -.06, .006, fil=1)
        t = np.linspace(-LX, LX, 61); q = lambda zz, e=0.: np.c_[t, s.bord(t) - e, np.full(61, zz)]; sec = lambda l, h: rect(l, h, .02) if not s.lod else (rect(l, h, .02)[0][::2], np.zeros(4))
        V = np.vstack([q(0.), q(z - .03)]); j = np.arange(60); f.ajoute('bois', V, np.c_[j, j + 1, 61 + j + 1, 61 + j]); f.balaye('bois_clair', q(z - .03, .05), *sec(.16, .07), ch=0); f.balaye('bois', q(z - .12, .02), *sec(.10, .12), ch=0); f.balaye('bois', q(.10, .03), *sec(.12, .20), ch=0)
        if not s.lod:
            for i in range(30):
                x = -LX + (i + .5) * 2 * LX / 30
                if abs(x) < 1.5: continue
                y = float(s.bord(x)); dy = float(s.bord(x + .05) - s.bord(x - .05)) / .1; ex = unit(A(1, dy, 0)); T = Repere(A(x, y, 0), ex, UP, unit(A(-dy, 1, 0))); o = ogive(.40, .56, 7, .9) + (0, .25); f.balaye('bois_clair', T(o[:, 0], o[:, 1], -.02), *rect(.045, .05, .012), haut=T.n, ch=0); f.poutre('bois_clair', T(.27, .2, -.02), T(.27, .88, -.02), .07, .06, T.n, .015); f.boule('or_', T(0, .52, -.03), .032, 8)
        # l'escalier du milieu : cinq marches rondes où la couleur se casse
        for k in range(5):
            h = z * (k + 1) / 6; e = (5 - k) * .36; w = 1.45 + .16 * (5 - k); a = np.linspace(0, PI, 19); y0 = float(s.bord(0)) + .1; c = np.c_[w * np.cos(a) * 1., y0 - e * np.sin(a) ** .55 - .0]; f.dalle('plancher', Repere(A(0, 0, h), A(1, 0, 0), A(0, 1, 0), UP), c, 0, -.05, .01); f.bande('bois', Repere(A(0, 0, 0), A(1, 0, 0), UP, A(0, 1, 0)), A((-1, 0), (1, 0)), 0, .01) if False else None
            V = np.vstack([np.c_[c, np.full(19, h - z / 6 - .01)], np.c_[c, np.full(19, h - .04)]]); j = np.arange(18); f.ajoute('bois', V, np.c_[j, j + 1, 19 + j + 1, 19 + j])
            if not s.lod: f.tube('or_', np.c_[c * (1.004, 1) - (0, .006), np.full(19, h - .012)], .011, 6)
        # la rampe : des coquilles, chacune sa flamme
        for x in (*np.linspace(-7.4, -1.9, 9), *np.linspace(1.9, 7.4, 9)):
            y = float(s.bord(x)) + .12; C = A(x, y, z); a = np.linspace(.05, PI - .05, 15); rr = np.linspace(0, 1, 5); A_, R_ = np.meshgrid(a, rr, indexing='ij'); r = .17 * R_ * (1 + .08 * np.abs(np.sin(A_ * 7))); V = np.stack([x - np.cos(A_) * r, y - .05 - .055 * np.sin(R_ * 1.9), z + .005 + np.sin(A_) * r], -1).reshape(-1, 3); I, J = np.meshgrid(np.arange(14), np.arange(4), indexing='ij'); f.ajoute('laiton', V, np.stack([I * 5 + J, (I + 1) * 5 + J, (I + 1) * 5 + J + 1, I * 5 + J + 1], -1).reshape(-1, 4)); s.cierge(C + A(0, .03, 0), .022, .05, .5)
    def cierge(s, p, r, h, force=1., g='bougies'):
        """Bougie coulée : cire, mèche, flamme vivante et sa lampe."""
        f = s.f; p = np.asarray(p, float); al = f.alea(p + 31.); c = al.uniform(-.12, .12, 2); z = np.linspace(0, 1, 6)
        if s.lod: f.tourne('cire', p, A((r * 1.1, 0), (r, h)), 15); s.flamme(p + A(0, 0, h + .010 + r * .9), t=.034 + r * .55, g=g); return
        V, Q, loc = f._tourne(np.c_[r * (1.25 - .25 * z ** .4 + .05 * np.sin(z * 9 + c[0] * 30)), z * h].tolist() + [[r * .7, h - .004], [.001, h - .010]], 12); te = np.clip(V[:, 2] / max(h, .01), 0, 1) ** 2; V = V * 1.; V[:, :2] += (c * r * .6)[None] * (V[:, 2:] / h) ** 2; f.ajoute('cire', V + p, Q, None, loc, teinte=te * (.5 + .5 * min(1, .25 / max(h, .05))))
        for k in range(int(al.integers(1, 4))): a = al.uniform(0, TAU_); l = h * al.uniform(.25, .8); d = A(math.cos(a), math.sin(a), 0); f.tube('cire', p + d * r * 1.05 + UP * np.linspace(h - .004, h - l, 4)[:, None], r * .20, 6, haut=d, ech=[.7, .9, 1.1, 1.5])
        f.tube('noir', p + np.array([(0, 0, h - .008), (.001, 0, h + .010), (.004, .001, h + .016)]), .0016, 5, haut=(0, 1, 0)); q = p + A(c[0] * r * .6, c[1] * r * .6, h + .010 + r * .9); s.flamme(q, t=.034 + r * .55, g=g, w=force)
    def cierges(s, p, n, R_, gr=1, hmax=.55):
        """Un petit peuple de cierges fondus ensemble."""
        al = np.random.default_rng(gr); f = s.f; p = np.asarray(p, float); V = []
        for i in range(n): a = i * 2.4 + al.uniform(-.3, .3); d = R_ * math.sqrt((i + .3) / n); h = hmax * al.uniform(.25, 1) * (1 - .45 * d / R_); s.cierge(p + A(d * math.cos(a), d * math.sin(a), .0), al.uniform(.022, .042), h, 2.2 if i % 3 == 0 else 0)
        a = np.arange(40) * TAU_ / 40; f.tourne('cire', p, [(R_ * 1.22, 0), (R_ * 1.18, .012), (R_ * .95, .022), (.001, .026)], 40, teinte=.10)
        if not s.lod: [f.tourne('cire', p + A(R_ * 1.2 * math.cos(b), R_ * 1.2 * math.sin(b), 0), [(al.uniform(.05, .11), 0), (.03, .010), (.001, .012)], 14, teinte=.08) for b in al.uniform(0, TAU_, 9)]
    # ------------------------------------------------ nord : la rosace, sa couronne, la galerie du verrier, le rideau
    def remplage(s):
        """Le réseau de pierre de la rosace, celui que le vitrail attend (cathedrale_outils.peindre_rosace)."""
        f = s.f; R = Repere(RC, A(1, 0, 0), UP, A(0, 1, 0)); w = TAU_ / NP; pol = lambda a, r: (RR * r * np.cos(a), RR * r * np.sin(a)); W = w / 2
        def br(x, y, l, e=.20, v=.10, ferme=False):
            P = R(x, y, v); f.balaye('taille', P, *(rect(l, e, .045) if not s.lod else (rect(l, e, .03)[0][::2], np.zeros(4))), haut=R.n, ferme=ferme, ch=0)
            if not s.lod and l > .08: f.balaye('taille', R(x, y, v - e * .56), *rect(l * .5, .06, .02), haut=R.n, ferme=ferme, ch=0)
        t = np.arange(48) * TAU_ / 48; br(*pol(t, .163), .15, ferme=True); t = np.arange(96) * TAU_ / 96; br(*pol(t, .918), .14, ferme=True); br(*pol(t, 1.0), .26, .30, ferme=True)
        for k in range(NP):
            a = PI / 2 + k * w; m = a + W; r = np.linspace(.165, .585, 7); br(*pol(0 * r + m, r), .145); h = np.linspace(-1.80, 1.80, 23); c = pol(a, .615); q = .160 * RR; br(c[0] + q * np.cos(a + h), c[1] + q * np.sin(a + h), .115, .17)
            h = np.arange(24) * TAU_ / 24; c = pol(m, .815); q = .112 * RR; br(c[0] + q * np.cos(h), c[1] + q * np.sin(h), .11, .17, ferme=True)
            r = np.linspace(.775, .918, 3); br(*pol(0 * r + a, r), .075, .14)
            for j in range(4): r = np.array([.918, .99]); b = a + j * w / 4; br(*pol(0 * r + b, r), .05, .12)
        # le verre (image) et la couronne de bronze dentée, sur ses galets
        s.verres.append(('rosace',)); q = rond(RR, 64) - (0, RR); f.plan('rosace', R, q, (), .24) if s.etude or s.lod else None
        f = s.vif('kaleidoscope'); n = 96; t = np.arange(4 * n) * TAU_ / (4 * n); dent = np.tile([5.24, 5.24, 5.40, 5.40], n); i, o = 4.80, dent; V = np.vstack([R(i * np.cos(t), i * np.sin(t), -.24), R(o * np.cos(t), o * np.sin(t), -.24), R(o * np.cos(t), o * np.sin(t), -.05), R(i * np.cos(t), i * np.sin(t), -.05)]); m = 4 * n; j = np.arange(m); j2 = (j + 1) % m; f.ajoute('bronze', V, np.vstack([np.c_[a * m + j, a * m + j2, b * m + j2, b * m + j] for a, b in ((0, 1), (1, 2), (3, 0))]))
        t = np.arange(120) * TAU_ / 120
        if not s.lod:
            for r, e in ((4.86, .05), (5.16, .04)): f.tube('bronze', R(r * np.cos(t), r * np.sin(t), -.25), e, 8, R.n, ferme=True)
            for k in range(48): a = k * TAU_ / 48; f.boule('or_' if k % 4 == 0 else 'bronze', R(5.01 * math.cos(a), 5.01 * math.sin(a), -.25), .085 if k % 4 == 0 else .045, 10)
        f = s.f
        for k in range(8):       # galets de roulement
            a = (k + .5) * PI / 4; f.tourne('laiton', R(5.56 * math.cos(a), 5.56 * math.sin(a), -.02), A((.001, 0), (.05, 0), (.06, .03), (.13, .05), (.14, .22), (.06, .24), (.04, .28), (.001, .28)), 18, -R.n)
        s.feux.append(dict(type='rosace'))
    def roue(s, mat, c, r, n, ep, axe=(0, 1, 0), rayons=5, trou=.62):
        """Roue dentée à bras ; elle tourne avec la rosace."""
        f = s.vif('kaleidoscope'); z = unit(axe); x = unit(np.cross(UP if abs(z[2]) < .9 else A(1, 0, 0), z)); y = np.cross(z, x); R = Repere(np.asarray(c, float), x, y, z); t = np.arange(4 * n) * TAU_ / (4 * n); o = np.tile([r * .90, r * .90, r, r], n); i = r * trou; m = 4 * n; j = np.arange(m); j2 = (j + 1) % m; V = np.vstack([R(a * np.cos(t), a * np.sin(t), v) for a, v in ((i, -ep / 2), (o, -ep / 2), (o, ep / 2), (i, ep / 2))]); f.ajoute(mat, V, np.vstack([np.c_[a * m + j, a * m + j2, b * m + j2, b * m + j] for a, b in ((0, 1), (1, 2), (2, 3), (3, 0))]))
        for k in range(rayons): a = k * TAU_ / rayons; f.poutre(mat, R(r * .08 * math.cos(a), r * .08 * math.sin(a)), R(r * .7 * math.cos(a), r * .7 * math.sin(a)), r * .10, ep * .7, z, .01)
        f.tourne(mat, R(0, 0, -ep), A((.001, 0), (r * .12, 0), (r * .16, ep * .4), (r * .16, ep * 1.6), (r * .12, ep * 2), (.001, ep * 2)), 18, z); return R
    def verrier(s):
        """La passerelle sous la roue : manivelle, pignon, chaîne, établi ; et la nacelle du laveur de vitraux."""
        f = s.f; z = 4.92; y0 = 24.55; R = Repere(A(0, y0, 0), A(1, 0, 0), UP, A(0, 1, 0)); H_ = Repere(A(0, 0, z), A(1, 0, 0), A(0, 1, 0), UP); L = 5.9
        for i in range(7): a = y0 + i * (YN - y0) / 7; f.dalle('planche', H_, A((-6.5, a + .004), (6.5, a + .004), (6.5, a + (YN - y0) / 7 - .004), (-6.5, a + (YN - y0) / 7 - .004)), 0, -.05, .006)
        f.poutre('bois', A(-6.6, y0, z - .22), A(6.6, y0, z - .22), .26, .36, ch=.04, n=6); [f.poutre('bois', A(x, y0, z - .15), A(x, YN, z - .15), .15, .2, ch=.02) for x in np.linspace(-6, 6, 9)]
        if not s.lod: [f.poutre('bois_clair', A(-6.6, y0 - .03, z + dz), A(6.6, y0 - .03, z + dz), l, h, ch=.015, n=6) for dz, l, h in ((.03, .36, .06), (-.38, .32, .06))]
        s.garde(np.array([(-6.5, y0, z), (-3, y0, z), (0, y0, z), (3, y0, z), (6.5, y0, z)]), 1.0, .30)
        # le rideau de la scène sous la passerelle : arc de bois à cinq lobes, lambrequin, deux pans qui laissent passer une lueur
        for d in (-1, 1): f.poutre('bois', A(d * 5.75, y0 + .1, SCENE), A(d * 5.75, y0 + .1, z - .3), .42, .42, (0, 1, 0), .05); [f.poutre('bois_clair', A(d * 5.75, y0 + .1, SCENE + a), A(d * 5.75, y0 + .1, SCENE + a + h), l, l, (0, 1, 0), .03) for a, l, h in ((0, .58, .28), (.28, .50, .07), (1.3, .48, .08), (3.05, .5, .09), (3.2, .58, .08))]
        nu, nv = 260, 20; U, W = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); I, J = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij'); Q = np.stack([I * nv + J, (I + 1) * nv + J, (I + 1) * nv + J + 1, I * nv + J + 1], -1).reshape(-1, 4)
        if s.lod: nu, nv = 60, 6; U, W = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing='ij'); I, J = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing='ij'); Q = np.stack([I * nv + J, (I + 1) * nv + J, (I + 1) * nv + J + 1, I * nv + J + 1], -1).reshape(-1, 4)
        for d in (-1, 1):
            larg = np.interp(W, (0, .25, .5, .8, 1), (4.75, 4.85, 5.1, 5.35, 5.45)); x = d * (5.55 - U * larg); y = y0 + .38 + .10 * np.sin(U * 62 + .6 * np.sin(W * 4 + d)) * (.55 + .45 * (1 - W)) + .03 * np.sin(U * 151); zz = SCENE + .01 + (z - .4 - SCENE) * W + .03 * np.sin(U * 62) * (W < .02); f.ajoute('rideau', np.stack([x, y, zz], -1).reshape(-1, 3), Q)
            if not s.lod: q = np.linspace(0, 1, 60); xx = d * (5.55 - q * 4.75); f.tube('or_', np.c_[xx, y0 + .31 + .10 * np.sin(q * 62 + .6 * np.sin(d)), np.full(60, SCENE + .07)], .035, 6)
        fest = np.abs(np.sin(U * PI * 7)); x = -5.5 + U * 11.; zz = z - .35 - (1 - W) * (.35 + .42 * fest ** .8); y = y0 + .16 - .07 * np.sin(U * 300 * (1 - .0 * W)) * .4 - .10 * fest * (1 - W); f.ajoute('rideau', np.stack([x, y, zz], -1).reshape(-1, 3), Q)
        if not s.lod:
            f.tube('or_', np.c_[x[:, 0], y[:, 0] - .01, zz[:, 0]], .022, 6)
            for k in range(1, 7): f.tourne('or_', A(-5.5 + k * 11 / 7, y0 + .1, z - 1.02), A((.045, 0), (.05, .06), (.03, .16), (.045, .2), (.03, .25), (.012, .3)), 12)
        for x in (-5.6, -2.2, -.6, 1.2, 5.2): s.cierges(A(x, y0 + .55, z), 4, .11, int(x * 3) + 30, .34)
        s.feux.append(dict(type='coulisse', p=A(0, 25.4, 2.4)))
        # la mécanique : pignon, arbre, manivelle sur son pied
        a = math.radians(232); c = RC + A(5.40 * math.cos(a) + .50 * math.cos(a), -.16, 5.9 * math.sin(a)); s.roue('laiton', c, .55, 10, .12, trou=.45); f.poutre('bronze', c + A(0, .1, 0), c + A(0, -.55, 0), .07, .07, ch=.01); s.roue('bronze', c + A(0, -.50, 0), .30, 14, .07, rayons=3); g = A(c[0] - .55, c[1] - .46, z + .98); s.roue('laiton', g, .42, 20, .07, rayons=6)
        for d in (-1, 1): f.poutre('bois', A(g[0] + d * .22, g[1] + .12, z), A(g[0], g[1] + .12, z + 1.1), .10, .10, (0, 1, 0), .02)
        f.poutre('laiton', g + A(0, .1, 0), g + A(0, -.22, 0), .05, .05); f.poutre('laiton', g + A(0, -.2, 0), g + A(.26, -.2, .24), .05, .03, (0, 1, 0)); f.tourne('bois_clair', g + A(.26, -.2, .24), A((.02, 0), (.032, .03), (.028, .09), (.034, .14), (.001, .16)), 12, (0, -1, 0))
        q = np.linspace(0, TAU_, 41)[:-1]; m = (c + A(0, -.5, 0) + g) / 2
        # la nacelle
        P = A(3.35, 24.35, 7.55); N_ = Repere(P, A(1, 0, 0), A(0, 1, 0), UP)
        for i in range(4): f.dalle('planche', N_, A((-.8, -.34 + i * .17 + .004), (.8, -.34 + i * .17 + .004), (.8, -.17 + i * .17 - .004), (-.8, -.17 + i * .17 - .004)), 0, -.035, .006)
        for d in (-1, 1):
            f.poutre('bois_clair', P + A(d * .7, -.4, -.06), P + A(d * .7, .4, -.06), .07, .07, ch=.01); [f.tube('corde', np.array([P + A(d * .7, e * .36, -.02), P + A(d * .72, e * .10, 1.3), P + A(d * .74, 0, 1.7)]), .012, 6, haut=(1, 0, 0)) for e in (-1, 1)]; f.tube('corde', np.array([P + A(d * .74, 0, 1.7), P + A(d * .76, 0, 4.), A(3.35 + d * .78, 24.35, float(voute(3.35 + d * .78, 24.35)))]), .014, 6, haut=(1, 0, 0)); f.boule('bois_clair', P + A(d * .74, 0, 1.72), .05, 10)
        f.tourne('etain', P + A(.35, .05, 0), A((.001, .01), (.10, .01), (.13, .24), (.135, .25), (.125, .25), (.115, .18), (.001, .18)), 20); q = np.linspace(0, PI, 12); f.tube('laiton', P + np.c_[.35 + .13 * np.cos(q), .05 + 0 * q, .25 - .10 * np.sin(q)], .006, 6, haut=(0, 1, 0))
        g_ = np.linspace(0, 1, 14); U, W = np.meshgrid(g_, g_, indexing='ij'); f.ajoute('toile', (P + np.stack([-.62 + .34 * U, -.36 - .03 * np.sin(W * 3) - .012 * np.sin(U * 20), .01 - .42 * W - .04 * np.sin(U * 9) * W], -1)).reshape(-1, 3), np.stack([I * 14 + J, (I + 1) * 14 + J, (I + 1) * 14 + J + 1, I * 14 + J + 1], -1)[:13, :13].reshape(-1, 4) if False else np.array([(i * 14 + j, (i + 1) * 14 + j, (i + 1) * 14 + j + 1, i * 14 + j + 1) for i in range(13) for j in range(13)]))
    def batir(s, etude=False):
        s.etude = etude; s.verres = []; s.murs(); s.troncs(); s.voutes(); s.dallage(); s.plateau(); s.remplage(); s.verrier()
        CO.peupler(s)
        if s.reve: s.rever()
    def rever(s):
        """La nef est dans le tube : deux grands miroirs à soixante degrés, tangents à la rosace, se rejoignent au faîte ; tout s'y replie, six fois.
        Le verre est sorti du plomb et flotte ; les fauteuils se sont levés, ceux de devant les premiers."""
        f = s.f; zb, zh = 5.95, 20.15; rg = np.random.default_rng(9); up = UP
        for d in (-1, 1):
            a, b = A(d * LX, 0, zb), A(0, 0, zh); ey = unit(b - a); L = np.linalg.norm(b - a); R = Repere(A(d * LX, 0, zb), A(0, 1, 0), ey, np.cross(A(0, 1, 0), ey) * (1 if np.cross(A(0, 1, 0), ey)[0] * d > 0 else -1))
            for i in range(7): y0 = YS + (YN - .1 - YS) * i / 7; y1 = YS + (YN - .1 - YS) * (i + 1) / 7; P = [R(u, v) for u, v in ((y0 + .01, 0), (y1 - .01, 0), (y1 - .01, L), (y0 + .01, L))]; n = len(P); f.ajoute('miroir_r', np.array(P), np.array([(0, 1, 2, 3)])) ; f.poutre('or_', R(y1, 0), R(y1, L), .07, .05, (0, 1, 0), .01) if i < 6 else None
            f.poutre('or_', A(d * LX, YS, zb), A(d * LX, YN - .1, zb), .16, .16, ch=.03)
        f.poutre('or_', A(0, YS, zh), A(0, YN - .1, zh), .16, .16, ch=.03); g = s.vif('kaleidoscope')
        for i in range(120):
            y = YN - 1.5 - 27 * rg.uniform() ** 1.6; x = rg.uniform(-5.5, 5.5); z = 10.6 + rg.normal(0, 2.6) - (YN - y) * .22; z = float(np.clip(z, .8, 13.)); k = rg.uniform(.07, .30) * (1.3 if y > 12 else 1)
            if abs(x) > 8. * (zh - z) / (zh - zb) - .6: continue
            n = unit(rg.normal(size=3)); ex = unit(np.cross(n, rg.normal(size=3))); R = Repere(A(x, y, z), ex, np.cross(n, ex), n); m = int(rg.integers(4, 8)); a = np.sort(rg.uniform(0, TAU_, m)); a = a + np.linspace(0, .01, m); P = np.c_[k * np.cos(a) * rg.uniform(.7, 1.1), k * np.sin(a) * rg.uniform(.5, 1.)]; g.dalle('eclat%d' % int(rg.integers(0, 6)), R, P, -.02, .02, .012)
        for i, (nom, p, az, td, k) in enumerate(s.objets):
            if nom.startswith(('fauteuil_', 'canape_', 'chaise')) and nom != 'fauteuil_chauve_souris':
                e = float(lis(-11, 6, p[1])); h = max(0., e * 2.6 + rg.normal(0, .5) * (.3 + e)); s.objets[i] = (nom, p + A(rg.normal(0, .25) * e, rg.normal(0, .3) * e, h), az + rg.normal(0, 28) * e, td, dict(k, penche=(round(rg.normal(0, .28) * e, 2), round(rg.normal(0, .28) * e, 2))))
TAU_ = 2 * PI
def maquette():
    """Sans Blender : toute l'architecture et la liste des meubles."""
    h = Nef(bool(os.environ.get('REVE')), 0); h.batir(True); return h

# ==================================================================== scène Blender
def tube_de_verre(nom, force):
    """Verre soufflé où la lumière court le long des bords : clair au milieu, vif sur les flancs."""
    import matieres as MA
    n = MA.N(nom); w = n('LayerWeight', 1, Blend=.5); b = n.math('POWER', w, 1.6); e = n('Emission', Color=n.mele(b, (.45, .95, 1.), (.06, .50, .95)), Strength=n.math('MULTIPLY', n.math('ADD', .10, b), force)); t = n('BsdfTransparent', Color=(.72, .93, .98)); g = n('BsdfGlossy', Color=(1, 1, 1), Roughness=.05); n.t.links.new(n('AddShader', i0=n('MixShader', i0=n.math('ADD', .07, n.math('MULTIPLY', b, .5)), i1=t, i2=g), i1=e), n.sortie.inputs[0]); return n.m
def matieres_nef(argile=False, reve=False):
    import matieres as MA, salon_outils as SO, bpy
    M = MA.toutes(); S_ = MA.simple; L_ = MA.laiton; B_ = MA.bois; MATD = CO.MAT
    def calcaire(nom, a, b, grain=1., rug=.84, teint=(1, 1, 1)):
        """Pierre claire, tendre, un peu cireuse là où l'on passe : la toile de la rosace. Ni mousse ni suie."""
        n = MA.N(nom); L = n.attr('loc', 1); t = n.attr('teinte'); o = n('TexCoord', 3); g = n.bruit(L, 4., 6., .62); fin = n.bruit(L, 38., 4., .65); gr = n.bruit(o, .45, 4.)
        c = n.rampe(n.math('ADD', n.math('MULTIPLY', t, .6), n.math('MULTIPLY', g, .4)), (.15, a), (.85, b)); c = n.mele(.7, c, n.rampe(gr, (.3, (.66, .64, .66)), (.7, (1.12, 1.08, 1.))), 'MULTIPLY'); c = n.mele(n.math('MULTIPLY', n.attr('arete'), .35), c, tuple(min(1, x * 1.35) for x in b))
        tr = n.rampe(n('TexVoronoi', Vector=L, Scale=30.), (.05, 0), (.25, 1)); h = n.math('ADD', n.math('MULTIPLY', g, .8), n.math('ADD', n.math('MULTIPLY', fin, .3), n.math('MULTIPLY', tr, .18))); n.p(Base_Color=c, Roughness=rug, Specular_IOR_Level=.35, Normal=n.relief(h, .55 * grain, .016)); return n.m
    def ciel_voute():
        """Voûtains peints en bleu nuit, pierre nue au départ des palmes, rayons et semis d'or usés. loc = (angle, distance, hauteur)."""
        n = MA.N('voute'); d = n.math('MULTIPLY', n.attr('teinte'), 8.); o = n('TexCoord', 3); use = n.rampe(n.bruit(o, 1.1, 6., .68), (.36, .35), (.56, 1)); ass = n.math('ABSOLUTE', n.math('SUBTRACT', n.math('FRACT', n.math('MULTIPLY', d, 2.6)), .5)); jo = n.rampe(ass, (.44, 0), (.495, 1))
        bleu = n.mele(.85, (.026, .066, .185), n.rampe(n.bruit(o, 2.2, 5., .65), (.25, .55), (.75, 1.5)), 'MULTIPLY'); pi_ = n.rampe(n.bruit(o, 3., 5.), (.3, (.24, .21, .165)), (.7, (.40, .35, .27))); bord = n.math('ADD', d, n.math('MULTIPLY', n.math('SUBTRACT', n.bruit(o, 1.6, 4.), .5), .10)); k = n.math('MULTIPLY', n.rampe(n.math('MULTIPLY', bord, .1), (.118, 0), (.126, 1)), use); c = n.mele(k, pi_, bleu)
        v = n('TexVoronoi', Vector=o, Scale=2.0); al = n('TexWhiteNoise', 0, Vector=n('TexVoronoi', 2, Vector=o, Scale=2.0)); et = n.math('MULTIPLY', n.math('LESS_THAN', v, n.math('MULTIPLY', al, .15)), k); filet = n.math('MULTIPLY', n.math('MAXIMUM', n.math('LESS_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', bord, 1.36)), .030), n.math('LESS_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', bord, 1.50)), .012)), use); dore = n.math('MAXIMUM', et, filet)
        c = n.mele(n.math('MULTIPLY', jo, .30), c, (.02, .02, .025)); n.p(Base_Color=n.mele(dore, c, (.90, .58, .18)), Metallic=n.math('MULTIPLY', dore, .7), Roughness=n.math('SUBTRACT', .74, n.math('MULTIPLY', dore, .38)), Normal=n.relief(n.math('SUBTRACT', n.bruit(o, 9., 5.), jo), .3, .012), Emission_Color=(1., .62, .22), Emission_Strength=n.math('MULTIPLY', dore, 1.2 if reve else .07)); return n.m
    def vitrail_(nom, f, force, reel=False, rep='EXTEND'):
        """Verre peint : il luit pour qui le regarde ; la lampe du dehors le traverse et prend ses couleurs."""
        n = MA.N(nom); im = bpy.data.images.load(f, check_existing=True); uv = n('TexCoord', 2); t = n('TexImage', _image=im, _extension=rep, Vector=uv); g = n.bruit(n('TexCoord', 3), 3., 4.); e = n('Emission', Color=t, Strength=n.math('MULTIPLY', n.rampe(g, (.3, .75), (.7, 1.2)), force)); b = n('BsdfGlossy', Color=(.9, .9, .9), Roughness=.12, Normal=n.relief(n.bruit(n('TexCoord', 3), 14., 3.), .25, .01)); m = n('MixShader', i0=.05, i1=e, i2=b)
        if reel: lp = n('LightPath', 1); m = n('MixShader', i0=lp, i1=m, i2=n('BsdfTransparent', Color=n('HueSaturation', Hue=.5, Saturation=1.35, Value=1., Fac=1., Color=t)))
        n.t.links.new(m, n.sortie.inputs[0]); return n.m
    def verre_teinte(nom, c, e=.0, ior=1.5, trans=True):
        n = MA.N(nom); fr = n.math('ADD', .04, n.math('MULTIPLY', n.math('POWER', n('LayerWeight', 1, Blend=.5), 2.5), .75)); g = n('BsdfGlossy', Color=(1, 1, 1), Roughness=.03); t = n('BsdfTransparent', Color=c); m = n('MixShader', i0=fr, i1=t, i2=g); n.t.links.new(n('AddShader', i0=m, i1=n('Emission', Color=c, Strength=e)) if e else m, n.sortie.inputs[0]); return n.m
    def raye(nom, a, b, k):
        n = MA.N(nom); x = n('SeparateXYZ', 0, Vector=n('TexCoord', 3)); n.p(Base_Color=n.mele(n.math('LESS_THAN', n.math('FRACT', n.math('MULTIPLY', x, k)), .5), a, b), Roughness=.8, Sheen_Weight=.5); return n.m
    def etame(nom):
        """Étain poli, à peine voilé : les tuyaux prennent toutes les couleurs qui passent."""
        n = MA.N(nom); L = n.attr('loc', 1); g = n.bruit(L, 2.2, 3.); n.p(Base_Color=n.mele(g, (.80, .78, .74), (.93, .91, .87)), Metallic=1., Roughness=n.math('ADD', .15, n.math('MULTIPLY', g, .10)), Normal=n.relief(g, .05, .004)); return n.m
    def dorure(nom):
        """Bois sculpté, doré à la feuille : l'or a sauté sur les arêtes, le rouge de l'assiette paraît dans les creux."""
        n = MA.N(nom); L = n.attr('loc', 1); g = n.bruit(L, 7., 6., .66); cr = n('NewGeometry', 7); k = n.rampe(cr, (.43, .1), (.50, 1)); c = n.mele(n.math('MULTIPLY', k, n.rampe(g, (.34, .6), (.55, 1))), (.20, .055, .018), (.86, .47, .115)); n.p(Base_Color=c, Metallic=n.math('MULTIPLY', k, .62), Roughness=n.math('ADD', .34, n.math('MULTIPLY', g, .18)), Coat_Weight=.15, Normal=n.relief(g, .15, .006)); return n.m
    M.update(pierre=calcaire('calcaire', (.170, .145, .115), (.345, .295, .220)), taille=calcaire('taille_n', (.28, .245, .190), (.48, .42, .315), .7), statue=calcaire('statue', (.30, .28, .24), (.44, .41, .34), .5, .7), nervure=calcaire('nervure', (.30, .265, .21), (.50, .44, .34), .7), voute=ciel_voute(), enduit=calcaire('enduit_n', (.14, .11, .10), (.22, .17, .14)),
             dalle_sol=MA.carreau('dalle_nef', (.20, .175, .145), (.40, .35, .285), (.07, .055, .045), .30), plancher=B_('plancher_n', (.060, .024, .010), (.190, .082, .034), (.36, .175, .080), .30, .35), or_=L_('or_n', (.95, .62, .21), (.42, .19, .055), rug=.27), bronze=L_('bronze_n', (.78, .48, .18), (.22, .125, .055), rug=.30), cuivre=L_('cuivre_n', (.86, .40, .20), (.20, .070, .040), rug=.17), cor=L_('cor_n', (.92, .60, .20), (.36, .17, .05), rug=.15),
             etain=etame('etain_n'), etain_sombre=L_('etain_s', (.50, .44, .36), (.14, .11, .09), rug=.30), bois_dore=dorure('bois_dore'), vernis=B_('vernis', (.085, .016, .005), (.30, .075, .018), (.56, .20, .050), .20, .9), vernis_clair=B_('vernis_clair', (.20, .060, .014), (.50, .21, .062), (.74, .40, .15), .20, .9),
             velours_loge=S_('velours_loge', (.14, .006, .012), .85, Sheen_Weight=.3, Sheen_Tint=(.9, .2, .2)), rideau=S_('rideau_n', (.30, .010, .016), .72, Sheen_Weight=.8, Sheen_Tint=(1., .30, .25)), velours_vert=S_('velours_vert', (.025, .085, .040), .8, Sheen_Weight=.3, Sheen_Tint=(.5, .9, .5)), tapis_souris=S_('tapis_souris', (.20, .014, .022), .95, Sheen_Weight=.4), voile=S_('voile_n', (.72, .62, .44), .85, Sheen_Weight=.2), drap=S_('drap_n', (.52, .47, .38), .92, Sheen_Weight=.25), papier=S_('papier_n', (.80, .72, .54), .9), papier_or=L_('papier_or', (.95, .62, .22), (.55, .28, .08), rug=.30),
             ivoire=S_('ivoire', (.78, .70, .54), .28, Coat_Weight=.4), noir=S_('noir_n', (.012, .010, .010), .35), peau=S_('peau', (.72, .58, .40), .6), chocolat=S_('chocolat', (.060, .020, .008), .32, Coat_Weight=.3), fromage=S_('fromage', (.85, .52, .10), .55), galet=calcaire('galet_n', (.10, .105, .11), (.36, .34, .31), .6, .55), corde_or=MA.lueur('corde_or', (1., .62, .20), .9), nacre=S_('nacre_n', (.80, .74, .76), .16, Coat_Weight=1., Coat_Roughness=.05, Thin_Film_Thickness=420.),
             cristal=verre_teinte('cristal_n', (.93, .96, .97)), lentille=verre_teinte('lentille_n', (.80, .95, 1.), .05), prisme=verre_teinte('prisme_n', (.86, .96, 1.), .06), verre_l=verre_teinte('verre_l', (1., .78, .45), .10), verre_f=SO.m_vitre('verre_nef'), onde=tube_de_verre('onde', .9 if not reve else 2.4), fil_or=MA.lueur('fil_or', (1., .56, .16), 1.7 if not reve else 4.), rosace=vitrail_('rosace_n', os.path.join(MATD, 'rosace.png'), 2.8, True), lancette=vitrail_('lancette_n', os.path.join(MATD, 'lancette.png'), .95, rep='REPEAT'), lancette_=S_('toile_n', (.10, .12, .16), .6))
    for i, c in enumerate(((.55, .85, 1.), (.75, .6, 1.), (.55, 1., .8))): M['eau%d' % i] = verre_teinte('eau%d' % i, c, .05)
    for i, c in enumerate(((1., .06, .04), (1., .45, .03), (1., .85, .10), (.08, .8, .2), (.05, .35, 1.), (.55, .08, .9))): M['gel%d' % i] = verre_teinte('gel%d' % i, c, .12)
    M['cire'] = MA.cire('cire', .5); M['miroir_r'] = S_('miroir_r', (.86, .88, .94), .012, Metallic=1.)
    for i, c in enumerate(('saphir', 'rubis', 'or_', 'turquoise', 'rose', 'violet')): M['eclat%d' % i] = verre_teinte('eclat%d' % i, tuple(CO.C_[c] * .8 + .15), 1.1)
    if reve: M['dalle_sol'] = MA.carreau('dalle_reve', (.030, .034, .050), (.070, .078, .105), (.02, .02, .03), .045)
    if argile:
        g = S_('argile', (.34, .33, .31), .75); garde = ('verre_f', 'rosace', 'lancette', 'cire', 'fond_dore', 'onde', 'fil_or', 'vitrail', 'cristal', 'verre_l'); M = {k: (m if k in garde or k.startswith(('eau', 'gel')) else g) for k, m in M.items()}
    return M
GROUPE = dict(vitrail='bougies', cire='bougies', fond_dore='bougies', onde='lampe', fil_or='lampe', lentille='lampe', prisme='lampe', lancette='sable', corde_or='bougies', verre_l='bougies', **{'gel%d' % i: 'lampe' for i in range(6)}, **{'eau%d' % i: 'bougies' for i in range(3)}, **{'eclat%d' % i: 'sable' for i in range(6)})

def uvplan(nom, R, c, v, uv, mat, lg):
    """Plaque plane (contour c dans le repère R) avec coordonnées d'image uv(x, z)."""
    import bpy
    from mathutils.geometry import tessellate_polygon
    from mathutils import Vector
    c = np.asarray(c, float); T = tessellate_polygon([[Vector((x, y, 0)) for x, y in c]]); P = gauchir(R(c[:, 0], c[:, 1], v)); me = bpy.data.meshes.new(nom); me.from_pydata(P.tolist(), [], [tuple(t) for t in T]); q = np.array([uv(*c[i]) for t in T for i in t], 'f4'); l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', q.ravel()); me.materials.append(mat); o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); o['mat'] = nom; o.lightgroup = lg; return o
def disque_rosace(mat):
    """Le verre de la rosace, gauchi comme son réseau de pierre."""
    import bpy
    na, nr = 144, 24; a = np.arange(na) * TAU_ / na; r_ = np.linspace(0, 1, nr + 1)[1:]; X = np.r_[0, (r_[:, None] * np.cos(a)).ravel()]; Z = np.r_[0, (r_[:, None] * np.sin(a)).ravel()]; P = gauchir(RC + np.c_[X * RR, np.full(len(X), .24), Z * RR]); F = [(0, 1 + i, 1 + (i + 1) % na) for i in range(na)] + [(1 + k * na + i, 1 + (k + 1) * na + i, 1 + (k + 1) * na + (i + 1) % na, 1 + k * na + (i + 1) % na) for k in range(nr - 1) for i in range(na)]
    me = bpy.data.meshes.new('rosace'); me.from_pydata(P.tolist(), [], F); q = np.array([(.5 + X[i] / 2, .5 + Z[i] / 2) for f in F for i in f], 'f4'); l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', q.ravel()); me.materials.append(mat); o = bpy.data.objects.new('rosace', me); bpy.context.scene.collection.objects.link(o); o['mat'] = 'rosace'; o['vif'] = 'kaleidoscope'; o.lightgroup = 'sable'; return o
def vitres(h, M):
    out = []
    for q in h.verres:
        if q[0] == 'rosace': o = disque_rosace(M['rosace']) if M else None
        else: R, c, u, z, w, hh, v, j = q; p = w / j; o = uvplan('lancette', R, c, v, lambda x, y: ((x - (u - w / 2)) / p, (y - z) / (4.5 * p) + .07), M['lancette'], 'sable') if M else None
        if o is not None: out.append(o); o.visible_diffuse = False if q[0] == 'rosace' else True
    return out

def fondre(R):
    """Un seul maillage par meuble : deux cents fauteuils n'en font que quelques-uns."""
    import bpy
    bpy.context.view_layer.update(); I = R.matrix_world.inverted(); L = [o for o in R.children_recursive if o.type == 'MESH']; autres = [o for o in R.children_recursive if o.type not in ('MESH', 'EMPTY')]
    bpy.ops.object.select_all(action='DESELECT'); vus = set()
    for o in L:
        if o.data.users > 1 or o.data.name in vus: o.data = o.data.copy()
        vus.add(o.data.name); W = I @ o.matrix_world; o.parent = None; o.matrix_world = W; o.select_set(True)
    a = L[0]; bpy.context.view_layer.objects.active = a; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join()
    for o in list(R.children_recursive):
        if o is not a and o not in autres: bpy.data.objects.remove(o)
    a.parent = R; a.matrix_parent_inverse.identity(); a.matrix_basis.identity(); return R
VELOURS = (('rouge', (.34, .012, .020)), ('grenat', (.20, .006, .030)), ('nuit', (.018, .050, .16)), ('sapin', (.020, .095, .045)), ('ocre', (.40, .18, .030)))
def teindre(R, modele):
    import mobilier as MB, matieres as MA, bpy
    if modele == 4: v = bpy.data.materials.get('raye_n') or (lambda n: (n.p(Base_Color=n.mele(n.math('LESS_THAN', n.math('FRACT', n.math('MULTIPLY', n('SeparateXYZ', 0, Vector=n('TexCoord', 3)), 11.)), .5), (.34, .014, .022), (.55, .38, .16)), Roughness=.8, Sheen_Weight=.5), n.m)[1])(MA.N('raye_n'))
    else: v = MB._velours_rase('nef_' + VELOURS[modele % 5][0], VELOURS[modele % 5][1])
    for o in R.children_recursive:
        if o.type == 'MESH':
            for i, m in enumerate(o.data.materials):
                if m and ('tissu' in m.name or 'velours' in m.name): o.data.materials[i] = v
    return R
def fauteuil_nef(modele=0, fondu=True):
    import mobilier as MB, bpy
    R = teindre(MB.fauteuil_theatre(graine=104 + modele), modele) if modele < 5 else MB.chaise(modele={5: 3, 6: 7, 7: 2}[modele], graine=105 + modele)
    if modele < 5:
        for o in R.children_recursive:
            if o.type == 'MESH' and modele in (1, 3): o.data = o.data.copy(); [setattr(v.co, 'z', v.co.z + max(0., v.co.z - .62) * (.22 if modele == 1 else -.10)) for v in o.data.vertices] if o.parent is R and o.location.length < 1e-6 else None      # dossiers plus hauts, plus bas
    return fondre(R) if fondu else R
def _sur(R, r, p, az=0., k=1., rot=None):
    r.parent = R; r.location = p; r.rotation_mode = 'XYZ'; r.rotation_euler = rot or (0, 0, -math.radians(az)); r.scale = (k,) * 3; return r
def fauteuil_girafe():
    """Trois mètres, une échelle pour la politesse."""
    import mobilier as MB, objets as O, bpy
    R = O._racine('fauteuil_girafe'); _sur(R, fauteuil_nef(4), (0, 0, 2.02)); b = MB.M.bois('miel', 'z')
    for sx in (-1, 1):
        for sy in (-1, 1): O._tour(R, b, [(.030, 0), (.055, .05), (.035, .12), (.030, .60), (.050, .66), (.032, .74), (.030, 1.40), (.052, 1.48), (.034, 1.56), (.045, 1.95), (.045, 2.06)], 16, (sx * .30, sy * .22, 0), rot=(sy * .05, -sx * .05, 0), nom='patte')
    for z in (.55, 1.25): [O._boite(R, b, (.66, .04, .05), (0, sy * (.24 + .02 * (2 - z)), z), .008) for sy in (-1, 1)]
    for z in (.3, .62, .94, 1.26, 1.58, 1.9): O._boite(R, b, (.34, .05, .03), (0, -.30 - .05 * (2 - z), z), .006)
    return R
def canape_elephant():
    """Le canapé a pris la forme d'un très gros habitué."""
    import mobilier as MB, bpy
    R = MB.canape(couleur=(.10, .030, .060), longueur=2.15); bpy.context.view_layer.update(); I = R.matrix_world.inverted()
    for o in R.children_recursive:
        if o.type != 'MESH': continue
        o.data = o.data.copy() if o.data.users > 1 else o.data; W = I @ o.matrix_world; J = W.inverted()
        for v in o.data.vertices: p = W @ v.co; d = .17 * math.exp(-(p.x / .62) ** 2) * min(1., max(0., (p.z - .10) / .25)); p.z -= d; p.y += .05 * math.exp(-(p.x / .5) ** 2) * max(0, p.z - .5); v.co = J @ p
    return R
def fauteuil_poisson():
    """Une place au premier rang, avec sa loge de verre."""
    import objets as O, mobilier as MB, matieres as MA, bpy
    R = O._racine('fauteuil_poisson'); _sur(R, fauteuil_nef(2), (0, 0, 0)); v = bpy.data.materials.get('cristal_n') or MA.verre_mince('cristal_n'); e = bpy.data.materials.get('eau0') or v; z = .50
    o = O._tour(R, v, [(.07, 0), (.12, .02), (.155, .09), (.160, .14), (.145, .20), (.110, .245), (.118, .262)], 40, (0, -.04, z), nom='bocal', fond=False); w = O._tour(R, e, [(.001, .01), (.11, .02), (.148, .09), (.154, .14), (.140, .195), (.001, .196)], 40, (0, -.04, z), nom='eau')
    g = O._tour(R, MA.simple('gravier', (.35, .22, .12), .9), [(.001, .012), (.105, .020), (.110, .032), (.001, .045)], 30, (0, -.04, z), nom='gravier')
    for q in (o, w): q.visible_shadow = False
    return R
def fauteuil_dormeur():
    """Quelqu'un est déjà venu, avec son oreiller."""
    import salon_outils as SO, objets as O
    R = O._racine('fauteuil_dormeur'); _sur(R, fauteuil_nef(3), (0, 0, 0)); _sur(R, SO.coussin_brode(2, .44, 3, 1.15), (.03, .02, .50)); _sur(R, SO.plaid(2, .55, .70), (-.33, .0, .66), 90); return R
def fauteuil_parapluie():
    import objets as O
    R = O._racine('fauteuil_parapluie'); _sur(R, fauteuil_nef(0), (0, 0, 0))
    try: _sur(R, HL.merveille('f-parapluie-neige'), (0., .10, .55), 20, .9)
    except Exception as e: print('parapluie', repr(e))
    return R
def fauteuil_chauve_souris():
    """Vissé à la voûte, la tête en bas : la meilleure place. Les chaussons attendent à côté."""
    import objets as O, salon_outils as SO
    R = O._racine('fauteuil_chauve_souris'); q = O._racine('envers'); _sur(R, q, (0, 0, 0), rot=(PI, 0, 0)); _sur(q, fauteuil_nef(1), (0, 0, .02), k=1.25); _sur(q, SO.pantoufles(2), (.78, -.35, .03), 40, 1.2); return R

def construire(reve=False, lod=0, argile=False, lumiere=True):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    h = Nef(reve, lod); h.batir(); M = None if lod else matieres_nef(argile, reve); h.M = M; h.obs = h.f.objets(M, prefixe='nef')
    for nom, g in h.vifs.items():
        L = g.objets(M, prefixe='vif-' + nom); h.obs += L
        for o in L: o['vif'] = nom
    for o in h.obs:
        o.lightgroup = GROUPE.get(o['mat'], '')
        if o['mat'] in ('verre_f', 'cristal', 'lentille', 'verre_l', 'onde', 'fil_or', 'corde_or', 'prisme') or o['mat'].startswith(('eau', 'gel', 'eclat')): o.visible_shadow = False
        if o['mat'] in ('verre_f', 'verre_l', 'cristal'): o.visible_diffuse = False
    if not lod: h.obs += vitres(h, M)
    poser(h)
    if lumiere and not lod: lumieres(h)
    return h
def poser(h):
    """Pose les meubles (les semblables partagent leurs maillages) et relève les flammes."""
    import bpy, objets as O, mobilier as MB, mobilier2 as MB2, salon_outils as SO
    cache = {}; vus = {}; moi = globals()
    for nom, p, az, tordu, k in h.objets:
        k = dict(k); grand = k.pop('grand', 1.); vues = k.pop('vues', ''); penche = k.pop('penche', None); vus[nom] = vus.get(nom, 0) + 1
        if 'graine' not in k and nom in ('applique', 'bougie', 'livres', 'lustre_pampilles'): k['graine'] = 20 + vus[nom] % 3
        if 'image' in k: import salon; k['image'] = salon.img(k['image'])
        cle = (nom, tuple(sorted((a, str(b)) for a, b in k.items()))); q = gauchir(p) if tordu else p; rz = -math.radians(az)
        try:
            if cle in cache: r = O.copier(cache[cle], tuple(q), rz, grand)
            else:
                f = moi.get(nom) if nom.startswith(('fauteuil_', 'canape_')) else None; r = HL.merveille(**k) if nom == 'merveille' else f(**k) if f else getattr(next(m for m in (SO, O, MB, MB2) if hasattr(m, nom)), nom)(**k)
                if nom == 'lustre_pampilles': fondre_lustre(r)
                cache[cle] = r; r.location = q; r.rotation_mode = 'XYZ'; r.rotation_euler = (0, 0, rz); r.scale = (grand,) * 3
        except Exception as e: import traceback; print('objet', nom, k, repr(e), traceback.format_exc()[-500:]); continue
        r['bibelot'] = k.get('ident', nom)
        if penche: r.rotation_mode = 'XYZ'; r.rotation_euler = (penche[0], penche[1], rz)
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o.type == 'EMPTY' and o.name.startswith('flamme'): h.flammes.append(dict(p=np.array(o.matrix_world.translation), t=float(o.get('taille', .05)) * o.matrix_world.to_scale()[2], g=o.get('groupe', 'bougies'), w=None))
        elif o.type == 'MESH' and not o.lightgroup and not h.lod and o not in h.obs and any(m and HL.brille(m) for m in o.data.materials): o.lightgroup = 'bougies'
def fondre_lustre(R):
    """Les centaines de pampilles en un maillage ; flammes et lampes restent."""
    import bpy
    garde = [(o, o.matrix_world.copy()) for o in R.children_recursive if o.type in ('EMPTY', 'LIGHT')]
    bpy.context.view_layer.update(); I = R.matrix_world.inverted(); garde = [(o, I @ o.matrix_world) for o in R.children_recursive if o.type in ('EMPTY', 'LIGHT')]
    for o, W in garde: o.parent = None
    fondre(R)
    for o, W in garde: o.parent = R; o.matrix_parent_inverse.identity(); o.matrix_basis = W

REG = dict(rosace=5e5, rosace_ev=5.05, halo=230., verriere=26., bougie=15., applique=17., lustre=18., cierge=13., baie=17., dehors=1.25, loge=16., arc=3200., rayon=900., onde=45., secret=26., coulisse=90., lyre=230., navire=190., monde=.006)
def lumieres(h, reg=None):
    import bpy
    from mathutils import Vector
    r = dict(REG, **(reg or {})); s = bpy.context.scene; vl = s.view_layers[0]; L = HL.lampe; rv = h.reve
    for g in ('nuit', 'bougies', 'sable', 'lampe'): vl.lightgroups.add(name=g)
    for o in list(s.objects):
        if o.type == 'LIGHT':
            o.visible_camera = False; ra = o
            while ra.parent: ra = ra.parent
            b = ra.get('bibelot', ''); k = r['lustre'] * ra.scale[0] ** 2 if 'lustre' in b else r['applique']; o.data.energy = k; o.data.shadow_soft_size = .04; o.data.color = (1., .47, .13); o.lightgroup = 'bougies'
    for f in h.flammes:       # bougies de la forge : une lampe par flamme, sauf les figurantes
        if f['w']: L('bougies_c', 'POINT', gauchir(f['p'] + A(0, 0, .02)), r['cierge'] * f['w'], (1., .47, .13), 'bougies', shadow_soft_size=.03)
    d = RC - CO.SOLEIL; q = L('sable_rosace', 'SPOT', CO.SOLEIL, r['rosace'], (1., .93, .84), 'sable', d, spot_size=math.radians(11.2), spot_blend=.05, shadow_soft_size=.32, exposure=r['rosace_ev']); q.visible_glossy = False
    for k, (y, z, e, c) in enumerate(((25.2, 11.2, 1., (.72, .42, 1.)), (25.0, 8.4, .6, (1., .52, .40)))): o = L('sable_halo%d' % k, 'AREA', (0, y, z), r['halo'] * e, c, 'sable', (0, -1, -.16), shape='DISK', size=7.); o.visible_glossy = False
    for f in h.feux:
        t = f['type']
        if t == 'nuit': R = f['R']; o = L('nuit', 'AREA', R(f['u'], f['z'], .46), r['baie'] * f['w'] * f['h'], (.12, .44, .95), 'nuit', -R.n + A(0, 0, -.35), shape='RECTANGLE', size=f['w'] * .8, size_y=f['h'] * .75); o.visible_glossy = False
        elif t == 'vitrail': R = f['R']; o = L('sable_v', 'AREA', R(f['u'], f['z'], .30), r['verriere'] * f['w'] * f['h'] * .3, (.55, .62, 1.), 'sable', -R.n + A(0, 0, -.3), shape='RECTANGLE', size=f['w'] * .7, size_y=f['h'] * .7); o.visible_glossy = False
        elif t == 'loge': L('bougies_loge', 'POINT', f['p'], r['loge'], (1., .48, .16), 'bougies', shadow_soft_size=.12)
        elif t == 'coulisse': L('bougies_coulisse', 'POINT', f['p'], r['coulisse'], (1., .56, .24), 'bougies', shadow_soft_size=.25)
        elif t == 'secret': L('bougies_secret', 'POINT', f['p'], r['secret'], (1., .62, .26), 'bougies', shadow_soft_size=.06)
        elif t == 'onde': L('lampe_onde', 'POINT', f['p'], r['onde'], (.18, .80, 1.), 'lampe', shadow_soft_size=.35); [L('lampe_onde%d' % i, 'POINT', c, r['onde'] * .35, (.25, .85, 1.) if i % 2 else (1., .70, .30), 'lampe', shadow_soft_size=.9) for i, (c, R0) in enumerate(h.onde) if i in (2, 4, 7)]
        elif t == 'projecteur':
            P, Q = CO.PROJ, CO.PRISME; u = unit(Q - P); L('lampe_rayon', 'SPOT', P + u * .16, r['rayon'], (1., .95, .85), 'lampe', u, spot_size=math.radians(4.2), spot_blend=.5, shadow_soft_size=.05); L('lampe_coeur', 'POINT', P - u * .25, 30., (1., .85, .6), 'lampe', shadow_soft_size=.1)
            for a, c in CO.EVENTAIL:
                for e in (4, 13, 22): b = math.radians(a); c_ = CO.lin(c); ar = L('lampe_arc', 'SPOT', Q + A(math.sin(b), math.cos(b), 0) * .30, r['arc'] * (1 if c != '#2a50ff' else 1.8), tuple(c_ / max(c_)), 'lampe', (math.sin(b) * math.cos(math.radians(e)), math.cos(b) * math.cos(math.radians(e)), math.sin(math.radians(e))), spot_size=math.radians(7.5), spot_blend=.5, shadow_soft_size=.05); ar.visible_glossy = c in ('#ff2a1a', '#28d84a', '#2a50ff')
    for i in (20, 60, 105): L('lampe_sillage', 'POINT', h.sillage[i], 22., (1., .58, .18), 'lampe', shadow_soft_size=.6)
    L('bougies_navire', 'POINT', CO.NAVIRE + A(-1.9, -3.0, -2.2), r['navire'], (1., .58, .24), 'bougies', shadow_soft_size=.4); L('bougies_lyre', 'AREA', (3.6, 14.2, 4.6), r['lyre'], (1., .62, .30), 'bougies', (.88, .46, .14), shape='DISK', size=.9)
    dehors(h, r['dehors'])
def dehors(h, force):
    """La mer vide et le ciel étoilé, tendus sur l'horizon d'ouest (peinture du salon) ; n'éclaire pas : les lampes des baies le font."""
    import bpy, matieres as MA, salon
    f = salon.img('mer-salon.png'); s = bpy.context.scene; w = bpy.data.worlds.new('dehors'); s.world = w; w.use_nodes = True; w.lightgroup = 'nuit'
    if not f: b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.03, .12, .30, 1); b.inputs[1].default_value = .3; return
    n = MA.N.__new__(MA.N); n.t = w.node_tree; n.m = None; out = n.t.nodes['World Output']; d = n('TexCoord', 0); X, Y, Z = (n('SeparateXYZ', i, Vector=d) for i in range(3)); c_, s_ = math.cos(math.radians(245)), math.sin(math.radians(245)); u_ = n.math('ADD', n.math('MULTIPLY', X, c_), n.math('MULTIPLY', Y, -s_)); v_ = n.math('ADD', n.math('MULTIPLY', X, s_), n.math('MULTIPLY', Y, c_)); az = n.math('ARCTAN2', u_, v_); el = n.math('ARCSINE', Z); K = 1 / math.radians(130); m_ = math.radians(20) if h.reve else 0.
    im = bpy.data.images.load(f, check_existing=True); tx = n('TexImage', _image=im, _extension='MIRROR', Vector=n('CombineXYZ', X=n.math('ADD', .5, n.math('MULTIPLY', az, K)), Y=n.math('ADD', .3275 - m_ * K * 1.5, n.math('MULTIPLY', el, K * 1.5)))); vo = n('TexVoronoi', Vector=d, Scale=95.); al = n('TexWhiteNoise', 0, Vector=n('TexVoronoi', 2, Vector=d, Scale=95.)); et = n.math('MULTIPLY', n.math('MULTIPLY', n.rampe(vo, (.05, 1), (.16, 0)), n.rampe(al, (.80, 0), (1., 1))), n.rampe(n.math('SUBTRACT', Z, math.sin(m_)), (.02, 0), (.12, 1)))
    cam = n('LightPath', 0); gl = n('LightPath', 3); e = n('Background', Color=n.mele(et, tx, (2.2, 2.5, 2.8), 'ADD'), Strength=n.math('ADD', n.math('MULTIPLY', cam, force), n.math('MULTIPLY', gl, force * .5))); n.t.links.new(e, out.inputs[0])

# ==================================================================== lancement (par bl.sh)
def camera(vue, pano=True, fov=None, pos=None, az=None, el=None):
    HL.VUES[vue] = VUES[vue]; return HL.camera(vue, pano, fov or 2 * VUES[vue]['champ'], pos, az, el)
def principal():
    opt = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
    import bpy, tempfile
    T = os.environ.get('CATHEDRALE_TRAVAIL', os.path.join(tempfile.gettempdir(), 'cathedrale')); os.makedirs(T, exist_ok=True); t0 = time.time(); dit = lambda *a: print(f'[{time.time() - t0:6.1f}s]', *a, flush=True); reve = 'reve' in opt
    def racine(o):
        while o.parent: o = o.parent
        return o
    def scene():
        b = f"{T}/cathedrale{'-reve' if reve else ''}{'-argile' if 'argile' in opt else ''}.blend"
        if 'rebatir' in opt or not os.path.exists(b):
            h = construire(reve, 0, 'argile' in opt); s = bpy.context.scene; dit('bâti', sum(h.f.compte().values()), 'triangles d’architecture', len(h.flammes), 'flammes', sum(1 for o in s.objects if o.type == 'LIGHT'), 'lampes', len(s.objects), 'objets'); tr = {}; vu = set()
            for o in s.objects:
                if o.type == 'MESH' and o.data.name not in vu: vu.add(o.data.name); o.data.calc_loop_triangles(); k = racine(o).get('bibelot', 'nef'); tr[k] = tr.get(k, 0) + len(o.data.loop_triangles)
            dit('triangles uniques', sum(tr.values()), sorted(tr.items(), key=lambda x: -x[1])[:14]); s['flammes'] = json.dumps([dict(p=[round(float(x), 4) for x in gauchir(f['p']) if True] if f['w'] is not None else [round(float(x), 4) for x in f['p']], t=round(f['t'], 4), g=f['g']) for f in h.flammes])
            if 'moules' in opt: moules(opt['moules'], racine)
            bpy.ops.wm.save_as_mainfile(filepath=b, compress=False); dit('enregistré')
        else:
            bpy.ops.wm.open_mainfile(filepath=b); dit('rouvert')
            for o in bpy.context.scene.objects:
                if o.get('mat') == 'onde' and o.data.materials[0].name == 'onde': o.data.materials[0] = tube_de_verre('onde_2', 2.4 if reve else .9)      # scène bâtie avant ce verre
        return bpy.context.scene
    def cycles(s, l, h, e, t=0, seuil=.04):
        s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = e; c.time_limit = t; c.use_adaptive_sampling = bool(t); c.adaptive_threshold = seuil; c.use_denoising = False; c.max_bounces = 9 if reve else 6; c.diffuse_bounces = 3; c.glossy_bounces = 7 if reve else 3; c.transmission_bounces = 6; c.transparent_max_bounces = 32; c.caustics_reflective = c.caustics_refractive = False
        c.sample_clamp_indirect = 4.; c.sample_clamp_direct = 0.; c.blur_glossy = .6; c.use_light_tree = True; s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = l, h, 100; s.render.use_persistent_data = True; s.view_settings.view_transform = 'AgX'
    def passes(s, f):
        v = s.view_layers[0]; v.use_pass_mist = True; v.cycles.denoising_store_passes = True; w = s.world.mist_settings; w.start, w.depth, w.falloff = 0., 40., 'LINEAR'; i = s.render.image_settings; i.media_type = 'MULTI_LAYER_IMAGE'; i.file_format = 'OPEN_EXR_MULTILAYER'; i.color_depth = '16'; i.exr_codec = 'ZIP'; s.render.filepath = f
    def choisir(s):
        """--sans=<expérience> (ou `tout`) : ce qu'elle anime disparaît de l'image ; le verre de la rosace continue d'éclairer."""
        x = opt.get('sans', '').split(',')
        for o in s.objects:
            if 'vif' in o:
                v = not (o['vif'] in x or 'tout' in x)
                if o.get('mat') == 'rosace': o.visible_camera = o.visible_glossy = v
                else: o.hide_render = not v
    def temoins(s):
        """Flammes de juge, pour les aperçus (dans l'appareil elles sont vivantes)."""
        import matieres
        m = matieres.lueur('flamme_ap', (1., .55, .16), 22.); f = Forge(0)
        for q in json.loads(s['flammes']): r = q['t'] * .24; f.tourne('f', q['p'], [(.001, 0), (r * .8, r * .7), (r, r * 1.5), (r * .6, r * 3), (.001, r * 4.6)], 8)
        for o in f.objets(dict(f=m), False, 'ap'): o.visible_diffuse = o.visible_shadow = False
    if 'apercu' in opt:
        s = scene(); l = int(opt.get('l', 640)); cycles(s, l, int(l * .5625), int(opt.get('e', 24)), float(opt.get('t', 45)))
        choisir(s)
        if 'nu' not in opt: temoins(s)
        for v in opt['apercu'].split(','):
            if v not in VUES: continue
            camera(v, 'pano' in opt, *[([float(x) for x in opt[k].split(',')] if k == 'pos' else float(opt[k])) if k in opt else None for k in ('fov', 'pos', 'az', 'el')]); passes(s, opt.get('sortie', f'{T}/ap-%s.exr').replace('%s', v)); bpy.ops.render.render(write_still=True); dit('écrit', v)
    L_ = [x for x in opt.get('vue', '').split(',') if x]
    for v in L_:      # toutes les passes de chaque vue, dans un seul lancement ; reprenable
        s = scene() if v == L_[0] else bpy.context.scene; l = int(opt.get('l', 2048)); n, e = int(opt.get('n', 2)), int(opt.get('e', 8)); cycles(s, l, round(l * 2294 / 4096), e); camera(v, True); choisir(s); d = f'{T}/exr'; os.makedirs(d, exist_ok=True); sc = ('cathedrale-reve' if reve else 'cathedrale') + ('-sans' if 'sans' in opt else '')
        for g in range(n):
            f = f'{d}/{sc}-{v}-{l}-{g:02d}.exr'
            if os.path.exists(f): continue
            s.cycles.seed = g * 7919 + 1; q = f'{d}/encours-{os.getpid()}.exr'; passes(s, q); c0 = time.process_time(); bpy.ops.render.render(write_still=True); os.replace(q, f); dit('écrit', f, 'processeur', round(time.process_time() - c0), 's')
        dit('complet', v)
    if 'env' in opt:      # tour complet, du milieu de l'allée : reflets de la brique
        s = scene(); cycles(s, 1024, 512, int(opt.get('e', 32))); choisir(s); q = camera('nef', True); q.location = (0, 4, 2.6); q.rotation_euler = (PI / 2, 0, 0); k = q.data; k.longitude_min, k.longitude_max, k.latitude_min, k.latitude_max = -PI, PI, -PI / 2, PI / 2; passes(s, opt['env']); bpy.ops.render.render(write_still=True); dit('écrit env')
    if 'calques' in opt:      # poste d'une expérience : l'image sans ce qu'elle anime (3:2, de face), puis le masque de ce qui se voit d'elle
        v, nom = opt['calques'].split(':'); opt['sans'] = nom; s = scene(); l = int(opt.get('l', 1536)); cycles(s, l, l * 2 // 3, int(opt.get('e', 24))); choisir(s); camera(v, False); d = opt['dossier']; os.makedirs(d, exist_ok=True); passes(s, f'{d}/{v}.exr'); bpy.ops.render.render(write_still=True); dit('écrit', v); masque(s, nom, f'{d}/{v}-masque.png'); dit('masque')
    if 'geometrie' in opt: geometrie(opt['geometrie'], int(opt.get('tri', 900000)), dit, reve)
def masque(s, nom, f):
    """Blanc là où se voit ce que l'expérience anime, noir partout où le décor passe devant."""
    import bpy, matieres as MA
    k = MA.N('noir_m'); k.t.links.new(k('Emission', Color=(0, 0, 0), Strength=0.), k.sortie.inputs[0]); b = MA.lueur('blanc_m', (1, 1, 1), 1.); s.world = None
    for o in s.objects:
        if o.type == 'LIGHT' or o.get('mat') in ('verre_f', 'verre_l', 'cristal'): o.hide_render = True
        elif o.type == 'MESH':
            x = o.get('vif') == nom
            if x: o.hide_render = False; o.visible_camera = True
            for i in range(len(o.data.materials)): o.data.materials[i] = b if x else k.m
    s.cycles.max_bounces = 0; s.cycles.samples = 32; s.view_settings.view_transform = 'Raw'; v = s.view_layers[0]; v.use_pass_mist = False; i = s.render.image_settings; i.media_type = 'IMAGE'; i.file_format = 'PNG'; i.color_mode = 'BW'; i.color_depth = '8'; s.render.filepath = f; bpy.ops.render.render(write_still=True)
def moules(d, racine):
    """Les meubles, une fois chacun, pour la maquette sans Blender (Q/outils/ap.py)."""
    import bpy
    os.makedirs(d, exist_ok=True); fait = set()
    for R in [o for o in bpy.context.scene.objects if o.parent is None and 'bibelot' in o]:
        b = R['bibelot']; 
        if b in fait: continue
        fait.add(b); I = np.linalg.inv(np.array(R.matrix_world)); V, C = [], []
        for o in R.children_recursive:
            if o.type != 'MESH' or o.hide_render: continue
            me = o.data; me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', v); t = np.empty(len(me.loop_triangles) * 3, 'i4'); me.loop_triangles.foreach_get('vertices', t); mi = np.empty(len(me.loop_triangles), 'i4'); me.loop_triangles.foreach_get('material_index', mi); W = I @ np.array(o.matrix_world); v = v.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]; V.append(v[t]); col = np.array([(lambda m: tuple(m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value[:3]) if m and m.node_tree and 'Principled BSDF' in m.node_tree.nodes else (.6, .4, .3))(m) for m in me.materials] or [(.6, .4, .3)]); C.append(np.clip(col[np.minimum(mi, len(col) - 1)], .05, .9))
        if V: np.savez_compressed(f"{d}/{'merveille-' if b in HL._CAT else ''}{b}.npz", t=np.vstack(V).astype('f4'), c=np.vstack(C).astype('f4'))

# cercles de sable : où l'on pose le pied ; d'où l'on va où (aller et retour, cinq au plus)
PIEDS = dict(seuil=(5.0, 2.6, .02), nef=(.1, -8.6, .02), ras=(-.75, 9.6, .02), scene=(1.75, 18.9, 1.07), orgue=(4.6, 16.4, 1.07), hauteurs=(3.3, -7.2, 11.6), rosace=(-2.7, 24.9, 4.95), verre=(0., 24.9, 4.95), onde=(-3.1, 8.2, .02), prisme=(-7.3, 6.9, .02), sillage=(4.0, -.6, 5.6), pupitre=(1.5, 15.75, 1.07), loge=(-7.35, 13.05, 3.4))
LIENS = [('seuil', 'nef'), ('seuil', 'onde'), ('seuil', 'ras'), ('seuil', 'sillage'), ('nef', 'ras'), ('nef', 'hauteurs'), ('nef', 'prisme'), ('ras', 'onde'), ('ras', 'pupitre'), ('ras', 'prisme'), ('pupitre', 'scene'), ('pupitre', 'orgue'), ('pupitre', 'loge'), ('scene', 'orgue'), ('scene', 'rosace'), ('scene', 'onde'), ('orgue', 'loge'), ('orgue', 'rosace'), ('verre', 'rosace'), ('verre', 'scene'), ('verre', 'nef'), ('loge', 'prisme'), ('loge', 'rosace'), ('hauteurs', 'sillage'), ('hauteurs', 'rosace'), ('sillage', 'onde')]
# quand l'endroit ne se voit pas, le cercle se pose sur le chemin : (écart d'azimut, hauteur depuis le centre du cadre, distance)
PASSAGES = {('seuil', 'nef'): (-42, 2, 9.0), ('seuil', 'ras'): (-18, -24, 3.0), ('seuil', 'sillage'): (-42, 22, 9.0), ('nef', 'seuil'): (23, -20, 4.9), ('nef', 'ras'): (-1, -20, 9.0), ('nef', 'hauteurs'): (35, 18, 9.0), ('nef', 'prisme'): (-25, -18, 7.6), ('ras', 'seuil'): (42, 6, 9.0), ('ras', 'nef'): (42, 18, 6.3), ('ras', 'onde'): (-42, -2, 7.3), ('ras', 'pupitre'): (6, -8, 4.4), ('ras', 'prisme'): (-42, 10, 9.0), ('scene', 'rosace'): (44, 14, 9.0), ('scene', 'verre'): (38, 24, 9.0), ('orgue', 'pupitre'): (43, -25, 9.0), ('orgue', 'scene'): (35, -17, 9.0), ('orgue', 'loge'): (43, 13, 9.0), ('orgue', 'rosace'): (-43, 23, 8.2), ('hauteurs', 'nef'): (-25, -25, 9.0), ('hauteurs', 'rosace'): (13, 7, 9.0), ('rosace', 'scene'): (42, -24, 9.0), ('rosace', 'orgue'): (34, -16, 7.5), ('rosace', 'verre'): (20, -24, 6.1), ('rosace', 'loge'): (-42, -18, 4.1), ('rosace', 'hauteurs'): (42, 14, 9.0), ('verre', 'rosace'): (-21, -21, 9.0), ('verre', 'scene'): (39, -21, 9.0), ('verre', 'nef'): (31, -13, 9.0), ('onde', 'seuil'): (36, -14, 7.3), ('onde', 'ras'): (-24, -22, 6.4), ('onde', 'scene'): (-40, -6, 9.0), ('onde', 'sillage'): (40, 14, 9.0), ('prisme', 'nef'): (41, -7, 9.0), ('prisme', 'loge'): (-39, 1, 5.6), ('sillage', 'seuil'): (42, -24, 7.1), ('sillage', 'hauteurs'): (-42, 22, 9.0), ('sillage', 'onde'): (-8, -24, 9.0), ('pupitre', 'ras'): (-42, -14, 5.0), ('pupitre', 'scene'): (42, -20, 3.0), ('pupitre', 'orgue'): (42, -8, 8.4), ('pupitre', 'loge'): (-42, 8, 9.0), ('loge', 'prisme'): (42, -24, 9.0)}
def voisins(v): return [b if a == v else a for a, b in LIENS if v in (a, b)]
def viser(vue, da, e, d): HL.VUES[vue] = VUES[vue]; return HL.viser(vue, da, e, d)
def cercles(app):
    L = []
    for i, q in PIEDS.items():
        d = [v for v in voisins(i) if (v, i) not in PASSAGES]; L += [dict(vers=i, de=d, pos=app(q))] if d else []; L += [dict(vers=i, de=[v], pos=app(viser(v, *PASSAGES[v, i]))) for v in voisins(i) if (v, i) in PASSAGES]
    return L
def lieux(D, flammes):
    """lieux.json, en repère appareil ; ne demande pas Blender (flammes : [dict(p, t, g)] en repère Blender)."""
    app = lambda p: [round(float(p[0]), 3), round(float(p[2]), 3), round(-float(p[1]), 3)]; T = lambda i, c, r, e, **q: dict(id=i, centre=app(c), rayon=r, etiquette=e, **q); P, N = CO.PROJ, CO.NAVIRE
    J = dict(origine=[-39.5, 0, 0], vues=[dict(id=i, nom=v['nom'], pos=app(v['pos']), az=v['az'], el=v['el'], champ=v['champ'], **(dict(arrivee=list(v['arrivee'])) if 'arrivee' in v else {})) for i, v in VUES.items()], flammes=[dict(p=app(f['p']), t=round(f['t'], 3), g=f['g']) for f in flammes],
             experiences=[T('kaleidoscope', RC, 4.7, 'La rosace'), T('resonance', (4.5, 8.6, 2.55), 1.35, 'L’onde arrêtée'), T('lumiere', P, .6, 'Le projecteur et son prisme'), T('sillage', N, 1.8, 'Le vaisseau-violon'), T('lutherie', (-2.6, 20.6, 2.), 2.6, 'L’orchestre impossible')],
             touches=[T('oiseau-lyre', (6.9, 16.7, 4.5), 1.3, 'Il a entendu une fausse note'), T('tuyau', (7.5, 19.6, 2.2), .75, 'Un tuyau… avec des livres dedans'), T('manivelle', (-4.3, 24.1, 5.9), .6, 'La manivelle de la rosace'), T('nacelle', (3.35, 24.35, 7.7), .9, 'Le laveur de vitraux est parti goûter'), T('souris', (-.1, 8.5, .1), .9, 'Premier rang, réservé'), T('girafe', (-3.7, -5.9, 2.5), .7, 'Réservé (ne pas s’asseoir devant)'), T('elephant', (3.06, 1.25, .6), 1.1, 'Réservé, et on voit par qui'), T('poisson', (-2.38, 5.5, .65), .4, 'Réservé, avec sa loge'), T('dormeur', (1.7, 5.5, .7), .45, 'Il vient pour dormir'), T('chauve-souris', (-2.3, -3.2, 15.2), .8, 'La meilleure place'), T('pantoufles', (.62, 9.3, .08), .3, 'Encore tièdes'), T('chocolats', (-7.2, 13.4, 4.45), .22, 'Il en manque six', de=['loge']), T('exposition', (-7.1, -8., 1.), 1.5, 'Ouverture prochaine'),
                      T('porte-salon', (LX, 2.9, 1.6), 1.2, 'Le salon du feu'), T('porte-tour', (-LX, -12.7, 1.3), 1., 'L’escalier de la tour'), T('grande-porte', (0, YS, 2.4), 2., 'Le public attend dehors')], cercles=cercles(app))
    json.dump(J, open(f'{D}/lieux.json', 'w'), ensure_ascii=False, separators=(',', ':')); return J
def geometrie(D, total, dit, reve=False):
    """decor.glb : toute la nef et ses meubles allégés, positions seules, en repère appareil."""
    import bpy
    from mathutils import Vector
    os.makedirs(D, exist_ok=True); h = construire(reve, 1, False, False); dit('bâti'); tri = lambda me: (me.calc_loop_triangles(), len(me.loop_triangles))[1]; VV, TT, base = [], [], 0
    banc = bpy.data.scenes.new('banc'); etau = bpy.data.objects.new('etau', bpy.data.meshes.new('vide')); banc.collection.objects.link(etau); mod = etau.modifiers.new('d', 'DECIMATE'); garde = {}
    def prendre(o, ratio):
        """Une pièce, allégée une fois pour toutes ses copies, versée au tas."""
        nonlocal base
        ratio = float('%.1g' % ratio) if ratio < 1 else 1; cle = (o.data.name, ratio)
        if cle not in garde:
            me = o.data
            if ratio < 1: etau.data = me; mod.ratio = ratio; banc.view_layers[0].update(); me = etau.evaluated_get(banc.view_layers[0].depsgraph).data
            n = tri(me); v = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', v); t = np.empty(n * 3, 'i4'); me.loop_triangles.foreach_get('vertices', t); garde[cle] = v.reshape(-1, 3).copy(), t.reshape(-1, 3).copy()
        v, t = garde[cle]; M = np.array(o.matrix_world); VV.append(v @ M[:3, :3].T + M[:3, 3]); TT.append(t + base); base += len(v)
    arch = [o for o in h.obs if o['mat'] not in ('fond_dore', 'verre_f', 'verre_l', 'joint')]; obj = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o not in h.obs and not o.hide_render and o.name != 'etau']; V = [np.array(v['pos']) for v in VUES.values()]; na = sum(tri(o.data) for o in arch); taille = {}
    for o in obj: c = np.array([o.matrix_world @ Vector(b) for b in o.bound_box]); m = c.mean(0); taille[o] = np.linalg.norm(np.ptp(c, axis=0)) / max(.5, min(np.linalg.norm(m - v) for v in V))
    gros = [o for o in obj if taille[o] > .012 and not o.name.startswith('meche')]; nb = np.array([tri(o.data) for o in gros]); ta = np.array([taille[o] for o in gros]); k = 2e4; reste = max(150000, total - na); dit('architecture', na, 'objets', len(gros), 'triangles', nb.sum())
    for _ in range(40): k *= min(1.5, max(.5, reste / np.minimum(nb, np.maximum(40, k * ta)).sum()))
    for o in arch: prendre(o, 1)
    for o, n in zip(gros, nb): prendre(o, min(1, max(40, k * taille[o]) / max(n, 1)))
    me = bpy.data.meshes.new('decor'); me.from_pydata(np.vstack(VV), [], np.vstack(TT)); o = bpy.data.objects.new('decor', me); bpy.context.scene.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0015); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.export_scene.gltf(filepath=f'{D}/decor.glb', use_selection=True, export_normals=False, export_texcoords=False, export_materials='NONE', export_yup=True); dit('decor.glb', tri(o.data), 'triangles', os.path.getsize(f'{D}/decor.glb') // 1024, 'Kio')
    fl = [dict(p=gauchir(f['p']) if f['w'] is not None else f['p'], t=f['t'], g=f['g']) for f in h.flammes]; json.dump([dict(p=[float(x) for x in f['p']], t=f['t'], g=f['g']) for f in fl], open(f'{D}/flammes.json', 'w')); J = lieux(D, fl); dit('lieux.json', len(J['flammes']), 'flammes')
if __name__ == '__main__': principal()
