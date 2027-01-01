"""Studio commun des merveilles : un objet seul sur fond NOIR (portrait + petite animation).

Lancer :   M/blender/bl.sh V/briques/manoir/blender/studio.py <id> [<id>...] [options]
  (sans option)      brouillons : portrait 480, 6 instants de 240, mosaïque, fiche.json
  --final            portrait 1280, toutes les images en 384 (reprenable : relancer continue)
  --portrait         le portrait seul (mise au point)        --anime  : l'animation seule
  --px=N --spp=N     force la taille / les échantillons
  --planche=f.jpg    à la fin, planche-contact des ids (une ligne : portrait + 6 instants)
Sans rendu :  <venv>/bin/python studio.py --sans-rendu --planche=f.jpg <id>...   (n'a pas besoin de la file)

Écrire des merveilles : un fichier `merveilles_<famille>.py` dans ce dossier, avec

    MERVEILLES = {
      'mon-id': dict(etiquette='…', famille='…', faire=ma_fonction, action=ma_fonction_action,
                     images=32, cadence=12, boucle='boucle',   # 'aller-retour' | 'une fois'
                     son='…', effet='…', lieu='…'),
    }

`faire(**k)` construit l'objet (vide racine, face vers -Y, en mètres) ; `k` = entrée 'k' (variantes).
`action(obj, n)` anime : poser des images clés sur 1..n (en boucle, l'image n+1 == l'image 1) ET/OU
rendre une fonction `maj(t)` appelée avant chaque rendu, t dans [0,1[ en boucle, [0,1] sinon
(pour ce qui ne se met pas en clé : maillage qui fond, sable, trait qui se dessine, matière).
Options facultatives d'une entrée : az, el (degrés, caméra ; 0, 12), sol ('auto' | None | z),
pose (t du portrait), marge (1.10), poussiere (True), expo (0), cle / contre / env (facteurs de
lumière, 1), lentille (85), vise (liste d'objets à ignorer au cadrage : propriété o['hors_cadre']).
Les objets marqués o['hors_cadre'] = True (lueurs, particules lointaines) ne comptent pas.
"""
import glob
import hashlib
import importlib
import json
import math
import os
import random
import shutil
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(os.path.dirname(ICI), 'merveilles')
if ICI not in sys.path:
    sys.path.insert(0, ICI)

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter

TAU = math.tau


# ---------------------------------------------------------------- aides d'animation (pour les modules)

def lisse(a, b, t):
    """0 avant a, 1 après b, départ et arrivée amortis."""
    u = min(1.0, max(0.0, (t - a) / (b - a)))
    return u * u * (3 - 2 * u)


def courbe(t, points):
    """points = [(t, valeur), ...] ; interpolation amortie entre les points."""
    if t <= points[0][0]:
        return points[0][1]
    for (a, x), (b, y) in zip(points, points[1:]):
        if t <= b:
            return x + (y - x) * lisse(a, b, t)
    return points[-1][1]


def poser(o, chemin, f, n, boucle=True):
    """Images clés à chaque image : o.<chemin> = f(t)."""
    for i in range(n + (1 if boucle else 0)):
        t = (i % n) / n if boucle else i / max(1, n - 1)
        setattr(o, chemin, f(t))
        o.keyframe_insert(chemin, frame=i + 1)


# ---------------------------------------------------------------- scène

def _regler(s):
    s.render.engine = 'CYCLES'
    c = s.cycles
    c.device = 'CPU'
    c.use_adaptive_sampling = True
    c.adaptive_threshold = 0.02
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.max_bounces = 10
    c.diffuse_bounces = 3
    c.glossy_bounces = 5
    c.transmission_bounces = 10
    c.transparent_max_bounces = 16
    c.volume_bounces = 1
    c.sample_clamp_indirect = 6.0
    c.blur_glossy = 0.5
    s.render.use_persistent_data = True
    s.render.image_settings.file_format = 'PNG'
    s.render.film_transparent = False
    s.view_settings.view_transform = 'AgX'
    try:
        s.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        pass


