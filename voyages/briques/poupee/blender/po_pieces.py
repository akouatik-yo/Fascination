"""Les petites pièces de la maison de poupée qui n'existent pas encore en grand, rendues comme les pièces du manoir (mêmes matières, mêmes meubles, mêmes lampes).
Chacune est une boîte ouverte, vue bien en face de son ouverture ; son cadre est exactement l'ouverture. Provisoires : le jour où la vraie pièce existe, son rendu prend la place.
Par le lanceur des rendus : po_pieces.py --sortie=<dossier> [--essai] [--seul=cuisine,bains]"""
import sys, os, json, math, time
ICI = os.path.dirname(os.path.abspath(__file__)); M_ = os.path.join(ICI, '..', '..', 'manoir', 'blender'); sys.path.insert(0, M_)
import numpy as np, bpy
from math import pi as PI, cos, sin
import salle_de_jeu as SJ, salle_de_jeu_outils as J, salon as SA, hall as HL, matieres as MA, bibliotheque_outils as BO
from forge import Forge
opt = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
S = opt['sortie']; os.makedirs(S, exist_ok=True); t0 = time.time(); dit = lambda *a: print(f'[{time.time() - t0:6.1f}s]', *a, flush=True)
def A(*p): return np.array(p, float)
AMBRE = (1., .55, .2); NUIT = (.16, .42, .95)

def coque(g, W, H, D, sol, mur, cote=None, plafond='bois', plinthe=True, lattes=False):
    x = W / 2; cote = cote or mur
    if lattes:
        n = int(W / .22)
        for i in range(n): xa = -x + i * W / n; g.boite(('bois_clair', 'bois')[(i * 7 % 3) == 0], (xa + W / n / 2, D / 2, -.03), (W / n - .008, D, .06), .004)
    else: g.quad(sol, (-x, 0, 0), (x, 0, 0), (x, D, 0), (-x, D, 0))
    g.quad(mur, (-x, D, 0), (x, D, 0), (x, D, H), (-x, D, H)); g.quad(cote, (-x, 0, 0), (-x, D, 0), (-x, D, H), (-x, 0, H)); g.quad(cote, (x, D, 0), (x, 0, 0), (x, 0, H), (x, D, H)); g.quad(plafond, (-x, D, H), (x, D, H), (x, 0, H), (-x, 0, H))
    for i in range(4): g.boite('bois', (0, .5 + i * (D - .6) / 3, H - .06), (W, .14, .12), .02)
    if plinthe:
        g.boite('bois', (0, D - .03, .10), (W, .05, .20), .012); g.boite('laiton', (0, D - .05, .92), (W, .035, .04), .008); g.boite('bois', (0, D - .025, .52), (W, .02, .74), .004)
        for i in range(int(W / .5)): g.boite('bois_clair', (-x + .27 + i * .5, D - .04, .52), (.38, .02, .58), .02)
        for s in (-1, 1): g.boite('bois', (s * (x - .025), D / 2, .52), (.04, D, .80), .004); g.boite('laiton', (s * (x - .05), D / 2, .94), (.035, D, .04), .008)

def fenetre(h, x, y, z, w, ht):
    """Une fenêtre en ogive sur la nuit : ciel, étoiles (jamais de lune), meneaux de bois, lueur bleue."""
    g = h.g; t = np.linspace(0, PI, 17); arc = [(x - cos(a) * w / 2, y, z + ht * .65 + sin(a) * ht * .35) for a in t]
    pts = [(x - w / 2, y, z), (x + w / 2, y, z)] + arc[::-1]; g.ajoute('ciel_n', np.array(pts), None, [(0, i, i + 1) for i in range(1, len(pts) - 1)])
    r = np.random.default_rng(int(abs(x * 100)) + 3)
    for i in range(40): g.boule('etoile', (x + r.uniform(-.45, .45) * w, y - .01, z + r.uniform(.12, .85) * ht), r.uniform(.004, .009), 5)
    g.tube('bois', np.array([(x - w / 2, y - .02, z)] + arc + [(x + w / 2, y - .02, z)]), .035, 8, (0, 1, 0)); g.boite('bois', (x, y - .03, z), (w + .16, .12, .06), .015)
    g.boite('bois', (x, y - .02, z + ht / 2), (.03, .03, ht), .006); g.boite('bois', (x, y - .02, z + ht * .62), (w, .03, .03), .006)
    h.lampe((x, y - .25, z + ht * .55), 9., NUIT, 'nuit', shadow_soft_size=.15)

