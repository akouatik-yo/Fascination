"""La loutre de la cloison : gilet bleu, tricot écru, longue queue.   <venv>/bin/python loutre.py sortie.bin
Même charpente que le blaireau (les gestes se partagent) ; d'autres mesures, d'autres volumes, une autre robe."""
import sys

import blaireau as B
from corps import *                                                       # noqa: F401,F403

T0 = B.T0
B.OE = T0 + A(.0560, -.104, .030)
B.RO = .0250
B.OR0 = A(.112, .038, .048)
B.NEZ, B.TNEZ, B.MUZ, B.LANGUE = A(0, -.216, -.004), (.0345, .0220, .0235), (.125, .165), A(0, -.110, -.056)
B.QUEUE, B.RQ = [(0, .120, .285), (0, .270, .150), (0, .430, .062), (0, .640, .045), (0, .800, .060)], (.082, .022)
B.TAILLE, B.ENCOLURE, B.OURLET = .455, .640, .375
B.GM = 1.16
BRUN, BRUN2, CREME, GORGE = A(.120, .052, .024), A(.060, .026, .013), A(.74, .62, .48), A(.60, .47, .33)


def oreille(Q):
    R = rotz(-.5) @ roty(.5)
    d = ell(Q, B.OR0, (.026, .016, .026), R)
    return ote(d, ell(Q, B.OR0 + A(.003, -.018, .002), (.017, .013, .017), R), .006)


def tete(P):
    """Crâne large et plat, museau court et rond, deux grosses joues à moustaches."""
    Q = P - T0
    Q[:, 0] = np.abs(Q[:, 0])
    d = ell(Q, (0, .012, .004), (.124, .140, .100))
    d = uni(d, ell(Q, (.060, .0, -.045), (.070, .095, .066)), .05)
    d = uni(d, cone(Q, (0, -.060, -.016), (0, -.150, -.026), .082, .060), .045)
    d = uni(d, ell(Q, (.031, -.172, -.036), (.043, .042, .034)), .022)
    d = uni(d, ell(Q, (.050, -.080, .060), (.032, .030, .016)), .030)
    d = uni(d, oreille(Q), .018)
    o = np.linalg.norm(Q - (B.OE - T0), axis=1)
    return ote(d, o - (B.RO + .003), .009)


def machoire(P):
    Q = P - T0
    Q[:, 0] = np.abs(Q[:, 0])
    d = cone(Q, (0, -.060, -.070), (0, -.160, -.072), .050, .034)
    return ote(d, -(Q[:, 2] + .056 + .004 * np.cos(Q[:, 1] * 40)), .006)


def tronc(P):
    """Long et souple : presque pas d'épaules, le cou aussi large que la tête."""
    Q = P.copy()
    Q[:, 0] = np.abs(Q[:, 0])
    d = ell(Q, (0, .015, .620), (.142, .120, .165))
    d = uni(d, ell(Q, (0, .010, .420), (.168, .150, .190)), .09)
    d = uni(d, ell(Q, (0, .030, .320), (.170, .158, .120)), .07)
    return uni(d, cone(Q, (0, .010, .70), (0, .0, .840), .108, .104), .05)


def teinte_tete(P):
    Q = P - T0
    x, y, z = np.abs(Q[:, 0]), Q[:, 1], Q[:, 2]
    col = BRUN * (.85 + .3 * bruit(P, 9., 2))[:, None]
    bas = lis(.006, -.022, z + .35 * (y + .10) * (y > -.10) - .10 * np.clip(x - .06, 0, 1)) * lis(.10, .02, y)
    col = col + (CREME - col) * bas[:, None]
    dessus = lis(.10, .16, -y) * lis(.022, .004, z)
    col = col + (CREME - col) * dessus[:, None]
    o = np.linalg.norm(Q * np.where(Q[:, :1] < 0, A(-1, 1, 1), A(1, 1, 1)) - B.OR0, axis=1)
    return col + (BRUN2 - col) * (lis(.034, .022, o) * (z > .02))[:, None]


def col_bas(P, x, y, z, que):
    col = BRUN * (.80 + .4 * bruit(P, 7., 5))[:, None]
    ventre = lis(-.02, -.10, y) * lis(.115, .060, x) * lis(.17, .28, z)
    col = col + (GORGE - col) * (ventre * .9)[:, None]
    cou = lis(.01, -.07, y) * lis(.62, .68, z)
    col = col + (CREME - col) * cou[:, None]
    return col + (BRUN2 - col) * (lis(.16, .07, z) * (y < .12) * .7)[:, None]


B.oreille, B.tete, B.machoire, B.tronc, B.teinte_tete = oreille, tete, machoire, tronc, teinte_tete


def plus(mar):
    """La fleur qu'elle portera peut-être à l'oreille."""
    from mousse_fleurs import fleur
    c = T0 + A(.128, -.010, .072)
    n = A(.75, -.55, .35)
    (a, q), (a2, q2) = fleur(c, n, .046, .4)
    un = lambda P: poids(len(P), B.SQ, oreillep=np.ones(len(P), F))
    mar.peau('fleur_oreille', a, q, (.88, .84, .78), un(a), 'luisant', rug=.75, groupe='fleur')
    mar.peau('coeur_oreille', a2, q2, (.75, .42, .04), un(a2), 'luisant', rug=.7, groupe='fleur')


B.ST.update(nom='loutre', plus=plus, menton=(.74, .62, .48), oeil=.30, gm=.0013, chaine=False, noeud=False, sourcil=(.16, .075, .036), moustaches=9, dm=A(0, .066, .004), main=(.050, .022, .012), paume=(.12, .065, .045), griffe=(.11, .07, .05),
            laine=(.78, .69, .55), etoffe=(.040, .085, .170), sorte_gilet='laine', col=False, paupiere=(.105, .046, .022), col_bas=col_bas,
            lon_tete=lambda x, y, z: .0058 + .009 * lis(.15, .05, -y) + .012 * lis(.03, .11, x) * lis(.02, -.05, z) + .008 * lis(.0, .12, y),
            lon_bas=lambda P, x, y, z, que: .012 + .015 * lis(.06, .20, z) + .004 * que)
B.preparer()

if __name__ == '__main__':
    B.faire([a for a in sys.argv[1:] if a[:2] != '--'][0])
