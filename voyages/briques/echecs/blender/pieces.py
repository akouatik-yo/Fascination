# sculpte les douze pièces en haute définition, cuit leurs cartes sur des maillages légers, exporte.
# usage : bl.sh pieces.py SORTIE [lettres]
import sys, os, math, random, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, bmesh
from formes import *
OUT = [a for a in sys.argv[1:] if not a.endswith('.py') and a != '--'][0]; os.makedirs(OUT, exist_ok=True)
CHOIX = ([a for a in sys.argv[1:] if not a.endswith('.py') and a != '--'] + [''])[1] or 'KQBNRPkqbnrp'
E = 10.0                      # 1 unité Blender = 10 cm
RES = 512

# ------------------------------------------------------------------ matières
def lin(h):
    return [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (1, 3, 5)]

#            couleur     rugo  métal velours lueur procédé
MATS = {
    'or': ('#eab95a', .3, 1, 0, 0, 'or'), 'laiton': ('#d2a455', .36, 1, 0, 0, 'or'), 'laiton2': ('#8e6a30', .42, 1, 0, 0, 'or'),
    'porc': ('#f1e9da', .09, 0, 0, 0, None), 'porc2': ('#ece0c6', .14, 0, 0, 0, None), 'porc_g': ('#f1e9da', .09, 0, 0, 0, 'guirlande'), 'porc_r': ('#f1e9da', .09, 0, 0, 0, 'rameau'),
    'emailN': ('#231a22', .3, 0, 0, 0, None), 'noir': ('#140f16', .35, 0, 0, 0, None), 'blanc': ('#fbf6ea', .15, 0, 0, 0, None), 'cadran': ('#ffffff', .12, 0, 0, 0, 'cadran'),
    'rouge': ('#b3262c', .36, 0, .2, 0, 'doux'), 'nuit': ('#1c2a68', .85, 0, 1, 0, 'velours'), 'nuit2': ('#28388a', .85, 0, .9, 0, 'velours'), 'bordeaux': ('#6d1628', .85, 0, 1, 0, 'velours'),
    'toison': ('#e7d5b0', .95, 0, .35, 0, 'laine'), 'polaire': ('#ead7b4', .95, 0, .4, 0, 'laine'), 'museau': ('#5a3a2c', .6, 0, .35, 0, 'laine'), 'nez': ('#b98877', .55, 0, 0, 0, None),
    'bois': ('#55281a', .28, 0, 0, 0, 'bois'), 'cuirB': ('#1d2856', .45, 0, 0, 0, 'cuir'), 'cuirR': ('#6e1e28', .45, 0, 0, 0, 'cuir'), 'cuirM': ('#62321a', .42, 0, 0, 0, 'cuir'),
    'tranche': ('#dfbd7c', .55, 0, 0, 0, 'tranche'), 'semelle': ('#33190f', .45, 0, 0, 0, 'cuir'),
    'mie': ('#eeb04e', .75, 0, 0, 0, 'mie'), 'croute': ('#a25a1c', .6, 0, 0, 0, 'mie'),
    'coquille': ('#f3e2c6', .4, 0, 0, 0, 'oeuf'), 'blancO': ('#fbf6e8', .55, 0, 0, 0, None), 'jaune': ('#f7a300', .1, 0, 0, .25, None),
    'soie': ('#e8a54a', .6, 0, 0, .55, 'soie'), 'frange': ('#d79a3c', .45, .5, 0, .15, None),
    'plume': ('#fdf6e6', .38, 0, .15, 0, 'plume'), 'plume2': ('#f1ddb2', .38, 0, .15, 0, 'plume'), 'plumeD': ('#d2a655', .34, .55, 0, 0, None),
    'bec': ('#e0a030', .35, .3, 0, 0, None),
}
CACHE = {}
def img(nom, non_color=True):
    i = bpy.data.images.load(os.path.join(OUT, nom + '.png'), check_existing=True)
    if non_color: i.colorspace_settings.name = 'Non-Color'
    return i

def matiere(nom):
    if nom in CACHE: return CACHE[nom]
    col, rugo, metal, vel, lueur, proc = MATS[nom]
    m = bpy.data.materials.new(nom); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    out = N('ShaderNodeOutputMaterial'); em = N('ShaderNodeEmission'); bsdf = N('ShaderNodeBsdfPrincipled'); bsdf.inputs['Roughness'].default_value = .5
    base = N('ShaderNodeRGB'); base.outputs[0].default_value = (*lin(col), 1); couleur = base.outputs[0]
    mr = .45 * vel if not lueur else .55 + .45 * lueur
    orm = N('ShaderNodeRGB'); orm.outputs[0].default_value = (mr, rugo, metal, 1); sortie_orm = orm.outputs[0]
    coord = N('ShaderNodeTexCoord')
    def bruit(echelle, detail=3.0, rug=.6, vec=None):
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = echelle; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rug
        L(vec or coord.outputs['Object'], n.inputs['Vector']); return n.outputs['Fac']
    def rampe(src, a, b, ca, cb):
        r = N('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[1].position = a, b; e[0].color = (*ca, 1); e[1].color = (*cb, 1); L(src, r.inputs['Fac']); return r.outputs['Color']
    def bosse(src, force, dist):
        b = N('ShaderNodeBump'); b.inputs['Strength'].default_value = force; b.inputs['Distance'].default_value = dist; L(src, b.inputs['Height']); L(b.outputs['Normal'], bsdf.inputs['Normal'])
    c = lin(col); k = lambda f: [min(1, x * f) for x in c]
    if proc == 'velours':
        a = bruit(3.2, 4); couleur = rampe(a, .38, .66, k(.55), k(1.75)); bosse(bruit(2.6, 2), .6, .05)
    elif proc == 'laine':
        a = bruit(22, 2); couleur = rampe(a, .35, .65, k(.82), k(1.12)); bosse(bruit(45, 1), .5, .012)
    elif proc == 'doux':
        couleur = rampe(bruit(6), .35, .65, k(.8), k(1.15))
    elif proc == 'or':
        couleur = rampe(bruit(9), .3, .7, k(.86), k(1.1))
    elif proc == 'bois':
        mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.5, 1.5, 9); L(coord.outputs['Object'], mp.inputs['Vector']); couleur = rampe(bruit(3, 4, .65, mp.outputs['Vector']), .35, .65, k(.5), k(1.7))
    elif proc == 'cuir':
        couleur = rampe(bruit(7, 5), .3, .7, k(.65), k(1.45)); bosse(bruit(38, 2), .35, .01)
    elif proc == 'tranche':
        mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 90); L(coord.outputs['Object'], mp.inputs['Vector']); a = bruit(2.2, 2, .6, mp.outputs['Vector']); couleur = rampe(a, .36, .64, k(.55), k(1.2)); bosse(a, .5, .008)
    elif proc == 'mie':
        a = bruit(11, 4, .7); couleur = rampe(a, .34, .66, k(.5), k(1.28)); bosse(bruit(17, 3), .9, .045)
    elif proc == 'oeuf':
        couleur = rampe(bruit(28, 1), .3, .62, k(.9), k(1.05))
    elif proc == 'plume':
        couleur = rampe(bruit(8, 3), .35, .65, k(.94), k(1.08))
    elif proc == 'soie':
        # la lumière traverse : plus claire en bas et au fond des plis
        sep = N('ShaderNodeSeparateXYZ'); L(coord.outputs['UV'], sep.inputs[0])
        couleur = rampe(sep.outputs['Y'], .0, .95, lin('#f2b85a'), lin('#8c3f14'))
        mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (150, 2, 1); L(coord.outputs['UV'], mp.inputs['Vector']); bosse(bruit(1, 1, .5, mp.outputs['Vector']), .25, .01)
        orm2 = rampe(sep.outputs['Y'], .05, .9, (1.0, rugo, 0), (.62, rugo, 0)); sortie_orm = orm2
    elif proc in ('guirlande', 'rameau'):
        tx = N('ShaderNodeTexImage'); tx.image = img(proc); tx.extension = 'REPEAT'; L(coord.outputs['UV'], tx.inputs['Vector']); masque = tx.outputs['Color']
        def melange(a, b):
            x = N('ShaderNodeMix'); x.data_type = 'RGBA'; L(masque, x.inputs['Factor']); x.inputs['A'].default_value = (*a, 1); x.inputs['B'].default_value = (*b, 1); return x.outputs['Result']
        couleur = melange(c, lin('#e8b552')); sortie_orm = melange((0, rugo, 0), (0, .32, .8)); bosse(masque, .4, .006)
    elif proc == 'rameau_or':
        tx = N('ShaderNodeTexImage'); tx.image = img('rameau'); tx.extension = 'REPEAT'; L(coord.outputs['UV'], tx.inputs['Vector']); couleur = rampe(tx.outputs['Color'], .2, .8, k(.8), k(1.35)); bosse(tx.outputs['Color'], 1.0, .012)
    elif proc == 'cadran':
        tx = N('ShaderNodeTexImage'); tx.image = img('cadran', False); tx.extension = 'EXTEND'; L(coord.outputs['UV'], tx.inputs['Vector']); couleur = tx.outputs['Color']
    CACHE[nom] = dict(m=m, nt=nt, out=out, em=em, bsdf=bsdf, couleur=couleur, orm=sortie_orm)
    return CACHE[nom]

