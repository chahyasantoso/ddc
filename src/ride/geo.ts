/** Where things are on Java: the map's extent, the towns on its main roads, and the way between two stops. */

export interface LatLng {
  lat: number;
  lng: number;
}

/** Extent of public/ride/java-height.png; assets-src/terrain.py bakes it with the same numbers. */
export const EXTENT = { lon0: 105, lon1: 114.8, lat0: -8.9, lat1: -5.7 } as const;
export const MAX_METRES = 3800;
/** World units per degree: one unit is 10 km. */
const PER_LON = 11.04;
const PER_LAT = 11.06;
const MID = { lat: -7.3, lng: 110 } as const;

/** World x (east) and z (south) of a place. */
export function toWorld(p: LatLng): { x: number; z: number } {
  return { x: (p.lng - MID.lng) * PER_LON, z: -(p.lat - MID.lat) * PER_LAT };
}

export const WORLD = {
  x0: (EXTENT.lon0 - MID.lng) * PER_LON,
  x1: (EXTENT.lon1 - MID.lng) * PER_LON,
  z0: -(EXTENT.lat1 - MID.lat) * PER_LAT,
  z1: -(EXTENT.lat0 - MID.lat) * PER_LAT,
} as const;

/** Mountains by name and height in metres; assets-src/terrain.py raises them on the map. */
export const PEAKS: readonly (LatLng & { name: string; metres: number })[] = [
  { name: "Karang", lat: -6.27, lng: 106.04, metres: 1778 },
  { name: "Salak", lat: -6.72, lng: 106.73, metres: 2211 },
  { name: "Gede", lat: -6.78, lng: 106.98, metres: 2958 },
  { name: "Halimun", lat: -6.75, lng: 106.45, metres: 1929 },
  { name: "Tangkuban Parahu", lat: -6.77, lng: 107.60, metres: 2084 },
  { name: "Burangrang", lat: -6.78, lng: 107.52, metres: 2050 },
  { name: "Bukit Tunggul", lat: -6.81, lng: 107.73, metres: 2208 },
  { name: "Patuha", lat: -7.16, lng: 107.40, metres: 2434 },
  { name: "Malabar", lat: -7.13, lng: 107.65, metres: 2343 },
  { name: "Papandayan", lat: -7.32, lng: 107.73, metres: 2665 },
  { name: "Cikuray", lat: -7.32, lng: 107.86, metres: 2821 },
  { name: "Guntur", lat: -7.14, lng: 107.84, metres: 2249 },
  { name: "Galunggung", lat: -7.25, lng: 108.06, metres: 2168 },
  { name: "Telaga Bodas", lat: -7.21, lng: 108.07, metres: 2201 },
  { name: "Sawal", lat: -7.20, lng: 108.26, metres: 1764 },
  { name: "Tampomas", lat: -6.77, lng: 107.95, metres: 1684 },
  { name: "Ciremai", lat: -6.89, lng: 108.41, metres: 3078 },
  { name: "Slamet", lat: -7.24, lng: 109.21, metres: 3428 },
  { name: "Prau", lat: -7.19, lng: 109.92, metres: 2565 },
  { name: "Rogojembangan", lat: -7.12, lng: 109.72, metres: 2177 },
  { name: "Sindoro", lat: -7.30, lng: 109.99, metres: 3136 },
  { name: "Sumbing", lat: -7.38, lng: 110.07, metres: 3371 },
  { name: "Ungaran", lat: -7.18, lng: 110.33, metres: 2050 },
  { name: "Telomoyo", lat: -7.37, lng: 110.40, metres: 1894 },
  { name: "Merbabu", lat: -7.45, lng: 110.44, metres: 3145 },
  { name: "Merapi", lat: -7.54, lng: 110.45, metres: 2910 },
  { name: "Lawu", lat: -7.63, lng: 111.19, metres: 3265 },
  { name: "Muria", lat: -6.62, lng: 110.88, metres: 1602 },
  { name: "Wilis", lat: -7.81, lng: 111.76, metres: 2563 },
  { name: "Kelud", lat: -7.93, lng: 112.31, metres: 1731 },
  { name: "Kawi", lat: -7.92, lng: 112.45, metres: 2551 },
  { name: "Arjuno", lat: -7.77, lng: 112.59, metres: 3339 },
  { name: "Penanggungan", lat: -7.61, lng: 112.62, metres: 1653 },
  { name: "Semeru", lat: -8.11, lng: 112.92, metres: 3676 },
  { name: "Tengger", lat: -7.94, lng: 112.95, metres: 2329 },
  { name: "Lemongan", lat: -7.98, lng: 113.34, metres: 1651 },
  { name: "Argopuro", lat: -7.97, lng: 113.57, metres: 3088 },
  { name: "Raung", lat: -8.12, lng: 114.04, metres: 3332 },
  { name: "Ijen", lat: -8.06, lng: 114.24, metres: 2799 },
  { name: "Baluran", lat: -7.85, lng: 114.37, metres: 1247 },
];

