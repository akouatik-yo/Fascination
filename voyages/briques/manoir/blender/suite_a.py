"""Objets neufs (a) : la montgolfière à la souris, la baleine-village, le paon d'émail, la valise-ville."""
from suite_outils import *
from suite_outils import _nv, _maths, _longueur


# ================================================================ 1. la montgolfière

def _ballon_r(z):
    return O._interp([(0.0, 0.040), (0.10, 0.075), (0.30, 0.135), (0.55, 0.162), (0.75, 0.148), (0.90, 0.100), (1.0, 0.004)], z)


def montgolfiere():
    R = O._racine('p_montgolfiere')
    g = random.Random(1)
    orr, ov = or_(), or_vif()
    zt = socle(R, 0.125, 0.045)
    B = vide(R, (0, 0, zt), 'vol')
    zb, H = 0.215, 0.300
    tons = (V3((0.62, 0.025, 0.018)), V3((0.88, 0.70, 0.42)), V3((0.010, 0.24, 0.27)), V3((0.88, 0.70, 0.42)))
    soie = mat_col('soie_b', 0.42, 0.22, Sheen_Weight=0.5, Coat_Weight=0.2)
    NF, m_, nz = 16, 10, 60
    v, f, col = [], [], []
    for i in range(nz + 1):
        u = i / nz
        r = _ballon_r(u)
        for k in range(NF):
            for j in range(m_):
                q = j / m_
                a = TAU * (k + q) / NF - PI / 2 - TAU / NF / 2
                rr = r * (1 + 0.055 * math.sin(PI * q) ** 0.6)
                v.append(V3((rr * math.cos(a), rr * math.sin(a), zb + u * H)))
                c = tons[k % 4]
                if 0.30 < u < 0.36:
                    c = V3((0.42, 0.012, 0.02)) if k % 2 else V3((0.75, 0.45, 0.06))
                col.append(c * (0.9 + 0.1 * noise.noise(V3((a * 9, u * 30, 0)))))
    n = NF * m_
    for i in range(nz):
        for j in range(n):
            f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    maille('toile', v, f, soie, B, col=col)
    # coutures d'or, guirlandes à pompons, fleurs brodées
    for k in range(NF):
        a = TAU * k / NF - PI / 2 - TAU / NF / 2
        tube(B, ov, [((_ballon_r(i / 30) + 0.001) * math.cos(a), (_ballon_r(i / 30) + 0.001) * math.sin(a), zb + H * i / 30) for i in range(31)], 0.0016, 60, 5)
        pts = []
        for i in range(9):
            q = i / 8
            a2 = a + TAU / NF * q
            u = 0.40 - 0.075 * math.sin(PI * q)
            rr = _ballon_r(u) * (1 + 0.055 * math.sin(PI * q) ** 0.6) + 0.004
            pts.append((rr * math.cos(a2), rr * math.sin(a2), zb + H * u))
        tube(B, ov, pts, 0.0032, 20, 6)
        r = _ballon_r(0.40) + 0.007
        p = V3((r * math.cos(a), r * math.sin(a), zb + H * 0.40))
        boule(B, ov, 0.0065, p, seg=12)
        tube(B, ov, [p, p + V3((0, 0, -0.022))], [0.002, 0.0062], 6, 8)
    for k in (0, 2, 14, 4, 12):
        a = TAU * k / NF - PI / 2
        r = _ballon_r(0.62) * 1.06
        c = V3((r * math.cos(a), r * math.sin(a), zb + H * 0.62))
        E = vide(B, c, 'fleur%d' % k)
        E.rotation_euler = (0, 0, a + PI / 2)
        for i in range(8):
            q = TAU * i / 8
            feuille(E, ov, (0, -0.002, 0), (0.024 * math.cos(q), -0.002, 0.024 * math.sin(q)), 0.0062, (0, -1, 0), 0.4)
        boule(E, pbr('gemme_m%d' % k, (0.0, 0.25, 0.5), 0.05, 0.4, 0.4, (0.05, 0.45, 0.9)), 0.0085, (0, -0.004, 0), (1, 0.6, 1), 14)
    boule(B, orr, 0.014, (0, 0, zb + H + 0.006), seg=16)
    boule(B, orr, 0.007, (0, 0, zb + H + 0.024), seg=12)
    O._anneau(B, orr, 0.043, 0.009, 0.010, (0, 0, zb + 0.004), seg=48)
    # cordages et nacelle d'osier
    osier = pbr('osier', (0.46, 0.22, 0.055), 0.5, 0.0, 0.07)
    osier2 = pbr('osier2', (0.25, 0.10, 0.025), 0.55, 0.0, 0.05)
    corde = pbr('corde_m', (0.70, 0.50, 0.20), 0.7, 0.0, 0.12)
    z0, z1 = 0.040, 0.110
    for k in range(6):
        a = TAU * k / 6 + PI / 6
        tube(B, corde, [(0.040 * math.cos(a), 0.040 * math.sin(a), zb + 0.004), (0.062 * math.cos(a), 0.062 * math.sin(a), z1 + 0.004)], 0.0020, 4, 5)
    for k in range(44):
        a = TAU * k / 44
        tube(B, osier2, [((0.050 + 0.016 * u) * math.cos(a), (0.050 + 0.016 * u) * math.sin(a), z0 + (z1 - z0) * u) for u in (0, 0.5, 1)], 0.0026, 6, 5)
    for i in range(10):
        u = i / 9
        r = 0.050 + 0.016 * u
        tube(B, osier, [((r + 0.0028 * math.sin(a * 22 + i * PI)) * math.cos(a), (r + 0.0028 * math.sin(a * 22 + i * PI)) * math.sin(a), z0 + (z1 - z0) * u)
                        for a in [TAU * j / 176 for j in range(177)]], 0.0034, 352, 5)
    O._anneau(B, osier, 0.068, 0.014, 0.014, (0, 0, z1 + 0.002), seg=64)
    O._tour(B, osier2, [(0.001, z0), (0.050, z0)], 40, fond=False)
    O._tour(B, orr, [(0.012, -0.004), (0.017, 0.012), (0.009, 0.040)], 24)
    # la voyageuse
    S, T = souris(B, 1.45, True)
    S.location = (0, -0.006, z0 + 0.012)
    bras = vide(B, (0.030, -0.030, 0.165), 'salut')
    poil = pbr('souris_bras', (0.36, 0.22, 0.12), 0.85, 0.0, 0.12)
    tube(bras, poil, [(-0.006, 0, -0.030), (0.012, -0.004, -0.014), (0.022, -0.004, 0.012)], [0.0070, 0.0050], 10, 8)
    boule(bras, pbr('souris_main', (0.85, 0.30, 0.30), 0.5, 0.0, 0.14), 0.0068, (0.022, -0.004, 0.015), seg=12)
    # ancre, sacs de lest
    ancre = vide(B, (0.076, -0.018, 0.100), 'ancre')
    tube(ancre, corde, [(0, 0, 0), (0.004, 0, -0.030)], 0.0018, 4, 5)
    tube(ancre, orr, [(0.004, 0, -0.030), (0.004, 0, -0.070)], 0.0036, 4, 8)
    O._anneau(ancre, orr, 0.0065, 0.0025, 0.0025, (0.004, 0, -0.030), (PI / 2, 0, 0), 20)
    tube(ancre, orr, [(-0.018, 0, -0.056), (-0.012, 0, -0.070), (0.004, 0, -0.076), (0.020, 0, -0.070), (0.026, 0, -0.056)], [0.0015, 0.0045, 0.0015], 20, 8)
    sac = pbr('sac_l', (0.34, 0.24, 0.13), 0.9, 0.0, 0.08)
    sacs = []
    for k, a in enumerate((-2.5, -0.75)):
        P = vide(B, (0.074 * math.cos(a), 0.074 * math.sin(a), 0.078), 'sac%d' % k)
        sculpte(P, sac, [('b', (0, 0, 0), 0.016, (1, 1, 1.15)), ('b', (0, 0, 0.020), 0.006)], 0.0022, 1)
        tube(P, corde, [(0, 0, 0.022), (0, 0, 0.045)], 0.0014, 4, 5)
        sacs.append(P)
    # le brûleur
    fl = vide(B, (0, 0, zb - 0.032), 'feu')
    boule(fl, lum('flamme_m1', (1.0, 0.34, 0.01), 4.0), 0.017, (0, 0, 0.022), (0.85, 0.85, 1.8), 16)
    boule(fl, lum('flamme_m2', (1.0, 0.72, 0.18), 6.0), 0.008, (0, -0.010, 0.014), (1, 1, 1.7), 12)
    L = lampe(B, (0, -0.04, zb - 0.01), 0.25, (1.0, 0.55, 0.15))
    # ruban au vent
    rouge = voile_fin('ruban_m', 1.0, 0.85, 0.4)

    def ruban_geo(t):
        v, f = grille(40, 4, lambda u, s: V3((-_ballon_r(0.40) - 0.004 - 0.14 * u + 0.012 * u * math.sin(TAU * t),
                                              -0.03 * u + 0.020 * u * math.sin(u * 9 - TAU * 3 * t),
                                              zb + H * 0.36 - 0.030 * u * u + 0.018 * u * math.sin(u * 7 - TAU * 3 * t + 1) + (s - 0.5) * 0.022 * (1 - 0.6 * u))))
        return v, f
    v, f = ruban_geo(0)
    rub = maille('ruban', v, f, rouge, B, col=[V3((0.75, 0.015, 0.02))] * len(v), alpha=[1.0] * len(v))
    # chaîne d'étincelles sous le ballon
    et = grains(R, lum('poudre_m', (1.0, 0.65, 0.15), 5), 30, 0.0036)
    D[R.name] = dict(B=B, T=T, bras=bras, ancre=ancre, sacs=sacs, fl=fl, L=L, rub=rub, ruban=ruban_geo, et=et, zt=zt)
    return R


