# Le diable trop timide (`TI`)
On tourne la manivelle au doigt (les deux sens jouent) : la boîte à musique suit la vitesse du geste.
Doux : il s'enhardit (yeux, puis front et moufles, puis toute la tête qui rougit et se cache dans ses moufles) ; s'il
ose assez quand la chanson s'achève sans presser, il prend son souffle, bondit, salue et rentre à reculons.
Vite : il tremble ; brutal, ou un coup sur la boîte : il claque.
Il se souvient (`bonds`, par profil) : à chaque bond il ose plus tôt ; au sixième, c'est lui qui nous attend.

| fichier | rôle |
|---|---|
| `ti-monde.js` | manivelle, courage, états, mémoire, la chanson (originale) ; sans dessin |
| `ti-jeu.js` | jeu `JX` « timide » : boîte (marqueterie, émail, laiton ciselé), guéridon et bougie (`meuble`), bonhomme, jeu d'acteur aux ressorts, sons |

Vers la pièce : `JX.ouvrir('timide', hote, { pose, vue, decor, meuble:false })`, pose = dessus du guéridon (6,35 ; -4,75 ; 0,52 en
x est, y nord, z haut), cap 140, vue `diable`. La boîte est alors portée à 0,46 et tournée de 12° (`tourne`).
La boîte peinte dans la vue `diable` doit être retirée (son couvercle entrouvert dépasserait) ; le guéridon reste.

Essais : `node essais.mjs` ; `node banc.mjs dossier [l h]` ; `node construire.mjs` → `timide-autonome.html`.
