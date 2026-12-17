// Assemble le fichier autonome d'une brique : chaque <script src="…"> de index.html
// est mis en ligne, « </script » est échappé, aucune référence externe ne doit rester.
// Usage : node voyages/outils/assembler.js <dossier-de-la-brique> [fichier-de-sortie]
// Exemple : node voyages/outils/assembler.js voyages/briques/artifice
// Sortie par défaut : <dossier>/<nom>-autonome.html (artifice, feu, sable).
// La lampe a son propre script (construire-wasm.sh) ; nimbus et asteria ont construire.mjs.
const fs = require('fs'), path = require('path');
const D = path.resolve(process.argv[2] || '.');
const nom = path.basename(D);
const sortie = process.argv[3] ? path.resolve(process.argv[3]) : path.join(D, nom + '-autonome.html');
let html = fs.readFileSync(path.join(D, 'index.html'), 'utf8');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, f) => {
  const src = fs.readFileSync(path.join(D, f), 'utf8').replace(/<\/script/gi, '<\\/script');
  return '<script>/* ' + f + ' */\n' + src + '\n</script>';
});
if (/<script src=/.test(html) || /href="http/.test(html) || /src="http/.test(html)) throw new Error('référence externe restante');
fs.writeFileSync(sortie, html);
console.log(path.basename(sortie), (Buffer.byteLength(html) / 1024).toFixed(0), 'Ko');