def montgolfiere_action(R, n):
    d = D[R.name]
    zt = d['zt']
    monte = lambda t: lisse(0.14, 0.48, t) - lisse(0.66, 0.96, t)
    anime(d['B'], 'location', lambda t: (0.022 * math.sin(TAU * t) * monte(t), 0, zt - 0.030 + 0.135 * monte(t)), n)
    anime(d['B'], 'rotation_euler', lambda t: (0, 0.075 * math.sin(TAU * 2 * t) * monte(t), 0.30 * math.sin(TAU * t)), n)
    feu = lambda t: 0.55 + 1.0 * bosse(0.04, 0.46, t) + 0.12 * math.sin(TAU * 13 * t)
    anime(d['fl'], 'scale', lambda t: (1, 1, feu(t)), n)
    anime(d['L'].data, 'energy', lambda t: 0.22 * feu(t), n)
    salut = lambda t: lisse(0.40, 0.48, t) - lisse(0.80, 0.90, t)
    anime(d['bras'], 'rotation_euler', lambda t: (0, 0.45 * math.sin(TAU * 7 * t) * salut(t), 0), n)
    anime(d['bras'], 'scale', lambda t: [max(0.001, salut(t))] * 3, n)
    anime(d['T'], 'rotation_euler', lambda t: (-0.25 * bosse(0.04, 0.30, t), 0.22 * bosse(0.50, 0.68, t), 0.40 * math.sin(TAU * 2 * t) * salut(t)), n)
    anime(d['ancre'], 'scale', lambda t: (1, 1, 1 + 0.55 * monte(t)), n)
    anime(d['ancre'], 'rotation_euler', lambda t: (0, 0.35 * math.sin(TAU * 3 * t) * monte(t), 0), n)
    # un sac tombe, éclate en poussière d'or
    chute = lambda t: max(0.0, min(1.0, (t - 0.40) / 0.16))
    base = d['sacs'][1].location.copy()
    anime(d['sacs'][1], 'location', lambda t: base + V3((0.035 * chute(t), 0, -0.22 * chute(t) ** 2)), n)
    voir(d['sacs'][1], lambda t: not 0.56 <= t < 0.97, n)
    cle_forme(d['rub'], lambda t: d['ruban'](t)[0], n)
    for i, o in enumerate(d['et']):
        a = i * 2.39996
        age = lambda t, i=i: (t - 0.55 - (i % 5) * 0.01) / 0.22
        anime(o, 'location', lambda t, a=a, age=age, i=i: (0.105 + 0.08 * math.cos(a) * max(0, age(t)) ** 0.5, -0.05 + 0.03 * math.sin(a),
                                                          zt + 0.004 + 0.06 * max(0, math.sin(a)) * max(0, age(t))), n)
        anime(o, 'scale', lambda t, age=age: [max(0.001, 1 - age(t)) if 0 <= age(t) < 1 else 0.001] * 3, n)


