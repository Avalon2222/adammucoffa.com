/*
 * Alat bersama untuk halaman akun dan istana: membuat elemen, teks dua bahasa, panggilan ke /api, formulir,
 * ikon, dialog, dan pemberitahuan kecil. Semua teks masuk lewat textContent, tidak pernah lewat innerHTML.
 */

const doc = document;
const SVG = "http://www.w3.org/2000/svg";

export const bahasa = () => (doc.documentElement.lang === "id" ? "id" : "en");
export const L = (en, id) => (bahasa() === "id" ? id : en);
export const lokal = () => (bahasa() === "id" ? "id-ID" : "en-GB");

function isi(el, anak) {
  for (const a of anak.flat(4)) if (a !== null && a !== undefined && a !== false) el.append(a);
  return el;
}

/** el("a", { class: "x", href: "/", onclick: fn, gaya: { "--w": "3" } }, "teks", anakLain) */
export function el(tag, atribut = {}, ...anak) {
  const e = doc.createElement(tag);
  for (const [k, v] of Object.entries(atribut || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "gaya") for (const [n, x] of Object.entries(v)) e.style.setProperty(n, String(x));
    else if (k === "value") e.value = v;
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  return isi(e, anak);
}

export function svg(tag, atribut = {}, ...anak) {
  const e = doc.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(atribut)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "gaya") for (const [n, x] of Object.entries(v)) e.style.setProperty(n, String(x));
    else e.setAttribute(k, String(v));
  }
  return isi(e, anak);
}

const IKON = {
  forum: "M3 21h18M4 9h16L12 3zM6 9v9M10 9v9M14 9v9M18 9v9M4 18h16",
  sensus: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20c.4-3.6 3-5.5 6.5-5.5s6.1 1.9 6.5 5.5M16 4.4a3.4 3.4 0 0 1 0 6.3M18.2 14.9c2 .7 3.1 2.4 3.3 5.1",
  orakel: "M4 5h16v11H9l-5 4zM8.5 9h7M8.5 12h4.5",
  provinsi: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18",
  penaklukan: "M6 21V4M6 4c4-2 7 2 12 0v9c-5 2-8-2-12 0",
  warga: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 21c.4-4.4 3.3-7 7.5-7s7.1 2.6 7.5 7",
  takhta: "M4 18h16M4 18 3 7l5 4 4-6 4 6 5-4-1 11M4 21h16",
  cari: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l5 5",
  tutup: "M6 6l12 12M18 6 6 18",
  panah: "M5 12h14M13 6l6 6-6 6",
  keluar: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  luar: "M7 17 17 7M8 7h9v9",
  unduh: "M12 4v11M7 11l5 5 5-5M5 20h14",
  hapus: "M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5",
  segel: "M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5l-5.4 3 1.2-6L3.3 9.3l6.1-.7z",
  mata: "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12M12 14.7a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4",
  matatutup: "M4 4l16 16M9.5 6A9.5 9.5 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.6M6.2 7.8A16 16 0 0 0 2.5 12s3.5 6.5 9.5 6.5a9 9 0 0 0 3.8-.8M10 10a2.7 2.7 0 0 0 3.8 3.9",
  cek: "M5 12.5l4.5 4.5L19 7.5",
  kunci: "M8 15a4.5 4.5 0 1 1 3.9-2.3L20 20.5M16.5 17.2l2-2",
  gembok: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  gawai: "M4 5h16v11H4zM9 20h6M12 16v4",
  hp: "M8 3h8v18H8zM11 18h2",
  salin: "M9 9h11v11H9zM5 15H4V4h11v1",
  rumah: "M4 11l8-7 8 7M6 10v10h12V10",
  lagi: "M5 12h.01M12 12h.01M19 12h.01",
  kamera: "M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4",
  segar: "M20 11a8 8 0 1 0-2 6.3M20 5v6h-6",
  api: "M12 3c1 4 5 5.5 5 10.5A5 5 0 0 1 12 19a5 5 0 0 1-5-5.5c0-2 1-3 2-4 .3 1.5 1 2 1.5 2C11 8.5 10.5 6 12 3",
};

export function ikon(nama, kelas = "") {
  return svg("svg", { class: `ic ${kelas}`.trim(), viewBox: "0 0 24 24", "aria-hidden": "true" }, svg("path", { d: IKON[nama] || IKON.forum }));
}

/* ---------- penyimpanan browser ---------- */

