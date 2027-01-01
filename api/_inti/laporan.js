/**
 * Semua yang dibaca istana (dashboard). Tiap fungsi menerima jendela waktu dan mengembalikan angka serta teks
 * polos yang siap digambar. Hari dihitung dengan jam Jakarta (UTC+7), jadi "hari ini" berarti hari ini bagi
 * pemiliknya, apa pun jam servernya.
 *
 * Secara bawaan hanya kunjungan yang "hidup" yang dihitung: ada gerakan, ketukan, atau guliran, atau halamannya
 * dibaca minimal 10 detik. Sisanya hampir selalu bot yang menyamar jadi browser biasa. Ukurannya per orang: sekali
 * ia terbukti hidup, halaman lain yang dibukanya ikut dihitung, termasuk halaman pertama yang membawa asal tautannya.
 */

"use strict";

const { sql } = require("./db.js");

const JAM = 3600000;
const HARI = 24 * JAM;
const RENTANG = { hari: 1, "7h": 7, "30h": 30, "90h": 90, tahun: 365 };

const n = (v) => Number(v || 0);
const s = (v) => (v === null || v === undefined ? "" : String(v));
const iso = (v) => (v ? new Date(v).toISOString() : null);

function awalHari(kini) {
  return new Date(Math.floor((kini.getTime() + 7 * JAM) / HARI) * HARI - 7 * JAM);
}

/** Jendela waktu untuk satu pilihan rentang, beserta jendela sepanjang itu tepat sebelumnya. */
function jendela(kunci, semua, kini = new Date()) {
  const k = Object.hasOwn(RENTANG, kunci) ? kunci : "30h";
  const hari = RENTANG[k];
  const sampai = new Date(awalHari(kini).getTime() + HARI);
  const dari = new Date(sampai.getTime() - hari * HARI);
  // rentang yang masih berjalan dibandingkan dengan potongan yang sama panjang, bukan dengan hari lalu yang utuh
  const lewat = kini.getTime() - dari.getTime();
  const dariLalu = new Date(dari.getTime() - hari * HARI);
  return { kunci: k, hari, semua: Boolean(semua), satuan: k === "hari" ? "hour" : k === "tahun" ? "week" : "day", dari, sampai, dariLalu, sampaiLalu: new Date(dariLalu.getTime() + lewat) };
}

const batas = (j) => [j.dari.toISOString(), j.sampai.toISOString()];
const SAAT = `pada >= $1 and pada < $2`;
const HIDUP = `select pengunjung from kunjungan where ${SAAT} and (hidup or durasi >= 10)`;
const hidup = (j, a = "") => (j.semua ? "true" : `${a}pengunjung in (${HIDUP})`);
const JKT = (k) => `(${k} + interval '7 hours')`;

/* ---------- angka utama ---------- */

async function ringkas(dari, sampai, j) {
  const p = [dari.toISOString(), sampai.toISOString()];
  const [k, diam, o, w, e] = await Promise.all([
    sql(
      `select count(*)::int as orang, coalesce(sum(tampilan), 0)::int as tampilan, coalesce(avg(durasi), 0)::float as durasi from
         (select pengunjung, count(*) as tampilan, sum(durasi) as durasi from kunjungan where ${SAAT} and ${hidup(j)} group by pengunjung) t`,
      p,
    ),
    sql(`select count(distinct pengunjung)::int as n from kunjungan where ${SAAT} and pengunjung not in (${HIDUP})`, p),
    sql(`select count(distinct percakapan)::int as percakapan, count(*)::int as pesan from obrolan where ${SAAT} and not milik_kaisar`, p),
    sql(`select count(*)::int as n from pengguna where dibuat >= $1 and dibuat < $2 and peran = 'citizen'`, p),
    sql(`select count(*)::int as n from peristiwa where ${SAAT} and nama in ('proyek', 'kode')`, p),
  ]);
  return {
    orang: n(k[0].orang),
    tampilan: n(k[0].tampilan),
    durasi: Math.round(n(k[0].durasi)),
    diam: n(diam[0].n),
    percakapan: n(o[0].percakapan),
    pesan: n(o[0].pesan),
    warga: n(w[0].n),
    proyek: n(e[0].n),
  };
}

