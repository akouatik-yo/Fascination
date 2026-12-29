# Profils — contrat (29/12/2026). Il fait foi pour tous.
Demande du commanditaire : plusieurs utilisateurs sur le même appareil ; profil, avatar à composer, sauvegarde de la progression, affichage de ce que chacun a fabriqué, tableau des succès (taux d'achèvement de chaque module). Public : tous les âges, enfants compris. Hors ligne, aucun compte, rien n'est envoyé.

## Ses choix
1. **Entrée : le registre des visiteurs**, grand livre ouvert sur le comptoir de la grande salle. Plusieurs profils : il s'ouvre au lancement, on touche son portrait. Un seul : on entre directement.
2. **Avatar : curieux personnages**, portrait peint dans un cadre, par pièces (tête humaine, hibou, scaphandre, théière, renard, galet aux yeux collés… puis coiffe, lunettes, habit, couleurs, cadre).
3. **Créations : un cabinet par profil**, mais pour l'instant « juste une pièce très simple, toute grise, avec juste les structures indispensables » : elle sera refaite avec l'architecture de la boutique. Ne pas la décorer.
4. **Achèvement = ce qu'on a découvert** : lieux, gestes, niveaux, choses fabriquées. 100 % veut dire « j'ai tout vu ».
5. **Succès** : pourcentages, médailles absurdes (certaines surprises), ce qu'il reste à voir (silhouettes et indice discret), journal de voyage (dates marquantes, temps passé), records.
6. **Entre profils** : on peut VISITER le profil d'un autre (portrait, médailles, cabinet), sans rien changer. Aucun classement.
7. **Protection** : suppression seulement (recopier le nom ; récupérable 30 jours). Aucun mot de passe.
8. **Transfert** : un fichier à emporter, à ouvrir sur l'autre appareil.

## Principe : les modules ne changent pas
- **Échange au changement de profil.** Les clés `localStorage` gardent leur nom. Quand on change de profil (dans la boutique, aucun module ouvert), les clés du sortant sont mises de côté dans IndexedDB (`voyages-profils`), celles de l'entrant remises. En deux temps, avec un témoin `voyages.profils.echange` : une coupure au milieu se reprend ou s'annule au lancement, sans rien perdre. Raison : la place de `localStorage` est limitée et commune.
- **Clés de l'APPAREIL, jamais échangées** : qualité (`*:qualite:*`, `*:qualite2:*`, `ro-finesse*`), `voyages-journal*`, `voyages.autorisations.*`, mesures (`*mesure*`, `*banc*`), `voyages.profils.*`. La liste est dans `pf-noyau.js`, à compléter en lisant chaque module.
- **IndexedDB** : `pf-garde.js`, chargé en tout premier dans chaque page, suffixe le nom des bases de créations par le profil courant (`voyages-coffre@<id>`), sauf pour le premier profil (nom nu, donc rien à déplacer). Bases communes à l'appareil : journal, `voyages-profils`, caches de sons.
- **Le premier profil reçoit tout ce qui existe déjà.** Créé en silence au premier lancement sous le nom « Visiteur », sans rien demander ; le registre invite à signer.
- Sans IndexedDB : un seul profil, tout marche comme avant. Aucune erreur ne doit jamais empêcher un module de s'ouvrir.
- Pendant une série du robot d'essai (`voyages-journal:*` en cours) : rien n'est enregistré dans le profil.

## Fichiers (`briques/profils/`)
| Fichier | Rôle | Chargé par |
|---|---|---|
| `pf-garde.js` | suffixe des bases, minuscule, synchrone, jamais d'exception | toutes les pages, en premier |
| `pf-noyau.js` | global `PF` : profils, échange, découvertes, médailles, records, journal, créations, fichier | boutique |
| `pf-suivi.js` | global `PF` version module : enregistre `PF.module`, lance `suivre` | chaque module, en dernier |
| `modules/<id>.js` | la liste de chaque module (une seule par module) | boutique (toutes) et le module (la sienne) |
| `pf-avatar.js`, `pf-registre.js`, `pf-profil.js`, `pf-cabinet.js`, `profils.css` | l'interface | boutique |
L'assembleur (`outils/app/assembler-app.mjs`) les pose, comme il fait déjà pour le journal d'essai, mais toujours. En développement, `boutique/index.html` les charge ; les pages seules (`*-autonome.html`) n'en ont pas.

## La liste d'un module
```js
PF.module('fracas', {
  nom: 'Fracas !',
  decouvertes: [ { id: 'ch1-3', nom: 'Un accident', groupe: 'La fête', indice: 'Troisième case de la fête', poids: 1 } ],   // 6 à 25 lignes, ou plus si ce sont de vrais niveaux
  medailles:   [ { id: 'tartine', nom: 'Biscotte', texte: 'A raté la tartine neuf fois de suite.', secret: true } ],          // 2 à 4 par module
  records:     [ { id: 'armageddon', nom: 'Meilleur score d’Armageddon', unite: 'points', sens: 'plus' } ],                  // 0 à 2, seulement s'ils ont un sens
  deja(S, lire) {},        // dans la boutique : déduit ce qui est déjà fait des sauvegardes du module. lire(cle) → valeur JSON ou texte. Appelle S.vu / S.record
  async creations(lire, coffre) { return []; },   // dans la boutique : [{ cle, nom, genre: 'image' | 'objet' | 'son', vignette, date, ouvrir }]
  suivre(S) {},            // dans la page du module, une fois prête
});
```
Outils de `S` : `S.vu(id)`, `S.medaille(id)`, `S.record(id, valeur)`, `S.compter(id, n = 1)` → total gardé, `S.chaque(ms, fn)` (interroge l'état, au moins 700 ms, arrêté page cachée), `S.espionner(objet, 'methode', apres)`, `S.touche(selecteur, fn)`, `S.stock(prefixe, fn)` (appelé quand le module écrit une clé), `S.demande` (créations : la `cle` à rouvrir, sinon null ; c'est toujours la `cle`, le champ `ouvrir` d'une création n'est qu'un complément facultatif, reçu dans `S.complement`), `S.fini()` (demande traitée). Tout est protégé : une erreur dans une liste ne touche pas le module.
**Règle** : ne modifier un module que s'il n'existe aucun moyen d'observer (une ligne, notée dans son NOTES.md). `suivre` ne coûte rien à l'image : pas de travail par image, pas de relecture de la carte.
Les annonces des modules passent par `localStorage['voyages.profils.fil']` (tableau court), ramassé par la boutique au retour ; pastille discrète « Découvert » facultative : NON pour l'instant.

## API de `PF` dans la boutique
`await PF.pret` ; `PF.liste()` → `[{ id, nom, avatar, cree, vuLe, resume }]` ; `PF.courant()` ; `await PF.creer(nom, avatar)` ; `await PF.entrer(id)` (échange, puis la boutique se recharge) ; `await PF.modifier(id, { nom, avatar })` ; `await PF.jeter(id, nomRecopie)`, `PF.corbeille()`, `await PF.reprendre(id)` ; `await PF.bilan(id)` → `{ total, modules: { fracas: { part, vus: { id: date }, temps, visites, records } }, medailles: { 'fracas/tartine': date }, journal: [{ quand, quoi, module, id }] }` ; `await PF.creations(id)` ; `PF.rouvrir(creation)` (envoie `creation.cle` au module, et `ouvrir` en complément s'il y en a un) ; `await PF.emporter(id)` (fichier, par `SOCLE.exporter`) ; `await PF.accueillir(fichier)` (toujours un profil de plus, jamais d'écrasement) ; `PF.definitions` ; `PF.surChange(fn)` ; `PF.ouvertModule(id)`, `PF.fermeModule(id)`.
`bilan` et `creations` d'un AUTRE profil se lisent dans son résumé gardé, sans échange.
Total général = moyenne des parts des modules (tous de même poids).
**Avatar** (données) : `{ tete, coiffe, lunettes, habit, cadre, fond, teintes: { habit, coiffe, fond } }`, identifiants de pièces ; `PF.avatar.peindre(canvas, avatar)` et `PF.avatar.image(avatar, taille)`.

## Ton et sécurité
Phrases courtes, drôles sans moquer l'enfant ; aucun score imposé, aucune pression (pas de série quotidienne, pas de « reviens demain »). Pas de données personnelles demandées : un surnom suffit, 16 lettres. Le nom n'est jamais écrit dans les journaux d'essai. Accessibilité : cibles d'au moins 44 px, lisible en 844×390.
