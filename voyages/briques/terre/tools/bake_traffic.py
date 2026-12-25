#!/usr/bin/env python3
"""Cuisson des données aériennes et maritimes libres -> src/data/baked/{aviation,maritime}.json.

Sources (/tmp/d2) :
  - OurAirports (airports.csv, runways.csv) : Domaine public
  - OpenFlights (routes.dat) : ODbL 1.0
  - Natural Earth (ne_10m_ports.geojson) : Domaine public
  - Eurostat SeaRoute / MARNET (ssroute/data-eurostat) : EUPL-1.2
"""
import csv, heapq, json, math, os
from collections import Counter, defaultdict
import numpy as np
from PIL import Image

D = "/tmp/d2"
BAKED = os.path.join(os.path.dirname(__file__), "..", "src", "data", "baked")
D2R = math.pi / 180.0
R2D = 180.0 / math.pi

# ---------- Repère identique à src/core/geo.ts ----------
FACES = [
    ((0, 0, 1), (1, 0, 0), (0, 1, 0)),
    ((1, 0, 0), (0, 0, -1), (0, 1, 0)),
    ((0, 0, -1), (-1, 0, 0), (0, 1, 0)),
    ((-1, 0, 0), (0, 0, 1), (0, 1, 0)),
    ((0, 1, 0), (1, 0, 0), (0, 0, -1)),
    ((0, -1, 0), (1, 0, 0), (0, 0, 1)),
]

def dir_from_latlon(lat, lon):
    c = math.cos(lat * D2R)
    return (c * math.sin(lon * D2R), math.sin(lat * D2R), c * math.cos(lon * D2R))

def dir_to_face(x, y, z):
    f, best = 0, -2.0
    for i, (F, _, _) in enumerate(FACES):
        d = F[0] * x + F[1] * y + F[2] * z
        if d > best:
            best, f = d, i
    _, R, U = FACES[f]
    s = math.atan((R[0] * x + R[1] * y + R[2] * z) / best) * 4.0 / math.pi
    t = math.atan((U[0] * x + U[1] * y + U[2] * z) / best) * 4.0 / math.pi
    return f, s, t

def gc_dist_km(lat1, lon1, lat2, lon2):
    a = dir_from_latlon(lat1, lon1)
    b = dir_from_latlon(lat2, lon2)
    dot = max(-1.0, min(1.0, a[0]*b[0] + a[1]*b[1] + a[2]*b[2]))
    return math.acos(dot) * 6371.0

def slerp_ll(lat1, lon1, lat2, lon2, t):
    a = dir_from_latlon(lat1, lon1)
    b = dir_from_latlon(lat2, lon2)
    dot = max(-1.0, min(1.0, a[0]*b[0] + a[1]*b[1] + a[2]*b[2]))
    om = math.acos(dot)
    if om < 1e-6:
        return lat1, lon1
    so = math.sin(om)
    w1, w2 = math.sin((1 - t) * om) / so, math.sin(t * om) / so
    x, y, z = w1*a[0] + w2*b[0], w1*a[1] + w2*b[1], w1*a[2] + w2*b[2]
    l = math.sqrt(x*x + y*y + z*z)
    return math.asin(max(-1.0, min(1.0, y / l))) * R2D, math.atan2(x, z) * R2D

# ---------- Masque terre/mer exact de NOTRE planète ----------
print("Chargement des masques côtiers de la planète...")
COAST = [np.asarray(Image.open(os.path.join(BAKED, f"c{f}.webp")).convert("L"), np.uint8) for f in range(6)]
PATCH_META = json.load(open(os.path.join(BAKED, "patches.json")))
PATCH_COAST = []
for k in range(len(PATCH_META)):
    im = np.asarray(Image.open(os.path.join(BAKED, f"p{k:02d}.webp")).convert("L"), np.uint8)
    PATCH_COAST.append(im[:1024, 1024:].copy())

def land_sdf(lat, lon):
    """Retourne le SDF (128 = côte, >128 = terre, <128 = eau) identique au rendu WebGL."""
    x, y, z = dir_from_latlon(lat, lon)
    f, s, t = dir_to_face(x, y, z)
    n = 2048
    px = max(0, min(n - 1, int(round((s + 1) * 0.5 * (n - 1)))))
    py = max(0, min(n - 1, int(round((t + 1) * 0.5 * (n - 1)))))
    sdf = float(COAST[f][py, px])
    for k, m in enumerate(PATCH_META):
        u = (lon - m["lon0"]) / (m["lon1"] - m["lon0"])
        v = (m["lat1"] - lat) / (m["lat1"] - m["lat0"])
        if 0.0 < u < 1.0 and 0.0 < v < 1.0:
            w = min(1.0, min(u, 1 - u, v, 1 - v) / 0.14)
            w = w * w * (3 - 2 * w)
            pi = max(0, min(1023, int(u * 1024)))
            pj = max(0, min(1023, int(v * 1024)))
            sdf = sdf + (float(PATCH_COAST[k][pj, pi]) - sdf) * w
            break
    return sdf

