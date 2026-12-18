#!/usr/bin/env python3
"""Source unique de la conception de la boutique.
Produit, dans le dossier parent (conception/) : SCENES.json, FILE-boutique.md et BIBLE.md
(BIBLE = bible-tete.md écrite à la main + sections générées depuis les données).
Changer un style : modifier STYLE_BOUTIQUE ou STYLE_DIORAMA dans charte.py, puis relancer."""
import json, os, sys
ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
OUT = os.path.dirname(ICI)
from charte import consigne, STYLE_BOUTIQUE, STYLE_DIORAMA, CADRAGES
from lieux1 import SEUIL, GRANDE_SALLE, JOUETS, MENAGERIE
from lieux2 import ESCALIER, MEZZANINE, GRENIER, RESERVE
from lieux3 import SERRE, CAVE, LABO, PASSAGE
from modules import LIVRES, FUTURS

LIEUX = [SEUIL, GRANDE_SALLE, JOUETS, MENAGERIE, ESCALIER, MEZZANINE, GRENIER, RESERVE, SERRE, CAVE, LABO, PASSAGE]
RACINE_CODEX = 'codex/images/boutique'
def web(dossier, png): return f"{dossier}/{png[:-4]}.webp"
def zone(z): return [round(v, 3) for v in z]

# ---------- images ----------
IMAGES = []   # (dossier, fichier, cadrage, style, sujet, usage)
def img(dossier, fichier, cadrage, sujet, style='B', usage=''):
    IMAGES.append((dossier, fichier, cadrage, style, sujet, usage))

def reaction(s):
    if not s: return None
    a, _, son = s.partition('+')
    r = {'anim': a or 'aucun'}
    if son and son != 'aucun': r['son'] = son
    return r

def parse_detail(s):
    p = s.split('|')
    ou, texte = p[0], p[1]
    reac = p[2] if len(p) > 2 else ''
    z = [float(v) for v in p[3].split(',')] if len(p) > 3 and p[3] else None
    return ou, texte, reac, z

UI = [
 ('ui','ui-plan.png','interieur',"Une vue en coupe d'une boutique ancienne de trois étages comme une maison de poupée ouverte, vue de face : en haut un grenier sous charpente avec une lucarne et un télescope ; au-dessous une mezzanine de livres ; au rez-de-chaussée de gauche à droite un rayon de jouets, une grande salle avec comptoir et cheminée, une alcôve bleue ; derrière, une arrière-boutique et une petite serre de verre ; à côté une tourelle étroite au laboratoire vert ; en sous-sol une cave voûtée avec un hublot, et tout en bas un couloir qui mène à une porte ronde dorée. Pièces nettement séparées, fond nuit bleue.",'B',"plan de la boutique (on y allume les pièces visitées)"),
 ('ui','ui-carnet.png','recoin',"Un carnet de cuir ancien ouvert à plat sur une table, deux pages crème vierges légèrement jaunies, ruban marque-page rouge, coins de laiton, quelques croquis à l'encre tout petits dans les marges (une clé, une lune, une plume), sans aucune écriture.",'B',"fond du carnet des découvertes"),
 ('ui','ui-lanterne.png','objet',"Une petite lanterne sourde de laiton ancienne allumée, flamme dorée derrière une vitre ronde, anse sur le dessus.",'B',"bouton « révéler »"),
 ('ui','ui-carte.png','objet',"Une carte ancienne roulée en parchemin, nouée d'un ruban rouge, un coin déroulé laissant voir un dessin de maison.",'B',"bouton du plan"),
 ('ui','ui-carnet-ferme.png','objet',"Un petit carnet de cuir brun fermé par un élastique, une plume glissée dans la reliure.",'B',"bouton du carnet"),
 ('ui','ui-main.png','objet',"Une petite main indicatrice de laiton ciselé, index tendu vers la gauche, style ancienne enseigne.",'B',"bouton retour (pivotée par le moteur pour les flèches)"),
 ('ui','ui-sceau.png','objet',"Un cachet de cire bordeaux rond avec, imprimé en relief, un croissant de lune endormi et trois petites étoiles, sans lettre.",'B',"sceau des modules endormis (apparaît au toucher d'un module futur)"),
 ('ui','ui-cadre.png','objet',"Un cadre ovale de laiton ciselé vide, fond blanc à l'intérieur, petite attache en haut.",'B',"cadre des vignettes du carnet"),
 ('ui','ui-cle-etoile.png','objet',"Une petite clé ancienne de laiton dont l'anneau a la forme d'une étoile à cinq branches, panneton finement découpé.",'B',"clé trouvée dans la cave (première des sept serrures)"),
 ('ui','ui-icone.png','icone',"La façade d'une petite boutique ancienne la nuit, vitrine éclairée d'une lumière dorée, porte avec une imposte en vitrail, enseigne en forme de clé et de lune, pluie fine.",'B',"icône de l'application (à recadrer en rond et carré)"),
 ('ui','tx-papier.png','texture',"Papier ancien crème légèrement jauni, fibres visibles, très léger grain.",'B',"pages du carnet, bulles"),
 ('ui','tx-velours.png','texture',"Velours bordeaux sombre aux reflets doux, poil visible.",'B',"fond des panneaux (plan, carnet)"),
 ('ui','tx-noyer.png','texture',"Bois de noyer ciré sombre, veinage chaud.",'B',"cadres et barres"),
]

