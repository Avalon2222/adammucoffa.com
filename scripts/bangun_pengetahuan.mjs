/**
 * Bangun api/_pengetahuan.json: ringkasan semua repo publik Avalon2222 yang dibaca asisten di /api/chat.
 *
 *   node scripts/bangun_pengetahuan.mjs
 *
 * Sumbernya GitHub API (daftar repo) dan README tiap repo. Dari README diambil bagian "In English" dan
 * baris "Built with"; kalimat pancingan (hook) diambil dari deskripsi repo. GITHUB_TOKEN opsional, hanya
 * supaya jatah API lebih longgar. Dijalankan otomatis tiap minggu oleh .github/workflows/pengetahuan.yml.
 */

import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const PEMILIK = "Avalon2222";
const KELUAR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "api", "_pengetahuan.json");

/** Repo yang bukan proyek portofolio: latihan, iseng, dan profil (profil punya bagian sendiri di prompt). */
const LEWATI = new Set(["...", "Avalon2222", "supersimpledev", "classified-project-2"]);

/** Kalimat yang memuat kata-kata ini tidak ikut masuk (hal pribadi yang sengaja tidak dibahas di situs). */
const TERLARANG = /\b(ITB|Institut Teknologi Bandung|S2|S-2|magister|master'?s|thesis|tesis|skripsi)\b/i;

const INDONESIA = /\b(yang|dan|dari|untuk|dengan|peta|ala|di|ke)\b/i;
const MAKS_RINGKASAN = 1100;

/** Proyek yang nama, alamat, dan perkenalannya sudah berbeda dari yang tertulis di repo-nya. */
const GANTI = {
  "dc-impact-dashboard": {
    judul: "Aquarius",
    live: "https://aquarius.adammucoffa.com",
    hook: "Where the cloud touches the ground.",
    deskripsi: "Where the cloud touches the ground. A living atlas of the world's data centers: 3,700+ sites on an interactive globe, with their power, water, carbon and hazards, a siting studio, and an AI guide. The older Streamlit lab lives at https://dc-impact-dashboard.streamlit.app",
    stack: "Next.js, React, TypeScript, MapLibre GL, three.js, Python, DuckDB",
  },
};

const SINGKATAN = { btc: "BTC", dc: "DC", id: "ID", gis: "GIS", pltr: "PLTR" };
const KATA_KECIL = new Set(["of", "the", "to", "vs", "from"]);
const TEKNOLOGI = {
  nextjs: "Next.js",
  typescript: "TypeScript",
  maplibre: "MapLibre GL",
  "maplibre-gl": "MapLibre GL",
  tailwindcss: "Tailwind",
  react: "React",
  python: "Python",
  streamlit: "Streamlit",
  plotly: "Plotly",
  pandas: "pandas",
  networkx: "networkx",
  vercel: "Vercel",
  "github-actions": "GitHub Actions",
};

const kepala = { "User-Agent": "adammucoffa.com", Accept: "application/vnd.github+json" };
if (process.env.GITHUB_TOKEN) kepala.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function ambilJson(url) {
  const res = await fetch(url, { headers: kepala });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function ambilReadme(repo, cabang) {
  const res = await fetch(`https://raw.githubusercontent.com/${PEMILIK}/${repo}/${cabang}/README.md`);
  return res.ok ? res.text() : "";
}

/** Buang markup supaya yang tersisa kalimat biasa. */
function bersihkan(teks) {
  return teks
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, " ") // lencana
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // gambar
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") // tautan jadi teksnya saja
    .replace(/<[^>]+>/g, " ")
    .replace(/^>\s*/gm, "")
    .replace(/^```[\s\S]*?^```/gm, " ")
    .replace(/[*_`]{1,3}/g, "")
    .replace(/^\s*[-•]\s+/gm, "• ")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

function tanpaTerlarang(teks) {
  return teks
    .split(/(?<=[.!?])\s+|\n/)
    .filter((kalimat) => kalimat.trim() && !TERLARANG.test(kalimat))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function potong(teks, maks) {
  if (teks.length <= maks) return teks;
  const sampai = teks.lastIndexOf(". ", maks);
  return teks.slice(0, sampai > maks * 0.6 ? sampai + 1 : maks).trim();
}

function bedah(readme) {
  let inggris = "";
  const awal = readme.search(/^##\s.*in english.*$/im);
  if (awal >= 0) {
    const sisa = readme.slice(awal).replace(/^##.*\n/, "");
    const akhir = sisa.search(/^##\s|^\*The rest of this README/m);
    inggris = akhir >= 0 ? sisa.slice(0, akhir) : sisa;
  } else if (!/^>.*\b(yang|dan|dari|untuk|dengan)\b/im.test(readme)) {
    // README yang seluruhnya berbahasa Inggris: ambil pembukanya sampai judul bagian pertama
    const isi = readme.replace(/^#\s.*\n/, "");
    const akhir = isi.search(/^##\s/m);
    inggris = akhir >= 0 ? isi.slice(0, akhir) : isi;
  }

  const stack = (readme.match(/\*\*Built with:\*\*\s*(.+)/)?.[1] ?? "").trim();
  inggris = inggris.replace(/^\*\*(Built with|Data|Engineering|Portfolio|Live):\*\*.*$/gm, "");

  return { inggris: bersihkan(inggris), stack: bersihkan(stack) };
}

/** Deskripsi repo selalu dibuka dengan kalimat pancingan berbahasa Inggris, kadang dua kalimat pendek. */
function ambilHook(deskripsi) {
  const [satu = "", dua = ""] = deskripsi.split(/(?<=[.?!])\s+/);
  return dua && dua.length <= 45 && /^[A-Z]/.test(dua) && !INDONESIA.test(dua) ? `${satu} ${dua}` : satu;
}

function stackDariTopik(topik, bahasa) {
  const dari = [...new Set(topik.map((t) => TEKNOLOGI[t]).filter(Boolean))];
  if (bahasa && !dari.includes(bahasa)) dari.unshift(bahasa);
  return dari.join(", ");
}

function judul(nama) {
  if (nama.includes(".")) return nama; // nama domain dibiarkan apa adanya
  return nama
    .split("-")
    .map((k, i) => SINGKATAN[k] ?? (i > 0 && KATA_KECIL.has(k) ? k : k[0].toUpperCase() + k.slice(1)))
    .join(" ");
}

const semua = [];
for (let hal = 1; ; hal++) {
  const bagian = await ambilJson(`https://api.github.com/users/${PEMILIK}/repos?per_page=100&type=owner&page=${hal}`);
  semua.push(...bagian);
  if (bagian.length < 100) break;
}

const repo = [];
for (const r of semua.filter((r) => !r.private && !r.fork && !r.archived && !LEWATI.has(r.name)).sort((a, b) => a.name.localeCompare(b.name))) {
  const { inggris, stack } = bedah(await ambilReadme(r.name, r.default_branch));
  const deskripsi = tanpaTerlarang(r.description ?? "");
  repo.push({
    nama: r.name,
    judul: judul(r.name),
    hook: ambilHook(deskripsi),
    deskripsi,
    ringkasan: potong(tanpaTerlarang(inggris), MAKS_RINGKASAN),
    stack: stack || stackDariTopik(r.topics ?? [], r.language),
    live: r.homepage || "",
    kode: r.html_url,
    topik: r.topics ?? [],
    ...GANTI[r.name],
  });
  console.log(`${r.name.padEnd(28)} ringkasan ${String(repo.at(-1).ringkasan.length).padStart(4)} huruf  ${repo.at(-1).live || "-"}`);
}

if (repo.length < 5) throw new Error(`Hanya ${repo.length} repo terbaca, berkas lama dipertahankan.`);

await writeFile(KELUAR, JSON.stringify({ pemilik: PEMILIK, jumlah: repo.length, repo }, null, 1) + "\n");
console.log(`\n${repo.length} repo ditulis ke ${path.relative(process.cwd(), KELUAR)}`);
