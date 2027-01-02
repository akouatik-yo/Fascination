"""Outils de la grande verrière : peintures faites par programme, matières (feuille, eau, verre, buée…), plantes, verrerie, objets des six modules.
Mètres, face vers -Y, origine au sol ou au plan de pose. Images reçues et peintes : dossier VERRIERE_IMAGES.
  python3 verriere_outils.py --peindre=<dossier> [--mer=<image>]      ciel.png (tour complet), ardoise.png, buee.png (hors de Blender : numpy, Pillow)"""
import os, sys, math
import numpy as np
PI, TAU = math.pi, math.tau
IMG = os.environ.get('VERRIERE_IMAGES', '')
def image(nom): f = os.path.join(IMG, nom); return f if IMG and os.path.exists(f) else None

# ==================================================================== peintures (hors de Blender)
def _bruit2(h, w, n, graine, tour=True):
    """Bruit doux à n cellules en largeur, raccordé à gauche et à droite."""
    from PIL import Image
    r = np.random.default_rng(graine); m = max(2, round(n * h / w)); g = r.uniform(0, 1, (m + 3, n)).astype('f4'); g = np.concatenate([g[:, -2:], g, g[:, :2]], 1) if tour else r.uniform(0, 1, (m + 3, n + 4)).astype('f4')
    k = w / n; a = np.asarray(Image.fromarray(g).resize((int(round((n + 4) * k)), int(round((m + 3) * k))), Image.BICUBIC)); o = int(round(2 * k)); return a[int(k):int(k) + h, o:o + w]
def _fbm(h, w, n, graine, o=5, rug=.5): return sum(_bruit2(h, w, n * 2 ** i, graine + i) * rug ** i for i in range(o)) / sum(rug ** i for i in range(o))
def peindre_ciel(f, mer=None, W=6144):
    """Nuit boréale, tour complet (azimut 0 = nord au bord gauche, vers l'est) : rideaux d'aurore traversés en perspective, étoiles, mer vide. Aucune lune."""
    from PIL import Image
    H = W // 2; w, h = W // 2, H // 2; az = (np.arange(w) + .5) / w * TAU; el = PI / 2 - (np.arange(h) + .5) / h * PI; A_, E_ = np.meshgrid(az, el); up = np.sin(E_); ok = up > .012
    dx, dy = (np.cos(E_) * np.sin(A_)).astype('f4'), (np.cos(E_) * np.cos(A_)).astype('f4'); im = np.zeros((h, w, 3), 'f4')
    t = np.clip(E_ / (PI / 2), 0, 1)[..., None]; im += (np.array([.010, .060, .115]) * (1 - t) ** 2.2 + np.array([.0035, .015, .052]) * t + np.array([.02, .105, .115]) * np.exp(-t * 16)).astype('f4')
    vm = np.abs(dx * .45 + dy * .62 + up * -.64); n = _fbm(h, w, 14, 3, 6, .6); im += (np.exp(-(vm / .20) ** 2) * np.clip(n - .36, 0, 1) * .36)[..., None] * np.array([.30, .42, .74], 'f4')          # la Voie lactée
    # rideaux : x vers l'est ; f(x, y) = 0 décrit le pied du rideau, chaque tranche d'altitude est un plan
    R = [(-.25, .55, .30, .6, 1.25), (.95, .70, .34, 2.4, 1.0), (2.6, .9, .5, 4.4, .8), (-1.9, .6, .4, 1.9, .55)]; aur = np.zeros((h, w, 3), 'f4'); rg = np.random.default_rng(8)
    fil = lambda n, a, p: (np.interp(np.arange(8192) / 8192 * n, np.arange(n + 1), np.r_[(v := rg.uniform(a, 1., n) ** p), v[0]])).astype('f4'); strie = fil(620, .05, 1.6) * .65 + fil(150, .1, 1.2) * .35; larg = fil(34, .0, 1.5); alea = rg.uniform(-.5, .5, (h, w)).astype('f4'); N_ = 56
    for z0 in np.linspace(1., 3.4, N_):
        z = z0 + alea * 2.4 / N_; q = np.where(ok, z / np.maximum(up, .012), 0); X, Y = dx * q, dy * q; u = np.clip((z - 1.) / 2.4, 0, 1)
        for c, a, b, ph, force in R:
            # le rideau court du nord au sud, à l'est de la pièce ; il ondule, se replie, et tout son rayonnement monte
            s_, d = Y * .94 - X * .34, X * .94 + Y * .34; g = c + a * np.sin(.9 * s_ + ph) + b * .6 * np.sin(2.3 * s_ + 2 * ph) + .13 * np.sin(6.1 * s_ + ph * 3) + .05 * np.sin(14. * s_ + ph); p = 1 + np.abs(a * .9 * np.cos(.9 * s_ + ph) + b * 1.38 * np.cos(2.3 * s_ + 2 * ph) + .8 * np.cos(6.1 * s_ + ph * 3)) * .8
            e = (d - 1.5 - g) / p; i = (s_ * 420 + 4096).astype(int) % 8192; j = (s_ * 700 + 900 * ph).astype(int) % 8192; uu = u / (.55 + .45 * larg[j])
            col = np.stack([.04 * (1 - u) + .46 * u ** 1.6, 1. * np.clip(1 - u, 0, 1) ** 1.35 + .30 * u * (1 - u), .36 * (1 - u) + 1.5 * u * (1 - u) + .55 * u ** 1.7], -1)
            aur += (np.exp(-(e / .030) ** 2) * strie[i] * (.25 + .75 * larg[j]) * force * np.exp(-uu * 2.5) * (1 - np.exp(-u * 9)) * 1.5 * np.exp(-np.hypot(X, Y) / 9) * ok)[..., None] * col.astype('f4')
    aur *= .62; im += aur / (1 + aur * .55)
    nu = _fbm(h, w, 7, 20, 6, .55); nz = np.clip((nu - .53) * 5, 0, 1) * np.exp(-((E_ - .16) / .13) ** 2); im = im * (1 - .55 * nz[..., None]) + nz[..., None] * np.array([.014, .055, .080], 'f4')
    big = np.stack([np.asarray(Image.fromarray(im[..., i]).resize((W, H), Image.BICUBIC)) for i in range(3)], -1); del im, aur
    # étoiles
    n = 15000; zz = rg.uniform(.03, 1., n); aa = rg.uniform(0, W, n); mag = rg.pareto(1.75, n) * .16 + .07; cou = np.array([(.72, .86, 1.), (1., .95, .84), (.9, .95, 1.), (1., .80, .62)])[rg.choice(4, n, p=[.42, .2, .3, .08])]
    for a, z, m, c in zip(aa, zz, np.minimum(mag, 2.6), cou):
        e = math.asin(z); y = (PI / 2 - e) / PI * H; r = 2 + int(m > 1.); et = 1 / max(math.cos(e), .08); rx = int(min(r * et + 1, 60)); x0, y0 = int(a), int(y); xs = np.arange(x0 - rx, x0 + rx + 1); ys = np.arange(max(0, y0 - r - 1), min(H // 2 - 8, y0 + r + 2)); s = .58 + .20 * min(m, 1.5)
        if len(ys): big[ys[:, None], xs % W] += (m * np.exp(-((xs - a) / et) ** 2 / 2 / s / s)[None] * np.exp(-(ys - y) ** 2 / 2 / s / s)[:, None])[..., None] * c
    # la mer : peinture existante, en miroir tout autour
    y0 = H // 2; hs = int(H * 30 / 180)
    if mer and os.path.exists(mer):
        m = Image.open(mer).convert('RGB'); a, b = m.size; m = m.crop((0, int(b * .672), a, b)); L = W // 4; m = np.asarray(m.resize((L, hs), Image.LANCZOS), 'f4') / 255; m = np.where(m <= .04, m / 12.9, ((m + .055) / 1.055) ** 2.4); m = np.concatenate([m, m[:, ::-1]] * 2, 1)
        y = np.arange(hs)[:, None, None] / hs; big[y0:y0 + hs] = m * .9 * (1 - .75 * y); big[y0 + hs:] = (m[-1].mean(0) * .2)
        hz = np.exp(-np.arange(40) / 9.)[:, None, None]; big[y0:y0 + 40] += hz * np.array([.012, .075, .080])
    g = np.clip(big, 0, 1); g = np.where(g <= .0031308, g * 12.92, 1.055 * g ** (1 / 2.4) - .055); g += rg.uniform(-.5, .5, g.shape) / 255; Image.fromarray((np.clip(g, 0, 1) * 255 + .5).astype('u1')).save(f)
def peindre_ardoise(f, L=2048, H=1152):
    """Tableau noir : croquis à la craie (rien d'écrit) : la petite créature et ses pattes à ressort, un ballon, l'onde de pendules, les pointes du ferrofluide, un hexagone, une orchidée-lampion, une spirale."""
    from PIL import Image, ImageDraw, ImageFilter
    rg = np.random.default_rng(4); K = [Image.new('L', (L, H), 0) for _ in range(4)]; D = [ImageDraw.Draw(k) for k in K]      # blanc, jaune, rose, bleu
    def trait(P, c=0, e=5, n=None):
        P = np.asarray(P, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; m = max(2, int(d[-1] / 3)); t = np.linspace(0, d[-1], m); Q = np.stack([np.interp(t, d, P[:, i]) for i in (0, 1)], 1); b = np.cumsum(rg.normal(0, .30, Q.shape), 0); b -= np.linspace(0, 1, m)[:, None] * b[-1]; Q = Q + b
        for x, y in Q: r = e * rg.uniform(.35, .62); D[c].ellipse([x - r, y - r, x + r, y + r], fill=int(rg.uniform(120, 245)))
    arc = lambda x, y, r, a, b, n=40, k=1.: np.stack([x + r * np.cos(np.linspace(a, b, n)), y + r * k * np.sin(np.linspace(a, b, n))], 1); rond = lambda x, y, r, c=0, k=1., e=5: trait(arc(x, y, r, 0, TAU + .2, 60, k), c, e)
    def fleche(a, b, c=1):
        a, b = np.array(a, float), np.array(b, float); m = (a + b) / 2 + np.array([-(b - a)[1], (b - a)[0]]) * .18; t = np.linspace(0, 1, 24)[:, None]; P = (1 - t) ** 2 * a + 2 * t * (1 - t) * m + t * t * b; trait(P, c, 5); d = P[-1] - P[-4]; d /= np.hypot(*d); q = np.array([-d[1], d[0]]); trait([P[-1] - d * 26 + q * 17, P[-1], P[-1] - d * 26 - q * 17], c, 5)
    # la créature, trois instants
    for i, (x, y, p) in enumerate(((210, 250, -.25), (520, 215, .2), (840, 255, -.1))):
        t = np.linspace(0, TAU, 50); trait(np.stack([x + 92 * np.cos(t) * math.cos(p) - 60 * np.sin(t) * math.sin(p), y + 92 * np.cos(t) * math.sin(p) + 60 * np.sin(t) * math.cos(p)], 1), 0, 6)
        for d in (-26, 12): rond(x + 30 + d, y - 18, 17, 0, 1., 4); rond(x + 35 + d, y - 14, 6, 0, 1., 5)
        for s in (-1, 1):
            z = np.linspace(0, 1, 60); lx = s * (55 + 30 * math.sin(i * 2 + s)); trait(np.stack([x + s * 45 + (lx - s * 45) * z + 13 * np.sin(z * 30), y + 50 + 105 * z], 1), 3, 4); trait([(x + lx - 24, y + 160), (x + lx + 26, y + 160), (x + lx + 22, y + 176), (x + lx - 24, y + 176), (x + lx - 24, y + 160)], 2, 5)
    fleche((310, 190), (415, 180)); fleche((625, 190), (735, 205)); trait([(90, 440), (1000, 432)], 0, 5)
    for i in range(23): trait([(110 + i * 38, 436), (110 + i * 38, 436 + (26 if i % 5 == 0 else 14))], 0, 4)
    # l'onde de pendules
    trait([(1120, 90), (1960, 84)], 1, 8)
    for i in range(15): x = 1150 + i * 55; l = 330 - i * 13; a = .42 * math.sin(i * .75); trait([(x, 90), (x + l * math.sin(a), 90 + l * math.cos(a))], 0, 3.5); rond(x + l * math.sin(a), 90 + l * math.cos(a) + 13, 14, 1, 1., 6)
    q = np.linspace(0, 14, 90); trait(np.stack([1150 + q * 55, 520 + 46 * np.sin(q * .75)], 1), 2, 5)
    # le ballon, la molécule
    trait(np.vstack([[(180, 560), (180, 680)], arc(235, 800, 130, -2.0, -TAU + .42 - 1.55, 70)[::1], [(290, 680), (290, 560)]]), 0, 6); trait([(165, 558), (305, 558)], 0, 6); q = np.linspace(-118, 118, 40); trait(np.stack([235 + q, 810 + 8 * np.sin(q / 14)], 1), 3, 6); [rond(235 + rg.uniform(-70, 70), 850 + rg.uniform(-10, 50), rg.uniform(7, 15), 3, 1., 4) for _ in range(9)]
    X0 = lambda a, b: (520 + a * 78 * math.sqrt(3), 760 + b * 78)
    for cx, cy, c in ((0, 0, 0), (1, 0, 0), (.5, 1.5, 2)): P = [(X0(cx, cy)[0] + 78 * math.cos(PI / 6 + k * PI / 3), X0(cx, cy)[1] + 78 * math.sin(PI / 6 + k * PI / 3)) for k in range(7)]; trait(P, c, 6); rond(*X0(cx, cy), 42, c, 1., 4)
    # les pointes et l'aimant
    q = np.linspace(-1, 1, 260); z = np.abs(((q * 5.5) % 1) - .5) * 2; trait(np.stack([1080 + q * 190, 1010 - 130 * z ** 2.2 * (1 - q * q) - 12], 1), 0, 5); trait(np.vstack([[(1010, 760), (1010, 690)], arc(1080, 690, 70, PI, TAU, 30), [(1150, 690), (1150, 760)]]), 2, 13)
    for s in (-1, 0, 1): fleche((1080 + s * 75, 880), (1080 + s * 60, 790))
    # l'orchidée-lampion, la spirale, un carré mille fois repris
    trait(arc(1560, 1160, 420, -2.2, -1.25, 50), 3, 6)
    for a in range(5): b = a * TAU / 5 - PI / 2; trait(np.stack([1640 + np.array([0, .6, 1., .6, 0]) * 105 * math.cos(b) + np.array([0, -1, 0, 1, 0]) * 30 * math.sin(b), 800 + np.array([0, .6, 1., .6, 0]) * 105 * math.sin(b) - np.array([0, -1, 0, 1, 0]) * 30 * math.cos(b)], 1), 2, 5)
    rond(1640, 800, 22, 1, 1.3, 7); q = np.linspace(0, 7 * PI, 260); trait(np.stack([1870 + 4.6 * q * np.cos(q), 820 + 4.6 * q * np.sin(q)], 1), 1, 5); trait([(1820, 1000), (1940, 1000), (1940, 1075), (1820, 1075), (1820, 1000)], 0, 5); fleche((1790, 1090), (1715, 960))
    F = np.array([.050, .062, .058], 'f4') * (.8 + .4 * _fbm(H, L, 5, 2, 5)[..., None]); g = _bruit2(H, L, 700, 6); u = _fbm(H, L, 4, 30, 5); es = np.clip((u - .45) * 1.1, 0, .25)
    for k, c in zip(K, ((.86, .86, .80), (.95, .76, .28), (.93, .46, .50), (.42, .74, .86))):
        m = np.asarray(k.filter(ImageFilter.GaussianBlur(.8)), 'f4') / 255 * np.clip(.35 + 1.1 * g, 0, 1); fl = np.asarray(k.filter(ImageFilter.GaussianBlur(22)), 'f4') / 255; F = F * (1 - m[..., None] * .92) + m[..., None] * np.array(c, 'f4') * .92 + (fl * .22)[..., None] * np.array(c, 'f4')
    F += es[..., None] * .30; Image.fromarray((np.clip(F, 0, 1) * 255).astype('u1')).save(f)
def peindre_buee(f, N=1536):
    """Masque de la vitre : 1 = essuyé (le dessin au doigt, le rond de la manche, les coulures). Une baleine dont le jet fait un palmier."""
    from PIL import Image, ImageDraw, ImageFilter
    rg = np.random.default_rng(12); im = Image.new('L', (N, N), 0); D = ImageDraw.Draw(im); C = []
    def doigt(P, e=15):
        P = np.asarray(P, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; m = max(2, int(d[-1] / 3)); t = np.linspace(0, d[-1], m); Q = np.stack([np.interp(t, d, P[:, i]) for i in (0, 1)], 1); b = np.cumsum(rg.normal(0, .22, Q.shape), 0); Q = Q + b - np.linspace(0, 1, m)[:, None] * b[-1]
        for i, (x, y) in enumerate(Q): r = e * (1 + .12 * math.sin(i * .05)); D.ellipse([x - r, y - r, x + r, y + r], fill=255)
        C.append(Q)
    def cour(*p):        # courbe lisse par les points
        p = np.array(p, float); t = np.linspace(0, len(p) - 1, 90); i = np.clip(t.astype(int), 0, len(p) - 2); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); u = (t - i)[:, None]; a, b, c, d = q[i], q[i + 1], q[i + 2], q[i + 3]; return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)
    doigt(cour((1160, 760), (1010, 870), (800, 760), (560, 720), (380, 800), (330, 930), (420, 1040), (640, 1080), (880, 1060), (1060, 960), (1180, 800))); doigt(cour((1160, 765), (1130, 660), (1190, 590), (1290, 610))); doigt(cour((1175, 790), (1290, 760), (1360, 690), (1330, 600)))
    doigt(cour((350, 960), (430, 950), (510, 985)), 12); D.ellipse([452, 836, 490, 874], fill=255); doigt(cour((560, 980), (640, 1010), (700, 1085), (630, 1100)), 12)
    doigt(cour((610, 700), (600, 560), (640, 420)), 14)
    for a, l in ((-2.75, 190), (-2.2, 200), (-1.5, 180), (-.85, 210), (-.25, 200)): doigt(cour((640, 420), (640 + l * .6 * math.cos(a), 420 + l * .75 * math.sin(a) - 22), (640 + l * math.cos(a), 420 + l * .62 * math.sin(a) + 62)), 11)
    for y, x0 in ((1200, 250), (1290, 420)): q = np.linspace(0, 1, 90); doigt(np.stack([x0 + q * 760, y + 20 * np.sin(q * 25)], 1), 11)
    for P in C:          # coulures : l'eau chassée par le doigt s'amasse et descend
        for _ in range(1 + len(P) // 130):
            x, y = P[rg.integers(len(P))]; l = rg.uniform(60, 360); q = np.linspace(0, 1, 60)
            for u in q: r = 3.2 + 2.2 * u; xx = x + 5 * math.sin(u * 7 + x); D.ellipse([xx - r, y + u * l - r, xx + r, y + u * l + r], fill=235)
    t = np.linspace(0, TAU, 60); a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.6)), 'f4') / 255; Y, X = np.mgrid[:N, :N]; n = _fbm(N, N, 9, 5, 5); ya = 250 + 130 * np.sin((X - 760) / 700. * 2.2); rd = np.abs(Y - ya) / (105 + 40 * (n - .5)) ; bout = np.clip((X - 800) / 60., 0, 1) * np.clip((N - 40 - X) / 90., 0, 1); peigne = .55 + .45 * np.sin((Y - ya) / 7. + 3 * n); a = np.maximum(a, np.clip((1 - rd) * 3.5, 0, 1) * bout * (.55 + .45 * peigne) * np.clip(n * 2.4 - .35, .3, 1)); Image.fromarray((a * 255).astype('u1')).save(f)
if __name__ == '__main__':
    o = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--')); d = o['peindre']; q = o.get('quoi', 'ciel,ardoise,buee').split(',')
    if 'ciel' in q: peindre_ciel(f'{d}/ciel.png', o.get('mer'))
    if 'ardoise' in q: peindre_ardoise(f'{d}/ardoise.png')
    if 'buee' in q: peindre_buee(f'{d}/buee.png')
    sys.exit()

