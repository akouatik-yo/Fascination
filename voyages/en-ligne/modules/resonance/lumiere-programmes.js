/* Lumière — Programmes : les 18 spectacles, lus dans les données (lumiere-programmes-base.js, -un.js, -deux.js).
 *
 * Chaque spectacle devient une conduite (même format que la Conduite et la régie : tableaux = états complets, fondu, tenue,
 * style de transition, chorégraphie, effet de plateau) et garde l'interface d'origine des spectacles :
 *   plan()          → les appareils au départ (copie neuve),
 *   update(t, rigs) → écrit dans `rigs` l'état à l'instant t (fondus compris) et rend { cue, plume, gap, fall, density } ;
 *                     le tableau de rigs porte aussi `bpm`, `fall` et `density` (lus par le rendu : mouvement « au tempo »,
 *                     pyrotechnie), pour un hôte qui ne les recopierait pas dans l'image,
 *   layers(s)       → les couches de la musique de synthèse à l'instant s,
 *   conduite        → la conduite elle-même (à ouvrir dans la Conduite, à appeler depuis la régie ; `demo: true` : elle
 *                     se dessine dans la convention des spectacles, visée descendue et sources abaissées).
 */
Lumiere.definir('programmes', function (interne) {
const { PROFILE_MAP, makeParams, sequenceFrame, defaults, span, shortName } = interne.modele;
const DONNEES = [
  ...interne.programmesBase.SPECTACLES,
  ...interne.programmesUn.SPECTACLES,
  ...interne.programmesDeux.SPECTACLES,
];

// appareils complets (paramètres par défaut du profil, puis ceux du spectacle)
function appareils(d) {
  return d.appareils.map((a) => ({
    ...a,
    p: { ...makeParams(PROFILE_MAP[a.profileId]), ...a.p },
    label: shortName(a.profileId) + ' ' + a.id,
    enabled: true,
    mount: a.y > 470 ? 'ground' : 'hang',
    motion: 'still',
    rate: 0.38,
  }));
}
// conduite : chaque tableau devient un état complet (les appareils non cités gardent leur état de départ)
function conduite(d) {
  const base = appareils(d);
  const cues = d.tableaux.map((q, i) => {
    const rigs = base.map((a) => {
      const e = q.app[a.id];
      if (!e) return a;
      return { ...a, aimX: e.aimX ?? a.aimX, aimY: e.aimY ?? a.aimY, motion: e.motion || 'still', rate: e.rate ?? a.rate, p: { ...a.p, ...e.p } };
    });
    return {
      id: d.id + '-' + i, name: q.nom, hold: q.tenue, fade: q.fondu, style: q.style || 'smooth', fx: q.fx || 'none', speed: q.speed ?? 1,
      gain: q.gain ?? 1, fall: q.fall || 'none', density: q.density ?? 0.85, bpm: d.bpm, plume: q.plume || 0, gap: q.gap || 0,
      look: { id: d.id + '-l' + i, name: q.nom, room: d.room, haze: d.haze, groups: [], rigs },
    };
  });
  return { id: 'spectacle-' + d.id, name: d.name, cues, repeat: true, demo: true, music: d.id };
}
// couches de musique : points de bascule [t, valeur] → valeur à l'instant s
function couches(d) {
  const C = d.couches || {};
  const lire = (l, s) => { let v = l[0] ? l[0][1] : 0; for (const [t, x] of l) { if (t > s) break; v = x; } return v; };
  return (s) => {
    const o = {};
    for (const [k, l] of Object.entries(C)) { const v = lire(l, s); o[k] = k === 'energy' ? v : !!v; }
    return o;
  };
}
// le tableau courant à l'instant `at` (comme sequenceFrame)
function tableau(seq, at) {
  let time = at, i = 0;
  while (i < seq.cues.length - 1 && time >= span(seq.cues[i])) time -= span(seq.cues[i++]);
  return seq.cues[i];
}
function spectacle(d) {
  const seq = conduite(d);
  const opt = { ...defaults, quality: 'auto' };
  return {
    id: d.id, room: d.room, name: d.name, subtitle: d.subtitle, tagline: d.tagline, memorable: d.memorable,
    bpm: d.bpm, loop: d.loop, haze: d.haze, turbulence: d.turbulence ?? 0.75, style: d.style, second: !!d.second,
    conduite: seq,
    plan: () => appareils(d),
    layers: couches(d),
    update(t, rigs) {
      const T = ((t % d.loop) + d.loop) % d.loop;
      const image = sequenceFrame(seq, seq.cues[0].look, T, opt);
      // pendant un fondu croisé (motif ou gobo qui change), un appareil apparaît deux fois : on garde le plus lumineux
      const parId = new Map();
      for (const r of image.rigs) { const o = parId.get(r.id); if (!o || r.p.dim > o.p.dim) parId.set(r.id, r); }
      for (const r of rigs) {
        const s = parId.get(r.id);
        if (!s) { r.p.dim = 0; continue; }
        r.p = { ...s.p }; r.aimX = s.aimX; r.aimY = s.aimY; r.motion = s.motion; r.rate = s.rate;
      }
      const q = tableau(seq, T);
      rigs.bpm = d.bpm;
      rigs.fall = image.fall;
      rigs.density = image.density;
      return { cue: q.name.replace(/ · \d+$/, ''), plume: q.plume, gap: q.gap, fall: image.fall, density: image.density, bpm: d.bpm };
    },
  };
}
const SHOWS = DONNEES.map(spectacle);

return {
  SHOWS,
};
});
