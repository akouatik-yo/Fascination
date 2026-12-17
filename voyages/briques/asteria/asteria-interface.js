/* Astéria — l'interface : bandeau, poste de pilotage, console, atlas, plan de vol, instruments, carnet.
   Réécrite sans React ni Tailwind : un petit moteur d'interface (h, rendre) compare l'arbre décrit à chaque mise à jour
   avec le précédent et ne touche qu'aux nœuds qui changent, comme le faisait la bibliothèque du module reçu.
   Les composants gardent la forme de ceux du module reçu (noms de variables locales du paquet minifié).
   État : etat.t (état du moteur, envoyé au plus 8 fois par seconde), etat.n (panneau ouvert : "map", "tools",
   "about"), etat.l (contemplation), etat.o (onglet de l'atlas), etat.g (plein écran), etat.O (pas de WebGL 2),
   etat.b (instant du voyage à reprendre). */
// ── petit moteur d'interface (écrit pour Voyages, remplace React)
// h(type, props) décrit un nœud ; props.children porte les enfants (comme dans le module reçu) ;
// un type fonction est un composant appelé tout de suite ; Fragment rend ses enfants à plat.
// rendre(arbre, conteneur) compare avec l'arbre précédent et ne modifie que ce qui change
// (enfants appariés par clé, sinon par rang et par type).
const Fragment = (props) => props.children;
const SVG_NS = "http://www.w3.org/2000/svg";
const BALISES_SVG = new Set(["svg", "path", "circle", "ellipse", "rect", "line", "polyline", "polygon", "g"]);
function h(type, props) {
  props = props || {};
  if (typeof type === "function") return type(props);
  return { type, props, key: props.key };
}
function aplatir(enfants, sortie = []) {
  if (Array.isArray(enfants)) for (const e of enfants) aplatir(e, sortie);
  else if (
    enfants === null ||
    enfants === undefined ||
    enfants === false ||
    enfants === true ||
    enfants === ""
  );
  else if (typeof enfants === "object") sortie.push(enfants);
  else sortie.push({ type: "#texte", texte: String(enfants) });
  return sortie;
}
function nomEvenement(prop, el) {
  const nom = prop.slice(2).toLowerCase();
  if (nom === "change") return el.tagName === "SELECT" ? "change" : "input";
  return nom;
}
function poserPropriete(el, cle, ancien, valeur, svg) {
  if (cle === "children" || cle === "key" || cle === "value") return;
  if (cle.startsWith("on") && cle.length > 2 && cle[2] === cle[2].toUpperCase()) {
    const ev = nomEvenement(cle, el);
    el._ecouteurs = el._ecouteurs || {};
    if (!el._ecouteurs[ev]) el.addEventListener(ev, (e) => el._ecouteurs[ev] && el._ecouteurs[ev](e));
    el._ecouteurs[ev] = valeur;
    return;
  }
  if (cle === "style") {
    const a = ancien || {},
      n = valeur || {};
    for (const k in a) if (!(k in n)) el.style[k] = "";
    for (const k in n)
      if (a[k] !== n[k]) el.style[k] = typeof n[k] === "number" && k !== "opacity" ? n[k] + "px" : n[k];
    return;
  }
  if (ancien === valeur) return;
  let attr = cle === "className" ? "class" : cle;
  if (svg && attr !== "viewBox" && /[A-Z]/.test(attr))
    attr = attr.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
  if (cle === "disabled" || cle === "checked") {
    el[cle] = !!valeur;
    return;
  }
  if (valeur === undefined || valeur === null || valeur === false) el.removeAttribute(attr);
  else el.setAttribute(attr, valeur === true ? "" : valeur);
}
function creerNoeud(v, svg) {
  if (v.type === "#texte") return (v.el = document.createTextNode(v.texte));
  svg = svg || BALISES_SVG.has(v.type);
  const el = (v.el = svg ? document.createElementNS(SVG_NS, v.type) : document.createElement(v.type));
  for (const k in v.props) poserPropriete(el, k, undefined, v.props[k], svg);
  v.enfants = aplatir(v.props.children);
  for (const e of v.enfants) el.appendChild(creerNoeud(e, svg && v.type !== "foreignObject"));
  poserValeur(el, undefined, v.props);
  return el;
}
function poserValeur(el, ancien, props) {
  if (!("value" in props)) return;
  const val = props.value === undefined || props.value === null ? "" : String(props.value);
  if (el.value !== val) el.value = val;
}
function memeNature(a, b) {
  return a.type === b.type && a.key === b.key;
}
function maj(ancien, v, svg) {
  if (v.type === "#texte") {
    v.el = ancien.el;
    if (ancien.texte !== v.texte) v.el.nodeValue = v.texte;
    return v.el;
  }
  svg = svg || BALISES_SVG.has(v.type);
  const el = (v.el = ancien.el);
  const a = ancien.props,
    n = v.props;
  for (const k in a)
    if (!(k in n) && k !== "children" && k !== "key") poserPropriete(el, k, a[k], undefined, svg);
  for (const k in n) poserPropriete(el, k, a[k], n[k], svg);
  majEnfants(el, ancien.enfants || [], (v.enfants = aplatir(n.children)), svg);
  poserValeur(el, a, n);
  return el;
}
function majEnfants(parent, anciens, nouveaux, svg) {
  const parCle = new Map(),
    libres = [];
  anciens.forEach((a) =>
    a.key !== undefined && a.key !== null ? parCle.set(a.type + "|" + a.key, a) : libres.push(a),
  );
  const pris = new Set();
  const noeuds = nouveaux.map((v, i) => {
    let a = null;
    if (v.key !== undefined && v.key !== null) a = parCle.get(v.type + "|" + v.key) || null;
    else {
      const rang = nouveaux.slice(0, i).filter((x) => x.key === undefined || x.key === null).length;
      const cand = libres[rang];
      if (cand && cand.type === v.type) a = cand;
    }
    if (a && !pris.has(a)) {
      pris.add(a);
      return maj(a, v, svg);
    }
    return creerNoeud(v, svg);
  });
  for (const a of anciens) if (!pris.has(a) && a.el && a.el.parentNode === parent) parent.removeChild(a.el);
  noeuds.forEach((n, i) => {
    if (parent.childNodes[i] !== n) parent.insertBefore(n, parent.childNodes[i] || null);
  });
}
function rendre(arbre, conteneur) {
  const nouveaux = aplatir(arbre);
  majEnfants(conteneur, conteneur._arbre || [], nouveaux, false);
  conteneur._arbre = nouveaux;
}