def is_canal(lat, lon):
    """Canaux artificiels plus étroits que la grille côtière (Suez, Panama, Kiel, Bosphore, Dardanelles)."""
    if 29.85 <= lat <= 31.38 and 32.20 <= lon <= 32.65:
        return True  # Canal de Suez et débouchés
    if 8.82 <= lat <= 9.45 and -80.04 <= lon <= -79.46:
        return True  # Canal de Panama et débouchés
    if 53.85 <= lat <= 54.42 and 9.05 <= lon <= 10.22:
        return True  # Canal de Kiel
    if 40.95 <= lat <= 41.28 and 28.92 <= lon <= 29.20:
        return True  # Bosphore (élargi sur encart, mais marge de sécurité)
    if 39.95 <= lat <= 40.48 and 26.10 <= lon <= 26.85:
        return True  # Dardanelles
    return False

def is_land(lat, lon, margin=0.0):
    if is_canal(lat, lon):
        return False
    return land_sdf(lat, lon) > (128.0 - margin)

# ==========================================================
# 1. AVIATION : OurAirports + OpenFlights
# ==========================================================
print("Traitement aviation (OurAirports + OpenFlights)...")
rwy_best = {}  # airport_ident -> (length_ft, heading_degT)
with open(D + "/runways.csv", encoding="utf-8") as fp:
    for row in csv.DictReader(fp):
        if row.get("closed") == "1":
            continue
        ident = row.get("airport_ident", "")
        try:
            length = float(row.get("length_ft") or 0)
        except ValueError:
            length = 0
        hdg = row.get("le_heading_degT") or ""
        if not hdg:
            le = row.get("le_ident") or ""
            digits = "".join(c for c in le if c.isdigit())
            if digits:
                hdg = str((int(digits) * 10) % 360)
        if not hdg:
            continue
        try:
            hdg_f = float(hdg) % 360.0
        except ValueError:
            continue
        prev = rwy_best.get(ident)
        if prev is None or length > prev[0]:
            rwy_best[ident] = (length, hdg_f)

airports_by_iata = {}
airports_by_ident = {}
with open(D + "/airports.csv", encoding="utf-8") as fp:
    for row in csv.DictReader(fp):
        iata = (row.get("iata_code") or "").strip()
        ident = (row.get("ident") or "").strip()
        tp = row.get("type", "")
        if tp not in ("large_airport", "medium_airport", "small_airport"):
            continue
        try:
            lat = float(row["latitude_deg"])
            lon = float(row["longitude_deg"])
            elev = float(row["elevation_ft"] or 0) * 0.3048
        except ValueError:
            continue
        hdg = rwy_best.get(ident, (0, 90.0))[1]
        rec = {
            "iata": iata or ident,
            "ident": ident,
            "name": row["name"].strip(),
            "city": (row.get("municipality") or row["name"]).strip(),
            "country": row.get("iso_country", "").strip(),
            "lat": round(lat, 4),
            "lon": round(lon, 4),
            "elev": int(round(max(0.0, elev))),
            "hdg": round(hdg, 1),
            "type": tp,
        }
        airports_by_ident[ident] = rec
        if iata and (iata not in airports_by_iata or tp == "large_airport"):
            airports_by_iata[iata] = rec

# Ajouter la piste polaire antarctique McMurdo (Phoenix Airfield / Williams Field)
if "NZFX" in airports_by_ident:
    mc = dict(airports_by_ident["NZFX"])
    mc["iata"] = "MCM"
    mc["city"] = "McMurdo"
    mc["name"] = "Base de McMurdo (Antarctique)"
    airports_by_iata["MCM"] = mc
else:
    airports_by_iata["MCM"] = {
        "iata": "MCM", "ident": "NZFX", "name": "Base de McMurdo (Antarctique)",
        "city": "McMurdo", "country": "AQ", "lat": -77.956, "lon": 166.766, "elev": 18, "hdg": 150.0, "type": "medium_airport"
    }

# Compter les routes OpenFlights
route_counts = Counter()
ap_degree = Counter()
with open(D + "/routes.dat", encoding="utf-8") as fp:
    for row in csv.reader(fp):
        if len(row) < 6:
            continue
        s, d = row[2].strip(), row[4].strip()
        if s == d or s not in airports_by_iata or d not in airports_by_iata:
            continue
        route_counts[(s, d)] += 1
        ap_degree[s] += 1
        ap_degree[d] += 1

