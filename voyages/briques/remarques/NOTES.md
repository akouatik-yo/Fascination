# Remarques (brique `remarques`) : notes utiles

- **Hôte** : `REMARQUES.installer({ version, ou(), viser(x, y), capturer(), menu, joindre(), pause(oui), anciennes })`. Le domaine : `../domaine/dm-remarques.js`
  (lancer de rayon, noms, modules déplacés, reprise de l'ancien carnet). Dans l'application, le bouton n'est montré que dans le domaine (`bt-domaine.js`).
  Ajouter la brique à un module : la charger, installer avec `ou` ; le reste a un défaut.
- **Image** : `composer()` redessine canevas, fonds (dégradés compris), images, SVG et textes, sans les habillages de la brique. Un canevas WebGL sans
  `preserveDrawingBuffer` relu tard est noir : l'hôte redessine juste avant (`capturer`), ou la brique recopie au dessin suivant (`attendre: true`).
  Un canevas WebGL fixe dont l'hôte ne passe pas `capturer` restera vide. Les `::before`/`::after` et les rotations CSS ne sont pas reproduits.
  Coût en rendu logiciel : 0,2 à 0,3 s, lancé 30 ms après la pose du doigt.
- **Gestes** : durées mesurées à l'heure des événements (`timeStamp`) : un appareil occupé ne change pas un toucher en appui long.
- **Micro** : on n'enregistre au doigt tenu que si l'autorisation est déjà là (`permissions.query`, sinon souvenir `vy-rm-micro`) : la demande de l'appareil
  ne coupe jamais un geste. Un refus vaut pour la séance, même si `permissions.query` continue de dire « prompt ».
- **Page claude.ai** : à publier avec les capacités `microphone`, `downloads`, `db` et `assets`. Autoriser le micro recharge la page.
  `downloads` exige une confirmation : à dix remarques, c'est un bandeau, pas un fichier automatique.
- **Envoi à l'atelier** : collection `remarques`, un document par remarque (identifiant au hasard), images en `assets`, son en base64 ; plus un document
  `genre: 'joint'` s'il y a des modules déplacés.
- **Lire un fichier** : `../../outils/remarques.py`.
- Avec le journal d'essai (`VOYAGES_JOURNAL=1`), sa pastille orange existe encore à côté : à retirer quand la brique remplacera le journal.