entree('p-montgolfiere', montgolfiere, montgolfiere_action, 'La montgolfière a une passagère. Elle vous fait signe.',
       'souffle du brûleur, petit « couic » joyeux', 'la nacelle décolle, un sac de lest éclate en or', 'la chambre sous les combles', pose=0.50, el=9)


# ================================================================ 2. la baleine qui porte un village

def _maison(par, x, y, z, l, h, mats, rz=0.0, nom='m'):
    mur, toits, vitre, k = mats
    M_ = vide(par, (x, y, z), nom)
    M_.rotation_euler = (0, 0, rz)
    boite(M_, mur, (l, l * 0.8, h), (0, 0, h / 2), l * 0.04)
    a, b, c = l * 0.62, l * 0.48, l * 0.55
    v = [V3((-a, -b, h)), V3((a, -b, h)), V3((a, b, h)), V3((-a, b, h)), V3((-a * 0.8, 0, h + c)), V3((a * 0.8, 0, h + c))]
    maille('toit', v, [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4), (0, 3, 2, 1)], toits[k % len(toits)], M_, lisser=False)
    for dx in ((-0.22, 0.22) if l > 0.035 else (0.0,)):
        boite(M_, vitre, (l * 0.17, 0.002, h * 0.34), (dx * l, -l * 0.40 - 0.0008, h * 0.50), 0.0004)
    boite(M_, mur, (l * 0.12, l * 0.12, c * 0.7), (l * 0.28, 0.0, h + c * 0.75), 0.001)
    return M_


