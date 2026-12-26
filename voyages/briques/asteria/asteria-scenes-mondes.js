/* Astéria — famille « Mondes et orbites » : les astres et leurs systèmes (FabriqueAstres, SceneSysteme :
   Système solaire et Nyx), le Berceau, l'éclipse, les aurores, et la scène diverse (toile cosmique, Halley,
   familles stellaires). Éphémérides : Astronomy Engine 2.1.19 (D. Cross, MIT), global `Astronomy`. */
const Ra = (c) => ({ ...c, moons: c.moons ?? [] });
const ye = (c) => ({ ...c, moons: [] });
const FAMILLES_STELLAIRES = [
  Ra({
    id: "star-m",
    name: "Naine rouge M5 V",
    kind: "star",
    profile: "red-dwarf",
    radiusKm: 22e4,
    temperatureK: 3100,
    luminosity: 0.012,
    color: "#ff6b4a",
    accent: "#ffb38a",
    axialTiltDeg: 0,
    rotationHours: 720,
    description: "Étoile froide et peu lumineuse, la plus commune de la séquence principale.",
    features: ["Convection profonde", "Spectre rouge"],
  }),
  Ra({
    id: "star-k",
    name: "Naine orange K2 V",
    kind: "star",
    profile: "red-dwarf",
    radiusKm: 49e4,
    temperatureK: 4600,
    luminosity: 0.18,
    color: "#ffad66",
    accent: "#ffe0b2",
    axialTiltDeg: 0,
    rotationHours: 480,
    description: "Étoile orange de séquence principale à longue durée de vie.",
    features: ["Taches stellaires", "Activité magnétique"],
  }),
  Ra({
    id: "star-g",
    name: "Naine jaune G2 V — Soleil",
    kind: "star",
    profile: "sun",
    radiusKm: 695700,
    temperatureK: 5772,
    luminosity: 1,
    color: "#fff1b8",
    accent: "#fbbf24",
    axialTiltDeg: 7.25,
    rotationHours: 609.12,
    description: "Notre étoile, référence de la luminosité solaire.",
    features: ["Granulation photosphérique", "Taches et protubérances"],
  }),
  Ra({
    id: "star-f",
    name: "Étoile jaune-blanc F8 V",
    kind: "star",
    profile: "sun",
    radiusKm: 82e4,
    temperatureK: 6400,
    luminosity: 3.2,
    color: "#fff8e7",
    accent: "#fde68a",
    axialTiltDeg: 0,
    rotationHours: 280,
    description: "Étoile de séquence principale plus chaude et plus massive que le Soleil.",
    features: ["Photosphère blanche", "Rotation rapide"],
  }),
  Ra({
    id: "star-a",
    name: "Étoile blanche A1 V",
    kind: "star",
    profile: "blue-star",
    radiusKm: 125e4,
    temperatureK: 9200,
    luminosity: 24,
    color: "#dbeafe",
    accent: "#93c5fd",
    axialTiltDeg: 0,
    rotationHours: 90,
    description: "Étoile chaude à spectre blanc-bleu.",
    features: ["Bandes d’absorption d’hydrogène", "Rotation rapide"],
  }),
  Ra({
    id: "star-b",
    name: "Étoile bleue B3 V",
    kind: "star",
    profile: "blue-star",
    radiusKm: 31e5,
    temperatureK: 18500,
    luminosity: 1100,
    color: "#a5d8ff",
    accent: "#60a5fa",
    axialTiltDeg: 0,
    rotationHours: 42,
    description: "Étoile massive et très lumineuse de la séquence principale.",
    features: ["Vent stellaire", "Haute température"],
  }),
  Ra({
    id: "star-o",
    name: "Étoile bleue O6 V",
    kind: "star",
    profile: "blue-star",
    radiusKm: 62e5,
    temperatureK: 39e3,
    luminosity: 5e4,
    color: "#bfe3ff",
    accent: "#3b82f6",
    axialTiltDeg: 0,
    rotationHours: 26,
    description: "Étoile extrêmement chaude, rare et lumineuse.",
    features: ["Rayonnement UV intense", "Vent stellaire puissant"],
  }),
  Ra({
    id: "star-giant",
    name: "Géante rouge M2 III",
    kind: "star",
    profile: "red-giant",
    radiusKm: 98e6,
    temperatureK: 3600,
    luminosity: 720,
    color: "#ff7a45",
    accent: "#fca5a5",
    axialTiltDeg: 0,
    rotationHours: 7200,
    description: "Enveloppe étendue et froide d’une étoile évoluée.",
    features: ["Enveloppe convective", "Perte de masse"],
  }),
  Ra({
    id: "star-wd",
    name: "Naine blanche DA",
    kind: "star",
    profile: "white-dwarf",
    radiusKm: 7400,
    temperatureK: 18e3,
    luminosity: 0.012,
    color: "#eef6ff",
    accent: "#bae6fd",
    axialTiltDeg: 0,
    rotationHours: 24,
    description: "Cœur dense et chaud d’une étoile éteinte.",
    features: ["Atmosphère d’hydrogène", "Très forte gravité"],
  }),
];
const xJ = {
  id: "solar",
  name: "Système solaire",
  epochISO: "2026-01-01T00:00:00Z",
  star: FAMILLES_STELLAIRES.find((c) => c.id === "star-g"),
  planets: [
    Ra({
      id: "mercury",
      name: "Mercure",
      kind: "rocky",
      profile: "mercury",
      radiusKm: 2439.7,
      temperatureK: 440,
      color: "#a8a29e",
      accent: "#d6d3d1",
      axialTiltDeg: 0.034,
      rotationHours: 1407.6,
      ephemerisBody: "Mercury",
      orbit: {
        a: 0.3871,
        e: 0.2056,
        i: 7.005,
        node: 48.331,
        argPeri: 29.124,
        meanAnomaly: 174.796,
        periodDays: 87.969,
        unit: "AU",
        frame: "ecliptic",
      },
      description: "Le monde le plus proche du Soleil, couvert de cratères et sans atmosphère durable.",
      features: ["Relief criblé de cratères", "Contraste thermique extrême"],
    }),
    Ra({
      id: "venus",
      name: "Vénus",
      kind: "rocky",
      profile: "venus",
      radiusKm: 6051.8,
      temperatureK: 737,
      color: "#e7c98b",
      accent: "#fde68a",
      axialTiltDeg: 177.4,
      rotationHours: -5832.5,
      ephemerisBody: "Venus",
      orbit: {
        a: 0.7233,
        e: 0.0068,
        i: 3.395,
        node: 76.68,
        argPeri: 54.884,
        meanAnomaly: 50.115,
        periodDays: 224.701,
        unit: "AU",
        frame: "ecliptic",
      },
      description: "Une rotation rétrograde lente sous une couverture nuageuse opaque d’acide sulfurique.",
      features: ["Nuages épais et rapides", "Rotation rétrograde"],
      hasAtmosphere: true,
    }),
    Ra({
      id: "earth",
      name: "Terre",
      kind: "rocky",
      profile: "earth",
      radiusKm: 6371,
      temperatureK: 288,
      color: "#2f6fed",
      accent: "#67e8f9",
      axialTiltDeg: 23.44,
      rotationHours: 23.934,
      ephemerisBody: "Earth",
      orbit: {
        a: 1,
        e: 0.0167,
        i: 0,
        node: 0,
        argPeri: 102.937,
        meanAnomaly: 100.464,
        periodDays: 365.256,
        unit: "AU",
        frame: "ecliptic",
      },
      description: "Océans, continents et nuages : le seul monde connu avec une biosphère.",
      features: ["Océans et continents", "Cyclones et nuages"],
      hasAtmosphere: true,
      moons: [
        ye({
          id: "moon",
          name: "Lune",
          parentId: "earth",
          kind: "moon",
          profile: "moon",
          radiusKm: 1737.4,
          temperatureK: 250,
          color: "#cbd5e1",
          accent: "#f1f5f9",
          axialTiltDeg: 6.68,
          rotationHours: 655.72,
          ephemerisBody: "Moon",
          orbit: {
            a: 384400,
            e: 0.0549,
            i: 5.145,
            node: 125.08,
            argPeri: 318.15,
            meanAnomaly: 135.27,
            periodDays: 27.3217,
            unit: "km",
            frame: "ecliptic",
          },
          description: "Notre satellite, criblé de cratères et responsable des marées.",
          features: ["Mers de basalte", "Cratères et rayons"],
        }),
      ],
    }),
    Ra({
      id: "mars",
      name: "Mars",
      kind: "rocky",
      profile: "mars",
      radiusKm: 3389.5,
      temperatureK: 210,
      color: "#c45f3c",
      accent: "#fdba74",
      axialTiltDeg: 25.19,
      rotationHours: 24.623,
      ephemerisBody: "Mars",
      orbit: {
        a: 1.5237,
        e: 0.0934,
        i: 1.85,
        node: 49.558,
        argPeri: -73.504,
        meanAnomaly: -4.553,
        periodDays: 686.98,
        unit: "AU",
        frame: "ecliptic",
      },
      description: "Désert froid, volcans géants et canyons, avec des calottes polaires de glace.",
      features: ["Valles Marineris", "Calottes polaires"],
      hasAtmosphere: true,
      moons: [
        ye({
          id: "phobos",
          name: "Phobos",
          parentId: "mars",
          kind: "moon",
          profile: "moon",
          radiusKm: 11.1,
          temperatureK: 233,
          color: "#8b8178",
          accent: "#d6d3d1",
          axialTiltDeg: 0,
          rotationHours: 7.653,
          orbit: {
            a: 9375,
            e: 0.015,
            i: 1.1,
            node: 169.2,
            argPeri: 216.3,
            meanAnomaly: 189.7,
            periodDays: 0.3187,
            unit: "km",
            frame: "laplace",
          },
          description: "Petit satellite irrégulier qui orbite très vite et se rapproche de Mars.",
          features: ["Forme irrégulière", "Orbite rapide"],
        }),
        ye({
          id: "deimos",
          name: "Déimos",
          parentId: "mars",
          kind: "moon",
          profile: "moon",
          radiusKm: 6.2,
          temperatureK: 233,
          color: "#a8a29e",
          accent: "#e7e5e4",
          axialTiltDeg: 0,
          rotationHours: 30.3,
          orbit: {
            a: 23457,
            e: 0,
            i: 1.8,
            node: 54.3,
            argPeri: 0,
            meanAnomaly: 205,
            periodDays: 1.2625,
            unit: "km",
            frame: "laplace",
          },
          description: "Le plus petit et le plus lointain des deux satellites martiens.",
          features: ["Surface lisse de régolite", "Forme irrégulière"],
        }),
      ],
    }),
    Ra({
      id: "jupiter",
      name: "Jupiter",
      kind: "gas-giant",
      profile: "jupiter",
      radiusKm: 69911,
      temperatureK: 165,
      color: "#d8b48c",
      accent: "#fcd34d",
      axialTiltDeg: 3.13,
      rotationHours: 9.925,
      ephemerisBody: "Jupiter",
      orbit: {
        a: 5.2026,
        e: 0.0484,
        i: 1.303,
        node: 100.474,
        argPeri: 14.753,
        meanAnomaly: 19.65,
        periodDays: 4332.589,
        unit: "AU",
        frame: "ecliptic",
      },
      description: "La plus grande planète, une géante gazeuse à bandes turbulentes et à rotation rapide.",
      features: ["Bandes zonales", "Grande Tache Rouge"],
      hasAtmosphere: true,
      moons: [
        ye({
          id: "io",
          name: "Io",
          parentId: "jupiter",
          kind: "moon",
          profile: "io",
          radiusKm: 1821.6,
          temperatureK: 110,
          color: "#f5d76e",
          accent: "#fb923c",
          axialTiltDeg: 0,
          rotationHours: 42.459,
          ephemerisBody: "Io",
          orbit: {
            a: 421800,
            e: 0.004,
            i: 0,
            node: 0,
            argPeri: 49.1,
            meanAnomaly: 330.9,
            periodDays: 1.762732,
            unit: "km",
            frame: "laplace",
          },
          description: "Le monde volcanique le plus actif du Système solaire.",
          features: ["Soufre jaune et orange", "Volcans actifs"],
        }),
        ye({
          id: "europa",
          name: "Europe",
          parentId: "jupiter",
          kind: "moon",
          profile: "europa",
          radiusKm: 1560.8,
          temperatureK: 102,
          color: "#e8e2cf",
          accent: "#f8fafc",
          axialTiltDeg: 0,
          rotationHours: 85.228,
          ephemerisBody: "Europa",
          orbit: {
            a: 671100,
            e: 0.009,
            i: 0.5,
            node: 184,
            argPeri: 45,
            meanAnomaly: 345.4,
            periodDays: 3.525463,
            unit: "km",
            frame: "laplace",
          },
          description: "Une croûte de glace fracturée qui dissimule probablement un océan global.",
          features: ["Fractures linéaires", "Océan subglaciaire"],
        }),
        ye({
          id: "ganymede",
          name: "Ganymède",
          parentId: "jupiter",
          kind: "moon",
          profile: "ganymede",
          radiusKm: 2634.1,
          temperatureK: 110,
          color: "#a8a29e",
          accent: "#d6d3d1",
          axialTiltDeg: 0,
          rotationHours: 171.709,
          ephemerisBody: "Ganymede",
          orbit: {
            a: 1070400,
            e: 0.001,
            i: 0.2,
            node: 58.5,
            argPeri: 198.3,
            meanAnomaly: 324.8,
            periodDays: 7.155588,
            unit: "km",
            frame: "laplace",
          },
          description: "La plus grande lune du Système solaire, avec son propre champ magnétique.",
          features: ["Terrain sombre et clair", "Champ magnétique"],
        }),
        ye({
          id: "callisto",
          name: "Callisto",
          parentId: "jupiter",
          kind: "moon",
          profile: "callisto",
          radiusKm: 2410.3,
          temperatureK: 134,
          color: "#78716c",
          accent: "#d6d3d1",
          axialTiltDeg: 0,
          rotationHours: 400.536,
          ephemerisBody: "Callisto",
          orbit: {
            a: 1882700,
            e: 0.007,
            i: 0.3,
            node: 309.1,
            argPeri: 43.8,
            meanAnomaly: 87.4,
            periodDays: 16.69044,
            unit: "km",
            frame: "laplace",
          },
          description: "Un monde ancien saturé de cratères et de structures concentriques.",
          features: ["Cratères d’impact", "Bassins multiples"],
        }),
      ],
    }),
    Ra({
      id: "saturn",
      name: "Saturne",
      kind: "gas-giant",
      profile: "saturn",
      radiusKm: 58232,
      temperatureK: 134,
      color: "#e6cf9b",
      accent: "#fde68a",
      axialTiltDeg: 26.73,
      rotationHours: 10.656,
      ephemerisBody: "Saturn",
      orbit: {
        a: 9.5549,
        e: 0.052,
        i: 2.489,
        node: 113.662,
        argPeri: -21.064,
        meanAnomaly: 48.494,
        periodDays: 10759.22,
        unit: "AU",
        frame: "ecliptic",
      },
      description: "Une géante gazeuse ceinte d’anneaux de glace et de poussière incroyamment fins.",
      features: ["Anneaux de glace", "Bandes crème et or"],
      hasAtmosphere: true,
      hasRings: true,
      ringInnerKm: 74500,
      ringOuterKm: 140220,
      moons: [
        ye({
          id: "titan",
          name: "Titan",
          parentId: "saturn",
          kind: "moon",
          profile: "titan",
          radiusKm: 2574.7,
          temperatureK: 94,
          color: "#d99a4e",
          accent: "#fbbf24",
          axialTiltDeg: 0,
          rotationHours: 382.68,
          orbit: {
            a: 1221900,
            e: 0.029,
            i: 0.3,
            node: 78.6,
            argPeri: 78.3,
            meanAnomaly: 11.7,
            periodDays: 15.945448,
            unit: "km",
            frame: "laplace",
          },
          description: "Une lune à l’atmosphère épaisse, avec lacs de méthane et dunes.",
          features: ["Brume orange", "Lacs d’hydrocarbures"],
          hasAtmosphere: true,
        }),
        ye({
          id: "enceladus",
          name: "Encelade",
          parentId: "saturn",
          kind: "moon",
          profile: "enceladus",
          radiusKm: 252.1,
          temperatureK: 75,
          color: "#eefaff",
          accent: "#a5f3fc",
          axialTiltDeg: 0,
          rotationHours: 32.885,
          orbit: {
            a: 238400,
            e: 0.005,
            i: 0,
            node: 0,
            argPeri: 119.5,
            meanAnomaly: 57,
            periodDays: 1.370218,
            unit: "km",
            frame: "laplace",
          },
          description: "Une lune de glace qui projette des geysers d’eau depuis son pôle sud.",
          features: ["Fractures bleutées", "Geysers polaires"],
        }),
      ],
    }),
    Ra({
      id: "uranus",
      name: "Uranus",
      kind: "ice-giant",
      profile: "uranus",
      radiusKm: 25362,
      temperatureK: 76,
      color: "#9de5ea",
      accent: "#67e8f9",
      axialTiltDeg: 97.77,
      rotationHours: -17.24,
      ephemerisBody: "Uranus",
      orbit: {
        a: 19.2184,
        e: 0.0463,
        i: 0.773,
        node: 74.017,
        argPeri: 96.937,
        meanAnomaly: 142.238,
        periodDays: 30688.5,
        unit: "AU",
        frame: "ecliptic",
      },
      description: "Une géante de glace basculée sur le flanc, presque tournant autour du Soleil.",
      features: ["Inclinaison axiale extrême", "Bandes cyan discrètes"],
      hasAtmosphere: true,
      moons: [
        ye({
          id: "miranda",
          name: "Miranda",
          parentId: "uranus",
          kind: "moon",
          profile: "miranda",
          radiusKm: 235.8,
          temperatureK: 59,
          color: "#cbd5e1",
          accent: "#f8fafc",
          axialTiltDeg: 0,
          rotationHours: 33.923,
          orbit: {
            a: 129846,
            e: 0.001,
            i: 4.4,
            node: 100.9,
            argPeri: 154.8,
            meanAnomaly: 73,
            periodDays: 1.413479,
            unit: "km",
            frame: "equatorial",
          },
          description: "Une petite lune au terrain étrangement assemblé et contrasté.",
          features: ["Verona Sulcus", "Terrains en blocs"],
        }),
        ye({
          id: "titania",
          name: "Titania",
          parentId: "uranus",
          kind: "moon",
          profile: "titania",
          radiusKm: 788.9,
          temperatureK: 70,
          color: "#a8a29e",
          accent: "#d6d3d1",
          axialTiltDeg: 0,
          rotationHours: 208.941,
          orbit: {
            a: 436298,
            e: 0.002,
            i: 0.1,
            node: 29.5,
            argPeri: 184,
            meanAnomaly: 68.1,
            periodDays: 8.705869,
            unit: "km",
            frame: "equatorial",
          },
          description: "La plus grande lune d’Uranus, parcourue de failles et de canyons.",
          features: ["Messina Chasma", "Surface criblée"],
        }),
      ],
    }),
    Ra({
      id: "neptune",
      name: "Neptune",
      kind: "ice-giant",
      profile: "neptune",
      radiusKm: 24622,
      temperatureK: 72,
      color: "#4169e1",
      accent: "#93c5fd",
      axialTiltDeg: 28.32,
      rotationHours: 16.11,
      ephemerisBody: "Neptune",
      orbit: {
        a: 30.1104,
        e: 0.0086,
        i: 1.77,
        node: 131.784,
        argPeri: -86.819,
        meanAnomaly: 26.431,
        periodDays: 60182,
        unit: "AU",
        frame: "ecliptic",
      },
      description: "La géante de glace la plus lointaine, balayée par les vents les plus rapides.",
      features: ["Grande Tache Sombre", "Vents supersoniques"],
      hasAtmosphere: true,
      moons: [
        ye({
          id: "triton",
          name: "Triton",
          parentId: "neptune",
          kind: "moon",
          profile: "triton",
          radiusKm: 1353.4,
          temperatureK: 38,
          color: "#e8c4c4",
          accent: "#fbcfe8",
          axialTiltDeg: 0,
          rotationHours: -141.046,
          orbit: {
            a: 354800,
            e: 0,
            i: 157.3,
            node: 177.7,
            argPeri: 0,
            meanAnomaly: 63,
            periodDays: 5.8792,
            unit: "km",
            frame: "equatorial",
          },
          description: "Une lune rétrograde probablement capturée, à la surface rosée et cantaloupée.",
          features: ["Orbite rétrograde", "Geysers d’azote"],
        }),
      ],
    }),
    Ra({
      id: "pluto",
      name: "Pluton",
      kind: "ice-world",
      profile: "triton",
      radiusKm: 1188,
      temperatureK: 44,
      color: "#cb967c",
      accent: "#ead3ba",
      axialTiltDeg: 119,
      rotationHours: -153.3,
      ephemerisBody: "Pluto",
      orbit: {
        a: 39.44,
        e: 0.249,
        i: 17.1,
        node: 110.3,
        argPeri: 113.8,
        meanAnomaly: 14.5,
        periodDays: 90560,
        unit: "AU",
        frame: "ecliptic",
      },
      description:
        "Planète naine de la ceinture de Kuiper. La région claire en forme de cœur porte le nom de Tombaugh.",
      features: ["Glaces d’azote"],
      moons: [
        ye({
          id: "charon",
          name: "Charon",
          parentId: "pluto",
          kind: "moon",
          profile: "moon",
          radiusKm: 606,
          temperatureK: 53,
          color: "#c1b6ab",
          accent: "#c9a995",
          axialTiltDeg: 0,
          rotationHours: 153.3,
          orbit: {
            a: 19640,
            e: 0,
            i: 119,
            node: 0,
            argPeri: 0,
            meanAnomaly: 0,
            periodDays: 6.4,
            unit: "km",
            frame: "equatorial",
          },
          description:
            "Pluton et Charon se présentent toujours la même face. Orbite illustrée de façon simplifiée.",
          features: ["Rotation synchrone"],
        }),
      ],
    }),
  ],
};
const hJ = {
  id: "fiction",
  name: "Système de Nyx (fictif)",
  epochISO: "2026-01-01T00:00:00Z",
  star: {
    id: "nyx",
    name: "Nyx",
    kind: "star",
    profile: "red-dwarf",
    radiusKm: 22e4,
    temperatureK: 3150,
    luminosity: 0.014,
    color: "#ff6b4a",
    accent: "#fca5a5",
    axialTiltDeg: 12,
    rotationHours: 760,
    description: "Une naine rouge paisible au cœur d’un petit système fictif.",
    features: ["Séquence principale M", "Activité modérée"],
    moons: [],
  },
  planets: [
    Ra({
      id: "cinder",
      name: "Cinder",
      kind: "rocky",
      profile: "cinder",
      radiusKm: 6800,
      temperatureK: 410,
      color: "#8c4a3c",
      accent: "#fb923c",
      axialTiltDeg: 18,
      rotationHours: 31,
      orbit: {
        a: 0.16,
        e: 0.06,
        i: 4.2,
        node: 32,
        argPeri: 70,
        meanAnomaly: 15,
        periodDays: 38.2,
        unit: "AU",
        frame: "fictional",
      },
      description: "Une planète rocheuse brûlée, couverte de basalte et de cendres volcaniques.",
      features: ["Basalte sombre", "Volcans boucliers"],
    }),
    Ra({
      id: "pelagos",
      name: "Pelagos",
      kind: "gas-giant",
      profile: "pelagos",
      radiusKm: 42e3,
      temperatureK: 140,
      color: "#5ba8a0",
      accent: "#99f6e4",
      axialTiltDeg: 21,
      rotationHours: 11.5,
      orbit: {
        a: 0.72,
        e: 0.11,
        i: 7.5,
        node: 118,
        argPeri: 140,
        meanAnomaly: 210,
        periodDays: 210.4,
        unit: "AU",
        frame: "fictional",
      },
      description: "Une géante turquoise aux tempêtes cuivrées et aux anneaux ténus.",
      features: ["Bandes turquoise", "Anneaux diffus"],
      hasAtmosphere: true,
      hasRings: true,
      ringInnerKm: 58e3,
      ringOuterKm: 92e3,
      moons: [
        ye({
          id: "mira",
          name: "Mira",
          parentId: "pelagos",
          kind: "moon",
          profile: "mira",
          radiusKm: 1800,
          temperatureK: 92,
          color: "#dbeafe",
          accent: "#a5f3fc",
          axialTiltDeg: 8,
          rotationHours: 96,
          orbit: {
            a: 19e4,
            e: 0.03,
            i: 3.1,
            node: 44,
            argPeri: 12,
            meanAnomaly: 88,
            periodDays: 4.2,
            unit: "km",
            frame: "fictional",
          },
          description: "Une lune de glace et d’eau liquide, traversée de fissures lumineuses.",
          features: ["Fissures cyan", "Océan subglaciaire"],
        }),
      ],
    }),
  ],
};
const SYSTEMES = { solar: xJ, fiction: hJ };
function corpsDuSysteme(c) {
  const t = [c.star, ...c.planets];
  for (const A of c.planets) {
    t.push(...A.moons);
    for (const n of A.moons) t.push(...n.moons);
  }
  return t;
}
function trouverCorps(c, t) {
  return corpsDuSysteme(c).find((A) => A.id === t);
}
function parentDeLune(c, t) {
  return c.planets.find((A) => A.moons.some((n) => n.id === t));
}
const CORPS_TEXTURES = [
  "earth",
  "moon",
  "mercury",
  "venus",
  "mars",
  "jupiter",
  "saturn",
  "uranus",
  "neptune",
];
/* Cartes générées des mondes inventés de Nyx (asteria-images-mondes.js) : tant qu'une carte est vide, le monde garde
   sa surface procédurale (FabriqueAstres.createSurfaceMaterial). */