# ---------- scènes ----------
scenes = {
 'format': 'boutique-scenes/1',
 'doc': "Voir BIBLE.md, section « Format SCENES.json ». Coordonnées normalisées 0–1 sur la largeur et la hauteur totales du lieu (toutes plaques jointes), provisoires : à recaler sur les images réelles.",
 'racineImages': 'images/',
 'depart': 'seuil',
 'styles': {'B': 'boutique peinte', 'D': 'diorama (intérieur des maquettes)'},
 'lieux': [], 'modules': {}, 'drapeaux': ['livre-rouge', 'cle-etoile'],
 'porteMysterieuse': {'lieu': 'passage', 'serrures': ['etoile','lune','goutte','flamme','feuille','spirale','oeil'], 'ouvertes': [], 'derriere': [], 'note': "Fermée. Chaque serrure s'allume quand sa clé est trouvée (la clé étoile est cachée dans la cave). Ouverture prévue pour de nouvelles pièces : il suffit d'ajouter des lieux dans 'derriere'."},
}
nb_details = {}
for L in LIEUX:
    lid = L['id']; pref = L['plaques'][0][0][:2]
    n = len(L['plaques'])
    calques = []
    for i, (f, sujet) in enumerate(L['plaques']):
        img(lid, f, 'plaque', sujet, 'B', f"plaque de fond {i+1}/{n}")
        calques.append({'id': f[:-4], 'fichier': web(lid, f), 'zone': [i/n, 0, 1/n, 1], 'parallaxe': 1.0, 'role': 'fond'})
    for (f, cad, sujet, z, par, role) in L['calques']:
        img(lid, f, cad, sujet, 'B', f"calque {role}")
        calques.append({'id': f[:-4], 'fichier': web(lid, f), 'zone': zone(z), 'parallaxe': par, 'role': role, 'detourage': 'additif' if cad == 'lumineux' else 'fond-blanc'})
    points = []
    for (cible, z, fl, tr, desc) in L['liens']:
        p = {'id': f'vers-{cible}', 'type': 'lien', 'cible': cible, 'zone': zone(z), 'fleche': fl, 'transition': tr, 'note': desc}
        if fl == 'secret': p.update(type='secret', condition='livre-rouge')
        points.append(p)
    recoins = []
    for R in L['recoins']:
        img(lid, R['fichier'], 'recoin', R['sujet'], 'B', f"recoin « {R['nom']} »")
        points.append({'id': f"recoin-{R['id']}", 'type': 'recoin', 'cible': R['id'], 'zone': zone(R['depuis'])})
        rp = []
        for (pid, z, bulle, reac) in R['points']:
            q = {'id': pid, 'type': 'detail', 'zone': zone(z), 'reaction': reaction(reac), 'bulle': bulle}
            if reac.startswith('secret'): q.update(type='secret-declencheur', drapeau='livre-rouge', reaction={'anim': 'pivot', 'son': 'mecanisme'})
            if pid == 'coffre': q['drapeau'] = 'cle-etoile'
            rp.append(q)
        recoins.append({'id': R['id'], 'nom': R['nom'], 'fichier': web(lid, R['fichier']), 'depuis': zone(R['depuis']), 'points': rp})
    det = []
    for s in L['details']:
        ou, texte, reac, z = parse_detail(s)
        det.append((ou, texte, reac))
        if z and reac and not ou.startswith('R:'):
            points.append({'id': f"d-{len(points)}", 'type': 'detail', 'zone': zone(z), 'reaction': reaction(reac), 'note': texte})
    nb_details[lid] = len([d for d in det if 'voir modules' not in d[1]])
    anims = []
    for (t, z, params, desc) in L['anims']:
        a = {'type': t, 'zone': zone(z)}; a.update(params); a['note'] = desc
        if 'calque' in a: a['calque'] = a['calque'][:-4]
        anims.append(a)
    scenes['lieux'].append({'id': lid, 'nom': L['nom'], 'largeur': n, 'lumiere': L['lumiere'], 'son': {'ambiance': lid, 'note': L['son']},
        'calques': calques, 'points': points, 'animations': anims, 'recoins': recoins})
    L['_det'] = det

