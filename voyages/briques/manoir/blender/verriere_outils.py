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
            aur += (np.exp(-(e / .030) ** 2) * strie[i] * (.25 + .75 * larg[j]) * force * np.exp(-uu * 2.5) * np.exp(-np.hypot(X, Y) / 9) * ok)[..., None] * col.astype('f4')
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
