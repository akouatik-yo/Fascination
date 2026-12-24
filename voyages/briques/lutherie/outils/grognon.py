"""L'Orchestre impossible · le corps du Grognon, sculpté hors ligne.
   PYTHONPATH=<dossier de fast_simplification> python3 outils/grognon.py  →  lu-sculptures.js (LU.modeles.groTete, groPaupiere, groPatte, groGriffes)
   Mêmes outils que modeler.py (champs de distance → surface → simplification), repris tels quels."""
import os, json, sys
ICI = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(ICI, 'modeler.py')).read()
exec(compile(src.split('MODELES = {}')[0].replace('ICI = ', 'ICI_ = ').replace('SORTIE = os.path.join(ICI,', 'SORTIE_ = os.path.join(ICI_,'), 'modeler', 'exec'))
MODELES = {}
exec(compile('def grille' + src.split('def grille')[1].split('# racines des doigts')[0], 'modeler2', 'exec'))
sq = np.sqrt; exp = np.exp
def boule(x, y, z, c, r): return sq((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) - r
def ell(x, y, z, c, r): q = sq(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2); g = sq(((x - c[0]) / r[0] ** 2) ** 2 + ((y - c[1]) / r[1] ** 2) ** 2 + ((z - c[2]) / r[2] ** 2) ** 2); return q * (q - 1) / np.maximum(g, 1e-4)
def bosses(P, L, a):
    """coups reçus : creux larges et doux, et leur bourrelet"""
    d = 0
    for c, r in L: q = ((P[0] - c[0]) ** 2 + (P[1] - c[1]) ** 2 + (P[2] - c[2]) ** 2) / r ** 2; d = d + a * r * (exp(-q * 2.2) - .28 * exp(-(np.sqrt(q) - 1.05) ** 2 * 9))
    return d
YEUX = [(-.80, 2.70, .60), (.42, 2.74, .60)]
def tete(x, y, z):
    d = ell(x, y, z, (-.20, 2.55, -.22), (1.06, 1.10, .92)); d = smin(d, ell(x, y, z, (-.15, 1.45, -.42), (.98, .92, .86)), .30)      # crâne, ventre
    d = smin(d, cone(x, y, z, (-.20, 2.45, .22), (-.13, 1.72, .86), .60, .43), .30)                                                 # le mufle qui devient pavillon
    d = smin(d, cone(x, y, z, (-.20, 3.25, .24), (-.18, 2.45, .72), .20, .34), .22)                                                  # l'arête du nez
    for s, (a, b, c) in zip((-1, 1), YEUX):
        d = smin(d, boule(x, y, z, (a, b, c - .17), .495), .12); d = smin(d, cone(x, y, z, (a - .22 * s, b - .36, c + .04), (a + .24 * s, b - .33, c - .02), .105, .085), .10)   # orbite et poche sous l'oeil
    for s in (-1, 1): d = smin(d, ell(x, y, z, (-.15 + s * .66, 1.84, .18), (.40, .38, .36)), .30)                                    # les joues
    for (a, b, c) in ((-.82, 3.42, -.12), (-.22, 3.62, -.12), (.40, 3.50, -.12)): d = smin(d, cone(x, y, z, (a * .9, b - .35, c), (a, b, c), .25, .22), .10)
    rng_ = np.random.default_rng(5); L = [((-.95, 3.15, .25), .30), ((.75, 3.15, .20), .26), ((-.62, 1.95, .62), .20), ((.42, 2.0, .60), .22), ((.05, 3.25, .55), .16), ((-.95, 2.2, .35), .22), ((-.35, 2.05, .95), .13), ((.10, 1.9, .98), .12)]
    for i in range(26): a = rng_.uniform(0, 6.28); b = rng_.uniform(-.8, 1.2); q = np.array([np.cos(a) * np.cos(b) * 1.02 - .2, 2.3 + np.sin(b) * 1.1, np.sin(a) * np.cos(b) * .9 - .1]); L.append((q, rng_.uniform(.10, .24)))
    d = d + bosses((x, y, z), L, .16)
    ax = np.array([.10, -.50, .86]); ax /= np.linalg.norm(ax); d = smax(d, np.minimum((x + .13) * ax[0] + (y - 1.70) * ax[1] + (z - .84) * ax[2] - .02, .62 - boule(x, y, z, (-.13, 1.70, .84), 0)), .03)   # tranché net : le pavillon prend la suite
    for (a, b, c) in YEUX:
        d = smax(d, -boule(x, y, z, (a, b, c), .418), .015)
    g = np.abs(x + .19 + .02 * np.sin(y * 9)) - .008; g = np.maximum(g, .2 - y); g = np.maximum(g, z - .25); d = smax(d, -np.maximum(g, -(d + .02)), .01)   # la soudure du crâne
    for yy, zz in ((1.62, -.1),): g = np.abs(y - yy - .10 * z) - .012; g = np.maximum(g, z - .62); d = smax(d, -np.maximum(g, -(d + .02)), .012)
    return d
ajoute('groTete', grille(tete, (-1.5, .35, -1.45), (1.2, 4.0, 1.5), .024, 10400, 1))
def paup(x, y, z):   # centrée sur l'oeil, regard vers +z ; côté extérieur vers -x ; lourde, tombante
    r = sq(x * x + y * y + z * z); d = np.maximum(r - .488, .418 - r); bord = -.05 + .30 * np.minimum(x + .02, 0) - .05 * np.maximum(x, 0) ** 2
    d = smax(d, bord - y, .030); d = smax(d, -.16 - z, .03)
    g = sq(np.maximum(np.abs(r - .452) - .012, 0) ** 2 + (y - bord - .012) ** 2) - .046; g = np.maximum(g, -.12 - z); d = smin(d, g, .035)                                 # l'ourlet
    X = x * .93 + (y - .27) * .37; Y = -x * .37 + (y - .27) * .93; b = ell(X, Y + .10 * X * X, z - .14, (0, 0, 0), (.60, .165, .33)); b = smin(b, cone(x, y, z, (-.36, .16, .24), (-.62, -.06, .12), .12, .05), .10); d = smin(d, smax(b, .416 - r, .02), .07)   # le sourcil de métal
    for c, q in (((.10, .40, .36), .15), ((-.28, .34, .34), .13), ((-.05, .2, .44), .10)): d = d + .14 * q * exp(-((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) / q ** 2 * 2)
    return smax(d, .415 - r, .006)
ajoute('groPaupiere', grille(paup, (-.76, -.42, -.24), (.66, .56, .56), .013, 2300, 1))
ORT = [(-.27, .40), (0, .52), (.27, .40)]
def patte(x, y, z):
    d = cone(x, y, z, (0, .78, -.22), (.03, .46, -.10), .22, .17); d = smin(d, cone(x, y, z, (.03, .46, -.10), (0, .17, .02), .16, .17), .06); d = smin(d, ell(x, y, z, (0, .15, .06), (.25, .15, .26)), .08)
    for a, b in ORT:
        d = smin(d, cone(x, y, z, (a * .45, .15, .12), (a * .9, .14, b * .78), .115, .105), .05); d = smin(d, boule(x, y, z, (a * .72, .175, b * .60), .108), .02); d = smin(d, boule(x, y, z, (a, .118, b), .105), .025)
    d = smin(d, cone(x, y, z, (0, .13, -.08), (0, .10, -.30), .11, .085), .05)
    pl = np.sin(y * 46 + 2.4 * np.sin(x * 9) + z * 14) * .010 * np.clip((y - .2) * 5, 0, 1); d = d + pl + .008 * np.sin(x * 31 + 1.7 * np.sin(z * 23)) * np.sin(z * 29 + y * 17)
    return smax(d, .02 - y, .02)
ajoute('groPatte', grille(patte, (-.52, -.02, -.52), (.52, 1.05, .72), .016, 2300, 1))
def griffes(x, y, z):
    d = None
    for a, b in ORT: e = cone(x, y, z, (a, .115, b + .06), (a * 1.10, .045, b + .235), .082, .018); e = smin(e, boule(x, y, z, (a, .115, b + .05), .088), .03); d = e if d is None else np.minimum(d, e)
    return smax(d, .015 - y, .01)
ajoute('groGriffes', grille(griffes, (-.48, -.02, .30), (.48, .28, .86), .010, 560, 1))
js = "/* Fabriqué par outils/grognon.py : le corps sculpté du Grognon (ne pas modifier à la main). */\nwindow.LU = window.LU || {};\nLU.modeles = Object.assign(LU.modeles || {}, " + json.dumps(MODELES, separators=(',', ':')) + ");\n"
open(os.path.join(ICI, '..', 'lu-sculptures.js'), 'w').write(js); print('écrit', len(js) // 1024, 'Ko')
