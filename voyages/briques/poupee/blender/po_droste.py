"""La maison de poupée en vrai rendu : la salle de jeu de l'atelier (salle_de_jeu.py, ouverte sans rien y changer), vue bien en face de la maison.
Par le lanceur des rendus : po_droste.py --blend=<salle.blend> --sortie=<dossier> [--essai] [--seul=a0,a1,...]
Écrit <nom>.exr (passes pour finir.py) et plan.json : les cadres en mètres dans le plan de la façade (u vers la droite, v en haut), l'ouverture de la petite salle, les flammes, la voie.
La petite salle de jeu contient la même image (posée par l'appareil dans son ouverture) : la descente reboucle exactement."""
import sys, os, json, math, time
ICI = os.path.dirname(os.path.abspath(__file__)); M = os.path.join(ICI, '..', '..', 'manoir', 'blender'); sys.path.insert(0, M)
import numpy as np, bpy
import salle_de_jeu as SJ, bibliotheque_outils as BO
opt = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--'))
S = opt['sortie']; os.makedirs(S, exist_ok=True); t0 = time.time(); dit = lambda *a: print(f'[{time.time() - t0:6.1f}s]', *a, flush=True)
MX, MY, MZ = SJ.MAISON; OX = SJ.JEUX['maison'][0][0]
def P(x, y, z): return np.array([OX - y * MY, x * MX, z * MZ])          # repère de la maison (x vers la droite, y vers le fond) -> pièce
Z = (.74, 1.82, 2.90, 3.74); AILES = ((-2.1, -.85), (.85, 2.1))
CAM = np.array([-.65, 0., 2.75]); XF = float(P(0, -.015, 0)[0]); D = float(CAM[0] - XF)
def plan(p): f = D / (CAM[0] - p[0]); return [round(float(CAM[1] + (p[1] - CAM[1]) * f), 4), round(float(CAM[2] + (p[2] - CAM[2]) * f), 4), round(float(CAM[0] - p[0]), 4)]
def arc(i, a, c):
    """Le contour d'une niche à arc surbaissé (les mêmes cotes que l'atelier)."""
    w = c - a - .12; h = Z[i + 1] - Z[i] - .08; xm = (a + c) / 2; bas = Z[i] + .0225
    return [(xm - w / 2, bas), (xm + w / 2, bas)] + [(xm - math.cos(t) * w / 2, Z[i] + h * .80 + math.sin(t) * h * .20) for t in np.linspace(math.pi, 0, 15)]
def rect(x0, z0, x1, z1): return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
def ogive(x, z, w, h): return [(x - w / 2, z), (x + w / 2, z)] + [(x + w / 2 * (1 - 2 * k / 12) , z + h * (.55 + .45 * math.sin(math.pi * k / 12) ** .6)) for k in range(13)]
# les niches qu'on peut approcher : contour dans le plan de façade
NICHES = dict(salon=arc(0, *AILES[0]), jeu=arc(1, *AILES[0]), cuisine=arc(2, *AILES[0]), bibliotheque=arc(0, *AILES[1]), cathedrale=arc(1, *AILES[1]), bains=arc(2, *AILES[1]),
    hall=rect(-.79, Z[0] + .02, .79, Z[3] - .06), chambre=ogive(-1.475, Z[3] + .05, .52, .62), galerie=[(1.475 + .36 * math.cos(t), Z[3] + .45 + .36 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)],
    horloge=[(-2.55 + .19 * math.cos(t), Z[0] + 3.32 + .19 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 24, endpoint=False)], observatoire=rect(-.62, Z[3] + .17, .62, Z[3] + .66), verriere=rect(2.16, Z[0] + .10, 3.30, Z[0] + 1.62))
def contour(n):
    y = dict(horloge=.55 - .43, observatoire=.85 - .72, verriere=.0).get(n, -.015); return [plan(P(x, y, z))[:2] for x, z in NICHES[n]]
