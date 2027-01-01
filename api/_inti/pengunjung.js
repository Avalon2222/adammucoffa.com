/**
 * Siapa yang berkunjung, tanpa cookie. IP dan nama browser dicampur garam acak yang diganti tiap hari lalu
 * di-hash, jadi satu orang dihitung sekali per hari dan kodenya tidak bisa dikembalikan jadi alamat. IP-nya
 * sendiri tidak pernah disimpan.
 */

"use strict";

const { createHash, randomBytes } = require("node:crypto");
const { sql } = require("./db.js");
const { ipDari, tempat } = require("./http.js");

const garamDiingat = new Map();

/** Garam hari ini (hari UTC). Garam lama dibuang, sehingga kode hari kemarin tidak bisa dihitung ulang. */
async function garamHariIni(kini = new Date()) {
  const hari = kini.toISOString().slice(0, 10);
  if (garamDiingat.has(hari)) return garamDiingat.get(hari);
  await sql(`insert into garam (hari, garam) values ($1, $2) on conflict (hari) do nothing`, [hari, randomBytes(16).toString("base64url")]);
  const baris = await sql(`select garam from garam where hari = $1`, [hari]);
  await sql(`delete from garam where hari < $1::date - 1`, [hari]);
  garamDiingat.clear();
  garamDiingat.set(hari, baris[0].garam);
  return baris[0].garam;
}

const BOT = /bot|crawl|spider|slurp|fetch|headless|lighthouse|pingdom|monitor|preview|curl|wget|python|httpclient|http-client|okhttp|axios|node|facebookexternalhit|whatsapp\/|vercel|google-inspectiontool|phantomjs|selenium|playwright|puppeteer|scan/i;

function adalahBot(agen) {
  return !agen || BOT.test(agen);
}

function perangkatDari(agen, lebar) {
  if (/ipad|tablet|playbook|silk|kindle/i.test(agen) || (/android/i.test(agen) && !/mobile/i.test(agen))) return "tablet";
  if (/mobi|iphone|ipod|android|phone/i.test(agen)) return "phone";
  if (lebar && lebar < 600) return "phone";
  return "desktop";
}

function perambanDari(ua) {
  if (/edg(e|a|ios)?\//i.test(ua)) return "Edge";
  if (/opr\/|opera/i.test(ua)) return "Opera";
  if (/samsungbrowser/i.test(ua)) return "Samsung Internet";
  if (/instagram/i.test(ua)) return "Instagram";
  if (/fban|fbav/i.test(ua)) return "Facebook";
  if (/tiktok|bytedance|musical_ly/i.test(ua)) return "TikTok";
  if (/linkedinapp/i.test(ua)) return "LinkedIn";
  if (/firefox|fxios/i.test(ua)) return "Firefox";
  if (/crios|chrome|chromium/i.test(ua)) return "Chrome";
  if (/safari/i.test(ua)) return "Safari";
  return "Other";
}

function sistemDari(ua) {
  if (/iphone|ipad|ipod/i.test(ua)) return "iOS";
  if (/android/i.test(ua)) return "Android";
  if (/windows/i.test(ua)) return "Windows";
  if (/mac os|macintosh/i.test(ua)) return "macOS";
  if (/cros/i.test(ua)) return "ChromeOS";
  if (/linux/i.test(ua)) return "Linux";
  return "Other";
}

const DIKENAL = [
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)google\.[a-z.]+$/, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)yahoo\.[a-z.]+$/, "Yahoo"],
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$/, "Facebook"],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, "LinkedIn"],
  [/^t\.co$|(^|\.)twitter\.com$|(^|\.)x\.com$/, "X"],
  [/(^|\.)whatsapp\.com$|^wa\.me$/, "WhatsApp"],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "YouTube"],
  [/(^|\.)threads\.(net|com)$/, "Threads"],
  [/(^|\.)telegram\.org$|^t\.me$/, "Telegram"],
  [/(^|\.)github\.(com|io)$/, "GitHub"],
  [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, "ChatGPT"],
  [/(^|\.)perplexity\.ai$/, "Perplexity"],
  [/(^|\.)adfastones\.com$/, "ADFA STONES"],
];

const SINGKATAN = { ig: "Instagram", insta: "Instagram", fb: "Facebook", tt: "TikTok", wa: "WhatsApp", li: "LinkedIn", yt: "YouTube", tg: "Telegram", gh: "GitHub", card: "Business card" };

/** Alamat situs asal; kosong untuk situs ini sendiri dan kalau tidak ada perujuk. */
function hostPerujuk(perujuk) {
  try {
    const h = new URL(perujuk).hostname.toLowerCase().replace(/^www\./, "");
    return h === "adammucoffa.com" || h === "localhost" ? "" : h.slice(0, 120);
  } catch {
    return "";
  }
}

/** Datang dari mana, dengan nama yang dipakai orang: utm_source dulu, lalu situs asal, lalu "Direct". */
function sumberDari(utm, h) {
  const nama = String(utm || "").trim().slice(0, 40);
  if (nama) {
    const kecil = nama.toLowerCase();
    if (SINGKATAN[kecil]) return SINGKATAN[kecil];
    const cocok = DIKENAL.find(([pola]) => pola.test(`${kecil}.com`) || pola.test(kecil));
    return cocok ? cocok[1] : nama[0].toUpperCase() + nama.slice(1);
  }
  if (!h) return "Direct";
  const cocok = DIKENAL.find(([pola]) => pola.test(h));
  return cocok ? cocok[1] : h;
}

/** Data pengunjung dari header permintaan. Null untuk bot dan untuk yang minta tidak dilacak (DNT, GPC). */
async function pengunjungDari(headers) {
  const agen = String(headers["user-agent"] || "");
  if (adalahBot(agen)) return null;
  if (headers["sec-gpc"] === "1" || headers.dnt === "1") return null;
  const garam = await garamHariIni();
  const kode = createHash("sha256").update(`${garam}|${ipDari(headers)}|${agen}`).digest("base64url").slice(0, 20);
  return { kode, agen, ...tempat(headers) };
}

module.exports = { garamHariIni, adalahBot, perangkatDari, perambanDari, sistemDari, hostPerujuk, sumberDari, pengunjungDari };
