/**
 * Tes istana: pencatatan kunjungan, obrolan, dan siapa yang boleh membaca semuanya. Databasenya PGlite di memori.
 *
 *   node tests/uji_istana.js
 */

"use strict";

const { browser, pencatat, AGEN } = require("./_alat.js");
const { sql } = require("../api/_inti/db.js");
const isiContoh = require("../scripts/isi_contoh.js");
const L = require("../api/_inti/laporan.js");

const LIHAT = ["denyut", "forum", "sensus", "orakel", "provinsi", "penaklukan", "warga", "takhta", "ekspor"];

(async () => {
  const { cek, tutup } = pencatat();
  const TEMPAT = { "x-vercel-ip-country": "ID", "x-vercel-ip-city": "Cirebon" };
  const orang = browser({ ip: "20.0.0.1", kepala: TEMPAT });
  const jejak = (b, isi, headers) => b.minta("jejak", { body: isi, headers });
  const hitung = async (tabel) => Number((await sql(`select count(*) as n from ${tabel}`))[0].n);

  // pencatatan
  let r = await jejak(orang, { jenis: "buka", id: "kunjungan-uji-0001", jalur: "/", bahasa: "id", perujuk: "https://github.com/Avalon2222", lebar: 1440 });
  cek("beacon dijawab 204 tanpa isi dan tanpa cookie", r.status === 204 && !r.mentah && !r.kepala["set-cookie"]);
  let k = (await sql("select * from kunjungan"))[0];
  cek("kunjungan tercatat lengkap", k.sumber === "GitHub" && k.kota === "Cirebon" && k.negara === "ID" && k.peramban === "Chrome" && k.sistem === "Windows" && k.perangkat === "desktop");
  cek("IP tidak ikut tersimpan", !JSON.stringify(k).includes("20.0.0.1"));
  await jejak(orang, { jenis: "napas", id: "kunjungan-uji-0001", durasi: 44, gulir: 80, hidup: true });
  await jejak(browser({ ip: "20.0.0.99" }), { jenis: "napas", id: "kunjungan-uji-0001", durasi: 9999, gulir: 100, hidup: true });
  k = (await sql("select * from kunjungan"))[0];
  cek("napas memperbarui, orang lain tidak bisa", k.durasi === 44 && k.gulir === 80 && k.hidup);
  await jejak(orang, { jenis: "peristiwa", id: "kunjungan-uji-0001", nama: "proyek", label: "Aquarius" });
  await jejak(orang, { jenis: "peristiwa", id: "kunjungan-uji-0001", nama: "ngarang", label: "x" });
  cek("hanya peristiwa yang dikenal yang dicatat", (await hitung("peristiwa")) === 1);
  await jejak(orang, { jenis: "buka", id: "kunjungan-uji-0002", jalur: "/emperor" });
  await jejak(browser({ agen: "Googlebot/2.1" }), { jenis: "buka", id: "kunjungan-uji-0003", jalur: "/" });
  await jejak(orang, { jenis: "buka", id: "kunjungan-uji-0004", jalur: "/" }, { dnt: "1" });
  await jejak(orang, { jenis: "buka", id: "kunjungan-uji-0005", jalur: "/" }, { "sec-gpc": "1" });
  await jejak(browser({ origin: "https://jahat.example", kepala: { "sec-fetch-site": "cross-site" } }), { jenis: "buka", id: "kunjungan-uji-0006", jalur: "/" });
  cek("halaman istana, bot, DNT, GPC, dan situs lain tidak dicatat", (await hitung("kunjungan")) === 1);

  // obrolan
  const PERCAKAPAN = "percakapan-uji-0001";
  const tanya = (b, isi, id = PERCAKAPAN) => b.minta("chat", { body: { lang: "id", percakapan: id, messages: [{ role: "user", content: isi }] } });
  r = await tanya(orang, "Ceritakan soal Eye of Garuda");
  let o = (await sql("select * from obrolan"))[0];
  cek("obrolan tercatat beserta jawabannya", r.status === 200 && o.tanya === "Ceritakan soal Eye of Garuda" && o.jawab === r.isi.jawaban && o.repo && !o.pengguna_id);
  await tanya(orang, "halo", "x");
  cek("tanpa kode percakapan yang benar: dijawab, tidak dicatat", (await hitung("obrolan")) === 1);

  // orang lain di jaringan yang sama, browser yang sama persis, mendaftar
  const tetangga = browser({ ip: "20.0.0.1", kepala: TEMPAT });
  await tetangga.akun("daftar", { nama: "Tetangga", email: "tetangga@contoh.test", sandi: "tujuh-bukit", setuju: true });
  r = await tetangga.akun("obrolan");
  cek("obrolan orang lain di jaringan yang sama tidak ikut ke akun baru", r.isi.daftar.length === 0);
  r = await orang.akun("daftar", { nama: "Pemilik", email: "pemilik@contoh.test", sandi: "tujuh-bukit", setuju: true, percakapan: PERCAKAPAN, kunjungan: "kunjungan-uji-0001" });
  r = await orang.akun("obrolan");
  cek("obrolan dan kunjungan tab sendiri ikut ke akun", r.isi.daftar.length === 1 && (await sql("select pengguna_id from kunjungan"))[0].pengguna_id !== null);
  r = await tetangga.akun("masuk", { email: "tetangga@contoh.test", sandi: "tujuh-bukit", percakapan: PERCAKAPAN });
  cek("obrolan yang sudah bertuan tidak bisa direbut", (await tetangga.akun("obrolan")).isi.daftar.length === 0);
  await orang.akun("obrolan_hapus");
  cek("warga bisa menghapus obrolannya", (await hitung("obrolan")) === 0);

  // gerbang
  await isiContoh({ hari: 20 });
  const rahasia = ["contoh.test", "Cirebon", "Aquarius", "orang"];
  const tamu = browser({ ip: "20.1.0.1" });
  const warga = browser({ ip: "20.1.0.2" });
  await warga.akun("masuk", isiContoh.WARGA);
  const palsu = browser({ ip: "20.1.0.3" });
  palsu.kue = "am_sesi=emperoremperoremperoremperor; peran=emperor";
  for (const [nama, b, status] of [["tamu", tamu, 401], ["warga", warga, 403], ["cookie karangan", palsu, 401]]) {
    const hasil = await Promise.all([...LIHAT, "jejak", "transkrip", "ngawur"].map((l) => b.lihat(l)));
    cek(`${nama}: semua ruang tertutup dan jawabannya kosong`, hasil.every((h) => h.status === status && !rahasia.some((x) => h.mentah.includes(x)) && h.mentah.length < 40));
    const aksi = await Promise.all(["segel", "hapus_percakapan", "warga_keluarkan", "warga_tautan", "warga_hapus"].map((a) => b.tindak(a, { id: 1 })));
    cek(`${nama}: semua tindakan ditolak`, aksi.every((h) => h.status === status));
  }

  const kaisar = browser({ ip: "20.1.0.4" });
  await jejak(kaisar, { jenis: "buka", id: "kunjungan-kaisar-1", jalur: "/" });
  await kaisar.akun("masuk", isiContoh.KAISAR);
  cek("kunjungan kaisar dihapus begitu ia masuk", (await sql("select 1 from kunjungan where klien = 'kunjungan-kaisar-1'")).length === 0);
  await jejak(kaisar, { jenis: "buka", id: "kunjungan-kaisar-2", jalur: "/" });
  cek("kunjungan kaisar sesudahnya tidak dicatat", (await sql("select 1 from kunjungan where klien = 'kunjungan-kaisar-2'")).length === 0);
  for (const l of LIHAT)
    for (const rentang of ["hari", "7h", "30h", "90h", "tahun"]) {
      r = await kaisar.lihat(l, `&rentang=${rentang}`);
      if (r.status !== 200) cek(`kaisar membuka ${l} ${rentang}`, false, r.status);
    }
  cek("kaisar membuka semua ruang di semua rentang", true);

  // angkanya benar: dibandingkan dengan hitungan langsung
  const f = (await kaisar.lihat("forum", "&rentang=30h")).isi;
  const j = L.jendela("30h");
  const lurus = await sql("select count(distinct pengunjung)::int as o, count(*)::int as t from kunjungan where pada >= $1 and pada < $2 and pengunjung in (select pengunjung from kunjungan where pada >= $1 and pada < $2 and (hidup or durasi >= 10))", [j.dari.toISOString(), j.sampai.toISOString()]);
  cek("jumlah orang dan tampilan cocok", f.ini.orang === lurus[0].o && f.ini.tampilan === lurus[0].t, `${f.ini.orang}/${f.ini.tampilan}`);
  cek("deret harian: 30 titik dan jumlahnya sama dengan totalnya", f.titik.length === 30 && f.titik.reduce((a, t) => a + t.tampilan, 0) === f.ini.tampilan, f.titik.length);
  cek("negara dijumlah sama dengan orang", f.negara.reduce((a, n) => a + n.nilai, 0) === f.ini.orang);
  cek("barisan tidak pernah melebar", f.barisan[0].nilai >= f.barisan[1].nilai && f.barisan[1].nilai >= f.barisan.at(-1).nilai);
  cek("deret hari ini per jam, mulai 00.00 Jakarta", ((x) => x.length === 24 && x[0].t.endsWith("T00:00"))((await kaisar.lihat("forum", "&rentang=hari")).isi.titik));
  const semua = (await kaisar.lihat("forum", "&rentang=30h&semua=1")).isi;
  cek("pengunjung diam hanya muncul kalau diminta", semua.ini.orang > f.ini.orang && f.ini.diam > 0);
  const s = (await kaisar.lihat("sensus", "&rentang=7h")).isi;
  const satu = s.orang.find((x) => x.pesan > 0);
  const jj = (await kaisar.lihat("jejak", `&kode=${satu.kode}`)).isi;
  cek("jejak satu orang urut dan memuat pertanyaannya", jj.langkah.length > 1 && jj.langkah.some((x) => x.jenis === "tanya") && jj.langkah.every((x, i) => !i || x.pada >= jj.langkah[i - 1].pada));

  const or = (await kaisar.lihat("orakel", "&rentang=30h")).isi;
  const milik = or.daftar.find((x) => x.kaisar);
  cek("obrolan kaisar tampil, tapi tidak ikut dihitung", milik && or.angka.percakapan === or.daftar.filter((x) => !x.kaisar).length);
  const cari = (await kaisar.lihat("orakel", "&rentang=30h&cari=Aquarius")).isi.daftar;
  cek("pencarian obrolan", cari.length > 0 && cari.length < or.daftar.length);
  cek("tanda % di pencarian dibaca apa adanya", (await kaisar.lihat("orakel", "&rentang=30h&cari=%25")).isi.daftar.length === 0);
  const id = or.daftar.find((x) => !x.kaisar).id;
  cek("transkrip terbuka", (await kaisar.lihat("transkrip", `&id=${id}`)).isi.length > 0);
  await kaisar.tindak("segel", { id, ya: true });
  cek("segel menyaring", (await kaisar.lihat("orakel", "&rentang=hari&segel=1")).isi.daftar.map((x) => x.id).join() === id);
  await kaisar.tindak("hapus_percakapan", { id });
  cek("percakapan terhapus beserta segelnya", (await kaisar.lihat("transkrip", `&id=${id}`)).isi.length === 0 && (await hitung("segel")) === 0);

  // warga
  const w = (await kaisar.lihat("warga")).isi;
  const livia = w.find((x) => x.email === isiContoh.WARGA.email);
  const saya = w.find((x) => x.peran === "emperor");
  cek("daftar warga tanpa hash sandi", w.length >= 6 && !/scrypt|sandi/.test(JSON.stringify(w)));
  cek("kaisar tidak bisa menghapus dirinya sendiri", (await kaisar.tindak("warga_hapus", { id: saya.id })).status === 404);
  r = await kaisar.tindak("warga_tautan", { id: livia.id });
  const token = r.isi.jalur.split("=")[1];
  const baru = browser({ ip: "20.1.0.5" });
  r = await baru.akun("tautan_pakai", { jenis: "sandi", token, sandi: "sandi-pengganti-1" });
  cek("tautan sandi baru jalan sekali, dan perangkat lama keluar", r.status === 200 && r.isi.pengguna.peran === "citizen" && !(await warga.siapa()).isi.pengguna && (await browser({ ip: "20.1.0.6" }).akun("tautan_pakai", { jenis: "sandi", token, sandi: "sandi-pengganti-2" })).status === 404);
  await kaisar.tindak("warga_keluarkan", { id: livia.id });
  cek("warga dikeluarkan dari semua perangkat", !(await baru.siapa()).isi.pengguna);
  cek("warga dihapus", (await kaisar.tindak("warga_hapus", { id: livia.id })).status === 200 && (await kaisar.lihat("warga")).isi.length === w.length - 1);

  // asisten kenal kaisar
  await tanya(kaisar, "halo", "percakapan-kaisar-01");
  o = (await sql("select milik_kaisar from obrolan where percakapan = 'percakapan-kaisar-01'"))[0];
  cek("obrolan kaisar ditandai miliknya", o.milik_kaisar === true);
  cek("agen contoh bukan bot", !require("../api/_inti/pengunjung.js").adalahBot(AGEN));
  tutup();
})();