async function deret(j) {
  const ember = (k) => `date_trunc('${j.satuan}', ${JKT(k)} at time zone 'UTC')`;
  const baris = await sql(
    `with ember as (
       select generate_series(date_trunc('${j.satuan}', $1::timestamptz at time zone 'UTC' + interval '7 hours'), $2::timestamptz at time zone 'UTC' + interval '7 hours' - interval '1 second', interval '1 ${j.satuan}') as t
     ),
     k as (select ${ember("pada")} as t, count(distinct pengunjung)::int as orang, count(*)::int as tampilan from kunjungan where ${SAAT} and ${hidup(j)} group by 1),
     o as (select ${ember("pada")} as t, count(*)::int as pesan from obrolan where ${SAAT} and not milik_kaisar group by 1)
     select to_char(ember.t, 'YYYY-MM-DD"T"HH24:MI') as t, coalesce(k.orang, 0) as orang, coalesce(k.tampilan, 0) as tampilan, coalesce(o.pesan, 0) as pesan
     from ember left join k on k.t = ember.t left join o on o.t = ember.t order by ember.t`,
    batas(j),
  );
  return baris.map((b) => ({ t: b.t, orang: n(b.orang), tampilan: n(b.tampilan), pesan: n(b.pesan) }));
}

const KOLOM_KUNJUNGAN = new Set(["sumber", "perujuk", "kampanye", "negara", "kota", "perangkat", "peramban", "sistem", "bahasa", "jalur"]);

/** Peringkat satu kolom kunjungan, dihitung per orang. Sumbernya diambil dari halaman pertama yang ia buka. */
async function peringkat(j, kolom, maks = 8) {
  if (!KOLOM_KUNJUNGAN.has(kolom)) throw new Error("kolom");
  const asal = kolom === "sumber" ? `(select distinct on (pengunjung) * from kunjungan where ${SAAT} order by pengunjung, pada) k` : "kunjungan";
  const baris = await sql(
    `select ${kolom} as label, count(distinct pengunjung)::int as nilai from ${asal} where ${SAAT} and ${hidup(j)} and ${kolom} is not null group by 1 order by 2 desc, 1 limit ${Number(maks)}`,
    batas(j),
  );
  return baris.map((b) => ({ label: s(b.label), nilai: n(b.nilai) }));
}

/** Peringkat label satu jenis peristiwa: berapa kali, dan oleh berapa orang. */
async function peringkatPeristiwa(j, nama, maks = 12) {
  const baris = await sql(
    `select label, count(*)::int as nilai, count(distinct pengunjung)::int as orang from peristiwa where ${SAAT} and nama = $3 and label <> '' group by 1 order by 2 desc, 1 limit ${Number(maks)}`,
    [...batas(j), nama],
  );
  return baris.map((b) => ({ label: s(b.label), nilai: n(b.nilai), orang: n(b.orang) }));
}

/** Seberapa jauh orang berjalan di halaman depan: dari datang sampai bagian kontak. */
async function barisan(j) {
  const p = batas(j);
  const [datang, langkah] = await Promise.all([
    sql(`select count(distinct pengunjung)::int as n from kunjungan where ${SAAT} and ${hidup(j)} and jalur = '/'`, p),
    sql(
      `select e.label, count(distinct e.pengunjung)::int as n from peristiwa e
       where e.${SAAT.replace(" and pada", " and e.pada")} and e.nama = 'bagian' and exists (select 1 from kunjungan k where k.klien = e.klien and ${hidup(j, "k.")}) group by 1`,
      p,
    ),
  ]);
  const di = (label) => n((langkah.find((b) => b.label === label) || {}).n);
  return [
    { label: "tiba", nilai: n(datang[0].n) },
    ...["method", "work", "standard", "open-source", "contact"].map((label) => ({ label, nilai: di(label) })),
  ];
}

/** Jam ramai: [hari dalam minggu, 0 = Minggu][jam], waktu Jakarta. */
async function jamRamai(j) {
  const baris = await sql(
    `select extract(dow from ${JKT("pada")} at time zone 'UTC')::int as h, extract(hour from ${JKT("pada")} at time zone 'UTC')::int as j, count(*)::int as n from kunjungan where ${SAAT} and ${hidup(j)} group by 1, 2`,
    batas(j),
  );
  const kisi = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const b of baris) kisi[n(b.h)][n(b.j)] = n(b.n);
  return kisi;
}

/* ---------- siapa yang ada sekarang, dan apa yang baru terjadi ---------- */

