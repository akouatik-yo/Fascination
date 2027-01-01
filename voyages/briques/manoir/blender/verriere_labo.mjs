/* La pièce du laboratoire (brique paillasse) sortie en données, sans navigateur : ses bâtisseurs de solides marchent dans Node.
   node verriere_labo.mjs <dossier>   →  labo.json + labo.bin, lus par verriere_outils.py
   labo.json : { modeles: [{ cle, n, t, p, c, m, i }], poses: [{ id, modele, lot, cle, M:[12], v }], verres: [{ id, forme, profil, x, y, z, ry, ech, v }] } ; décalages en octets dans labo.bin.
   Repère du labo : centimètres, x à droite, y en haut, z vers le spectateur. p : positions f32×3, c : couleurs u8×4, m : matière u8×4 (brille, lueur, souple, motif), i : indices u32. */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url';
const P = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../paillasse/'), D = process.argv[2] || '.', g = globalThis; g.window = g; g.self = g;
const L = ['../refuge/vendor/three.min.js', '../grenier/gr-forme.js', 'pc-base.js', 'pc-plan.js', 'pc-piece.js', 'pc-decor-bois.js', 'pc-murs.js', 'pc-decor-objets.js', 'pc-mac-paillasse.js', 'pc-mac-etuve.js', 'pc-verres.js', 'pc-table-optique.js', 'pc-decor-cuisine.js', 'pc-mac-optique.js', 'pc-mac-electron.js', 'pc-mac-optique2.js', 'pc-fou-matieres.js', 'pc-fou-decor.js', 'pc-fou-machines.js'];
for (const f of L) vm.runInThisContext(fs.readFileSync(path.join(P, f), 'utf8'), { filename: f });
const PL = PC.PLAN, B = [], modeles = [], poses = [], cache = new Map(); let o = 0;
const verser = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), q = o; B.push(b); o += b.length; if (o % 4) { const r = 4 - o % 4; B.push(Buffer.alloc(r)); o += r; } return q; };
const garder = (cle, s, couleurs) => { if (cache.has(cle)) return; cache.set(cle, 1); const G = s.geometrie, c = new Uint8Array(G.couleur); const n = G.position.length / 3;
  if (couleurs) for (let i = 0; i < n; i++) { const k = c[i * 4 + 3]; if (k && couleurs[k - 1]) { const h = parseInt(couleurs[k - 1].slice(1), 16), t = c[i * 4] / 128; c[i * 4] = Math.min(255, (h >> 16 & 255) * t); c[i * 4 + 1] = Math.min(255, (h >> 8 & 255) * t); c[i * 4 + 2] = Math.min(255, (h & 255) * t); } }
  modeles.push({ cle, n, t: G.index.length / 3, p: verser(G.position), c: verser(c), m: verser(G.matiere), i: verser(G.index), boite: s.boite }); };
const poser = (p, cle, M) => poses.push({ id: p.id, modele: p.modele, lot: p.lot, cle, M, v: p.v || 0 });
{ const f = GR.forme(); PL.enveloppe(f); garder('enveloppe', f.fin()); poses.push({ id: 'enveloppe', modele: 'enveloppe', lot: 'enveloppe', cle: 'enveloppe', M: GR.matrice({}), v: 0 }); }
const verres = [], MACHINE = { 'm-droit': 'pc-droit', 'm-inverse': 'pc-inverse', 'm-loupe': 'pc-loupe', 'm-meb': 'pc-meb', 'm-met': 'pc-met', 'm-etuve': 'pc-etuve' };      // les vraies machines (celles que l'on manipule), pas leurs doublures
const passe = (L) => { for (const p of L) { const m = PL.modeles[p.modele] || { forme: '', couleurs: ['#ffffff'] }; if (/^verre/.test(m.forme)) { verres.push({ id: p.id, lot: p.lot, forme: p.modele.slice(2), profil: PL.profilVerre(p.modele.slice(2)), x: p.x, y: p.y, z: p.z, ry: p.ry || 0, ech: p.ech || 1, v: p.v || 0 }); continue; }
  const M4 = GR.matrice({ x: p.x, y: p.y, z: p.z, ry: p.ry, rx: p.rx, rz: p.rz, ech: p.ech }), id = MACHINE[p.modele] || (GR.modeles['pc-' + p.modele] ? 'pc-' + p.modele : GR.modeles[p.modele] ? p.modele : null);
  if ((MACHINE[p.modele] || !(PC.decor && PC.decor[p.modele])) && id) { const d = GR.modeles[id], co = d.couleurs && Array.isArray(d.couleurs[0]) ? d.couleurs[(p.v || 0) % d.couleurs.length] : d.couleurs; garder(id, GR.solide(id), co); poser(p, id, M4);
    for (const n in d.parties || {}) (d.parties[n].poses || [{}]).forEach((q) => { const k = id + '/' + n; garder(k, GR.solide(id, n), co); poser(p, k, GR.composer(M4, GR.matrice(q))); }); continue; }
  const v = (PC.decor[p.modele] ? p.v : p.v % Math.max(1, m.couleurs.length)) || 0, cle = p.modele + '|' + v; if (!cache.has(cle)) { const f = GR.forme(); try { if (PC.decor[p.modele]) PC.decor[p.modele](f, v); else PL.ebauche(f, p.modele, v); } catch (e) { console.log('manque', p.modele, e.message); continue; } garder(cle, f.fin()); } poser(p, cle, M4); } };
passe(PL.poses.filter((p) => !/^peint/.test(p.lot)));
/* les modèles du catalogue qui ne sont pas dans la pièce : en réserve, sans place */
{ const a = poses.length, deja = new Set(poses.map((p) => p.modele)); passe(Object.keys(PL.modeles).filter((k) => !deja.has(k) && !/^verre/.test(PL.modeles[k].forme)).map((k) => ({ id: 'r-' + k, modele: k, lot: 'reserve', x: 0, y: 0, z: 0, v: 0 }))); console.log('en réserve', poses.slice(a).map((p) => p.modele).join(' ')); }
fs.writeFileSync(path.join(D, 'labo.bin'), Buffer.concat(B)); fs.writeFileSync(path.join(D, 'labo.json'), JSON.stringify({ motifs: GR.MOTIFS, modeles, poses, verres, liquides: PL.liquides, ilot: PL.ilot.ry }));
console.log(modeles.length, 'modèles', poses.length, 'poses', verres.length, 'verres', modeles.reduce((s, m) => s + m.t, 0), 'triangles de modèles', (o / 1048576).toFixed(1), 'Mo');
