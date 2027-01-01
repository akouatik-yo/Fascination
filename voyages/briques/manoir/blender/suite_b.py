"""Objets neufs (b) : le château au petit dragon, le lit et son rêve, les gobelets de la grenouille, les champignons."""
from suite_outils import *
from suite_outils import _nv, _maths, _longueur


# ================================================================ 5. le château de bois peint

def chateau():
    R = O._racine('p_chateau')
    g = random.Random(5)
    orr, ov = or_(), or_vif()
    zt = socle(R, 0.215, 0.028)

    def peint(nom, c, emis=0.05):
        m = J.grenu('p_ch_' + nom, c, 0.45, 0.35, 140, Coat_Weight=0.25, Emission_Color=(*c, 1), Emission_Strength=emis)
        return m
    creme = peint('creme', (0.72, 0.50, 0.24), 0.07)
    bleu = peint('bleu', (0.018, 0.085, 0.27), 0.12)
    rouge = peint('rouge', (0.38, 0.018, 0.012), 0.08)
    ocre = peint('ocre', (0.62, 0.27, 0.015), 0.08)
    ombre = pbr('creux', (0.008, 0.004, 0.002), 0.9)
    vitre = lum('vitre_ch', (1.0, 0.52, 0.05), 3.0)
    roc = [pbr('roc%d' % i, c, 0.85, 0.0, 0.04) for i, c in enumerate(((0.28, 0.21, 0.15), (0.38, 0.30, 0.21), (0.18, 0.15, 0.13)))]
    # la butte de pierres
    for i in range(150):
        a = g.uniform(0, TAU)
        r = g.uniform(0.105, 0.185)
        if -PI / 2 - 0.35 < ((a + PI) % TAU) - PI < -PI / 2 + 0.35:
            continue
        o = boule(R, roc[i % 3], g.uniform(0.016, 0.030), (r * math.cos(a), r * math.sin(a) * 0.85, zt + g.uniform(0.002, 0.030) * (1.6 - r / 0.15)), (1.2, 1, 0.75), 8)
        o.data.shade_flat()
    revol(R, roc[2], [(0.155, zt), (0.140, zt + 0.030), (0.120, zt + 0.040), (0.001, zt + 0.042)], 48, 10, 'butte', pos=(0, 0, 0))
    z0 = zt + 0.040

    def fenetre(par, x, y, z, l, h, rz=0.0):
        F = vide(par, (x, y, z), 'fen')
        F.rotation_euler = (0, 0, rz)
        boite(F, ombre, (l * 1.5, 0.004, h * 1.25), (0, 0.001, 0), 0.001)
        boite(F, vitre, (l, 0.003, h), (0, -0.0022, 0), l * 0.3)
        boite(F, creme, (0.0018, 0.003, h), (0, -0.0045, 0), 0.0003)
        boite(F, creme, (l, 0.003, 0.0018), (0, -0.0045, h * 0.1), 0.0003)
        boite(F, creme, (l * 1.8, 0.010, 0.005), (0, -0.002, -h * 0.66), 0.001)

    def creneaux(par, pts, mat, h=0.020):
        for a, b in zip(pts, pts[1:]):
            d = b - a
            nb = max(2, int(d.length / 0.022))
            for i in range(nb):
                q = a + d * ((i + 0.5) / nb)
                boite(par, mat, (0.013, 0.013, h), q + V3((0, 0, h / 2)), 0.0015, (0, 0, math.atan2(d.y, d.x)))

    def planches(par, x0, x1, y, z0_, z1_, mat, filet=None):
        nb = int((x1 - x0) / 0.020)
        for i in range(nb):
            w = (x1 - x0) / nb
            boite(par, mat, (w * 0.92, 0.010, z1_ - z0_), (x0 + w * (i + 0.5), y, (z0_ + z1_) / 2), 0.002)
    # courtines : devant de part et d'autre de la porte, côtés et fond
    H1 = 0.105
    for x0, x1 in ((-0.105, -0.038), (0.038, 0.105)):
        planches(R, x0, x1, -0.080, z0, z0 + H1, bleu)
        boite(R, creme, (x1 - x0 + 0.004, 0.018, 0.010), ((x0 + x1) / 2, -0.080, z0 + H1), 0.002)
        creneaux(R, [V3((x0, -0.080, z0 + H1)), V3((x1, -0.080, z0 + H1))], creme)
    for s in (-1, 1):
        boite(R, rouge, (0.012, 0.16, H1), (s * 0.108, 0.0, z0 + H1 / 2), 0.002)
        creneaux(R, [V3((s * 0.108, -0.07, z0 + H1)), V3((s * 0.108, 0.07, z0 + H1))], creme)
    boite(R, bleu, (0.21, 0.012, H1), (0, 0.080, z0 + H1 / 2), 0.002)
    # le portail : arche de claveaux, herse, porte éclairée
    boite(R, vitre, (0.062, 0.003, 0.072), (0, -0.050, z0 + 0.036), 0.020)
    boite(R, creme, (0.084, 0.014, 0.024), (0, -0.082, z0 + 0.098), 0.002)
    for i in range(11):
        q = PI * i / 10
        boite(R, creme, (0.016, 0.022, 0.014), (0.040 * math.cos(q), -0.085, z0 + 0.052 + 0.036 * math.sin(q)), 0.0025, (0, PI / 2 - q, 0))
    for s in (-1, 1):
        boite(R, creme, (0.015, 0.022, 0.054), (s * 0.040, -0.085, z0 + 0.027), 0.0025)
    herse = vide(R, (0, -0.073, z0), 'herse')
    for i in range(5):
        x = -0.026 + 0.013 * i
        tube(herse, pbr('fer_ch', (0.06, 0.05, 0.05), 0.35, 1.0), [(x, 0, 0.004), (x, 0, 0.080)], 0.0022, 2, 6)
    for k in range(3):
        tube(herse, pbr('fer_ch2', (0.06, 0.05, 0.05), 0.35, 1.0), [(-0.030, 0, 0.020 + 0.024 * k), (0.030, 0, 0.020 + 0.024 * k)], 0.0022, 2, 6)
    # le pont-levis et ses chaînes
    pont = vide(R, (0, -0.094, z0 + 0.002), 'pont')
    bp = J.bois_vrai('p_pont', (0.030, 0.012, 0.003), (0.27, 0.12, 0.035), 'y', 7, 0.5, 0.6, False)
    for i in range(5):
        boite(pont, bp, (0.0125, 0.105, 0.008), (-0.026 + 0.013 * i, -0.0525, 0), 0.0012)
    for y in (-0.018, -0.088):
        boite(pont, pbr('fer_ch3', (0.08, 0.07, 0.06), 0.35, 1.0), (0.070, 0.008, 0.004), (0, y, 0.0055), 0.001)
    chaines = [(s, vide(R, (s * 0.030, -0.092, z0 + 0.100), 'chaine%d' % (s + 1))) for s in (-1, 1)]
    for s, C in chaines:
        tube(C, pbr('maille_ch', (0.45, 0.36, 0.22), 0.3, 1.0, 0.04), [(0, 0, 0), (0, 0, -1.0)], 0.0019, 2, 5)
    # la lampe du passage
    lampe(R, (0, -0.066, z0 + 0.062), 0.05, (1.0, 0.55, 0.12))
    # les tours

    def tour_(x, y, r, h, mat, toit, nom, pointe=0.075):
        T = vide(R, (x, y, z0), nom)
        revol(T, mat, [(r * 1.18, 0.0), (r, 0.022), (r, h - 0.014), (r * 1.20, h)], 48, 20, 'fut')
        O._anneau(T, creme, r * 1.19, 0.007, 0.008, (0, 0, h), seg=48)
        O._anneau(T, ov, r * 1.04, 0.0035, 0.0035, (0, 0, h * 0.62), seg=48)
        # toit de tuiles
        if toit:
            nb = 9
            for k in range(nb):
                u = k / nb
                rr = r * 1.34 * (1 - u) + 0.002
                z = h + 0.004 + pointe * u
                nt = max(6, int(rr * 420))
                for i in range(nt):
                    a = TAU * (i + 0.5 * (k % 2)) / nt
                    boite(T, toit, (TAU * rr / nt * 0.92, 0.0045, pointe / nb * 1.55), (rr * 0.93 * math.cos(a), rr * 0.93 * math.sin(a), z + pointe / nb * 0.6), 0.0018,
                          (math.atan2(r * 1.34, pointe), 0, a + PI / 2))
            revol(T, toit, [(r * 1.22, h), (0.0015, h + pointe)], 32, 8, 'cone')
            boule(T, ov, 0.0055, (0, 0, h + pointe + 0.006), seg=10)
        a = -PI / 2
        fenetre(T, r * math.cos(a), r * math.sin(a), h * 0.72, 0.010 if r < 0.035 else 0.013, 0.022, 0)
        if h > 0.16:
            fenetre(T, r * math.cos(a) * 1.0, r * math.sin(a), h * 0.42, 0.010, 0.017, 0)
        return T
    tour_(-0.118, -0.068, 0.032, 0.160, creme, rouge, 'tour_ag')
    tour_(0.118, -0.068, 0.032, 0.160, bleu, ocre, 'tour_ad')
    tour_(-0.100, 0.066, 0.032, 0.240, ocre, bleu, 'tour_fg', 0.085)
    tour_(0.112, 0.066, 0.030, 0.205, creme, rouge, 'tour_fd')
    # le donjon, sans toit : c'est là qu'il habite
    D_ = tour_(0.006, 0.048, 0.050, 0.235, rouge, None, 'donjon')
    creneaux(R, [V3((0.006 + 0.052 * math.cos(a), 0.048 + 0.052 * math.sin(a), z0 + 0.235)) for a in [TAU * i / 8 for i in range(9)]], creme)
    fenetre(D_, -0.022, -0.046, 0.170, 0.013, 0.024, -0.45)
    fenetre(D_, 0.022, -0.046, 0.170, 0.013, 0.024, 0.45)
    # bannières, lierre
    for s in (-1, 1):
        B = vide(R, (s * 0.070, -0.0885, z0 + 0.094), 'banniere%d' % (s + 1))
        maille('toile_b', [V3((-0.017, 0, 0)), V3((0.017, 0, 0)), V3((0.017, 0, -0.055)), V3((0, 0, -0.043)), V3((-0.017, 0, -0.055))],
               [(0, 1, 2, 3, 4)], rouge, B, lisser=False)
        etoile(B, ov, 0.010, (0, -0.002, -0.022), 0.25)
        tube(B, orr, [(-0.021, 0, 0.001), (0.021, 0, 0.001)], 0.0030, 2, 6)
    lierre = pbr('lierre', (0.035, 0.17, 0.02), 0.5, 0.0, 0.14)
    for i in range(110):
        u = g.random()
        x = -0.118 + 0.030 * math.sin(u * 7) + g.gauss(0, 0.010)
        boule(R, lierre, g.uniform(0.004, 0.0085), (x, -0.103 + g.uniform(-0.002, 0.004), z0 + u * 0.100), (1, 0.4, 0.8), 8)
    # le dragon du donjon
    dr = vide(R, (0.006, 0.048, z0 + 0.238), 'dragon')
    peau = pbr('dragon_v', (0.035, 0.30, 0.045), 0.35, 0.0, 0.14, Coat_Weight=0.5)
    ventre = pbr('dragon_j', (0.75, 0.62, 0.14), 0.45, 0.0, 0.14)
    sculpte(dr, peau, [('m', [(0, 0.004, -0.030), (0, -0.002, 0.020), (0, -0.012, 0.050)], [0.028, 0.019, 0.017])], 0.0026, 2)
    for k in range(5):
        boule(dr, ventre, 0.0085, (0, -0.022 + 0.002 * k - 0.001 * k * k, -0.012 + 0.013 * k), (1.6, 0.55, 0.65), 12)
    T = vide(dr, (0, -0.016, 0.066), 'tete_d')
    sculpte(T, peau, [('b', (0, 0, 0), 0.028, (1.05, 0.95, 0.95)), ('m', [(0, -0.015, -0.006), (0, -0.046, -0.012)], [0.020, 0.013]),
                      ('b', (-0.016, -0.006, 0.018), 0.012), ('b', (0.016, -0.006, 0.018), 0.012)], 0.0023, 2)
    yeux = []
    for s in (-1, 1):
        boule(T, pbr('narine', (0.005, 0.02, 0.003), 0.6), 0.0033, (s * 0.0065, -0.0575, -0.008))
        tube(T, ventre, [(s * 0.012, 0.010, 0.024), (s * 0.022, 0.022, 0.040), (s * 0.028, 0.034, 0.046)], [0.0055, 0.0003], 12, 8)
        feuille(T, ventre, (s * 0.024, 0.004, 0.0), (s * 0.052, 0.016, 0.006), 0.010, (0, -1, 0), 0.3)
        E = vide(T, (s * 0.0165, -0.0205, 0.017), 'oeil_d%d' % (s + 1))
        boule(E, pbr('iris_d', (1.0, 0.65, 0.02), 0.05, 0.3, 0.55, Coat_Weight=1.0), 0.0092, (0, 0, 0))
        boule(E, pbr('pup_d', (0.002, 0.001, 0.0), 0.03), 0.0055, (0, -0.0062, 0), (0.6, 0.5, 1.15))
        boule(E, lum('gl_d', (1, 1, 1), 5), 0.0018, (-0.0030, -0.0092, 0.0032), seg=8)
        yeux.append(E)
        A = vide(dr, (s * 0.018, 0.008, 0.030), 'aile_d%d' % (s + 1))
        bouts = [(s * 0.075, 0.006, 0.050), (s * 0.078, 0.010, 0.018), (s * 0.060, 0.012, -0.008)]
        pts = [V3((0, 0, 0)), V3((s * 0.030, 0, 0.044))] + [V3(b) for b in bouts]
        maille('voilure', pts + [V3((s * 0.020, 0.004, -0.010))], [(0, 1, 2), (0, 2, 3), (0, 3, 4), (0, 4, 5)],
               pbr('aile_dm', (0.06, 0.45, 0.16), 0.5, 0.0, 0.22), A, lisser=False)
        tube(A, peau, [pts[0], pts[1], pts[2]], [0.0048, 0.0030, 0.0008], 20, 7)
        for b in pts[3:]:
            tube(A, peau, [pts[1], b], [0.0025, 0.0006], 6, 6)
    # il éternue une petite flamme
    fl = vide(T, (0, -0.062, -0.012), 'atchi')
    mats = [lum('atchi1', (1.0, 0.28, 0.005), 3.5), lum('atchi2', (1.0, 0.65, 0.08), 4.0), lum('atchi3', (1.0, 0.92, 0.5), 4.5)]
    flammes = [boule(fl, mats[i % 3], 0.0105 - 0.0035 * (i % 3), (0, 0, 0), seg=10) for i in range(42)]
    # fanion sur la grande tour
    mat_f = vide(R, (-0.100, 0.066, z0 + 0.240 + 0.090), 'fanion')
    tube(mat_f, orr, [(0, 0, 0), (0, 0, 0.040)], 0.0018, 2, 6)

    def fan(t):
        return grille(12, 3, lambda u, v: V3((0.052 * u, 0.008 * math.sin(u * 7 - TAU * 3 * t), 0.038 - 0.018 * v * (1 - u) - 0.006 * u)))[0]
    v, f = grille(12, 3, lambda u, vv: V3((0.052 * u, 0, 0.038 - 0.018 * vv * (1 - u))))
    fo = maille('flamme_f', fan(0), f, peint('fanion', (0.70, 0.42, 0.02), 0.2), mat_f)
    D[R.name] = dict(pont=pont, chaines=chaines, dr=dr, T=T, yeux=yeux, flammes=flammes, herse=herse, fo=fo, fan=fan, z0=z0, vitre=vitre)
    return R


