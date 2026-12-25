export interface Place {
  name: string;
  note: string;
  lat: number;
  lon: number;
  dist: number;
  bearing: number;
}
export const PLACES: Place[] = [
  { name: "Alpes & Côte d'Azur", note: "Mont Blanc, pistes de Nice", lat: 44.7, lon: 7.1, dist: 0.13, bearing: 0 },
  { name: "Détroit de Gibraltar", note: "Deux continents à un souffle", lat: 36.0, lon: -5.4, dist: 0.11, bearing: 0 },
  { name: "Himalaya · Everest", note: "Le toit de la maquette", lat: 28.2, lon: 86.6, dist: 0.13, bearing: 0 },
  { name: "Andes · Aconcagua", note: "L'épine dorsale du Sud", lat: -32.9, lon: -70.3, dist: 0.15, bearing: 60 },
  { name: "Hawaï", note: "Baleines et lave du Kīlauea", lat: 20.2, lon: -156.3, dist: 0.13, bearing: 0 },
  { name: "Grand Rift", note: "Kilimandjaro et lacs de soude", lat: -3.0, lon: 36.3, dist: 0.15, bearing: -15 },
  { name: "Mont Fuji & Tokyo", note: "Une ville-lumière au pied du volcan", lat: 35.4, lon: 139.3, dist: 0.11, bearing: -35 },
  { name: "Fjords de Norvège", note: "La côte en dentelle", lat: 61.3, lon: 7.0, dist: 0.13, bearing: 0 },
  { name: "Bosphore", note: "Entre deux mers", lat: 41.05, lon: 29.0, dist: 0.085, bearing: 0 },
  { name: "Grand Canyon", note: "Les strates à nu", lat: 36.2, lon: -112.2, dist: 0.11, bearing: 0 },
  { name: "Cappadoce", note: "Montgolfières à l'aube", lat: 38.62, lon: 34.83, dist: 0.065, bearing: 0 },
  { name: "Hong Kong", note: "Un aéroport posé sur la mer", lat: 22.3, lon: 114.05, dist: 0.075, bearing: 0 },
];
