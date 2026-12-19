# Brique « echantillon » (v1)

L'objet qu'on se passe entre modules : le kit du chimiste le prépare, les cultures le font vivre, les microscopes le regardent.
Fichiers : `echantillon.js` (global `ECHANTILLON`), `especes.js` (global `ESPECES_REF` : `ESPECES`, `ATLAS`). Scripts simples, sans module ES, sans réseau.

## Format (JSON, `v:1`)
`{ v, id, nom, cree_le, origine:{module,ref}, sujet:{genre,espece,part}, support, preparation:{montage, epaisseur_um, milieu, fixation, sechage, metallisation, lamelle, huile, defauts{bulles,poussieres,plis,rayures}}, colorations:[{nom,cible,couleur,intensite}|{fluo:'DAPI'|'GFP'|'RFP',cible}], vivant:null|{etat, depuis, temperature_C, milieu{nutriments,pH,O2}, populations:[{espece,N0,doublement_min,Nmax,mobilite}], evenements:[{t,quoi}]}, vue:{graine,zones[]} }`
- `espece` est une clé de `ESPECES` (catalogue de référence : taille réelle, image, vitesses, croissance, notice).
- `vivant.depuis` = instant (ms) où la culture a été mise en route ; `evenements[].t` en secondes depuis `depuis`.
- Un module qui prépare quelque chose (lame colorée, boîte ensemencée) appelle `ECHANTILLON.creer({...})` puis `ECHANTILLON.ranger(e)`. Le microscope lit `ECHANTILLON.liste()` / `sortir(id)`.

## Fonctions
`creer`, `depuisEspece(cle,{appareil})`, `pretsPour(appareil)` (tiroir de départ), `valider`, `migrer`, `compatible(e,appareil)` → `{niveau:'ok'|'degrade'|'impossible', effets:{charge,trouble,mort,detruit,sansLamelle}, raisons[]}` (raisons en français, tutoyées, prêtes à afficher), `etat(e,tMs)` (pure : population logistique selon température et nutriments, mort si trop chaud ou froid), `ranger/sortir/liste/supprimer/surChangement` (tiroir commun, `localStorage` clé `voyages.echantillons`, repli mémoire), `exporter/importer` (texte JSON).

## Règles portées par `compatible`
- droit : pas de plot ni de grille ; sans lamelle = flou ; coupe ou écrasement > 30 µm = trouble ; boîte trop haute.
- stéréo : tout objet posé, sauf plot/grille.
- inversé : boîtes et flacons (une lame passe, dégradé) ; vivant sous 30 °C ralenti.
- MEB : plot ; vivant = détruit par le vide ; biologique sans fixation ou sans séchage = détruit ; sans or = charge 0,8.
- MET : grille + coupe ≤ 0,2 µm obligatoires, sinon impossible.

## Contrat `scene` (produit par `MCSCENES`, lu par les appareils)
Voir `voyages/briques/microcosmes/` (`mc-scenes.js`). Résumé dans le CONTRAT de l'atelier.
