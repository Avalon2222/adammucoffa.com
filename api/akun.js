/**
 * Akun: GET menjawab siapa yang sedang masuk (atau foto profilnya), POST menjalankan satu `aksi`.
 * Semua POST harus datang dari situs ini sendiri (lihat asalDiizinkan) dan semua percobaan sandi dibatasi.
 */

"use strict";

const { sql, adaDatabase } = require("./_inti/db.js");
const { kirim, bacaBadan, asalDiizinkan, ipDari } = require("./_inti/http.js");
const { pengunjungDari } = require("./_inti/pengunjung.js");
const A = require("./_inti/akun.js");

/** Versi kebijakan privasi (privacy.html) yang disetujui saat mendaftar. */
const VERSI_PRIVASI = "2027-01-01";

const teks = (nilai, maks = 200) => (typeof nilai === "string" ? nilai.slice(0, maks) : "");
const gagal = (kode, status = 400) => ({ status, isi: { galat: kode } });
const beres = (isi, kepala) => ({ status: 200, isi: { ok: true, ...isi }, kepala });

/* ---------- aksi untuk siapa saja ---------- */

const TAMU = {
  async daftar(b, req) {
    // kolom jebakan: manusia tidak melihatnya, bot mengisinya
    if (teks(b.situs)) return gagal("coba_lagi");
    const nama = teks(b.nama, 80).trim().replace(/\s+/g, " ");
    const email = A.rapikanEmail(teks(b.email, 260));
    const sandi = teks(b.sandi, 300);
    if (nama.length < 2) return gagal("nama");
    if (!A.emailBenar(email)) return gagal("email");
    const masalah = A.masalahSandi(sandi);
    if (masalah) return gagal(masalah);
    if (b.setuju !== true) return gagal("setuju");
    if (!(await A.boleh(A.BATAS.daftarIp, ipDari(req.headers)))) return gagal("terlalu_sering", 429);
    const pengguna = A.emailKaisar(email) ? null : await A.buatPengguna({ email, nama, sandi, persetujuan: VERSI_PRIVASI });
    if (!pengguna) return gagal("terdaftar", 409);
    const kepala = await A.bukaSesi(pengguna.id, req.headers);
    await tautkan(pengguna, req, b);
    return beres({ pengguna }, kepala);
  },

  async masuk(b, req) {
    const email = A.rapikanEmail(teks(b.email, 260));
    const sandi = teks(b.sandi, 300);
    if (!A.emailBenar(email) || !sandi) return gagal("salah", 401);
    if (!(await A.boleh(A.BATAS.masukIp, ipDari(req.headers)))) return gagal("terlalu_sering", 429);
    if (!(await A.boleh(A.BATAS.masukAkun, email))) return gagal("terlalu_sering", 429);
    const pengguna = await A.periksaMasuk(email, sandi);
    if (!pengguna) return gagal("salah", 401);
    await A.nolkan(A.BATAS.masukAkun, email);
    if (pengguna.duaLangkah) return beres({ tiket: await A.buatTiket(pengguna.id, "masuk", 10) });
    return selesaiMasuk(pengguna, req, b);
  },

  async kode(b, req) {
    if (!(await A.boleh(A.BATAS.masukIp, ipDari(req.headers)))) return gagal("terlalu_sering", 429);
    const pengguna = await A.lihatTiket(b.tiket, "masuk");
    if (!pengguna) return gagal("tiket", 401);
    if (!(await A.boleh(A.BATAS.kodeAkun, String(pengguna.id)))) return gagal("terlalu_sering", 429);
    if (!(await A.periksaKode(pengguna.id, teks(b.kode, 20)))) return gagal("kode", 401);
    if (!(await A.pakaiTiket(b.tiket, "masuk"))) return gagal("tiket", 401);
    await A.nolkan(A.BATAS.kodeAkun, String(pengguna.id));
    return selesaiMasuk(pengguna, req, b);
  },

  async keluar(b, req) {
    return beres({}, await A.tutupSesi(req.headers));
  },

  /** Tautan sekali pakai: `tahta` untuk kaisar, `sandi` untuk warga yang lupa sandinya. */
  async tautan_cek(b, req) {
    if (!(await A.boleh(A.BATAS.tautanIp, ipDari(req.headers)))) return gagal("terlalu_sering", 429);
    if (b.jenis === "tahta") return (await A.klaimBerlaku(b.token)) ? beres({ nama: "Adam Mucoffa", email: A.klaimTersedia().email }) : gagal("tautan", 404);
    const pengguna = await A.lihatTiket(b.token, "sandi");
    return pengguna ? beres({ nama: pengguna.nama, email: pengguna.email }) : gagal("tautan", 404);
  },

  async tautan_pakai(b, req) {
    if (!(await A.boleh(A.BATAS.tautanIp, ipDari(req.headers)))) return gagal("terlalu_sering", 429);
    const sandi = teks(b.sandi, 300);
    const tahta = b.jenis === "tahta";
    const masalah = A.masalahSandi(sandi, tahta);
    if (masalah) return gagal(masalah);
    if (tahta) {
      const nama = teks(b.nama, 80).trim().replace(/\s+/g, " ");
      if (nama.length < 2) return gagal("nama");
      const kaisar = await A.ambilTahta(b.token, nama, sandi);
      return kaisar ? selesaiMasuk(kaisar, req, b) : gagal("tautan", 404);
    }
    const pengguna = await A.lihatTiket(b.token, "sandi");
    if (!pengguna || !(await A.pakaiTiket(b.token, "sandi"))) return gagal("tautan", 404);
    await A.gantiSandi(pengguna.id, sandi);
    if (pengguna.duaLangkah) return beres({ tiket: await A.buatTiket(pengguna.id, "masuk", 10) });
    return selesaiMasuk(pengguna, req, b);
  },
};