O = {n: np.array(contour(n)) for n in NICHES}
boite = {n: (p.min(0), p.max(0)) for n, p in O.items()}
# l'image I a la forme de l'ouverture de la petite salle : T(I) = cette ouverture
lo, hi = boite['jeu']; OC = (lo + hi) / 2; OW, OH = hi - lo; WI = 10.; HI = WI * OH / OW; IC = np.array([0., 3.0]); K = OW / WI
F0 = np.array([0., 2.75]); PF = (OC - K * IC) / (1 - K)
CADRES = dict(a0=(IC, WI, HI, 2048))
for i in (1, 2): q = K ** (i / 3); c = PF + q * (F0 - PF); CADRES[f'a{i}'] = (c, WI * q, WI * q / 1.75, 1600)
CADRES['maison'] = (np.array([0., 2.95]), 8.2, 8.2 / 1.75, 2048)
for n, (a, b) in boite.items():
    if n == 'jeu': continue
    c = (a + b) / 2; h = (b[1] - a[1]) * 1.12; CADRES['n-' + n] = (c, h * 1.9, h, 1024)
V = SJ.J.voie(); Pv = V['P']; bon = [i for i in range(0, len(Pv), 2) if Pv[i][0] < OX + .6 and abs(Pv[i][1]) < 4.5 and Pv[i][2] < 6]
J = dict(camera=dict(pos=CAM.tolist(), dist=D), k=float(K), image=dict(c=IC.tolist(), w=WI, h=float(HI)), depart=F0.tolist(), cadres={n: dict(c=[round(float(x), 5) for x in c], w=round(float(w), 5), h=round(float(h), 5)) for n, (c, w, h, l) in CADRES.items()},
    niches={n: [[round(float(x), 4) for x in p] for p in v] for n, v in O.items()}, voie=[plan(Pv[i]) for i in bon],
    guirlande=[plan(P(-2.1 + 4.2 * k / 39, -.085, Z[3] + .03)) for k in range(40)], sablier=plan(P(0, .55, 2.1)), rosace=plan(P(1.475, .03, Z[3] + .45)), cadran=plan(P(-2.55, .12, Z[0] + 3.32)))

bpy.ops.wm.open_mainfile(filepath=opt['blend']); s = bpy.context.scene; dit('rouvert')
# une copie du .blend ailleurs : ses images relatives se cherchent à côté de l'original (--base=<dossier>) ; sans elles tout devient rose
absentes = []
for im in bpy.data.images:
    if im.source == 'FILE' and not im.packed_file and im.filepath:
        if im.filepath.startswith('//') and 'base' in opt: im.filepath = os.path.normpath(os.path.join(opt['base'], im.filepath[2:])); im.reload()
        if not os.path.exists(bpy.path.abspath(im.filepath)): absentes.append(bpy.path.abspath(im.filepath))
dit(len(absentes), 'images absentes', absentes[:6])
if absentes and 'quandmeme' not in opt: sys.exit('images absentes : rien n’est rendu')
J['flammes'] = [dict(p=plan(np.array(f['p'])), t=f['t'], g=f['g']) for f in json.loads(s['flammes']) if f['p'][0] < -3.]
json.dump(J, open(f'{S}/plan.json', 'w'), separators=(',', ':')); dit('plan.json', len(J['flammes']), 'flammes', len(J['voie']), 'points de voie')
for o in s.objects:
    if 'sauf' in o and 'petite' in o['sauf'].split(','): o.hide_render = True
essai = 'essai' in opt; seul = opt.get('seul', '').split(',') if 'seul' in opt else None
def camera(c, w, h, l):
    cam = bpy.data.objects.get('po-cam') or bpy.data.objects.new('po-cam', bpy.data.cameras.new('po-cam'))
    if not cam.users_collection: s.collection.objects.link(cam)
    cam.location = CAM.tolist(); cam.rotation_mode = 'XYZ'; cam.rotation_euler = (math.pi / 2, 0, math.radians(-270)); d = cam.data; d.type = 'PERSP'; d.sensor_fit = 'HORIZONTAL' if w >= h else 'VERTICAL'; g = max(w, h)
    d.angle = 2 * math.atan(g / 2 / D); d.shift_x = float(c[0] - CAM[1]) / g; d.shift_y = float(c[1] - CAM[2]) / g; d.clip_start = .05; d.clip_end = 200; s.camera = cam
for n, (c, w, h, l) in CADRES.items():
    if seul and n not in seul: continue
    f = f'{S}/{n}.exr'
    if os.path.exists(f): continue
    if essai: l = l * 2 // 5
    BO.cycles(s, l, round(l * h / w), int(opt.get('e', 10 if essai else 28)), 0, .02); camera(c, w, h, l); BO.passes(s, f + '.encours.exr'); dit('rendu', n, l, 'x', round(l * h / w)); bpy.ops.render.render(write_still=True); os.replace(f + '.encours.exr', f); dit('écrit', n)