def cadres(h, L):
    for x, z, w, ht, y in L: h.g.boite('laiton', (x, y, z), (w + .07, .04, ht + .07), .015); h.g.boite(('email_bleu', 'velours_r', 'email_vert')[int(abs(x * 7)) % 3], (x, y - .025, z), (w, .01, ht), .002); h.g.boule('creme', (x, y - .035, z - ht * .08), w * .2, 10); h.g.boule('creme', (x, y - .035, z + ht * .2), w * .12, 10)
def bougie(h, x, y, z, e=5.):
    g = h.g; g.tourne('laiton', (x, y, z), A((.06, 0), (.02, .02), (.015, .09), (.05, .10)), 16); g.tourne('creme', (x, y, z + .10), A((.022, 0), (.02, .12), (.001, .125)), 12); h.bougies.append((x, y, z + .235, .05)); h.lampe((x, y - .03, z + .30), e, AMBRE, 'bougies', shadow_soft_size=.03)

def aux_flancs(h, W, D, quoi):
    """Les murs de côté ne restent pas nus : tableaux, étagères à bocaux ou rouages, selon la pièce."""
    g = h.g; x = W / 2 - .03
    for s in (-1, 1):
        for i, (y, z, l, ht) in enumerate(((.9, 1.75, .42, .52), (1.65, 2.15, .3, .36), (2.15, 1.55, .36, .30))):
            if quoi == 'cadres': g.boite('laiton', (s * x, y, z), (.05, l + .07, ht + .07), .015); g.boite(('email_vert', 'velours_r', 'email_bleu')[(i + s) % 3], (s * (x - .025), y, z), (.012, l, ht), .002); g.boule('creme', (s * (x - .045), y, z - ht * .1), l * .18, 12)
            elif quoi == 'etageres':
                g.boite('bois', (s * (x - .11), y, z - .2), (.24, l + .15, .04), .008)
                for j in range(3): g.tourne(('creme', 'jaune', 'rouge', 'pel_violet', 'email_bleu')[(i * 2 + j + s) % 5], (s * (x - .11), y - .15 + j * .15, z - .18), A((.055, 0), (.065, .02), (.065, .13), (.035, .17), (.04, .19), (.001, .195)), 16)
            else:
                t = np.linspace(0, 2 * PI, 36); R = l * .55; g.tube('laiton', np.c_[np.full(36, s * (x - .03)), y + R * np.cos(t), z + R * np.sin(t)], R * .09, 8, (1, 0, 0), ferme=True)
                for k in range(8): a = PI * k / 4; g.poutre('laiton', A(s * (x - .03), y, z), A(s * (x - .03), y + cos(a) * R, z + sin(a) * R), .02, .02, (1, 0, 0), .003)