def chateau_action(R, n):
    d = D[R.name]
    z0 = d['z0']
    baisse = lambda t: lisse(0.06, 0.30, t) - lisse(0.80, 0.97, t)
    ang = lambda t: -PI / 2 * (1 - baisse(t)) + 0.04 + 0.06 * bosse(0.30, 0.36, t)
    anime(d['pont'], 'rotation_euler', lambda t: (ang(t), 0, 0), n)
    for s, C in d['chaines']:
        p0 = C.location.copy()

        def bout(t, s=s):
            a = ang(t)
            return V3((s * 0.030, -0.094 - 0.092 * math.cos(a), z0 + 0.006 - 0.092 * math.sin(a)))
        anime(C, 'scale', lambda t, p0=p0, bout=bout: (1, 1, (bout(t) - p0).length), n)
        anime(C, 'rotation_euler', lambda t, p0=p0, bout=bout: (bout(t) - p0).to_track_quat('-Z', 'Y').to_euler(), n)
    anime(d['herse'], 'location', lambda t: (0, -0.073, z0 + 0.060 * (lisse(0.20, 0.38, t) - lisse(0.74, 0.90, t))), n)
    monte = lambda t: lisse(0.24, 0.44, t) - lisse(0.84, 0.96, t)
    anime(d['dr'], 'location', lambda t: (0.006, 0.048, z0 + 0.150 + 0.100 * monte(t)), n)
    anime(d['dr'], 'scale', lambda t: [1.02] * 3, n)
    atchi = lambda t: bosse(0.58, 0.76, t)
    anime(d['T'], 'rotation_euler', lambda t: (-0.34 * bosse(0.46, 0.60, t) + 0.22 * atchi(t), 0.14 * math.sin(TAU * t),
                                               0.45 * math.sin(TAU * 2 * t) * bosse(0.34, 0.54, t)), n)
    clin = lambda t: max(bosse(0.44, 0.49, t), bosse(0.55, 0.66, t), bosse(0.78, 0.83, t))
    for E in d['yeux']:
        anime(E, 'scale', lambda t: (1, 1, max(0.08, 1 - 0.95 * clin(t))), n)
    for o in list(d['dr'].children):
        if o.name.startswith('aile_d'):
            s = 1 if o.location.x > 0 else -1
            anime(o, 'rotation_euler', lambda t, s=s: (0, -s * (0.55 * math.sin(TAU * 6 * t)) * (0.25 + bosse(0.56, 0.86, t)), 0), n)
    for i, o in enumerate(d['flammes']):
        age = lambda t, i=i: (t - 0.60 - (i % 7) * 0.012) / 0.14
        a = i * 2.39996

        def pos(t, a=a, age=age, i=i):
            u = max(0.0, min(1.0, age(t)))
            r = 0.040 * u * ((i * 0.618) % 1)
            return (r * math.cos(a), -0.105 * u, r * math.sin(a) + 0.020 * u * u)
        anime(o, 'location', pos, n)
        anime(o, 'scale', lambda t, age=age: [max(0.001, math.sin(PI * age(t)) * (0.6 + 1.4 * age(t))) if 0 < age(t) < 1 else 0.001] * 3, n)
    cle_forme(d['fo'], d['fan'], n)
    J.anime_val(J.force_de(d['vitre']), lambda t: 2.0 + 1.6 * baisse(t) + 0.25 * math.sin(TAU * 7 * t), n)