def _bornes(s, racine):
    """Coins monde des boîtes de tous les objets visibles de la merveille."""
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in racine.children_recursive:
        if o.type not in ('MESH', 'CURVE', 'FONT') or o.hide_render or o.get('hors_cadre'):
            continue
        e = o.evaluated_get(dg)
        if o.type == 'MESH' and not len(e.data.vertices):
            continue
        if max(abs(v) for v in e.matrix_world.to_scale()) < 1e-3:
            continue
        pts += [e.matrix_world @ Vector(c) for c in e.bound_box]
    return pts


def _monde(s, force):
    """Fond noir pour la caméra ; pour les reflets, de grands panneaux doux (rien derrière, vers +Y bas)."""
    w = bpy.data.worlds.new('studio')
    s.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    L = nt.links.new
    N = nt.nodes.new
    d = N('ShaderNodeTexCoord').outputs['Generated']

    def maths(op, a, b=None):
        m = N('ShaderNodeMath')
        m.operation = op
        for i, x in enumerate((a, b)):
            if x is None:
                continue
            if isinstance(x, (int, float)):
                m.inputs[i].default_value = x
            else:
                L(x, m.inputs[i])
        return m.outputs[0]

    def panneau(vers, a, b, couleur, f):
        dot = N('ShaderNodeVectorMath')
        dot.operation = 'DOT_PRODUCT'
        L(d, dot.inputs[0])
        dot.inputs[1].default_value = Vector(vers).normalized()
        mr = N('ShaderNodeMapRange')
        mr.interpolation_type = 'SMOOTHSTEP'
        L(dot.outputs['Value'], mr.inputs['Value'])
        mr.inputs['From Min'].default_value = math.cos(math.radians(b))
        mr.inputs['From Max'].default_value = math.cos(math.radians(a))
        bg = N('ShaderNodeBackground')
        bg.inputs['Color'].default_value = (*couleur, 1)
        L(maths('MULTIPLY', mr.outputs['Result'], f * force), bg.inputs['Strength'])
        return bg.outputs[0]

    tout = None
    for p in (panneau((-1.0, -0.35, 0.55), 18, 42, (1.0, 0.72, 0.42), 2.2),     # grande fenêtre chaude
              panneau((1.0, 0.25, 0.20), 8, 30, (0.38, 0.58, 1.0), 1.6),         # bande froide
              panneau((0.0, -0.15, 1.0), 20, 50, (1.0, 0.88, 0.72), 0.9),        # plafond
              panneau((0.25, -1.0, 0.15), 15, 55, (1.0, 0.80, 0.60), 0.35),      # derrière la caméra
              panneau((0.0, 0.0, 1.0), 60, 150, (0.20, 0.17, 0.22), 0.25)):
        if tout is None:
            tout = p
        else:
            a = N('ShaderNodeAddShader')
            L(tout, a.inputs[0])
            L(p, a.inputs[1])
            tout = a.outputs[0]
    noir = N('ShaderNodeBackground')
    noir.inputs['Color'].default_value = (0, 0, 0, 1)
    mix = N('ShaderNodeMixShader')
    L(N('ShaderNodeLightPath').outputs['Is Camera Ray'], mix.inputs[0])
    L(tout, mix.inputs[1])
    L(noir.outputs[0], mix.inputs[2])
    out = N('ShaderNodeOutputWorld')
    L(mix.outputs[0], out.inputs['Surface'])


