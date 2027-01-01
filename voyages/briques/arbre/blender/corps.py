"""Arbre-Monde, outils des marionnettes : sculpture (numpy seul), squelette, poids, et le fichier compact lu par l'appareil.

Une marionnette = des PEAUX (maillages avec couleur, poil, poids) + un SQUELETTE au repos (face vers -Y, mètres, x à droite
de l'image, z haut). Suffixes : `p` = côté +x, `m` = côté -x. Aucun rendu ici ; l'appareil anime tout (../am-os.js).

Fichier : en-tête JSON (longueur sur 4 octets, puis texte), puis les blocs d'attributs de chaque peau, dans l'ordre de `ATTRIBUTS`.
"""
import json
import math
import os
import struct
import sys

import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'manoir', 'blender')]
import cochon_dinde_forme as C                                             # noqa: E402
from cochon_dinde_forme import A, F, cone, ell, lis, ote, rotx, roty, rotz, uni, unit   # noqa: E402,F401

TAU = math.tau


def sculpter(f, lo, hi, pas, recolle=4):
    """Comme trophees.sculpter, mais juste à tout pas (le mailleur est réglé pour des pas de 5 mm au plus)."""
    k = min(1., .0048 / pas)
    X, Y, Z = [C.axe((a * k, b * k, pas * k)) for a, b in zip(lo, hi)]
    P, Q = C.mailler(lambda P: f(P / F(k)) * F(k), X, Y, Z, recolle)
    return P / F(k), Q


def miroir(f):
    def g(P):
        Q = P.copy()
        Q[:, 0] = np.abs(Q[:, 0])
        return f(Q)
    return g


def garder(P, Q, m):
    """Ne garde que les faces dont un sommet au moins vérifie `m`."""
    q = Q[m[Q].any(1)]
    u, inv = np.unique(q, return_inverse=True)
    return P[u], inv.reshape(-1, 4), u


def occlusion(f, P, N, portees=(.012, .03, .07, .14)):
    """Ombre des creux, d'après le champ : 1 dégagé, 0 enfoui."""
    o = np.zeros(len(P), F)
    t = 0
    for i, h in enumerate(portees):
        w = .5 ** i
        o += w * np.clip(f(P + N * F(h)) / h, 0, 1)
        t += w
    return o / t


def bruit(P, ech, graine=0):
    g = np.random.default_rng(graine)
    s = np.zeros(len(P), F)
    for i in range(7):
        d = unit(g.normal(0, 1, 3).astype(F))
        s += np.sin((P @ d) * ech * g.uniform(.7, 1.5) * TAU + g.uniform(0, TAU))
    return np.clip(.5 + s / 7, 0, 1)


class Squelette:
    def __init__(self):
        self.noms, self.parents, self.tetes = [], [], []

    def os(self, nom, parent, p):
        self.noms.append(nom)
        self.parents.append(self.noms.index(parent) if parent else -1)
        self.tetes.append([round(float(x), 5) for x in p])
        return len(self.noms) - 1

    def i(self, nom):
        return self.noms.index(nom)


def poids(n, sq, **k):
    """{os: tableau} -> matrice normalisée (n, nb os)."""
    W = np.zeros((n, len(sq.noms)), F)
    for nom, w in k.items():
        W[:, sq.i(nom)] = w
    return W / np.maximum(W.sum(1, keepdims=True), 1e-6)


def grille_quads(nv, nu, boucle=False):
    i, j = np.meshgrid(np.arange(nv - 1), np.arange(nu if boucle else nu - 1), indexing='ij')
    i, j = i.ravel(), j.ravel()
    k = (j + 1) % nu
    return np.stack([i * nu + j, i * nu + k, (i + 1) * nu + k, (i + 1) * nu + j], -1).astype(np.int32)


def spline(pts, n):
    p = np.asarray(pts, float)
    p = np.concatenate([2 * p[:1] - p[1:2], p, 2 * p[-1:] - p[-2:-1]])
    m = len(p) - 3
    t = np.linspace(0, m - 1e-9, n)
    i = t.astype(int)
    u = (t - i)[:, None]
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return (.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)).astype(F)


def tube(ctrl, rayon, n=24, cotes=8, aplati=1.):
    p = spline(ctrl, n)
    r = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(np.atleast_1d(rayon))), np.atleast_1d(rayon))
    t = unit(np.gradient(p, axis=0))
    u = unit(np.cross(t[0], A(.3, .9, .2)))
    P = []
    a = np.linspace(0, TAU, cotes, endpoint=False)
    for k in range(n):
        u = unit(u - t[k] * (u @ t[k]))
        w = np.cross(t[k], u)
        P.append(p[k] + r[k] * (np.cos(a)[:, None] * u + aplati * np.sin(a)[:, None] * w))
    P = np.concatenate([np.array(P).reshape(-1, 3), p[:1], p[-1:]])
    Q = [grille_quads(n, cotes, True)]
    N0 = n * cotes
    Q.append(np.array([(N0, (j + 1) % cotes, j, N0) for j in range(cotes)], np.int32))
    Q.append(np.array([(N0 + 1, N0 - cotes + j, N0 - cotes + (j + 1) % cotes, N0 + 1) for j in range(cotes)], np.int32))
    return P.astype(F), np.concatenate(Q)[:, ::-1]


