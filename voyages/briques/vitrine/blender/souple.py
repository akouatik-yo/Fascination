"""Ce qui est vivant : un squelette retrouvé à partir du mouvement, des plumes en cartes, un pelage en couches."""
import math
import os

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc
from mathutils.kdtree import KDTree

F = np.float32


# ================================================================ suivre un maillage dense avec peu de sommets

def lier(haut, P):
    """Chaque sommet de P suit la face la plus proche du maillage dense : (sommets, poids, écart)."""
    co = np.empty(len(haut.vertices) * 3, F)
    haut.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    faces = [tuple(p.vertices) for p in haut.polygons]
    b = BVHTree.FromPolygons(co.tolist(), faces)
    I, W = np.zeros((len(P), 4), np.int32), np.zeros((len(P), 4), F)
    for i, p in enumerate(P.tolist()):
        q, _, f, _ = b.find_nearest(Vector(p))
        v = faces[f][:4]
        I[i, :len(v)] = v
        W[i, :len(v)] = poly_3d_calc([Vector(co[k]) for k in v], q)
    return I, W, P - np.einsum('vk,vkj->vj', W, co[I])


# ================================================================ le squelette (peau linéaire, os rigides)

def _rigide(p, q, w2, wq):
    """Meilleure rotation et translation : somme de (w (R p + T) - q)². q : t x v x 3."""
    s = w2.sum() + 1e-9
    pm = (w2[:, None] * p).sum(0) / s
    qm = np.einsum('v,tvj->tj', wq, q) / s
    H = np.einsum('vi,tvj->tij', wq[:, None] * (p - pm), q) - np.einsum('vi,tj->tij', w2[:, None] * (p - pm), qm)
    U, _, Vt = np.linalg.svd(H.astype(np.float64))
    d = np.linalg.det(np.einsum('tji,tkj->tik', Vt, U))
    D = np.tile(np.eye(3), (len(q), 1, 1))
    D[:, 2, 2] = np.sign(d)
    R = np.einsum('tji,tjk,tlk->til', Vt, D, U)
    return R.astype(F), (qm - np.einsum('tij,j->ti', R, pm)).astype(F)


def ossature(X, ref, nb=36, tours=10, graine=2):
    """X : images x sommets x 3. -> os R (b,t,3,3), T (b,t,3) ; joints (v,4) ; poids (v,4) ; erreurs."""
    nt, n = X.shape[:2]
    p = X[ref].astype(F)
    g = np.random.default_rng(graine)
    D = (X - p).transpose(1, 0, 2).reshape(n, -1)
    ech = g.choice(n, min(n, 4000), replace=False)
    _, _, V = np.linalg.svd(D[ech], full_matrices=False)
    f = np.concatenate([D @ V[:16].T / math.sqrt(nt), .12 * p], 1)
    C = [f[g.integers(n)]]                                    # graines éloignées les unes des autres
    d = ((f - C[0]) ** 2).sum(1)
    for _ in range(nb - 1):
        C.append(f[g.choice(n, p=d / d.sum())])
        d = np.minimum(d, ((f - C[-1]) ** 2).sum(1))
    C = np.array(C)
    for _ in range(12):
        a = ((f ** 2).sum(1)[:, None] + (C ** 2).sum(1) - 2 * f @ C.T).argmin(1)
        for k in range(nb):
            if (a == k).any():
                C[k] = f[a == k].mean(0)
    w = np.zeros((n, nb), F)
    w[np.arange(n), a] = 1
    R = np.zeros((nb, nt, 3, 3), F)
    T = np.zeros((nb, nt, 3), F)
    for tour in range(tours):
        dur = tour < 3
        somme = None if dur else np.einsum('vb,btvj->tvj', w, np.einsum('btij,vj->btvi', R, p) + T[:, :, None], optimize=True)
        for b in range(nb):
            i = np.nonzero(w[:, b] > 1e-3)[0]
            if len(i) < 4:
                i = g.choice(n, 30)
                w[i, b] += 1e-3
            wi = w[i, b]
            if dur:
                R[b], T[b] = _rigide(p[i], X[:, i], wi * wi, wi)
            else:
                av = np.einsum('tij,vj->tvi', R[b], p[i]) + T[b][:, None]
                q = X[:, i] - (somme[:, i] - wi[:, None] * av)
                r, t = _rigide(p[i], q, wi * wi, wi)
                ap = np.einsum('tij,vj->tvi', r, p[i]) + t[:, None]
                somme[:, i] += wi[:, None] * (ap - av)
                R[b], T[b] = r, t
        w[:] = 0
        for k in range(0, n, 1500):
            s = slice(k, min(n, k + 1500))
            Y = np.einsum('btij,vj->bvti', R, p[s]) + T[:, None]                # os x sommets x images x 3
            cible = X[:, s].transpose(1, 0, 2)
            e = ((Y - cible) ** 2).sum((2, 3))
            m = np.arange(e.shape[1])
            if dur:
                w[k + m, e.argmin(0)] = 1
                continue
            j = np.argpartition(e, 4, 0)[:4].T                                  # les quatre os les plus proches
            A = Y[j, m[:, None]].reshape(len(m), 4, -1)
            G = np.einsum('vai,vbi->vab', A, A) + np.eye(4) * 1e-5 * nt
            h = np.einsum('vai,vi->va', A, cible.reshape(len(m), -1)) + 1e-5 * nt * np.eye(4)[e[j, m[:, None]].argmin(1)]
            libre = np.ones((len(m), 4), bool)
            for _ in range(4):
                M = np.zeros((len(m), 5, 5))
                M[:, :4, :4] = G * libre[:, :, None] * libre[:, None]
                M[:, range(4), range(4)] += ~libre
                M[:, :4, 4] = M[:, 4, :4] = libre
                x = np.linalg.solve(M, np.concatenate([h * libre, np.ones((len(m), 1))], 1)[..., None])[:, :4, 0]
                neg = x < -1e-6
                if not neg.any():
                    break
                libre &= ~neg
            x = np.maximum(x * libre, 0)
            w[(k + m)[:, None], j] = x / np.maximum(x.sum(1, keepdims=True), 1e-9)
    j = np.argsort(-w, 1)[:, :4]
    q = np.take_along_axis(w, j, 1)
    q /= q.sum(1, keepdims=True)
    err = np.empty(n)
    for k in range(0, n, 1500):
        s = slice(k, min(n, k + 1500))
        m = np.arange(s.stop - s.start)
        Y = (np.einsum('btij,vj->bvti', R, p[s]) + T[:, None])[j[s], m[:, None]]
        err[s] = np.sqrt(((np.einsum('va,vati->vti', q[s], Y) - X[:, s].transpose(1, 0, 2)) ** 2).sum(-1)).max(1)
    return R, T, j.astype(np.uint8), q.astype(F), err


