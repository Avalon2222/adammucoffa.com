/** Berapa lama data disimpan. privacy.html menjanjikan angka yang sama, jadi ubah keduanya bersamaan. */

"use strict";

const { sql } = require("./db.js");

const SIMPAN = { statistikHari: 400, obrolanHari: 180 };

async function bersihkan() {
  await sql(`delete from kunjungan where pada < now() - make_interval(days => $1)`, [SIMPAN.statistikHari]);
  await sql(`delete from peristiwa where pada < now() - make_interval(days => $1)`, [SIMPAN.statistikHari]);
  await sql(`delete from obrolan where pada < now() - make_interval(days => $1)`, [SIMPAN.obrolanHari]);
  await sql(`delete from segel s where not exists (select 1 from obrolan o where o.percakapan = s.percakapan)`);
  await sql(`delete from sesi where berakhir < now()`);
  await sql(`delete from tiket where berakhir < now()`);
  await sql(`delete from batas where sampai < now()`);
}

let terakhir = 0;

/** Paling sering enam jam sekali, siapa pun yang memicunya. */
async function bersihkanSesekali() {
  if (Date.now() - terakhir < 3600000) return;
  terakhir = Date.now();
  const giliran = await sql(
    `insert into meta (kunci, nilai) values ('bersih', now()::text) on conflict (kunci) do update set nilai = excluded.nilai where meta.nilai::timestamptz < now() - interval '6 hours' returning kunci`,
  );
  if (giliran[0]) await bersihkan();
}

module.exports = { SIMPAN, bersihkan, bersihkanSesekali };
