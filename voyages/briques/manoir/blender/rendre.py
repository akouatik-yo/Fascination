"""Rendus du hall. Par le lanceur bl.sh :
  rendre.py hall <entree|galerie|pied> [--brouillon]      fichiers du contrat (panorama, parts)
  rendre.py hall --apercu=<vue,vue> [--argile] [--l=640] [--e=32] [--t=55] [--rebatir] [--sortie=f.png] [--az= --el= --pos=x,y,z --fov=]
La scène bâtie est gardée en .blend dans le dossier de travail (MANOIR_TRAVAIL), jamais au dépôt."""
import sys, os, math, time, json, tempfile
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import numpy as np, bpy
T = os.environ.get('MANOIR_TRAVAIL', os.path.join(tempfile.gettempdir(), 'manoir')); t0 = time.time(); os.makedirs(T, exist_ok=True)
opt = dict((a[2:].split('=') + ['1'])[:2] for a in sys.argv[1:] if a.startswith('--')); pos = [a for a in sys.argv[1:] if not a.startswith('--')]
dit = lambda *a: print(f'[{time.time() - t0:6.1f}s]', *a, flush=True)
import hall

def proche(o):
    """La boule qui contient l'objet touche-t-elle le volume du retournement ? (tri rapide)"""
    b = (np.array([list(p) for p in o.bound_box]) @ np.array(o.matrix_world)[:3, :3].T) + np.array(o.matrix_world)[:3, 3]; c = b.mean(0); r = np.linalg.norm(b - c, axis=1).max(); x, q = hall.pol(60, 1), hall.pol(330, 1)
    return abs(c @ x) - r < 4. and math.hypot(c @ q, c[2] - 6.8) - r < 7.6

def scene(argile=False, rebatir=False):
    b = os.path.join(T, 'hall-argile.blend' if argile else 'hall.blend')
    if rebatir or not os.path.exists(b):
        h = hall.construire('reel', 0, argile); dit('bâti', {k: v for k, v in h.f.compte().items()}, 'total', sum(h.f.compte().values()))
        P = []; dg = bpy.context.evaluated_depsgraph_get()
        for o in bpy.context.scene.objects:
            if o.type == 'MESH' and not o.name.startswith('sablier-') and o.get('mat') != 'faisceau' and proche(o): c = np.empty(len(o.data.vertices) * 3, 'f4'); o.data.vertices.foreach_get('co', c); c = c.reshape(-1, 3) @ np.array(o.matrix_world)[:3, :3].T + np.array(o.matrix_world)[:3, 3]; q = c[hall.balaye_par_le_sablier(c, h.verre)]; P += [(len(q), o.name, np.round(q.mean(0), 2).tolist(), np.round(q.min(0), 2).tolist(), np.round(q.max(0), 2).tolist())] if len(q) else []
        dit('heurte le retournement :', sorted(P, reverse=True)[:12] or 'rien')
        s = bpy.context.scene; s['flammes'] = json.dumps([dict(p=[round(float(x), 4) for x in f['p']], t=round(f['t'], 4), g=f['g']) for f in h.flammes])
        bpy.ops.wm.save_as_mainfile(filepath=b, compress=False); dit('enregistré', len(h.flammes), 'flammes')
    else: bpy.ops.wm.open_mainfile(filepath=b); dit('rouvert')
    return bpy.context.scene

def cycles(s, l, h, e, t=0, seuil=.02):
    s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = e; c.time_limit = t; c.use_adaptive_sampling = True; c.adaptive_threshold = seuil
    c.use_denoising = False
    c.max_bounces = 6; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 6; c.transparent_max_bounces = 48; c.caustics_reflective = False; c.caustics_refractive = False
    c.sample_clamp_indirect = 4.; c.sample_clamp_direct = 0.; c.blur_glossy = .6; c.use_light_tree = True
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = l, h, 100; s.render.use_persistent_data = True; s.render.threads_mode = 'AUTO'
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = opt.get('look', 'AgX - Medium High Contrast'); s.view_settings.exposure = float(opt.get('expo', 0))

def flammes_apercu(s):
    """Pour juger seulement : flammes et sablier visibles (dans l'appareil ils sont vivants)."""
    import matieres; m = matieres.lueur('flamme_ap', (1., .55, .16), 22.); import forge; f = forge.Forge(0)
    for q in json.loads(s['flammes']): r = q['t'] * .24; f.tourne('f', q['p'], [(.001, 0), (r * .8, r * .7), (r, r * 1.5), (r * .6, r * 3), (.001, r * 4.6)], 8)
    for o in f.objets(dict(f=m), False, 'ap'): o.visible_diffuse = o.visible_shadow = False
    for o in s.objects:
        if o.name.startswith('sablier-'): o.visible_camera = True