# ==================================================================== dans Blender
import json, random, bpy, bmesh
from mathutils import Vector as V_, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import objets as O, objets_matieres as OM, matieres as MA, bibliotheque_outils as BO
from forge import Forge, Repere, A, unit, rect
N = MA.N; lc = lambda h: tuple(((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5))

# ------------------------------------------------------------ matières (fabriquées à la demande)
ARGILE = False
class Matieres(dict):
    """m['nom'] : la matière de ce nom, faite au premier appel (FAB ci-dessous, sinon celles du hall)."""
    def __bool__(s): return True
    def __missing__(s, k):
        if ARGILE and k not in ('lampion', 'filament', 'corail', 'sable_or', 'ampoule', 'vitre_lit', 'verre', 'vitrage', 'vitre_buee', 'eau_teinte', 'cire', 'fumee', 'repaire', 'mosaique') and not k.startswith('liq'): s[k] = bpy.data.materials.get('argile_v') or MA.simple('argile_v', (.34, .33, .31), .75); return s[k]
        f = FAB.get(k); s[k] = bpy.data.materials.get('v-' + k) or (f('v-' + k) if f else HALL_()[k]); return s[k]
_H = {}
def HALL_():
    if not _H: _H.update(MA.toutes())
    return _H
def clair_ombre(n, sh, teinte=(1, 1, 1)):
    """Verre et eau : pour une ombre ou un rebond diffus, on passe au travers."""
    l = n.math('MAXIMUM', n('LightPath', 1), n('LightPath', 2)); n.t.links.new(n('MixShader', i0=l, i1=sh, i2=n('BsdfTransparent', Color=teinte)), n.sortie.inputs[0])
def m_feuille(a, b, trans=.34, rug=.40, nerv=14., vernis=.12, clair=(.16, .30, .05), sec=.25):
    """loc = (le long 0..1, en travers -1..1, hasard) ; nervures, pointe fanée, lumière au travers."""
    def f(nom):
        n = N(nom); L = n.attr('loc', 1); u, v = n('SeparateXYZ', 0, Vector=L), n.math('ABSOLUTE', n('SeparateXYZ', 1, Vector=L)); t = n.math('ADD', n.math('MULTIPLY', n.attr('teinte'), .65), n.math('MULTIPLY', n('ObjectInfo', 5), .35))
        g = n.bruit(n('TexCoord', 3), 3.5, 3.); c = n.mele(t, a, b); c = n.mele(.6, c, n.rampe(g, (.3, .6), (.7, 1.35)), 'MULTIPLY'); w = n.math('SINE', n.math('MULTIPLY', n.math('SUBTRACT', u, n.math('MULTIPLY', v, .10)), nerv * TAU)); ne = n.math('MAXIMUM', n.rampe(v, (.02, .9), (.07, 0)), n.math('MULTIPLY', n.rampe(w, (.80, 0), (.98, 1)), .35))
        c = n.mele(ne, c, clair); c = n.mele(n.math('MULTIPLY', n.rampe(n.math('ADD', u, n.math('MULTIPLY', g, .12)), (.96, 0), (1.06, 1)), sec * 2), c, (.20, .13, .035)); h = n.math('SUBTRACT', 1., ne)
        n.p(Base_Color=c, Roughness=rug, Coat_Weight=vernis, Coat_Roughness=.2, Specular_IOR_Level=.45, Normal=n.relief(h, .25, .004)); tr = n('BsdfTranslucent', Color=n.mele(1., c, (1.9, 2.2, .9), 'MULTIPLY')); n.t.links.new(n('MixShader', i0=trans, i1=n.bsdf.outputs[0], i2=tr), n.sortie.inputs[0]); return n.m
    return f
def m_petale(a, b, c=None, tach=0., trans=.45, lum=0.):
    def f(nom):
        n = N(nom); L = n.attr('loc', 1); u, v = n('SeparateXYZ', 0, Vector=L), n.math('ABSOLUTE', n('SeparateXYZ', 1, Vector=L)); w = n.math('SINE', n.math('MULTIPLY', v, 26.)); k = n.mele(n.math('ADD', u, n.math('MULTIPLY', w, .10), borne=True), a, b)
        if c: k = n.mele(n.math('MULTIPLY', n.rampe(n('TexVoronoi', Vector=n('TexCoord', 3), Scale=90.), (.10, 1), (.30, 0)), tach), k, c)
        n.p(Base_Color=k, Roughness=.5, Sheen_Weight=.15, Emission_Color=k, Emission_Strength=lum); tr = n('BsdfTranslucent', Color=n.mele(1., k, (1.5, 1.5, 1.5), 'MULTIPLY')); n.t.links.new(n('MixShader', i0=trans, i1=n.bsdf.outputs[0], i2=tr), n.sortie.inputs[0]); return n.m
    return f
def m_verre(teinte=(1, 1, 1), ior=1.46, rug=0., ombre=(.97, .99, .98)):
    def f(nom): n = N(nom); n.p(Base_Color=teinte, Roughness=rug, Transmission_Weight=1., IOR=ior, Specular_IOR_Level=.5); clair_ombre(n, n.bsdf.outputs[0], ombre); return n.m
    return f
def m_liquide(c, lum=.35, fort=1.):
    """Liquide coloré : on voit au travers ; un souffle de lumière propre, plus vif au fond."""
    def f(nom): n = N(nom); k = tuple(min(1, x * .78 + .20) for x in c); n.p(Base_Color=k, Roughness=.0, Transmission_Weight=.92, IOR=1.33, Emission_Color=c, Emission_Strength=lum * fort); clair_ombre(n, n.bsdf.outputs[0], tuple(.35 + .65 * x for x in c)); return n.m
    return f
def m_lueur(c, force): return lambda nom: MA.lueur(nom, c, force)
def m_simple(c, rug=.6, **k): return lambda nom: MA.simple(nom, c, rug, **k)
def m_ecorce(nom):
    n = N(nom); O_ = n('TexCoord', 3); g = n.bruit(n.fois(O_, (22, 22, 3.)), 1., 5., .65); m = n.rampe(n.bruit(O_, 1.7, 5., .7), (.50, 0), (.64, .8)); c = n.rampe(g, (.28, (.030, .020, .013)), (.55, (.105, .070, .042)), (.8, (.20, .145, .090))); c = n.mele(m, c, (.035, .075, .018)); n.p(Base_Color=c, Roughness=.9, Normal=n.relief(g, .9, .02)); return n.m
def m_mousse(nom):
    n = N(nom); O_ = n('TexCoord', 3); v = n('TexVoronoi', Vector=O_, Scale=70.); g = n.bruit(O_, 9., 5., .7); c = n.rampe(n.math('ADD', n.math('MULTIPLY', g, .8), n.math('MULTIPLY', v, .4)), (.3, (.012, .030, .007)), (.55, (.040, .085, .014)), (.85, (.115, .175, .035))); n.p(Base_Color=c, Roughness=.95, Sheen_Weight=.5, Sheen_Tint=(.5, .8, .2), Normal=n.relief(n.math('ADD', g, v), 1., .03)); return n.m
def m_terre(nom):
    n = N(nom); O_ = n('TexCoord', 3); g = n.bruit(O_, 14., 6., .75); c = n.rampe(g, (.3, (.010, .007, .004)), (.7, (.045, .028, .016))); c = n.mele(n.rampe(n.bruit(O_, 1.6, 4.), (.5, 0), (.62, .8)), c, (.030, .060, .014)); n.p(Base_Color=c, Roughness=.95, Normal=n.relief(g, 1., .05)); return n.m
def m_vitrage(nom):
    """Le grand verre de la serre : reflets de biais, buée en bas de chaque carreau, traînées de gouttes. Face unique, sans ombre."""
    n = N(nom); P = n('NewGeometry', 0); z = n('SeparateXYZ', 2, Vector=P); g = n.bruit(P, .8, 5., .62); tr = n.bruit(n.fois(P, (9, 9, .35)), 1., 4., .6); b = n.math('MULTIPLY', n.rampe(n.math('ADD', g, n.math('MULTIPLY', z, -.035)), (.34, 0), (.66, 1)), n.rampe(tr, (.38, .35), (.62, 1)))
    fr = n.math('MULTIPLY', n.math('POWER', n('LayerWeight', 1, Blend=.5), 3.), .45); bu = n('MixShader', i0=.45, i1=n('BsdfTranslucent', Color=(.50, .66, .72)), i2=n('BsdfDiffuse', Color=(.34, .44, .47)))
    a = n('MixShader', i0=n.math('MULTIPLY', b, .22), i1=n('BsdfTransparent', Color=(.90, .97, .96)), i2=bu); n.t.links.new(n('MixShader', i0=fr, i1=a, i2=n('BsdfGlossy', Color=(.85, .95, 1.), Roughness=.05)), n.sortie.inputs[0]); return n.m
def m_vitre_buee(nom):
    """La vitre embuée : voile laiteux qui laisse passer une aurore floue ; là où le doigt est passé, verre nu. uv de l'image."""
    n = N(nom); uv = n('TexCoord', 2); im = bpy.data.images.load(image('buee.png'), check_existing=True); im.colorspace_settings.name = 'Non-Color'; m = n('TexImage', _image=im, _extension='CLIP', Vector=uv); g = n.bruit(uv, 7., 5., .6); fin = n.bruit(uv, 300., 3., .7)
    zz = n('SeparateXYZ', 2, Vector=n('NewGeometry', 0)); v = n.math('MULTIPLY', n.math('MULTIPLY', n.math('SUBTRACT', 1., n.math('MULTIPLY', m, .98)), n.rampe(g, (.25, .78), (.7, 1))), n.rampe(n.math('MULTIPLY', n.math('ADD', zz, n.math('MULTIPLY', g, .8)), .25), (2.45 / 4, 1), (3.3 / 4, .06))); h = n.math('ADD', n.math('MULTIPLY', fin, .35), n.math('MULTIPLY', m, -1.)); no = n.relief(h, .25, .002)
    flou = n('BsdfRefraction', Color=(.95, 1., 1.), Roughness=.36, IOR=1.16, Normal=no); voile = n('MixShader', i0=.5, i1=n('BsdfDiffuse', Color=(.72, .80, .82)), i2=n('BsdfTranslucent', Color=(.70, .86, .90))); e = n('MixShader', i0=.32, i1=flou, i2=voile)
    nu = n('MixShader', i0=n.math('MULTIPLY', n.math('POWER', n('LayerWeight', 1, Blend=.5), 3.), .5), i1=n('BsdfTransparent', Color=(.95, .99, .98)), i2=n('BsdfGlossy', Color=(.9, .97, 1.), Roughness=.02)); n.t.links.new(n('MixShader', i0=v, i1=nu, i2=e), n.sortie.inputs[0]); return n.m
def m_eau(ronds):
    """Surface du bassin : ronds dans l'eau autour des points donnés (x, y, force), friselis ; le fond luit au travers."""
    def f(nom):
        n = N(nom); P = n('NewGeometry', 0); x, y = n('SeparateXYZ', 0, Vector=P), n('SeparateXYZ', 1, Vector=P); h = n.math('MULTIPLY', n.bruit(P, 2.6, 3., .5, .6), .35)
        for a, b, k in ronds: d = n.math('SQRT', n.math('ADD', n.math('POWER', n.math('SUBTRACT', x, a), 2.), n.math('POWER', n.math('SUBTRACT', y, b), 2.))); h = n.math('ADD', h, n.math('MULTIPLY', n.math('SINE', n.math('MULTIPLY', d, 46.)), n.math('MULTIPLY', n.math('EXPONENT', n.math('MULTIPLY', d, -2.2)), k * .30)))
        n.p(Base_Color=(.72, .95, .93), Roughness=.015, Transmission_Weight=1., IOR=1.33, Normal=n.relief(h, .28, .03)); clair_ombre(n, n.bsdf.outputs[0], (.8, .97, .95)); return n.m
    return f
def m_fond_eau(nom):
    """Le fond du bassin : mosaïque bleu-vert et réseau de lumière qui danse (cellules de Voronoï)."""
    n = N(nom); P = n('NewGeometry', 0); q = n('VectorMath', _operation='ADD', i0=P, i1=n.fois(n('TexNoise', 1, Vector=P, Scale=1.3), (.5, .5, 0))); v = n('TexVoronoi', _feature='SMOOTH_F1', Vector=n.fois(q, (1, 1, .0)), Scale=2.6, Smoothness=.25); c = n.math('POWER', v, 3.2); t = n('TexVoronoi', 1, Vector=P, Scale=26.); z = n('SeparateXYZ', 2, Vector=P)
    k = n.mele(.5, (.010, .085, .090), t, 'MULTIPLY'); k = n.mele(.35, k, (.02, .20, .19)); n.p(Base_Color=k, Roughness=.5, Emission_Color=(.05, .75, .68), Emission_Strength=n.math('ADD', .018, n.math('MULTIPLY', c, .75))); return n.m
def m_eau_filet(nom):
    n = N(nom); O_ = n('TexCoord', 3); g = n.bruit(n.fois(O_, (40, 40, 2.)), 1., 3., .6); n.p(Base_Color=(.85, .97, .97), Roughness=.05, Transmission_Weight=.95, IOR=1.25, Normal=n.relief(g, .7, .02), Emission_Color=(.5, .95, .95), Emission_Strength=.03); clair_ombre(n, n.bsdf.outputs[0]); return n.m
def m_image(fich, rug=.5, lum=0., vernis=0., sat=1., val=1., patine=None):
    def f(nom):
        n = N(nom); im = bpy.data.images.load(image(fich), check_existing=True); t = n('TexImage', _image=im, _extension='REPEAT', _interpolation='Cubic', Vector=n('TexCoord', 2)); c = n('HueSaturation', Color=t, Saturation=sat, Value=val)
        if patine: c = n.mele(1., c, patine, 'MULTIPLY')
        n.p(Base_Color=c, Roughness=rug, Coat_Weight=vernis, Coat_Roughness=.06, Emission_Color=c, Emission_Strength=lum, Normal=n.relief(n.bruit(n('TexCoord', 2), 150., 3.), .1, .002)); return n.m
    return f
def m_aquareve(nom):
    """Une peinture d'eau tenue debout : reflets, coulures qui font loupe, lumière qui passe au travers."""
    n = N(nom); uv = n('TexCoord', 2); cou = n.bruit(n.fois(uv, (55, 1.6, 1)), 1., 3., .5); y = n('SeparateXYZ', 1, Vector=uv); h = n.math('MULTIPLY', cou, n.rampe(y, (.0, 1), (.5, .25))); d = n('VectorMath', _operation='ADD', i0=uv, i1=n.fois(n('TexNoise', 1, Vector=n.fois(uv, (9, 3, 1)), Scale=1., Detail=3.), (.010, .018, 0))); im = bpy.data.images.load(image('aquareve.png'), check_existing=True); c = n('HueSaturation', Color=n('TexImage', _image=im, _extension='EXTEND', _interpolation='Cubic', Vector=d), Saturation=1.02, Value=.56)
    n.p(Base_Color=c, Roughness=.06, Coat_Weight=1., Coat_Roughness=.02, Emission_Color=c, Emission_Strength=.07, Normal=n.relief(h, .45, .012)); return n.m
def m_mosaique(nom):
    """Le chemin : l'image porte déjà ses tesselles ; on leur rend relief, joints creux, or qui luit, usure au milieu. uv : x le long, y en travers."""
    n = N(nom); uv = n('TexCoord', 2); im = bpy.data.images.load(image('mosaique.png'), check_existing=True); c = n('TexImage', _image=im, _extension='MIRROR', _interpolation='Cubic', Vector=uv); hu, sa, va = (n('SeparateColor', i, Color=c, _mode='HSV') for i in range(3)); o = n.math('MULTIPLY', n.math('MULTIPLY', n.math('COMPARE', hu, .115, .045), n.rampe(sa, (.55, 0), (.75, 1))), n.rampe(va, (.35, 0), (.5, 1)))
    use = n.bruit(n('NewGeometry', 0), 1.1, 5., .6); q = n.mele(1., n('HueSaturation', Color=c, Saturation=1.15, Value=1.25), n.rampe(use, (.3, .70), (.7, 1.10)), 'MULTIPLY'); n.p(Base_Color=q, Metallic=n.math('MULTIPLY', o, .45), Roughness=n.math('ADD', n.math('ADD', .17, n.math('MULTIPLY', n.rampe(va, (.05, 1), (.2, 0)), .5)), n.math('MULTIPLY', use, .16)), Specular_IOR_Level=.6, Normal=n.relief(va, .35, .004)); return n.m
def m_porcelaine(nom):
    n = N(nom); O_ = n('TexCoord', 3); v = n('TexVoronoi', Vector=O_, Scale=34.); g = n.bruit(O_, 48., 4., .7, 1.); m = n.math('MULTIPLY', n.rampe(v, (.18, 1), (.34, 0)), n.rampe(g, (.42, 0), (.5, 1))); n.p(Base_Color=n.mele(m, (.78, .80, .80), (.02, .06, .34)), Roughness=.12, Coat_Weight=.6, Coat_Roughness=.03); return n.m
def m_damier(a, b, k):
    def f(nom): n = N(nom); L = n.attr('loc', 1); x, y = (n.math('GREATER_THAN', n.math('FRACT', n.math('MULTIPLY', n('SeparateXYZ', i, Vector=L), k)), .5) for i in (0, 1)); c = n.mele(x, a, b); c = n.mele(n.math('MULTIPLY', y, .55), c, b); n.p(Base_Color=c, Roughness=.9, Sheen_Weight=.3, Normal=n.relief(n.bruit(n.fois(L, (k * 20,) * 3), 1., 2.), .3, .002)); return n.m
    return f
def m_gelee(nom):
    """Le blob : gelée de framboise, bulles, cœur plus dense."""
    n = N(nom); P = n('TexCoord', 3); g = n.bruit(P, 5., 4., .6); fr = n('LayerWeight', 1, Blend=.35); n.p(Base_Color=n.mele(g, (.95, .05, .22), (1., .22, .42)), Roughness=.055, Transmission_Weight=.55, IOR=1.36, Subsurface_Weight=.8, Subsurface_Radius=(.30, .05, .08), Subsurface_Scale=.25, Coat_Weight=.8, Coat_Roughness=.02, Emission_Color=(1., .05, .20), Emission_Strength=n.math('ADD', .06, n.math('MULTIPLY', fr, .30)), Normal=n.relief(g, .08, .03)); clair_ombre(n, n.bsdf.outputs[0], (1., .55, .65)); return n.m
def m_carnivore(nom):
    n = N(nom); P = n('TexCoord', 3); z = n.attr('teinte'); v = n.bruit(n.fois(P, (30, 30, 13)), 1., 4., .6); ta = n.rampe(v, (.56, 0), (.62, 1)); c = n.mele(z, (.30, .42, .06), (.16, .30, .05)); n.p(Base_Color=n.mele(ta, c, (.33, .018, .030)), Roughness=.35, Coat_Weight=.3, Coat_Roughness=.15, Subsurface_Weight=.15, Subsurface_Radius=(.05, .05, .02), Subsurface_Scale=.3); return n.m
def m_labo(genre):
    """Ce qui vient du laboratoire d'origine : sa couleur (attribut de face « col »), la matière du manoir."""
    def f(nom):
        n = N(nom); c0 = n('Attribute', 0, _attribute_name='col'); c0 = n('Gamma', Color=c0, Gamma=1.25); O_ = n('TexCoord', 3); g = n.bruit(O_, 7., 5., .65); fin = n.bruit(O_, 60., 3., .6)
        if genre[:4] == 'bois':
            e = {'x': (2.2, 48, 48), 'y': (48, 2.2, 48), 'z': (48, 48, 2.2)}[genre[4]]; fil = n.bruit(n.fois(O_, e), 1., 4., .62); gros = n.bruit(n.fois(O_, tuple(x * .09 + .25 for x in e)), 1., 3., .6, .9); v = n.math('ADD', n.math('MULTIPLY', fil, .55), n.math('MULTIPLY', gros, .45)); c = n.mele(1., n.mele(1., c0, (.62, .44, .31), 'MULTIPLY'), n.rampe(v, (.25, .32), (.5, .92), (.78, 1.75)), 'MULTIPLY')
            n.p(Base_Color=c, Roughness=n.math('ADD', .34, n.math('MULTIPLY', fil, .28)), Coat_Weight=.18, Coat_Roughness=.3, Normal=n.relief(v, .45, .006))
        elif genre == 'metal': q = n.rampe(g, (.40, 0), (.66, .85)); n.p(Base_Color=n.mele(q, n.mele(1., c0, (1.25, 1.05, .78), 'MULTIPLY'), n.mele(1., c0, (.26, .22, .19), 'MULTIPLY')), Metallic=1., Roughness=n.math('ADD', .20, n.math('MULTIPLY', q, .3)), Normal=n.relief(g, .15, .005))
        elif genre == 'email': n.p(Base_Color=n.mele(1., c0, n.rampe(g, (.3, .55), (.7, .95)), 'MULTIPLY'), Roughness=n.math('ADD', .14, n.math('MULTIPLY', g, .22)), Coat_Weight=.5, Coat_Roughness=.08, Normal=n.relief(g, .05, .004))
        elif genre == 'vif': n.p(Base_Color=(.02, .02, .02), Emission_Color=c0, Emission_Strength=1.6, Roughness=.3)
        elif genre == 'vert': n.p(Base_Color=n.mele(1., c0, n.rampe(g, (.3, .30), (.7, .72)), 'MULTIPLY'), Roughness=.45, Coat_Weight=.1); tr = n('BsdfTranslucent', Color=n.mele(1., c0, (.75, 1.05, .35), 'MULTIPLY')); n.t.links.new(n('MixShader', i0=.35, i1=n.bsdf.outputs[0], i2=tr), n.sortie.inputs[0])
        else: n.p(Base_Color=n.mele(1., c0, n.rampe(g, (.3, .42), (.7, .86)), 'MULTIPLY'), Roughness=.72, Normal=n.relief(n.math('ADD', g, n.math('MULTIPLY', fin, .5)), .22, .005))
        return n.m
    return f
def m_fer(nom):
    """Fonte peinte en vert-noir, écaillée, cuivre au bord usé."""
    n = N(nom); L = n.attr('loc', 1); g = n.bruit(L, 6., 6., .7); us = n.math('MAXIMUM', n.math('MULTIPLY', n.attr('arete'), n.rampe(g, (.42, .1), (.58, .9))), n.rampe(g, (.66, 0), (.72, .8))); n.p(Base_Color=n.mele(us, (.016, .040, .038), (.30, .17, .075)), Metallic=n.math('MULTIPLY', us, .8), Roughness=n.math('ADD', .38, n.math('MULTIPLY', g, .2)), Coat_Weight=.15, Normal=n.relief(g, .25, .006)); return n.m
def m_fumee(nom):
    n = N(nom); L = n.attr('loc', 1); u, v = n('SeparateXYZ', 0, Vector=L), n.math('ABSOLUTE', n('SeparateXYZ', 1, Vector=L)); g = n.bruit(n('NewGeometry', 0), 9., 5., .6, 1.2); a = n.math('MULTIPLY', n.math('MULTIPLY', n.rampe(g, (.36, 0), (.62, 1)), n.math('SUBTRACT', 1., n.math('POWER', v, 1.6))), n.rampe(u, (0, 0), (.12, .55), (1, 0))); n.t.links.new(n('MixShader', i0=n.math('MULTIPLY', a, .42), i1=n('BsdfTransparent'), i2=n('AddShader', i0=n('BsdfTranslucent', Color=(.62, .66, .70)), i1=n('BsdfDiffuse', Color=(.45, .48, .52)))), n.sortie.inputs[0]); return n.m
LIQ = dict(violet=(.34, .03, .80), vert=(.10, .85, .08), ambre=(1., .38, .03), bleu=(.03, .35, .95), rose=(.95, .06, .28), cyan=(.03, .80, .78), or_=(1., .60, .08), rouge=(.85, .04, .02))
FAB = dict(palme=m_feuille((.045, .150, .026), (.120, .270, .042), .40, nerv=0.), fougere=m_feuille((.055, .175, .028), (.160, .320, .050), .42, .5, 0.), banane=m_feuille((.050, .190, .034), (.130, .300, .050), .45, .34, 30.), monstera=m_feuille((.020, .115, .034), (.050, .190, .048), .22, .26, 7., .35), lierre=m_feuille((.035, .130, .030), (.110, .230, .050), .30, .42, 5.), sangle=m_feuille((.055, .175, .042), (.130, .280, .070), .3, .32, 0.), nenuphar=m_feuille((.050, .165, .030), (.130, .260, .048), .25, .28, 0., .3, (.20, .33, .08), .5), tige=m_simple((.060, .120, .025), .5), tige_rouge=m_simple((.17, .035, .030), .45),
    rose=m_petale((.95, .62, .70), (.80, .10, .32)), lotus=m_petale((1., .88, .72), (.95, .22, .42), trans=.5, lum=.05), blanc=m_petale((.95, .95, .88), (.85, .80, .90), (.60, .03, .25), .9), turquoise=m_petale((.75, .95, .85), (.03, .45, .50), lum=.10), tigre=m_petale((1., .72, .16), (.90, .28, .03), (.16, .02, .01), 1.), lilas=m_petale((.90, .85, 1.), (.36, .12, .62)), hibiscus=m_petale((.55, .01, .05), (.95, .13, .06)),
    lampion=m_lueur((1., .62, .22), 5.), filament=m_lueur((1., .52, .14), 26.), ampoule=m_lueur((1., .70, .34), 9.), vitre_lit=m_lueur((1., .52, .16), 2.6), sable_or=m_lueur((1., .52, .10), 1.3), ecorce=m_ecorce, mousse=m_mousse, terre=m_terre, vitrage=m_vitrage, vitre_buee=m_vitre_buee, fond_eau=m_fond_eau, filet_eau=m_eau_filet, aquareve=m_aquareve, mosaique=m_mosaique,
    ardoise=m_image('ardoise.png', .85), repaire=m_image('repaire.png', .8, .95), planches=m_image('planches.png', .7, .0, patine=(.85, .74, .58)), porcelaine=m_porcelaine, vichy=m_damier((.80, .76, .68), (.48, .015, .020), 11.), gelee=m_gelee, carnivore=m_carnivore, levre=m_simple((.34, .010, .028), .22, Coat_Weight=.6), fer=m_fer, fumee=m_fumee, verre=m_verre(), verre_vert=m_verre((.55, .92, .68)), verre_ambre=m_verre((1., .66, .28)), verre_bleu=m_verre((.45, .68, 1.)), eau_teinte=lambda nom: OM.verre(nom, (.30, .70, .70)), cuivre=lambda nom: MA.laiton(nom, (.72, .28, .13), (.11, .045, .025), rug=.24), laiton_f=lambda nom: MA.laiton(nom, coord='objet'), fonte=m_simple((.020, .019, .020), .42, Metallic=.7),
    ferro=lambda nom: MA.simple(nom, (.13, .14, .17), .05, Metallic=1., Coat_Weight=1., Coat_Roughness=.01), aimant=m_simple((.50, .010, .008), .2, Coat_Weight=.9), acier=m_simple((.58, .59, .60), .22, Metallic=1.), faience=lambda nom: MA.carreau(nom, (.52, .50, .44), (.70, .68, .60), (.30, .24, .16), .09), liege=m_simple((.30, .16, .065), .9), cuir=m_simple((.13, .045, .018), .5, Coat_Weight=.15), toile_ecrue=m_simple((.46, .36, .23), .95, Sheen_Weight=.4), caoutchouc=m_simple((.62, .17, .17), .6), galet=lambda nom: MA.pierre(nom, (.27, .24, .20), (.36, .33, .28), (.22, .20, .17), coord='objet', rug=.7), oeil=m_simple((.86, .85, .80), .18, Coat_Weight=.8), pupille=m_simple((.008, .008, .008), .1, Coat_Weight=1.), dome_oeil=lambda nom: OM.verre(nom, (.98, .99, 1.)), ressort=m_simple((.50, .36, .20), .28, Metallic=1.), papier=m_simple((.58, .47, .30), .85), biscuit=m_simple((.50, .27, .095), .85), pot=m_simple((.30, .105, .050), .82), ruban_r=m_simple((.48, .020, .024), .5, Sheen_Weight=.4), bleu_email=m_simple((.02, .10, .20), .2, Coat_Weight=.6), ivoire=m_simple((.66, .58, .42), .4, Coat_Weight=.3), noir=m_simple((.010, .009, .009), .6),
    enduit_v=lambda nom: MA.pierre(nom, (.145, .125, .088), (.185, .160, .112), (.085, .090, .072), (.17, .14, .095), coord='objet', rug=.9), plante_sombre=m_simple((.008, .020, .010), .8), **{'liq_' + k: m_liquide(c, .15) for k, c in LIQ.items()}, **{'labo_' + g: m_labo(g) for g in ('boisx', 'boisy', 'boisz', 'metal', 'email', 'vif', 'vert', 'mat')})
MAT = Matieres()

# ------------------------------------------------------------ petits outils de forme
LUIT = dict(vitre_lit='bougies', fond_dore='bougies', filament='bougies', ampoule='bougies', labo_vif='lampe', gelee='lampe', givre='lampe', repaire='lampe', braise='bougies', cire='bougies')
def groupe(mat):
    """Groupe de lumière d'une matière qui luit (sinon vide)."""
    return LUIT.get(mat) or ('lampe' if mat.startswith('liq_') else 'sable' if mat.startswith('filet') or mat in ('fond_eau', 'sable_or', 'lampion', 'corail', 'bulle', 'lotus', 'turquoise') else '')
def fini(f, nom, parent=None, lg={}):
    """Verse une forge dans un objet vide ; lg : groupe de lumière par matière."""
    R = O._racine(nom)
    for o in f.objets(MAT, False, nom): o.parent = R; o.lightgroup = lg.get(o['mat']) or groupe(o['mat']); _ombres(o)
    if parent: R.parent = parent
    return R
def _ombres(o):
    if o['mat'] in ('eau_teinte', 'vitrage', 'dome_oeil', 'fumee', 'aurore'): o.visible_shadow = o.visible_diffuse = False
def verser(f, mat, V, Q, loc, te, T=None): f.ajoute(mat, V, Q, T, loc=loc, teinte=te); f.m[mat]['loc'][-1] = np.asarray(loc, float)      # loc exacte, sans décalage de hasard
def grille(m, k): i, j = np.meshgrid(np.arange(m - 1), np.arange(k - 1), indexing='ij'); return np.stack([i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1], -1).reshape(-1, 4)
def lame(f, mat, P, l, up=(0, 0, 1), forme=lambda u: np.sin(PI * np.clip(u, .02, .985)) ** .7, pli=.25, nv=1, te=None, onde=0., S=None):
    """Feuille ou pétale le long de P : largeur l·forme(u), repliée de `pli`, ondulée."""
    P = np.asarray(P, float); m = len(P); T = unit(np.gradient(P, axis=0)); S = unit(np.cross(T, np.broadcast_to(np.asarray(up, float), T.shape))) if S is None else np.broadcast_to(S, T.shape); U = np.cross(S, T); u = np.linspace(0, 1, m); v = np.linspace(-1, 1, 2 * nv + 1); w = l * .5 * forme(u)
    H = pli * np.abs(v)[None] * w[:, None] + onde * l * np.sin(u[:, None] * 17 + v[None] * 1.7) * np.abs(v)[None]; V = P[:, None] + S[:, None] * (v[None] * w[:, None])[..., None] + U[:, None] * H[..., None]
    te = f.al() if te is None else te; verser(f, mat, V.reshape(-1, 3), grille(m, len(v)), np.stack([np.broadcast_to(u[:, None], H.shape), np.broadcast_to(v[None], H.shape), np.full(H.shape, te)], -1).reshape(-1, 3), te)
def courbe(pts, n=24): return np.array([tuple(p) for p in O._catmull(pts, n)])
def arche(L, e0, e1, m=12, az=0., p=1.3, o=(0, 0, 0)):
    """Tige qui part à e0 degrés et finit à e1 ; rend ses points (dans le plan d'azimut az)."""
    s = np.linspace(0, 1, m); e = np.radians(e0 + (e1 - e0) * s ** p); d = L / (m - 1); h = np.r_[0, np.cumsum(np.cos(e[:-1]) * d)]; z = np.r_[0, np.cumsum(np.sin(e[:-1]) * d)]; a = math.radians(az); return np.c_[h * math.sin(a), h * math.cos(a), z] + np.asarray(o, float)
def tiges(f, mat, P, r, seg=6, e=(1., .35)): f.tube(mat, P, r, seg, ech=np.linspace(e[0], e[1], len(P)))
def resample(prof, n=40, dur=()):
    """Profil de verrerie adouci."""
    return [(max(1e-4, p[0]), p[1]) for p in np.array([tuple(q)[:2] for q in O._catmull([(r, z, 0) for r, z in prof], n)])]
def verrerie(f, c, prof, ep=.004, seg=48, mat='verre', lisse=True, ferme_bas=True):
    """Pièce de verre à deux parois (réfraction vraie) : profil extérieur de bas en haut."""
    p = np.array(resample(prof) if lisse else prof, float); d = np.gradient(p, axis=0); n = unit(np.c_[-d[:, 1], d[:, 0]]); q = p + n * ep; q[:, 0] = np.maximum(q[:, 0], 1e-4); 
    if ferme_bas: q[0] = (1e-4, p[0, 1] + ep); p = np.vstack([(1e-4, p[0, 1]), p])
    f.tourne(mat, c, np.vstack([p, q[::-1]]), seg); return q
def liquide(f, c, q, h, mat, seg=48, jeu=.0008):
    """Remplit la paroi intérieure q jusqu'à la hauteur h, ménisque compris."""
    k = q[:, 1] < h; r = np.interp(h, q[:, 1], q[:, 0]) if (np.diff(q[:, 1]) > -1e-6).all() else q[k][-1, 0]; p = np.vstack([q[k] + (jeu, -jeu), [(r + jeu, h + .003), (r * .93, h), (r * .5, h - .001), (1e-4, h - .001)]]); p[0, 0] = 1e-4; f.tourne(mat, c, p, seg); return r
def volute(f, p, h=.5, l=.08, g=1, penche=(.1, 0)):
    """Fumée : rubans tordus, presque rien."""
    r = np.random.default_rng(g); p = np.asarray(p, float)
    for k in range(3): u = np.linspace(0, 1, 26); a, b = r.uniform(0, TAU, 2); P = np.c_[p[0] + penche[0] * u ** 1.5 + .22 * l * np.sin(u * 8 + a) * (.3 + u * 2), p[1] + penche[1] * u ** 1.5 + .22 * l * np.cos(u * 7 + b) * (.3 + u * 2), p[2] + h * u]; w = k * PI / 3 + u * 2.2; S = np.c_[np.cos(w), np.sin(w), 0 * u]; lame(f, 'fumee', P, l, S=S, forme=lambda u: .35 + 1.3 * u, pli=0., nv=2)
def lampe(R, p, e, c, g, r=.05): o = O._lampe_point(R, p, e, c, g, r); o.visible_camera = o.visible_transmission = False; o['regle'] = 1; return o

# ==================================================================== plantes
def _fronde_palme(f, L, e0, e1, n=46, az=0., o=(0, 0, 0), mat='palme'):
    P = arche(L, e0, e1, 18, az, 1.25, o); s = np.linspace(0, 1, 18); T = unit(np.gradient(P, axis=0)); a = math.radians(az); S = A(math.cos(a), -math.sin(a), 0); f.tube('tige', P, .030 * L / 3, 6, ech=np.linspace(1., .18, 18)); q = np.linspace(0, 1, 6)
    for i in range(n):
        for d in (-1, 1):
            u = .13 + .87 * (i + .5 * (d > 0)) / n; p = np.array([np.interp(u, s, P[:, k]) for k in range(3)]); t = unit(np.array([np.interp(u, s, T[:, k]) for k in range(3)])); b = math.radians(68 - 46 * u + f.al(-5, 5)); up = np.cross(S, t); l = L * .27 * (math.sin(PI * (.14 + .80 * u)) ** .75) * f.al(.9, 1.08); D = unit(t * math.cos(b) + S * d * math.sin(b) + up * .22)
            Q = p + D * (q * l)[:, None] - A(0, 0, 1) * (q ** 2.1 * l * f.al(.28, .50))[:, None]; lame(f, mat, Q, .030 * L / 3 * 1.7, up, lambda x: np.clip(np.minimum(x * 9 + .45, (1.02 - x) * 3.2), 0, 1), .55, te=f.al(0, 1) * .5 + .5 * (i % 7 == 3) * 0 + .25)
def palmier(h=7., penche=(1.2, .4), L=3.2, graine=1, n=19):
    """Palmier : stipe courbe aux cicatrices en losange, couronne de frondes en quatre modèles répétés, régime de noix dorées."""
    g = random.Random(graine); R = O._racine('palmier'); f = Forge(0, graine); z = np.linspace(0, 1, 150); th = np.linspace(0, TAU, 33); C = np.c_[penche[0] * z ** 1.7 + .10 * np.sin(z * 5), penche[1] * z ** 1.7 + .08 * np.sin(z * 4 + 1), h * z]; r0 = .155 + .11 * np.exp(-z * 16) - .035 * z
    k = (z * h / .155)[:, None]; co = np.round((th * 7 / TAU) * 2)[None]; fr = np.mod(k + .5 * (co % 2), 1); rr = r0[:, None] * (1 + .17 * fr ** 2.2 + .03 * np.cos(th[None] * 7 + k * 3)); X = np.stack([C[:, None, 0] + rr * np.cos(th), C[:, None, 1] + rr * np.sin(th), np.broadcast_to(C[:, 2:], rr.shape)], -1); verser(f, 'ecorce', X.reshape(-1, 3), grille(150, 33)[:, ::-1], X.reshape(-1, 3), .5)
    top = C[-1]; f.boule('ecorce', top + A(0, 0, .05), .20, 14, 1.3)
    for i in range(16): a = i * 2.4; rr = .24 + .08 * (i % 3); f.boule('laiton_f' if i % 5 == 0 else 'tige', top + A(rr * math.cos(a), rr * math.sin(a), -.16 - .07 * (i % 4)), .062, 10)
    fini(f, 'stipe', R); var = []
    for j, (e0, e1) in enumerate(((78, 18), (62, -28), (44, -52), (20, -72))): q = Forge(0, graine * 10 + j); _fronde_palme(q, L * (1. - .05 * j), e0, e1); var.append(fini(q, 'fronde%d' % j))
    for i in range(n):
        u = i / (n - 1); j = min(3, int(u * 4)); r = var[j] if i == [0, 5, 10, 15][j] and not var[j].parent else O.copier(var[j]); r.parent = R; r.location = tuple(top + A(0, 0, .12 - .14 * u)); r.rotation_euler = (math.radians(g.uniform(-7, 7)), math.radians(g.uniform(-9, 9)), i * 2.39996 + g.uniform(-.15, .15)); r.scale = (g.uniform(.88, 1.08),) * 3
    for v in var:
        if not v.parent: bpy.data.batch_remove(ids=[*v.children_recursive, v])
    return R
def _fronde_fougere(f, L, e0, e1, az, o, n=24, mat='fougere'):
    P = arche(L, e0, e1, 16, az, 1.4, o); s = np.linspace(0, 1, 16); T = unit(np.gradient(P, axis=0)); a = math.radians(az); S = A(math.cos(a), -math.sin(a), 0); f.tube('tige', P, .0075 * L, 5, ech=np.linspace(1., .2, 16)); q = np.linspace(0, 1, 13)
    for i in range(n):
        for d in (-1, 1):
            u = .14 + .85 * (i + .5 * (d > 0)) / n; p = np.array([np.interp(u, s, P[:, k]) for k in range(3)]); t = unit(np.array([np.interp(u, s, T[:, k]) for k in range(3)])); up = np.cross(S, t); l = L * .27 * (math.sin(PI * min(1, .18 + .82 * u)) ** .8) + .01; D = unit(t * (.30 + .5 * u) + S * d); Q = p + D * (q * l)[:, None] - A(0, 0, 1) * (q ** 2 * l * .22)[:, None]
            lame(f, mat, Q, L * .072, up, lambda x: (1 - x * .88) * (.45 + .55 * np.abs(np.sin(x * PI * 6)) ** .55), .12, te=f.al())
def fougere(graine=1, L=.9, n=15, ressorts=0):
    """Touffe de fougère ; `ressorts` : crosses en ressort de montre et rouages sous les frondes."""
    f = Forge(0, graine); g = random.Random(graine)
    for i in range(n): u = i / n; _fronde_fougere(f, L * g.uniform(.72, 1.1) * (1 - .25 * (1 - u)), 82 - 34 * u + g.uniform(-6, 6), -12 - 42 * u, i * 137.5, (0, 0, 0), 22 if L < 1.3 else 28)
    for i in range(ressorts):
        a = i * 2.1 + .4; h = L * g.uniform(.45, .8); P = arche(h, 86, 70, 10, math.degrees(a)); tiges(f, 'tige', P, .011 * L, 7, (1., .8)); c = P[-1]; t = np.linspace(0, 1, 90); rr = .085 * L * (1 - t * .9); w = t * 4.2 * TAU; X, Z = A(math.sin(a), math.cos(a), 0), A(0, 0, 1); q = c + X * (rr * np.cos(w + PI) + .085 * L)[:, None] + Z * (rr * np.sin(w + PI))[:, None] * -1; f.balaye('laiton_f', q, *rect(.034 * L, .0035, .001), haut=np.cross(X, Z), ch=0)
    for i in range(ressorts * 3): a = f.al(0, TAU); r = L * f.al(.25, .6); pignon(f, 'laiton_f', A(r * math.cos(a), r * math.sin(a), L * f.al(.22, .5)), .022 * L, 10, unit(A(f.al(-1, 1), f.al(-1, 1), 1)))
    return fini(f, 'fougere')
def pignon(f, mat, c, r, n=12, axe=(0, 0, 1), ep=.25):
    z = unit(axe); x = unit(np.cross((0, 1, 0) if abs(z[1]) < .9 else (1, 0, 0), z)); y = np.cross(z, x); t = np.arange(n * 4) * TAU / n / 4; k = np.tile([1., 1.22, 1.22, 1.], n); V = np.vstack([c + (x * (r * k * np.cos(t))[:, None] + y * (r * k * np.sin(t))[:, None]) + z * d for d in (-r * ep / 2, r * ep / 2)] + [c + (x * (r * .35 * np.cos(t))[:, None] + y * (r * .35 * np.sin(t))[:, None]) + z * d for d in (-r * ep / 2, r * ep / 2)]); m = n * 4; j = np.arange(m); j2 = (j + 1) % m; f.ajoute(mat, V, np.vstack([np.c_[j, j2, m + j2, m + j], np.c_[m + j, m + j2, 3 * m + j2, 3 * m + j], np.c_[3 * m + j, 3 * m + j2, 2 * m + j2, 2 * m + j], np.c_[2 * m + j, 2 * m + j2, j2, j]]))
def bananier(graine=1, h=2.2, n=8):
    f = Forge(0, graine); g = random.Random(graine); f.tube('tige', A((0, 0, 0), (.02, .01, h * .5), (.0, .03, h)), .10, 12, ech=[1.3, 1., .6])
    for i in range(n):
        L = h * g.uniform(.75, 1.0); a = i * 137.5; P = arche(L, 80 - 30 * (i / n), -25 - 40 * (i / n), 30, a, 1.6, (0, 0, h * (.80 + .18 * (1 - i / n)))); k = 7; tiges(f, 'tige', P, .020, 6, (1.3, .3)); P = P[k:]; m = len(P); T = unit(np.gradient(P, axis=0)); ar = math.radians(a); S = A(math.cos(ar), -math.sin(ar), 0); te = g.random(); u = np.linspace(0, 1, m); W = L * .17 * np.sin(PI * np.clip(u * .93 + .06, 0, 1)) ** .5
        for d in (-1, 1):       # limbe en lanières, déchirées par le vent
            i0 = 0
            while i0 < m - 1:
                i1 = min(m - 1, i0 + g.randint(1, 4)); x = g.uniform(-.10, .16); v = np.linspace(0, 1, 6); B = P[i0:i1 + 1]; w = W[i0:i1 + 1, None] * v[None]; U = np.cross(S, T[i0:i1 + 1]); X = B[:, None] + S * d * w[..., None] * .97 + U[:, None] * (w * (.38 - x) - w * v * (.55 + x))[..., None] + T[i0:i1 + 1][:, None] * (w * .22)[..., None]; verser(f, 'banane', X.reshape(-1, 3), grille(i1 - i0 + 1, 6)[:, ::d], np.stack([np.broadcast_to(u[i0:i1 + 1, None], w.shape), np.broadcast_to(v[None] * d, w.shape), 0 * w], -1).reshape(-1, 3), te); i0 = i1
    return fini(f, 'bananier')
def monstera(graine=1, L=.55, n=9, h=.9):
    f = Forge(0, graine); g = random.Random(graine)
    for i in range(n):
        a = i * 137.5 + g.uniform(-20, 20); t = arche(h * g.uniform(.6, 1.1), 84 - 30 * i / n, 35, 9, a); tiges(f, 'tige', t, .011, 6, (1.3, .8)); l = L * g.uniform(.7, 1.1); P = arche(l, 8, -58, 48, a, 1.1, t[-1]); u = np.linspace(0, 1, 48); ar = math.radians(a); S = A(math.cos(ar), -math.sin(ar), 0); T = unit(np.gradient(P, axis=0)); U = np.cross(S, T); nc = np.clip(np.abs(((u * 5.6 + .1) % 1) - .5) * 9 - .6, 0, 1); ba = np.sin(PI * np.clip(u * .90 + .07, 0, 1)) ** .62; v = np.linspace(-1, 1, 9); w = l * .46 * ba[:, None] * np.where(np.abs(v)[None] > .42, .42 + (np.abs(v)[None] - .42) * (np.where((u > .2) & (u < .9), nc, 1)[:, None]), np.abs(v)[None]) * np.sign(v)[None]
        X = P[:, None] + S * w[..., None] + U[:, None] * (np.abs(w) * .22 - w * w / l * .5)[..., None] - T[:, None] * (np.abs(w) * .25 * (u[:, None] < .15))[..., None]; verser(f, 'monstera', X.reshape(-1, 3), grille(48, 9), np.stack([np.broadcast_to(u[:, None], w.shape), np.broadcast_to(v[None], w.shape), 0 * w], -1).reshape(-1, 3), g.random())
    return fini(f, 'monstera')
def coeur(f, mat, p, d, up, l, te=None):
    """Petite feuille en cœur."""
    d = unit(d); q = np.linspace(0, 1, 6); P = p + d * (q * l)[:, None] - A(0, 0, 1) * (q * q * l * .3)[:, None]; lame(f, mat, P, l * .86, up, lambda x: np.sin(PI * np.clip(x * .84 + .16, 0, 1)) ** .7, .22, te=te)
def liane(graine=1, L=2.5, mat='lierre', l=.10, pas=.085, chemin=None):
    """Liane qui pend (ou suit `chemin`), feuilles en cœur."""
    f = Forge(0, graine); g = random.Random(graine); m = max(8, int(L / .12)); z = np.linspace(0, 1, m); P = np.c_[.10 * np.sin(z * 4 + graine) * z, .10 * np.cos(z * 5 + 2 * graine) * z, -L * z] if chemin is None else courbe(chemin, m); f.tube('tige', P, .006, 5, ech=np.linspace(1.2, .5, m)); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; x = .05
    while x < d[-1]: p = np.array([np.interp(x, d, P[:, k]) for k in range(3)]); a = g.uniform(0, TAU); D = A(math.cos(a), math.sin(a), g.uniform(-.7, .1)); coeur(f, mat, p + D * .01, D, (0, 0, 1), l * g.uniform(.55, 1.15) * (1 - .35 * x / d[-1])); x += pas * g.uniform(.5, 1.3)
    return fini(f, 'liane')
def lierre_mur(f, R, pieds, haut=6., feuilles=900, graine=1, l=.13, trous=()):
    """Lierre qui grimpe un mur (repère R) : tiges qui se ramifient, feuilles serrées. pieds : départs (u, z)."""
    from forge import dedans
    g = random.Random(graine); T = [(u, z, PI / 2 + g.uniform(-.4, .4), haut) for u, z in pieds]; n = 0
    while T and n < feuilles:
        u, z, a, L = T.pop(0); P = [(u, z)]; d = 0.
        while d < L:
            a += g.gauss((PI / 2 - a) * .10, .30); u += .12 * math.cos(a); z += .12 * math.sin(a); d += .12
            if any(dedans(t, np.array([u]), np.array([z]))[0] for t in trous): break
            P.append((u, z))
            if g.random() < .16 and L > 1.: T.append((u, z, a + g.choice((-1, 1)) * g.uniform(.5, 1.2), (L - d) * g.uniform(.35, .8)))
            for _ in range(3):
                b = g.uniform(0, TAU); D = R.ex * math.cos(b) + R.ey * (math.sin(b) * .7 - .45) - R.n * g.uniform(.15, .7); p = R(u + g.gauss(0, .07), z + g.gauss(0, .07), -.07); coeur(f, 'lierre', p, D, -R.n, l * g.uniform(.55, 1.25)); n += 1
        if len(P) > 2: q = np.array(P); f.tube('ecorce', R(q[:, 0], q[:, 1], -.05), .014, 5, R.n, ech=np.linspace(1.3, .4, len(q)))
def touffe(graine=1, L=.6, n=22, mat='sangle', larg=.035):
    f = Forge(0, graine); g = random.Random(graine)
    for i in range(n): u = i / n; lame(f, mat, arche(L * g.uniform(.7, 1.15), 84 - 28 * u, -20 - 50 * u, 12, i * 137.5), larg * L / .6, (0, 0, 1), lambda x: np.clip(np.minimum(x * 8 + .5, (1.01 - x) * 1.9), 0, 1), .45, te=g.random())
    return fini(f, 'touffe')
def fleur(f, c, n, petals, r, mats, axe=(0, 0, 1), rg=None):
    """Fleur générique : petals = [(nombre, longueur, largeur, e0, e1, décalage)…]."""
    z = unit(axe); x = unit(np.cross((0, 1, 0) if abs(z[1]) < .9 else (1, 0, 0), z)); B = np.stack([x, np.cross(z, x), z])
    for k, (m, l, w, e0, e1, dec) in enumerate(petals):
        for i in range(m): P = arche(l * r, e0, e1, 9, 360 * (i + dec) / m) @ B + c; a = TAU * (i + dec) / m; lame(f, mats[k % len(mats)], P, w * r, z, lambda u: np.sin(PI * np.clip(u * .86 + .09, 0, 1)) ** .62, .45, 2, S=A(math.cos(a), -math.sin(a), 0) @ B)
def nenuphar(graine=1, r=.34, bord=0.):
    """Feuille flottante ; `bord` : rebord relevé des géantes."""
    f = Forge(0, graine); g = random.Random(graine); th = np.linspace(.07, TAU - .07, 73) if not bord else np.linspace(0, TAU, 73); rr = np.r_[np.linspace(.0, .96, 12), 1.] if not bord else np.r_[np.linspace(0, .95, 12), .985, 1., 1.005]; z = np.r_[.006 + .010 * np.linspace(0, 1, 12) ** 3, .020] if not bord else np.r_[np.full(12, .012), .02, bord * .5, bord]
    R_ = r * rr[:, None] * (1 + .03 * np.sin(th * 3 + graine) + .012 * np.sin(th * 11))[None]; X = np.stack([R_ * np.cos(th), R_ * np.sin(th), np.broadcast_to(z[:, None], R_.shape) + .006 * np.sin(th * 5)[None] * rr[:, None] ** 2], -1); verser(f, 'nenuphar', X.reshape(-1, 3), grille(len(rr), 73), np.stack([np.broadcast_to(rr[:, None], R_.shape), np.broadcast_to((((th * 9 / TAU) % 1) * 2 - 1)[None], R_.shape), 0 * R_], -1).reshape(-1, 3), g.random())
    if bord:
        for i in range(18): a = i * TAU / 18; f.tube('tige_rouge', np.c_[np.linspace(.05, .97, 5) * r * math.cos(a), np.linspace(.05, .97, 5) * r * math.sin(a), np.full(5, .004)], .006, 5)
    return fini(f, 'nenuphar')
def lotus(graine=1, r=.17, mats=('lotus',), ouvert=1.):
    f = Forge(0, graine); fleur(f, A(0, 0, .03), 0, [(9, 1., .52, 18 + 50 * (1 - ouvert), 42, 0), (8, .9, .48, 48 + 25 * (1 - ouvert), 72, .5), (6, .72, .42, 70, 92, .2)], r, mats); f.boule('ampoule' if ouvert > .9 else 'laiton_f', A(0, 0, .07), r * .17, 12, .7); return fini(f, 'lotus', lg=dict(ampoule='sable', laiton_f=''))
def orchidee_lampion(graine=1, h=.95, fleurs=6, mats=('rose',), lum=5., coupe=True):
    """L'orchidée de la planche : des fleurs qui éclairent. Lumière du groupe « sable » (ce qui luit tout seul)."""
    f = Forge(0, graine); g = random.Random(graine)
    for i in range(7): lame(f, 'sangle', arche(h * g.uniform(.45, .7), 72 - 20 * (i / 7), -60, 14, i * 137.5), .075 * h, (0, 0, 1), lambda x: np.clip(np.minimum(x * 5 + .5, (1.01 - x) * 2.4), 0, 1), .5, te=g.random())
    R = O._racine('orchidee')
    for s in range(2):
        az = graine * 77 + s * 150; P = arche(h * (1.15 - .2 * s), 80, -28, 22, az, 1.9); tiges(f, 'tige', P, .010 * h, 7, (1., .45)); a = math.radians(az)
        for k in range(fleurs // 2):
            i = 20 - k * 4; p = P[i]; q = p + A(.02 * math.cos(a) * (-1) ** k, .02 * math.sin(a), -.05 * h); f.tube('tige', courbe([p, p + A(0, 0, .01), q], 5), .0035, 5); fleur(f, q, 0, [(3, 1., .55, 22, -38, 0), (2, 1.15, .62, 12, -25, .25)], .125 * h, mats, (0, 0, 1)); z = q - A(0, 0, .012)
            f.tourne('laiton_f', z, A((.001, .01), (.018, .004), (.024, -.008), (.026, -.016), (.018, -.020)) * h, 14); f.tourne('lampion', z - A(0, 0, .018 * h), A((.016, 0), (.030, -.014), (.034, -.030), (.030, -.046), (.016, -.060), (.001, -.063)) * h, 16); f.tourne('laiton_f', z - A(0, 0, .078 * h), A((.017, .004), (.014, -.004), (.005, -.010), (.007, -.018), (.001, -.026)) * h, 10)
            for j in range(4): b = j * PI / 2; f.tube('laiton_f', z + h * np.array([(rr * math.cos(b), rr * math.sin(b), zz) for rr, zz in ((.020, -.016), (.035, -.033), (.037, -.050), (.030, -.066), (.014, -.080))]), .0018 * h, 4)
        lampe(R, tuple(P[16] - A(0, 0, .12 * h)), lum, (1., .58, .22), 'sable', .09 * h)
    r = fini(f, 'orchidee-m', R, dict(lampion='sable')); return R
def theier(graine=1, h=.95, n=6):
    """Le théier : ses fruits sont des théières."""
    f = Forge(0, graine); g = random.Random(graine)
    for s in range(n):
        az = s * 360 / n + g.uniform(-20, 20); P = arche(h * g.uniform(.75, 1.1), 86, 50, 12, az, 1.3); tiges(f, 'tige', P, .010, 6, (1.5, .7)); a = math.radians(az)
        for i in range(2, 11, 2): D = A(math.sin(a + (i % 4 - 1) * 1.4), math.cos(a + (i % 4 - 1) * 1.4), .25); q = np.linspace(0, 1, 9); l = h * .24 * g.uniform(.8, 1.1); lame(f, 'lierre', P[i] + D * (q * l)[:, None] - A(0, 0, 1) * (q * q * l * .55)[:, None], l * .48, (0, 0, 1), lambda x: np.sin(PI * np.clip(x * .92 + .05, 0, 1)) ** .8 * (1 + .07 * np.sign(np.sin(x * 70))), .3, 2, te=g.random())
        if s == 0: fleur(f, P[-1], 0, [(5, 1., .78, 38, -8, 0)], .17, ('porcelaine',), unit(A(math.sin(a), math.cos(a), 1.2))); [f.tube('laiton_f', P[-1] + np.array([(0, 0, 0), (.02 * math.cos(b), .02 * math.sin(b), .045), (.035 * math.cos(b), .035 * math.sin(b), .07)]), .0022, 4) for b in np.arange(9) * .7]; continue
        theiere(f, P[-1] + A(0, 0, .005), .052 * g.uniform(.75, 1.25), g.uniform(0, TAU))
    return fini(f, 'theier')
def theiere(f, c, r, az, mat='porcelaine'):
    c = np.asarray(c, float); x = A(math.cos(az), math.sin(az), 0); z = A(0, 0, 1); f.tourne(mat, c, np.array([(.001, 0), (.5, .0), (.52, .08), (.85, .35), (1., .75), (.92, 1.15), (.60, 1.45), (.50, 1.52)]) * r, 24); f.tourne(mat, c + z * r * 1.52, np.array([(.50, 0), (.46, .10), (.18, .25), (.10, .30), (.16, .42), (.10, .54), (.001, .58)]) * r, 20)
    f.tube(mat, courbe([c + x * r * .85 + z * r * .55, c + x * r * 1.35 + z * r * .75, c + x * r * 1.55 + z * r * 1.25, c + x * r * 1.95 + z * r * 1.45], 12), r * .16, 10, ech=np.linspace(1.5, .75, 12)); f.tube(mat, courbe([c - x * r * .70 + z * r * 1.30, c - x * r * 1.35 + z * r * 1.45, c - x * r * 1.55 + z * r * .85, c - x * r * .88 + z * r * .45], 14), r * .11, 8)
def carnivore(graine=1, h=.62, eveil=0., fourchette=True):
    """Plante carnivore bien élevée : urne mouchetée, lèvre annelée, serviette au cou, fourchette dans la vrille. eveil 0 : elle dort, couvercle baissé ; 1 : elle chante."""
    f = Forge(0, graine); g = random.Random(graine); r = h * .25; pr = np.array(resample([(.06, 0), (.45, .06), (.95, .24), (1.08, .46), (.86, .70), (.62, .84), (.70, .93), (.84, 1.)], 34)) * (r, h); th = np.linspace(0, TAU, 41); X = np.stack([pr[:, :1] * np.cos(th), pr[:, :1] * np.sin(th) - (pr[:, 1:] / h) ** 2 * .05 * h, np.broadcast_to(pr[:, 1:], (34, 41)) + .05 * h * np.cos(th - PI / 2)[None] * (pr[:, 1:] / h) ** 3], -1); verser(f, 'carnivore', X.reshape(-1, 3), grille(34, 41)[:, ::-1], X.reshape(-1, 3), np.repeat(pr[:, 1] / h, 41) * .8)
    b = X[-1]; f.tourne('levre', A(0, -.05 * h, h * .80), A((.001, 0), (r * .6, .01), (r * .74, h * .12)), 24)
    for i in range(40): p = b[i]; q = b[(i + 2) % 40]; d = unit(p - b[:-1].mean(0)); c = np.array([p + d * .035 * h * math.cos(t) + A(0, 0, 1) * .030 * h * math.sin(t) for t in np.linspace(-.6, PI + .5, 8)]); f.tube('levre', c, .0105 * h, 5)
    e0 = -18 + 78 * eveil; P = arche(h * .55, e0 + 62, e0 - 10 + 20 * eveil, 14, 0, 1.1, tuple(b[10] + A(0, .01, 0))) ; P[:, 1] = 2 * P[0, 1] - P[:, 1]; lame(f, 'carnivore', P, r * 1.9, (0, 0, 1), lambda x: np.clip(.25 + x * 2.2, 0, 1) * np.sin(PI * np.clip(.5 + x * .47, 0, 1)) ** .5, -.35, 4, te=.9)      # le couvercle
    c = A(0, -.032 * h, h * .74); t = np.linspace(0, TAU, 40); f.balaye('vichy', np.c_[r * .74 * np.cos(t), c[1] + r * .74 * np.sin(t), c[2] + .012 * np.sin(t * 5)], *rect(.055 * h, .020 * h, .006), haut=(0, 0, 1), ferme=False, vrille=.0, ch=0)
    u, v = np.meshgrid(np.linspace(-1, 1, 15), np.linspace(0, 1, 12), indexing='ij'); w = u * (1 - v) * r * .95; an = w / (r * .9); rr = r * (.78 + .34 * np.sin(PI * np.clip(v * .9 + .06, 0, 1)) + .035 * np.sin(u * 9 + v * 3)); X = np.stack([rr * np.sin(an), c[1] - rr * np.cos(an), c[2] - v * h * .46], -1); verser(f, 'vichy', X.reshape(-1, 3), grille(15, 12), np.stack([w / r * .5, v * h * .46 / r * .5, 0 * w], -1).reshape(-1, 3), .5)
    for d in (-1, 1): lame(f, 'vichy', courbe([c + A(r * .1 * d, r * .78, 0), c + A(r * .55 * d, r * 1.15, .05 * h), c + A(r * .95 * d, r * 1.2, -.03 * h)], 8), .11 * h, (0, 1, .4), lambda x: .25 + x * .9, .2, 1)
    for i in range(7): lame(f, 'sangle', arche(h * g.uniform(.6, 1.0), 62 - 20 * (i / 7), -45, 14, i * 137.5 + 60), .17 * h, (0, 0, 1), lambda x: np.sin(PI * np.clip(x * .88 + .08, 0, 1)) ** .8, .35, 2, onde=.02, te=g.random())
    if fourchette:
        b0 = A(r * 1.55, -r * .5, h * .40); ax = unit(A(.20, -.05, 1)); f.balaye('acier', b0 + ax * (np.linspace(0, 1, 12) * h * .62)[:, None], *rect(.022 * h, .010 * h, .003), haut=(0, 1, 0), ch=0, ech=[1.7, 1.9, 1.5, 1., .8, .75, .75, .8, 1., 1.6, 2.2, 2.3]); k = b0 + ax * h * .62
        for d in (-1.5, -.5, .5, 1.5): f.tube('acier', courbe([k + A(d * .014 * h, 0, -.01), k + A(d * .016 * h, 0, .05 * h), k + ax * h * .18 + A(d * .016 * h, .004, 0)], 6), .0045 * h, 6)
        t = np.linspace(0, 1, 50); f.tube('tige', np.vstack([courbe([(r * .5, 0, .02), (r * 1.3, -r * .2, h * .18), b0 + ax * h * .12 + A(.03 * h, 0, 0)], 12), b0 + ax * (h * (.12 + .28 * t))[:, None] + np.c_[.030 * h * np.cos(t * 17), .030 * h * np.sin(t * 17), 0 * t]]), .009 * h, 7)
    return fini(f, 'carnivore')
def roseau_pinceau(graine=1, h=1.5, n=7, mats=('liq_bleu', 'liq_rose', 'liq_or_', 'liq_violet', 'liq_cyan')):
    """Roseaux dont les massettes sont des pinceaux, encore chargés de couleur."""
    f = Forge(0, graine); g = random.Random(graine)
    for i in range(n):
        az = g.uniform(0, 360); r = g.uniform(.02, .18); o = (r * math.sin(i * 2.4), r * math.cos(i * 2.4), 0); H = h * g.uniform(.7, 1.1); P = arche(H, 88, 76, 9, az, 1.3, o); tiges(f, 'tige', P, .010, 6, (1., .8)); p, d = P[-1], unit(P[-1] - P[-2]); f.tourne('bois_clair', p, A((.010, 0), (.017, .03), (.019, .09), (.012, .17)), 12, d); f.tourne('laiton_f', p + d * .17, A((.012, 0), (.014, .02), (.014, .055), (.016, .06)), 14, d); m = mats[i % len(mats)]; f.tourne('soie_brune', p + d * .23, A((.015, 0), (.021, .03), (.019, .06)), 14, d); f.tourne(m, p + d * .285, A((.0195, 0), (.020, .012), (.012, .05), (.001, .085)), 14, d); f.boule(m, p + d * .36 + A(0, 0, -.012), .007, 8, 1.5)
        lame(f, 'sangle', arche(H * 1.05, 86, 35, 14, az + 90, 1.6, o), .030, (0, 0, 1), lambda x: np.clip(np.minimum(x * 8 + .5, (1.01 - x) * 1.6), 0, 1), .3, te=g.random())
    return fini(f, 'roseaux')
FAB['soie_brune'] = m_simple((.10, .05, .02), .8, Sheen_Weight=.4)
def pot(f, c, r, h=None, mat='pot'):
    h = h or r * 1.7; f.tourne(mat, c, A((.001, 0), (r * .66, 0), (r * .68, .02), (r * .92, h * .80), (r * 1.06, h * .81), (r * 1.08, h * .98), (r * .96, h), (r * .92, h * .90), (r * .86, h * .88)), 28); f.tourne('terre', A(*c) + A(0, 0, h * .84), A((r * .92, 0), (r * .5, .012), (.001, .016)), 20); return h * .86

# ==================================================================== verrerie et laboratoire
BALLON = lambda r, col=1.5: [(.001, 0), (r * .42, .002), (r * .80, r * .36), (r, r), (r * .86, r * 1.52), (r * .48, r * 1.93), (r * .27, r * 2.15), (r * .235, r * (2.1 + col * .6)), (r * .235, r * (2.1 + col) - .012), (r * .33, r * (2.1 + col))]
ERLEN = lambda r, h: [(.001, 0), (r * .93, 0), (r, h * .03), (r * .96, h * .09), (r * .34, h * .70), (r * .30, h * .78), (r * .30, h * .94), (r * .40, h)]
def support(f, c, h=.62, mat='laiton_f'):
    c = np.asarray(c, float); f.dalle('fonte', Repere(c, A(1, 0, 0), A(0, 1, 0), A(0, 0, 1)), A((-.10, -.07), (.10, -.07), (.10, .07), (-.10, .07)), .022, 0, .006); f.tube(mat, c + A((0, .045, .02), (0, .045, h * .5), (0, .045, h)), .0062, 10); f.boule(mat, c + A(0, .045, h), .011, 12)
def pince(f, c, h, p, r, mat='laiton_f'):
    a = np.asarray(c, float) + A(0, .045, h); p = np.asarray(p, float); d = unit((p - a) * (1, 1, 0)); f.boule(mat, a, .014, 10); f.tube(mat, np.array([a, p - d * r]), .0048, 8); t = np.linspace(.35, TAU - .35, 20) + math.atan2(d[1], d[0]); f.tube(mat, p + np.c_[r * np.cos(t), r * np.sin(t), 0 * t], .0042, 7)
def bec(f, R, c, t=.07, g='bougies'):
    """Brûleur de laiton ; la flamme est un repère (vivante dans l'appareil)."""
    c = np.asarray(c, float); f.tourne('laiton_f', c, A((.001, 0), (.048, 0), (.050, .006), (.030, .016), (.012, .024), (.012, .040), (.018, .044), (.018, .054), (.0105, .058), (.0105, .105), (.013, .108), (.013, .114), (.009, .116), (.0085, .06)), 28); f.tube('laiton_f', c + A((.01, 0, .032), (.05, 0, .032)), .006, 8); O._vide(R, 'flamme', tuple(c + A(0, 0, .116)), t, g)
def tube_verre(f, pts, r=.006, mat='verre', n=60, liq=None, part=(0, 1)):
    P = courbe(pts, n); f.tube(mat, P, r, 12)
    if liq: i, j = int(part[0] * n), max(int(part[1] * n), int(part[0] * n) + 3); f.tube(liq, P[i:j], r * .62, 10)
def serpentin(f, c, h, r=.030, tours=9, liq=None):
    """Réfrigérant à serpentin : manchon de verre, hélice à l'intérieur."""
    c = np.asarray(c, float); verrerie(f, c, [(r * .30, 0), (r * .32, .02), (r * 1., .045), (r, h * .5), (r, h - .045), (r * .32, h - .02), (r * .30, h)], .0022, 32, ferme_bas=False); t = np.linspace(0, 1, tours * 18); P = c + np.c_[r * .58 * np.cos(t * tours * TAU), r * .58 * np.sin(t * tours * TAU), .05 + t * (h - .10)]; f.tube('verre', P, r * .165, 8)
    if liq: f.tube(liq, P, r * .10, 7)
    for z in (.05, h - .05): f.tourne('laiton_f', c + A(0, 0, z), A((r * 1.0, -.008), (r * 1.12, -.006), (r * 1.12, .006), (r * 1.0, .008)), 32)
def eprouvettes(f, c, az=0., n=6, liqs=('rose', 'ambre', 'vert', 'bleu', 'violet', 'cyan'), g=1):
    c = np.asarray(c, float); r = random.Random(g); a = math.radians(az); x, y = A(math.cos(a), -math.sin(a), 0), A(math.sin(a), math.cos(a), 0); L = .036 * n + .03; T = Repere(c, x, y, A(0, 0, 1))
    for z in (.012, .085): f.dalle('bois_clair', T, A((-L / 2, -.032), (L / 2, -.032), (L / 2, .032), (-L / 2, .032)), z + .012, z, .004)
    for s in (-1, 1): f.poutre('bois_clair', T(s * (L / 2 - .006), 0, 0), T(s * (L / 2 - .006), 0, .115), .012, .064, x, .003)
    for i in range(n): p = T((i - (n - 1) / 2) * .036, 0, .018); q = verrerie(f, p, [(.001, 0), (.008, .003), (.0115, .012), (.0115, .07), (.0115, .140), (.014, .146)], .0012, 20); liquide(f, p, q, r.uniform(.035, .115), 'liq_' + liqs[i % len(liqs)], 20)
def flacon(f, c, r, h, liq=None, mat='verre', bouchon='liege', k=.6, seg=36):
    q = verrerie(f, c, [(.001, 0), (r * .90, 0), (r, h * .04), (r, h * .30), (r, h * .58), (r * .80, h * .72), (r * .40, h * .82), (r * .38, h * .93), (r * .52, h * .95), (r * .52, h)], min(.004, r * .07), seg)
    if liq: liquide(f, c, q, h * k, liq, seg)
    c = np.asarray(c, float)
    if bouchon == 'verre': f.tourne(mat, c + A(0, 0, h * .9), np.array([(.34, 0), (.36, .25), (.5, .32), (.62, .62), (.42, .95), (.001, 1.02)]) * r, 16)
    else: f.tourne(bouchon, c + A(0, 0, h * .93), np.array([(.001, 0), (.36, 0), (.42, .38), (.38, .44), (.001, .45)]) * r, 16)
def cloche_verre(f, c, r, h, mat='verre'):
    c = np.asarray(c, float); p = np.array([(r, 0), (r * 1.0, h * .3), (r * .985, h * .58), (r * .86, h * .80), (r * .56, h * .95), (r * .18, h * .995), (.001, h)]); verrerie(f, c, p, -.0035 if False else .0032, 64, mat, ferme_bas=False); f.tourne('laiton_f', c + A(0, 0, h - .004), np.array([(.001, .0), (.10, .0), (.06, .05), (.05, .10), (.12, .17), (.14, .25), (.10, .33), (.001, .36)]) * r, 24)
def paillasse_vive(graine=3):
    """La chaîne de distillation qui traverse l'îlot du laboratoire (repère de l'îlot : x le long, 2,4 m ; plan de travail z = 0). Le centre de la table, là où le module verse et mélange, reste à un seul grand ballon."""
    R = O._racine('distillation'); f = Forge(0, graine); g = random.Random(graine); Z = A(0, 0, 0)
    # le grand ballon bleu givré du module, au milieu : pinces de laiton, trépied
    c = A(.02, .02, .17); q = verrerie(f, c, BALLON(.125, 1.25), .003, 72); liquide(f, c, q, .135, 'liq_cyan', 72); support(f, (.02 - .24, .10, 0), .66); pince(f, (.02 - .24, .10, 0), .445, c + A(0, 0, .30), .034)
    for i in range(34):       # aiguilles de givre dans le ballon
        d = unit(A(g.gauss(0, 1), g.gauss(0, 1), g.uniform(-1.1, .1))); p = c + A(0, 0, .132); f.tube('givre', np.array([p, p + d * .055, p + d * .112 * g.uniform(.75, 1.)]), .0016, 5, ech=[1.2, 1., .2])
    f.tube('laiton_f', c + A(0, 0, -.004) + np.array([(.085 * math.cos(t), .085 * math.sin(t), 0) for t in np.linspace(0, TAU, 40)]), .006, 8)
    for k in range(3): a = k * TAU / 3 + .4; f.tube('laiton_f', A((c[0] + .085 * math.cos(a), c[1] + .085 * math.sin(a), .165), (c[0] + .115 * math.cos(a), c[1] + .115 * math.sin(a), .0)), .0055, 8)
    bec(f, R, (.02, .02, 0), .05)
    # à gauche : le ballon violet qui bout, son col coudé, la colonne
    c1 = A(-.56, .12, .20); q = verrerie(f, c1, BALLON(.100, 1.0), .0026, 64); liquide(f, c1, q, .115, 'liq_violet', 64); support(f, (-.70, .16, 0), .74); pince(f, (-.70, .16, 0), .41, c1 + A(0, 0, .245), .028); bec(f, R, (-.56, .12, .0), .05); f.tourne('laiton_f', A(-.56, .12, .192), A((.040, 0), (.085, .0), (.088, .006), (.040, .006)), 36)
    for k in range(3): a = k * TAU / 3; f.tube('laiton_f', A((-.56 + .08 * math.cos(a), .12 + .08 * math.sin(a), .195), (-.56 + .10 * math.cos(a), .12 + .10 * math.sin(a), .0)), .005, 7)
    top = c1 + A(0, 0, .305); serpentin(f, A(-.30, .22, .22), .46, .034, 11, 'liq_rose'); support(f, (-.30, .30, 0), .82); pince(f, (-.30, .30, 0), .56, A(-.30, .22, .56), .040); tube_verre(f, [top, top + A(0, 0, .12), top + A(.07, .03, .22), A(-.33, .22, .80), A(-.30, .22, .68)], .0075)
    c2 = A(-.30, .20, .0); q = verrerie(f, c2, ERLEN(.058, .17), .0024, 48); liquide(f, c2, q, .065, 'liq_rose', 48); tube_verre(f, [A(-.30, .22, .22), A(-.30, .215, .19), A(-.30, .20, .13)], .0055)
    # à droite : l'ambre monte dans une spirale, redescend en sable d'or dans un sablier sans fin
    c3 = A(.44, .16, .13); q = verrerie(f, c3, BALLON(.088, 1.1), .0026, 56); liquide(f, c3, q, .10, 'liq_ambre', 56); support(f, (.58, .20, 0), .78); pince(f, (.58, .20, 0), .35, c3 + A(0, 0, .225), .025); bec(f, R, (.44, .16, 0), .04)
    t = np.linspace(0, 1, 150); sp = np.c_[.44 + .050 * np.cos(t * 6 * TAU) * (1 - .45 * t), .16 + .050 * np.sin(t * 6 * TAU) * (1 - .45 * t), .42 + .36 * t]; f.tube('verre', sp, .0078, 12); f.tube('liq_ambre', sp[:96], .0048, 9); tube_verre(f, [c3 + A(0, 0, .28), c3 + A(.01, 0, .31), sp[0]], .0075, n=16); e = sp[-1]; tube_verre(f, [e, e + A(.0, .02, .05), e + A(.10, .05, .07), A(.74, .18, .74), A(.80, .16, .60), A(.80, .16, .52)], .0075, liq='sable_or', part=(.55, .99))
    c4 = A(.80, .16, .30); p = [(.030, 0), (.055, .03), (.062, .08), (.050, .13), (.020, .17), (.016, .20), (.022, .22)]; verrerie(f, c4, p, .0022, 48, ferme_bas=False); f.tourne('sable_or', c4 + A(0, 0, .03), A((.001, .0), (.050, .004), (.058, .045), (.040, .062), (.001, .078)), 40); f.tube('sable_or', A((.80, .16, .30), (.80, .16, .20), (.80, .16, .045)), .0022, 6); support(f, (.92, .20, 0), .60); pince(f, (.92, .20, 0), .33, c4 + A(0, 0, .03), .058)
    q = verrerie(f, A(.80, .16, 0), [(.001, 0), (.052, 0), (.055, .006), (.055, .09), (.060, .095)], .0024, 40); f.tourne('sable_or', A(.80, .16, .004), A((.001, .0), (.050, .0), (.050, .016), (.020, .036), (.001, .045)), 36); f.tube('sable_or', A((.862, .12, .002), (.90, .02, .002), (.94, -.12, .001), (.97, -.27, .001)), .004, 6)
    # le devant : portoirs, flacons, fioles, verre de montre
    eprouvettes(f, (-.62, -.16, 0), -14, 7, g=2); eprouvettes(f, (.55, -.20, 0), 12, 5, ('cyan', 'or_', 'rose', 'vert', 'ambre'), 5)
    for i, (x, y, r, h, l, m, b) in enumerate(((-.94, .10, .042, .16, 'violet', 'verre', 'liege'), (-.86, .22, .050, .21, 'vert', 'verre', 'verre'), (-.98, -.10, .034, .11, 'or_', 'verre_ambre', 'liege'), (-.84, -.04, .030, .10, 'bleu', 'verre', 'liege'), (-.44, -.02, .030, .12, 'vert', 'verre', 'liege'), (.28, .26, .046, .19, 'bleu', 'verre_bleu', 'verre'), (.30, -.05, .034, .10, 'rouge', 'verre', 'liege'), (.68, -.02, .036, .15, 'rose', 'verre', 'verre'), (1.03, .18, .050, .22, 'ambre', 'verre_ambre', 'verre'), (1.06, .36, .033, .11, 'cyan', 'verre', 'liege'))): flacon(f, (x, y, 0), r, h, 'liq_' + l, m, b, g.uniform(.35, .68))
    for x, y, r, h, l in ((-.16, -.18, .050, .13, 'vert'), (.20, -.20, .040, .11, 'violet')): q = verrerie(f, (x, y, 0), ERLEN(r, h), .0022, 48); liquide(f, (x, y, 0), q, h * .38, 'liq_' + l, 48)
    q = verrerie(f, (.38, -.33, 0), [(.001, 0), (.040, 0), (.043, .004), (.043, .10), (.049, .106)], .0022, 40); liquide(f, (.38, -.33, 0), q, .052, 'liq_cyan', 40)
    lg = {'liq_' + k: 'lampe' for k in LIQ}; lg['sable_or'] = 'sable'; fini(f, 'verrerie', R, lg); v = Forge(0, 9); volute(v, (c1 + A(.02, 0, .42)), .5, .07, 2); volute(v, (.30, .262, .22), .35, .05, 4); fini(v, 'fumees', R)
    for p, c, e in (((.02, -.02, .26), (.05, .85, .85), 1.1), ((-.56, .10, .28), (.42, .06, 1.), 1.2), ((.44, .14, .20), (1., .42, .06), 1.), ((-.30, .1, .10), (1., .08, .32), .5), ((.80, .08, .36), (1., .55, .12), .8)): lampe(R, p, e, c, 'sable' if c[2] == .12 else 'lampe', .05)
    return R
FAB['givre'] = m_lueur((.55, .90, 1.), .55)
def bocaux(graine=1, L=2.2, rangs=4, h=.34, prof=.24, lum=1., livres=.25):
    """Étagère de verres et de curiosités (contre un mur, face vers -Y) : chaque rang est éclairé par derrière, les couleurs s'allument."""
    f = Forge(0, graine); g = random.Random(graine); R = O._racine('bocaux'); T = Repere(A(0, 0, 0), A(1, 0, 0), A(0, 0, 1), A(0, 1, 0)); H = rangs * h + .08
    f.dalle('bois', T, A((-L / 2, 0), (L / 2, 0), (L / 2, H), (-L / 2, H)), -.015, 0, .004)
    for x in np.linspace(-L / 2, L / 2, max(2, round(L / 1.1) + 1)): f.poutre('bois', A(x, -prof / 2, 0), A(x, -prof / 2, H + .03), .045, prof, (1, 0, 0), .008)
    for k in range(rangs + 1): f.poutre('bois_clair', A(-L / 2, -prof / 2, k * h + .02), A(L / 2, -prof / 2, k * h + .02), prof + .02, .028, ch=.006)
    for k in range(rangs):
        x = -L / 2 + .06; z = k * h + .036; cols = list(LIQ); rg = k * 7 + graine
        while x < L / 2 - .10:
            t = g.random(); y = -prof * .55 + g.uniform(-.03, .03)
            if t < livres: w = g.uniform(.16, .30); xx = x; 
            if t < livres:
                while xx < min(x + w, L / 2 - .08): e = g.uniform(.022, .045); hh = h * g.uniform(.55, .82); f.poutre(g.choice(('cuir', 'pourpre', 'bleu_email', 'vert', 'papier')), A(xx + e / 2, y, z), A(xx + e / 2 + g.uniform(-.004, .004), y, z + hh), e, .15, (1, 0, 0), .004); xx += e + .002
                x = xx + .02; continue
            r = g.uniform(.030, .062); hh = min(h * .88, r * g.uniform(2.2, 4.2)); c = (x + r, y, z); l = 'liq_' + cols[(rg + int(x * 9)) % len(cols)]; fo = g.random()
            f.tourne('verre_fin', c, np.array(resample([(.001, 0), (r * .92, 0), (r, hh * .05), (r, hh * .55), (r * .75, hh * .74), (r * .42, hh * .84), (r * .42, hh * .93), (r * .55, hh)] if fo < .6 else [(.001, 0), (r * .92, 0), (r, hh * .05), (r, hh * .9), (r * 1.05, hh)], 14)), 18)
            if t < .92: q = g.uniform(.3, .62) * hh; f.tourne(l, c, A((.001, .003), (r * .86, .003), (r * .95, hh * .06), (r * .95, q), (.001, q)), 16)
            f.tourne('liege' if fo < .6 else 'laiton_f', A(*c) + A(0, 0, hh * .97), A((.001, 0), (r * (.4 if fo < .6 else 1.05), 0), (r * (.44 if fo < .6 else 1.05), .022), (.001, .024)), 14); x += 2 * r + g.uniform(.006, .045)
    lg = {'liq_' + k: 'lampe' for k in LIQ}; fini(f, 'bocaux-m', R, lg)
    for k in range(rangs):
        for x in np.linspace(-L / 2, L / 2, max(2, round(L / 1.1) + 1))[:-1] + L / max(1, round(L / 1.1)) / 2:
            lz = bpy.data.lights.new('lum_rang', 'AREA'); lz.shape = 'RECTANGLE'; lz.size = .9; lz.size_y = .03; lz.energy = lum * .9; lz.color = (1., .62, .28); o = bpy.data.objects.new('lum_rang', lz); bpy.context.scene.collection.objects.link(o); o.parent = R; o.location = (x, -.05, k * h + h - .005); o.rotation_euler = (math.radians(-28), 0, 0); o.lightgroup = 'bougies'; o.visible_camera = False; o['regle'] = 1
    return R
FAB['verre_fin'] = lambda nom: OM.verre(nom, (.93, .98, .97))

# ==================================================================== les six modules
def corail_de_lois(n=40, pas=36, graine=215, w=13):
    """Un vrai jeu de la vie (règle 3/23) sur un tore, graine symétrique ; chaque génération est posée sur la précédente : le temps monte."""
    r = np.random.default_rng(graine); q = r.random((n // 2, n // 2)) < .0; c = n // 2; G = np.zeros((n, n), bool); s = r.random((w, w)) < .48; s = s | s.T; G[c:c + w, c:c + w] = s; G[c - w:c, c:c + w] = s[::-1]; G[c:c + w, c - w:c] = s[:, ::-1]; G[c - w:c, c - w:c] = s[::-1, ::-1]; L = []
    for t in range(pas): L.append(G.copy()); v = sum(np.roll(np.roll(G, a, 0), b, 1) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b); G = (v == 3) | (G & (v == 2))
    return np.array(L)
def sphere_des_lois(graine=215, r=1.18):
    """L'aquarium des lois minuscules : une sphère de verre et de laiton ; dedans, un corail de lumière dont chaque étage est une génération de plus."""
    R = O._racine('sphere'); f = Forge(0, 4); C = A(0, 0, 1.02 + r); a = corail_de_lois(graine=graine); T, n, _ = a.shape; e = r * 1.62 / T; P = np.argwhere(a); xyz = np.c_[P[:, 1] - n / 2 + .5, P[:, 2] - n / 2 + .5, (P[:, 0] - T / 2) * 1.0] * e; ok = np.linalg.norm(xyz, axis=1) < r * .93; P, xyz = P[ok], xyz[ok]; t = P[:, 0] / T
    ne = np.array([(k[0] == 0) or not a[k[0] - 1, k[1], k[2]] for k in P]); d = e * .36; cu = np.array([(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]) * d; fa = np.array([(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); m = len(P); V = (xyz[:, None] + cu[None]).reshape(-1, 3) + C; Q = (fa[None] + (np.arange(m) * 8)[:, None, None]).reshape(-1, 4); verser(f, 'corail', V, Q, np.repeat(np.c_[t, ne, 0 * t], 8, 0), np.repeat(t, 8))
    print('corail :', m, 'cellules')
    a_ = np.linspace(-PI / 2, PI / 2, 40); f.tourne('verre_sphere', C, np.c_[np.maximum(1e-4, r * np.cos(a_)), r * np.sin(a_)], 96); f.tourne('eau_teinte', C, np.c_[np.maximum(1e-4, r * .97 * np.cos(a_)), r * .97 * np.sin(a_)], 48)
    for i in range(70): g = f.r; p = g.normal(size=3); p = C + p / np.linalg.norm(p) * r * .9 * g.random() ** .4; f.boule('bulle', p, g.uniform(.006, .020), 8)
    ann = lambda ax, rr, l, h: f.balaye('laiton_f', C + np.array([(np.cos(t) * A(1, 0, 0) + np.sin(t) * unit(np.cross(ax, (1, 0, 0)))) * rr for t in np.linspace(0, TAU, 97)[:-1]]), *rect(l, h, .008), haut=ax, ferme=True, ch=0)
    ann(A(0, 0, 1), r + .03, .05, .10); ann(unit(A(0, 1, .28)), r + .05, .04, .07); ann(unit(A(0, .25, 1)), r + .13, .022, .035)
    for s in (-1, 1): f.tourne('laiton_f', C + A(s * (r + .05), 0, 0), A((.001, 0), (.05, .0), (.07, .03), (.05, .07), (.03, .09), (.045, .12), (.001, .16)) * 1.3, 20, A(s, 0, 0))
    f.tourne('laiton_f', C + A(0, 0, r - .02), A((.30, -.02), (.32, .02), (.24, .06), (.20, .12), (.10, .16), (.07, .24), (.11, .30), (.08, .38), (.03, .42), (.05, .48), (.001, .54)), 40); f.tourne('laiton_f', A(0, 0, 0), A((.001, .92), (.34, .94), (.50, 1.04), (.52, 1.10), (.46, 1.12), (.40, 1.02), (.22, .86), (.13, .70), (.11, .52), (.19, .44), (.19, .38), (.13, .32), (.30, .16), (.52, .10), (.54, .02), (.50, 0)), 48)
    for k in range(4): b = k * PI / 2 + PI / 4; x = A(math.cos(b), math.sin(b), 0); f.balaye('laiton_f', courbe([x * .16 + A(0, 0, .40), x * .55 + A(0, 0, .46), x * .86 + A(0, 0, .26), x * .84 + A(0, 0, .06), x * 1.02 + A(0, 0, .02)], 16), *rect(.10, .055, .018), haut=np.cross(x, (0, 0, 1)), ch=0, ech=[1.2] * 6 + [1.] * 6 + [1.3] * 4); f.boule('laiton_f', x * .92 + A(0, 0, .06), .07, 14); f.balaye('laiton_f', courbe([x * .50 + A(0, 0, 1.06), x * (r * .86) + A(0, 0, C[2] - r * .62), x * (r + .07) + A(0, 0, C[2])], 14), *rect(.055, .03, .008), haut=np.cross(x, (0, 0, 1)), ch=0)
    fini(f, 'sphere-m', R, dict(corail='sable', bulle='sable')); lampe(R, tuple(C + A(0, 0, .72)), 46., (.20, .95, .85), 'sable', .22); lampe(R, tuple(C - A(0, 0, .80)), 30., (.08, .35, 1.), 'sable', .4); return R
def _m_corail(nom):
    n = N(nom); L = n.attr('loc', 1); t, ne = n('SeparateXYZ', 0, Vector=L), n('SeparateXYZ', 1, Vector=L); c = n.rampe(t, (0, (.02, .05, .55)), (.35, (.01, .35, .75)), (.7, (.03, .85, .72)), (1, (.75, 1., .80))); c = n.mele(n.math('MULTIPLY', ne, n.rampe(t, (.3, .15), (1, .9))), c, (1., .55, .12)); n.p(Base_Color=c, Roughness=.25, Emission_Color=c, Emission_Strength=n.rampe(t, (0, .22), (.6, .50), (1, 1.5))); return n.m
FAB.update(corail=_m_corail, bulle=m_lueur((.5, .95, 1.), .35), verre_sphere=lambda nom: OM.verre(nom, (.95, .99, .99)))
def onde_de_pendules(n=15, pas=.36, t=.0, instant=7.3, long0=2.05):
    """Quinze pendules de verre à filament. Longueurs réglées pour que le premier batte 20 fois pendant que le quinzième bat 34 fois ; on les voit à l'instant donné : l'onde est exacte. Accrochés en haut (origine au milieu de la traverse), rangés selon X, ils balancent selon Y."""
    R = O._racine('pendules'); f = Forge(0, 6); L = (n + 1) * pas; f.poutre('fer', A(-L / 2, 0, 0), A(L / 2, 0, 0), .10, .14, ch=.02); f.poutre('laiton_f', A(-L / 2, 0, -.085), A(L / 2, 0, -.085), .05, .03, ch=.008)
    for i in range(n):
        N_ = 20 + i; l = long0 * (20 / N_) ** 2; x = (i - (n - 1) / 2) * pas; a = .46 * math.cos(TAU * N_ * instant / 60.); o = A(x, 0, -.10); d = A(0, math.sin(a), -math.cos(a)); p = o + d * l
        for s in (-1, 1): f.tube('laiton_f', np.array([o + A(s * .10, 0, 0), p - d * .11]), .0022, 5)
        f.tourne('laiton_f', p - d * .12, A((.001, 0), (.018, .004), (.026, .024), (.030, .050), (.022, .056)), 16, d); f.tourne('verre_sphere', p - d * .075, np.array(resample([(.026, 0), (.050, .025), (.070, .070), (.062, .115), (.030, .142), (.001, .148)], 20)), 28, d); u = np.linspace(0, 1, 60); z = np.cross(d, (1, 0, 0)); f.tube('filament', p - d * .035 + A(1, 0, 0) * (.020 * np.cos(u * 25))[:, None] + z * (.020 * np.sin(u * 25))[:, None] + d * (u * .060)[:, None], .0032, 5); f.tourne('laiton_f', p + d * .070, A((.012, 0), (.010, .012), (.001, .030)), 12, d)
        lampe(R, tuple(p), 2.6, (1., .56, .20), 'bougies', .045)
    fini(f, 'pendules-m', R, dict(filament='bougies')); return R
def chevalet_d_eau(reve=False):
    """Aquarêve : un chevalet de laiton debout dans le bassin ; la toile est une nappe d'eau peinte, et la peinture coule dans le bassin. Face vers -Y, niveau de l'eau z = 0."""
    R = O._racine('chevalet'); f = Forge(0, 8); W, H, z0 = 2.34, 1.56, .78; p = math.radians(7); X = A(1, 0, 0); Z = A(0, math.sin(p), math.cos(p)); o = A(0, 0, z0); Re = Repere(o, X, Z, np.cross(X, Z) * -1)
    V, F, UV = BO.grille(lambda a, b: Re((a - .5) * W, b * H, .012 * np.sin(a * 9 + b * 5) * (1 - b)), 40, 30); e = BO.uvmaille('toile-eau', V, F, UV, MAT['aquareve'], 'sable', False, R)
    cd = lambda a, b, l, h, m='laiton_f': f.poutre(m, Re(*a), Re(*b), l, h, Re.n, .016, n=3)
    b = .07
    for a, c in (((-W / 2 - b, -b), (W / 2 + b, -b)), ((-W / 2 - b, H + b), (W / 2 + b, H + b)), ((-W / 2 - b, -b), (-W / 2 - b, H + b)), ((W / 2 + b, -b), (W / 2 + b, H + b))): cd(a, c, .15, .09); cd(a, c, .06, .13)
    for sx in (-1, 1):
        for zz in (-b, H + b): q = Re(sx * (W / 2 + b), zz, -.05); f.boule('laiton_f', q, .085, 16); [f.tube('laiton_f', q + (X * (rr * np.cos(t))[:, None] + Z * (rr * np.sin(t))[:, None]), .014, 7) for k in range(3) for t in [np.linspace(0, 4.6, 24) + k * TAU / 3] for rr in [np.linspace(.05, .17, 24)]]
    for sx in (-1, 1): f.balaye('bois_clair', courbe([A(sx * .40, .42, 3.15), A(sx * .74, .36, 1.7), A(sx * 1.20, .20, .1), A(sx * 1.34, .14, -.80)], 20), *rect(.11, .085, .02), haut=(0, 1, 0), ch=0); f.tourne('laiton_f', A(sx * 1.24, .17, -.10), A((.07, 0), (.095, .02), (.095, .10), (.07, .12)), 18)
    f.balaye('bois_clair', courbe([A(0, .45, 3.25), A(0, .95, 1.6), A(0, 1.55, -.80)], 14), *rect(.11, .085, .02), haut=(1, 0, 0), ch=0); f.poutre('bois_clair', A(-.55, .40, 2.92), A(.55, .40, 2.92), .12, .10, ch=.02); f.tourne('laiton_f', A(0, .42, 3.25), A((.001, -.1), (.09, -.08), (.11, 0), (.07, .07), (.03, .11), (.055, .17), (.001, .27)), 24); f.poutre('bois_clair', Re(-W / 2 - .25, -.18, -.06), Re(W / 2 + .25, -.18, -.06), .24, .07, ch=.02)
    # les coulures : chaque filet a la couleur du bas de la toile à cet endroit
    from PIL import Image as PI_; im = np.asarray(PI_.open(image('aquareve.png')).convert('RGB'), float) / 255; h, w = im.shape[:2]; g = np.random.default_rng(3)
    for i in range(30):
        u = (i + .5 + g.uniform(-.3, .3)) / 30; c = im[int(h * .90):, int(u * w * .999) % w].mean(0) ** 2.2; c = np.clip((c - c.min() * .75) / max(c.max() - c.min() * .75, .05), 0, 1); nom = 'filet%02d' % i; FAB[nom] = m_liquide(tuple(c), .30); k = Re((u - .5) * W, -.02, -.02); l = z0 - .02; s = np.linspace(0, 1, 14); ga = g.uniform(.55, 1.3)
        P = np.c_[np.full(14, k[0]) + .008 * np.sin(s * 9 + i), k[1] - .10 * s ** .6 - .03, k[2] - .16 * s - l * s ** 1.6 * .82]; P[-1, 2] = -.01; f.tube(nom, P, .0085 * ga, 8, ech=1. + .5 * np.sin(s * 22 + i) ** 2 * s); f.tourne(nom, A(P[-1, 0], P[-1, 1], -.003), A((.001, .006), (.03 * ga, .004), (.07 * ga, .002), (.11 * ga, -.002)), 20)
    lg = {'filet%02d' % i: 'sable' for i in range(30)}; fini(f, 'chevalet-m', R, lg)
    la = bpy.data.lights.new('lum_toile', 'AREA'); la.shape = 'RECTANGLE'; la.size, la.size_y, la.energy, la.color = W, H, 34., (.80, .88, 1.); o = bpy.data.objects.new('lum_toile', la); bpy.context.scene.collection.objects.link(o); o.parent = R; o.location = tuple(Re(0, H / 2, -.06)); o.rotation_euler = (math.radians(90 - 7), 0, 0); o.lightgroup = 'sable'; o.visible_camera = o.visible_glossy = False; o['regle'] = 1
    return R
def _mou(R, morceaux, mat, pas=.008, lisse=5, nom='mou'):
    """Un corps mou : plusieurs volumes fermés (V, faces) fondus en une seule peau."""
    me = bpy.data.meshes.new(nom); V, F, n = [], [], 0
    for v, q in morceaux: V += [tuple(p) for p in v]; F += [tuple(int(i) + n for i in f) for f in q]; n += len(v)
    me.from_pydata(V, [], F); o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('r', 'REMESH'); d.mode = 'VOXEL'; d.voxel_size = pas; d = o.modifiers.new('l', 'SMOOTH'); d.factor = .6; d.iterations = lisse; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); q = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); bpy.data.objects.remove(o); q.name = nom; q.materials.clear(); q.materials.append(MAT[mat]); q.shade_smooth(); q = bpy.data.objects.new(nom, q); bpy.context.scene.collection.objects.link(q); q.parent = R; return q
def _ferme(P, r, k=18):
    """Tube fermé (P, rayons) : points et faces."""
    f = Forge(0); V, Q, T, _, _ = f._balaye(P, np.c_[np.cos(np.arange(k) * TAU / k), np.sin(np.arange(k) * TAU / k)], np.zeros(k), ch=0, ech=r); return V, [*Q.tolist(), *T.tolist()]
def blob_sous_cloche(reve=False):
    """Le blob : gelée de framboise en forme d'entremets, sous une cloche qu'il soulève ; un bras passe dessous et tâte un biscuit. Plateau de laiton, petite cuillère déjà avalée."""
    R = O._racine('blob'); f = Forge(0, 12); f.tourne('laiton_f', A(0, 0, 0), A((.001, .0), (.33, 0), (.36, .015), (.36, .035), (.34, .05), (.30, .052), (.001, .050)), 64)
    for k in range(5): a = k * TAU / 5; f.boule('laiton_f', A(.31 * math.cos(a), .31 * math.sin(a), -.005), .032, 14)
    t = np.linspace(0, TAU, 73); f.tube('laiton_f', np.c_[.345 * np.cos(t), .345 * np.sin(t), .050 + 0 * t], .010, 8)
    # le corps : un entremets cannelé, un peu affaissé du côté où il s'étire
    u = np.linspace(0, 1, 46); pr = np.array([(a, b) for a, b in resample([(.001, .052), (.16, .052), (.215, .062), (.222, .10), (.196, .17), (.190, .185), (.172, .20), (.150, .28), (.140, .295), (.110, .305), (.085, .335), (.055, .352), (.001, .356)], 46)]); th = np.linspace(0, TAU, 145)[:-1]; can = 1 + .085 * np.cos(th[None] * 12) * np.clip(pr[:, :1] / .2, 0, 1) ** .6; rr = pr[:, :1] * can; X, Y_, Z = rr * np.cos(th), rr * np.sin(th), np.broadcast_to(pr[:, 1:], rr.shape); k = (Z - .05) / .3; X = X - .045 * k ** 1.3 - .05 * np.exp(-((th[None] - 4.0) / .7) ** 2) * (1 - k); Y_ = Y_ - .065 * k ** 1.3 - .05 * np.exp(-((th[None] - 4.0) / .7) ** 2) * (1 - k); m = 144; corps = np.stack([X, Y_, Z], -1).reshape(-1, 3); Q = [(a * m + b, a * m + (b + 1) % m, (a + 1) * m + (b + 1) % m, (a + 1) * m + b) for a in range(45) for b in range(m)]; M_ = [(corps, Q + [tuple(range(m - 1, -1, -1)), tuple(range(45 * m, 46 * m))])]
    bras = courbe([(-.06, -.06, .105), (-.16, -.19, .095), (-.25, -.31, .078), (-.32, -.43, .060), (-.355, -.52, .062), (-.345, -.575, .105), (-.335, -.60, .150)], 40); M_.append(_ferme(bras, np.interp(np.linspace(0, 1, 40), [0, .25, .6, .85, 1], [.085, .060, .040, .032, .020])))
    for a in (-.9, .1, 1.1): M_.append(_ferme(courbe([bras[-4], bras[-1] + A(.022 * math.sin(a), -.006, .010), bras[-1] + A(.040 * math.sin(a), -.014, -.004 + .012 * math.cos(a))], 10), np.linspace(.015, .008, 10), 10))
    if reve:
        for i in range(7): a = i * TAU / 7; M_.append(_ferme(courbe([(.1 * math.cos(a), .1 * math.sin(a), .12), (.28 * math.cos(a), .28 * math.sin(a), .10), (.48 * math.cos(a + .2), .48 * math.sin(a + .2), .05 + .04 * (i % 2)), (.62 * math.cos(a + .3), .62 * math.sin(a + .3), .14 + .12 * (i % 3))], 30), np.linspace(.09, .016, 30)))
    b = _mou(R, M_, 'gelee', .0065, 4, 'blob-corps'); b.lightgroup = 'lampe'
    # avalés : cuillère, dé, bouton, clé
    f.balaye('acier', courbe([(.02, .03, .10), (.05, .06, .22), (.08, .10, .36)], 14), *rect(.014, .005, .002), haut=(1, 0, 0), ch=0, ech=[2.6, 2.9, 2.2, 1.2, .8, .8, .8, .8, .8, .8, .9, 1.1, 1.3, 1.2]); f.poutre('ivoire', A(-.06, -.05, .14), A(-.045, -.035, .165), .030, .030, (0, 1, .3), .005); f.tourne('bleu_email', A(.07, -.07, .20), A((.001, 0), (.022, 0), (.024, .006), (.018, .008), (.001, .005)), 18, A(.3, -1, .3)); f.tourne('laiton_f', A(-.02, -.09, .25), A((.010, 0), (.018, .004), (.010, .008)), 16, A(0, -1, .2))
    if not reve: c = Forge(0, 2); cloche_verre(c, (0, 0, 0), .315, .50); r = fini(c, 'cloche', R); r.location = (.012, .020, .075); r.rotation_euler = (math.radians(-7.5), math.radians(5.5), 0)
    else: c = Forge(0, 2); cloche_verre(c, (0, 0, 0), .315, .50); r = fini(c, 'cloche', R); r.location = (-1.90, -.58, 2.14); r.rotation_euler = (.30, -.24, .4)      # envolée : au-dessus et à gauche de la vue, le bouton en l'air
    f.tourne('porcelaine', A(-.37, -.66, .0), A((.001, .006), (.07, .004), (.12, .018), (.125, .020), (.075, .010), (.001, .012)), 36); pignon(f, 'biscuit', A(-.37, -.665, .022), .060, 22, (.05, 0, 1), .16); [f.boule('cuir', A(-.37 + .03 * math.cos(a), -.665 + .03 * math.sin(a), .030), .007, 8) for a in np.arange(5) * TAU / 5]
    f.boule('biscuit', A(-.24, -.66, .006), .007, 6); f.boule('biscuit', A(-.27, -.72, .005), .005, 6); fini(f, 'plateau', R); lampe(R, (0, 0, .17), 3.2, (1., .10, .30), 'lampe', .07); return R
def ferrofluide(reve=False):
    """Coupe de ferrofluide hérissé sous un aimant en fer à cheval pendu à une petite grue de laiton. Une clé, une cuillère et trois clous, retenus par des ficelles, s'envolent vers l'aimant."""
    R = O._racine('ferrofluide'); f = Forge(0, 13); r = .30; g = np.random.default_rng(5); f.tourne('laiton_f', A(0, 0, 0), A((.001, 0), (.37, 0), (.40, .02), (.39, .05), (.35, .062), (.345, .05), (.001, .045)), 72); verrerie(f, A(0, 0, .045), [(r * 1.06, 0), (r * 1.10, .05), (r * 1.13, .11), (r * 1.16, .118)], .006, 72, ferme_bas=False); f.tourne('verre', A(0, 0, .046), A((.001, 0), (r * 1.05, 0), (r * 1.05, .008), (.001, .008)), 64)
    d = .050; L = [A(i * d + (j % 2) * d / 2, j * d * .866) for i in range(-8, 9) for j in range(-8, 9)]; L = np.array([p for p in L if np.hypot(*p) < r * .86]); k = np.hypot(L[:, 0], L[:, 1]) / r; H = .150 * np.clip(1 - k ** 2 * 1.05, .04, 1) ** 1.1 * g.uniform(.9, 1.08, len(L)); H += .05 * np.exp(-((np.abs(L[:, 0]) - .075) / .04) ** 2 - (L[:, 1] / .05) ** 2)
    nr, nt = 190, 420; rr = np.linspace(.0005, r * 1.035, nr); t = np.linspace(0, TAU, nt + 1); X, Y = rr[:, None] * np.cos(t)[None], rr[:, None] * np.sin(t)[None]; q = np.c_[X.ravel(), Y.ravel()]; Zs = np.zeros(len(q)); D1 = np.full(len(q), 9.); D2 = np.full(len(q), 9.); ih = np.zeros(len(q), int)
    for i, p in enumerate(L): dd = np.hypot(q[:, 0] - p[0], q[:, 1] - p[1]); m = dd < D1; D2 = np.where(m, D1, np.minimum(D2, dd)); ih = np.where(m, i, ih); D1 = np.where(m, dd, D1)
    bo = np.clip((D2 - D1) / (D2 + D1 + 1e-9), 0, 1); Zs = H[ih] * (np.clip(1 - D1 / (d * .60), 0, 1) ** 1.75) * np.clip(bo * 5, 0, 1); pe = np.hypot(q[:, 0], q[:, 1]) / r; Zs = Zs + .035 * (1 - np.clip(pe, 0, 1) ** 4) + .018 * np.exp(-((pe - 1.02) / .02) ** 2); inc = .16 * pe[:, None] * q * np.clip(Zs / .15, 0, 1)[:, None] / np.maximum(pe[:, None], .05); q = q + inc * .55; V = np.c_[q, Zs + .058]; verser(f, 'ferro', V, grille(nr, nt + 1)[:, ::-1], V, .5)
    # la grue
    b = A(.46, .22, 0); f.tourne('laiton_f', b, A((.001, 0), (.11, 0), (.12, .02), (.07, .04), (.035, .07), (.024, .12), (.022, .40), (.035, .42), (.035, .46), (.022, .48), (.020, .78), (.032, .80), (.032, .86), (.018, .88), (.028, .93), (.001, .97)), 32); P = courbe([b + A(0, 0, .83), b + A(-.16, -.08, .92), b + A(-.36, -.17, .93), A(0, 0, .86)], 24); f.tube('laiton_f', P, .014, 10); f.balaye('laiton_f', courbe([b + A(0, 0, .55), b + A(-.12, -.06, .70), b + A(-.20, -.10, .915)], 12), *rect(.022, .012, .003), haut=(0, 0, 1), ch=0); pignon(f, 'laiton_f', b + A(0, -.05, .62), .055, 16, (0, 1, 0), .3); f.tube('laiton_f', b + A((0, -.07, .62), (.0, -.10, .62), (.06, -.10, .66)), .006, 7); f.boule('bois_clair', b + A(.065, -.10, .665), .014, 10)
    for s in range(7): a = np.linspace(0, TAU, 17)[:-1]; z = .855 - s * .026; f.tube('laiton_f', np.c_[(.011 * np.cos(a)) * (s % 2), .011 * np.cos(a) * (1 - s % 2), z + .017 * np.sin(a)], .0030, 5, ferme=True, haut=(0, 1, 0) if s % 2 else (1, 0, 0))
    M_ = A(0, 0, .50); a = np.linspace(0, PI, 30); U = np.vstack([A((-.105, 0, -.13), (-.105, 0, -.06)), np.c_[-.105 * np.cos(a), 0 * a, .105 * np.sin(a)], A((.105, 0, -.06), (.105, 0, -.13))]) + M_; f.balaye('aimant', U, *rect(.085, .072, .014), haut=(0, 1, 0), ch=.006)
    for s in (-1, 1): f.poutre('acier', M_ + A(s * .105, 0, -.13), M_ + A(s * .105, 0, -.195), .074, .087, (0, 1, 0), .010)
    f.tourne('laiton_f', M_ + A(0, 0, .14), A((.001, 0), (.026, .0), (.026, .05), (.012, .06), (.001, .061)), 16)
    # en laisse
    def laisse(p0, p1, objet): u = np.linspace(0, 1, 20)[:, None]; f.tube('corde', p0 + (p1 - p0) * u + A(0, 0, 1) * (-.03 * np.sin(PI * u)), .0022, 5); return p1, unit(p1 - p0)
    p, d_ = laisse(A(-.44, -.16, .02), A(-.26, -.07, .285), 'cle'); f.tube('laiton_f', np.array([p, p + d_ * .075]), .005, 8); t = np.linspace(0, TAU, 19)[:-1]; x = unit(np.cross(d_, (0, 1, 0))); f.tube('laiton_f', p - d_ * .004 + d_ * (.020 * np.cos(t))[:, None] * -1 + x * (.020 * np.sin(t))[:, None], .0045, 7, ferme=True); [f.poutre('laiton_f', p + d_ * e, p + d_ * e + x * .020, .006, .008, ch=.001) for e in (.055, .070)]; f.boule('fonte', A(-.44, -.16, .02), .022, 12, .8)
    p, d_ = laisse(A(-.40, .22, .02), A(-.235, .07, .33), 'cuillere'); f.balaye('acier', p + d_ * (np.linspace(0, 1, 12) * .13)[:, None], *rect(.011, .004, .0015), haut=(0, 1, 0), ch=0, ech=[1.1, 1., .8, .7, .7, .8, 1.2, 2.1, 2.7, 2.6, 1.8, .7]); f.boule('fonte', A(-.40, .22, .02), .022, 12, .8)
    for i, (x, y) in enumerate(((.42, -.20), (.47, -.13), (.38, -.27))): p, d_ = laisse(A(x, y, .01), A(x * .62, y * .55, .27 + .03 * i), 'clou'); f.tube('acier', np.array([p, p + d_ * .045, p + d_ * .055]), .0032, 7, ech=[1., 1., .1]); f.tourne('acier', p, A((.001, 0), (.008, 0), (.008, .002), (.001, .002)), 10, d_); f.boule('fonte', A(x, y, .008), .012, 8, .8)
    fini(f, 'ferrofluide-m', R); return R
def _oeil(f, p, n, r, regard=(0, 0)):
    """Œil autocollant : disque blanc, pupille libre, dôme."""
    n = unit(n); p = np.asarray(p, float); x = unit(np.cross((0, 0, 1), n)); y = np.cross(n, x); f.tourne('oeil', p, A((.001, .10), (.85, .08), (1., .0), (1., -.06)) * r, 22, n); f.tourne('pupille', p + n * r * .11 + x * regard[0] * r * .42 + y * regard[1] * r * .42, A((.001, .05), (.48, .03), (.50, 0)) * r, 18, n); f.tourne('dome_oeil', p, np.c_[r * np.cos(np.linspace(0, PI / 2 - .02, 8)), r * .55 * np.sin(np.linspace(0, PI / 2 - .02, 8))], 22, n)
def _ressort(f, a, b, r=.008, tours=8, ep=.0018):
    a, b = np.asarray(a, float), np.asarray(b, float); d = unit(b - a); x = unit(np.cross(d, (.3, .9, .2))); y = np.cross(d, x); t = np.linspace(0, 1, tours * 14); f.tube('ressort', a + (b - a) * t[:, None] + x * (r * np.cos(t * tours * TAU))[:, None] + y * (r * np.sin(t * tours * TAU))[:, None], ep, 6)
def _gomme(f, p, az=0., c='caoutchouc'): a = math.radians(az); x, y = A(math.cos(a), math.sin(a), 0), A(-math.sin(a), math.cos(a), 0); f.poutre(c, np.asarray(p, float) - x * .018 + A(0, 0, .006), np.asarray(p, float) + x * .018 + A(0, 0, .006), .018, .012, ch=.003)
def maladroit(genre='galet', pose='debout', g=1):
    """Une créature faite d'objets (10 cm environ), tournée vers +X. Poses : debout, pas, dos (les quatre fers en l'air), dort, saut."""
    R = O._racine('maladroit-' + genre); f = Forge(0, g); r = random.Random(g); h = dict(debout=.062, pas=.060, saut=.085, dos=.030, dort=.024)[pose]; y_ = (-.022, .022); yeux = []
    if genre == 'galet':
        t, p = np.meshgrid(np.linspace(0, TAU, 33), np.linspace(.001, PI - .001, 20), indexing='ij'); X = np.stack([.052 * np.cos(p), .034 * np.sin(p) * np.cos(t) * (1 + .1 * np.cos(p)), h + .031 * np.sin(p) * np.sin(t)], -1); verser(f, 'galet', X.reshape(-1, 3), grille(33, 20), X.reshape(-1, 3), .5); yeux = [(A(.040, -.013, h + .019), (.8, -.3, .75), .0125), (A(.040, .013, h + .021), (.8, .3, .75), .0145)]; att = [(-.030, .018), (.026, .018)]
    elif genre == 'theiere': theiere(f, (0, 0, h - .018), .032, .0, 'bleu_email'); yeux = [(A(.021, -.024, h + .014), (.62, -.8, .25), .0100), (A(.027, .020, h + .016), (.8, .62, .25), .0115)]; att = [(-.018, .016), (.016, .016)]
    elif genre == 'cadenas': f.poutre('laiton_f', A(0, 0, h - .024), A(0, 0, h + .024), .050, .024, (1, 0, 0), .006); a = np.linspace(0, PI, 16); f.tube('acier', np.vstack([[(-.017, 0, h + .024)], np.c_[-.017 * np.cos(a), 0 * a, h + .040 + .017 * np.sin(a)], [(.017, 0, h + .024)]]), .0045, 8); yeux = [(A(.014, -.0125, h + .008), (.1, -1, .1), .0105), (A(-.010, -.0125, h + .010), (-.1, -1, .1), .0090), (A(.0265, .0, h + .008), (1, 0, .1), .0095)]; att = [(-.016, .008), (.016, .008)]
    elif genre == 'bobine': f.tourne('bois_clair', A(-.030, 0, h), A((.005, 0), (.027, 0), (.029, .006), (.027, .010), (.014, .012), (.014, .048), (.027, .050), (.029, .054), (.027, .060), (.005, .060)), 26, (1, 0, 0)); u = np.linspace(0, 1, 560); f.tube('laine', np.c_[-.017 + .034 * u, .0195 * np.cos(u * 17 * TAU), h + .0195 * np.sin(u * 17 * TAU)], .0018, 5); yeux = [(A(.031, -.012, h + .008), (1, -.2, .1), .0110), (A(.031, .012, h + .010), (1, .2, .1), .0095)]; att = [(-.022, .014), (.020, .014)]
    elif genre == 'bouchon': f.tourne('liege', A(0, 0, h - .026), A((.001, 0), (.018, 0), (.020, .004), (.024, .046), (.023, .052), (.001, .053)), 22); yeux = [(A(.019, -.010, h + .010), (.9, -.45, .15), .0125), (A(.019, .010, h + .010), (.9, .45, .15), .0090)]; att = [(-.008, .010), (.010, .010)]
    elif genre == 'de': f.poutre('ivoire', A(0, 0, h - .020), A(0, 0, h + .020), .040, .040, (1, 0, 0), .007); [f.boule('noir', A(x, -.0200, h + z), .0042, 8, .9) for x, z in ((-.011, -.011), (.011, .011), (0, 0))]; yeux = [(A(.0205, -.009, h + .006), (1, 0, .1), .0100), (A(.0205, .010, h + .008), (1, 0, .1), .0120)]; att = [(-.012, .012), (.012, .012)]
    else: f.boule('laiton_f', A(0, 0, h), .030, 20); f.tourne('laiton_f', A(0, 0, h + .028), A((.008, 0), (.009, .004), (.004, .008), (.006, .014), (.001, .018)), 14); yeux = [(A(.025, -.011, h + .009), (.85, -.4, .3), .0105), (A(.025, .011, h + .009), (.85, .4, .3), .0105)]; att = [(-.014, .014), (.014, .014)]      # grelot
    for p, n, q in yeux: _oeil(f, p, n, q, (r.uniform(-.5, .9), -.9 if pose == 'dort' else r.uniform(-.6, .4)))
    for i, (x, y) in enumerate(att):
        for s in (-1, 1):
            a = A(x, s * y, h - .016); d = (i * 2 - 1) * s * (.030 if pose in ('pas', 'saut') else .008)
            if pose == 'dos': b = a + A(r.uniform(-.02, .02), r.uniform(-.01, .01), -.052)
            elif pose == 'dort': b = A(x * 1.3 + r.uniform(-.01, .02), s * (y + .038), .002)
            elif pose == 'saut': b = A(x + d, s * (y + .006), .030)
            else: b = A(x + d, s * (y + .007), .0)
            (_ressort(f, a, b + A(0, 0, .010), .0062, 7, .0015) if genre not in ('theiere', 'bouchon') else f.tube('acier' if genre == 'theiere' else 'bois_clair', courbe([a, (a + b) / 2 + A(.006, s * .006, 0), b + A(0, 0, .010)], 8), .0026, 7)); _gomme(f, b, r.uniform(-14, 14))
    q = fini(f, 'm-' + genre, R)
    if pose == 'dos': q.rotation_euler = (PI, 0, 0); q.location = (0, 0, .062)
    return R
def piste_des_maladroits(reve=False, L=4.4, W=1.42):
    """La grande table d'essai (plateau à z = 0,86) : huit couloirs, haies d'allumettes, rampe, bascule, tunnel de boîte à thé, gradins de bobines, ruban d'arrivée, podium de boutons. Une créature dort passé la ligne. Départ à -X."""
    R = O._racine('maladroits'); f = Forge(0, 21); H = .86; Z = A(0, 0, 1); g = random.Random(4); T = Repere(A(0, 0, H), A(1, 0, 0), A(0, 1, 0), Z)
    for i in range(6): y = -W / 2 + W * i / 6; f.dalle('bois', T, A((-L / 2, y + .003), (L / 2, y + .003), (L / 2, y + W / 6 - .003), (-L / 2, y + W / 6 - .003)), 0, -.055, .006)
    for s in (-1, 1): f.poutre('bois_clair', A(-L / 2, s * W / 2, H - .075), A(L / 2, s * W / 2, H - .075), .05, .13, ch=.01)
    for x in (-L / 2 + .2, 0, L / 2 - .2):
        for s in (-1, 1): f.tourne('bois_clair', A(x, s * (W / 2 - .14), 0), A((.055, 0), (.065, .05), (.045, .10), (.075, .22), (.045, .36), (.04, .50), (.07, .60), (.05, .66), (.075, .70), (.075, .79)), 20)
        f.poutre('bois', A(x, -W / 2 + .14, .16), A(x, W / 2 - .14, .16), .05, .07, ch=.01)
    f.poutre('bois', A(-L / 2 + .2, 0, .17), A(L / 2 - .2, 0, .17), .07, .05, ch=.01)
    la = W * .80 / 8; y0 = -W * .40; co = ('rouge_l', 'bleu_l', 'ocre', 'vert_l'); X0, X1 = -L / 2 + .42, L / 2 - .78
    for k in range(9): y = y0 + k * la; f.poutre('laiton_f', A(X0 - .18, y, H + .004), A(X1 + .30, y, H + .004), .006, .008, ch=.001)
    for k in range(8): f.dalle(co[k % 4], T, A((X0 - .18, y0 + k * la + .006), (X0, y0 + k * la + .006), (X0, y0 + (k + 1) * la - .006), (X0 - .18, y0 + (k + 1) * la - .006)), .0035, 0, .001)
    for i in range(2):
        for k in range(16): f.dalle('ivoire' if (i + k) % 2 else 'noir', T, A((X1 + i * la / 2, y0 + k * la / 2), (X1 + (i + 1) * la / 2, y0 + k * la / 2), (X1 + (i + 1) * la / 2, y0 + (k + 1) * la / 2), (X1 + i * la / 2, y0 + (k + 1) * la / 2)), .0035, 0, .0005)
    f.poutre('ruban_jaune', A(X0 - .2, y0 - .055, H + .002), A(X1 + .6, y0 - .055, H + .002), .030, .002, ch=0)
    for i in range(int((X1 - X0 + .7) / .02)): x = X0 - .18 + i * .02; f.poutre('noir', A(x, y0 - .070, H + .0035), A(x, y0 - .070 + (.022 if i % 5 == 0 else .012), H + .0035), .0016, .001, ch=0)
    yc = lambda k: y0 + (k + .5) * la
    def haie(x, k, h=.034): [f.tube('bois_clair', A((x, yc(k) + s * la * .34, H), (x, yc(k) + s * la * .34, H + h)), .0028, 6) for s in (-1, 1)]; f.tube('bois_clair', A((x, yc(k) - la * .44, H + h), (x, yc(k) + la * .44, H + h)), .0028, 6); f.boule('rouge_l', A(x, yc(k) + la * .44, H + h), .0055, 8)
    for k, xs in ((0, (-.9, -.45, 0., .45)), (3, (-.7, .1, .7)), (6, (-1., -.2, .6))): [haie(X0 + 1.5 + x, k) for x in xs]
    x = X0 + .95; f.dalle('bois_clair', Repere(A(x, yc(1), H), A(0, 1, 0), unit(A(.30, 0, .10)), unit(A(-.10, 0, .30))), A((-la * .42, 0), (la * .42, 0), (la * .42, .32), (-la * .42, .32)), .006, 0, .002); f.poutre('cuir', A(x + .36, yc(1) - .05, H + .05), A(x + .36, yc(1) + .05, H + .05), .13, .10, ch=.006)      # la rampe et son livre
    f.dalle('bois_clair', Repere(A(X0 + 1.55, yc(4), H + .035), A(0, 1, 0), unit(A(1, 0, .13)), unit(A(-.13, 0, 1))), A((-la * .42, -.24), (la * .42, -.24), (la * .42, .24), (-la * .42, .24)), .005, 0, .002); f.tourne('laiton_f', A(X0 + 1.55, yc(4) - la * .4, H + .018), A((.001, 0), (.018, 0), (.018, la * .8), (.001, la * .8)), 18, (0, 1, 0))      # la bascule
    f.tourne('bleu_email', A(X0 + 1.9, yc(2), H + .046), A((.046, -.13), (.048, -.13), (.048, .13), (.046, .13), (.045, .12), (.045, -.12), (.046, -.13)), 32, (1, 0, 0)); [f.tourne('laiton_f', A(X0 + 1.9 + s * .125, yc(2), H + .046), A((.048, -.006), (.051, 0), (.048, .006)), 32, (1, 0, 0)) for s in (-1, 1)]      # le tunnel
    for i in range(7): f.poutre('ivoire', A(X0 + 2.15 + i * .045, yc(7), H), A(X0 + 2.15 + i * .045 + (.02 if i < 2 else 0), yc(7), H + .052 - (.008 if i < 2 else 0)), .026, .009, (0, 1, 0), .002)      # dominos
    f.tourne('sable_or', A(X0 + 2.3, yc(5), H - .002), A((.001, .010), (.05, .012), (.085, .004), (.10, 0)), 30)
    # arrivée : deux poteaux-crayons, banderole, fanions
    for s in (-1, 1): f.poutre('ocre' if s > 0 else 'rouge_l', A(X1 + .05, s * (W * .40 + .05), H), A(X1 + .05, s * (W * .40 + .05), H + .30), .016, .016, (1, 0, 0), .004); f.tourne('bois_clair', A(X1 + .05, s * (W * .40 + .05), H + .30), A((.009, 0), (.002, .028), (.001, .030)), 8); f.tourne('noir', A(X1 + .05, s * (W * .40 + .05), H + .322), A((.003, 0), (.001, .010)), 8)
    c = np.c_[np.full(20, X1 + .05), np.linspace(-1, 1, 20) * (W * .40 + .05), H + .27 - .045 * (1 - np.linspace(-1, 1, 20) ** 2)]; f.tube('corde', c, .002, 5)
    for i in range(1, 19): p = c[i]; f.ajoute(('rouge_l', 'ocre', 'bleu_l', 'vert_l')[i % 4], np.array([p + A(0, -.026, 0), p + A(0, .026, 0), p + A(.006 * (-1) ** i, 0, -.055)]), None, [(0, 1, 2)])
    for i, (h, m) in enumerate(((.040, 'bleu_l'), (.062, 'ocre'), (.026, 'rouge_l'))): f.poutre('bois_clair', A(X1 + .46, .26 + i * .12, H), A(X1 + .46, .26 + i * .12, H + h), .11, .11, (1, 0, 0), .006); f.tourne(m, A(X1 + .46, .26 + i * .12, H + h), A((.001, 0), (.030, 0), (.033, .004), (.030, .008), (.022, .006), (.001, .006)), 24)
    # gradins : bobines et boutons
    for i in range(3): f.poutre('bois_clair', A(-.9, W * .44 + .0 + i * .0, H + .015 + i * .03), A(.9, W * .44, H + .015 + i * .03), .10 - i * .032, .03, ch=.004)
    for i in range(22):
        x = -.84 + i * .08; z = H + .03 + .03 * (i % 3); y = W * .44 - .035 + .016 * (i % 3); m = ('rouge_l', 'bleu_l', 'ocre', 'vert_l', 'laine')[i % 5]; k = i % 4
        if k == 0: f.tourne('bois_clair', A(x, y, z), A((.001, 0), (.015, 0), (.015, .004), (.008, .007), (.008, .028), (.015, .031), (.015, .035), (.001, .035)), 16); f.tourne(m, A(x, y, z + .006), A((.0085, 0), (.013, .004), (.013, .019), (.0085, .023)), 16)
        elif k == 1: f.tourne(m, A(x, y, z + .017), A((.001, -.003), (.016, -.003), (.018, .0), (.016, .003), (.001, .002)), 18, (0, -1, .25))
        elif k == 2: f.tourne('laiton_f', A(x, y, z), A((.012, 0), (.013, .002), (.010, .020), (.004, .025), (.001, .026)), 16)
        else: f.boule(m, A(x, y, z + .014), .014, 12)
        if k != 1: _oeil(f, A(x - .004, y - .012, z + .024), (-.1, -1, .2), .0042, (g.uniform(-1, 1), 0)); _oeil(f, A(x + .005, y - .012, z + .024), (.1, -1, .2), .0048, (g.uniform(-1, 1), 0))
    fini(f, 'piste', R, dict(sable_or='sable'))
    Q = [('galet', 'pas', 2.62, 0, 8), ('theiere', 'saut', 2.20, 3, -6), ('cadenas', 'dos', 2.72, 6, 40), ('bobine', 'pas', 1.28, 1, 4), ('bouchon', 'debout', 1.62, 4, 12), ('de', 'pas', 2.95, 4, -165), ('grelot', 'pas', .05, 2, 0), ('galet', 'dort', 3.33, 2, 25), ('bouchon', 'dort', 2.32, 5, 80), ('cadenas', 'pas', 1.15, 0, -4), ('theiere', 'pas', .62, 5, 10), ('bouchon', 'pas', 1.85, 7, 0), ('de', 'debout', 2.45, 7, -35), ('bobine', 'pas', 2.60, 2, 190)]
    for i, (k, p, x, l, a) in enumerate(Q):
        m = maladroit(k, p, 3 + i); m.parent = R; z = H + 1.34 * (0 if k == 'x' else 1) * (.060 if (k, l, p) == ('bouchon', 4, 'debout') else .125 if (k, l) == ('bobine', 1) else .034 if p == 'saut' else .006 if l == 5 and p == 'dort' else 0); m.location = (X0 + x, yc(l), z); m.rotation_euler = (0, -.12 if p == 'saut' else 0, math.radians(a)); m.scale = (1.5,) * 3
        if reve: m.location = (X0 + x, yc(l), 3.4 + .2 * math.sin(i * 2)); m.rotation_euler = (PI, 0, math.radians(a))
    m = maladroit('grelot', 'debout', 30); m.parent = R; m.location = (L / 2 - .05, -W / 2 + .06, H); m.rotation_euler = (0, .10, math.radians(-35)); m.scale = (1.1,) * 3      # au bord du vide, il regarde en bas
    return R
FAB.update(rouge_l=m_simple((.42, .030, .024), .35, Coat_Weight=.3), bleu_l=m_simple((.030, .110, .260), .35, Coat_Weight=.3), vert_l=m_simple((.030, .150, .070), .35, Coat_Weight=.3), ruban_jaune=m_simple((.72, .48, .09), .5))

# ==================================================================== la serre : horloge de Flore, réverbères, périscope…
FLEURS = [(('hibiscus', 'tigre'), 1.), (('blanc',), .9), (('lilas', 'blanc'), .85), (('tigre',), .7), (('rose', 'lotus'), .55), (('turquoise',), .4), (('blanc', 'rose'), .28), (('lotus',), .18), (('tigre', 'hibiscus'), .12), (('lilas',), .08), (('turquoise', 'blanc'), .05), (('rose',), .02)]
def horloge_de_flore(reve=False, r=1.55):
    """Douze fleurs, chacune s'ouvre à son heure ; les aiguilles sont deux crosses de fougère de laiton ; l'escargot fait le tour du cadran. Sur un mur, face vers -Y, centre à l'origine."""
    R = O._racine('horloge'); f = Forge(0, 31); T = Repere(A(0, 0, 0), A(1, 0, 0), A(0, 0, 1), A(0, 1, 0)); t = np.linspace(0, TAU, 73)[:-1]; f.dalle('mousse', T, np.c_[r * .97 * np.cos(t[::3]), r * .97 * np.sin(t[::3])], -.05, .10, .02); k = 9.2 / 12
    for rr, e, v in ((r, .060, -.06), (r * 1.09, .034, -.03), (r * .58, .020, -.06), (r * .16, .030, -.06)): f.tube('laiton_f', T(rr * np.cos(t), rr * np.sin(t), v), e, 10, T.n, ferme=True)
    for i in range(12):
        a = PI / 2 - i * TAU / 12; c = T(r * .80 * math.cos(a), r * .80 * math.sin(a), -.08); d = (i - 9) % 12; mats, ou = FLEURS[d]; q = r * .205; n = A(0, -1, 0)
        f.tube('laiton_f', c + np.c_[q * .92 * np.cos(t), 0 * t, q * .92 * np.sin(t)], .012, 8, n, ferme=True)
        for s in range(5): b = a + (s - 2) * .5 + PI; lame(f, 'sangle', courbe([c + A(0, .0, 0), c + A(.10 * math.cos(b * 2 + s), -.05, .10 * math.sin(b * 2 + s)), c + A(.24 * math.cos(b * 2 + s), -.02, .24 * math.sin(b * 2 + s))], 8), .075, (0, -1, 0), te=f.al())
        e = (1 - ou) * 72; ech = 1.9 if reve else 1.; fleur(f, c + n * .03, 0, [(7, 1., .58, 12 + e, -8 + e * 1.1, 0), (6, .74, .50, 38 + e * .6, 30 + e * .7, .5)], q * (.95 - .25 * (1 - ou)) * ech, mats, n); f.boule('lampion' if ou > .8 else 'laiton_f', c + n * (.05 + .10 * (1 - ou) * q), q * .16, 12)
        for j in range(5): b = a + (j - 2) * .05; f.boule('laiton_f', T(r * 1.0 * math.cos(b), r * 1.0 * math.sin(b), -.13), .012, 8) if j != 2 else f.boule('ivoire', T(r * math.cos(a), r * math.sin(a), -.14), .026, 10)
    f.tourne('bleu_email', A(0, -.05, 0), A((.001, .075), (r * .10, .06), (r * .155, 0)), 40, (0, -1, 0)); f.tourne('laiton_f', A(0, -.10, 0), A((.05, 0), (.06, .03), (.03, .07), (.001, .08)), 20, (0, -1, 0))
    for a, l, e in ((PI / 2 - 9.2 * TAU / 12, r * .52, 1.3), (PI / 2 - .2 * TAU, r * .84, 1.)):
        d = A(math.cos(a), 0, math.sin(a)); s = A(-math.sin(a), 0, math.cos(a)); f.tube('laiton_f', A(0, -.17, 0) + d * np.linspace(-.12, l * .78, 14)[:, None] + s * (.02 * np.sin(np.linspace(0, 6, 14)))[:, None], .022 * e, 8); w = np.linspace(0, 2.3 * TAU, 70); rr = l * .13 * (1 - w / w[-1] * .86); f.tube('laiton_f', A(0, -.17, 0) + d * (l * .78) + s * (l * .13) + s * (-rr * np.cos(w))[:, None] + d * (rr * np.sin(w))[:, None], .017 * e, 8, (0, 1, 0), ech=np.linspace(1.2, .5, 70))
        for i in range(5): p = A(0, -.17, 0) + d * l * (.2 + .12 * i); [coeur(f, 'laiton_f', p, d * .7 + s * z, (0, -1, 0), .10 * e) for z in (-1, 1)]
    # l'escargot, trotteuse
    a = PI / 2 - .62 * TAU; d = A(-math.sin(a), 0, math.cos(a)) * -1; u = A(math.cos(a), 0, math.sin(a)); c = u * r * 1.0 + A(0, -.16, 0); f.tube('ivoire', courbe([c - d * .16, c - d * .03 + A(0, -.02, 0), c + d * .12 + A(0, -.01, 0), c + d * .17 + u * .07], 14), .034, 10, ech=[.3, .7, .9, 1., 1.05, 1.1, 1.1, 1.1, 1., 1., .95, .9, .85, .6]); w = np.linspace(0, 2.6 * TAU, 80); rr = .095 * (1 - w / w[-1] * .9); f.tube('cuivre', c + u * .085 + A(0, -.01, 0) + d * (-rr * np.cos(w))[:, None] + u * (rr * np.sin(w))[:, None] + np.outer(w / w[-1], (0, -.05, 0)), .038, 10, (0, 1, 0), ech=np.linspace(1.25, .35, 80))
    for s in (-1, 1): f.tube('ivoire', courbe([c + d * .17 + u * .08, c + d * (.20 + s * .012) + u * .13 + A(0, s * .02, 0), c + d * (.22 + s * .02) + u * .17 + A(0, s * .03, 0)], 6), .006, 6); f.boule('noir', c + d * (.22 + s * .02) + u * .17 + A(0, s * .03, 0), .010, 8)
    fini(f, 'horloge-m', R, dict(lampion='bougies')); return R
def reverbere(h=3.3, bras=1, graine=1):
    """Lampadaire de serre : fût de fonte à feuilles, lanterne à six pans, flamme."""
    R = O._racine('reverbere'); f = Forge(0, graine)
    if h > .5: f.tourne('fer', A(0, 0, 0), A((.001, .0), (.20, 0), (.21, .04), (.15, .08), (.13, .30), (.16, .34), (.10, .42), (.060, .60), (.050, h * .5), (.065, h * .52), (.065, h * .54), (.045, h * .56), (.040, h - .55), (.075, h - .52), (.075, h - .47), (.03, h - .42)), 20); [f.balaye('laiton_f', courbe([A(.11 * math.cos(a), .11 * math.sin(a), .40), A(.11 * math.cos(a), .11 * math.sin(a), .62), A(.17 * math.cos(a), .17 * math.sin(a), .80)], 8), *rect(.07, .012, .004), haut=(-math.sin(a), math.cos(a), 0), ch=0, ech=[.6, 1., 1.1, 1., .8, .6, .4, .15]) for a in np.arange(6) * TAU / 6]
    z = h - .42; r0, r1, H = .10, .165, .36
    for k in range(6): a, b = k * TAU / 6, (k + 1) * TAU / 6; p = [A(rr * math.cos(x), rr * math.sin(x), z + zz) for x, rr, zz in ((a, r0, 0), (b, r0, 0), (b, r1, H), (a, r1, H))]; f.ajoute('verre_fin', np.array(p), [(0, 1, 2, 3)]); f.tube('fer', np.array([p[0], p[3]]), .010, 6); f.tube('fer', np.array([p[0], p[1]]), .010, 6); f.tube('fer', np.array([p[3], p[2]]), .012, 6)
    f.tourne('fer', A(0, 0, z + H), A((.19, 0), (.20, .02), (.15, .07), (.10, .10), (.10, .13), (.13, .15), (.05, .22), (.02, .26), (.035, .30), (.001, .36)), 12); f.tourne('fer', A(0, 0, z - .03), A((.03, 0), (.11, .02), (.11, .035), (.001, .035)), 12); f.tourne('laiton_f', A(0, 0, z), A((.03, 0), (.025, .04), (.012, .08), (.015, .10), (.001, .10)), 14); fini(f, 'reverbere-m', R); O._vide(R, 'flamme', (0, 0, z + .10), .11, 'bougies'); O._lampe_point(R, (0, 0, z + .19), 1., (1., .50, .15), 'bougies', .05); return R
def suspension(chaine=1.2, r=.24, graine=1, mat='cuivre'):
    """Abat-jour de cuivre pendu à sa chaîne (origine au crochet) ; l'ampoule ne se voit que par-dessous."""
    R = O._racine('suspension'); f = Forge(0, graine); z = -chaine
    for i in range(int(chaine / .05)): a = np.linspace(0, TAU, 9)[:-1]; f.tube('laiton_f', np.c_[.011 * np.cos(a) * (i % 2), .011 * np.cos(a) * (1 - i % 2), -i * .05 - .025 + .030 * np.sin(a)], .0038, 4, ferme=True, haut=(0, 1, 0) if i % 2 else (1, 0, 0))
    f.tourne(mat, A(0, 0, z), np.array([(.10, 0), (.13, -.02), (.16, -.20), (.24, -.30), (.55, -.48), (.88, -.72), (1., -.92), (1.02, -.96), (.99, -.96), (.86, -.75), (.52, -.52), (.20, -.35), (.10, -.25)]) * r, 48); f.boule('ampoule', A(0, 0, z - r * .58), r * .21, 16, 1.1); fini(f, 'suspension-m', R, dict(ampoule='bougies')); o = O._lampe_point(R, (0, 0, z - r * .85), 1., (1., .58, .22), 'bougies', .05); o['pendue'] = 1; return R
def periscope(h=.55):
    """Un périscope de laiton dépasse du bassin et vous regarde."""
    R = O._racine('periscope'); f = Forge(0, 3); f.tourne('laiton_f', A(0, 0, -.5), A((.045, 0), (.045, .5 + h * .2), (.052, .5 + h * .22), (.045, .5 + h * .25), (.045, .5 + h * .8)), 24); f.balaye('laiton_f', courbe([A(0, 0, h * .78), A(0, 0, h * .92), A(0, -.03, h), A(0, -.13, h)], 14), *(lambda a: (np.c_[.047 * np.cos(a), .047 * np.sin(a)], np.zeros(20)))(np.linspace(0, TAU, 21)[:-1]), haut=(1, 0, 0), ch=0); f.tourne('laiton_f', A(0, -.13, h), A((.047, 0), (.060, .01), (.062, .035), (.052, .045), (.050, .030)), 28, (0, -1, 0)); f.tourne('verre', A(0, -.155, h), A((.050, 0), (.030, .012), (.001, .016)), 24, (0, -1, 0)); f.tourne('pupille', A(0, -.14, h), A((.001, .002), (.049, .002)), 20, (0, -1, 0)); fini(f, 'periscope-m', R); return R
def hamac(a, b, creux=.75, larg=1.05):
    """Hamac de toile entre deux points, un livre ouvert resté dedans, un pan de couverture qui pend."""
    a, b = np.asarray(a, float), np.asarray(b, float); R = O._racine('hamac'); f = Forge(0, 7); d = b - a; L = np.linalg.norm(d); h = unit(d * (1, 1, 0)); s = A(-h[1], h[0], 0); u = np.linspace(.16, .84, 46); v = np.linspace(-1, 1, 19); cz = lambda q: -4 * creux * q * (1 - q); W = larg / 2 * (np.sin(PI * (u - .16) / .68) ** .45 * .85 + .15); X = a + d * u[:, None, None] + A(0, 0, 1) * (cz(u)[:, None, None] + (.26 * (v ** 2)[None, :, None] * W[:, None, None] * 2)) + s * (v[None] * W[:, None])[..., None]; f2 = np.stack([np.broadcast_to(u[:, None] * L, (46, 19)), np.broadcast_to(v[None] * larg / 2, (46, 19)), np.zeros((46, 19))], -1); verser(f, 'rayures', X.reshape(-1, 3), grille(46, 19), f2.reshape(-1, 3), .5)
    for e, i in ((a, 0), (b, -1)): [f.tube('corde', np.array([e, (e + X[i, j]) / 2 - A(0, 0, .03), X[i, j]]), .006, 5) for j in range(0, 19, 2)]; f.tube('corde', np.array([e + A(.0, 0, .0) + t_ for t_ in (A(0, 0, .05), A(0, 0, -.05))]), .03, 8)
    c = a + d * .46 + A(0, 0, cz(.46) + .05); 
    for k in (-1, 1): P = courbe([c, c + s * k * .09 + A(0, 0, .03), c + s * k * .17 + A(0, 0, .012)], 7); lame(f, 'papier', P, .23, S=h, forme=lambda x: 1 + 0 * x, pli=0.)
    fini(f, 'hamac-m', R); return R
def _rayures(nom):
    n = N(nom); L = n.attr('loc', 1); y = n('SeparateXYZ', 1, Vector=L); q = n.math('FRACT', n.math('MULTIPLY', y, 5.)); c = n.rampe(q, (0, (.42, .33, .20)), (.34, (.10, .020, .018)), (.50, (.42, .33, .20)), (.62, (.018, .075, .080)), (.74, (.42, .33, .20))); c.node.color_ramp.interpolation = 'CONSTANT'; n.p(Base_Color=c, Roughness=.95, Sheen_Weight=.3, Normal=n.relief(n.bruit(n.fois(L, (160, 160, 1)), 1., 2.), .35, .003)); return n.m
FAB['rayures'] = _rayures
def parapluie():
    """Pendu à l'envers sous une fuite : l'eau tombe goutte à goutte dans la tasse posée dessous. Origine au crochet."""
    R = O._racine('parapluie'); f = Forge(0, 8); f.tube('bois_clair', courbe([A(0, 0, 0), A(.05, 0, .06), A(.10, 0, 0), A(.10, 0, -.25), A(.10, 0, -.95)], 26), .011, 8); c = A(.10, 0, -1.0); t = np.linspace(0, TAU, 65); r = np.linspace(.02, .55, 12); w = 1 - .10 * np.abs(np.sin(t * 4)) ** 2.; X = np.stack([c[0] + r[:, None] * w[None] ** (r[:, None] * 2) * np.cos(t), r[:, None] * w[None] ** (r[:, None] * 2) * np.sin(t), c[2] + (.38 * (r / .55) ** 2.)[:, None] * (1 + 0 * t)], -1); verser(f, 'rouge_l', X.reshape(-1, 3), grille(12, 65), X.reshape(-1, 3), .5); [f.tube('acier', np.c_[c[0] + r * math.cos(a), r * math.sin(a), c[2] + .38 * (r / .55) ** 2 + .008], .0035, 5) for a in np.arange(8) * TAU / 8]; f.tourne('laiton_f', c, A((.012, .03), (.010, -.02), (.004, -.09), (.001, -.10)), 10); [f.tourne('filet_eau', c - A(0, 0, .16 + .42 * k ** 1.3), A((.001, .016), (.005, .006), (.006, 0), (.001, -.007)), 10) for k in range(1, 4)]; fini(f, 'parapluie-m', R); return R

def guirlande(P, pas=1.05, chute=.16):
    """Ampoules de verre ambré pendues le long d'un chemin ; une lampe douce sur trois."""
    R = O._racine('guirlande'); f = Forge(0, 3); P = np.asarray(P, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; n = int(L[-1] / pas); at = lambda d: np.array([np.interp(d, L, P[:, i]) for i in range(3)])
    for i in range(n):
        a, b = at(i * L[-1] / n), at((i + 1) * L[-1] / n); u = np.linspace(0, 1, 9); f.tube('fer', a + (b - a) * u[:, None] - A(0, 0, 1) * (chute * 4 * u * (1 - u))[:, None], .008, 5); c = (a + b) / 2 - A(0, 0, chute); f.tourne('laiton_f', c, A((.012, .01), (.024, .0), (.026, -.035), (.018, -.045)), 12); f.tourne('ampoule_ambre', c - A(0, 0, .04), A((.018, 0), (.045, -.03), (.055, -.07), (.042, -.11), (.016, -.135), (.001, -.14)), 14)
        if i % 3 == 1: o = lampe(R, tuple(c - A(0, 0, .22)), 1., (1., .55, .18), 'bougies', .10); del o['regle']
    fini(f, 'guirlande-m', R); return R
FAB['ampoule_ambre'] = m_lueur((1., .58, .20), 6.); LUIT['ampoule_ambre'] = 'bougies'
def en_pot(quoi='fougere', r=.20, mat='pot', k=None, e=1.):
    """Une plante dans son pot ; quoi : nom d'une fonction de plante."""
    R = O._racine('pot'); f = Forge(0, 7); z = pot(f, (0, 0, 0), r, None, mat); fini(f, 'pot-m', R); c = globals()[quoi](**(k or {})); c.parent = R; c.location = (0, 0, z); c.scale = (e,) * 3; return R
def pendue(graine=1, L=.44):
    """Fougère dans un pot suspendu par trois cordes (origine au fond du pot)."""
    R = O._racine('pendue'); f = Forge(0, 7); pot(f, (0, 0, 0), .115, .17); [f.tube('corde', np.array([A(.115 * math.cos(a), .115 * math.sin(a), .165), A(.03 * math.cos(a), .03 * math.sin(a), .62), A(0, 0, .72)]), .005, 5) for a in np.arange(3) * TAU / 3]; f.tube('corde', A((0, 0, .72), (0, 0, 1.15)), .006, 5); fini(f, 'pot-m', R); c = fougere(graine, L, 20); c.parent = R; c.location = (0, 0, .15); return R
def affiche(q=0, l=.62):
    """Planche botanique roulée, entre deux baguettes ; origine au mur, en haut, face vers -Y. q : quart de l'image planches.png."""
    R = O._racine('affiche'); f = Forge(0, q); h = l * 1.02 * 2 / 3 * .97; u0, v0 = (q % 2) * .5, .5 - (q // 2) * .5; V, F, UV = BO.grille(lambda a, b: np.stack([(a - .5) * l, -.018 - .010 * np.sin(b * 7) * (1 - b) - .004 * np.sin(a * 9), -h * (1 - b)], -1), 12, 12); BO.uvmaille('planche-bota', V, F, np.c_[u0 + .008 + UV[:, 0] * .484, v0 + .010 + UV[:, 1] * .48], MAT['planches'], '', False, R)
    for z in (0, -h): f.poutre('bois_clair', A(-l / 2 - .03, -.02, z), A(l / 2 + .03, -.02, z), .022, .026, ch=.006); [f.boule('laiton_f', A(d * (l / 2 + .035), -.02, z), .017, 10) for d in (-1, 1)]
    f.tube('corde', A((-l * .3, -.02, .01), (0, -.01, .10), (l * .3, -.02, .01)), .003, 5); f.boule('laiton_f', A(0, -.012, .10), .012, 8); fini(f, 'affiche-m', R); return R
def _m_faience_ilot(nom):
    n = N(nom); c0 = n('Attribute', 0, _attribute_name='col'); O_ = n('TexCoord', 3); g = n.bruit(O_, 9., 5., .6); n.p(Base_Color=n.mele(1., c0, n.rampe(g, (.3, .46), (.7, .58)), 'MULTIPLY'), Roughness=n.math('ADD', .10, n.math('MULTIPLY', g, .14)), Coat_Weight=.6, Coat_Roughness=.05, Normal=n.relief(g, .05, .003)); return n.m
FAB['labo_faience'] = _m_faience_ilot
# ------------------------------------------------------------ seulement en rêve
def fleur_cadran(graine=1, h=3., r=.34):
    """Les plantes poussent dans les heures : au bout de la tige, une corolle dont le cœur est un cadran."""
    R = O._racine('fleur-cadran'); f = Forge(0, graine); g = random.Random(graine); P = arche(h, 86, 20, 20, 0, 2.2); tiges(f, 'tige', P, .035, 8, (1.3, .6)); c = P[-1]; n = unit(A(0, 1, -.15)); z = np.cross(n, (1, 0, 0))
    for i in range(3, 18, 3): D = A(math.sin(i * 2.1), math.cos(i * 2.1), .3); q = np.linspace(0, 1, 9); lame(f, 'sangle', P[i] + D * (q * .55)[:, None] - A(0, 0, 1) * (q * q * .3)[:, None], .17, te=g.random())
    fleur(f, c, 0, [(9, 1., .52, 8, -12, 0), (8, .82, .46, 26, 10, .5)], r * 1.9, (('lilas', 'rose'), ('turquoise', 'blanc'), ('tigre', 'hibiscus'), ('lotus', 'rose'))[graine % 4], n); x = A(1, 0, 0); k = c + n * .07
    f.tourne('ivoire', k, A((.001, .03), (r * .78, .025), (r * .84, 0)), 48, n); f.tourne('laiton_f', k, A((r * .82, 0), (r * .92, .02), (r * .90, .05), (r * .82, .05), (r * .80, .02)), 48, n); ax = lambda a: x * math.cos(a) + np.cross(n, x) * math.sin(a)
    for i in range(12): a = i * TAU / 12; f.poutre('laiton_f', k + n * .034 + ax(a) * r * .62, k + n * .034 + ax(a) * r * (.74 if i % 3 else .78), .012 if i % 3 else .022, .006, n, .001)
    for l, w, a in ((.42, .026, g.uniform(0, TAU)), (.64, .016, g.uniform(0, TAU))): f.balaye('noir', k + n * .045 + np.outer(np.linspace(-.08, l, 8) * r, ax(a)), *rect(w, .006, .001), haut=n, ch=0, ech=[.7, .9, 1., 1.6, 1.1, .8, .6, .1])
    f.boule('laiton_f', k + n * .05, .022, 10); return fini(f, 'fleur-cadran-m', R)
def _m_aurore(nom):
    n = N(nom); L = n.attr('loc', 1); u, v = n('SeparateXYZ', 0, Vector=L), n.math('ADD', n.math('MULTIPLY', n('SeparateXYZ', 1, Vector=L), .5), .5); st = n.math('MULTIPLY', n.bruit(n.fois(L, (70, .3, 0)), 1., 3., .6), n.bruit(n.fois(L, (11, .2, 0)), 1., 2., .5)); c = n.rampe(v, (0, (.02, .9, .45)), (.35, (.05, 1., .40)), (.7, (.10, .35, .95)), (1, (.55, .08, .75))); a = n.math('MULTIPLY', n.math('MULTIPLY', n.rampe(v, (0, 0), (.06, 1), (.45, .45), (1, 0)), n.rampe(u, (0, 0), (.08, 1), (.9, 1), (1, 0))), n.rampe(st, (.14, .05), (.42, 1)))
    n.t.links.new(n('AddShader', i0=n('BsdfTransparent'), i1=n('Emission', Color=c, Strength=n.math('MULTIPLY', a, 1.5))), n.sortie.inputs[0]); return n.m
FAB['aurore'] = _m_aurore; LUIT['aurore'] = 'nuit'
def rideau_d_aurore(pts, h=2.6):
    """L'aurore est entrée : un ruban de lumière debout, qui passe entre les palmiers. pts : son pied."""
    f = Forge(0, 1); P = courbe(pts, 160); P = P + np.c_[0 * P[:, :1], 0 * P[:, :1], .25 * np.sin(np.linspace(0, 19, 160))[:, None]]; T = np.gradient(P, axis=0); S = unit(np.cross(T, (0, 0, 1))); P = P + S * (.28 * np.sin(np.linspace(0, 43, 160)) + .10 * np.sin(np.linspace(0, 120, 160)))[:, None]; v = np.linspace(0, 1, 7); V = P[:, None] + A(0, 0, 1) * (v * h)[None, :, None]; verser(f, 'aurore', V.reshape(-1, 3), grille(160, 7), np.stack([np.broadcast_to(np.linspace(0, 1, 160)[:, None], (160, 7)), np.broadcast_to(v[None] * 2 - 1, (160, 7)), np.zeros((160, 7))], -1).reshape(-1, 3), .5); return fini(f, 'aurore')
# ==================================================================== la pièce d'origine
ECH = .0115      # 1 cm du laboratoire = 1,15 cm d'ici
ORI = A(-8.56, -7.05)       # (X du mur du fond, Y du milieu du laboratoire)
AJOUT = 200.                # le laboratoire est élargi de 2 m à droite : la travée de la porte
decale = lambda x: x + AJOUT if x > 205 else x
def elargir(x): x = np.asarray(x, float); return np.where(x < 160, x, np.where(x < 200, 160 + (x - 160) * (40 + AJOUT) / 40, x + AJOUT))
def vers_monde(x, y, z): return A(ORI[0] + (z + 260) * ECH, ORI[1] + x * ECH, y * ECH)
# --- le microscope de laiton, tourné vers le poste d'usage et couché sur sa charnière (ces microscopes-là se penchent d'un bloc, pied excepté). Repère de l'appareil : centimètres du labo, posé en y = 0, +y en haut, l'œil du côté des z négatifs.
DROIT = dict(p=A(-196., 82., 96.), phi=math.radians(-26), tau=math.radians(42), pivot=A(0, 9.9, -7.4)); _TH = math.radians(17); _OC = -6.4 * math.cos(_TH) + 15.1
def _ry(a): return np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
def _pen(t): return np.array([[1, 0, 0], [0, math.cos(t), math.sin(t)], [0, -math.sin(t), math.cos(t)]])
def droit_monde(q, fixe=False):
    """Un point du microscope (son repère) -> la pièce."""
    q = np.asarray(q, float); q = q if fixe else _pen(DROIT['tau']) @ (q - DROIT['pivot']) + DROIT['pivot']; return vers_monde(*(_ry(DROIT['phi']) @ q + DROIT['p']))
def _droit_matrice(R0, fixe):
    """Déplacement (repère du labo) des parties du microscope, de leur pose d'origine à la nouvelle. R0 : orientation d'origine."""
    t = np.eye(4); t[:3, 3] = -DROIT['p']; a = np.eye(4); a[:3, :3] = R0.T; k = np.eye(4)
    if not fixe: k[:3, :3] = _pen(DROIT['tau']); k[:3, 3] = DROIT['pivot'] - k[:3, :3] @ DROIT['pivot']
    b = np.eye(4); b[:3, :3] = _ry(DROIT['phi']); b[:3, 3] = DROIT['p']; return Matrix((b @ k @ a @ t).tolist())
def _droit_bas(V, I):
    """Faces du corps qui restent debout quand on le couche : pied, colonne, tourillon (les solides d'un seul tenant dont la boîte tombe de ce côté)."""
    u, inv = np.unique(np.round(V, 3), axis=0, return_inverse=True); inv = inv.ravel(); T = inv[I]; l = np.arange(len(u))
    while True:
        m = l[T].min(1); q = l.copy(); [np.minimum.at(q, T[:, k], m) for k in range(3)]; q = q[q]
        if (q == l).all(): break
        l = q
    c = l[inv]; f = np.zeros(len(V), bool)
    for k in np.unique(c):
        w = c == k; lo, hi = V[w].min(0), V[w].max(0); f[w] = hi[1] < 10.8 and lo[1] < 6.2 and not (hi[2] > -.5 and lo[1] > 3.5) or (lo[1] > 7 and hi[1] < 12.8 and hi[2] < -4.5 and abs((lo[2] + hi[2]) / 2 + 7.4) < .4)
    return f[I[:, 0]]
def lame_et_lentille(R):
    """Ce qu'il manquait au microscope vu de près : la lentille de l'oculaire (bombée, avec au fond sa petite lumière) et, sous les valets, une lame de verre et sa coupe colorée, éclairée par en dessous."""
    f = Forge(0, 7); D = droit_monde; d = _OC + 5.34; oc = lambda h: (0, 24.6 + h * math.cos(_TH), -h * math.sin(_TH)); n = unit(D(oc(d + 1)) - D(oc(d))); E = ECH
    f.tourne('fond_oculaire', D(oc(d)), A((.0001, .0), (1.26, .0)) * E, 40, n); f.tourne('pupille_claire', D(oc(d + .02)), A((.0001, .03), (.30, .02), (.36, 0.)) * E, 32, n); f.tourne('lentille', D(oc(d + .05)), A((.0001, .34), (.35, .315), (.7, .235), (1., .12), (1.25, 0.)) * E, 48, n); f.tourne('laiton', D(oc(d + .02)), A((1.24, .0), (1.24, .10), (1.33, .14), (1.36, .06)) * E, 48, n)
    P = lambda x, y, z: D((x, 13.9 + y, z)); B = lambda m, x0, x1, y0, y1, z0, z1: f.ajoute(m, A(*[P(x, y, z) for y in (y0, y1) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]), [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    B('verre_lame', -3.8, 3.8, .03, .15, -1.3, 1.3); B('lame_depolie', -3.79, -2.3, .151, .157, -1.28, 1.28); B('verre_lame', -1.1, 1.1, .165, .185, -1.1, 1.1)
    f.ajoute('jour_dessous', A(*[P(1.22 * math.cos(a), .02, 1.22 * math.sin(a)) for a in np.arange(40) * TAU / 40], P(0, .02, 0)), None, [(i, (i + 1) % 40, 40) for i in range(40)])
    g = np.random.default_rng(11)      # la coupe : une tige en rosace, rose et verte
    for r0, r1, m in ((.0, .28, 'coupe_or'), (.33, .68, 'coupe_rose'), (.75, .98, 'coupe_verte')):
        k = 36; a = np.arange(k) * TAU / k; w = 1 + .05 * np.sin(5 * a) + .02 * g.normal(size=k); X = A(*[P(rr * ww * math.cos(t), .160, rr * ww * math.sin(t)) for rr in (max(r0, .001), r1) for t, ww in zip(a, w)]); f.ajoute(m, X, [(i, (i + 1) % k, k + (i + 1) % k, k + i) for i in range(k)])
    return fini(f, 'lame-et-lentille', R)
def _m_lentille(nom):
    n = N(nom); n.p(Base_Color=(.012, .030, .045), Roughness=.02, Coat_Weight=1., Coat_Roughness=.01, Transmission_Weight=.75, IOR=1.3, Specular_Tint=(.55, .75, 1., 1.)); return n.m
LUIT.update({k: 'lampe' for k in ('pupille_claire', 'coupe_or', 'coupe_rose', 'coupe_verte', 'jour_dessous')})
FAB.update(lentille=_m_lentille, fond_oculaire=m_simple((.010, .012, .016), .3), pupille_claire=m_lueur((1., .86, .58), 9.), verre_lame=FAB['verre_fin'], lame_depolie=m_simple((.72, .74, .72), .7), coupe_or=m_lueur((1., .62, .14), 3.2), coupe_rose=m_lueur((.95, .07, .24), 2.8), coupe_verte=m_lueur((.07, .60, .28), 2.4), jour_dessous=m_lueur((1., .90, .72), 1.5))
# --- le labo rêve : la baleine nage, les verres versent vers le haut, les croquis ont quitté l'ardoise
for _k, _c in LIQ.items(): FAB['liq_r_' + _k] = m_liquide(_c, .42); FAB['liq_f_' + _k] = m_liquide(_c, .75)
FAB.update(os_reve=lambda nom: MA.simple(nom, (.62, .80, .86), .45, Emission_Color=(.16, .62, 1.), Emission_Strength=.16), ame_reve=m_lueur((.16, .72, 1.), 3.), craie_or=m_lueur((1., .56, .13), 2.6), craie_bleue=m_lueur((.10, .58, 1.), 2.6), craie_rose=m_lueur((1., .16, .38), 2.4))
LUIT.update(os_reve='lampe', ame_reve='lampe', craie_or='lampe', craie_bleue='lampe', craie_rose='lampe')
def _m_goutte(force):
    """Goutte du rêve. Sa teinte (attribut) porte deux choses : partie entière / 40 = sa part visible ; partie décimale = ce qui l'éclaire (0 l'or d'une lampe, 0,5 la nuit, 1 l'aurore). Elle s'efface avec la distance, et tout près de l'œil."""
    def f(nom):
        n = N(nom); t = n.attr('teinte'); q = n.math('FLOOR', n.math('ADD', t, .0005)); c = n.rampe(n.math('SUBTRACT', t, q), (.0, (1., .50, .12)), (.30, (.50, .36, .26)), (.5, (.10, .26, .52)), (.75, (.08, .50, .60)), (.98, (.06, .88, .46))); d = n.rampe(n.math('MULTIPLY', n('CameraData', 2), .05), (.06, .35), (.16, 1.), (.38, .80), (.85, .32))
        b = n.math('MULTIPLY', n.math('MULTIPLY', n.math('DIVIDE', q, 40.), d), n.math('ADD', .6, n.math('MULTIPLY', n('LayerWeight', 1, Blend=.5), .9))); n.t.links.new(n('MixShader', i0=b, i1=n('BsdfTransparent'), i2=n('Emission', Color=c, Strength=force)), n.sortie.inputs[0]); return n.m
    return f
FAB.update(filet_pluie=_m_goutte(1.15), filet_couronne=_m_goutte(1.05), filet_doigt=m_liquide((.25, .80, .85), .10))
def baleine_qui_nage(chemin, long=5.2):
    """Le squelette du labo, décroché de ses fils : il ondule le long du chemin (de la queue à la tête), une ligne de lumière dans les vertèbres, une queue de lumière au bout."""
    J = json.load(open(os.path.join(os.environ['VERRIERE_LABO'], 'labo.json'))); m = next(x for x in J['modeles'] if x['cle'].startswith('squelette-baleine')); b = open(os.path.join(os.environ['VERRIERE_LABO'], 'labo.bin'), 'rb').read()
    V = np.frombuffer(b, 'f4', m['n'] * 3, m['p']).reshape(-1, 3).astype(float); I = np.frombuffer(b, 'u4', m['t'] * 3, m['i']).reshape(-1, 3).astype(int); I = I[V[I][:, :, 1].max(1) < 62]
    P = courbe(chemin, 200); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; L = d[-1]; e = long / 220.; T = unit(np.gradient(P, axis=0))
    def pose(x, y, z):
        u0 = (104. - np.asarray(x, float)) * e; u = np.clip(u0, 0, L); j = lambda Q: np.stack([np.interp(u, d, Q[:, k]) for k in range(3)], -1); t = unit(j(T)); c = unit(np.cross(t, (0, 0, 1))); h = np.cross(c, t); o = .17 * np.sin(u / L * 7.5 + .6) * (1 - .55 * u / L); return j(P) + t * (u0 - u)[..., None] + h * ((np.asarray(y, float) - 24) * e + o)[..., None] + c * (np.asarray(z, float) * e)[..., None]
    f = Forge(0, 4); u, inv = np.unique(np.round(V, 2), axis=0, return_inverse=True); f.ajoute('os_reve', pose(u[:, 0], u[:, 1], u[:, 2]), None, inv.ravel()[I])
    x = np.linspace(-66, 100, 60); y = np.interp(x, (-66, -20, 40, 100), (25, 29, 34, 30)); f.tube('ame_reve', pose(x, y, 0 * x), .016, 8, ech=np.linspace(1.5, .5, 60))
    for g in (-1, 1):       # la nageoire de la queue : des filets de lumière
        for k in range(6): t = np.linspace(0, 1, 16); f.tube('ame_reve', pose(99 + (10 + 2.2 * k) * t ** 1.6, 30 + 0 * t, g * (34 - 4.5 * k) * np.sin(t * PI / 2)), .011, 6, ech=np.linspace(1.2, .25, 16))
    rg = np.random.default_rng(6)
    for i in range(90): a = pose(np.array([rg.uniform(-60, 104)]), np.array([rg.uniform(-14, 60)]), np.array([rg.uniform(-40, 40)]))[0]; f.boule('ame_reve', a, rg.uniform(.006, .017), 6)
    return fini(f, 'baleine-reve')
def verres_en_l_air(fleuve, verres, graine=7):
    """Les verres flottent et versent vers le haut ; les couleurs se rejoignent en un fleuve torsadé. fleuve : points de sa ligne ; verres : (x, y, z, azimut, penché en degrés, rayon, forme, couleur)."""
    g = np.random.default_rng(graine); R = O._racine('verres-en-l-air'); F = courbe(fleuve, 260); T = unit(np.gradient(F, axis=0)); S = unit(np.cross(T, (0, 0, 1))); H = np.cross(S, T); d = np.linspace(0, 1, 260); f = Forge(0, graine); C = [v[7] for v in verres]
    K = list(dict.fromkeys(C)); amp = .055 + .085 * np.sin(np.clip(d * 1.05, 0, 1) * PI) + .10 * d
    brins = {c: F + S * (amp * np.cos(d * 21 + i * TAU / len(K)))[:, None] + H * (amp * np.sin(d * 21 + i * TAU / len(K)))[:, None] for i, c in enumerate(K)}
    for c, B in brins.items(): f.tube('liq_f_' + c, B, .026, 10, ech=np.interp(d, (0, .06, .7, 1), (.25, 1, 1, .2)))
    for x, y, z, az, pe, r, fo, c in verres:
        pr = BALLON(r, 1.) if fo == 'ballon' else ERLEN(r, r * 2.9) if fo == 'erlen' else [(.001, 0), (r * .6, .01), (r * .62, .03), (r * .62, r * 3.6), (r * .72, r * 3.75)]; h = pr[-1][1]; v = Forge(0, 2); q = verrerie(v, (0, 0, -h / 2), pr, .003, 48); liquide(v, (0, 0, -h / 2), q, h * (.62 if fo == 'ballon' else .74), 'liq_r_' + c, 48); o = fini(v, 'verre-en-l-air', R); o.location = (x, y, z); o.rotation_euler = (math.radians(pe), 0, -math.radians(az))
        a = math.radians(az); n = A(-math.sin(a) * math.sin(math.radians(pe)) * 1., -math.cos(a) * math.sin(math.radians(pe)), math.cos(math.radians(pe))); bo = A(x, y, z) + n * h / 2; B = brins[c]; i = min(200, int(np.argmin(np.linalg.norm(B[:, :2] - bo[:2], axis=1) + np.abs(B[:, 2] - bo[2] - .7) * .4)) + 14); P = courbe([bo - n * h * .30, bo + n * .02, bo + n * .10 + A(0, 0, .12), (bo + B[i]) / 2 + A(0, 0, .10) + n * .06, B[i], B[i + 8]], 44); f.tube('liq_f_' + c, P, r * .15, 9, ech=np.interp(np.linspace(0, 1, 44), (0, .2, .6, 1), (.8, 1., .55, .9)))
        for k in range(7): p = P[int(g.uniform(14, 40))] + g.normal(size=3) * .05 + A(0, 0, .10 * k * .5); f.boule('liq_r_' + c, p, g.uniform(.010, .026), 10)
    for i in range(70): j = int(g.uniform(8, 250)); f.boule('liq_r_' + K[i % len(K)], F[j] + g.normal(size=3) * (.10 + .10 * d[j]), g.uniform(.008, .028), 10)
    fini(f, 'fleuve', R); [lampe(R, tuple(F[int(k)] + A(0, 0, -.25)), 16., c, 'lampe', .2) for k, c in ((50, (.9, .25, .6)), (110, (.3, .8, .9)), (170, (1., .65, .25)))]; return R
def croquis_de_lumiere(L):
    """Les dessins de l'ardoise, sortis en traits de lumière. L : (centre, taille, genre, azimut vers lequel il regarde, couleur)."""
    f = Forge(0, 9)
    for c, t, genre, az, m in L:
        a = math.radians(az); n = A(math.sin(a), math.cos(a), .0); x = unit(np.cross((0, 0, 1), n)); y = np.cross(n, x); e = .0035 + .0055 * t; Pt = lambda Q: A(*c) + np.outer(np.asarray(Q, float)[:, 0] * t, x) + np.outer(np.asarray(Q, float)[:, 1] * t, y); tr = lambda Q, k=1.: f.tube('craie_' + m, Pt(Q), e * k, 7); w = np.linspace(0, TAU, 49); rond = lambda X, Y, r: np.c_[X + r * np.cos(w), Y + r * np.sin(w)]
        if genre == 'atome':
            for k in range(3): b = k * PI / 3 + .2; ex, ey = .5 * np.cos(w), .17 * np.sin(w); tr(np.c_[ex * math.cos(b) - ey * math.sin(b), ex * math.sin(b) + ey * math.cos(b)]); f.boule('craie_' + m, Pt([(.5 * math.cos(1.1 + k) * math.cos(b) - .17 * math.sin(1.1 + k) * math.sin(b), .5 * math.cos(1.1 + k) * math.sin(b) + .17 * math.sin(1.1 + k) * math.cos(b))])[0], e * 3, 12)
            f.boule('craie_' + m, A(*c), .055 * t, 16)
        elif genre == 'molecule':
            h = np.arange(7) * PI / 3 + PI / 6; X = lambda u, v, r=.25: np.c_[u + r * np.cos(h), v + r * np.sin(h)]
            for u, v in ((-.2165, 0), (.2165, 0), (0, -.375)): tr(X(u, v)); tr(X(u, v, .185)[[0, 1]], .8); tr(X(u, v, .185)[[2, 3]], .8)
            for p, q in (((.433, .125), (.60, .22)), ((-.433, .125), (-.60, .22)), ((0, -.625), (0, -.80))): tr([p, q]); f.boule('craie_' + m, Pt([q])[0], e * 3.4, 12)
        elif genre == 'fiole':
            tr([(-.10, .5), (.10, .5)], 1.2); tr([(-.065, .5), (-.065, .18), (-.32, -.36), (-.30, -.43), (.30, -.43), (.32, -.36), (.065, .18), (.065, .5)]); u = np.linspace(-.235, .235, 24); tr(np.c_[u, -.13 + .022 * np.sin(u * 26)]); [tr(rond(X_, Y_, r_), .8) for X_, Y_, r_ in ((-.09, -.28, .035), (.08, -.22, .025), (.03, .05, .022), (-.02, .68, .035), (.06, .84, .05))]
        else: u = np.linspace(-.7, .7, 60); tr(np.c_[u, .33 * np.exp(-(u / .22) ** 2) - .15]); tr([(-.75, -.17), (.75, -.17)]); tr([(-.72, -.2), (-.72, .32)])
    return fini(f, 'croquis')
def labo(dossier, garder=lambda p: True, deplacer=lambda p: None, chanfrein=True):
    """Monte la pièce du module Paillasse & Compagnie (labo.json, labo.bin faits par verriere_labo.mjs) : mêmes objets, mêmes places, matières du manoir. Rend la racine et la liste des verres."""
    J = json.load(open(os.path.join(dossier, 'labo.json'))); b = open(os.path.join(dossier, 'labo.bin'), 'rb').read(); Mo = {m['cle']: m for m in J['modeles']}; C = Matrix(((0, 0, ECH, 0), (ECH, 0, 0, 0), (0, ECH, 0, 0), (0, 0, 0, 1))); Ci = C.inverted(); R = O._racine('labo'); R2 = O._racine('manip'); fait = {}
    GEN = ('boisx', 'boisy', 'boisz', 'metal', 'email', 'vif', 'vert', 'mat')
    def maille(cle):
        m = Mo[cle.split('#')[0]]; n = m['n']; P = np.frombuffer(b, 'f4', n * 3, m['p']).reshape(-1, 3).astype(float); K = np.frombuffer(b, 'u1', n * 4, m['c']).reshape(-1, 4); Q = np.frombuffer(b, 'u1', n * 4, m['m']).reshape(-1, 4); I = np.frombuffer(b, 'u4', m['t'] * 3, m['i']).reshape(-1, 3).astype(int)
        if cle == 'enveloppe': q = P[I]; lo, hi = q.min(1), q.max(1); I = I[(hi[:, 0] < 301) & ~((hi[:, 2] < -259)) & ~(hi[:, 1] < .5) & ~(lo[:, 0] > 299)]; P[:, 0] = elargir(P[:, 0])      # sans le sol, ni les deux murs : refaits avec leurs portes
        if '#' in cle: w = _droit_bas(P, I); I = I[w if cle.endswith('bas') else ~w]
        if cle.startswith('faience'):      # le plateau : sans les reflets peints (des voiles posés à 92,03 et plus, qui cachaient les joints), et des carreaux en relief, aux bords adoucis
            q = P[I]; I = I[q[:, :, 1].min(1) < 92.01]; q = P[I]; h = np.where((np.abs(q[:, :, 1] - 92.) < .005).all(1))[0]; de = {}
            for t in h:
                for i, j in ((0, 1), (1, 2), (2, 0)): a_, b_ = (tuple(np.round(P[I[t, k]], 2)) for k in (i, j)); de[a_, b_] = (I[t, i], I[t, j])
            B = [v for (a_, b_), v in de.items() if (b_, a_) not in de]; n0 = len(P); B = np.array(B); bas = P[B].reshape(-1, 3).copy(); bas[:, 1] = 91.5; P = np.vstack([P, bas]); K = np.vstack([K, K[B].reshape(-1, 4)]); Q = np.vstack([Q, Q[B].reshape(-1, 4)]); k = np.arange(len(B)); I = np.vstack([I, np.c_[B[:, 1], B[:, 0], n0 + 2 * k], np.c_[B[:, 1], n0 + 2 * k, n0 + 2 * k + 1]])
        plat = cle.startswith(('tapis', 'feuilles', 'trace')); u, inv = np.unique(np.round(P * (2000 if plat else 50)).astype(int), axis=0, return_inverse=True); inv = inv.ravel(); W = np.zeros((len(u), 3)); W[inv] = P; T = inv[I]; ok = (T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2]); T, I = T[ok], I[ok]; u1 = np.sort(np.unique(np.sort(T, 1), axis=0, return_index=True)[1]); T, I = T[u1], I[u1]; V = W[:, [2, 0, 1]] * ECH
        me = bpy.data.meshes.new('labo-' + cle); me.from_pydata(V, [], T); c = K[I[:, 0], :3] / 255.; c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); q = Q[I[:, 0]]; br, lu, so, mo = (q[:, i] for i in range(4))
        g = np.full(len(T), 7); g[mo == 2] = 1 - 0; ax = {1: 2, 2: 1, 3: 0, 4: 0, 5: 2}      # motif : boisy (le long de la hauteur) -> z d'ici, boisx -> y, boisz et plancher -> x
        for k, a in ax.items(): g[mo == k] = a
        g[(mo == 0) & (br > 175)] = 3; g[(mo == 0) & (br > 70) & (br <= 175)] = 4; g[so > 0] = 6; g[lu > 140] = 5; vrai = sorted(set(g.tolist())); [me.materials.append(MAT['labo_faience' if cle.startswith('faience') and GEN[k] in ('mat', 'email') else 'labo_' + GEN[k]]) for k in vrai]; idx = np.searchsorted(vrai, g)
        if len(me.polygons) != len(T): print('polygones perdus', cle, len(T) - len(me.polygons))
        me.polygons.foreach_set('material_index', idx.astype('i4')); at = me.attributes.new('col', 'FLOAT_COLOR', 'FACE'); at.data.foreach_set('color', np.c_[c, np.ones(len(c))].astype('f4').ravel()); me.polygons.foreach_set('use_smooth', [True] * len(T)); me.update()
        if not plat and (chanfrein and 5 not in vrai or chanfrein and len(vrai) > 1):
            o = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('w', 'WELD'); d.merge_threshold = .0004; d = o.modifiers.new('b', 'BEVEL'); d.width = .0011 if cle.startswith('faience') else min(.0045, .02 * float(np.ptp(V, axis=0).max())); d.segments = 1 if len(T) > 3000 else 2; d.limit_method = 'ANGLE'; d.angle_limit = math.radians(38); d.harden_normals = False; d.use_clamp_overlap = True; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); n_ = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); bpy.data.objects.remove(o); n_.name = 'labo-' + cle; me = n_
        me.set_sharp_from_angle(angle=.75); return me
    T0 = next(np.array(p['M'], float).reshape(3, 4)[:, :3] for p in J['poses'] if p['cle'] == 'pc-droit/platine'); J['poses'] = [q for p in J['poses'] for q in ([dict(p, cle=p['cle'] + '#bas'), dict(p, cle=p['cle'] + '#haut')] if p['cle'] == 'pc-droit/corps' else [p])]; lame_et_lentille(R)
    for p in J['poses']:
        if p['lot'] == 'reserve' or not garder(p): continue
        if p['cle'] not in fait: fait[p['cle']] = maille(p['cle'])
        M4 = Matrix((p['M'][:4], p['M'][4:8], p['M'][8:], (0, 0, 0, 1))); d = deplacer(p) if p['modele'] != 'm-droit' else _droit_matrice(T0, p['cle'].split('/')[-1] in ('corps#bas', 'pc-droit', 'pied', 'tete', 'verre', 'champ', 'filtreJour', 'lampe'))
        if p['modele'] != 'enveloppe': M4 = (d if d is not None else Matrix.Identity(4)) @ M4
        o = bpy.data.objects.new('labo-' + p['modele'], fait[p['cle']]); bpy.context.scene.collection.objects.link(o); o.parent = R2 if p['lot'] == 'manip' else R; o.matrix_basis = Matrix.Translation((ORI[0] + 260 * ECH, ORI[1], 0)) @ C @ M4 @ Ci; o['modele'] = p['modele']; o['bibelot'] = 'labo-' + p['modele']
    _verres_manip(J['manip'], R2, Matrix.Translation((ORI[0] + 260 * ECH, ORI[1], 0)) @ C); return R, R2, J['verres']
def _verres_manip(L, R, W):
    """Les verres de la paillasse, exactement ceux que l'on prendra en main : profils, places et teintes de pc-ouverture.js. Le flacon déjà penché garde son liquide à l'horizontale."""
    f = Forge(0, 3); fl = {}
    for v in L:
        M = W @ Matrix((v['M'][:4], v['M'][4:8], v['M'][8:], (0, 0, 0, 1))); P = [(max(1e-3, a), b) for a, b in v['profil']]; g = Forge(0, 1); ep = min(.22, .06 * v['r']); q = verrerie(g, (0, 0, 0), P, ep, 64); t = v['liquide']; c = tuple(max(.012, x) ** 3.2 for x in t['t']) if t else None; nom = 'liq_m%02d%02d%02d' % tuple(int(x * 99) for x in t['t']) if t else None
        if t: FAB.setdefault(nom, m_liquide(c, .10)); z = v['h'] * t['n']; liquide(g, (0, 0, 0), q, v['h'] * (.97 if v['penche'] else t['n']), nom, 64, .01)
        if v['bouchon']: ro = P[-1][0]; g.tourne('liege', A(0, 0, v['h'] - .9), A((.001, 0), (ro * .80, 0), (ro * .98, 1.6), (ro * .92, 2.1), (.001, 2.12)), 24)
        for mat, d in g.m.items():
            X = np.vstack(d['V'])[:, [0, 2, 1]] * (1, 1, -1); X = np.array([M @ V_(p) for p in X]); Q = np.vstack(d['Q'])
            if v['penche'] and mat == nom:      # coupe le liquide au niveau de la goutte
                me = bpy.data.meshes.new('l'); me.from_pydata(X, [], Q.tolist()); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); h = X[:, 2].min() + .36 * np.ptp(X[:, 2]); bmesh.ops.triangulate(bm, faces=bm.faces); r_ = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, h), plane_no=(0, 0, 1), clear_outer=True); e = [x for x in r_['geom_cut'] if isinstance(x, bmesh.types.BMEdge)]; bmesh.ops.holes_fill(bm, edges=e); bmesh.ops.triangulate(bm, faces=bm.faces); bm.verts.index_update(); X = np.array([tuple(x.co) for x in bm.verts]); T = [[x.index for x in y.verts] for y in bm.faces]; bm.free(); f.ajoute(mat, X, None, T); continue
            f.ajoute(mat, X, Q)
    fini(f, 'verres-manip', R)
def verres_du_labo(L, vrai=True):
    """Les verres du décor d'origine : mêmes profils, mêmes liquides, en vrai verre."""
    f = Forge(0, 2); T = ('rose', 'ambre', 'bleu', 'vert', 'violet', None)
    for v in L:
        if v['lot'] == 'cuisine': continue
        e = v['ech'] * ECH; c = vers_monde(decale(v['x']), v['y'], v['z']); p = [(max(.0001, r * e), y * e) for r, y in v['profil']]; l = T[v['v'] % 6]
        if v['forme'] == 'serpentin': serpentin(f, c, p[-1][1], max(r for r, _ in p) * .8, 9, 'liq_bleu'); continue
        q = verrerie(f, c, p, min(.003, .05 * max(r for r, _ in p)), 32, ferme_bas=v['forme'] != 'cloche')
        if l and v['forme'] != 'cloche': liquide(f, c, q, p[-1][1] * (.30 + .1 * (v['v'] % 3)), 'liq_' + l, 32)
    return fini(f, 'verres-labo', lg={'liq_' + k: 'lampe' for k in LIQ})
