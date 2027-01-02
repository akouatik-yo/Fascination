"""Salle de jeu : atelier à repères emboîtés, matières, voie de laiton et machines de jeu.
Repère d'un jeu (local) : X à droite du joueur, Y devant lui (il regarde vers +Y), Z en haut ; posé par (position, azimut du regard). Mètres.
Pour la brique `jouer` : X = x, Y = z, Z = -y."""
import os, math, json, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from forge import Forge, Repere, A, unit, rect
PI = np.pi
IMG = os.environ.get('SALLE_IMAGES', ''); MOB = os.environ.get('MANOIR_IMAGES', ''); SAL = os.environ.get('SALON_IMAGES', '')
def img(nom):
    for d in (IMG, MOB, SAL):
        if d and os.path.exists(os.path.join(d, nom)): return os.path.join(d, nom)

class Atelier(Forge):
    """Forge dont tout ce qui s'ajoute passe par un repère courant (`with g.en(pos, az, ech): …`)."""
    def __init__(s, lod=0, graine=7): super().__init__(lod, graine); s.pile = [np.eye(4)]
    def en(s, p=(0, 0, 0), az=0., ech=1., x=0., y=0.):
        """az en degrés (boussole) ; x, y : bascules autour des axes locaux, en degrés."""
        a, b, c = math.radians(-az), math.radians(x), math.radians(y); Rz = A((math.cos(a), -math.sin(a), 0), (math.sin(a), math.cos(a), 0), (0, 0, 1)); Rx = A((1, 0, 0), (0, math.cos(b), -math.sin(b)), (0, math.sin(b), math.cos(b))); Ry = A((math.cos(c), 0, math.sin(c)), (0, 1, 0), (-math.sin(c), 0, math.cos(c)))
        M = np.eye(4); M[:3, :3] = Rz @ Rx @ Ry * np.asarray(ech, float); M[:3, 3] = p; g = s
        class C:
            def __enter__(q): g.pile.append(g.pile[-1] @ M); return g
            def __exit__(q, *e): g.pile.pop()
        return C()
    def monde(s, P): M = s.pile[-1]; return np.asarray(P, float) @ M[:3, :3].T + M[:3, 3]
    def ajoute(s, mat, V, Q=None, T=None, loc=None, arete=(None, None), teinte=None, lisse=True):
        V = np.asarray(V, float); super().ajoute(mat, s.monde(V), Q, T, V if loc is None else loc, arete, teinte, lisse)
    def brut(s, mat, L): s.m[mat]['loc'][-1] = np.asarray(L, float)       # loc exact (image, motif) au lieu d'un fil décalé au hasard
    # raccourcis
    def boite(s, mat, c, d, ch=.008, teinte=None):
        """Pavé centré en c, dimensions d."""
        c, d = A(*c), A(*d); s.poutre(mat, c - (d[0] / 2, 0, 0), c + (d[0] / 2, 0, 0), d[1], d[2], ch=ch, teinte=teinte)
    def toile(s, mat, fn, na=1, nb=1, k=(1, 1), o=(0, 0), teinte=None):
        """Surface fn(a, b) ; loc = uv de l'image (k : répétitions)."""
        a, b = np.meshgrid(np.linspace(0, 1, na + 1), np.linspace(0, 1, nb + 1), indexing='ij'); V = np.asarray(fn(a, b)).reshape(-1, 3); i, j = np.meshgrid(np.arange(na), np.arange(nb), indexing='ij'); m = nb + 1
        s.ajoute(mat, V, np.stack([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1], -1).reshape(-1, 4), teinte=teinte); s.brut(mat, np.c_[a.ravel() * k[0] + o[0], b.ravel() * k[1] + o[1], 0 * a.ravel()]); return V
    def quad(s, mat, p00, p10, p11, p01, uv=(0, 0, 1, 1)):
        p00, p10, p11, p01 = (A(*p) for p in (p00, p10, p11, p01)); return s.toile(mat, lambda a, b: (p00 * ((1 - a) * (1 - b))[..., None] + p10 * (a * (1 - b))[..., None] + p11 * (a * b)[..., None] + p01 * ((1 - a) * b)[..., None]), 1, 1, (uv[2] - uv[0], uv[3] - uv[1]), (uv[0], uv[1]))
    def pan(s, mat, R, poly, e, bord=None):
        """Plaque de contour quelconque (même creux), d'épaisseur e."""
        s.plan(mat, R, poly, (), 0.); s.plan(mat, R, poly, (), e); s.bande(bord or mat, R, poly, 0., e, ferme=True)

# ------------------------------------------------------------------ matières
def matieres(argile=False):
    import bpy, matieres as MA, salon as SA
    M = SA.matieres_salon(argile); N = MA.N; S = MA.simple; gris = M['bois'] if argile else None
    def image(nom, fichier, rug=.55, lum=0., fond=(.1, .1, .12), vernis=0., relief=0., ext='REPEAT', sheen=0., teinte=None, or_=False):
        f = img(fichier)
        if not f or argile: return gris or S(nom, fond, rug)
        n = N(nom); im = bpy.data.images.load(f, check_existing=True); t = n('TexImage', _image=im, _extension=ext, Vector=n.attr('loc', 1)); c = n.mele(1., t, teinte, 'MULTIPLY') if teinte else t; n.p(Base_Color=c, Roughness=rug, Coat_Weight=vernis, Coat_Roughness=.2, Sheen_Weight=sheen)
        if relief: n.p(Normal=n.relief(n('RGBToBW', Color=t), relief, .006))
        if lum: n.p(Emission_Color=c, Emission_Strength=lum)
        return n.m
    def mur():
        """La grande fresque foraine, et au-dessus la nuit bleue semée d'or."""
        f = img('murale.png'); n = N('fresque'); L = n.attr('loc', 1); z = n('SeparateXYZ', 1, Vector=L); vo = n('TexVoronoi', Vector=L, Scale=3.); al = n('TexWhiteNoise', 0, Vector=n('TexVoronoi', 2, Vector=L, Scale=3.)); e = n.math('LESS_THAN', vo, n.math('MULTIPLY', al, .10)); nuit = n.mele(e, n.mele(.6, (.010, .022, .060), n.rampe(n.bruit(L, 2., 5.), (.3, .5), (.7, 1.5)), 'MULTIPLY'), (.80, .50, .15)); c = nuit
        if f: im = bpy.data.images.load(f, check_existing=True); t = n('TexImage', _image=im, Vector=n('CombineXYZ', X=n.math('MULTIPLY', n('SeparateXYZ', 0, Vector=L), 1 / 7.6), Y=n.math('MULTIPLY', n.math('SUBTRACT', z, 1.45), im.size[0] / im.size[1] / 7.6))); c = n.mele(n.rampe(n.math('DIVIDE', z, 8.), (.60, 0), (.72, 1)), n.mele(1., t, (.80, .80, .86), 'MULTIPLY'), nuit)
        n.p(Base_Color=c, Roughness=.6, Normal=n.relief(n.bruit(n.fois(L, (3, 60, 1)), 1., 3.), .15, .004)); return n.m
    def drap():
        """Tapis de billard : feutre nuit, semé d'étoiles brodées."""
        n = N('drap'); L = n.attr('loc', 1); v = n('TexVoronoi', Vector=L, Scale=11.); al = n('TexWhiteNoise', 0, Vector=n('TexVoronoi', 2, Vector=L, Scale=11.)); e = n.math('LESS_THAN', v, n.math('MULTIPLY', al, .13)); g = n.bruit(L, 160., 2.)
        n.p(Base_Color=n.mele(e, n.mele(.5, (.010, .026, .105), n.rampe(g, (.3, .6), (.7, 1.4)), 'MULTIPLY'), (.80, .56, .20)), Roughness=.95, Sheen_Weight=.15, Sheen_Tint=(.3, .45, 1.), Normal=n.relief(g, .15, .001)); return n.m
    def verre(nom, teinte=(.97, .98, .98), f=.5):
        n = N(nom); g = n('BsdfGlossy', Color=(.9, .95, 1.), Roughness=.04); t = n('BsdfTransparent', Color=teinte); k = n.math('MULTIPLY', n.math('POWER', n('LayerWeight', 1, Blend=.5), 3.), f); n.t.links.new(n('MixShader', i0=k, i1=t, i2=g), n.sortie.inputs[0]); return n.m
    def etoffe(nom, fichier, col):
        """Couverture : la lampe du dedans se voit au travers."""
        n = N(nom); L = n.attr('loc', 1); f = img(fichier) if fichier else None
        if f: c = n('TexImage', _image=bpy.data.images.load(f, check_existing=True), _extension='REPEAT', Vector=L)
        elif nom == 'toile_etoiles': L = n('TexCoord', 3); c = n.mele(.5, col, n.rampe(n.bruit(L, 5., 4.), (.3, .6), (.7, 1.5)), 'MULTIPLY')
        else: v = n('TexVoronoi', Vector=L, Scale=9.); c = n.mele(n.rampe(v, (.10, .0), (.30, 1)), col, tuple(x * .55 for x in col))
        n.p(Base_Color=c, Roughness=.92, Sheen_Weight=.3); n.t.links.new(n('MixShader', i0=.58, i1=n.bsdf.outputs[0], i2=n('BsdfTranslucent', Color=n.mele(1., c, (1.25, 1.1, .9), 'MULTIPLY'))), n.sortie.inputs[0]); return n.m
    def carpe():
        f = img('carpes.png')
        if not f: return S('carpe', (.5, .2, .05), .9)
        n = N('carpe'); t = n('TexImage', _image=bpy.data.images.load(f, check_existing=True), Vector=n.attr('loc', 1)); n.p(Base_Color=t, Roughness=.9, Alpha=n.rampe(n('RGBToBW', Color=t), (.025, 0), (.07, 1))); return n.m
    def eau():
        n = N('eau_mini'); L = n.attr('loc', 1); n.p(Base_Color=(.02, .12, .16), Roughness=.06, Specular_IOR_Level=.8, Normal=n.relief(n.bruit(L, 30., 3.), .3, .004)); return n.m
    L_ = lambda nom, c, f: MA.lueur(nom, c, f)
    X = dict(fresque=mur, drap=drap, eau_mini=eau, verre_vitrine=lambda: verre('verre_vitrine'), verre_serre=lambda: verre('verre_serre', (.80, .97, .90), .7),
        rug=lambda: image('rug', 'tapis-etang.png', .92, fond=(.02, .09, .11), relief=.25, ext='EXTEND', sheen=.3), patch=lambda: image('patch', 'patchwork.png', .9, fond=(.10, .12, .25), relief=.6, sheen=.4), medaille=lambda: image('medaille', 'medaillons.png', .32, fond=(.3, .18, .08), vernis=.4, ext='REPEAT'),
        fronton=lambda: image('fronton', 'frontons.png', .4, 2.6, fond=(.6, .3, .1)), flanc=lambda: image('flanc', 'frontons.png', .35, 0., fond=(.3, .1, .1), vernis=.5, teinte=(.6, .6, .65)), pays=lambda: image('pays', 'pays-billes.png', .5, fond=(.40, .30, .14), vernis=.25, relief=.2, ext='EXTEND'), drap_fort=lambda: etoffe('drap_fort', 'patchwork.png', (.25, .12, .10)), toile_etoiles=lambda: etoffe('toile_etoiles', None, (.020, .045, .15)), dentelle=lambda: etoffe('dentelle', None, (.62, .46, .30)), carpe=carpe, parquet=lambda: MA.bois('parquet', (.045, .016, .008), (.125, .048, .021), (.25, .11, .05), .30, .55),
        acajou=lambda: MA.bois('acajou', (.055, .008, .005), (.17, .026, .014), (.34, .075, .035), .26, .7), damier_a=lambda: MA.bois('damier_a', (.30, .17, .07), (.50, .31, .14), (.66, .46, .24), .28, .5), damier_b=lambda: MA.bois('damier_b', (.020, .008, .005), (.055, .020, .010), (.11, .045, .020), .28, .5),
        rail=lambda: S('rail', (1., .70, .28), .20, Metallic=1., Emission_Color=(1., .50, .10), Emission_Strength=.16), traverse=lambda: MA.bois('traverse', (.20, .10, .035), (.42, .24, .095), (.62, .41, .20), .4, .3), regle=lambda: MA.bois('regle', (.42, .25, .09), (.62, .42, .17), (.78, .58, .28), .38, .4), beige=lambda: S('beige', (.36, .305, .21), .5), beige_sombre=lambda: S('beige_sombre', (.17, .145, .10), .5), noir=lambda: S('noir', (.012, .012, .014), .35), ecran_noir=lambda: S('ecran_noir', (.004, .006, .006), .08, Coat_Weight=1.), caisse=lambda: S('caisse', (.030, .026, .050), .28, Coat_Weight=.6),
        rouge=lambda: S('rouge', (.42, .016, .014), .32, Coat_Weight=.5), email_bleu=lambda: S('email_bleu', (.014, .070, .23), .3, Coat_Weight=.5), email_vert=lambda: S('email_vert', (.018, .15, .075), .3, Coat_Weight=.5), jaune=lambda: S('jaune', (.72, .36, .035), .35, Coat_Weight=.4), creme=lambda: S('creme', (.74, .63, .44), .45, Coat_Weight=.2), porcelaine=lambda: S('porcelaine', (.80, .77, .70), .18, Coat_Weight=.6), fer_blanc=lambda: S('fer_blanc', (.62, .62, .60), .3, Metallic=1.),
        cuir=lambda: S('cuir', (.16, .045, .020), .5), bouche=lambda: S('bouche', (.22, .016, .022), .45, Coat_Weight=.3), toile_bleue=lambda: S('toile_bleue', (.022, .045, .15), .9, Sheen_Weight=.4), toile_creme=lambda: S('toile_creme', (.60, .46, .28), .92, Sheen_Weight=.3), velours_r=lambda: S('velours_r', (.26, .010, .016), .75, Sheen_Weight=.6, Sheen_Tint=(.9, .25, .25)), gros_oeil=lambda: S('gros_oeil', (.012, .009, .008), .05, Coat_Weight=1.),
        herbe=lambda: S('herbe', (.060, .13, .028), .95), roche=lambda: S('roche', (.17, .15, .13), .9), sapin=lambda: S('sapin', (.022, .075, .032), .9), neige=lambda: S('neige', (.75, .80, .85), .8), ecume=lambda: L_('ecume', (.55, .80, .95), .9), ardoise_t=lambda: S('ardoise_t', (.085, .115, .175), .42), brique_t=lambda: S('brique_t', (.30, .085, .045), .8), pierre_t=lambda: S('pierre_t', (.44, .37, .27), .8), terre=lambda: S('terre', (.20, .12, .06), .95),
        pel_rose=lambda: S('pel_rose', (.62, .20, .30), .95, Sheen_Weight=.9), pel_bleu=lambda: S('pel_bleu', (.10, .33, .42), .95, Sheen_Weight=.9), pel_violet=lambda: S('pel_violet', (.30, .12, .45), .95, Sheen_Weight=.9), pel_miel=lambda: S('pel_miel', (.52, .28, .09), .95, Sheen_Weight=.9), pel_creme=lambda: S('pel_creme', (.70, .60, .47), .95, Sheen_Weight=.9),
        ampoule=lambda: L_('ampoule', (1., .60, .19), 26.), fenetre_or=lambda: L_('fenetre_or', (1., .54, .15), 6.5), neon_or=lambda: L_('neon_or', (1., .50, .04), 6.), neon_rose=lambda: L_('neon_rose', (1., .07, .50), 6.), neon_cyan=lambda: L_('neon_cyan', (.03, .65, 1.), 6.), ecran_vert=lambda: L_('ecran_vert', (.20, 1., .55), 3.), ecran_or=lambda: L_('ecran_or', (1., .45, .10), 2.6), ecran_rose=lambda: L_('ecran_rose', (.9, .15, .6), 2.6), ecran_cyan=lambda: L_('ecran_cyan', (.12, .6, 1.), 2.6), lumiere_serre=lambda: L_('lumiere_serre', (.35, .9, .55), 3.), cadran=lambda: L_('cadran', (1., .74, .38), 1.9))
    lum = {'ampoule', 'fenetre_or', 'neon_or', 'neon_rose', 'neon_cyan', 'verre_vitrine', 'verre_serre', 'cadran', 'ecran_vert'}
    for k, f in X.items(): M[k] = gris if argile and k not in lum else f()
    for k in ('salon', 'biblio', 'cathedrale', 'hall', 'verriere', 'jeu', 'chambre'): M['ph_' + k] = gris or image('ph_' + k, f'ph-{k}.png', .7, 1.05, fond=(.15, .09, .05), ext='EXTEND')
    for k, c in (('livre_r', (.20, .022, .018)), ('livre_v', (.030, .085, .048)), ('livre_b', (.030, .052, .13)), ('livre_o', (.34, .17, .045))): M[k] = gris or S(k, c, .5)
    return M