entree('p-chateau', chateau, chateau_action, 'Un château de bois, tout petit. Son dragon est enrhumé.',
       'chaînes du pont-levis, « atchoum » minuscule', 'le pont s\'abaisse, le dragon éternue une flamme', 'la salle de jeux',
       pose=0.68, az=14, el=17, marge=1.04)


# ================================================================ 6. le lit à baldaquin

def lit():
    R = O._racine('p_lit')
    g = random.Random(6)
    orr, ov = or_(), or_vif()
    noy = bois('noyer', (0.022, 0.007, 0.002), (0.19, 0.068, 0.018), 'z')
    X_, Y_ = 0.165, 0.105
    # la literie
    drap = pbr('drap', (0.78, 0.72, 0.58), 0.9, 0.0, 0.10, Sheen_Weight=0.5)
    velours = pbr('velours_lit', (0.23, 0.004, 0.014), 0.85, 0.0, 0.09, (0.20, 0.004, 0.02), Sheen_Weight=0.8, Sheen_Tint=(1.0, 0.2, 0.25, 1))
    for s in (-1, 1):
        for t in (-1, 1):
            x, y = s * X_, t * Y_
            revol(R, noy, [(0.010, 0.0), (0.017, 0.012), (0.009, 0.026), (0.014, 0.045), (0.014, 0.100), (0.017, 0.110), (0.009, 0.122),
                           (0.013, 0.170), (0.008, 0.245), (0.012, 0.272), (0.008, 0.282), (0.013, 0.318), (0.009, 0.328)], 24, 60, 'colonne', pos=(x, y, 0))
            boule(R, ov, 0.012, (x, y, 0.338), seg=14)
            for z in (0.046, 0.108, 0.272):
                O._anneau(R, orr, 0.0155, 0.004, 0.004, (x, y, z), seg=24)
    boite(R, noy, (2 * X_, 2 * Y_, 0.030), (0, 0, 0.075), 0.006)
    for x, h in ((-X_, 0.105), (X_, 0.060)):
        boite(R, noy, (0.016, 2 * Y_ - 0.014, h), (x, 0, 0.090 + h / 2), 0.006)
        for k in range(3):
            boule(R, ov, 0.007, (x * 1.06, -0.05 + 0.05 * k, 0.090 + h * 0.6), seg=10)
    boite(R, noy, (2 * X_, 0.012, 0.045), (0, -Y_ + 0.004, 0.083), 0.005)
    for i in range(9):
        x = -0.12 + 0.03 * i
        O._anneau(R, ov, 0.009, 0.0022, 0.0022, (x, -Y_ - 0.003, 0.082), (PI / 2, 0, 0), 20)
        boule(R, ov, 0.0035, (x, -Y_ - 0.004, 0.082), seg=8)
    sculpte(R, drap, [('b', (x, y, 0.104), 0.030, (1.5, 1.2, 0.6)) for x in (-0.12, -0.07, -0.02, 0.03, 0.08, 0.125) for y in (-0.055, 0.0, 0.055)], 0.006, 4)
    sculpte(R, drap, [('b', (-0.120, 0, 0.140), 0.030, (1.1, 2.2, 0.8))], 0.004, 2)
    # la courtepointe en losanges, qui se soulève sur le dormeur
    patch = mat_col('courtepointe', 0.7, 0.13, relief=0.001, ech=400, Sheen_Weight=0.5)
    tons = (V3((0.42, 0.012, 0.02)), V3((0.80, 0.55, 0.20)), V3((0.55, 0.06, 0.04)), V3((0.85, 0.74, 0.50)))

    def couette(u, v, souffle=0.0):
        x = -0.070 + 0.225 * u
        y = (v - 0.5) * 2 * (Y_ + 0.012)
        corps = math.exp(-((x + 0.030) / 0.065) ** 2 - (y / 0.062) ** 2)
        z = 0.134 + (0.030 + souffle) * corps + 0.012 * math.exp(-((x - 0.09) / 0.04) ** 2 - ((y - 0.02) / 0.05) ** 2)
        z -= 0.060 * lisse(0.76, 1.0, abs(y) / (Y_ + 0.012)) + 0.018 * lisse(0.9, 1.0, u)
        a, b = (x + y) * 40, (x - y) * 40
        z += 0.0045 * (abs(math.sin(PI * a)) * abs(math.sin(PI * b))) ** 0.5
        return V3((x, y, z))

    def couleurs():
        col = []
        for j in range(61):
            for i in range(71):
                p = couette(i / 70, j / 60)
                a, b = (p.x + p.y) * 40, (p.x - p.y) * 40
                c = tons[(int(math.floor(a)) * 1 + int(math.floor(b)) * 2) % 4]
                if min(abs(a - round(a)), abs(b - round(b))) < 0.07:
                    c = V3((1.0, 0.72, 0.22))
                col.append(c)
        return col
    v, f = grille(70, 60, couette)
    cou = maille('couette', v, f, patch, R, col=couleurs())
    tube(R, ov, [couette(0.0, i / 30) + V3((0, 0, 0.003)) for i in range(31)], 0.0048, 60, 8)
    # le dormeur : un chat tigré, la tête sur l'oreiller
    poil = mat_col('chat_lit', 0.85, 0.14, relief=0.002, ech=450, Sheen_Weight=0.6)

    def tigre(co, no):
        c = V3((0.50, 0.28, 0.10)).lerp(V3((0.62, 0.40, 0.18)), 0.5 + 0.5 * noise.noise(co * 70))
        if math.sin(co.x * 380 + 4 * noise.noise(co * 40)) > 0.6 and co.z > 0.006:
            c = V3((0.12, 0.055, 0.02))
        return c.lerp(V3((0.90, 0.80, 0.62)), lisse(0.001, -0.014, co.z) * lisse(0.0, -0.02, co.y))
    T = vide(R, (-0.070, -0.050, 0.200), 'tete_c')
    T.scale = (1.70,) * 3
    sculpte(T, poil, [('b', (0, 0, 0), 0.032, (1.05, 0.95, 0.92)), ('b', (-0.012, -0.024, -0.010), 0.012), ('b', (0.012, -0.024, -0.010), 0.012),
                      ('m', [(-0.019, 0.002, 0.018), (-0.030, 0.002, 0.044)], [0.014, 0.002]), ('m', [(0.019, 0.002, 0.018), (0.030, 0.002, 0.044)], [0.014, 0.002])],
            0.0022, 2, tigre)
    rose = pbr('rose_lit', (0.80, 0.22, 0.24), 0.4, 0.0, 0.2)
    trait = pbr('trait_lit', (0.015, 0.006, 0.003), 0.5)
    boule(T, rose, 0.0045, (0, -0.0365, -0.005), (1.3, 0.7, 0.8), 12)
    for s in (-1, 1):
        tube(T, trait, [(s * 0.023, -0.027, 0.006), (s * 0.014, -0.0325, 0.000), (s * 0.005, -0.031, 0.005)], [0.0006, 0.0020, 0.0006], 14, 6)
        tube(T, rose, [(s * 0.021, -0.006, 0.027), (s * 0.028, -0.004, 0.040)], [0.0048, 0.0006], 6, 6)
        for k in (-1, 0, 1):
            tube(T, drap, [(s * 0.010, -0.034, -0.008), (s * 0.045, -0.032, -0.008 + k * 0.007), (s * 0.060, -0.018, -0.012 + k * 0.012)], [0.0006, 0.0001], 10, 4)
    P = vide(R, (-0.040, -0.078, 0.170), 'patte_c')
    P.scale = (1.5,) * 3
    sculpte(P, poil, [('m', [(0.025, 0.008, -0.004), (-0.004, -0.004, 0)], [0.012, 0.011]), ('b', (-0.008, -0.006, 0), 0.012)], 0.0022, 1, tigre)
    # le baldaquin et ses rideaux noués
    def ciel(u, v):
        x, y = (u - 0.5) * 2 * (X_ + 0.012), (v - 0.5) * 2 * (Y_ + 0.012)
        return V3((x, y, 0.322 + 0.034 * math.sin(PI * v) ** 0.8 * (0.85 + 0.15 * math.sin(PI * u))))
    v, f = grille(30, 20, ciel)
    maille('ciel_lit', v, f, velours, R)
    for y in (-Y_ - 0.012, Y_ + 0.012):
        pts = []
        nb = 9
        for i in range(nb):
            for k in range(6):
                u = (i + k / 6) / nb
                pts.append(V3(((u - 0.5) * 2 * (X_ + 0.012), y, 0.320 - 0.022 * math.sin(PI * k / 6))))
        v, f = grille(len(pts) - 1, 1, lambda u, s: pts[int(u * (len(pts) - 1) + 0.5)].lerp(V3((pts[int(u * (len(pts) - 1) + 0.5)].x, y, 0.326)), s))
        maille('feston_l', v, f, velours, R)
        tube(R, ov, pts + [V3((X_ + 0.012, y, 0.320))], 0.0028, 160, 6)
        for i in range(nb + 1):
            x = (i / nb - 0.5) * 2 * (X_ + 0.012)
            tube(R, ov, [(x, y, 0.318), (x, y, 0.296)], [0.0018, 0.0048], 4, 8)
    rideaux = []
    for k, (x, y, sx) in enumerate(((-X_, -Y_, -1), (X_, -Y_, 1), (-X_, Y_, -1), (X_, Y_, 1))):
        def rid(t, x=x, y=y, sx=sx):
            def f_(u, v):
                noue = math.exp(-((v - 0.48) / 0.12) ** 2)
                larg = (0.080 if y > 0 else 0.026) * (1 - 0.72 * noue - 0.15 * v)
                xx = x - sx * larg * u + 0.004 * math.sin(TAU * t + v * 5) * u
                yy = y + 0.011 * math.sin(u * 20 + v * 2) * (1 - 0.5 * noue) + (0.006 if y > 0 else -0.012)
                return V3((xx, yy, 0.322 - 0.225 * v))
            return grille(24, 30, f_)
        v, f = rid(0)
        o = maille('rideau_l', v, f, velours, R)
        rideaux.append((o, rid))
        tube(R, ov, [(x + 0.014 * sx, y - 0.018, 0.214), (x - sx * 0.020, y - 0.026, 0.210), (x - sx * 0.012, y + 0.004, 0.214)], 0.0036, 20, 8)
    # le rêve : une bulle où nage un poisson ailé
    B = vide(R, (-0.06, -0.09, 0.40), 'reve')
    verre = J.verre_lisible('p_reve', (0.98, 0.98, 1.0), (0.75, 0.80, 1.0), 2.2, 1.0)
    boule(B, verre, 0.076, (0, 0, 0), seg=48).visible_shadow = False
    tube(B, lum('reflet_reve', (0.85, 0.92, 1.0), 1.4), [(0.070 * math.cos(a) * 0.94, -0.030, 0.070 * math.sin(a) * 0.94) for a in (1.9, 2.25, 2.6)], [0.0003, 0.0040, 0.0003], 20, 6)
    Po = vide(B, (0, 0, 0), 'poisson_r')
    ec = pbr('poisson_reve', (1.0, 0.42, 0.015), 0.18, 0.6, 0.35, (1.0, 0.3, 0.0), Coat_Weight=1.0)
    sculpte(Po, ec, [('b', (0.004, 0, 0), 0.019, (1.35, 0.7, 1.0)), ('m', [(-0.010, 0, 0), (-0.028, 0, 0.002)], [0.012, 0.004])], 0.0022, 2)
    vm = voile_fin('reve', 1.1, 0.7, 0.5)
    v, f = grille(10, 10, lambda a, b: V3((-0.026 - 0.032 * a, 0.003 * math.sin(b * 9), (b - 0.5) * (0.012 + 0.052 * a ** 0.7) * (1 - 0.35 * (a > 0.7) * (1 - abs(2 * b - 1))))))
    maille('queue_r', v, f, vm, Po, col=[V3((1.0, 0.55, 0.2))] * len(v), alpha=[0.9] * len(v))
    ailes = []
    for s in (-1, 1):
        A = vide(Po, (0.002, s * 0.010, 0.010), 'aile_r%d' % (s + 1))
        for k in range(4):
            q = 1.15 + k * 0.38
            bout = V3((0.046 * math.cos(q), s * 0.016, 0.046 * math.sin(q))) * (1 - 0.14 * k)
            v, f = grille(8, 4, lambda a, b, bout=bout: bout * a + V3((0.010 * (b - 0.5) * math.sin(PI * min(0.95, a + 0.08)) * 2, 0, 0)))
            maille('plume_r', v, f, vm, A, col=[V3((0.75, 0.90, 1.0))] * len(v), alpha=[0.85] * len(v))
        ailes.append((A, s))
        boule(Po, pbr('oeil_r', (0.002, 0.001, 0.0), 0.03), 0.0050, (0.020, s * 0.0122, 0.004), seg=10)
        boule(Po, lum('gl_r', (1, 1, 1), 5), 0.0016, (0.0215, s * 0.0165, 0.006), seg=8)
    perles = [boule(R, verre, r, (0, 0, 0), seg=16) for r in (0.008, 0.013, 0.019)]
    et = grains(R, lum('et_reve', (1.0, 0.75, 0.25), 5), 40, 0.0042)
    for i in range(16):
        etoile(R, lum('et_lit', (1.0, 0.66, 0.18), 1.8), g.uniform(0.004, 0.007), ciel(g.uniform(0.08, 0.92), g.uniform(0.02, 0.24)) + V3((0, -0.004, 0.003)), 0.3)
    lampe(R, (0.0, -0.20, 0.22), 0.10, (1.0, 0.62, 0.30))
    D[R.name] = dict(cou=cou, couette=couette, T=T, P=P, B=B, Po=Po, ailes=ailes, perles=perles, et=et, rideaux=rideaux)
    return R