def choisir(s, vue):
    """Objets réservés à une vue (trop lourds pour toutes) : cachés ailleurs."""
    for o in s.objects:
        if 'vues' in o: o.hide_render = vue not in o['vues'].split(',')

def passes(s, f):
    """EXR multicouche : total, groupes de lampes, brume, albédo et normales pour le débruiteur (finir.py)."""
    v = s.view_layers[0]; v.use_pass_mist = True; v.cycles.denoising_store_passes = True; w = s.world.mist_settings; w.start, w.depth, w.falloff = 0., 40., 'LINEAR'
    i = s.render.image_settings; i.media_type = 'MULTI_LAYER_IMAGE'; i.file_format = 'OPEN_EXR_MULTILAYER'; i.color_depth = '16'; i.exr_codec = 'ZIP'; s.render.filepath = f

if 'apercu' in opt:             # une ou plusieurs vues (a,b) ; --sortie=…/ap-%s.exr
    s = scene('argile' in opt, 'rebatir' in opt); l = int(opt.get('l', 640)); cycles(s, l, int(l * float(opt.get('q', .5625))), int(opt.get('e', 32)), float(opt.get('t', 55)), .04)
    if 'nu' not in opt: flammes_apercu(s)
    for v in (pos[0] if opt['apercu'] == '1' else opt['apercu']).split(','):
        choisir(s, v)
        c = hall.camera(v, False, float(opt.get('fov', 2 * hall.VUES[v]['champ'])), *[([float(x) for x in opt[k].split(',')] if k == 'pos' else float(opt[k])) if k in opt else None for k in ('pos', 'az', 'el')]); c.data.clip_start = float(opt.get('clip', .02))
        f = opt.get('sortie', f'{T}/ap-%s.exr').replace('%s', v); passes(s, f); dit('rendu…'); bpy.ops.render.render(write_still=True); dit('écrit', f)

def graines(s, sc, vue, l, n, e):
    """Passes courtes et indépendantes (une graine chacune) : reprenable, et la file d'attente respire."""
    d = f'{T}/exr'; os.makedirs(d, exist_ok=True); h = round(l * 2294 / 4096); cycles(s, l, h, e); s.cycles.use_adaptive_sampling = False; hall.camera(vue if vue != 'env' else 'seuil', True); choisir(s, vue)
    if vue == 'env':            # tour complet depuis le col du sablier, centre au nord : pour le verre
        h = l // 2; s.render.resolution_y = h; c = s.camera; c.location = (0, 0, 6.8); c.rotation_euler = (math.pi / 2, 0, 0); k = c.data; k.longitude_min, k.longitude_max, k.latitude_min, k.latitude_max = -math.pi, math.pi, -math.pi / 2, math.pi / 2
        for o in s.objects:
            if o.name.startswith('sablier-'): o.visible_glossy = False
    for g in range(n):
        f = f'{d}/{sc}-{vue}-{l}-{g:02d}.exr'
        if os.path.exists(f): continue
        s.cycles.seed = g * 7919 + 1; passes(s, f'{d}/encours-{os.getpid()}.exr'); dit('passe', g, 'de', n); c0 = time.process_time(); bpy.ops.render.render(write_still=True); os.replace(f'{d}/encours-{os.getpid()}.exr', f); dit('écrit', f, 'processeur', round(time.process_time() - c0), 's'); return
    dit('complet')

def devant(s, sc, vue, l):
    """Ce qui passe devant le sablier : couverture pure (émissions), trois paires d'images ; finir.py --devant les divise. Demande de l'atelier J."""
    d = f'{T}/exr'; h = round(l * 2294 / 4096); cycles(s, l, h, int(opt.get('e', 16))); s.cycles.use_adaptive_sampling = False; s.cycles.max_bounces = 0; hall.camera(vue, True); P = math.pi
    import matieres as m; k = m.N('noir'); k.t.links.new(k('Emission', Color=(0, 0, 0), Strength=0.), k.sortie.inputs[0]); noir = k.m; blanc = m.lueur('blanc', (1, 1, 1), 1.); n = m.N('clair_'); n.t.links.new(n('BsdfTransparent'), n.sortie.inputs[0]); decor = []
    choisir(s, vue)
    for o in list(s.objects):
        if o.type == 'LIGHT' or o.name == 'ciel' or o.hide_render: bpy.data.objects.remove(o)
        elif o.type == 'MESH':
            if o.name.startswith('sablier-') or o.get('mat') == 'faisceau': o.hide_render = True; continue
            decor.append(o)
    for me in {o.data for o in decor}:
        for i, x in enumerate(me.materials): me.materials[i] = n.m if x and x.name.startswith('verre') else noir
    s.world = None
    bpy.ops.mesh.primitive_cylinder_add(vertices=192, radius=3.7, depth=13.65, location=(0, 0, 6.875)); A_ = bpy.context.object
    bpy.ops.mesh.primitive_cylinder_add(vertices=192, radius=7.1, depth=6.9, location=(0, 0, 6.8), rotation=(0, P / 2, P / 6)); B_ = bpy.context.object
    for o in (A_, B_): o.data.materials.append(blanc); o.visible_shadow = False
    i = s.render.image_settings; i.file_format = 'OPEN_EXR'; i.color_depth = '16'; i.exr_codec = 'ZIP'
    for nom, b, dec in (('r1', 0, 1), ('r2', 0, 0), ('v1', 1, 1), ('v2', 1, 0)):
        B_.hide_render = not b
        for o in decor: o.hide_render = not dec
        s.render.filepath = f'{d}/devant-{sc}-{vue}-{l}-{nom}.exr'; bpy.ops.render.render(write_still=True); dit('devant', vue, nom)