def cuisine(h, W, H):
    g = h.g; D = 2.8; coque(g, W, H, D, 'brique_t', 'brique_t', 'pierre_t', lattes=False, plinthe=False)
    for i in range(12):
        for j in range(9): g.boite(('brique_t', 'creme')[(i + j) % 2], (-W / 2 + (i + .5) * W / 12, (j + .5) * D / 9, .004), (W / 12 - .012, D / 9 - .012, .012), .003)
    aux_flancs(h, W, D, 'etageres'); h.po('fourneau', (-.75, D - .38, .012), 0, largeur=1.5); h.po('batterie_cuivre', (-.75, D - .10, 2.35), 0, longueur=1.4, chaine=.5); h.po('vaisselier', (1.25, D - .28, 0), 0, grand=.9)
    g.boite('bois_clair', (.55, 1.15, .72), (1.25, .75, .07), .015); [g.tourne('bois', (.55 + a * .52, 1.15 + b * .28, 0), A((.045, 0), (.03, .1), (.05, .3), (.035, .69)), 12) for a in (-1, 1) for b in (-1, 1)]
    for i, (r, c) in enumerate(((.24, 'creme'), (.19, 'pel_rose'), (.14, 'creme'), (.09, 'pel_rose'))): g.tourne(c, (.75, 1.2, .77 + i * .11), A((r, 0), (r, .095), (r * .85, .11), (.001, .112)), 28)
    g.boule('rouge', (.75, 1.2, 1.26), .045, 12); bougie(h, .12, 1.0, .755, 7.); g.tourne('laiton', (.35, .95, .76), A((.07, 0), (.11, .07), (.10, .13), (.04, .16), (.001, .18)), 20)
    for i in range(5): g.boule(('jaune', 'rouge', 'jaune', 'pel_violet', 'rouge')[i], (-1.75 + i * .13, .75 + (i % 2) * .09, .075), .07, 12)
    g.tourne('bois_clair', (-1.55, 1.75, 0), A((.22, 0), (.25, .18), (.22, .42), (.23, .43)), 24)
    fenetre(h, .15, D - .005, 1.35, .75, 1.25); h.lampe((-.75, D - .95, .55), 14., (1., .38, .08), 'sable', shadow_soft_size=.2); h.lampe((.2, .35, H - .45), 16., (1., .62, .28), 'bougies', shadow_soft_size=.2)

def bains(h, W, H):
    g = h.g; D = 2.8; coque(g, W, H, D, 'email_bleu', 'email_vert', 'email_vert', plinthe=False)
    for i in range(14):
        for j in range(10): g.boite(('email_bleu', 'creme')[(i + j) % 2], (-W / 2 + (i + .5) * W / 14, (j + .5) * D / 10, .004), (W / 14 - .01, D / 10 - .01, .012), .002)
    for i in range(int(W / .16)):
        for j in range(8): g.boite(('email_vert', 'email_bleu')[(i * 5 + j * 3) % 7 == 0], (-W / 2 + .08 + i * .16, D - .02, .08 + j * .16), (.148, .03, .148), .006)
    g.boite('laiton', (0, D - .045, 1.33), (W, .04, .05), .01)
    aux_flancs(h, W, D, 'cadres'); h.po('baignoire', (-.15, D - .75, .012), 0, orgue=True, mousse=True); h.po('paravent', (1.5, 2.0, .012), -25); h.po('chandelier', (1.45, 1.1, .012), 0, hauteur=1.1, branches=3, grand=1.)
    for i in range(22): g.boule('bulle', (-.2 + sin(i * 2.4) * (.15 + i * .035), 1.7 + cos(i * 1.7) * .4, 1.1 + i * .075), .03 + (i % 4) * .016, 14)
    g.boule('jaune', (-.5, 1.55, .95), .13, 20); g.boule('jaune', (-.40, 1.50, 1.08), .08, 16); g.tourne('rouge', (-.31, 1.46, 1.07), A((.03, 0), (.001, .07)), 10, axe=(1, -.4, 0))
    fenetre(h, -1.25, D - .045, 1.5, .8, 1.15); g.boite('bois_clair', (.9, D - .12, 1.7), (.9, .22, .04), .01)
    for i, c in enumerate(('pel_rose', 'email_bleu', 'jaune', 'pel_violet')): g.tourne(c, (.58 + i * .21, D - .12, 1.72), A((.06, 0), (.065, .13), (.02, .18), (.025, .23), (.001, .24)), 16)
    bougie(h, 1.28, D - .12, 1.72, 4.); h.lampe((-.1, .5, H - .4), 20., (1., .66, .36), 'bougies', shadow_soft_size=.25)

