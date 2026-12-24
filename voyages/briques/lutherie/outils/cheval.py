"""L'Orchestre impossible · le cheval de nacre du Manège, sculpté hors ligne.
   PYTHONPATH=<dossier de fast_simplification> python3 outils/cheval.py  →  lu-sculptures-cheval.js (LU.modeles.cheval, chevalSelle, chevalOr, chevalOmbre)
   Mêmes outils que modeler.py (champs de distance → surface → simplification), repris tels quels. Le cheval regarde vers +x ; le mât passe en x = z = 0."""
import os, json
ICI = os.path.dirname(os.path.abspath(__file__)); src = open(os.path.join(ICI, 'modeler.py')).read()
exec(compile(src.split('MODELES = {}')[0].replace('ICI = ', 'ICI_ = ').replace('SORTIE = os.path.join(ICI,', 'SORTIE_ = os.path.join(ICI_,'), 'modeler', 'exec'))
MODELES = {}
exec(compile('def grille' + src.split('def grille')[1].split('# racines des doigts')[0], 'modeler2', 'exec'))
sq = np.sqrt
def boule(x, y, z, c, r): return sq((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) - r
def ell(x, y, z, c, r): q = sq(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2); g = sq(((x - c[0]) / r[0] ** 2) ** 2 + ((y - c[1]) / r[1] ** 2) ** 2 + ((z - c[2]) / r[2] ** 2) ** 2); return q * (q - 1) / np.maximum(g, 1e-4)
def chaine(x, y, z, P, k=.03):
    d = None
    for (a, ra), (b, rb) in zip(P[:-1], P[1:]): e = cone(x, y, z, a, b, ra, rb); d = e if d is None else smin(d, e, k)
    return d
def tronc(x, y, z):
    d = ell(x, y, z, (-.01, -.01, 0), (.36, .165, .145)); d = smin(d, ell(x, y, z, (.23, .035, 0), (.165, .185, .140)), .08); d = smin(d, ell(x, y, z, (-.26, .045, 0), (.175, .175, .150)), .08)
    return smin(d, chaine(x, y, z, [((.27, .08, 0), .135), ((.38, .22, 0), .105), ((.435, .36, 0), .080)], .05), .09)
def corps(x, y, z):
    d = tronc(x, y, z)
    t = chaine(x, y, z, [((.445, .405, 0), .078), ((.535, .345, 0), .064), ((.635, .262, 0), .043)], .03); t = smin(t, boule(x, y, z, (.485, .345, 0), .078), .03); t = smin(t, ell(x, y, z, (.652, .248, 0), (.042, .036, .036)), .02)
    d = smin(d, t, .05)
    for s in (-1, 1):
        d = smin(d, cone(x, y, z, (.425, .465, s * .036), (.445, .560, s * .050), .024, .004), .015)
        d = smin(d, boule(x, y, z, (.538, .384, s * .050), .019), .010); d = smax(d, -boule(x, y, z, (.543, .384, s * .066), .009), .004)                      # l'oeil sous son arcade
        d = smax(d, -ell(x, y, z, (.668, .256, s * .032), (.011, .008, .010)), .006); d = smax(d, -cone(x, y, z, (.625, .222, s * .040), (.665, .226, s * .034), .004, .004), .004)   # naseau, bouche
        d = smin(d, ell(x, y, z, (.23, -.02, s * .085), (.105, .135, .055)), .05); d = smin(d, ell(x, y, z, (-.27, .0, s * .085), (.125, .150, .062)), .05)
    J = [[((.25, -.07, .080), .078), ((.43, -.155, .085), .043), ((.415, -.300, .085), .024), ((.435, -.345, .085), .030)], [((.25, -.06, -.080), .078), ((.485, -.075, -.085), .043), ((.590, -.190, -.085), .024), ((.630, -.215, -.085), .030)],
         [((-.28, -.02, .085), .105), ((-.33, -.205, .092), .055), ((-.505, -.265, .092), .029), ((-.585, -.375, .092), .023), ((-.615, -.395, .092), .030)], [((-.27, -.02, -.085), .105), ((-.215, -.215, -.092), .055), ((-.365, -.325, -.092), .029), ((-.420, -.445, -.092), .023), ((-.450, -.470, -.092), .030)]]
    for P in J: d = smin(d, chaine(x, y, z, P, .022), .035)
    sab = [((.455, -.385), (.02, -.05), .085), ((.665, -.235), (.05, -.03), -.085), ((-.650, -.415), (-.05, -.03), .092), ((-.488, -.492), (-.05, -.03), -.092)]
    for (a, b), (u, v), c in sab: l = np.hypot(u, v); u, v = u / l, v / l; h = (x - a) * u + (y - b) * v; r = sq(((x - a) - h * u) ** 2 + ((y - b) - h * v) ** 2 + (z - c) ** 2); d = smin(d, smax(r - (.034 + .25 * (h + .02)), np.abs(h) - .024, .006), .006)
    # crinière : des mèches qui filent en arrière
    A = np.array([(.455, .475), (.415, .455), (.375, .405), (.345, .345), (.315, .285), (.280, .225), (.240, .185)])
    for i, (a, b) in enumerate(A):
        for s in (-1, 0, 1):
            L = .15 + .05 * ((i * 7 + s * 3) % 5) / 4 + (.03 if i in (2, 3) else 0); z0 = s * .022; dy = .015 * (i % 2)
            P = [((a, b - .015, z0), .030), ((a - L * .38, b + .030 + dy, z0 * 2.2), .026), ((a - L * .75, b + .005 + dy, z0 * 3.2 + .01 * s), .018), ((a - L * 1.12, b + .035 - dy, z0 * 3.4), .004)]
            d = smin(d, chaine(x, y, z, P, .02), .007)
    d = smin(d, chaine(x, y, z, [((.465, .478, 0), .026), ((.525, .462, .012), .020), ((.560, .415, .010), .005)], .015), .008)   # le toupet
    for i in range(7):
        u = i * 2.4; oz = .030 * np.cos(u); oy = .030 * np.sin(u); L = 1 + .12 * np.sin(i * 1.9)
        P = [((-.405, .130, 0), .034), ((-.50, .185 + oy * .5, oz * .7), .034), ((-.60 * L, .115 + oy * 1.3, oz * 1.6), .031), ((-.70 * L, .015 + oy * 2, oz * 2.0), .022), ((-.80 * L, -.005 + oy * 2.6, oz * 2.2), .004)]
        d = smin(d, chaine(x, y, z, P, .03), .008)
    return d
ajoute('cheval', grille(corps, (-1.0, -.56, -.21), (.76, .60, .21), .0078, 3300))
def selle(x, y, z):
    b = tronc(x, y, z); d = smax(b - .024, -(b - .004), .004); r = ell(x, y, z, (-.02, .14, 0), (.17, .185, .30)); d = smax(d, r, .010)
    c = ell(x, y, z, (-.02, .235, 0), (.11, .055, .075)); c = smax(c, .152 - y, .01)
    d = smin(d, cone(x, y, z, (-.135, .160, -.045), (-.150, .205, .0), .026, .022), .03); d = smin(d, cone(x, y, z, (-.135, .160, .045), (-.150, .205, .0), .026, .022), .03); return smin(d, cone(x, y, z, (.105, .165, 0), (.120, .215, 0), .022, .016), .02)
ajoute('chevalSelle', grille(selle, (-.24, -.12, -.21), (.20, .28, .21), .0068, 620))
def or_(x, y, z):
    b = tronc(x, y, z); r = ell(x, y, z, (-.02, .14, 0), (.17, .185, .30)); d = sq(np.maximum(np.abs(b - .018), 0) ** 2 + r ** 2) - .012                       # le galon de la selle
    d = np.minimum(d, sq((b - .006) ** 2 + (x - .02 - .10 * y) ** 2 * .75) - .011); d = smax(d, -(b + .006), .003)                                          # la sangle
    p = sq((b - .010) ** 2 + (.80 * (y - .02) - .60 * (x - .245)) ** 2 * .9) - .013; p = np.maximum(p, .07 - x); d = np.minimum(d, p)                       # le poitrail
    for i in range(5): a = .9 - i * .45; d = np.minimum(d, boule(x, y, z, (.335 - .035 * abs(i - 2), .085 - .02 * abs(i - 2), .125 * np.sin((i - 2) * .55)), .017))
    q = sq((sq((y - .322 - .8 * (x - .575)) ** 2 * .6 + z ** 2) - .062) ** 2 + (.80 * (x - .575) + .60 * (y - .322)) ** 2) - .008; d = np.minimum(d, np.maximum(q, .50 - x))                      # le bridon
    m = sq((np.minimum(b, ell(x, y, z, (.5, .345, 0), (.10, .10, .078))) - .008) ** 2 + ((y - .215) * .982 - (x - .12) * .190) ** 2 * .9) - .0085; m = np.maximum(m, np.maximum(.10 - x, x - .58)); d = np.minimum(d, m)      # les rênes, posées sur l'encolure
    for s in (-1, 1): d = np.minimum(d, boule(x, y, z, (.583, .308, s * .060), .015))
    return d
ajoute('chevalOr', grille(or_, (-.24, -.24, -.22), (.68, .46, .22), .0074, 900))
def ombre(x, y, z):   # celui qu'on ne voit pas : il ne fait que l'ombre
    d = smin(tronc(x, y, z), chaine(x, y, z, [((.445, .405, 0), .08), ((.65, .25, 0), .045)]), .03); d = smin(d, chaine(x, y, z, [((-.40, .13, 0), .05), ((-.58, .12, 0), .075), ((-.78, .0, 0), .03)]), .02); d = smin(d, chaine(x, y, z, [((.42, .45, 0), .05), ((.22, .30, 0), .06)]), .02)
    for P in [[((.25, -.07, .08), .08), ((.43, -.155, .085), .045), ((.45, -.37, .085), .034)], [((.25, -.06, -.08), .08), ((.485, -.075, -.085), .045), ((.65, -.225, -.085), .034)], [((-.28, -.02, .085), .10), ((-.33, -.205, .092), .055), ((-.63, -.41, .092), .034)], [((-.27, -.02, -.085), .10), ((-.215, -.215, -.092), .055), ((-.47, -.48, -.092), .034)]]: d = smin(d, chaine(x, y, z, P, .02), .03)
    return d
ajoute('chevalOmbre', grille(ombre, (-1.0, -.60, -.21), (.76, .60, .21), .028, 500))
js = "/* Fabriqué par outils/cheval.py : le cheval de nacre du Manège (ne pas modifier à la main). */\nwindow.LU = window.LU || {};\nLU.modeles = Object.assign(LU.modeles || {}, " + json.dumps(MODELES, separators=(',', ':')) + ");\n"
open(os.path.join(ICI, '..', 'lu-sculptures-cheval.js'), 'w').write(js); print('écrit', len(js) // 1024, 'Ko')
