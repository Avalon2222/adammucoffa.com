/**
 * Data contoh untuk server lokal dan tes: pengunjung, obrolan, dan akun yang semuanya buatan. Tidak pernah
 * menyentuh database sungguhan: menolak jalan kalau DATABASE_URL terisi.
 */

"use strict";

const { createHash } = require("node:crypto");
const { sql } = require("../api/_inti/db.js");
const { hashSandi } = require("../api/_inti/akun.js");

/** Akun untuk mencoba di laptop. Hanya ada di database contoh. */
const KAISAR = { email: "kaisar@contoh.test", sandi: "veni-vidi-vici-44", nama: "Adam Mucoffa" };
const WARGA = { email: "livia@contoh.test", sandi: "tujuh-bukit-roma", nama: "Livia Contoh" };

const TEMPAT = [["ID", "Jakarta", 30], ["ID", "Bandung", 16], ["ID", "Cirebon", 9], ["ID", "Surabaya", 8], ["ID", "Yogyakarta", 7], ["US", "San Francisco", 9], ["US", "Ashburn", 4], ["SG", "Singapore", 8], ["MY", "Kuala Lumpur", 5], ["IN", "Bengaluru", 5], ["DE", "Berlin", 4], ["GB", "London", 4], ["NL", "Amsterdam", 3], ["IT", "Rome", 3], ["JP", "Tokyo", 3], ["AU", "Sydney", 3], ["FR", "Paris", 2], ["BR", "São Paulo", 2], ["CA", "Toronto", 2], ["AE", "Dubai", 2]];
const SUMBER = [["Direct", "", 30], ["GitHub", "github.com", 24], ["Instagram", "instagram.com", 16], ["Google", "google.com", 13], ["LinkedIn", "linkedin.com", 9], ["ADFA STONES", "adfastones.com", 6], ["Business card", "", 4], ["news.ycombinator.com", "news.ycombinator.com", 2]];
const PERANGKAT = [["desktop", "Chrome", "Windows", 1536, 28], ["desktop", "Chrome", "macOS", 1440, 20], ["desktop", "Firefox", "Linux", 1920, 6], ["desktop", "Edge", "Windows", 1920, 7], ["desktop", "Safari", "macOS", 1512, 8], ["phone", "Chrome", "Android", 412, 22], ["phone", "Safari", "iOS", 390, 17], ["phone", "Instagram", "iOS", 390, 6], ["tablet", "Safari", "iOS", 820, 3]];
const PROYEK = [["Eye of Garuda", 34], ["Aquarius", 27], ["Talk to the Data", 20], ["Cyber Attack Map ID", 15]];
const TANYA = [
  ["en", "Which project should I open first?", "Start with **Eye of Garuda**. It is the one people stay on the longest: https://eye-of-garuda.vercel.app", null],
  ["id", "Ceritakan soal Eye of Garuda", "**Eye of Garuda** itu konsol pertahanan sinematik untuk Indonesia di atas globe WebGL.\n\n- 200 markas militer\n- 900 satelit\n- War Room dengan skenario fiktif", "Eye of Garuda"],
  ["en", "What has he merged upstream?", "Four patches so far: three in streamlit-folium and one in deck.gl.", null],
  ["id", "Bagaimana cara menghubungi Adam?", "Lewat email: adammucoffa@gmail.com", null],
  ["en", "How does Aquarius get its power grid data?", "It reads seventeen power grids live and keeps the last good value when one goes quiet.", "Aquarius"],
  ["en", "Is he available for freelance dashboards?", "Write to him at adammucoffa@gmail.com with a line about the data you have.", null],
  ["id", "Peta serangan sibernya datanya dari mana?", "Arah serangannya dari Cloudflare Radar, ditambah beberapa daftar indikator publik.", "Cyber Attack Map ID"],
  ["en", "Can Talk to the Data answer in Indonesian?", "Yes. Ask in either language and it answers in the same one.", "Talk to the Data"],
];