# ================================================================ les plumes

def est_plume(o):
    return o.type == 'MESH' and '_plume_' in o.data.name and 'brin' in o.data.attributes


def _co(me):
    a = np.empty(len(me.vertices) * 3, F)
    me.vertices.foreach_get('co', a)
    return a.reshape(-1, 3)


def cartes(plumes, travail, px, en_emission):
    """Dessine chaque sorte de plume une fois, à plat, et donne à chaque plume une carte courbe de quelques faces.
    plumes : pièces (p.o). -> image RVBA (linéaire), et par pièce (sommets locaux, uv, faces)."""
    cle, cases = [], {}
    for p in plumes:
        te, zo = p.o.color[0], p.o.color[1]
        nom = p.o.data.name
        long_ = np.ptp(_co(p.o.data)[:, 1]) if nom not in cases else 0
        k = (nom, round(te * 3) / 3, round(zo * 3) / 3)
        cle.append(k)
        if k not in cases:
            cases[k] = p.o.data
        del long_
    formes = {}
    for me in {m for m in cases.values()}:
        P = _co(me)
        y0, y1 = P[:, 1].min(), P[:, 1].max()
        L = y1 - y0
        rangs = 7 if L > .2 else 5 if L > .07 else 4
        ys = y0 + L * np.linspace(0, 1, rangs) ** .9
        pas = L / (rangs - 1)
        demi = np.array([np.abs(P[np.abs(P[:, 1] - y) < pas * .75, 0]).max() for y in ys]) * 1.03
        c = np.linalg.lstsq(np.stack([P[:, 0] ** 2, P[:, 1] ** 2, np.ones(len(P))], 1), P[:, 2], rcond=None)[0]
        xy = np.array([(d * s, y) for y, d in zip(ys, demi) for s in (-1, 0, 1)], F)
        V = np.stack([xy[:, 0], xy[:, 1], c[0] * xy[:, 0] ** 2 + c[1] * xy[:, 1] ** 2 + c[2]], -1)
        f = [(a, a + 1, a + 4, a + 3) for r in range(rangs - 1) for a in (r * 3, r * 3 + 1)]
        formes[me.name] = (V, xy, f, demi.max(), y0, y1)
    # rangement en étagères
    ordre = sorted(cases, key=lambda k: -(formes[k[0]][5] - formes[k[0]][4]) * (.62 if 'rectrice' in k[0] else .8 if 'suscaudale' in k[0] else 1))
    lo, hi = 200., 9000.
    for _ in range(40):
        e = (lo + hi) / 2
        place, x, y, h = {}, 2, 2, 0
        for k in ordre:
            _, _, _, d, y0, y1 = formes[k[0]]
            s = e * (.62 if 'rectrice' in k[0] else .8 if 'suscaudale' in k[0] else 1)
            l, t = 2 * d * s + 5, (y1 - y0) * s + 5
            if x + l > px:
                x, y, h = 2, y + h, 0
            place[k] = (x + l / 2, y + 2, s)
            x, h = x + l, max(h, t)
        if y + h > px - 2:
            hi = e
        else:
            lo, bon = e, place
    print('  plumes :', len(plumes), 'en', len(cases), 'dessins,', int(lo), 'points par mètre', flush=True)
    s = bpy.context.scene
    avant = [o for o in s.objects if not o.hide_render]
    for o in avant:
        o.hide_render = True
    obs = []
    for k, (x, y, e) in bon.items():
        o = bpy.data.objects.new('dessin', cases[k])
        s.collection.objects.link(o)
        o.location, o.scale = (x, y - formes[k[0]][4] * e, 0), (e, e, e)
        o.color = (k[1], k[2], .5, 1)
        obs.append(o)
    mats = {m for me in cases.values() for m in me.materials}
    liens = []
    for m in mats:                                              # couleur irisée vue un peu de biais, comme sur un corps rond
        for n in m.node_tree.nodes:
            if n.type == 'MATH' and n.operation == 'ABSOLUTE' and n.inputs[0].is_linked and n.inputs[0].links[0].from_node.type == 'VECT_MATH':
                liens.append((m, n.inputs[0].links[0].from_socket, n.inputs[0]))
                m.node_tree.links.remove(n.inputs[0].links[0])
                n.inputs[0].default_value = .74
    remettre = en_emission(mats, 'couleur')
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    cam.data.type, cam.data.ortho_scale, cam.data.clip_end = 'ORTHO', px, 20000
    cam.location = (px / 2, px / 2, 5000)
    s.camera = cam
    s.render.engine = 'CYCLES'
    r = s.render
    r.resolution_x = r.resolution_y = px
    r.resolution_percentage = 100
    r.film_transparent = True
    s.cycles.samples, s.cycles.use_denoising, s.cycles.use_adaptive_sampling = 96, False, False
    s.view_settings.view_transform, s.view_settings.exposure = 'Raw', 0
    s.view_settings.look = 'None'
    r.image_settings.file_format, r.image_settings.color_depth, r.image_settings.color_mode = 'OPEN_EXR', '32', 'RGBA'
    f = os.path.join(travail, 'plumes.exr')
    r.filepath = f
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f)
    a = np.empty(px * px * 4, F)
    im.pixels.foreach_get(a)
    a = a.reshape(px, px, 4)[::-1].copy()
    os.remove(f)
    a[..., :3] /= np.maximum(a[..., 3:], 1e-3)
    remettre()
    for m, src, dst in liens:
        m.node_tree.links.new(src, dst)
    for o in obs + [cam]:
        bpy.data.objects.remove(o)
    for o in avant:
        o.hide_render = False
    res = []
    for k in cle:
        V, xy, f, d, y0, y1 = formes[k[0]]
        x, y, e = bon[k]
        uv = np.stack([(x + xy[:, 0] * e) / px, 1 - (y + (xy[:, 1] - y0) * e) / px], -1)
        res.append((V, uv, f))
    return a, res