# Aéroports forcés pour la richesse géographique, les 12 régions et les histoires
MUST_AIRPORTS = [
    "CDG", "ORY", "NCE", "LYS", "MRS", "LHR", "LGW", "AMS", "FRA", "MUC", "ZRH", "GVA", "MAD", "BCN", "LIS", "GIB",
    "FCO", "MXP", "ATH", "IST", "ESB", "ASR", "OSL", "BGO", "ARN", "HEL", "KEF", "TOS", "LYR", "DUB", "VIE", "WAW", "PRG",
    "JFK", "EWR", "LAX", "SFO", "ORD", "ATL", "DFW", "MIA", "DEN", "LAS", "PHX", "SEA", "BOS", "IAD", "YYZ", "YVR", "YUL", "ANC", "MEX", "CUN", "PTY",
    "GRU", "GIG", "EZE", "USH", "SCL", "MDZ", "BOG", "LIM", "UIO", "CCS",
    "DXB", "DOH", "AUH", "JED", "RUH", "CAI", "TLV", "CMN", "TNG", "ALG", "TUN", "JNB", "CPT", "NBO", "ADD", "LOS", "DKR", "JRO", "RUN", "MRU", "TNR",
    "HND", "NRT", "KIX", "ICN", "PEK", "PVG", "CAN", "SZX", "HKG", "TPE", "SIN", "BKK", "KUL", "CGK", "MNL", "SGN", "HAN", "DEL", "BOM", "BLR", "KTM", "CMB", "MLE", "TAS", "ALA",
    "SYD", "MEL", "BNE", "PER", "AKL", "CHC", "PPT", "NAN", "NOU", "GUM", "HNL", "OGG", "KOA", "LIH", "MKK", "ITO",
    "PDL", "TER", "FNC", "LPA", "FDF", "PTP", "SXM", "MCM"
]

top_iatas = [k for k, _ in ap_degree.most_common(230)]
selected_set = []
seen = set()
for code in MUST_AIRPORTS + top_iatas:
    if code in airports_by_iata and code not in seen:
        seen.add(code)
        selected_set.append(code)
    if len(selected_set) >= 245:
        break

idx_of = {c: i for i, c in enumerate(selected_set)}

# Routes filtrées + poids modernisés (Golfe, Istanbul, ultra-long-courriers, insulaires, polaires)
pair_weight = Counter()
for (s, d), w in route_counts.items():
    if s in idx_of and d in idx_of:
        a, b = (s, d) if s < d else (d, s)
        pair_weight[(a, b)] += w

BOOST_PAIRS = [
    ("DXB", "LHR", 14), ("DXB", "CDG", 10), ("DXB", "JFK", 10), ("DXB", "SIN", 12), ("DXB", "SYD", 8), ("DXB", "BOM", 16), ("DXB", "DEL", 14), ("DXB", "NBO", 6), ("DXB", "JNB", 8),
    ("DOH", "LHR", 12), ("DOH", "CDG", 8), ("DOH", "JFK", 8), ("DOH", "SIN", 10), ("DOH", "SYD", 6), ("DOH", "AKL", 4), ("DOH", "NBO", 6),
    ("IST", "LHR", 12), ("IST", "CDG", 10), ("IST", "FRA", 12), ("IST", "JFK", 8), ("IST", "DXB", 10), ("IST", "ASR", 8), ("IST", "HND", 6),
    ("SIN", "JFK", 6), ("PER", "LHR", 4), ("CDG", "PPT", 3), ("LAX", "PPT", 4), ("SYD", "LAX", 8), ("AKL", "LAX", 6), ("AKL", "SFO", 4),
    ("CDG", "HND", 8), ("JFK", "ICN", 8), ("LHR", "JFK", 22), ("CDG", "JFK", 16), ("FRA", "JFK", 14), ("AMS", "JFK", 12), ("LHR", "LAX", 12), ("CDG", "LAX", 10),
    ("NCE", "CDG", 14), ("NCE", "LHR", 10), ("NCE", "FCO", 8), ("LHR", "GIB", 4), ("HNL", "OGG", 16), ("HNL", "KOA", 12), ("HNL", "LIH", 10), ("OGG", "MKK", 6), ("HNL", "MKK", 6), ("HNL", "ITO", 8),
    ("HNL", "LAX", 14), ("HNL", "SFO", 12), ("HNL", "HND", 10), ("FDF", "PTP", 10), ("CDG", "FDF", 6), ("CDG", "RUN", 6),
    ("LIS", "PDL", 8), ("PDL", "TER", 6), ("OSL", "TOS", 10), ("TOS", "LYR", 4), ("OSL", "BGO", 12),
    ("SCL", "MDZ", 8), ("EZE", "USH", 6), ("CHC", "MCM", 2), ("AKL", "CHC", 10), ("KTM", "DEL", 10), ("KTM", "DOH", 6),
    ("NBO", "JRO", 6), ("ADD", "NBO", 8), ("HKG", "HND", 14), ("HKG", "SIN", 16), ("HKG", "LHR", 10), ("HKG", "LAX", 10),
    ("LAS", "LAX", 14), ("PHX", "DEN", 10), ("LAS", "PHX", 10),
]
for a, b, w in BOOST_PAIRS:
    if a in idx_of and b in idx_of:
        k = (a, b) if a < b else (b, a)
        pair_weight[k] = max(pair_weight[k], w)

# Garder les ~1050 liaisons les plus actives tout en préservant les petites liaisons spéciales
forced_keys = {((a, b) if a < b else (b, a)) for a, b, _ in BOOST_PAIRS if a in idx_of and b in idx_of}
top_routes = [k for k, _ in pair_weight.most_common(1080)]
final_route_keys = list(dict.fromkeys(list(forced_keys) + top_routes))[:1120]

# Simplifier les noms d'aéroports pour l'affichage élégant
airports_out = []
for c in selected_set:
    a = airports_by_iata[c]
    tz = round(a["lon"] / 15.0)
    airports_out.append([a["iata"], a["city"], a["country"], a["lat"], a["lon"], a["elev"], a["hdg"], tz, ap_degree[c]])