def _sol(s, centre, z, R):
    me = bpy.data.meshes.new('sol')
    k = 30 * R
    me.from_pydata([(-k, -k, 0), (k, -k, 0), (k, k, 0), (-k, k, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('sol', me)
    s.collection.objects.link(o)
    o.location = (centre.x, centre.y, z - R * 0.002)
    m = bpy.data.materials.new('sol_noir')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    tc = N('ShaderNodeTexCoord')
    ln = N('ShaderNodeVectorMath')
    ln.operation = 'LENGTH'
    L(tc.outputs['Object'], ln.inputs[0])
    mr = N('ShaderNodeMapRange')
    mr.interpolation_type = 'SMOOTHSTEP'
    L(ln.outputs['Value'], mr.inputs['Value'])
    mr.inputs['From Min'].default_value = 0.35 * R
    mr.inputs['From Max'].default_value = 1.7 * R
    mr.inputs['To Min'].default_value = 0.16
    mr.inputs['To Max'].default_value = 0.0
    col = N('ShaderNodeCombineColor')
    for i in range(3):
        L(mr.outputs['Result'], col.inputs[i])
    g = N('ShaderNodeBsdfGlossy')
    g.inputs['Roughness'].default_value = 0.16
    L(col.outputs[0], g.inputs['Color'])
    out = N('ShaderNodeOutputMaterial')
    L(g.outputs[0], out.inputs['Surface'])
    me.materials.append(m)
    return o


def _lampes(s, centre, R, f, sol):
    coll = None
    if sol:
        coll = bpy.data.collections.new('sans_sol')
        coll.objects.link(sol)
        coll.collection_objects[0].light_linking.link_state = 'EXCLUDE'

    def aire(nom, vers, dist, taille, puissance, couleur, forme='DISK', haut=None):
        L = bpy.data.lights.new(nom, 'AREA')
        L.shape = forme
        L.size = taille * R
        if haut:
            L.size_y = haut * R
        L.energy = puissance * R * R
        L.color = couleur
        o = bpy.data.objects.new(nom, L)
        s.collection.objects.link(o)
        v = Vector(vers).normalized()
        o.location = centre + v * dist * R
        o.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
        o.visible_camera = False
        if coll:
            o.light_linking.receiver_collection = coll
        return o

    aire('cle', (-0.75, -0.55, 0.75), 3.2, 1.3, 150 * f.get('cle', 1), (1.0, 0.76, 0.50))
    aire('contre', (0.85, 0.75, 0.30), 3.0, 0.5, 130 * f.get('contre', 1), (0.40, 0.60, 1.0), 'RECTANGLE', 2.2)
    aire('liseré', (-0.65, 0.9, 0.55), 3.0, 0.8, 45 * f.get('contre', 1), (1.0, 0.62, 0.32))
    aire('appoint', (0.5, -1.0, 0.05), 3.5, 2.5, 14 * f.get('cle', 1), (0.75, 0.78, 1.0))


def _poussiere(s, centre, R, graine):
    """Quelques grains dorés dans le faisceau ; rend la fonction qui les fait dériver (en boucle)."""
    g = random.Random(graine)
    m = bpy.data.materials.new('poussiere')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0, 0, 0, 1)
    b.inputs['Emission Color'].default_value = (1.0, 0.66, 0.30, 1)
    b.inputs['Emission Strength'].default_value = 1.6
    me = bpy.data.meshes.new('grain')
    v = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]
    me.from_pydata(v, [], [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)])
    me.materials.append(m)
    grains = []
    for i in range(38):
        o = bpy.data.objects.new('grain', me)
        s.collection.objects.link(o)
        p = centre + Vector((g.uniform(-1.3, 1.3), g.uniform(0.15, 1.6), g.uniform(-0.8, 1.2))) * R
        o.scale = [R * g.choice((0.0018, 0.0025, 0.003, 0.0045))] * 3
        o.visible_shadow = o.visible_diffuse = o.visible_glossy = False
        grains.append((o, p, g.uniform(0, TAU), g.uniform(0.02, 0.06) * R))

    def maj(t):
        for o, p, ph, a in grains:
            o.location = p + Vector((math.sin(TAU * t + ph), 0, math.cos(TAU * t + ph * 1.7))) * a
    return maj


def _camera(s, pts, e):
    cam = bpy.data.cameras.new('cam')
    cam.lens = e.get('lentille', 85)
    cam.sensor_width = 36
    c = bpy.data.objects.new('cam', cam)
    s.collection.objects.link(c)
    s.camera = c
    az, el = math.radians(e.get('az', 0)), math.radians(e.get('el', 12))
    vers = Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    c.rotation_euler = (-vers).to_track_quat('-Z', 'Y').to_euler()
    q = (-vers).to_track_quat('-Z', 'Y')
    dr, ht = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    cible = (lo + hi) / 2
    t = 18 / cam.lens / e.get('marge', 1.10)
    for _ in range(6):
        d = max(max(abs((p - cible).dot(dr)), abs((p - cible).dot(ht))) / t + (p - cible).dot(vers) for p in pts)
        prj = [((p - cible).dot(dr) / (d - (p - cible).dot(vers)), (p - cible).dot(ht) / (d - (p - cible).dot(vers)))
               for p in pts]
        mx = (min(u for u, _ in prj) + max(u for u, _ in prj)) / 2
        my = (min(v for _, v in prj) + max(v for _, v in prj)) / 2
        cible += (dr * mx + ht * my) * d
    d = max(max(abs((p - cible).dot(dr)), abs((p - cible).dot(ht))) / t + (p - cible).dot(vers) for p in pts)
    if e.get('sol', 'auto') is not None:
        cible -= ht * d * t * 0.05          # l'objet un peu haut : place au reflet
    c.location = cible + vers * d
    cam.clip_start, cam.clip_end = d * 0.02, d * 40
    return c


