"""Les nouks en pension.   <venv>/bin/python nouk.py DOSSIER   (corail.bin, turquoise.bin, miel.bin, gros.bin)
Une boule de poils sans yeux, sans bouche, sans membres : tout se dit par la forme. Trois os (bas, milieu, haut) que l'appareil
étire et penche ; `gros` est celui de la nuit, les trois couleurs mêlées en tourbillon."""
import sys

from corps import *                                                       # noqa: F401,F403

R = .150


def boule_cube(n):
    """Une sphère sans pôles : six carrés gonflés, les bords soudés."""
    t = np.tan(np.linspace(-1, 1, n) * math.pi / 4)
    P, Q, d = [], [], 0
    for a in range(3):
        for s in (-1, 1):
            U, V = np.meshgrid(t, t, indexing='ij')
            p = np.zeros((n, n, 3))
            p[..., a], p[..., (a + 1) % 3], p[..., (a + 2) % 3] = s, U, V
            q = grille_quads(n, n) + d
            P.append(p.reshape(-1, 3))
            Q.append(q if s < 0 else q[:, ::-1])
            d += n * n
    P, Q = unit(np.concatenate(P)), np.concatenate(Q)
    _, i, inv = np.unique(np.round(P * 1e5).astype(int), axis=0, return_index=True, return_inverse=True)
    Q = inv.reshape(-1)[Q]
    P = P[i].astype(F)
    c = P[Q]
    if ((np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]) * c.mean(1)).sum(1)).mean() < 0:
        Q = Q[:, ::-1]
    return P, Q


TEINTES = dict(corail=(A(.60, .085, .050), A(.90, .27, .16)), turquoise=(A(.010, .175, .165), A(.055, .47, .40)), miel=(A(.50, .215, .012), A(.88, .52, .060)))


def nouk(nom, f, n=40, r=R, lon=.050):
    P, Q = boule_cube(n)
    N = P.copy()
    if nom == 'gros':
        a = np.arctan2(P[:, 1], P[:, 0]) + 2.6 * P[:, 2] + 1.1 * (bruit(P, .9, 5) - .5)
        k = (a / TAU * 3) % 3.
        L = list(TEINTES.values())
        col = np.zeros((len(P), 3), F)
        for i, (s, c) in enumerate(L):
            e = np.abs((k - i + 1.5) % 3. - 1.5)
            w = lis(.62, .38, e)[:, None]
            col += w * (s + (c - s) * lis(-.9, .9, P[:, 2])[:, None])
    else:
        s, c = TEINTES[nom]
        col = s + (c - s) * (lis(-1., .9, P[:, 2]) * .85 + .25 * (bruit(P, 2.2, 3) - .5))[:, None]
    col = np.clip(col * (.9 + .2 * bruit(P, 7., 9))[:, None], 0, 1)
    # le poil part d'un épi au sommet et tourne un peu
    haut = A(.10, -.28, .95)
    d = P - unit(haut) * (P @ unit(haut))[:, None]
    tour = np.cross(np.broadcast_to(unit(haut), P.shape), P)
    pe = unit(d * 0 - (np.broadcast_to(unit(haut), P.shape) - P * (P @ unit(haut))[:, None]) + .35 * tour + 1e-6) * .42
    X = P * F(r)
    X[:, 2] = np.where(X[:, 2] < 0, X[:, 2] * .90, X[:, 2]) + r * .90 + lon * .28
    sq = Squelette()
    sq.os('bas', None, (0, 0, 0))
    sq.os('mil', 'bas', (0, 0, r * .95))
    sq.os('haut', 'mil', (0, 0, r * 1.5))
    sq.os('rien', 'bas', (0, 0, 0))                                       # le fichier range quatre os par point
    z = X[:, 2] / (2 * r)
    W = poids(len(X), sq, bas=lis(.48, .05, z), mil=np.exp(-((z - .52) / .27) ** 2), haut=lis(.50, 1.02, z))
    m = Marionnette(nom, sq)
    m.info = dict(rayon=r)
    m.peau('toison', X, Q, col, W, 'poil', lon * (.86 + .3 * bruit(P, 3., 2)) * (.55 + .45 * lis(-.95, -.3, P[:, 2])), pe, ao=.62 + .38 * lis(-1., .2, P[:, 2]), N=N, ecart=.014 if nom != 'gros' else .018)
    m.ecrire(f)


if __name__ == '__main__':
    D = sys.argv[1]
    for k in TEINTES:
        nouk(k, f'{D}/{k}.bin')
    nouk('gros', f'{D}/gros.bin', 56, .215, .060)