if pos[:1] == ['hall'] and len(pos) > 1 and 'devant' in opt: devant(scene(), 'hall', pos[1], int(opt.get('l', 4096)))
elif pos[:1] == ['hall'] and len(pos) > 1:       # une passe par appel ; A/serie.sh enchaîne puis finit
    b = 'brouillon' in opt; graines(scene(rebatir='rebatir' in opt), 'hall', pos[1], int(opt.get('l', 2048 if b else 4096)), int(opt.get('n', 3 if b else 8)), int(opt.get('e', 12 if b else 16)))

def app(p): return [round(float(p[0]), 3), round(float(p[2]), 3), round(-float(p[1]), 3)]
if 'geometrie' in opt:
    """decor.glb (un maillage, positions seules) et lieux.json, en repère appareil."""
    D = opt['geometrie']; os.makedirs(D, exist_ok=True); h = hall.construire(lod=1); fl = h.flammes
    from mathutils import Vector
    arch, obj = h.obs, [o for o in bpy.context.scene.objects if o.type == 'MESH' and o not in h.obs]; VV, TT, base = [], [], 0
    tri = lambda me: (me.calc_loop_triangles(), len(me.loop_triangles))[1]
    banc = bpy.data.scenes.new('banc'); etau = bpy.data.objects.new('etau', bpy.data.meshes.new('vide')); banc.collection.objects.link(etau); mod = etau.modifiers.new('d', 'DECIMATE')     # à part : la grande scène ne se recalcule pas à chaque pièce
    def prendre(o, ratio):
        """Sommets et triangles d'une pièce, allégés, versés au tas."""
        global base
        me = o.data
        if ratio < 1: etau.data = me; mod.ratio = ratio; banc.view_layers[0].update(); me = etau.evaluated_get(banc.view_layers[0].depsgraph).data
        n = tri(me); v = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', v); t = np.empty(n * 3, 'i4'); me.loop_triangles.foreach_get('vertices', t); M = np.array(o.matrix_world); VV.append(v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]); TT.append(t.reshape(-1, 3) + base); base += len(me.vertices)
    na = sum(tri(o.data) for o in arch if o['mat'] not in ('fond_dore',))
    V = [np.array(v['pos']) for v in hall.VUES.values()]; taille = {}
    for o in obj:                # poids d'un objet : sa taille apparente, vue de la plus proche des vues
        c = np.array([o.matrix_world @ Vector(b) for b in o.bound_box]); m = c.mean(0); taille[o] = np.linalg.norm(np.ptp(c, axis=0)) / max(.5, min(np.linalg.norm(m - v) for v in V))
    gros = [o for o in obj if taille[o] > .012 and not o.name.startswith(('meche', 'rosace'))]; reste = int(opt.get('tri', 400000)) - na; dit('architecture', na, 'objets', len(gros), 'sur', len(obj), 'triangles', sum(tri(o.data) for o in gros))
    k = 2e4; nb = np.array([tri(o.data) for o in gros]); ta = np.array([taille[o] for o in gros])
    for _ in range(40): k *= min(1.5, max(.5, reste / np.minimum(nb, np.maximum(12, k * ta)).sum()))
    for o in arch: prendre(o, 1)
    for o, n in zip(gros, nb): prendre(o, min(1, max(12, k * taille[o]) / max(n, 1)))
    me = bpy.data.meshes.new('decor'); me.from_pydata(np.vstack(VV), [], np.vstack(TT)); o = bpy.data.objects.new('decor', me); bpy.context.scene.collection.objects.link(o); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; dit('réuni')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.002); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.export_scene.gltf(filepath=f'{D}/decor.glb', use_selection=True, export_normals=False, export_texcoords=False, export_materials='NONE', export_yup=True); dit('decor.glb', tri(o.data), 'triangles', os.path.getsize(f'{D}/decor.glb') // 1024, 'Kio')
    T_ = {n: (q, k) for n, q, az, t_, k in reversed(h.objets)}; to = lambda i, n, r, e, dz=0.: dict(id=i, centre=app(hall.gauchir(T_[n][0]) + hall.A(0, 0, dz)), rayon=r, etiquette=e); w7, w1 = hall.face(7), hall.face(1)
    J = dict(vues=[dict(id=i, nom=hall.PLACES[i][1], pos=app(v['pos']), az=v['az'], el=v['el'], champ=v['champ']) for i, v in hall.VUES.items()], flammes=[dict(p=app(f['p']), t=round(f['t'], 3), g=f['g']) for f in fl],
             sablier=dict(axe=[0, 0], bas=.3, haut=13.3, col=6.8, rayon=2.2, azimut=60),
             touches=[to('crocodile', 'crocodile', 1.7, 'Le crocodile', -2.8), to('lampe', 'lampe', .45, 'La lampe', .45), to('papillon', 'cloche', .3, 'Le papillon bleu', .25), to('fauteuil', 'fauteuil', .7, 'Le fauteuil', .6), to('bateau', 'bateau', .5, 'Le trois-mâts', .3),
                      dict(id='porte-ronde', centre=app(w7(1.55, 1.3, 0)), rayon=1.35, etiquette='La porte ronde'), dict(id='porte-minuscule', centre=app(w1(-2.75, .75, 0)), rayon=.7, etiquette='La porte minuscule'), dict(id='porte-trop-haute', centre=app(w1(2.62, 2.2, 0)), rayon=1.5, etiquette='La porte trop haute'), dict(id='porte-de-travers', centre=app(w1(.80, 1.05, 0)), rayon=.9, etiquette='La porte de travers')],
             cercles=hall.cercles())
    for o in bpy.context.scene.objects:        # les merveilles posées dans le hall disent leur étiquette
        if o.name.startswith('merveille-'): b = [q.matrix_world @ Vector(c) for q in o.children_recursive if q.type == 'MESH' for c in q.bound_box]; lo, hi = np.min(b, 0), np.max(b, 0); J['touches'].append(dict(id=o['bibelot'], centre=app((lo + hi) / 2), rayon=round(float(np.max(hi - lo)) * .45, 2), etiquette=hall._CAT[o['bibelot']]['etiquette'], **(dict(de=next(q['vues'] for q in o.children_recursive if 'vues' in q).split(',')) if any('vues' in q for q in o.children_recursive) else {})))
    json.dump(J, open(f'{D}/lieux.json', 'w'), ensure_ascii=False, separators=(',', ':')); dit('lieux.json', len(fl), 'flammes')

if 'projection' in opt:
    """Repères lumineux en des points connus, rendus puis mesurés : erreur entre la formule et l'image, en points à 4096."""
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; import matieres, forge; m = matieres.lueur('r', (1, 1, 1), 1.); pire = 0
    for v, q in hall.VUES.items():
        for o in list(s.objects):
            if o.type == 'MESH': bpy.data.objects.remove(o)
        R = np.random.default_rng(3); pts = []
        for i in range(12):
            a, e = math.radians(q['az'] + R.uniform(-60, 60)), math.radians(q['el'] + R.uniform(-28, 28)); pts.append(hall.A(*q['pos']) + R.uniform(5, 15) * hall.A(math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
        cycles(s, 2048, 1147, 16); hall.camera(v, True); s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'PNG'; s.render.filepath = f'{T}/proj.png'
        for p in pts: f = forge.Forge(0); f.boule('r', p, .03 * np.linalg.norm(p - hall.A(*q['pos'])) / 10, 16); f.objets(dict(r=m), False, 'rep')
        bpy.ops.render.render(write_still=True); im = bpy.data.images.load(s.render.filepath); a = np.array(im.pixels[:]).reshape(1147, 2048, 4)[::-1, :, 0]; bpy.data.images.remove(im); er = []
        for p in pts:
            x, y = hall.projeter(p, v); x *= 2048; y *= 1147; i, j = int(x), int(y); w = a[max(0, j - 9):j + 10, max(0, i - 9):i + 10]; yy, xx = np.mgrid[max(0, j - 9):max(0, j - 9) + w.shape[0], max(0, i - 9):max(0, i - 9) + w.shape[1]] + .5
            if w.sum() > .1: er.append(2 * math.hypot((w * xx).sum() / w.sum() - x, (w * yy).sum() / w.sum() - y))
        dit('projection', v, len(er), 'repères ; erreur moyenne', round(np.mean(er), 3), 'pire', round(max(er), 3), 'points à 4096')