def lit_action(R, n):
    d = D[R.name]
    souffle = lambda t: 0.007 * math.sin(TAU * 3 * t)
    cle_forme(d['cou'], lambda t: grille(70, 60, lambda u, v: d['couette'](u, v, souffle(t)))[0], n)
    anime(d['T'], 'location', lambda t: (-0.070, -0.050, 0.200 + 0.25 * souffle(t)), n)
    anime(d['T'], 'rotation_euler', lambda t: (0, 0.06 * math.sin(TAU * t) + 0.16 * bosse(0.80, 0.90, t), 0.12 * bosse(0.80, 0.92, t)), n)
    anime(d['P'], 'location', lambda t: (-0.040, -0.078 - 0.008 * abs(math.sin(TAU * 9 * t)) * bosse(0.40, 0.70, t), 0.170 + 0.012 * abs(math.sin(TAU * 9 * t)) * bosse(0.40, 0.70, t)), n)
    for o, rid in d['rideaux']:
        cle_forme(o, lambda t, rid=rid: rid(t)[0], n)
    nait = lambda t: lisse(0.10, 0.36, t) - lisse(0.80, 0.84, t)
    ou = lambda t: V3((-0.085 + 0.095 * lisse(0.18, 0.75, t), -0.095, 0.270 + 0.185 * lisse(0.10, 0.62, t) + 0.010 * math.sin(TAU * 2 * t)))
    anime(d['B'], 'location', ou, n)
    anime(d['B'], 'scale', lambda t: [max(0.001, nait(t) * (1.25 + 0.05 * math.sin(TAU * 7 * t)))] * 3, n)
    voir(d['B'], lambda t: nait(t) > 0.04, n)
    anime(d['Po'], 'location', lambda t: (0.020 * math.sin(TAU * 3 * t), -0.004, 0.012 * math.sin(TAU * 4 * t)), n)
    anime(d['Po'], 'rotation_euler', lambda t: (0, 0.18 * math.cos(TAU * 4 * t), PI * lisse(0.46, 0.54, t) - PI * lisse(0.68, 0.76, t)), n)
    for A, s in d['ailes']:
        anime(A, 'rotation_euler', lambda t, s=s: (s * 0.6 * math.sin(TAU * 7 * t), 0, 0), n)
    depart = V3((-0.082, -0.075, 0.232))
    for i, o in enumerate(d['perles']):
        anime(o, 'location', lambda t, i=i: depart.lerp(ou(t) + V3((-0.03, 0, -0.07)), (i + 0.4) / 3.2), n)
        anime(o, 'scale', lambda t, i=i: [max(0.001, lisse(0.06 + i * 0.03, 0.13 + i * 0.03, t) - lisse(0.80, 0.84, t))] * 3, n)
    fin = ou(0.81)
    for i, o in enumerate(d['et']):
        a = i * 2.39996
        age = lambda t: (t - 0.80) / 0.18
        anime(o, 'location', lambda t, a=a, age=age, i=i: fin + V3((math.cos(a), 0.2 * math.sin(a * 2), math.sin(a))) * (0.05 + 0.13 * max(0, age(t)) ** 0.5 * (0.5 + (i % 5) / 6))
                                                         - V3((0, 0, 0.09 * max(0, age(t)) ** 2)), n)
        anime(o, 'scale', lambda t, age=age: [max(0.001, 1.3 * (1 - age(t))) if 0 <= age(t) < 1 else 0.001] * 3, n)


