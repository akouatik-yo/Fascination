/* La version longue du contrôle de la coquille : boucle vivante, les douze compositions, tous les plans du défilé.
   node voyages/briques/chaos/banc-long.mjs [390x844] [dossier-des-captures]   (en rendu logiciel : un bon quart d'heure) */
process.argv.push('--long');
await import('./banc.mjs');
