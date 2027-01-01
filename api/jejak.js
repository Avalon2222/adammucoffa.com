/**
 * Statistik milik situs ini sendiri, tanpa cookie dan tanpa pihak ketiga. Halaman mengirim sinyal saat dibuka
 * (`buka`), sesekali selama dibaca dan saat ditinggalkan (`napas`), dan saat ada yang layak dihitung
 * (`peristiwa`). Bot, pemilik situs, dan browser yang mengirim Do Not Track atau Global Privacy Control tidak
 * dicatat. Jawabannya selalu kosong: statistik tidak boleh memperlambat pengunjung.
 */

"use strict";

const { sql, adaDatabase } = require("./_inti/db.js");
const { asalDiizinkan, bacaBadan, ipDari } = require("./_inti/http.js");
const { pengunjungDari, perangkatDari, perambanDari, sistemDari, hostPerujuk, sumberDari } = require("./_inti/pengunjung.js");
const { penggunaDari } = require("./_inti/akun.js");
const { bersihkanSesekali } = require("./_inti/simpanan.js");

const PERISTIWA = new Set(["bagian", "proyek", "kode", "kontak", "obrolan", "bahasa", "pr", "github", "daftar"]);
/** Halaman yang dihitung. Halaman akun dan istana tidak pernah ikut. */
const HALAMAN = new Set(["/", "/privacy"]);

const teks = (nilai, maks) => (typeof nilai === "string" ? nilai.trim().slice(0, maks) : "");
const angka = (nilai, maks) => Math.max(0, Math.min(maks, Math.round(Number(nilai) || 0)));

/** Rem kasar per instance supaya satu alamat tidak bisa membanjiri tabelnya. */
const hitungan = new Map();
function terlaluRamai(ip, kini = Date.now()) {
  if (hitungan.size > 5000) hitungan.clear();
  const lama = hitungan.get(ip);
  const h = lama && kini - lama.mulai < 600000 ? lama : { mulai: kini, n: 0 };
  h.n++;
  hitungan.set(ip, h);
  return h.n > 300;
}

async function buka(p, saya, klien, b) {
  const jalur = teks(b.jalur, 100).replace(/\/+$/, "") || "/";
  if (!HALAMAN.has(jalur)) return;
  const h = hostPerujuk(teks(b.perujuk, 500));
  const lebar = angka(b.lebar, 10000);
  await sql(
    `insert into kunjungan (klien, pengunjung, pengguna_id, jalur, bahasa, perujuk, sumber, medium, kampanye, negara, kota, perangkat, peramban, sistem, lebar)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) on conflict (klien) do nothing`,
    [
      klien,
      p.kode,
      saya ? saya.id : null,
      jalur,
      b.bahasa === "id" ? "id" : "en",
      h || null,
      sumberDari(teks(b.utm_source, 60), h),
      teks(b.utm_medium, 60) || null,
      teks(b.utm_campaign, 80) || null,
      p.negara || null,
      p.kota || null,
      perangkatDari(p.agen, lebar),
      perambanDari(p.agen),
      sistemDari(p.agen),
      lebar || null,
    ],
  );
  await bersihkanSesekali();
}

async function napas(p, klien, b) {
  await sql(
    `update kunjungan set terakhir = now(), durasi = greatest(durasi, $3), gulir = greatest(gulir, $4), hidup = hidup or $5 where klien = $1 and pengunjung = $2`,
    [klien, p.kode, angka(b.durasi, 10800), angka(b.gulir, 100), b.hidup === true],
  );
}

async function peristiwa(p, klien, b) {
  const nama = teks(b.nama, 20);
  if (!PERISTIWA.has(nama)) return;
  // hanya untuk kunjungan yang memang tercatat, jadi halaman yang tidak dihitung tidak meninggalkan apa-apa
  await sql(
    `insert into peristiwa (pengunjung, klien, nama, label) select $1, $2, $3, $4 where exists (select 1 from kunjungan where klien = $2 and pengunjung = $1)`,
    [p.kode, klien, nama, teks(b.label, 120)],
  );
  // klik dan pertanyaan pasti dari orang, jadi tidak perlu menunggu napas berikutnya; "bagian" bisa dari guliran skrip
  if (nama !== "bagian") await sql(`update kunjungan set hidup = true where klien = $1 and pengunjung = $2 and not hidup`, [klien, p.kode]);
}

module.exports = async function handler(req, res) {
  const selesai = () => {
    res.statusCode = 204;
    res.setHeader("Cache-Control", "no-store");
    res.end();
  };
  if (req.method !== "POST" || process.env.VERCEL_ENV === "preview" || !adaDatabase() || !asalDiizinkan(req.headers)) return selesai();
  try {
    if (terlaluRamai(ipDari(req.headers))) return selesai();
    const b = await bacaBadan(req, 4000);
    const klien = teks(b.id, 40);
    if (!/^[\w-]{8,40}$/.test(klien)) return selesai();
    const p = await pengunjungDari(req.headers);
    if (!p) return selesai();
    if (b.jenis === "buka") {
      const saya = await penggunaDari(req.headers);
      if (!saya || saya.peran !== "emperor") await buka(p, saya, klien, b);
    } else if (b.jenis === "napas") await napas(p, klien, b);
    else if (b.jenis === "peristiwa") await peristiwa(p, klien, b);
  } catch (galat) {
    console.error("[jejak]", galat && galat.message);
  }
  return selesai();
};