def baleine():
    R = O._racine('p_baleine')
    g = random.Random(2)
    orr, ov = or_(), or_vif()
    zt = socle(R, 0.115, 0.035)
    # la tige et le petit nuage qui portent
    tube(R, orr, [(0, 0.01, zt), (0.018, 0.02, zt + 0.06), (-0.004, 0.02, zt + 0.11), (0.0, 0.01, zt + 0.165)], [0.009, 0.006], 40, 12)
    nuage = pbr('nuage_b', (0.45, 0.52, 0.80), 0.95, 0.0, 0.14, Sheen_Weight=0.6)
    sculpte(R, nuage, [('b', (x, y, zt + 0.018 + z), r) for x, y, z, r in ((-0.055, 0, 0, 0.026), (-0.02, -0.012, 0.012, 0.034),
                       (0.024, 0.0, 0.010, 0.032), (0.058, -0.004, -0.002, 0.024), (0.0, 0.022, 0.006, 0.030))], 0.004, 3)
    W = vide(R, (0, 0, zt + 0.240), 'baleine')

    def peau(pt, u, t):
        s = math.sin(t)
        c = V3((0.008, 0.022, 0.115)).lerp(V3((0.015, 0.085, 0.26)), lisse(-0.2, 0.9, s))
        ventre = lisse(-0.15, -0.55, s) * lisse(0.30, 0.50, u)
        raie = 0.5 + 0.5 * math.sin(t * 46)
        c = c.lerp(V3((0.62, 0.66, 0.72)) * (0.55 + 0.45 * raie ** 0.4), ventre)
        return c * (0.85 + 0.3 * noise.noise(pt * 38))
    peau_m = mat_col('peau_bal', 0.28, 0.20, relief=0.0016, ech=130, Coat_Weight=0.6)
    stations = [(-0.250, 0.004, 0.034, 0.004), (-0.215, 0.013, 0.024, 0.014), (-0.160, 0.028, 0.008, 0.032), (-0.080, 0.066, 0.000, 0.062),
                (0.000, 0.086, 0.000, 0.076), (0.080, 0.088, -0.004, 0.072), (0.150, 0.074, -0.010, 0.058), (0.195, 0.050, -0.016, 0.040), (0.222, 0.020, -0.018, 0.018)]
    loft_x(W, peau_m, stations, 120, 90, 'corps_bal', peau)
    # caudale, nageoires
    for s in (-1, 1):
        v, f = grille(20, 10, lambda a, b: V3((-0.244 - 0.075 * a - 0.035 * a * b + 0.052 * b * a * 0.2,
                                               s * (0.004 + 0.120 * a) * (1 - 0.0 * b),
                                               0.034 + 0.040 * a ** 1.3 + (b - 0.5) * 0.002)) + V3(((b - 0.5) * -0.058 * math.sin(PI * min(0.96, a * 0.8 + 0.15)), 0, (b - 0.5) * 0.004)))
        maille('caudale', v, f, peau_m, W, col=[peau(p, 0.1, PI / 2) for p in v])
        tube(W, ov, [v[10 * 21 + i] for i in range(0, 21, 2)], 0.0018, 30, 5)
        N_ = vide(W, (0.055, s * 0.078, -0.035), 'nageoire%d' % (s + 1))
        v, f = grille(20, 10, lambda a, b: V3((-0.105 * a + (b - 0.5) * 0.055 * math.sin(PI * min(0.95, a * 0.85 + 0.12)), s * (0.062 * a), -0.052 * a - 0.006 * math.sin(PI * b))))
        maille('aileron', v, f, peau_m, N_, col=[peau(p, 0.5, 0.2) for p in v])
        tube(N_, ov, [v[0 * 21 + i] for i in range(0, 21, 2)], 0.0018, 30, 5)
        tube(N_, ov, [v[10 * 21 + i] for i in range(0, 21, 2)], 0.0018, 30, 5)
    # yeux, sourire, paupières
    yeux = []
    for s in (-1, 1):
        E = vide(W, (0.150, s * 0.072, -0.002), 'oeil_b%d' % (s + 1))
        boule(E, pbr('blanc_bal', (0.75, 0.72, 0.62), 0.1, 0, 0.18), 0.0135, (0, 0, 0), (1.15, 0.6, 0.9))
        boule(E, pbr('iris_bal', (0.02, 0.01, 0.004), 0.03), 0.0090, (0.002, s * 0.0062, 0), (1, 0.55, 1))
        boule(E, lum('gl_bal', (1, 1, 1), 5), 0.0024, (-0.002, s * 0.0116, 0.0038), seg=8)
        tube(E, peau_m, [(-0.018, s * 0.004, 0.006), (0, s * 0.012, 0.014), (0.018, s * 0.003, 0.007)], [0.002, 0.0046, 0.002], 16, 8)
        yeux.append(E)
        tube(W, ov, [(0.218, s * 0.020, -0.028), (0.185, s * 0.052, -0.036), (0.140, s * 0.070, -0.032), (0.112, s * 0.082, -0.018)], [0.0008, 0.0022, 0.0028], 30, 6)
    # constellations sur le flanc
    et = lum('etoile_bal', (1.0, 0.68, 0.22), 2.4)
    stations_w = [(x, w, c, h) for x, w, c, h in stations]

    def flanc(x, t, s):
        w = O._interp([(x_, w_) for x_, w_, c_, h_ in stations_w], x)
        c = O._interp([(x_, c_) for x_, w_, c_, h_ in stations_w], x)
        h = O._interp([(x_, h_) for x_, w_, c_, h_ in stations_w], x)
        return V3((x, s * (w * math.cos(t) + 0.0015), c + h * math.sin(t)))
    for s in (-1, 1):
        for i in range(24):
            x, t = g.uniform(-0.15, 0.12), g.uniform(-0.05, 0.75)
            o = etoile(W, et, g.uniform(0.0035, 0.0085), flanc(x, t, s), 0.3, 4 if i % 3 else 5)
        for k in range(3):
            x0, t0 = -0.11 + 0.08 * k, 0.15 + 0.12 * (k % 2)
            tube(W, ov, [flanc(x0 + 0.055 * u, t0 + 0.22 * math.sin(u * 5), s) for u in [i / 20 for i in range(21)]], 0.0010, 40, 4)
    # le village sur le dos
    V = vide(W, (0, 0, 0), 'village')
    mur = pbr('mur_v', (0.72, 0.56, 0.36), 0.7, 0.0, 0.12)
    toits = [pbr('toit_v%d' % i, c, 0.5, 0.0, 0.12) for i, c in enumerate(((0.40, 0.035, 0.02), (0.05, 0.12, 0.30), (0.45, 0.16, 0.03)))]
    vitre = lum('vitre_v', (1.0, 0.56, 0.08), 3.2)
    dos = lambda x: O._interp([(x_, c_ + h_) for x_, w_, c_, h_ in stations], x)
    herbe = pbr('pre_v', (0.06, 0.17, 0.015), 0.9, 0.0, 0.10)
    for i in range(110):
        x = g.uniform(-0.105, 0.095)
        y = g.uniform(-0.034, 0.034)
        boule(V, herbe, g.uniform(0.006, 0.011), (x, y, dos(x) - 0.006 - 7 * y * y), (1, 1, 0.7), 10)
    for k, (x, y, l, h, rz) in enumerate(((-0.086, -0.010, 0.028, 0.022, 0.25), (-0.054, -0.024, 0.032, 0.028, -0.1), (-0.020, -0.028, 0.030, 0.024, 0.15),
                                         (0.048, -0.024, 0.036, 0.030, -0.2), (0.082, -0.008, 0.028, 0.022, 0.1), (-0.062, 0.020, 0.030, 0.040, 0.0),
                                         (0.052, 0.024, 0.032, 0.042, 0.2), (-0.015, 0.028, 0.030, 0.034, -0.15), (0.014, -0.010, 0.030, 0.046, 0.05))):
        _maison(V, x, y, dos(x) - 0.012 * (abs(y) > 0.02) - 0.004, l, h, (mur, toits, vitre, k), rz, 'mai%d' % k)
    # le clocher
    zc = dos(0.012) - 0.004
    boite(V, mur, (0.028, 0.028, 0.095), (0.016, 0.014, zc + 0.047), 0.002)
    revol(V, toits[1], [(0.024, 0.0), (0.012, 0.028), (0.0015, 0.062)], 8, 16, 'fleche', pos=(0.016, 0.014, zc + 0.094))
    boule(V, ov, 0.004, (0.016, 0.014, zc + 0.160), seg=10)
    boule(V, vitre, 0.007, (0.016, -0.001, zc + 0.078), (1, 0.25, 1), 12)
    arbre = pbr('arbre_v', (0.07, 0.24, 0.03), 0.9, 0.0, 0.14)
    for x, y in ((-0.108, 0.006), (-0.038, 0.004), (0.104, 0.012), (0.066, -0.002), (-0.072, -0.028), (0.026, -0.034)):
        z = dos(x) - 0.006
        tube(V, pbr('tronc_v', (0.06, 0.025, 0.008), 0.9), [(x, y, z), (x, y, z + 0.024)], 0.0030, 2, 6)
        sculpte(V, arbre, [('b', (x, y, z + 0.032), 0.012), ('b', (x + 0.008, y, z + 0.026), 0.009), ('b', (x - 0.007, y - 0.003, z + 0.028), 0.009)], 0.0028, 1)
    L = lampe(V, (0.0, -0.075, dos(0) + 0.045), 0.05, (1.0, 0.6, 0.2))
    # le jet d'étoiles
    souffle = vide(W, (0.150, 0, dos(0.150) - 0.004), 'souffle')
    jet = []
    mats = [lum('jet_or', (1.0, 0.55, 0.06), 3.0), lum('jet_clair', (1.0, 0.86, 0.45), 3.4), lum('jet_ciel', (0.35, 0.70, 1.0), 2.6)]
    for i in range(70):
        o = etoile(souffle, mats[i % 3], g.uniform(0.004, 0.010) * (1.6 if i % 11 == 0 else 1), (0, 0, 0), 0.35, 4)
        jet.append(o)
    D[R.name] = dict(W=W, jet=jet, yeux=yeux, vitre=vitre, zt=zt)
    return R


