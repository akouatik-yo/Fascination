"""Objets neufs (d) : le baromètre aux grenouilles, le théâtre tout seul, la boîte au hibou, le serpent du panier."""
from suite_outils import *
from suite_outils import _nv, _maths, _longueur
from reprises_c import _plume, _feu_mat


# ================================================================ 13. le baromètre

def barometre():
    R = O._racine('p_barometre')
    g = random.Random(13)
    orr, ov = or_(), or_vif()
    noy = bois('noyer_b', (0.030, 0.010, 0.003), (0.24, 0.085, 0.022), 'z')
    tuile = pbr('tuile_b', (0.26, 0.055, 0.020), 0.4, 0.0, 0.06, Coat_Weight=0.4)
    ZB, H = 0.040, 0.235
    for x in (-0.095, 0.095):
        for y in (-0.030, 0.045):
            boule(R, orr, 0.018, (x, y, 0.018), seg=16)
    boite(R, noy, (0.235, 0.115, 0.024), (0, 0.008, ZB), 0.008)
    # le corps à pignon
    prof = [(-0.100, ZB + 0.012), (0.100, ZB + 0.012), (0.100, H), (0.0, H + 0.088), (-0.100, H)]
    v = [V3((x, -0.032, z)) for x, z in prof] + [V3((x, 0.048, z)) for x, z in prof]
    f = [(0, 1, 2, 3, 4), (9, 8, 7, 6, 5)] + [(i, i + 5, (i + 1) % 5 + 5, (i + 1) % 5) for i in range(5)]
    maille('corps_b', v, f, noy, R, lisser=False)
    for s in (-1, 1):
        for k in range(8):
            u = (k + 0.5) / 8
            x, z = s * 0.116 * (1 - u), H - 0.014 + 0.102 * u
            for j in range(6):
                boite(R, tuile, (0.028, 0.019, 0.007), (x, -0.040 + 0.019 * j + 0.004 * (k % 2), z + 0.012), 0.0030, (0, s * 0.72, 0))
    boite(R, noy, (0.026, 0.028, 0.055), (-0.060, 0.012, H + 0.062), 0.003)
    boite(R, orr, (0.032, 0.034, 0.008), (-0.060, 0.012, H + 0.092), 0.002)
    boule(R, ov, 0.012, (0, -0.014, H + 0.108), seg=16)
    # le cadran
    zc = ZB + 0.105
    email = pbr('email_cadran', (0.78, 0.66, 0.42), 0.15, 0.0, 0.20, Coat_Weight=1.0)
    revol(R, email, [(0.001, 0.0), (0.070, 0.0)], 72, 4, 'fond_cad').rotation_euler = (PI / 2, 0, 0)
    R.children[-1].location = (0.012, -0.0345, zc)
    c = V3((0.012, -0.036, zc))
    for r, e in ((0.073, 0.0075), (0.060, 0.0015)):
        O._anneau(R, ov if e > 0.003 else orr, r, e, e, c, (PI / 2, 0, 0), 80)
    # repères : soleil, nuage, pluie, grenouille
    for i in range(25):
        a = PI * 1.25 - PI * 1.5 * i / 24
        l = 0.012 if i % 6 == 0 else 0.006
        tube(R, pbr('grad%d' % i, (0.05, 0.02, 0.008), 0.5), [c + V3((math.cos(a), -0.02, math.sin(a))) * 1.0 * 0 + V3((0.056 * math.cos(a), -0.001, 0.056 * math.sin(a))),
                                                        c + V3(((0.056 - l) * math.cos(a), -0.001, (0.056 - l) * math.sin(a)))], 0.0012, 2, 4)
    soleil = c + V3((-0.034, -0.003, 0.004))
    boule(R, lum('sol_b', (1.0, 0.55, 0.02), 1.5), 0.0075, soleil, (1, 0.3, 1))
    for i in range(8):
        a = TAU * i / 8
        tube(R, ov, [soleil + V3((0.010 * math.cos(a), 0, 0.010 * math.sin(a))), soleil + V3((0.016 * math.cos(a), 0, 0.016 * math.sin(a)))], [0.0018, 0.0004], 2, 5)
    bleu = pbr('pluie_cad', (0.01, 0.10, 0.45), 0.2, 0.0, 0.5)
    for dx, dz in ((0.028, 0.006), (0.040, 0.008), (0.034, -0.004)):
        boule(R, bleu, 0.0040, c + V3((dx, -0.003, dz)), (0.75, 0.4, 1.35))
    tete = c + V3((0.0, -0.003, 0.036))
    vertg = pbr('gren_cad', (0.08, 0.30, 0.02), 0.3, 0, 0.3)
    boule(R, vertg, 0.0085, tete, (1.25, 0.35, 0.85))
    for s in (-1, 1):
        boule(R, vertg, 0.0042, tete + V3((s * 0.0065, 0, 0.0065)))
        boule(R, pbr('pup_cad', (0, 0, 0), 0.1), 0.0017, tete + V3((s * 0.0065, -0.004, 0.0068)))
    aig = vide(R, c + V3((0, -0.006, 0)), 'aiguille_b')
    fer = pbr('fer_bleui', (0.012, 0.018, 0.08), 0.2, 1.0)
    tube(aig, fer, [(0, 0, -0.014), (0, 0, 0.046)], [0.0042, 0.0014], 2, 6)
    maille('fleche_b', [V3((-0.007, -0.001, 0.040)), V3((0.007, -0.001, 0.040)), V3((0, -0.001, 0.056))], [(0, 1, 2)], fer, aig, lisser=False)
    boule(aig, ov, 0.0080, (0, -0.002, 0), seg=16)
    verre = J.verre_lisible('p_cad', (1.0, 1.0, 1.0), (0.9, 0.9, 1.0), 0.35, 0.8)
    o = boule(R, verre, 0.072, c + V3((0, 0.001, 0)), (1, 0.18, 1), 48)
    o.visible_shadow = False
    # rinceaux
    for s in (-1, 1):
        pts = [(s * 0.086, -0.035, ZB + 0.020), (s * 0.094, -0.035, ZB + 0.085), (s * 0.080, -0.035, ZB + 0.140), (s * 0.088, -0.035, ZB + 0.185)]
        tube(R, ov, pts, [0.0032, 0.0012], 40, 6)
        for k in range(5):
            p = V3(pts[0]).lerp(V3(pts[-1]), (k + 0.5) / 5) + V3((s * 0.002 * (k % 2), 0, 0))
            feuille(R, ov, p, p + V3((-s * 0.016 * (1 if k % 2 else -0.5), -0.002, 0.014)), 0.006, (0, -1, 0), 0.3)
    # l'échelle et sa grenouille
    EX = -0.135
    boite(R, noy, (0.085, 0.080, 0.010), (EX, -0.010, ZB - 0.004), 0.004)
    for s in (-1, 1):
        tube(R, orr, [(EX + s * 0.030, -0.018, ZB), (EX + s * 0.026, -0.010, ZB + 0.215)], 0.0048, 2, 8)
    barreaux = [ZB + 0.028 + 0.034 * i for i in range(6)]
    for z in barreaux:
        tube(R, ov, [(EX - 0.029, -0.017, z), (EX + 0.029, -0.017, z)], 0.0040, 2, 8)
    G, gorge, yeux = grenouille(R, 1.05)
    # le nuage qui pleut
    N = vide(R, (0.050, -0.015, H + 0.130), 'nuage_b')
    nm = mat_col('nuage_bm', 0.35, 0.30, 0.5, relief=0.001, ech=200)
    nu = sculpte(N, nm, [('b', (x, y, z), r) for x, y, z, r in ((-0.032, 0, -0.004, 0.021), (-0.008, -0.004, 0.012, 0.030), (0.026, 0, 0.006, 0.026),
                                                                 (0.046, 0, -0.008, 0.017), (0.006, 0.012, -0.006, 0.025))], 0.003, 4,
                 lambda co, no: V3((0.12, 0.14, 0.24)).lerp(V3((0.72, 0.74, 0.86)), lisse(-0.7, 0.8, no.z)))
    tube(R, orr, [(0.050, 0.010, H + 0.040), (0.068, 0.010, H + 0.080), (0.052, -0.005, H + 0.120)], 0.0035, 20, 6)
    gouttes = [boule(R, pbr('goutte_b%d' % i, (0.25, 0.55, 1.0), 0.03, 0.2, 0.8, Coat_Weight=1.0), 0.0050, (0, 0, 0), (0.75, 0.75, 1.5), 12) for i in range(14)]
    # la pluie de petites grenouilles
    pluie = []
    for i in range(11):
        gg, _, _ = grenouille(R, 0.46, False, 'gg%d' % i)
        pluie.append(gg)
    eclair = vide(R, (0.066, -0.020, H + 0.108), 'eclair_b')
    tube(eclair, lum('eclair_bm', (1.0, 0.80, 0.20), 6), [(0, 0, 0), (0.012, 0, -0.026), (-0.002, 0, -0.026), (0.012, 0, -0.062)], [0.0050, 0.0004], 3, 6) if False else None
    v = [V3((-0.004, 0, 0.0)), V3((0.012, 0, 0.0)), V3((0.003, 0, -0.022)), V3((0.015, 0, -0.022)), V3((-0.006, 0, -0.064)), V3((0.000, 0, -0.030)), V3((-0.012, 0, -0.030))]
    maille('zig', v, [(0, 1, 2, 5, 6), (2, 3, 4, 5)], lum('eclair_bm2', (1.0, 0.78, 0.15), 4.5), eclair, lisser=False)
    L = lampe(R, (0.05, -0.08, H + 0.08), 0.0, (0.6, 0.7, 1.0))
    D[R.name] = dict(aig=aig, G=G, gorge=gorge, yeux=yeux, N=N, gouttes=gouttes, pluie=pluie, eclair=eclair, L=L, barreaux=barreaux, EX=EX, ZB=ZB, H=H)
    return R


