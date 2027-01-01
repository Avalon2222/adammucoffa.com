/**
 * Satu pintu ke database. Di produksi: Neon Postgres lewat HTTP (DATABASE_URL dari integrasi Vercel).
 * Di laptop dan di tes: PGlite, Postgres yang berjalan di dalam proses Node, dengan SQL yang sama persis.
 * Bagian lain dari kode tidak tahu yang mana yang menjawab.
 */

"use strict";

let jalankan = null; // (teks, params) => Promise<baris[]>
let membuka = null;

function alamat() {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
}

/** Benar kalau ada tempat menyimpan data. Situs tetap jalan tanpa ini, hanya akun dan statistiknya yang diam. */
function adaDatabase() {
  return Boolean(jalankan || alamat() || process.env.PGLITE_DIR);
}

async function buka() {
  const url = alamat();
  if (url) {
    const { neon } = require("@neondatabase/serverless");
    const klien = neon(url);
    return (teks, params) => klien.query(teks, params);
  }
  if (!process.env.PGLITE_DIR) throw new Error("DATABASE_URL belum diisi");
  const { PGlite } = require("@electric-sql/pglite");
  const pg = process.env.PGLITE_DIR === "memori" ? new PGlite() : new PGlite(process.env.PGLITE_DIR);
  await pg.waitReady;
  return async (teks, params) => (await pg.query(teks, params)).rows;
}

/** Jalankan satu perintah SQL. Koneksi dibuka dan tabelnya dibuat pada pemakaian pertama. */
async function sql(teks, params = []) {
  if (!jalankan) {
    membuka =
      membuka ||
      (async () => {
        const fn = await buka();
        await siapkanSkema(fn);
        jalankan = fn;
      })().catch((galat) => {
        membuka = null; // gagal sekali tidak boleh mengunci proses ini selamanya
        throw galat;
      });
    await membuka;
  }
  return jalankan(teks, params);
}

const VERSI_SKEMA = 1;

/** Semua tabel. Aman dijalankan berulang kali. */
const SKEMA = [
  `create table if not exists meta (kunci text primary key, nilai text not null)`,
  `create table if not exists pengguna (
    id bigserial primary key,
    email text not null unique,
    nama text not null,
    sandi text not null,
    peran text not null default 'citizen' check (peran in ('citizen', 'emperor')),
    kota text not null default '',
    bio text not null default '',
    foto text,
    foto_at timestamptz,
    persetujuan text,
    dibuat timestamptz not null default now(),
    terakhir_masuk timestamptz,
    totp text,
    totp_tunda text,
    totp_langkah bigint not null default 0
  )`,
  // satu kaisar saja, dijaga oleh databasenya sendiri
  `create unique index if not exists satu_kaisar on pengguna (peran) where peran = 'emperor'`,
  `create table if not exists sesi (
    sidik text primary key,
    pengguna_id bigint not null references pengguna(id) on delete cascade,
    dibuat timestamptz not null default now(),
    berakhir timestamptz not null,
    agen text not null default '',
    tempat text not null default ''
  )`,
  `create index if not exists sesi_pengguna on sesi (pengguna_id)`,
  // tiket sekali pakai: langkah kedua saat masuk, dan tautan untuk membuat sandi baru
  `create table if not exists tiket (
    sidik text primary key,
    pengguna_id bigint not null references pengguna(id) on delete cascade,
    jenis text not null,
    berakhir timestamptz not null
  )`,
  `create table if not exists batas (kunci text primary key, hitungan integer not null, sampai timestamptz not null)`,
  `create table if not exists garam (hari date primary key, garam text not null)`,
  `create table if not exists kunjungan (
    id bigserial primary key,
    klien text not null unique,
    pada timestamptz not null default now(),
    terakhir timestamptz not null default now(),
    pengunjung text not null,
    pengguna_id bigint references pengguna(id) on delete set null,
    jalur text not null,
    bahasa text not null default 'en',
    perujuk text,
    sumber text not null default 'Direct',
    medium text,
    kampanye text,
    negara text,
    kota text,
    perangkat text not null default 'desktop',
    peramban text,
    sistem text,
    lebar integer,
    durasi integer not null default 0,
    gulir integer not null default 0,
    hidup boolean not null default false
  )`,
  `create index if not exists kunjungan_pada on kunjungan (pada)`,
  `create index if not exists kunjungan_pengunjung on kunjungan (pengunjung)`,
  `create table if not exists peristiwa (
    id bigserial primary key,
    pada timestamptz not null default now(),
    pengunjung text not null,
    klien text,
    nama text not null,
    label text not null default ''
  )`,
  `create index if not exists peristiwa_pada on peristiwa (pada)`,
  `create index if not exists peristiwa_pengunjung on peristiwa (pengunjung)`,
  `create table if not exists obrolan (
    id bigserial primary key,
    pada timestamptz not null default now(),
    percakapan text not null,
    pengunjung text,
    pengguna_id bigint references pengguna(id) on delete cascade,
    milik_kaisar boolean not null default false,
    bahasa text not null default 'en',
    tanya text not null,
    jawab text not null,
    mode text not null,
    repo text,
    ms integer not null default 0
  )`,
  `create index if not exists obrolan_pada on obrolan (pada)`,
  `create index if not exists obrolan_percakapan on obrolan (percakapan)`,
  `create table if not exists segel (percakapan text primary key, pada timestamptz not null default now())`,
];

async function siapkanSkema(fn) {
  const ada = await fn(`select to_regclass('public.meta') as t`, []);
  const versi = ada[0] && ada[0].t ? await fn(`select nilai from meta where kunci = 'skema'`, []) : [];
  if (versi[0] && versi[0].nilai === String(VERSI_SKEMA)) return;
  for (const perintah of SKEMA) await fn(perintah, []);
  await fn(`insert into meta (kunci, nilai) values ('skema', $1) on conflict (kunci) do update set nilai = excluded.nilai`, [String(VERSI_SKEMA)]);
}

module.exports = { sql, adaDatabase };