/** Acak yang selalu sama, supaya tes dan tangkapan layar bisa diulang. */
function dadu(benih) {
  let a = benih;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

module.exports = async function isiContoh({ hari = 60, kini = Date.now() } = {}) {
  if (process.env.DATABASE_URL || process.env.POSTGRES_URL) throw new Error("data contoh tidak boleh masuk ke database sungguhan");
  const acak = dadu(44);
  const pilih = (daftar) => {
    const total = daftar.reduce((a, d) => a + d.at(-1), 0);
    let x = acak() * total;
    return daftar.find((d) => (x -= d.at(-1)) < 0) || daftar[0];
  };
  const kode = (t) => createHash("sha256").update(`contoh|${t}`).digest("base64url").slice(0, 20);
  const saat = (ms) => new Date(Math.min(ms, kini - 1000)).toISOString();

  const orang = {};
  for (const [akun, peran, umur, kota] of [[KAISAR, "emperor", 58, "Cirebon"], [WARGA, "citizen", 21, "Bandung"]]) {
    const b = await sql(`insert into pengguna (email, nama, sandi, peran, kota, persetujuan, dibuat, terakhir_masuk) values ($1,$2,$3,$4,$5,'contoh',$6,$7) returning id`, [akun.email, akun.nama, await hashSandi(akun.sandi), peran, kota, saat(kini - umur * 864e5), saat(kini - 36e5)]);
    orang[peran] = Number(b[0].id);
  }
  for (const [nama, umur] of [["Rafi Contoh", 33], ["Nadia Contoh", 12], ["Tom Example", 6], ["Sari Contoh", 1]])
    await sql(`insert into pengguna (email, nama, sandi, persetujuan, dibuat) values ($1,$2,'-','contoh',$3)`, [`${nama.split(" ")[0].toLowerCase()}@contoh.test`, nama, saat(kini - umur * 864e5)]);

  let nomor = 0;
  const kunjungan = [];
  const peristiwa = [];
  const obrolan = [];
  for (let h = hari; h >= 0; h--) {
    const banyak = Math.round((9 + (hari - h) * 0.45) * (0.7 + acak() * 0.7));
    for (let i = 0; i < banyak; i++) {
      const id = kode(`k${nomor++}`);
      const jam = 7 + Math.floor(Math.pow(acak(), 0.7) * 16);
      const terbaru = h === 0 && i < 3;
      const mulai = terbaru ? kini - 30000 * (i + 1) : Math.floor((kini + 7 * 36e5) / 864e5) * 864e5 - 7 * 36e5 - h * 864e5 + jam * 36e5 + acak() * 36e5;
      if (mulai > kini) continue;
      const [negara, kota] = pilih(TEMPAT);
      const [sumber, perujuk] = pilih(SUMBER);
      const [perangkat, peramban, sistem, lebar] = pilih(PERANGKAT);
      const hidup = terbaru || acak() > 0.14;
      const durasi = hidup ? Math.round(12 + Math.pow(acak(), 2) * 420) : Math.round(acak() * 6);
      const bahasa = negara === "ID" && acak() > 0.35 ? "id" : "en";
      const akun = hidup && acak() < 0.015 ? orang.citizen : null;
      kunjungan.push([`${id}-a`, saat(mulai), terbaru ? saat(kini - 5000) : saat(mulai + durasi * 1000), id, akun, "/", bahasa, perujuk || null, sumber, negara, kota, perangkat, peramban, sistem, lebar, durasi, hidup ? Math.round(20 + acak() * 80) : 0, hidup]);
      if (!hidup) continue;
      const bagian = ["method", "work", "standard", "open-source", "contact"];
      let t = mulai + 4000;
      for (const b of bagian) {
        if (acak() > 0.84) break;
        peristiwa.push([saat((t += 6000 + acak() * 20000)), id, `${id}-a`, "bagian", b]);
        if (b === "work" && acak() < 0.5) peristiwa.push([saat((t += 5000)), id, `${id}-a`, acak() < 0.75 ? "proyek" : "kode", pilih(PROYEK)[0]]);
        if (b === "contact" && acak() < 0.22) peristiwa.push([saat((t += 4000)), id, `${id}-a`, "kontak", acak() < 0.6 ? "Email" : "GitHub"]);
      }
      if (acak() < 0.16) {
        peristiwa.push([saat(mulai + 9000), id, `${id}-a`, "obrolan", ""]);
        for (let q = 0; q <= Math.floor(acak() * 3); q++) {
          const [bhs, tanya, jawab, repo] = TANYA[Math.floor(acak() * TANYA.length)];
          obrolan.push([saat(mulai + 12000 + q * 40000), `${id}-p`, id, akun, false, bhs, tanya, jawab, acak() < 0.85 ? "ai" : "faq", repo, Math.round(600 + acak() * 1600)]);
        }
      }
    }
  }
  obrolan.push([saat(kini - 7.2e6), `${kode("kaisar")}-p`, kode("kaisar"), orang.emperor, true, "en", "How many visitors did I get today?", "You had a good morning, Emperor.", "ai", null, 900]);

  const isi = async (tabel, kolom, baris) => {
    for (let i = 0; i < baris.length; i += 200) {
      const potong = baris.slice(i, i + 200);
      const lebar = kolom.split(",").length;
      await sql(`insert into ${tabel} (${kolom}) values ${potong.map((_, a) => `(${Array.from({ length: lebar }, (_, b) => `$${a * lebar + b + 1}`).join(",")})`).join(",")}`, potong.flat());
    }
  };
  await isi("kunjungan", "klien, pada, terakhir, pengunjung, pengguna_id, jalur, bahasa, perujuk, sumber, negara, kota, perangkat, peramban, sistem, lebar, durasi, gulir, hidup", kunjungan);
  await isi("peristiwa", "pada, pengunjung, klien, nama, label", peristiwa);
  await isi("obrolan", "pada, percakapan, pengunjung, pengguna_id, milik_kaisar, bahasa, tanya, jawab, mode, repo, ms", obrolan);
};

module.exports.KAISAR = KAISAR;
module.exports.WARGA = WARGA;