export const simpanan = {
  baca(kunci, tempat = localStorage) {
    try {
      return tempat.getItem(kunci);
    } catch {
      return null;
    }
  },
  tulis(kunci, nilai, tempat = localStorage) {
    try {
      if (nilai === null) tempat.removeItem(kunci);
      else tempat.setItem(kunci, nilai);
    } catch {
      /* penyimpanan diblokir: tidak apa-apa */
    }
  },
};

/** Kode obrolan dan kunjungan tab ini, supaya ikut ke akun yang dibuka di sini. */
const tabIni = () => {
  try {
    return { percakapan: sessionStorage.getItem("am.percakapan") || undefined, kunjungan: sessionStorage.getItem("am.kunjungan") || undefined };
  } catch {
    return {};
  }
};

/* ---------- /api ---------- */

const GALAT = {
  nama: ["Write a name of at least two letters.", "Tulis nama minimal dua huruf."],
  email: ["That email address doesn't look right.", "Alamat emailnya belum benar."],
  sandi_pendek: ["Use at least 8 characters.", "Pakai minimal 8 karakter."],
  sandi_pendek_kaisar: ["The Emperor's password needs at least 12 characters.", "Sandi Emperor minimal 12 karakter."],
  sandi_panjang: ["That password is too long.", "Sandinya terlalu panjang."],
  sandi_lemah: ["Too easy to guess. Mix in a few more different characters.", "Terlalu mudah ditebak. Campur beberapa karakter lain."],
  setuju: ["Please tick the box first.", "Centang dulu kotaknya."],
  terdaftar: ["This email already has an account. Try logging in.", "Email ini sudah punya akun. Coba masuk saja."],
  salah: ["Wrong email or password.", "Email atau sandinya salah."],
  terlalu_sering: ["Too many tries. Wait a few minutes, then try again.", "Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi."],
  tiket: ["That took a little too long. Please log in again.", "Waktunya habis. Silakan masuk lagi."],
  kode: ["That code doesn't match. Check the newest one in your app.", "Kodenya tidak cocok. Lihat kode terbaru di aplikasi Anda."],
  tautan: ["This link has been used or has expired.", "Tautan ini sudah terpakai atau kedaluwarsa."],
  sandi_lama: ["The current password is wrong.", "Sandi yang sekarang salah."],
  foto: ["That file can't be used as a photo.", "Berkas itu tidak bisa dipakai sebagai foto."],
  kaisar: ["The Emperor's account can't be deleted.", "Akun Emperor tidak bisa dihapus."],
  sudah: ["Two-step login is already on.", "Masuk dua langkah sudah aktif."],
  masuk_dulu: ["You are logged out. Please log in again.", "Sesi Anda sudah berakhir. Silakan masuk lagi."],
  bukan_kaisar: ["Only the Emperor can open this.", "Hanya Emperor yang bisa membuka ini."],
  tidak_ada: ["It's no longer there.", "Datanya sudah tidak ada."],
  tutup: ["Accounts are closed for maintenance. Try again later.", "Akun sedang tutup untuk perawatan. Coba lagi nanti."],
  jaringan: ["Can't reach the server. Check your connection and try again.", "Server belum terjangkau. Periksa koneksi, lalu coba lagi."],
  coba_lagi: ["Something went wrong. Please try again.", "Ada yang salah. Silakan coba lagi."],
};
export const pesanGalat = (kode) => L(...(GALAT[kode] || GALAT.coba_lagi));

async function panggil(alamat, opsi) {
  try {
    const r = await fetch(alamat, { credentials: "same-origin", cache: "no-store", ...opsi });
    const data = await r.json().catch(() => ({}));
    return { ok: r.ok, status: r.status, data, galat: r.ok ? null : data.galat || "coba_lagi" };
  } catch {
    return { ok: false, status: 0, data: {}, galat: "jaringan" };
  }
}
const kirimKe = (alamat) => (aksi, badan = {}) => panggil(alamat, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aksi, ...badan }) });

export const akun = kirimKe("/api/akun");
export const tindak = kirimKe("/api/istana");
export const lihat = (q) => panggil(`/api/istana?${new URLSearchParams(q)}`);
/** Masuk, daftar, dan sejenisnya: kode obrolan tab ini ikut dikirim. */
export const akunTab = (aksi, badan) => akun(aksi, { ...tabIni(), ...badan });
export async function siapa() {
  const r = await panggil("/api/akun");
  if (r.ok) simpanan.tulis("am.masuk", r.data.pengguna ? "1" : null);
  return r;
}

