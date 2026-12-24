/* La Lettre dans le sirop · la plume : calligraphies, ornements et compositions, dans le plan de la cuve (de -1 à +1).
   Les lettres sont peintes sur un canevas (rouge, vert, bleu = trois encres au choix) ; les traits de plume et les gouttes sont
   donnés un par un à `si-taylor.js`, qui les dépose : là où la plume repasse, l'encre s'ajoute vraiment.
   SI.plume.composer(id) et SI.plume.ecrire(texte, encre) → { canvas, encres, forces, traits, gouttes }
   Contours des lettres : police « Ballet » (The Ballet Project Authors, SIL Open Font License 1.1), convertis en tracés. */
(function (SI) {
  'use strict';
  const MOTS = {
    souviens: {"l":4566,"d":"M1271 669Q1309 749 1350 788Q1392 827 1421 827Q1445 827 1445 802Q1445 759 1411 710Q1377 660 1318 610Q1259 560 1184 514Q1109 469 1026 433Q944 397 863 376Q782 356 712 356Q603 356 524 382Q445 409 402 458Q360 507 360 574Q360 625 388 669Q416 713 466 747Q516 781 581 800Q646 819 721 819Q809 819 898 798Q987 777 1069 740Q1151 703 1218 654Q1286 605 1331 548Q1376 492 1390 433L1383 431Q1368 489 1323 544Q1278 600 1211 648Q1144 696 1064 732Q983 768 895 788Q807 809 721 809Q647 809 584 791Q520 773 472 742Q424 710 397 668Q370 625 370 575Q370 476 460 421Q551 366 712 366Q780 366 860 386Q939 407 1020 442Q1101 477 1176 522Q1250 566 1308 615Q1367 664 1401 712Q1435 759 1435 800Q1435 816 1423 816Q1399 816 1362 782Q1324 749 1286 667Q1236 560 1194 466Q1152 371 1112 289Q1073 207 1032 140Q991 73 944 21Q898 -31 841 -67Q784 -103 712 -122Q641 -140 550 -140Q451 -140 366 -111Q281 -82 216 -30Q152 22 116 92Q80 161 80 241Q80 319 116 387Q152 455 216 506Q279 558 362 587Q446 616 542 616Q647 616 728 581Q810 546 856 485Q903 424 903 346Q903 286 874 234Q845 183 794 144Q743 104 675 82Q607 60 529 60Q450 60 392 84Q333 108 301 151Q269 194 269 252Q269 311 304 358Q339 405 399 432Q459 460 534 460Q615 460 666 426Q716 393 716 340Q716 303 692 273Q668 243 627 226Q586 208 534 208Q506 208 488 220Q470 231 470 249Q470 275 510 290Q551 304 616 304Q722 304 802 268Q883 233 928 171Q974 109 974 27Q974 -36 939 -90Q904 -144 841 -184Q778 -225 694 -248Q611 -271 514 -271Q382 -271 272 -235Q162 -199 82 -134Q1 -69 -43 20Q-87 110 -87 216Q-87 316 -45 408Q-3 499 74 573Q152 647 258 693L263 684Q160 639 84 566Q7 494 -34 404Q-76 313 -76 214Q-76 110 -32 23Q11 -64 90 -128Q169 -191 277 -226Q385 -261 514 -261Q609 -261 690 -239Q772 -217 834 -178Q895 -138 930 -86Q964 -33 964 27Q964 105 920 166Q875 226 796 260Q718 294 617 294Q553 294 516 282Q480 269 480 249Q480 236 496 227Q511 218 534 218Q583 218 622 234Q660 250 683 278Q706 306 706 341Q706 389 658 420Q609 450 534 450Q462 450 404 424Q346 398 312 353Q279 308 279 252Q279 197 310 156Q341 115 398 92Q454 70 529 70Q604 70 670 92Q736 113 786 151Q836 189 864 239Q893 289 893 346Q893 421 848 480Q802 538 722 572Q643 606 542 606Q449 606 367 578Q285 549 223 499Q161 449 126 382Q90 316 90 241Q90 176 122 119Q155 62 212 19Q269 -24 344 -48Q420 -73 506 -73Q571 -73 630 -62Q689 -50 744 -24Q798 1 850 42Q902 83 953 141Q1004 199 1056 276Q1107 353 1160 450Q1214 548 1271 669ZM1134 -9Q1118 -9 1110 5Q1101 19 1101 44Q1101 78 1121 116Q1141 154 1175 190Q1209 225 1251 254Q1293 283 1338 300Q1382 317 1422 317Q1456 317 1456 291Q1456 267 1425 230Q1394 192 1347 143Q1310 104 1269 70Q1228 35 1192 13Q1157 -9 1134 -9ZM1135 -2Q1154 -2 1186 17Q1219 36 1259 70Q1299 104 1342 148Q1389 197 1418 232Q1447 268 1447 290Q1447 307 1425 307Q1405 307 1374 291Q1344 275 1310 248Q1275 222 1241 190Q1207 158 1179 125Q1151 92 1134 64Q1117 35 1117 16Q1117 -2 1135 -2ZM1460 159Q1427 122 1397 102Q1367 81 1346 81Q1310 81 1310 116Q1310 137 1320 158Q1331 178 1357 208L1405 208L1344 140Q1329 125 1329 105Q1329 87 1347 87Q1364 87 1391 106Q1418 124 1447 156L1459 169L1469 169ZM1579 303L1657 303Q1635 292 1601 263Q1567 234 1530 198Q1493 161 1460 124Q1428 87 1408 58Q1387 28 1387 16Q1387 -3 1403 -3Q1422 -3 1459 22Q1496 46 1543 89Q1590 132 1637 185L1648 185Q1561 93 1496 42Q1432 -9 1402 -9Q1390 -9 1384 -1Q1377 7 1377 20Q1377 46 1396 80Q1414 115 1458 168Q1502 221 1579 303ZM1571 -9Q1542 -9 1542 21Q1542 59 1590 126Q1638 192 1744 303L1822 303Q1809 296 1790 282Q1772 269 1749 246Q1679 176 1637 131Q1595 86 1576 60Q1557 33 1557 17Q1557 -3 1572 -3Q1590 -3 1623 19Q1656 41 1696 77Q1737 113 1776 156L1788 169L1798 169L1789 159Q1746 110 1704 72Q1661 34 1626 12Q1591 -9 1571 -9ZM1979 308Q1991 308 2004 298Q2018 287 2018 263Q2018 234 1997 206Q1976 178 1946 152Q1915 127 1884 103Q1853 79 1832 58Q1811 36 1811 16Q1811 6 1820 2Q1828 -3 1832 -3Q1853 -3 1890 19Q1926 41 1968 76Q2010 112 2047 151L2048 133Q2012 95 1970 62Q1927 30 1890 10Q1853 -9 1831 -9Q1816 -9 1807 1Q1798 11 1798 27Q1798 59 1818 88Q1837 117 1866 144Q1895 171 1924 196Q1954 220 1974 242Q1993 265 1993 287Q1993 302 1978 302Q1963 302 1934 286Q1906 269 1873 242Q1840 215 1810 182L1798 169L1788 169L1800 182Q1852 240 1900 274Q1949 308 1979 308ZM2203 159Q2165 116 2130 91Q2095 66 2070 66Q2030 66 2030 116Q2030 137 2047 168Q2064 200 2094 236Q2123 271 2159 303L2218 303Q2170 264 2131 223Q2092 182 2068 150Q2045 117 2045 101Q2045 85 2052 79Q2059 73 2071 73Q2093 73 2124 96Q2156 118 2190 156L2201 169L2212 169ZM2148 -9Q2136 -9 2128 0Q2119 8 2119 21Q2119 59 2167 126Q2215 192 2321 303L2399 303Q2386 296 2368 282Q2349 267 2326 246Q2255 177 2212 132Q2170 87 2152 60Q2133 33 2133 17Q2133 -3 2149 -3Q2167 -3 2200 18Q2234 40 2274 76Q2315 113 2353 156L2365 169L2375 169L2366 159Q2323 110 2280 72Q2238 34 2203 12Q2168 -9 2148 -9ZM2568 552Q2579 552 2579 544Q2579 531 2562 513Q2546 495 2525 482Q2504 468 2488 468Q2478 468 2478 476Q2478 488 2494 506Q2511 524 2532 538Q2554 552 2568 552ZM2375 -3Q2408 -3 2452 18Q2496 39 2543 75Q2590 111 2630 156L2642 169L2652 169L2643 159Q2601 112 2552 74Q2502 35 2456 13Q2409 -9 2375 -9Q2349 -9 2334 10Q2318 28 2318 60Q2318 92 2337 127Q2356 162 2388 196Q2419 229 2458 256Q2498 283 2540 299Q2581 315 2619 315Q2636 315 2646 308Q2656 301 2656 290Q2656 269 2632 246Q2609 223 2572 203Q2535 183 2493 170Q2451 157 2413 157L2422 166Q2458 168 2496 180Q2535 192 2568 211Q2601 230 2622 251Q2643 272 2643 290Q2643 306 2622 306Q2598 306 2562 285Q2527 264 2489 231Q2451 198 2418 160Q2385 121 2364 86Q2344 50 2344 25Q2344 -3 2375 -3ZM2652 169L2642 169L2654 182Q2710 244 2761 282Q2812 319 2842 319Q2854 319 2862 311Q2870 303 2870 290Q2870 262 2846 227Q2823 192 2766 133L2779 133L2753 98L2665 0L2580 0Q2627 34 2676 78Q2725 122 2766 166Q2808 210 2834 245Q2859 280 2859 295Q2859 312 2841 312Q2825 312 2795 294Q2765 277 2730 248Q2696 218 2664 182ZM2867 -9Q2852 -9 2842 4Q2831 16 2831 34Q2831 62 2852 92Q2872 121 2903 150Q2934 179 2964 206Q2995 233 3016 255Q3036 277 3036 293Q3036 308 3018 308Q3000 308 2969 289Q2938 270 2900 239Q2862 208 2824 171Q2786 134 2753 98L2742 98Q2775 135 2814 173Q2854 211 2893 243Q2932 275 2965 295Q2998 315 3019 315Q3034 315 3046 305Q3058 295 3058 274Q3058 246 3036 218Q3015 189 2984 161Q2953 133 2922 106Q2890 80 2868 57Q2847 34 2847 16Q2847 8 2854 2Q2860 -3 2868 -3Q2888 -3 2924 20Q2961 42 3004 78Q3047 114 3084 156L3096 169L3106 169L3097 159Q3056 112 3011 74Q2966 36 2928 14Q2890 -9 2867 -9ZM3106 169L3096 169L3108 182Q3200 283 3256 348Q3313 413 3331 439L3374 439Q3334 409 3275 350Q3216 290 3119 183ZM3353 159Q3298 98 3239 64Q3180 31 3123 31Q3080 31 3051 24Q3022 16 3022 4Q3022 -3 3034 -3Q3075 -3 3113 19Q3151 41 3182 78Q3213 115 3231 161Q3249 207 3249 255Q3249 284 3254 306Q3258 328 3272 352Q3287 376 3318 408L3373 439Q3337 412 3318 394Q3298 377 3290 364Q3282 350 3282 334Q3282 318 3288 288Q3294 259 3294 229Q3294 185 3272 142Q3249 100 3212 66Q3174 32 3128 12Q3083 -9 3036 -9Q3015 -9 3015 4Q3015 18 3046 28Q3077 38 3122 38Q3233 38 3340 156L3352 169L3362 169ZM3459 164L3466 173L3819 173L3811 164ZM3979 393L3979 402L4494 402L4494 393ZM3984 185Q3926 120 3902 82Q3878 45 3878 20Q3878 -3 3896 -3Q3915 -3 3939 12Q3963 27 3998 62Q4034 96 4088 156L4100 169L4110 169L4101 159Q4020 67 3972 29Q3925 -9 3893 -9Q3858 -9 3858 30Q3858 91 3927 169Q3947 193 3965 214Q3983 236 4006 262Q4029 287 4063 324Q4097 360 4149 415Q4201 470 4277 550Q4294 550 4316 553Q4338 556 4360 562Q4328 539 4269 482Q4210 426 4136 349Q4062 272 3984 185ZM4077 -9Q4061 -9 4052 5Q4044 19 4044 44Q4044 78 4064 116Q4084 154 4118 190Q4152 225 4194 254Q4236 283 4280 300Q4325 317 4365 317Q4399 317 4399 291Q4399 267 4368 230Q4337 192 4290 143Q4253 104 4212 70Q4171 35 4136 13Q4100 -9 4077 -9ZM4078 -2Q4097 -2 4130 17Q4162 36 4202 70Q4242 104 4285 148Q4332 197 4361 232Q4390 268 4390 290Q4390 307 4368 307Q4348 307 4318 291Q4287 275 4252 248Q4218 222 4184 190Q4150 158 4122 125Q4094 92 4077 64Q4060 35 4060 16Q4060 -2 4078 -2ZM4403 159Q4370 122 4340 102Q4310 81 4289 81Q4253 81 4253 116Q4253 137 4264 158Q4274 178 4300 208L4348 208L4287 140Q4272 125 4272 105Q4272 87 4290 87Q4307 87 4334 106Q4361 124 4390 156L4402 169L4412 169ZM4349 -9Q4337 -9 4328 0Q4320 8 4320 21Q4320 59 4368 126Q4416 192 4522 303L4600 303Q4587 296 4568 282Q4550 267 4527 246Q4456 177 4414 132Q4371 87 4352 60Q4334 33 4334 17Q4334 -3 4350 -3Q4368 -3 4402 18Q4435 40 4476 76Q4516 113 4554 156L4566 169L4576 169L4567 159Q4524 110 4482 72Q4439 34 4404 12Q4369 -9 4349 -9ZM4769 552Q4780 552 4780 544Q4780 531 4764 513Q4747 495 4726 482Q4705 468 4689 468Q4679 468 4679 476Q4679 488 4696 506Q4712 524 4734 538Q4755 552 4769 552Z"}
  };
  const TAU = Math.PI * 2;

  /* contour → polygones à pas fin (pour pouvoir les courber sur un cercle) ; majuscules : absolu, minuscules : relatif */
  function parcours(d, dx) {
    const t = d.match(/[MLQCZmlqcz]|-?\d+/g) || [], L = []; let i = 0, p = [dx || 0, 0], cur = null, rel = false;
    const pt = (o) => { const x = +t[i++], y = +t[i++]; return rel ? [x + o[0], y + o[1]] : [x + (dx || 0), y]; };
    while (i < t.length) {
      const c = t[i++], C = c.toUpperCase(); rel = c !== C; const o = p;
      if (C === 'M') { cur = []; L.push(cur); p = pt(o); cur.push(p); }
      else if (C === 'L') { const q = pt(o); for (let k = 1; k <= 6; k++) cur.push([p[0] + (q[0] - p[0]) * k / 6, p[1] + (q[1] - p[1]) * k / 6]); p = q; }
      else if (C === 'Q') { const a = pt(o), b = pt(o); for (let k = 1; k <= 8; k++) { const s = k / 8, u = 1 - s; cur.push([u * u * p[0] + 2 * u * s * a[0] + s * s * b[0], u * u * p[1] + 2 * u * s * a[1] + s * s * b[1]]); } p = b; }
      else if (C === 'C') { const a = pt(o), b = pt(o), e = pt(o); for (let k = 1; k <= 10; k++) { const s = k / 10, u = 1 - s; cur.push([0, 1].map((j) => u * u * u * p[j] + 3 * u * u * s * a[j] + 3 * u * s * s * b[j] + s * s * s * e[j])); } p = e; }
    }
    return L;
  }
  const CANAL = ['#f00', '#0f0', '#00f'], VOILE = [(v) => 'rgb(' + v + ',255,255)', (v) => 'rgb(255,' + v + ',255)', (v) => 'rgb(255,255,' + v + ')'];
  const pol = (r, a) => [r * Math.cos(a), r * Math.sin(a)], dedans = (p) => Math.atan2(-p[1], -p[0]), dehors = (p) => Math.atan2(p[1], p[0]);

  function feuille(S) {
    const A = { canvas: null, encres: [-1, -1, -1], forces: [0, 0, 0], traits: [], gouttes: [] }; let x = null, n = 0;
    const c = (p) => [S / 2 + p[0] * S / 2, S / 2 - p[1] * S / 2];
    /* un mot courbé : em = hauteur d'œil complète, rb = rayon de la ligne de base, milieu = angle du centre. Le bas des lettres, où la plume s'arrête, garde plus d'encre. */
    A.mot = (L, l, em, rb, milieu, encre, force) => {
      if (!A.canvas) { A.canvas = document.createElement('canvas'); A.canvas.width = A.canvas.height = S; x = A.canvas.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, S, S); }
      const k = n++; A.encres[k] = encre; A.forces[k] = force; x.globalCompositeOperation = 'lighten'; x.fillStyle = x.strokeStyle = CANAL[k]; x.lineJoin = 'round'; x.beginPath();
      for (const q of L) { q.forEach((p, i) => { const a = milieu - (p[0] - l / 2) / 1000 * em / (rb + 0.25 * em), r = rb + p[1] / 1000 * em, z = c(pol(r, a)); if (i) x.lineTo(z[0], z[1]); else x.moveTo(z[0], z[1]); }); x.closePath(); }
      x.fill('nonzero'); x.lineWidth = Math.max(1, 0.0070 * em * S); x.stroke();
      const g = x.createRadialGradient(S / 2, S / 2, (rb - 0.3 * em) * S / 2, S / 2, S / 2, (rb + 0.85 * em) * S / 2);
      [[0, 215], [0.24, 255], [0.40, 205], [0.60, 158], [1, 190]].forEach(([t, v]) => g.addColorStop(t, VOILE[k](v)));
      x.globalCompositeOperation = 'multiply'; x.fillStyle = g; x.fillRect(0, 0, S, S); return A;
    };
    /* un trait de plume : f(s) → [x, y] ; fin et gros : demi-largeurs ; la plume s'ouvre quand elle descend vers `sens(p)`.
       q : charge. La plume se vide (o.vide), se recharge o.encrier fois, ralentit et dépose dans les courbes serrées, et s'attarde au départ et à la fin. */
    A.trait = (f, fin, gros, sens, encre, q, o) => {
      o = o || {}; const P = [f(0)]; let n0 = o.n || 900; for (let i = 1; i <= n0; i++) { const p = f(i / n0), d = P[P.length - 1]; if (Math.hypot(p[0] - d[0], p[1] - d[1]) > (o.pas || 0.0075) || i === n0) P.push(p); }
      const m = P.length - 1, w = [], ch = [];
      for (let i = 0; i <= m; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(m, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, g = sens(P[i]), s = i / m;
        const e = o.ferme ? 1 : Math.min(1, Math.min(i, m - i) / m * 14); w.push((fin + gros * Math.pow(Math.max(0, (dx * Math.cos(g) + dy * Math.sin(g)) / l), 1.7)) * (0.25 + 0.75 * e));
        const a2 = P[Math.max(0, i - 3)], b2 = P[Math.min(m, i + 3)], c1 = [P[i][0] - a2[0], P[i][1] - a2[1]], c2 = [b2[0] - P[i][0], b2[1] - P[i][1]], tour = Math.abs(Math.atan2(c1[0] * c2[1] - c1[1] * c2[0], c1[0] * c2[0] + c1[1] * c2[1]));
        const u = (s * (o.encrier || 1)) % 1; let v = 1.16 - (o.vide == null ? 0.42 : o.vide) * u; v *= 1 + 0.55 * Math.min(1, tour / 0.6); if (!o.ferme) v *= 1 + 0.7 * Math.exp(-i / 4) + 0.5 * Math.exp(-(m - i) / 3); ch.push(v * q);
      }
      for (let i = 0; i < m; i++) A.traits.push([P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], w[i], w[i + 1], encre, (ch[i] + ch[i + 1]) / 2]);
      return A;
    };
    A.goutte = (r, a, R, encre, q) => { const p = pol(r, a); A.gouttes.push([p[0], p[1], R, encre, q]); return A; };
    return A;
  }
  /* boucles en chaîne ; ferme : la chaîne fait le tour et se raccorde */
  const lasso = (n, A, sens, rc, a0, a1, ex, ferme) => (s) => {
    const e = ferme ? A : Math.pow(Math.sin(Math.PI * s), 0.75) * A, t = TAU * n * (s - 0.5) + Math.PI / 2, an = a0 + (a1 - a0) * s + sens * ex * e * Math.cos(t) / rc, r = rc + e * Math.sin(t);
    return pol(r, an);
  };
  function paraphe(A, g, e1, e2, q1, q2) {       // deux chaînes de boucles sous le mot ; g : demi-ouverture
    const b = -Math.PI / 2, k = Math.max(3, Math.round(9 * g / 1.12)), k2 = Math.max(2, Math.round(5 * g / 1.12));
    A.trait(lasso(k, 0.205, 1, 0.705, b - g, b + g, 1.25), 0.0034, 0.0135, dedans, e1, q1, { encrier: 3, n: 1800 });
    A.trait(lasso(k2, 0.12, -1, 0.705, b - g * 0.8, b + g * 0.8, 2.1), 0.0030, 0.0125, dehors, e2, q2, { encrier: 2, n: 1400 });
    for (const s of [-1, 1]) A.goutte(0.70, b + s * (g + 0.10), 0.017, e1, q1 * 1.1);
  }

  const COMPO = {
    /* l'ouverture : « Souviens-toi », et dessous un paraphe d'or et de rose */
    souviens(A) { A.mot(parcours(MOTS.souviens.d), MOTS.souviens.l, 0.485, 0.572, Math.PI / 2 - 0.03, 3, 2.35); paraphe(A, 1.12, 0, 1, 1.45, 1.35); },
    /* une seule encre : trois chaînes de boucles fermées, comme le guilloché d'un billet */
    rosace(A) {
      const T = [0, TAU];
      A.trait(lasso(16, 0.262, 1, 0.70, ...T, 1.05, true), 0.0021, 0.0075, dedans, 3, 1.15, { ferme: true, n: 5200, vide: 0, pas: 0.009 });
      A.trait(lasso(32, 0.088, -1, 0.865, ...T, 1.5, true), 0.0017, 0.0048, dehors, 3, 0.95, { ferme: true, n: 5200, vide: 0, pas: 0.008 });
      A.trait(lasso(24, 0.070, 1, 0.505, ...T, 1.3, true), 0.0017, 0.0050, dedans, 3, 1.05, { ferme: true, n: 4000, vide: 0, pas: 0.007 });
      for (let i = 0; i < 32; i++) A.goutte(0.966, (i + 0.5) / 32 * TAU, 0.0105, 3, 1.5);
      for (let i = 0; i < 16; i++) A.goutte(0.70, (i + 0.5) / 16 * TAU + Math.PI / 32, 0.015, 3, 1.8);
    },
    /* des cordes tirées d'un bord à l'autre : trois étoiles tissées */
    etoile(A) {
      const corde = (n, k, R, e, q, fin, gros, dec) => { for (let i = 0; i < n; i++) { const a = pol(R, (i + dec) / n * TAU + Math.PI / 2), b = pol(R, (i + k + dec) / n * TAU + Math.PI / 2); for (let j = 0, m = 40; j < m; j++) { const s = j / m, u = (j + 1) / m, w = (t) => fin + gros * Math.pow(Math.sin(Math.PI * t), 2); A.traits.push([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, w(s), w(u), e, q * (1.12 - 0.4 * s)]); } } };
      corde(16, 5, 0.955, 3, 1.35, 0.0022, 0.0078, 0); corde(16, 6, 0.955, 0, 1.25, 0.0022, 0.0, 0.5); corde(16, 4, 0.955, 1, 1.15, 0.0020, 0.0062, 0.5);
      for (let i = 0; i < 16; i++) { A.goutte(0.955, i / 16 * TAU + Math.PI / 2, 0.021, 3, 1.7); A.goutte(0.955, (i + 0.5) / 16 * TAU + Math.PI / 2, 0.013, 1, 1.6); }
    },
    /* la roue d'un paon : du jaune sur du bleu fait du vert, c'est l'absorption qui s'en charge */
    paon(A) {
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = (i + 0.5) / n * TAU + Math.PI / 2, tige = (s) => pol(0.412 + 0.40 * s, a + 0.20 * Math.sin(s * 2.4) - 0.12), dir = (s) => { const p = tige(s), q = tige(s + 0.01); return Math.atan2(q[1] - p[1], q[0] - p[0]); };
        A.trait(tige, 0.0034, 0, dehors, 4, 1.3, { n: 60, pas: 0.012 });
        for (let j = 0; j < 34; j++) for (const c of [-1, 1]) {
          const s = 0.06 + j / 34 * 0.98, p = tige(s), d = dir(s), l = 0.070 + 0.135 * Math.sin(Math.PI * Math.min(1, s * 0.86)), f = (t) => { const g = d + c * (1.15 - 0.75 * t); return [p[0] + Math.cos(g) * l * t, p[1] + Math.sin(g) * l * t]; };
          A.trait(f, 0.0019, 0, dehors, j % 2 ? 0 : 3, j % 2 ? 1.5 : 1.25, { n: 14, pas: 0.012, vide: 0.5 });
        }
        const o = tige(1.06), r = Math.hypot(o[0], o[1]), t = Math.atan2(o[1], o[0]);
        A.goutte(r, t, 0.092, 0, 1.15).goutte(r - 0.008, t, 0.064, 3, 1.05).goutte(r - 0.018, t, 0.034, 4, 2.1);
      }
    },
    /* dix virgules en ronde, les cinq encres deux fois */
    virgules(A) {
      const E = [3, 0, 4, 1, 2];
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, f = (s) => { const g = 1.35 * s, r = 0.77 - 0.30 * Math.pow(s, 1.25) + 0.03 * Math.sin(s * 5); return pol(r, a - 0.62 * g); }; const P = []; for (let k = 0; k <= 60; k++) P.push(f(k / 60)); const w = (s) => 0.076 * Math.pow(1 - s, 1.35) + 0.0022;
        for (let k = 0; k < 60; k++) A.traits.push([P[k][0], P[k][1], P[k + 1][0], P[k + 1][1], w(k / 60), w((k + 1) / 60), E[i % 5], [1.35, 1.2, 1.2, 1.2, 1.15][i % 5] * (1.15 - 0.35 * k / 60)]);
        A.goutte(Math.hypot(...P[1]), Math.atan2(P[1][1], P[1][0]), 0.074, E[i % 5], 1.0);
        A.goutte(0.935, a + 0.33, 0.017, E[(i + 2) % 5], 1.5); }
    },
    gouttes(A) { [[3, 2.35], [1, Math.PI / 2], [0, 0.79]].forEach(([e, a]) => A.goutte(0.70, a, 0.115, e, 1.7)); },
    /* pour les cuves jumelles */
    reviens(A) { const L = ligne('Reviens'); A.mot(L.L, L.l, 0.545, 0.560, Math.PI / 2 - 0.02, 3, 2.3); paraphe(A, 1.08, 1, 0, 1.35, 1.35); },
  };

  /* une ligne de texte : contours placés bout à bout ; une lettre inconnue perd son accent, ou devient une espace */
  function ligne(t) {
    const G = SI.lettres || {}, L = []; let x = 0;
    for (const c of t) { const g = G[c] || G[c.normalize('NFD')[0]] || G[' ']; if (!g) continue; L.push(...parcours(g[1], x)); x += g[0]; }
    return { L, l: x };
  }
  const PAIRES = { 0: [3, 1], 1: [3, 0], 2: [1, 0], 3: [0, 1], 4: [0, 3] };
  const garde = new Map();
  function produire(cle, S, f) { if (garde.has(cle)) return garde.get(cle); const A = feuille(S || 2048); f(A); if (garde.size > 3) garde.delete(garde.keys().next().value); garde.set(cle, A); return A; }
  const composer = (id, S) => (COMPO[id] ? produire(id + '|' + S, S, COMPO[id]) : null);
  /* un mot libre : la taille s'ajuste pour qu'il tienne dans la couronne ; s'il reste de la place, un paraphe */
  function ecrire(texte, encre, S) {
    texte = String(texte || '').trim().slice(0, 40); if (!texte) return null; const e = encre == null ? 3 : encre;
    return produire('=' + JSON.stringify([texte, e]) + '|' + S, S, (A) => {
      const T = ligne(texte); let bas = 0, haut = 400; for (const l of T.L) for (const q of l) { bas = Math.min(bas, q[1]); haut = Math.max(haut, q[1]); }
      let em = Math.min(0.95, 520 / (haut - bas)), rb = 0, ouv = 0;
      for (let i = 0; i < 60; i++) { rb = 0.70 - (haut + bas) / 2000 * em; ouv = T.l / 1000 * em / (rb + 0.25 * em); if (ouv <= TAU * (i < 12 && em > 0.55 ? 0.60 : 0.90)) break; em *= 0.96; }
      A.mot(T.L, T.l, em, rb, Math.PI / 2, e, [1.7, 1.6, 1.5, 2.3, 1.5][e]); const libre = (TAU - ouv) / 2 - 0.42; if (libre > 0.35) { const [a, b] = PAIRES[e], q = [1.45, 1.35, 1.2, 1.3, 1.2]; paraphe(A, Math.min(1.12, libre), a, b, q[a], q[b]); }
    });
  }

  /* petite image d'une composition, pour les listes */
  function vignette(id, S) {
    const k = COMPO[id] ? composer(id, 256) : null, cv = document.createElement('canvas'); S = S || 96; cv.width = cv.height = S; const x = cv.getContext('2d'), c = S / 2;
    x.fillStyle = '#f4f3ef'; x.fillRect(0, 0, S, S); x.strokeStyle = 'rgba(60,60,70,.35)'; x.beginPath(); x.arc(c, c, c * 0.95, 0, TAU); x.stroke(); x.globalCompositeOperation = 'multiply'; x.lineCap = 'round';
    if (k) {
      if (k.canvas) { const d = k.canvas.getContext('2d').getImageData(0, 0, 256, 256).data, t = document.createElement('canvas'); t.width = t.height = 256; const y = t.getContext('2d'), o = y.createImageData(256, 256); for (let i = 0; i < d.length; i += 4) { const od = [0, 0, 0]; for (let q = 0; q < 3; q++) if (k.encres[q] >= 0) SI.noyau.ENCRES[k.encres[q]].A.forEach((a, j) => { od[j] += a * d[i + q] / 255 * 1.4; }); for (let j = 0; j < 3; j++) o.data[i + j] = 255 * Math.exp(-od[j]); o.data[i + 3] = 255; } y.putImageData(o, 0, 0); x.drawImage(t, c * 0.05, c * 0.05, S * 0.95, S * 0.95); }
      for (const s of k.traits) { x.strokeStyle = SI.noyau.ENCRES[s[6]].css; x.lineWidth = Math.max(0.35, (s[4] + s[5]) * c); x.beginPath(); x.moveTo(c + s[0] * c * 0.95, c - s[1] * c * 0.95); x.lineTo(c + s[2] * c * 0.95, c - s[3] * c * 0.95); x.stroke(); }
      for (const g of k.gouttes) { x.fillStyle = SI.noyau.ENCRES[g[3]].css; x.beginPath(); x.arc(c + g[0] * c * 0.95, c - g[1] * c * 0.95, Math.max(0.5, g[2] * c), 0, TAU); x.fill(); }
    }
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#9a7a45'; x.beginPath(); x.arc(c, c, c * 0.27, 0, TAU); x.fill(); return cv;
  }
  SI.plume = { MOTS, COMPO, composer, ecrire, vignette, lasso, pol };
})(window.SI);