def barometre_action(R, n):
    d = D[R.name]
    ZB, H, EX = d['ZB'], d['H'], d['EX']
    bar = d['barreaux']
    # l'aiguille : beau temps, hésite, puis saute sur « grenouilles »
    val = lambda t: (-1.05 + (1.05 + 1.15) * lisse(0.14, 0.30, t) - 1.15 * lisse(0.34, 0.44, t) + 0.0 * t
                     + (1.05) * lisse(0.34, 0.44, t) * 0 - 1.05 * lisse(0.88, 1.0, t))
    val = lambda t: (-1.10 + 2.20 * lisse(0.12, 0.28, t) - 1.10 * lisse(0.38, 0.46, t) - 1.10 * lisse(0.86, 0.98, t) + 0.0)
    trem = lambda t: 0.09 * math.sin(TAU * 12 * t) * bosse(0.28, 0.40, t)
    anime(d['aig'], 'rotation_euler', lambda t: (0, val(t) + trem(t), 0), n)
    # la grenouille grimpe barreau par barreau quand il fait beau, dégringole sous l'averse
    def haut(t):
        u = lisse(0.02, 0.30, t) * 4
        k = int(min(3, u))
        w = u - k
        z = bar[k] + (bar[k + 1] - bar[k]) * lisse(0.25, 0.85, w) + 0.012 * bosse(0.25, 0.85, w)
        chute = lisse(0.44, 0.56, t)
        return z + (bar[0] - z) * chute * chute
    anime(d['G'], 'location', lambda t: (EX, -0.040, haut(t) - 0.004), n)
    anime(d['G'], 'rotation_euler', lambda t: (0.25 * (lisse(0.02, 0.06, t) - lisse(0.28, 0.34, t)), 0.35 * math.sin(TAU * 13 * t) * bosse(0.44, 0.58, t), 0.20), n)
    anime(d['gorge'], 'scale', lambda t: V3((1.15, 0.75, 0.8)) * (1 + 0.9 * (bosse(0.30, 0.38, t) + bosse(0.92, 0.99, t))), n)
    clin = lambda t: max(bosse(0.34, 0.40, t), bosse(0.80, 0.86, t))
    for E in d['yeux']:
        anime(E, 'scale', lambda t: (1, 1, max(0.08, 1 - 0.95 * clin(t))), n)
    orage = lambda t: lisse(0.38, 0.46, t) - lisse(0.84, 0.92, t)
    anime(d['N'], 'scale', lambda t: [0.72 + 0.62 * orage(t) + 0.03 * math.sin(TAU * 8 * t) * orage(t)] * 3, n)
    anime(d['N'], 'location', lambda t: (0.050 + 0.006 * math.sin(TAU * 3 * t), -0.015, H + 0.130 + 0.010 * orage(t)), n)
    flash = lambda t: max(bosse(0.42, 0.47, t), bosse(0.50, 0.53, t), bosse(0.66, 0.70, t))
    anime(d['eclair'], 'scale', lambda t: [max(0.001, 1.2 if flash(t) > 0.2 else 0.001)] * 3, n)
    anime(d['L'].data, 'energy', lambda t: 0.25 * flash(t), n)
    for i, o in enumerate(d['gouttes']):
        a = i * 2.39996
        age = lambda t, i=i: (t * 5 + i * 0.137) % 1
        anime(o, 'location', lambda t, a=a, age=age: (0.050 + 0.045 * math.cos(a), -0.040 + 0.020 * math.sin(a), H + 0.105 - 0.095 * age(t)), n)
        anime(o, 'scale', lambda t, age=age: V3((0.75, 0.75, 1.5)) * max(0.001, orage(t) * math.sin(PI * age(t)) ** 0.5), n)
    g = random.Random(4)
    for i, o in enumerate(d['pluie']):
        t0 = 0.46 + i * 0.030
        xf = g.uniform(-0.04, 0.20) if i % 3 else g.uniform(0.06, 0.17)
        yf = g.uniform(-0.115, -0.060)
        age = lambda t, t0=t0: (t - t0) / 0.14

        def pos(t, xf=xf, yf=yf, age=age, i=i):
            u = min(1.0, max(0.0, age(t)))
            rebond = 0.035 * abs(math.sin(PI * max(0, age(t) - 1) * 2)) * max(0, 1 - max(0, age(t) - 1) * 1.2)
            return (0.050 + (xf - 0.050) * u, -0.030 + (yf + 0.030) * u, max(0.0, (H + 0.095) * (1 - u * u)) + rebond)
        anime(o, 'location', pos, n)
        anime(o, 'rotation_euler', lambda t, age=age, i=i: (0, TAU * max(0, 1 - age(t)) * (1 if i % 2 else -1), (i % 5 - 2) * 0.35), n)
        voir(o, lambda t, t0=t0: t0 <= t < 0.95, n)