routes_out = [[idx_of[a], idx_of[b], min(30, pair_weight[(a, b)])] for a, b in final_route_keys]

json.dump({"airports": airports_out, "routes": routes_out},
          open(os.path.join(BAKED, "aviation.json"), "w", encoding="utf-8"),
          ensure_ascii=False, separators=(",", ":"))
print(f"Aviation : {len(airports_out)} aéroports, {len(routes_out)} liaisons")

# ==========================================================
# 2. MARITIME : Natural Earth Ports + Eurostat MARNET
# ==========================================================
print("Traitement maritime (Eurostat MARNET + vérification terre/mer)...")
raw_nodes = json.load(open(D + "/marnet_nodes.json"))
raw_edges = json.load(open(D + "/marnet_edges.json"))

nodes = {}  # id -> (lat, lon)
node_ok = {}
for nid, lon, lat in raw_nodes:
    nodes[nid] = (lat, lon)
    node_ok[nid] = not is_land(lat, lon, margin=2.5)

adj_raw = defaultdict(list)
kept_edges = 0
for u, v, dist_nm in raw_edges:
    if not (node_ok.get(u) and node_ok.get(v)):
        continue
    lat1, lon1 = nodes[u]
    lat2, lon2 = nodes[v]
    d_km = gc_dist_km(lat1, lon1, lat2, lon2)
    if d_km > 1800:
        continue
    steps = max(5, min(1400, int(d_km / 0.8) + 1))
    ok = True
    for k in range(1, steps):
        mlat, mlon = slerp_ll(lat1, lon1, lat2, lon2, k / steps)
        if is_land(mlat, mlon, margin=3.5):
            ok = False
            break
    if not ok:
        continue
    adj_raw[u].append((v, dist_nm))
    adj_raw[v].append((u, dist_nm))
    kept_edges += 1

# Extraire la plus grande composante connexe navigable (océan mondial)
visited = set()
best_comp = set()
for start in adj_raw:
    if start in visited:
        continue
    comp = set()
    stack = [start]
    while stack:
        x = stack.pop()
        if x in visited:
            continue
        visited.add(x)
        comp.add(x)
        for nxt, _ in adj_raw[x]:
            if nxt not in visited:
                stack.append(nxt)
    if len(comp) > len(best_comp):
        best_comp = comp

adj = {u: [(v, w) for v, w in adj_raw[u] if v in best_comp] for u in best_comp}
print(f"Graphe MARNET sûr : {len(best_comp)} nœuds connectés, {kept_edges} arêtes sûres")