def chambre(h, W, H):
    g = h.g; D = 3.0; coque(g, W, H, D, 'bois', 'email_bleu', 'email_bleu', lattes=True)
    h.po('lit_baldaquin', (.28, D - 1.18, 0), 0, largeur=1.45, longueur=2.0); h.po('tapis', (-.2, .85, .012), 0, forme='rond', largeur=1.7); h.po('chandelier', (-1.12, 1.55, 0), 0, hauteur=.95)
    # l'ours, assis sur le tapis
    def ours(x, y, e):
        for dx, dy, dz, r, m in ((0, 0, .17, .15, 'cuir'), (0, -.01, .40, .115, 'cuir'), (-.09, 0, .50, .045, 'cuir'), (.09, 0, .50, .045, 'cuir'), (0, -.11, .37, .05, 'creme'), (-.14, -.06, .20, .055, 'cuir'), (.14, -.06, .20, .055, 'cuir'), (-.09, -.15, .055, .065, 'cuir'), (.09, -.15, .055, .065, 'cuir')): g.boule(m, (x + dx * e, y + dy * e, dz * e), r * e, 18)
        for sx in (-1, 1): g.boule('noir', (x + sx * .045 * e, y - .10 * e, .43 * e), .016 * e, 8)
        g.boule('noir', (x, y - .16 * e, .385 * e), .018 * e, 8)
    ours(-.72, .85, 1.1); aux_flancs(h, W, D, 'cadres')
    for i in range(9):
        x = -1.05 + i * .27; z = H - .45 - (i % 3) * .22; g.tube('laiton', np.array([(x, 1.0, H - .02), (x, 1.0, z)]), .003, 4, (1, 0, 0)); g.ajoute('fenetre_or', np.array([(x + (.07 if k % 2 == 0 else .03) * sin(k * PI / 5), 1.0, z + (.07 if k % 2 == 0 else .03) * cos(k * PI / 5)) for k in range(10)] + [(x, 1.0, z)]), None, [(k, (k + 1) % 10, 10) for k in range(10)])
    fenetre(h, -.9, D - .005, 1.2, .7, 1.4); cadres(h, ((1.15, 2.4, .32, .42, D - .03),)); h.lampe((-.6, .4, 2.4), 11., (1., .55, .24), 'bougies', shadow_soft_size=.25)

