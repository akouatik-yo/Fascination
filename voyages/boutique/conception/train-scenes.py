#!/usr/bin/env python3
"""Voyages · boutique : pose dans les scènes le petit train du grenier (zones lues dans grenier-jouet.json, produit par train.py) et réveille le bocal du Blob.
     python3 -I voyages/boutique/conception/train-scenes.py <dossier de travail>        (rejouable : remplace ce qu'il a déjà posé) """
import os, sys, json
ICI = os.path.dirname(os.path.abspath(__file__))
SC = os.path.join(ICI, '..', 'scenes')
J = json.load(open(os.path.join(sys.argv[1], 'grenier-jouet.json')))
S = json.load(open(os.path.join(SC, 'SCENES.json')))
N, TOUR, DUREE = len(J['vues']), 4800, 5600

mods = S['modules']
mods.pop('futur:blob', None)
mods['blob'] = {'ouvre': 'blob', 'lieu': 'labo', 'nom': 'Le Blob', 'diorama': False}
mods['grenier'] = {'ouvre': 'grenier', 'lieu': 'grenier', 'nom': 'La Compagnie du Grenier', 'diorama': False}


def cles(i):
    """la vue i n'est visible que dans son créneau ; la vue 0 (à quai) revient à la fin"""
    a, b = round(i * TOUR / N / DUREE, 5), round((i + 1) * TOUR / N / DUREE, 5)
    k = lambda o, v: {'offset': o, 'opacity': v}
    if i == 0:
        f = round(TOUR / DUREE, 5)
        return [k(0, 1), k(b, 1), k(b, 0), k(f, 0), k(f, 1), k(1, 1)]
    return [k(0, 0), k(a, 0), k(a, 1), k(b, 1), k(b, 0), k(1, 0)]


pieces = [{'src': 'modules/mo-grenier-p-base.webp', 'zone': [0, 0, 1, 1]}]
for i, v in enumerate(J['vues']):
    pieces.append({'src': 'modules/' + v['src'], 'zone': v['zone'], 'opacite': 1 if i == 0 else 0, 'cles': cles(i)})
d = TOUR / DUREE
pieces.append({'src': 'modules/mo-grenier-p-panache.webp', 'zone': J['panache'], 'opacite': 0, 'cles': [
    {'offset': 0, 'opacity': 0, 'transform': 'translate(0,0) scale(.7)'}, {'offset': round(d - 0.02, 4), 'opacity': 0, 'transform': 'translate(0,0) scale(.7)'},
    {'offset': round(d + 0.04, 4), 'opacity': 0.95, 'transform': 'translate(0,-10%) scale(1)'}, {'offset': 1, 'opacity': 0, 'transform': 'translate(14%,-70%) scale(1.45)'}]})
sons = [[60, 'souffle', 0.45, 1.6], [430, 'souffle', 0.4, 1.6]] + [[t, 'tic', 0.16, 0.7 if k % 2 else 0.85] for k, t in enumerate([950, 1350, 1680, 1960, 2220, 2470, 2720, 2980, 3260, 3580, 3960, 4420])] + [[4850, 'tintement', 0.3, 1.2]]

retour = {'etapes': [{'dezoom': {'duree': 0.8}}]}
grenier = {'id': 'module-grenier', 'type': 'module', 'module': 'grenier', 'ouvre': 'grenier', 'zone': J['box'],
           'objet': {'endormi': 'modules/mo-grenier-endormi.webp', 'eveille': 'modules/mo-grenier-eveille.webp', 'jouet': {'duree': DUREE, 'pieces': pieces, 'sons': sons}},
           'placement': {'tous': J['box']},
           'appel': {'anim': 'scintillement', 'periode': 19, 'note': 'Le fanal de la Pipelette cligne.'},
           'entree': {'etapes': [{'zoom': {'echelle': 2.6, 'duree': 0.9, 'cible': J['cible']}}, {'etat': 'eveille', 'duree': 0.25}, {'voile': {'couleur': '#0a0710', 'duree': 0.35}}, {'ouvrir': True}],
                      'note': 'La caméra plonge vers la locomotive.'},
           'retour': retour, 'resteEveille': True}

for l in S['lieux']:
    pts = l['points']
    if l['id'] == 'grenier':
        pts[:] = [p for p in pts if p['id'] != 'module-grenier'] + [grenier]
    if l['id'] == 'labo':
        for i, p in enumerate(pts):
            if p['id'] in ('futur-blob', 'module-blob'):
                z = p['zone']
                pts[i] = {'id': 'module-blob', 'type': 'module', 'module': 'blob', 'ouvre': 'blob', 'zone': z,
                          'objet': {'endormi': 'modules/fu-blob-endormi.webp', 'eveille': 'modules/fu-blob-reaction.webp'}, 'placement': {'tous': z},
                          'appel': {'anim': 'scintillement', 'periode': 23, 'note': 'La gelée palpite contre la paroi.'},
                          'entree': {'etapes': [{'zoom': {'echelle': 2.4, 'duree': 0.8}}, {'son': 'bulle'}, {'etat': 'eveille', 'duree': 0.45}, {'voile': {'couleur': '#140a06', 'duree': 0.4}}, {'ouvrir': True}],
                                     'note': 'On colle le nez au bocal ; la gelée aussi.'},
                          'retour': retour, 'resteEveille': True}
open(os.path.join(SC, 'SCENES.json'), 'w').write(json.dumps(S, ensure_ascii=False, indent=1))