entree('p-barometre', barometre, barometre_action, 'Le baromètre annonce : grenouilles. Il ne se trompe jamais.',
       'tic, grondement, puis une averse de « coâ »', 'le nuage crève : il pleut de petites grenouilles', 'l\'entrée',
       pose=0.70, az=8, el=10, marge=1.03)


# ================================================================ 14. le théâtre qui joue tout seul

def theatre():
    R = O._racine('p_theatre')
    g = random.Random(14)
    orr, ov = or_(), or_vif()
    dore = pbr('dore_th', (0.78, 0.46, 0.09), 0.28, 1.0, 0.04)
    rouge = pbr('vel_th', (0.30, 0.003, 0.012), 0.85, 0.0, 0.09, (0.28, 0.003, 0.018), Sheen_Weight=0.9, Sheen_Tint=(1.0, 0.25, 0.25, 1))
    noir = pbr('coulisse', (0.004, 0.003, 0.006), 0.9)
    L_, z0, z1 = 0.185, 0.075, 0.305
    # le soubassement, le plancher, les colonnes, le fronton
    boite(R, bois('acajou_th'), (0.44, 0.15, 0.050), (0, 0.02, 0.035), 0.010)
    boite(R, dore, (0.452, 0.160, 0.010), (0, 0.02, 0.063), 0.004)
    boite(R, dore, (0.452, 0.160, 0.010), (0, 0.02, 0.012), 0.004)
    for x in (-0.20, 0.20):
        for y in (-0.040, 0.080):
            boule(R, orr, 0.015, (x, y, 0.008), seg=14)
    for s in (-1, 1):
        for k in range(3):
            pts = [(s * (0.018 + 0.060 * k), -0.056, 0.026), (s * (0.042 + 0.060 * k), -0.056, 0.048), (s * (0.064 + 0.060 * k), -0.056, 0.030)]
            tube(R, ov, pts, [0.0018, 0.0046, 0.0015], 20, 6)
            boule(R, ov, 0.0055, (s * (0.042 + 0.060 * k), -0.058, 0.032), seg=10)
    for s in (-1, 1):
        x = s * (L_ + 0.016)
        revol(R, dore, [(0.022, z0 - 0.005), (0.020, z0 + 0.012), (0.013, z0 + 0.022), (0.015, z0 + 0.12), (0.012, z1 - 0.020), (0.020, z1 - 0.008), (0.021, z1 + 0.012)],
              32, 40, 'colonne_th', module=lambda a, z: 1 + 0.06 * math.sin(a * 10) * (z0 + 0.03 < z < z1 - 0.03), pos=(x, -0.048, 0))
        boule(R, ov, 0.016, (x, -0.048, z1 + 0.028), seg=16)
    boite(R, dore, (0.40, 0.030, 0.035), (0, -0.046, z1 + 0.008), 0.006)
    for i in range(23):
        boule(R, ov, 0.0050, (-0.17 + 0.34 * i / 22, -0.063, z1 + 0.008), seg=8)
    for a in range(-6, 7):
        q = a / 6 * 1.35
        tube(R, dore, [(0, -0.048, z1 + 0.024), (0.052 * math.sin(q) * 0.7, -0.050, z1 + 0.024 + 0.040 * math.cos(q)), (0.066 * math.sin(q), -0.052, z1 + 0.024 + 0.058 * math.cos(q))], [0.007, 0.0095, 0.002], 14, 8)
    boule(R, pbr('joyau_th', (0.5, 0.005, 0.02), 0.03, 0.4, 0.3, (0.8, 0.01, 0.04), Coat_Weight=1.0), 0.011, (0, -0.062, z1 + 0.028), (1, 0.5, 1))
    for s in (-1, 1):
        tube(R, ov, [(s * 0.04, -0.050, z1 + 0.034), (s * 0.10, -0.050, z1 + 0.048), (s * 0.150, -0.050, z1 + 0.030), (s * 0.135, -0.050, z1 + 0.042)], [0.0075, 0.004, 0.0012], 40, 7)
    # le décor peint, trois plans
    nuit = image_mat('ciel_th', 'p-foret.png', 0.55, 0.9)
    fond = vide(R, (0, 0.072, z0 - 0.006), 'fond_th')
    panneau(fond, nuit, 2 * L_ + 0.01, z1 - z0 + 0.010, (0.06, 0.94), (0.06, 0.94), 'decor')
    coul = image_mat('coulisse_th', 'p-foret.png', 0.30, 0.9, False, (0.55, 0.75, 0.55))
    for k, (y, larg) in enumerate(((0.045, 0.068), (0.012, 0.050))):
        for s in (-1, 1):
            P = vide(R, (s * (L_ - larg / 2), y, z0), 'plan%d%d' % (k, s + 1))

            def bord(i, j, s=s, larg=larg):
                u = i / 10
                v_ = j / 20
                xi = (u - 0.5) * larg
                dedans = (u if s < 0 else 1 - u)
                ondule = 1 - 0.30 * abs(math.sin(v_ * 17 + k)) * (dedans > 0.9) - 0.5 * (v_ > 0.6) * (v_ - 0.6) * (1 - dedans)
                if dedans > 0.5:
                    xi -= -s * -1 * 0 + s * -larg * (1 - ondule) * 0.6
                return xi, v_
            pts, uvs = [], []
            for j in range(21):
                for i in range(11):
                    x, v_ = bord(i, j)
                    pts.append(V3((x, 0, v_ * (z1 - z0 - 0.02 * k))))
                    uvs.append((0.05 + 0.25 * i / 10 if s < 0 else 0.70 + 0.25 * i / 10, 0.05 + 0.9 * v_))
            fc = [(j * 11 + i, j * 11 + i + 1, (j + 1) * 11 + i + 1, (j + 1) * 11 + i) for j in range(20) for i in range(10)]
            maille('coul', pts, fc, coul, P, uvs=uvs, lisser=False)
    boite(R, bois('planches_th', (0.08, 0.030, 0.008), (0.34, 0.16, 0.05), 'y'), (2 * L_ + 0.02, 0.125, 0.006), (0, 0.012, z0 - 0.007), 0.001)
    for s in (-1, 1):
        boite(R, noir, (0.006, 0.12, z1 - z0), (s * (L_ + 0.004), 0.015, (z0 + z1) / 2), 0.0)
    # les yeux dans la forêt : ils n'étaient pas prévus
    yeux = []
    for s in (-1, 1):
        E = vide(R, (s * 0.032 + 0.004, 0.068, z0 + 0.150), 'oeil_th%d' % (s + 1))
        boule(E, lum('yeux_th', (1.0, 0.62, 0.04), 2.2), 0.015, (0, 0, 0), (1.0, 0.25, 0.72), 24)
        boule(E, pbr('fente_th', (0.002, 0.001, 0.0), 0.2), 0.0085, (0, -0.0048, 0), (0.35, 0.3, 1.0), 16)
        yeux.append(E)
    # les étoiles au bout de leurs fils
    etoiles = []
    for i, (x, z, r) in enumerate(((-0.105, 0.245, 0.019), (-0.040, 0.215, 0.015), (0.052, 0.262, 0.017), (0.112, 0.225, 0.020))):
        E = vide(R, (x, -0.020 + 0.012 * (i % 2), z1), 'etoile_th%d' % i)
        tube(E, pbr('fil_th%d' % i, (0.85, 0.65, 0.25), 0.4, 0.6, 0.2), [(0, 0, 0), (0, 0, -(z1 - z))], 0.0008, 2, 4)
        etoile(E, lum('et_th%d' % i, (1.0, 0.70, 0.14), 1.9), r, (0, 0, -(z1 - z)), 0.3)
        etoiles.append(E)
    # le cygne de papier qui traverse la scène
    C = vide(R, (0, -0.012, z0 + 0.03), 'cygne')
    blanc = pbr('papier_cy', (0.90, 0.84, 0.70), 0.8, 0.0, 0.34, (1.0, 0.90, 0.70))
    maille('corps_cy', [V3((-0.045, 0, 0.018)), V3((-0.020, -0.012, 0.0)), V3((0.030, 0, 0.002)), V3((0.020, 0, 0.030)), V3((-0.022, 0.012, 0.0))],
           [(0, 1, 3), (1, 2, 3), (0, 3, 4), (3, 2, 4), (0, 4, 1), (1, 4, 2)], blanc, C, lisser=False)
    tube(C, blanc, [(0.022, 0, 0.018), (0.046, 0, 0.032), (0.036, 0, 0.056), (0.048, 0, 0.072)], [0.0075, 0.0038], 24, 6)
    maille('bec_cy', [V3((0.044, -0.002, 0.076)), V3((0.068, -0.002, 0.066)), V3((0.046, -0.002, 0.066))], [(0, 1, 2)], pbr('bec_cy', (1.0, 0.35, 0.0), 0.4, 0, 0.5), C, lisser=False)
    boule(C, pbr('oeil_cy', (0, 0, 0), 0.1), 0.0025, (0.048, -0.0045, 0.072), seg=8)
    maille('aile_cy', [V3((-0.030, -0.013, 0.012)), V3((0.012, -0.013, 0.016)), V3((-0.040, -0.016, 0.050))], [(0, 1, 2)], blanc, C, lisser=False)
    tube(C, orr, [(0, 0, -0.030), (0, 0, 0.0)], 0.0018, 2, 5)
    # les rideaux
    rideaux = []
    for s in (-1, 1):
        def rid(ouv, s=s):
            def f(u, v_):
                serre = math.exp(-((v_ - 0.36) / 0.20) ** 2)
                larg = (L_ + 0.004) * (1 - ouv * (0.60 + 0.24 * serre + 0.06 * (1 - v_)))
                x = s * (L_ + 0.004 - larg * u)
                y = -0.036 + 0.009 * math.sin(u * 34 * (0.5 + larg / L_ / 2) + v_ * 3)
                return V3((x, y, z0 + (z1 - z0) * v_))
            return grille(40, 30, f)
        v, f = rid(0)
        o = maille('rideau_th', v, f, rouge, R)
        cordon = tube(R, ov, [(s * (L_ + 0.004), -0.046, z0 + 0.092), (s * (L_ - 0.030), -0.050, z0 + 0.082), (s * (L_ - 0.052), -0.046, z0 + 0.094)], 0.0048, 24, 8)
        gland = tube(R, ov, [(s * (L_ - 0.030), -0.052, z0 + 0.080), (s * (L_ - 0.028), -0.054, z0 + 0.046)], [0.0035, 0.011], 6, 10)
        rideaux.append((o, rid, cordon, gland))
    # la frise du haut
    v, f = grille(96, 6, lambda u, v_: V3(((u - 0.5) * 2 * L_, -0.044 + 0.006 * math.sin(u * 60), z1 - 0.004 - v_ * (0.022 + 0.020 * abs(math.sin(u * PI * 6))))))
    maille('frise_th', v, f, rouge, R)
    tube(R, ov, [((u - 0.5) * 2 * L_, -0.052, z1 - 0.026 - 0.020 * abs(math.sin(u * PI * 6))) for u in [i / 96 for i in range(97)]], 0.0032, 192, 6)
    # la rampe
    for i in range(9):
        x = -0.15 + 0.0375 * i
        boule(R, dore, 0.0085, (x, -0.056, z0 - 0.002), (1, 0.8, 0.7), 10)
        boule(R, lum('rampe_th', (1.0, 0.62, 0.18), 4.0), 0.0045, (x, -0.052, z0 + 0.004), seg=8)
    lampes = [lampe(R, (x, -0.022, z0 + 0.016), 0.03, (1.0, 0.62, 0.22), 0.012) for x in (-0.11, 0.0, 0.11)]
    D[R.name] = dict(rideaux=rideaux, etoiles=etoiles, C=C, yeux=yeux, nuit=nuit, lampes=lampes, z0=z0, z1=z1, fond=fond)
    return R