def horloge(h, W, H):
    g = h.g; D = 2.6; coque(g, W, H, D, 'bois', 'bois', 'brique_t', lattes=True, plinthe=False)
    def roue(x, y, z, R, n, m='laiton'):
        t = np.linspace(0, 2 * PI, 48); g.tube(m, np.c_[x + R * np.cos(t), np.full(48, y), z + R * np.sin(t)], R * .075, 8, (0, 1, 0), ferme=True)
        for i in range(n): a = 2 * PI * i / n; g.poutre(m, A(x + cos(a) * R * 1.04, y, z + sin(a) * R * 1.04), A(x + cos(a) * R * 1.2, y, z + sin(a) * R * 1.2), R * .13, R * .11, (0, 1, 0), .006)
        for i in range(5): a = 2 * PI * i / 5; g.poutre(m, A(x, y, z), A(x + cos(a) * R, y, z + sin(a) * R), R * .09, R * .05, (0, 1, 0), .004)
        g.tourne('laiton', (x, y - R * .10, z), A((.001, 0), (R * .16, .01), (R * .14, R * .09), (.001, R * .14)), 24, axe=(0, 1, 0))
    roue(-.85, D - .14, 1.95, .72, 24); roue(.28, D - .30, 1.15, .40, 16); roue(.95, D - .18, 2.35, .52, 20); roue(1.05, D - .42, .80, .24, 11); roue(-1.35, D - .40, .70, .30, 13)
    t = np.linspace(0, 2 * PI, 40); g.tourne('cadran', (-.85, D - .38, 1.95), A((.001, 0), (.42, 0), (.42, .02), (.001, .02)), 48, axe=(0, 1, 0)); g.tube('laiton', np.c_[-.85 + .45 * np.cos(t), np.full(40, D - .38), 1.95 + .45 * np.sin(t)], .035, 10, (0, 1, 0), ferme=True)
    g.poutre('noir', A(-.85, D - .41, 1.95), A(-.75, D - .41, 2.15), .03, .01, (0, 1, 0), 0); g.poutre('noir', A(-.85, D - .41, 1.95), A(-1.18, D - .41, 2.02), .022, .01, (0, 1, 0), 0)
    g.tube('laiton', np.array([(.55, 1.5, H), (.72, 1.5, .85)]), .018, 8, (1, 0, 0)); g.tourne('laiton', (.72, 1.47, .82), A((.001, 0), (.22, .02), (.22, .05), (.001, .07)), 36, axe=(0, 1, 0))
    aux_flancs(h, W, D, 'roues'); h.po('etabli_horloger', (-.55, D - .42, 0), 0, grand=.62); h.po('horloge_parquet', (1.38, 1.65, 0), -30, grand=.9); bougie(h, .25, 1.4, .012, 5.)
    h.lampe((-.2, .6, H - .4), 26., (1., .56, .2), 'bougies', shadow_soft_size=.2); h.lampe((1.2, D - .5, 2.9), 6., NUIT, 'nuit', shadow_soft_size=.15)

def observatoire(h, W, H):
    g = h.g; D = 2.8; coque(g, W, H, D, 'bois', 'nuit_mur', 'nuit_mur', 'nuit_mur', lattes=True)
    for i, x in enumerate((-1.9, 0., 1.9)): fenetre(h, x, D - .005, .55, 1.35, H - .62)
    h.po('telescope', (-.25, 1.55, 0), 180, longueur=1.9, elevation=24, grand=.9); h.po('globe_sur_pied', (1.9, 1.5, 0), 0, grand=.95); h.po('table_cartes', (-1.95, 1.75, 0), 15, grand=.8); h.po('tapis', (0, 1.2, .012), 0, forme='rond', largeur=2.4)
    bougie(h, -1.35, .9, .012, 6.); bougie(h, 2.45, .9, .012, 4.); h.lampe((.2, .3, H - .25), 9., (1., .6, .3), 'bougies', shadow_soft_size=.25)

def galerie(h, W, H):
    g = h.g; D = 2.7; coque(g, W, H, D, 'bois', 'velours_r', 'velours_bleu', lattes=True)
    aux_flancs(h, W, D, 'cadres'); h.po('cabinet_curiosites', (-.75, D - .35, 0), 0, grand=.85); h.po('cage_oiseaux', (1.0, 1.9, 0), 0, grand=.9); h.po('bergere', (.35, 1.2, .012), 205, grand=.85); h.po('tapis', (.0, 1.1, .012), 0, forme='rect', largeur=2.4, longueur=1.6)
    cadres(h, ((.35, 2.35, .42, .55, D - .03), (.95, 2.6, .28, .36, D - .03), (1.3, 1.95, .36, .30, D - .03), (.4, 1.6, .26, .32, D - .03)))
    bougie(h, -1.25, 1.3, .012, 5.); h.po('chandelier', (1.35, 1.0, 0), 0, hauteur=1.05); h.lampe((-.2, .4, H - .35), 22., (1., .6, .28), 'bougies', shadow_soft_size=.2)