def baleine_action(R, n):
    d = D[R.name]
    W, zt = d['W'], d['zt']
    bpy.context.view_layer.update()
    # le corps ondule : tout ce qui lui appartient se courbe avec lui
    objs = [o for o in W.children_recursive if o.type == 'MESH' and o.name.startswith(('corps_bal', 'caudale'))
            or (o.type == 'MESH' and o.parent == W)]
    for o in objs:
        base = [(o.matrix_local @ v.co).copy() for v in o.data.vertices]
        inv = o.matrix_local.inverted()

        def geo(t, base=base, inv=inv):
            return [inv @ (p + V3((0, 0, 0.040 * math.sin(TAU * 2 * t + p.x * 11) * max(0.0, -p.x / 0.28 + 0.12) ** 1.5 * 2.2))) for p in base]
        cle_forme(o, geo, n)
    anime(W, 'location', lambda t: (0, 0, zt + 0.240 + 0.020 * math.sin(TAU * t)), n)
    anime(W, 'rotation_euler', lambda t: (0.05 * math.sin(TAU * t), -0.07 * math.sin(TAU * t + 1.2) - 0.08 * bosse(0.42, 0.72, t), -0.38 + 0.22 * math.sin(TAU * t)), n)
    for o in W.children:
        if o.name.startswith('nageoire'):
            s = 1 if o.location.y > 0 else -1
            anime(o, 'rotation_euler', lambda t, s=s: (s * 0.38 * math.sin(TAU * 2 * t), 0, 0), n)
    clin = lambda t: max(bosse(0.22, 0.30, t), bosse(0.76, 0.82, t))
    for E in d['yeux']:
        anime(E, 'scale', lambda t: (1, 1, max(0.08, 1 - 0.95 * clin(t))), n)
    J.anime_val(J.force_de(d['vitre']), lambda t: 2.4 + 1.6 * bosse(0.44, 0.90, t) + 0.4 * math.sin(TAU * 5 * t), n)
    for i, o in enumerate(d['jet']):
        a = i * 2.39996
        age = lambda t, i=i: (t - 0.40 - (i % 17) * 0.015) / 0.30
        ray = 0.035 + 0.10 * ((i * 0.618) % 1)
        haut = 0.13 + 0.14 * ((i * 0.381) % 1)

        def pos(t, a=a, age=age, ray=ray, haut=haut):
            u = min(1.0, max(0.0, age(t)))
            return (ray * math.cos(a) * u ** 1.5, ray * math.sin(a) * 0.5 * u, haut * math.sin(u * PI * 0.62) + 0.012 * u)
        anime(o, 'location', pos, n)
        anime(o, 'rotation_euler', lambda t, i=i: (0, TAU * t * 2 + i, 0), n)
        anime(o, 'scale', lambda t, age=age: [max(0.001, math.sin(PI * age(t)) ** 0.5) if 0 < age(t) < 1 else 0.001] * 3, n)


entree('p-baleine', baleine, baleine_action, 'La baleine transporte un village. Personne ne s\'est réveillé.',
       'chant grave, clochettes, grand souffle', 'un jet d\'étoiles, les fenêtres brillent', 'le grand escalier', pose=0.62, az=8, el=10)


# ================================================================ 3. le paon d'émail