const CARTES_NYX = {
  cinder: typeof IMG_CARTE_CINDER == "string" ? IMG_CARTE_CINDER : "",
  pelagos: typeof IMG_CARTE_PELAGOS == "string" ? IMG_CARTE_PELAGOS : "",
  mira: typeof IMG_CARTE_MIRA == "string" ? IMG_CARTE_MIRA : "",
};
const aCarte = (id) => CORPS_TEXTURES.includes(id) || !!CARTES_NYX[id];
function materiauPlaneteTexturee(c, t) {
  const A = c === "earth",
    n = CORPS_TEXTURES.indexOf(c) >= 5 || c === "pelagos",
    braise = c === "cinder";
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      albedo: { value: t(c) },
      uSunDirection: { value: new THREE.Vector3(1, 0.3, 1) },
      ...(A ? { night: { value: t("night") }, cloud: { value: t("clouds") } } : {}),
    },
    vertexShader: `
 varying vec2 st;varying vec3 vn,wp;
 void main(){st=uv;vn=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `
 uniform sampler2D albedo,night,cloud;uniform float uTime;uniform vec3 uSunDirection;varying vec2 st;varying vec3 vn,wp;
 void main(){
 vec3 N=normalize(vn),V=normalize(cameraPosition-wp),L=normalize(uSunDirection);
 float mu=clamp(dot(N,V),0.,1.),d=dot(N,L),dawn=smoothstep(-.125,.19,d);
 vec2 p=st;
 ${n ? "p.x+=.003*sin(st.y*74.+sin(st.y*22.)*2.)*sin(uTime*.15);" : ""}
 vec3 al=texture2D(albedo,p).rgb;
 float rim=pow(1.-mu,3.8);
 vec3 c=pow(al,vec3(1.17))*(.028+pow(max(0.,d),.62)*1.06);
 ${
   A
     ? `
 float sea=smoothstep(.04,.18,al.b-al.r);
 vec2 cp=p+vec2(uTime*.0008,.0);
 float weather=texture2D(cloud,cp).r;
 float shadow=texture2D(cloud,cp+vec2(.0023,-.0011)).r;
 c*=1.-shadow*.38;c+=vec3(.015,.077,.17)*sea*dawn;
 c+=vec3(1.,.86,.6)*pow(max(0.,dot(V,reflect(-L,N))),23.)*sea*.75*dawn;
 c=mix(c,vec3(.95,.972,1.)*(.04+sqrt(max(0.,d))*1.12),smoothstep(.055,.81,weather)*.92);
 vec3 city=texture2D(night,p).rgb;
 c+=pow(city,vec3(1.2))*vec3(1.57,1.02,.52)*(1.-dawn)*(1.-weather*.6);
 c+=vec3(.12,.42,1.)*pow(abs(1.-mu),2.)*(.21+.53*dawn);
 c+=vec3(1.,.43,.13)*exp(-abs(d)*17.)*rim;
 `
     : n
       ? `
 c*=.93;c+=vec3(.33,.56,.81)*rim*dawn*.6;
 `
       : `
 float relief=dot(dFdx(al)+dFdy(al)*.4,vec3(.3));
 c*=clamp(1.+relief*1.7,.76,1.31);
 ${braise ? "c+=vec3(1.,.32,.06)*smoothstep(.12,.4,al.r-al.g)*(1.-dawn)*.8;" : ""}
 `
 }
 // limbe adouci sur un ou deux pixels : moins de marches sur le bord du disque (pas d'anticrénelage matériel)
 c*=smoothstep(0.,1.6*fwidth(mu)+1e-4,mu);
 gl_FragColor=vec4(c,1.);
 }`,
  });
}
/* La Terre du Système solaire, accordée à celle de la page « La Terre sous cloche » où mène la plongée : fonds marins
   (du turquoise des plateaux au bleu nuit des fosses), relief éclairé par le vrai Soleil, nuages qui portent leur ombre,
   fine atmosphère. (Les aurores gardent materiauPlaneteTexturee.) */
function materiauTerre(t) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDirection: { value: new THREE.Vector3(1, 0.3, 1) },
      albedo: { value: t("earth") },
      night: { value: t("night") },
      cloud: { value: t("clouds") },
      relief: { value: t("relief") },
    },
    vertexShader: `
 varying vec2 st;varying vec3 vn,wp,ve;
 void main(){st=uv;mat3 m=mat3(modelMatrix);vn=normalize(m*normal);ve=m*vec3(position.z,0.,-position.x);vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `
 uniform sampler2D albedo,night,cloud,relief;uniform float uTime;uniform vec3 uSunDirection;varying vec2 st;varying vec3 vn,wp,ve;
 void main(){
 vec3 N=normalize(vn),V=normalize(cameraPosition-wp),L=normalize(uSunDirection);
 vec3 E=normalize(ve+vec3(1e-6)),P=cross(N,E);
 float cl=max(.12,sin(st.y*3.14159265)),mu=clamp(dot(N,V),0.,1.),d=dot(N,L),dawn=smoothstep(-.13,.2,d);
 vec3 al=texture2D(albedo,st).rgb;
 float h=texture2D(relief,st).r-.502,sea=smoothstep(.03,.12,al.b-al.r)*(1.-smoothstep(.02,.05,h));
 // pente du terrain : le relief accroche la lumière, surtout au bord du jour
 vec2 q=vec2(.0009,.0012);
 vec2 g=vec2(texture2D(relief,st+vec2(q.x,0.)).r-texture2D(relief,st-vec2(q.x,0.)).r,texture2D(relief,st+vec2(0.,q.y)).r-texture2D(relief,st-vec2(0.,q.y)).r);
 vec3 R=normalize(N-(E*g.x/cl+P*g.y)*mix(3.2,.9,sea));
 float jour=pow(max(0.,dot(R,L)*.94+.06*d),.72)*smoothstep(-.03,.12,d);
 vec3 terre=pow(al,vec3(1.12));
 terre=max(mix(vec3(dot(terre,vec3(.3,.59,.11))),terre,1.28),0.)*(1.-.12*smoothstep(.25,.45,h)*(1.-smoothstep(.5,.7,al.b)));
 float fond=clamp(-h*2.,0.,1.);
 vec3 mer=mix(vec3(.08,.39,.49),vec3(.045,.25,.47),smoothstep(.03,.24,fond));
 mer=mix(mer,vec3(.022,.115,.30),smoothstep(.22,.66,fond));
 vec3 c=mix(terre,mer,sea)*(mix(.09,.05,sea)+jour*1.1);
 vec3 H=normalize(L+V);
 c+=vec3(1.,.9,.72)*sea*dawn*(pow(max(0.,dot(N,H)),260.)*.42+pow(max(0.,dot(N,H)),28.)*.10);
 // nuages : ombre portée du côté opposé au Soleil, dessous plus gris
 vec2 cp=st+vec2(uTime*.0008,0.),so=vec2(dot(L,E)/cl,dot(L,P))*.0034;
 float n=smoothstep(.12,.84,texture2D(cloud,cp).r),ombre=smoothstep(.12,.84,texture2D(cloud,cp+so).r);
 c*=1.-ombre*.42*(1.-n);
 c=mix(c,vec3(.93,.96,1.)*(.03+pow(max(0.,d),.6)*(1.1-.22*ombre)),n*.86);
 c+=pow(texture2D(night,st).rgb,vec3(1.2))*vec3(1.6,1.08,.55)*(1.-dawn)*(1.-n*.6);
 float bord=1.-mu;
 c+=vec3(.20,.48,1.)*(pow(bord,3.2)*.62+.035)*dawn;
 c+=vec3(.05,.10,.22)*pow(bord,3.)*(1.-dawn)*.5;
 c+=vec3(1.,.42,.14)*exp(-abs(d)*15.)*pow(bord,3.)*.7;
 // limbe fondu dans la lueur de l'air (materiauAirTerre) sur un ou deux pixels
 c=mix(vec3(.24,.42,.66)*(.06+.94*dawn),c,smoothstep(0.,1.6*fwidth(mu)+1e-4,mu));
 gl_FragColor=vec4(c,1.);
 }`,
  });
}
// la lueur de l'air au-delà du bord du globe : la plus vive contre lui, nulle au bord de la coquille
function materiauAirTerre(echelle) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uSunDirection: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: `
 varying vec3 vN,vW;
 void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `
 uniform vec3 uSunDirection;varying vec3 vN,vW;
 void main(){
 vec3 N=normalize(vN),V=normalize(cameraPosition-vW);
 float a=clamp(abs(dot(N,V))/${Math.sqrt(1 - 1 / echelle ** 2).toFixed(4)},0.,1.),d=dot(N,normalize(uSunDirection));
 float jour=smoothstep(-.28,.4,d);
 vec3 c=mix(vec3(.10,.16,.42),vec3(.36,.66,1.),jour)+vec3(.9,.36,.1)*exp(-d*d*30.)*.4;
 gl_FragColor=vec4(c,a*a*a*(.05+.6*jour));
 }`,
  });
}
function cacheTexturesPlanetes() {
  const c = new Map();
  return {
    get: (t) => {
      if (!c.has(t)) {
        let A = CARTES_NYX[t] ? new THREE.TextureLoader().load(CARTES_NYX[t]) : chargerTextureCiel(t);
        ((A.wrapS = THREE.RepeatWrapping), c.set(t, A));
      }
      return c.get(t);
    },
    dispose: () => {
      (c.forEach((t) => t.dispose()), c.clear());
    },
  };
}
const gT = 864e5;
const bV = 1495978707e-1;
const yr = Math.PI / 180;
const jV = Astronomy.Rotation_EQJ_ECL();
function TV(c, t) {
  const A = ((((c + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  let n = Math.abs(t) < 0.8 ? A : Math.PI * Math.sign(A || 1);
  for (let p = 0; p < 8; p++) {
    const l = n - t * Math.sin(n) - A,
      u = 1 - t * Math.cos(n),
      o = l / Math.max(1e-8, u);
    if (((n -= o), Math.abs(o) < 1e-7)) break;
  }
  return n;
}
function positionOrbiteFictive(c, t) {
  const A = (t.getTime() - Date.UTC(2e3, 0, 1, 12)) / gT,
    p = c.meanAnomaly * yr + (A / c.periodDays) * Math.PI * 2,
    l = TV(p, c.e),
    u = c.a * (Math.cos(l) - c.e),
    o = c.a * Math.sqrt(1 - c.e * c.e) * Math.sin(l),
    i = Math.cos(c.argPeri * yr),
    g = Math.sin(c.argPeri * yr),
    d = u * i - o * g,
    O = u * g + o * i,
    I = Math.cos(c.i * yr),
    b = Math.sin(c.i * yr),
    H = O * b,
    B = O * I,
    j = Math.cos(c.node * yr),
    T = Math.sin(c.node * yr),
    W = d * j - B * T,
    m = d * T + B * j,
    U = c.unit === "km" ? 1 / bV : 1;
  return new THREE.Vector3(W * U, H * U, -m * U);
}
function versRepereScene(c) {
  const t = Astronomy.RotateVector(jV, new Astronomy.Vector(c.x, c.y, c.z, Astronomy.MakeTime(new Date())));
  return new THREE.Vector3(t.x, t.z, -t.y);
}
function positionCorps(c, t, A) {
  if (t.kind === "star") return new THREE.Vector3();
  if (c === "solar" && t.ephemerisBody) {
    const n = Astronomy.Body[t.ephemerisBody],
      p = Astronomy.HelioVector(n, A);
    return versRepereScene(p);
  }
  return t.orbit ? positionOrbiteFictive(t.orbit, A) : new THREE.Vector3();
}
function positionLune(c, t, A) {
  if (!t.parentId) return new THREE.Vector3();
  if (c === "solar") {
    if (t.id === "moon") {
      const n = Astronomy.GeoMoonState(A);
      return versRepereScene(n);
    }
    if (["io", "europa", "ganymede", "callisto"].includes(t.id)) {
      const p = Astronomy.JupiterMoons(A)[t.id];
      return versRepereScene(p);
    }
  }
  return t.orbit ? positionOrbiteFictive(t.orbit, A) : new THREE.Vector3();
}
function traceOrbite(c, t, A, n = false, p = 160) {
  const l = [];
  if (!t.orbit) return l;
  const u = t.orbit.periodDays * gT;
  for (let o = 0; o <= p; o++) {
    const i = o / p,
      g = new Date(A.getTime() + (i - 0.5) * u);
    let d;
    if (n)
      if (c === "solar" && t.id === "moon") d = versRepereScene(Astronomy.GeoMoonState(g));
      else if (c === "solar" && ["io", "europa", "ganymede", "callisto"].includes(t.id)) {
        const O = Astronomy.JupiterMoons(g);
        d = versRepereScene(O[t.id]);
      } else d = positionOrbiteFictive(t.orbit, g);
    else d = positionCorps(c, t, g);
    l.push(d);
  }
  return l;
}
function N2(c, t) {
  return t === "linear" ? c * 6 : (17.4 * Math.log1p(c * 2.4)) / Math.log1p(30.2 * 2.4);
}
function rayonAffiche(c) {
  return c.kind === "star"
    ? c.profile === "red-giant"
      ? 2.2
      : c.profile === "white-dwarf"
        ? 0.16
        : c.profile === "blue-star"
          ? 1.05
          : c.id === "nyx"
            ? 0.82
            : 1.25
    : c.kind === "moon"
      ? 0.045 + 0.15 * Math.pow(c.radiusKm / 2600, 0.52)
      : 0.2 + 0.72 * Math.pow(c.radiusKm / 7e4, 0.4);
}
function U2(c, t) {
  const A = c.orbit?.a ?? 384400;
  return rayonAffiche(t) * (1.9 + 1.1 * Math.log1p(A / 9e4));
}
function y2(c, t) {
  return rayonAffiche(c) * (1.15 + 1.35 * (t / (c.ringOuterKm ?? 1)));
}
function HV(c) {
  return SYSTEMES[c];
}
const W2 = `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }
  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise3(p);
      p = p * 2.03 + vec3(1.7, 9.2, 3.4);
      a *= 0.5;
    }
    return v;
  }
