/**
 * Tes akun: mendaftar, masuk, tahta, kode dua langkah, dan batas percobaan. Databasenya PGlite di memori.
 *
 *   node tests/uji_akun.js
 */

"use strict";

const { browser, pencatat } = require("./_alat.js");
const { createHash } = require("node:crypto");

const sidik = (t) => createHash("sha256").update(t).digest("base64url");
process.env.EMPEROR_KLAIM = `kaisar@contoh.test|${sidik("token-tahta-uji")}`;

const { sql } = require("../api/_inti/db.js");
const A = require("../api/_inti/akun.js");

(async () => {
  const { cek, tutup } = pencatat();
  const warga = browser({ ip: "10.1.0.1" });
  const data = { nama: "Livia Contoh", email: "Livia@Contoh.test ", sandi: "tujuh-bukit", setuju: true };

  let r = await warga.siapa();
  cek("belum masuk: pengguna null", r.status === 200 && r.isi.pengguna === null);
  for (const [nama, ubah, kode] of [
    ["nama kosong", { nama: " " }, "nama"],
    ["email salah", { email: "livia" }, "email"],
    ["sandi pendek", { sandi: "abc" }, "sandi_pendek"],
    ["sandi satu huruf", { sandi: "aaaaaaaaaa" }, "sandi_lemah"],
    ["belum setuju", { setuju: false }, "setuju"],
    ["jebakan bot terisi", { situs: "http://x" }, "coba_lagi"],
  ]) {
    r = await warga.akun("daftar", { ...data, ...ubah });
    cek(`daftar ditolak: ${nama}`, r.status === 400 && r.isi.galat === kode, r.isi.galat);
  }
  r = await warga.akun("daftar", { ...data, peran: "emperor", role: "emperor" });
  cek("daftar berhasil, langsung masuk, perannya citizen", r.status === 200 && r.isi.pengguna.peran === "citizen" && r.isi.pengguna.email === "livia@contoh.test");
  cek("cookie HttpOnly dan SameSite", /HttpOnly; SameSite=Lax/.test(r.kepala["set-cookie"]));
  cek("jawaban tidak memuat hash sandi", !/scrypt/.test(r.mentah));
  cek("sandi di database berupa hash", (await sql("select sandi from pengguna"))[0].sandi.startsWith("scrypt$"));
  cek("token sesi di database berupa sidik", !(await sql("select sidik from sesi")).some((s) => warga.kue.includes(s.sidik)));
  r = await warga.siapa();
  cek("sesi dikenali", r.isi.pengguna && r.isi.pengguna.nama === "Livia Contoh");
  r = await browser({ ip: "10.1.0.2" }).akun("daftar", data);
  cek("email yang sama ditolak", r.status === 409 && r.isi.galat === "terdaftar");
  r = await browser({ ip: "10.1.0.2" }).akun("daftar", { ...data, email: "kaisar@contoh.test" });
  cek("email kaisar tidak bisa dipakai mendaftar", r.status === 409);
  r = await browser({ ip: "10.1.0.3", origin: "https://jahat.example", kepala: { "sec-fetch-site": "cross-site" } }).akun("masuk", data);
  cek("permintaan dari situs lain ditolak", r.status === 403);
  r = await browser({ ip: "10.1.0.3", origin: "" }).akun("masuk", data);
  cek("permintaan tanpa Origin ditolak", r.status === 403);

  const hp = browser({ ip: "10.1.0.4" });
  r = await hp.akun("masuk", { email: data.email, sandi: "salah-sekali" });
  const r2 = await hp.akun("masuk", { email: "hantu@contoh.test", sandi: "salah-sekali" });
  cek("sandi salah dan email tak dikenal dijawab sama", r.status === 401 && r2.status === 401 && r.mentah === r2.mentah);
  r = await hp.akun("masuk", data);
  cek("masuk dari perangkat kedua", r.status === 200 && Boolean(hp.kue));

  r = await warga.akun("profil", { nama: "Livia Drusilla", kota: "Roma", bio: "Halo", peran: "emperor" });
  cek("profil berubah, peran tidak", r.isi.pengguna.nama === "Livia Drusilla" && r.isi.pengguna.peran === "citizen");
  const png = `data:image/png;base64,${Buffer.from("89504e470d0a1a0a0000", "hex").toString("base64")}`;
  r = await warga.akun("profil", { nama: "Livia Drusilla", foto: png });
  const alamatFoto = r.isi.pengguna.foto;
  cek("foto tersimpan", /^\/api\/akun\?foto=/.test(alamatFoto));
  r = await warga.minta("akun", { method: "GET", jalur: alamatFoto.replace("/api/akun", "") });
  cek("pemilik melihat fotonya", r.status === 200 && r.kepala["content-type"] === "image/png");
  r = await browser().minta("akun", { method: "GET", jalur: alamatFoto.replace("/api/akun", "") });
  cek("orang lain tidak bisa melihat fotonya", r.status === 404);
  r = await warga.akun("profil", { nama: "Livia", foto: `data:image/png;base64,${Buffer.from("<svg onload=x>").toString("base64")}` });
  cek("berkas yang bukan gambar ditolak", r.status === 400 && r.isi.galat === "foto");

  r = await warga.akun("perangkat");
  cek("dua perangkat terdaftar, satu ditandai ini", r.isi.daftar.length === 2 && r.isi.daftar.filter((d) => d.ini).length === 1);
  await warga.akun("perangkat_keluar", { id: "lain" });
  cek("perangkat lain keluar", (await hp.siapa()).isi.pengguna === null && (await warga.siapa()).isi.pengguna !== null);
  await hp.akun("masuk", data);
  r = await warga.akun("sandi", { lama: "ngawur-banget", baru: "sandi-baru-44" });
  cek("ganti sandi perlu sandi lama", r.status === 401 && r.isi.galat === "sandi_lama");
  r = await warga.akun("sandi", { lama: data.sandi, baru: "sandi-baru-44" });
  cek("ganti sandi: perangkat ini tetap, yang lain keluar", r.status === 200 && (await warga.siapa()).isi.pengguna && !(await hp.siapa()).isi.pengguna);

  // tahta
  const kaisar = browser({ ip: "10.2.0.1" });
  r = await kaisar.akun("tautan_cek", { jenis: "tahta", token: "salah" });
  cek("token tahta salah ditolak", r.status === 404);
  r = await kaisar.akun("tautan_cek", { jenis: "tahta", token: "token-tahta-uji" });
  cek("token tahta benar dikenali", r.status === 200 && r.isi.email === "kaisar@contoh.test");
  r = await kaisar.akun("tautan_pakai", { jenis: "tahta", token: "token-tahta-uji", nama: "Adam", sandi: "pendek-44" });
  cek("sandi kaisar minimal 12", r.isi.galat === "sandi_pendek_kaisar");
  const rebutan = await Promise.all([1, 2, 3].map((i) => browser({ ip: `10.2.1.${i}` }).akun("tautan_pakai", { jenis: "tahta", token: "token-tahta-uji", nama: "Adam", sandi: "veni-vidi-vici-44" })));
  cek("tahta hanya bisa diambil sekali, juga kalau serentak", rebutan.filter((x) => x.status === 200).length === 1);
  r = await kaisar.akun("masuk", { email: "kaisar@contoh.test", sandi: "veni-vidi-vici-44" });
  cek("kaisar masuk", r.isi.pengguna && r.isi.pengguna.peran === "emperor");
  let galat = null;
  await sql("update pengguna set peran = 'emperor' where email = 'livia@contoh.test'").catch((e) => (galat = e));
  cek("database menolak kaisar kedua", Boolean(galat));
  r = await kaisar.akun("hapus", { sandi: "veni-vidi-vici-44" });
  cek("akun kaisar tidak bisa terhapus dari halaman akun", r.status === 403);

  // dua langkah
  r = await kaisar.akun("dua_siapkan", { sandi: "veni-vidi-vici-44" });
  const rahasia = r.isi.rahasia;
  const langkah = Math.floor(Date.now() / 30000);
  cek("QR dua langkah keluar", r.status === 200 && r.isi.qr.length > 20);
  cek("kode salah tidak memasang", (await kaisar.akun("dua_pasang", { kode: "000000" })).status === 401);
  cek("kode benar memasang", (await kaisar.akun("dua_pasang", { kode: A.kodePada(rahasia, langkah) })).status === 200);
  const lain = browser({ ip: "10.2.0.2" });
  r = await lain.akun("masuk", { email: "kaisar@contoh.test", sandi: "veni-vidi-vici-44" });
  cek("sandi benar saja belum cukup", r.isi.tiket && !r.isi.pengguna && !lain.kue);
  const tiket = r.isi.tiket;
  cek("kode yang sudah dipakai ditolak", (await lain.akun("kode", { tiket, kode: A.kodePada(rahasia, langkah) })).status === 401);
  r = await lain.akun("kode", { tiket, kode: A.kodePada(rahasia, langkah + 1) });
  cek("kode berikutnya membuka pintu", r.status === 200 && r.isi.pengguna.duaLangkah);
  cek("tiketnya sekali pakai", (await lain.akun("kode", { tiket, kode: A.kodePada(rahasia, langkah + 1) })).status === 401);

  // rem percobaan
  const maling = browser({ ip: "10.9.0.1" });
  let terakhir;
  for (let i = 0; i < 16; i++) terakhir = await maling.akun("masuk", { email: "livia@contoh.test", sandi: `tebak-${i}` });
  cek("percobaan ke-16 dari satu IP ditahan", terakhir.status === 429);
  cek("sandi benar pun ditahan dari IP itu", (await maling.akun("masuk", { email: "livia@contoh.test", sandi: "sandi-baru-44" })).status === 429);
  let n = 0;
  for (let i = 0; i < 30; i++) if ((await browser({ ip: `10.9.1.${i}` }).akun("masuk", { email: "livia@contoh.test", sandi: `t-${i}xyz` })).status === 429) n++;
  cek("satu akun juga ditahan walau IP-nya ganti-ganti", n > 0, n);

  r = await warga.akun("hapus", { sandi: "salah" });
  cek("hapus akun perlu sandi", r.status === 401);
  r = await warga.akun("hapus", { sandi: "sandi-baru-44" });
  cek("akun terhapus beserta sesinya", r.status === 200 && (await sql("select 1 from pengguna where email = 'livia@contoh.test'")).length === 0 && !warga.kue);
  tutup();
})();