async function selesaiMasuk(pengguna, req, b) {
  const kepala = await A.bukaSesi(pengguna.id, req.headers);
  await tautkan(pengguna, req, b);
  return beres({ pengguna }, kepala);
}

/**
 * Kunjungan dan obrolan tab ini ikut pindah ke akunnya. Yang ditautkan hanya yang kodenya dipegang browsernya
 * sendiri, bukan yang sidik jaringannya mirip: dua orang di satu kantor bisa punya sidik yang sama, dan obrolan
 * orang lain tidak boleh muncul di akun ini. Untuk kaisar, kunjungannya dihapus dari hitungan.
 */
async function tautkan(pengguna, req, b) {
  const kode = (nilai) => (/^[\w-]{16,40}$/.test(teks(nilai, 60)) ? nilai : "");
  const kaisar = pengguna.peran === "emperor";
  try {
    if (kode(b.percakapan)) await sql(`update obrolan set pengguna_id = $2, milik_kaisar = $3 where percakapan = $1 and pengguna_id is null`, [b.percakapan, pengguna.id, kaisar]);
    if (kaisar) {
      const p = await pengunjungDari(req.headers);
      if (!p) return;
      await sql(`delete from kunjungan where pengunjung = $1`, [p.kode]);
      await sql(`delete from peristiwa where pengunjung = $1`, [p.kode]);
    } else if (kode(b.kunjungan)) await sql(`update kunjungan set pengguna_id = $2 where klien = $1 and pengguna_id is null`, [b.kunjungan, pengguna.id]);
  } catch (galat) {
    console.error("[akun] gagal menautkan kunjungan", galat.message);
  }
}

/* ---------- aksi untuk yang sudah masuk ---------- */

/** Cek ulang sandi sebelum hal penting. Null kalau benar. */
async function sandiUlang(saya, sandi) {
  if (!(await A.boleh(A.BATAS.sandiAkun, String(saya.id)))) return gagal("terlalu_sering", 429);
  return (await A.sandiBenar(saya.id, teks(sandi, 300))) ? null : gagal("sandi_lama", 401);
}

