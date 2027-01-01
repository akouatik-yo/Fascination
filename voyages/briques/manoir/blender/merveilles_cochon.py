"""Le cochon-dinde au catalogue des merveilles : `studio.py --final cochon-dinde cochon-dinde-promenade`."""
import math

import bpy

_B = {}


def _faire(cloche=True, poils=90000, az=36):
    import cochon_dinde as D
    bpy.context.scene.cycles_curves.shape = 'RIBBONS'
    B = _B['b'] = D.Bete(poils)
    if cloche:
        D.vitrine(B)
    B.R.rotation_euler = (0, 0, -math.radians(az))      # il tourne, la lumière du studio reste
    return B.R


def _joue(nom):
    def action(obj, n):
        import cochon_dinde as D
        duree = D.ACTIONS[nom][1]
        return lambda t: _B['b'].appliquer(**D.etat(nom, t * duree))
    return action


MERVEILLES = {
    'cochon-dinde': dict(
        etiquette='Cochon-dinde. Empaillé.', famille='cochon-dinde', faire=_faire, action=_joue('craque'),
        images=60, cadence=12, boucle='une fois', el=7, marge=.90, poussiere=False,
        son='souffle retenu, bruissement de la roue, glouglou-groin étouffé par le verre', effet='buée sur la cloche', lieu='palier du premier étage'),
    'cochon-dinde-promenade': dict(
        etiquette='Cloche vide. (Il est sorti.)', famille='cochon-dinde', faire=_faire, action=_joue('promenade'), k=dict(cloche=False, az=62),
        images=24, cadence=20, boucle='boucle', el=8, poussiere=False,
        son='deux sabots, deux pattes griffues, un petit groin', effet='', lieu='un couloir, le soir'),
}
