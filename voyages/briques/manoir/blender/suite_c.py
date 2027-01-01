"""Objets neufs (c) : le narval, la grenouille de jade aux nénuphars, le phare, la pelote qui tricote."""
from suite_outils import *
from suite_outils import _nv, _maths, _longueur
from reprises_c import figer


def _vague_verre(par, nom, coul_bas, coul_haut):
    """Matière d'onde de verre : couleur par sommet, translucide, brillante."""
    m, nt, out = _nv('onde_' + nom)
    N, L = nt.nodes.new, nt.links.new
    col = N('ShaderNodeAttribute')
    col.attribute_name = 'col'
    gl = N('ShaderNodeBsdfPrincipled')
    L(col.outputs['Color'], gl.inputs['Base Color'])
    L(col.outputs['Color'], gl.inputs['Emission Color'])
    gl.inputs['Roughness'].default_value = 0.05
    gl.inputs['Emission Strength'].default_value = 0.28
    gl.inputs['Coat Weight'].default_value = 1.0
    lw = N('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.4
    tr = N('ShaderNodeBsdfTransparent')
    mix = N('ShaderNodeMixShader')
    L(_maths(nt, 'ADD', 0.50, _maths(nt, 'MULTIPLY', lw.outputs['Facing'], 0.45)), mix.inputs[0])
    L(tr.outputs[0], mix.inputs[1])
    L(gl.outputs[0], mix.inputs[2])
    L(mix.outputs[0], out.inputs['Surface'])
    bpy.context.scene.cycles.transparent_max_bounces = 32
    return m


def _lame(par, mat, centre, angle, largeur, haut, enroule, ph=0.0, nom='lame'):
    """Une lame de vague qui se dresse et s'enroule ; rend (objet, geo(t))."""
    cx, cy, cz = centre

    def geo(t):
        def f(u, s):
            a = s * (0.50 + 0.75 * enroule) * PI
            r = haut * (1 - 0.22 * s)
            w = (u - 0.5) * largeur * (1 - 0.55 * s)
            prof = math.sin(PI * min(0.98, u * 0.94 + 0.03)) ** 1.3
            dent = 1 + 0.16 * math.sin(u * 31 + ph * 3) * s ** 3
            x = (1 - math.cos(a)) * r * 0.55 * prof * (1 + 0.12 * math.sin(TAU * t + ph))
            z = math.sin(a) * r * 0.80 * prof * dent + 0.004 * math.sin(u * 19 + t * TAU * 2 + ph) * s
            ca, sa = math.cos(angle), math.sin(angle)
            return V3((cx + x * ca - w * sa, cy + x * sa + w * ca, cz + max(0.0, z)))
        return grille(22, 30, f)
    v, f = geo(0.0)
    col = []
    for j in range(31):
        for i in range(23):
            s = j / 30
            ecume = lisse(0.74, 0.96, s + 0.10 * math.sin(i * 2.1 + ph))
            c = V3((0.002, 0.045, 0.17)).lerp(V3((0.012, 0.36, 0.50)), lisse(0.0, 0.7, s))
            c = c.lerp(V3((0.10, 0.55, 0.62)), max(0, math.sin(i * 1.7 + s * 5 + ph)) ** 6 * 0.6)
            col.append(c.lerp(V3((0.85, 0.96, 1.0)), ecume))
    o = maille(nom, v, f, mat, par, col=col)
    o.visible_shadow = False
    return o, (lambda t, geo=geo: geo(t)[0])


# ================================================================ 9. le narval

def narval():
    R = O._racine('p_narval')
    g = random.Random(9)
    orr, ov = or_(), or_vif()
    zt = socle(R, 0.185, 0.035, bois('ebene', (0.004, 0.003, 0.004), (0.04, 0.025, 0.03)))
    eau = _vague_verre(R, 'narval', None, None)
    # la mer de verre
    v, f = grille(72, 16, lambda u, s: V3((s * 0.178 * math.cos(TAU * u), s * 0.178 * math.sin(TAU * u),
                                           zt + 0.004 + 0.022 * (1 - s ** 4) * (0.5 + 0.5 * math.sin(s * 17 + 2 * math.sin(TAU * u * 3))))), boucle=True)
    maille('mer', v, f, eau, R, col=[V3((0.002, 0.05, 0.18)).lerp(V3((0.015, 0.40, 0.52)), lisse(zt + 0.01, zt + 0.026, p.z)).lerp(V3((0.8, 0.95, 1.0)), lisse(zt + 0.022, zt + 0.027, p.z)) for p in v])
    lames = []
    anneau = []
    for i in range(11):          # une couronne de petites déferlantes, ouverte devant, plus hautes sur les côtés
        q = PI * (-0.36) + i / 10 * PI * 1.72
        cote = abs(math.cos(q))
        h = 0.040 + 0.085 * cote ** 2 * (1 if math.sin(q) > -0.5 else 0.4) + g.uniform(-0.008, 0.008)
        anneau.append(((0.132 * math.cos(q), 0.120 * math.sin(q), 0), q + PI / 2 + 0.55, 0.080, h, 0.55, i * 1.7))
    for i, (c, a, lg, h, e, ph) in enumerate(anneau):
        o, geo = _lame(R, eau, (c[0], c[1], zt + 0.006), a, lg, h, e, ph, 'lame%d' % i)
        lames.append((o, geo))
    for i in range(50):
        a, r = g.uniform(0, TAU), g.uniform(0.07, 0.165)
        boule(R, lum('ecume_n', (0.65, 0.88, 1.0), 0.9), g.uniform(0.0016, 0.0050), (r * math.cos(a), r * math.sin(a) * 0.8, zt + 0.018 + g.uniform(0, 0.012)), seg=8)
    # le narval de nacre, museau vers +x
    N_ = vide(R, (0, 0, zt + 0.17), 'narval')
    N_.scale = (1.30,) * 3

    def nacre(pt, u, t):
        s = math.sin(t)
        h = 0.5 + 0.5 * math.sin(pt.x * 60 + pt.z * 45 + 3 * noise.noise(pt * 22))
        c = V3((0.50, 0.55, 0.80)).lerp(V3((0.90, 0.62, 0.72)), h)
        c = c.lerp(V3((0.55, 0.88, 0.80)), max(0, noise.noise(pt * 33)) * 1.4)
        c = c.lerp(V3((1.0, 0.93, 0.80)), lisse(0.0, -0.6, s))
        if s > 0.2 and noise.noise(pt * 120) > 0.38:
            c = c * 0.55
        return c
    peau = mat_col('nacre_narval', 0.16, 0.20, 0.35, Coat_Weight=1.0)
    loft_x(N_, peau, [(-0.165, 0.004, 0.016, 0.004), (-0.140, 0.009, 0.010, 0.010), (-0.095, 0.026, -0.002, 0.028), (-0.035, 0.044, -0.004, 0.047),
                      (0.030, 0.048, 0.000, 0.052), (0.080, 0.044, 0.006, 0.047), (0.118, 0.032, 0.008, 0.034), (0.134, 0.012, 0.006, 0.014)],
           56, 70, 'corps_n', nacre)
    for s in (-1, 1):
        v, f = grille(14, 8, lambda a, b: V3((-0.158 - 0.046 * a + (b - 0.5) * 0.044 * math.sin(PI * min(0.95, a * 0.85 + 0.12)) - 0.02 * (b - 0.5) * a,
                                             s * (0.003 + 0.070 * a), 0.016 + 0.018 * a)))
        maille('queue_n', v, f, peau, N_, col=[nacre(p, 0.1, -0.2) for p in v])
        tube(N_, ov, [v[8 * 15 + i] for i in range(15)], 0.0012, 24, 5)
        v, f = grille(14, 8, lambda a, b: V3((0.040 - 0.052 * a + (b - 0.5) * 0.030 * math.sin(PI * min(0.95, a * 0.85 + 0.12)), s * (0.042 + 0.042 * a), -0.024 - 0.030 * a)))
        maille('aileron_n', v, f, peau, N_, col=[nacre(p, 0.5, -0.5) for p in v])
        boule(N_, pbr('oeil_n', (0.004, 0.006, 0.012), 0.02, 0.3), 0.0085, (0.098, s * 0.0385, 0.006), seg=20)
        boule(N_, lum('gl_n', (1, 1, 1), 6), 0.0024, (0.101, s * 0.0462, 0.0095), seg=8)
        boule(N_, pbr('joue_n', (1.0, 0.35, 0.45), 0.4, 0, 0.35), 0.0070, (0.103, s * 0.035, -0.011), (1, 0.3, 0.65), 14)
        tube(N_, pbr('sourire_n', (0.10, 0.05, 0.12), 0.4), [(0.130, s * 0.009, -0.006), (0.118, s * 0.026, -0.011), (0.104, s * 0.035, -0.004)], [0.0007, 0.0016, 0.0003], 16, 5)
    # la corne torsadée
    corne = pbr('ivoire_c', (0.96, 0.80, 0.52), 0.2, 0.4, 0.30, (1.0, 0.70, 0.30), Coat_Weight=1.0)
    base, bout = V3((0.128, 0, 0.018)), V3((0.278, 0, 0.082))
    axe = bout - base
    a_ = axe.orthogonal().normalized()
    b_ = axe.normalized().cross(a_)
    v, f = grille(20, 90, lambda u, s: base + axe * s + (a_ * math.cos(TAU * u) + b_ * math.sin(TAU * u))
                  * (0.0105 * (1 - s) + 0.0006) * (1 + 0.28 * math.sin(TAU * u * 2 + s * 46)), boucle=True)
    maille('corne', v, f, corne, N_)
    pointe = vide(N_, bout, 'pointe')
    ast = lum('astre', (1.0, 0.62, 0.10), 2.2)
    etoile(pointe, ast, 0.030, (0, 0, 0), 0.22, 4)
    etoile(pointe, ast, 0.015, (0, -0.002, 0), 0.4, 4).rotation_euler = (0, PI / 4, 0)
    Lp = lampe(pointe, (0, -0.02, 0), 0.04, (1.0, 0.7, 0.25))
    astre = vide(R, (0.2, 0, 0.5), 'astre_tombe')
    etoile(astre, ast, 0.022, (0, 0, 0), 0.25, 5)
    trainee = grains(R, lum('trainee_n', (1.0, 0.70, 0.22), 4), 22, 0.0045)
    gerbe = grains(R, lum('gerbe_n', (0.60, 0.90, 1.0), 2.2), 60, 0.0048)
    D[R.name] = dict(N=N_, lames=lames, pointe=pointe, astre=astre, trainee=trainee, gerbe=gerbe, zt=zt, Lp=Lp)
    return R


def narval_action(R, n):
    d = D[R.name]
    zt = d['zt']

    def pose(t):
        u = t
        # il bondit, reste un instant pour attraper l'étoile, puis replonge
        h = lisse(0.04, 0.34, u) - lisse(0.74, 0.97, u)
        z = zt - 0.010 + 0.215 * h
        x = -0.035 * lisse(0.0, 0.34, u) + 0.030 * lisse(0.6, 1.0, u) + 0.005
        tangage = -0.70 * bosse(0.02, 0.44, u) ** 0.8 + 0.85 * bosse(0.64, 0.99, u) ** 0.8 - 0.14 * h
        return V3((x, 0, z)), tangage, 0.06 * math.sin(TAU * 2 * u)
    anime(d['N'], 'location', lambda t: pose(t)[0], n)
    anime(d['N'], 'rotation_euler', lambda t: (pose(t)[2], pose(t)[1], -0.30 + 0.16 * math.sin(TAU * t)), n)
    for o, geo in d['lames']:
        cle_forme(o, geo, n)
    bpy.context.view_layer.update()

    def bout(t):
        p, ta, ro = pose(t)
        rz = -0.30 + 0.16 * math.sin(TAU * t)
        return p + Euler((ro, ta, rz)).to_matrix() @ (V3((0.278, 0, 0.082)) * 1.30)
    prise = bout(0.50)
    depart = prise + V3((-0.17, 0, 0.16))

    def astre(t):
        u = lisse(0.28, 0.50, t)
        return depart.lerp(prise, u) + V3((0.03 * math.sin(PI * u), 0, 0.05 * math.sin(PI * u)))
    anime(d['astre'], 'location', astre, n)
    anime(d['astre'], 'rotation_euler', lambda t: (0, TAU * 3 * t, 0), n)
    voir(d['astre'], lambda t: 0.26 <= t < 0.50, n)
    for i, o in enumerate(d['trainee']):
        anime(o, 'location', lambda t, i=i: astre(t - 0.007 * i) + V3((0.007 * math.sin(i * 7), 0, 0.007 * math.cos(i * 5))), n)
        anime(o, 'scale', lambda t, i=i: [max(0.001, (1 - i / 22) if 0.30 < t < 0.52 else 0.001)] * 3, n)
    recu = lambda t: lisse(0.49, 0.53, t) - lisse(0.88, 0.96, t)
    anime(d['pointe'], 'scale', lambda t: [max(0.001, recu(t) * (1 + 0.6 * bosse(0.49, 0.64, t) + 0.12 * math.sin(TAU * 9 * t)))] * 3, n)
    anime(d['pointe'], 'rotation_euler', lambda t: (0, TAU * t * 2, 0), n)
    anime(d['Lp'].data, 'energy', lambda t: 0.002 + 0.07 * recu(t), n)
    g = random.Random(3)
    for i, o in enumerate(d['gerbe']):
        plonge = i % 2
        t0 = 0.88 if plonge else 0.10
        a, v_ = g.uniform(0, TAU), g.uniform(0.35, 1.0)
        x0 = 0.06 if plonge else -0.01
        age = lambda t, t0=t0, i=i: ((t - t0 - (i % 7) * 0.008) % 1) / 0.16
        anime(o, 'location', lambda t, a=a, v_=v_, x0=x0, age=age: (x0 + 0.12 * v_ * math.cos(a) * min(1, age(t)), 0.07 * v_ * math.sin(a) * min(1, age(t)),
                                                                    zt + 0.015 + 0.30 * v_ * min(1, age(t)) * (1 - min(1, age(t)))), n)
        anime(o, 'scale', lambda t, age=age: [max(0.001, 1.2 * (1 - age(t))) if age(t) < 1 else 0.001] * 3, n)


entree('p-narval', narval, narval_action, 'Le narval saute pour attraper une étoile. Il l\'a.',
       'gerbe d\'eau, carillon, « ting » sur la corne', 'l\'étoile s\'accroche au bout de la corne', 'la salle de bain',
       pose=0.54, az=0, el=10, marge=1.03)


# ================================================================ 10. la grenouille de jade

def _lotus(par, pos, r, nom):
    C = vide(par, pos, nom)
    pet = []
    mats = (pbr(nom + '_p1', (0.95, 0.20, 0.42), 0.35, 0.0, 0.25, (0.95, 0.15, 0.40), Coat_Weight=0.5),
            pbr(nom + '_p2', (1.0, 0.45, 0.58), 0.35, 0.0, 0.32, (1.0, 0.36, 0.52), Coat_Weight=0.5),
            pbr(nom + '_p3', (1.0, 0.75, 0.75), 0.35, 0.0, 0.35, (1.0, 0.65, 0.65), Coat_Weight=0.5))
    for couche, (nb, lg, la) in enumerate(((10, 1.0, 0.30), (8, 0.84, 0.27), (6, 0.64, 0.22))):
        for i in range(nb):
            P = vide(C, (0, 0, 0.003 * couche), '%s_%d_%d' % (nom, couche, i))
            feuille(P, mats[couche], (0, 0, 0), (0, -r * lg, 0), r * la, (0, 0, 1), 0.55)
            pet.append((P, couche, TAU * i / nb + couche * 0.35))
    coeur = lum(nom + '_coeur', (1.0, 0.55, 0.02), 2.4)
    for i in range(26):
        a, rr = i * 2.39996, r * 0.20 * math.sqrt(i / 26)
        tube(C, coeur, [(rr * math.cos(a), rr * math.sin(a), 0.006), (rr * 1.5 * math.cos(a), rr * 1.5 * math.sin(a), 0.006 + r * 0.30)], [0.0008, 0.0024], 3, 5)
    return C, pet


def nenuphars():
    R = O._racine('p_nenuphars')
    g = random.Random(10)
    orr, ov = or_(), or_vif()
    zt = socle(R, 0.115, 0.022)
    cris = J.verre_lisible('p_coupe', (0.94, 0.98, 1.0), (0.55, 0.75, 1.0), 1.3, 1.0)
    pans = lambda a, z: 1 + 0.035 * abs(math.sin(a * 12))
    revol(R, cris, [(0.085, zt), (0.080, zt + 0.008), (0.028, zt + 0.022), (0.016, zt + 0.055), (0.030, zt + 0.068), (0.016, zt + 0.080), (0.026, zt + 0.100)],
          96, 40, 'pied_c', module=pans).visible_shadow = False
    zb = zt + 0.100
    coupe = [(0.026, zb), (0.095, zb + 0.012), (0.168, zb + 0.045), (0.200, zb + 0.092), (0.210, zb + 0.105)]
    revol(R, cris, coupe, 128, 30, 'coupe', module=lambda a, z: 1 + 0.035 * max(0, math.sin(a * 16)) * lisse(zb + 0.08, zb + 0.105, z)).visible_shadow = False
    arete = lum('arete_c', (0.65, 0.82, 1.0), 0.75)
    for i in range(32):
        a = TAU * i / 32
        pts = [(r * 1.004 * math.cos(a), r * 1.004 * math.sin(a), z) for r, z in coupe[:3]]
        tube(R, arete, pts, 0.0008, 10, 4)
        a2 = a + TAU / 32
        tube(R, arete, [pts[-1], (coupe[1][0] * 1.005 * math.cos(a2), coupe[1][0] * 1.005 * math.sin(a2), coupe[1][1])], 0.0006, 2, 4)
    O._anneau(R, ov, 0.212, 0.006, 0.005, (0, 0, zb + 0.106), seg=128)
    ze = zb + 0.088
    eau = _vague_verre(R, 'coupe', None, None)

    def surface(t):
        def f(u, s):
            r = 0.192 * s
            a = TAU * u
            x, y = r * math.cos(a), r * math.sin(a)
            z = ze + 0.0016 * math.sin(r * 140 - TAU * 3 * t)
            # les ronds dans l'eau quand elle atterrit
            dx, dy = x - 0.080, y + 0.030
            q = math.hypot(dx, dy)
            age = (t - 0.66) / 0.30
            if 0 < age < 1:
                z += 0.010 * (1 - age) * math.exp(-((q - 0.15 * age) / 0.018) ** 2) * math.cos((q - 0.15 * age) * 260)
            return V3((x, y, z))
        return grille(96, 40, f, boucle=True)
    v, f = surface(0.0)
    mer = maille('eau_coupe', v, f, eau, R, col=[V3((0.001, 0.035, 0.045)).lerp(V3((0.015, 0.22, 0.24)), lisse(0.08, 0.19, math.hypot(p.x, p.y))) for p in v])
    pad = [pbr('pad%d' % i, c, 0.3, 0.0, 0.16, Coat_Weight=0.5) for i, c in enumerate(((0.025, 0.19, 0.030), (0.09, 0.28, 0.025)))]

    def nenuph(x, y, r, a0, k):
        P = vide(R, (x, y, ze + 0.004), 'pad_%d' % k)
        pts = [V3((0, 0, 0))] + [V3((r * math.cos(a0 + TAU * (0.04 + 0.92 * i / 40)), r * math.sin(a0 + TAU * (0.04 + 0.92 * i / 40)),
                                   0.002 + 0.0022 * math.sin(i * 0.9))) for i in range(41)]
        maille('feuille_n', pts, [(0, i, i + 1) for i in range(1, 41)], pad[k % 2], P, lisser=False)
        for i in range(2, 40, 5):
            tube(P, pbr('nerv_n%d_%d' % (k, i), (0.25, 0.48, 0.06), 0.35, 0, 0.18), [(0, 0, 0.0012), pts[i] * 0.88 + V3((0, 0, 0.0015))], [0.0016, 0.0004], 3, 4)
        tube(P, ov, pts[1:], 0.0011, 80, 4)
        return P
    departp = (-0.060, -0.045)
    arrivee = (0.080, -0.030)
    nenuph(departp[0], departp[1], 0.062, -0.6, 0)
    nenuph(arrivee[0], arrivee[1], 0.064, 2.6, 1)
    nenuph(0.105, 0.085, 0.048, 4.0, 2)
    nenuph(-0.100, 0.085, 0.055, 1.2, 3)
    nenuph(-0.005, 0.135, 0.036, 5.0, 4)
    fleurs = [_lotus(R, (-0.080, 0.075, ze + 0.012), 0.070, 'lotus0'), _lotus(R, (0.075, 0.090, ze + 0.010), 0.056, 'lotus1'),
              _lotus(R, (0.010, -0.115, ze + 0.008), 0.040, 'lotus2')]
    G, gorge, yeux = grenouille(R, 1.55, True, 'jade')
    # la couronne qui tombe du ciel
    C = vide(R, (0, 0, 0), 'couronne')
    O._anneau(C, ov, 0.021, 0.004, 0.009, (0, 0, 0.004), seg=40)
    for i in range(6):
        a = TAU * i / 6
        tube(C, ov, [(0.021 * math.cos(a), 0.021 * math.sin(a), 0.008), (0.025 * math.cos(a), 0.025 * math.sin(a), 0.030)], [0.0062, 0.0008], 4, 6)
        boule(C, lum('joyau%d' % i, ((1.0, 0.1, 0.15), (0.2, 0.6, 1.0))[i % 2], 2.0), 0.0040, (0.025 * math.cos(a), 0.025 * math.sin(a), 0.031), seg=10)
    bulles = [boule(R, J.verre_lisible('p_bulle_n', (0.97, 0.99, 1.0), (0.7, 0.9, 1.0), 2.4), 0.010 + 0.004 * (i % 3), (0, 0, 0), seg=16) for i in range(6)]
    luc = grains(R, lum('luciole_n', (0.95, 1.0, 0.25), 5), 22, 0.0038)
    lampe(R, (0, -0.02, ze + 0.10), 0.06, (1.0, 0.75, 0.55))
    D[R.name] = dict(mer=mer, surface=surface, G=G, gorge=gorge, yeux=yeux, C=C, fleurs=fleurs, bulles=bulles, luc=luc, ze=ze,
                     dep=departp, arr=arrivee)
    return R


def nenuphars_action(R, n):
    d = D[R.name]
    ze = d['ze']
    a, b = V3((d['dep'][0], d['dep'][1], ze + 0.007)), V3((d['arr'][0], d['arr'][1], ze + 0.007))
    cle_forme(d['mer'], lambda t: d['surface'](t)[0], n)
    saut = lambda t: lisse(0.44, 0.66, t)
    retour = lambda t: lisse(0.90, 0.995, t)
    pos = lambda t: a.lerp(b, saut(t)).lerp(a, retour(t)) + V3((0, 0, 0.125 * math.sin(PI * saut(t)) + 0.07 * math.sin(PI * retour(t))))
    anime(d['G'], 'location', pos, n)
    anime(d['G'], 'rotation_euler', lambda t: (-0.45 * math.sin(TAU * saut(t)), 0, 0.45 - 0.75 * saut(t) + 0.75 * retour(t)), n)
    tasse = lambda t: bosse(0.38, 0.46, t) + bosse(0.64, 0.72, t)
    anime(d['G'], 'scale', lambda t: V3((1 + 0.14 * tasse(t), 1 + 0.14 * tasse(t), 1 - 0.18 * tasse(t) + 0.14 * math.sin(PI * saut(t)))) * 1.55, n)
    gonfle = lambda t: bosse(0.06, 0.20, t) + bosse(0.22, 0.36, t)
    anime(d['gorge'], 'scale', lambda t: V3((1.15, 0.75, 0.8)) * (1 + 1.35 * gonfle(t)), n)
    anime(d['gorge'], 'location', lambda t: (0, -0.019 - 0.010 * gonfle(t), 0.028), n)
    clin = lambda t: max(bosse(0.14, 0.18, t), bosse(0.80, 0.90, t))
    for E in d['yeux']:
        anime(E, 'scale', lambda t: (1, 1, max(0.08, 1 - 0.95 * clin(t))), n)
    # la couronne descend sur sa tête
    tete = lambda t: pos(t) + V3((0, -0.010, 0.100))
    chute = lambda t: lisse(0.66, 0.80, t)
    anime(d['C'], 'location', lambda t: (tete(t) + V3((0, 0, 0.17 * (1 - chute(t)) + 0.012 * bosse(0.80, 0.87, t)))), n)
    anime(d['C'], 'rotation_euler', lambda t: (0.10, 0.16 * chute(t), TAU * 2 * (1 - chute(t))), n)
    anime(d['C'], 'scale', lambda t: [max(0.001, lisse(0.62, 0.68, t) - lisse(0.90, 0.95, t))] * 3, n)
    ouv = lambda t: 0.15 + 0.85 * (lisse(0.10, 0.45, t) - lisse(0.84, 0.99, t))
    for k, (C_, pet) in enumerate(d['fleurs']):
        for P, couche, ang in pet:
            fin = (0.28, 0.68, 1.05)[couche]
            anime(P, 'rotation_euler', lambda t, fin=fin, ang=ang, k=k: Euler((-(1.45 - (1.45 - fin) * ouv((t + k * 0.04) % 1)), 0, ang), 'XYZ'), n)
    for i, o in enumerate(d['bulles']):
        age = lambda t, i=i: (t - 0.22 - i * 0.05) / 0.30
        anime(o, 'location', lambda t, age=age, i=i: a + V3((0.012 * math.sin(i * 2 + 7 * t), -0.055, 0.035 + 0.17 * max(0, age(t)))), n)
        anime(o, 'scale', lambda t, age=age: [max(0.001, min(1, age(t) * 4)) if 0 < age(t) < 1 else 0.001] * 3, n)
    g = random.Random(2)
    for i, o in enumerate(d['luc']):
        ph, ang, r, h = g.random(), g.uniform(0, TAU), g.uniform(0.07, 0.22), g.uniform(0.03, 0.20)
        anime(o, 'location', lambda t, ph=ph, ang=ang, r=r, h=h: (r * math.cos(ang + TAU * t), r * math.sin(ang + TAU * t) * 0.7, ze + h + 0.02 * math.sin(TAU * (2 * t + ph))), n)
        anime(o, 'scale', lambda t, ph=ph: [max(0.001, math.sin(PI * ((3 * t + ph) % 1)) ** 2)] * 3, n)


entree('p-nenuphars', nenuphars, nenuphars_action, 'La grenouille de jade a sauté le pas. Elle est couronnée.',
       'coassement double, plouf, petite fanfare', 'les lotus s\'ouvrent, une couronne tombe du ciel', 'le jardin d\'hiver',
       pose=0.82, az=8, el=26, marge=1.03)


# ================================================================ 11. le phare

def phare():
    R = O._racine('p_phare')
    g = random.Random(11)
    orr, ov = or_(), or_vif()
    zt = socle(R, 0.205, 0.028, bois('ebene2', (0.004, 0.003, 0.004), (0.04, 0.025, 0.03)))
    eau = _vague_verre(R, 'phare', None, None)

    def mer(t):
        def f(u, s):
            r, a = 0.200 * s, TAU * u
            x, y = r * math.cos(a), r * math.sin(a)
            z = zt + 0.006 + (1 - s ** 6) * (0.022 + 0.009 * math.sin(x * 60 - TAU * 2 * t) + 0.006 * math.sin(y * 85 + x * 20 - TAU * 3 * t)
                                             + 0.004 * math.sin((x - y) * 130 + TAU * 4 * t))
            return V3((x, y, z))
        return grille(100, 34, f, boucle=True)
    v, f = mer(0.0)
    teinte = lambda p: V3((0.002, 0.05, 0.17)).lerp(V3((0.012, 0.35, 0.46)), lisse(zt + 0.018, zt + 0.042, p.z)).lerp(V3((0.85, 0.96, 1.0)), lisse(zt + 0.039, zt + 0.047, p.z))
    merobj = maille('mer_ph', v, f, eau, R, col=[teinte(p) for p in v])
    roche = mat_col('recif', 0.65, 0.07, relief=0.006, ech=90)
    ile = sculpte(R, roche, [('b', (x, y, zt + z), r, (1, 1, 0.8)) for x, y, z, r in ((0.0, 0.01, 0.030, 0.070), (-0.055, -0.015, 0.022, 0.040),
                             (0.055, 0.020, 0.028, 0.042), (0.030, -0.045, 0.020, 0.030), (-0.020, 0.050, 0.030, 0.038), (0.0, 0.010, 0.065, 0.048))], 0.004, 1)
    figer(ile)
    for vv in ile.data.vertices:
        vv.co += vv.normal * (0.009 * noise.noise(vv.co * 48) + 0.005 * abs(noise.noise(vv.co * 120)))
    ile.data.set_sharp_from_angle(angle=math.radians(30))
    ile.data.update()
    peindre(ile, lambda co, no: V3((0.16, 0.12, 0.10)).lerp(V3((0.42, 0.33, 0.23)), 0.5 + noise.noise(co * 55)).lerp(V3((0.08, 0.20, 0.025)), lisse(0.70, 0.92, no.z) * lisse(zt + 0.06, zt + 0.09, co.z)))
    zb = zt + 0.100
    rouge = pbr('phare_r', (0.52, 0.018, 0.012), 0.3, 0.0, 0.10, Coat_Weight=0.5)
    blanc = pbr('phare_b', (0.82, 0.72, 0.52), 0.35, 0.0, 0.14, Coat_Weight=0.5)
    H = 0.205
    rz = lambda u: 0.052 - 0.019 * u
    for i in range(6):
        u0, u1 = i / 6, (i + 1) / 6
        revol(R, rouge if i % 2 == 0 else blanc, [(rz(u0), zb + H * u0), (rz(u1), zb + H * u1)], 48, 4, 'bande%d' % i)
        O._anneau(R, orr, rz(u1) + 0.001, 0.004, 0.0035, (0, 0, zb + H * u1), seg=48)
    vitre = lum('fen_ph', (1.0, 0.55, 0.08), 3.0)
    for u in (0.36, 0.64):
        boite(R, orr, (0.017, 0.004, 0.024), (0, -rz(u) - 0.001, zb + H * u), 0.003)
        boite(R, vitre, (0.011, 0.003, 0.018), (0, -rz(u) - 0.0035, zb + H * u), 0.002)
    boite(R, bois('porte_ph'), (0.026, 0.006, 0.038), (0, -rz(0.07) - 0.001, zb + 0.016), 0.010)
    boule(R, ov, 0.003, (0.006, -rz(0.07) - 0.005, zb + 0.016), seg=8)
    zg = zb + H
    revol(R, orr, [(0.032, zg), (0.052, zg + 0.006), (0.050, zg + 0.012), (0.001, zg + 0.013)], 48, 12, 'galerie_ph')
    for i in range(18):
        a = TAU * i / 18
        tube(R, orr, [(0.049 * math.cos(a), 0.049 * math.sin(a), zg + 0.012), (0.049 * math.cos(a), 0.049 * math.sin(a), zg + 0.030)], 0.0016, 2, 5)
    O._anneau(R, ov, 0.049, 0.004, 0.003, (0, 0, zg + 0.031), seg=48)
    verre = J.verre_lisible('p_lanterne', (1.0, 0.96, 0.85), (1.0, 0.75, 0.35), 0.8)
    revol(R, verre, [(0.030, zg + 0.012), (0.030, zg + 0.060)], 32, 4, 'vitrage').visible_shadow = False
    for i in range(8):
        a = TAU * i / 8
        tube(R, orr, [(0.0305 * math.cos(a), 0.0305 * math.sin(a), zg + 0.012), (0.0305 * math.cos(a), 0.0305 * math.sin(a), zg + 0.060)], 0.0018, 2, 5)
    boule(R, lum('feu_ph', (1.0, 0.62, 0.12), 5.0), 0.015, (0, 0, zg + 0.036), seg=20)
    revol(R, rouge, [(0.040, zg + 0.060), (0.034, zg + 0.070), (0.018, zg + 0.084), (0.002, zg + 0.090)], 40, 16, 'dome_ph')
    boule(R, ov, 0.007, (0, 0, zg + 0.096), seg=12)
    L = lampe(R, (0, -0.045, zg + 0.036), 0.12, (1.0, 0.65, 0.2))
    # le faisceau
    F = vide(R, (0, 0, zg + 0.036), 'faisceau')
    m, nt, out = _nv('faisceau_ph')
    N_, Ln = nt.nodes.new, nt.links.new
    tc = N_('ShaderNodeTexCoord')
    sp = N_('ShaderNodeSeparateXYZ')
    Ln(tc.outputs['Object'], sp.inputs[0])
    lw = N_('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.5
    em = N_('ShaderNodeEmission')
    em.inputs['Color'].default_value = (1.0, 0.62, 0.14, 1)
    force = _maths(nt, 'MULTIPLY', _maths(nt, 'POWER', _maths(nt, 'MAXIMUM', _maths(nt, 'SUBTRACT', 1.0, _maths(nt, 'MULTIPLY', sp.outputs['X'], 4.2)), 0.0), 1.6),
                   _maths(nt, 'POWER', _maths(nt, 'SUBTRACT', 1.0, lw.outputs['Facing']), 1.5))
    Ln(_maths(nt, 'MULTIPLY', force, 0.75), em.inputs['Strength'])
    tr = N_('ShaderNodeBsdfTransparent')
    add = N_('ShaderNodeAddShader')
    Ln(tr.outputs[0], add.inputs[0])
    Ln(em.outputs[0], add.inputs[1])
    Ln(add.outputs[0], out.inputs['Surface'])
    v, f = grille(32, 8, lambda u, s: V3((0.032 + 0.21 * s, (0.006 + 0.040 * s) * math.cos(TAU * u), (0.006 + 0.040 * s) * math.sin(TAU * u))), boucle=True)
    o = maille('cone_ph', v, f, m, F)
    o.visible_shadow = False
    o['hors_cadre'] = True
    # la barque et son pêcheur de lanterne
    B = vide(R, (0.105, -0.095, zt + 0.03), 'barque_ph')
    coque = pbr('coque_ph', (0.48, 0.05, 0.015), 0.35, 0.0, 0.08, Coat_Weight=0.5)
    v, f = grille(24, 10, lambda u, s: V3(((u - 0.5) * 0.085, (s - 0.5) * 0.040 * math.sin(PI * min(0.97, max(0.03, u))) ** 0.6,
                                           0.018 - 0.022 * math.sin(PI * s) * math.sin(PI * min(0.97, max(0.03, u))) ** 0.5 + 0.008 * (2 * u - 1) ** 2)))
    maille('coque', v, f, coque, B)
    for s in (0, 10):
        tube(B, blanc, [v[s * 25 + i] for i in range(25)], 0.0026, 48, 6)
    tube(B, orr, [(0.022, 0, 0.010), (0.022, 0, 0.044)], 0.0016, 2, 5)
    boule(B, lum('fanal_ph', (1.0, 0.55, 0.08), 5), 0.0062, (0.022, 0, 0.048), seg=10)
    S, T = souris(B, 0.70, False, 'marin')
    S.location = (-0.008, 0, 0.002)
    revol(T, pbr('bonnet_m', (0.03, 0.10, 0.35), 0.8, 0, 0.15), [(0.018, 0.009), (0.012, 0.024), (0.001, 0.028)], 20, 10, 'bonnet_marin')
    # ce que le phare finit par trouver : une grande créature douce qui lève les yeux hors de l'eau
    K = vide(R, (-0.110, -0.060, zt), 'creature')
    peau = mat_col('creature_p', 0.3, 0.18, relief=0.002, ech=200, Coat_Weight=0.6)
    tete = sculpte(K, peau, [('b', (0, 0, 0), 0.042, (1.1, 1.0, 1.0))], 0.0028, 1)
    peindre(tete, lambda co, no: V3((0.085, 0.020, 0.22)).lerp(V3((0.30, 0.10, 0.48)), 0.5 + noise.noise(co * 70)))
    yeux = []
    for s in (-1, 1):
        E = vide(K, (s * 0.019, -0.037, 0.010), 'oeil_k%d' % (s + 1))
        boule(E, pbr('iris_k', (1.0, 0.68, 0.05), 0.06, 0.3, 0.75, Coat_Weight=1.0), 0.0135, (0, 0, 0), (1, 0.55, 1))
        boule(E, pbr('pup_k', (0.002, 0.0, 0.005), 0.03), 0.0078, (0, -0.0068, 0), (0.65, 0.4, 1.05))
        boule(E, lum('gl_k', (1, 1, 1), 5), 0.0025, (-0.0045, -0.0096, 0.0048), seg=8)
        yeux.append(E)
    tentacules = []
    for k, (x0, y0, h, sens) in enumerate(((-0.165, 0.005, 0.175, 1), (-0.055, -0.135, 0.095, -1), (0.160, 0.040, 0.140, -1))):
        def geo(t, monte, x0=x0, y0=y0, h=h, sens=sens, k=k):
            pts, p = [], V3((x0, y0, zt - 0.005))
            ang = PI / 2 - sens * 0.1
            nb = 30
            lg = h * 1.45 * max(0.03, monte)
            for i in range(nb + 1):
                u = i / nb
                pts.append(p.copy())
                courbe_ = sens * (0.015 + 0.30 * u ** 2.2) + 0.05 * math.sin(TAU * 2 * t + u * 5 + k)
                ang -= courbe_
                p = p + V3((math.cos(ang), 0, math.sin(ang))) * (lg / nb)
            v, f = [], []
            O._tube_data(v, f, pts, [0.017 * (1 - 0.9 * i / nb) * min(1, 0.3 + monte) for i in range(nb + 1)], 10)
            return v, f, pts
        v, f, pts = geo(0.0, 1.0)
        o = maille('tent%d' % k, v, f, peau, R, col=[V3((0.085, 0.020, 0.22)).lerp(V3((0.34, 0.10, 0.50)), 0.5 + noise.noise(V3(p) * 70)) for p in v])
        tentacules.append((o, geo))
    gout = grains(R, lum('embrun_ph', (0.7, 0.9, 1.0), 1.4), 30, 0.0034)
    D[R.name] = dict(mer=merobj, f_mer=mer, F=F, L=L, B=B, K=K, yeux=yeux, tent=tentacules, gout=gout, zt=zt, T=T, vitre=vitre)
    return R


def phare_action(R, n):
    d = D[R.name]
    zt = d['zt']
    cle_forme(d['mer'], lambda t: d['f_mer'](t)[0], n)
    # le faisceau balaie, puis s'arrête sur la créature
    vise = math.atan2(-0.060, -0.110)

    def azim(t):
        if t < 0.46:
            return vise - TAU * (1 - lisse(0.0, 0.46, t))
        return vise + 0.07 * math.sin(TAU * 4 * t) * bosse(0.46, 0.86, t) + TAU * 0 * lisse(0.86, 1.0, t)
    el = lambda t: 0.40 * (lisse(0.30, 0.46, t) - lisse(0.86, 1.0, t)) + 0.0
    anime(d['F'], 'rotation_euler', lambda t: (0, el(t) + 0.05, azim(t)), n)
    monte = lambda t: lisse(0.34, 0.54, t) - lisse(0.82, 0.94, t)
    anime(d['K'], 'location', lambda t: (-0.110, -0.060, zt - 0.045 + 0.100 * monte(t)), n)
    anime(d['K'], 'rotation_euler', lambda t: (-0.15 * monte(t), 0, -0.25 + 0.5 * bosse(0.62, 0.80, t)), n)
    voir(d['K'], lambda t: monte(t) > 0.02, n)
    clin = lambda t: max(bosse(0.56, 0.62, t), bosse(0.70, 0.76, t))
    for E in d['yeux']:
        anime(E, 'scale', lambda t: (1, 1, max(0.08, 1 - 0.95 * clin(t))), n)
    for k, (o, geo) in enumerate(d['tent']):
        cle_forme(o, lambda t, geo=geo, k=k: geo(t, lisse(0.38 + 0.05 * k, 0.62 + 0.05 * k, t) - lisse(0.80, 0.94, t))[0], n)
        voir(o, lambda t, k=k: lisse(0.38 + 0.05 * k, 0.62 + 0.05 * k, t) - lisse(0.80, 0.94, t) > 0.02, n)
    anime(d['B'], 'location', lambda t: (0.105, -0.095, zt + 0.030 + 0.007 * math.sin(TAU * 2 * t) + 0.012 * bosse(0.44, 0.62, t)), n)
    anime(d['B'], 'rotation_euler', lambda t: (0.14 * math.sin(TAU * 2 * t + 1), 0.10 * math.sin(TAU * 3 * t), -0.5), n)
    anime(d['T'], 'rotation_euler', lambda t: (-0.2 * monte(t), 0, -1.1 * monte(t) - 0.3 * math.sin(TAU * 8 * t) * bosse(0.48, 0.62, t)), n)
    anime(d['L'].data, 'energy', lambda t: 0.12 + 0.03 * math.sin(TAU * 6 * t), n)
    g = random.Random(5)
    for i, o in enumerate(d['gout']):
        a, v_ = g.uniform(0, TAU), g.uniform(0.4, 1.0)
        age = lambda t, i=i: (t - 0.40 - (i % 6) * 0.012) / 0.18
        anime(o, 'location', lambda t, a=a, v_=v_, age=age: (-0.110 + 0.085 * v_ * math.cos(a) * max(0, min(1, age(t))), -0.060 + 0.05 * v_ * math.sin(a) * max(0, min(1, age(t))),
                                                             zt + 0.03 + 0.22 * v_ * max(0, min(1, age(t))) * (1 - max(0, min(1, age(t))))), n)
        anime(o, 'scale', lambda t, age=age: [max(0.001, 1 - age(t)) if 0 < age(t) < 1 else 0.001] * 3, n)


entree('p-phare', phare, phare_action, 'Le phare cherche quelqu\'un. Il l\'a trouvé.',
       'houle, corne de brume, puis un grand « bloub » ravi', 'le faisceau s\'arrête, deux yeux sortent de l\'eau', 'la fenêtre du couloir',
       pose=0.66, az=6, el=16, marge=1.02)


# ================================================================ 12. la pelote qui tricote

def pelote():
    R = O._racine('p_pelote')
    g = random.Random(12)
    orr, ov = or_(), or_vif()
    zt = socle(R, 0.190, 0.022)
    laine = lambda nom, c: J.grenu(nom, c, 0.92, 0.7, 500, Sheen_Weight=0.8, Emission_Color=(*c, 1), Emission_Strength=0.10)
    rouge, creme = laine('p_laine_r', (0.45, 0.010, 0.016)), laine('p_laine_c', (0.80, 0.62, 0.36))
    osier = pbr('osier_p', (0.48, 0.23, 0.06), 0.5, 0.0, 0.07)
    osier2 = pbr('osier_p2', (0.26, 0.11, 0.028), 0.55, 0.0, 0.05)
    cy = 0.050
    # le panier
    for k in range(40):
        a = TAU * k / 40
        tube(R, osier2, [((0.082 + 0.030 * u) * math.cos(a), cy + (0.066 + 0.022 * u) * math.sin(a), zt + 0.090 * u) for u in (0, 0.5, 1)], 0.0036, 6, 5)
    for i in range(11):
        u = i / 10
        tube(R, osier, [((0.082 + 0.030 * u + 0.0036 * math.sin(a * 20 + i * PI)) * math.cos(a), cy + (0.066 + 0.022 * u + 0.0036 * math.sin(a * 20 + i * PI)) * math.sin(a), zt + 0.090 * u)
                        for a in [TAU * j / 160 for j in range(161)]], 0.0040, 320, 5)
    tube(R, osier, [(0.113 * math.cos(a), cy + 0.089 * math.sin(a), zt + 0.093) for a in [TAU * j / 80 for j in range(81)]], 0.0100, 160, 8)
    for s in (-1, 1):
        tube(R, osier, [(s * 0.108, cy - 0.030, zt + 0.092), (s * 0.150, cy - 0.012, zt + 0.120), (s * 0.150, cy + 0.012, zt + 0.120), (s * 0.108, cy + 0.030, zt + 0.092)], 0.0068, 24, 8)
    # la pelote
    P = vide(R, (0.010, cy + 0.006, zt + 0.118), 'pelote_')
    boule(P, rouge, 0.070, (0, 0, 0), seg=32)
    for k in range(34):
        axe = V3((g.gauss(0, 1), g.gauss(0, 1), g.gauss(0, 1))).normalized()
        a_ = axe.orthogonal().normalized()
        b_ = axe.cross(a_)
        dec = g.uniform(-0.4, 0.4)
        for e in (-0.06, 0.0, 0.06):
            h = max(-0.85, min(0.85, dec + e))
            rr = math.sqrt(1 - h * h)
            tube(P, rouge, [(a_ * math.cos(t) * rr + b_ * math.sin(t) * rr + axe * h) * 0.0712 for t in [TAU * i / 48 for i in range(49)]], 0.0028, 96, 5)
    # l'écharpe : des rangs de mailles en V, le long d'un chemin qui traîne sur le plateau
    chemin = O._catmull([V3(p) for p in ((-0.030, -0.055, zt + 0.160), (-0.050, -0.078, zt + 0.110), (-0.055, -0.094, zt + 0.045), (-0.045, -0.118, zt + 0.012),
                                          (0.020, -0.132, zt + 0.007), (0.085, -0.105, zt + 0.007), (0.115, -0.065, zt + 0.007), (0.158, -0.050, zt + 0.008))], 240)
    lg = [0.0]
    for a, b in zip(chemin, chemin[1:]):
        lg.append(lg[-1] + (b - a).length)
    pas = 0.0105
    rangs = []
    nb = int(lg[-1] / pas)
    j = 0
    for r in range(nb):
        x = (r + 0.5) * pas
        while lg[j + 1] < x and j < len(lg) - 2:
            j += 1
        p = chemin[j].lerp(chemin[j + 1], (x - lg[j]) / max(1e-6, lg[j + 1] - lg[j]))
        tg = (chemin[j + 1] - chemin[j]).normalized()
        cote = tg.cross(V3((0, -0.75, 0.66))).normalized()
        dessus = cote.cross(tg).normalized()
        if dessus.z + -dessus.y < 0:
            dessus = -dessus
        E = vide(R, p, 'rang_%02d' % r)
        mat = rouge if (r // 3) % 2 == 0 else creme
        largeur, cols = 0.090, 9
        v, f = [], []
        for c in range(cols):
            x0 = cote * (-largeur / 2 + largeur * (c + 0.5) / cols)
            for s in (-1, 1):
                O._tube_data(v, f, [x0 + cote * s * 0.0040 - tg * 0.0060 + dessus * 0.001, x0 + cote * s * 0.0030 + dessus * 0.0040, x0 + cote * s * 0.0006 + tg * 0.0062 + dessus * 0.001], 0.0028, 5)
        maille('mailles', v, f, mat, E)
        maille('fond_t', [-cote * largeur / 2 - tg * pas * 0.6, cote * largeur / 2 - tg * pas * 0.6, cote * largeur / 2 + tg * pas * 0.6, -cote * largeur / 2 + tg * pas * 0.6],
               [(0, 1, 2, 3)], mat, E, lisser=False)
        rangs.append((E, p, tg))
    # les franges
    bout_E = vide(R, chemin[-1], 'franges')
    tg = (chemin[-1] - chemin[-6]).normalized()
    cote = tg.cross(V3((0, 0, 1))).normalized()
    for c in range(11):
        x0 = cote * (-0.045 + 0.009 * c)
        tube(bout_E, rouge if c % 2 else creme, [x0, x0 + tg * 0.016, x0 + tg * 0.030 + cote * 0.004 - V3((0, 0, 0.004))], [0.0030, 0.0016], 8, 5)
    # les aiguilles, croisées au sommet de l'ouvrage
    aig = []
    metal = pbr('laiton_aig', (0.95, 0.66, 0.24), 0.18, 1.0, 0.06)
    haut = V3((-0.030, -0.058, zt + 0.163))
    for s in (-1, 1):
        A = vide(R, haut + V3((s * 0.012, -0.004 * s, 0)), 'aiguille%d' % (s + 1))
        d = V3((s * 0.80, 0.06, 0.60)).normalized()
        tube(A, metal, [-d * 0.065, d * 0.160], 0.0050, 2, 10)
        tube(A, metal, [-d * 0.065, -d * 0.087], [0.0046, 0.0002], 4, 8)
        boule(A, ov, 0.0125, d * 0.165, seg=16)
        for k in range(5):
            O._anneau(A, rouge if s < 0 else creme, 0.0072, 0.0038, 0.0038, d * (-0.020 + 0.013 * k), (0, math.atan2(d.x, d.z), 0), 16)
        aig.append((A, s))
    brin = vide(R, (0, 0, 0), 'brin')
    brin_o = tube(brin, rouge, [haut, haut + V3((0.03, 0.03, 0.01)), P.location + V3((-0.03, -0.06, 0.03))], 0.0026, 30, 6)
    # la souris pour qui l'écharpe est tricotée
    S, T = souris(R, 1.35, False, 'frileuse')
    S.location = (0.150, -0.048, zt)
    S.rotation_euler = (0, 0, -0.35)
    col = vide(S, (0, -0.002, 0.036), 'col_echarpe')
    O._anneau(col, rouge, 0.0155, 0.0095, 0.009, (0, 0, 0), seg=28)
    tube(col, creme, [(0.005, -0.018, 0.000), (0.014, -0.026, -0.016), (0.018, -0.026, -0.032)], [0.0070, 0.0062], 12, 8, aplati=0.5)
    notes = grains(R, lum('coeur_p', (1.0, 0.25, 0.30), 3.0), 14, 0.0048)
    D[R.name] = dict(P=P, rangs=rangs, franges=bout_E, aig=aig, S=S, T=T, col=col, chemin=chemin, notes=notes, zt=zt, brin=brin_o, haut=haut)
    return R


def pelote_action(R, n):
    d = D[R.name]
    zt = d['zt']
    rangs = d['rangs']
    nb = len(rangs)
    # l'écharpe s'allonge : les rangs apparaissent depuis les aiguilles et poussent les autres
    long_ = lambda t: 0.36 + 0.64 * (lisse(0.04, 0.70, t) - lisse(0.90, 1.0, t))
    for r, (E, p, tg) in enumerate(rangs):
        vis = lambda t, r=r: r < long_(t) * nb
        voir(E, vis, n)
    bout = lambda t: rangs[max(0, min(nb - 1, int(long_(t) * nb) - 1))]
    p_fin = rangs[-1][1]
    anime(d['franges'], 'location', lambda t: bout(t)[1] + bout(t)[2] * 0.006, n)
    tg_fin = (d['chemin'][-1] - d['chemin'][-6]).normalized()
    anime(d['franges'], 'rotation_euler', lambda t: tg_fin.rotation_difference(bout(t)[2]).to_euler(), n)
    actif = lambda t: lisse(0.02, 0.08, t) - lisse(0.68, 0.74, t)
    for A, s in d['aig']:
        p0 = A.location.copy()
        anime(A, 'rotation_euler', lambda t, s=s: (0, s * 0.19 * math.sin(TAU * 10 * t) * actif(t), 0.10 * math.cos(TAU * 10 * t + s) * actif(t)), n)
        anime(A, 'location', lambda t, p0=p0, s=s: p0 + V3((s * 0.007 * math.sin(TAU * 10 * t) * actif(t), 0, 0.008 * abs(math.cos(TAU * 10 * t)) * actif(t))), n)
    anime(d['P'], 'rotation_euler', lambda t: (TAU * 0.0 + 0.35 * math.sin(TAU * 5 * t) * actif(t), TAU * lisse(0.04, 0.72, t), 0), n)
    anime(d['P'], 'scale', lambda t: [1 - 0.10 * (long_(t) - 0.36) / 0.64] * 3, n)
    # la souris attend, grelotte, reçoit son bout d'écharpe et rosit de bonheur
    S = d['S']
    recu = lambda t: lisse(0.72, 0.78, t) - lisse(0.93, 0.98, t)
    anime(S, 'location', lambda t: (0.150 + 0.0022 * math.sin(TAU * 14 * t) * (1 - lisse(0.55, 0.62, t)), -0.048, zt + 0.030 * bosse(0.78, 0.88, t)), n)
    anime(d['col'], 'scale', lambda t: [max(0.001, recu(t))] * 3, n)
    anime(d['T'], 'rotation_euler', lambda t: (-0.28 * bosse(0.40, 0.66, t), 0.20 * bosse(0.78, 0.92, t), -0.35 * lisse(0.15, 0.30, t) + 0.35 * lisse(0.72, 0.80, t)), n)
    for i, o in enumerate(d['notes']):
        age = lambda t, i=i: (t - 0.76 - (i % 7) * 0.015) / 0.18
        a = i * 2.39996
        anime(o, 'location', lambda t, a=a, age=age: (0.150 + 0.035 * math.cos(a) * max(0, age(t)), -0.065, zt + 0.100 + 0.09 * max(0, age(t)) + 0.01 * math.sin(a)), n)
        anime(o, 'scale', lambda t, age=age: [max(0.001, math.sin(PI * age(t))) if 0 < age(t) < 1 else 0.001] * 3, n)


entree('p-pelote', pelote, pelote_action, 'La pelote tricote toute seule. Quelqu\'un avait très froid.',
       'cliquetis d\'aiguilles, puis un petit soupir', 'l\'écharpe s\'allonge, la souris la reçoit', 'le fauteuil du salon',
       pose=0.80, az=4, el=24, marge=1.03)