def paon():
    R = O._racine('p_paon')
    g = random.Random(3)
    orr, ov = or_(), or_vif()
    email = pbr('email_paon', (0.004, 0.035, 0.30), 0.10, 0.35, 0.16, (0.005, 0.05, 0.45), Coat_Weight=1.0)
    vert = pbr('email_vert', (0.002, 0.18, 0.13), 0.14, 0.45, 0.12, (0.0, 0.25, 0.2), Coat_Weight=1.0)
    rouge = pbr('email_rouge', (0.18, 0.008, 0.012), 0.14, 0.2, 0.05, Coat_Weight=1.0)
    zt = socle(R, 0.135, 0.030)
    revol(R, rouge, [(0.110, zt), (0.092, zt + 0.018), (0.100, zt + 0.050), (0.072, zt + 0.064), (0.001, zt + 0.066)], 72, 30, 'tambour')
    for rr, z in ((0.109, zt + 0.003), (0.098, zt + 0.048), (0.073, zt + 0.064)):
        O._anneau(R, orr, rr, 0.007, 0.006, (0, 0, z), seg=72)
    roues = []
    for i, (x, r) in enumerate(((-0.030, 0.018), (0.012, 0.024), (0.046, 0.015))):
        w = vide(R, (x, -0.101, zt + 0.026), 'roue%d' % i)
        O._anneau(w, ov, r * 0.8, r * 0.22, 0.004, (0, 0, 0), (PI / 2, 0, 0), 32)
        for k in range(12):
            a = TAU * k / 12
            boite(w, ov, (r * 0.26, 0.004, r * 0.26), (r * math.cos(a), 0, r * math.sin(a)), 0.0006, (0, -a, 0))
        for k in range(4):
            a = TAU * k / 4
            tube(w, ov, [(0, 0, 0), (r * 0.75 * math.cos(a), 0, r * 0.75 * math.sin(a))], 0.0018, 2, 5)
        roues.append(w)
    z0 = zt + 0.066
    # pattes
    for s in (-1, 1):
        x = s * 0.026
        tube(R, orr, [(x, -0.030, z0), (x * 1.05, -0.008, z0 + 0.040), (x * 0.8, -0.024, z0 + 0.082)], [0.0050, 0.0060, 0.0080], 20, 8)
        boule(R, ov, 0.009, (x * 1.05, -0.008, z0 + 0.040), seg=12)
        for a in (-0.5, 0.0, 0.5, PI):
            tube(R, orr, [(x, -0.030, z0 + 0.003), (x + 0.020 * math.sin(a), -0.030 - 0.022 * math.cos(a), z0 + 0.002)], [0.004, 0.0015], 4, 6)
    # corps, col, tête : de trois quarts
    C = vide(R, (0, -0.025, z0 + 0.100), 'corps_p')
    C.rotation_euler = (0, 0, 0)
    sculpte(C, email, [('b', (0, 0, 0), 0.048, (0.92, 1.05, 0.95)), ('m', [(0, -0.020, 0.010), (0, -0.046, 0.044)], [0.034, 0.022])], 0.0032, 3)
    cou = vide(C, (0, -0.040, 0.035), 'cou_p')
    sculpte(cou, email, [('m', [(0, 0, 0), (0, -0.016, 0.040), (0, -0.002, 0.082), (0, -0.012, 0.110)], [0.024, 0.014, 0.011, 0.012])], 0.0024, 2)
    # écailles d'or sur le poitrail et le col
    for j in range(13):
        u = j / 12
        p = V3((0, -0.016 * math.sin(PI * min(1, u * 1.6)) + 0.006 * u, 0.006 + 0.095 * u))
        r = 0.024 - 0.012 * min(1, u * 1.5)
        for k in range(-3, 4):
            a = k * 0.42 + (j % 2) * 0.21
            q = p + V3((r * math.sin(a), -r * math.cos(a), 0))
            O._anneau(cou, vert if (j + k) % 3 else ov, 0.0052, 0.0013, 0.0013, q, (PI / 2, 0, a), 10)
    T = vide(cou, (0, -0.014, 0.118), 'tete_p')
    sculpte(T, email, [('b', (0, 0, 0), 0.019, (0.92, 1.05, 0.95)), ('b', (0, -0.012, -0.004), 0.012)], 0.0018, 2)
    tube(T, ov, [(0, -0.020, -0.002), (0, -0.036, -0.008), (0, -0.046, -0.019)], [0.0078, 0.0045, 0.0004], 16, 10, aplati=0.8)
    yeux_t = []
    for s in (-1, 1):
        tube(T, pbr('blanc_paon', (0.9, 0.85, 0.72), 0.2, 0, 0.18), [(s * 0.012, -0.018, 0.008), (s * 0.018, -0.006, 0.011), (s * 0.014, 0.008, 0.007)], [0.0008, 0.0030, 0.0008], 12, 6)
        E = vide(T, (s * 0.0155, -0.0095, 0.002), 'oeil_pa%d' % (s + 1))
        boule(E, pbr('oeil_paon', (1.0, 0.55, 0.02), 0.05, 0.3, 0.6, Coat_Weight=1.0), 0.0056, (0, 0, 0), seg=16)
        boule(E, pbr('pup_paon', (0.002, 0.001, 0.0), 0.03), 0.0031, (s * 0.0036, -0.0028, 0), seg=12)
        boule(E, lum('gl_paon', (1, 1, 1), 6), 0.0011, (s * 0.0046, -0.0052, 0.0022), seg=8)
    for k in range(5):
        a = (k - 2) * 0.33
        p1 = V3((0.026 * math.sin(a), 0.004, 0.016 + 0.028 * math.cos(a)))
        tube(T, orr, [(0, 0.002, 0.016), p1], 0.0011, 4, 5)
        boule(T, pbr('perle_paon', (0.0, 0.3, 0.6), 0.05, 0.4, 0.8, (0.05, 0.6, 1.0)), 0.0046, p1, seg=12)
    # ailes émaillées
    ailes = []
    for s in (-1, 1):
        A = vide(C, (s * 0.043, -0.008, 0.012), 'aile%d' % (s + 1))
        for i in range(9):
            u = i / 8
            base = (s * 0.002 * (i % 2), -0.012 + 0.004 * i, 0.014 - 0.020 * u)
            bout = (s * 0.012, 0.030 + 0.058 * (1 - 0.4 * abs(u - 0.4)), 0.022 - 0.066 * u)
            feuille(A, ov if i % 3 == 0 else (vert if i % 3 == 1 else rouge), base, bout, 0.0105, (s, 0, 0), 0.25)
            tube(A, orr, [base, ((base[0] + bout[0]) / 2 + s * 0.006, (base[1] + bout[1]) / 2, (base[2] + bout[2]) / 2), bout], [0.0016, 0.0006], 10, 5)
        boule(A, ov, 0.011, (s * 0.003, -0.006, 0.006), (0.6, 1, 1), 14)
        ailes.append(A)
    # la roue : trois rangs de plumes à ocelles
    centre = V3((0, 0.030, z0 + 0.115))
    F = vide(R, centre, 'roue_paon')
    filet = pbr('vert_plume', (0.004, 0.20, 0.11), 0.22, 0.6, 0.12, (0.0, 0.28, 0.14), Coat_Weight=0.6)
    teal = pbr('teal_plume', (0.0, 0.30, 0.34), 0.15, 0.4, 0.25, (0.0, 0.45, 0.5), Coat_Weight=1.0)
    plumes, ocelles = [], []
    for rang, (nb, lg, larg, dy) in enumerate(((13, 0.285, 0.030, 0.012), (12, 0.210, 0.028, 0.006), (9, 0.140, 0.025, 0.0))):
        for i in range(nb):
            u = i / (nb - 1)
            P = vide(F, (0, dy, 0), 'plume%d_%d' % (rang, i))
            feuille(P, filet, (0, 0.001, 0.035), (0, 0.001, lg), larg, (0, -1, 0), 0.22)
            for s in (-1, 1):
                tube(P, ov, [(s * larg * math.sin(PI * min(0.97, a * 0.94 + 0.03)) ** 0.8, -larg * 0.22 * (1 + math.sin(PI * a)), 0.035 + (lg - 0.035) * a)
                             for a in [k / 14 for k in range(15)]], 0.0017, 28, 5)
                for k in range(6):
                    a = 0.10 + 0.09 * k
                    tube(P, ov, [(0, -0.009, 0.035 + (lg - 0.035) * a), (s * larg * 0.82 * math.sin(PI * (a + 0.08)) ** 0.8, -0.012, 0.035 + (lg - 0.035) * (a + 0.13))], [0.0012, 0.0004], 6, 4)
            tube(P, ov, [(0, -0.002, 0.0), (0, -0.010, lg * 0.80)], [0.0030, 0.0016], 8, 6)
            E = vide(P, (0, -0.013, lg - larg * 1.35), 'ocelle%d_%d' % (rang, i))
            boule(E, ov, larg * 0.74, (0, 0.002, 0), (0.92, 0.22, 1.10), 20)
            boule(E, teal, larg * 0.58, (0, -0.002, -0.001), (0.92, 0.26, 1.06), 20)
            Y = vide(E, (0, -0.007, -0.002), 'yeux_o%d_%d' % (rang, i))
            m = pbr('cabochon%d_%d' % (rang, i), (0.002, 0.012, 0.28), 0.03, 0.4, 0.22, (0.005, 0.07, 1.0), Coat_Weight=1.0)
            boule(Y, m, larg * 0.36, (0, 0, 0), (0.92, 0.55, 1.0), 20)
            boule(Y, lum('gl_oc', (1, 1, 1), 4), larg * 0.07, (-larg * 0.13, -larg * 0.22, larg * 0.14), seg=8)
            plumes.append((P, rang, u))
            ocelles.append((E, Y, m, rang, u))
    D[R.name] = dict(plumes=plumes, ocelles=ocelles, roues=roues, cou=cou, T=T, ailes=ailes, F=F, C=C, yeux=yeux_t)
    R.rotation_euler = (0, 0, 0)
    return R


