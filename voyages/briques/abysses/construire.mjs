// Assemble abysses-autonome.html : la page, les feuilles de style et tous les scripts en ligne (aucune requête réseau).
// L'ordre des scripts est celui de index.html (une seule source de vérité).
// Usage : node construire.mjs   (depuis ce dossier)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url));
const lire = (f) => readFileSync(join(ICI, f), 'utf8');
const SCRIPT = /^<script src="([^"]+)"><\/script>\n?/gm;
const STYLE = /^<link rel="stylesheet" href="([^"]+)">\n?/gm;

export const SCRIPTS = [...lire('index.html').matchAll(SCRIPT)].map((m) => m[1]);
export const STYLES = [...lire('index.html').matchAll(STYLE)].map((m) => m[1]);

export function assembler() {
  let page = lire('index.html');
  page = page.replace(STYLE, () => ''); // les feuilles passent dans un seul <style>, à la place du premier lien
  const styles = STYLES.map((f) => lire(f).replace(/<\/style/gi, '<\\/style')).join('\n');
  page = page.replace('</head>', () => '<style>\n' + styles + '\n</style>\n</head>');
  page = page.replace(SCRIPT, () => '');
  const enLigne = SCRIPTS.map((f) => {
    const code = lire(f);
    if (code.includes('<!--')) throw new Error(f + ' contient « <!-- »');
    return `<script>/* ${f} */\n${code.replace(/<\/script/gi, '<\\/script')}\n</script>`;
  }).join('\n');
  page = page.replace('</body>', () => enLigne + '\n</body>');
  // Aucune ressource distante : ni src ni href vers http(s), ni @import, ni url(http…).
  if (/(src|href)="https?:|@import|url\(\s*["']?https?:/i.test(page)) throw new Error('référence réseau dans la page assemblée');
  return page;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const page = assembler();
  writeFileSync(join(ICI, 'abysses-autonome.html'), page);
  console.log('abysses-autonome.html', page.length, 'octets,', SCRIPTS.length, 'scripts,', STYLES.length, 'feuilles');
}