async function sekarang() {
  const baris = await sql(
    `select pengunjung, max(negara) as negara, max(kota) as kota, max(perangkat) as perangkat, max(terakhir) as terakhir from kunjungan where terakhir > now() - interval '3 minutes' and hidup group by pengunjung order by 5 desc limit 20`,
  );
  return baris.map((b) => ({ kode: s(b.pengunjung), negara: s(b.negara), kota: s(b.kota), perangkat: s(b.perangkat) }));
}

/** Kabar terbaru dari semua penjuru, terbaru dulu. */
async function kabar(maks = 14) {
  const baris = await sql(
    `select * from (
       (select 'datang' as jenis, k.pada, k.pengunjung as kode, k.sumber as label, k.negara, k.kota, p.nama as akun, '' as tautan from kunjungan k left join pengguna p on p.id = k.pengguna_id where k.hidup order by k.pada desc limit ${Number(maks)})
       union all
       (select e.nama, e.pada, e.pengunjung, e.label, k.negara, k.kota, p.nama, '' from peristiwa e left join kunjungan k on k.klien = e.klien left join pengguna p on p.id = k.pengguna_id where e.nama in ('proyek', 'kode', 'kontak', 'pr', 'github') order by e.pada desc limit ${Number(maks)})
       union all
       (select 'tanya', o.pada, coalesce(o.pengunjung, ''), o.tanya, k.negara, k.kota, p.nama, o.percakapan from obrolan o left join pengguna p on p.id = o.pengguna_id
          left join lateral (select negara, kota from kunjungan where pengunjung = o.pengunjung order by pada desc limit 1) k on true where not o.milik_kaisar order by o.pada desc limit ${Number(maks)})
       union all
       (select 'warga', dibuat, '', '', null, kota, nama, '' from pengguna where peran = 'citizen' order by dibuat desc limit ${Number(maks)})
     ) t order by pada desc limit ${Number(maks)}`,
  );
  return baris.map((b) => ({ jenis: s(b.jenis), pada: iso(b.pada), kode: s(b.kode), label: s(b.label).slice(0, 160), negara: s(b.negara), kota: s(b.kota), akun: s(b.akun), tautan: s(b.tautan) }));
}

/** Angka sepanjang masa, untuk piala. */
async function sepanjangMasa() {
  const [k, o, w, e] = await Promise.all([
    sql(`select count(distinct pengunjung)::int as orang, count(distinct negara)::int as negara from kunjungan where hidup or durasi >= 10`),
    sql(`select count(*)::int as n from obrolan where not milik_kaisar`),
    sql(`select count(*)::int as n from pengguna where peran = 'citizen'`),
    sql(`select count(*)::int as n from peristiwa where nama in ('proyek', 'kode')`),
  ]);
  return { orang: n(k[0].orang), negara: n(k[0].negara), pesan: n(o[0].n), warga: n(w[0].n), proyek: n(e[0].n) };
}

/** Bahan Acta Diurna, koran harian istana: hari ini dibanding kemarin pada jam yang sama. */
async function acta(j, kini) {
  const h = jendela("hari", j.semua, kini);
  const p = batas(h);
  const [ini, lalu, sumber, kota, baru, proyek, tanya] = await Promise.all([
    ringkas(h.dari, h.sampai, h),
    ringkas(h.dariLalu, h.sampaiLalu, h),
    peringkat(h, "sumber", 1),
    sql(`select kota, negara, count(distinct pengunjung)::int as n from kunjungan where ${SAAT} and ${hidup(h)} and kota is not null group by 1, 2 order by 3 desc limit 1`, p),
    sql(`select distinct negara from kunjungan where ${SAAT} and ${hidup(h)} and negara is not null and negara not in (select negara from kunjungan where pada < $1 and negara is not null and (hidup or durasi >= 10)) limit 3`, p),
    sql(`select label, count(*)::int as n from peristiwa where ${SAAT} and nama = 'proyek' group by 1 order by 2 desc limit 1`, p),
    sql(`select tanya, percakapan from obrolan where ${SAAT} and not milik_kaisar order by pada desc limit 1`, p),
  ]);
  return {
    ini,
    lalu,
    sumber: sumber[0] || null,
    kota: kota[0] ? { kota: s(kota[0].kota), negara: s(kota[0].negara), nilai: n(kota[0].n) } : null,
    provinsiBaru: baru.map((b) => s(b.negara)),
    proyek: proyek[0] ? { label: s(proyek[0].label), nilai: n(proyek[0].n) } : null,
    tanya: tanya[0] ? { teks: s(tanya[0].tanya).slice(0, 160), percakapan: s(tanya[0].percakapan) } : null,
  };
}