# Liste de ports mondiaux majeurs (vérifiés avec Natural Earth ne_10m_ports)
PORTS = [
    ("Rotterdam", "NL", 51.96, 4.02, "hub"),
    ("Anvers", "BE", 51.38, 3.30, "hub"),
    ("Le Havre", "FR", 49.47, 0.05, "hub"),
    ("Douvres", "GB", 51.11, 1.35, "ferry"),
    ("Calais", "FR", 50.98, 1.83, "ferry"),
    ("Southampton", "GB", 50.72, -1.30, "hub"),
    ("Hambourg", "DE", 53.95, 8.55, "hub"),
    ("Bergen", "NO", 60.40, 5.18, "port"),
    ("Stockholm", "SE", 59.30, 18.85, "ferry"),
    ("Helsinki", "FI", 60.12, 24.95, "ferry"),
    ("Reykjavik", "IS", 64.16, -22.05, "port"),
    ("Les Sables", "FR", 46.48, -1.82, "voile"),
    ("Lisbonne", "PT", 38.65, -9.35, "port"),
    ("Algésiras", "ES", 36.11, -5.40, "ferry"),
    ("Tanger-Med", "MA", 35.91, -5.50, "ferry"),
    ("Barcelone", "ES", 41.32, 2.22, "hub"),
    ("Marseille", "FR", 43.28, 5.30, "hub"),
    ("Ajaccio", "FR", 41.90, 8.72, "ferry"),
    ("Gênes", "IT", 44.38, 8.90, "hub"),
    ("Naples", "IT", 40.82, 14.25, "ferry"),
    ("Palerme", "IT", 38.15, 13.40, "ferry"),
    ("Le Pirée", "GR", 37.90, 23.62, "hub"),
    ("Istanbul", "TR", 40.96, 28.98, "hub"),
    ("Odessa", "UA", 46.45, 30.80, "port"),
    ("Port-Saïd", "EG", 31.32, 32.33, "canal"),
    ("Suez", "EG", 29.88, 32.56, "canal"),
    ("Djeddah", "SA", 21.45, 39.08, "port"),
    ("Aden", "YE", 12.72, 45.00, "port"),
    ("Jebel Ali", "AE", 25.05, 55.02, "hub"),
    ("Ras Tanura", "SA", 26.68, 50.25, "petrole"),
    ("Mascate", "OM", 23.65, 58.62, "port"),
    ("Mumbai", "IN", 18.92, 72.78, "hub"),
    ("Colombo", "LK", 6.95, 79.78, "hub"),
    ("Singapour", "SG", 1.22, 103.82, "hub"),
    ("Jakarta", "ID", -6.05, 106.88, "hub"),
    ("Hô-Chi-Minh", "VN", 10.32, 107.08, "port"),
    ("Hong Kong", "HK", 22.25, 114.12, "hub"),
    ("Kaohsiung", "TW", 22.58, 120.22, "hub"),
    ("Shanghai", "CN", 31.28, 122.05, "hub"),
    ("Qingdao", "CN", 36.02, 120.42, "hub"),
    ("Busan", "KR", 35.06, 129.08, "hub"),
    ("Tokyo", "JP", 35.52, 139.85, "hub"),
    ("Osaka", "JP", 34.58, 135.32, "port"),
    ("Hakodate", "JP", 41.72, 140.68, "ferry"),
    ("Sydney", "AU", -33.84, 151.32, "hub"),
    ("Melbourne", "AU", -38.32, 144.65, "port"),
    ("Perth", "AU", -32.05, 115.68, "port"),
    ("Auckland", "NZ", -36.80, 174.85, "port"),
    ("Papeete", "PF", -17.44, -149.72, "voile"),
    ("Honolulu", "US", 21.26, -157.88, "port"),
    ("Los Angeles", "US", 33.70, -118.25, "hub"),
    ("San Francisco", "US", 37.80, -122.55, "port"),
    ("Vancouver", "CA", 49.28, -123.30, "port"),
    ("Balboa", "PA", 8.90, -79.56, "canal"),
    ("Colón", "PA", 9.42, -79.92, "canal"),
    ("Houston", "US", 29.32, -94.70, "petrole"),
    ("Miami", "US", 25.76, -80.10, "croisiere"),
    ("New York", "US", 40.55, -74.00, "hub"),
    ("Halifax", "CA", 44.58, -63.52, "port"),
    ("Fort-de-France", "FR", 14.58, -61.10, "voile"),
    ("Carthagène", "CO", 10.35, -75.60, "port"),
    ("Santos", "BR", -24.05, -46.32, "hub"),
    ("Buenos Aires", "AR", -34.62, -58.25, "port"),
    ("Ushuaïa", "AR", -54.92, -68.15, "port"),
    ("Valparaíso", "CL", -33.02, -71.68, "port"),
    ("Callao", "PE", -12.05, -77.22, "port"),
    ("Le Cap", "ZA", -33.88, 18.38, "hub"),
    ("Durban", "ZA", -29.88, 31.12, "hub"),
    ("Mombasa", "KE", -4.08, 39.72, "port"),
    ("Lagos", "NG", 6.38, 3.40, "port"),
    ("Dakar", "SN", 14.66, -17.38, "port"),
    ("Casablanca", "MA", 33.63, -7.62, "port"),
]

# Construire un tableau numpy des nœuds connectés pour recherche rapide du nœud le plus proche
connected_ids = [nid for nid, nbrs in adj.items() if len(nbrs) > 0]
conn_xyz = np.array([dir_from_latlon(*nodes[nid]) for nid in connected_ids], np.float32)

def nearest_sea_node(lat, lon):
    d = np.array(dir_from_latlon(lat, lon), np.float32)
    dots = conn_xyz @ d
    # essayer les 12 plus proches pour trouver celui dont le segment direct ne coupe pas la terre
    order = np.argsort(-dots)[:12]
    for idx in order:
        nid = connected_ids[int(idx)]
        nlat, nlon = nodes[nid]
        ok = True
        for k in (0.25, 0.5, 0.75):
            sl, so = slerp_ll(lat, lon, nlat, nlon, k)
            if is_land(sl, so):
                ok = False
                break
        if ok:
            return nid
    return connected_ids[int(order[0])]

def segment_safe(p1, p2):
    d = gc_dist_km(p1[0], p1[1], p2[0], p2[1])
    steps = max(8, int(d / 0.8) + 1)
    for k in range(steps + 1):
        la, lo = slerp_ll(p1[0], p1[1], p2[0], p2[1], k / steps)
        if is_land(la, lo, margin=3.5):
            return False
    return True

# Ajuster chaque port si jamais il frôle un texel de terre
port_idx = {}
port_node = {}
ports_clean = []
for i, (name, cc, lat, lon, role) in enumerate(PORTS):
    nid = nearest_sea_node(lat, lon)
    nlat, nlon = nodes[nid]
    if is_land(lat, lon, margin=3.5) or not segment_safe((lat, lon), (nlat, nlon)):
        for t in np.linspace(0.1, 1.0, 25):
            sl, so = slerp_ll(lat, lon, nlat, nlon, float(t))
            if not is_land(sl, so, margin=3.5) and segment_safe((sl, so), (nlat, nlon)):
                lat, lon = sl, so
                break
        else:
            lat, lon = nlat, nlon
    nid = nearest_sea_node(lat, lon)
    port_idx[name] = i
    port_node[name] = nid
    ports_clean.append([name, cc, round(lat, 3), round(lon, 3), role])