lieu_par_id = {s['id']: s for s in scenes['lieux']}
def fichier_mod(mid, suf): return f"mo-{mid}-{suf}.png"
for M in LIVRES:
    d = M.get('diorama', False)
    objet = {}; imgs = {}
    for (suf, cad, sujet, style) in M['images']:
        f = fichier_mod(M['id'], suf)
        img('modules', f, cad, sujet, style, f"{M['nom']} — {suf}")
        if suf in ('endormi', 'eveille', 'chiffon'): objet[suf] = web('modules', f)
        else: imgs[suf] = web('modules', f)
    pt = {'id': f"module-{M['id']}", 'type': 'module' if '#' not in M['ouvre'] else 'porte', 'module': M['ouvre'].split('#')[0], 'ouvre': M['ouvre'],
          'zone': zone(M['zone']), 'objet': objet, 'placement': {k: zone(v) for k, v in M.get('placement', {}).items()} or {'tous': zone(M['zone'])}, 'images': imgs, 'diorama': d,
          'appel': {'anim': M['appel']['anim'], 'periode': M['appel']['periode'], 'note': M['appel']['desc']},
          'entree': {'crochet': M['entree']['crochet'], 'etapes': M['entree']['etapes'], 'note': M['entree']['desc']},
          'retour': {'etapes': M['retour']['etapes'], 'note': M['retour']['desc']}, 'resteEveille': True}
    lieu_par_id[M['lieu']]['points'].append(pt)
    scenes['modules'][M['id']] = {'ouvre': M['ouvre'], 'lieu': M['lieu'], 'nom': M['nom'], 'diorama': d}
for (fid, lid, z, nom, s_end, s_rea, rea, idee, d) in FUTURS:
    f1 = f"fu-{fid}-endormi.png"; img('modules', f1, 'objet', s_end, 'B', f"{nom} — endormi")
    objet = {'endormi': web('modules', f1)}
    if s_rea:
        f2 = f"fu-{fid}-reaction.png"; img('modules', f2, 'objet', s_rea, 'B', f"{nom} — réaction"); objet['reaction'] = web('modules', f2)
    lieu_par_id[lid]['points'].append({'id': f"futur-{fid}", 'type': 'futur', 'module': f"futur:{fid}", 'zone': zone(z), 'objet': objet,
        'reaction': {'anim': 'etat' if s_rea else 'scintillement', 'retour': 2.5, 'note': rea}, 'sceau': 'ui/ui-sceau.webp', 'diorama': d, 'entreeFuture': idee})
    scenes['modules'][f"futur:{fid}"] = {'ouvre': None, 'lieu': lid, 'nom': nom, 'diorama': d}