def theatre_action(R, n):
    d = D[R.name]
    z0, z1 = d['z0'], d['z1']
    ouv = lambda t: lisse(0.06, 0.24, t) - lisse(0.84, 0.97, t)
    for o, rid, cordon, gland in d['rideaux']:
        cle_forme(o, lambda t, rid=rid: rid(ouv(t))[0], n)
        voir(cordon, lambda t: ouv(t) > 0.75, n)
        voir(gland, lambda t: ouv(t) > 0.75, n)
    for i, E in enumerate(d['etoiles']):
        p = E.location.copy()
        desc = lambda t, i=i: lisse(0.14 + i * 0.04, 0.34 + i * 0.04, t) - lisse(0.78, 0.90, t)
        anime(E, 'location', lambda t, p=p, desc=desc: p + V3((0, 0, 0.115 * (1 - desc(t)))), n)
        anime(E, 'rotation_euler', lambda t, i=i: (0, 0.14 * math.sin(TAU * 3 * t + i), 0.7 * math.sin(TAU * 2 * t + i * 2)), n)
    traverse = lambda t: lisse(0.24, 0.64, t)
    anime(d['C'], 'location', lambda t: (-0.215 + 0.43 * traverse(t), -0.010, z0 + 0.036 + 0.009 * math.sin(TAU * 9 * t)), n)
    anime(d['C'], 'rotation_euler', lambda t: (0, 0.10 * math.sin(TAU * 9 * t + 1), 0), n)
    voir(d['C'], lambda t: 0.30 < t < 0.60, n)
    anime(d['C'], 'scale', lambda t: [1.15] * 3, n)
    # puis la forêt s'assombrit et ouvre les yeux
    sombre = lambda t: lisse(0.60, 0.68, t) - lisse(0.82, 0.88, t)
    J.anime_val(J.force_de(d['nuit']), lambda t: 0.55 - 0.46 * sombre(t), n)
    for i, L in enumerate(d['lampes']):
        anime(L.data, 'energy', lambda t: 0.03 * (1 - 0.85 * sombre(t)), n)
    ouvre = lambda t: (lisse(0.64, 0.70, t) - lisse(0.84, 0.88, t)) * (1 - bosse(0.75, 0.79, t))
    for E in d['yeux']:
        anime(E, 'scale', lambda t: [1.25, 1, max(0.02, ouvre(t)) * 1.25], n)
        voir(E, lambda t: ouvre(t) > 0.03, n)


entree('p-theatre', theatre, theatre_action, 'Le petit théâtre joue sans personne. Ce soir, la forêt regarde la salle.',
       'trois coups, boîte à musique, puis un silence', 'les rideaux s\'ouvrent, deux grands yeux dans le décor', 'le salon',
       pose=0.72, az=6, el=7, marge=1.02)


# ================================================================ 15. la boîte à surprise

