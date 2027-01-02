"""Une fleur de sous-bois, pour l'être de mousse et pour l'oreille de la loutre."""
from corps import *                                                       # noqa: F401,F403


def fleur(c, n, r, tourne=0., petales=5, graine=0):
    """Une petite fleur de sous-bois : cinq pétales un peu creux, cœur jaune. Rend (pétales, cœur)."""
    n = unit(A(*n))
    u = unit(np.cross(n, A(.3, .2, 1)))
    w = np.cross(n, u)
    L = []
    for k in range(petales):
        a = TAU * k / petales + tourne
        d = u * math.cos(a) + w * math.sin(a)
        tr = np.cross(n, d)
        nu, nv = 9, 9
        V, U = np.meshgrid(np.linspace(0, 1, nv), np.linspace(-1, 1, nu), indexing='ij')
        la = r * .46 * np.sin(np.clip(V * .93 + .05, 0, 1) * math.pi) ** .62 * (.7 + .5 * V)
        ha = r * (.10 + .34 * V ** 2 - .18 * V ** 5) + r * .16 * U ** 2
        p = A(*c) + d * (V * r)[..., None] + tr * (U * la)[..., None] + n * ha[..., None]
        q = grille_quads(nv, nu)
        L += [(p.reshape(-1, 3).astype(F), q), ((p - n * .0012).reshape(-1, 3).astype(F), q[:, ::-1])]
    return joindre(L), boule(A(*c) + n * r * .12, r * .17, 10, 7)
