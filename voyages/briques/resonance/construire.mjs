// Assemble resonance-autonome.html : la page, les feuilles et tous les scripts en ligne (aucune requête réseau).
// La liste et l'ordre des scripts sont ceux de index.html (une seule source de vérité).
// Usage : node construire.mjs   (depuis ce dossier)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const lire = (f) => readFileSync(join(ICI, f), 'utf8');

// « </script » et « </style » ne doivent pas apparaître tels quels dans un bloc en ligne
const echapperScript = (t) => t.replace(/<\/script/gi, '<\\/script');
const echapperStyle = (t) => t.replace(/<\/style/gi, '<\\/style');

export function construire() {
  let page = lire('index.html');
  // 1. feuilles de style : celle de Résonance s'applique toujours ; celles de Lumière et de Sillage
  //    ne s'appliquent que quand un atelier est monté (attribut media basculé par resonance-interface.js)
  page = page.replace(/ *<link rel="stylesheet" href="([^"]+)"( media="not all")?( data-feuille="[^"]+")? \/>\n?/g, (_m, fichier, media, feuille) => {
    const attributs = (media || '') + (feuille || '');
    return `    <style${attributs}>\n${echapperStyle(lire(fichier))}\n    </style>\n`;
  });
  // 2. scripts : dans l'ordre de index.html, en ligne
  const scripts = [...page.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const enLigne = scripts.map((f) => `<script>/* ${f} */\n${echapperScript(lire(f))}\n</script>`).join('\n');
  page = page.replace(/ *<script src="[^"]+"><\/script>\n?/g, '').replace(/ *<!--[^]*?-->\n?/g, (c) => (c.includes('Résonance (Voyages') ? c : ''));
  page = page.replace('</body>', () => enLigne + '\n  </body>');
  return { page, scripts };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { page, scripts } = construire();
  writeFileSync(join(ICI, 'resonance-autonome.html'), page);
  console.log('resonance-autonome.html', page.length, 'octets,', scripts.length, 'scripts');
}