entree('p-lit', lit, lit_action, 'Chut. Le chat rêve qu\'un poisson vole.',
       'ronron, une bulle qui enfle, puis « plop » en clochettes', 'la bulle du rêve monte et éclate en étoiles', 'la chambre des poupées',
       pose=0.62, az=26, el=13, marge=1.04)


# ================================================================ 7. les gobelets de la grenouille

def gobelets():
    R = O._racine('p_gobelets')
    g = random.Random(7)
    orr, ov = or_(), or_vif()
    velours = pbr('velours_g', (0.085, 0.006, 0.12), 0.85, 0.0, 0.14, (0.08, 0.006, 0.12), Sheen_Weight=0.8, Sheen_Tint=(0.7, 0.3, 1.0, 1))
    zt = socle(R, 0.205, 0.030)
    revol(R, velours, [(0.196, zt), (0.188, zt + 0.007), (0.001, zt + 0.008)], 80, 8, 'tapis')
    for r, e in ((0.180, 0.0035), (0.166, 0.0018)):
        O._anneau(R, ov, r, e * 2, e, (0, 0, zt + 0.0075), seg=96)
    for i in range(90):
        a = TAU * i / 90
        tube(R, ov, [(0.196 * math.cos(a), 0.196 * math.sin(a), zt + 0.004), (0.215 * math.cos(a), 0.215 * math.sin(a), zt - 0.020)], [0.0028, 0.0014], 4, 5)
    z0 = zt + 0.008
    gobs = []
    orf = pbr('or_gob', (1.0, 0.55, 0.10), 0.22, 1.0, 0.07, (1.0, 0.4, 0.03))
    for k in range(3):
        G = vide(R, ((k - 1) * 0.100, -0.050, z0), 'gob%d' % k)
        revol(G, orf, [(0.043, 0.0), (0.044, 0.010), (0.040, 0.016), (0.038, 0.030), (0.031, 0.075), (0.033, 0.080), (0.028, 0.090), (0.001, 0.092)], 56, 40, 'corps_gob',
              module=lambda a, z: 1 + 0.035 * max(0, math.sin(a * 12 + z * 90)) * (0.02 < z < 0.07))
        for z, r in ((0.005, 0.0445), (0.018, 0.040), (0.070, 0.0335), (0.082, 0.032)):
            O._anneau(G, ov, r, 0.005, 0.004, (0, 0, z), seg=48)
        boule(G, ov, 0.008, (0, 0, 0.097), seg=14)
        for i in range(6):
            a = TAU * i / 6 - PI / 2
            feuille(G, ov, (0.039 * math.cos(a), 0.039 * math.sin(a), 0.028), (0.033 * math.cos(a), 0.033 * math.sin(a), 0.064), 0.008, (math.cos(a), math.sin(a), 0), 0.15)
        boule(G, pbr('rubis_g%d' % k, (0.5, 0.005, 0.03), 0.04, 0.3, 0.45, (0.8, 0.01, 0.06)), 0.0065, (0, -0.0345, 0.052), (1, 0.6, 1.25), 14)
        gobs.append(G)
    # la perle de lumière
    perle = vide(R, (0, -0.050, z0 + 0.020), 'perle')
    boule(perle, pbr('perle_g', (0.55, 0.85, 1.0), 0.05, 0.3, 1.1, (0.3, 0.7, 1.0), Coat_Weight=1.0), 0.019, (0, 0, 0))
    for i in range(6):
        a = TAU * i / 6
        tube(perle, lum('rai_perle', (0.35, 0.72, 1.0), 2.5), [(0.022 * math.cos(a), 0, 0.022 * math.sin(a)), (0.040 * math.cos(a), 0, 0.040 * math.sin(a))], [0.0025, 0.0002], 4, 5)
    L = lampe(perle, (0, -0.02, 0.02), 0.05, (0.3, 0.7, 1.0))
    # la grenouille magicienne, derrière
    coussin = vide(R, (0, 0.075, z0), 'coussin')
    revol(coussin, pbr('coussin_g', (0.30, 0.008, 0.02), 0.85, 0.0, 0.10, Sheen_Weight=0.7), [(0.001, 0.0), (0.070, 0.004), (0.082, 0.020), (0.070, 0.036), (0.001, 0.040)], 48, 16)
    O._anneau(coussin, ov, 0.082, 0.005, 0.005, (0, 0, 0.020), seg=64)
    G, gorge, yeux = grenouille(coussin, 2.15)
    G.location = (0, 0, 0.036)
    cape_m = pbr('cape_g', (0.10, 0.012, 0.17), 0.8, 0.0, 0.18, Sheen_Weight=0.9, Sheen_Tint=(0.7, 0.4, 1.0, 1))

    def cape(u, v):
        a = PI * 0.02 + u * PI * 0.96
        r = 0.023 + 0.022 * v + 0.004 * math.sin(a * 11) * v
        return V3((r * 1.25 * math.cos(a), r * math.sin(a) + 0.004, 0.043 * (1 - v) + 0.002))
    v, f = grille(40, 10, cape)
    maille('cape_gr', v, f, cape_m, G)
    tube(G, ov, [cape(i / 40, 1.0) for i in range(41)], 0.0016, 60, 6)
    chap = vide(G, (0.002, -0.004, 0.061), 'chapeau')
    revol(chap, cape_m, [(0.030, 0.0), (0.018, 0.003), (0.014, 0.016), (0.009, 0.034), (0.0015, 0.050)], 40, 24, 'cone_g')
    O._anneau(chap, ov, 0.0302, 0.002, 0.0018, (0, 0, 0.0006), seg=48)
    O._anneau(chap, ov, 0.0172, 0.004, 0.002, (0, 0, 0.0055), seg=32)
    etoile(chap, lum('et_chap', (1.0, 0.72, 0.15), 2.0), 0.0078, (0, -0.0140, 0.020), 0.25)
    chap.rotation_euler = (-0.12, 0.16, 0)
    # la langue
    langue = vide(G, (0, -0.028, 0.037), 'langue')
    rose = pbr('langue_g', (0.85, 0.10, 0.17), 0.3, 0.0, 0.25)
    tube(langue, rose, [(0, 0, 0), (0, -1.0, 0)], 0.0036, 2, 8)
    bout = boule(G, rose, 0.0062, (0, -0.028, 0.037), seg=14)
    et = grains(R, lum('et_gob', (0.5, 0.8, 1.0), 5), 24, 0.0040)
    D[R.name] = dict(gobs=gobs, perle=perle, L=L, G=G, gorge=gorge, yeux=yeux, chap=chap, langue=langue, bout=bout, z0=z0, et=et, coussin=coussin)
    return R