GROUPES = dict(ampoule='bougies', cadran='bougies', fenetre_or='sable', neon_or='lampe', neon_rose='lampe', neon_cyan='lampe', fronton='lampe', ecran_vert='lampe', ecran_or='lampe', ecran_rose='lampe', ecran_cyan='lampe', lumiere_serre='sable', ecume='bougies', drap_fort='sable', **{'ph_' + k: 'sable' for k in ('salon', 'biblio', 'cathedrale', 'hall', 'verriere', 'jeu', 'chambre')})

# ------------------------------------------------------------------ la voie
BOUCLE = dict(y=-.2, z=4.85, r=1.30, x0=.28, x1=-.28)
def voie(pas=.05):
    """Courbe fermée : points, tangentes, normales (haut du wagon), abscisses, vitesses conseillées."""
    AV = [(-3.9, -4.30, .86), (-4.7, -4.28, .86), (-5.6, -4.28, .86), (-6.35, -4.34, .86), (-6.82, -4.70, .86), (-6.95, -5.15, .86), (-6.82, -5.62, .86), (-6.35, -5.97, .86), (-5.4, -6.02, .86), (-4.5, -6.02, .86), (-3.7, -6.02, .87), (-2.75, -6.06, .93), (-1.9, -6.22, 1.13), (-.8, -6.38, 1.55),
          (.6, -6.42, 2.1), (2., -6.42, 2.65), (3.6, -6.42, 3.25), (5.2, -6.42, 3.85), (6.7, -6.34, 4.36), (7.75, -5.85, 4.74), (8.26, -4.8, 5.0), (8.38, -3., 5.2), (8.38, -1., 5.35), (8.38, 1., 5.5), (8.38, 3., 5.65), (8.26, 4.6, 5.8), (7.75, 5.62, 5.95), (6.7, 6.08, 6.15), (5.2, 6.15, 6.42), (3.6, 6.15, 6.72), (2.2, 6.10, 6.93), (1.1, 5.85, 6.98), (.42, 5.2, 6.80), (.28, 4.3, 6.10), (.28, 3.2, 5.05), (.28, 2.1, 4.10), (.28, 1.2, 3.64), (.28, .45, 3.55)]
    th = np.linspace(0, 2 * PI, 25); q = th / 2 / PI; B = BOUCLE; BO = [tuple(p) for p in np.c_[B['x0'] + (B['x1'] - B['x0']) * (q * q * (3 - 2 * q)), B['y'] - B['r'] * np.sin(th), B['z'] - B['r'] * np.cos(th)]]
    AP = [(-.29, -.95, 3.55), (-.40, -1.9, 3.54), (-.85, -2.72, 3.52), (-1.7, -3.20, 3.49), (-2.9, -3.32, 3.45), (-4.4, -3.36, 3.39), (-5.7, -3.52, 3.34), (-6.6, -3.86, 3.31), (-7.35, -4.02, 3.29), (-7.95, -3.76, 3.28), (-8.24, -3.15, 3.27), (-8.27, -2.2, 3.27), (-8.25, -1., 3.27), (-8.25, 1., 3.27), (-8.20, 2.2, 3.27), (-7.90, 3.25, 3.28), (-7.25, 4.02, 3.28), (-6.3, 4.38, 3.27), (-5., 4.45, 3.20), (-3.7, 4.40, 2.95), (-2.6, 4.22, 2.42), (-1.6, 3.9, 1.88), (-.7, 3.52, 1.38), (.1, 3.29, 1.08), (.9, 3.24, .985), (1.7, 3.24, .98), (2.6, 3.24, .98), (3.4, 3.18, .96), (4.08, 2.80, .89), (4.36, 2.1, .78), (4.08, 1.35, .65), (3.4, .88, .53), (2.4, .64, .43), (1.25, .52, .36), (.32, .18, .30), (-.24, -.52, .28), (-.38, -1.4, .30), (-.66, -2.25, .38), (-1.3, -2.95, .50), (-2.2, -3.52, .66), (-3.1, -4.08, .82)]
    P = np.array(AV + BO + AP, float); n = len(P); d = np.linalg.norm(np.roll(P, -1, 0) - P, axis=1) ** .5; t = np.r_[0, np.cumsum(d)]; Q = np.vstack([P, P[:1]])
    # spline cubique périodique (sans scipy) : système tridiagonal cyclique résolu en plein
    h = np.diff(t); S = np.zeros((n, n)); R = np.zeros((n, 3))
    for i in range(n): a, b = (i - 1) % n, (i + 1) % n; S[i, a] += h[a]; S[i, i] += 2 * (h[a] + h[i]); S[i, b] += h[i]; R[i] = 6 * ((P[b] - P[i]) / h[i] - (P[i] - P[a]) / h[a])
    K = np.linalg.solve(S, R); K = np.vstack([K, K[:1]]); u = np.linspace(0, t[-1], 30001)[:-1]; i = np.clip(np.searchsorted(t, u, 'right') - 1, 0, n - 1); a = (t[i + 1] - u)[:, None]; b = (u - t[i])[:, None]; k = h[i][:, None]
    C = (K[i] * a ** 3 + K[i + 1] * b ** 3) / (6 * k) + (Q[i] / k - K[i] * k / 6) * a + (Q[i + 1] / k - K[i + 1] * k / 6) * b
    def regulier(C, m=None):
        D = np.vstack([C, C[:1]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(D, axis=0), axis=1))]; m = m or int(round(s[-1] / pas)); x = np.arange(m) * s[-1] / m; return np.stack([np.interp(x, s, D[:, j]) for j in range(3)], 1), s[-1]
    lis = lambda X, e: np.real(np.fft.ifft(np.fft.fft(X, axis=0) * np.exp(-.5 * (2 * PI * np.fft.fftfreq(len(X)) * e / pas) ** 2)[:, None], axis=0))      # lissage périodique, e en mètres
    C, _ = regulier(C); C = lis(C, .09); C, L = regulier(C, len(C)); m = len(C); p = L / m; T = unit(np.roll(C, -1, 0) - np.roll(C, 1, 0)); k = lis((np.roll(C, -1, 0) - 2 * C + np.roll(C, 1, 0)) / p ** 2, .12)
    # vitesse : crémaillère lente, puis l'énergie de la chute, freinée ; puis allure de promenade
    iz = C[:, 2].argmax(); v = np.full(m, 1.1); w = 1.3 ** 2; frein = False
    for j in range(iz, m):
        w = max(1.5 ** 2, w - 2 * 9.81 * (C[j, 2] - C[j - 1, 2]) - .05 * w * p); fin = C[j, 0] < -6. and C[j, 2] > 2.9; frein = frein or fin
        if frein: w = max(1.7 ** 2, min(w, 3.2 ** 2) - 1.1 * p)
        v[j] = w ** .5
    v[-60:] = np.minimum(v[-60:], np.linspace(1.8, 1.1, 60)); v = np.maximum(lis(v[:, None], .25)[:, 0], .9)
    g = k * (v ** 2)[:, None] + A(0, 0, 9.81); g = g - T * np.sum(g * T, 1)[:, None]; H = unit(lis(unit(g), .18)); H = unit(H - T * np.sum(H * T, 1)[:, None]); return dict(P=C, T=T, H=H, L=L, pas=p, v=v, k=np.linalg.norm(k, axis=1))
