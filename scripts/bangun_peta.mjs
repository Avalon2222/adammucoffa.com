/**
 * Bangun assets/data/dunia.json: peta dunia dari titik-titik untuk ruang Provinces di dashboard.
 * Batas negaranya dari Natural Earth (domain publik) lewat paket world-atlas.
 *
 *   mkdir /tmp/peta && cd /tmp/peta && npm i world-atlas topojson-client d3-geo i18n-iso-countries
 *   PAKET=/tmp/peta node scripts/bangun_peta.mjs
 *
 * Hasilnya: { l, t, negara: { ID: { p: [x, y], d: "..." } } }. `d` berisi titik-titiknya sebagai pasangan
 * kolom dan baris dalam basis 36 (dua huruf masing-masing), `p` titik tengah untuk garis busur.
 */

import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const perlu = createRequire(path.join(process.env.PAKET || "/tmp/peta", "x.js"));
const dunia = perlu("world-atlas/countries-50m.json");
const { feature } = perlu("topojson-client");
const iso = perlu("i18n-iso-countries");
const { geoNaturalEarth1, geoContains, geoCentroid, geoBounds, geoArea } = perlu("d3-geo");

const L = 1000;
const LANGKAH = 7; // jarak antartitik
const proyeksi = geoNaturalEarth1().rotate([-11, 0]).fitWidth(L, { type: "Sphere" });
const semua = feature(dunia, dunia.objects.countries).features;
const KHUSUS = { Kosovo: "XK" };

const daftar = semua
  .filter((f) => f.properties.name !== "Antarctica")
  .map((f) => ({ f, kode: KHUSUS[f.properties.name] || (f.id && iso.numericToAlpha2(f.id)) || "", kotak: geoBounds(f) }));
const dalam = (k, [x, y]) => y >= k[0][1] && y <= k[1][1] && (k[0][0] <= k[1][0] ? x >= k[0][0] && x <= k[1][0] : x >= k[0][0] || x <= k[1][0]);

const ATAS = proyeksi([0, 79])[1];
const BAWAH = proyeksi([0, -56])[1];
const negara = {};
const tambah = (kode, kolom, baris) => {
  const n = (negara[kode] ||= { d: [] });
  n.d.push([kolom, baris]);
};
for (let b = 0; ATAS + b * LANGKAH * 0.87 <= BAWAH; b++)
  for (let k = 0; k * LANGKAH <= L; k++) {
    const x = k * LANGKAH + (b % 2 ? LANGKAH / 2 : 0);
    const lonlat = proyeksi.invert([x, ATAS + b * LANGKAH * 0.87]);
    if (!lonlat || Math.abs(lonlat[1]) > 90) continue;
    const balik = proyeksi(lonlat);
    if (Math.abs(balik[0] - x) > 0.5) continue; // di luar tepi bumi
    const ada = daftar.find((n) => dalam(n.kotak, lonlat) && geoContains(n.f, lonlat));
    if (ada) tambah(ada.kode || "-", k, b);
  }

/** Pusat daratan terbesar, supaya busurnya tidak jatuh di laut. */
function pusat(f) {
  if (f.geometry.type !== "MultiPolygon") return geoCentroid(f);
  const bagian = f.geometry.coordinates.map((c) => ({ type: "Polygon", coordinates: c }));
  return geoCentroid(bagian.sort((a, b) => geoArea(b) - geoArea(a))[0]);
}
for (const { f, kode } of daftar) {
  if (!kode) continue;
  const [x, y] = proyeksi(pusat(f));
  const n = (negara[kode] ||= { d: [] });
  const p = [Math.round(x * 10) / 10, Math.round((y - ATAS) * 10) / 10];
  // negara yang lebih kecil dari satu titik tetap dapat titiknya sendiri, di tempat yang sebenarnya
  if (!n.d.length) n.s = 1;
  if (!n.p || n.d.length) n.p = n.p || p;
}
const dua = (n) => n.toString(36).padStart(2, "0");
for (const n of Object.values(negara)) n.d = n.d.map(([k, b]) => dua(k) + dua(b)).join("");

const keluar = path.join(import.meta.dirname, "..", "assets", "data");
mkdirSync(keluar, { recursive: true });
const isi = JSON.stringify({ l: L, t: Math.round(BAWAH - ATAS) + LANGKAH, g: LANGKAH, negara });
writeFileSync(path.join(keluar, "dunia.json"), isi + "\n");
console.log(`${Object.keys(negara).length} negara, ${isi.length} bita, tinggi ${Math.round(BAWAH - ATAS)}`);
