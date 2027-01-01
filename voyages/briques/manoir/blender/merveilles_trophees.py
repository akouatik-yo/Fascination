"""Les trophées du salon au catalogue des merveilles.

`tr-<nom>` : la boucle du rêve. `tr-<nom>-empaille` : en vrai, la demi-seconde où l'œil glisse.
Pour le décor : `trophees2.construire(nom)` puis `trophees.Montage(T).appliquer(T.controles(t, reve))`.
"""
_M = {}


def _faire(nom, reve):
    import trophees
    import trophees2
    Tr = trophees2.construire(nom)
    M = trophees.Montage(Tr)
    M.appliquer(Tr.controles(0., reve))
    _M[nom, reve] = M
    return M.R


def _action(obj, n):
    for (nom, reve), M in _M.items():
        if M.R == obj:
            break
    d = M.T.duree

    def maj(t):
        M.appliquer(M.T.controles(t * d if reve else 0., reve, None if reve else t * .5))
    return maj


# nom : (étiquette, secondes de la boucle, son, effet, azimut, hauteur)
_T = {
    'cerf': ('Cerf à lustre. Éteint le dimanche.', 5., 'souffle, mèches qui reprennent, pendeloques', 'fumée de bougie', 16, 4),
    'licorne': ('Licorne enrhumée. Ne pas approcher.', 4.5, 'reniflement, éternuement clair, laine', '', 30, 6),
    'lievre': ('Lièvre à bois, notaire.', 4., 'petit « hum » pincé', '', 14, 5),
    'mammouth': ('Mammouth nain. Coiffé de frais.', 5., 'barrissement de poche, souffle', '', 22, 5),
    'truite': ('Truite à fourrure. Vexée.', 4., 'deux claques de queue sur le bois', '', -6, 5),
    'dragon': ('Dragon de cheminée. Tirage médiocre.', 5., 'bâillement, petit pouf de fumée', 'anneau de fumée', 8, 8),
    'ecusson': ('Parti sans laisser d’adresse.', 5., 'grattements, un petit « oh », bois qui fait plouf', 'ronds dans le bois', 18, 5),
    'autruche': ('Autruche-zèbre. La tête n’a pas été retrouvée.', 4.5, 'deux pattes qui pédalent, un « couac »', '', 34, 6),
    'morse': ('Morse. Moustaches certifiées.', 5., 'reniflements, monocle qui tinte', '', 18, 4),
    'phacochere': ('Phacochère-papillon. Très content.', 4.5, 'battement d’ailes, grognement ravi', '', 16, 5),
    'grenouille': ('Grenouille-lion. Ne rugit qu’en privé.', 5., 'un très petit croa, buée', 'buée sur la cloche', 16, 10),
    'globe': ('Poisson-globe. Retient son souffle depuis longtemps.', 5., 'long soupir de ballon, ailes', '', 18, 5),
}

MERVEILLES = {}
for _n, (_e, _d, _s, _fx, _az, _el) in _T.items():
    _commun = dict(famille='trophee-' + _n, faire=_faire, action=_action, sol=None, poussiere=False, az=_az, el=_el, marge=1.04,
                   effet=_fx, lieu='salon du feu')
    MERVEILLES['tr-' + _n] = dict(_commun, etiquette=_e, k=dict(nom=_n, reve=True), images=int(_d * 12), cadence=12, boucle='boucle', son=_s)
    MERVEILLES['tr-' + _n + '-empaille'] = dict(_commun, etiquette=_e, k=dict(nom=_n, reve=False), images=8, cadence=16, boucle='une fois', son='un minuscule grincement de verre')
