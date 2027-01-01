/** Pembantu tes: memanggil fungsi di api/ langsung, seperti dari browser, dengan cookie yang diingat. */

"use strict";

const path = require("node:path");

process.env.PGLITE_DIR = "memori";
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.GROQ_API_KEY;

const AGEN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0 Safari/537.36";

/** Satu browser: punya IP, cookie, dan asal sendiri. */
function browser({ ip = "10.0.0.1", agen = AGEN, origin = "https://adammucoffa.com", kepala = {} } = {}) {
  let kue = "";
  return {
    get kue() {
      return kue;
    },
    set kue(nilai) {
      kue = nilai;
    },
    minta(fungsi, { method = "POST", jalur = "", body, headers = {} } = {}) {
      return new Promise((selesai, gagal) => {
        const keluar = {};
        const res = {
          statusCode: 200,
          setHeader: (k, v) => (keluar[k.toLowerCase()] = v),
          end: (isi) => {
            const c = keluar["set-cookie"];
            if (c) kue = /Max-Age=0/.test(c) ? "" : c.split(";")[0];
            let data = isi;
            try {
              data = JSON.parse(isi);
            } catch {
              /* bukan JSON: foto atau kosong */
            }
            selesai({ status: res.statusCode, kepala: keluar, isi: data, mentah: String(isi || "") });
          },
        };
        const h = { host: "adammucoffa.com", "x-forwarded-for": ip, "user-agent": agen, "sec-fetch-site": "same-origin", ...kepala, ...headers };
        if (origin && method === "POST") h.origin = origin;
        if (kue) h.cookie = kue;
        require(path.join(__dirname, "..", "api", `${fungsi}.js`))({ method, url: `/api/${fungsi}${jalur}`, headers: h, body }, res).catch(gagal);
      });
    },
    akun(aksi, isi = {}) {
      return this.minta("akun", { body: { aksi, ...isi } });
    },
    siapa() {
      return this.minta("akun", { method: "GET" });
    },
    lihat(apa, q = "") {
      return this.minta("istana", { method: "GET", jalur: `?lihat=${apa}${q}` });
    },
    tindak(aksi, isi = {}) {
      return this.minta("istana", { body: { aksi, ...isi } });
    },
  };
}

function pencatat() {
  let gagal = 0;
  return {
    cek(nama, benar, info) {
      if (!benar) gagal++;
      console.log((benar ? "PASS " : "FAIL ") + nama + (info !== undefined ? `  ${info}` : ""));
    },
    tutup() {
      console.log(gagal ? `\n${gagal} gagal` : "\nSemua lulus");
      process.exit(gagal ? 1 : 0);
    },
  };
}

module.exports = { browser, pencatat, AGEN };
