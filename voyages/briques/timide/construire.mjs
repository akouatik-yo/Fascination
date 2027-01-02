/* Une seule page qui marche sans réseau : node construire.mjs → timide-autonome.html */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ici = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(ici, 'index.html'), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (_, s) => {
  const f = join(ici, s); return existsSync(f) ? '<script>\n' + readFileSync(f, 'utf8').replace(/<\/script/g, '<\\/script') + '\n</script>' : '';
});
writeFileSync(join(ici, 'timide-autonome.html'), page);
console.log((page.length / 1024 | 0) + ' Kio');