interface Town extends LatLng {
  /** The letters its number plates start with. */
  plate: string;
  roads: readonly string[];
}

const town = (lat: number, lng: number, plate: string, roads: string): Town => ({ lat, lng, plate, roads: roads.split(" ") });

/** Towns on Java's main roads. `roads` names the neighbours a main road leads to; one direction is enough. */
export const TOWNS: Readonly<Record<string, Town>> = {
  Surabaya: town(-7.2575, 112.7521, "L", "Gresik Sidoarjo Krian"),
  Gresik: town(-7.1557, 112.6535, "W", "Lamongan"),
  Sidoarjo: town(-7.4478, 112.7183, "W", "Krian Pasuruan"),
  Krian: town(-7.41, 112.58, "W", "Mojokerto"),
  Lamongan: town(-7.1126, 112.4137, "S", "Tuban"),
  Tuban: town(-6.8976, 112.0649, "S", "Rembang"),
  Mojokerto: town(-7.4705, 112.4401, "S", "Jombang"),
  Jombang: town(-7.546, 112.2331, "S", "Kertosono Batu"),
  Kertosono: town(-7.59, 112.1, "AG", "Nganjuk Kediri"),
  Nganjuk: town(-7.6051, 111.9035, "AG", "Caruban Kediri"),
  Kediri: town(-7.848, 112.0178, "AG", "Tulungagung Blitar"),
  Tulungagung: town(-8.0657, 111.9025, "AG", "Blitar"),
  Blitar: town(-8.0983, 112.1681, "AG", "Malang"),
  Batu: town(-7.8831, 112.5334, "N", "Malang"),
  Malang: town(-7.9666, 112.6326, "N", "Pasuruan"),
  Pasuruan: town(-7.6453, 112.9075, "N", "Probolinggo"),
  Probolinggo: town(-7.7543, 113.2159, "N", "Lumajang Situbondo"),
  Lumajang: town(-8.1335, 113.2248, "N", "Jember"),
  Jember: town(-8.1845, 113.6681, "P", "Banyuwangi"),
  Situbondo: town(-7.7063, 114.0095, "P", "Banyuwangi"),
  Banyuwangi: town(-8.2192, 114.3691, "P", ""),
  Caruban: town(-7.55, 111.656, "AE", "Madiun Ngawi"),
  Madiun: town(-7.6298, 111.5239, "AE", "Ngawi Magetan Ponorogo"),
  Ponorogo: town(-7.8651, 111.4696, "AE", "Wonogiri"),
  Magetan: town(-7.6493, 111.3382, "AE", "Tawangmangu"),
  Tawangmangu: town(-7.6636, 111.1345, "AD", "Solo"),
  Ngawi: town(-7.4038, 111.4461, "AE", "Sragen"),
  Sragen: town(-7.4264, 111.0219, "AD", "Solo"),
  Solo: town(-7.5661, 110.8166, "AD", "Kartasura Wonogiri"),
  Wonogiri: town(-7.814, 110.926, "AD", ""),
  Kartasura: town(-7.553, 110.74, "AD", "Boyolali Klaten"),
  Klaten: town(-7.7057, 110.6064, "AD", "Yogyakarta"),
  Yogyakarta: town(-7.7956, 110.3695, "AB", "Muntilan Wates"),
  Wates: town(-7.859, 110.158, "AB", "Purworejo"),
  Boyolali: town(-7.53, 110.596, "AD", "Salatiga Selo"),
  Selo: town(-7.502, 110.452, "AD", "Muntilan"),
  Muntilan: town(-7.581, 110.293, "AA", "Magelang"),
  Salatiga: town(-7.3305, 110.5084, "H", "Ambarawa Kopeng"),
  Kopeng: town(-7.399, 110.421, "H", "Magelang"),
  Ambarawa: town(-7.263, 110.4, "H", "Semarang Temanggung"),
  Semarang: town(-6.9667, 110.4167, "H", "Demak Kendal"),
  Demak: town(-6.894, 110.638, "H", "Kudus"),
  Kudus: town(-6.8048, 110.8405, "K", "Pati"),
  Pati: town(-6.7559, 111.038, "K", "Rembang"),
  Rembang: town(-6.7089, 111.3416, "K", ""),
  Kendal: town(-6.9197, 110.2056, "H", "Pekalongan"),
  Magelang: town(-7.4797, 110.2177, "AA", "Secang Purworejo"),
  Secang: town(-7.387, 110.248, "AA", "Temanggung Ambarawa"),
  Temanggung: town(-7.3163, 110.174, "AA", "Parakan"),
  Parakan: town(-7.287, 110.099, "AA", "Kledung"),
  Kledung: town(-7.3425, 110.028, "AA", "Wonosobo"),
  Wonosobo: town(-7.3632, 109.9001, "AA", "Banjarnegara Dieng Purworejo"),
  Dieng: town(-7.205, 109.912, "AA", ""),
  Purworejo: town(-7.713, 110.008, "AA", "Kebumen"),
  Kebumen: town(-7.668, 109.652, "AA", "Buntu"),
  Banjarnegara: town(-7.3971, 109.696, "R", "Klampok"),
  Klampok: town(-7.473, 109.46, "R", "Purbalingga Sokaraja Buntu"),
  Purbalingga: town(-7.388, 109.364, "R", "Sokaraja"),
  Sokaraja: town(-7.456, 109.292, "R", "Purwokerto Buntu"),
  Buntu: town(-7.585, 109.265, "R", "Wangon Cilacap"),
  Cilacap: town(-7.726, 109.009, "R", "Wangon"),
  Purwokerto: town(-7.4314, 109.2479, "R", "Ajibarang"),
  Ajibarang: town(-7.41, 109.078, "R", "Wangon Bumiayu"),
  Bumiayu: town(-7.252, 109.011, "G", "Tegal"),
  Wangon: town(-7.52, 109.058, "R", "Karangpucung"),
  Karangpucung: town(-7.387, 108.893, "R", "Majenang"),
  Majenang: town(-7.298, 108.764, "R", "Banjar"),
  Banjar: town(-7.37, 108.533, "Z", "Ciamis"),
  Ciamis: town(-7.3274, 108.3534, "Z", "Tasikmalaya Kuningan"),
  Tasikmalaya: town(-7.3274, 108.2207, "Z", "Ciawi Singaparna"),
  Singaparna: town(-7.35, 108.111, "Z", "Garut"),
  Ciawi: town(-7.158, 108.146, "Z", "Malangbong"),
  Malangbong: town(-7.06, 108.09, "Z", "Limbangan Sumedang"),
  Limbangan: town(-7.037, 107.98, "Z", "Nagreg"),
  Garut: town(-7.2279, 107.9087, "Z", "Nagreg"),
  Nagreg: town(-7.027, 107.89, "D", "Cicalengka"),
  Cicalengka: town(-6.984, 107.836, "D", "Cileunyi"),
  Cileunyi: town(-6.939, 107.752, "D", "Bandung Sumedang"),
  Bandung: town(-6.9175, 107.6191, "D", "Padalarang Lembang"),
  Lembang: town(-6.8117, 107.6176, "D", "Subang"),
  Padalarang: town(-6.838, 107.473, "D", "Cianjur Purwakarta"),
  Sumedang: town(-6.858, 107.919, "Z", "Kadipaten"),
  Kadipaten: town(-6.766, 108.17, "E", "Cirebon"),
  Kuningan: town(-6.976, 108.483, "E", "Cirebon"),
  Cirebon: town(-6.732, 108.5523, "E", "Brebes Indramayu"),
  Indramayu: town(-6.3264, 108.3199, "E", "Pamanukan"),
  Pamanukan: town(-6.284, 107.81, "T", "Subang Karawang"),
  Subang: town(-6.5715, 107.7587, "T", "Purwakarta"),
  Purwakarta: town(-6.556, 107.443, "T", "Karawang"),
  Karawang: town(-6.3063, 107.3019, "T", "Bekasi"),
  Bekasi: town(-6.2383, 106.9756, "B", "Jakarta"),
  Jakarta: town(-6.2088, 106.8456, "B", "Bogor Tangerang"),
  Tangerang: town(-6.1783, 106.6319, "B", "Serang"),
  Serang: town(-6.12, 106.1503, "A", "Pandeglang"),
  Pandeglang: town(-6.308, 106.106, "A", ""),
  Bogor: town(-6.595, 106.8166, "F", "Cianjur Sukabumi"),
  Cianjur: town(-6.82, 107.139, "F", "Sukabumi"),
  Sukabumi: town(-6.9277, 106.93, "F", ""),
  Brebes: town(-6.872, 109.043, "G", "Tegal"),
  Tegal: town(-6.8694, 109.1402, "G", "Pekalongan"),
  Pekalongan: town(-6.8886, 109.6753, "G", ""),
};