export async function keluar() {
  await akun("keluar");
  simpanan.tulis("am.masuk", null);
  try {
    sessionStorage.removeItem("am.percakapan");
  } catch {
    /* tidak apa-apa */
  }
  location.assign("/");
}

/* ---------- waktu dan angka ---------- */

const JKT = "Asia/Jakarta";
export const angka = (n) => new Intl.NumberFormat(lokal()).format(n || 0);
export const tanggal = (iso, opsi = { day: "numeric", month: "short", year: "numeric" }) => new Intl.DateTimeFormat(lokal(), { timeZone: JKT, ...opsi }).format(new Date(iso));
export const jam = (iso) => tanggal(iso, { hour: "2-digit", minute: "2-digit", hour12: false });
const kunciHari = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: JKT }).format(d);

/** "just now", "12 min ago", "14:05", "yesterday 09:12", "3 Jan 09:12" */
export function kapan(iso) {
  const d = new Date(iso);
  const detik = (Date.now() - d) / 1000;
  if (detik < 60) return L("just now", "baru saja");
  if (detik < 3600) return L(`${Math.floor(detik / 60)} min ago`, `${Math.floor(detik / 60)} menit lalu`);
  if (kunciHari(d) === kunciHari(new Date())) return jam(iso);
  if (kunciHari(d) === kunciHari(new Date(Date.now() - 864e5))) return `${L("yesterday", "kemarin")} ${jam(iso)}`;
  return `${tanggal(iso, { day: "numeric", month: "short" })} ${jam(iso)}`;
}

export function durasi(detik) {
  const d = Math.round(detik || 0);
  if (d < 60) return L(`${d}s`, `${d} dtk`);
  const m = Math.floor(d / 60);
  if (m < 60) return d % 60 ? L(`${m}m ${d % 60}s`, `${m} mnt ${d % 60} dtk`) : L(`${m}m`, `${m} mnt`);
  return L(`${Math.floor(m / 60)}h ${m % 60}m`, `${Math.floor(m / 60)} jam ${m % 60} mnt`);
}

/* ---------- avatar ---------- */

/** Foto, atau huruf awal namanya di atas keping logam. */
export function avatar({ nama = "", foto = "", peran = "" }, kelas = "") {
  const huruf = (nama.trim().split(/\s+/).map((k) => k[0]).slice(0, 2).join("") || "?").toUpperCase();
  const e = el("span", { class: `avatar ${kelas}`.trim(), "data-peran": peran || null, "aria-hidden": "true" }, huruf);
  if (foto) e.append(el("img", { src: foto, alt: "", width: 256, height: 256, onerror: (ev) => ev.target.remove() }));
  return e;
}

/* ---------- pemberitahuan kecil di bawah layar ---------- */

let kotakToast = null;
let jedaToast = 0;
export function toast(teks, { galat = false, aksi = null, lama = 4200 } = {}) {
  if (!kotakToast) {
    kotakToast = el("div", { class: "toast", role: "status", "aria-live": "polite" });
    doc.body.append(kotakToast);
  }
  kotakToast.replaceChildren(el("span", {}, teks), aksi ? el("button", { type: "button", onclick: () => (tutupToast(), aksi.klik()) }, aksi.teks) : "");
  kotakToast.classList.toggle("galat", galat);
  requestAnimationFrame(() => kotakToast.classList.add("tampil"));
  clearTimeout(jedaToast);
  jedaToast = setTimeout(tutupToast, lama);
}
function tutupToast() {
  if (kotakToast) kotakToast.classList.remove("tampil");
}

/* ---------- dialog ---------- */

/** Dialog kecil. `isi(tutup)` mengembalikan anak-anaknya. Janjinya selesai dengan nilai yang diberikan ke tutup(). */
export function dialog(judul, buat, kelas = "") {
  return new Promise((selesai) => {
    const d = el("dialog", { class: `dialog ${kelas}`.trim(), "aria-label": judul });
    let hasil = null;
    const tutup = (nilai = null) => {
      hasil = nilai;
      d.close();
    };
    d.append(el("div", { class: "dialog-in" }, el("h2", {}, judul), buat(tutup)));
    d.addEventListener("close", () => {
      d.remove();
      selesai(hasil);
    });
    d.addEventListener("click", (e) => e.target === d && tutup());
    doc.body.append(d);
    d.showModal();
  });
}

