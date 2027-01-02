"""Une merveille du manoir, du studio Blender à la vitrine : un GLB léger, qui bouge, avec ses matières cuites.

  bl.sh exporter.py <id> [<id>...] [--px=1024] [--triangles=45000] [--sortie=dossier] [--travail=dossier]

Ce qu'il fait : construit l'objet comme `studio.py` (mêmes `faire`, `action`, `k`, `pose`), réunit ce qui bouge ensemble,
range toutes les surfaces opaques dans un seul atlas, y cuit couleur, ombre de contact, rugosité, métal, relief et lumière
propre, puis écrit le mouvement (un nœud par groupe rigide ; formes clés pour ce qui se déforme).
Ce qui laisse passer la lumière n'est pas cuit : matière nommée (`verre`, `liquide`, `halo`…), réglages dans `extras`,
et c'est `vt-matieres.js` qui l'habille. Les noms et les réglages sont décrits en tête de ce fichier-là.
VITRINE_PAQUETS : dossier des paquets node de `serrer.mjs`. Sans lui, le GLB reste non compressé.
"""
import hashlib
import json
import math
import os
import subprocess
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
MANOIR = os.path.join(ICI, '..', '..', 'manoir', 'blender')
for d in (MANOIR, ICI):
    sys.path.insert(0, os.path.abspath(d))

import bpy
import numpy as np
from mathutils import Matrix, Vector

import glb as G
import souple as O
import studio as S

F = np.float32


# ================================================================ lecture des matières

def arbre(nt):
    """Tous les nœuds, groupes compris, avec leur arbre."""
    for n in nt.nodes:
        yield nt, n
        if n.type == 'GROUP' and n.node_tree:
            yield from arbre(n.node_tree)


def atteints(m):
    """Nœuds qui comptent vraiment (reliés à la sortie)."""
    nt = m.node_tree
    out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
    vus, pile = [], [l.from_node for l in out.inputs['Surface'].links] if out else []
    while pile:
        n = pile.pop(0)
        if n in vus:
            continue
        vus.append(n)
        pile += [l.from_node for s in n.inputs for l in s.links]
    return out, vus


def val(s, defaut=None):
    """Valeur d'une entrée ; si elle est reliée : celle d'un nœud Valeur, la moyenne d'un étalonnage, sinon `defaut`."""
    if s.is_linked:
        n = s.links[0].from_node
        if n.type == 'VALUE':
            return n.outputs[0].default_value
        if n.type == 'MAP_RANGE':
            return (n.inputs['To Min'].default_value + n.inputs['To Max'].default_value) / 2
        return defaut
    v = s.default_value
    return [round(x, 4) for x in v[:3]] if hasattr(v, '__len__') else float(v)


def lire(m):
    """-> (classe, réglages). Classes : opaque, verre, liquide, halo, voile, poil."""
    _, vus = atteints(m)
    t = {n.type for n in vus}
    P = next((n for n in vus if n.type == 'BSDF_PRINCIPLED'), None)
    if any('HAIR_PRINCIPLED' in x for x in t):
        return 'poil', {}
    if P is None:
        E = next((n for n in vus if n.type == 'EMISSION'), None)
        gl = next((n for n in vus if n.type in ('BSDF_GLOSSY', 'BSDF_ANISOTROPIC')), None)
        tr = next((n for n in vus if n.type == 'BSDF_TRANSPARENT'), None)
        if gl and tr:
            return 'verre', dict(teinte=val(tr.inputs[0], [1, 1, 1]), rugosite=val(gl.inputs['Roughness'], .03), ior=1.45, mince=1)
        if E and tr:
            k = m.node_tree.nodes.get('force')
            f = k.outputs[0].default_value if k else val(E.inputs['Strength'], .5)
            pw = next((n for n in vus if n.type == 'MATH' and n.operation == 'POWER'), None)
            col = val(E.inputs['Color'])
            return 'halo', dict(teinte=col or [1, 1, 1], force=round(f, 4), puissance=val(pw.inputs[1], 3) if pw else 0, sommets=int(col is None))
        return 'opaque', dict(coat=0, chair=0, film=0)
    i = P.inputs
    e, es = val(i['Emission Color'], [1, 1, 1]), val(i['Emission Strength'], .3)
    if val(i['Transmission Weight'], .5) > .4:
        ior = val(i['IOR'], 1.45)
        d = dict(teinte=val(i['Base Color'], [.9, .9, .9]), rugosite=round(val(i['Roughness'], .05), 3), ior=round(ior, 3))
        if es > 0 and max(e) > 0:
            d['lueur'] = [round(x * es, 4) for x in e]
        return ('liquide' if ior < 1.4 and ('lueur' in d or max(d['teinte']) - min(d['teinte']) > .15) else 'verre'), d
    if ('BSDF_TRANSPARENT' in t and 'LIGHT_PATH' not in t) or val(i['Alpha'], .5) < .99:
        varie = any(n.type == 'MIX_SHADER' and n.inputs[0].is_linked for n in vus)        # buée, givre : un voile qui va et vient
        return 'voile', dict(teinte=val(i['Base Color'], [.8, .8, .8]), alpha=val(i['Alpha'], .5), varie=int(varie))
    q = lambda x, p: round(round(x / p) * p, 3)
    d = dict(coat=q(val(i['Coat Weight'], .3), .25), coatRug=q(val(i['Coat Roughness'], .1), .05), chair=q(val(i['Subsurface Weight'], .3), .25),
             film=int((val(i['Thin Film Thickness'], 0) or 0) > 50), velours=q(val(i['Sheen Weight'], .2), .25))
    if d['coat'] < .2:
        d['coat'] = d['coatRug'] = 0
    return 'opaque', d


def unie(m):
    """Matière sans dessin : une seule valeur partout (elle n'a besoin que de quelques points d'atlas)."""
    P = next((n for n in atteints(m)[1] if n.type == 'BSDF_PRINCIPLED'), None)
    return P is not None and not any(P.inputs[c].is_linked for c in ('Base Color', 'Normal', 'Roughness', 'Emission Color'))


def imagee(m):
    return any(n.type == 'TEX_IMAGE' for n in atteints(m)[1])


def detacher(m):
    """Les matières ne dépendent plus de l'objet : coordonnées et couleurs d'objet passent par des attributs de sommet,
    ce qui permet de réunir tous les maillages en un seul avant de cuire."""
    for nt, n in list(arbre(m.node_tree)):
        def attr(nom, sortie, nt=nt):
            a = nt.nodes.new('ShaderNodeAttribute')
            a.attribute_name = nom
            return a.outputs[sortie]

        def remplace(s, nom, sortie, nt=nt):
            liens = [l.to_socket for l in s.links]
            if liens:
                a = attr(nom, sortie)
                for l in liens:
                    nt.links.new(a, l)
        if n.type == 'TEX_COORD' and not n.object:
            remplace(n.outputs['Object'], 'vt_obj', 'Vector')
            remplace(n.outputs['Generated'], 'vt_gen', 'Vector')
            remplace(n.outputs['UV'], 'vt_uv', 'Vector')
        elif n.type == 'OBJECT_INFO':
            remplace(n.outputs['Color'], 'vt_coul', 'Color')
            remplace(n.outputs['Random'], 'vt_has', 'Fac')
        elif n.type == 'TEX_IMAGE' and not n.inputs['Vector'].is_linked:
            nt.links.new(attr('vt_uv', 'Vector'), n.inputs['Vector'])
        elif n.type == 'UVMAP' and not n.uv_map:
            remplace(n.outputs['UV'], 'vt_uv', 'Vector')