for (dos, f, cad, sujet, style, usage) in UI: img(dos, f, cad, sujet, style, usage)
scenes['interface'] = {k: web('ui', f) for k, f in [('plan','ui-plan.png'),('carnet','ui-carnet.png'),('reveler','ui-lanterne.png'),('boutonPlan','ui-carte.png'),('boutonCarnet','ui-carnet-ferme.png'),('retour','ui-main.png'),('sceau','ui-sceau.png'),('cadre','ui-cadre.png'),('cleEtoile','ui-cle-etoile.png'),('papier','tx-papier.png'),('velours','tx-velours.png'),('noyer','tx-noyer.png')]}
scenes['planBoutique'] = {  # zones des pièces sur ui-plan (provisoires)
 'grenier':[0.30,0.05,0.40,0.18],'mezzanine':[0.30,0.24,0.40,0.14],'jouets':[0.10,0.40,0.22,0.20],'grande-salle':[0.32,0.40,0.36,0.20],'menagerie':[0.68,0.40,0.14,0.20],
 'escalier':[0.62,0.24,0.06,0.36],'reserve':[0.82,0.40,0.10,0.20],'serre':[0.88,0.45,0.12,0.15],'labo':[0.0,0.10,0.10,0.50],'cave':[0.25,0.62,0.50,0.18],'passage':[0.40,0.82,0.30,0.15],'seuil':[0.0,0.62,0.10,0.15]}
json.dump(scenes, open(os.path.join(OUT, 'SCENES.json'), 'w'), ensure_ascii=False, indent=1)

# ---------- file d'images ----------
with open(os.path.join(OUT, 'FILE-boutique.md'), 'w') as f:
    f.write(open(os.path.join(ICI, 'file-tete.md')).read().replace('{STYLE_BOUTIQUE}', STYLE_BOUTIQUE).replace('{STYLE_DIORAMA}', STYLE_DIORAMA).replace('{N}', str(len(IMAGES))).replace('{NB}', str(sum(1 for i in IMAGES if i[3]=='B'))).replace('{ND}', str(sum(1 for i in IMAGES if i[3]=='D'))))
    for style, titre in (('B', 'STYLE_BOUTIQUE'), ('D', 'STYLE_DIORAMA')):
        f.write(f"\n# ======== Lignes en {titre} ({style}) ========\n")
        cur = None
        for (dos, fi, cad, st, sujet, usage) in IMAGES:
            if st != style: continue
            if dos != cur: f.write(f"\n# --- {dos} ---\n"); cur = dos
            f.write(f"{RACINE_CODEX}/{dos} | {fi} | {consigne(cad, sujet, st)}\n")

# ---------- bible ----------
def ligne_det(ou, texte, reac):
    lieu = {'P': 'plaque', 'A': 'moteur'}.get(ou[0], '')
    if ou.startswith('R:'): lieu = 'recoin ' + ou[2:]
    if ou.startswith('D:'): lieu = 'calque ' + ou[2:-4]
    t = f"- {texte} — *{lieu}*"
    if reac: t += f" · ✋ {reac.replace('+', ', son ')}"
    return t
B = [open(os.path.join(ICI, 'bible-tete.md')).read()]
B.append("\n## 9. Les lieux, un par un\n")
for i, L in enumerate(LIEUX, 1):
    S = lieu_par_id[L['id']]
    B.append(f"\n### 9.{i} {L['nom']} (`{L['id']}`)\n\n{L['court']}\n")
    B.append(f"- **Plaques** : {', '.join('`'+p[0]+'`' for p in L['plaques'])} ({'panorama 32:9, deux plaques jointes derrière une colonne' if len(L['plaques'])>1 else '16:9'}).")
    B.append(f"- **Lumière** : {L['lumiere']}")
    B.append(f"- **Son** : {L['son']}")
    c = L['compo']; B.append(f"- **Calques** : fond — {c['fond']} ; plans intermédiaires — {c['inter']} ; avant-plan — {c['avant']} ; animé — {c['anime']}.")
    B.append("- **Ce qui bouge** : " + " ; ".join(f"{a[3]} (`{a[0]}`)" for a in L['anims']) + ".")
    B.append("- **Navigation** : " + " ; ".join(f"→ `{l[0]}` : {l[4]} (*{l[3]}*)" for l in L['liens']) + ".")
    if L['recoins']:
        B.append("- **Recoins** : " + " ; ".join(f"**{r['nom']}** (`{r['fichier']}`)" for r in L['recoins']) + ".")
    mods = [m for m in LIVRES if m['lieu'] == L['id']]; futs = [x for x in FUTURS if x[1] == L['id']]
    if mods or futs:
        B.append("- **Modules ici** : " + ", ".join([m['nom'] + (' *(diorama)*' if m.get('diorama') else '') for m in mods] + [x[3] + ' *(endormi)*' for x in futs]) + ".")
    B.append(f"\n**Détails ({nb_details[L['id']]})** — ✋ = réagit au toucher (animation, son) :\n")
    B.extend(ligne_det(*d) for d in L['_det'])