// Icônes : tracés de Lucide (licence ISC, voir LICENCE-lucide-ISC.txt), dessinés en SVG sans bibliothèque.
const TRACES_ICONES = {
  "audio-lines": [
    ["path", { d: "M2 10v3" }],
    ["path", { d: "M6 6v11" }],
    ["path", { d: "M10 3v18" }],
    ["path", { d: "M14 8v7" }],
    ["path", { d: "M18 5v13" }],
    ["path", { d: "M22 10v3" }],
  ],
  "book-open": [
    ["path", { d: "M12 5v16" }],
    [
      "path",
      {
        d: "M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z",
      },
    ],
  ],
  "calendar-days": [
    ["path", { d: "M8 2v3" }],
    ["path", { d: "M16 2v3" }],
    ["rect", { x: "3", y: "3", width: "18", height: "18", rx: "2" }],
    ["path", { d: "M3 9h18" }],
    ["path", { d: "M8 13h.01" }],
    ["path", { d: "M12 13h.01" }],
    ["path", { d: "M16 13h.01" }],
    ["path", { d: "M8 17h.01" }],
    ["path", { d: "M12 17h.01" }],
    ["path", { d: "M16 17h.01" }],
  ],
  "chevron-left": [["path", { d: "m15 18-6-6 6-6" }]],
  "chevron-right": [["path", { d: "m9 18 6-6-6-6" }]],
  crosshair: [
    ["circle", { cx: "12", cy: "12", r: "10" }],
    ["line", { x1: "22", x2: "18", y1: "12", y2: "12" }],
    ["line", { x1: "6", x2: "2", y1: "12", y2: "12" }],
    ["line", { x1: "12", x2: "12", y1: "6", y2: "2" }],
    ["line", { x1: "12", x2: "12", y1: "22", y2: "18" }],
  ],
  "eye-off": [
    [
      "path",
      { d: "M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49" },
    ],
    ["path", { d: "M14.084 14.158a3 3 0 0 1-4.242-4.242" }],
    [
      "path",
      { d: "M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" },
    ],
    ["path", { d: "m2 2 20 20" }],
  ],
  eye: [
    [
      "path",
      {
        d: "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",
      },
    ],
    ["circle", { cx: "12", cy: "12", r: "3" }],
  ],
  maximize: [
    ["path", { d: "M8 3H5a2 2 0 0 0-2 2v3" }],
    ["path", { d: "M21 8V5a2 2 0 0 0-2-2h-3" }],
    ["path", { d: "M3 16v3a2 2 0 0 0 2 2h3" }],
    ["path", { d: "M16 21h3a2 2 0 0 0 2-2v-3" }],
  ],
  minimize: [
    ["path", { d: "M8 3v3a2 2 0 0 1-2 2H3" }],
    ["path", { d: "M21 8h-3a2 2 0 0 1-2-2V3" }],
    ["path", { d: "M3 16h3a2 2 0 0 1 2 2v3" }],
    ["path", { d: "M16 21v-3a2 2 0 0 1 2-2h3" }],
  ],
  navigation: [
    [
      "path",
      {
        d: "M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z",
      },
    ],
  ],
  orbit: [
    ["path", { d: "M20.341 6.484A10 10 0 0 1 10.266 21.85" }],
    ["path", { d: "M3.659 17.516A10 10 0 0 1 13.74 2.152" }],
    ["circle", { cx: "12", cy: "12", r: "3" }],
    ["circle", { cx: "19", cy: "5", r: "2" }],
    ["circle", { cx: "5", cy: "19", r: "2" }],
  ],
  pause: [
    ["rect", { x: "14", y: "3", width: "5", height: "18", rx: "1" }],
    ["rect", { x: "5", y: "3", width: "5", height: "18", rx: "1" }],
  ],
  play: [
    ["path", { d: "M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z" }],
  ],
  "rotate-ccw": [
    ["path", { d: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" }],
    ["path", { d: "M3 3v5h5" }],
  ],
  "sliders-horizontal": [
    ["path", { d: "M10 5H3" }],
    ["path", { d: "M12 19H3" }],
    ["path", { d: "M14 3v4" }],
    ["path", { d: "M16 17v4" }],
    ["path", { d: "M21 12h-9" }],
    ["path", { d: "M21 19h-5" }],
    ["path", { d: "M21 5h-7" }],
    ["path", { d: "M8 10v4" }],
    ["path", { d: "M8 12H3" }],
  ],
  "volume-x": [
    [
      "path",
      {
        d: "M11 4.702a.7.7 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.7.7 0 0 0 11 19.298z",
      },
    ],
    ["path", { d: "m16.5 14.5 5-5" }],
    ["path", { d: "m16.5 9.5 5 5" }],
  ],
  x: [
    ["path", { d: "M18 6 6 18" }],
    ["path", { d: "m6 6 12 12" }],
  ],
  zap: [
    [
      "path",
      {
        d: "M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z",
      },
    ],
  ],
};
const ICONES_UI = {};
for (const nom of Object.keys(TRACES_ICONES))
  ICONES_UI[nom] = (props) =>
    h("svg", {
      xmlns: "http://www.w3.org/2000/svg",
      width: 24,
      height: 24,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": 2,
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      className: ["lucide", "lucide-" + nom, ...String(props.className || "").split(" ")]
        .filter(Boolean)
        .join(" "),
      "aria-hidden": "true",
      children: TRACES_ICONES[nom].map(([tag, attrs]) => h(tag, attrs)),
    });

// ── données de l'interface
const TEXTE_SOURCES = `Astéria II • Images et adaptations
Cartes des planètes, de la Lune et du Soleil • Solar System Scope, CC BY 4.0 • https://www.solarsystemscope.com/textures/
Andromède • NASA/JPL-Caltech • GALEX • https://www.jpl.nasa.gov/images/pia15416-andromeda/
ESA/Hubble • CC BY 4.0 • https://creativecommons.org/licenses/by/4.0/
Les originaux ont été rééchantillonnés et recomposés dans des volumes artistiques. La profondeur, les mouvements, les palettes et la lumière sont interprétés.
m51 • NASA , ESA , S. Beckwith ( STScI ), and The Hubble Heritage Team ( STScI / AURA ) • https://esahubble.org/images/heic0506a/
m104 • NASA / ESA and The Hubble Heritage Team ( STScI / AURA ) • https://esahubble.org/images/opo0328a/
m13 • NASA, ESA, and the Hubble Heritage Team (STScI/AURA) • https://esahubble.org/images/opo0840a/
pillars • NASA , ESA/Hubble and the Hubble Heritage Team • https://esahubble.org/images/heic1501a/
butterfly • NASA, ESA and the Hubble SM4 ERO Team • https://esahubble.org/images/heic0910h/
bubble • NASA, ESA, Hubble Heritage Team • https://esahubble.org/images/heic1608a/
lagoon • NASA, ESA, STScI • https://esahubble.org/images/heic1808a/
tarantula • NASA, ESA • https://esahubble.org/images/heic1105a/
orion2 • NASA , ESA , M. Robberto ( Space Telescope Science Institute / ESA ) and the Hubble Space Telescope Orion Treasury Project Team • https://esahubble.org/images/heic0601a/
cluster • NASA, ESA and the Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration • https://esahubble.org/images/heic0715a/

ASTÉRIA   /   Carnet

Le cadre en laiton du poste de pilotage est une illustration originale générée pour Astéria II. La toile cosmique et Halley sont des compositions procédurales. Les galaxies nommées et M13 utilisent les observations créditées ci-dessus. Les douze textures de ciel et de gaz proviennent des archives. Ce sont des illustrations générées. Les distances, tailles, couleurs et durées sont recomposées pour le voyage. Les relevés et leurs limites sont schématiques. Les systèmes utilisent Astronomy Engine (Don Cross, github.com/cosinekitty/astronomy) et des orbites simplifiées. Nyx et les sauts hyperspatiaux relèvent de la fiction.

Références : Toomre & Toomre (1972), James et al. (2015), disques de Novikov-Thorne, Planck, Cosmicflows-4, 2MRS, SDSS, BOSS et 2dFGRS. Inspirations techniques conservées : camera-controls de Yomotsu, Howler.js et Tone.js. Étude complémentaire : UnrealBloomPass de Three.js et webgl-noise d’Ashima / Gustavson. La composition utilise un filtre lumineux court, un mélange progressif à deux cibles et un bruit Simplex sur le processeur. Synthèse Web Audio locale.

Bibliothèques open source livrées

| Paquet | Source | Version | Licence | Rôle |
|---|---|---|---|---|
| \`three\` | github.com/mrdoob/three.js | \`0.187.0\` | MIT | Rendu WebGL, caméras 3D, \`BufferGeometry\`, \`ShaderMaterial\` GLSL |
| \`astronomy-engine\` | github.com/cosinekitty/astronomy | \`2.1.19\` | MIT | Positions du Soleil, des planètes et des lunes |
| \`simplex-noise\` (extrait) | github.com/jwagner/simplex-noise.js | \`4.0.3\` | MIT | Bruit Simplex 3D déterministe (filaments cosmiques, nuages irréguliers) |
| \`lucide\` (tracés d'icônes) | github.com/lucide-icons/lucide | \`1.91.0\` | ISC | Icônes vectorielles SVG de l'interface |


three
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.


simplex-noise
MIT License

Copyright (c) 2018 Jonas Wagner

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


lucide
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


/**
    @preserve

    Astronomy library for JavaScript (browser and Node.js).
    https://github.com/cosinekitty/astronomy

    MIT License

    Copyright (c) 2019-2023 Don Cross <cosinekitty@gmail.com>

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.

Pluton et Charon • Références complémentaires
NASA Science • https://science.nasa.gov/dwarf-planets/pluto/facts/
https://science.nasa.gov/dwarf-planets/pluto/moons/charon/
https://science.nasa.gov/asset/hubble/compass-and-scale-image-of-pluto/
`;
const CREDITS_PHOTOS = {
  m31: "GALEX · NASA / JPL-Caltech",
  m51: "Hubble · NASA / ESA · S. Beckwith et Hubble Heritage",
  m104: "Hubble · NASA / ESA · Hubble Heritage",
  m13: "Hubble · NASA / ESA · Hubble Heritage",
  pillars: "Hubble · NASA / ESA · Hubble Heritage",
  lagoon: "Hubble · NASA / ESA / STScI",
  butterfly: "Hubble · NASA / ESA · SM4 ERO",
  bubble: "Hubble · NASA / ESA · Hubble Heritage",
  cluster: "Hubble · NASA / ESA · Hubble Heritage",
  tarantula: "Hubble · NASA / ESA",
  orion2: "Hubble · NASA / ESA · M. Robberto et Orion Treasury",
};
const NOTES_PHOTOS = {
  pillars:
    "Les crêtes lumineuses bordent des colonnes de matière plus froide. Cherche les petites excroissances qui résistent encore à l’érosion par le rayonnement des jeunes étoiles.",
  lagoon:
    "Le rayonnement des étoiles creuse des cavités dans la poussière. Observe les parois sombres qui découpent les zones ionisées.",
  butterfly:
    "Une étoile en fin de vie a expulsé deux lobes de gaz de part et d’autre d’une bande sombre de poussière.",
  bubble:
    "Le vent d’une étoile massive comprime le gaz qui l’entoure. La bulle se développe plus facilement du côté où la matière est moins dense.",
  orion2:
    "Autour des étoiles du Trapèze, la lumière sculptée par les poussières révèle le relief de la nébuleuse. Compare avec la vue en émission d’Orion.",
  cluster: "Les jeunes étoiles massives du cœur de NGC 3603 ont dégagé une cavité dans leur nuage natal.",
  tarantula:
    "Dans le Grand Nuage de Magellan, les filaments de la Tarentule s’étendent autour de plusieurs générations d’étoiles.",
  web: "Regarde les espaces noirs entre les filaments. Les galaxies se rassemblent autour de ces grands vides. Pince la sphère pour traverser sa surface.",
  m31: "Deux petits compagnons entourent la grande spirale. Fais pivoter le disque pour les détacher de ses bras.",
  m51: "Suis le bras qui se déploie vers la petite galaxie. Leur rencontre déforme la spirale.",
  m104: "Incline la galaxie jusqu’à voir le disque presque de profil, devant le renflement central.",
  m13: "Des étoiles anciennes gravitent ensemble dans cet amas presque sphérique. Approche-toi pour séparer les étoiles du cœur.",
  halley: "La queue bleue suit le vent solaire. Les grains de poussière dessinent une traînée plus courbe.",
  eclipse: "La Lune passe devant le Soleil. Au moment où elle masque le disque, la couronne devient visible.",
  aurora:
    "Les particules chargées guidées vers les pôles excitent les gaz de la haute atmosphère. Glisse pour passer du côté nuit.",
  stars:
    "Change de famille pour comparer les couleurs. Les étoiles ont été ramenées à la même taille apparente.",
};
const VIGNETTES = {
  web: VIGNETTE_WEB,
  universe: VIGNETTE_UNIVERSE,
  survey: VIGNETTE_SURVEY,
  collision: VIGNETTE_COLLISION,
  tides: VIGNETTE_TIDES,
  m31: VIGNETTE_M31,
  m51: VIGNETTE_M51,
  m104: VIGNETTE_M104,
  m13: VIGNETTE_M13,
  cluster: VIGNETTE_CLUSTER,
  galaxies: VIGNETTE_GALAXIES,
  discs: VIGNETTE_DISCS,
  nebula: VIGNETTE_NEBULA,
  orion: VIGNETTE_ORION,
  orion2: VIGNETTE_ORION2,
  pillars: VIGNETTE_PILLARS,
  lagoon: VIGNETTE_LAGOON,
  butterfly: VIGNETTE_BUTTERFLY,
  bubble: VIGNETTE_BUBBLE,
  tarantula: VIGNETTE_TARANTULA,
  pleiades: VIGNETTE_PLEIADES,
  barnard68: VIGNETTE_BARNARD68,
  helix: VIGNETTE_HELIX,
  crab: VIGNETTE_CRAB,
  cloud: VIGNETTE_CLOUD,
  blackhole: VIGNETTE_BLACKHOLE,
  lens: VIGNETTE_LENS,
  pulsar: VIGNETTE_PULSAR,
  stars: VIGNETTE_STARS,
  lightspeed: VIGNETTE_LIGHTSPEED,
  warp: VIGNETTE_WARP,
  protoplanet: VIGNETTE_PROTOPLANET,
  fiction: VIGNETTE_FICTION,
  halley: VIGNETTE_HALLEY,
  solar: VIGNETTE_SOLAR,
  eclipse: VIGNETTE_ECLIPSE,
  aurora: VIGNETTE_AURORA,
};
const deuxChiffres = (c) => String(Math.floor(c)).padStart(2, "0");
const minutesSecondes = (c) => deuxChiffres(c / 60) + ":" + deuxChiffres(c % 60);
const destination = (c) => DESTINATIONS.find((t) => t.id === c);

const PanneauScene = ({ activeScene: c, telemetry: t, onCommand: A, zenMode: n }) => {
  if (n) return null;
  const p = ["orion", "pleiades", "barnard68", "helix", "crab"].includes(c);
  return h("div", {
    className: "legacy",
    children: [
      c === "universe" &&
        t.universe &&
        h("div", {
          className: "obs-glass rounded-2xl px-4 py-2.5 flex flex-col gap-2",
          children: [
            h("div", {
              className: "flex items-center gap-3",
              children: [
                h("span", {
                  className: "text-[10.5px] font-mono-tabular text-slate-300 shrink-0",
                  children: "2 Mpc",
                }),
                h("input", {
                  type: "range",
                  "aria-label": "Échelle de l'Univers observable",
                  min: 0,
                  max: 1,
                  step: 0.002,
                  value: t.universe.scaleLog,
                  onChange: (l) => A("scaleLog", parseFloat(l.target.value)),
                  className: "cosmos-slider flex-1",
                }),
                h("span", {
                  className: "text-[10.5px] font-mono-tabular text-sky-200 shrink-0",
                  children: "CMB",
                }),
              ],
            }),
            h("div", {
              className: "flex items-center justify-between gap-2 flex-wrap",
              children: [
                h("div", {
                  className: "flex items-center gap-1.5 flex-wrap",
                  children: [
                    { label: "Voie lactée", val: 0.03 },
                    { label: "Vierge", val: 0.25 },
                    { label: "Laniakea", val: 0.44 },
                    { label: "Filaments & Vides", val: 0.64 },
                    { label: "CMB Planck", val: 0.96 },
                  ].map((l) =>
                    h("button", {
                      onClick: () => A("scaleLog", l.val),
                      className:
                        "px-2.5 py-1 rounded-lg text-[11px] bg-white/5 hover:bg-white/15 active:scale-95 text-slate-200 border border-white/10 transition",
                      children: l.label,
                      key: l.label,
                    }),
                  ),
                }),
                h("button", {
                  onClick: () => A("showSurveys", !t.universe?.showSurveys),
                  className: `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] border transition active:scale-95 ${t.universe.showSurveys ? "bg-sky-400/20 border-sky-300/40 text-sky-100" : "bg-white/5 border-white/10 text-slate-400"}`,
                  children: [
                    t.universe.showSurveys
                      ? h(ICONES_UI["eye"], { className: "w-3.5 h-3.5" })
                      : h(ICONES_UI["eye-off"], { className: "w-3.5 h-3.5" }),
                    "Relevés & ZoA",
                  ],
                }),
              ],
            }),
          ],
        }),
      c === "galaxies" &&
        t.galaxies &&
        h("div", {
          className: "obs-glass rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2",
          children: [
            h("div", {
              className: "flex items-center gap-1.5 flex-wrap",
              children: [
                { id: "spiral", label: "Spirale" },
                { id: "barred", label: "Spirale barrée" },
                { id: "elliptical", label: "Elliptique" },
                { id: "irregular", label: "Irrégulière" },
              ].map((l) => {
                const u = t.galaxies?.morphology === l.id;
                return h("button", {
                  onClick: () => A("morphology", l.id),
                  className: `px-3 py-1.5 rounded-xl text-xs font-medium border transition active:scale-95 ${u ? "bg-violet-400/25 border-violet-300/50 text-white shadow-[0_0_16px_rgba(167,139,250,0.3)]" : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"}`,
                  children: l.label,
                  key: l.id,
                });
              }),
            }),
            h("div", {
              className: "flex items-center gap-1.5",
              children: [
                h("button", {
                  onClick: () => A("viewPreset", "face"),
                  className: `px-2.5 py-1.5 rounded-xl text-xs border transition active:scale-95 ${t.galaxies.viewPreset === "face" ? "bg-amber-300/25 border-amber-200/50 text-amber-100" : "bg-white/5 border-white/10 text-slate-200 hover:bg-white/10"}`,
                  children: "Vue de face",
                }),
                h("button", {
                  onClick: () => A("viewPreset", "edge"),
                  className: `px-2.5 py-1.5 rounded-xl text-xs border transition active:scale-95 ${t.galaxies.viewPreset === "edge" ? "bg-amber-300/25 border-amber-200/50 text-amber-100" : "bg-white/5 border-white/10 text-slate-200 hover:bg-white/10"}`,
                  children: "Vue de profil",
                }),
              ],
            }),
          ],
        }),
      c === "collision" &&
        t.collision &&
        h("div", {
          className: "obs-glass rounded-2xl px-4 py-2.5 flex flex-col gap-2",
          children: [
            h("div", {
              className: "flex items-center gap-3",
              children: [
                h("button", {
                  onClick: () => A("playing", !t.collision?.playing),
                  "aria-label": t.collision.playing ? "Pause" : "Lecture",
                  className:
                    "w-9 h-9 rounded-xl bg-pink-400/20 border border-pink-300/40 text-pink-100 flex items-center justify-center shrink-0 active:scale-95 transition",
                  children: t.collision.playing
                    ? h(ICONES_UI["pause"], { className: "w-4 h-4" })
                    : h(ICONES_UI["play"], { className: "w-4 h-4 translate-x-[1px]" }),
                }),
                h("input", {
                  type: "range",
                  "aria-label": "Frise chronologique de la collision",
                  min: 0,
                  max: 1,
                  step: 0.002,
                  value: t.collision.progress,
                  onChange: (l) => {
                    (A("playing", false), A("progress", parseFloat(l.target.value)));
                  },
                  className: "cosmos-slider flex-1",
                }),
                h("button", {
                  onClick: () => {
                    (A("progress", 0.02), A("playing", true));
                  },
                  "aria-label": "Rejouer depuis l'approche",
                  title: "Rejouer depuis l'approche",
                  className:
                    "w-9 h-9 rounded-xl bg-white/5 border border-white/10 text-slate-200 flex items-center justify-center shrink-0 hover:bg-white/10 active:scale-95 transition",
                  children: h(ICONES_UI["rotate-ccw"], { className: "w-4 h-4" }),
                }),
              ],
            }),
            h("div", {
              className: "flex items-center justify-between gap-2",
              children: [
                h("span", {
                  className: "text-[10.5px] text-slate-300/80",
                  children: "Glisse la frise pour ralentir ou remonter",
                }),
                h("div", {
                  className: "flex items-center gap-1",
                  children: [0.25, 0.5, 1, 2].map((l) => {
                    const u = Math.abs((t.collision?.speed ?? 1) - l) < 0.01;
                    return h("button", {
                      onClick: () => A("speed", l),
                      className: `px-2 py-0.5 rounded-lg text-[11px] font-mono-tabular border transition active:scale-95 ${u ? "bg-pink-400/25 border-pink-300/50 text-pink-100" : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"}`,
                      children: [l, "×"],
                      key: l,
                    });
                  }),
                }),
              ],
            }),
          ],
        }),
      c === "nebula" &&
        t.nebula &&
        h("div", {
          className: "obs-glass rounded-2xl px-4 py-2.5 flex items-center gap-3",
          children: [
            h("span", { className: "text-[11px] text-slate-300 shrink-0", children: "Panorama" }),
            h("input", {
              type: "range",
              "aria-label": "Profondeur dans la nébuleuse",
              min: 0,
              max: 1,
              step: 0.005,
              value: t.nebula.depthZoom,
              onChange: (l) => A("depthZoom", parseFloat(l.target.value)),
              className: "cosmos-slider flex-1",
            }),
            h("span", { className: "text-[11px] text-teal-200 shrink-0", children: "Cœur des piliers" }),
            h("button", {
              onClick: () => A("reset", true),
              title: "Recentrer la dérive",
              className:
                "p-2 rounded-xl bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 active:scale-95 transition shrink-0",
              children: h(ICONES_UI["rotate-ccw"], { className: "w-3.5 h-3.5" }),
            }),
          ],
        }),
      c === "blackhole" &&
        t.blackhole &&
        h("div", {
          className: "obs-glass rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap",
          children: [
            h("span", {
              className: "text-[11px] text-slate-300/85",
              children: "Glisse autour du trou noir pour observer la lentille",
            }),
            h("div", {
              className: "flex items-center gap-1.5",
              children: [
                { id: "profile", label: "Profil rasant" },
                { id: "oblique", label: "Oblique" },
                { id: "polar", label: "Vue polaire" },
              ].map((l) => {
                const u = t.blackhole?.viewMode === l.id;
                return h("button", {
                  onClick: () => A("viewMode", l.id),
                  className: `px-3 py-1.5 rounded-xl text-xs font-medium border transition active:scale-95 ${u ? "bg-amber-400/25 border-amber-300/50 text-amber-100" : "bg-white/5 border-white/10 text-slate-200 hover:bg-white/10"}`,
                  children: l.label,
                  key: l.id,
                });
              }),
            }),
          ],
        }),
      c === "lightspeed" &&
        t.lightspeed &&
        h("div", {
          className: "obs-glass rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap",
          children: [
            h("button", {
              onPointerDown: (l) => {
                (l.stopPropagation(), A("holdAccelerate", true));
              },
              onPointerUp: (l) => {
                (l.stopPropagation(), A("holdAccelerate", false));
              },
              onPointerLeave: () => A("holdAccelerate", false),
              onPointerCancel: () => A("holdAccelerate", false),
              className: `flex-1 min-w-[190px] py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold tracking-wide border transition select-none touch-none flex items-center justify-center gap-2 ${t.lightspeed.isAccelerating ? "bg-sky-400/35 border-sky-200/70 text-white shadow-[0_0_24px_rgba(56,189,248,0.5)] scale-[0.99]" : "bg-sky-500/15 border-sky-300/35 text-sky-100 hover:bg-sky-500/25"}`,
              children: [
                h(ICONES_UI["zap"], { className: "w-4 h-4" }),
                t.lightspeed.sfPhase > 0.01 ? "Pliure hyperspatiale en cours…" : "Maintiens pour accélérer",
              ],
            }),
            h("button", {
              onClick: () => A("triggerJump", true),
              className:
                "px-3.5 py-2.5 rounded-xl text-xs font-medium bg-violet-400/20 border border-violet-300/40 text-violet-100 hover:bg-violet-400/30 active:scale-95 transition shrink-0",
              children: "Saut SF",
            }),
          ],
        }),
      c === "protoplanet" &&
        t.protoplanet &&
        h("div", {
          className: "obs-glass rounded-2xl px-4 py-2.5 flex items-center gap-3",
          children: [
            h("span", { className: "text-[11px] text-slate-300 shrink-0", children: "Disque" }),
            h("input", {
              type: "range",
              "aria-label": "Plongée vers la jeune étoile",
              min: 0,
              max: 1,
              step: 0.005,
              value: t.protoplanet.dive,
              onChange: (l) => A("dive", parseFloat(l.target.value)),
              className: "cosmos-slider flex-1",
            }),
            h("span", { className: "text-[11px] text-amber-200 shrink-0", children: "Étoile" }),
          ],
        }),
      c === "pulsar" &&
        t.pulsar &&
        h("div", {
          className: "obs-glass rounded-2xl px-4 py-2.5 flex items-center gap-3",
          children: [
            h("span", { className: "text-[11px] text-slate-300 shrink-0", children: "Vestige" }),
            h("input", {
              type: "range",
              "aria-label": "Approche du pulsar",
              min: 0,
              max: 1,
              step: 0.005,
              value: t.pulsar.approach,
              onChange: (l) => A("approach", parseFloat(l.target.value)),
              className: "cosmos-slider flex-1",
            }),
            h("span", { className: "text-[11px] text-cyan-200 shrink-0", children: "Phare" }),
          ],
        }),
      p &&
        t.nebulaGallery &&
        h("div", {
          className: "obs-glass rounded-2xl px-4 py-2.5 flex flex-col gap-2",
          children: [
            h("div", {
              className: "flex items-center gap-3",
              children: [
                h("span", { className: "text-[11px] text-slate-300 shrink-0", children: "Panorama" }),
                h("input", {
                  type: "range",
                  "aria-label": "Profondeur dans la nébuleuse",
                  min: 0,
                  max: 1,
                  step: 0.005,
                  value: t.nebulaGallery.depthZoom,
                  onChange: (l) => A("depthZoom", parseFloat(l.target.value)),
                  className: "cosmos-slider flex-1",
                }),
                h("span", { className: "text-[11px] text-sky-200 shrink-0", children: "Au cœur" }),
                h("button", {
                  onClick: () => A("reset", true),
                  title: "Recentrer la dérive",
                  className:
                    "p-2 rounded-xl bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 active:scale-95 transition shrink-0",
                  children: h(ICONES_UI["rotate-ccw"], { className: "w-3.5 h-3.5" }),
                }),
              ],
            }),
            h("div", {
              className: "flex items-center justify-between gap-2 text-[10px] text-slate-400",
              children: [
                h("span", { children: t.nebulaGallery.layerFocus }),
                h("span", {
                  className: "font-mono-tabular text-slate-300/80",
                  children: t.nebulaGallery.catalog,
                }),
              ],
            }),
          ],
        }),
      (c === "solar" || c === "fiction") &&
        t.solar &&
        h("div", {
          className: "obs-glass rounded-2xl px-3.5 py-2.5 flex flex-col gap-2",
          children: [
            h("div", {
              className: "flex items-center gap-2 flex-wrap",
              children: [
                h("label", {
                  className:
                    "flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-slate-200",
                  children: [
                    h(ICONES_UI["calendar-days"], { className: "w-3.5 h-3.5 text-amber-300" }),
                    h("input", {
                      type: "date",
                      "aria-label": "Date de simulation",
                      value: t.solar.dateISO.slice(0, 10),
                      onChange: (l) => {
                        const u = l.target.value;
                        u && A("date", `${u}T00:00:00Z`);
                      },
                      className:
                        "bg-transparent text-[11px] font-mono-tabular text-slate-100 outline-none w-[125px] [color-scheme:dark]",
                    }),
                  ],
                }),
                h("button", {
                  onClick: () => A("playing", !t.solar?.playing),
                  className:
                    "p-2 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-100 active:scale-95 transition",
                  "aria-label": t.solar.playing ? "Arrêter le temps" : "Lancer le temps",
                  children: t.solar.playing
                    ? h(ICONES_UI["pause"], { className: "w-4 h-4" })
                    : h(ICONES_UI["play"], { className: "w-4 h-4" }),
                }),
                h("button", {
                  onClick: () => A("resetTime", true),
                  className:
                    "p-2 rounded-xl bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 active:scale-95 transition",
                  "aria-label": "Revenir à la date initiale",
                  title: "Revenir à l’instant initial",
                  children: h(ICONES_UI["rotate-ccw"], { className: "w-4 h-4" }),
                }),
                h("div", {
                  className: "flex items-center gap-1 ml-auto",
                  children: [1, 10, 100, 365].map((l) => {
                    const u = Math.abs((t.solar?.speedDaysPerSecond ?? 0) - l) < 0.01;
                    return h("button", {
                      onClick: () => A("speed", l),
                      className: `px-2 py-1 rounded-lg text-[10.5px] font-mono-tabular border transition active:scale-95 ${u ? "bg-amber-400/25 border-amber-300/50 text-amber-100" : "bg-white/5 border-white/10 text-slate-300"}`,
                      children: [l, " j/s"],
                      key: l,
                    });
                  }),
                }),
              ],
            }),
            h("div", {
              className: "flex items-center gap-2 flex-wrap",
              children: [
                h("select", {
                  "aria-label": "Choisir un astre à visiter",
                  value: t.solar.view === "system" ? "" : t.solar.selectedBodyId,
                  onChange: (l) => A("selectBody", l.target.value),
                  className:
                    "max-w-[210px] px-2.5 py-1.5 rounded-xl bg-slate-950/70 border border-white/15 text-[11px] text-slate-100 outline-none",
                  children: [
                    h("option", { value: "", disabled: true, children: "Visiter un astre…" }),
                    t.solar.bodyOptions.map((l) =>
                      h("option", { value: l.id, children: l.parent ? `↳ ${l.name}` : l.name, key: l.id }),
                    ),
                  ],
                }),
                t.solar.moonOptions.length > 0 &&
                  h("div", {
                    className: "flex items-center gap-1 flex-wrap",
                    children: t.solar.moonOptions.map((l) =>
                      h("button", {
                        onClick: () => A("focusMoon", l.id),
                        className: `px-2 py-1 rounded-lg text-[10.5px] border transition active:scale-95 ${t.solar?.selectedBodyId === l.id ? "bg-sky-400/25 border-sky-300/50 text-sky-100" : "bg-white/5 border-white/10 text-slate-300"}`,
                        children: l.name,
                        key: l.id,
                      }),
                    ),
                  }),
                h("button", {
                  onClick: () => A("systemView", true),
                  className:
                    "ml-auto px-2.5 py-1.5 rounded-xl text-[11px] bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 active:scale-95 transition flex items-center gap-1.5",
                  children: [h(ICONES_UI["orbit"], { className: "w-3.5 h-3.5" }), " Vue système"],
                }),
                h("button", {
                  onClick: () =>
                    A("scaleMode", t.solar?.scaleMode === "compressed" ? "linear" : "compressed"),
                  className:
                    "px-2.5 py-1.5 rounded-xl text-[11px] bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10 active:scale-95 transition flex items-center gap-1.5",
                  title: "Changer le mode d’échelle",
                  children: [
                    h(ICONES_UI["crosshair"], { className: "w-3.5 h-3.5" }),
                    t.solar.scaleMode === "compressed" ? "Échelle pédagogique" : "Distances UA",
                  ],
                }),
              ],
            }),
          ],
        }),
    ],
  });
};
function BoutonIcone({ label: c, click: t, children: A, active: n = false }) {
  return h("button", {
    className: "icon " + (n ? "on" : ""),
    "aria-label": c,
    title: c,
    onClick: t,
    children: A,
  });
}
function PanneauInstruments({ s: c, api: t }) {
  const A = c.telemetry,
    n = A.alt,
    p = A.solar && trouverCorps(SYSTEMES[c.id], A.solar.selectedBodyId),
    l = (u, o, i, g = 0, d = 1, O = 0.002) =>
      h("label", {
        className: "adjust",
        children: [
          o,
          h("input", {
            type: "range",
            min: g,
            max: d,
            step: O,
            value: i,
            onChange: (I) => t.cmd(u, +I.target.value),
          }),
        ],
        key: u,
      });
  return h(Fragment, {
    children: [
      h("p", { children: NOTES_PHOTOS[c.id] || destination(c.id).subtitle }),
      CREDITS_PHOTOS[c.id] &&
        h("p", { className: "origin", children: [CREDITS_PHOTOS[c.id], " · Relief interprété"] }),
      c.id === "stars" && h("p", { children: FAMILLES_STELLAIRES[A.atlas.profile].description }),
      p &&
        h("p", {
          children: [
            h("b", { children: p.name }),
            " · ",
            p.radiusKm.toLocaleString("fr-FR"),
            " km de rayon",
            h("br", {}),
            p.description,
          ],
        }),
      A.nebulaGallery &&
        h("p", { children: [A.nebulaGallery.distanceLabel, " · ", A.nebulaGallery.layerFocus] }),
      A.universe &&
        h("p", {
          children: [
            A.universe.scaleLabel,
            " · ",
            A.universe.regimeName,
            h("br", {}),
            A.universe.activeSurveys.join(" · "),
          ],
        }),
      A.collision && h("p", { children: [A.collision.phaseLabel, " · ", A.collision.timeMyr, " Ma"] }),
      A.galaxies && h("p", { children: [A.galaxies.hubbleClass, " · ", A.galaxies.dynamicsNote] }),
      A.lightspeed && h("p", { children: ["Vitesse relative · ", A.lightspeed.beta.toFixed(5), " c"] }),
      A.blackhole && h("p", { children: ["Inclinaison · ", Math.round(A.blackhole.inclinationDeg), "°"] }),
      A.atlas &&
        l(
          "zoom",
          "Distance",
          A.atlas.zoom,
          CREDITS_PHOTOS[c.id] ? 0.25 : 0.22,
          CREDITS_PHOTOS[c.id] ? 1.72 : 2.6,
        ),
      c.id === "stars" &&
        h("select", {
          "aria-label": "Famille stellaire",
          value: A.atlas.profile,
          onChange: (u) => t.cmd("profile", +u.target.value),
          children: FAMILLES_STELLAIRES.map((u, o) =>
            h("option", { value: o, children: [u.name, " · ", u.temperatureK, " K"], key: o }),
          ),
        }),
      A.aurora && l("intensity", "Intensité", A.aurora.intensity, 0, 1.2),
      A.eclipse &&
        h(Fragment, {
          children: [
            l("progress", A.eclipse.phase, A.eclipse.progress),
            h("button", {
              onClick: () => t.cmd("autoPlay", !A.eclipse.autoPlay),
              children: A.eclipse.autoPlay ? "Immobiliser la Lune" : "Reprendre la course",
            }),
            " ",
            h("button", { onClick: () => t.cmd("progress", 0.5), children: "Totalité" }),
          ],
        }),
      h(PanneauScene, { activeScene: c.id, telemetry: A, onCommand: t.cmd, zenMode: false }),
      n &&
        h(Fragment, {
          children: [
            h("p", { children: n.status.map((u) => u.label + " " + u.value).join(" · ") }),
            n.options.map((u) =>
              u.type === "range"
                ? l(u.key, u.label, u.value, u.min, u.max, u.step)
                : u.type === "toggle"
                  ? h("button", {
                      className: u.value ? "on" : "",
                      onClick: () => t.cmd(u.key, !u.value),
                      children: u.label,
                      key: u.key,
                    })
                  : h("label", {
                      children: [
                        u.label,
                        " ",
                        h("select", {
                          value: u.value,
                          onChange: (o) => t.cmd(u.key, o.target.value),
                          children: u.choices.map((o) =>
                            h("option", { value: o.value, children: o.label, key: o.value }),
                          ),
                        }),
                      ],
                      key: u.key,
                    }),
            ),
            n.actions.map((u) =>
              h("button", { onClick: () => t.cmd("!", u.id), children: u.label, key: u.id }),
            ),
          ],
        }),
      h("small", {
        children:
          c.id === "eclipse" ? "Glisse horizontalement pour déplacer la Lune" : destination(c.id).gestureHint,
      }),
      CREDITS_PHOTOS[c.id] && h("button", { onClick: () => t.cmd("reset", true), children: "Recentrer" }),
    ],
  });
}
function LogoAsteria() {
  return h("svg", {
    viewBox: "0 0 64 64",
    width: "52",
    height: "52",
    fill: "none",
    stroke: "currentColor",
    children: [
      h("circle", { cx: "32", cy: "32", r: "20", strokeDasharray: "84 6 30 6" }),
      h("ellipse", { cx: "32", cy: "32", rx: "31", ry: "9", transform: "rotate(-36 32 32)" }),
      h("path", {
        fill: "currentColor",
        stroke: "none",
        d: "M32 6L35 28 49 32 35 35 32 55 29 35 16 32 29 29Z",
      }),
      h("circle", { cx: "50", cy: "12", r: "2", fill: "currentColor" }),
    ],
  });
}
function Console() {
  const t = etat.t,
    A = changer("t"),
    n = etat.n,
    p = changer("n"),
    l = etat.l,
    u = changer("l"),
    o = etat.o,
    i = changer("o"),
    g = etat.g,
    d = changer("g"),
    O = etat.O,
    I = changer("O"),
    b = etat.b,
    H = changer("b"),
    B = etat.moteur,
    j = t?.id || "web",
    T = destination(j),
    W = DESTINATIONS.indexOf(T),
    m = t?.travel,
    U = t?.telemetry,
    V = escaleA(t?.time || 0);
  function J(R) {
    (R === "map" && i(m ? 5 : T.group), p(n === R ? "" : R));
  }
  function C(R) {
    (p(""),
      m
        ? (B.seek(DEBUTS_ESCALES[y(V + R)]), t.playing || B.play())
        : B.go(DESTINATIONS[(W + R + DESTINATIONS.length) % DESTINATIONS.length].id));
  }
  function y(R) {
    return Math.max(0, Math.min(ITINERAIRE.length - 1, R));
  }
  function K(R) {
    (p(""),
      o === 5
        ? (t.playing || B.play(), B.seek(DEBUTS_ESCALES[ITINERAIRE.indexOf(R)]))
        : (m && H(t.time), B.go(R)));
  }
  function P() {
    (i(5), p("map"));
  }
  function M() {
    (u(!l), p(""));
  }
  // raccourcis clavier (Échap, Z, flèches, Espace), actifs une fois le moteur créé
  etat.clavier = null;
  if (B) {
    const R = (Z) => {
      ["INPUT", "SELECT"].includes(Z.target.tagName) ||
        (Z.key === "Escape" && (p(""), u(false)),
        Z.key.toLowerCase() === "z" && M(),
        Z.key === "ArrowRight" && C(1),
        Z.key === "ArrowLeft" && C(-1),
        Z.code === "Space" && Z.target.tagName !== "BUTTON" && (Z.preventDefault(), B.play()));
    };

    etat.clavier = R;
  }
  const E = U?.solar?.view === "system" ? U.solar.labels : U?.universe?.showSurveys ? U.universe.labels : [],
    z = [];
  for (let R of E || [])
    R.y > 0.16 &&
      R.y < 0.79 &&
      R.x > 0.06 &&
      R.x < 0.94 &&
      !z.some((Z) => Math.abs(R.x - Z.x) * innerWidth < 104 && Math.abs(R.y - Z.y) * innerHeight < 31) &&
      z.push(R);
  return h("main", {
    className: l ? "quiet" : "",
    children: [
      h("div", { id: "stage" }),
      O &&
        h("article", {
          children:
            "Le poste de pilotage a besoin de WebGL 2. Ouvre le fichier avec un navigateur compatible et l’accélération graphique activée.",
        }),
      t &&
        (l
          ? h("button", {
              className: "wake",
              "aria-label": "Rétablir les commandes",
              onClick: M,
              children: h(ICONES_UI["eye"], {}),
            })
          : h(Fragment, {
              children: [
                !m &&
                  !n &&
                  z.map((R) =>
                    h("button", {
                      className: "pin",
                      style: { left: R.x * 100 + "%", top: R.y * 92 + "%", opacity: R.opacity },
                      onClick: () => (U.solar ? B.cmd("selectBody", R.id) : J("tools")),
                      children: R.name,
                      key: R.id,
                    }),
                  ),
                h("div", { className: "glass" }),
                h("div", {
                  className: "cockpit",
                  children: [
                    h("img", { src: IMG_CADRE, alt: "", draggable: "false" }),
                    h("button", {
                      className: "dial compassDial",
                      "aria-label": "Ouvrir l’atlas",
                      title: "Atlas",
                      onClick: () => J("map"),
                      children: h("i", {}),
                    }),
                    h("button", {
                      className: "dial systemDial",
                      "aria-label": "Plan de vol",
                      title: "Plan de vol",
                      onClick: P,
                      children: h("i", {}),
                    }),
                  ],
                }),
                h("header", {
                  children: [
                    h("button", {
                      className: "brand",
                      onClick: () => J("about"),
                      children: [
                        h(LogoAsteria, {}),
                        h("div", { children: ["ASTÉRIA", h("small", { children: "NAVIGATION  ·  II" })] }),
                      ],
                    }),
                    h("div", { className: "compass", children: [h("div", {}), "◇", h("div", {})] }),
                    h("div", {
                      className: "systems",
                      children: [
                        h(BoutonIcone, {
                          label: t.sound ? "Couper le son" : "Activer le son",
                          click: B.sound,
                          active: t.sound,
                          children: t.sound ? h(ICONES_UI["audio-lines"], {}) : h(ICONES_UI["volume-x"], {}),
                        }),
                        h(BoutonIcone, {
                          label: "Mode contemplation",
                          click: M,
                          children: h(ICONES_UI["eye-off"], {}),
                        }),
                        document.fullscreenEnabled &&
                          h(BoutonIcone, {
                            label: "Plein écran",
                            click: () =>
                              g ? document.exitFullscreen() : document.documentElement.requestFullscreen(),
                            children: g ? h(ICONES_UI["minimize"], {}) : h(ICONES_UI["maximize"], {}),
                          }),
                        h(BoutonIcone, {
                          label: "Carnet de bord et qualité",
                          click: () => J("about"),
                          active: n === "about",
                          children: h(ICONES_UI["book-open"], {}),
                        }),
                      ],
                    }),
                  ],
                }),
                [0, 1].map((R) =>
                  h("div", {
                    className: "guide side" + R,
                    children: [h("span", {}), h("i", {}), h("span", {})],
                    key: R,
                  }),
                ),
                h("section", {
                  className: "console " + (m ? "voyaging" : ""),
                  children: [
                    !m &&
                      !n &&
                      h("button", {
                        className: "nextCard",
                        onClick: () => C(1),
                        children: [
                          h("div", {
                            children: [
                              h("small", { children: "Cap suivant" }),
                              DESTINATIONS[(W + 1) % DESTINATIONS.length].shortTitle,
                            ],
                          }),
                          h("img", {
                            src: VIGNETTES[DESTINATIONS[(W + 1) % DESTINATIONS.length].id],
                            alt: "",
                          }),
                          h(ICONES_UI["chevron-right"], {}),
                        ],
                      }),
                    h("div", {
                      className: "readout",
                      style: { opacity: 1 - Math.min(1, t.blend * 2) },
                      children: [
                        h("small", {
                          children: m
                            ? "ITINÉRAIRE   /   " + deuxChiffres(V + 1) + "   —   " + ITINERAIRE.length
                            : FAMILLES[T.group] +
                              "   /   " +
                              deuxChiffres(W + 1) +
                              "   —   " +
                              DESTINATIONS.length,
                        }),
                        h("h1", {
                          children:
                            U.solar?.view === "body"
                              ? U.solar.selectedBodyName
                              : j === "stars"
                                ? FAMILLES_STELLAIRES[U.atlas.profile].name
                                : T.title,
                        }),
                        h("p", {
                          children:
                            U.solar?.view === "body"
                              ? U.solar.bodyRadiusKm.toLocaleString("fr-FR") +
                                " km de rayon  ·  " +
                                (U.solar.parentName || U.solar.systemName)
                              : T.subtitle,
                        }),
                      ],
                      key: j,
                    }),
                    m &&
                      h("div", {
                        className: "timeline",
                        children: [
                          h("span", { children: minutesSecondes(t.time) }),
                          h("input", {
                            "aria-label": "Position dans le voyage",
                            type: "range",
                            min: "0",
                            max: DUREE_VOYAGE,
                            step: ".2",
                            value: t.time,
                            onChange: (R) => B.seek(+R.target.value),
                          }),
                          h("span", { children: "40:00" }),
                          h("button", { onClick: B.rate, children: ["×", t.speed] }),
                        ],
                      }),
                    h("nav", {
                      children: [
                        h("button", {
                          className: "navbtn",
                          onClick: () => J("map"),
                          children: [h(ICONES_UI["orbit"], {}), "Atlas"],
                        }),
                        h("div", {
                          className: "pilot",
                          children: [
                            h(BoutonIcone, {
                              label: "Destination précédente",
                              click: () => C(-1),
                              children: h(ICONES_UI["chevron-left"], {}),
                            }),
                            h(BoutonIcone, {
                              label: t.playing ? "Pause" : "Lecture",
                              click: B.play,
                              children: t.playing ? h(ICONES_UI["pause"], {}) : h(ICONES_UI["play"], {}),
                            }),
                            h(BoutonIcone, {
                              label: "Destination suivante",
                              click: () => C(1),
                              children: h(ICONES_UI["chevron-right"], {}),
                            }),
                          ],
                        }),
                        h("button", {
                          className: "navbtn active",
                          onClick: () => {
                            (p(""),
                              m
                                ? (H(t.time), B.free())
                                : b && b < DUREE_VOYAGE
                                  ? (B.seek(b), t.playing || B.play())
                                  : B.start());
                          },
                          children: [
                            h(ICONES_UI["navigation"], {}),
                            m ? "Explorer" : b && b < DUREE_VOYAGE ? "Reprendre" : "Voyage",
                            !m && !b && h("span", { children: "40 min" }),
                          ],
                        }),
                        h("button", {
                          className: "navbtn settings " + (n === "tools" ? "on" : ""),
                          "aria-label": "Instruments",
                          onClick: () => J("tools"),
                          children: [
                            h(ICONES_UI["sliders-horizontal"], {}),
                            h("em", { children: "Instruments" }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
                n &&
                  h(Fragment, {
                    children: [
                      h("div", { className: "shade " + n, onClick: () => p("") }),
                      h("article", {
                        className: n,
                        children: [
                          h("div", {
                            className: "bar",
                            children: [
                              h("h2", {
                                children:
                                  n === "map"
                                    ? "Atlas de navigation"
                                    : n === "about"
                                      ? "Carnet de bord"
                                      : T.shortTitle,
                              }),
                              h(BoutonIcone, {
                                label: "Fermer",
                                click: () => p(""),
                                children: h(ICONES_UI["x"], {}),
                              }),
                            ],
                          }),
                          n === "map"
                            ? h(Fragment, {
                                children: [
                                  h("div", {
                                    className: "tabs",
                                    children: [...FAMILLES, "Itinéraire"].map((R, Z) =>
                                      h("button", {
                                        className: o === Z ? "on" : "",
                                        onClick: (D) => {
                                          (i(Z), (D.currentTarget.closest("article").scrollTop = 0));
                                        },
                                        children: R,
                                        key: R,
                                      }),
                                    ),
                                  }),
                                  o === 5 &&
                                    h("div", {
                                      className: "logline",
                                      children: [
                                        h("b", { children: "Du cosmos à la Terre" }),
                                        " ",
                                        ITINERAIRE.length,
                                        " escales · 40 min · Touche une vue pour y commencer le voyage.",
                                      ],
                                    }),
                                  h("div", {
                                    className: "tiles",
                                    children: (o === 5
                                      ? ITINERAIRE.map(destination)
                                      : DESTINATIONS.filter((R) => R.group === o)
                                    ).map((R, Z) =>
                                      h("button", {
                                        className: R.id === j ? "here" : "",
                                        onClick: () => K(R.id),
                                        children: [
                                          h("img", { alt: "", src: VIGNETTES[R.id] }),
                                          h("div", {
                                            children: [
                                              h("small", {
                                                children:
                                                  o === 5
                                                    ? minutesSecondes(DEBUTS_ESCALES[Z])
                                                    : deuxChiffres(DESTINATIONS.indexOf(R) + 1),
                                              }),
                                              R.shortTitle,
                                            ],
                                          }),
                                        ],
                                        key: R.id,
                                      }),
                                    ),
                                    key: o,
                                  }),
                                ],
                              })
                            : n === "tools"
                              ? h(PanneauInstruments, { s: t, api: B })
                              : h(Fragment, {
                                  children: [
                                    h("small", {
                                      children: ["RENDU   /   ", U.fps, " i/s   ·   ×", U.dpr.toFixed(2)],
                                    }),
                                    ["auto", "tablet", "high"].map((R, Z) =>
                                      h("button", {
                                        className: t.mode === R ? "on" : "",
                                        onClick: () => B.quality(R),
                                        children: ["Automatique", "Économie", "Haute définition"][Z],
                                        key: R,
                                      }),
                                    ),
                                    h("p", {
                                      children:
                                        "La boussole en laiton ouvre l’atlas. Le cadran de droite affiche le plan de vol. Sélectionne une image pour choisir ton départ.",
                                    }),
                                    h("p", {
                                      children:
                                        "Glisse pour orienter le regard. Pince pour changer de distance. Les instruments s’adaptent à chaque escale. Dans le Système solaire, touche un astre ou choisis son nom dans les instruments.",
                                    }),
                                    h("p", {
                                      children:
                                        "Le voyage dure 40 minutes. Explore librement une escale, puis reprends le vol au même instant. Dans l’atlas, l’onglet Itinéraire permet de choisir le point de départ. L’œil masque la console. Touche une fois la vue pour la retrouver.",
                                    }),
                                    h("button", {
                                      onClick: () => {
                                        (H(0), p(""), B.start());
                                      },
                                      children: "Repartir du début",
                                    }),
                                    h("p", {
                                      children:
                                        "Les observations de Hubble et GALEX fournissent la lumière et les couleurs de onze vues. Les profondeurs et les trajectoires sont des interprétations. Les surfaces principales du Système solaire utilisent les cartes de Solar System Scope.",
                                    }),
                                    h("details", {
                                      children: [
                                        h("summary", { children: "Sources, simulations et licences" }),
                                        h("pre", { children: TEXTE_SOURCES }),
                                      ],
                                    }),
                                  ],
                                }),
                        ],
                      }),
                    ],
                  }),
              ],
            })),
    ],
  });
}

// ── état de la console et démarrage
const etat = { moteur: null, t: null, n: "", l: false, o: 0, g: false, O: false, b: 0, clavier: null };
let redessinPrevu = false;
function redessiner() {
  if (redessinPrevu) return;
  redessinPrevu = true;
  queueMicrotask(() => {
    redessinPrevu = false;
    rendre(h(Console, {}), document.getElementById("root"));
  });
}
function changer(cle) {
  return (v) => {
    etat[cle] = v;
    redessiner();
  };
}
function demarrer() {
  rendre(h(Console, {}), document.getElementById("root"));
  try {
    etat.moteur = creerMoteur(document.querySelector("#stage"), changer("t"), () => changer("l")(false));
  } catch (Z) {
    console.error(Z);
    changer("O")(true);
  }
  document.addEventListener("fullscreenchange", () => changer("g")(!!document.fullscreenElement));
  window.addEventListener("keydown", (Z) => etat.clavier && etat.clavier(Z));
  redessiner();
}
demarrer();