def boule(c, r, nu=20, nv=14, M=None):
    a = np.linspace(0, TAU, nu, endpoint=False)
    b = np.linspace(-math.pi / 2, math.pi / 2, nv)
    B, Aa = np.meshgrid(b, a, indexing='ij')
    q = np.stack([np.cos(B) * np.cos(Aa), np.cos(B) * np.sin(Aa), np.sin(B)], -1).reshape(-1, 3) * np.broadcast_to(np.asarray(r, float), 3)
    if M is not None:
        q = q @ np.asarray(M).T
    return (q + np.asarray(c, float)).astype(F), grille_quads(nv, nu, True)


def joindre(L):
    d, P, Q = 0, [], []
    for p, q in L:
        P.append(p)
        Q.append(q + d)
        d += len(p)
    return np.concatenate(P).astype(F), np.concatenate(Q)


# ---------------------------------------------------------------- le fichier

ATTRIBUTS = (('pos', 'u2', 4), ('nor', 'i1', 4), ('peigne', 'i1', 4), ('col', 'u1', 4), ('div', 'i2', 4), ('os', 'u1', 4), ('pds', 'u1', 4))


class Marionnette:
    def __init__(self, nom, sq):
        self.nom, self.sq, self.peaux, self.info = nom, sq, [], {}

    def peau(self, nom, P, Q, col, W, sorte='poil', lon=0., peigne=None, uv=None, ao=1., N=None, **k):
        """sorte : poil | laine | tissu | laiton | luisant | oeil. `lon` en mètres ; `col` en linéaire."""
        n = len(P)
        N = C.normales(P, Q) if N is None else N
        self.peaux.append(dict(nom=nom, P=P, Q=Q, N=N, col=np.broadcast_to(np.asarray(col, F), (n, 3)), W=W, sorte=sorte,
                               lon=np.broadcast_to(np.asarray(lon, F), n), peigne=np.zeros((n, 3), F) if peigne is None else peigne,
                               uv=np.zeros((n, 2), F) if uv is None else uv, ao=np.broadcast_to(np.asarray(ao, F), n), k=k))

    def ecrire(self, f):
        tete = dict(nom=self.nom, os=self.sq.noms, parents=self.sq.parents, tetes=self.sq.tetes, peaux=[], **self.info)
        blocs, d = [], 0
        for p in self.peaux:
            lo, hi = p['P'].min(0), p['P'].max(0)
            n = len(p['P'])
            lmax = max(float(p['lon'].max()), 1e-4)
            q = np.zeros((n, 4), F)
            q[:, :3] = (p['P'] - lo) / np.maximum(hi - lo, 1e-6) * 65535
            q[:, 3] = p['lon'] / lmax * 65535
            o = np.argsort(-p['W'], 1)[:, :4]
            w = np.take_along_axis(p['W'], o, 1)
            w = w / w.sum(1, keepdims=True)
            wi = np.round(w * 255).astype(int)
            wi[:, 0] += 255 - wi.sum(1)
            umax = max(float(np.abs(p['uv']).max()), 1e-4)
            b = dict(pos=np.round(q).astype('<u2'),
                     nor=np.round(np.concatenate([unit(p['N']) * 127, (p['ao'] * 127)[:, None]], 1)).astype('i1'),
                     peigne=np.round(np.concatenate([p['peigne'] * 127, 0 * p['ao'][:, None]], 1)).clip(-127, 127).astype('i1'),
                     col=np.round(np.concatenate([np.sqrt(np.clip(p['col'], 0, 1)) * 255, 0 * p['ao'][:, None] + 255], 1)).astype('u1'),
                     div=np.round(np.concatenate([p['uv'] / umax * 32767, np.zeros((n, 2))], 1)).astype('<i2'),
                     os=o.astype('u1'), pds=wi.clip(0, 255).astype('u1'))
            Q = p['Q']
            t = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
            t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
            t = t[np.argsort(t.min(1), kind='stable')]
            e = dict(nom=p['nom'], sorte=p['sorte'], n=n, t=len(t) * 3, lo=[float(x) for x in lo], hi=[float(x) for x in hi], lon=lmax, uv=umax, d={}, **p['k'])
            for k, ty, m in ATTRIBUTS:
                a = b[k].tobytes()
                e['d'][k] = d
                blocs.append(a)
                d += len(a)
            a = t.astype('<u2' if n < 65536 else '<u4').tobytes()
            a += b'\0' * (-len(a) % 4)
            e['d']['tri'] = d
            blocs.append(a)
            d += len(a)
            tete['peaux'].append(e)
        j = json.dumps(tete).encode()
        j += b' ' * (-len(j) % 4)
        os.makedirs(os.path.dirname(f), exist_ok=True)
        open(f, 'wb').write(struct.pack('<I', len(j)) + j + b''.join(blocs))
        print(f, os.path.getsize(f) // 1024, 'Ko', {p['nom']: len(p['P']) for p in self.peaux}, 'sommets', sum(len(p['P']) for p in self.peaux))