async function forum(j, kini) {
  const [ini, lalu, titik, sumber, negara, langkah, live, berita, total, koran, proyek] = await Promise.all([
    ringkas(j.dari, j.sampai, j),
    ringkas(j.dariLalu, j.sampaiLalu, j),
    deret(j),
    peringkat(j, "sumber", 6),
    peringkat(j, "negara", 250),
    barisan(j),
    sekarang(),
    kabar(),
    sepanjangMasa(),
    acta(j, kini),
    peringkatPeristiwa(j, "proyek", 6),
  ]);
  return { ini, lalu, titik, sumber, negara, barisan: langkah, live, kabar: berita, total, acta: koran, proyek };
}

/* ---------- sensus: satu baris per pengunjung ---------- */

async function sensus(j) {
  const p = batas(j);
  const [orang, perangkat, peramban, sistem, bahasa, sumber, jam, live, diam] = await Promise.all([
    sql(
      `select k.pengunjung as kode, min(k.pada) as mulai, max(k.terakhir) as terakhir, count(*)::int as tampilan, sum(k.durasi)::int as durasi, max(k.gulir)::int as gulir, bool_or(k.hidup) as hidup,
              (array_agg(k.sumber order by k.pada))[1] as sumber, max(k.negara) as negara, max(k.kota) as kota, max(k.perangkat) as perangkat, max(k.peramban) as peramban, max(k.sistem) as sistem,
              max(k.bahasa) as bahasa, max(p.nama) as akun, max(k.pengguna_id) as akun_id,
              (select count(*)::int from obrolan o where o.pengunjung = k.pengunjung) as pesan,
              (select count(*)::int from peristiwa e where e.pengunjung = k.pengunjung and e.nama in ('proyek', 'kode')) as proyek
       from kunjungan k left join pengguna p on p.id = k.pengguna_id
       where k.pada >= $1 and k.pada < $2 and ${hidup(j, "k.")} group by k.pengunjung order by max(k.pada) desc limit 300`,
      p,
    ),
    peringkat(j, "perangkat", 3),
    peringkat(j, "peramban", 6),
    peringkat(j, "sistem", 6),
    peringkat(j, "bahasa", 2),
    peringkat(j, "sumber", 10),
    jamRamai(j),
    sekarang(),
    sql(`select count(distinct pengunjung)::int as n from kunjungan where ${SAAT} and pengunjung not in (${HIDUP})`, p),
  ]);
  return {
    orang: orang.map((b) => ({
      kode: s(b.kode),
      mulai: iso(b.mulai),
      terakhir: iso(b.terakhir),
      tampilan: n(b.tampilan),
      durasi: n(b.durasi),
      gulir: n(b.gulir),
      hidup: Boolean(b.hidup),
      sumber: s(b.sumber),
      negara: s(b.negara),
      kota: s(b.kota),
      perangkat: s(b.perangkat),
      peramban: s(b.peramban),
      sistem: s(b.sistem),
      bahasa: s(b.bahasa),
      akun: s(b.akun),
      pesan: n(b.pesan),
      proyek: n(b.proyek),
    })),
    perangkat,
    peramban,
    sistem,
    bahasa,
    sumber,
    jam,
    live: live.map((l) => l.kode),
    diam: n(diam[0].n),
  };
}

/** Jejak satu pengunjung dari datang sampai pergi, termasuk pertanyaannya ke Concierge. */
async function jejak(kode) {
  const [k, e, o] = await Promise.all([
    sql(`select k.*, p.nama as akun, p.email as akun_email from kunjungan k left join pengguna p on p.id = k.pengguna_id where k.pengunjung = $1 order by k.pada limit 50`, [kode]),
    sql(`select pada, nama, label from peristiwa where pengunjung = $1 order by pada limit 200`, [kode]),
    sql(`select pada, tanya, percakapan from obrolan where pengunjung = $1 order by pada limit 50`, [kode]),
  ]);
  if (!k.length && !o.length) return null;
  const langkah = [
    ...k.map((b) => ({ pada: iso(b.pada), jenis: "buka", label: s(b.jalur), perujuk: s(b.perujuk) })),
    ...e.map((b) => ({ pada: iso(b.pada), jenis: s(b.nama), label: s(b.label) })),
    ...o.map((b) => ({ pada: iso(b.pada), jenis: "tanya", label: s(b.tanya), percakapan: s(b.percakapan) })),
  ].sort((a, b) => a.pada.localeCompare(b.pada));
  const akhir = k.at(-1) || {};
  return {
    kode,
    akun: s(akhir.akun),
    email: s(akhir.akun_email),
    negara: s(akhir.negara),
    kota: s(akhir.kota),
    perangkat: s(akhir.perangkat),
    peramban: s(akhir.peramban),
    sistem: s(akhir.sistem),
    lebar: n(akhir.lebar),
    bahasa: s(akhir.bahasa),
    sumber: s(k[0] && k[0].sumber),
    kampanye: s(k[0] && k[0].kampanye),
    durasi: k.reduce((a, b) => a + n(b.durasi), 0),
    gulir: k.reduce((a, b) => Math.max(a, n(b.gulir)), 0),
    langkah,
  };
}