def dos(h, W, H):
    """Le mur de devant de la petite salle, vu de dedans : une grande fenêtre en arc, ouverte sur ce qui n'est pas peint (l'œil)."""
    g = h.g; D = 2.2; x = W / 2; X, z0, z1, zs = W * .34, .55, H * .62, H * .30
    g.quad('bois', (-x, 0, 0), (x, 0, 0), (x, D, 0), (-x, D, 0))
    for i in range(int(W / .22)): g.boite(('bois_clair', 'bois')[i % 3 == 0], (-x + .11 + i * .22, D / 2, .002), (.21, D, .006), .002)
    for a, b in ((-x, -X), (X, x)): g.quad('email_bleu', (a, D, 0), (b, D, 0), (b, D, H + .5), (a, D, H + .5))
    g.quad('email_bleu', (-X, D, 0), (X, D, 0), (X, D, z0), (-X, D, z0))
    haut = lambda u: z1 + zs * math.sqrt(max(0, 1 - (u / X) ** 2))
    for i in range(36): a = -X + i * X / 18; b = a + X / 18; g.quad('email_bleu', (a, D, haut(a)), (b, D, haut(b)), (b, D, H + .5), (a, D, H + .5))
    t = np.linspace(PI, 0, 37); arc = [(X * cos(a), D - .04, z1 + zs * sin(a)) for a in t]; g.tube('bois', np.array([(-X, D - .04, z0)] + arc + [(X, D - .04, z0)]), .08, 10, (0, 1, 0)); g.tube('laiton', np.array([(p[0] * .95, D - .11, p[2] - .05) for p in arc]), .014, 6, (0, 1, 0))
    g.boite('bois', (0, D - .14, z0 - .03), (2 * X + .35, .30, .09), .025)
    for u in (-X * .52, X * .52): g.boite('bois', (u, D - .02, (z0 + haut(u)) / 2), (.04, .04, haut(u) - z0), .008)
    g.boite('bois', (0, D - .02, z1), (2 * X, .04, .04), .008)
    for s in (-1, 1):
        u = np.linspace(0, 1, 24)
        for j in range(5): g.tube('velours_r', np.c_[s * (X + .02 + j * .075 + .15 * (u - .45) ** 2 + .12 * np.maximum(0, u - .6)), np.full(24, D - .17 - (j % 2) * .06), z1 + zs * .75 - u * (z1 + zs * .75 - .08)], .052, 10, (0, 1, 0))
        g.boite('laiton', (s * (X + .19), D - .22, z1 * .62), (.42, .14, .06), .02)
    g.boite('laiton', (0, D - .14, H - .12), (W * .86, .05, .05), .012)
    bougie(h, -X + .25, D - .16, z0 + .02, 4.); h.po('chandelier', (x - .42, 1.4, 0), 0, hauteur=1.0); h.lampe((-1.2, .3, 2.2), 14., (1., .55, .22), 'bougies', shadow_soft_size=.2); h.lampe((0, D - .7, 2.2), 7., (1., .62, .34), 'sable', shadow_soft_size=.3)

# pièce : (fonction, largeur de l'ouverture en mètres, forme largeur / hauteur, définition)
PIECES = dict(cuisine=(cuisine, 3.9, 1.26, 1280), bains=(bains, 3.9, 1.26, 1280), chambre=(chambre, 2.8, .84, 1000), horloge=(horloge, 3.3, 1.0, 1000), observatoire=(observatoire, 5.6, 2.5, 1536), galerie=(galerie, 3.3, 1.0, 1000), dos=(dos, 5.4, 1.75, 1536))

def lumieres(h):
    """Les lampes des objets deviennent des flammes de bougie ; celles de la pièce sont posées telles quelles. (Réglages à nous : ceux de l'atelier de la salle bougent.)"""
    s = bpy.context.scene; vl = s.view_layers[0]
    for g in ('nuit', 'bougies', 'sable', 'lampe'): vl.lightgroups.add(name=g)
    for o in list(s.objects):
        if o.type == 'LIGHT': o.visible_camera = False; o.data.energy = 7.; o.data.shadow_soft_size = .035; o.data.color = (1., .47, .13); o.lightgroup = 'bougies'
    for i, (t, p, e, c, g, v, k) in enumerate(h.lampes): o = HL.lampe(f'{g}-{i}', t, tuple(p), e, c, g, v, **k); o.visible_glossy = e < 12
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs['Color'].default_value = (.004, .007, .02, 1); b.inputs['Strength'].default_value = 1.; w.lightgroup = 'nuit'