const RAD = Math.PI / 180;

/** Kilometres between two places, as the crow flies. */
export function kmBetween(a: LatLng, b: LatLng): number {
  const dLat = (b.lat - a.lat) * RAD;
  const dLng = (b.lng - a.lng) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function nearestTown(p: LatLng): string {
  let best = "Surabaya";
  let far = Infinity;
  for (const [name, t] of Object.entries(TOWNS)) {
    const km = kmBetween(p, t);
    if (km < far) [best, far] = [name, km];
  }
  return best;
}

/** The letters a number plate starts with where `p` is. */
export const plateAt = (p: LatLng): string => TOWNS[nearestTown(p)]!.plate;

const links: ReadonlyMap<string, ReadonlySet<string>> = (() => {
  const out = new Map(Object.keys(TOWNS).map((n) => [n, new Set<string>()]));
  for (const [name, t] of Object.entries(TOWNS))
    for (const other of t.roads)
      if (out.has(other)) {
        out.get(name)!.add(other);
        out.get(other)!.add(name);
      }
  return out;
})();

/** The places a ride from `a` to `b` most likely passes, both ends included. */
export function roadBetween(a: LatLng, b: LatLng): LatLng[] {
  const from = nearestTown(a);
  const to = nearestTown(b);
  const cost = new Map([[from, 0]]);
  const came = new Map<string, string>();
  const open = new Set([from]);
  while (open.size > 0) {
    const at = [...open].reduce((x, y) => (cost.get(x)! <= cost.get(y)! ? x : y));
    if (at === to) break;
    open.delete(at);
    for (const next of links.get(at)!) {
      const c = cost.get(at)! + kmBetween(TOWNS[at]!, TOWNS[next]!);
      if (c < (cost.get(next) ?? Infinity)) {
        cost.set(next, c);
        came.set(next, at);
        open.add(next);
      }
    }
  }
  const names = [to];
  while (names[0] !== from && came.has(names[0]!)) names.unshift(came.get(names[0]!)!);
  const via: LatLng[] = names.map((n) => TOWNS[n]!);
  // A town behind the start, or past the end, is no stop on the way.
  if (via.length > 1 && kmBetween(a, via[1]!) < kmBetween(via[0]!, via[1]!)) via.shift();
  if (via.length > 1 && kmBetween(via.at(-2)!, b) < kmBetween(via.at(-2)!, via.at(-1)!)) via.pop();
  const all = [a, ...via, b];
  return all.filter((p, i) => i === 0 || kmBetween(p, all[i - 1]!) > 0.8 || i === all.length - 1);
}

export interface Route {
  /** World x, z of each point, evenly spaced along the road. */
  points: Float32Array;
  count: number;
  /** Kilometres ridden at each stop. */
  stopKm: number[];
  km: number;
}

/** The whole ride as one winding line, with the distance at each stop. */
export function buildRoute(stops: readonly LatLng[], perKm = 3): Route {
  const fine: { x: number; z: number; km: number }[] = [];
  const stopKm: number[] = [];
  let km = 0;
  for (let s = 0; s < stops.length; s++) {
    if (s === 0) {
      fine.push({ ...toWorld(stops[0]!), km: 0 });
      stopKm.push(0);
      continue;
    }
    const way = roadBetween(stops[s - 1]!, stops[s]!).map(toWorld);
    for (let i = 0; i + 1 < way.length; i++) {
      const p0 = way[Math.max(0, i - 1)]!;
      const p1 = way[i]!;
      const p2 = way[i + 1]!;
      const p3 = way[Math.min(way.length - 1, i + 2)]!;
      const span = Math.hypot(p2.x - p1.x, p2.z - p1.z);
      const n = Math.max(2, Math.ceil(span * 26));
      const nx = -(p2.z - p1.z) / (span || 1);
      const nz = (p2.x - p1.x) / (span || 1);
      for (let k = 1; k <= n; k++) {
        const t = k / n;
        const c = (a: number, b: number, d: number, e: number) =>
          0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t);
        // Roads wind: a small sideways swing that is 0 at both ends of a stretch.
        const w = Math.sin(Math.PI * t) * 0.045 * Math.min(1, span) * (Math.sin(span * t * 7.3 + i * 2.1) + 0.6 * Math.sin(span * t * 17.9 + s));
        const x = c(p0.x, p1.x, p2.x, p3.x) + nx * w;
        const z = c(p0.z, p1.z, p2.z, p3.z) + nz * w;
        const last = fine.at(-1)!;
        km += Math.hypot(x - last.x, z - last.z) * 10;
        fine.push({ x, z, km });
      }
    }
    stopKm.push(km);
  }
  const count = Math.max(2, Math.ceil(km * perKm));
  const points = new Float32Array(count * 2);
  let j = 0;
  for (let i = 0; i < count; i++) {
    const at = (km * i) / (count - 1);
    while (j + 2 < fine.length && fine[j + 1]!.km < at) j++;
    const a = fine[j]!;
    const b = fine[Math.min(j + 1, fine.length - 1)]!;
    const u = b.km > a.km ? Math.min(1, Math.max(0, (at - a.km) / (b.km - a.km))) : 0;
    points[i * 2] = a.x + (b.x - a.x) * u;
    points[i * 2 + 1] = a.z + (b.z - a.z) * u;
  }
  return { points, count, stopKm, km };
}

/** World x, z of the road `km` into the ride. */
export function onRoute(route: Route, km: number): { x: number; z: number } {
  if (route.km === 0) return { x: route.points[0]!, z: route.points[1]! };
  const f = (Math.min(route.km, Math.max(0, km)) / route.km) * (route.count - 1);
  const i = Math.min(route.count - 2, Math.floor(f));
  const u = f - i;
  const p = route.points;
  return { x: p[i * 2]! + (p[i * 2 + 2]! - p[i * 2]!) * u, z: p[i * 2 + 1]! + (p[i * 2 + 3]! - p[i * 2 + 1]!) * u };
}
