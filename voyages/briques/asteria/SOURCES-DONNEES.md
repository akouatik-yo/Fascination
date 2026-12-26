# P1 — sources des données de la Terre et de la Lune (26/12/2026)
| Donnée | Adresse | Auteur | Licence lue |
|---|---|---|---|
| Relief de la Terre et des fonds | ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/…surface.tif | NOAA NCEI, ETOPO 2022, doi:10.25921/fd45-gt74 | fiche NCEI : « Not subject to copyright protection within the United States », citation demandée |
| Couleurs de la Terre (janvier, juillet 2004) | assets.science.nasa.gov/…/bmng/bmng-base/…world.20040{1,7}.3x21600x10800.jpg | NASA, Blue Marble Next Generation | nasa.gov, Images and Media : généralement sans droit d'auteur aux États-Unis |
| Couleurs des régions fines, villes (2016), nuages (21/09/2024, SNPP et NOAA-20) | gibs.earthdata.nasa.gov/wms/epsg4326/best (BlueMarble_NextGeneration, VIIRS_Black_Marble, VIIRS_*_CorrectedReflectance_TrueColor) | NASA EOSDIS GIBS | données ouvertes ; remerciement DEMANDÉ : « We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's Earth Science Data and Information System (ESDIS). » |
| Rivages, lacs, fleuves, noms | github.com/nvkelso/natural-earth-vector (10m) | Natural Earth | domaine public (page Terms of use) |
| Relief des dix régions fines | repris de briques/terre (AWS Terrain Tiles, z8) | Mapzen/Tilezen et ses sources | ATTRIBUTION EXIGÉE, liste : github.com/tilezen/joerd/blob/master/docs/attribution.md (Copernicus EU-DEM, Kartverket, INEGI, USGS…) |
| Relief de la Lune (LOLA, 16 points par degré) | assets.science.nasa.gov/…/a004720/ldem_16_uint.tif | NASA GSFC SVS 4720, LRO LOLA | comme NASA ci-dessus |
| Couleurs de la Lune (LROC WAC) | …/a004720/lroc_color_poles_8k.tif | NASA GSFC / Arizona State University | comme NASA ci-dessus, crédit SVS et ASU |