def sequences(V):
    """Les temps forts, en abscisses (m)."""
    P, p = V['P'], V['pas']; n = len(P); s = np.arange(n) * p; top = int(P[:, 2].argmax()); B = BOUCLE; r = np.hypot(P[:, 1] - B['y'], P[:, 2] - B['z']); dans = np.where((np.abs(r - B['r']) < .06) & (np.abs(P[:, 0]) < .4) & (np.arange(n) > top))[0]
    bi = np.where((P[:, 2] < 1.15) & (P[:, 0] > -.2) & (P[:, 1] > .4) & (np.arange(n) > dans[-1]))[0]; q = lambda a, b: [round(float(s[a]), 2), round(float(s[b]), 2)]
    f = lambda c: int(np.argmin(np.linalg.norm(P - A(*c), axis=1))); return dict(gare=q(f((-4.5, -4.28, .86)), f((-4.5, -4.28, .86))), malle=q(f((-3.2, -6.04, .9)), f((-2.2, -6.15, 1.0))), cremaillere=q(f((-1.9, -6.22, 1.13)), top), plongeon=q(top, dans[0]), boucle=q(dans[0], dans[-1]), maison=q(f((-8.18, -2.1, 3.27)), f((-8.2, 2.2, 3.27))), baleine=q(f((-6.4, 4.35, 3.04)), f((-3.4, 4.38, 2.7))), billard=q(bi[0], bi[-1]))
def poser_voie(g, V, lod=0, table=None):
    """Rails, traverses, ampoules. `table` : atelier qui reçoit le bout posé sur la table du petit monde (il s'efface avec elle)."""
    P, T, H = V['P'], V['T'], V['H']; n = len(P); S = unit(np.cross(T, H)); e = .07; sur = (P[:, 2] < .875) & (P[:, 0] < -3.72); i0 = int(np.where(~sur & np.roll(sur, 1))[0][0]); I = (np.arange(n) + i0) % n; m = int((~sur).sum()); R_ = [(g, np.r_[I[:m], I[m % n]]), (table or g, np.r_[I[m:], I[0]])]; pa = 1 if not lod else 2
    for q, J_ in R_:
        J_ = J_[::pa]
        for d in (-1, 1): q.balaye('rail', (P + S * d * e)[J_], *rect(.022, .030, .006), haut=H[J_], ch=0)
        q.balaye('rail', (P - H * .045)[J_], *rect(.045, .030, .008), haut=H[J_], ch=0)
    k = int(V['L'] / .125); X = (np.arange(k) * n / k).astype(int)
    for j, i in enumerate(X[:: 1 if not lod else 4]):
        q = (table or g) if sur[i] else g; q.poutre('traverse', P[i] - S[i] * .130 - H[i] * .024, P[i] + S[i] * .130 - H[i] * .024, .040, .018, H[i], .004)
        if j % 3 == 0 and not lod and not sur[i]: [g.boule('ampoule', P[i] + S[i] * d * .145 - H[i] * .012, .014, 6) for d in (-1, 1)]