def passe(mode):
    for d in CACHE.values():
        L = d['nt'].links.new
        if mode in ('couleur', 'orm'):
            L(d['couleur' if mode == 'couleur' else 'orm'], d['em'].inputs['Color']); L(d['em'].outputs[0], d['out'].inputs['Surface'])
        else:
            L(d['bsdf'].outputs[0], d['out'].inputs['Surface'])

# ------------------------------------------------------------------ outils de sculpture
def objet(nom, m, mats, lisse=True):
    me = bpy.data.meshes.new(nom)
    P = np.asarray(m[0], float)
    me.from_pydata([(p[0] * E, -p[2] * E, p[1] * E) for p in P], [], [list(f) for f in m[1]])
    me.update()
    if m[2] is not None:
        uv = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for li in poly.loop_indices: uv.data[li].uv = m[2][me.loops[li].vertex_index]
    for x in mats: me.materials.append(matiere(x)['m'])
    if lisse: me.shade_smooth()
    o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); return o

def modificateurs(m, voxel=None, adoucir=0, ratio=None):
    """fusionne des volumes en une seule peau lisse (voxels), puis allège"""
    o = objet('tmp', m, ['porc'])
    if voxel:
        r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel * E
    if adoucir:
        s = o.modifiers.new('s', 'SMOOTH'); s.iterations = adoucir; s.factor = .6
    if ratio:
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = ratio
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    P = np.array([(v.co.x / E, v.co.z / E, -v.co.y / E) for v in me.vertices]); F = [tuple(p.vertices) for p in me.polygons]
    bpy.data.objects.remove(o); return [P, F, None]

def peau(m, cible, voxel, adoucir=4):
    """haute : la fusion ; légère : la même allégée à 'cible' triangles"""
    hd = modificateurs(m, voxel, adoucir)
    n = sum(len(f) - 2 for f in hd[1])
    return hd, modificateurs(hd, ratio=min(1, cible / n))

def toison(centres_normales, ray, ep, graine=1):
    """des boucles : de petits anneaux ouverts couchés sur la surface"""
    al = random.Random(graine); out = []
    base = tore(1, .42, 9, 5, TAU * .8)
    for c, n in centres_normales:
        n = n / (np.linalg.norm(n) + 1e-9); a = np.cross(n, (0.3, .9, .2)); a /= np.linalg.norm(a); b = np.cross(n, a); q = al.random() * TAU
        u = a * math.cos(q) + b * math.sin(q); v = np.cross(n, u)
        t = al.uniform(-.35, .35); n2 = n * math.cos(t) + u * math.sin(t); u2 = np.cross(v, n2)
        R = np.array([u2, v, n2]).T; r = ray * al.uniform(.75, 1.25)
        out.append([(base[0] * r) @ R.T + c + n * ep, base[1], None])
    return joindre(*out)