def gobelets_action(R, n):
    d = D[R.name]
    z0 = d['z0']
    y0 = -0.050
    XS = (-0.100, 0.0, 0.100)
    # la perle est sous le gobelet du milieu ; trois échanges, puis on soulève
    echanges = ((0.18, 0.28, 0, 1), (0.29, 0.39, 1, 2), (0.40, 0.50, 0, 2))

    def places(t):
        pl = {0: 0, 1: 1, 2: 2}          # gobelet -> place
        res = {}
        for a, b, i, j in echanges:
            gi = [k for k, p in pl.items() if p == i][0]
            gj = [k for k, p in pl.items() if p == j][0]
            if t >= b:
                pl[gi], pl[gj] = j, i
            elif t > a:
                u = lisse(a, b, t)
                for k, p, q, s in ((gi, i, j, -1), (gj, j, i, 1)):
                    res[k] = (XS[p] + (XS[q] - XS[p]) * u, y0 + s * 0.050 * math.sin(PI * u))
                break
            else:
                break
        for k, p in pl.items():
            res.setdefault(k, (XS[p], y0))
        return res

    def leve(k, t):
        presente = lisse(0.06, 0.10, t) - lisse(0.13, 0.17, t)
        final = lisse(0.52, 0.60, t) - lisse(0.86, 0.94, t)
        return (0.095 * presente if k == 1 else 0) + 0.100 * final * (1 if k == ou_final else 0) + 0.075 * (lisse(0.52, 0.58, t) - lisse(0.64, 0.70, t)) * (0 if k == ou_final else 0)
    fin = places(0.99)
    ou_final = 1
    xf = places(0.51)[ou_final]
    for k, G in enumerate(d['gobs']):
        anime(G, 'location', lambda t, k=k: (places(t)[k][0], places(t)[k][1], z0 + leve(k, t)), n)
        anime(G, 'rotation_euler', lambda t, k=k: (-0.5 * leve(k, t) / 0.1 * 0.6, 0, 0), n)
    happe = lambda t: lisse(0.68, 0.74, t)
    avale = lambda t: lisse(0.74, 0.80, t)
    bouche = lambda: d['coussin'].location + d['G'].location + V3((0, -0.028, 0.037)) * 2.15

    def pos_perle(t):
        if t < 0.52:
            x, y = places(t)[1]
            return V3((x, y, z0 + 0.022))
        base = V3((xf[0], xf[1], z0 + 0.022 + 0.035 * bosse(0.56, 0.72, t)))
        if t < 0.74:
            return base
        return base.lerp(bouche(), avale(t))
    anime(d['perle'], 'location', pos_perle, n)
    anime(d['perle'], 'scale', lambda t: [max(0.001, 1 - lisse(0.765, 0.80, t) + lisse(0.955, 0.999, t))] * 3, n)
    anime(d['perle'], 'rotation_euler', lambda t: (0, TAU * t, 0), n)
    anime(d['L'].data, 'energy', lambda t: 0.05 * (1 - lisse(0.76, 0.80, t) + lisse(0.955, 0.999, t)), n)
    # la langue vise la perle
    o0 = V3((0, -0.028, 0.037))

    def cible(t):
        monde = pos_perle(min(t, 0.79))
        return (monde - d['coussin'].location - d['G'].location) / 2.15

    def tire(t):
        return happe(t) * (1 - avale(t))

    def long_(t):
        v = cible(t) - o0
        if t <= 0.74:
            return v * happe(t)
        return (cible(t) - o0) if t < 0.80 else V3((0, -0.001, 0))
    anime(d['langue'], 'rotation_euler', lambda t: (long_(t) if long_(t).length > 1e-4 else V3((0, -1, 0))).to_track_quat('-Y', 'Z').to_euler(), n)
    anime(d['langue'], 'scale', lambda t: (1, max(0.0005, long_(t).length), 1), n)
    voir(d['langue'], lambda t: 0.68 <= t < 0.80, n)
    anime(d['bout'], 'location', lambda t: o0 + long_(t), n)
    voir(d['bout'], lambda t: 0.68 <= t < 0.80, n)
    gonfle = lambda t: bosse(0.80, 0.94, t)
    anime(d['gorge'], 'scale', lambda t: V3((1.15, 0.75, 0.8)) * (1 + 1.0 * gonfle(t)), n)
    J.anime(d['gorge'], 'location', lambda t: (0, -0.019 - 0.007 * gonfle(t), 0.028), n)
    anime(d['chap'], 'location', lambda t: (0.002, -0.004, 0.061 + 0.028 * bosse(0.80, 0.92, t)), n)
    anime(d['chap'], 'rotation_euler', lambda t: (-0.12, 0.16 - 0.4 * bosse(0.80, 0.92, t), TAU * lisse(0.80, 0.92, t)), n)
    clin = lambda t: max(bosse(0.13, 0.18, t), bosse(0.88, 0.97, t))
    for i, E in enumerate(d['yeux']):
        anime(E, 'scale', lambda t, i=i: (1, 1, max(0.08, 1 - 0.95 * clin(t) * (1 if (i == 0 or t < 0.5) else 0))), n)
    anime(d['G'], 'rotation_euler', lambda t: (0, 0, 0.28 * math.sin(TAU * 3 * t) * (lisse(0.16, 0.22, t) - lisse(0.46, 0.54, t))), n)
    for i, o in enumerate(d['et']):
        a = i * 2.39996
        age = lambda t: (t - 0.56) / 0.16
        anime(o, 'location', lambda t, a=a, age=age, i=i: V3((xf[0], xf[1] - 0.01, z0 + 0.035)) + V3((math.cos(a), 0, abs(math.sin(a)))) * (0.03 + 0.08 * max(0, age(t)) ** 0.5), n)
        anime(o, 'scale', lambda t, age=age: [max(0.001, 1 - age(t)) if 0 <= age(t) < 1 else 0.001] * 3, n)