# ------------------------------------------------------------------ machines
def borne(g, d, bande, neon, ecran, i=0):
    """Borne d'arcade : 0,76 de large, 2 m ; écran 0,56 × 0,46 incliné. `d` : ce qui s'efface en vue d'usage."""
    w = .38; pr = A((-.36, .0), (-.36, .84), (-.47, .90), (-.455, .965), (-.13, 1.06), (.01, 1.55), (-.17, 1.63), (-.22, 1.90), (-.10, 2.0), (.38, 2.0), (.38, .0))
    for sg in (-1, 1):
        R = Repere(A(sg * w, 0, 0), A(0, 1, 0), A(0, 0, 1), A(sg, 0, 0)); g.plan('flanc', R, pr, (), .03); g.brut('flanc', np.c_[(pr[:, 0] + .47) / .9 * .8 + .1, bande / 3 + .02 + pr[:, 1] / 2.0 * .30, 0 * pr[:, 0]]); g.plan('caisse', R, pr, (), 0.); g.bande('caisse', R, pr, 0., .03, ferme=True)
        t = np.vstack([pr, pr[:1]]); g.tube(neon, R(t[1:-1, 0] , t[1:-1, 1], .032), .007, 5, R.n)
    q = lambda m, a, b, x=w: g.quad(m, (-x, a[0], a[1]), (x, a[0], a[1]), (x, b[0], b[1]), (-x, b[0], b[1]))
    q('caisse', pr[0], pr[1]); q('caisse', pr[1], pr[2]); q('caisse', pr[2], pr[3]); q('noir', pr[3], pr[4]); q('noir', pr[4], pr[5]); q('caisse', pr[5], pr[6]); q('caisse', pr[7], pr[8]); q('caisse', pr[8], pr[9]); q('caisse', pr[9], pr[10])
    a, b = pr[6] + (-.012, .012), pr[7] + (-.012, -.012); g.quad('fronton', (-w + .02, a[0], a[1]), (w - .02, a[0], a[1]), (w - .02, b[0], b[1]), (-w + .02, b[0], b[1]), (.18, 1 - (bande + 1) / 3 + .03, .82, 1 - bande / 3 - .03))
    n = unit(A(0, -(pr[5] - pr[4])[1], (pr[5] - pr[4])[0])); n = -n if n[1] > 0 else n; c = A(0, *(pr[4] + pr[5]) / 2); ey = unit(A(0, *(pr[5] - pr[4]))); R = Repere(c + n * .012, A(1, 0, 0), ey, -n)        # écran bombé, dans un cadre
    bombe = lambda a, b: R((a - .5) * .56, (b - .5) * .46, -.022 * np.cos((a - .5) * PI) * np.cos((b - .5) * PI))
    g.toile('ecran_noir', bombe, 12, 10); d.toile(ecran, lambda a, b: bombe(a, b) + n * .003, 12, 10)
    for m, l, e in (('caisse', .035, .05),): g.balaye(m, R(A(-.30, .30, .30, -.30), A(-.25, -.25, .25, .25), -.01), *rect(l, e, .01), haut=-n, ferme=True, ch=0)
    Rp = Repere(A(0, *(pr[3] + pr[4]) / 2), A(1, 0, 0), unit(A(0, *(pr[4] - pr[3]))), A(0, 0, -1)); g.tourne('noir', Rp(-.20, 0), A((.032, 0), (.030, .008), (.008, .012), (.007, .075)), 16); g.boule(('jaune', 'rouge', 'email_bleu')[i], Rp(-.20, 0) + A(0, 0, .095), .026, 14)
    for k in range(6): g.tourne(('rouge', 'jaune', 'email_bleu', 'creme')[(k + i) % 4], Rp(.02 + .075 * (k % 3) , -.035 + .07 * (k // 3)), A((.024, 0), (.024, .012), (.018, .018), (.001, .019)), 14)
    g.boite('fer', (0, -.365, .42), (.34, .02, .46), .01); g.boite('laiton', (-.07, -.378, .55), (.05, .01, .08)); g.boite('laiton', (.07, -.378, .55), (.05, .01, .08)); g.boite('ampoule', (-.07, -.385, .55), (.006, .004, .05), 0); g.boite('ampoule', (.07, -.385, .55), (.006, .004, .05), 0)
    X = A((-.17, 0), (-.20, .17), (-.10, .09), (0, .20), (.10, .09), (.20, .17), (.17, 0), (-.17, 0)); g.tube(neon, np.c_[X[:, 0], np.full(8, .05), 2.03 + X[:, 1]], .012, 8, (0, 1, 0)); [g.boule(neon, (x, .05, 2.05 + z), .020, 8) for x, z in ((-.20, .17), (0, .20), (.20, .17))]; g.poutre('fer', (0, .07, 1.99), (0, .07, 2.05), .03, .03)
    g.tourne('bois', (0, -.95, 0), A((.15, 0), (.15, .02), (.03, .04), (.025, .55), (.06, .60)), 20); g.tourne('velours_r', (0, -.95, .58), A((.16, 0), (.175, .03), (.165, .07), (.001, .085)), 24)
    return R
def pince(g, d, v):
    """Machine à pince : vitre 1,10 × 1,20 centrée à 1,35. `v` : la vitre (à part)."""
    w, p = .62, .52
    g.boite('rouge', (0, 0, .375), (2 * w, 2 * p, .75), .03); g.boite('laiton', (0, 0, .745), (2 * w + .05, 2 * p + .05, .035)); g.boite('bois', (0, 0, .04), (2 * w + .08, 2 * p + .08, .08))
    for x in (-1, 1):
        for y in (-1, 1): g.tourne('laiton', (x * (w - .035), y * (p - .035), .76), A((.035, 0), (.035, .03), (.022, .05), (.022, 1.14), (.035, 1.16), (.035, 1.19)), 14)
    g.boite('velours_bleu', (0, p - .03, 1.35), (2 * w - .1, .02, 1.19)); g.boite('velours_bleu', (0, 0, .765), (2 * w - .06, 2 * p - .06, .02))
    for k in range(9): a = -w + .1 + k * (2 * w - .2) / 8; g.tube('velours_bleu', A((a, p - .05, .77), (a + .01, p - .055, 1.3), (a, p - .05, 1.93)), .022, 8, (0, 1, 0))
    for s_ in (((-.55, -p + .03), (.55, -p + .03)), ((-w + .03, -p + .05), (-w + .03, p - .05)), ((w - .03, -p + .05), (w - .03, p - .05))): (a, b), (c, e) = s_; v.quad('verre_vitrine', (a, b, .77), (c, e, .77), (c, e, 1.94), (a, b, 1.94))
    # dais festonné
    g.boite('rouge', (0, 0, 2.03), (2 * w + .08, 2 * p + .08, .18), .02); g.boite('laiton', (0, 0, 1.945), (2 * w + .11, 2 * p + .11, .03)); g.boite('laiton', (0, 0, 2.125), (2 * w + .11, 2 * p + .11, .03))
    for k in range(8):
        a0, a1 = -w - .03 + k * (2 * w + .06) / 8, -w - .03 + (k + 1) * (2 * w + .06) / 8; t = np.linspace(0, PI, 9); R = Repere(A(0, -p - .055, 1.94), A(1, 0, 0), A(0, 0, 1), A(0, -1, 0)); o = np.c_[(a0 + a1) / 2 - np.cos(t) * (a1 - a0) / 2, -np.sin(t) * .07]; g.plan('rouge' if k % 2 else 'creme', R, o)
    for k in range(13): g.boule('ampoule', (-w - .01 + k * (2 * w + .02) / 12, -p - .06, 2.04), .017, 8)
    for k in range(9): [g.boule('ampoule', (s_ * (w + .055), -p + k * 2 * p / 8, 2.04), .017, 8) for s_ in (-1, 1)]
    for z, k in ((2.16, 1.), (2.28, .62), (2.38, .30)): g.boite('rouge', (0, 0, z), (2 * w * k, 2 * p * k, .11), .03)
    g.boule('laiton', (0, 0, 2.47), .05, 12)
    # pupitre, trappe, manette
    g.boite('caisse', (0, -p - .09, .80), (.62, .20, .05), .015); g.tourne('fer', (-.15, -p - .09, .82), A((.03, 0), (.008, .01), (.007, .09)), 12); g.boule('jaune', (-.15, -p - .09, .93), .028, 12); g.tourne('rouge', (.15, -p - .09, .825), A((.04, 0), (.04, .016), (.001, .03)), 18)
    g.boite('noir', (.36, -p - .005, .36), (.34, .02, .30)); g.boite('laiton', (.36, -p - .012, .52), (.38, .02, .03)); g.boite('laiton', (-.3, -p - .01, .38), (.16, .02, .24))
    # la grue (calque) et les peluches
    d.boite('laiton', (0, .02, 1.90), (2 * w - .1, .05, .04)); d.boite('fer', (.12, .02, 1.86), (.16, .16, .07)); d.tube('fer', A((.12, .02, 1.85), (.12, .02, 1.58)), .009, 6, (1, 0, 0)); d.tourne('laiton', (.12, .02, 1.50), A((.05, 0), (.06, .03), (.03, .07), (.02, .10)), 16)
    for k in range(3): a = k * 2 * PI / 3; c = lambda r, z: (.12 + r * math.cos(a), .02 + r * math.sin(a), z); d.tube('laiton', A(c(.045, 1.50), c(.13, 1.43), c(.12, 1.33), c(.05, 1.28)), .010, 6)
    for k, (x, y, z, s_, c) in enumerate(((-.36, -.15, .87, 1.0, 'pel_violet'), (-.05, -.2, .86, .9, 'pel_bleu'), (.26, -.05, .87, 1.05, 'pel_creme'), (-.2, .18, .90, 1.1, 'pel_miel'), (.12, .22, .90, 1., 'pel_rose'), (.42, .2, .88, .9, 'pel_miel'), (-.42, .22, .9, .9, 'pel_bleu'), (-.12, .05, 1.10, .9, 'pel_rose'), (.2, .12, 1.12, .8, 'pel_violet'))): peluche(d, (x, y, z), c, s_, k)
def peluche(g, p, mat, e=1., k=0, az=0.):
    """Une bête douce, drôle, jamais deux pareilles ; assise, 30 cm environ."""
    with g.en(p, az + (k * 47) % 50 - 25, e, x=(k * 13) % 14 - 7):
        g.boule(mat, (0, 0, 0), .105, 16, 1.05); g.boule(mat, (0, -.015, .155), .095, 16, .92); g.boule('pel_creme', (0, -.055, -.005), .072, 12, 1.1)
        o = k % 5
        if o == 0: [g.tourne('creme', (x, 0, .23), A((.018, 0), (.012, .04), (.001, .07)), 8, axe=(x * 8, 0, 1)) for x in (-.05, .05)]
        elif o == 1:
            for i in range(6): a = (i - 2.5) * .55; g.tube(mat, A((.08 * math.sin(a), -.03, -.05), (.15 * math.sin(a), -.10 - .02 * (i % 2), -.09), (.19 * math.sin(a), -.15, -.06)), .024, 8)
        elif o == 2: [g.balaye(mat, A((x, .0, .22), (x * 1.25, .01, .32), (x * 1.6, .0, .38)), *rect(.05, .024, .008), haut=(0, 1, 0), ech=A(.8, 1., .5)) for x in (-.04, .04)]
        elif o == 3: [g.boule(mat, (x, .0, .235), .034, 10) for x in (-.07, .07)]
        else: [g.tourne(mat, (0, .0, .235 + .0 * i), A((.02, 0), (.014, .05), (.001, .09)), 8, axe=(i * .5, .2, 1)) for i in (-1, 0, 1)]
        if o != 1: [g.boule(mat, (x, -.09, -.08), .04, 10) for x in (-.06, .06)]; [g.boule(mat, (x, -.05, .035), .032, 10) for x in (-.105, .105)]
        for x in (-.035, .035): g.boule('porcelaine', (x, -.095, .175), .022, 10); g.boule('gros_oeil', (x * .9, -.113, .177), .011, 8)
        if k % 3 == 0: g.boule('porcelaine', (0, -.10, .20), .020, 10); g.boule('gros_oeil', (0, -.118, .203), .010, 8)
        g.boule('gros_oeil', (0, -.108, .145), .010, 8)
def flipper(g, d, v):
    """Flipper : aire 0,62 × 1,20 inclinée à 7°, centre à 0,96 m. Le plateau est nu ; rien de ce qui bouge n'est peint."""
    with g.en((0, 0, .96), x=7.):
        for x in (-1, 1): g.boite('bois', (x * .345, 0, -.02), (.05, 1.36, .30), .012); g.boite('laiton', (x * .345, 0, .135), (.06, 1.38, .018))
        g.boite('bois', (0, -.665, -.045), (.74, .05, .25), .012); g.boite('laiton', (0, -.665, .09), (.76, .07, .03)); g.boite('bois', (0, .665, -.02), (.74, .05, .30), .012); g.boite('toile_bleue', (0, 0, -.045), (.66, 1.30, .05)); g.boite('bois', (0, 0, -.12), (.72, 1.3, .08), .01)
        g.toile('ecran_noir' if False else 'velours_bleu', lambda a, b: np.stack([(a - .5) * .62, (b - .5) * 1.20, 0 * a], -1), 1, 1)
        g.boite('rouge', (-.385, -.52, .0), (.03, .05, .05)); g.boite('rouge', (.385, -.52, .0), (.03, .05, .05)); g.tourne('laiton', (.25, -.70, -.03), A((.02, 0), (.02, .03), (.008, .035), (.008, .11), (.022, .115), (.02, .14)), 14, axe=(0, -1, 0))
        # contenu au repos, pour les vues d'ensemble
        for x, y, c in ((-.13, .28, 'neon_rose'), (.13, .30, 'neon_cyan'), (0, .12, 'neon_or')): d.tourne('creme', (x, y, 0), A((.055, 0), (.055, .05), (.045, .06)), 18); d.tourne(c, (x, y, .06), A((.05, 0), (.03, .015), (.001, .018)), 18)
        for x in (-1, 1): d.poutre('creme', (x * .14, -.43, .02), (x * .03, -.49, .02), .03, .025); d.poutre('laiton', (x * .25, -.30, .02), (x * .15, -.42, .02), .015, .03)
        for k in range(10): d.boule('ampoule', (-.28 + .062 * k, .52 + .03 * math.sin(k), .02), .009, 6)
    for x in (-1, 1):
        for y, z in ((-.62, .78), (.62, .92)): g.tourne('laiton', (x * .33, y, 0), A((.03, 0), (.035, .01), (.016, .05), (.024, z * .6), (.032, z)), 12)
    # fronton : le manoir en coupe, la nuit, petites fenêtres
    g.boite('bois', (0, .78, 1.58), (.78, .18, .84), .02); g.quad('flanc', (-.35, .685, 1.22), (.35, .685, 1.22), (.35, .685, 1.94), (-.35, .685, 1.94), (.1, .36, .9, .64)); g.balaye('laiton', A((-.37, .68, 1.20), (.37, .68, 1.20), (.37, .68, 1.96), (-.37, .68, 1.96)), *rect(.03, .03, .008), haut=(0, 1, 0), ferme=True, ch=0)
    for k in range(11): g.boule('ampoule', (-.37 + .074 * k, .675, 2.03), .012, 8)
def ordinateur(g, d):
    """Vieil ordinateur : écran 0,36 × 0,27 bombé ; origine au centre de l'écran, le joueur en -Y."""
    w, h = .25, .215; R = Repere(A(0, 0, 0), A(1, 0, 0), A(0, 0, 1), A(0, 1, 0)); bo = lambda a, b: R((a - .5) * .36, (b - .5) * .27, .012 - .024 * np.cos((a - .5) * PI * .96) * np.cos((b - .5) * PI * .96)); g.toile('ecran_noir', bo, 16, 12); d.toile('ecran_vert', lambda a, b: bo(a, b) - A(0, .002, 0), 16, 12)
    def anneau(a, b, y0, y1, m):      # façade évidée : quatre côtés arrondis
        for (x0, z0), (x1, z1) in zip(((-a[0], -a[1]), (a[0], -a[1]), (a[0], a[1]), (-a[0], a[1])), ((a[0], -a[1]), (a[0], a[1]), (-a[0], a[1]), (-a[0], -a[1]))): k = b[0] / a[0], b[1] / a[1]; g.quad(m, (x0, y0, z0), (x1, y0, z1), (x1 * k[0], y1, z1 * k[1]), (x0 * k[0], y1, z0 * k[1]))
    anneau((w, h), (.205, .165), -.03, -.034, 'beige'); anneau((.205, .165), (.18, .135), -.034, .012, 'beige_sombre'); anneau((w, h), (w + .004, h + .004), -.03, -.015, 'beige'); anneau((w + .004, h + .004), (w - .02, h - .02), -.015, .20, 'beige'); anneau((w - .02, h - .02), (.14, .12), .20, .40, 'beige'); g.quad('beige', (-.14, .40, -.12), (.14, .40, -.12), (.14, .40, .12), (-.14, .40, .12))
    for k in range(9): g.boite('beige_sombre', (0, .10 + k * .012, h - .012 + .004), (.30, .005, .012), 0)
    g.boite('beige', (0, .10, -h - .025), (.26, .22, .05), .015); g.boite('beige', (0, .10, -h - .10), (.56, .42, .10), .014); g.boite('noir', (.13, -.112, -h - .09), (.17, .006, .022), 0); g.boite('beige_sombre', (.13, -.114, -h - .12), (.17, .006, .012), 0); g.boule('ampoule', (-.22, -.113, -h - .12), .005, 8); g.boite('beige_sombre', (-.14, -.112, -h - .10), (.14, .006, .05), 0)
    for k, c in enumerate(('rouge', 'jaune', 'email_vert', 'email_bleu')): g.boite(c, (.155 + .012 * (k % 2), -.032, -.185 + .012 * (k // 2)), (.010, .006, .010), 0)
    with g.en((-.03, -.36, -h - .135), x=5.):
        g.boite('beige', (0, 0, 0), (.50, .19, .03), .008)
        for r in range(4):
            for c in range(13): g.boite('creme' if c not in (0, 12) else 'beige_sombre', (-.215 + c * .0355, .065 - r * .036, .022), (.030, .030, .016), .004)
        g.boite('creme', (0, -.078, .022), (.20, .028, .016), .004)
    g.tourne('beige', (.34, -.36, -h - .148), A((.03, 0), (.034, .012), (.028, .03), (.001, .036)), 16); g.tube('beige_sombre', A((.34, -.33, -h - .14), (.36, -.22, -h - .145), (.30, -.05, -h - .145), (.20, .1, -h - .145)), .004, 6)
def table_echecs(g, d):
    """Table ronde, dessus à 0,695 m ; plateau à tiroir de 0,70 m, 64 cases de 8 cm à 0,74 m, et pièces au repos, dans `d` : le jeu les dessine."""
    g.tourne('bois', (0, 0, 0), A((.001, .0), (.30, .0), (.31, .03), (.16, .07), (.07, .13), (.055, .30), (.09, .42), (.05, .52), (.10, .62), (.24, .649), (.001, .65)), 36); g.tourne('bois_clair', (0, 0, .649), A((.001, 0), (.60, 0), (.625, .012), (.625, .036), (.60, .046), (.001, .046)), 64); g.tourne('laiton', (0, 0, .664), A((.626, 0), (.632, .008), (.626, .016)), 64)
    g.tourne('cuir', (0, 0, .649), A((.57, .046), (.565, .0475), (.001, .0475)), 64); g.tourne('rail', (0, 0, .649), A((.585, .0462), (.58, .049), (.57, .049), (.565, .0475)), 64)
    d.boite('damier_b', (0, 0, .715), (.70, .70, .040), .006); d.balaye('laiton', A((-.33, -.33, .737), (.33, -.33, .737), (.33, .33, .737), (-.33, .33, .737)), *rect(.008, .004, .001), ferme=True, ch=0)
    for i in range(8):
        for j in range(8): d.boite('damier_a' if (i + j) % 2 else 'damier_b', (-.28 + i * .08, -.28 + j * .08, .7365), (.0792, .0792, .007), .0008)
    pi = dict(t=A((.026, 0), (.028, .006), (.018, .012), (.020, .045), (.026, .05), (.024, .062), (.001, .062)), p=A((.022, 0), (.024, .005), (.010, .012), (.009, .026), (.017, .034), (.016, .050), (.001, .058)), h=A((.026, 0), (.028, .006), (.012, .014), (.010, .055), (.020, .066), (.018, .085), (.004, .10), (.001, .11)))
    for c, (m1, m2, y, s_) in enumerate((('porcelaine', 'laiton', -.28, 1), ('velours_bleu', 'velours_bleu', .28, -1))):
        for i in range(8):
            x = -.28 + i * .08; d.tourne(m1, (x, y + s_ * .08, .74), pi['p'], 14); k = min(i, 7 - i); q = pi['t'] if k == 0 else pi['h'] * (1, (.72, .85, 1., 1.1)[k]); d.tourne(m2 if i % 2 else m1, (x, y, .74), q, 16)
            if i == 4 - c: d.boule('laiton', (x, y, .74 + .125), .012, 8)
def barque(g):
    """Canapé-barque : 2,3 m, coque de bois peinte, velours, falot à la proue ; on s'assoit face à -Y… le joueur regarde +Y."""
    L = 1.15; n = 28
    def coque(a, b):
        x = (a - .5) * 2; e = np.abs(x); lar = .46 * np.clip(1 - e ** 2.6, 0, 1) ** .6 + .02; r = (b - .5) * 2; z0 = .04 + .30 * e ** 3.; z1 = .46 + .34 * e ** 2.4 + .16 * np.clip(-r, 0, 1) * (1 - e ** 2); q = np.abs(r) ** .55
        return np.stack([x * L * (1 + .05 * q * e), r * lar * (.55 + .45 * np.abs(r)) + .0 * x, z0 + (z1 - z0) * np.abs(r) ** 1.8], -1)
    g.toile('bleu', coque, n * 2, 24, (4, 2))
    for r in (0., 1.): a = np.linspace(0, 1, 50); P = coque(a, np.full(50, r)); g.balaye('bois_clair', P + A(0, 0, .01), *rect(.05, .035, .01), ch=0)
    for k in (.18, .33, .67, .82): b = np.linspace(.02, .98, 24); g.balaye('bois_clair', coque(np.full(24, k), b) * (1, 1.01, 1) - A(0, 0, .008), *rect(.045, .02, .006), haut=(1, 0, 0), ch=0)
    # assise et dossier : boudins de velours ; le dossier est du côté -Y
    for i in range(3): x = (i - 1) * .58; g.toile('velours_r', lambda a, b, x=x: np.stack([x + (a - .5) * .57, -.06 + (b - .5) * .62, .36 + .13 * ((1 - (2 * a - 1) ** 6) * (1 - (2 * b - 1) ** 6)).clip(0) ** .4], -1), 14, 14)
    for i in range(5): x = (i - 2) * .37; g.toile('velours_r', lambda a, b, x=x: np.stack([x + (a - .5) * .365, -.34 - .10 * b - .09 * np.sin(a * PI) ** .6 * 0 + .09 * ((1 - (2 * a - 1) ** 4) * (1 - (2 * b - 1) ** 6)).clip(0) ** .5, .42 + .46 * b * (1 - .18 * (x / .9) ** 2)], -1), 12, 12)
    g.poutre('bois_clair', (-.95, -.46, .80), (.95, -.46, .80), .05, .06, n=1)
    for x in (-1, 1): g.tube('corde', A((x * 1.20, 0, .78), (x * 1.32, -.02, .5), (x * 1.36, -.05, .12), (x * 1.5, -.1, .02)), .012, 6)
    g.tube('bois_clair', A((1.12, 0, .74), (1.20, 0, 1.15), (1.10, 0, 1.45), (.98, 0, 1.48)), .018, 8, (0, 1, 0))
    with g.en((.98, 0, 1.18)): lanterne(g)
def lanterne(g, e=1.):
    with g.en((0, 0, 0), ech=e):
        g.tourne('laiton', (0, 0, 0), A((.001, 0), (.055, 0), (.06, .012), (.045, .02)), 8); g.tourne('laiton', (0, 0, .15), A((.055, 0), (.065, .008), (.03, .05), (.01, .06), (.01, .085), (.001, .09)), 8); [g.poutre('laiton', (.048 * math.cos(a), .048 * math.sin(a), .015), (.048 * math.cos(a), .048 * math.sin(a), .155), .008, .008) for a in np.arange(6) * PI / 3]; g.tourne('ampoule', (0, 0, .03), A((.014, 0), (.018, .03), (.010, .07), (.001, .09)), 10)
def cabine(g, d):
    """La cabine : 1,05 × 1,05 × 2,4 ; rideau, lumière dorée, cadran gradué de « moi » à « miette » (cinq silhouettes de plus en plus petites)."""
    w = .53
    for x in (-1, 1):
        for y in (-1, 1): g.poutre('pourpre', (x * w, y * w, 0), (x * w, y * w, 2.12), .09, .09, (0, 1, 0), .02); g.boule('laiton', (x * w, y * w, 2.56), .035, 10); g.tourne('laiton', (x * w, y * w, 2.40), A((.05, 0), (.03, .03), (.02, .13)), 10)
    for x in (-1, 1): g.boite('pourpre', (x * w, 0, 1.05), (.03, 2 * w, 2.1)); [g.balaye('laiton', A((x * (w + .02), -.38, z0), (x * (w + .02), .38, z0), (x * (w + .02), .38, z1), (x * (w + .02), -.38, z1)), *rect(.018, .012, .004), haut=(1, 0, 0), ferme=True, ch=0) for z0, z1 in ((.15, .85), (1.0, 1.95))]
    g.boite('pourpre', (0, w, 1.05), (2 * w, .03, 2.1)); g.boite('bois', (0, 0, .05), (1.2, 1.2, .10), .02); g.boite('bois', (0, 0, 2.2), (1.22, 1.22, .20), .03); g.boite('laiton', (0, 0, 2.10), (1.26, 1.26, .03)); g.boite('laiton', (0, 0, 2.31), (1.26, 1.26, .03)); g.boite('bois', (0, 0, 2.36), (1.0, 1.0, .09), .03); g.tourne('pourpre', (0, 0, 2.40), A((.48, 0), (.40, .08), (.16, .16), (.05, .28), (.001, .30)), 28); g.boule('laiton', (0, 0, 2.72), .05, 12)
    g.boite('ampoule', (0, .2, 2.085), (.5, .5, .01), 0); g.tourne('bois', (0, .15, .10), A((.14, 0), (.03, .03), (.03, .40), (.15, .43), (.15, .46), (.001, .48)), 20)
    def rideau(a, b, x0, x1, tir): x = x0 + (x1 - x0) * a * (1 - tir * (1 - np.abs(b - .45) * 1.2).clip(0)); return np.stack([x, -w + .02 + .035 * np.sin(a * 34) * (1.1 - .3 * b), .13 + 1.93 * b], -1)
    g.toile('velours_r', lambda a, b: rideau(a, b, -w + .05, -.02, .35), 70, 14); g.toile('velours_r', lambda a, b: rideau(a, b, w - .05, .30, .1), 40, 14); g.tube('laiton', A((-w, -w, 2.07), (w, -w, 2.07)), .014, 8)
    # le cadran, au-dessus de l'entrée
    R = Repere(A(0, -.625, 2.22), A(1, 0, 0), A(0, 0, 1), A(0, 1, 0)); t = np.linspace(0, 2 * PI, 41)[:-1]; g.plan('cadran', R, np.c_[.17 * np.cos(t), .17 * np.sin(t)]); g.tube('laiton', R(.175 * np.cos(t), .175 * np.sin(t), -.01), .018, 8, (0, 1, 0), ferme=True)
    for k in range(5):
        a = math.radians(205 - k * 57.5); s_ = .062 * .68 ** k; c = A(.115 * math.cos(a), .115 * math.sin(a)); q = lambda u, z: R(c[0] + u * s_, c[1] + z * s_, -.006); g.boule('noir', q(0, .42), s_ * .17, 8); g.poutre('noir', q(0, .2), q(0, -.1), s_ * .34, .004, (0, 1, 0), 0); [g.poutre('noir', q(u, -.1), q(u * 1.3, -.5), s_ * .12, .004, (0, 1, 0), 0) for u in (-.1, .1)]; g.poutre('noir', q(-.42, .0), q(.42, .05), s_ * .10, .004, (0, 1, 0), 0)
    d.poutre('rouge', R(0, 0, -.014), R(-.095, .03, -.014), .012, .006, (0, 1, 0), .002); d.boule('laiton', R(0, 0, -.016), .014, 8)
def diable(g):
    """La boîte du diable trop timide : 0,46 de côté, manivelle à droite, couvercle entrouvert d'un doigt ; le diable n'y est pas peint."""
    c = .23
    for k, (m, x, y, a) in enumerate((('email_bleu', 0, -c, 0), ('rouge', c, 0, 90), ('email_bleu', 0, c, 180), ('rouge', -c, 0, 270))):
        with g.en((x, y, c), -a):
            g.boite(m, (0, .008, 0), (2 * c, .016, 2 * c), .004); q = np.linspace(0, 2 * PI, 11)[:-1] + PI / 2; r = np.where(np.arange(10) % 2, .055, .14); R = Repere(A(0, -.002, 0), A(1, 0, 0), A(0, 0, 1), A(0, 1, 0)); g.pan('jaune', R, np.c_[r * np.cos(q), r * np.sin(q)], .006); g.balaye('laiton', R(A(-c, c, c, -c) * .96, A(-c, -c, c, c) * .96, -.004), *rect(.025, .012, .004), haut=(0, 1, 0), ferme=True, ch=0)
    g.boite('noir', (0, 0, .02), (.44, .44, .02), 0)
    with g.en((0, c, 2 * c + .012), x=11.): g.boite('rouge', (0, -c, .012), (.49, .49, .024), .008); g.boite('laiton', (0, -2 * c - .005, .008), (.06, .02, .05)); [g.boite('laiton', (x * .225, y - c, .013), (.05, .05, .032)) for x in (-1, 1) for y in (-.225, .225)]
    g.tube('laiton', A((c, 0, .22), (c + .06, 0, .22), (c + .065, 0, .32), (c + .075, 0, .335)), .012, 8, (0, 1, 0)); g.tourne('bois_clair', (c + .07, 0, .335), A((.001, 0), (.018, .005), (.022, .03), (.016, .07), (.001, .075)), 12, axe=(1, 0, .0))
def cheval(g, robe='creme'):
    """Cheval à bascule, peint : 1,15 m au garrot tout compris. Tête vers +Y."""
    a = np.linspace(-1, 1, 25); q = lambda P, r, m=robe, h=(1, 0, 0), e=None: g.tube(m, A(*P), r, 12, h, ech=e)
    for x in (-.17, .17): P = np.c_[np.full(25, x), a * .72, .06 + .17 * a ** 2]; g.balaye('rouge', P, *rect(.045, .07, .012), haut=(1, 0, 0), ch=.01); g.balaye('jaune', P + (np.sign(x) * .026, 0, 0), *rect(.012, .03, .004), haut=(1, 0, 0), ch=0)
    for y in (-.42, .42): g.poutre('rouge', (-.2, y, .13), (.2, y, .13), .06, .035)
    y = np.linspace(-1, 1, 15); g.tube(robe, np.c_[0 * y, y * .36, .70 + .03 * y ** 2], .165, 18, (1, 0, 0), ech=np.sqrt(np.clip(1 - (y * .97) ** 4, 0, 1)) + .02)
    q([(0, .26, .76), (0, .40, .92), (0, .46, 1.08), (0, .47, 1.17)], .095, e=A(1.25, 1., .82, .66)); q([(0, .41, 1.18), (0, .50, 1.17), (0, .62, 1.08), (0, .69, 1.03)], .075, e=A(.85, 1.05, .78, .66)); g.boule(robe, (0, .69, 1.03), .050, 12)
    for x in (-1, 1):
        g.tourne(robe, (x * .045, .42, 1.22), A((.022, 0), (.024, .03), (.001, .09)), 8); g.boule('gros_oeil', (x * .066, .52, 1.17), .016, 10); g.boule('bouche', (x * .030, .725, 1.045), .009, 6)
        q([(x * .09, .27, .64), (x * .13, .40, .46), (x * .15, .36, .30), (x * .17, .46, .15)], .055, e=A(1.2, .9, .62, .6)); q([(x * .09, -.27, .64), (x * .13, -.34, .46), (x * .15, -.46, .32), (x * .17, -.44, .15)], .060, e=A(1.3, .95, .6, .6)); [g.tourne('bois', (x * .17, yy, .12), A((.045, 0), (.04, .05), (.03, .06)), 10) for yy in (.46, -.44)]
    r = np.random.default_rng(3)
    for i in range(70): t = r.uniform(); p = A(r.normal(0, .02), .33 + .11 * t + r.normal(0, .012), .88 + .36 * t); g.tube('laine' if False else 'corde', A(p, p + (r.choice((-1, 1)) * r.uniform(.05, .11), -.03, -.02), p + (r.choice((-1, 1)) * r.uniform(.08, .14), -.06, -.16)), .010, 4)
    for i in range(50): g.tube('corde', A((r.normal(0, .015), -.35, .78), (r.normal(0, .03), -.48, .80), (r.normal(0, .05), -.58, .58 + r.normal(0, .05)), (r.normal(0, .05), -.56, .36 + r.normal(0, .05))), .011, 4)
    t = np.linspace(-1.1, 1.1, 13); g.balaye('rouge', np.c_[.178 * np.sin(t * 1.3), -.02 + 0 * t, .70 + .178 * np.cos(t * 1.3)], *rect(.30, .016, .006), haut=(0, 1, 0), ch=0); g.boule('velours_r', (0, -.02, .875), .13, 14, .34); g.balaye('jaune', np.c_[.186 * np.sin(t * 1.3), .14 + 0 * t, .70 + .186 * np.cos(t * 1.3)], *rect(.02, .01, .003), haut=(0, 1, 0), ch=0)
    g.tube('rouge', A((-.06, .60, 1.13), (0, .62, 1.16), (.06, .60, 1.13), (.05, .58, 1.05), (0, .57, 1.01), (-.05, .58, 1.05)), .008, 6, ferme=True); g.tube('rouge', A((.07, .60, 1.10), (.12, .40, .98), (.05, .18, .90)), .007, 6); g.tube('rouge', A((-.07, .60, 1.10), (-.12, .40, .98), (-.05, .18, .90)), .007, 6)
def ballon(g, r=.24):
    t = np.linspace(0, PI, 15)
    for k in range(8): g.toile('rouge' if k % 2 else 'creme', lambda a, b, k=k: np.stack([r * np.sin(b * PI) * np.cos((k + a) * PI / 4), r * np.sin(b * PI) * np.sin((k + a) * PI / 4), -r * np.cos(b * PI)], -1), 6, 20)
    for d in (-1, 1): g.tourne('email_bleu', (0, 0, d * r * .985), A((.001, 0), (.06, -.004), (.065, -.012)) * (1, d), 16)
def lustre_manege(g, h):
    """Le manège pendu à l'envers : plancher au plafond, toit en bas, chevaux la tête en bas. Centre (0,0,0) ; rayon 0,86 ; tient dans une sphère de 1 m."""
    n = 8; t = np.arange(48) * 2 * PI / 48
    g.tourne('rouge', (0, 0, .34), A((.001, .07), (.80, .07), (.86, .05), (.86, -.03), (.80, -.05), (.001, -.05)), 64); g.tourne('laiton', (0, 0, .34), A((.865, .05), (.885, .01), (.865, -.03)), 64); g.tourne('creme', (0, 0, .29), A((.001, -.004), (.79, -.004)), 64)
    g.tourne('laiton', (0, 0, -.38), A((.10, 0), (.10, .10), (.15, .14), (.09, .2), (.09, .5), (.14, .55), (.14, .66)), 20); [g.boule('miroir', (.10 * math.cos(a), .10 * math.sin(a), -.02), .05, 12, 2.4) for a in np.arange(8) * PI / 4]
    for k in range(16):      # le toit rayé, pointe en bas
        g.toile('rouge' if k % 2 else 'creme', lambda a, b, k=k: np.stack([(.80 * (1 - b) ** .8 + .03) * np.cos((k + a) * PI / 8), (.80 * (1 - b) ** .8 + .03) * np.sin((k + a) * PI / 8), -.36 - .36 * b ** 1.25], -1), 5, 10)
        a0 = (k + np.linspace(0, 1, 7)) * PI / 8; P = np.c_[.83 * np.cos(a0), .83 * np.sin(a0), np.full(7, -.36)]; Q = P + np.c_[0 * a0, 0 * a0, .09 * np.sin(np.linspace(0, PI, 7)) + .03]; g.ajoute('creme' if k % 2 else 'rouge', np.vstack([P, Q]), [(i, i + 1, i + 8, i + 7) for i in range(6)])
    g.tourne('laiton', (0, 0, -.36), A((.835, -.02), (.85, 0), (.835, .02)), 64); g.boule('laiton', (0, 0, -.78), .05, 12); g.boule('ampoule', (0, 0, -.86), .022, 10)
    for a in t: g.boule('ampoule', (.872 * math.cos(a), .872 * math.sin(a), .34), .015, 8); g.boule('ampoule', (.845 * math.cos(a + .06), .845 * math.sin(a + .06), -.385), .013, 8)
    for k in range(n):
        a = k * 2 * PI / n; c = A(.62 * math.cos(a), .62 * math.sin(a), 0); z = .05 + .07 * math.sin(a * 3); g.tube('laiton', A(c + (0, 0, .29), c + (0, 0, -.38)), .010, 8, (1, 0, 0))
        with g.en(c + A(0, 0, z), 90 - math.degrees(a) + 90, .30):      # cheval la tête en bas : retourné autour de Y
            with g.en((0, 0, .70), y=180.): cheval_simple(g, ('creme', 'porcelaine', 'jaune')[k % 3])
    for k in range(12):      # bougies sur le plancher, debout, elles
        a = (k + .5) * PI / 6; c = A(.80 * math.cos(a), .80 * math.sin(a), .42); g.tourne('laiton', c, A((.02, 0), (.045, .02), (.05, .035), (.02, .03)), 12); g.tourne('cire', c + (0, 0, .03), A((.020, 0), (.020, .11), (.001, .112)), 10, teinte=.8); h.flamme(g.monde(c + A(0, 0, .15)), .045)
def cheval_simple(g, robe):
    y = np.linspace(-1, 1, 9); g.tube(robe, np.c_[0 * y, y * .36, .70 + .03 * y ** 2], .16, 10, (1, 0, 0), ech=np.sqrt(np.clip(1 - (y * .97) ** 4, 0, 1)) + .02); g.tube(robe, A((0, .26, .76), (0, .42, .94), (0, .47, 1.15)), .09, 8, (1, 0, 0), ech=A(1.2, .95, .7)); g.tube(robe, A((0, .42, 1.17), (0, .55, 1.12), (0, .69, 1.03)), .07, 8, (1, 0, 0), ech=A(1., 1., .7)); g.boule('rouge', (0, -.02, .86), .14, 10, .4); g.balaye('corde', A((0, .30, .95), (0, .38, 1.1), (0, .40, 1.24)), *rect(.03, .12, .01), haut=(1, 0, 0), ch=0); g.tube('corde', A((0, -.34, .78), (0, -.5, .78), (0, -.58, .5)), .035, 6, (1, 0, 0))
    for x in (-1, 1): g.tube(robe, A((x * .09, .27, .62), (x * .12, .48, .50), (x * .12, .44, .28)), .045, 6, (1, 0, 0)); g.tube(robe, A((x * .09, -.27, .62), (x * .12, -.40, .46), (x * .12, -.55, .28)), .05, 6, (1, 0, 0))
def baleine(g, v):
    """Baleine de peluche en patchwork, traversée par la voie (axe donné par v : points de la voie de la queue à la gueule). Ouverture libre : 0,62 m."""
    P = np.asarray(v, float); m = len(P); T = unit(np.gradient(P, axis=0)); S = unit(np.cross(T, (0, 0, 1))); U = np.cross(S, T); s = np.linspace(0, 1, m)
    ray = np.interp(s, (0, .10, .25, .45, .68, .88, 1), (.34, .48, .70, .92, 1.02, 1.0, .90)); ec = np.interp(s, (0, .3, .7, 1), (.05, .18, .30, .33)); I_ = np.arange(m)     # le corps est porté au-dessus de la voie
    def peau(a, b, k=1., d=0.):
        i = np.asarray(b, float) * (m - 1); j = np.clip(i.astype(int), 0, m - 2); f = (i - j)[..., None]; c = P[j] * (1 - f) + P[j + 1] * f; r = np.interp(i, I_, ray)[..., None] * k + np.asarray(d, float)[..., None]; u, w = S[j], U[j]; t = (np.asarray(a, float) * 2 * PI)[..., None]; e = np.interp(i, I_, ec)[..., None]; cap = 1 + .018 * np.sin(a * 40)[..., None] * np.cos(b * 46)[..., None]; return c + w * e + (u * np.cos(t) * 1.04 + w * np.sin(t) * np.where(np.sin(t) < 0, .80, .92)) * r * cap
    g.toile('patch', lambda a, b: peau(a, b), 72, 60, (3.2, 2.2)); g.toile('velours_r', lambda a, b: peau(a, b * .98, .88), 48, 30); cr = lambda a, b: peau(.56 + a * .38, .28 + b * .72, 1., .012 + .018 * np.abs(np.sin(a * 13 * PI))); g.toile('toile_creme', cr, 90, 30)        # ventre crème à sillons
    # la face : du contour du corps à la gueule, un large sourire
    Cb, Tb, Sb, Ub = P[-1], T[-1], S[-1], U[-1]; levre = lambda t: Cb + Tb * .26 + Sb * (.66 * np.cos(t))[..., None] + Ub * (.05 + np.where(np.sin(t) > 0, .44, .40) * np.sin(t) + .15 * np.cos(t) ** 6)[..., None]
    def face(a, b): t = a * 2 * PI; c0 = peau(a, np.ones_like(a)); c1 = levre(t); q = b[..., None]; return c0 * (1 - q) + c1 * q + Tb * (.17 * np.sin(b * PI) + .05 * b * 0)[..., None]
    g.toile('patch', lambda a, b: face(a * .5, b), 48, 14, (1.6, .5)); g.toile('toile_creme', lambda a, b: face(.5 + a * .5, b) + Tb * (.012 * np.abs(np.sin(a * 17 * PI)))[..., None], 90, 14)
    t = np.arange(64) * PI / 32; g.tube('toile_creme', levre(t), .062, 12, Tb, ferme=True); g.toile('velours_r', lambda a, b: levre(a * 2 * PI) * (1 - .0 * b[..., None]) - Tb * (b * .45)[..., None] + (Cb - levre(a * 2 * PI)) * (.10 * b)[..., None], 48, 6); g.tube('toile_creme', peau(np.linspace(0, 1, 49)[:-1], np.zeros(48), .97), .04, 10, T[0], ferme=True)
    for x in np.linspace(.22, PI - .22, 17): g.tourne('porcelaine', levre(A(x))[0] - Tb * .03, A((.030, 0), (.024, .05), (.001, .12)), 8, axe=-Ub + .35 * Sb * -math.cos(x))
    for d, x in ((1, .105), (-1, .395)):
        c = face(A(x), A(.30))[0]; n = unit(Tb * .72 + Sb * d * .55 + Ub * .28); g.tourne('porcelaine', c - n * .03, A((.165, 0), (.160, .035), (.11, .07)), 24, axe=n); g.tourne('gros_oeil', c + n * .005, A((.125, .0), (.12, .05), (.075, .10), (.001, .12)), 24, axe=n); g.boule('porcelaine', c + n * .10 + Ub * .05 - Sb * .03, .024, 10); k = np.linspace(-1, 1, 9); w = unit(np.cross(n, Ub)); g.tube('toile_bleue', c + w * (k * .19)[:, None] + Ub * (.20 - .05 * k ** 2)[:, None] + n * .05, .030, 8, n)
        h = peau(A(.99 if d > 0 else .51), A(.62), .98)[0]      # nageoires matelassées
        for sg in (-1, 1): g.toile('patch', lambda a, b, d=d, h=h, sg=sg: h + S[int(m * .6)] * d * (b * .80)[..., None] - T[int(m * .6)] * (b * .40 + (a - .5) * .56 * np.sin((b * .9 + .1) * PI) ** .7)[..., None] + A(0, 0, 1) * (-.40 * b ** 1.4 + sg * .06 * (np.sin(a * PI) * np.sin(b * PI)).clip(0) ** .5)[..., None], 12, 14, (.8, .8))
    # la queue passe AU-DESSUS de la voie
    c0 = P[3] + U[3] * .56; t = np.linspace(0, 1, 14); ax = c0 - T[0] * (t * 1.05)[:, None] + A(0, 0, 1) * (.18 * t + .75 * t ** 2.2)[:, None]; g.balaye('patch', ax, *(lambda q: (np.c_[.30 * np.cos(q), .22 * np.sin(q)], np.zeros(16)))(np.arange(16) * PI / 8), haut=(0, 0, 1), ech=np.interp(t, (0, .6, 1), (1., .50, .42)), ch=0)
    for d in (-1, 1):
        for sg in (-1, 1): g.toile('patch', lambda a, b, d=d, sg=sg: ax[-1] + S[0] * d * (b * .72)[..., None] + (-T[0] * .8 + A(0, 0, .6)) * ((a - .35) * .46 * (1 - b ** 2.5) + .28 * b ** 1.5)[..., None] + A(0, 0, 1) * (.14 * b + sg * .05 * (np.sin(a * PI) * np.cos(b * PI / 2)).clip(0) ** .5)[..., None], 12, 14, (.7, .7))
    return P[int(m * .45)] + A(0, 0, .25), P[int(m * .8)] + A(0, 0, .35)
def malle_tunnel(g, c, az):
    """Malle de voyage percée d'un tunnel (ouverture 0,56 × 0,60), la voie y entre et en ressort ; posée sur des caisses."""
    with g.en(c, az):
        L, W, H = .95, .82, .78; z0 = -.14; ou = A((-.28, .0), (.28, .0), (.28, .34), (.20, .53), (0, .60), (-.20, .53), (-.28, .34)) + (0, .03)
        for sg in (-1, 1): R = Repere(A(0, sg * L / 2, z0), A(1, 0, 0), A(0, 0, 1), A(0, sg, 0)); g.plan('bleu', R, A((-W / 2, 0), (W / 2, 0), (W / 2, H * .72), (W * .40, H * .93), (0, H), (-W * .40, H * .93), (-W / 2, H * .72)), [ou], 0.); g.plan('noir', R, A((-W / 2, 0), (W / 2, 0), (W / 2, H * .72), (W * .40, H * .93), (0, H), (-W * .40, H * .93), (-W / 2, H * .72)), [ou], -.03); t = np.vstack([ou, ou[:1]]); g.tube('laiton', R(t[:, 0], t[:, 1], .01), .018, 8, R.n); [g.boite('laiton', (x * (W / 2 - .03), sg * L / 2, z0 + .05), (.09, .03, .09)) for x in (-1, 1)]
        pr = A((-W / 2, 0), (-W / 2, H * .72), (-W * .40, H * .93), (0, H), (W * .40, H * .93), (W / 2, H * .72), (W / 2, 0)) + (0, z0); g.toile('bleu', lambda a, b: np.stack([np.interp(a * 6, np.arange(7), pr[:, 0]), (b - .5) * L, np.interp(a * 6, np.arange(7), pr[:, 1])], -1), 6, 1, (2, 1))
        for y in (-.44, -.15, .15, .44): g.balaye('bois_clair', np.c_[pr[:, 0] * 1.01, np.full(7, y), z0 + (pr[:, 1] - z0) * 1.012], *rect(.055, .02, .006), haut=(0, 1, 0), ch=0)
        g.boite('bois', (0, 0, z0 - .02), (W + .02, L + .02, .05)); zc = -c[2] + 0.
        zb = c[2] + z0 - .045; g.boite('bois_clair', (-.02, .03, zc + zb * .25), (.74, .86, zb * .5 - .01), .02); g.boite('ocre', (.03, -.02, zc + zb * .75), (.68, .80, zb * .5 - .01), .02)
def train(g, V, s0):
    """Le petit train à l'arrêt : locomotive en s0 (abscisse), tender et trois voitures derrière. Gabarit : 0,18 de large, 0,26 de haut."""
    P, T, H = V['P'], V['T'], V['H']; n = len(P)
    def sur(s_, fn):
        i = int(round(s_ / V['pas'])) % n; t, h = T[i], H[i]; M = np.eye(4); M[:3, 0] = np.cross(t, h); M[:3, 1] = t; M[:3, 2] = h; M[:3, 3] = P[i]; g.pile.append(M); fn(); g.pile.pop()
    def roues(L, r=.030):
        for x in (-.072, .072):
            for y in L: g.tourne('noir', (x, y, r), A((.001, -.008), (r, -.008), (r, .008), (.001, .010)), 14, axe=(1, 0, 0)); g.tourne('rouge', (x * 1.12, y, r), A((.001, 0), (r * .62, 0), (r * .55, .006), (.001, .008)), 12, axe=(np.sign(x), 0, 0))
    def loco():
        g.boite('noir', (0, 0, .058), (.13, .44, .022), .004); g.tourne('email_vert', (0, -.06, .125), A((.001, 0), (.056, .0), (.058, .01), (.058, .25), (.050, .262), (.001, .264)), 22, axe=(0, 1, 0)); [g.tourne('rail', (0, y, .125), A((.059, 0), (.061, .004), (.059, .010)), 22, axe=(0, 1, 0)) for y in (-.04, .05, .14)]
        g.tourne('noir', (0, .205, .125), A((.045, 0), (.030, .010), (.001, .012)), 16, axe=(0, 1, 0)); g.tourne('noir', (0, .15, .175), A((.018, 0), (.016, .03), (.022, .055), (.034, .080), (.030, .085), (.001, .080)), 16); g.tourne('rail', (0, .05, .178), A((.022, 0), (.024, .02), (.010, .036), (.001, .038)), 14); g.boite('rouge', (0, -.145, .150), (.150, .150, .135), .006); g.boite('noir', (0, -.150, .228), (.176, .185, .014), .005)
        [g.boite('fenetre_or', (x, -.14, .175), (.004, .075, .050), 0) for x in (-.077, .077)]; [g.boite('fenetre_or', (x, -.068, .185), (.04, .004, .034), 0) for x in (-.04, .04)]; roues((-.15, -.07, .01), .036); roues((.12, .18), .024); [g.poutre('rail', (x, -.15, .036), (x, .02, .036), .008, .010, (1, 0, 0), .002) for x in (-.088, .088)]; g.tourne('ampoule', (0, .225, .165), A((.014, 0), (.016, .012), (.001, .014)), 12, axe=(0, 1, 0)); g.poutre('rouge', (-.075, .24, .052), (.075, .24, .052), .012, .026); [g.poutre('rail', (x, .25, .045), (x * .1, .285, .016), .010, .010) for x in np.linspace(-.07, .07, 7)]
    def tender(): g.boite('noir', (0, 0, .058), (.12, .24, .02), .004); g.boite('email_vert', (0, 0, .105), (.145, .23, .075), .006); g.boite('rail', (0, 0, .144), (.150, .236, .006), .002); [g.boule('noir', (.04 * math.sin(k * 2.1), -.08 + .017 * k, .150 + .012 * (k % 3)), .024, 8) for k in range(10)]; roues((-.07, .07))
    def voiture(c):
        g.boite('noir', (0, 0, .058), (.12, .42, .02), .004); g.boite(c, (0, 0, .125), (.160, .42, .115), .008); g.boite('creme', (0, 0, .165), (.164, .424, .034), .004); [g.boite('fenetre_or', (x, -.165 + k * .066, .166), (.004, .046, .040), 0) for k in range(6) for x in (-.083, .083)]; [g.boite('rail', (x, 0, .098), (.004, .42, .005), 0) for x in (-.083, .083)]
        t = np.linspace(-1, 1, 11); g.toile('noir', lambda a, b: np.stack([(a * 2 - 1) * .092, (b - .5) * .45, .186 + .030 * (1 - (a * 2 - 1) ** 2) ** .6], -1), 12, 1); roues((-.14, .14), .026)
    sur(s0, loco); sur(s0 - .37, tender); [sur(s0 - .73 - .47 * k, lambda k=k: voiture(('rouge', 'email_bleu', 'rouge')[k])) for k in range(3)]
def arcade(g, V, sa, sb, n):
    """Viaduc : n arches de cubes peints entre des piles de livres, de boîtes et de cubes, du sol à la voie."""
    P = V['P']; K = ('rouge', 'creme', 'email_bleu', 'jaune', 'email_vert', 'bois_clair'); S_ = np.linspace(sa, sb, n + 1); Q = [P[int(s_ / V['pas'])] for s_ in S_]
    for k, q in enumerate(Q): pile(g, q[0], q[1], q[2] - .10, k % 4, 60 + k, 1.15)
    for k in range(n):
        a, b = Q[k], Q[k + 1]; d = b - a; l = float(np.hypot(*d[:2])); ex = A(d[0], d[1], 0) / l; r1 = l / 2 - .06; r0 = r1 - .17; m = 11; zc = min(a[2], b[2]) - .13 - r1; R = Repere(A(*((a + b) / 2)[:2], zc), ex, A(0, 0, 1), np.cross(ex, (0, 0, 1)))
        for j in range(m): t = np.linspace(j, j + 1, 4) * PI / m; t = t[0] + .012 + (t - t[0]) * (1 - .024 / (PI / m)); g.dalle(K[(j + k) % 5] if j != m // 2 else 'jaune', R, np.vstack([np.c_[r1 * np.cos(t), r1 * np.sin(t)], np.c_[r0 * np.cos(t[::-1]), r0 * np.sin(t[::-1])]]), -.13, .13, .012)
        for d_ in (-1, 1): h = zc + r1 * .55; c = R(d_ * (r1 + .02), r1 * .75); g.boite('bois_clair', c, (.16, .16, .10), .01) if abs(ex[0]) > .9 else None
        u = np.linspace(0, 1, 2); g.poutre('regle', a - (0, 0, .085), b - (0, 0, .085), .20, .028, ch=.004); [g.boite('noir', a + d * t - (0, 0, .069) + np.cross(ex, (0, 0, 1)) * .07, (.003, .003, .004), 0) for t in np.linspace(.03, .97, 24)]
def pile(g, x, y, h, genre=0, graine=0, e_=1.):
    """Pile qui porte la voie, du sol à la hauteur h : cubes, livres, boîtes de conserve, règle."""
    r = np.random.default_rng(graine + 50); z = 0.; L = ('livre_r', 'livre_v', 'livre_b', 'livre_o'); K = ('rouge', 'email_bleu', 'jaune', 'email_vert', 'creme')
    while z < h - .012:
        q = h - z; k = (genre + int(r.integers(0, 3))) % 4 if h > .8 else genre
        if k == 0 and q > .30: c = float(min(r.uniform(.26, .34), q)); g.en; 
        with g.en((x + r.uniform(-.015, .015), y + r.uniform(-.015, .015), z), r.uniform(0, 90), (e_, e_, 1.)):
            if k == 0 and q > .30: m = K[int(r.integers(0, 5))]; g.boite('bois_clair', (0, 0, c / 2), (c, c, c), .02); [g.boite(m, (sx * (c / 2 + .002), sy * (c / 2 + .002), c / 2), (c * .7 if sy else .006, .006 if sy else c * .7, c * .7), .002) for sx, sy in ((1, 0), (-1, 0), (0, 1), (0, -1))]; z += c
            elif k == 2 and q > .24: c = float(min(r.uniform(.24, .32), q)); g.tourne('fer_blanc', (0, 0, 0), np.vstack([A((.001, 0), (.115, 0), (.12, .008)), *[A((.112 + .006 * (i % 2), .02 + i * (c - .04) / 10)) for i in range(11)], A((.12, c - .008), (.115, c), (.001, c - .006))]), 28); g.tourne(K[int(r.integers(0, 5))], (0, 0, c * .2), A((.121, 0), (.121, c * .6)), 28); z += c
            else: e = float(min(r.uniform(.035, .075), q)); m = L[int(r.integers(0, 4))]; a, b = r.uniform(.28, .36), r.uniform(.21, .26); g.boite(m, (0, 0, e / 2), (a, b, e - .002), .006); g.boite('pages', (.006, .006, e / 2), (a, b + .002, e * .72), .001); z += e
def lierre(g, C, n=160, t=.05, graine=0, chute=0.):
    """Lierre : une tige qui suit C, des feuilles en losange plié ; `chute` : brins qui pendent."""
    r = np.random.default_rng(graine + 90); C = np.asarray(C, float); u = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; pt = lambda x: np.stack([np.interp(x, u, C[:, i]) for i in range(3)], -1); g.tube('bois', pt(np.linspace(0, u[-1], 40)), .008, 5); L = [pt(r.uniform(0, u[-1], n)) + r.normal(0, t * .7, (n, 3))]
    for _ in range(int(chute * 6 * u[-1])): h = r.uniform(.2, 1.) * chute; p = pt(r.uniform(0, u[-1])); z = np.linspace(0, 1, 8); Q = p + np.c_[.05 * np.sin(z * 5 + h * 9), .05 * np.cos(z * 4), -h * z]; g.tube('bois', Q, .004, 4, (1, 0, 0)); k = int(h / .045); L.append(Q[0] + (Q[-1] - Q[0]) * r.uniform(0, 1, (k, 1)) + r.normal(0, t * .4, (k, 3)))
    L = np.vstack(L); k = len(L); a = unit(r.normal(0, 1, (k, 3)) + (0, 0, -.9)); b = unit(np.cross(a, r.normal(0, 1, (k, 3)))); c = np.cross(a, b); e = t * r.uniform(.6, 1.3, (k, 1)); V = np.stack([L, L + a * e * .45 + b * e * .48 + c * e * .12, L + a * e * 1.1, L + a * e * .45 - b * e * .48 + c * e * .12], 1); i = np.arange(k)[:, None] * 4
    g.ajoute('feuille', V.reshape(-1, 3), None, np.vstack([i + (0, 1, 2), i + (0, 2, 3)]), teinte=np.repeat(r.uniform(0, 1, k), 4))
# ------------------------------------------------------------------ le billard
def billard_cadre(g):
    """Cadre et pieds seuls (fixes). Plan de jeu : 2,80 × 1,40 à z = 0,84 ; axe de bascule : droite y = 0, z = 0,79 ; vide intérieur 3,00 × 1,55."""
    a, b = 1.50, .775; l, lx, e = .125, .30, .19; z = .815
    for s in (-1, 1): g.poutre('acajou', (-a - lx, s * (b + l / 2), z), (a + lx, s * (b + l / 2), z), l, e, ch=.03); g.poutre('acajou', (s * (a + lx / 2), -b, z), (s * (a + lx / 2), b, z), lx, e, ch=.03); g.poutre('laiton', (-a, s * (b + .012), .912), (a, s * (b + .012), .912), .014, .012, ch=.003); g.poutre('bois_clair', (-a - .1, s * (b + l + .004), .79), (a + .1, s * (b + l + .004), .79), .02, .05)
    for x in (-1, 1):
        for y in (-1, 1):
            c = (x * (a + lx / 2), y * (b - .02)); g.tourne('acajou', (*c, 0), A((.09, 0), (.10, .03), (.06, .08), (.085, .18), (.11, .32), (.07, .46), (.10, .52), (.12, .58), (.12, .72)), 24); g.tourne('laiton', (*c, 0), A((.103, .02), (.106, .035), (.103, .05)), 24); g.tourne('laiton', (*c, .91), A((.08, 0), (.07, .012), (.001, .018)), 20)
            for k in range(7): t = (k - 3) * .018; g.tube('jaune', A((c[0] + t, c[1] + y * .10, .74), (c[0] + t * 1.3, c[1] + y * .105, .62)), .006, 5)
        g.poutre('fer', (1.62, -.93, .79), (1.72, -1.02, .86), .02, .02); g.boule('rouge', (1.74, -1.04, .88), .035, 12) if x > 0 else None      # le levier qui retourne
        # les pivots, aux deux bouts : couronne de laiton, aiguille, poignée
        g.tourne('laiton', (x * (a + lx), 0, .79), A((.11, 0), (.12, .012), (.10, .025), (.05, .03), (.045, .055), (.001, .06)), 32, axe=(x, 0, 0)); g.tourne('laiton', (x * a, 0, .79), A((.045, 0), (.045, .035)), 20, axe=(-x, 0, 0)); g.poutre('bois', (x * (a + lx / 2), -b, .55), (x * (a + lx / 2), b, .55), .08, .10, ch=.02)
        for k in range(12): t = k * PI / 6; g.boule('laiton', (x * (a + lx + .014), .085 * math.cos(t), .79 + .085 * math.sin(t)), .010, 6)
    for s in (-1, 1):       # losanges de nacre
        for k in range(7): x = (k - 3) * .35; g.boite('porcelaine', (x, s * (b + l / 2), .912), (.03, .03, .003), 0)
POCHES = [(x, y) for x in (-1.405, 0., 1.405) for y in (-.705, .705)]
def plateau_tapis(g, boules=None):
    """Face billard, plan de jeu à z = 0 (le centre du plateau est 5 cm dessous). Six poches gourmandes."""
    g.boite('bois', (0, 0, -.05), (2.96, 1.53, .088), .01); t = np.arange(20) * PI / 10; R = Repere(A(0, 0, 0), A(1, 0, 0), A(0, 1, 0), A(0, 0, 1)); trous = [np.c_[x * .996 + .062 * np.cos(t), y * .990 + .062 * np.sin(t)] for x, y in POCHES]; g.plan('drap', R, A((-1.48, -.765), (1.48, -.765), (1.48, .765), (-1.48, .765)), trous, 0.)
    sec = A((-.0, .0), (.055, .0), (.055, .040), (.0, .036)); k = .085
    for s in (-1, 1):
        for x0, x1 in ((-1.40 + k, -k), (k, 1.40 - k)): g.poutre('drap', (x0, s * .727, .02), (x1, s * .727, .02), .055, .040, ch=.008)
        g.poutre('drap', (s * 1.427, -.70 + k, .02), (s * 1.427, .70 - k, .02), .055, .040, ch=.008); g.poutre('bois_clair', (-1.48, s * .758, .022), (1.48, s * .758, .022), .016, .046); g.poutre('bois_clair', (s * 1.472, -.765, .022), (s * 1.472, .765, .022), .016, .046)
    for i, (x, y) in enumerate(POCHES):      # une bouche : lèvres, dents du bas, langue ; celle du milieu sourit
        x, y = x * .996, y * .990; g.tourne('bouche', (x, y, -.085), A((.001, 0), (.05, .005), (.062, .085)), 20); q = np.arange(24) * PI / 12; r = .068 + .006 * np.cos(2 * q); g.tube('bouche', np.c_[x + r * np.cos(q), y + r * np.sin(q), .006 + .006 * np.cos(2 * q)], .015, 8, ferme=True); d = A(-np.sign(x) if x else 0, -np.sign(y)); d = d / np.linalg.norm(d); p = A(-d[1], d[0])
        for j in range(-2, 3): c = A(x, y) + d * .050 * math.cos(j * .3) + p * .030 * j; g.tourne('porcelaine', (*c, -.020), A((.010, 0), (.010, .018), (.004, .026), (.001, .027)), 8)
        g.boule('pel_rose', (x - d[0] * .01, y - d[1] * .01, -.045), .034, 12, .5)
    if boules is not None:
        C = ('rouge', 'email_bleu', 'jaune', 'email_vert', 'porcelaine', 'pel_violet', 'noir', 'creme'); n = 0
        for i in range(5):
            for j in range(i + 1): boules.boule(C[n % 8], (.62 + i * .0535, (j - i / 2) * .062, .030), .030, 16); n += 1
        boules.boule('porcelaine', (-.70, .05, .030), .030, 18); boules.boule('noir', (-.35, -.28, .034), .034, 16); boules.tube('corde', A((-.35, -.28, .066), (-.345, -.275, .085), (-.33, -.28, .095)), .004, 5); boules.boule('verre_vitrine', (-.15, .36, .045), .045, 18)
def riviere(x): u = np.asarray(x, float) / 2.84 + .5; return (.5 - np.interp(u, (0, .11, .225, .30, .34, .41, .50, .60, .625, .69, .80, .90, 1), (.38, .50, .525, .60, .74, .79, .62, .575, .42, .31, .37, .37, .32))) * 1.44      # le lit peint dans pays-billes.png
def relief_billes(x, y):
    """Hauteur du pays des billes (m) ; x dans ±1,40, y dans ±0,70. Même formule à reprendre par le jeu."""
    x, y = np.asarray(x, float), np.asarray(y, float); g = lambda a, b, r, h, k=1.: h * np.exp(-(((x - a) / (r * k)) ** 2 + ((y - b) / r) ** 2)); z = g(-.95, .30, .20, .085, 1.7) + g(-.62, .42, .13, .055, 1.5) + g(-1.05, -.15, .16, .050, 1.6) + g(.95, .36, .24, .095, 1.2) + g(.35, .48, .14, .050) + g(.45, -.42, .20, .060, 1.4) + g(1.05, -.30, .13, .040)
    lit = riviere(x); z = z * (1 - .8 * np.exp(-((y - lit) / .09) ** 2)) - .030 * np.exp(-((y - lit) / .050) ** 2); bord = np.clip((1.40 - np.abs(x)) / .10, 0, 1) * np.clip((.70 - np.abs(y)) / .10, 0, 1); z = z * bord ** .5
    for a, b, r in TROUS: z = np.where((x - a) ** 2 + (y - b) ** 2 < r * r, -.05, z)
    return z
TROUS = [(-.99, .446, .034), (-.213, .08, .034), (.54, .497, .034), (1.037, -.18, .034), (.312, -.446, .034), (-1.037, -.43, .034)]      # au milieu des six clairières peintes
TOUR = dict(c=(-.42, .44), r=.13, h=.34, tours=2.5)
def plateau_billes(g):
    """Face billes : relief, pont, tour en spirale, gouttières. Plan de référence z = 0."""
    nx, ny = 150, 76; g.toile('pays', lambda a, b: (lambda x, y: np.stack([x, y, relief_billes(x, y)], -1))((a - .5) * 2.84, (b - .5) * 1.44), nx, ny)
    for s in (-1, 1): g.poutre('bois_clair', (-1.48, s * .745, .012), (1.48, s * .745, .012), .05, .085, ch=.012); g.poutre('bois_clair', (s * 1.46, -.76, .012), (s * 1.46, .76, .012), .05, .085, ch=.012)
    for a, b, r in TROUS: t = np.arange(20) * PI / 10; z = float(relief_billes(a + r * 1.3, b)); g.tube('laiton', np.c_[a + r * 1.06 * np.cos(t), b + r * 1.06 * np.sin(t), relief_billes(a + r * 1.15 * np.cos(t), b + r * 1.15 * np.sin(t)) + .002], .006, 8, ferme=True); g.tourne('noir', (a, b, -.05), A((.001, 0), (r, 0)), 16)
    # tour en spirale et sa gouttière
    cx, cy = TOUR['c']; g.tourne('creme', (cx, cy, 0), A((.075, 0), (.06, .02), (.055, .36), (.075, .38)), 20); g.tourne('rouge', (cx, cy, .38), A((.095, 0), (.05, .07), (.001, .13)), 20); g.boule('laiton', (cx, cy, .52), .014, 8); t = np.linspace(0, TOUR['tours'] * 2 * PI, 90); H = TOUR['h'] * (1 - t / t[-1]) + .012; demi = np.linspace(0, PI, 9); sec = np.r_[np.c_[.030 * np.cos(demi + PI), .030 * np.sin(demi + PI) + .022], np.c_[.025 * np.cos(-demi), .025 * np.sin(-demi) + .024]]; g.balaye('laiton', np.c_[cx + TOUR['r'] * np.cos(t - 1.57), cy + TOUR['r'] * np.sin(t - 1.57), H], sec, haut=(0, 0, 1), ch=0)
    for k in range(5): [g.boite('fenetre_or', (cx + .057 * math.cos(a), cy + .057 * math.sin(a), .06 + k * .065), (.02, .02, .03), 0) for a in (k * 1.1, k * 1.1 + 3.1)]
    # pont en dos d'âne sur la rivière, gouttière longue, arche, moulin
    for x in (-.70, .74): y0 = float(riviere(x)); t = np.linspace(-1, 1, 13); P = np.c_[np.full(13, x), y0 + t * .15, .010 + .045 * (1 - t ** 2)]; g.balaye('bois_clair', P, *rect(.085, .008, .002), ch=0); [g.balaye('rouge', P + (d * .045, 0, .012), *rect(.008, .022, .002), ch=0) for d in (-1, 1)]
    P = A((1.28, .62, .19), (1.0, .60, .15), (.62, .60, .11), (.45, .50, .09), (.42, .30, .05), (.50, .16, .016)); u = np.linspace(0, 5, 40); P = np.stack([np.interp(u, np.arange(6), P[:, i]) for i in range(3)], 1); g.balaye('laiton', P, sec, haut=(0, 0, 1), ch=0); [g.poutre('bois_clair', (*P[i, :2], 0), (*P[i, :2], P[i, 2] - .005), .012, .012) for i in (1, 9, 17, 26, 32)]
    for k in range(18): r = np.random.default_rng(k); x, y = r.uniform(-1.3, 1.3), r.choice((-1, 1)) * r.uniform(.50, .66); z = float(relief_billes(x, y)); g.tourne('sapin', (x, y, z), A((.001, .0), (.022, .012), (.012, .03), (.017, .032), (.008, .05), (.001, .068)), 7)
    with g.en((1.08, .28, float(relief_billes(1.08, .28)))): g.tourne('creme', (0, 0, 0), A((.032, 0), (.022, .09)), 14); g.tourne('rouge', (0, 0, .09), A((.028, 0), (.001, .035)), 14); [g.poutre('bois_clair', (0, -.03, .085), (.075 * math.cos(a), -.03, .085 + .075 * math.sin(a)), .018, .004, (0, 1, 0), 0) for a in np.arange(4) * PI / 2 + .4]