def paon_action(R, n):
    d = D[R.name]
    ouvre = lambda t: 0.06 + 0.94 * (lisse(0.08, 0.34, t) - lisse(0.80, 0.97, t))
    for P, rang, u in d['plumes']:
        maxi = (2.15, 2.0, 1.80)[rang]
        anime(P, 'rotation_euler', lambda t, u=u, maxi=maxi, rang=rang: (-0.06 * (1 - ouvre(t)), (u - 0.5) * 2 * maxi * ouvre(t)
                                                                         + 0.014 * math.sin(TAU * 14 * t + u * 9) * bosse(0.50, 0.62, t), 0), n)
        anime(P, 'scale', lambda t: [0.62 + 0.38 * ouvre(t)] * 3, n)
    cligne = lambda t: max(bosse(0.58, 0.66, t), bosse(0.70, 0.76, t))
    for E, Y, m, rang, u in d['ocelles']:
        retard = abs(u - 0.5) * 0.18 + rang * 0.04
        s = m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']
        J.anime_val(s, lambda t, retard=retard: 0.18 + 1.5 * bosse(0.24 + retard, 0.52 + retard, t) + 0.35 * bosse(0.58, 0.80, t), n)
        anime(Y, 'scale', lambda t: (1, 1, max(0.06, 1 - 0.96 * cligne(t))), n)
    anime(d['cou'], 'rotation_euler', lambda t: (-0.14 * bosse(0.12, 0.40, t) + 0.10 * bosse(0.84, 0.98, t), 0, 0.42 * bosse(0.36, 0.72, t)), n)
    anime(d['T'], 'rotation_euler', lambda t: (0.10 * math.sin(TAU * 3 * t), 0.20 * bosse(0.44, 0.70, t), 0.25 * bosse(0.48, 0.80, t)), n)
    for A in d['ailes']:
        s = 1 if A.location.x > 0 else -1
        anime(A, 'rotation_euler', lambda t, s=s: (0, -s * 0.5 * abs(math.sin(TAU * 4 * t)) * bosse(0.06, 0.34, t), s * 0.35 * bosse(0.06, 0.34, t)), n)
    for i, w in enumerate(d['roues']):
        anime(w, 'rotation_euler', lambda t, i=i: (0, (1 if i % 2 else -1) * TAU * t * (2 - (i == 1)), 0), n)
    for E in d['yeux']:
        anime(E, 'scale', lambda t: (1, 1, max(0.1, 1 - 0.9 * bosse(0.90, 0.95, t))), n)


entree('p-paon', paon, paon_action, 'Le paon d\'émail fait la roue. Puis ses cent yeux clignent.',
       'remontoir, éventail de métal, un « tic » tous ensemble', 'les ocelles s\'allument en vague et clignent', 'le cabinet des automates',
       pose=0.46, az=10, el=8, marge=1.08)


# ================================================================ 4. la valise qui déplie une ville

def valise():
    R = O._racine('p_valise')
    g = random.Random(4)
    orr = or_()
    cuir = pbr('cuir_v', (0.20, 0.055, 0.015), 0.45, 0.0, 0.03, Coat_Weight=0.3)
    nt = cuir.node_tree
    br = nt.nodes.new('ShaderNodeTexNoise')
    br.inputs['Scale'].default_value, br.inputs['Detail'].default_value = 60, 8
    nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Object'], br.inputs['Vector'])
    nt.links.new(M._rampe(nt, br.outputs['Fac'], ((0.38, (0.065, 0.018, 0.006)), (0.62, (0.27, 0.085, 0.022)))), nt.nodes['Principled BSDF'].inputs['Base Color'])
    M._relief(nt, nt.nodes['Principled BSDF'], br.outputs['Fac'], 0.6, 0.003)
    fil = pbr('couture', (0.85, 0.62, 0.30), 0.6, 0.0, 0.15)
    doublure = pbr('doublure_v', (0.012, 0.018, 0.075), 0.8, 0.0, 0.25, (0.012, 0.02, 0.10), Sheen_Weight=0.6)
    L_, P_, H_ = 0.46, 0.26, 0.100

    def coins(par, z0, z1, y0, y1):
        for x in (-L_ / 2 + 0.012, L_ / 2 - 0.012):
            for y in (y0, y1):
                for z in (z0, z1):
                    boule(par, orr, 0.018, (x, y, z), (1, 1, 1), 16)
    # la caisse
    boite(R, cuir, (L_, P_, 0.018), (0, 0, 0.022), 0.006)
    for y in (-P_ / 2 + 0.009, P_ / 2 - 0.009):
        boite(R, cuir, (L_, 0.018, H_), (0, y, 0.022 + H_ / 2), 0.007)
    for x in (-L_ / 2 + 0.009, L_ / 2 - 0.009):
        boite(R, cuir, (0.018, P_ - 0.02, H_), (x, 0, 0.022 + H_ / 2), 0.007)
    coins(R, 0.028, H_ + 0.012, -P_ / 2 + 0.008, P_ / 2 - 0.008)
    boite(R, doublure, (L_ - 0.036, P_ - 0.036, 0.066), (0, 0, 0.065), 0.0)
    for x in (-0.125, 0.125):
        boite(R, orr, (0.045, 0.006, 0.040), (x, -P_ / 2 - 0.002, 0.082), 0.004)
        boule(R, pbr('trou_v', (0.002, 0.001, 0.0), 0.9), 0.0055, (x, -P_ / 2 - 0.006, 0.078), (1, 0.4, 1.5), 12)
    tube(R, cuir, [(-0.060, -P_ / 2 - 0.004, 0.072), (-0.045, -P_ / 2 - 0.038, 0.060), (0.045, -P_ / 2 - 0.038, 0.060), (0.060, -P_ / 2 - 0.004, 0.072)], 0.012, 40, 12)
    for x in (-0.060, 0.060):
        boule(R, orr, 0.014, (x, -P_ / 2 - 0.004, 0.072), seg=14)
    for z in (0.038, H_ + 0.006):
        for i in range(44):
            x = -L_ / 2 + 0.02 + (L_ - 0.04) * i / 43
            tube(R, fil, [(x, -P_ / 2 - 0.0012, z), (x + 0.006, -P_ / 2 - 0.0012, z)], 0.0012, 2, 4)
    for x in (-0.16, 0.16):
        boule(R, orr, 0.016, (x, -P_ / 2 + 0.03, 0.008), (1.4, 1, 0.7), 12)
    # le couvercle, charnière derrière
    V = vide(R, (0, P_ / 2 - 0.009, 0.022 + H_), 'couvercle_v')
    boite(V, cuir, (L_, P_, 0.022), (0, -P_ / 2 + 0.009, 0.014), 0.007)
    boite(V, doublure, (L_ - 0.036, P_ - 0.036, 0.004), (0, -P_ / 2 + 0.009, 0.001), 0.0)
    for x in (-L_ / 2 + 0.014, L_ / 2 - 0.014):
        for y in (-P_ + 0.022, -0.004):
            boule(V, orr, 0.017, (x, y, 0.014), seg=14)
    for x in (-0.125, 0.125):
        boite(V, orr, (0.030, 0.010, 0.026), (x, -P_ + 0.006, 0.010), 0.003)
    # le ciel peint dans le couvercle (il se dresse avec lui)
    ciel = vide(V, (0, -P_ / 2 + 0.009, -0.0035), 'ciel')
    for i in range(46):
        etoile(ciel, lum('et_v', (1.0, 0.70, 0.22), 2.6), g.uniform(0.0025, 0.0075), (g.uniform(-0.205, 0.205), g.uniform(-0.105, 0.095), 0), 0.25, 4).rotation_euler = (PI / 2, 0, 0)
    # la ville : des découpes de papier qui se relèvent rang après rang
    def papier(nom, fichier, lueur, teinte):
        return image_mat(nom, fichier, lueur, 0.8, True, teinte)
    rangs = []
    specs = ((0.078, 'p-ville.png', 0.41, 0.285, (0.0, 1.0), (0.0, 1.0), 0.16, (0.95, 0.42, 0.14)),
             (0.028, 'p-ville.png', 0.36, 0.150, (0.95, 0.05), (0.0, 0.62), 0.38, (1.0, 0.86, 0.58)),
             (-0.032, 'p-arbres.png', 0.40, 0.115, (0.0, 1.0), (0.17, 0.83), 0.20, (0.22, 0.52, 0.50)),
             (-0.082, 'p-arbres.png', 0.40, 0.070, (1.0, 0.0), (0.17, 0.58), 0.42, (1.0, 0.70, 0.62)))
    for i, (y, fich, larg, haut, u, vv, lu, teinte) in enumerate(specs):
        P = vide(R, (0, y, (0.098, 0.100, 0.100, 0.103)[i]), 'rang%d' % i)
        panneau(P, papier('papier%d' % i, fich, lu, teinte), larg, haut, u, vv, 'decoupe', 0.012)
        tube(P, pbr('pli%d' % i, (0.85, 0.70, 0.45), 0.8, 0, 0.35), [(-larg / 2, 0.012, 0), (0, 0, 0), (larg / 2, 0.012, 0)], 0.0028, 24, 6)
        rangs.append(P)
    lampes = [lampe(R, (x, y, 0.062), 0.14, (1.0, 0.55, 0.15)) for x, y in ((-0.12, 0.055), (0.12, 0.055), (0.0, 0.002), (0.0, -0.055))]
    # un petit train de lanternes sur un pont et des oiseaux de papier
    blanc = pbr('oiseau_p', (0.92, 0.85, 0.70), 0.8, 0.0, 0.45, (1.0, 0.85, 0.55))
    oiseaux = []
    for i in range(7):
        B = vide(R, (0, 0, 0.1), 'oiseau%d' % i)
        corps = [V3((0.018, 0, 0)), V3((-0.016, 0, 0.002)), V3((-0.002, 0, -0.008))]
        maille('c', corps, [(0, 1, 2)], blanc, B, lisser=False)
        ails = []
        for s in (-1, 1):
            A = vide(B, (0, 0, 0), 'a%d' % (s + 1))
            maille('a', [V3((0.008, 0, 0)), V3((-0.008, 0, 0)), V3((-0.012, s * 0.028, 0.004))], [(0, 1, 2)], blanc, A, lisser=False)
            ails.append((A, s))
        oiseaux.append((B, ails))
    D[R.name] = dict(V=V, rangs=rangs, lampes=lampes, oiseaux=oiseaux)
    return R