export function yakin(judul, teks, tombol, bahaya = true) {
  return dialog(judul, (tutup) => [
    el("p", {}, teks),
    el("div", { class: "dialog-aksi" }, el("button", { type: "button", class: "btn", onclick: () => tutup(false) }, L("Cancel", "Batal")), el("button", { type: "button", class: `btn ${bahaya ? "btn-bahaya" : "btn-primary"}`, onclick: () => tutup(true) }, tombol)),
  ]);
}

export async function salin(teks) {
  try {
    await navigator.clipboard.writeText(teks);
    toast(L("Copied", "Tersalin"));
  } catch {
    toast(L("Couldn't copy. Select the text and copy it yourself.", "Gagal menyalin. Blok teksnya lalu salin sendiri."), { galat: true });
  }
}

/* ---------- formulir ---------- */

let urut = 0;

/** Satu kolom isian: label, input, petunjuk, dan tempat pesan galat. */
export function kolom({ nama, label, tipe = "text", nilai = "", petunjuk = "", ...atribut }) {
  const id = `k-${nama}-${++urut}`;
  const panjang = tipe === "textarea";
  const masukan = el(panjang ? "textarea" : "input", { id, name: nama, type: panjang ? null : tipe, value: nilai, "aria-describedby": `${id}-p`, ...atribut });
  const pesan = el("p", { class: "kolom-pesan", id: `${id}-p` }, petunjuk);
  const wadah = el("div", { class: "kolom" }, el("label", { for: id }, label), el("div", { class: "kolom-in" }, masukan), pesan);
  if (tipe === "password") {
    const tombol = el("button", { type: "button", class: "kolom-mata", "aria-label": L("Show password", "Tampilkan sandi"), "aria-pressed": "false" }, ikon("mata"));
    tombol.addEventListener("click", () => {
      const buka = masukan.type === "password";
      masukan.type = buka ? "text" : "password";
      tombol.setAttribute("aria-pressed", String(buka));
      tombol.setAttribute("aria-label", buka ? L("Hide password", "Sembunyikan sandi") : L("Show password", "Tampilkan sandi"));
      tombol.replaceChildren(ikon(buka ? "matatutup" : "mata"));
    });
    wadah.querySelector(".kolom-in").append(tombol);
  }
  const k = {
    wadah,
    masukan,
    galat(teks) {
      wadah.classList.toggle("salah", Boolean(teks));
      masukan.toggleAttribute("aria-invalid", Boolean(teks));
      pesan.textContent = teks || petunjuk;
    },
  };
  masukan.addEventListener("input", () => wadah.classList.contains("salah") && k.galat(""));
  return k;
}

/** Galat dari server ditaruh di kolom yang bersangkutan kalau ada. */
const KOLOM_GALAT = { nama: "nama", email: "email", terdaftar: "email", sandi_pendek: "sandi", sandi_pendek_kaisar: "sandi", sandi_panjang: "sandi", sandi_lemah: "sandi", sandi_lama: "lama", kode: "kode", setuju: "setuju" };

/**
 * Formulir dengan keadaan sibuk dan pesan galat. `kirim(nilai)` mengembalikan hasil api; `beres(data)` dipanggil
 * kalau berhasil.
 */
export function formulir({ kolom: daftar, tombol, kirim, beres, kelas = "", sela = [], petakan = {} }) {
  const umum = el("p", { class: "form-galat", role: "alert", hidden: true });
  const teks = el("span", {}, tombol);
  const t = el("button", { type: "submit", class: "btn btn-primary btn-kirim" }, teks);
  const f = el("form", { class: `form ${kelas}`.trim(), novalidate: true }, daftar.map((k) => k.wadah), sela, umum, t);
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (f.dataset.sibuk) return;
    for (const k of daftar) k.galat("");
    umum.hidden = true;
    const nilai = Object.fromEntries(daftar.map((k) => [k.masukan.name, k.masukan.type === "checkbox" ? k.masukan.checked : k.masukan.value]));
    f.dataset.sibuk = "1";
    t.setAttribute("aria-busy", "true");
    const r = await kirim(nilai);
    delete f.dataset.sibuk;
    t.removeAttribute("aria-busy");
    if (r.ok) return beres(r.data, nilai);
    const nama = petakan[r.galat] || KOLOM_GALAT[r.galat];
    const sasaran = daftar.find((k) => k.masukan.name === nama);
    if (sasaran) {
      sasaran.galat(pesanGalat(r.galat));
      sasaran.masukan.focus();
    } else {
      umum.textContent = pesanGalat(r.galat);
      umum.hidden = false;
    }
  });
  return f;
}
