/**
 * Istana: data dan tindakan dashboard. Setiap permintaan, tanpa kecuali, dicek dulu: hanya sesi milik kaisar
 * yang dijawab. Halamannya sendiri (emperor.html) tidak memuat data apa pun, jadi inilah satu-satunya gerbang.
 */

"use strict";

const { sql, adaDatabase } = require("./_inti/db.js");
const { kirim, bacaBadan, asalDiizinkan } = require("./_inti/http.js");
const { SIMPAN } = require("./_inti/simpanan.js");
const A = require("./_inti/akun.js");
const L = require("./_inti/laporan.js");

const ID_PERCAKAPAN = /^[\w-]{16,40}$/;
const KODE_PENGUNJUNG = /^[\w-]{20}$/;

const LIHAT = {
  // dipanggil tiap beberapa detik dari semua ruang, jadi sengaja ringan
  denyut: async () => ({ live: await L.sekarang(), kabar: await L.kabar(8) }),
  forum: (q, j) => L.forum(j),
  sensus: (q, j) => L.sensus(j),
  jejak: async (q) => (KODE_PENGUNJUNG.test(q.get("kode") || "") ? L.jejak(q.get("kode")) : null),
  orakel: (q, j) => L.orakel(j, { cari: (q.get("cari") || "").trim().slice(0, 80), segel: q.get("segel") === "1" }),
  transkrip: async (q) => (ID_PERCAKAPAN.test(q.get("id") || "") ? L.transkrip(q.get("id")) : null),
  provinsi: (q, j) => L.provinsi(j),
  penaklukan: (q, j) => L.penaklukan(j),
  warga: () => L.warga(),
  takhta: async () => {
    const baris = await sql(
      `select (select count(*) from kunjungan)::int as kunjungan, (select count(*) from obrolan)::int as obrolan, (select count(*) from peristiwa)::int as peristiwa, (select min(pada) from kunjungan) as sejak, pg_database_size(current_database())::bigint as ukuran`,
    );
    const b = baris[0];
    return { kunjungan: Number(b.kunjungan), obrolan: Number(b.obrolan), peristiwa: Number(b.peristiwa), sejak: b.sejak ? new Date(b.sejak).toISOString() : null, ukuran: Number(b.ukuran), simpan: SIMPAN };
  },
  ekspor: (q, j) => L.ekspor(q.get("jenis") === "obrolan" ? "obrolan" : "kunjungan", j),
};

/** Warga yang dimaksud, atau null. Kaisar tidak pernah bisa jadi sasaran tindakannya sendiri. */
async function wargaDari(b) {
  const orang = Number.isSafeInteger(b.id) ? await A.cariPengguna(b.id) : null;
  return orang && orang.peran === "citizen" ? orang : null;
}

const TINDAK = {
  async segel(b) {
    if (!ID_PERCAKAPAN.test(String(b.id))) return null;
    await L.beriSegel(b.id, b.ya === true);
    return {};
  },
  async hapus_percakapan(b) {
    if (!ID_PERCAKAPAN.test(String(b.id))) return null;
    await L.hapusPercakapan(b.id);
    return {};
  },
  async warga_keluarkan(b) {
    const orang = await wargaDari(b);
    if (!orang) return null;
    await A.keluarkanSemua(orang.id);
    return {};
  },
  /** Tautan sekali pakai (24 jam) supaya warga yang lupa sandi bisa membuat yang baru. */
  async warga_tautan(b) {
    const orang = await wargaDari(b);
    if (!orang) return null;
    return { jalur: `/key#password=${await A.buatTiket(orang.id, "sandi", 24 * 60)}` };
  },
  async warga_hapus(b) {
    const orang = await wargaDari(b);
    if (!orang) return null;
    await sql(`delete from segel where percakapan in (select percakapan from obrolan where pengguna_id = $1)`, [orang.id]);
    await sql(`delete from pengguna where id = $1`, [orang.id]);
    return {};
  },
};

module.exports = async function handler(req, res) {
  try {
    if (!adaDatabase()) return kirim(res, 503, { galat: "tutup" });
    if (req.method !== "GET" && req.method !== "POST") return kirim(res, 405, { galat: "method" }, { Allow: "GET, POST" });
    const saya = await A.penggunaDari(req.headers);
    if (!saya) return kirim(res, 401, { galat: "masuk_dulu" });
    if (saya.peran !== "emperor") return kirim(res, 403, { galat: "bukan_kaisar" });

    if (req.method === "GET") {
      const q = new URL(req.url, "http://x").searchParams;
      const lihat = q.get("lihat") || "";
      if (!Object.hasOwn(LIHAT, lihat)) return kirim(res, 404, { galat: "tidak_ada" });
      const isi = await LIHAT[lihat](q, L.jendela(q.get("rentang"), q.get("semua") === "1"));
      return isi === null ? kirim(res, 404, { galat: "tidak_ada" }) : kirim(res, 200, isi);
    }

    if (!asalDiizinkan(req.headers)) return kirim(res, 403, { galat: "asal" });
    let b;
    try {
      b = await bacaBadan(req);
    } catch {
      return kirim(res, 400, { galat: "coba_lagi" });
    }
    const hasil = Object.hasOwn(TINDAK, String(b.aksi)) ? await TINDAK[b.aksi](b) : null;
    return hasil ? kirim(res, 200, { ok: true, ...hasil }) : kirim(res, 404, { galat: "tidak_ada" });
  } catch (galat) {
    console.error("[istana]", galat && galat.message);
    return kirim(res, 500, { galat: "coba_lagi" });
  }
};