def dijkstra(src, dst):
    pq = [(0.0, src)]
    best = {src: 0.0}
    prev = {}
    while pq:
        cost, u = heapq.heappop(pq)
        if u == dst:
            path = []
            while u is not None:
                path.append(u)
                u = prev.get(u)
            return list(reversed(path))
        if cost > best[u]:
            continue
        for v, w in adj[u]:
            nc = cost + w
            if nc < best.get(v, 1e18):
                best[v] = nc
                prev[v] = u
                heapq.heappush(pq, (nc, v))
    return None

def simplify_safe(pts, tol_km=12.0):
    """Simplifie une polyligne sans jamais créer de corde qui coupe la terre."""
    if len(pts) <= 2:
        return pts
    out = [pts[0]]
    i = 0
    while i < len(pts) - 1:
        best_j = i + 1
        # avancer tant que la déviation est faible ET que le segment reste 100 % sur l'eau
        for j in range(min(len(pts) - 1, i + 18), i + 1, -1):
            p1, p2 = pts[i], pts[j]
            if gc_dist_km(p1[0], p1[1], p2[0], p2[1]) > 500:
                continue
            # déviation max des points intermédiaires
            a = np.array(dir_from_latlon(*p1))
            b = np.array(dir_from_latlon(*p2))
            n = np.cross(a, b)
            nl = np.linalg.norm(n)
            if nl < 1e-7:
                continue
            n /= nl
            max_dev = 0.0
            for m in range(i + 1, j):
                c = np.array(dir_from_latlon(*pts[m]))
                max_dev = max(max_dev, abs(float(np.dot(c, n))) * 6371.0)
            if max_dev <= tol_km and segment_safe(p1, p2):
                best_j = j
                break
        out.append(pts[best_j])
        i = best_j
    return out

def route_via(port_names):
    """Chaîne Dijkstra à travers une séquence de ports ou points (lat, lon)."""
    pts = []
    for k in range(len(port_names) - 1):
        a, b = port_names[k], port_names[k + 1]
        na = port_node[a] if isinstance(a, str) else nearest_sea_node(*a)
        nb = port_node[b] if isinstance(b, str) else nearest_sea_node(*b)
        p = dijkstra(na, nb)
        if not p:
            raise RuntimeError(f"Route maritime introuvable: {a} -> {b}")
        coords = [nodes[nid] for nid in p]
        if k == 0 and isinstance(a, str):
            p0 = (ports_clean[port_idx[a]][2], ports_clean[port_idx[a]][3])
            if segment_safe(p0, coords[0]):
                coords.insert(0, p0)
        if k == len(port_names) - 2 and isinstance(b, str):
            p1 = (ports_clean[port_idx[b]][2], ports_clean[port_idx[b]][3])
            if segment_safe(coords[-1], p1):
                coords.append(p1)
        if pts:
            coords = coords[1:]
        pts.extend(coords)
    return simplify_safe(pts)