def valise_action(R, n):
    d = D[R.name]
    ouv = lambda t: 0.04 * bosse(0.02, 0.10, t) + (lisse(0.08, 0.30, t) - lisse(0.84, 0.98, t))
    anime(d['V'], 'rotation_euler', lambda t: (-1.72 * ouv(t), 0, 0), n)
    for i, P in enumerate(d['rangs']):
        k = i * 0.055
        dresse = lambda t, k=k: lisse(0.18 + k, 0.34 + k, t) - lisse(0.72 - k * 0.5, 0.86 - k * 0.4, t)
        ress = lambda t, k=k: 0.14 * math.sin(max(0, t - 0.34 - k) * 40) * math.exp(-max(0, t - 0.34 - k) * 16) * (t > 0.34 + k)
        anime(P, 'rotation_euler', lambda t, dresse=dresse, ress=ress: (-1.52 * (1 - dresse(t)) + ress(t), 0, 0), n)
        voir(P, lambda t, dresse=dresse: dresse(t) > 0.01, n)
    for i, L in enumerate(d['lampes']):
        anime(L.data, 'energy', lambda t, i=i: 0.004 + 0.09 * (lisse(0.28 + i * 0.04, 0.42 + i * 0.04, t) - lisse(0.76, 0.90, t)), n)
    for i, (B, ails) in enumerate(d['oiseaux']):
        ph = i / len(d['oiseaux'])
        vis = lambda t: 0.40 < t < 0.80
        vol = lambda t, ph=ph: (t - 0.40) / 0.40

        def pos(t, ph=ph, i=i, vol=vol):
            u = min(1, max(0, vol(t)))
            a = TAU * (ph + u * 0.9) + PI
            r = 0.04 + 0.21 * math.sin(PI * u) ** 0.5
            return (r * math.cos(a), r * math.sin(a) * 0.45 - 0.01, 0.12 + 0.28 * math.sin(PI * u) + 0.03 * math.sin(a * 2 + i))
        anime(B, 'location', pos, n)
        anime(B, 'rotation_euler', lambda t, ph=ph, vol=vol: (0, 0, TAU * (ph + vol(t) * 0.9) + PI + PI / 2), n)
        anime(B, 'scale', lambda t, vol=vol: [max(0.001, math.sin(PI * min(1, max(0, vol(t)))) ** 0.5)] * 3, n)
        for A, s in ails:
            anime(A, 'rotation_euler', lambda t, s=s, i=i: (s * 0.8 * math.sin(TAU * 9 * t + i), 0, 0), n)


entree('p-valise', valise, valise_action, 'La valise n\'a jamais voyagé : il y a une ville dedans.',
       'fermoirs, papier qui se déplie, cloches minuscules', 'la ville de papier se relève et s\'éclaire, des oiseaux s\'envolent', 'la malle du grenier',
       pose=0.60, az=14, el=24, marge=1.05)