# ================================================================ construire

class Piece:
    """Un maillage de la merveille : sommets dans son repère, place à chaque image."""


def construire(ident, e):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    S._regler(s)
    n = e.get('images', 32)
    boucle = e.get('boucle', 'boucle')
    s.frame_start, s.frame_end = 1, n
    racine = e['faire'](**e.get('k', {}))
    maj = e['action'](racine, n) if e.get('action') else None

    def aller(t):
        f = 1 + t * (n if boucle == 'boucle' else n - 1)
        s.frame_set(int(f), subframe=f - int(f))
        if maj:
            maj(t)
        bpy.context.view_layer.update()
    instant = lambda i, n: i / n if boucle == 'boucle' else i / max(1, n - 1)
    pts = []                                    # cadre du studio, à l'identique
    for i in [*range(0, n, max(1, n // 12)), n - 1]:
        aller(instant(i, n))
        pts += S._bornes(s, racine)
    fin = 2 if maj else 1                       # un mouvement calculé se relève deux fois plus finement
    temps = [instant(i, n * fin) for i in range(n * fin)]
    for o in [o for o in racine.children_recursive if o.type == 'FONT']:
        graver(o)
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    return racine, maj, aller, temps, lo, hi, e.get('cadence', 12) * fin


def graver(o):
    """Aucun texte lisible dans la vitrine (sa plaque le porte) : un fleuron à la place, un seul par plaque."""
    import merveilles_outils as MO
    o.hide_render = True
    par = o.parent
    if par and not par.get('vt_fleuron') and o.data.materials:
        par['vt_fleuron'] = 1
        freres = [x for x in par.children if x.type == 'FONT']
        z = sum(x.location.z for x in freres) / len(freres)
        MO.rinceau(par, o.data.materials[0], (0, o.location.y, z - .004), o.data.size * 1.9, ep=o.data.size * .11)


def lire_co(me):
    P = np.empty(len(me.vertices) * 3, F)
    me.vertices.foreach_get('co', P)
    return P.reshape(-1, 3)


def relever(racine, maj, aller, temps, pose, cible, R, classes):
    """Pièces allégées, places et visibilités à chaque image, sommets à chaque image pour celles qui se déforment ;
    et le pelage, s'il y en a un."""
    L, poils = [], []
    for o in racine.children_recursive:
        if o.type == 'CURVES':
            poils.append(o)
        if o.type not in ('MESH', 'CURVE'):
            continue
        p = Piece()
        p.o, p.M, p.vu, p.X, p.lien, p.haut, p.plume = o, [], [], None, None, None, O.est_plume(o)
        L.append(p)
    doute = [p for p in L if not p.plume and p.o.type == 'MESH' and (maj or p.o.data.shape_keys or p.o.modifiers)]
    essais, tailles = {p: [] for p in doute}, {p: 1e-6 for p in L}
    n = len(temps)
    ip = int(np.argmin(np.abs(np.array(temps) - pose)))
    for i in sorted({*range(0, n, max(1, n // 7)), ip}):
        aller(temps[i])
        dg = bpy.context.evaluated_depsgraph_get()
        for p in doute:
            essais[p].append(lire_co(p.o.evaluated_get(dg).data))
        for p in L:
            b = np.array(p.o.evaluated_get(dg).bound_box) @ np.array(p.o.matrix_world)[:3, :3].T
            tailles[p] = max(tailles[p], float(np.ptp(b, 0).max()))
    mous = {p for p in doute if max(np.abs(x - essais[p][0]).max() if x.shape == essais[p][0].shape else 9 for x in essais[p]) >
            1e-4 * max(1e-3, np.ptp(essais[p][0], 0).max())}
    aller(temps[ip])
    dg = bpy.context.evaluated_depsgraph_get()
    for p in L:
        p.taille, p.couleur = tailles[p], tuple(p.o.color)
        if p.plume:
            continue
        p.me = bpy.data.meshes.new_from_object(p.o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        p.tri = sum(len(f.vertices) - 2 for f in p.me.polygons)
        for m in p.me.materials:
            if m and m.name not in classes:
                classes[m.name] = lire(m)
        q = lire_co(p.me)
        p.signe = (len(q), p.me.materials[0].name if p.me.materials and p.me.materials[0] else '', hashlib.md5(np.round(q / max(np.ptp(q, 0).max(), 1e-6), 3).tobytes()).hexdigest()) if len(q) else ()
    invisible = lambda p: all(m and classes[m.name][0] == 'voile' and classes[m.name][1].get('varie') for m in p.me.materials) and len(p.me.materials)
    L = [p for p in L if p.plume or len(p.me.polygons) and not invisible(p)]
    print('  ', len(L), 'pièces,', sum(p.tri for p in L if not p.plume), 'triangles,', len([p for p in L if p in mous]), 'souples,', len([p for p in L if p.plume]), 'plumes', flush=True)
    N = [p for p in L if not p.plume]
    for p, c in budget(N, cible, R):
        haut = p.me
        p.me = reduire(p.me.copy(), c)
        p.signe = (*p.signe, c)
        if c < .5 * p.tri:
            p.haut = haut
        if p in mous:
            p.lien = O.lier(haut, lire_co(p.me))
    X = {p: [] for p in L if p in mous}
    for t in temps:
        aller(t)
        dg = bpy.context.evaluated_depsgraph_get()
        for p in L:
            e = p.o.evaluated_get(dg)
            p.M.append(np.array(e.matrix_world))
            p.vu.append(not p.o.hide_render)
            if p in X:
                q = lire_co(e.data)
                X[p].append(q if p.lien is None else np.einsum('vk,vkj->vj', p.lien[1], q[p.lien[0]]) + p.lien[2])
    for p in L:
        p.M, p.vu = np.array(p.M), np.array(p.vu)
        d = np.abs(np.linalg.det(p.M[:, :3, :3])) * p.vu
        p.ref = ip if d[ip] > .3 * d.max() else int(np.argmax(d))      # l'image où l'on cuit la pièce
        p.visible = d.max() > 1e-12
        if p in X and all(x.shape == X[p][0].shape for x in X[p]) and len(X[p][0]) == len(p.me.vertices):
            p.X = np.array(X[p])
            p.me.vertices.foreach_set('co', p.X[p.ref].ravel())
    aller(temps[ip])
    return [p for p in L if p.visible], poils, ip


def grouper(L, R):
    """Réunit les pièces qui bougent comme un seul corps."""
    gr = []
    for p in [p for p in L if not p.plume and not getattr(p, 'os', False)]:
        rel = p.M @ np.linalg.inv(p.M[p.ref])
        det = np.abs(np.linalg.det(p.M[:, :3, :3]))
        v = p.vu & (det > 1e-8 * det[p.ref])
        for g in gr:
            if p.X is None and not g['mou'] and g['ref'] == p.ref and (g['vu'] == v).all():
                e = np.abs(g['rel'][v] - rel[v])
                if e[:, :3, :3].max() < 2e-3 and e[:, :3, 3].max() < 1e-3 * R:
                    g['P'].append(p)
                    break
        else:
            gr.append(dict(rel=rel, vu=v, ref=p.ref, P=[p], mou=p.X is not None))
    for g in gr:
        g['fixe'] = not g['mou'] and bool(g['vu'].all() and np.abs(g['rel'] - np.eye(4)).max() < 1e-4)
    return gr


# ================================================================ l'atlas

def reduire(me, cible):
    """Moins de triangles, mêmes formes."""
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    o = bpy.data.objects.new('tmp', me)
    bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('d', 'DECIMATE')
    m.ratio = cible / n
    m.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get()
    f = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    bpy.data.objects.remove(o)
    return f


def preparer(p, i, debut=0):
    """Attributs qui remplacent l'objet, puis mise en place dans le monde."""
    me = p.me
    n = len(me.vertices)
    P = lire_co(me)
    lo, hi = P.min(0), P.max(0)
    for nom, v in (('vt_obj', P), ('vt_gen', (P - lo) / np.maximum(hi - lo, 1e-9))):
        a = me.attributes.new(nom, 'FLOAT_VECTOR', 'POINT')
        a.data.foreach_set('vector', v.astype(F).ravel())
    a = me.attributes.new('vt_coul', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.tile(np.array(p.couleur, F), (n, 1)).ravel())
    a = me.attributes.new('vt_has', 'FLOAT', 'POINT')
    a.data.foreach_set('value', np.full(n, (int(hashlib.md5(p.o.name.encode()).hexdigest()[:6], 16) % 9973) / 9973, F))
    a = me.attributes.new('vt_som', 'INT', 'POINT')
    a.data.foreach_set('value', np.arange(debut, debut + n, dtype=np.int32))
    a = me.attributes.new('vt_piece', 'INT', 'FACE')
    a.data.foreach_set('value', np.full(len(me.polygons), i, np.int32))
    if me.uv_layers:
        u = np.empty(len(me.loops) * 2, F)
        me.uv_layers[0].uv.foreach_get('vector', u)
        me.uv_layers.new(name='vt_uv').uv.foreach_set('vector', u)
    M = Matrix(p.M[p.ref].tolist())
    me.transform(M)
    if M.determinant() < 0:
        me.flip_normals()


def reunir(L, nom):
    obs = []
    for p in L:
        o = bpy.data.objects.new(nom, p.me)
        bpy.context.scene.collection.objects.link(o)
        obs.append(o)
    if len(obs) > 1:
        with bpy.context.temp_override(active_object=obs[0], selected_editable_objects=obs, selected_objects=obs, object=obs[0]):
            bpy.ops.object.join()
    import bmesh
    bm = bmesh.new()                            # des triangles dès maintenant : cuisson et vitrine verront les mêmes
    bm.from_mesh(obs[0].data)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bm.to_mesh(obs[0].data)
    bm.free()
    return obs[0]


def seul(o):
    for x in bpy.context.view_layer.objects:
        x.select_set(x == o)
    bpy.context.view_layer.objects.active = o


def ligne(me, nom, n, champ='value', k=1, typ=F):
    a = np.empty(n * k, typ)
    me.attributes[nom].data.foreach_get(champ, a)
    return a.reshape(-1, k) if k > 1 else a


def lire_uv(me, nom='atlas'):
    u = np.empty(len(me.loops) * 2, F)
    me.uv_layers[nom].uv.foreach_get('vector', u)
    return u.reshape(-1, 2)


def deplier(o, L, R, px):
    """Un seul dépliage pour tout ; les petites pièces jumelles partagent leur place."""
    me = o.data
    nf = len(me.polygons)
    piece = ligne(me, 'vt_piece', nf, typ=np.int32)
    deb, tot, mat = [np.empty(nf, np.int32) for _ in range(3)]
    me.polygons.foreach_get('loop_start', deb)
    me.polygons.foreach_get('loop_total', tot)
    me.polygons.foreach_get('material_index', mat)
    chef, modele = {}, np.arange(len(L))
    for i, p in enumerate(L):
        if p.taille < .14 * R:
            modele[i] = chef.setdefault(p.signe, i)
    uv = me.uv_layers.new(name='atlas')
    me.uv_layers.active = uv
    uv.active_render = True
    seul(o)
    me.polygons.foreach_set('select', modele[piece] == piece)
    me.update()
    bpy.context.tool_settings.mesh_select_mode = (False, False, True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(64), island_margin=0, area_weight=0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode='OBJECT')
    # finesse : plus pour les images et les très petites choses, peu pour ce qui est uni
    u = lire_uv(me)
    im, un = [[f(m) for m in me.materials] for f in (imagee, unie)]
    poids = np.array([2.2 if im[m] else .45 if un[m] else 1. for m in mat], F)
    petit = np.array([np.clip((.16 * R / p.taille) ** .5, 1, 2.2) for p in L], F)[piece]
    u *= np.repeat(poids * petit, tot)[:, None]
    me.uv_layers['atlas'].uv.foreach_set('vector', u.ravel())
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=2.2 / px, shape_method='CONCAVE' if nf < 30000 else 'AABB')
    bpy.ops.object.mode_set(mode='OBJECT')
    u = lire_uv(me)
    bo = {}
    for i in np.nonzero(modele != np.arange(len(L)))[0]:
        j = modele[i]
        for k in (i, j):
            if k not in bo:
                f = np.nonzero(piece == k)[0]
                bo[k] = np.concatenate([np.arange(a, a + b) for a, b in zip(deb[f], tot[f])])
        if len(bo[i]) == len(bo[j]):
            u[bo[i]] = u[bo[j]]
    me.uv_layers['atlas'].uv.foreach_set('vector', u.ravel())
    me.update()
    print('  atlas :', len(set(modele)), 'pièces distinctes sur', len(L), flush=True)


# ================================================================ cuire

class Four:
    def __init__(self, px):
        self.px = px
        s = bpy.context.scene
        s.render.engine = 'CYCLES'
        s.cycles.use_denoising = False
        s.cycles.use_adaptive_sampling = False
        b = s.render.bake
        b.margin, b.margin_type, b.use_clear, b.target = 5, 'EXTEND', False, 'IMAGE_TEXTURES'
        b.view_from = 'ABOVE_SURFACE'
        w = bpy.data.worlds.new('noir')
        w.use_nodes = True
        w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
        s.world = w
        self.im = {}

    def image(self, nom, fond):
        im = bpy.data.images.new('cuit_' + nom, self.px, self.px, alpha=True, float_buffer=True, is_data=True)
        im.pixels.foreach_set(np.tile(np.array([*fond, 0], F), self.px * self.px))
        self.im[nom] = im
        return im

    def cuire(self, o, typ, nom, ech, fond=(0, 0, 0), filtre=None, haut=None, portee=0):
        im = self.im.get(nom) or self.image(nom, fond)
        for m in o.data.materials:
            if not m:
                continue
            nt = m.node_tree
            n = nt.nodes.get('vt_four') or nt.nodes.new('ShaderNodeTexImage')
            n.name, n.image = 'vt_four', im
            for x in nt.nodes:
                x.select = x == n
            nt.nodes.active = n
        o.data.uv_layers.active = o.data.uv_layers['atlas']
        seul(o)
        bpy.context.scene.cycles.samples = ech
        k = dict(pass_filter=filtre) if filtre else {}
        if haut:                                # les détails du maillage dense, lus depuis le maillage léger
            haut.hide_render = False
            haut.select_set(True)
            k.update(use_selected_to_active=True, cage_extrusion=portee, max_ray_distance=portee * 2.5)
        bpy.ops.object.bake(type=typ, **k)
        if haut:
            haut.hide_render = True

    def lire(self, nom):
        a = np.empty(self.px * self.px * 4, F)
        self.im[nom].pixels.foreach_get(a)
        a = a.reshape(self.px, self.px, 4)[::-1]
        if nom + '+' in self.im:                # lu sur le maillage dense, sauf là où le rayon l'a manqué
            b = self.lire(nom + '+')
            a = np.where((b[..., 3:] > .5) & (np.abs(b[..., :3]).sum(-1, keepdims=True) > 1e-4), b, a)
        return a


def en_emission(mats, quoi):
    """Branche une propriété du Principled sur la sortie, en lumière pure ; rend de quoi tout remettre."""
    rem = []
    for m in mats:
        nt = m.node_tree
        out, vus = atteints(m)
        P = next((n for n in vus if n.type == 'BSDF_PRINCIPLED'), None)
        E = next((n for n in vus if n.type == 'EMISSION'), None)
        em = nt.nodes.new('ShaderNodeEmission')

        def relie(src, dst):
            if src.is_linked:
                nt.links.new(src.links[0].from_socket, dst)
            else:
                dst.default_value = src.default_value
        noir = (0, 0, 0, 1)
        if quoi == 'couleur':
            relie(P.inputs['Base Color'], em.inputs['Color']) if P else setattr(em.inputs['Color'], 'default_value', noir)
        elif quoi == 'matiere':
            c = nt.nodes.new('ShaderNodeCombineColor')
            c.inputs[1].default_value = 1
            if P:
                relie(P.inputs['Roughness'], c.inputs[1])
                relie(P.inputs['Metallic'], c.inputs[2])
            nt.links.new(c.outputs[0], em.inputs['Color'])
        elif P:
            relie(P.inputs['Emission Color'], em.inputs['Color'])
            relie(P.inputs['Emission Strength'], em.inputs['Strength'])
        elif E:
            relie(E.inputs['Color'], em.inputs['Color'])
            relie(E.inputs['Strength'], em.inputs['Strength'])
        else:
            em.inputs['Color'].default_value = noir
        av = out.inputs['Surface'].links[0].from_socket if out.inputs['Surface'].is_linked else None
        nt.links.new(em.outputs[0], out.inputs['Surface'])
        rem.append((nt, out, av))

    def remettre():
        for nt, out, av in rem:
            if av:
                nt.links.new(av, out.inputs['Surface'])
    return remettre


def extraire(o, pieces):
    """Copie de `o` réduite aux pièces données."""
    import bmesh
    c = bpy.data.objects.new('lot', o.data.copy())
    bpy.context.scene.collection.objects.link(c)
    bm = bmesh.new()
    bm.from_mesh(c.data)
    l = bm.faces.layers.int['vt_piece']
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f[l] not in pieces], context='FACES')
    bm.to_mesh(c.data)
    bm.free()
    return c


def adoucir(a, plein, n=1):
    """Flou léger limité aux points cuits (le bruit d'un petit nombre d'échantillons)."""
    for _ in range(n):
        s, w = np.zeros_like(a), np.zeros_like(a)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                m = np.roll(plein, (dy, dx), (0, 1)) * (2 - abs(dx)) * (2 - abs(dy))
                s += np.roll(a, (dy, dx), (0, 1)) * m
                w += m
        a = np.where(w > 0, s / np.maximum(w, 1e-6), a)
    return a


def remplir(a, plein):
    """Les vides de l'atlas prennent la couleur de leurs voisins : pas de liseré aux petites tailles, image plus légère."""
    if a.shape[0] <= 1 or plein.all():
        return a
    w = plein[:, :, None].astype(F)
    h = a.shape[0] // 2
    s = (a * w).reshape(h, 2, h, 2, -1).sum((1, 3))
    n = w.reshape(h, 2, h, 2, 1).sum((1, 3))
    b = remplir(s / np.maximum(n, 1e-6), n[..., 0] > 0)
    return np.where(plein[:, :, None], a, b.repeat(2, 0).repeat(2, 1))


def cuisson(o, gr, L, R, px, lampes, cartes=None):
    f = Four(px)
    mats = [m for m in o.data.materials if m]
    for x in bpy.context.scene.objects:
        x.hide_render = x != o
    t0 = time.time()
    f.cuire(o, 'NORMAL', 'relief', 4, (.5, .5, 1))
    for quoi, ech in (('couleur', 6), ('matiere', 4), ('lueur', 4)):
        r = en_emission(mats, quoi)
        f.cuire(o, 'EMIT', quoi, ech, (0, 1, 0) if quoi == 'matiere' else (0, 0, 0))
        r()
    for i, p in enumerate(L):
        if p.haut:
            c = extraire(o, {i})
            o.hide_render = True
            f.cuire(c, 'NORMAL', 'relief+', 4, haut=p.haut, portee=.006 * R)
            for quoi in ('couleur', 'matiere'):
                r = en_emission(mats, quoi)
                f.cuire(c, 'EMIT', quoi + '+', 4, haut=p.haut, portee=.006 * R)
                r()
            bpy.data.objects.remove(c)
    o.hide_render = False
    # ombre de contact : chaque groupe avec ce qui ne le quitte jamais
    f.image('ombre', (1, 1, 1))
    idx = {id(p): i for i, p in enumerate(L)}
    de = lambda g: {idx[id(p)] for p in g['P'] if id(p) in idx}
    fixes = set().union(*[de(g) for g in gr if g['fixe']])
    for g in gr:
        if g.get('sq'):                         # le corps et ce qui le porte s'ombrent l'un l'autre
            fixes |= de(g)
    gros = sorted([g for g in gr if not g['fixe'] and not g.get('sq') and de(g)], key=lambda g: -max(p.taille for p in g['P']))[:8]
    bpy.context.scene.world.light_settings.distance = .55 * R
    for lot in [l for l in [fixes] + [de(g) for g in gros] if l]:
        c = extraire(o, lot)
        o.hide_render = True
        if cartes and lot is fixes:
            cartes.hide_render = False
        f.cuire(c, 'AO', 'ombre', 48)
        if cartes and lot is fixes:
            bpy.context.scene.render.bake.target = 'VERTEX_COLORS'
            seul(cartes)
            bpy.context.scene.cycles.samples = 96
            bpy.ops.object.bake(type='AO')
            bpy.context.scene.render.bake.target = 'IMAGE_TEXTURES'
            cartes.hide_render = True
        bpy.data.objects.remove(c)
    o.hide_render = False
    # la lumière que l'objet se donne à lui-même (ses lampes, ce qui luit)
    lum = f.lire('lueur')[..., :3]
    if lampes or lum.max() > .3:
        for l in lampes:
            l.hide_render = False
        f.cuire(o, 'DIFFUSE', 'propre', 64, filtre={'DIRECT', 'INDIRECT', 'COLOR'})
        a = f.lire('propre')
        lum = lum + adoucir(a[..., :3], (a[..., 3:] > 0).astype(F), 3)
    print('  cuit en', round(time.time() - t0, 1), 's', flush=True)
    ao = f.lire('ombre')
    ao = adoucir(ao[..., :1], (ao[..., 3:] > 0).astype(F), 2)
    plein = f.lire('couleur')[..., 3] > 0
    return {k: remplir(a, plein) for k, a in dict(couleur=f.lire('couleur')[..., :3], matiere=f.lire('matiere')[..., :3], relief=f.lire('relief')[..., :3], ombre=ao, lueur=lum).items()}


# ================================================================ écrire

def mouvement(g, R):
    """Pivot le plus immobile, puis translation, rotation, échelle à chaque image."""
    rel, vu = g['rel'], g['vu']
    c = np.mean([p.M[g['ref'], :3, 3] for p in g['P']], 0)
    A = [np.hstack([M[:3, :3], -np.eye(3)]) for M in rel[vu]] + [np.hstack([np.eye(3) * .02, np.zeros((3, 3))])]
    b = [-M[:3, 3] for M in rel[vu]] + [c * .02]
    piv = np.linalg.lstsq(np.concatenate(A), np.concatenate(b), rcond=None)[0][:3]
    if np.linalg.norm(piv - c) > 3 * R:
        piv = c
    T, Q, E = [], [], []
    for M in rel:
        _, q, s = Matrix(M.tolist()).decompose()
        T.append(M[:3, :3] @ piv + M[:3, 3])
        q = np.array([q.x, q.z, -q.y, q.w])
        Q.append(-q if Q and q @ Q[-1] < 0 else q)
        E.append([s.x, s.z, s.y])
    T, Q, E = np.array(T), np.array(Q), np.array(E)
    n = len(vu)
    for i in np.nonzero(~vu)[0]:                       # caché : attend là où l'on sera revu
        j = next((k % n for k in range(i, i + n) if vu[k % n]), i)
        T[i], Q[i], E[i] = T[j], Q[j], 0
    d = np.linalg.norm(np.diff(T, axis=0, append=T[:1]), axis=1)
    for i in np.nonzero((d > .25 * R) & (d > 6 * np.median(d)))[0]:       # retour au départ d'une bulle : elle s'efface, elle ne file pas
        E[i] = E[(i + 1) % n] = 0
    return piv, G.repere(T), Q.astype(F), E.astype(F)


def tableaux(o, gr_de):
    """Triangles de l'objet réuni et leurs coins, en tableaux."""
    me = o.data
    me.calc_loop_triangles()
    nt, nl = len(me.loop_triangles), len(me.loops)
    lt, pf, vi, mat = np.empty(nt * 3, np.int32), np.empty(nt, np.int32), np.empty(nl, np.int32), np.empty(len(me.polygons), np.int32)
    me.loop_triangles.foreach_get('loops', lt)
    lt = lt.reshape(-1, 3)
    me.loop_triangles.foreach_get('polygon_index', pf)
    me.loops.foreach_get('vertex_index', vi)
    me.polygons.foreach_get('material_index', mat)
    piece = ligne(me, 'vt_piece', len(me.polygons), typ=np.int32)[pf]
    no = np.empty(nl * 3, F)
    me.corner_normals.foreach_get('vector', no)
    co = lire_co(me)
    a = co[vi[lt]]
    tan = None
    if 'atlas' in me.uv_layers:
        me.calc_tangents(uvmap='atlas')
        tan, sg = np.empty(nl * 3, F), np.empty(nl, F)
        me.loops.foreach_get('tangent', tan)
        me.loops.foreach_get('bitangent_sign', sg)
        tan = np.concatenate([tan.reshape(-1, 3), sg[:, None]], 1)
    som = ligne(me, 'vt_som', len(me.vertices), typ=np.int32)
    return dict(lt=lt, piece=piece, groupe=np.array(gr_de)[piece], mat=mat[pf], vi=vi, co=co, som=som, tan=tan, no=no.reshape(-1, 3),
                uv=lire_uv(me) if 'atlas' in me.uv_layers else None,
                col=ligne(me, 'col', len(me.vertices), 'color', 4) if 'col' in me.attributes and me.attributes['col'].domain == 'POINT' else None,
                aire=np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1))


def fondre(t, tri, tangentes=False):
    """Coins -> sommets uniques."""
    l = t['lt'][tri].ravel()
    k = [t['vi'][l][:, None], np.round(t['no'][l] * 60).astype(np.int32)]
    if t['uv'] is not None:
        k.append(np.round(t['uv'][l] * 8192).astype(np.int32))
    if tangentes:
        k.append(np.round(t['tan'][l] * 12).astype(np.int32))
    _, pr, inv = np.unique(np.concatenate(k, 1), axis=0, return_index=True, return_inverse=True)
    l = l[pr]
    v = t['vi'][l]
    return dict(idx=inv.reshape(-1, 3), co=t['co'][v], no=t['no'][l], uv=None if t['uv'] is None else t['uv'][l] * (1, -1) + (0, 1), v=t['som'][v], piece=np.repeat(t['piece'][tri], 3)[pr], tan=t['tan'][l] if tangentes else None,
                col=None if t['col'] is None else t['col'][v])


def formes(X, ref, vu, R, maxi=14):
    """Décompose un mouvement de sommets en quelques formes clés. X : images x sommets x 3."""
    D = (X - X[ref]).reshape(len(X), -1)
    U, s, V = np.linalg.svd(D[vu], full_matrices=False)
    for k in range(1, min(maxi, len(s)) + 1):
        if np.abs(U[:, :k] * s[:k] @ V[:k] - D[vu]).max() < .004 * R:
            break
    W = np.zeros((len(X), k))
    W[vu] = U[:, :k] * s[:k]
    m = np.maximum(np.abs(W).max(0), 1e-9)
    return (V[:k] * m[:, None]).reshape(k, -1, 3), W / m


def budget(L, cible, R):
    """Rogne d'abord ce qui est dense pour sa taille : (pièce, triangles permis)."""
    tri = np.array([p.tri for p in L], float)
    if tri.sum() <= cible:
        return []
    tordu = np.array([1 + min(3, sum(f.area for f in p.me.polygons) / max(np.ptp(lire_co(p.me), 0).max(), 1e-6) ** 2) for p in L])   # replié sur lui-même : il en faut plus
    dens = tri / np.maximum([p.taille / R for p in L], .02) ** 1.2 / tordu
    bas, hau = 1., dens.max()
    permis = lambda m: np.minimum(tri, np.maximum(tri * m / dens, 60))
    for _ in range(50):
        m = (bas * hau) ** .5
        bas, hau = (bas, m) if permis(m).sum() > cible else (m, hau)
    return [(p, int(c)) for p, c in zip(L, permis(bas)) if c < .97 * p.tri]


def exporter(ident, e, px=1024, cible=45000, sortie=None, travail=None):
    t0 = time.time()
    racine, maj, aller, temps, lo, hi, cad = construire(ident, e)
    centre, R = (lo + hi) / 2, max(hi - lo) / 2 * 1.15
    pose = e.get('pose', 0.)
    print(ident, flush=True)
    classes = {}
    L, poils, ip = relever(racine, maj, aller, temps, pose, cible, R, classes)
    lampes = [o for o in racine.children_recursive if o.type == 'LIGHT' and not o.hide_render]
    plumes = [p for p in L if p.plume]
    L = [p for p in L if not p.plume]
    mous = [p for p in L if p.X is not None]
    sq = None
    if plumes or sum(len(p.me.vertices) for p in mous) > 5000:      # un corps : squelette ; un ruban : formes clés
        sq = dict(P=mous, plumes=plumes)
        for p in mous:
            p.os = True
            p.ref = ip
            p.W = np.einsum('tij,tvj->tvi', p.M[:, :3, :3], p.X).astype(F) + p.M[:, None, :3, 3].astype(F)
            p.me.vertices.foreach_set('co', p.X[ip].ravel())
    if plumes:
        sq['image'], sq['cartes'] = O.cartes(plumes, travail or sortie, px, en_emission)
        for p, (V, _, _) in zip(plumes, sq['cartes']):
            p.W = np.einsum('tij,vj->tvi', p.M[:, :3, :3], V).astype(F) + p.M[:, None, :3, 3].astype(F)
    if poils:
        hote = max(mous, key=lambda p: p.taille)
        dg = bpy.context.evaluated_depsgraph_get()
        sq['poil'] = (hote, O.pelage(poils[0], dg, hote.W[ip]))
    gr = grouper(L, R)
    if sq:
        XW = np.concatenate([p.W for p in mous + plumes], 1)
        sq['R'], sq['T'], sq['j'], sq['w'], err = O.ossature(XW, ip, min(48, 6 + XW.shape[1] // 300))
        sq['deb'] = np.cumsum([0] + [p.W.shape[1] for p in mous + plumes])
        print('   squelette :', len(sq['R']), 'os,', XW.shape[1], 'sommets, écart médian', round(float(np.median(err)) * 1000, 2), 'mm, 99 % sous', round(float(np.percentile(err, 99)) * 1000, 1), 'mm', flush=True)
        gr.append(dict(rel=np.tile(np.eye(4), (len(temps), 1, 1)), vu=np.ones(len(temps), bool), ref=ip, P=mous, mou=False, fixe=False, sq=True))
    gde = {id(p): i for i, g in enumerate(gr) for p in g['P']}
    # une pièce à deux matières (cœur et halo) est coupée en deux
    op, tr = [], []
    for p in L:
        cl = [classes[m.name][0] == 'opaque' if m else True for m in p.me.materials] or [True]
        if all(cl):
            op.append(p)
        elif not any(cl):
            tr.append(p)
        else:
            import bmesh
            for lot, veut in ((op, True), (tr, False)):
                q = Piece()
                q.__dict__.update(p.__dict__)
                q.me = p.me.copy()
                bm = bmesh.new()
                bm.from_mesh(q.me)
                bmesh.ops.delete(bm, geom=[f for f in bm.faces if cl[f.material_index] != veut], context='FACES')
                bm.to_mesh(q.me)
                bm.free()
                gde[id(q)] = gde[id(p)]
                gr[gde[id(p)]]['P'].append(q)
                lot.append(q)
    for o in bpy.context.scene.objects:
        o.hide_render = True
    for lot in (op, tr):
        k = 0
        for i, p in enumerate(lot):
            p.debut, k = k, k + len(p.me.vertices)
            preparer(p, i, p.debut)
            if p.haut and lot is op:
                q = Piece()
                q.__dict__.update(p.__dict__)
                q.me = p.haut
                preparer(q, i)
                p.haut = bpy.data.objects.new('haut', q.me)
                bpy.context.scene.collection.objects.link(p.haut)
                p.haut.hide_render = True
    for m in {m for p in op + tr for m in p.me.materials if m}:
        detacher(m)

    B = G.Glb()
    pied = B.noeud(name='objet', translation=[0, float(-lo.z), 0])
    noeuds, piv, canaux = [], [], []
    boucle = e.get('boucle', 'boucle')
    for i, g in enumerate(gr):
        if g['mou']:                            # le mouvement est tout entier dans les sommets
            g['rel'] = np.tile(np.eye(4), (len(temps), 1, 1))
        if g['vu'].all() and np.abs(g['rel'] - np.eye(4)).max() < 1e-4:
            noeuds.append(B.noeud(pied, name='g%d' % i))
            piv.append(np.zeros(3))
            continue
        c, T, Q, E = mouvement(g, R)
        if boucle == 'boucle':
            T, Q, E = [np.concatenate([a, a[:1]]) for a in (T, Q, E)]
        r = g['ref']
        noeuds.append(B.noeud(pied, name='g%d' % i, translation=T[r].tolist(), rotation=Q[r].tolist(), scale=E[r].tolist()))
        piv.append(c)
        canaux += [(noeuds[-1], nom, v) for nom, v in (('translation', T), ('rotation', Q), ('scale', E)) if np.abs(v - v[0]).max() > 1e-5]
    prims, info, poids = {}, dict(id=ident, triangles=0), {}

    def ranger(o, lot, mat_de, opaque):
        t = tableaux(o, [gde[id(p)] for p in lot])
        cle = np.array([mat_de(m.name if m else '') for m in o.data.materials] or [mat_de('')])
        for g in range(len(gr)):
            for c in sorted(set(cle)):
                tri = np.nonzero((t['groupe'] == g) & (cle[t['mat']] == c) & (t['aire'] > 1e-14))[0]
                if not len(tri):
                    continue
                f = fondre(t, tri, opaque and bool(gr[g].get('sq')) and 'relief' in tex)
                cib = None
                if gr[g]['mou']:
                    p = gr[g]['P'][0]
                    X = np.einsum('tij,tvj->tvi', p.M[:, :3, :3], p.X) + p.M[:, None, :3, 3]
                    if len(gr[g]['P']) == 1:
                        C, gr[g]['W'] = formes(X, p.ref, gr[g]['vu'], R)
                        # les normales suivent aussi : au mieux, avec les mêmes poids
                        tr_, nv = np.array([t['vi'][q] for q in t['lt'][t['groupe'] == g]]), np.zeros_like(X)
                        tr_ = t['som'][tr_] - p.debut
                        fn = np.cross(X[:, tr_[:, 1]] - X[:, tr_[:, 0]], X[:, tr_[:, 2]] - X[:, tr_[:, 0]])
                        for a in range(3):
                            np.add.at(nv, (slice(None), tr_[:, a]), fn)
                        nv /= np.maximum(np.linalg.norm(nv, axis=2, keepdims=True), 1e-12)
                        vu = gr[g]['vu']
                        Cn = np.linalg.lstsq(gr[g]['W'][vu], (nv - nv[p.ref])[vu].reshape(vu.sum(), -1), rcond=1e-3)[0].reshape(C.shape)
                        k = f['v'] - p.debut
                        cib = [(G.repere(x[k]), G.repere(y[k])) for x, y in zip(C, Cn)]
                ex = {} if opaque or f['col'] is None else dict(COLOR_0=f['col'].astype('f4'))
                if f['tan'] is not None:
                    ex['TANGENT'] = np.concatenate([G.repere(f['tan'][:, :3]), f['tan'][:, 3:]], 1).astype('f4')
                if gr[g].get('sq'):
                    k = np.array([sq['deb'][mous.index(p)] - p.debut if p in mous else 0 for p in lot])[f['piece']] + f['v']
                    ex.update(JOINTS_0=sq['j'][k], WEIGHTS_0=sq['w'][k])
                    if poils and opaque:
                        pelage(f, k, int(c))
                prims.setdefault(g, []).append(B.primitive(int(c), G.repere(f['co'] - piv[g]), G.repere(f['no']), f['idx'], f['uv'], ex, cib))
                info['triangles'] += len(tri)

    def pelage(f, k, mat):
        """La peau sous le poil, en double : `vt-matieres.js` en fait des couches."""
        hote, (S_, D, C) = sq['poil']
        d0 = sq['deb'][mous.index(hote)]
        i = k - d0
        bon = (i >= 0) & (i < len(D))
        dens = np.where(bon, D[np.clip(i, 0, len(D) - 1)], 0)
        t = f['idx'][(dens[f['idx']] > .04).any(1) & bon[f['idx']].all(1)]
        if not len(t):
            return
        u, t = np.unique(t, return_inverse=True)
        t = t.reshape(-1, 3)
        i = i[u]
        m = faites.get('poil')
        if m is None:
            m = faites['poil'] = B.matiere(name='poil', pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex['couleur']), metallicFactor=0, roughnessFactor=.5), occlusionTexture=dict(index=tex['matiere']), alphaMode='BLEND', extras={})
        long_ = float(np.linalg.norm(S_, axis=1).max())
        B.j['materials'][m]['extras'] = dict(long=round(long_, 5), pas=round(.0017 * atlas_ech(f, hote), 7))
        ex = dict(JOINTS_0=sq['j'][k[u]], WEIGHTS_0=sq['w'][k[u]], COLOR_0=np.concatenate([C[i], dens[u][:, None]], 1).astype('f4'), _PEIGNE=(G.repere(S_[i]) / long_).astype('f4'))
        prims.setdefault(len(gr) - 1, []).append(B.primitive(m, G.repere(f['co'][u]), G.repere(f['no'][u]), t, f['uv'][u], ex))
        info['triangles'] += len(t)

    def atlas_ech(f, hote):
        """Points d'atlas (0 à 1) par mètre de peau."""
        a, b = f['co'][f['idx']], f['uv'][f['idx']]
        A = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1)
        x, y = b[:, 1] - b[:, 0], b[:, 2] - b[:, 0]
        U = np.abs(x[:, 0] * y[:, 1] - x[:, 1] * y[:, 0])
        return float(np.sqrt(np.median(U[A > 0] / A[A > 0])))

    def garder(k, a):
        if travail:
            G.en_image(np.repeat(a, 3, -1) if a.shape[-1] == 1 else a).save(os.path.join(travail, f'{ident}-{k}.png'))

    faites, tex = {}, {}
    if op:
        o = reunir(op, 'opaque')
        deplier(o, op, R, px)
        jeu = None
        if plumes:
            V, F_, U_, k = [], [], [], 0
            for p, (_, uv, f) in zip(plumes, sq['cartes']):
                V.append(p.W[ip])
                U_.append(uv)
                F_ += [tuple(a + k for a in x) for x in f]
                k += len(uv)
            me = bpy.data.meshes.new('cartes')
            me.from_pydata(np.concatenate(V).tolist(), [], F_)
            me.shade_smooth()
            me.materials.append(bpy.data.materials.new('carte'))
            me.color_attributes.active_color = me.color_attributes.new('vt_ao', 'FLOAT_COLOR', 'POINT')
            me.update()
            jeu = bpy.data.objects.new('cartes', me)
            bpy.context.scene.collection.objects.link(jeu)
        im = cuisson(o, gr, op, R, px, lampes, jeu)
        lum = im['lueur']
        vif = lum.max(-1)
        fort = float(np.percentile(vif[vif > .004], 99.7)) if (vif > .004).any() else 0
        a = G.vers_srgb(im['couleur'])
        garder('couleur', a)
        tex['couleur'], poids['couleur'] = B.image(G.en_image(a), 90)
        a = np.concatenate([im['ombre'], im['matiere'][..., 1:]], -1)
        garder('matiere', a)
        tex['matiere'], poids['matiere'] = B.image(G.en_image(a), 84)
        if (np.abs(im['relief'] - (.5, .5, 1)).max(-1) > .02).mean() > .004:
            garder('relief', im['relief'])
            tex['relief'], poids['relief'] = B.image(G.en_image(im['relief']), 88)
        if fort > .012:
            a = G.vers_srgb(lum / fort)
            garder('lueur', a)
            tex['lueur'], poids['lueur'] = B.image(G.en_image(a), 86)

        def mat_op(nom):
            d = classes[nom][1] if nom else {}
            c = json.dumps(d, sort_keys=True)
            if c not in faites:
                k = dict(name='opaque', pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex['couleur']), metallicRoughnessTexture=dict(index=tex['matiere'])),
                         occlusionTexture=dict(index=tex['matiere']), extras=d)
                if 'relief' in tex:
                    k['normalTexture'] = dict(index=tex['relief'])
                if 'lueur' in tex:
                    k.update(emissiveTexture=dict(index=tex['lueur']), emissiveFactor=[1, 1, 1], extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=fort)))
                    B.ext.add('KHR_materials_emissive_strength')
                faites[c] = B.matiere(**k)
            return faites[c]
        ranger(o, op, mat_op, True)
        if jeu:
            a = sq['image']
            b = np.concatenate([G.vers_srgb(remplir(a[..., :3], a[..., 3] > .3)), a[..., 3:]], -1)
            garder('plumes', b)
            k, poids['plumes'] = B.image(G.en_image(b), 80)
            m = B.matiere(name='plume', doubleSided=True, alphaMode='MASK', alphaCutoff=.4, pbrMetallicRoughness=dict(baseColorTexture=dict(index=k), metallicFactor=0, roughnessFactor=.5), extras={})
            no = np.empty(len(me.vertices) * 3, F)
            me.vertex_normals.foreach_get('vector', no)
            ao = ligne(me, 'vt_ao', len(me.vertices), 'color', 4)[:, 0]
            te = np.concatenate([np.tile((p.couleur[0], p.couleur[1]), (len(uv), 1)) for p, (_, uv, _) in zip(plumes, sq['cartes'])])
            me_ = np.concatenate([np.full(len(uv), .05 if 'remige' in p.o.data.name else .1 if 'rectrice' in p.o.data.name or 'suscaudale' in p.o.data.name else .5 * p.couleur[0]) for p, (_, uv, _) in zip(plumes, sq['cartes'])])
            d = sq['deb'][len(mous)]
            t = np.array([x for q in F_ for x in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))])
            ex = dict(JOINTS_0=sq['j'][d:], WEIGHTS_0=sq['w'][d:], COLOR_0=np.stack([ao, te[:, 0], te[:, 1], me_], 1).astype('f4'))
            prims.setdefault(len(gr) - 1, []).append(B.primitive(m, G.repere(np.concatenate(V)), G.repere(no.reshape(-1, 3)), t, np.concatenate(U_), ex))
            info['triangles'] += len(t)
    if tr:
        o = reunir(tr, 'clair')

        def mat_tr(nom):
            cl, d = classes.get(nom, ('opaque', {}))
            if cl == 'opaque':
                cl, d = 'voile', dict(teinte=[.5, .5, .5], alpha=.5)
            c = cl + json.dumps(d, sort_keys=True)
            if c not in faites:
                faites[c] = B.matiere(name=cl, alphaMode='BLEND', doubleSided=True, extras=d,
                                      pbrMetallicRoughness=dict(baseColorFactor=[*[min(1, max(0, x)) for x in d.get('teinte', [1, 1, 1])], .3], metallicFactor=0, roughnessFactor=min(1, d.get('rugosite', .5))))
            return faites[c]
        ranger(o, tr, mat_tr, False)
    for g, P in prims.items():
        W = gr[g].get('W')
        if gr[g].get('sq'):
            n, os_, inv = B.j['nodes'][noeuds[g]], [], []
            for b in range(len(sq['R'])):
                p = np.concatenate([q.W[ip] for q in mous + plumes])
                w = (sq['j'] == b) * sq['w']
                c = (w.sum(1)[:, None] * p).sum(0) / max(w.sum(), 1e-6)
                T = G.repere(np.einsum('tij,j->ti', sq['R'][b], c) + sq['T'][b])
                Q = []
                for M in sq['R'][b]:
                    q = Matrix(M.tolist()).to_quaternion()
                    q = np.array([q.x, q.z, -q.y, q.w])
                    Q.append(-q if Q and q @ Q[-1] < 0 else q)
                Q = np.array(Q)
                if boucle == 'boucle':
                    T, Q = np.concatenate([T, T[:1]]), np.concatenate([Q, Q[:1]])
                os_.append(B.noeud(pied, name='os%d' % b, translation=T[ip].tolist(), rotation=Q[ip].tolist()))
                I = np.eye(4)
                I[3, :3] = -G.repere(c)
                inv.append(I)
                canaux += [(os_[-1], nom, v) for nom, v in (('translation', T), ('rotation', Q)) if np.abs(v - v[0]).max() > 1e-5]
            n['skin'] = B.peau(os_, inv)
        B.j['nodes'][noeuds[g]]['mesh'] = B.maillage(P, **({} if W is None else dict(weights=W[gr[g]['ref']].tolist())))
        if W is not None:
            canaux.append((noeuds[g], 'weights', np.concatenate([W, W[:1]]) if boucle == 'boucle' else W))
    ferme = boucle == 'boucle'
    duree = (len(temps) - 1 + ferme) / cad
    B.anime(canaux, [i / cad for i in range(len(temps) + ferme)])
    info.update(centre=[round(centre.x, 4), round(centre.z - lo.z, 4), round(-centre.y, 4)], rayon=round(R, 4), az=e.get('az', 0), el=e.get('el', 12), marge=e.get('marge', 1.1),
                lentille=e.get('lentille', 85), pose=round(pose * duree, 3), duree=round(duree, 3), boucle=boucle, cadence=cad, lumiere=[e.get('cle', 1), e.get('contre', 1), e.get('env', 1)])
    B.j['scenes'][0]['extras'] = info
    brut, fin = os.path.join(travail or sortie, ident + '.brut.glb'), os.path.join(sortie, ident + '.glb')
    B.ecrire(brut)
    if os.environ.get('VITRINE_PAQUETS'):
        subprocess.run(['node', os.path.join(ICI, 'serrer.mjs'), brut, fin], check=True)
        if not travail:
            os.remove(brut)
    else:
        os.replace(brut, fin)
    print(ident, 'fait en', round(time.time() - t0, 1), 's ;', info['triangles'], 'triangles ;', len(gr), 'groupes ;', sum(len(p) for p in prims.values()), 'tracés ; textures', poids, ';', os.path.getsize(fin) // 1024, 'Ko', flush=True)


def main(argv):
    ids = [a for a in argv if not a.startswith('--')]
    opt = dict((a[2:].split('=', 1) + [''])[:2] for a in argv if a.startswith('--'))
    sortie = os.path.abspath(opt.get('sortie') or os.path.join(ICI, '..', 'objets'))
    os.makedirs(sortie, exist_ok=True)
    if opt.get('travail'):
        os.makedirs(opt['travail'], exist_ok=True)
    for ident, e in S.trouver(ids).items():
        try:
            exporter(ident, e, int(opt.get('px') or 1024), int(opt.get('triangles') or 45000), sortie, opt.get('travail'))
        except Exception:
            import traceback
            traceback.print_exc()
            print('ÉCHEC', ident, flush=True)


if __name__ == '__main__':
    main(sys.argv[1:])