Inventé : nuages au nord de 79° N (l'image satellite s'arrête), banquise (bord dessiné, pas mesuré), détail plus fin que 5 km (Terre), 0,7 km (régions), 2,7 km (Lune), points des villes.
Scripts : cuire.py (générique), prep-terre.py, prep-nuages.py, cuire-terre.py, cuire-lune.py. Bruts supprimés.
# Sources des données de P3 (mondes de roche et de glace)
Licences : champs « Access_Constraints / Use_Constraints » des fiches FGDC du même dépôt (mosaic/FGDC_metadata/*.xml, relevé dans outils/licences.txt). USGS Astrogeology : domaine public ou « please cite authors ». Images JPL Photojournal : usage libre avec crédit (NASA/JPL-Caltech/…), règles https://www.jpl.nasa.gov/jpl-image-use-policy (page non relue pendant cette session : à vérifier).

- Mars couleur : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Mars_Viking_ClrMosaic_global_925m.tif — USGS / NASA (Viking) — domaine public
- Mars relief : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Mars_MGS_MOLA_DEM_mosaic_global_463m.tif — NASA Goddard (MOLA) — domaine public, citer
- Mercure couleur : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Mercury_MESSENGER_MDIS_Basemap_EnhancedColor_Mosaic_Global_665m.tif — NASA / JHUAPL / ASU / Carnegie — domaine public, citer
- Mercure détail : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Mercury_MESSENGER_mosaic_global_250m_2013.tif — ASU / MESSENGER — domaine public, citer
- Mercure relief : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Mercury_Messenger_USGS_DEM_Global_665m_v2.tif — USGS, NASA, ASU, JHUAPL, Carnegie — citer les auteurs
- Vénus radar : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Venus_Magellan_C3-MDIR_Global_Mosaic_2025m.tif — PDS Geosciences Node — domaine public
- Vénus relief : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Venus_Magellan_Topography_Global_4641m_v02.tif — P. Ford, G. Pettengill et al. — domaine public, citer
- Io : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif — PDS / USGS — domaine public
- Europe : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Europa_Voyager_GalileoSSI_global_mosaic_500m.tif — USGS (Archinal et al.) — aucune contrainte indiquée
- Ganymède : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif — USGS — domaine public
- Callisto : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif — USGS — fiche non relevée (même série que Ganymède)
- Titan : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Titan_ISS_P19658_Mosaic_Global_4km.tif — NASA/JPL-Caltech/SSI — citer les auteurs
- Triton : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Triton_Voyager2_ClrMosaic_GlobalFill_600m.tif — NASA, JPL, P. Schenk — domaine public, citer
- Cérès mosaïque : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Ceres_Dawn_FC_DLR_global_20ppd_Oct2015.tif — DLR / Dawn (diffusé par USGS) — citer les auteurs ; DLR : licence propre à vérifier
- Cérès relief : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Ceres_Dawn_FC_HAMO_DTM_DLR_Global_60ppd_Oct2016.tif — DLR / Dawn — citer les auteurs ; DLR : à vérifier
- Pluton détail : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif — NASA, JHUAPL, SwRI, LPI — citer les auteurs
- Pluton relief : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Pluto_NewHorizons_Global_DEM_300m_Jul2017_16bit.tif — idem — idem
- Charon : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Charon_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif — idem — idem
- Charon relief : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Charon_NewHorizons_Global_DEM_300m_Jul2017_16bit.tif — idem — idem
- Encélade relief : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Enceladus/enceladus_cassini_iss_shapemodel_bland_2019/enceladus_2019pm_topography.tif — Bland et al. (USGS) — domaine public
- Phobos mosaïque : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Phobos_ME_SRC_Mosaic_Global_16ppd.tif — Europlanet / Mars Express (DLR, FU Berlin) — domaine public selon la fiche, citer
- Phobos relief : https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Phobos_ME_HRSC_DEM_Global_2ppd.tif — idem — idem

- Pluton couleur : https://images-assets.nasa.gov/image/PIA11707/PIA11707~orig.jpg — NASA/JPL-Caltech (cartes Saturne : SSI, LPI ; Uranus : Voyager 2) — crédit demandé
- Mimas couleur : https://images-assets.nasa.gov/image/PIA18437/PIA18437~orig.jpg — NASA/JPL-Caltech (cartes Saturne : SSI, LPI ; Uranus : Voyager 2) — crédit demandé
- Encélade couleur : https://images-assets.nasa.gov/image/PIA18435/PIA18435~orig.jpg — NASA/JPL-Caltech (cartes Saturne : SSI, LPI ; Uranus : Voyager 2) — crédit demandé
- Téthys couleur : https://images-assets.nasa.gov/image/PIA18439/PIA18439~orig.jpg — NASA/JPL-Caltech (cartes Saturne : SSI, LPI ; Uranus : Voyager 2) — crédit demandé
- Dioné couleur : https://images-assets.nasa.gov/image/PIA18434/PIA18434~orig.jpg — NASA/JPL-Caltech (cartes Saturne : SSI, LPI ; Uranus : Voyager 2) — crédit demandé
- Rhéa couleur : https://images-assets.nasa.gov/image/PIA18438/PIA18438~orig.jpg — NASA/JPL-Caltech (cartes Saturne : SSI, LPI ; Uranus : Voyager 2) — crédit demandé
- Japet couleur : https://images-assets.nasa.gov/image/PIA18436/PIA18436~orig.jpg — NASA/JPL-Caltech (cartes Saturne : SSI, LPI ; Uranus : Voyager 2) — crédit demandé
- Miranda : https://images-assets.nasa.gov/image/PIA18185/PIA18185~orig.jpg — NASA/JPL-Caltech (cartes Saturne : SSI, LPI ; Uranus : Voyager 2) — crédit demandé
- Ariel : https://images-assets.nasa.gov/image/PIA00037/PIA00037~orig.jpg — NASA/JPL-Caltech (cartes Saturne : SSI, LPI ; Uranus : Voyager 2) — crédit demandé
- Umbriel : https://images-assets.nasa.gov/image/PIA00040/PIA00040~orig.jpg — NASA/JPL-Caltech (cartes Saturne : SSI, LPI ; Uranus : Voyager 2) — crédit demandé
- Titania : https://images-assets.nasa.gov/image/PIA00039/PIA00039~orig.jpg — NASA/JPL-Caltech (cartes Saturne : SSI, LPI ; Uranus : Voyager 2) — crédit demandé
- Obéron : https://images-assets.nasa.gov/image/PIA00034/PIA00034~orig.jpg — NASA/JPL-Caltech (cartes Saturne : SSI, LPI ; Uranus : Voyager 2) — crédit demandé

Déimos : aucune donnée ; forme d'après les dimensions publiées (15 × 12 × 10 km), surface inventée.
Parts reconstituées (marquées « incertain » dans asteria-roches.js) : relief de Io, Europe, Ganymède, Callisto, Titan et des lunes glacées sans altimétrie ; faces non vues d'Uranus, Triton, Pluton, Charon ; lignes d'Europe, coulées d'Io et de Vénus, polygones de Pluton ; panaches.
Positions des panaches et des montagnes d'Io : de mémoire, non vérifiées.
Les photos de comparaison (dl/ref) ne sont pas embarquées.
# Sources des géantes (P4)
| Donnée | Adresse | Auteur | Licence lue | Usage |
|---|---|---|---|---|
| Carte de Jupiter 2024c, F395N/F502N/F631N, 3600×1800 | https://archive.stsci.edu/hlsps/opal/cycle31/jupiter/hlsp_opal_hst_wfc3-uvis_jupiter-2024c_f395n-f502n-f631n_v1_globalmap.tif | NASA, ESA, A. Simon, M. Wong (programme OPAL), doi 10.17909/T9G593 | « licensed for use under CC BY 4.0 » (page archive.stsci.edu/hlsp/opal) | réduite à 3072×1536, latitude paramétrique, couleurs adoucies, pôles complétés |
| Cartes de Saturne 2018a et 2026a (même trio de filtres) | même dossier, cycle25/saturn et cycle33/saturn | idem | CC BY 4.0 | seulement l'éclat moyen par latitude (360 valeurs) |
| Uranus 2023a, Neptune 2018a et 2025a | cycle31/uranus, cycle25 et cycle31/neptune | idem | CC BY 4.0 | regardées comme référence, rien n'en est livré |
| Profil des anneaux de Saturne, pas de 10 km : UVIS_HSP_2008_231_BETCEN_I, 2008_312_ALPCRU_I, 2009_053_BETCEN_E | https://pds-rings.seti.org/holdings/volumes/COUVIS_8xxx/COUVIS_8001/data/ | Cassini UVIS (NASA/JPL, LASP), PDS Ring-Moon Systems Node | données du PDS de la NASA, domaine public (mention générale de la NASA ; aucune licence écrite dans le dossier) | médiane des trois, 4096 valeurs de 66 900 à 141 000 km |
| Couleurs des anneaux, face éclairée : PIA11142 | https://images-assets.nasa.gov/image/PIA11142/PIA11142~orig.jpg | NASA/JPL/Space Science Institute | images de la NASA, sans droit d'auteur (règle générale) | une rangée de points, recalée sur 11 repères |
| Rayons et largeurs des anneaux d'Uranus, Neptune, Jupiter ; vents zonaux ; aplatissements | valeurs publiées usuelles (fiches PDS Rings et NASA NSSDCA), écrites de mémoire | | | tables dans le code ; à recouper si l'on veut en tirer des textes |
| Turbulence des nuages (iso, jet) | calcul maison : S/systeme/P4/sim/turb.py | | aucune | tracé et fonction de courant |
Mention à porter dans « Sources » : « Jupiter et bandes de Saturne : télescope Hubble, programme OPAL (NASA, ESA, A. Simon, M. Wong, STScI), CC BY 4.0, cartes modifiées. Anneaux de Saturne : sonde Cassini, UVIS et ISS (NASA/JPL/SSI/LASP). »
# Sources de P6 (consultées le 26/12/2026). Aucun fichier d'image ni de modèle téléchargé : tout est dessiné par le code.
| Donnée | Adresse | Auteur | Statut |
|---|---|---|---|
| Positions et vitesses des sondes au 26/12/2026, trajectoires de Voyager 1 et 2, Pioneer 10 et 11, New Horizons | https://ssd.jpl.nasa.gov/api/horizons.api (CENTER 500@10, écliptique J2000) | NASA/JPL Solar System Dynamics | Données du gouvernement des États-Unis ; mention de la source. Licence non relue sur une page dédiée. |
| Éléments d'orbite, diamètres des planètes naines et comètes | https://ssd-api.jpl.nasa.gov/sbdb.api | NASA/JPL | idem |
| Sites lunaires | briques/terre/src/moon/missions.ts (NASA NSSDCA, LROC, UAI) | déjà vérifiés dans le dépôt | domaine public |
| Sites de Mars, Vénus, Titan 

## État des missions au 26/12/2026 (recherche en ligne, sources secondaires pour une partie)
- BepiColombo : en orbite de Mercure depuis le 21/11/2026 (orbite de 75 h au lieu de 58) ; MPO et Mio séparés le 9/12. https://www.esa.int/articles/about-us/directorates/operations/bepicolombo-safely-in-mercury-orbit-despite-unexpected-challenge ; https://www.dlr.de/en/latest/news/2026/bepicolombo-two-spacecraft-successfully-separate-at-mercury
- Europa Clipper : survol de la Terre le 3/12/2026. https://science.nasa.gov/mission/europa-clipper/earth-flyby/
- JUICE : survol de la Terre le 28/09/2026. https://en.wikipedia.org/wiki/List_of_Earth_flybys
- Voyager 1 : un jour-lumière le 18/11/2026. https://www.jpl.nasa.gov/news/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/
- Hera : arrivée à Didymos en novembre 2026. https://www.esa.int/Space_Safety/Hera/
- MMX : lancée le 20/10/2026. https://www.mmx.jaxa.jp/en/ ; ESCAPADE : en route, arrivée 2027. https://science.nasa.gov/science-research/heliophysics/nasas-escapade-completes-powered-earth-flybys-now-en-route-to-mars/
- Chang'e 7 : reportée à 2027 (pas sur la Lune). Artemis II : vol d'avril 2026 ; aucun nouvel alunissage trouvé en 2026 (Blue Moon, Griffin, IM-3 reportés).
- Juno : encore active d'après les sources d'octobre 2026, avenir incertain (sources contradictoires). Zhurong : silencieux depuis 2022.