entree('p-gobelets', gobelets, gobelets_action, 'Sous quel gobelet ? La magicienne connaît la réponse. Elle a faim.',
       'gobelets qui glissent, « slurp », coassement ravi', 'la perle de lumière, un coup de langue', 'la table de magie',
       pose=0.62, az=6, el=22, marge=1.03)


# ================================================================ 8. les champignons sous cloche

def _champignon(par, pos, h, r, clair, fonce, nom, penche=0.0):
    C = vide(par, pos, nom)
    C.rotation_euler = (0, penche, 0)
    pied = pbr(nom + '_pied', (0.72, 0.68, 0.52), 0.5, 0.0, 0.10, clair, Subsurface_Weight=0.3)
    revol(C, pied, [(r * 0.24, 0.0), (r * 0.16, h * 0.18), (r * 0.125, h * 0.6), (r * 0.14, h * 0.96)], 24, 20, 'pied')
    T = vide(C, (0, 0, h), nom + '_chapeau')
    mc = mat_col(nom + '_col', 0.22, 0.30, Coat_Weight=0.8)
    nt = mc.node_tree
    prof = [(r * 0.14, -0.012 * r / 0.06), (r * 0.62, -0.06 * r), (r * 1.0, -0.06 * r), (r * 1.02, 0.02 * r), (r * 0.80, 0.40 * r), (r * 0.44, 0.62 * r), (0.001, 0.68 * r)]

    def teinte(a, z):
        u = lisse(-0.05 * r, 0.6 * r, z)
        c = V3(clair).lerp(V3(fonce), u)
        if noise.noise(V3((math.cos(a) * r * 300, math.sin(a) * r * 300, z * 300))) > 0.45 and u > 0.25:
            c = c.lerp(V3((0.95, 1.0, 0.85)), 0.8)
        return c
    revol(T, mc, prof[2:], 56, 30, 'dome', teinte)
    lam = lum(nom + '_lames', clair, 1.5)
    revol(T, pbr(nom + '_dessous', (0.3, 0.3, 0.25), 0.6, 0.0, 0.5, clair), [(r * 0.14, 0.02 * r), (r * 0.98, -0.05 * r)], 48, 6, 'dessous')
    for i in range(34):
        a = TAU * i / 34
        tube(T, lam, [(r * 0.16 * math.cos(a), r * 0.16 * math.sin(a), 0.0), (r * 0.60 * math.cos(a), r * 0.60 * math.sin(a), -0.075 * r),
                      (r * 0.96 * math.cos(a), r * 0.96 * math.sin(a), -0.07 * r)], [0.0006, r * 0.022, 0.0004], 12, 5)
    return C, T, (mc, lam, pied)