const WARGA = {
  async profil(b, req, saya) {
    const nama = teks(b.nama, 80).trim().replace(/\s+/g, " ");
    if (nama.length < 2) return gagal("nama");
    await sql(`update pengguna set nama = $2, kota = $3, bio = $4 where id = $1`, [saya.id, nama, teks(b.kota, 60).trim(), teks(b.bio, 280).trim()]);
    if (b.foto === null) await sql(`update pengguna set foto = null, foto_at = null where id = $1`, [saya.id]);
    else if (b.foto !== undefined) {
      if (!A.fotoBenar(b.foto)) return gagal("foto");
      await sql(`update pengguna set foto = $2, foto_at = now() where id = $1`, [saya.id, b.foto]);
    }
    return beres({ pengguna: await A.cariPengguna(saya.id) });
  },

  async sandi(b, req, saya) {
    const baru = teks(b.baru, 300);
    const masalah = A.masalahSandi(baru, saya.peran === "emperor");
    if (masalah) return gagal(masalah);
    const salah = await sandiUlang(saya, b.lama);
    if (salah) return salah;
    await A.gantiSandi(saya.id, baru, A.tokenDari(req.headers));
    return beres({});
  },

  async hapus(b, req, saya) {
    if (saya.peran === "emperor") return gagal("kaisar", 403);
    const salah = await sandiUlang(saya, b.sandi);
    if (salah) return salah;
    await sql(`delete from segel where percakapan in (select percakapan from obrolan where pengguna_id = $1)`, [saya.id]);
    await sql(`delete from pengguna where id = $1`, [saya.id]);
    return beres({}, await A.tutupSesi(req.headers));
  },

  async perangkat(b, req, saya) {
    const baris = await sql(`select sidik, dibuat, agen, tempat from sesi where pengguna_id = $1 and berakhir > now() order by dibuat desc limit 20`, [saya.id]);
    const ini = A.sidikToken(A.tokenDari(req.headers));
    return beres({ daftar: baris.map((s) => ({ id: s.sidik.slice(0, 16), dibuat: new Date(s.dibuat).toISOString(), agen: s.agen, tempat: s.tempat, ini: s.sidik === ini })) });
  },

  async perangkat_keluar(b, req, saya) {
    if (b.id === "lain") await A.keluarkanSemua(saya.id, A.tokenDari(req.headers));
    else if (/^[\w-]{16}$/.test(teks(b.id))) await sql(`delete from sesi where pengguna_id = $1 and left(sidik, 16) = $2`, [saya.id, b.id]);
    return WARGA.perangkat(b, req, saya);
  },

  async dua_siapkan(b, req, saya) {
    if (saya.duaLangkah) return gagal("sudah", 409);
    const salah = await sandiUlang(saya, b.sandi);
    return salah || beres(await A.siapkanDuaLangkah(saya));
  },

  async dua_pasang(b, req, saya) {
    if (!(await A.boleh(A.BATAS.kodeAkun, String(saya.id)))) return gagal("terlalu_sering", 429);
    return (await A.pasangDuaLangkah(saya.id, teks(b.kode, 20))) ? beres({}) : gagal("kode", 401);
  },

  async dua_lepas(b, req, saya) {
    const salah = await sandiUlang(saya, b.sandi);
    if (salah) return salah;
    await A.lepasDuaLangkah(saya.id);
    return beres({});
  },

  /** Obrolan milik akun ini dengan Concierge, yang terbaru dulu. */
  async obrolan(b, req, saya) {
    const baris = await sql(`select percakapan, pada, tanya, jawab from obrolan where pengguna_id = $1 order by pada desc limit 200`, [saya.id]);
    return beres({ daftar: baris.map((o) => ({ percakapan: o.percakapan, pada: new Date(o.pada).toISOString(), tanya: o.tanya, jawab: o.jawab })) });
  },

  async obrolan_hapus(b, req, saya) {
    await sql(`delete from segel where percakapan in (select percakapan from obrolan where pengguna_id = $1)`, [saya.id]);
    await sql(`delete from obrolan where pengguna_id = $1`, [saya.id]);
    return beres({ daftar: [] });
  },
};

/** Foto hanya untuk pemiliknya dan kaisar. */
async function kirimFoto(req, res, id) {
  const saya = await A.penggunaDari(req.headers);
  if (!saya || (saya.peran !== "emperor" && saya.id !== id)) return kirim(res, 404, { galat: "tidak_ada" });
  const baris = await sql(`select foto from pengguna where id = $1`, [id]);
  const m = /^data:(image\/[a-z]+);base64,(.+)$/.exec((baris[0] && baris[0].foto) || "");
  if (!m) return kirim(res, 404, { galat: "tidak_ada" });
  res.statusCode = 200;
  res.setHeader("Content-Type", m[1]);
  res.setHeader("Cache-Control", "private, max-age=86400");
  res.end(Buffer.from(m[2], "base64"));
}

module.exports = async function handler(req, res) {
  try {
    if (!adaDatabase()) return kirim(res, 503, { galat: "tutup" });
    if (req.method === "GET") {
      const foto = Number(new URL(req.url, "http://x").searchParams.get("foto"));
      if (Number.isSafeInteger(foto) && foto > 0) return await kirimFoto(req, res, foto);
      return kirim(res, 200, { pengguna: await A.penggunaDari(req.headers) });
    }
    if (req.method !== "POST") return kirim(res, 405, { galat: "method" }, { Allow: "GET, POST" });
    if (!asalDiizinkan(req.headers)) return kirim(res, 403, { galat: "asal" });
    let b;
    try {
      b = await bacaBadan(req, 300000);
    } catch {
      return kirim(res, 400, { galat: "coba_lagi" });
    }
    const aksi = teks(b.aksi, 40);
    let hasil;
    if (Object.hasOwn(TAMU, aksi)) hasil = await TAMU[aksi](b, req);
    else if (Object.hasOwn(WARGA, aksi)) {
      const saya = await A.penggunaDari(req.headers);
      hasil = saya ? await WARGA[aksi](b, req, saya) : gagal("masuk_dulu", 401);
    } else hasil = gagal("coba_lagi");
    return kirim(res, hasil.status, hasil.isi, hasil.kepala);
  } catch (galat) {
    console.error("[akun]", galat && galat.message);
    return kirim(res, 500, { galat: "coba_lagi" });
  }
};