/* ---------- orakel: percakapan dengan Concierge ---------- */

async function orakel(j, { cari = "", segel = false } = {}) {
  const p = batas(j);
  const pola = `%${cari.replace(/[\\%_]/g, "\\$&")}%`;
  const [daftar, topik, mode, titik, angka] = await Promise.all([
    sql(
      `select o.percakapan as id, min(o.pada) as mulai, max(o.pada) as terakhir, count(*)::int as pesan, max(o.bahasa) as bahasa, bool_or(o.mode = 'ai') as ai, bool_or(o.milik_kaisar) as kaisar,
              (array_agg(o.tanya order by o.pada))[1] as pertama, max(o.pengunjung) as kode, max(p.nama) as akun, (max(g.pada) is not null) as segel, max(k.negara) as negara, max(k.kota) as kota
       from obrolan o left join pengguna p on p.id = o.pengguna_id left join segel g on g.percakapan = o.percakapan
       left join lateral (select negara, kota from kunjungan where pengunjung = o.pengunjung order by pada desc limit 1) k on true
       where ${segel ? "$1::timestamptz is not null and $2::timestamptz is not null and g.pada is not null" : "o.pada >= $1 and o.pada < $2"}
         and ($3 = '%%' or exists (select 1 from obrolan c left join pengguna q on q.id = c.pengguna_id where c.percakapan = o.percakapan and (c.tanya ilike $3 or c.jawab ilike $3 or q.nama ilike $3)))
       group by o.percakapan order by terakhir desc limit 200`,
      [...p, pola],
    ),
    sql(`select repo as label, count(*)::int as nilai from obrolan where ${SAAT} and repo is not null and not milik_kaisar group by 1 order by 2 desc, 1 limit 8`, p),
    sql(`select mode as label, count(*)::int as nilai from obrolan where ${SAAT} and not milik_kaisar group by 1 order by 2 desc`, p),
    deret(j),
    sql(
      `select count(*)::int as pesan, count(distinct percakapan)::int as percakapan, coalesce(avg(ms) filter (where mode = 'ai'), 0)::int as ms, count(distinct pengunjung)::int as orang from obrolan where ${SAAT} and not milik_kaisar`,
      p,
    ),
  ]);
  return {
    daftar: daftar.map((b) => ({ id: s(b.id), mulai: iso(b.mulai), terakhir: iso(b.terakhir), pesan: n(b.pesan), bahasa: s(b.bahasa), ai: Boolean(b.ai), kaisar: Boolean(b.kaisar), pertama: s(b.pertama), kode: s(b.kode), akun: s(b.akun), segel: Boolean(b.segel), negara: s(b.negara), kota: s(b.kota) })),
    topik: topik.map((b) => ({ label: s(b.label), nilai: n(b.nilai) })),
    mode: mode.map((b) => ({ label: s(b.label), nilai: n(b.nilai) })),
    titik: titik.map((t) => ({ t: t.t, pesan: t.pesan })),
    angka: { pesan: n(angka[0].pesan), percakapan: n(angka[0].percakapan), ms: n(angka[0].ms), orang: n(angka[0].orang) },
  };
}

async function transkrip(id) {
  const baris = await sql(`select pada, tanya, jawab, mode, ms, repo from obrolan where percakapan = $1 order by pada, id limit 200`, [id]);
  return baris.map((b) => ({ pada: iso(b.pada), tanya: s(b.tanya), jawab: s(b.jawab), mode: s(b.mode), ms: n(b.ms), repo: s(b.repo) }));
}

async function beriSegel(id, ya) {
  if (ya) await sql(`insert into segel (percakapan) select $1 where exists (select 1 from obrolan where percakapan = $1) on conflict do nothing`, [id]);
  else await sql(`delete from segel where percakapan = $1`, [id]);
}