def champignons():
    R = O._racine('p_champignons')
    g = random.Random(8)
    orr, ov = or_(), or_vif()
    zt = socle(R, 0.165, 0.048)
    terre = pbr('humus', (0.022, 0.012, 0.004), 0.95)
    revol(R, terre, [(0.140, zt), (0.120, zt + 0.018), (0.070, zt + 0.028), (0.001, zt + 0.032)], 64, 16)
    mo = [pbr('mousse_ch%d' % i, c, 0.95, 0.0, 0.14) for i, c in enumerate(((0.03, 0.10, 0.006), (0.09, 0.20, 0.012), (0.20, 0.30, 0.03)))]
    for i in range(700):
        a, r = g.uniform(0, TAU), math.sqrt(g.random()) * 0.132
        boule(R, mo[i % 3], g.uniform(0.0028, 0.0075), (r * math.cos(a), r * math.sin(a), zt + 0.030 - 0.9 * r * r + g.uniform(-0.003, 0.004)), seg=7)
    fg = pbr('fougere_ch', (0.05, 0.25, 0.03), 0.6, 0.0, 0.16)
    for a, lg in ((0.6, 0.15), (2.5, 0.17), (1.6, 0.13), (3.4, 0.10), (-0.1, 0.11)):
        base = V3((0.080 * math.cos(a), 0.080 * math.sin(a), zt + 0.025))
        pts = [base + V3((0.052 * math.cos(a) * u * u, 0.052 * math.sin(a) * u * u, lg * math.sin(u * 2.1) * 0.95)) for u in [i / 14 for i in range(15)]]
        tube(R, fg, pts, [0.0026, 0.0006], 30, 5)
        for i in range(2, 14):
            d = (pts[i + 1] - pts[i - 1]).normalized()
            c = d.cross(V3((math.cos(a), math.sin(a), 0))).normalized()
            l = 0.030 * math.sin(PI * i / 15)
            for s in (-1, 1):
                feuille(R, fg, pts[i], pts[i] + c * s * l + d * l * 0.45, l * 0.22, (math.cos(a), math.sin(a), 0.6), 0.2)
    turq = ((0.04, 0.85, 0.62), (0.005, 0.18, 0.30))
    ambre = ((1.0, 0.55, 0.04), (0.55, 0.07, 0.004))
    rose = ((1.0, 0.25, 0.55), (0.30, 0.012, 0.22))
    champs = []
    specs = (((0.005, 0.030, 0.025), 0.185, 0.082, turq, -0.06), ((-0.068, -0.020, 0.022), 0.100, 0.048, ambre, -0.18),
             ((-0.030, -0.065, 0.018), 0.062, 0.035, ambre, 0.10), ((0.070, -0.010, 0.020), 0.112, 0.040, turq, 0.22),
             ((0.052, -0.068, 0.018), 0.046, 0.026, rose, 0.16), ((-0.098, 0.030, 0.015), 0.052, 0.026, rose, -0.25),
             ((0.100, 0.035, 0.014), 0.060, 0.026, ambre, 0.25), ((0.012, -0.092, 0.012), 0.028, 0.017, turq, 0.0))
    for i, ((x, y, z), h, r, (cl, fo), pen) in enumerate(specs):
        C, T, mats = _champignon(R, (x, y, zt + z), h, r, cl, fo, 'ch%d' % i, pen)
        champs.append((C, T, mats, cl, r))
    # le grand a deux yeux qu'il n'ouvre presque jamais
    T0 = champs[0][0]
    yeux = []
    for s in (-1, 1):
        E = vide(T0, (s * 0.0075, -0.0125, 0.112), 'oeil_ch%d' % (s + 1))
        boule(E, pbr('blanc_ch', (0.85, 0.9, 0.75), 0.1, 0, 0.7), 0.0115, (0, 0, 0), (1, 0.6, 1.1))
        boule(E, pbr('pup_ch', (0.002, 0.004, 0.003), 0.03), 0.0064, (0, -0.0074, -0.001), (1, 0.5, 1))
        boule(E, lum('gl_ch', (1, 1, 1), 5), 0.0022, (-0.0030, -0.0112, 0.0030), seg=8)
        yeux.append((E, s))
    # cloche de verre
    verre = J.verre_lisible('p_cloche', (0.98, 1.0, 1.0), (0.55, 0.75, 1.0), 0.9, 1.0)
    revol(R, verre, [(0.150, zt + 0.002), (0.153, zt + 0.06), (0.153, zt + 0.215), (0.140, zt + 0.275), (0.100, zt + 0.318), (0.045, zt + 0.340), (0.014, zt + 0.344)],
          96, 60, 'cloche').visible_shadow = False
    boule(R, verre, 0.020, (0, 0, zt + 0.364), seg=24).visible_shadow = False
    O._anneau(R, orr, 0.152, 0.010, 0.008, (0, 0, zt + 0.004), seg=96)
    refl = lum('reflet_cl', (0.80, 0.90, 1.0), 0.9)
    for az, z1, z2, e in ((-48, 0.06, 0.23, 0.0042), (-39, 0.10, 0.18, 0.0016), (58, 0.05, 0.22, 0.0018)):
        a = math.radians(az)
        tube(R, refl, [(0.1535 * math.sin(a), -0.1535 * math.cos(a), zt + z1 + (z2 - z1) * k / 4) for k in range(5)], [0.0002, e, 0.0002], 16, 6)
    lampes = [lampe(R, (x, y - 0.02, zt + z + h * 0.75), 0.03, c[0], 0.01) for ((x, y, z), h, r, c, pen) in specs[:4]]
    spores = grains(R, lum('spore_ch', (0.6, 1.0, 0.7), 4), 60, 0.0026)
    D[R.name] = dict(champs=champs, yeux=yeux, lampes=lampes, spores=spores, zt=zt)
    return R


def champignons_action(R, n):
    d = D[R.name]
    zt = d['zt']
    ordre = (7, 4, 2, 1, 5, 6, 3, 0)
    for rang, i in enumerate(ordre):
        C, T, (mc, lam, pied), cl, r = d['champs'][i]
        a = 0.10 + rang * 0.065
        # tous éteints d'un coup quand le grand ouvre les yeux, puis ils se rallument un à un
        allume = lambda t, a=a, i=i: 0.12 + 0.88 * (lisse(a, a + 0.06, t) * (1 - lisse(0.70, 0.73, t)) + (1 if t < 0.04 else 0) * 0)
        J.anime_val(mc.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'], lambda t, al=allume: 0.66 * al(t), n)
        # éteint, le chapeau s'assombrit vraiment (sinon les lumières du studio le laissent clair)
        nt = mc.node_tree
        at = next(x for x in nt.nodes if x.type == 'ATTRIBUTE')
        sc = nt.nodes.new('ShaderNodeVectorMath')
        sc.operation = 'SCALE'
        nt.links.new(at.outputs['Color'], sc.inputs[0])
        nt.links.new(sc.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
        J.anime_val(sc.inputs['Scale'], lambda t, al=allume: 0.06 + 0.94 * al(t), n)
        J.anime_val(nt.nodes['Principled BSDF'].inputs['Coat Weight'], lambda t, al=allume: 0.8 * al(t), n)
        bp = pied.node_tree.nodes['Principled BSDF'].inputs['Base Color']
        J.anime_val(bp, lambda t, al=allume: tuple(v * (0.10 + 0.90 * al(t)) for v in (0.72, 0.68, 0.52)) + (1.0,), n)
        J.anime_val(J.force_de(lam), lambda t, al=allume: 0.15 + 2.4 * al(t), n)
        J.anime_val(pied.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'], lambda t, al=allume: 0.02 + 0.22 * al(t), n)
        saut = lambda t, a=a: bosse(a, a + 0.10, t)
        if i:
            anime(C, 'scale', lambda t, s=saut: (1 - 0.10 * s(t), 1 - 0.10 * s(t), 1 + 0.22 * s(t)), n)
        anime(T, 'rotation_euler', lambda t, s=saut, i=i: (0.22 * s(t), 0.18 * math.sin(TAU * 2 * t + i) * s(t), 0), n)
    for i, L in enumerate(d['lampes']):
        a = 0.10 + ordre.index(i) * 0.065
        anime(L.data, 'energy', lambda t, a=a: 0.004 + 0.035 * lisse(a, a + 0.06, t) * (1 - lisse(0.70, 0.73, t)), n)
    C0 = d['champs'][0][0]
    anime(C0, 'rotation_euler', lambda t: (0, -0.06 - 0.20 * bosse(0.56, 0.70, t), 0), n)
    ouvre = lambda t: lisse(0.70, 0.75, t) - lisse(0.90, 0.95, t)
    regard = lambda t: lisse(0.78, 0.81, t) - 2 * lisse(0.84, 0.87, t) + lisse(0.90, 0.93, t)
    for E, s in d['yeux']:
        anime(E, 'scale', lambda t: [max(0.001, min(1, ouvre(t) * 3)) * 1.25, 1, max(0.001, ouvre(t)) * 1.25], n)
        anime(E, 'location', lambda t, s=s: (s * 0.0128 + 0.006 * regard(t), -0.0170, 0.112), n)
        voir(E, lambda t: ouvre(t) > 0.05, n)
    g = random.Random(4)
    for i, o in enumerate(d['spores']):
        ph, a, r = g.random(), g.uniform(0, TAU), math.sqrt(g.random()) * 0.12
        anime(o, 'location', lambda t, ph=ph, a=a, r=r: (r * math.cos(a + TAU * t), r * math.sin(a + TAU * t), zt + 0.04 + 0.27 * ((ph + t) % 1)), n)
        anime(o, 'scale', lambda t, ph=ph: [max(0.001, math.sin(PI * ((ph + t) % 1)) * (0.35 + 0.65 * (lisse(0.2, 0.55, t) - lisse(0.70, 0.74, t))))] * 3, n)


entree('p-champignons', champignons, champignons_action, 'Les champignons se racontent tout. Quand le grand ouvre les yeux, plus un mot.',
       'petites voix de verre, puis silence', 'ils s\'allument un à un, le grand ouvre les yeux', 'la serre', pose=0.86, az=6, el=12, cle=0.40, contre=0.7, env=0.7)
