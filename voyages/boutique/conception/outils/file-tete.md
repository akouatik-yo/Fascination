# File d'images de la boutique de Voyages — dossier | fichier | consigne
#
# {N} images : {NB} en STYLE_BOUTIQUE (B), {ND} en STYLE_DIORAMA (D). Les lignes sont rangées en deux parties, une par style,
# puis par dossier (un dossier par lieu, plus modules/ et ui/). Usage de chaque image : BIBLE.md, section 11 (index).
# Fichier généré par conception/outils/fabriquer.py : modifier les données ou charte.py, puis relancer (ne pas éditer à la main).
#
# ---- Blocs de style (repris mot pour mot à la fin de chaque consigne ; pour en changer, éditer charte.py et relancer) ----
# STYLE_BOUTIQUE (B) = {STYLE_BOUTIQUE}
# STYLE_DIORAMA  (D) = {STYLE_DIORAMA}
#
# Chaque consigne = cadrage + sujet + bloc « Univers » (boutique, ou maquette pour D) + bloc de style + règles
# (aucun texte, logo, personne, personnage ni animal vivant visible ; étiquettes vierges).
#
# ---- Stratégie ----
# - Plaques de fond (cadrage « plaque », 16:9) : une par lieu, deux pour la grande salle (jointes derrière la colonne gs-colonne).
#   Les objets des modules n'y figurent PAS : on y laisse des espaces calmes, le moteur pose les objets découpés par-dessus.
# - Recoins (16:9) : vues rapprochées, l'essentiel des petits détails.
# - Objets et calques (cadrage « objet », carré, ou « portrait », 9:16) : sur fond blanc pur uni, à détourer
#   (détourage par remplissage depuis les bords, bord adouci, couleur dé-prémultipliée ; garder les ombres internes, pas d'ombre portée).
#   Le verre (boules, bocaux, cloches) se détoure mal : garder un léger liseré et laisser le moteur ajouter les reflets.
# - Éléments lumineux (cadrage « lumineux ») : sur fond noir pur, non détourés, affichés en fusion additive.
# - Modules : endormi + éveillé (même cadrage, même taille d'objet, pour un fondu sans saut), puis intérieur (plongée).
#   Modules en diorama : en plus, une « maquette » (D) cadrée comme l'objet éveillé, puis l'« intérieur » en D.
# - Textures : raccordables, pour l'interface (papier, velours, noyer).
#
# ---- Post-traitement (agent des images) ----
# - Garder chaque original (codex/images/boutique/<dossier>/). Ne jamais laisser l'outil retoucher : on retouche chez nous.
# - Plaques, recoins, intérieurs, maquettes : agrandissement ×2 (Lanczos et légère accentuation), WebP q80.
# - Objets : détourés, recadrés serrés avec 2 % de marge, WebP avec transparence q85, 1024 px de côté au plus.
# - Paires endormi/éveillé : même cadre final (aligner sur l'objet endormi) pour que le fondu ne saute pas.
# - Vérifier : aucun texte ni chiffre lisible, aucun visage ni animal ; refaire l'image sinon.
# - Destination : voyages/boutique/images/<dossier>/<nom>.webp (les noms de SCENES.json).
#
# ---- Lancement ----
# python3 conception/outils/lancer.py /tmp/claude-0/s/515063359715/scratchpad/boutique/conception FILE-boutique.md
# (lots de 3, arrêt au premier message de limite de quota ; les images déjà présentes sont sautées).
