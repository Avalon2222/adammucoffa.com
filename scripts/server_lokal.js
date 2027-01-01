/**
 * Server untuk mencoba situsnya di laptop: halaman statis dengan alamat bersih dan header dari vercel.json, plus
 * fungsi di api/. Databasenya PGlite di memori, diisi data contoh yang jelas-jelas buatan (lihat isi_contoh.js).
 *
 *   npm run dev            http://localhost:4173
 *   npm run dev -- kosong  tanpa data contoh
 */

"use strict";

const { createServer } = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");

const AKAR = path.join(__dirname, "..");
const PORT = Number(process.env.PORT || 4173);
process.env.PGLITE_DIR = process.env.PGLITE_DIR || "memori";

const JENIS = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".bin": "application/octet-stream", ".xml": "application/xml", ".txt": "text/plain" };
const { headers } = require("../vercel.json");
const ATURAN = headers.map((h) => ({ pola: new RegExp(`^${h.source}$`), isi: h.headers }));
const FUNGSI = new Set(["chat", "akun", "istana", "jejak"]);

async function berkas(jalur) {
  const bersih = path.normalize(decodeURIComponent(jalur)).replace(/^([/\\])+/, "");
  if (bersih.startsWith("..") || /^(api|node_modules|scripts|tests|\.)/.test(bersih)) return null;
  for (const calon of [bersih || "index.html", `${bersih}.html`]) {
    const penuh = path.join(AKAR, calon);
    try {
      return { isi: await readFile(penuh), jenis: JENIS[path.extname(penuh)] || "application/octet-stream" };
    } catch {
      /* coba calon berikutnya */
    }
  }
  return null;
}

async function mulai() {
  if (process.argv[2] !== "kosong") await require("./isi_contoh.js")();
  createServer(async (req, res) => {
    const jalur = new URL(req.url, "http://x").pathname;
    const fungsi = /^\/api\/([a-z]+)$/.exec(jalur);
    for (const a of ATURAN) if (a.pola.test(jalur)) for (const h of a.isi) res.setHeader(h.key, h.value);
    if (fungsi && FUNGSI.has(fungsi[1])) return require(`../api/${fungsi[1]}.js`)(req, res);
    const ada = await berkas(jalur);
    const isi = ada || (await berkas("/404.html"));
    res.statusCode = ada ? 200 : 404;
    res.setHeader("Content-Type", isi.jenis);
    res.end(isi.isi);
  }).listen(PORT, () => console.log(`http://localhost:${PORT}`));
}

mulai();