# Grandes artères maritimes réelles : (liste de ports/waypoints, famille, poids, nom)
# Familles : container, tanker, bulk, ferry, cruise, sail
SEA_SPECS = [
    # Axe majeur Europe <-> Asie par Suez & Malacca
    (["Rotterdam", "Algésiras", "Port-Saïd", "Suez", "Aden", "Colombo", "Singapour", "Hong Kong", "Shanghai"], "container", 26, "Route Asie–Europe (Suez)"),
    (["Anvers", "Algésiras", "Port-Saïd", "Suez", "Colombo", "Singapour", "Busan", "Tokyo"], "container", 16, "Ligne Extrême-Orient"),
    (["Le Havre", "Algésiras", "Le Pirée", "Port-Saïd", "Suez", "Jebel Ali", "Mumbai"], "container", 12, "Ligne Inde–Europe"),
    (["Hambourg", "Rotterdam", "Algésiras", "Port-Saïd", "Suez", "Singapour", "Jakarta"], "container", 10, "Ligne Insulinde"),
    (["Marseille", "Port-Saïd", "Suez", "Djeddah", "Aden", "Singapour", "Shanghai"], "container", 12, "Ligne Méditerranée–Chine"),
    (["Gênes", "Port-Saïd", "Suez", "Colombo", "Singapour", "Hong Kong"], "container", 9, "Ligne Gênes–Asie"),
    # Route du Cap de Bonne-Espérance (supertankers & porte-conteneurs)
    (["Rotterdam", "Lisbonne", "Dakar", "Le Cap", "Durban", "Singapour", "Shanghai"], "container", 11, "Route du Cap"),
    (["Ras Tanura", "Jebel Ali", "Mascate", "Durban", "Le Cap", "Dakar", "Rotterdam"], "tanker", 16, "Route pétrolière du Cap"),
    (["Ras Tanura", "Mascate", "Colombo", "Singapour", "Hong Kong", "Tokyo"], "tanker", 22, "Route pétrolière d'Ormuz–Asie"),
    (["Jebel Ali", "Mascate", "Aden", "Suez", "Port-Saïd", "Marseille"], "tanker", 14, "Route pétrolière Ormuz–Suez"),
    (["Ras Tanura", "Mascate", "Mumbai", "Colombo", "Singapour", "Qingdao"], "tanker", 14, "Route pétrolière Chine"),
    (["Jebel Ali", "Mascate", "Mombasa", "Durban", "Le Cap", "Santos"], "tanker", 7, "Route océan Indien–Brésil"),
    # Atlantique Nord & Manche
    (["Rotterdam", "Southampton", "New York"], "container", 18, "Transatlantique Nord"),
    (["Le Havre", "Halifax", "New York"], "container", 12, "Ligne France–New York"),
    (["Hambourg", "Anvers", "Houston"], "tanker", 10, "Ligne Golfe du Mexique"),
    (["Algésiras", "Casablanca", "New York"], "container", 9, "Gibraltar–Amérique du Nord"),
    (["Rotterdam", "Lisbonne", "Colón", "Balboa", "Los Angeles"], "container", 12, "Europe–Pacifique (Panama)"),
    (["Le Havre", "Fort-de-France", "Carthagène", "Colón"], "container", 8, "Ligne Antilles–Panama"),
    (["Rotterdam", "Dakar", "Santos", "Buenos Aires"], "bulk", 10, "Atlantique Sud"),
    (["Rotterdam", "Dakar", "Lagos", "Le Cap"], "bulk", 8, "Côte ouest-africaine"),
    (["New York", "Miami", "Colón", "Balboa", "Callao", "Valparaíso"], "container", 11, "Amériques (Panama)"),
    (["Houston", "Colón", "Balboa", "Tokyo"], "tanker", 10, "GNL Golfe–Japon (Panama)"),
    (["New York", "Miami", "Houston"], "tanker", 9, "Cabotage côte Est US"),
    (["Santos", "Le Cap", "Singapour", "Qingdao"], "bulk", 12, "Vraquiers Brésil–Chine"),
    (["Buenos Aires", "Ushuaïa", "Valparaíso"], "bulk", 4, "Route du Cap Horn"),
    # Transpacifique (traverse 180° !)
    (["Shanghai", "Busan", "Los Angeles"], "container", 24, "Transpacifique Nord"),
    (["Hong Kong", "Kaohsiung", "Tokyo", "Los Angeles"], "container", 18, "Ligne Japon–Californie"),
    (["Shanghai", "Tokyo", "San Francisco", "Vancouver"], "container", 12, "Pacifique Nord-Ouest"),
    (["Singapour", "Hong Kong", "Honolulu", "Los Angeles"], "container", 10, "Route d'Hawaï"),
    (["Busan", "Tokyo", "Balboa"], "container", 12, "Asie–Panama"),
    (["Shanghai", "Sydney", "Auckland"], "container", 10, "Asie–Océanie"),
    (["Perth", "Singapour", "Qingdao"], "bulk", 14, "Minerai Australie–Chine"),
    (["Sydney", "Melbourne", "Perth", "Colombo"], "bulk", 7, "Côte australe"),
    (["Los Angeles", "Honolulu", "Auckland", "Sydney"], "container", 7, "Transpacifique Sud"),
    (["Valparaíso", "Callao", "Shanghai"], "bulk", 8, "Cuivre Andes–Chine"),
    (["Los Angeles", "San Francisco", "Vancouver"], "container", 9, "Cabotage Pacifique US"),
    # Mer Noire & Bosphore, Méditerranée, Mer du Nord, Baltique
    (["Odessa", "Istanbul", "Le Pirée", "Algésiras", "Rotterdam"], "bulk", 13, "Céréales mer Noire (Bosphore)"),
    (["Istanbul", "Le Pirée", "Gênes", "Marseille", "Barcelone"], "container", 11, "Cabotage Méditerranée"),
    (["Rotterdam", "Hambourg", "Bergen", "Reykjavik"], "bulk", 8, "Mer du Nord–Islande"),
    (["Rotterdam", "Hambourg", "Stockholm", "Helsinki"], "container", 10, "Mer Baltique"),
    (["Singapour", "Hô-Chi-Minh", "Hong Kong", "Shanghai", "Busan", "Osaka", "Tokyo"], "container", 20, "Cabotage Asie de l'Est"),
    (["Mumbai", "Colombo", "Singapour", "Jakarta"], "bulk", 10, "Océan Indien"),
    # Paquebots de croisière
    (["Marseille", "Gênes", "Naples", "Le Pirée", "Barcelone", "Marseille"], "cruise", 8, "Croisière Méditerranée"),
    (["Miami", "Fort-de-France", "Carthagène", "Miami"], "cruise", 9, "Croisière Caraïbes"),
    (["Southampton", "Bergen", "Reykjavik", "Southampton"], "cruise", 5, "Croisière Fjords & Nord"),
    (["Sydney", "Auckland", "Papeete", "Sydney"], "cruise", 4, "Croisière Pacifique Sud"),
    # Navettes de ferries (courtes, fréquentes)
    (["Calais", "Douvres"], "ferry", 10, "Navette Pas-de-Calais"),
    (["Algésiras", "Tanger-Med"], "ferry", 10, "Navette Détroit de Gibraltar"),
    (["Marseille", "Ajaccio"], "ferry", 6, "Navette Corse"),
    (["Naples", "Palerme"], "ferry", 6, "Navette Sicile"),
    (["Stockholm", "Helsinki"], "ferry", 7, "Navette Baltique"),
    (["Tokyo", "Hakodate"], "ferry", 5, "Navette Hokkaido"),
    (["Le Pirée", "Istanbul"], "ferry", 5, "Navette Égée"),
    # Voiliers & Tour du monde (route des trois caps)
    (["Les Sables", "Dakar", "Le Cap", "Perth", "Auckland", "Ushuaïa", "Les Sables"], "sail", 2, "Tour du monde des Trois Caps"),
    (["Marseille", "Ajaccio", "Barcelone", "Marseille"], "sail", 5, "Croisière voile Méditerranée"),
    (["Fort-de-France", "Papeete"], "sail", 3, "Transocéanique à la voile"),
    (["Les Sables", "Lisbonne", "Fort-de-France"], "sail", 4, "Transat à la voile"),
    (["Honolulu", "Papeete"], "sail", 3, "Voile Polynésie"),
]