# ================================================================ le pelage

def pelage(o, dg, P, couleurs=((.80, .53, .38), (.91, .74, .58), (.90, .42, .34))):
    """Poils (courbes) -> par sommet P du corps : sens et longueur moyens, densité, couleur."""
    h = o.evaluated_get(dg).data
    n = len(h.curves)
    m = len(h.points) // n
    a = np.empty(len(h.points) * 3, F)
    h.attributes['position'].data.foreach_get('vector', a)
    a = a.reshape(n, m, 3) @ np.array(o.matrix_world, F)[:3, :3].T + np.array(o.matrix_world, F)[:3, 3]
    ro = np.zeros(n, F)
    if 'rose' in h.attributes:
        h.attributes['rose'].data.foreach_get('value', ro)
    kd = KDTree(n)
    for i, p in enumerate(a[:, 0].tolist()):
        kd.insert(p, i)
    kd.balance()
    bout = a[:, -1] - a[:, 0]
    S, D, C = np.zeros_like(P), np.zeros(len(P), F), np.zeros((len(P), 3), F)
    c = np.array(couleurs, F)
    for i, p in enumerate(P.tolist()):
        v = kd.find_n(p, 14)
        j = [x[1] for x in v]
        r = max(v[-1][2], 1e-4)
        S[i] = bout[j].mean(0)
        D[i] = 14 / (math.pi * r * r)
        k = ro[j].mean() * .85
        C[i] = (c[0] + c[1]) / 2 * (1 - k) + c[2] * k
    return S, np.clip(D / np.percentile(D, 60), 0, 1), C
