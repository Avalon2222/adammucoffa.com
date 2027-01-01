/**
 * Akun dan sesi: sandi, cookie masuk, pembatas percobaan, kode dua langkah, dan satu-satunya kaisar.
 *
 * Peran cuma dua: citizen (siapa pun yang mendaftar) dan emperor (pemilik situs). Mendaftar tidak pernah
 * memberi peran emperor. Tahta hanya bisa diambil lewat tautan sekali pakai yang sidiknya ditaruh di
 * EMPEROR_KLAIM ("email|sha256 token"), dan indeks unik di database menjaga kaisarnya tetap satu.
 */

"use strict";

const { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const { sql, adaDatabase } = require("./db.js");
const { kue, tempat } = require("./http.js");
const { garamHariIni } = require("./pengunjung.js");

const scryptJanji = promisify(scrypt);
const OPSI_SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

/* ---------- sandi ---------- */

/** Sandi disimpan sebagai hash scrypt dengan garam acak, tidak pernah sebagai teks. */
async function hashSandi(sandi) {
  const garam = randomBytes(16);
  const kunci = await scryptJanji(sandi.normalize("NFKC"), garam, 64, OPSI_SCRYPT);
  return `scrypt$${garam.toString("base64url")}$${kunci.toString("base64url")}`;
}

async function cocokSandi(sandi, simpanan) {
  const [jenis, garam, hash] = String(simpanan).split("$");
  if (jenis !== "scrypt" || !garam || !hash) return false;
  const harap = Buffer.from(hash, "base64url");
  const kunci = await scryptJanji(sandi.normalize("NFKC"), Buffer.from(garam, "base64url"), harap.length, OPSI_SCRYPT);
  return timingSafeEqual(kunci, harap);
}

const SANDI_MIN = 8;
const SANDI_MIN_KAISAR = 12;

/** Kode masalahnya, atau null kalau sandinya layak. Sandi kaisar membuka data semua orang, jadi lebih panjang. */
function masalahSandi(sandi, kaisar) {
  if (sandi.length < (kaisar ? SANDI_MIN_KAISAR : SANDI_MIN)) return kaisar ? "sandi_pendek_kaisar" : "sandi_pendek";
  if (sandi.length > 200) return "sandi_panjang";
  if (new Set(sandi).size < 4) return "sandi_lemah";
  return null;
}

const rapikanEmail = (nilai) => String(nilai || "").trim().toLowerCase();
const emailBenar = (nilai) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(nilai) && nilai.length <= 254;
const sidikToken = (token) => createHash("sha256").update(token).digest("base64url");

/* ---------- pengguna ---------- */

const KOLOM = "id, email, nama, peran, kota, bio, foto_at, dibuat, terakhir_masuk, (totp is not null) as dua_langkah";

/** Bentuk yang aman dikirim ke browser pemiliknya: tanpa sandi, tanpa rahasia. */
function rapikan(b) {
  return {
    id: Number(b.id),
    email: b.email,
    nama: b.nama,
    peran: b.peran,
    kota: b.kota,
    bio: b.bio,
    foto: b.foto_at ? `/api/akun?foto=${b.id}&v=${new Date(b.foto_at).getTime()}` : "",
    dibuat: new Date(b.dibuat).toISOString(),
    terakhirMasuk: b.terakhir_masuk ? new Date(b.terakhir_masuk).toISOString() : null,
    duaLangkah: Boolean(b.dua_langkah),
  };
}

async function cariPengguna(id) {
  const baris = await sql(`select ${KOLOM} from pengguna where id = $1`, [id]);
  return baris[0] ? rapikan(baris[0]) : null;
}

/** Null kalau emailnya sudah terdaftar. */
async function buatPengguna({ email, nama, sandi, persetujuan }) {
  const baris = await sql(
    `insert into pengguna (email, nama, sandi, persetujuan) values ($1, $2, $3, $4) on conflict (email) do nothing returning ${KOLOM}`,
    [email, nama, await hashSandi(sandi), persetujuan],
  );
  return baris[0] ? rapikan(baris[0]) : null;
}

let umpan = null;

/** Email yang tidak dikenal dihitung selama sandi yang salah, jadi lamanya jawaban tidak membocorkan apa pun. */
async function periksaMasuk(email, sandi) {
  const baris = await sql(`select sandi, ${KOLOM} from pengguna where email = $1`, [email]);
  umpan = umpan || hashSandi("bukan siapa-siapa");
  const benar = await cocokSandi(sandi, baris[0] ? baris[0].sandi : await umpan);
  return baris[0] && benar ? rapikan(baris[0]) : null;
}

async function sandiBenar(id, sandi) {
  const baris = await sql(`select sandi from pengguna where id = $1`, [id]);
  return Boolean(baris[0]) && cocokSandi(sandi, baris[0].sandi);
}

/** Ganti sandi dan keluarkan semua perangkat, kecuali yang tokennya disebut. Tautan sandi lama ikut mati. */
async function gantiSandi(id, sandi, kecualiToken) {
  await sql(`update pengguna set sandi = $2 where id = $1`, [id, await hashSandi(sandi)]);
  await keluarkanSemua(id, kecualiToken);
}

async function keluarkanSemua(id, kecualiToken) {
  await sql(`delete from tiket where pengguna_id = $1`, [id]);
  await sql(`delete from sesi where pengguna_id = $1 and sidik <> $2`, [id, kecualiToken ? sidikToken(kecualiToken) : ""]);
}

/* ---------- sesi: token acak di cookie, hanya sidiknya di database ---------- */

const UMUR_SESI_HARI = 30;
const DI_PRODUKSI = () => Boolean(process.env.VERCEL);
/** Awalan __Host- membuat browser menolak cookie ini kalau datang dari subdomain atau tanpa HTTPS. */
const NAMA_KUE = () => (DI_PRODUKSI() ? "__Host-am_sesi" : "am_sesi");

function kepalaKue(token, umurDetik) {
  return `${NAMA_KUE()}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${umurDetik}${DI_PRODUKSI() ? "; Secure" : ""}`;
}

async function bukaSesi(id, headers) {
  const token = randomBytes(32).toString("base64url");
  const { kota, negara } = tempat(headers);
  await sql(`insert into sesi (sidik, pengguna_id, berakhir, agen, tempat) values ($1, $2, now() + make_interval(days => $3), $4, $5)`, [
    sidikToken(token),
    id,
    UMUR_SESI_HARI,
    String(headers["user-agent"] || "").slice(0, 300),
    [kota, negara].filter(Boolean).join(", "),
  ]);
  await sql(`update pengguna set terakhir_masuk = now() where id = $1`, [id]);
  return { "Set-Cookie": kepalaKue(token, UMUR_SESI_HARI * 86400) };
}

function tokenDari(headers) {
  const token = kue(headers, NAMA_KUE());
  return /^[\w-]{20,100}$/.test(token) ? token : "";
}

/** Siapa yang sedang masuk di permintaan ini, atau null. */
async function penggunaDari(headers) {
  const token = tokenDari(headers);
  if (!token || !adaDatabase()) return null;
  const baris = await sql(
    `select ${KOLOM.replace(/\bid\b/, "p.id").replace(/\bdibuat\b/, "p.dibuat")} from sesi s join pengguna p on p.id = s.pengguna_id where s.sidik = $1 and s.berakhir > now()`,
    [sidikToken(token)],
  );
  return baris[0] ? rapikan(baris[0]) : null;
}

async function tutupSesi(headers) {
  const token = tokenDari(headers);
  if (token) await sql(`delete from sesi where sidik = $1`, [sidikToken(token)]);
  return { "Set-Cookie": kepalaKue("", 0) };
}

/* ---------- pembatas percobaan, dihitung di database supaya berlaku di semua instance ---------- */

const BATAS = {
  masukIp: { nama: "masuk-ip", maks: 15, menit: 10 },
  masukAkun: { nama: "masuk-akun", maks: 20, menit: 30 },
  kodeAkun: { nama: "kode-akun", maks: 10, menit: 30 },
  daftarIp: { nama: "daftar-ip", maks: 8, menit: 60 },
  sandiAkun: { nama: "sandi-akun", maks: 10, menit: 10 },
  tautanIp: { nama: "tautan-ip", maks: 15, menit: 10 },
};

/** Yang disimpan cuma hash dengan garam hari ini, bukan alamat atau emailnya. */
async function kunciBatas(batas, siapa) {
  return `${batas.nama}:${createHash("sha256").update(`${await garamHariIni()}|${batas.nama}|${siapa}`).digest("base64url").slice(0, 24)}`;
}

/** Hitung satu percobaan dan jawab apakah masih boleh. Dihitung dulu, jadi percobaan serentak tetap jujur. */
async function boleh(batas, siapa) {
  const baris = await sql(
    `insert into batas (kunci, hitungan, sampai) values ($1, 1, now() + make_interval(mins => $2))
     on conflict (kunci) do update set
       hitungan = case when batas.sampai < now() then 1 else batas.hitungan + 1 end,
       sampai = case when batas.sampai < now() then excluded.sampai else batas.sampai end
     returning hitungan`,
    [await kunciBatas(batas, siapa), batas.menit],
  );
  return Number(baris[0].hitungan) <= batas.maks;
}

async function nolkan(batas, siapa) {
  await sql(`delete from batas where kunci = $1`, [await kunciBatas(batas, siapa)]);
}

/* ---------- tiket sekali pakai ---------- */

async function buatTiket(id, jenis, menit) {
  const token = randomBytes(24).toString("base64url");
  await sql(`insert into tiket (sidik, pengguna_id, jenis, berakhir) values ($1, $2, $3, now() + make_interval(mins => $4))`, [sidikToken(token), id, jenis, menit]);
  return token;
}

async function lihatTiket(token, jenis) {
  const baris = await sql(`select pengguna_id from tiket where sidik = $1 and jenis = $2 and berakhir > now()`, [sidikToken(String(token || "")), jenis]);
  return baris[0] ? cariPengguna(baris[0].pengguna_id) : null;
}

/** Benar hanya untuk pemakai pertama. */
async function pakaiTiket(token, jenis) {
  return (await sql(`delete from tiket where sidik = $1 and jenis = $2 and berakhir > now() returning sidik`, [sidikToken(String(token || "")), jenis])).length > 0;
}

/* ---------- tahta ---------- */

/** Isi EMPEROR_KLAIM, atau null. */
function klaimTersedia() {
  const [email, sidik] = String(process.env.EMPEROR_KLAIM || "").split("|");
  return emailBenar(rapikanEmail(email)) && sidik ? { email: rapikanEmail(email), sidik: sidik.trim() } : null;
}

/** Email kaisar tidak bisa dipakai mendaftar, juga sebelum tahtanya diambil. */
function emailKaisar(email) {
  const klaim = klaimTersedia();
  return Boolean(klaim) && klaim.email === email;
}

/** Benar kalau tokennya cocok dengan EMPEROR_KLAIM dan belum pernah dipakai. */
async function klaimBerlaku(token) {
  const klaim = klaimTersedia();
  if (!klaim || sidikToken(String(token || "")) !== klaim.sidik) return false;
  return (await sql(`select 1 from meta where kunci = $1`, [`klaim:${klaim.sidik}`])).length === 0;
}

/**
 * Ambil tahta: buat akun kaisar, atau (kalau lupa sandi dan EMPEROR_KLAIM diganti yang baru) pasang sandi baru.
 * Tiap token berlaku sekali. Kode dua langkah ikut dilepas, karena ini juga jalan pulang kalau HP-nya hilang.
 */
async function ambilTahta(token, nama, sandi) {
  if (!(await klaimBerlaku(token))) return null;
  const klaim = klaimTersedia();
  const dipakai = await sql(`insert into meta (kunci, nilai) values ($1, now()::text) on conflict (kunci) do nothing returning kunci`, [`klaim:${klaim.sidik}`]);
  if (!dipakai[0]) return null;
  await sql(`update pengguna set peran = 'citizen' where peran = 'emperor' and email <> $1`, [klaim.email]);
  const baris = await sql(
    `insert into pengguna (email, nama, sandi, peran) values ($1, $2, $3, 'emperor')
     on conflict (email) do update set nama = excluded.nama, sandi = excluded.sandi, peran = 'emperor', totp = null, totp_tunda = null
     returning ${KOLOM}`,
    [klaim.email, nama, await hashSandi(sandi)],
  );
  await keluarkanSemua(baris[0].id);
  return rapikan(baris[0]);
}

/* ---------- kode dua langkah (RFC 6238: SHA-1, 30 detik, 6 angka) ---------- */

const ABJAD = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function keBase32(bita) {
  let bit = 0;
  let nilai = 0;
  let hasil = "";
  for (const b of bita) {
    nilai = (nilai << 8) | b;
    bit += 8;
    while (bit >= 5) {
      hasil += ABJAD[(nilai >>> (bit - 5)) & 31];
      bit -= 5;
    }
    nilai &= (1 << bit) - 1;
  }
  return bit ? hasil + ABJAD[(nilai << (5 - bit)) & 31] : hasil;
}

function dariBase32(teks) {
  let bit = 0;
  let nilai = 0;
  const hasil = [];
  for (const h of teks) {
    nilai = (nilai << 5) | ABJAD.indexOf(h);
    bit += 5;
    if (bit >= 8) {
      hasil.push((nilai >>> (bit - 8)) & 255);
      bit -= 8;
    }
    nilai &= (1 << bit) - 1;
  }
  return Buffer.from(hasil);
}

function kodePada(rahasia, langkah) {
  const pencacah = Buffer.alloc(8);
  pencacah.writeBigUInt64BE(BigInt(langkah));
  const ringkas = createHmac("sha1", dariBase32(rahasia)).update(pencacah).digest();
  const geser = ringkas[ringkas.length - 1] & 15;
  return String((ringkas.readUInt32BE(geser) & 0x7fffffff) % 1000000).padStart(6, "0");
}

/** Langkah waktu yang cocok dengan kodenya, atau null. Satu langkah ke kiri dan kanan memaafkan jam yang meleset. */
function langkahCocok(rahasia, kode, kini = Date.now()) {
  const diberi = String(kode || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(diberi)) return null;
  const pusat = Math.floor(kini / 30000);
  for (const langkah of [pusat, pusat - 1, pusat + 1]) {
    if (timingSafeEqual(Buffer.from(kodePada(rahasia, langkah)), Buffer.from(diberi))) return langkah;
  }
  return null;
}

async function siapkanDuaLangkah(pengguna) {
  const rahasia = keBase32(randomBytes(20));
  await sql(`update pengguna set totp_tunda = $2 where id = $1`, [pengguna.id, rahasia]);
  const uri = `otpauth://totp/${encodeURIComponent("adammucoffa.com")}:${encodeURIComponent(pengguna.email)}?secret=${rahasia}&issuer=${encodeURIComponent("adammucoffa.com")}`;
  const qr = require("uqr").encode(uri, { border: 2 });
  return { rahasia, qr: qr.data.map((b) => b.map((x) => (x ? "1" : "0")).join("")) };
}

/** Baru berlaku setelah kode pertama membuktikan aplikasinya memang menyimpan rahasianya. */
async function pasangDuaLangkah(id, kode) {
  const baris = await sql(`select totp_tunda from pengguna where id = $1`, [id]);
  const rahasia = baris[0] && baris[0].totp_tunda;
  const langkah = rahasia ? langkahCocok(rahasia, kode) : null;
  if (langkah === null) return false;
  await sql(`update pengguna set totp = totp_tunda, totp_tunda = null, totp_langkah = $2 where id = $1`, [id, langkah]);
  return true;
}

async function lepasDuaLangkah(id) {
  await sql(`update pengguna set totp = null, totp_tunda = null, totp_langkah = 0 where id = $1`, [id]);
}

/** Tiap kode berlaku sekali. */
async function periksaKode(id, kode) {
  const baris = await sql(`select totp from pengguna where id = $1`, [id]);
  const langkah = baris[0] && baris[0].totp ? langkahCocok(baris[0].totp, kode) : null;
  if (langkah === null) return false;
  return (await sql(`update pengguna set totp_langkah = $2 where id = $1 and totp_langkah < $2 returning id`, [id, langkah])).length > 0;
}

/* ---------- foto profil ---------- */

/** Foto datang sebagai data URL kecil yang dibuat di browser. Isinya dicek dari bita awalnya, bukan dari labelnya. */
function fotoBenar(nilai) {
  const m = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(nilai || ""));
  if (!m || nilai.length > 240000) return false;
  const b = Buffer.from(m[2], "base64");
  if (m[1] === "png") return b.subarray(0, 4).toString("hex") === "89504e47";
  if (m[1] === "jpeg") return b.subarray(0, 3).toString("hex") === "ffd8ff";
  return b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP";
}

module.exports = {
  BATAS,
  boleh,
  nolkan,
  hashSandi,
  masalahSandi,
  rapikanEmail,
  emailBenar,
  emailKaisar,
  cariPengguna,
  buatPengguna,
  periksaMasuk,
  sandiBenar,
  gantiSandi,
  keluarkanSemua,
  bukaSesi,
  tutupSesi,
  tokenDari,
  penggunaDari,
  sidikToken,
  buatTiket,
  lihatTiket,
  pakaiTiket,
  klaimTersedia,
  klaimBerlaku,
  ambilTahta,
  siapkanDuaLangkah,
  pasangDuaLangkah,
  lepasDuaLangkah,
  periksaKode,
  kodePada,
  fotoBenar,
};
