/** Hal kecil yang dipakai semua fungsi di api/: jawaban JSON, membaca badan permintaan, cookie, dan cek asal. */

"use strict";

const ASAL_BAWAAN = ["adammucoffa.com", "www.adammucoffa.com", "adammucoffa.vercel.app"];

function kirim(res, status, isi, kepala) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(kepala || {})) res.setHeader(k, v);
  res.end(isi === undefined ? "" : JSON.stringify(isi));
}

async function bacaBadan(req, maks = 20000) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === "string" || Buffer.isBuffer(req.body)) return objek(JSON.parse(String(req.body) || "{}"));
  let mentah = "";
  for await (const potongan of req) {
    mentah += potongan;
    if (mentah.length > maks) throw new Error("terlalu besar");
  }
  return objek(JSON.parse(mentah || "{}"));
}

function objek(nilai) {
  if (!nilai || typeof nilai !== "object" || Array.isArray(nilai)) throw new Error("bukan objek");
  return nilai;
}

function host(nilai) {
  if (!nilai) return "";
  try {
    return new URL(String(nilai).includes("://") ? nilai : `https://${nilai}`).host.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Browser selalu mengirim header Origin pada POST, jadi permintaan tanpa Origin (curl, skrip) atau dari
 * situs lain ditolak. Untuk obrolan ini menjaga kuota; untuk akun ini menahan situs lain menyuruh browser
 * yang sedang masuk melakukan sesuatu.
 */
function asalDiizinkan(headers) {
  const asal = host(headers.origin);
  if (!asal) return false;
  const izin = [...ASAL_BAWAAN, ...(process.env.CHAT_ASAL_IZIN || "").split(",")].map((i) => host(i.trim())).filter(Boolean);
  if (izin.includes(asal)) return true;
  const situs = headers["sec-fetch-site"];
  if (situs && situs !== "same-origin") return false;
  const sendiri = host(headers["x-forwarded-host"]) || host(headers.host);
  return Boolean(sendiri) && asal === sendiri;
}

function ipDari(headers) {
  return String(headers["x-forwarded-for"] || "").split(",")[0].trim() || "anon";
}

function kue(headers, nama) {
  for (const bagian of String(headers.cookie || "").split(";")) {
    const i = bagian.indexOf("=");
    if (i > 0 && bagian.slice(0, i).trim() === nama) return bagian.slice(i + 1).trim();
  }
  return "";
}

/** Kota dan negara yang ditempelkan Vercel di header. Tidak ada alamat IP yang ikut. */
function tempat(headers) {
  let kota = "";
  try {
    kota = decodeURIComponent(String(headers["x-vercel-ip-city"] || "")).slice(0, 80);
  } catch {
    /* header rusak: kotanya dikosongkan saja */
  }
  const negara = String(headers["x-vercel-ip-country"] || "").toUpperCase();
  return { kota, negara: /^[A-Z]{2}$/.test(negara) ? negara : "" };
}

module.exports = { kirim, bacaBadan, asalDiizinkan, ipDari, kue, tempat };