async function hapusPercakapan(id) {
  await sql(`delete from obrolan where percakapan = $1`, [id]);
  await sql(`delete from segel where percakapan = $1`, [id]);
}

/* ---------- provinsi, penaklukan, warga ---------- */

async function provinsi(j) {
  const [negara, kota, live] = await Promise.all([
    sql(
      `select k.negara as label, count(distinct k.pengunjung)::int as nilai, sum(k.durasi)::int as durasi, (select min(pada) from kunjungan a where a.negara = k.negara and (a.hidup or a.durasi >= 10)) as pertama
       from kunjungan k where k.pada >= $1 and k.pada < $2 and ${hidup(j, "k.")} and k.negara is not null group by 1 order by 2 desc, 1`,
      batas(j),
    ),
    sql(`select kota, negara, count(distinct pengunjung)::int as nilai from kunjungan where ${SAAT} and ${hidup(j)} and kota is not null group by 1, 2 order by 3 desc, 1 limit 40`, batas(j)),
    sekarang(),
  ]);
  return {
    negara: negara.map((b) => ({ label: s(b.label), nilai: n(b.nilai), durasi: n(b.durasi), pertama: iso(b.pertama) })),
    kota: kota.map((b) => ({ label: s(b.kota), negara: s(b.negara), nilai: n(b.nilai) })),
    live,
  };
}

async function penaklukan(j) {
  const [proyek, kode, kontak, pr, kampanye, perujuk, langkah] = await Promise.all([
    peringkatPeristiwa(j, "proyek"),
    peringkatPeristiwa(j, "kode"),
    peringkatPeristiwa(j, "kontak"),
    peringkatPeristiwa(j, "pr"),
    peringkat(j, "kampanye"),
    peringkat(j, "perujuk", 12),
    barisan(j),
  ]);
  return { proyek, kode, kontak, pr, kampanye, perujuk, barisan: langkah };
}

async function warga() {
  const baris = await sql(
    `select p.id, p.nama, p.email, p.peran, p.kota, p.bio, p.foto_at, p.dibuat, p.terakhir_masuk, (p.totp is not null) as dua,
            (select count(*)::int from sesi s where s.pengguna_id = p.id and s.berakhir > now()) as sesi,
            (select count(*)::int from obrolan o where o.pengguna_id = p.id) as pesan,
            (select count(*)::int from kunjungan k where k.pengguna_id = p.id) as kunjungan
     from pengguna p order by (p.peran = 'emperor') desc, p.dibuat desc limit 500`,
  );
  return baris.map((b) => ({
    id: n(b.id),
    nama: s(b.nama),
    email: s(b.email),
    peran: s(b.peran),
    kota: s(b.kota),
    bio: s(b.bio),
    foto: b.foto_at ? `/api/akun?foto=${b.id}&v=${new Date(b.foto_at).getTime()}` : "",
    dibuat: iso(b.dibuat),
    terakhirMasuk: iso(b.terakhir_masuk),
    dua: Boolean(b.dua),
    sesi: n(b.sesi),
    pesan: n(b.pesan),
    kunjungan: n(b.kunjungan),
  }));
}

/* ---------- ekspor ---------- */

async function ekspor(jenis, j) {
  if (jenis === "obrolan") {
    const baris = await sql(
      `select o.pada, o.percakapan, p.nama as akun, o.bahasa, o.mode, o.repo, o.tanya, o.jawab from obrolan o left join pengguna p on p.id = o.pengguna_id where o.pada >= $1 and o.pada < $2 order by o.pada desc limit 5000`,
      batas(j),
    );
    return baris.map((b) => ({ ...b, pada: iso(b.pada) }));
  }
  const baris = await sql(
    `select k.pada, k.pengunjung, p.nama as akun, k.jalur, k.sumber, k.perujuk, k.kampanye, k.negara, k.kota, k.perangkat, k.peramban, k.sistem, k.bahasa, k.durasi, k.gulir, k.hidup
     from kunjungan k left join pengguna p on p.id = k.pengguna_id where k.pada >= $1 and k.pada < $2 and ${hidup(j, "k.")} order by k.pada desc limit 5000`,
    batas(j),
  );
  return baris.map((b) => ({ ...b, pada: iso(b.pada) }));
}

module.exports = { jendela, sekarang, kabar, forum, sensus, jejak, orakel, transkrip, beriSegel, hapusPercakapan, provinsi, penaklukan, warga, ekspor, ringkas };
