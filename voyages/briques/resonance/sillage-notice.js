/* Sillage — notice : bibliothèques embarquées, outils écartés, textes de licences, export du visualiseur. */
(function (Sillage) {
  "use strict";
  const interne = (Sillage.interne = Sillage.interne || {});
  // depuis sillage-noyau.js
  const { classes, elem, useEffect, useState } = interne;
  // depuis sillage-icones.js
  const {
    IconeArrowUpRight,
    IconeDownload,
    IconeExternalLink,
    IconeFileCode2,
    IconeKeyboard,
    IconeShieldCheck,
    IconeX,
  } = interne;

  const TEXTES_LICENCES = `@tonaljs/chord
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/chord-detect
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/chord-type
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/collection
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/interval
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/midi
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/note
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/pcset
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/pitch
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/pitch-distance
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/pitch-interval
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/pitch-note
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/scale
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@tonaljs/scale-type
The MIT License (MIT)

Copyright (c) 2015 danigb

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



@types/estree
    MIT License

    Copyright (c) Microsoft Corporation.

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
    SOFTWARE


@types/resolve
    MIT License

    Copyright (c) Microsoft Corporation.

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
    SOFTWARE


butterchurn
MIT License

Copyright (c) 2013-2018 Jordan Berg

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


butterchurn-presets
MIT License

Copyright (c) 2013-2018 Jordan Berg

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


core-js
Copyright (c) 2014-2020 Denis Pushkarev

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


dct
The MIT License (MIT)

Copyright (c) 2015 Vail Systems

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



deepmerge
The MIT License (MIT)

Copyright (c) 2012 James Halliday, Josh Duff, and other contributors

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


fftjs
MIT License

Copyright (c) 2017 Nevo Segal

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


lodash
Copyright OpenJS Foundation and other contributors <https://openjsf.org/>

Based on Underscore.js, copyright Jeremy Ashkenas,
DocumentCloud and Investigative Reporters & Editors <http://underscorejs.org/>

This software consists of voluntary contributions made by many
individuals. For exact contribution history, see the revision history
available at https://github.com/lodash/lodash

The following license applies to all parts of this software except as
documented below:

====

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

====

Copyright and related rights for sample code are waived via CC0. Sample
code is defined as all source code displayed within the prose of the
documentation.

CC0: http://creativecommons.org/publicdomain/zero/1.0/

====

Files located in the node_modules and vendor directories are externally
maintained libraries used by this software which have their own
licenses; we recommend you read them, as their terms may differ from the
terms above.


lucide-react
ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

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


meyda
# The MIT License (MIT)

Copyright (c) 2014 Hugh A. Rawlinson, Nevo Segal, Jakub Fiala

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


pitchy
Copyright 2018-2021 Ian Johnson

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.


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
`;
  const BIBLIOTHEQUES = [
    {
      name: "Tonal.js",
      version: "scale · note",
      license: "MIT",
      url: "https://github.com/tonaljs/tonal",
      role: "Gammes et conversion des notes pour le clavier. Synthèse additive originale avec Web Audio. Tone.js étudié, non embarqué.",
    },
    {
      name: "Butterchurn",
      version: "2.6.7",
      role: "Moteur WebGL compatible MilkDrop. Sept presets, changement de preset sans interrompre l’audio.",
      license: "MIT",
      url: "https://github.com/jberg/butterchurn",
    },
    {
      name: "butterchurn-presets",
      version: "2.4.7",
      role: "Conversion des presets MilkDrop. Sept presets redistribués dans sillage-milkdrop-presets.js ; les crédits d’auteur d’origine restent dans chaque fichier JSON.",
      license: "MIT",
      url: "https://github.com/jberg/butterchurn-presets",
    },
    {
      name: "Meyda",
      version: "5.6.3",
      role: "13 MFCC par trame (fichier) et à 30 Hz (direct) : base du timbre pour les états, les sections et les retours. 0,35 ms par trame mesurée.",
      license: "MIT",
      url: "https://github.com/meyda/meyda",
    },
    {
      name: "pitchy",
      version: "4.1.0",
      role: "Hauteur par méthode de McLeod (MPM) avec clarté. Banc commun : 66/66 trames justes sur la voix (contre 50/68 en manche 1), 17/17 sur la musique (contre 75/147).",
      license: "MIT",
      url: "https://github.com/ianprime0509/pitchy",
    },
    {
      name: "simplex-noise",
      version: "4.0.3",
      role: "Champs de bruit simplex 2D : vent du Champ, rideaux de l’Aurore, ondes du Souffle. Sans dépendance, licence MIT.",
      license: "MIT",
      url: "https://github.com/jwagner/simplex-noise.js",
    },
    {
      name: "Web Audio API",
      version: "standard navigateur",
      role: "Décodage, lecture continue, analyseur stéréo, micro, horloge et graphe audio.",
      license: "spécification W3C",
      url: "https://www.w3.org/TR/webaudio/",
    },
    {
      name: "Moteur DSP Sillage",
      version: "interne",
      role: "FFT, flux spectral, chroma, autocorrélation de pulsation, sections, récurrences, classes. Code original livré dans sillage-analyse.js et sillage-moteur.js.",
      license: "MIT (code du projet)",
      url: "",
    },
    {
      name: "Preact",
      version: "11.3.0",
      role: "Interface (composants et crochets), en script classique. Export en un seul fichier HTML autonome.",
      license: "MIT",
      url: "https://preactjs.com",
    },
    {
      name: "Lucide",
      version: "0.468.0",
      role: "Pictogrammes tactiles de l’interface.",
      license: "ISC",
      url: "https://lucide.dev",
    },
  ];
  const OUTILS_ECARTES = [
    {
      name: "Autocorrélation naïve (manche 1)",
      license: "code du projet",
      verdict: "remplacée",
      reason:
        "Sur le banc commun, elle annonçait 147 hauteurs sur la musique dont 72 fausses. Remplacée par pitchy (MPM), dont la clarté sert aussi à refuser les hauteurs sur les bruits.",
    },
    {
      name: "Essentia.js",
      license: "AGPL-3.0 (double licence commerciale)",
      verdict: "non embarquée",
      reason:
        "Très riche pour tempo, tonalité et modèles pré-entraînés, mais l’export autonome doit embarquer un WASM de plusieurs mégaoctets. La licence AGPL et le coût de chargement ont été jugés disproportionnés pour cette démo hors ligne.",
    },
    {
      name: "Transformers.js",
      license: "Apache-2.0 (bibliothèque)",
      verdict: "non embarquée",
      reason:
        "Un modèle de classification audio type AST demande environ 90 Mo au premier chargement et un accès réseau : contraire à la promesse d’un HTML autonome sans attente. Aucun modèle neuronal n’est donc annoncé comme tel ; les catégories sont une heuristique locale et affichent leur confiance.",
    },
  ];
  function FeuilleNotice({ open: i, onClose: f, onExport: l }) {
    const [s, m] = useState("guide");
    useEffect(() => {
      if (!i) {
        return;
      }
      const r = (b) => {
        if (b.key === "Escape") {
          f();
        }
      };
      document.addEventListener("keydown", r);
      return () => document.removeEventListener("keydown", r);
    }, [i, f]);
    if (i) {
      return elem(
        "div",
        {
          className: "fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5",
          role: "dialog",
          "aria-modal": "true",
          "aria-label": "Notice et crédits",
        },
        elem("button", {
          className: "sheet-backdrop absolute inset-0 bg-black/70 backdrop-blur-[6px]",
          onClick: f,
          "aria-label": "Fermer la notice",
        }),
        elem(
          "div",
          {
            className:
              "modal-panel relative flex max-h-[94vh] w-full max-w-[780px] flex-col overflow-hidden rounded-[20px] border border-white/[0.1] bg-[#0a0d0b] shadow-[0_40px_120px_rgba(0,0,0,0.8)]",
          },
          elem(
            "div",
            {
              className:
                "flex shrink-0 items-start justify-between gap-4 border-b border-white/[0.065] px-5 pb-3.5 pt-4 sm:px-6",
            },
            elem(
              "div",
              null,
              elem(
                "p",
                {
                  className: "text-[7.5px] uppercase tracking-[0.23em] text-[#dfe4d7]/30",
                },
                "Sillage · version autonome",
              ),
              elem(
                "h2",
                {
                  className: "mt-1 font-display text-[24px] tracking-[-0.03em] text-[#f1eee2]",
                },
                "Notice & coulisses",
              ),
            ),
            elem(
              "div",
              {
                className: "flex items-center gap-2",
              },
              elem(
                "button",
                {
                  onClick: l,
                  className:
                    "hidden h-8 items-center gap-1.5 rounded-full border border-[#a8eacd]/20 bg-[#a8eacd]/[0.045] px-3 text-[7.5px] uppercase tracking-[0.12em] text-[#a8eacd]/75 transition hover:border-[#a8eacd]/40 hover:text-[#c7f1e0] sm:flex",
                },
                elem(IconeDownload, {
                  size: 11,
                  strokeWidth: 1.6,
                }),
                "Emporter le HTML",
              ),
              elem(
                "button",
                {
                  onClick: f,
                  className:
                    "flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] text-[#dfe4d7]/45 transition hover:border-white/[0.18] hover:text-[#f1eee2]",
                  "aria-label": "Fermer",
                },
                elem(IconeX, {
                  size: 14,
                  strokeWidth: 1.5,
                }),
              ),
            ),
          ),
          elem(
            "div",
            {
              className: "flex shrink-0 gap-1 border-b border-white/[0.055] px-5 py-2 sm:px-6",
            },
            [
              {
                id: "guide",
                label: "Mode d’emploi & limites",
              },
              {
                id: "credits",
                label: "Bibliothèques, licences & sons",
              },
            ].map((r) =>
              elem(
                "button",
                {
                  onClick: () => m(r.id),
                  className: classes(
                    "rounded-full px-3 py-1.5 text-[8px] uppercase tracking-[0.14em] transition",
                    s === r.id ? "bg-[#e9e7db] text-[#11140f]" : "text-[#dfe4d7]/38 hover:text-[#dfe4d7]/75",
                  ),
                  key: r.id,
                },
                r.label,
              ),
            ),
          ),
          elem(
            "div",
            {
              className: "editorial-scroll min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6",
            },
            s === "guide"
              ? elem(
                  "div",
                  {
                    className: "space-y-6",
                  },
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "L’idée",
                    ),
                    elem(
                      "p",
                      {
                        className: "guide-copy",
                      },
                      "Sillage est à la fois un instrument d’écoute et un objet visuel. Il ne se contente pas de suivre le volume : il sépare l’instant, la matière spectrale, les répétitions, les ruptures et le silence. Les cinq sons de démonstration sont fabriqués dans l’application ; ils n’utilisent aucun sample extérieur.",
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Trois gestes pour commencer",
                    ),
                    elem(
                      "div",
                      {
                        className: "grid gap-2 sm:grid-cols-3",
                      },
                      [
                        {
                          n: "01",
                          title: "Ouvrir",
                          text: "Lancer « Aube minérale » ou choisir un fichier local. Le micro reste optionnel.",
                        },
                        {
                          n: "02",
                          title: "Écouter",
                          text: "La touche Espace lance et arrête. Le temps et la forme d’onde peuvent être déplacés au doigt.",
                        },
                        {
                          n: "03",
                          title: "Changer de regard",
                          text: "Cinquante-deux vues partagent le même signal ([ et ] pour défiler, P pour changer de variation). Chaque moteur a trois à cinq présélections de rendu ; MilkDrop garde ses sept presets.",
                        },
                      ].map((r) =>
                        elem(
                          "div",
                          {
                            className: "rounded-[12px] border border-white/[0.07] bg-white/[0.017] p-3",
                            key: r.n,
                          },
                          elem(
                            "span",
                            {
                              className: "font-mono text-[7px] text-[#ffb27b]/65",
                            },
                            r.n,
                          ),
                          elem(
                            "p",
                            {
                              className: "mt-1.5 text-[10px] text-[#e7e9dd]/70",
                            },
                            r.title,
                          ),
                          elem(
                            "p",
                            {
                              className: "mt-1 text-[8px] leading-[1.65] text-[#dfe4d7]/30",
                            },
                            r.text,
                          ),
                        ),
                      ),
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Ce qui est mesuré",
                    ),
                    elem(
                      "div",
                      {
                        className: "grid gap-x-5 gap-y-2.5 text-[8.5px] leading-[1.7] text-[#dfe4d7]/42 sm:grid-cols-2",
                      },
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#e7e9dd]/72",
                          },
                          "Instant",
                        ),
                        " · attaques par flux spectral, crêtes, silence sous le plancher estimé, hauteur par autocorrélation avec confiance, équilibre grave/médium/aigu, largeur et cohérence stéréo.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#e7e9dd]/72",
                          },
                          "Quelques secondes",
                        ),
                        " · pouls par autocorrélation du flux (ou indéterminé), changements de matière, résonances longues, passages bruités/harmoniques.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#e7e9dd]/72",
                          },
                          "Fichier entier",
                        ),
                        " · enveloppe et crêtes, ruptures, zones qui se ressemblent, retours timbraux, respirations, tonalité globale avec indétermination assumée.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#e7e9dd]/72",
                          },
                          "Catégories",
                        ),
                        " · Voix, Musique, Impacts, Ambiance et Silence sont des scores heuristiques locaux, jamais présentés comme un modèle entraîné.",
                      ),
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Les 52 regards",
                    ),
                    elem(
                      "p",
                      null,
                      "La galerie réunit les 25 vues historiques ci-dessous, les dix Prodiges, quatorze variantes et trois nouveaux voyages. Chaque fiche décrit sa réaction au son. Les cœurs définissent le parcours automatique à partir de deux favoris. Sinon, il parcourt les voyages, spectacles, prodiges et inventions.",
                    ),
                    elem(
                      "p",
                      null,
                      "Clavier · glissez plusieurs doigts sur les touches ou lancez une improvisation dans une des cinq gammes. Jouez seul ou sur le morceau en cours. L’analyse du fichier reste celle du morceau seul. Le clavier remplace la frise pendant son utilisation. Fermez-le pour retrouver la frise.",
                    ),
                    elem(
                      "div",
                      {
                        className: "grid gap-x-5 gap-y-2 text-[8.5px] leading-[1.65] text-[#dfe4d7]/40 sm:grid-cols-2",
                      },
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#d9c7a3]/85",
                          },
                          "VU & crêtes",
                        ),
                        " · deux canaux, tenue des sommets, limite.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#d9c7a3]/85",
                          },
                          "Oscilloscope",
                        ),
                        " · trace L/R synchronisée sur une montée par zéro.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#d9c7a3]/85",
                          },
                          "Spectre",
                        ),
                        " · 96 bandes logarithmiques et centre spectral.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#d9c7a3]/85",
                          },
                          "Spectrogramme",
                        ),
                        " · mémoire glissante d’environ 12 secondes.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#d9c7a3]/85",
                          },
                          "Stéréo",
                        ),
                        " · goniomètre, corrélation, largeur.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#d9c7a3]/85",
                          },
                          "MilkDrop",
                        ),
                        " · vrai moteur Butterchurn et sept presets.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#a8eacd]/85",
                          },
                          "Sédiment",
                        ),
                        " · relief de la mémoire spectrale, érodé par le silence.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#a8eacd]/85",
                          },
                          "Constellation",
                        ),
                        " · projection des timbres ; les matières qui reviennent se rapprochent.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#a8eacd]/85",
                          },
                          "Rémanence",
                        ),
                        " · l’impact projette une onde brève, la résonance revient lentement.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#ffb27b]/85",
                          },
                          "L’attente",
                        ),
                        " · une horloge d’une période : chaque attaque se pose en avance, à l’heure ou en retard ; les rendez-vous manqués restent vides. Pilotée par la grille de battements et les attaques.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#ffb27b]/85",
                          },
                          "Le vide",
                        ),
                        " · les pauses deviennent galets (hésitations) ou arches (coupures), avec leur histogramme. Pilotée par le plancher adaptatif et les creux de −24 dB.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#ffb27b]/85",
                          },
                          "La largeur",
                        ),
                        " · un vaisseau mid/side tournant sur 32 bandes ; une source mono devient une lame. Pilotée par les spectres L+R et L−R.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#ffb27b]/85",
                          },
                          "Le grain",
                        ),
                        " · un plateau de sable : Chladni pour la note tenue, danse pour le bruit, vibration pour la rugosité, cratères pour les gouttes.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#ffb27b]/85",
                          },
                          "Les changements",
                        ),
                        " · un archipel d’états (MFCC, sonie, attaques, hauteur) ; le voyageur glisse, bifurque ou revient.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#ffb27b]/85",
                          },
                          "Les vitesses",
                        ),
                        " · pose longue : rivière du timbre sur 6 s, geste sur 0,6 s, étincelles à 50 ms, et trois jauges de vitesse.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#c9df91]/85",
                          },
                          "Le champ",
                        ),
                        " · un vent de son qui porte des graines ; une attaque y ouvre une déchirure. Champ de bruit simplex, énergie et attaques.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#c9df91]/85",
                          },
                          "La cathédrale",
                        ),
                        " · le spectrogramme debout : nef, rosace ou voûte. Historique spectral projeté en perspective.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#c9df91]/85",
                          },
                          "Les planètes",
                        ),
                        " · chaque fréquence est un astre ; les rapports simples s’allument en liens. Bandes et rapports harmoniques.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#c9df91]/85",
                          },
                          "Le volcan",
                        ),
                        " · la chaleur du son en relief, fendue par les attaques. Relief spectral et fissures.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#c9df91]/85",
                          },
                          "Le lac",
                        ),
                        " · le profil spectral se reflète ; les attaques tombent en gouttes. Profil spectral et ondes.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#c9df91]/85",
                          },
                          "L’aurore",
                        ),
                        " · des rideaux qui respirent au-dessus des étoiles. Bandes lissées et dérive lente.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#c9df91]/85",
                          },
                          "La fresque",
                        ),
                        " · trente-deux fils de fréquence tissés par le temps. Trame verticale, couleur par hauteur dominante.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#c9df91]/85",
                          },
                          "L’éclat",
                        ),
                        " · une surface qui se fend puis se recoud. Secteurs, fractures, guérison exponentielle.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#c9df91]/85",
                          },
                          "Le souffle",
                        ),
                        " · des anneaux de fumée gonflés par la sonie. Crêtes d’énergie et halo central.",
                      ),
                      elem(
                        "p",
                        null,
                        elem(
                          "span",
                          {
                            className: "text-[#c9df91]/85",
                          },
                          "Le portrait",
                        ),
                        " · vingt-quatre secondes pliées en une fleur. Temps en angle, centroïde en rayon.",
                      ),
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Sur tablette",
                    ),
                    elem(
                      "div",
                      {
                        className:
                          "flex items-start gap-2.5 rounded-[12px] border border-white/[0.07] bg-white/[0.017] p-3.5",
                      },
                      elem(IconeFileCode2, {
                        size: 14,
                        strokeWidth: 1.3,
                        className: "mt-0.5 shrink-0 text-[#a8eacd]/60",
                      }),
                      elem(
                        "p",
                        {
                          className: "guide-copy",
                        },
                        "Le bouton ",
                        elem(
                          "span",
                          {
                            className: "text-[#efece1]",
                          },
                          "Emporter le HTML",
                        ),
                        " télécharge le fichier construit, scripts et presets compris. Ouvrez-le ensuite dans Chrome ou Firefox sur Android : la page ne fait aucun appel réseau. Pour utiliser le micro, le navigateur exige un contexte sécurisé (HTTPS ou fichier local selon le moteur). L’audio démarre toujours par un geste. En paysage, l’interface place l’analyse à droite ; la nuit, réduire l’intensité ne change pas le son.",
                      ),
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Entrées et parcours",
                    ),
                    elem(
                      "p",
                      {
                        className: "guide-copy",
                      },
                      "Préparation automatique de la démonstration « Aube minérale » avec analyse complète, lecture et vue synchronisées ; ouverture d’un fichier local par le sélecteur ou le glisser-déposer ; micro avec autorisation ; chargement des cinq démos ; pause, reprise, déplacement dans la frise et changement de vue ; plein écran ; réglage d’intensité ; export HTML. Le moteur d’analyse est échantillonné au-delà de plusieurs minutes (plafond de 9 000 trames) et le spectrogramme conserve une fenêtre glissante plutôt qu’un fichier complet.",
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Archives Arena · mesures de la deuxième manche",
                    ),
                    elem(
                      "p",
                      {
                        className: "guide-copy",
                      },
                      "Banc commun (voix, impacts, pluie régulière, rythme 100→140 BPM, silence), rejoué avant et après : catégories justes 1/5 → 5/5 ; faux tempos (voix, pluie à « 100 % ») supprimés ; changement de rythme détecté (carte 100 → 140) ; tonalité fausse sur impacts supprimée ; attaques sur impacts 1 → 3+. Après un saut ou une pause, l’image est reconstruite depuis l’analyse à l’instant exact (écart mesuré 0,00 s). Spectrogramme désormais orienté graves en bas, 96 bandes log, 12 s exactes. Ajouts : sonie K (LUFS momentané / court terme), oscilloscope calé sur la période, pic dominant nommé, démo « Pièce vide ».",
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Manche 3 · dix moteurs de spectacle",
                    ),
                    elem(
                      "p",
                      {
                        className: "guide-copy",
                      },
                      "Le champ, la cathédrale, les planètes, le volcan, le lac, l’aurore, la fresque, l’éclat, le souffle et le portrait s’ajoutent aux quinze vues précédentes. Chacun pose une question différente au son et dispose de présélections (couleurs, densité, vitesse, texture, mode) : la touche P fait défiler la variation courante sans interrompre la lecture. Les moteurs hérités suivent eux aussi la présélection active.",
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Limites observables",
                    ),
                    elem(
                      "ul",
                      {
                        className: "space-y-1.5 text-[8.5px] leading-[1.7] text-[#dfe4d7]/38",
                      },
                      elem(
                        "li",
                        null,
                        "· Le tempo peut doubler ou diviser par deux ; quand l’indice est trop faible, l’interface affiche « indéterminé ».",
                      ),
                      elem(
                        "li",
                        null,
                        "· La hauteur d’un bruit large ou d’une voix parlée reste souvent indéterminée : la confiance est affichée séparément.",
                      ),
                      elem(
                        "li",
                        null,
                        "· Les catégories sont des règles acoustiques, pas un classifieur profond. Une voix très filtrée peut ressembler à de la musique.",
                      ),
                      elem(
                        "li",
                        null,
                        "· MilkDrop demande WebGL 2 et une tablette récente. En cas d’échec, les huit autres vues restent disponibles.",
                      ),
                      elem(
                        "li",
                        null,
                        "· Les formats décodés dépendent du navigateur ; un codec non pris en charge est signalé sans quitter l’application.",
                      ),
                      elem(
                        "li",
                        null,
                        "· Le fader d’intensité agit sur le rendu, pas sur la dynamique du signal ; c’est un réglage de confort visuel.",
                      ),
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Raccourcis",
                    ),
                    elem(
                      "div",
                      {
                        className: "flex flex-wrap gap-1.5 text-[7.5px] uppercase tracking-[0.1em] text-[#dfe4d7]/35",
                      },
                      [
                        ["Espace", "lecture / pause"],
                        ["← →", "± 5 s"],
                        ["1–9", "changer de vue"],
                        ["M", "micro"],
                        ["Maj + F", "plein écran"],
                      ].map(([r, b]) =>
                        elem(
                          "span",
                          {
                            className: "flex items-center gap-1.5 rounded-md border border-white/[0.07] px-2 py-1",
                            key: r,
                          },
                          elem(IconeKeyboard, {
                            size: 9,
                            className: "text-[#dfe4d7]/45",
                          }),
                          elem(
                            "span",
                            {
                              className: "text-[#e7e9dd]/60",
                            },
                            r,
                          ),
                          elem(
                            "span",
                            {
                              className: "text-[#dfe4d7]/25",
                            },
                            b,
                          ),
                        ),
                      ),
                    ),
                  ),
                )
              : elem(
                  "div",
                  {
                    className: "space-y-6",
                  },
                  elem(
                    "div",
                    {
                      className:
                        "flex items-start gap-2.5 rounded-[12px] border border-[#a8eacd]/[0.12] bg-[#a8eacd]/[0.035] p-3.5",
                    },
                    elem(IconeShieldCheck, {
                      size: 14,
                      strokeWidth: 1.4,
                      className: "mt-0.5 shrink-0 text-[#a8eacd]/75",
                    }),
                    elem(
                      "p",
                      {
                        className: "text-[8.5px] leading-[1.75] text-[#dfe4d7]/45",
                      },
                      "Sillage est autonome : aucun CDN, aucune police distante, aucun fichier audio réseau au chargement. Le HTML produit embarque le code, Butterchurn, les presets et les sons de démonstration. Seuls les liens de crédits sortent vers l’extérieur.",
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Briques effectivement intégrées",
                    ),
                    elem(
                      "div",
                      {
                        className:
                          "divide-y divide-white/[0.06] overflow-hidden rounded-[12px] border border-white/[0.07]",
                      },
                      BIBLIOTHEQUES.map((r) =>
                        elem(
                          "div",
                          {
                            className: "bg-white/[0.013] px-3.5 py-3",
                            key: r.name,
                          },
                          elem(
                            "div",
                            {
                              className: "flex flex-wrap items-baseline justify-between gap-2",
                            },
                            elem(
                              "div",
                              {
                                className: "flex items-center gap-2",
                              },
                              elem(
                                "span",
                                {
                                  className: "text-[10px] text-[#e9ebdf]/80",
                                },
                                r.name,
                              ),
                              elem(
                                "span",
                                {
                                  className: "font-mono text-[7px] text-[#dfe4d7]/25",
                                },
                                r.version,
                              ),
                            ),
                            elem(
                              "span",
                              {
                                className:
                                  "rounded-sm border border-white/[0.07] px-1.5 py-0.5 text-[6.5px] uppercase tracking-[0.12em] text-[#a8eacd]/55",
                              },
                              r.license,
                            ),
                          ),
                          elem(
                            "p",
                            {
                              className: "mt-1 text-[8px] leading-[1.65] text-[#dfe4d7]/32",
                            },
                            r.role,
                          ),
                          r.url
                            ? elem(
                                "a",
                                {
                                  href: r.url,
                                  target: "_blank",
                                  rel: "noreferrer",
                                  className:
                                    "mt-1.5 inline-flex items-center gap-1 text-[7px] uppercase tracking-[0.11em] text-[#dfe4d7]/25 transition hover:text-[#a8eacd]/70",
                                },
                                "source ",
                                elem(IconeArrowUpRight, {
                                  size: 8,
                                }),
                              )
                            : null,
                        ),
                      ),
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Comparatif des pistes écartées",
                    ),
                    elem(
                      "div",
                      {
                        className: "space-y-2",
                      },
                      OUTILS_ECARTES.map((r) =>
                        elem(
                          "div",
                          {
                            className: "rounded-[12px] border border-white/[0.07] bg-white/[0.013] p-3.5",
                            key: r.name,
                          },
                          elem(
                            "div",
                            {
                              className: "flex flex-wrap items-baseline justify-between gap-2",
                            },
                            elem(
                              "span",
                              {
                                className: "text-[9.5px] text-[#e9ebdf]/75",
                              },
                              r.name,
                            ),
                            elem(
                              "div",
                              {
                                className: "flex gap-1.5",
                              },
                              elem(
                                "span",
                                {
                                  className: "text-[7px] text-[#dfe4d7]/28",
                                },
                                r.license,
                              ),
                              elem(
                                "span",
                                {
                                  className:
                                    "rounded-sm border border-[#ffb27b]/15 px-1.5 py-0.5 text-[6.5px] uppercase tracking-[0.1em] text-[#ffb27b]/55",
                                },
                                r.verdict,
                              ),
                            ),
                          ),
                          elem(
                            "p",
                            {
                              className: "mt-1 text-[8px] leading-[1.7] text-[#dfe4d7]/33",
                            },
                            r.reason,
                          ),
                        ),
                      ),
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Presets MilkDrop",
                    ),
                    elem(
                      "p",
                      {
                        className: "guide-copy",
                      },
                      "Sept presets redistribués sous licence MIT avec leurs fichiers d’origine et leurs crédits : « Aurore composite » (Flexi, Martin + Geiss), « Diffusion d’encre » (Geiss), « Airhandler » (Aderrasi), « Proies spiralées » (Flexi), « Résistance oozing » (Rovastar), « Flamme numérique » (Krash), « Portail 19 » (Eo.S. + Phat). Les conversions proviennent de ",
                      elem(
                        "span",
                        {
                          className: "text-[#dfe4d7]/60",
                        },
                        "butterchurn-presets 2.4.7",
                      ),
                      ". MilkDrop est une création de Ryan Geiss / Nullsoft ; Butterchurn est une réimplémentation WebGL de Jordan Berg.",
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Sons & images",
                    ),
                    elem(
                      "p",
                      {
                        className: "guide-copy",
                      },
                      "Aucun sample, boucle ou photographie n’est livré. Les cinq démonstrations sont des compositions procédurales originales, générées par oscillateurs, bruits filtrés, formants et enveloppes dans un ",
                      elem(
                        "span",
                        {
                          className: "text-[#dfe4d7]/60",
                        },
                        "OfflineAudioContext",
                      ),
                      ". Elles sont donc réutilisables avec le code du projet. L’interface, les visualisations originales et les illustrations sont dessinées à la volée en Canvas 2D. Aucune ressource graphique à licence tierce n’est embarquée.",
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Méthode & mesures",
                    ),
                    elem(
                      "p",
                      {
                        className: "guide-copy",
                      },
                      "L’analyse de fichier travaille sur des trames FFT de 1 024 points, un pas adaptatif (512 échantillons en dessous d’environ 3 minutes, plafonné à 9 000 trames), une fenêtre de Hann. Les crêtes d’attaque sont extraites du flux de magnitude lissé. Le pouls combine autocorrélations de 55 à 185 BPM ; la tonalité corrèle un chroma moyen aux profils majeur/mineur. Les sections naissent d’un changement de vecteur (niveau, centroïde, planéité, flux, chroma) sur des fenêtres d’une seconde. Les vues temps réel utilisent un analyseur de 2 048 points et des historiques de 12 secondes à environ 30 images/seconde.",
                    ),
                  ),
                  elem(
                    "section",
                    null,
                    elem(
                      "details",
                      null,
                      elem("summary", null, "Licences des composants embarqués"),
                      elem(
                        "pre",
                        {
                          style: {
                            whiteSpace: "pre-wrap",
                            overflowWrap: "anywhere",
                            fontSize: 12,
                          },
                        },
                        TEXTES_LICENCES,
                      ),
                    ),
                    elem(
                      "h3",
                      {
                        className: "guide-heading",
                      },
                      "Pour aller plus loin",
                    ),
                    elem(
                      "div",
                      {
                        className: "flex flex-wrap gap-2",
                      },
                      [
                        {
                          label: "Butterchurn",
                          url: "https://github.com/jberg/butterchurn",
                        },
                        {
                          label: "Presets MilkDrop",
                          url: "https://github.com/jberg/butterchurn-presets",
                        },
                        {
                          label: "Meyda",
                          url: "https://meyda.js.org",
                        },
                        {
                          label: "Essentia.js",
                          url: "https://mtg.github.io/essentia.js",
                        },
                        {
                          label: "Transformers.js",
                          url: "https://github.com/huggingface/transformers.js",
                        },
                      ].map((r) =>
                        elem(
                          "a",
                          {
                            href: r.url,
                            target: "_blank",
                            rel: "noreferrer",
                            className:
                              "inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1.5 text-[7.5px] uppercase tracking-[0.11em] text-[#dfe4d7]/38 transition hover:border-white/[0.18] hover:text-[#dfe4d7]/75",
                            key: r.label,
                          },
                          r.label,
                          " ",
                          elem(IconeExternalLink, {
                            size: 9,
                          }),
                        ),
                      ),
                    ),
                  ),
                ),
          ),
          elem(
            "div",
            {
              className:
                "flex shrink-0 items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-3 sm:px-6",
            },
            elem(
              "p",
              {
                className: "text-[7px] uppercase tracking-[0.13em] text-[#dfe4d7]/22",
              },
              "Offline first · MIT pour le code original",
            ),
            elem(
              "button",
              {
                onClick: l,
                className:
                  "flex h-8 items-center gap-1.5 rounded-full bg-[#ece9dc] px-3 text-[7.5px] font-semibold uppercase tracking-[0.11em] text-[#11140f] transition hover:bg-white",
              },
              elem(IconeDownload, {
                size: 11,
                strokeWidth: 1.7,
              }),
              "Emporter le HTML",
            ),
          ),
        ),
      );
    } else {
      return null;
    }
  }
  function exporterVisualiseur() {
    const i = document.documentElement.cloneNode(true);
    i.querySelectorAll("[data-sillage-racine], #root").forEach((f) => {
      f.innerHTML = "";
    });
    const l = `<!doctype html>
${i.outerHTML}`;
    const s = new Blob([l], {
      type: "text/html;charset=utf-8",
    });
    const m = URL.createObjectURL(s);
    const r = document.createElement("a");
    r.href = m;
    r.download = "sillage-visualiseur-sonore.html";
    document.body.appendChild(r);
    r.click();
    r.remove();
    setTimeout(() => URL.revokeObjectURL(m), 3000);
  }

  // exporté pour les autres fichiers de Sillage
  Object.assign(interne, { FeuilleNotice, exporterVisualiseur });
})((window.Sillage = window.Sillage || {}));