def construire(nom):
    import bibliotheque_outils
    bpy.ops.wm.read_factory_settings(use_empty=True); h = SJ.Jeu(False, 0); h.bougies = []; h.feux = []
    f, W, ar, L = PIECES[nom]; H = W / ar; f(h, W, H)
    M = J.matieres(False); M['etoile'] = MA.lueur('etoile', (.8, .87, 1.), 3.); M['ciel_n'] = MA.lueur('ciel_n', (.012, .035, .11), 1.); M['nuit_mur'] = MA.simple('nuit_mur', (.012, .018, .05), .85); M['bulle'] = MA.simple('bulle', (.75, .85, .9), .15, Alpha=.45, Emission_Color=(.25, .35, .45), Emission_Strength=.25)
    for q in (h.f, h.g, *h.dyn.values()):
        for k in q.m:
            if k not in M: print('matière absente', k); M[k] = MA.simple(k, (.3, .2, .1))
    h.obs = h.f.objets(M, False, 'po') + h.g.objets(M, False, 'po2'); G = dict(J.GROUPES, fond_dore='bougies', cire='bougies', etoile='nuit', ciel_n='nuit', fenetre_or='sable', cadran='sable')
    for d in h.dyn.values(): h.obs += d.objets(M, False, 'po3')
    for o in h.obs: o.lightgroup = G.get(o['mat'], '')
    SA.poser(h); lumieres(h)
    # les flammes, peintes dans l'image (le tremblement vient des parts de lumière)
    F = [dict(p=(x, y, z), t=t) for x, y, z, t in h.bougies] + [dict(p=tuple(float(v) for v in f['p']), t=f['t']) for f in h.flammes]
    mf = MA.lueur('flamme', (1., .52, .13), 16.); g = Forge(0)
    for q in F: r = q['t'] * .24; g.tourne('f', q['p'], [(.001, 0), (r * .8, r * .7), (r, r * 1.5), (r * .6, r * 3), (.001, r * 4.6)], 10)
    for o in (g.objets(dict(f=mf), False, 'flam') if g.m else ()): o.visible_shadow = False; o.lightgroup = 'bougies'
    return h, W, H, L

for nom in (opt['seul'].split(',') if 'seul' in opt else PIECES):
    sortie = f'{S}/{nom}.exr'
    if os.path.exists(sortie): continue
    h, W, H, L = construire(nom); s = bpy.context.scene; dit(nom, 'bâti')
    if 'essai' in opt: L = L * 2 // 5
    BO.cycles(s, L, round(L * H / W), int(opt.get('e', 10 if 'essai' in opt else 28)), 0, .02)
    c = bpy.data.objects.new('po-cam', bpy.data.cameras.new('po-cam')); s.collection.objects.link(c); d = c.data; Dc = (W / 2) / math.tan(math.radians(30))
    c.location = (0, -Dc, H / 2); c.rotation_euler = (PI / 2, 0, 0); d.sensor_fit = 'HORIZONTAL' if W >= H else 'VERTICAL'; d.angle = 2 * math.atan(max(W, H) / 2 / Dc); d.clip_start = .05; d.clip_end = 200; s.camera = c
    BO.passes(s, sortie + '.encours.exr'); bpy.ops.render.render(write_still=True); os.replace(sortie + '.encours.exr', sortie); dit('écrit', nom)
    json.dump(dict(w=W, h=H, dist=Dc), open(f'{S}/{nom}.json', 'w'))