`;
/* Segments doux (brique `feu` 2) : une orbite est un ruban de largeur fixe à l'écran (en pixels), dont l'énergie
   s'étale sur le travers avec un profil doux. Plus de marches d'escalier, à toute définition, sans anticrénelage. */
function ligneDouce(points, couleur, opacite, largeurPx = 1.6) {
  const n = points.length,
    pos = new Float32Array(n * 2 * 3),
    autre = new Float32Array(n * 2 * 3),
    cote = new Float32Array(n * 2),
    idx = [];
  for (let i = 0; i < n; i++) {
    const a = points[i],
      b = points[(i + 1) % n].distanceToSquared(a) > 1e-14 ? points[(i + 1) % n] : points[(i + n - 1) % n],
      sgn = b === points[(i + 1) % n] ? 1 : -1;
    for (let k = 0; k < 2; k++) {
      (pos.set([a.x, a.y, a.z], (i * 2 + k) * 3), autre.set([b.x, b.y, b.z], (i * 2 + k) * 3), (cote[i * 2 + k] = (k ? 1 : -1) * sgn));
    }
    i < n - 1 && idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  (g.setAttribute("position", new THREE.BufferAttribute(pos, 3)),
    g.setAttribute("autre", new THREE.BufferAttribute(autre, 3)),
    g.setAttribute("cote", new THREE.BufferAttribute(cote, 1)),
    g.setIndex(idx));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uCouleur: { value: new THREE.Color(couleur) },
      uOpacite: { value: opacite },
      uRes: { value: new THREE.Vector2(1280, 800) },
      uLargeur: { value: largeurPx },
    },
    vertexShader: `
 attribute vec3 autre; attribute float cote;
 uniform vec2 uRes; uniform float uLargeur;
 varying float vCote; varying float vFond;
 void main(){
   vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
   vec4 b = projectionMatrix * modelViewMatrix * vec4(autre, 1.0);
   vec2 sa = a.xy / max(a.w, 1e-4) * uRes * 0.5, sb = b.xy / max(b.w, 1e-4) * uRes * 0.5;
   vec2 d = sb - sa; float l = length(d);
   vec2 nrm = l > 1e-5 ? vec2(-d.y, d.x) / l : vec2(0.0, 1.0);
   float w = uLargeur + 1.5;                 // demi-largeur + marge du profil doux
   a.xy += nrm * cote * w / (uRes * 0.5) * a.w;
   vCote = cote * w; vFond = uLargeur;
   gl_Position = a;
 }`,
    fragmentShader: `
 uniform vec3 uCouleur; uniform float uOpacite;
 varying float vCote; varying float vFond;
 void main(){
   float x = abs(vCote);
   // énergie conservée : un trait plus fin qu'un pixel s'éclaircit au lieu de clignoter
   float k = (1.0 - smoothstep(max(vFond - 0.9, 0.0), vFond + 0.9, x)) * min(1.0, vFond);
   gl_FragColor = vec4(uCouleur * uOpacite * k, 1.0);
 }`,
  });
  return new THREE.Mesh(g, m);
}
class FabriqueAstres {
  constructor(t) {
    this.quality = t;
  }
  quality;
  textures = cacheTexturesPlanetes();
  sphereHigh = new THREE.SphereGeometry(1, 112, 80);
  sphereTablet = new THREE.SphereGeometry(1, 72, 48);
  ringGeometries = new Map();
  setQuality(t) {
    this.quality = t;
  }
  create(t) {
    const A = new THREE.Group();
    ((A.name = t.id), (A.userData.bodyId = t.id));
    const n = rayonAffiche(t),
      p = this.quality === "tablet" ? this.sphereTablet : this.sphereHigh,
      l = t.id === "earth"
        ? materiauTerre(this.textures.get)
        : aCarte(t.id)
        ? materiauPlaneteTexturee(t.id, this.textures.get)
        : t.kind === "star"
          ? this.createStarMaterial(t)
          : this.createSurfaceMaterial(t),
      u = new THREE.Mesh(p, l);
    if (
      (u.scale.setScalar(n),
      (u.userData.bodyId = t.id),
      (u.userData.surface = true),
      l.userData.reperer?.(u),
      t.id === "phobos" && u.scale.multiply(new THREE.Vector3(1.28, 0.82, 0.94)),
      t.id === "deimos" && u.scale.multiply(new THREE.Vector3(1.18, 0.86, 0.9)),
      A.add(u),
      t.hasAtmosphere && t.kind !== "star")
    ) {
      const ici = t.id === "earth",
        o = new THREE.Mesh(p, ici ? materiauAirTerre(1.03) : this.createAtmosphereMaterial(t));
      (o.scale.setScalar(n * (ici ? 1.03 : 1.045)), (o.userData.bodyId = t.id), (o.renderOrder = 3), A.add(o));
    }
    if (t.hasRings) {
      const o = y2(t, t.ringInnerKm ?? t.radiusKm * 1.2),
        i = y2(t, t.ringOuterKm ?? t.radiusKm * 2.2),
        g = `${o.toFixed(3)}-${i.toFixed(3)}`;
      let d = this.ringGeometries.get(g);
      d || ((d = new THREE.RingGeometry(o, i, 160, 1)), this.ringGeometries.set(g, d));
      const O = this.createRingMaterial(t, o, i),
        I = new THREE.Mesh(d, O);
      ((I.rotation.x = -Math.PI / 2),
        (I.userData.bodyId = t.id),
        (I.userData.rings = true),
        (I.renderOrder = 2),
        A.add(I));
    }
    if (t.kind === "star") {
      const o = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.getGlowTexture(t.color),
          color: new THREE.Color(t.color),
          transparent: true,
          opacity: t.profile === "white-dwarf" ? 0.55 : 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      (o.scale.setScalar(n * (t.profile === "red-giant" ? 8.5 : 7.4)), (o.userData.bodyId = t.id), A.add(o));
    }
    return A;
  }
  createSurfaceMaterial(t) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
        uBaseColor: { value: new THREE.Color(t.color) },
        uAccentColor: { value: new THREE.Color(t.accent) },
        uProfile: { value: t.id === "pluto" ? 20 : CV(t.profile) },
        uRadius: { value: rayonAffiche(t) },
      },
      vertexShader: `
        varying vec3 vLocal;
        varying vec3 vWorld;
        varying vec3 vNormalW;
        varying vec2 vUv;
        void main() {
          vLocal = normalize(position);
          vUv = uv;
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform float uTime;
        uniform vec3 uSunDirection;
        uniform vec3 uBaseColor;
        uniform vec3 uAccentColor;
        uniform float uProfile;
        uniform float uRadius;
        varying vec3 vLocal;
        varying vec3 vWorld;
        varying vec3 vNormalW;
        varying vec2 vUv;
        ${W2}

        float craterField(vec2 uv, float scale) {
          vec2 p = uv * scale;
          vec2 i = floor(p);
          vec2 f = fract(p);
          float d1 = 8.0;
          float d2 = 8.0;
          for (int y=-1; y<=1; y++) {
            for (int x=-1; x<=1; x++) {
              vec2 g = vec2(float(x), float(y));
              vec2 o = vec2(hash31(vec3(i + g, 2.7)), hash31(vec3(i + g, 8.1)));
              float d = length(g + o - f);
              if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
            }
          }
          return smoothstep(0.02, 0.16, d2 - d1);
        }

        void main() {
          vec3 p = normalize(vLocal);
          float n = fbm(p * 3.2);
          float fine = fbm(p * 11.0 + 4.3);
          vec3 col = uBaseColor;
          float rough = 0.0;
          float ocean = 0.0;
          float landMask = 0.0;

          if(uProfile>19.5){
            vec2 q=vec2(p.x*2.35,(p.y+.17)*2.8);
            float h=length(vec2(q.x,q.y-.53*sqrt(abs(q.x))))+.30*(fine-.5);
            float heart=(1.-smoothstep(.72,.86,h))*step(0.,p.z);
            col=mix(vec3(.32,.117,.052),vec3(.84,.6,.42),smoothstep(.3,.72,n));
            col=mix(col,vec3(.98,.86,.72),max(heart,smoothstep(.57,.98,p.y+fine*.3)));
            col*=.72+.48*fine;
          }else if (uProfile < 0.5) {
            // Mercury / Moon / rocky satellites: regolith, maria and impact craters
            float craters = craterField(vUv, 34.0);
            float maria = smoothstep(0.52, 0.70, fbm(p * 2.1 + 8.0));
            col *= 0.58 + n * 0.62;
            col = mix(col, col * 0.42, maria * 0.55);
            col *= 0.74 + craters * 0.34;
            col += vec3(0.08) * smoothstep(0.72, 0.9, fine) * (1.0 - craters);
            rough = 1.0;
          } else if (uProfile < 1.5) {
            // Venus: opaque sulfuric cloud deck with rapid zonal flow
            float swirl = fbm(p * vec3(3.0, 7.0, 3.0) + vec3(uTime * 0.025, 0.0, uTime * 0.012));
            float bands = 0.5 + 0.5 * sin(p.y * 22.0 + swirl * 5.0);
            col = mix(vec3(0.62, 0.43, 0.22), vec3(1.0, 0.88, 0.61), 0.35 + swirl * 0.55 + bands * 0.12);
            col += vec3(0.14, 0.10, 0.03) * smoothstep(0.62, 0.82, fine);
          } else if (uProfile < 2.5) {
            // Earth: oceans, continents, clouds and polar ice
            float continents = fbm(p * 2.35 + vec3(4.1, 1.7, 8.3));
            float land = smoothstep(0.49, 0.57, continents);
            landMask = land;
            vec3 oceanCol = mix(vec3(0.015, 0.08, 0.24), vec3(0.03, 0.28, 0.48), n);
            vec3 landCol = mix(vec3(0.12, 0.30, 0.12), vec3(0.48, 0.38, 0.20), smoothstep(0.58, 0.75, continents));
            col = mix(oceanCol, landCol, land);
            float ice = smoothstep(0.76, 0.93, abs(p.y) + fine * 0.08);
            col = mix(col, vec3(0.86, 0.93, 0.97), ice);
            float clouds = smoothstep(0.58, 0.72, fbm(p * 5.2 + vec3(uTime * 0.018, 0.0, 2.0)));
            col = mix(col, vec3(0.94, 0.97, 1.0), clouds * 0.78);
            ocean = (1.0 - land) * (1.0 - clouds);
          } else if (uProfile < 3.5) {
            // Mars: iron oxides, albedo provinces and CO2 polar caps
            float provinces = fbm(p * 3.7 + 11.0);
            col = mix(vec3(0.30, 0.10, 0.055), vec3(0.78, 0.34, 0.16), provinces);
            col *= 0.76 + fine * 0.42;
            float canyon = 1.0 - smoothstep(0.02, 0.10, abs(p.y + 0.16 + sin(p.x * 5.0) * 0.05));
            col *= 1.0 - canyon * 0.42;
            float ice = smoothstep(0.84, 0.96, abs(p.y));
            col = mix(col, vec3(0.88, 0.86, 0.80), ice);
          } else if (uProfile < 4.5) {
            // Io: sulfur yellow/orange with dark volcanic calderas
            float volc = smoothstep(0.56, 0.70, fbm(p * 4.0 + 17.0));
            col = mix(vec3(0.92, 0.72, 0.16), vec3(0.68, 0.20, 0.06), volc);
            col = mix(col, vec3(0.12, 0.07, 0.045), smoothstep(0.72, 0.84, fine) * 0.8);
            col += vec3(0.25, 0.05, 0.0) * smoothstep(0.78, 0.92, n);
          } else if (uProfile < 5.5) {
            // Europa: bright ice crossed by rusty linear fractures
            float cracks = pow(1.0 - abs(sin((p.x * 1.3 + p.y * 0.7 + p.z * 0.4) * 16.0 + n * 7.0)), 18.0);
            float cracks2 = pow(1.0 - abs(sin((p.z - p.y * 0.6) * 23.0 + fine * 5.0)), 24.0);
            col = mix(vec3(0.72, 0.70, 0.62), vec3(0.94, 0.93, 0.86), n);
            col = mix(col, vec3(0.42, 0.20, 0.10), clamp(cracks + cracks2 * 0.7, 0.0, 1.0) * 0.78);
          } else if (uProfile < 6.5) {
            // Ganymede: dark ancient terrain and bright grooved ice
            float groove = smoothstep(0.48, 0.62, fbm(p * vec3(6.0, 12.0, 6.0)));
            col = mix(vec3(0.24, 0.22, 0.19), vec3(0.66, 0.64, 0.58), groove);
            col *= 0.78 + fine * 0.35;
          } else if (uProfile < 7.5) {
            // Callisto: heavily cratered dark ice and rock
            float craters = craterField(vUv, 42.0);
            col = mix(vec3(0.18, 0.16, 0.14), vec3(0.50, 0.46, 0.40), n);
            col *= 0.65 + craters * 0.55;
          } else if (uProfile < 8.5) {
            // Titan: orange organic haze
            float haze = fbm(p * vec3(2.5, 5.0, 2.5) + uTime * 0.006);
            col = mix(vec3(0.52, 0.25, 0.06), vec3(0.94, 0.62, 0.22), haze);
            col += vec3(0.08, 0.04, 0.0) * fine;
          } else if (uProfile < 9.5) {
            // Enceladus: fresh white ice and south-polar cyan tiger stripes
            float stripes = pow(1.0 - abs(sin(atan(p.z, p.x) * 7.0 + p.y * 9.0)), 26.0);
            float south = smoothstep(0.25, -0.85, p.y);
            col = mix(vec3(0.70, 0.78, 0.82), vec3(0.96, 0.99, 1.0), n);
            col = mix(col, vec3(0.24, 0.72, 0.92), stripes * south * 0.9);
          } else if (uProfile < 10.5) {
            // Miranda: stark chevron terrain and fault-bounded blocks
            float blocks = smoothstep(0.42, 0.58, fbm(p * 4.6 + 21.0));
            float faults = pow(1.0 - abs(sin((p.x + p.z * 0.6) * 12.0 + n * 4.0)), 14.0);
            col = mix(vec3(0.20, 0.22, 0.24), vec3(0.78, 0.80, 0.78), blocks);
            col *= 1.0 - faults * 0.55;
          } else if (uProfile < 11.5) {
            // Titania: ancient icy crust cut by enormous canyons
            float canyon = pow(1.0 - abs(sin(p.x * 8.0 + p.z * 3.0 + n * 2.0)), 22.0);
            col = mix(vec3(0.30, 0.29, 0.27), vec3(0.66, 0.64, 0.59), n);
            col *= 1.0 - canyon * 0.55;
          } else if (uProfile < 12.5) {
            // Triton: pink nitrogen ice and cantaloupe terrain
            float dimples = craterField(vUv, 26.0);
            col = mix(vec3(0.56, 0.40, 0.42), vec3(0.90, 0.74, 0.73), n);
            col *= 0.72 + dimples * 0.40;
          } else if (uProfile < 13.5) {
            // Jupiter: zonal jets, turbulent cloud tops and Great Red Spot
            float lat = p.y;
            float turbulence = fbm(p * vec3(4.0, 10.0, 4.0) + vec3(uTime * 0.03, 0.0, 0.0));
            float bands = 0.5 + 0.5 * sin(lat * 34.0 + turbulence * 4.0);
            vec3 cream = vec3(0.91, 0.80, 0.62);
            vec3 brown = vec3(0.48, 0.27, 0.15);
            col = mix(cream, brown, smoothstep(0.30, 0.78, bands));
            col = mix(col, vec3(0.96, 0.91, 0.78), smoothstep(0.68, 0.9, turbulence) * 0.5);
            float lon = atan(p.z, p.x);
            float dl = atan(sin(lon - 1.25), cos(lon - 1.25));
            float spot = exp(-pow(abs(dl / 0.34), 2.0) - pow(abs((lat + 0.27) / 0.13), 2.0));
            col = mix(col, vec3(0.72, 0.22, 0.10), spot * 0.9);
          } else if (uProfile < 14.5) {
            // Saturn: soft gold bands
            float bands = 0.5 + 0.5 * sin(p.y * 29.0 + fbm(p * 5.0) * 2.2);
            col = mix(vec3(0.66, 0.53, 0.31), vec3(0.94, 0.85, 0.61), bands * 0.65 + n * 0.25);
          } else if (uProfile < 15.5) {
            // Uranus: serene cyan with very subtle zonal structure
            float bands = 0.5 + 0.5 * sin(p.y * 17.0 + n * 1.2);
            col = mix(vec3(0.34, 0.72, 0.76), vec3(0.64, 0.89, 0.89), bands * 0.25 + n * 0.35);
          } else if (uProfile < 16.5) {
            // Neptune: deep blue with high-altitude white clouds and dark storm
            float clouds = smoothstep(0.66, 0.80, fbm(p * 5.5 + uTime * 0.01));
            col = mix(vec3(0.06, 0.18, 0.62), vec3(0.16, 0.42, 0.86), n);
            col = mix(col, vec3(0.84, 0.92, 1.0), clouds * 0.62);
            float lon = atan(p.z, p.x);
            float dl = atan(sin(lon + 0.8), cos(lon + 0.8));
            float spot = exp(-pow(abs(abs(dl) / 0.28), 2.0) - pow(abs(abs(p.y - 0.15) / 0.12), 2.0));
            col *= 1.0 - spot * 0.48;
          } else if (uProfile < 17.5) {
            // Cinder: dark basalt with glowing fissures
            float fissure = pow(1.0 - abs(sin(p.x * 9.0 + p.z * 7.0 + n * 3.0)), 24.0);
            col = mix(vec3(0.12, 0.07, 0.06), vec3(0.42, 0.22, 0.16), n);
            col += vec3(0.90, 0.20, 0.03) * fissure * 0.75;
          } else if (uProfile < 18.5) {
            // Pelagos: turquoise gas giant with copper storms
            float bands = 0.5 + 0.5 * sin(p.y * 26.0 + fbm(p * 4.0 + uTime * 0.02) * 3.0);
            col = mix(vec3(0.10, 0.42, 0.42), vec3(0.50, 0.86, 0.77), bands);
            col = mix(col, vec3(0.74, 0.38, 0.18), smoothstep(0.74, 0.88, fine) * 0.55);
          } else {
            // Mira / generic ice moon
            float cracks = pow(1.0 - abs(sin(p.x * 14.0 + p.z * 9.0 + n * 4.0)), 20.0);
            col = mix(vec3(0.42, 0.62, 0.72), vec3(0.86, 0.95, 1.0), n);
            col += vec3(0.10, 0.52, 0.68) * cracks;
          }

          vec3 N = normalize(vNormalW);
          vec3 L = normalize(uSunDirection);
          float ndl = max(dot(N, L), 0.0);
          float terminator = smoothstep(-0.08, 0.18, dot(N, L));
          vec3 V = normalize(cameraPosition - vWorld);
          float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
          float spec = pow(max(dot(reflect(-L, N), V), 0.0), 42.0) * ocean * 0.55;

          vec3 lit = col * (0.048 + ndl * 1.12);
          lit += uAccentColor * rim * 0.055 * terminator;
          lit += vec3(0.65, 0.82, 1.0) * spec;
          // Faint blue Earth city lights on the night side
          if (uProfile > 1.5 && uProfile < 2.5) {
            float cities = smoothstep(0.76, 0.88, fine) * landMask * (1.0 - terminator);
            lit += vec3(1.0, 0.62, 0.22) * cities * 0.34;
          }
          gl_FragColor = vec4(lit, 1.0);
        }
      `,
    });
  }
  createStarMaterial(t) {
    // le Soleil : la surface vivante d'Hélios (granulation, taches, limbe), voir asteria-scenes-soleil.js
    if (t.id === "star-g") return SOLEIL.materiauSoleil();
    const A = new THREE.Color(t.accent),
      n = new THREE.Color(t.color);
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uHot: { value: A },
        uCool: { value: n },
        surfaceMap: { value: this.textures.get("sun") },
        uGiant: { value: t.profile === "red-giant" ? 1 : 0 },
      },
      vertexShader: `
        varying vec3 vP;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vP = normalize(position);
          vN = normalize(mat3(modelMatrix) * normal);
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: `
        precision highp float;
        uniform float uTime;
        uniform vec3 uHot;
        uniform vec3 uCool;
        uniform sampler2D surfaceMap;uniform float uGiant;
        varying vec3 vP;
        varying vec3 vN;
        varying vec3 vW;
        ${W2}
        void main() {
          float cells = fbm(vP * (uGiant > 0.5 ? 5.0 : 13.0) + vec3(uTime * 0.025, 0.0, 0.0));
          float fine = noise3(vP * 38.0 + uTime * 0.04);
          vec3 V = normalize(cameraPosition - vW);
          float limb = pow(max(dot(normalize(vN), V), 0.0), 0.32);
          vec3 col = mix(uCool, uHot, 0.35 + cells * 0.65);
          vec3 p=normalize(vP);
          vec2 uv=vec2(atan(p.z,p.x)/6.2831853+.5,asin(p.y)/3.14159+.5);
          float surface=texture2D(surfaceMap,uv+vec2(.002*(cells-.5),.002*(fine-.5))).g;
          float rough=fbm(p*57.+uTime*.11);
          col=mix(uCool,uHot,smoothstep(.18,.86,surface*.65+cells*.68));
          col=mix(col,vec3(1.,.39,.054),.12);
          col*=max(.05,.42+surface*.95+rough*.36-fine*.2)*(.51+.57*limb);
          col+=vec3(1.,.53,.1)*pow(max(0.,1.-limb),4.);
          
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }
  createAtmosphereMaterial(t) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(t.accent) },
        uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vN = normalize(mat3(modelMatrix) * normal);
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uSunDirection;
        varying vec3 vN;
        varying vec3 vW;
        void main() {
          vec3 V = normalize(cameraPosition - vW);
          float rim = pow(1.0 - abs(dot(normalize(vN), V)), 2.8);
          float day = smoothstep(-0.25, 0.45, dot(normalize(vN), normalize(uSunDirection)));
          gl_FragColor = vec4(uColor, rim * (0.10 + day * 0.42));
        }
      `,
    });
  }
  createRingMaterial(t, A, n) {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uInner: { value: A },
        uOuter: { value: n },
        uPlanetRadius: { value: rayonAffiche(t) },
        uPlanetCenter: { value: new THREE.Vector3() },
        uSunDirection: { value: new THREE.Vector3(1, 0, 0) },
        uBase: { value: new THREE.Color(t.accent) },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vLocal;
        varying vec3 vWorld;
        void main() {
          vLocal = position;
          vec4 w = modelMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }
      `,
      fragmentShader: `
        uniform float uInner;
        uniform float uOuter;
        uniform float uPlanetRadius;
        uniform vec3 uPlanetCenter;
        uniform vec3 uSunDirection;
        uniform vec3 uBase;
        uniform float uTime;
        varying vec3 vLocal;
        varying vec3 vWorld;
        void main() {
          float r = length(vLocal.xy);
          float t = (r - uInner) / max(0.001, uOuter - uInner);
          float bands = 0.5 + 0.5 * sin(r * 115.0 + sin(r * 31.0) * 2.0);
          float fine = 0.5 + 0.5 * sin(r * 410.0);
          float cassini = 1.0 - smoothstep(0.018, 0.050, abs(t - 0.63));
          float alpha = (0.16 + bands * 0.38 + fine * 0.12) * (1.0 - cassini * 0.88);
          alpha *= smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(0.94, 1.0, t));

          // Planet shadow cast onto the ring plane along the true Sun direction.
          vec3 oc = vWorld - uPlanetCenter;
          vec3 L = normalize(uSunDirection);
          float along = dot(oc, L);
          float distToAxis = length(oc - L * along);
          float shadow = (along < 0.0 && distToAxis < uPlanetRadius) ? 0.16 : 1.0;

          vec3 col = mix(uBase * 0.62, vec3(0.96, 0.91, 0.76), bands * 0.65 + fine * 0.18);
          gl_FragColor = vec4(col * shadow, min(.96,alpha*1.42));
        }
      `,
    });
  }
  glowTextures = new Map();
  getGlowTexture(t) {
    const A = this.glowTextures.get(t);
    if (A) return A;
    const n = document.createElement("canvas");
    n.width = n.height = 128;
    const p = n.getContext("2d"),
      l = p.createRadialGradient(64, 64, 0, 64, 64, 64);
    (l.addColorStop(0, "rgba(255,255,255,0.95)"),
      l.addColorStop(0.18, "rgba(255,245,210,0.45)"),
      l.addColorStop(0.48, "rgba(255,190,100,0.10)"),
      l.addColorStop(1, "rgba(0,0,0,0)"),
      (p.fillStyle = l),
      p.fillRect(0, 0, 128, 128));
    const u = new THREE.CanvasTexture(n);
    return (this.glowTextures.set(t, u), u);
  }
  dispose() {
    (this.textures.dispose(),
      this.sphereHigh.dispose(),
      this.sphereTablet.dispose(),
      this.ringGeometries.forEach((t) => t.dispose()),
      this.glowTextures.forEach((t) => t.dispose()));
  }
}
function CV(c) {
  const A = [
    "mercury",
    "venus",
    "earth",
    "mars",
    "io",
    "europa",
    "ganymede",
    "callisto",
    "titan",
    "enceladus",
    "miranda",
    "titania",
    "triton",
    "jupiter",
    "saturn",
    "uranus",
    "neptune",
    "cinder",
    "pelagos",
    "mira",
  ].indexOf(c);
  return A < 0 ? 0 : A;
}
const vg = 1495978707e-1;
const m2 = 864e5;
/* Où la page Terre s'ouvre : même face, même Soleil, même axe penché, pour que la planète touchée soit celle où l'on
   arrive. `openingLon` et l'axe de 23,44° viennent de briques/terre/src/engine.ts : à garder pareils (sinon le fondu
   passe seulement d'un continent à un autre). Repère du globe : celui des textures (x = méridien 0, y = pôle Nord). */
function vueTerre(date) {
  const temps = Astronomy.MakeTime(date),
    deg = Math.PI / 180,
    dir = (lat, lon) => new THREE.Vector3(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)),
    sous = (astre) => {
      const v = Astronomy.RotateVector(Astronomy.Rotation_EQJ_EQD(temps), Astronomy.GeoVector(astre, temps, true)),
        s = Astronomy.SphereFromVector(v);
      return { lat: s.lat * deg, lon: (s.lon - Astronomy.SiderealTime(temps) * 15) * deg, d: s.dist };
    },
    base = (lat, lon) => {
      const haut = dir(lat, lon),
        est = new THREE.Vector3(-Math.sin(lon), 0, -Math.cos(lon)),
        nord = new THREE.Vector3().crossVectors(haut, est),
        c = Math.cos(-23.44 * deg),
        s = Math.sin(-23.44 * deg);
      return [
        est.clone().multiplyScalar(c).addScaledVector(nord, -s),
        nord.clone().multiplyScalar(c).addScaledVector(est, s),
        haut,
      ];
    },
    soleil = sous(Astronomy.Body.Sun),
    lune = sous(Astronomy.Body.Moon),
    ml = dir(lune.lat, lune.lon).multiplyScalar(((lune.d * 149597870.7) / 6371) * (2.05 / 60.3));
  let choix = 0,
    note = -1e9;
  for (const cote of [1, -1])
    for (let e = 34; e <= 100; e += 6) {
      const lon = soleil.lon + cote * e * deg,
        [x, y] = base(26 * deg, lon),
        px = ml.dot(x),
        py = ml.dot(y),
        s =
          -Math.abs(e - 50) * 0.012 +
          (cote > 0 ? 0.15 : 0) +
          Math.min(Math.abs(px), 1.75) * 2 -
          Math.max(0, Math.abs(py) - 0.85) * 2 -
          (px < 0 && py > 0.4 ? 0.4 : 0);
      s > note && ((note = s), (choix = lon));
    }
  const b = base(26 * deg, choix);
  return {
    // passe du globe à la caméra (droite, haut, vers l'œil)
    versCamera: new THREE.Matrix4().makeBasis(...b).transpose(),
    soleil: dir(soleil.lat, soleil.lon),
  };
}
class SceneSysteme {
  dprMultiplier = 0.95;
  systemId;
  system;
  factory;
  scene;
  camera;
  root;
  records = new Map();
  surfaceMaterials = [];
  atmosphereMaterials = [];
  ringMaterials = [];
  selectionHalo;
  canvas;
  startDate;
  date;
  playing = true;
  speedDaysPerSecond = 0.1;
  ephemerisAccumulator = 0;
  scaleMode = "compressed";
  view = "system";
  selectedId;
  targetAzimuth = 0.62;
  currentAzimuth = 0.62;
  targetElevation = 0.52;
  currentElevation = 0.52;
  zoomFactor = 1;
  crossing;
  beginCrossing() {
    this.crossing = {
      time: 0,
      origin: this.currentFocus.clone(),
      distance: this.currentDistance,
      bearing: this.currentAzimuth,
      elevation: this.currentElevation,
    };
  }
  targetDistance = 38;
  currentDistance = 38;
  targetFocus = new THREE.Vector3();
  currentFocus = new THREE.Vector3();
  userInteracted = false;
  raycaster = new THREE.Raycaster();
  pointer = new THREE.Vector2();
  labels = [];
  tmp = new THREE.Vector3();
  constructor(t, A = "auto") {
    ((this.systemId = t),
      (this.system = HV(t)),
      (this.factory = new FabriqueAstres(A)),
      (this.startDate = new Date(this.system.epochISO)),
      (this.date = new Date(this.startDate)),
      (this.selectedId = this.system.star.id));
  }
  init(t, A, n) {
    ((this.canvas = t.domElement),
      (this.scene = new THREE.Scene()),
      (this.camera = new THREE.PerspectiveCamera(46, A / n, 0.01, 3800)),
      this.camera.position.set(22, 18, 28),
      (this.root = new THREE.Group()),
      this.scene.add(this.root),
      this.scene.add(this.buildBackgroundStars()),
      this.buildSystem(),
      this.updateEphemerides());
    const p = new THREE.RingGeometry(1.32, 1.345, 72);
    ((this.selectionHalo = new THREE.Mesh(
      p,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(this.system.star.accent),
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )),
      (this.selectionHalo.visible = false),
      (this.selectionHalo.renderOrder = 10),
      this.scene.add(this.selectionHalo));
  }
  buildBackgroundStars() {
    const t = hasardGraine(this.systemId === "solar" ? 88421 : 51773),
      A = 3200,
      n = new Float32Array(A * 3),
      p = new Float32Array(A * 3);
    for (let u = 0; u < A; u++) {
      const o = 140 + t() * 220,
        i = t() * 2 - 1,
        g = t() * Math.PI * 2,
        d = Math.sqrt(1 - i * i);
      ((n[u * 3] = o * d * Math.cos(g)), (n[u * 3 + 1] = o * i), (n[u * 3 + 2] = o * d * Math.sin(g)));
      const O = 0.32 + Math.pow(t(), 2.2) * 0.75;
      ((p[u * 3] = O * (t() > 0.75 ? 1 : 0.82)),
        (p[u * 3 + 1] = O * 0.92),
        (p[u * 3 + 2] = O * (t() < 0.3 ? 1 : 0.9)));
    }
    const l = new THREE.BufferGeometry();
    return (
      l.setAttribute("position", new THREE.BufferAttribute(n, 3)),
      l.setAttribute("color", new THREE.BufferAttribute(p, 3)),
      new THREE.Points(
        l,
        new MateriauPointsEtoiles({
          size: 0.62,
          vertexColors: true,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
    );
  }
  buildSystem() {
    (this.root.traverse((A) => {
      const n = A;
      n.geometry && n.geometry !== this.selectionHalo?.geometry && n.geometry.dispose();
      const p = n.material;
      Array.isArray(p) ? p.forEach((l) => l.dispose()) : p && p.dispose();
    }),
      this.root.clear(),
      this.records.clear(),
      (this.surfaceMaterials = []),
      (this.atmosphereMaterials = []),
      (this.ringMaterials = []));
    const t = corpsDuSysteme(this.system);
    for (const A of t) {
      const n = this.factory.create(A);
      n.rotation.z = THREE.MathUtils.degToRad(A.axialTiltDeg);
      const p = { def: A, group: n, world: new THREE.Vector3() },
        l = n.children.find((u) => u.userData.surface);
      (l && ((p.surface = l), this.surfaceMaterials.push(l.material)),
        n.traverse((u) => {
          const o = u.material;
          (o?.uniforms?.uColor &&
            o.uniforms.uSunDirection &&
            !o.uniforms.uInner &&
            this.atmosphereMaterials.push(o),
            o?.uniforms?.uInner && this.ringMaterials.push(o));
        }),
        this.records.set(A.id, p));
    }
    this.root.add(this.records.get(this.system.star.id).group);
    for (const A of this.system.planets) {
      const n = this.records.get(A.id);
      this.root.add(n.group);
      for (const p of A.moons) {
        const l = this.records.get(p.id);
        n.group.add(l.group);
      }
    }
    this.buildOrbitLines();
  }
  buildOrbitLines() {
    for (const t of this.records.values())
      t.orbitLine &&
        (t.orbitLine.removeFromParent(),
        t.orbitLine.geometry.dispose(),
        t.orbitLine.material.dispose(),
        (t.orbitLine = undefined));
    for (const t of this.system.planets) {
      const n = traceOrbite(this.systemId, t, this.date, false, 240).map((u) => {
          const o = u.length();
          return o > 1e-8 ? u.clone().multiplyScalar(N2(o, this.scaleMode) / o) : u.clone();
        }),
        l = ligneDouce(n, t.accent, 0.24, 0.6);
      ((l.frustumCulled = false),
        (l.name = `orbit-${t.id}`), this.root.add(l), (this.records.get(t.id).orbitLine = l));
      for (const u of t.moons) {
        const o = traceOrbite(this.systemId, u, this.date, true, 96),
          i = (u.orbit?.a ?? 384400) / vg,
          g = i > 0 ? U2(u, t) / i : 1,
          O = ligneDouce(
            o.map((I) => I.clone().multiplyScalar(g)),
            u.accent,
            0.2,
            0.55,
          );
        ((O.frustumCulled = false),
          (O.name = `moon-orbit-${u.id}`),
          this.records.get(t.id).group.add(O),
          (this.records.get(u.id).orbitLine = O));
      }
    }
    this.updateOrbitVisibility();
  }
  updateOrbitVisibility() {
    const t = this.records.get(this.selectedId),
      A = t?.def.parentId ? this.records.get(t.def.parentId) : t;
    for (const n of this.records.values())
      n.orbitLine &&
        (n.def.kind === "moon"
          ? (n.orbitLine.visible = this.view === "body" && A?.def.id === n.def.parentId)
          : (n.orbitLine.visible = this.view === "system"));
  }
  mapHelioVector(t) {
    const A = t.length();
    return A > 1e-8 ? t.clone().multiplyScalar(N2(A, this.scaleMode) / A) : t.clone();
  }
  updateEphemerides() {
    for (const t of this.system.planets) {
      const A = this.records.get(t.id);
      if (A) {
        A.group.position.copy(this.mapHelioVector(positionCorps(this.systemId, t, this.date)));
        for (const n of t.moons) {
          const p = this.records.get(n.id);
          if (!p) continue;
          const l = (n.orbit?.a ?? 384400) / vg,
            u = l > 0 ? U2(n, t) / l : 1;
          p.group.position.copy(positionLune(this.systemId, n, this.date).multiplyScalar(u));
        }
      }
    }
    this.root.updateMatrixWorld(true);
    for (const t of this.records.values()) t.group.getWorldPosition(t.world);
    this.updateLighting();
  }
  updateLighting() {
    const t = this.records.get(this.system.star.id)?.world ?? new THREE.Vector3();
    for (const A of this.records.values()) {
      const n = t.clone().sub(A.world);
      (n.lengthSq() < 1e-8 && n.set(1, 0, 0),
        n.normalize(),
        A.group.traverse((p) => {
          const l = p.material;
          (l?.uniforms?.uSunDirection && l.uniforms.uSunDirection.value.copy(n),
            l?.uniforms?.uPlanetCenter && l.uniforms.uPlanetCenter.value.copy(A.world));
        }));
    }
  }
  resize(t, A) {
    ((this.camera.aspect = t / Math.max(1, A)), this.camera.updateProjectionMatrix());
  }
  onDrag(t, A) {
    ((this.userInteracted = true),
      (this.targetAzimuth -= t * 0.006),
      (this.targetElevation = borne(this.targetElevation + A * 0.006, -1.45, 1.45)));
  }
  onPinch(t) {
    ((this.userInteracted = true), (this.zoomFactor = borne(this.zoomFactor * (1 - t * 0.55), 0.28, 3.8)));
  }
  onHoldChange(t) {}
  onTap(t, A) {
    if (!this.canvas) return;
    const n = this.canvas.getBoundingClientRect();
    (this.pointer.set(((t - n.left) / n.width) * 2 - 1, -((A - n.top) / n.height) * 2 + 1),
      this.raycaster.setFromCamera(this.pointer, this.camera));
    const p = Array.from(this.records.values()).map((u) => u.group),
      l = this.raycaster.intersectObjects(p, true);
    for (const u of l) {
      let o = u.object;
      for (; o && !o.userData.bodyId;) o = o.parent;
      if (o?.userData.bodyId) {
        const id = String(o.userData.bodyId);
        // seconde touche sur la Terre déjà approchée : la page « La Terre sous cloche »
        if (id === "earth" && TERRE.disponible && this.systemId === "solar" && this.view === "body" && this.selectedId === id)
          this.demande = { id: "terre", date: this.date.toISOString() };
        // seconde touche sur le Soleil déjà approché : on plonge dedans (Hélios)
        else if (id === "star-g" && this.systemId === "solar" && this.view === "body" && this.selectedId === id)
          this.demande = { id: "soleil", options: [["date", this.date.toISOString()]] };
        else this.selectBody(id);
        return;
      }
    }
  }
  /* La chute vers la Terre et son retour (asteria-terre.js). v : { sens 1 aller, 0 garder, -1 rendre ; duree (ms) ;
     rayon (pixels de l'écran) à atteindre ; date } ou null. Le temps du Système solaire s'arrête pendant ce trajet. */
  plongee(v) {
    const avant = this.trajet;
    if (!v) return void (this.trajet = undefined);
    const terre = this.records.get("earth");
    if (this.selectedId !== "earth" || this.view !== "body") this.selectBody("earth");
    this.crossing = undefined;
    this.trajet = {
      ...v,
      t0: performance.now(),
      vue: vueTerre(new Date(v.date)),
      depart: v.sens < 0 && avant ? avant.r : 0,
      poids: v.sens < 0 && avant ? avant.w : 1,
      cale: false,
      foyer: this.currentFocus.clone(),
    };
    terre.group.scale.setScalar(1);
    if (v.sens === 0) this.currentFocus.copy(terre.world);
  }
  // place la caméra et tourne le globe selon le trajet ; rend de quoi remettre le globe comme il était
  suivreTrajet() {
    const v = this.trajet,
      terre = this.records.get("earth"),
      R = rayonAffiche(terre.def),
      borne01 = (x) => borne(x, 0, 1),
      doux = (x) => x * x * (3 - 2 * x),
      ms = performance.now() - v.t0,
      u = borne01(ms / v.duree),
      k = this.canvas.clientHeight / 2 / Math.tan((this.camera.fov * Math.PI) / 360),
      rayon = (d) => k / Math.sqrt(Math.max(1e-3, (d / R) ** 2 - 1)),
      naturel = rayon(this.currentDistance);
    let r = v.rayon,
      w = 1,
      f = 1;
    if (v.sens > 0) {
      // un pas en arrière, puis la chute ; elle finit encore en mouvement, la page la prolonge (asteria-terre.js)
      const recul = MOUVEMENT_REDUIT ? naturel : Math.min(naturel, v.rayon * 0.62),
        a = 0.35,
        x = borne01((u - a) / (1 - a));
      r =
        u < a
          ? naturel * Math.pow(recul / naturel, doux(u / a))
          : recul * Math.pow(v.rayon / recul, x * x * (3 - 2 * x) + 0.357 * x * x * (x - 1));
      w = doux(borne01(u / 0.8));
      f = doux(borne01(u / 0.4));
    } else if (v.sens < 0) {
      r = (v.depart || v.rayon) * Math.pow(naturel / (v.depart || v.rayon), doux(u));
      w = (1 - doux(u)) * v.poids;
    }
    ((v.r = r), (v.w = w));
    const foyer = v.foyer.clone().lerp(terre.world, v.sens > 0 ? f : 1),
      dist = R * Math.sqrt(1 + (k / r) ** 2);
    this.camera.position.sub(this.currentFocus).setLength(dist).add(foyer);
    (v.sens <= 0 || f >= 1) && this.currentFocus.copy(terre.world);
    this.camera.lookAt(foyer);
    this.camera.updateMatrixWorld(true);
    // le globe présente la face où la page s'ouvrira
    const s = terre.surface,
      vers = new THREE.Matrix4().extractRotation(this.camera.matrixWorld).multiply(v.vue.versCamera),
      parent = terre.group.getWorldQuaternion(new THREE.Quaternion()).invert(),
      cible = parent.multiply(new THREE.Quaternion().setFromRotationMatrix(vers));
    if (v.sens <= 0 && !v.cale) {
      // au retour, sa rotation ordinaire repart de la même face
      v.cale = true;
      s.rotation.set(0, 2 * Math.atan2(cible.y, cible.w), 0);
    }
    const repos = s.quaternion.clone(),
      soleil = v.vue.soleil.clone().transformDirection(vers);
    s.quaternion.slerp(cible, w);
    const vrais = [];
    terre.group.children.forEach((o) => {
      const l = o.material?.uniforms?.uSunDirection;
      l && (vrais.push([l.value, l.value.clone()]), l.value.lerp(soleil, w).normalize());
    });
    terre.group.updateMatrixWorld(true);
    return () => {
      s.quaternion.copy(repos);
      vrais.forEach(([l, x]) => l.copy(x));
    };
  }
  setOption(t, A) {
    if (t === "plongerTerre") this.demande = { id: "terre", date: this.date.toISOString() };
    else if (t === "plonger") this.demande = { id: "soleil", options: [["date", this.date.toISOString()]] };
    else if (t === "playing" && typeof A == "boolean") this.playing = A;
    else if (t === "speed" && typeof A == "number") this.speedDaysPerSecond = borne(A, 0, 1e3);
    else if (t === "resetTime")
      ((this.date = new Date(this.startDate)),
        (this.ephemerisAccumulator = 1),
        this.updateEphemerides(),
        this.buildOrbitLines());
    else if (t === "date" && typeof A == "string") {
      const n = new Date(A);
      Number.isNaN(n.getTime()) ||
        ((this.date = n), (this.ephemerisAccumulator = 1), this.updateEphemerides(), this.buildOrbitLines());
    } else
      t === "selectBody" && typeof A == "string"
        ? this.selectBody(A)
        : t === "focusMoon" && typeof A == "string"
          ? this.selectBody(A)
          : t === "systemView"
            ? (this.view !== "system" && this.beginCrossing(),
              (this.view = "system"),
              (this.userInteracted = false),
              (this.zoomFactor = 1),
              this.updateOrbitVisibility())
            : t === "scaleMode" && (A === "compressed" || A === "linear")
              ? ((this.scaleMode = A),
                (this.zoomFactor = 1),
                this.buildOrbitLines(),
                this.updateEphemerides())
              : t === "quality" &&
                (A === "auto" || A === "tablet" || A === "high") &&
                (this.factory.setQuality(A), this.buildSystem(), this.updateEphemerides());
  }
  selectBody(t) {
    const A = this.records.get(t);
    if (A) {
      if (
        ((this.view !== "body" || this.selectedId !== t) && this.beginCrossing(),
        (this.selectedId = t),
        (this.view = "body"),
        (this.userInteracted = true),
        (this.zoomFactor = 1),
        A.def.kind !== "star")
      ) {
        const n = Math.atan2(-A.world.x, -A.world.z) + 0.49;
        this.targetAzimuth =
          this.currentAzimuth +
          Math.atan2(Math.sin(n - this.currentAzimuth), Math.cos(n - this.currentAzimuth));
      }
      ((this.targetElevation = A.def.hasRings ? 0.27 : 0.28),
        A.surface && t === "earth" && (A.surface.rotation.y = this.targetAzimuth - 1.6),
        this.updateOrbitVisibility());
    }
  }
  update(t, A, n) {
    (this.playing &&
      !this.trajet &&
      ((this.date = new Date(this.date.getTime() + t * this.speedDaysPerSecond * m2)),
      (this.ephemerisAccumulator += t),
      this.ephemerisAccumulator >= 1 / 15 && ((this.ephemerisAccumulator = 0), this.updateEphemerides())),
      this.userInteracted
        ? this.view === "body" && (this.targetAzimuth += t * 0.018)
        : (this.targetAzimuth += t * 0.045));
    const p = this.records.get(this.selectedId);
    if (p) {
      if (this.view === "system")
        (this.targetFocus.set(0, 0, 0),
          (this.targetDistance =
            (1 / Math.min(1, this.camera.aspect)) *
            (this.scaleMode === "linear"
              ? this.systemId === "solar"
                ? 674
                : 13
              : this.systemId === "solar"
                ? 43
                : 12) *
            this.zoomFactor));
      else {
        this.targetFocus.copy(p.world);
        const i = rayonAffiche(p.def);
        this.targetDistance =
          (1 / Math.min(1, this.camera.aspect)) *
          Math.max(0.32, i * (p.def.hasRings ? 8.35 : 4.52)) *
          this.zoomFactor;
      }
      p.surface?.rotateY(t * (p.def.rotationHours < 0 ? -1 : 1) * (p.def.kind === "star" ? 0.047 : 0.064));
    }
    const l = p?.def.parentId ?? p?.def.id;
    for (const i of this.records.values()) {
      if (i.def.kind === "moon") continue;
      const g = this.view === "body" && l !== i.def.id,
        d = amortir(i.group.scale.x, g ? (i.def.kind === "star" ? 0.14 : 0.022) : 1, 4.7, t);
      i.group.scale.setScalar(d);
    }
    this.root.updateMatrixWorld(true);
    for (const i of this.records.values()) i.def.parentId && i.group.getWorldPosition(i.world);
    ((this.currentAzimuth = amortir(this.currentAzimuth, this.targetAzimuth, 6, t)),
      (this.currentElevation = amortir(this.currentElevation, this.targetElevation, 6, t)),
      (this.currentDistance = amortir(this.currentDistance, this.targetDistance, 2.45, t)),
      this.currentFocus.lerp(this.targetFocus, 1 - Math.exp(-3.85 * t)));
    const u = this.crossing;
    if (u) {
      const i = u.origin.distanceTo(this.targetFocus),
        g = 1.6 + Math.min(2.5, Math.log1p(i) * 0.78);
      u.time += t;
      const d = Math.min(1, u.time / g),
        O = (B) => B * B * (3 - 2 * B),
        I = O(borne((d - 0.12) / 0.76, 0, 1)),
        b = O(d),
        H = Math.sin(d * Math.PI) ** 2;
      (this.currentFocus.lerpVectors(u.origin, this.targetFocus, I),
        (this.currentDistance = u.distance * (1 - b) + this.targetDistance * b + H * i * 1.14),
        (this.currentElevation = u.elevation * (1 - b) + this.targetElevation * b + H * 0.28),
        (this.currentAzimuth = u.bearing * (1 - b) + this.targetAzimuth * b),
        d >= 1 && (this.crossing = undefined));
    }
    const o = Math.cos(this.currentElevation);
    (this.camera.position.set(
      this.currentFocus.x + Math.sin(this.currentAzimuth) * o * this.currentDistance,
      this.currentFocus.y + Math.sin(this.currentElevation) * this.currentDistance,
      this.currentFocus.z + Math.cos(this.currentAzimuth) * o * this.currentDistance,
    ),
      this.camera.lookAt(this.currentFocus),
      this.camera.updateMatrixWorld(true));
    const remettre = this.trajet && this.suivreTrajet();
    for (const i of this.surfaceMaterials) i.uniforms.uTime.value = A;
    for (const i of this.atmosphereMaterials) i.uniforms.uTime && (i.uniforms.uTime.value = A);
    for (const i of this.ringMaterials) i.uniforms.uTime.value = A;
    (p && this.view === "body"
      ? ((this.selectionHalo.visible = false),
        this.selectionHalo.position.copy(p.world),
        this.selectionHalo.quaternion.copy(this.camera.quaternion),
        this.selectionHalo.scale.setScalar(rayonAffiche(p.def) * 1.28),
        this.selectionHalo.material.color.set(p.def.accent))
      : (this.selectionHalo.visible = false),
      this.updateLabels());
    const res = n.getDrawingBufferSize(this.tmpRes || (this.tmpRes = new THREE.Vector2()));
    (this.root.traverse((o) => o.material?.uniforms?.uRes && o.material.uniforms.uRes.value.copy(res)),
      n.render(this.scene, this.camera));
    remettre && remettre();
  }
  updateLabels() {
    const t = [],
      A = this.records.get(this.selectedId),
      n = A?.def.parentId ? this.records.get(A.def.parentId) : A,
      p = (l) => {
        if ((this.tmp.copy(l.world).project(this.camera), this.tmp.z < -1 || this.tmp.z > 1)) return;
        const u = (this.tmp.x + 1) * 0.5,
          o = (1 - this.tmp.y) * 0.5;
        u < 0.03 ||
          u > 0.97 ||
          o < 0.1 ||
          o > 0.86 ||
          t.push({
            id: l.def.id,
            name: l.def.name,
            kind: l.def.kind,
            x: u,
            y: o,
            opacity: l.def.id === this.selectedId ? 0.95 : 0.58,
            selected: l.def.id === this.selectedId,
            radiusKm: l.def.radiusKm,
          });
      };
    if (this.view === "system") {
      p(this.records.get(this.system.star.id));
      for (const l of this.system.planets) p(this.records.get(l.id));
    } else if (A) {
      (p(A), n && n !== A && p(n));
      for (const l of n?.def.moons ?? []) p(this.records.get(l.id));
    }
    this.labels = t;
  }
  getTelemetry() {
    const t = this.records.get(this.selectedId) ?? this.records.get(this.system.star.id),
      A = t.def.parentId ? parentDeLune(this.system, t.def.id) : undefined,
      p = corpsDuSysteme(this.system).map((I) => ({
        id: I.id,
        name: I.name,
        kind: I.kind,
        parent: I.parentId,
      })),
      u = ((A ?? (t.def.moons.length ? t.def : undefined))?.moons ?? []).map((I) => ({
        id: I.id,
        name: I.name,
        kind: I.kind,
      }));
    let o;
    t.def.kind === "star"
      ? (o = 0)
      : t.def.parentId && A
        ? (o = this.records.get(A.id)?.world.length())
        : (o = positionCorps(this.systemId, t.def, this.date).length());
    let i;
    t.def.parentId && (i = positionLune(this.systemId, t.def, this.date).length() * vg);
    const g = (this.records.get(this.system.star.id)?.world ?? new THREE.Vector3())
        .clone()
        .sub(t.world)
        .normalize(),
      d = this.camera.position.clone().sub(t.world).normalize(),
      O = borne((1 + g.dot(d)) * 0.5, 0, 1);
    return {
      solar: {
        systemId: this.systemId,
        systemName: this.system.name,
        dateISO: this.date.toISOString(),
        startDateISO: this.startDate.toISOString(),
        daysSinceStart: (this.date.getTime() - this.startDate.getTime()) / m2,
        playing: this.playing,
        speedDaysPerSecond: this.speedDaysPerSecond,
        view: this.view,
        selectedBodyId: t.def.id,
        selectedBodyName: t.def.name,
        selectedBodyKind: t.def.kind,
        parentName: A?.name,
        bodyRadiusKm: t.def.radiusKm,
        distanceFromSunAU: o,
        distanceFromParentKm: i,
        phaseFraction: O,
        scaleMode: this.scaleMode,
        sizeNote:
          this.scaleMode === "compressed"
            ? "Distances logarithmiques (forme des orbites préservée) • Rayons exagérés"
            : "Distances linéaires en UA • Rayons exagérés",
        labels: this.labels,
        bodyOptions: p,
        moonOptions: u,
      },
    };
  }
  dispose() {
    (this.factory.dispose(),
      this.scene?.traverse((t) => {
        const A = t;
        A.geometry && A.geometry.dispose();
        const n = A.material;
        Array.isArray(n) ? n.forEach((p) => p.dispose()) : n && n.dispose();
      }));
  }
}
class SceneBerceau {
  dprMultiplier = 1;
  scene;
  camera;
  diskMat;
  dustMat;
  jetMat;
  starMat;
  glowTex;
  diskTex;
  planets = [];
  targetAzimuth = 0.7;
  currentAzimuth = 0.7;
  targetElevation = 0.42;
  currentElevation = 0.42;
  targetDive = 0.15;
  currentDive = 0.15;
  userInteracted = false;
  init(t, A, n) {
    ((this.scene = new THREE.Scene()), (this.camera = new THREE.PerspectiveCamera(46, A / n, 0.1, 300)));
    const p = new THREE.TextureLoader();
    ((this.diskTex = p.load(IMG_DISQUE_BERCEAU)),
      (this.diskTex.colorSpace = THREE.SRGBColorSpace),
      (this.diskTex.minFilter = THREE.LinearMipmapLinearFilter),
      (this.diskTex.generateMipmaps = true),
      (this.glowTex = this.makeGlowTexture()),
      this.scene.add(this.buildStars()),
      (this.starMat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 } },
        vertexShader:
          "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: `
        uniform float uTime; varying vec3 vP;
        void main(){
          float g = 0.75 + 0.25*sin(uTime*2.2 + vP.x*9.0)*sin(uTime*1.7 + vP.y*7.0);
          vec3 col = mix(vec3(1.0,0.45,0.15), vec3(1.0,0.85,0.6), g*0.6);
          gl_FragColor = vec4(col*(1.1+g*0.5), 1.0);
        }`,
      })));
    const l = new THREE.Mesh(new THREE.SphereGeometry(1.05, 40, 28), this.starMat);
    this.scene.add(l);
    const u = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: 16757611,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    (u.scale.set(7.5, 7.5, 1),
      this.scene.add(u),
      (this.diskMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uMap: { value: this.diskTex },
          uTime: { value: 0 },
          uSpin: { value: 1 },
          uOpacity: { value: 0.95 },
          uTint: { value: new THREE.Vector3(1.05, 0.95, 0.85) },
        },
        vertexShader:
          "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: `
        uniform sampler2D uMap; uniform float uTime; uniform float uSpin; uniform float uOpacity; uniform vec3 uTint;
        varying vec2 vUv;
        void main(){
          vec2 c = vUv - 0.5;
          float r = length(c);
          if (r > 0.5 || r < 0.085) discard;
          float a = atan(c.y, c.x);
          // Rotation képlérienne : l'intérieur tourne plus vite
          float w = uSpin * (0.55 / (0.35 + r*2.2));
          vec2 uv=.5+r*vec2(cos(a+uTime*w*.12),sin(a+uTime*w*.12));
          vec3 tex = texture2D(uMap, uv).rgb;
          float edge = (1.0-smoothstep(0.42, 0.5, r)) * smoothstep(0.085, 0.13, r);
          gl_FragColor = vec4(pow(tex, vec3(.69))*uTint*1.25, edge*uOpacity);
        }`,
      })));
    const o = new THREE.Mesh(new THREE.PlaneGeometry(21, 21), this.diskMat);
    ((o.rotation.x = -Math.PI / 2),
      (o.renderOrder = 2),
      this.scene.add(o),
      (this.dustMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 } },
        vertexShader:
          "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: `
        uniform float uTime; varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        void main(){
          vec2 c = vUv - 0.5; float r = length(c);
          if (r > 0.5 || r < 0.1) discard;
          float a = atan(c.y, c.x);
          float n = .44+.26*sin(255.*r+1.6*sin(a*3.+r*42.-uTime*.35))+.18*sin(460.*r+3.*sin(4.*a+uTime*.18))+.12*cos(700.*r+cos(a*7.));
          float gaps = (.24+.76*smoothstep(.04,.89,n))*(1.-.94*exp(-pow(abs(abs(r-.28)*98.),2.)))*(1.-.86*exp(-pow(abs(abs(r-.37)*155.),2.)));
          float ring = smoothstep(0.1, 0.2, r)*(1.0-smoothstep(0.34, 0.5, r));
          vec3 col = mix(vec3(0.9,0.55,0.25), vec3(0.5,0.7,0.9), smoothstep(0.15,0.45,r));
          gl_FragColor = vec4(col, gaps*ring*0.25);
        }`,
      })));
    const i = new THREE.Mesh(new THREE.PlaneGeometry(21, 21), this.dustMat);
    ((i.rotation.x = -Math.PI / 2),
      (i.position.y = 0.06),
      (i.renderOrder = 3),
      this.scene.add(i),
      (this.jetMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 } },
        vertexShader:
          "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
        fragmentShader: `
        uniform float uTime; varying vec2 vUv;
        void main(){
          float flick = 0.7 + 0.3*sin(uTime*7.0 + vUv.y*22.0);
          float core=.42+.14*sin(vUv.x*56.55+vUv.y*3.+uTime);
          float fade=vUv.y*vUv.y;
          vec3 col = mix(vec3(0.4,0.75,1.0), vec3(0.7,0.9,1.0), core);
          gl_FragColor = vec4(col, core*fade*0.4*flick);
        }`,
      })));
    for (const O of [1, -1]) {
      const I = new THREE.Mesh(new THREE.ConeGeometry(0.85, 11, 24, 1, true), this.jetMat);
      ((I.position.y = O * 6.2), O > 0 && (I.rotation.z = Math.PI), (I.renderOrder = 4), this.scene.add(I));
    }
    const g = [
      { r: 3.4, size: 0.22, color: 16767392, speed: 0.5 },
      { r: 5.6, size: 0.34, color: 10475775, speed: 0.32 },
      { r: 7.8, size: 0.26, color: 16756874, speed: 0.22 },
    ];
    this.scene.add(new THREE.AmbientLight(16768685, 0.09));
    const d = new THREE.PointLight(16770771, 8.5, 0, 0.35);
    this.scene.add(d);
    for (const O of g) {
      const I = new THREE.Mesh(
          new THREE.SphereGeometry(O.size, 20, 14),
          new THREE.MeshStandardMaterial({ color: O.color, roughness: 0.65 }),
        ),
        b = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.glowTex,
            color: O.color,
            transparent: true,
            opacity: 0.15,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
      (b.scale.set(O.size * 6, O.size * 6, 1),
        I.add(b),
        this.scene.add(I),
        this.planets.push({ mesh: I, glow: b, radius: O.r, speed: O.speed, phase: Math.random() * 6.28 }));
    }
  }
  buildStars() {
    const t = hasardGraine(4102),
      A = 1600,
      n = new Float32Array(A * 3),
      p = new Float32Array(A * 3);
    for (let u = 0; u < A; u++) {
      const o = 90 + t() * 130,
        i = t() * 2 - 1,
        g = t() * Math.PI * 2,
        d = Math.sqrt(1 - i * i);
      ((n[u * 3] = o * d * Math.cos(g)),
        (n[u * 3 + 1] = Math.abs(o * i) * 0.6 - 8),
        (n[u * 3 + 2] = o * d * Math.sin(g)));
      const O = 0.3 + t() * 0.6;
      ((p[u * 3] = O), (p[u * 3 + 1] = O * 0.93), (p[u * 3 + 2] = O * 0.98));
    }
    const l = new THREE.BufferGeometry();
    return (
      l.setAttribute("position", new THREE.BufferAttribute(n, 3)),
      l.setAttribute("color", new THREE.BufferAttribute(p, 3)),
      new THREE.Points(
        l,
        new MateriauPointsEtoiles({
          size: 0.55,
          vertexColors: true,
          transparent: true,
          opacity: 0.6,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      )
    );
  }
  makeGlowTexture() {
    const t = document.createElement("canvas");
    t.width = t.height = 128;
    const A = t.getContext("2d"),
      n = A.createRadialGradient(64, 64, 0, 64, 64, 64);
    return (
      n.addColorStop(0, "rgba(255,255,255,1)"),
      n.addColorStop(0.25, "rgba(255,230,190,0.4)"),
      n.addColorStop(1, "rgba(0,0,0,0)"),
      (A.fillStyle = n),
      A.fillRect(0, 0, 128, 128),
      new THREE.CanvasTexture(t)
    );
  }
  resize(t, A) {
    ((this.camera.aspect = t / Math.max(1, A)), this.camera.updateProjectionMatrix());
  }
  onDrag(t, A) {
    ((this.userInteracted = true),
      (this.targetAzimuth -= t * 0.006),
      (this.targetElevation = borne(this.targetElevation + A * 0.006, 0.06, 1.45)));
  }
  onPinch(t) {
    ((this.userInteracted = true), (this.targetDive = borne(this.targetDive + t * 0.4, 0, 1)));
  }
  onHoldChange(t) {}
  setOption(t, A) {
    t === "dive" &&
      typeof A == "number" &&
      ((this.userInteracted = true), (this.targetDive = borne(A, 0, 1)));
  }
  update(t, A, n) {
    (this.userInteracted ||
      ((this.targetAzimuth += t * 0.07), (this.targetDive = 0.15 + (Math.sin(A * 0.1) * 0.5 + 0.5) * 0.25)),
      (this.currentAzimuth = amortir(this.currentAzimuth, this.targetAzimuth, 5, t)),
      (this.currentElevation = amortir(this.currentElevation, this.targetElevation, 5, t)),
      (this.currentDive = amortir(this.currentDive, this.targetDive, 4, t)));
    const p = 20 - this.currentDive * 12.5,
      l = Math.cos(this.currentElevation);
    (this.camera.position.set(
      Math.sin(this.currentAzimuth) * l * p,
      Math.sin(this.currentElevation) * p,
      Math.cos(this.currentAzimuth) * l * p,
    ),
      this.camera.lookAt(0, 0.4, 0),
      (this.diskMat.uniforms.uTime.value = A),
      (this.dustMat.uniforms.uTime.value = A),
      (this.jetMat.uniforms.uTime.value = A),
      (this.starMat.uniforms.uTime.value = A));
    for (const u of this.planets) {
      const o = u.phase + A * u.speed;
      u.mesh.position.set(Math.cos(o) * u.radius, 0.1, Math.sin(o) * u.radius);
    }
    n.render(this.scene, this.camera);
  }
  getTelemetry() {
    return {
      protoplanet: {
        dive: this.currentDive,
        layerFocus:
          this.currentDive > 0.66
            ? "Bord interne & zone d’évaporation"
            : this.currentDive > 0.33
              ? "Sillons des protoplanètes"
              : "Disque, jets et jeune étoile",
      },
    };
  }
  dispose() {
    (this.diskTex?.dispose(),
      this.glowTex?.dispose(),
      this.scene?.traverse((t) => {
        t.geometry && t.geometry.dispose();
        const A = t.material;
        Array.isArray(A) ? A.forEach((n) => n.dispose()) : A && A.dispose();
      }));
  }
}
class SceneDiverse {
  constructor(t) {
    this.id = t;
  }
  id;
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(42, 1, 0.04, 180);
  root = new THREE.Group();
  dprMultiplier = 1;
  yaw = 0;
  pitch = 0;
  z = 1;
  zoom = 1;
  factory = new FabriqueAstres("auto");
  body;
  profile = 0;
  time = { value: 0 };
  init(t, A, n) {
    (this.resize(A, n), this.scene.add(this.root));
    const p = hasardGraine(571),
      l = creerBruitSimplex3D(p), // (ne sert plus, mais consomme le hasard : la comète garde le même tirage)
      u = () => p() + p() + p() + p() - 2,
      g = Math.sin;
    let d = [],
      O = [],
      I = [];
    const b = (V, J, C, y, K, P, M = 0) => {
        (d.push(V, J, C), O.push(...y.map((E) => E * K)), I.push(P, p(), M));
      },
      H = [0.24, 0.57, 1],
      B = [1, 0.59, 0.22],
      j = [1, 0.16, 0.29],
      T = [0.74, 0.9, 1],
      W = (V) => {
        let J = new THREE.BufferGeometry();
        for (let [K, P] of Object.entries({ position: d, tint: O, attr: I }))
          J.setAttribute(K, new THREE.Float32BufferAttribute(P, 3));
        let C = new THREE.ShaderMaterial({
            uniforms: { t: this.time, res: { value: n } },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            vertexShader: `
 uniform float t,res;attribute vec3 tint,attr;varying vec3 v;varying float spike;
 void main(){
 vec3 pos=position;
 if(attr.z>0.){float f=t*attr.z;pos.xy=mat2(cos(f),sin(f),-sin(f),cos(f))*pos.xy;}
 if(attr.z<0.){float u=fract(attr.y+t*.047);pos*=u; }
 vec4 mv=modelViewMatrix*vec4(pos,1.);
 gl_Position=projectionMatrix*mv;
 float size=attr.x*res/720.*12./max(.1,-mv.z);
 gl_PointSize=clamp(size,1.35,145.);
 spike=step(.62,tint.r+tint.g+tint.b);
 v=tint*clamp(size/1.35,.35,1.)*smoothstep(.1,2.,-mv.z)*(.90+.10*sin(attr.y*531.+t*(.33+attr.y)));
 if(attr.z<0.)v*=1.-smoothstep(.45,1.,fract(attr.y+t*.047));
 }`,
            fragmentShader: `varying vec3 v;varying float spike;void main(){
 vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);
 float b=exp(-d*11.)+.145*exp(-d*3.4)+spike*(exp(-d*70.)+.26*exp(-min(abs(q.x),abs(q.y))*58.-d*4.));
 gl_FragColor=vec4(v*b*(1.-smoothstep(.74,1.,d)),1.);}`,
          }),
          y = new THREE.Points(J, C);
        ((y.frustumCulled = false), V.add(y), (d = []), (I = []), (O = []));
      };
    for (let V = 0; V < 5600; V++)
      b(u() * 42, u() * 27, -8 - p() * 45, p() < 0.25 ? B : T, 0.1 + p() ** 5 * 0.75, 4 + p() ** 12 * 30);
    W(this.scene);
    const m = (V, J, C, y, K) => {
      (b(V, J, C, y, 0.19, 80 * K), b(V, J, C, y, 0.41, 28 * K), b(V, J, C, T, 1, 13 * K));
    };
    let U = this.id;
    if (U === "halley") {
      for (let J = 0; J < 32e3; J++) {
        let C = p() < 0.54,
          y = p() * 11,
          K = C ? 0.04 + y * 0.24 : 0.035 + y * 0.072;
        b(
          y,
          u() * K + (C ? -0.057 * y * y : 0.063 * y * g(y * 2.2)),
          u() * K,
          C ? B : H,
          0.053,
          6 + p() * 9,
          -1,
        );
      }
      (this.root.position.set(-3.35, -1.34, 0),
        (this.root.rotation.z = 0.52),
        m(0, 0, 0, [0.18, 1, 0.85], 3),
        b(0, 0, 0, [0.1, 1, 0.8], 0.58, 115));
      let V = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.11, 1),
        new THREE.MeshBasicMaterial({ color: 12244185 }),
      );
      ((V.scale.x = 1.6), this.root.add(V));
    } else if (U === "stars") this.setOption("profile", 0);
    // (les galaxies m31, m51, m104 et m13 passent par ScenePhotoVolume : leurs anciennes branches ont été retirées)
    (W(this.root), this.resize(A, n));
  }
  resize(t, A) {
    ((this.cam.aspect = t / A), this.cam.updateProjectionMatrix());
    // la comète en portrait : redressée, la queue monte en diagonale au lieu de sortir par la droite
    this.id === "halley" &&
      (t < A
        ? (this.root.position.set(-1.25, -2.9, 0), (this.root.rotation.z = 1.02))
        : (this.root.position.set(-3.35, -1.34, 0), (this.root.rotation.z = 0.52)));
  }
  onDrag(t, A) {
    ((this.yaw += t * 0.005), (this.pitch += A * 0.005));
  }
  onPinch(t) {
    this.zoom = borne(this.zoom * Math.exp(-t), 0.22, 2.6);
  }
  onHoldChange() {}
  setOption(t, A) {
    (t === "profile" &&
      ((this.profile = +A),
      this.body && (this.root.remove(this.body), this.body.traverse((n) => n.material?.dispose())),
      (this.body = this.factory.create(FAMILLES_STELLAIRES[+A])),
      this.body.scale.setScalar(2.46 / this.body.children[0].scale.x),
      this.root.add(this.body)),
      t === "zoom" && (this.zoom = A));
  }
  getTelemetry() {
    return { atlas: { profile: this.profile, zoom: this.zoom } };
  }
  update(t, A, n) {
    ((this.time.value = A),
      (this.z = amortir(this.z, this.zoom, 3, t)),
      (this.cam.position.z = (12 * this.z) / Math.min(1, this.cam.aspect * 1.14)),
      (this.root.rotation.y =
        this.yaw + Math.sin(A * 0.09) * 0.15),
      (this.root.rotation.x = this.pitch + Math.sin(A * 0.064) * 0.07),
      this.scene.traverse((p) => {
        let l = p.material?.uniforms;
        (l?.res && (l.res.value = n.domElement.height), l?.uTime && (l.uTime.value = A));
      }),
      n.render(this.scene, this.cam));
  }
  dispose() {
    (this.scene.traverse((t) => {
      (t.geometry?.dispose(), t.material?.dispose());
    }),
      this.factory.dispose());
  }
}
/* Éclipse de Soleil vue du sol. Le disque de la Lune (1,026 fois le disque solaire) glisse devant le Soleil : premier
   contact, phase partielle sur un ciel de jour (la Lune, éclairée par derrière, a la couleur du ciel), grains de Baily
   (la photosphère passe entre les reliefs du limbe lunaire), anneau de diamant, chromosphère rose (raies Hα 656,3 nm,
   Hβ 486,1 nm et de l'hélium 587,6 nm), puis totalité : le ciel s'assombrit, la couronne apparaît. La clarté du ciel
   suit la part du disque solaire encore découverte, calculée exactement (aire d'intersection de deux disques). */
function partDecouverte(d, rL) {
  // part du disque solaire (rayon 1) que ne couvre pas un disque de rayon rL dont le centre est à d
  if (d >= 1 + rL) return 1;
  if (d <= rL - 1) return 0;
  const a = Math.acos(borne((d * d + 1 - rL * rL) / (2 * d), -1, 1)),
    b = Math.acos(borne((d * d + rL * rL - 1) / (2 * d * rL), -1, 1)),
    k = 0.5 * Math.sqrt(Math.max(0, (-d + 1 + rL) * (d + 1 - rL) * (d - 1 + rL) * (d + 1 + rL)));
  return 1 - (a + rL * rL * b - k) / Math.PI;
}
const RAYON_LUNE_ECLIPSE = 1.026;
let PROCHAINE_ECLIPSE = null;
function prochaineEclipseTotale() {
  if (PROCHAINE_ECLIPSE !== null) return PROCHAINE_ECLIPSE;
  PROCHAINE_ECLIPSE = "";
  try {
    let e = Astronomy.SearchGlobalSolarEclipse(new Date());
    for (let i = 0; i < 12 && e.kind !== "total"; i++) e = Astronomy.NextGlobalSolarEclipse(e.peak);
    e.kind === "total" &&
      (PROCHAINE_ECLIPSE = e.peak.date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }));
  } catch (x) {}
  return PROCHAINE_ECLIPSE;
}
class SceneEclipse {
  dprMultiplier = 0.98;
  scene = new THREE.Scene();
  cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  progress = 0.496;
  targetProgress = 0.496;
  autoPlay = true;
  zoom = 1;
  targetZoom = 1;
  tilt = 0.08;
  timer = 0;
  direction = 1;
  ciel = 0;
  u = {
    solar: { value: chargerTextureCiel("sun") },
    t: { value: 0 },
    p: { value: 0 },
    a: { value: 1 },
    z: { value: 1 },
    tilt: { value: 0 },
    ciel: { value: 0 },
    halpha: { value: new THREE.Vector3(...couleurRaies([[656.3, 1], [486.1, 0.3], [587.6, 0.12], [434.0, 0.1]])) },
    photo: { value: new THREE.Vector3(...planckCieLineaire(5772)) },
  };
  init(t, A, n) {
    (this.resize(A, n),
      (this.mat = new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: `
 uniform float p,t,a,z,tilt,ciel;
 uniform vec3 halpha,photo;
 uniform sampler2D solar;varying vec2 v;
 float hash(float x){return fract(sin(x*51.41+4.)*1337.513);}
 float noise(float x){float f=fract(x);return mix(hash(floor(x)),hash(floor(x)+1.),f*f*(3.-2.*f));}
 float cloud(float x){return .47*noise(x)+.265*noise(x*2.15)+.15*noise(x*4.65)+.076*noise(x*9.17)+.039*noise(x*22.38);}
 void main(){
 vec2 q=(v-.5)*vec2(a,1.)*4.62/(min(1.,a)*z);
 q=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*q;
 float r=length(q),aa=max(.001,fwidth(r)),b=atan(q.y,q.x);
 float s=(p-.5)*4.85;
 vec2 m=q-vec2(s,s*.14);
 float ra=length(m),theta=atan(m.y,m.x);
 // limbe lunaire : vallées et montagnes (grains de Baily)
 float moon=${RAYON_LUNE_ECLIPSE.toFixed(3)}+.005*(noise(theta*137.)-.5)+.003*noise(theta*354.);
 float cover=smoothstep(moon-aa,moon+aa,ra);
 float total=1.-smoothstep(.028,.46,abs(s));
 // le ciel : bleu de jour, qui s'éteint avec la part du Soleil encore visible ; auréole autour du disque
 vec3 nuitT=vec3(.006,.012,.034),jour=vec3(.2,.39,.78);
 vec3 sky=mix(nuitT,jour,ciel);
 // auréole : lumière diffusée par le croissant encore visible, proportionnelle à la part découverte
 float fDec=pow(ciel,2.5);
 sky+=vec3(1.,.96,.88)*fDec*(.55*exp(-max(r-1.,0.)*2.2)+.25*exp(-max(r-1.,0.)*.6));
 vec3 c=sky;
 float couronneVis=1.-smoothstep(.0,.22,ciel);
 float chromoVis=1.-smoothstep(.0,.05,ciel);
 if(r> .93){
 float u=max(r-1.,0.);
 float phi=b+.1*sin(3.*b+t*.08)*u+.028*sin(8.*b+.6)*u;
 float rad=cloud(17.*phi+3.+sin(2.*phi)*2.+.17*sin(t*.4+7.*phi));
 float rays=.18+.88*rad+.23*cloud(phi*167.+.03*t)+.18*noise(phi*429.);
 float fan=pow(abs(cos(b+.23)),3.);
 float wave=(.62+.53*fan)*(rays+.42*cloud(phi*4.));
 float corona=exp(-u*(5.2-2.6*fan))*(.22+.77*rad*rad)*wave+exp(-u*13.)*.71;
 c+=mix(vec3(.39,.63,1.),vec3(1.,.945,.84),exp(-u*3.1))*corona*(.41+.94*total)*couronneVis;
 // chromosphère et protubérances : le rose des raies de l'hydrogène
 float spicule=cloud(47.*b+sin(93.*u+b*8.+t*.6)*.44+t*.13);
 c+=halpha*exp(-u*28.)*pow(spicule,3.)*9.*chromoVis;
 for(int i=0;i<5;i++){
 float h=float(i)*2.21+.53,dist=length(q-vec2(cos(h),sin(h))*.99);
 float loop=.065+.025*sin(4.*h+t*.3);
 c+=halpha*exp(-abs(dist-loop)*150.)*spicule*.85*chromoVis;
 }
 }
 if(r<1.){
 // la photosphère : granulation de la carte, assombrissement centre-bord, lumière blanche à peine dorée (5 772 K)
 vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));
 vec2 uv=vec2(atan(n.x,n.z)/6.283+.5+.014*sin(t*.14),asin(q.y)/3.14159+.5);
 vec3 sun=texture2D(solar,uv).rgb;
 float limb=.4+.6*pow(n.z,.55);
 vec3 ph=photo*(1.7+1.1*sun.g)*limb;
 c=mix(c,ph,smoothstep(1.,1.-aa*1.5,r));
 }
 // la Lune, éclairée par derrière : la couleur du ciel devant elle (à peine plus sombre), presque noire en totalité
 c=mix(sky*.96+vec3(.002,.0025,.003),c,cover);
 float side=s>=0.?-1.:1.;
 vec2 f=q-side*vec2(.994,.14);
 float beam=exp(-abs(abs(s)-.041)*27.);
 c+=vec3(1.,.8,.51)*beam*(2.*exp(-length(f)*16.)+.57*exp(-length(f)*3.)+exp(-abs(f.y)*242.-abs(f.x)*3.2)*.61);
 gl_FragColor=vec4(c,1.);
 }`,
      })),
      this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat)));
  }
  onPinch(t) {
    this.targetZoom = borne(this.targetZoom * Math.exp(t), 0.48, 2.1);
  }
  onDrag(t, A) {
    ((this.autoPlay = false),
      (this.targetProgress = borne(this.targetProgress + t * 0.0013, 0, 1)),
      (this.tilt += A * 0.004));
  }
  onHoldChange() {}
  setOption(t, A) {
    (t === "autoPlay" && (this.autoPlay = A),
      t === "progress" && ((this.targetProgress = A), (this.autoPlay = false)));
  }
  resize(t, A) {
    this.u.a.value = t / A;
  }
  distance() {
    return Math.abs(this.progress - 0.5) * 4.85 * Math.hypot(1, 0.14);
  }
  update(t, A, n) {
    if (this.autoPlay) {
      let p = Math.abs(this.targetProgress - 0.5);
      ((this.targetProgress += this.direction * t * (0.0012 + 0.019 * borne((p - 0.004) * 11, 0, 1))),
        (this.targetProgress >= 1 || this.targetProgress <= 0) &&
          ((this.direction *= -1), (this.targetProgress = borne(this.targetProgress, 0, 1))));
    }
    ((this.progress = amortir(this.progress, this.targetProgress, 5, t)),
      (this.zoom = amortir(this.zoom, this.targetZoom, 5, t)));
    // clarté du ciel : la part découverte du Soleil, vue par un œil qui s'adapte (puissance 0,4)
    const f = partDecouverte(this.distance(), RAYON_LUNE_ECLIPSE);
    ((this.ciel = Math.pow(f, 0.4)),
      (this.u.ciel.value = this.ciel),
      (this.u.p.value = this.progress),
      (this.u.t.value = A),
      (this.u.z.value = this.zoom),
      (this.u.tilt.value = this.tilt),
      n.render(this.scene, this.cam));
  }
  getTelemetry() {
    const t = 1 - borne(Math.abs(this.progress - 0.5) * 175, 0, 1),
      d = this.distance(),
      apres = this.progress >= 0.5,
      phase =
        d >= 1 + RAYON_LUNE_ECLIPSE
          ? apres
            ? "Après le dernier contact"
            : "Avant le premier contact"
          : d > 0.075
            ? "Phase partielle"
            : d > 0.034
              ? "Anneau de diamant"
              : d > RAYON_LUNE_ECLIPSE - 1
                ? "Grains de Baily et chromosphère"
                : "Totalité",
      date = prochaineEclipseTotale();
    return {
      eclipse: {
        progress: this.progress,
        totality: t,
        autoPlay: this.autoPlay,
        phase,
        decouvert: partDecouverte(d, RAYON_LUNE_ECLIPSE),
        prochaineTotale: date ? "Prochaine éclipse totale : " + date : "",
      },
    };
  }
  dispose() {
    (this.u.solar.value.dispose(), this.mat.dispose(), this.scene.children[0].geometry.dispose());
  }
}
/* Les aurores polaires vues de l'espace. L'ovale entoure le pôle géomagnétique (incliné de 9,6° sur l'axe de
   rotation, qui tourne avec la Terre) mais reste fixé par rapport au Soleil : plus bas côté nuit (vers 67° de latitude
   magnétique), plus haut côté jour (vers 77°), et il s'élargit avec l'activité. Chaque rideau suit à peu près une ligne
   de champ ; sa couleur vient des raies, selon l'altitude : bord inférieur net vers 100 km avec une frange violette
   (azote ionisé, 427,8 nm, et azote neutre), vert de l'oxygène (557,7 nm) vers 110 à 150 km, rouge de l'oxygène
   (630 nm) au-dessus de 200 km. Les rayons sont filtrés selon la taille du pixel : pas de marches ni de moirage. */
class SceneAurores {
  dprMultiplier = 0.9;
  scene;
  camera;
  earth;
  atmo;
  auroraGroup;
  textures = cacheTexturesPlanetes();
  sunLightDir = new THREE.Vector3(1.2, -0.18, 0.4).normalize();
  starField;
  materials = [];
  curtains = [];
  azimuth = -0.6;
  targetAzimuth = -0.6;
  elevation = 0.8;
  targetElevation = 0.8;
  dist = 8.6;
  targetDist = 8.6;
  intensity = 0.8;
  targetIntensity = 0.8;
  aspect = 1;
  axe = new THREE.Vector3(0, 1, 0);
  nuit = new THREE.Vector3(-1, 0, 0);
  init(t, A, n) {
    ((this.scene = new THREE.Scene()),
      (this.camera = new THREE.PerspectiveCamera(50, A / n, 0.1, 500)),
      this.camera.position.set(0, 4, 8),
      (this.aspect = A / Math.max(1, n)));
    const p = 2200,
      l = new Float32Array(p * 3);
    for (let g = 0; g < p; g++) {
      const d = 140 + Math.random() * 120,
        O = Math.random() * 2 - 1,
        I = Math.random() * Math.PI * 2,
        b = Math.sqrt(1 - O * O);
      ((l[g * 3] = Math.cos(I) * b * d), (l[g * 3 + 1] = O * d), (l[g * 3 + 2] = Math.sin(I) * b * d));
    }
    const u = new THREE.BufferGeometry();
    (u.setAttribute("position", new THREE.BufferAttribute(l, 3)),
      (this.starField = new THREE.Points(
        u,
        new MateriauPointsEtoiles({
          color: 14412542,
          size: 0.55,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        }),
      )),
      this.scene.add(this.starField));
    const o = materiauPlaneteTexturee("earth", this.textures.get);
    ((o.uniforms.uSunDirection.value = this.sunLightDir),
      (this.earth = new THREE.Mesh(new THREE.SphereGeometry(2.6, 112, 84), o)),
      this.scene.add(this.earth),
      this.materials.push(o));
    // limbe : la diffusion de Rayleigh, bleue côté jour, avec la lueur orangée du terminateur
    const i = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uSunDir: { value: this.sunLightDir.clone() } },
      vertexShader:
        "varying vec3 vN; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }",
      fragmentShader: `
        uniform vec3 uSunDir; varying vec3 vN; varying vec3 vW;
        void main(){
          vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vW);
          float rim=pow(1.0-abs(dot(N,V)),3.8);
          float sd=dot(N,normalize(uSunDir));
          float day=smoothstep(-0.3,0.45,sd);
          vec3 col=mix(vec3(0.08,0.18,0.6), vec3(0.35,0.72,1.0), day);
          col+=vec3(1.0,0.45,0.15)*exp(-sd*sd*40.0)*0.35;
          gl_FragColor=vec4(col, rim*(0.12+day*0.55));
        }
      `,
    });
    ((this.atmo = new THREE.Mesh(new THREE.SphereGeometry(2.74, 96, 64), i)),
      this.scene.add(this.atmo),
      this.materials.push(i),
      (this.auroraGroup = new THREE.Group()),
      this.scene.add(this.auroraGroup));
    // la bande verte contient aussi un peu de la lumière bleue de l'azote ionisé (391,4 et 427,8 nm)
    const vert = couleurRaies([[557.7, 1], [427.8, 0.15], [391.4, 0.1]]),
      rouge = couleurRaies([[630.0, 1], [636.4, 0.33]]),
      frange = couleurRaies([[427.8, 1], [391.4, 0.5], [670.5, 0.55], [662.4, 0.35]]);
    // trois arcs parallèles (le plus brillant au milieu), qui se plissent et ondulent lentement
    for (const [g, decal, poids] of [
      [0, -1.6, 0.55],
      [1, 0, 1],
      [2, 1.9, 0.7],
    ]) {
      const d = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uSeed: { value: g * 1.46 + 0.3 },
          uDecal: { value: (decal * Math.PI) / 180 },
          uPoids: { value: poids },
          uIntensity: { value: 1 },
          uAxe: { value: this.axe },
          uNuit: { value: this.nuit },
          uSoleil: { value: this.sunLightDir },
          uVert: { value: new THREE.Vector3(...vert) },
          uRouge: { value: new THREE.Vector3(...rouge) },
          uFrange: { value: new THREE.Vector3(...frange) },
        },
        vertexShader: `
 uniform float uTime, uSeed, uDecal, uIntensity;
 uniform vec3 uAxe, uNuit;
 varying float vAlt, vPhi, vPied;
 varying vec3 vW, vN;
 const float RT = 2.6;
 // colatitude magnétique de l'arc selon le temps magnétique local (phi = 0 à minuit)
 float colat(float phi, float t) {
   float c = radians(20.0 + 3.0 * uIntensity) + radians(5.0) * cos(phi) + uDecal;
   c += 0.042 * sin(3.0 * phi + t) + 0.018 * sin(7.0 * phi - 1.3 * t + sin(5.0 * phi + t));
   c += 0.006 * sin(17.0 * phi + 2.1 * t) + 0.0025 * sin(41.0 * phi - 3.0 * t);
   return c;
 }
 vec3 point(float phi, float c, float alt) {
   vec3 e1 = uNuit, e2 = cross(uAxe, uNuit);
   vec3 dir = cos(c) * uAxe + sin(c) * (cos(phi) * e1 + sin(phi) * e2);
   return dir * RT * (1.0 + alt / 6371.0 * 5.0);   // altitudes exagérées 5 fois
 }
 void main() {
   float t = uTime * 0.16 + uSeed;
   float phi = uv.x * 6.2831853;
   // pied du rideau : entre 95 et 108 km selon l'énergie des électrons
   vPied = 97.0 + 7.0 * (0.5 + 0.5 * sin(9.0 * phi + uSeed * 3.0 + 0.6 * t)) * (0.5 + 0.5 * sin(23.0 * phi - t));
   float alt = mix(vPied - 6.0, 420.0, uv.y);
   float c = colat(phi, t);
   vec3 p = point(phi, c, alt);
   vec3 tang = point(phi + 0.002, colat(phi + 0.002, t), alt) - p;
   vN = normalize(cross(tang, p));
   vAlt = alt;
   vPhi = phi;
   vW = p;
   gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
 }`,
        fragmentShader: `
 uniform float uSeed, uTime, uIntensity, uPoids;
 uniform vec3 uSoleil, uVert, uRouge, uFrange;
 varying float vAlt, vPhi, vPied;
 varying vec3 vW, vN;
 // stries le long du rideau, atténuées dès qu'elles deviennent plus fines qu'un pixel
 float stries(float x, float f) {
   float w = fwidth(x * f);
   return sin(x * f) * (1.0 - smoothstep(0.35, 1.1, w));
 }
 void main() {
   float t = uTime * 0.5 + uSeed;
   float f = vPhi + 0.02 * sin(9.0 * vPhi - t);
   float rayons = 0.5 + 0.3 * stries(f + 0.03 * t, 90.0) + 0.18 * stries(f - 0.05 * t, 210.0) + 0.12 * stries(f, 470.0);
   float nappe = 0.5 + 0.3 * sin(f * 5.0 + t * 0.7) + 0.2 * cos(f * 2.0 - t * 0.4);
   float a = vAlt;
   // émissions par altitude (km)
   float bord = smoothstep(vPied - 4.0, vPied + 2.0, a);
   float sommetVert = vPied + 22.0;
   float vert = bord * exp(-pow(abs((a - sommetVert) / (a < sommetVert ? 16.0 : 60.0)), 2.0));
   float rouge = (0.04 + 0.1 * smoothstep(0.8, 1.2, uIntensity)) * smoothstep(160.0, 230.0, a) * exp(-pow(abs((a - 260.0) / 80.0), 2.0));
   float fr = (0.25 + 0.55 * smoothstep(0.6, 1.2, uIntensity)) * bord * exp(-pow(abs((a - vPied - 1.5) / 4.5), 2.0));
   vec3 col = uVert * vert + uRouge * rouge + uFrange * fr;
   // vu par la tranche, un rideau traverse plus de matière : il paraît plus brillant
   vec3 V = normalize(cameraPosition - vW);
   float traversee = clamp(1.0 / max(0.22, abs(dot(normalize(vN), V))), 1.0, 4.0);
   // côté jour, l'aurore se perd dans la lumière diffusée
   float jour = smoothstep(-0.12, 0.2, dot(normalize(vW), uSoleil));
   // derrière la Terre : caché
   float derriere = 1.0;
   float tc = dot(-vW, V);
   if (tc > 0.0) { vec3 q = vW + V * tc; derriere = smoothstep(2.55, 2.62, length(q)); }
   float k = uIntensity * uPoids * rayons * nappe * traversee * (1.0 - 0.8 * jour) * derriere;
   // épaule douce : le cœur des rideaux pâlit au lieu de saturer
   vec3 e = col * k * 1.8;
   gl_FragColor = vec4(1.0 - exp(-e * 1.15), 1.0);
 }`,
      });
      this.materials.push(d);
      const O = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 640, 14), d);
      ((O.frustumCulled = false), this.auroraGroup.add(O), this.curtains.push(d));
    }
  }
  resize(t, A) {
    ((this.aspect = t / Math.max(1, A)),
      (this.camera.aspect = this.aspect),
      this.camera.updateProjectionMatrix());
  }
  onDrag(t, A) {
    ((this.targetAzimuth -= t * 0.005),
      (this.targetElevation = borne(this.targetElevation + A * 0.004, 0.1, 1.35)));
  }
  onPinch(t) {
    this.targetDist = borne(this.targetDist * (1 - t * 0.6), 4.2, 16);
  }
  onHoldChange(t) {}
  setOption(t, A) {
    (t === "intensity" && typeof A == "number" && (this.targetIntensity = borne(A, 0, 1.2)),
      t === "reset" &&
        ((this.targetAzimuth = -0.6),
        (this.targetElevation = 0.8),
        (this.targetDist = 8.6),
        (this.targetIntensity = 0.8)));
  }
  update(t, A, n) {
    ((this.azimuth = amortir(this.azimuth, this.targetAzimuth + A * 0.015, 4, t)),
      (this.elevation = amortir(this.elevation, this.targetElevation, 4, t)),
      (this.dist = amortir(this.dist, this.targetDist, 4, t)),
      (this.intensity = amortir(this.intensity, this.targetIntensity, 3, t)));
    // en portrait, la caméra recule pour que la Terre entière tienne dans la largeur
    const p = Math.cos(this.elevation),
      recul = this.aspect < 1 ? Math.min(1.75, 0.78 / this.aspect) : 1,
      dd = Math.max(this.dist, 0) * Math.max(1, recul);
    (this.camera.position.set(
      Math.sin(this.azimuth) * p * dd,
      Math.sin(this.elevation) * dd,
      Math.cos(this.azimuth) * p * dd,
    ),
      this.camera.lookAt(0, 0.35 / Math.max(1, recul), 0));
    const rot = -1.68 + A * 0.015,
      tilt = (9.6 * Math.PI) / 180,
      lon = rot + 1.9;
    (this.axe.set(Math.sin(tilt) * Math.cos(lon), Math.cos(tilt), -Math.sin(tilt) * Math.sin(lon)).normalize(),
      this.nuit.copy(this.sunLightDir).negate(),
      this.nuit.addScaledVector(this.axe, -this.nuit.dot(this.axe)).normalize());
    for (const l of this.materials)
      (l.uniforms.uTime && (l.uniforms.uTime.value = A),
        l.uniforms.uIntensity && (l.uniforms.uIntensity.value = this.intensity),
        l.uniforms.uSunDir && l.uniforms.uSunDir.value.copy(this.sunLightDir));
    ((this.earth.rotation.y = rot),
      (this.atmo.rotation.y = rot),
      n.setClearColor(new THREE.Color("#01030a"), 1),
      n.render(this.scene, this.camera));
  }
  getTelemetry() {
    return {
      aurora: {
        intensity: this.intensity,
        latitude: Math.round(90 - (20 + 3 * this.intensity + 5)),
        nightSide: 0.6,
      },
    };
  }
  dispose() {
    (this.textures.dispose(),
      this.scene?.traverse((t) => {
        const A = t;
        A.geometry && A.geometry.dispose();
        const n = A.material;
        Array.isArray(n) ? n.forEach((p) => p.dispose()) : n?.dispose();
      }));
  }
}