def boite_hibou():
    R = O._racine('p_boite_hibou')
    g = random.Random(15)
    orr, ov = or_(), or_vif()
    tole = pbr('tole_bleue', (0.012, 0.11, 0.15), 0.28, 0.4, 0.08, (0.012, 0.13, 0.18), Coat_Weight=0.8)
    rouge = pbr('tole_rouge', (0.45, 0.04, 0.012), 0.28, 0.3, 0.10, Coat_Weight=0.8)
    feuil = pbr('tole_vert', (0.16, 0.30, 0.03), 0.3, 0.2, 0.14)
    L_, H_, z0 = 0.150, 0.130, 0.018
    for x in (-1, 1):
        for y in (-1, 1):
            boule(R, orr, 0.016, (x * 0.062, y * 0.062, 0.015), seg=16)
    boite(R, tole, (L_, L_, 0.012), (0, 0, z0 + 0.010), 0.003)
    for s in (-1, 1):
        boite(R, tole, (L_, 0.008, H_), (0, s * (L_ / 2 - 0.004), z0 + H_ / 2 + 0.008), 0.002)
        boite(R, tole, (0.008, L_ - 0.012, H_), (s * (L_ / 2 - 0.004), 0, z0 + H_ / 2 + 0.008), 0.002)
    zt = z0 + H_ + 0.008
    for x in (-1, 1):
        for y in (-1, 1):
            tube(R, ov, [(x * L_ / 2, y * L_ / 2, z0 + 0.008), (x * L_ / 2, y * L_ / 2, zt)], 0.0065, 2, 10)
            boule(R, ov, 0.0095, (x * L_ / 2, y * L_ / 2, zt), seg=12)
    for z in (z0 + 0.012, zt - 0.004):
        for s in (-1, 1):
            tube(R, ov, [(-L_ / 2, s * L_ / 2, z), (L_ / 2, s * L_ / 2, z)], 0.0045, 2, 8)
            tube(R, ov, [(s * L_ / 2, -L_ / 2, z), (s * L_ / 2, L_ / 2, z)], 0.0045, 2, 8)
    # les fleurs peintes, en léger relief
    def bouquet(M_):
        tube(M_, feuil, [(0, 0, -0.046), (0.006, 0, -0.016), (-0.002, 0, 0.018)], 0.0028, 20, 6)
        for x, z, a in ((-0.004, -0.028, 2.5), (0.006, -0.018, 0.6), (-0.003, -0.002, 2.2), (0.002, 0.006, 0.9)):
            feuille(M_, feuil, (x, 0, z), (x + 0.030 * math.cos(a), 0, z + 0.022 * math.sin(a)), 0.009, (0, -1, 0), 0.25)
        for x, z, r in ((-0.002, 0.030, 0.020), (-0.036, 0.004, 0.012), (0.036, 0.018, 0.013)):
            for i in range(7):
                a = TAU * i / 7
                boule(M_, rouge, r * 0.52, (x + r * 0.62 * math.cos(a), 0, z + r * 0.62 * math.sin(a)), (1, 0.2, 1), 12)
            boule(M_, ov, r * 0.34, (x, -0.003, z), (1, 0.5, 1), 12)
    for i, (pos, rz) in enumerate((((0, -L_ / 2 - 0.001, z0 + H_ / 2 + 0.010), 0.0), ((L_ / 2 + 0.001, 0, z0 + H_ / 2 + 0.010), PI / 2), ((-L_ / 2 - 0.001, 0, z0 + H_ / 2 + 0.010), -PI / 2))):
        M_ = vide(R, pos, 'bouquet%d' % i)
        M_.rotation_euler = (0, 0, rz)
        bouquet(M_)
    # la manivelle
    K = vide(R, (L_ / 2 + 0.006, -0.010, z0 + 0.070), 'manivelle')
    tube(K, orr, [(0, 0, 0), (0.024, 0, 0), (0.026, 0, -0.036), (0.046, 0, -0.036)], 0.0048, 20, 8)
    boule(K, rouge, 0.012, (0.052, 0, -0.036), (1.5, 1, 1), 16)
    # le couvercle
    V = vide(R, (0, L_ / 2, zt), 'couvercle_h')
    boite(V, tole, (L_ + 0.006, L_ + 0.006, 0.014), (0, -L_ / 2, 0.009), 0.004)
    O._anneau(V, ov, 0.046, 0.005, 0.004, (0, -L_ / 2, 0.017), seg=48)
    boule(V, rouge, 0.018, (0, -L_ / 2, 0.018), (1, 1, 0.5), 16)
    boite(V, pbr('dedans_h', (0.40, 0.20, 0.05), 0.6, 0.2, 0.08), (L_ - 0.016, L_ - 0.016, 0.002), (0, -L_ / 2, 0.001), 0.0)
    # le ressort
    acier = pbr('ressort_h', (0.80, 0.62, 0.30), 0.22, 1.0, 0.04)

    def ressort(h, dx):
        pts = []
        for i in range(161):
            u = i / 160
            a = TAU * 6 * u
            pts.append(V3((0.036 * math.cos(a) + dx * u * u, 0.036 * math.sin(a), z0 + 0.025 + h * u)))
        v, f = [], []
        O._tube_data(v, f, pts, 0.0050, 6)
        return v, f
    v, f = ressort(0.19, 0)
    res = maille('ressort', v, f, acier, R)
    # le hibou
    H = vide(R, (0, 0, zt + 0.07), 'hibou')
    duvet = mat_col('duvet_h', 0.8, 0.16, relief=0.002, ech=300, Sheen_Weight=0.6)
    brun, beige = V3((0.24, 0.115, 0.038)), V3((0.88, 0.70, 0.44))
    sculpte(H, duvet, [('b', (0, 0, 0.018), 0.050, (1.0, 0.85, 1.0)), ('b', (0, 0, 0.066), 0.048, (1.12, 0.9, 0.9))], 0.0032, 2,
            lambda co, no: brun.lerp(beige, lisse(-0.015, -0.040, co.y) * lisse(0.060, 0.030, co.z)).lerp(V3((0.08, 0.035, 0.012)), max(0, noise.noise(co * 130)) * 0.9))
    plumes = ([], [], [], [])
    for i in range(180):
        a = g.uniform(0, TAU)
        z = g.uniform(-0.004, 0.092)
        r = 0.046 if z > 0.04 else 0.048
        d_ = V3((math.cos(a), math.sin(a) * 0.85, 0))
        if d_.y < -0.55 and z > 0.040:
            continue
        p = d_ * (r * (1 - 0.5 * abs((z - 0.045) / 0.07) ** 2)) + V3((0, 0, z))
        _plume(plumes, p, (d_ * 0.012 + V3((0, 0, -0.016))) * g.uniform(0.8, 1.4), d_.cross(V3((0, 0, 1))), 0.0052, d_ * 0.005, 0.0, 0.1, 6)
    v, f, col, al = plumes
    col = [brun.lerp(beige, 0.5 * max(0, noise.noise(p * 90)) + 0.35 * (i % 5 == 2)) for i, p in enumerate(v)]
    maille('plumage', v, f, duvet, H, col=col)
    yeux, paup = [], []
    for s in (-1, 1):
        for i in range(18):
            a = TAU * i / 18
            q = V3((s * 0.022 + 0.020 * math.cos(a), -0.040, 0.070 + 0.020 * math.sin(a)))
            tube(H, pbr('disque_h%d%d' % (s, i), (0.90, 0.72, 0.46), 0.7, 0, 0.18), [q, q + V3((0.010 * math.cos(a), 0.004, 0.010 * math.sin(a)))], [0.0055, 0.0006], 4, 5)
        E = vide(H, (s * 0.022, -0.043, 0.070), 'oeil_h%d' % (s + 1))
        boule(E, pbr('iris_h%d' % s, (1.0, 0.55, 0.01), 0.05, 0.3, 0.6, Coat_Weight=1.0), 0.0185, (0, 0, 0), (1, 0.55, 1))
        boule(E, pbr('pup_h%d' % s, (0.002, 0.001, 0.0), 0.02), 0.0112, (0, -0.0085, 0), (1, 0.45, 1))
        boule(E, lum('gl_h', (1, 1, 1), 5), 0.0034, (-0.0055, -0.0140, 0.0060), seg=8)
        yeux.append(E)
        A = vide(H, (s * 0.046, 0.0, 0.040), 'aile_h%d' % (s + 1))
        pl = ([], [], [], [])
        for i in range(9):
            a = 0.35 - i * 0.19
            lg = 0.075 - 0.003 * i
            _plume(pl, (s * 0.002, 0.001 * i, 0.012 - 0.004 * i), (s * math.cos(a) * lg, 0, math.sin(a) * lg), (-s * math.sin(a), 0, math.cos(a)), 0.0095, (0, 0, -0.012), 0.0, 0.1, 10)
        v, f, col, al = pl
        col = [brun.lerp(beige, 0.75 if (i // 5) % 3 == 0 else 0.15) for i in range(len(v))]
        maille('plumes_a', v, f, duvet, A, col=col)
        paup.append(A)
        tube(H, pbr('aigrette_h%d' % s, (0.22, 0.10, 0.03), 0.8, 0, 0.15), [(s * 0.028, -0.012, 0.100), (s * 0.050, -0.012, 0.124)], [0.0105, 0.0006], 6, 8)
    corne = pbr('bec_h2', (1.0, 0.48, 0.02), 0.25, 0.0, 0.25, Coat_Weight=0.6)
    tube(H, corne, [(0, -0.045, 0.062), (0, -0.056, 0.054), (0, -0.053, 0.042)], [0.0085, 0.0048, 0.0006], 16, 8)
    bec_bas = vide(H, (0, -0.043, 0.048), 'bec_bas')
    tube(bec_bas, corne, [(0, 0, 0), (0, -0.008, -0.004)], [0.0055, 0.0008], 6, 8)
    # le chapeau
    ch = vide(H, (0.012, -0.002, 0.108), 'chapeau_h')
    ch.rotation_euler = (0.0, 0.25, 0)
    feutre = pbr('feutre', (0.34, 0.006, 0.025), 0.85, 0.0, 0.12, Sheen_Weight=0.8)
    revol(ch, feutre, [(0.001, 0.0), (0.042, 0.0), (0.043, 0.004), (0.028, 0.006), (0.024, 0.032), (0.022, 0.036), (0.001, 0.038)], 40, 30, 'chapeau_')
    O._anneau(ch, ov, 0.027, 0.008, 0.004, (0, 0, 0.011), seg=40)
    for i in range(6):
        a = TAU * i / 6
        boule(ch, ov, 0.0052, (0.006 * math.cos(a), -0.029, 0.014 + 0.006 * math.sin(a)), seg=10)
    feuille(ch, pbr('plume_ch', (0.90, 0.70, 0.35), 0.7, 0, 0.2), (-0.022, -0.010, 0.010), (-0.066, 0.0, 0.066), 0.011, (0, -1, 0), 0.4)
    # les confettis et les plumes perdues
    coul = [lum('conf%d' % i, c, 1.5) for i, c in enumerate(((1.0, 0.10, 0.18), (1.0, 0.70, 0.04), (0.10, 0.55, 1.0), (0.25, 0.85, 0.20), (0.75, 0.25, 1.0)))]
    confettis = [boite(R, coul[i % 5], (0.009, 0.0012, 0.0055), (0, 0, 0), 0.0) for i in range(90)]
    D[R.name] = dict(V=V, K=K, res=res, ressort=ressort, H=H, yeux=yeux, ailes=paup, bec=bec_bas, ch=ch, confettis=confettis, z0=z0, zt=zt)
    return R


def boite_hibou_action(R, n):
    d = D[R.name]
    z0, zt = d['z0'], d['zt']
    anime(d['K'], 'rotation_euler', lambda t: (TAU * 3 * lisse(0.0, 0.26, t) - TAU * 2 * lisse(0.84, 1.0, t), 0, 0), n)

    def h(t):
        if t < 0.26:
            return 0.030
        if t < 0.80:
            a = t - 0.26
            return 0.030 + 0.185 * (1 - math.exp(-a * 16) * math.cos(a * 42))
        return 0.215 - 0.185 * lisse(0.80, 0.93, t)
    dx = lambda t: 0.052 * math.sin(max(0, t - 0.30) * 24) * math.exp(-max(0, t - 0.30) * 3.2) * (1 - lisse(0.76, 0.86, t))
    cle_forme(d['res'], lambda t: d['ressort'](h(t), dx(t))[0], n)
    sorti = lambda t: lisse(0.26, 0.31, t) - lisse(0.86, 0.93, t)
    anime(d['H'], 'location', lambda t: (dx(t), 0, z0 + 0.025 + h(t) + 0.012 - 0.070 * (1 - sorti(t))), n)
    anime(d['H'], 'rotation_euler', lambda t: (0, dx(t) * 5 + 0.20 * math.sin(TAU * 5 * t) * bosse(0.62, 0.74, t), 0.35 * bosse(0.48, 0.64, t) - 0.35 * bosse(0.62, 0.78, t)), n)
    anime(d['H'], 'scale', lambda t: [(0.35 + 0.65 * sorti(t))] * 3, n)
    voir(d['H'], lambda t: sorti(t) > 0.04, n)
    couv = lambda t: lisse(0.25, 0.30, t) - lisse(0.90, 0.97, t) + 0.05 * bosse(0.18, 0.25, t)
    anime(d['V'], 'rotation_euler', lambda t: (-1.95 * couv(t) + 0.16 * math.sin(max(0, t - 0.31) * 60) * math.exp(-max(0, t - 0.31) * 14) * (t > 0.31) * (1 - lisse(0.85, 0.9, t)), 0, 0), n)
    atchi = lambda t: bosse(0.64, 0.72, t)
    for A in d['ailes']:
        s = 1 if A.location.x > 0 else -1
        anime(A, 'rotation_euler', lambda t, s=s: (0, -s * (0.25 + 0.65 * math.sin(TAU * 8 * t) * (bosse(0.28, 0.52, t) + atchi(t))), 0), n)
    clin = lambda t: max(bosse(0.52, 0.57, t), bosse(0.62, 0.72, t))
    for E in d['yeux']:
        anime(E, 'scale', lambda t: (1, 1, max(0.08, 1 - 0.95 * clin(t))), n)
    anime(d['bec'], 'rotation_euler', lambda t: (0.9 * (bosse(0.30, 0.44, t) + atchi(t)), 0, 0), n)
    anime(d['ch'], 'location', lambda t: (0.012 + 0.012 * bosse(0.68, 0.82, t), -0.002, 0.108 + 0.052 * bosse(0.66, 0.82, t)), n)
    anime(d['ch'], 'rotation_euler', lambda t: (0, 0.25 + TAU * lisse(0.66, 0.82, t), 0), n)
    g = random.Random(6)
    for i, o in enumerate(d['confettis']):
        a, vr, vz = g.uniform(0, TAU), g.uniform(0.06, 0.20), g.uniform(0.22, 0.48)
        age = lambda t: (t - 0.28) / 0.55
        anime(o, 'location', lambda t, a=a, vr=vr, vz=vz: (vr * math.cos(a) * min(1, max(0, age(t))) ** 0.6 + 0.008 * math.sin(20 * t + a),
                                                          vr * math.sin(a) * 0.6 * min(1, max(0, age(t))) ** 0.6,
                                                          max(0.004, zt + vz * min(1, max(0, age(t))) - (vz * 1.35) * min(1, max(0, age(t))) ** 2)), n)
        anime(o, 'rotation_euler', lambda t, i=i: (TAU * 3 * t + i, TAU * 2 * t + i * 2, i), n)
        voir(o, lambda t: 0.29 <= t < 0.88, n)


entree('p-boite-hibou', boite_hibou, boite_hibou_action, 'Tournez la manivelle. Le hibou déteste ça.',
       'ritournelle grinçante, « boïng », un « hou » vexé', 'le hibou jaillit dans les confettis', 'la salle de jeux',
       pose=0.46, az=14, el=12, marge=1.03)


# ================================================================ 16. le serpent du panier

def serpent():
    R = O._racine('p_serpent')
    g = random.Random(16)
    orr, ov = or_(), or_vif()
    zt = socle(R, 0.170, 0.028)
    osier = pbr('osier_s', (0.44, 0.19, 0.045), 0.5, 0.0, 0.06)
    osier2 = pbr('osier_s2', (0.22, 0.085, 0.020), 0.55, 0.0, 0.04)
    rp = lambda z: O._interp([(0.0, 0.078), (0.4, 0.096), (0.8, 0.100), (1.0, 0.106)], z)
    HP = 0.135
    for k in range(34):
        a = TAU * k / 34
        tube(R, osier2, [(rp(u) * math.cos(a), rp(u) * math.sin(a), zt + HP * u) for u in [i / 8 for i in range(9)]], 0.0040, 16, 5)
    for i in range(16):
        u = (i + 0.5) / 16
        tube(R, osier, [((rp(u) + 0.0040 * math.sin(a * 17 + i * PI)) * math.cos(a), (rp(u) + 0.0040 * math.sin(a * 17 + i * PI)) * math.sin(a), zt + HP * u)
                        for a in [TAU * j / 136 for j in range(137)]], 0.0044, 272, 5)
    for k in range(3):
        tube(R, osier, [((0.108 + 0.005 * math.sin(a * 16 + k * 2.1)) * math.cos(a), (0.108 + 0.005 * math.sin(a * 16 + k * 2.1)) * math.sin(a), zt + HP + 0.005 * math.cos(a * 16 + k * 2.1))
                        for a in [TAU * j / 200 for j in range(201)]], 0.0062, 400, 7)
    for k in (0, 1):
        tube(R, osier, [(0.104 * math.cos(a) + 0.004 * math.sin(a * 24 + k * PI), 0.018 + 0.004 * math.cos(a * 24 + k * PI), zt + HP + 0.150 * math.sin(a))
                        for a in [PI * j / 80 for j in range(81)]], 0.0052, 160, 6)
    # le serpent : enroulé deux fois autour du panier, la queue au sol, la tête qui monte du dedans
    emaux = mat_col('emaux_s', 0.16, 0.14, 0.35, Coat_Weight=1.0)
    nt = emaux.node_tree
    vo = nt.nodes.new('ShaderNodeTexVoronoi')
    vo.feature = 'DISTANCE_TO_EDGE'
    vo.inputs['Scale'].default_value = 95
    nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Object'], vo.inputs['Vector'])
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value, bp.inputs['Distance'].default_value = 1.0, 0.0035
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Max'].default_value = 0.12
    nt.links.new(vo.outputs['Distance'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], nt.nodes['Principled BSDF'].inputs['Normal'])

    def corps(t, monte, balance):
        pts = []
        for i in range(70):               # deux tours autour du panier, en montant
            u = i / 69
            a = -PI * 0.15 + u * TAU * 1.85
            z = zt + 0.014 + 0.092 * u + 0.004 * math.sin(a * 3 - TAU * 2 * t)
            r = rp((z - zt) / HP) + 0.021 * (1 - 0.35 * (1 - u) ** 2)
            pts.append(V3((r * math.cos(a), r * math.sin(a), z)))
        fin = pts[-1]
        haut = V3((0.020 + balance, -0.080, zt + HP + 0.030 + 0.125 * monte))
        pts += [fin * 0.9 + V3((0, 0, HP * 0.35 + zt * 0.1)), V3((-0.065, 0.040, zt + HP + 0.020)), V3((0.015 - balance * 0.5, 0.045, zt + HP + 0.015 + 0.030 * monte)),
                V3((0.040 - balance * 0.6, -0.010, zt + HP + 0.020 + 0.070 * monte)), haut + V3((-0.005, 0.030, -0.030)), haut]
        res = O._catmull(pts, 220)
        return res, haut

    def geo(t, monte, balance):
        pts, haut = corps(t, monte, balance)
        v, col = [], []
        m_ = 20
        lg = len(pts)
        for i, ((tg, a, b), p) in enumerate(zip(O._reperes(pts), pts)):
            u = i / (lg - 1)
            r = 0.0215 * min(1.0, 0.12 + 2.6 * u) * (1 - 0.30 * lisse(0.86, 0.99, u))
            cote = tg.cross(V3((0, 0, 1)))
            cote = cote.normalized() if cote.length > 1e-4 else V3((1, 0, 0))
            dos = cote.cross(tg).normalized()
            dehors = V3((p.x, p.y, 0)).normalized() * 0.8 + V3((0, 0, 0.6))
            for j in range(m_):
                q = TAU * j / m_
                d_ = cote * math.cos(q) + dos * math.sin(q)
                v.append(p + d_ * r)
                face = d_.dot(dehors.normalized())
                c = V3((0.004, 0.13, 0.075)).lerp(V3((0.02, 0.33, 0.14)), 0.5 + 0.5 * math.sin(u * 140))
                if math.sin(u * 70) > 0.55 and face > 0.25:
                    c = V3((0.90, 0.55, 0.05))
                c = c.lerp(V3((0.85, 0.72, 0.30)), lisse(-0.35, -0.75, face))
                col.append(c)
        f = [(i * m_ + j, i * m_ + (j + 1) % m_, (i + 1) * m_ + (j + 1) % m_, (i + 1) * m_ + j) for i in range(lg - 1) for j in range(m_)]
        f += [tuple(range(m_ - 1, -1, -1)), tuple(range((lg - 1) * m_, lg * m_))]
        return v, f, col, haut
    v, f, col, haut = geo(0.0, 1.0, 0.0)
    S = maille('serpent', v, f, emaux, R, col=col)
    T = vide(R, haut, 'tete_s')
    tete_m = mat_col('tete_sm', 0.16, 0.16, 0.35, Coat_Weight=1.0)
    sculpte(T, tete_m, [('b', (0, 0.002, 0.004), 0.031, (1.05, 1.0, 0.82)), ('b', (0, -0.030, -0.002), 0.022, (1.05, 1.15, 0.70)),
                        ('b', (-0.020, -0.006, 0.014), 0.014), ('b', (0.020, -0.006, 0.014), 0.014)], 0.0022, 2,
            lambda co, no: V3((0.85, 0.72, 0.30)) if co.z < -0.006 else V3((0.012, 0.25, 0.11)).lerp(V3((0.80, 0.52, 0.06)), lisse(0.5, 0.9, noise.noise(co * 150) + 0.35)))
    yeux = []
    for s in (-1, 1):
        E = vide(T, (s * 0.0215, -0.0185, 0.0150), 'oeil_s%d' % (s + 1))
        boule(E, pbr('iris_s%d' % s, (1.0, 0.52, 0.01), 0.04, 0.3, 0.65, Coat_Weight=1.0), 0.0122, (0, 0, 0))
        boule(E, pbr('pup_s%d' % s, (0.002, 0.0, 0.0), 0.02), 0.0076, (s * 0.002, -0.0082, 0), (0.55, 0.45, 1.1))
        boule(E, lum('gl_s', (1, 1, 1), 5), 0.0024, (-0.0036, -0.0115, 0.0048), seg=8)
        # la spirale qui hypnotise
        Sp = vide(T, (s * 0.0225, -0.0300, 0.0150), 'spirale%d' % (s + 1))
        boule(Sp, lum('fond_spi', (0.95, 0.62, 0.02), 1.0), 0.0108, (0, 0.002, 0), (1, 0.25, 1))
        tube(Sp, lum('trait_spi', (0.35, 0.01, 0.30), 1.0), [(0.0100 * (i / 60) * math.cos(i / 60 * TAU * 2.6), -0.002, 0.0100 * (i / 60) * math.sin(i / 60 * TAU * 2.6)) for i in range(61)],
             0.0017, 80, 5)
        yeux.append((E, Sp, s))
        boule(T, pbr('narine_s', (0.005, 0.02, 0.008), 0.5), 0.0028, (s * 0.0075, -0.054, 0.004))
    tube(T, pbr('sourire_s', (0.02, 0.06, 0.02), 0.5), [(-0.020, -0.034, -0.006), (-0.008, -0.052, -0.008), (0.008, -0.052, -0.008), (0.020, -0.034, -0.006)], 0.0012, 24, 5)
    langue = vide(T, (0, -0.052, -0.008), 'langue_s')
    rose = pbr('langue_sm', (0.80, 0.03, 0.10), 0.3, 0.0, 0.4)
    tube(langue, rose, [(0, 0, 0), (0, -0.028, -0.004)], 0.0024, 4, 6)
    for s in (-1, 1):
        tube(langue, rose, [(0, -0.028, -0.004), (s * 0.010, -0.042, -0.002)], [0.0022, 0.0003], 4, 6)
    # une toute petite tête timide, à l'autre bout du panier
    petit = vide(R, (-0.058, -0.050, zt + HP), 'petit')
    tube(petit, pbr('petit_c', (0.06, 0.38, 0.12), 0.2, 0.3, 0.16, Coat_Weight=1.0), [(0, 0, -0.06), (0.004, -0.004, 0.0), (0, -0.008, 0.028)], 0.0095, 20, 10)
    boule(petit, pbr('petit_t', (0.08, 0.42, 0.13), 0.2, 0.3, 0.18, Coat_Weight=1.0), 0.0150, (0, -0.012, 0.035), (1.0, 1.1, 0.85))
    for s in (-1, 1):
        boule(petit, pbr('petit_i', (1.0, 0.6, 0.02), 0.05, 0.2, 0.6), 0.0062, (s * 0.0090, -0.0235, 0.0405))
        boule(petit, pbr('petit_p', (0, 0, 0), 0.03), 0.0038, (s * 0.0095, -0.0290, 0.0405))
        boule(petit, lum('petit_g', (1, 1, 1), 5), 0.0012, (s * 0.0095 - 0.002, -0.0325, 0.0425), seg=8)
    et = grains(R, lum('charme_s', (0.60, 0.16, 1.0), 2.2), 24, 0.0024)
    D[R.name] = dict(S=S, geo=geo, T=T, yeux=yeux, langue=langue, petit=petit, et=et, zt=zt, HP=HP)
    return R


def serpent_action(R, n):
    d = D[R.name]
    zt, HP = d['zt'], d['HP']
    monte = lambda t: 0.10 + 0.90 * (lisse(0.06, 0.34, t) - lisse(0.84, 0.99, t))
    balance = lambda t: 0.045 * math.sin(TAU * 3 * t) * (lisse(0.30, 0.40, t) - lisse(0.76, 0.86, t))
    cle_forme(d['S'], lambda t: d['geo'](t, monte(t), balance(t))[0], n)
    haut = lambda t: V3((0.020 + balance(t), -0.080, zt + HP + 0.030 + 0.125 * monte(t)))
    anime(d['T'], 'location', lambda t: haut(t) + V3((0, -0.008, 0)), n)
    anime(d['T'], 'rotation_euler', lambda t: (0.05 * math.sin(TAU * 2 * t), 0.35 * math.sin(TAU * 3 * t + 1) * (lisse(0.30, 0.40, t) - lisse(0.76, 0.86, t)), 0.10 * math.sin(TAU * t)), n)
    anime(d['T'], 'scale', lambda t: [1.22] * 3, n)
    anime(d['langue'], 'scale', lambda t: [max(0.001, max(bosse(0.20, 0.28, t), bosse(0.31, 0.37, t), bosse(0.80, 0.86, t)))] * 3, n)
    hyp = lambda t: 0.40 < t < 0.70
    for E, Sp, s in d['yeux']:
        clin = lambda t, s=s: bosse(0.72, 0.82, t) * (s > 0) + bosse(0.16, 0.20, t)
        anime(E, 'scale', lambda t, clin=clin: (1, 1, max(0.08, 1 - 0.95 * clin(t))), n)
        voir(Sp, hyp, n)
        anime(Sp, 'rotation_euler', lambda t, s=s: (0, s * TAU * 9 * t, 0), n)
        anime(Sp, 'scale', lambda t: [1 + 0.25 * math.sin(TAU * 8 * t)] * 3, n)
    sort = lambda t: lisse(0.52, 0.60, t) - lisse(0.76, 0.80, t)
    anime(d['petit'], 'location', lambda t: (-0.058, -0.050, zt + HP - 0.050 + 0.082 * sort(t)), n)
    anime(d['petit'], 'rotation_euler', lambda t: (0, 0.30 * math.sin(TAU * 7 * t) * sort(t), 0.45 * bosse(0.60, 0.76, t)), n)
    voir(d['petit'], lambda t: sort(t) > 0.05, n)
    for i, o in enumerate(d['et']):
        ph = i / len(d['et'])
        anime(o, 'location', lambda t, ph=ph: haut(t) + V3((0.075 * math.cos(TAU * (ph + 2 * t)), -0.03 + 0.04 * math.sin(TAU * (ph + 2 * t)),
                                                          0.018 + 0.045 * math.sin(TAU * (ph + 2 * t)) * 0.5 + 0.022 * math.sin(TAU * (3 * t + ph)))), n)
        anime(o, 'scale', lambda t: [max(0.001, bosse(0.38, 0.74, t) ** 0.5)] * 3, n)


entree('p-serpent', serpent, serpent_action, 'Regardez-le dans les yeux. Non, finalement, ne le faites pas.',
       'flûte très douce, sifflement, « blip » du petit', 'ses yeux tournent en spirale, un tout petit sort voir', 'le vestibule',
       pose=0.56, az=8, el=12, marge=1.03)