B.append("\n## 10. Mise en scène des modules\n")
B.append("Chaque entrée commence par un léger zoom vers l'objet et finit par l'ouverture plein écran ; chaque retour refait le chemin à l'envers et laisse l'objet **éveillé** (allumé, ouvert, en marche) pour la suite de la visite. Les étapes exactes sont dans SCENES.json (`entree.etapes`, `retour.etapes`). Un geste (secouer, tourner, frotter, glisser) n'est jamais obligatoire : au bout de 2,5 s ou au toucher, l'animation se fait seule.\n")
B.append("\n### 10.1 Les onze modules livrés et les trois portes\n")
for M in LIVRES:
    B.append(f"\n#### {M['nom']} → `{M['ouvre']}` ({M['lieu']}){' — diorama' if M.get('diorama') else ''}\n")
    B.append(f"- **Objet** : {M['objet']}")
    B.append(f"- **Style** : {M['pourquoi_style']}")
    B.append(f"- **Endormi / éveillé** : `mo-{M['id']}-endormi` / `mo-{M['id']}-eveille`" + (" ; maquette `mo-%s-maquette` (D)" % M['id'] if M.get('diorama') else '') + f" ; intérieur `mo-{M['id']}-interieur`{' (D)' if M.get('diorama') else ''}.")
    B.append(f"- **Appel** : {M['appel']['desc']}")
    B.append(f"- **Entrée** : {M['entree']['desc']}")
    B.append(f"- **Retour** : {M['retour']['desc']}")
B.append("\n### 10.2 Les dix-neuf modules futurs, endormis\n")
B.append("Tous portent le même signe discret : au toucher, après leur petite réaction, le sceau de cire à la lune endormie (`ui-sceau`) apparaît une seconde au-dessus de l'objet, avec un « chut » doux. Aucun ne s'ouvre. *(D)* = sa future entrée passera par une maquette.\n")
B.append("| Module | Lieu | Objet endormi | Réaction au toucher | Entrée prévue plus tard |\n|---|---|---|---|---|")
for (fid, lid, z, nom, s_end, s_rea, rea, idee, d) in FUTURS:
    B.append(f"| `futur:{fid}` | {lid} | **{nom}** — {s_end} | {rea} | {idee}{' *(D)*' if d else ''} |")
B.append("\n## 11. Index des images\n")
B.append(f"{len(IMAGES)} images : {sum(1 for i in IMAGES if i[3]=='B')} en STYLE_BOUTIQUE, {sum(1 for i in IMAGES if i[3]=='D')} en STYLE_DIORAMA. Dossier final dans l'application : `voyages/boutique/images/<dossier>/<nom>.webp`.\n")
B.append("| Dossier | Fichier | Cadrage | Style | Usage |\n|---|---|---|---|---|")
for (dos, fi, cad, st, sujet, usage) in IMAGES:
    B.append(f"| {dos} | `{fi}` | {cad} | {st} | {usage} |")
total = sum(nb_details.values()) + sum(len(r['points']) for s in scenes['lieux'] for r in s['recoins'])
txt = "\n".join(B).replace('{TOTAL_DETAILS}', str(sum(nb_details.values()))).replace('{N_IMAGES}', str(len(IMAGES)))
open(os.path.join(OUT, 'BIBLE.md'), 'w').write(txt + "\n")
print('images', len(IMAGES), 'B', sum(1 for i in IMAGES if i[3]=='B'), 'D', sum(1 for i in IMAGES if i[3]=='D'))
print('détails', nb_details, 'total', sum(nb_details.values()))
print('points', sum(len(s['points']) for s in scenes['lieux']))