sea_routes = []
total_land_hits = 0
for spec in SEA_SPECS:
    wps, fam, weight, label = spec
    pts = route_via(wps)
    # Vérification stricte de chaque segment tous les 5 km
    hits = 0
    first_hit = None
    for i in range(len(pts) - 1):
        d = gc_dist_km(pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1])
        steps = max(2, int(d / 5.0))
        for k in range(steps + 1):
            la, lo = slerp_ll(pts[i][0], pts[i][1], pts[i+1][0], pts[i+1][1], k / steps)
            if is_land(la, lo, margin=0.0):
                hits += 1
                if first_hit is None:
                    first_hit = (round(la, 2), round(lo, 2))
    total_land_hits += hits
    if hits:
        print(f"  ATTENTION {label}: {hits} points sur terre (ex: {first_hit})")
    # arrondi 0.001° (~110 m) pour ne jamais mordre sur un cap
    flat = []
    for la, lo in pts:
        flat.append(round(la, 3))
        flat.append(round(lo, 3))
    sea_routes.append({
        "name": label,
        "family": fam,
        "weight": weight,
        "from": wps[0] if isinstance(wps[0], str) else "",
        "to": wps[-1] if isinstance(wps[-1], str) else "",
        "pts": flat,
    })

# Mouillages (files d'attente devant canaux et grands ports) : vérifiés sur eau !
ANCHORAGES_RAW = [
    ("Port-Saïd (Suez Nord)", 31.42, 32.38, 16, "canal"),
    ("Golfe de Suez (Sud)", 29.74, 32.58, 14, "canal"),
    ("Balboa (Panama Pacifique)", 8.78, -79.54, 14, "canal"),
    ("Colón (Panama Atlantique)", 9.52, -79.96, 12, "canal"),
    ("Singapour / Malacca", 1.18, 103.65, 22, "hub"),
    ("Rotterdam (Maasvlakte)", 52.05, 3.72, 16, "hub"),
    ("Baie de Gibraltar", 36.02, -5.36, 12, "detroit"),
    ("Bosphore (Mer Noire)", 41.32, 29.18, 12, "detroit"),
    ("Los Angeles / Long Beach", 33.62, -118.22, 14, "hub"),
    ("Shanghai (Yangshan)", 30.85, 122.45, 18, "hub"),
    ("Détroit d'Ormuz", 25.85, 56.10, 14, "detroit"),
]
anchorages = []
for name, la, lo, cnt, kind in ANCHORAGES_RAW:
    if is_land(la, lo, margin=2.0):
        nid = nearest_sea_node(la, lo)
        la, lo = nodes[nid]
    anchorages.append([name, round(la, 3), round(lo, 3), cnt, kind])

# Hauts-fonds de pêche : (nom, lat, lon, rayon_deg, nb_chalutiers)
FISHING_RAW = [
    ("Dogger Bank (Mer du Nord)", 54.85, 2.50, 1.1, 22),
    ("Grand Banc (Terre-Neuve)", 45.20, -50.50, 1.6, 20),
    ("Golfe de Gascogne", 46.20, -3.60, 0.9, 16),
    ("Îles Lofoten (Norvège)", 68.10, 12.80, 0.8, 14),
    ("Courant de Humboldt (Pérou)", -11.80, -78.80, 1.4, 18),
    ("Mer de Béring", 57.50, -166.50, 1.8, 14),
    ("Mer de Chine orientale", 29.20, 124.20, 1.4, 22),
    ("Banc d'Arguin (Mauritanie)", 20.10, -17.90, 0.9, 14),
]
fishing = []
for name, la, lo, rad, cnt in FISHING_RAW:
    if is_land(la, lo, margin=3.0):
        nid = nearest_sea_node(la, lo)
        la, lo = nodes[nid]
    fishing.append([name, round(la, 3), round(lo, 3), rad, cnt])

json.dump({
    "ports": ports_clean,
    "routes": sea_routes,
    "anchorages": anchorages,
    "fishing": fishing,
}, open(os.path.join(BAKED, "maritime.json"), "w", encoding="utf-8"),
          ensure_ascii=False, separators=(",", ":"))

print(f"Maritime : {len(ports_clean)} ports, {len(sea_routes)} routes, traversées de terre = {total_land_hits}")
for f in ("aviation.json", "maritime.json"):
    p = os.path.join(BAKED, f)
    print(f, os.path.getsize(p), "octets")