# ---------------------------------------------------------------- image

def _finir(png, sortie, px):
    """Halo doux autour des lumières, noir vraiment noir."""
    im = Image.open(png).convert('RGB')
    a = np.asarray(im, np.float32) / 255
    vif = np.clip((a.max(axis=2, keepdims=True) - 0.70) / 0.30, 0, 1) * a
    v = Image.fromarray((vif * 255).astype(np.uint8))
    for div, k in ((120, 0.45), (30, 0.30)):
        petit = v.resize((px // 4, px // 4), Image.BILINEAR).filter(ImageFilter.GaussianBlur(px / div / 4))
        h = np.asarray(petit.resize((px, px), Image.BICUBIC), np.float32) / 255
        a = 1 - (1 - a) * (1 - h * k)
    seuil = 3.2 / 255
    a = np.clip((a - seuil) / (1 - seuil), 0, 1)
    Image.fromarray((a * 255 + 0.5).astype(np.uint8)).save(sortie)


def _mosaique(images, sortie, qualite):
    ims = [Image.open(p).convert('RGB') for p in images]
    w = ims[0].width
    col = 6
    m = Image.new('RGB', (col * w, w * ((len(ims) + col - 1) // col)))
    for i, im in enumerate(ims):
        m.paste(im, ((i % col) * w, (i // col) * w))
    m.save(sortie, 'WEBP', quality=qualite, method=6)


def planche(ids, sortie, c=300):
    """Une ligne par objet : portrait + 6 instants."""
    P = Image.new('RGB', (c * 7, (c + 4) * len(ids)), (38, 30, 44))
    d = ImageDraw.Draw(P)
    for i, ident in enumerate(ids):
        dos = os.path.join(SORTIE, ident)
        y = i * (c + 4)
        try:
            P.paste(Image.open(dos + '/portrait.webp').resize((c, c), Image.LANCZOS), (0, y))
            m = Image.open(dos + '/anime.webp')
            f = json.load(open(dos + '/fiche.json'))
            w = m.width // 6
            n = f['images']
            for k in range(6):
                j = k * n // 6
                P.paste(m.crop(((j % 6) * w, (j // 6) * w, (j % 6 + 1) * w, (j // 6 + 1) * w))
                        .resize((c, c), Image.LANCZOS), (c * (k + 1), y))
        except FileNotFoundError as err:
            print('planche : manque', err.filename)
        d.text((5, y + 4), ident, fill=(255, 220, 150))
    P.save(sortie, quality=88)
    print('planche', sortie)


# ---------------------------------------------------------------- rendu d'une merveille

def trouver(ids):
    tout = {}
    for f in sorted(glob.glob(os.path.join(ICI, 'merveilles_*.py'))):
        nom = os.path.basename(f)[:-3]
        try:
            mod = importlib.import_module(nom)
        except Exception as err:                 # le fichier d'un autre, en chantier
            print('module ignoré', nom, ':', repr(err))
            continue
        for k, v in getattr(mod, 'MERVEILLES', {}).items():
            tout[k] = dict(v, _module=f)
    manque = [i for i in ids if i not in tout]
    if manque:
        print('inconnus :', manque)
    return {i: tout[i] for i in ids if i in tout}


def rendre(ident, e, final=False, quoi=('portrait', 'anime'), px=None, spp=None):
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    _regler(s)
    n = e.get('images', 32)
    boucle = e.get('boucle', 'boucle')
    s.frame_start, s.frame_end = 1, n
    racine = e['faire'](**e.get('k', {}))
    maj = e['action'](racine, n) if e.get('action') else None

    def temps(i):
        return i / n if boucle == 'boucle' else i / max(1, n - 1)

    def aller(t):
        f = 1 + t * (n if boucle == 'boucle' else n - 1)
        s.frame_set(int(f), subframe=f - int(f))
        if maj:
            maj(t)
        bpy.context.view_layer.update()

    pts = []
    for i in range(0, n, max(1, n // 12)):
        aller(temps(i))
        pts += _bornes(s, racine)
    aller(temps(n - 1))
    pts += _bornes(s, racine)
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    centre, R = (lo + hi) / 2, max(hi - lo) / 2 * 1.15
    z = e.get('sol', 'auto')
    z = lo.z if z == 'auto' else z
    sol = _sol(s, centre, z, R) if z is not None else None
    _monde(s, e.get('env', 1.0))
    _lampes(s, centre, R, e, sol)
    grains = _poussiere(s, centre, R, len(ident) * 7 + 3) if e.get('poussiere', True) else None
    _camera(s, pts, e)
    s.view_settings.exposure = e.get('expo', 0.0)

    dos = os.path.join(SORTIE, ident)
    travail = os.path.join(dos, '_final' if final else '_brouillon')
    os.makedirs(travail, exist_ok=True)
    empreinte = hashlib.sha1(open(e['_module'], 'rb').read() + repr((e.get('k'), n)).encode()).hexdigest()
    marque = travail + '/empreinte'
    if not final or not os.path.exists(marque) or open(marque).read() != empreinte:
        if final or set(quoi) == {'portrait', 'anime'}:
            shutil.rmtree(travail)
            os.makedirs(travail)
        open(marque, 'w').write(empreinte)

    def image(nom, t, taille, ech):
        png = f'{travail}/{nom}.png'
        if final and os.path.exists(png):
            return png
        aller(t)
        if grains:
            grains(t)
        s.render.resolution_x = s.render.resolution_y = taille
        s.cycles.samples = ech
        s.render.filepath = travail + '/brut.png'
        bpy.ops.render.render(write_still=True)
        _finir(travail + '/brut.png', png + '.tmp.png', taille)
        os.replace(png + '.tmp.png', png)
        return png

    if 'portrait' in quoi:
        p = image('portrait', e.get('pose', 0.0), px or (1280 if final else 480), spp or (128 if final else 24))
        Image.open(p).save(dos + '/portrait.webp', 'WEBP', quality=90 if final else 86, method=6)
        print(ident, 'portrait', round(time.time() - t0, 1), 's', flush=True)
    if 'anime' in quoi:
        if final:
            idx = list(range(n))
        else:
            idx = [k * n // 6 if boucle == 'boucle' else round(k * (n - 1) / 5) for k in range(6)]
        ims = [image(f'a{i:02d}', temps(i), 384 if final else (px or 240), 48 if final else (spp or 16)) for i in idx]
        _mosaique(ims, dos + '/anime.webp', 84)
        fiche = dict(id=ident, etiquette=e['etiquette'], famille=e.get('famille', ident), images=len(idx),
                     cadence=e.get('cadence', 12), boucle=boucle, son=e.get('son', ''), effet=e.get('effet', ''),
                     lieu=e.get('lieu', ''), brouillon=not final, secondes=round(time.time() - t0))
        json.dump(fiche, open(dos + '/fiche.json', 'w'), ensure_ascii=False, indent=1)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons)
               for o in racine.children_recursive if o.type == 'MESH')
    print(ident, 'fait en', round(time.time() - t0, 1), 's ;', tris, 'triangles', flush=True)
    if tris > 300000:
        print('ATTENTION', ident, ': plus de 300 000 triangles')


def main(argv):
    ids = [a for a in argv if not a.startswith('--')]
    opt = dict((a[2:].split('=', 1) + [''])[:2] for a in argv if a.startswith('--'))
    if 'sans-rendu' not in opt:
        quoi = ('portrait',) if 'portrait' in opt else ('anime',) if 'anime' in opt else ('portrait', 'anime')
        for ident, e in trouver(ids).items():
            try:
                rendre(ident, e, 'final' in opt, quoi, int(opt.get('px') or 0) or None, int(opt.get('spp') or 0) or None)
            except Exception:
                import traceback
                traceback.print_exc()
                print('ÉCHEC', ident, flush=True)
    if 'planche' in opt:
        planche(ids, opt['planche'])


if __name__ == '__main__':
    a = sys.argv
    main(a[a.index('--') + 1:] if '--' in a else a[1:])