def semis(m, pas, graine=2):
    """des points bien répartis sur un maillage, avec leur normale"""
    al = random.Random(graine); P = m[0]; tris = []
    for f in m[1]:
        for i in range(1, len(f) - 1): tris.append((f[0], f[i], f[i + 1]))
    t = np.array(tris); a, b, c = P[t[:, 0]], P[t[:, 1]], P[t[:, 2]]; nn = np.cross(b - a, c - a); aire = np.linalg.norm(nn, axis=1); cum = np.cumsum(aire); tot = cum[-1]
    pris = []; grille_ = {}
    for _ in range(int(tot / 2 / (pas * pas) * 14)):
        i = int(np.searchsorted(cum, al.random() * tot)); u, v = al.random(), al.random()
        if u + v > 1: u, v = 1 - u, 1 - v
        p = a[i] + (b[i] - a[i]) * u + (c[i] - a[i]) * v; k = tuple((p // pas).astype(int))
        if any(np.linalg.norm(p - q) < pas * .8 for dx in (-1, 0, 1) for dy in (-1, 0, 1) for dz in (-1, 0, 1) for q in grille_.get((k[0] + dx, k[1] + dy, k[2] + dz), [])): continue
        grille_.setdefault(k, []).append(p); pris.append((p, nn[i] / (aire[i] + 1e-12)))
    return pris

# ------------------------------------------------------------------ les pièces
# chaque fonction rend des blocs : (objet, forme légère, matière, forme haute, [détails (forme, matière)])
def bloc(L, lo, mat, hd=None, det=None, o='corps'): L.append((o, lo, mat, hd or lo, det or []))

def manchon(profil, y0, y1, ep=.00025, seg=96):
    """une bande peinte à fleur de porcelaine, uv (tour, hauteur de la bande)"""
    pts = lisser(profil, 10); ys = [y0 + (y1 - y0) * i / 12 for i in range(13)]
    def rayon(y):
        for (r0, a), (r1, b) in zip(pts, pts[1:]):
            if min(a, b) <= y <= max(a, b) and a != b: return r0 + (r1 - r0) * (y - a) / (b - a)
        return min(pts, key=lambda p: abs(p[1] - y))[0]
    return tour([(rayon(y) + ep, y) for y in ys], seg)

def gland(x, y, z, t=1.0, bas=True, H=True):
    """un gland de passementerie : nœud, col, jupe de fils"""
    det = []; al = random.Random(int((x + z) * 1e5) + 9)
    for i in range(34):
        a = i / 34 * TAU; r0 = .0022 * t
        det.append(tube([(x + math.cos(a) * r0, y - .004 * t, z + math.sin(a) * r0), (x + math.cos(a) * .0046 * t, y - .011 * t, z + math.sin(a) * .0046 * t), (x + math.cos(a) * (.0052 + al.random() * .001) * t, y - (.020 + al.random() * .002) * t, z + math.sin(a) * .0052 * t)], .00055 * t, 6, 4))
    noeud = T(sphere(.0048 * t, 16, 12), (x, y, z)); col = couche(.0032 * t, .0011 * t, y - .0045 * t, 20, 6, (x, z))
    jupe = tour([(.0001, y - .021 * t), (.0051 * t, y - .0205 * t), (.0046 * t, y - .012 * t), (.0026 * t, y - .004 * t), (.0001, y - .0035 * t)], 18 if H else 8)
    jupe = T(jupe, (x, 0, z))
    return noeud, col, jupe, joindre(*det)

def piece_R(H):      # les tasses empilées
    L = []; s = 40 if H else 14
    soucoupe = [(0.0001, 0), (.018, 0), (.021, .004), (.0325, .0085), (.0325, .0105), (.027, .0095), (.013, .0105), (.0001, .0105)]
    bloc(L, tour(soucoupe, 16), 'porc', tour(soucoupe, 64), [(couche(.0322, .0012, .0098, 64, 8), 'or'), (couche(.0185, .0008, .0006, 48, 6), 'or')])
    prof = [(.0001, 0), (.0118, 0), (.0122, .003), (.0085, .0052), (.0148, .0074), (.0192, .0118), (.0208, .0172), (.0212, .0215), (.023, .0255), (.0212, .0256), (.019, .019), (.0135, .0108), (.0001, .0095)]
    for n, (y, a, x, o) in enumerate([(.0095, .35, .0008, 'corps'), (.0325, 2.6, -.0022, 'corps'), (.0555, -1.25, .0024, 'corps'), (.0785, 1.7, -.0018, 'part')]):
        p = [(r, y + h) for r, h in prof]
        lo = T(tour(p, 14), (x, 0, 0))
        hd = T(tour(lisser(p, 5), 64), (x, 0, 0))
        det = [(T(manchon(p[2:9], y + .0085, y + .0235), (x, 0, 0)), 'porc_r'), (couche(.0229, .00095, y + .0254, 64, 8, (x, 0)), 'or'), (couche(.0122, .0008, y + .0018, 40, 6, (x, 0)), 'or')]
        bloc(L, lo, 'porc', hd, det, o)
        cx, cz = x + math.cos(a) * .0228, math.sin(a) * .0228
        def anse(n_, k_):
            pts = [(x + math.cos(a) * r, y + h, math.sin(a) * r) for r, h in [(.0195, .0205), (.0285, .0215), (.0325, .0155), (.028, .0095), (.017, .008)]]
            return tube(pts, .0021, n_, k_, cote=(-math.sin(a), 0, math.cos(a)))
        bloc(L, anse(8, 5), 'porc', anse(32, 12), None, o)
    return L

def piece_P(H):      # l'œuf à la coque
    L = []
    pied = [(.0001, 0), (.0215, 0), (.0228, .0035), (.019, .0055), (.0085, .0085), (.007, .0145), (.0105, .018), (.0185, .0245), (.023, .0335), (.0238, .0395), (.0205, .0398), (.015, .03), (.0001, .027)]
    bloc(L, tour(pied, 18), 'porc', tour(lisser(pied, 5), 72), [(manchon(pied[6:11], .02, .0385), 'porc_r'), (couche(.0236, .0011, .0397, 72, 8), 'or'), (couche(.0219, .0012, .0028, 72, 8), 'or'), (couche(.0078, .0011, .0118, 32, 8), 'or')])
    coque = [(.0001, .028), (.0125, .0293), (.0182, .035), (.0207, .043), (.0203, .0495), (.0188, .0532), (.017, .0562)]
    bord = lambda a: .0008 * math.sin(a * 5 + 1) + .0006 * math.sin(a * 11 + 2.5) + .0011 * math.sin(a * 2)
    def coq(seg, k):
        m = tour(lisser(coque, k), seg); P = m[0]
        for i in range(len(P)):
            if P[i][1] > .053:
                a = math.atan2(-P[i][2], P[i][0]); P[i][1] += bord(a) * (P[i][1] - .053) / .0033
        return m
    def bord_epais(seg, k):
        P = []
        for i in range(seg + 1):
            a = i / seg * TAU; y = .0562 + bord(a)
            for r, dy in [(.015, -.0014), (.0155, -.0002), (.0166, .0006), (.017, 0)]: P.append((math.cos(a) * r, y + dy, -math.sin(a) * r))
        return grille(P, 4, seg + 1, False)
    bloc(L, coq(24, 2), 'coquille', coq(96, 6), None, 'part')
    bloc(L, bord_epais(24, 0), 'blancO', bord_epais(96, 0), None, 'part')
    blanc = [(.0152, .0546), (.011, .0539), (.0001, .0537)]
    bloc(L, tour(blanc, 24), 'blancO', tour(blanc, 64), None, 'part')
    jaune = T(sphere(.0118, 20, 5, 0, math.pi / 2), (.0012, .0536, .0006), ech=(1, .42, 1))
    bloc(L, jaune, 'jaune', T(sphere(.0118, 64, 20, 0, math.pi / 2), (.0012, .0536, .0006), ech=(1, .42, 1)), None, 'part')
    return L

def piece_p(H):      # la pantoufle : allongée, bout rond vers +X, col de polaire roulé
    L = []
    def semelle(nu, k):
        P = []
        couches = [(0, .93), (.0012, 1.0), (.0085, 1.0), (.0105, .95)]
        for y, e in couches:
            for i in range(nu):
                a = i / nu * TAU; c, s = math.cos(a), math.sin(a)
                P.append((c * .0355 * e, y, -s * .0215 * e * (1 + .08 * c)))
        m = grille(P, nu, len(couches)); m[1] += [tuple(range(nu))[::-1], tuple(range(3 * nu, 4 * nu))]; return m
    bloc(L, semelle(28, 0), 'semelle', semelle(96, 0), [(T(tore(1, .03, 128, 8), (0, .0095, 0), (math.pi / 2, 0, 0), (.0345, .0212, .04)), 'or')])
    # l'empeigne : un dôme qui monte du bout vers le col
    def dessus(nu, nv):
        P = []
        for j in range(nv + 1):
            v = j / nv; p = v * math.pi / 2
            for i in range(nu):
                a = i / nu * TAU; c, s = math.cos(a), math.sin(a)
                h = .0205 + .0035 * math.exp(-((c - .15) / .7) ** 2) - .004 * max(0, -c) 
                P.append((c * .0345 * math.cos(p) ** .8 - .002 * math.sin(p), .0095 + h * math.sin(p) ** .85, -s * .0207 * (1 + .07 * c) * math.cos(p) ** .8))
        return grille(P, nu, nv + 1)
    bloc(L, dessus(28, 9), 'nuit', dessus(96, 40))
    # l'ouverture et son col roulé, au talon
    def col(nu, nv, bosse):
        P = []; al = np.random.RandomState(3)
        for j in range(nv):
            b = j / nv * TAU
            for i in range(nu):
                a = i / nu * TAU
                x = -.0135 + math.cos(a) * .0172; z = -math.sin(a) * .0142; y = .0285 - .0052 * math.cos(a) + .001
                r = .0064 * (1 + .18 * math.cos(a) ** 2 * (1 if math.cos(a) > 0 else .3))
                d = np.array((math.cos(a) * math.cos(b), math.sin(b), -math.sin(a) * math.cos(b)))
                f = 1 + bosse * (math.sin(a * 23 + b * 3) * math.sin(b * 7 + a * 5))
                P.append(np.array((x, y, z)) + d * r * f)
        return [np.array(P), [(j * nu + i, j * nu + (i + 1) % nu, ((j + 1) % nv) * nu + (i + 1) % nu, ((j + 1) % nv) * nu + i) for j in range(nv) for i in range(nu)], None]
    hdc = col(96, 32, .05)
    bloc(L, col(30, 10, .1), 'polaire', hdc, [(toison(semis(hdc, .0028), .0018, .0004, 5), 'polaire')])
    fond = T(sphere(.0125, 16, 6), (-.0142, .0272, 0), (0, 0, .3), (1.15, .22, .95))
    bloc(L, fond, 'noir')
    # passepoil doré, cordon, gros gland couché sur le bout
    pas = lambda z: [(-.031, .0175, z * .013), (-.012, .0168, z * .0215), (.012, .0155, z * .021), (.029, .0135, z * .0128), (.0352, .012, 0)]
    for z in (-1, 1): bloc(L, tube(pas(z), .0012, 12, 4), 'or', tube(pas(z), .0012, 64, 10))
    cord = [(.002, .033, 0), (.008, .0365, .001), (.0155, .0355, 0)]
    bloc(L, tube(cord, .0012, 5, 4), 'or', tube(cord, .0012, 24, 8), [(tube([(.002, .0328, .0015), (.009, .036, -.0018), (.0155, .0355, .0012)], .0008, 24, 6), 'or')])
    nd = T(sphere(.0056, 12, 8), (.018, .035, 0))
    bloc(L, nd, 'or', T(sphere(.0056, 32, 24), (.018, .035, 0)), [(couche(.0036, .0012, .0318, 24, 6, (.0205, 0)), 'or')])
    brins = lambda n, k, pas: joindre(*[tube([(.0195, .0352, z * .002), (.028, .0338 - abs(z) * .0012, z * .0064), (.0372, .018 + abs(z) * .001, z * .0096)], lambda u: .00085 + .00045 * u, n, k) for z in [i / pas for i in range(-pas, pas + 1)]])
    bloc(L, brins(5, 3, 5), 'frange', brins(20, 8, 8))
    return L

def piece_k(H):      # le traversin couronné
    L = []
    plat = [(.0001, 0), (.028, 0), (.03, .004), (.026, .007), (.012, .0085), (.0001, .0085)]
    bloc(L, tour(plat, 20), 'bois', tour(lisser(plat, 5), 72), [(couche(.0285, .0009, .0052, 72, 6), 'or')])
    prof = [(.0001, .008), (.0135, .0092), (.0212, .0135), (.0232, .021), (.0212, .0285), (.0226, .040), (.023, .056), (.0224, .071), (.0212, .0825), (.0232, .090), (.0212, .0975), (.0135, .1018), (.0001, .103)]
    def corps(seg, k):
        def mod(a, y):
            bout = max(0, min(1, (abs(y - .0555) - .027) / .008))
            fr = bout * .075 * (abs(math.sin(a * 7)) - .6)
            mou = .018 * math.sin(a * 3 + y * 190) * math.sin(y * 260 + a) * (1 - bout)
            return 1 + fr + mou
        return tour(lisser(prof, k), seg, mod)
    bloc(L, corps(28, 2), 'nuit', corps(128, 10))
    for y in (.0245, .0865):
        cord = lambda nu, nv: couche(.0228 if y < .05 else .0222, .0021, y, nu, nv)
        torsade = joindre(*[tube([((.0232 if y < .05 else .0226) * math.cos(a), y - .0019, -(.0232 if y < .05 else .0226) * math.sin(a)), (.0252 * math.cos(a + .08), y, -.0252 * math.sin(a + .08)), ((.0232 if y < .05 else .0226) * math.cos(a + .16), y + .0019, -(.0232 if y < .05 else .0226) * math.sin(a + .16))], .00075, 5, 4) for a in [i * TAU / 44 for i in range(44)]])
        bloc(L, cord(24, 5), 'or', cord(96, 12), [(torsade, 'or')])
    for z, x, yb in ((1, .011, .062), (1, -.009, .052), (-1, .009, .060), (-1, -.011, .051)):
        pts = [(0, .0865, z * .0232), (x * .6, (yb + .087) / 2, z * .0258), (x, yb + .003, z * .0262)]
        bloc(L, tube(pts, .001, 5, 4), 'or', tube(pts, .001, 24, 8))
        n, c, j, f = gland(x, yb, z * .0268, .92, H=H)
        bloc(L, joindre(T(sphere(.0044, 10, 6), (x, yb, z * .0268)), T(tour([(.0001, -.019), (.0048, -.0188), (.0042, -.011), (.0024, -.004), (.0001, -.0035)], 8), (x, yb, z * .0268))), 'or', joindre(n, c), [(f, 'or')])
    # la couronne
    y = .1035
    bande = [(.0158, y - .001), (.0178, y), (.0172, y + .007), (.0152, y + .0075)]
    bloc(L, tour(bande, 24), 'or', tour(bande, 72), [(couche(.0176, .0012, y + .0005, 64, 8), 'or'), (couche(.0171, .001, y + .0068, 64, 8), 'or'), (joindre(*[T(sphere(.0017, 10, 8), (.0178 * math.cos(a), y + .0037, .0178 * math.sin(a))) for a in [i * TAU / 10 for i in range(10)]]), 'rouge')])
    bonnet = T(sphere(.0152, 18, 6, 0, math.pi / 2), (0, y + .004, 0), ech=(1, .92, 1))
    bloc(L, bonnet, 'bordeaux', T(sphere(.0152, 64, 24, 0, math.pi / 2), (0, y + .004, 0), ech=(1, .92, 1)))
    for i in range(6):
        a = i * TAU / 6; ca, sa = math.cos(a), math.sin(a)
        arc = [(ca * .017, y + .006, sa * .017), (ca * .0165, y + .0165, sa * .0165), (ca * .009, y + .0215, sa * .009), (0, y + .0195, 0)]
        pointe = T(cone(.0028, .0001, .0085, 8), (ca * .0173, y + .0068, sa * .0173))
        bloc(L, joindre(tube(arc, .0013, 6, 4), pointe, T(sphere(.0017, 8, 6), (ca * .0173, y + .0162, sa * .0173))), 'or', joindre(tube(arc, .0013, 32, 10), pointe, T(sphere(.0018, 16, 12), (ca * .0173, y + .0162, sa * .0173))))
    bloc(L, joindre(T(sphere(.0042, 12, 8), (0, y + .0232, 0)), T(cone(.0012, .0004, .007, 5), (0, y + .0265, 0))), 'or')
    return L

def piece_n(H):      # le mouton qui bondit de son nuage
    L = []
    plat = [(.0001, 0), (.027, 0), (.029, .004), (.025, .007), (.012, .0085), (.0001, .0085)]
    bloc(L, tour(plat, 20), 'bois', tour(lisser(plat, 5), 72), [(couche(.0274, .0009, .0052, 72, 6), 'or')])
    nuage = joindre(*[T(sphere(r, 24, 16), (x, .0135, z), ech=(1, .7, 1)) for x, z, r in [(0, 0, .0155), (.016, .004, .0105), (-.015, -.004, .0115), (.003, .015, .0098), (.002, -.015, .0098), (-.009, .012, .0098), (.011, -.011, .0085)]])
    hd, lo = peau(nuage, 420, .0009, 3); bloc(L, lo, 'nuit2', hd)
    # la toison : un ellipsoïde bosselé, couvert de boucles
    volumes = [T(sphere(1, 32, 24), (-.004, .061, 0), (0, 0, .2), (.026, .018, .0175))]
    al = random.Random(8)
    for i in range(46):
        y = 1 - 2 * (i + .5) / 46; q = math.sqrt(1 - y * y); a = i * 2.39996
        d = np.array((math.cos(a) * q * .0225, y * .0145, math.sin(a) * q * .0145)); c, s = math.cos(.2), math.sin(.2); d = np.array((d[0] * c - d[1] * s, d[0] * s + d[1] * c, d[2]))
        volumes.append(T(sphere(.0062 + al.random() * .0016, 16, 12), (-.004 + d[0], .061 + d[1], d[2])))
    volumes.append(T(sphere(.0062, 20, 14), (-.0335, .062, 0)))
    volumes.append(T(sphere(.0095, 20, 14), (.017, .069, 0)))
    hd, lo = peau(joindre(*volumes), 1500, .00085, 3)
    bloc(L, lo, 'toison', hd, [(toison(semis(hd, .0036), .0022, .0003, 7), 'toison')])
    for z in (-1, 1):
        av = [(.012, .053, z * .0085), (.026, .049, z * .0105), (.0315, .039, z * .0108), (.027, .03, z * .011)]
        ar = [(-.015, .052, z * .009), (-.022, .039, z * .0102), (-.0165, .029, z * .0102), (-.024, .019, z * .0104)]
        for pts in (av, ar):
            r = lambda u: .0037 - .0013 * u
            bloc(L, tube(pts, r, 8, 6), 'museau', tube(pts, r, 40, 16))
            p = pts[-1]; sabot = lambda a, b: T(tour([(.0001, -.0028), (.0034, -.0026), (.0028, .0022), (.0001, .0026)], a), (p[0], p[1], p[2]), (0, 0, .5 if pts is av else -.4))
            bloc(L, sabot(8, 0), 'noir', sabot(28, 0))
    tete = joindre(T(sphere(.0098, 32, 24), (.0275, .0775, 0), (0, 0, -.45), (.95, 1.2, .95)), T(sphere(.0068, 24, 18), (.035, .0708, 0), (0, 0, -.5), (1.12, .95, 1.0)), T(sphere(.0072, 24, 18), (.023, .071, 0)))
    hd, lo = peau(tete, 460, .00065, 5); bloc(L, lo, 'museau', hd)
    for z in (-1, 1):
        ore = lambda a, b: T(sphere(1, a, b), (.0205, .082, z * .0142), (z * .7, z * .35, -.25), (.0035, .0022, .0092))
        bloc(L, ore(10, 8), 'museau', ore(32, 24), [(T(sphere(1, 20, 14), (.0217, .0823, z * .0148), (z * .7, z * .35, -.25), (.0026, .0016, .0066)), 'nez')])
        bloc(L, T(sphere(.0022, 10, 8), (.0352, .0795, z * .0062)), 'noir', T(sphere(.0022, 24, 18), (.0352, .0795, z * .0062)), [(T(sphere(.00055, 8, 6), (.037, .0804, z * .0068)), 'blanc'), (tube([(.0335, .0818, z * .0048), (.037, .0814, z * .0064), (.0352, .0804, z * .0084)], .00075, 10, 6), 'museau')])
        bloc(L, T(sphere(.0012, 6, 4), (.0418, .0722, z * .0024)), 'nez', T(sphere(.0012, 16, 12), (.0418, .0722, z * .0024)))
    houppe = joindre(*[T(sphere(r, 16, 12), (x, y, z)) for x, y, z, r in [(.023, .0885, 0, .0062), (.0195, .0875, .0052, .0048), (.0195, .0875, -.0052, .0048), (.0275, .088, 0, .0045)]])
    hd, lo = peau(houppe, 260, .0007, 2); bloc(L, lo, 'toison', hd, [(toison(semis(hd, .003), .0017, .0002, 11), 'toison')])
    return L

def penne(pts, large, n, k, mince=.5, cote=(0, 0, 1)):
    """une plume bombée : tube aplati, renflé au milieu, effilé au bout"""
    r = lambda u: large * (max(0, math.sin(math.pi * (u * .82 + .09))) ** .75) * (1 - .35 * u) + .00025
    C = courbe(pts, n); P = []
    for i in range(n + 1):
        t = C[min(i + 1, n)] - C[max(i - 1, 0)]; t /= np.linalg.norm(t) + 1e-12
        a = np.array(cote, float) - t * np.dot(cote, t); a /= np.linalg.norm(a) + 1e-9; b = np.cross(t, a); ray = r(i / n)
        for j in range(k):
            q = j / k * TAU; barbe = 1 + (.09 * math.cos(q * 10) if k > 12 else 0)
            creux = 1 - (.35 * math.exp(-((math.sin(q / 2 - math.pi / 4)) ** 2) * 30) if k > 12 else 0)
            P.append(C[i] + ray * barbe * creux * (a * math.cos(q) + b * math.sin(q) * mince))
    m = grille(P, k, n + 1); m[1] += [tuple(range(k))[::-1], tuple(range(n * k, n * k + k))]
    return m

def piece_B(H):      # le coq
    L = []
    plat = [(.0001, 0), (.027, 0), (.029, .004), (.025, .007), (.012, .0085), (.0001, .0085)]
    bloc(L, tour(plat, 20), 'bois', tour(lisser(plat, 5), 72), [(couche(.0274, .0012, .0056, 72, 8), 'or')])
    for s in (-1, 1):
        patte = [(.001, .03, s * .0078), (.004, .019, s * .0085), (.003, .009, s * .0085)]
        bloc(L, tube(patte, .0023, 5, 5), 'bec', tube(patte, .0023, 24, 12), [(joindre(*[couche(.0026, .0005, y, 16, 5, (.0036, s * .0085)) for y in (.011, .0138, .0166, .0194)]), 'bec')])
        doigts = lambda n, k: joindre(*[tube([(.003, .0092, s * .0085), (.0085, .0105, s * .0085 + a * .0045), (.0135 - abs(a) * .002, .0083, s * .0085 + a * .0085)], lambda u: .0017 - .001 * u, n, k) for a in (-1, 0, 1)], tube([(.003, .0092, s * .0085), (-.004, .0088, s * .0085)], lambda u: .0014 - .0008 * u, n, k))
        bloc(L, doigts(4, 4), 'bec', doigts(16, 10))
    # le corps : poitrail, dos, cou et tête fondus en une seule peau
    vol = joindre(
        T(sphere(1, 32, 24), (-.002, .0395, 0), (0, 0, .36), (.0245, .0192, .017)),
        T(sphere(1, 24, 18), (.0085, .0435, 0), (0, 0, .7), (.0172, .0145, .0145)),
        tube([(.006, .043, 0), (.0155, .054, 0), (.0165, .066, 0), (.0215, .0765, 0)], lambda u: .0118 - .0042 * u, 24, 20),
        T(sphere(.0098, 24, 18), (.022, .0775, 0)),
        T(sphere(1, 20, 14), (-.0185, .0455, 0), (0, 0, -.55), (.0125, .0085, .0095)))
    hd, lo = peau(vol, 900, .0008, 5)
    # plumes du camail et du poitrail, couchées sur la peau
    det = []
    al = random.Random(5)
    for r in range(4):
        for i in range(13):
            a = (i + r * .5) * TAU / 13; y = .071 - r * .0074; ra = .0084 + r * .0019; cx = .02 - r * .0027
            if r > 3 and math.cos(a) < -.35: continue
            p0 = (cx + math.cos(a) * ra * .8, y + .0035, math.sin(a) * ra * .8); p1 = (cx + math.cos(a) * (ra + .0022), y - .0018, math.sin(a) * (ra + .0022)); p2 = (cx + math.cos(a) * (ra + .0014) - .0015, y - .0085 - al.random() * .0015, math.sin(a) * (ra + .0014))
            det.append((penne([p0, p1, p2], .0026, 8, 16, .35, (-math.sin(a), 0, math.cos(a))), 'plume' if (i + r) % 3 else 'plume2'))
    bloc(L, lo, 'plume', hd, det)
    # ailes : trois rangs
    for s in (-1, 1):
        coque = lambda a, b: T(sphere(1, a, b), (-.0035, .0425, s * .0152), (0, 0, .2), (.0172, .0108, .0055))
        bloc(L, coque(12, 8), 'plume', coque(48, 32), [(joindre(*[penne([(.008 - j * .002, .05 - j * .0022, s * .0192), (-.006 - j * .001, .047 - j * .0038, s * .0212), (-.022 - (2 - abs(j - 2)) * .003, .0445 - j * .0045, s * .017)], .0033, 20, 16, .4, (0, 1, 0)) for j in range(5)]), 'plume2')])
        for j in range(3):
            pts = [(-.004, .043 - j * .004, s * .02), (-.017, .04 - j * .004, s * .0196), (-.03 + j * .002, .042 - j * .005, s * .013)]
            bloc(L, penne(pts, .0033, 5, 5, .45, (0, 1, 0)), 'plume', penne(pts, .0033, 24, 20, .45, (0, 1, 0)))
    # les faucilles : la queue en gerbe qui retombe
    for i in range(9):
        z = (i - 4) * .0034; k = 1 - abs(i - 4) * .085; h = (i % 3) * .0045
        pts = [(-.018, .044, z * .25), (-.027, .064 + .012 * k - h * .3, z * .6), (-.039, .078 + .012 * k - h, z), (-.0525, .072 + .006 * k - h, z * 1.35), (-.0605 * k - h * .3, .055 - h * .6, z * 1.65), (-.0565 * k - h * .3, .037 - h * .2, z * 1.85)]
        mat = ['plume', 'plume2', 'plume'][i % 3]
        bloc(L, penne(pts, .0049 * k + .0016, 10, 6, .62), mat, penne(pts, .0049 * k + .0016, 48, 24, .62), [(tube(pts[:-1], .00038, 40, 5), 'plumeD')] if i % 2 else None)
    # crête, barbillons, bec, œil
    crete = joindre(*[T(sphere(1, 24, 18), (x, y, 0), (0, 0, a), (rx, ry, .0026)) for x, y, a, rx, ry in [(.0122, .0878, .5, .0036, .0062), (.0175, .0917, .15, .0042, .0072), (.0236, .0916, -.2, .004, .0068), (.0289, .0882, -.55, .0033, .0056), (.0205, .086, 0, .0105, .0038)]])
    hd, lo = peau(crete, 260, .0004, 2); bloc(L, lo, 'rouge', hd)
    bec = lambda k: joindre(T(cone(.0047, .0002, .0125, k), (.0295, .0772, 0), (0, 0, -math.pi / 2 - .14)), T(cone(.0033, .0002, .0068, k), (.0292, .0736, 0), (0, 0, -math.pi / 2 - .42)))
    bloc(L, bec(8), 'bec', bec(28))
    for s in (-1, 1):
        bar = lambda a, b: T(sphere(1, a, b), (.0287, .0678, s * .0035), (0, 0, .25), (.0029, .0066, .0022))
        bloc(L, bar(8, 6), 'rouge', bar(24, 18))
        oe = lambda a, b: T(sphere(1, a, b), (.026, .0795, s * .0087), (s * .25, 0, 0), (.0036, .0036, .0018))
        bloc(L, oe(10, 6), 'rouge', oe(28, 20), [(T(sphere(.0021, 16, 12), (.0264, .0797, s * .0098)), 'noir'), (T(sphere(.0006, 8, 6), (.0274, .0805, s * .0117)), 'blanc')])
    return L

def piece_N(H):      # le grille-pain et sa tartine
    L = []
    corps = lambda a, b, e=.3: T(boite(.063, .046, .043, e, a, b), (0, .0325, 0))
    bloc(L, corps(28, 16), 'porc2', corps(128, 80))
    socle = lambda a, b: T(boite(.066, .0075, .045, .25, a, b), (0, .0118, 0))
    bloc(L, socle(24, 8), 'laiton', socle(96, 32))
    for x in (-1, 1):
        for z in (-1, 1):
            pied = lambda a, b: T(sphere(.0058, a, b), (x * .022, .0055, z * .0135), ech=(1, .95, 1))
            bloc(L, pied(8, 6), 'or', pied(28, 20))
    for z in (-1, 1):
        f = lambda a, b: T(boite(.045, .0045, .0092, .3, a, b), (0, .0551, z * .0085))
        bloc(L, f(16, 6), 'noir', f(64, 16), [(T(tore(1, .03, 96, 6), (0, .0565, z * .0085), (math.pi / 2, 0, 0), (.0228, .0052, .02)), 'or')])
        bloc(L, T(tore(.0042, .0013, 12, 5), (0, .029, z * .0217)), 'or', T(tore(.0042, .0013, 40, 10), (0, .029, z * .0217)))
    lev = joindre(T(boite(.0035, .022, .0045, .3, 8, 8), (.0322, .032, 0)), T(boite(.009, .0062, .016, .5, 10, 8), (.0352, .04, 0)))
    lev_h = joindre(T(boite(.0035, .022, .0045, .3, 24, 24), (.0322, .032, 0)), T(boite(.009, .0062, .016, .5, 40, 24), (.0352, .04, 0)))
    bloc(L, lev, 'or', lev_h)
    # la tartine : une vraie tranche, mie dorée, croûte plus brune, coins ronds
    forme = [(-.0165, .0615), (.0165, .0615), (.0172, .078), (.0215, .0835), (.0228, .0905), (.019, .0962), (.012, .0975), (.0065, .0955), (0, .0945), (-.0065, .0955), (-.012, .0975), (-.019, .0962), (-.0228, .0905), (-.0215, .0835), (-.0172, .078)]
    pts = [tuple(p) for p in lisser([*forme, forme[0]], 5)][:-1]
    c = np.mean(pts, axis=0)
    mie = [tuple(c + (np.array(p) - c) * .84) for p in pts]
    bloc(L, extrude(forme, .0068, .0016), 'croute', modificateurs(extrude(pts, .0068, .0018), .00055, 5), None, 'part')
    for s in (-1, 1):
        face_lo = T(extrude([tuple(c + (np.array(p) - c) * .82) for p in forme], .0006, .0003), (0, 0, s * .0051))
        face_hd = T(modificateurs(extrude(mie, .0012, .0006), .00045, 3), (0, 0, s * .0048))
        bloc(L, face_lo, 'mie', face_hd, None, 'part')
    ressort = [(math.cos(i * .9) * .0068, .0425 + i * .00041, math.sin(i * .9) * .0068) for i in range(49)]
    bloc(L, tube(ressort, .0013, 40, 4), 'laiton2', tube(ressort, .0012, 200, 8), None, 'part')
    return L

def piece_K(H):      # le réveil
    L = []
    for s in (-1, 1):
        j = lambda a: T(cone(.0034, .0022, .022, a), (s * .0255, .0025, .001), (0, 0, s * .52))
        bloc(L, j(8), 'or', j(24))
        bloc(L, T(sphere(.0052, 10, 8), (s * .027, .0052, .002)), 'or', T(sphere(.0052, 32, 24), (s * .027, .0052, .002)))
    boitier = [(.0001, -.0135), (.028, -.0135), (.034, -.0118), (.0368, -.0075), (.037, .0075), (.035, .012), (.0322, .0138), (.0302, .0128)]
    bt = lambda seg, k: T(tour(lisser(boitier, k), seg), (0, .05, 0), (math.pi / 2, 0, 0))
    bloc(L, bt(28, 1), 'laiton', bt(96, 6), [(T(tore(.0362, .0022, 96, 10), (0, .05, .009)), 'or'), (T(tore(.0362, .0022, 96, 10), (0, .05, -.009)), 'or'), (T(tore(.031, .0019, 96, 10), (0, .05, .0135)), 'or')])
    def cadran(n):
        P = [(0, .05, .0131)]; U = [(.5, .5)]
        for i in range(n):
            a = i / n * TAU; P.append((math.cos(a) * .0303, .05 + math.sin(a) * .0303, .0131)); U.append((.5 + .5 * math.cos(a), .5 + .5 * math.sin(a)))
        return M(P, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], U)
    bloc(L, cadran(28), 'cadran', cadran(96))
    for s in (-1, 1):
        cloche = [(.0001, .0165), (.005, .016), (.0125, .0122), (.0162, .0058), (.0172, 0), (.0188, -.0015), (.016, -.0018), (.0001, -.0012)]
        cl = lambda seg, k: T(tour(lisser(cloche, k)[::-1], seg), (s * .0228, .0848, 0), (0, 0, -s * .5))
        bloc(L, cl(16, 1), 'or', cl(72, 8), None, 'part')
        bloc(L, T(sphere(.0034, 8, 6), (s * .0318, .1002, 0)), 'or', T(sphere(.0034, 24, 18), (s * .0318, .1002, 0)), None, 'part')
    anse = [(-.022, .096, 0), (-.012, .1075, 0), (0, .111, 0), (.012, .1075, 0), (.022, .096, 0)]
    bloc(L, tube(anse, .002, 10, 5), 'laiton', tube(anse, .002, 48, 12), [(T(sphere(.0048, 20, 14), (0, .088, 0), ech=(1, 1.3, 1)), 'laiton2')], 'part')
    y = .1135
    bande = [(.0105, y - .0015), (.012, y), (.0116, y + .005), (.01, y + .0054)]
    bloc(L, tour(bande, 14), 'or', tour(bande, 48), [(couche(.0119, .0009, y, 40, 6), 'or'), (couche(.0115, .0007, y + .0048, 40, 6), 'or')], 'part')
    bloc(L, T(sphere(.0102, 12, 5, 0, math.pi / 2), (0, y + .003, 0)), 'bordeaux', T(sphere(.0102, 40, 16, 0, math.pi / 2), (0, y + .003, 0)), None, 'part')
    for i in range(6):
        a = i * TAU / 6; ca, sa = math.cos(a), math.sin(a)
        arc = [(ca * .0114, y + .0045, sa * .0114), (ca * .011, y + .012, sa * .011), (ca * .006, y + .0152, sa * .006), (0, y + .0138, 0)]
        perle = T(sphere(.0013, 6, 5), (ca * .0117, y + .0085, sa * .0117))
        bloc(L, joindre(tube(arc, .001, 5, 4), perle), 'or', joindre(tube(arc, .001, 24, 8), T(sphere(.0013, 12, 10), (ca * .0117, y + .0085, sa * .0117))), None, 'part')
    bloc(L, T(sphere(.0032, 10, 8), (0, y + .017, 0)), 'or', T(sphere(.0032, 20, 14), (0, y + .017, 0)), None, 'part')
    return L

def piece_Q(H):      # la cafetière
    L = []
    pied = [(.0001, 0), (.0265, 0), (.029, .0045), (.0235, .008), (.0165, .0125), (.0155, .0155), (.0185, .017), (.0001, .017)]
    bloc(L, tour(pied, 24), 'or', tour(lisser(pied, 5), 72))
    ventre = [(.016, .0165), (.0262, .027), (.0288, .0425), (.0238, .062), (.0172, .078), (.0172, .086), (.0198, .0945)]
    def vt(seg, k):
        def mod(a, y):
            g = max(0, min(1, (.066 - y) / .008)) * max(0, min(1, (y - .018) / .006))
            return 1 + .05 * g * (abs(math.sin(a * 7)) ** .6 - .6)
        return tour(lisser(ventre, k), seg, mod)
    bloc(L, vt(42, 2), 'porc', vt(168, 10), [(manchon(ventre, .032, .058, .0019), 'porc_g'), (manchon(ventre, .07, .0845, .0004), 'porc_r'), (couche(.0198, .0019, .0945, 96, 8), 'or'), (couche(.0176, .0011, .0668, 96, 6), 'or'), (couche(.0166, .0015, .0175, 72, 8), 'or')])
    bec = [(.021, .037, 0), (.037, .049, 0), (.0395, .068, 0), (.0445, .083, 0), (.052, .0915, 0)]
    bloc(L, tube(bec, lambda u: .0058 - .0033 * u, 14, 7), 'or', tube(bec, lambda u: .0058 - .0033 * u, 64, 20), [(T(tore(.0026, .0009, 24, 6), (.052, .0915, 0), (math.pi / 2, -.75, 0)), 'or')])
    anse = [(-.018, .087, 0), (-.034, .0915, 0), (-.0455, .08, 0), (-.0435, .059, 0), (-.035, .046, 0), (-.024, .038, 0)]
    bloc(L, tube(anse, .0038, 16, 6), 'or', tube(anse, .0036, 80, 16), [(T(sphere(.0046, 20, 14), (-.037, .0915, 0)), 'or')])
    couv = [(.0198, .0952), (.0188, .1012), (.0135, .1078), (.0062, .1105), (.0048, .113), (.0001, .1135)]
    bloc(L, tour(couv, 24), 'porc', tour(lisser(couv, 5), 72), [(couche(.0186, .0011, .101, 72, 6), 'or'), (couche(.0056, .0009, .1116, 32, 6), 'or')], 'part')
    bouton = [(.0001, .112), (.0042, .114), (.0068, .118), (.0048, .1225), (.0022, .124), (.0034, .127), (.002, .1305), (.0001, .137)]
    bloc(L, tour(bouton, 10), 'or', tour(lisser(bouton, 5), 40), None, 'part')
    return L

def piece_q(H):      # la lampe de chevet
    L = []
    socle = [(.0001, 0), (.028, 0), (.0305, .0055), (.0235, .011), (.0115, .0145), (.0001, .0145)]
    bloc(L, tour(socle, 22), 'bois', tour(lisser(socle, 5), 72), [(couche(.0292, .0012, .0072, 72, 6), 'or'), (couche(.012, .0012, .0145, 40, 6), 'or')])
    fut = [(.0001, .014), (.0082, .015), (.0048, .019), (.0095, .0265), (.0092, .031), (.0036, .037), (.0062, .044), (.0066, .05), (.003, .057), (.0045, .06), (.003, .063), (.0028, .087), (.0001, .088)]
    bloc(L, tour(fut, 12), 'laiton', tour(lisser(fut, 5), 56), [(couche(.0096, .0011, .029, 40, 6), 'or')])
    profil = [(.0418, .0685), (.04, .0745), (.0352, .0825), (.0288, .0905), (.0236, .0985), (.0196, .1055), (.0172, .1125)]
    PL = 18
    def jupe(seg, k):
        def mod(a, y):
            bas = max(0, min(1, (.1125 - y) / .044))
            return 1 + (.035 + .045 * bas) * (abs(math.sin(a * PL / 2)) ** .5 - .65)
        m = tour(lisser(profil, k), seg, mod)
        for p in m[0]:
            if p[1] < .0688: p[1] -= .0032 * (abs(math.sin(math.atan2(-p[2], p[0]) * PL / 2))) - .0016
        return m
    def bordure(seg, k):
        pts = []
        for i in range(seg + 1):
            a = i / seg * TAU; s = abs(math.sin(a * PL / 2)); r = .0418 * (1 + .08 * (s ** .5 - .65)); pts.append((math.cos(a) * r, .0687 - .0032 * s + .0016, -math.sin(a) * r))
        return tube(pts, .00135, seg, k, bouts=False)
    bloc(L, jupe(72, 1), 'soie', jupe(216, 8), [(joindre(*[tube([(math.cos(a) * .0412 * (1 + .03), .069, -math.sin(a) * .0425), (math.cos(a) * .0285, .0915, -math.sin(a) * .0285), (math.cos(a) * .0172, .1125, -math.sin(a) * .0172)], .00055, 20, 5) for a in [i * TAU / PL for i in range(PL)]]), 'frange')], 'part')
    bloc(L, bordure(54, 4), 'or', bordure(216, 8), None, 'part')
    # la frange de glands
    fr = []
    for i in range(54):
        a = i / 54 * TAU; s = abs(math.sin(a * PL / 2)); r = .0418 * (1 + .08 * (s ** .5 - .65)); y = .0685 - .0032 * s + .0016
        x, z = math.cos(a) * r, -math.sin(a) * r
        fr.append(joindre(T(sphere(.0015, 5, 4), (x, y - .0022, z)), T(cone(.0019, .0007, .0078, 5), (x, y - .0108, z))))
    bloc(L, joindre(*fr), 'frange', None, None, 'part')
    haut = couche(.0174, .0016, .1125, 40, 6)
    bloc(L, haut, 'or', couche(.0174, .0016, .1125, 96, 10), None, 'part')
    bloc(L, T(sphere(.0046, 10, 8), (0, .1185, 0)), 'or', T(sphere(.0046, 32, 24), (0, .1185, 0)), [(T(cone(.0016, .0016, .006, 12), (0, .111, 0)), 'or')], 'part')
    return L

def piece_b(H):      # l'éteignoir
    L = []
    plat = [(.0001, 0), (.027, 0), (.029, .004), (.025, .007), (.012, .0085), (.0001, .0085)]
    bloc(L, tour(plat, 20), 'bois', tour(lisser(plat, 5), 72), [(couche(.0274, .0012, .0056, 72, 8), 'or')])
    tige = [(-.016, .006, 0), (-.0195, .045, 0), (-.018, .075, 0), (-.007, .093, 0), (.01, .0945, 0), (.017, .08, 0)]
    bloc(L, tube(tige, .0029, 20, 6), 'laiton', tube(tige, .0029, 96, 16))
    bloc(L, T(sphere(.0048, 10, 8), (-.016, .012, 0)), 'or', T(sphere(.0048, 32, 24), (-.016, .012, 0)), [(couche(.0055, .0012, .008, 32, 8, (-.016, 0)), 'or')])
    cloche = [(.0272, .0295), (.0258, .0335), (.0215, .039), (.0182, .048), (.0165, .06), (.0125, .069), (.0062, .0742), (.0001, .0755)]
    cl = lambda seg, k: T(tour(lisser(cloche, k), seg), (.017, 0, 0))
    bloc(L, cl(28, 2), 'or', cl(96, 8), [(T(manchon(cloche, .0405, .0545, .0004), (.017, 0, 0)), 'porc_or'), (couche(.0262, .0024, .0312, 96, 10, (.017, 0)), 'laiton'), (couche(.0184, .0011, .0475, 72, 6, (.017, 0)), 'or'), (couche(.0162, .0011, .0608, 72, 6, (.017, 0)), 'or')], 'part')
    dedans = T(tour([(.0001, .05), (.017, .04), (.024, .0302), (.027, .0295)], 24), (.017, 0, 0))
    bloc(L, dedans, 'laiton2', None, None, 'part')
    bloc(L, T(sphere(.005, 10, 8), (.017, .0785, 0)), 'or', T(sphere(.005, 32, 24), (.017, .0785, 0)), None, 'part')
    return L

def piece_r(H):      # la pile de livres du soir
    L = []
    socle = lambda a, b: T(boite(.064, .0062, .052, .22, a, b), (0, .0031, 0))
    bloc(L, socle(20, 8), 'bois', socle(96, 32))
    y = .0062
    for n, (w, h, d, cuir, a) in enumerate([(.061, .0215, .047, 'cuirB', .05), (.056, .017, .044, 'cuirR', -.11), (.054, .018, .042, 'cuirM', .13), (.05, .0145, .04, 'cuirB', -.03), (.048, .016, .038, 'cuirR', .15)]):
        o = 'part' if n == 4 else 'corps'
        ca, sa = math.cos(a), math.sin(a)
        pos = lambda x, yy, z: (x * ca + z * sa, yy, -x * sa + z * ca)
        def pages(nu, nv):
            m = boite(w - .0045, h - .0044, d - .0052, .1, nu, nv); P = m[0]
            P[:, 0] -= np.where(P[:, 0] > 0, .0016 * np.cos(np.clip(P[:, 1] / ((h - .0044) / 2), -1, 1) * 1.4), 0)
            return T([P, m[1], None], pos(.0012, y + h / 2, 0), (0, a, 0))
        bloc(L, pages(24, 12), 'tranche', pages(96, 48), None, o)
        plats = lambda nu, nv: joindre(*[T(boite(w, .0031, d, .12, nu, nv), pos(0, y + .00155 + s * (h - .0031), 0), (0, a, 0)) for s in (0, 1)])
        dos = lambda nu, nv: T(boite(.0085, h * .995, d * .998, .45, nu, nv), pos(-(w / 2 - .003), y + h / 2, 0), (0, a, 0))
        bloc(L, plats(20, 8), cuir, plats(64, 24), [(joindre(*[tube([pos(x0, y + h + .0001, z0), pos(x1, y + h + .0001, z1)], .00045, 2, 6) for x0, z0, x1, z1 in [(-w / 2 + .01, -d / 2 + .004, w / 2 - .004, -d / 2 + .004), (-w / 2 + .01, d / 2 - .004, w / 2 - .004, d / 2 - .004), (w / 2 - .004, -d / 2 + .004, w / 2 - .004, d / 2 - .004), (-w / 2 + .01, -d / 2 + .004, -w / 2 + .01, d / 2 - .004)]]), 'or')], o)
        bloc(L, dos(10, 10), cuir, dos(48, 40), [(joindre(*[T(boite(.0096, .0012, d * 1.015, .4, 24, 8), pos(-(w / 2 - .003), y + h / 2 + s * h, 0), (0, a, 0)) for s in (-.32, -.21, .19, .31)]), 'or')], o)
        coins = joindre(*[T(boite(.0074, .0036, .0074, .5, 6, 5), pos(w / 2 - .0042, y + yy, z * (d / 2 - .0042)), (0, a, 0)) for z in (-1, 1) for yy in (.0018, h - .0018)])
        bloc(L, coins, 'or', joindre(*[T(boite(.0074, .0036, .0074, .5, 20, 14), pos(w / 2 - .0042, y + yy, z * (d / 2 - .0042)), (0, a, 0)) for z in (-1, 1) for yy in (.0018, h - .0018)]), None, o)
        y += h
    sig = [(.006, y - .0005, .004), (.024, y + .0006, .006), (.0285, y - .006, .007), (.029, y - .016, .008)]
    bloc(L, tube(sig, .0018, 8, 4, .3), 'bordeaux', tube(sig, .0018, 40, 10, .3), None, 'part')
    return L

HAUTEURS = dict(K=.135, Q=.137, B=.098, N=.098, R=.104, P=.068, k=.132, q=.123, b=.1, n=.093, r=.097, p=.042)
MATS['porc_or'] = ('#c99a45', .3, 1, 0, 0, 'rameau_or')

# ------------------------------------------------------------------ cuisson
def trois(o):
    return np.array([(v.co.x / E, v.co.z / E, -v.co.y / E) for v in o.data.vertices])

def poser(o, P):
    co = np.empty(len(P) * 3)
    co[0::3] = P[:, 0] * E; co[1::3] = -P[:, 2] * E; co[2::3] = P[:, 1] * E
    o.data.vertices.foreach_set('co', co); o.data.update()

def choisir(objs, actif):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    actif.select_set(True); bpy.context.view_layer.objects.active = actif

def cuire(cle):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
    blocs = globals()['piece_' + cle](True)
    mono = matiere('porc')['m']
    sc = bpy.context.scene
    los, hds, plages = [], [], []
    for i, (o, lo, mat, hd, det) in enumerate(blocs):
        a = objet('lo%d' % i, lo, [mat]); los.append(a)
        h = [objet('hd%d' % i, hd, [mat])] + [objet('dt%d_%d' % (i, j), m, [mt]) for j, (m, mt) in enumerate(det)]
        hds.append(h)
    # une seule forme légère, avec un repère par sommet : quel bloc
    n0 = 0
    for i, a in enumerate(los):
        n = len(a.data.vertices); plages.append((n0, n0 + n, blocs[i][0])); n0 += n
    choisir(los, los[0]); bpy.ops.object.join(); lo = los[0]
    me = lo.data
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    me.uv_layers.new(name='cuite')
    choisir([lo], lo)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.quads_convert_to_tris()
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.006, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    me.shade_smooth()
    # arêtes vives au-delà de 50°
    bm = bmesh.new(); bm.from_mesh(me)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(58): e.smooth = False
    bm.to_mesh(me); bm.free()
    repos = trois(lo)
    ecarte = repos.copy()
    for i, (a, b, _) in enumerate(plages): ecarte[a:b] += np.array((i % 6 * .25, 0, i // 6 * .25 + 0))
    tous_hd = []
    for i, h in enumerate(hds):
        for o in h:
            o.location = ((i % 6 * .25) * E, -(i // 6 * .25) * E, 0); tous_hd.append(o)
    for m in {s.material for o in tous_hd for s in o.material_slots}: pass
    # images
    def image(nom, data):
        im = bpy.data.images.new(nom, RES, RES, alpha=False, float_buffer=False)
        if data: im.colorspace_settings.name = 'Non-Color'
        return im
    cartes = dict(couleur=image('c', False), orm=image('o', True), normale=image('n', True), ao=image('a', True), contact=image('k', True))
    noeud = []
    for s in lo.material_slots:
        nt = s.material.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); noeud.append((nt, t))
    def cible(im):
        for nt, t in noeud: t.image = im; nt.nodes.active = t
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2
    sc.world = sc.world or bpy.data.worlds.new('w'); sc.world.light_settings.distance = .35
    bk = sc.render.bake; bk.margin = 6; bk.use_clear = True
    # l'ombre de contact : sur la forme légère assemblée, seule
    for o in tous_hd: o.hide_render = True; o.hide_set(True)
    passe('normale'); cible(cartes['contact']); choisir([lo], lo); sc.cycles.samples = 24
    sc.world.light_settings.distance = .28
    bpy.ops.object.bake(type='AO', use_selected_to_active=False)
    for o in tous_hd: o.hide_render = False; o.hide_set(False)
    poser(lo, ecarte); lo.hide_render = False
    choisir(tous_hd, lo)
    kw = dict(use_selected_to_active=True, cage_extrusion=.028, max_ray_distance=.075)
    sc.world.light_settings.distance = .06
    for nom, typ, mode, ech in [('couleur', 'EMIT', 'couleur', 4), ('orm', 'EMIT', 'orm', 2), ('normale', 'NORMAL', 'normale', 2), ('ao', 'AO', 'normale', 16)]:
        passe(mode); cible(cartes[nom]); sc.cycles.samples = ech
        bpy.ops.object.bake(type=typ, **kw)
    # assemble les cartes
    def px(im):
        a = np.empty(RES * RES * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(RES, RES, 4)[::-1, :, :3].copy()
    from PIL import Image
    nom_ = cle.lower() + ('_M' if cle.isupper() else '_m')
    for nom, x in (('c', 'couleur'), ('o', 'orm'), ('n', 'normale'), ('a', 'ao'), ('k', 'contact')):
        Image.fromarray((np.clip(px(cartes[x]), 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(OUT, '%s_%s.png' % (nom, nom_)))
    # export : sommets par (position, normale, uv), séparés corps / pièce mobile
    poser(lo, repos)
    me.calc_loop_triangles()
    nl = me.corner_normals; uv = me.uv_layers[0].data
    qui = np.empty(len(repos), object)
    for a, b, o in plages: qui[a:b] = o
    sorties = {}
    for t in me.loop_triangles:
        o = qui[t.vertices[0]]
        d = sorties.setdefault(o, dict(p=[], n=[], u=[], i=[], idx={}))
        for li in t.loops:
            vi = me.loops[li].vertex_index; nr = nl[li].vector; u = uv[li].uv
            cle_ = (vi, round(nr[0], 2), round(nr[1], 2), round(nr[2], 2), round(u[0], 4), round(u[1], 4))
            j = d['idx'].get(cle_)
            if j is None:
                j = len(d['p']); d['idx'][cle_] = j
                d['p'].append(tuple(float(x) for x in repos[vi])); d['n'].append((nr[0], nr[2], -nr[1])); d['u'].append((u[0], u[1]))
            d['i'].append(j)
    res = {'h': HAUTEURS[cle]}
    for o, d in sorties.items():
        res[o] = {k_: d[k_] for k_ in 'pnui'}
    json.dump(res, open(os.path.join(OUT, 'm_%s.json' % (cle.lower() + ('_M' if cle.isupper() else '_m'))), 'w'))
    print('PIECE', cle, {o: len(d['i']) // 3 for o, d in sorties.items()}, flush=True)

for cle in CHOIX:
    import time; t0 = time.time()
    cuire(cle)
    print('TEMPS', cle, round(time.time() - t0, 1), flush=True)
