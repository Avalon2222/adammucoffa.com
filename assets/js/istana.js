/*
 * Istana: dashboard milik kaisar. Berkas ini kerangkanya: gerbang, menu, rentang waktu, penyegaran berkala,
 * laci rincian, dan kotak perintah. Isi tiap ruangnya ada di istana-ruang.js.
 *
 * Halamannya sendiri tidak memuat data apa pun. Semua data datang dari /api/istana, yang menolak siapa pun
 * selain kaisar.
 */

import { L, el, ikon, siapa, lihat, avatar, toast, pesanGalat, keluar, simpanan, dialog, angka } from "./alat.js";
import { RUANG, julukan, tempatTeks } from "./istana-ruang.js";
import { lepas } from "./istana-grafik.js";

const akar = document.getElementById("istana");
const DETIK = 20;
const RENTANG = [
  ["hari", () => L("Today", "Hari ini")],
  ["7h", () => L("7 days", "7 hari")],
  ["30h", () => L("30 days", "30 hari")],
  ["90h", () => L("90 days", "90 hari")],
  ["tahun", () => L("12 months", "12 bulan")],
];

const S = {
  saya: null,
  ruang: null, // kunci ruang yang sedang terbuka
  rentang: simpanan.baca("am.rentang") || "30h",
  semua: simpanan.baca("am.semua") === "1",
  tampilan: null, // { perbarui(data) } dari ruang yang terbuka
  data: null,
  live: [],
  baru: 0, // obrolan yang masuk sejak Oracle terakhir dibuka
  terlihat: Number(simpanan.baca("am.oracle")) || Date.now(),
  kabarTerakhir: null,
};
if (!simpanan.baca("am.oracle")) simpanan.tulis("am.oracle", String(S.terlihat));

/* ---------- gerbang untuk yang bukan kaisar ---------- */

function gerbangTutup(r) {
  const tamu = r.ok && !r.data.pengguna;
  document.title = "Emperor · Adam Mucoffa";
  akar.replaceChildren(
    el("main", { class: "tertutup" },
      el("img", { src: "/assets/img/met-caracalla.webp", width: 505, height: 900, alt: "" }),
      el("h1", {}, r.ok ? L("The gates are closed.", "Gerbangnya tertutup.") : L("The gates are stuck.", "Gerbangnya macet.")),
      el("p", {}, !r.ok ? pesanGalat(r.galat) : tamu ? L("Only the Emperor passes. Log in to continue.", "Hanya Emperor yang boleh lewat. Masuk dulu untuk melanjutkan.") : L("This hall belongs to the Emperor. Your own account is this way.", "Ruang ini milik Emperor. Akun Anda ada di sebelah sini.")),
      el("div", { class: "cta" }, !r.ok ? el("button", { type: "button", class: "btn btn-primary", onclick: () => location.reload() }, L("Try again", "Coba lagi")) : tamu ? el("a", { class: "btn btn-primary", href: "/login?next=/emperor" }, L("Log in", "Masuk")) : el("a", { class: "btn btn-primary", href: "/account" }, L("My account", "Akun saya")), el("a", { class: "btn", href: "/" }, L("Back to the site", "Ke halaman depan"))),
    ),
  );
}

/** Sekali sesudah masuk: dua daun pintu terbuka. Ketukan di mana saja melewatinya. */
function bukaGerbang() {
  if (simpanan.baca("am.gerbang", sessionStorage) !== "1") return;
  simpanan.tulis("am.gerbang", null, sessionStorage);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const g = el("div", { class: "pintu", "aria-hidden": "true" }, el("i", {}), el("i", {}), el("p", {}, el("span", {}, "Ave,"), el("b", {}, "Imperator")));
  const selesai = () => g.remove();
  g.addEventListener("click", selesai);
  document.body.append(g);
  setTimeout(selesai, 2900);
}

/* ---------- kerangka ---------- */

const u = {}; // bagian kerangka yang berubah-ubah

function tombolRuang(k, kelas) {
  const r = RUANG[k];
  return el("a", { class: kelas, href: `#/${r.alamat}`, "data-ruang": k }, ikon(k), el("span", { class: "r-nama" }, r.nama), el("span", { class: "r-ket" }, r.arti()), k === "orakel" ? el("span", { class: "r-baru", hidden: true }) : null);
}

function bahasaTombol() {
  const satu = (k, n) => el("button", { type: "button", lang: k, title: n, "aria-pressed": String(document.documentElement.lang === k), onclick: () => document.querySelector(`.bahasa-asli [data-set-lang="${k}"]`).click() }, k.toUpperCase());
  return el("div", { class: "lang", role: "group", "aria-label": "Language / Bahasa" }, satu("en", "English"), satu("id", "Bahasa Indonesia"));
}

function kerangka() {
  const kunci = Object.keys(RUANG);
  u.judul = el("h1", {});
  u.arti = el("p", {});
  u.live = el("a", { class: "live", href: "#/census" });
  u.rentang = el("div", { class: "rentang", role: "group", "aria-label": L("Time range", "Rentang waktu") }, RENTANG.map(([k, n]) => el("button", { type: "button", "data-k": k, "aria-pressed": String(k === S.rentang), onclick: () => gantiRentang(k) }, n())));
  u.rentangPilih = el("select", { class: "rentang-pilih", "aria-label": L("Time range", "Rentang waktu"), onchange: (e) => gantiRentang(e.target.value) }, RENTANG.map(([k, n]) => el("option", { value: k, selected: k === S.rentang }, n())));
  u.isi = el("main", { class: "isi", id: "isi", tabindex: "-1" });
  const cari = el("button", { type: "button", class: "perintah-tombol", onclick: kotakPerintah, "aria-label": L("Search and commands", "Cari dan perintah") }, ikon("cari"), el("span", {}, L("Search", "Cari")), el("kbd", {}, /mac|iphone|ipad/i.test(navigator.platform) ? "⌘K" : "Ctrl K"));
  akar.replaceChildren(
    el("aside", { class: "rel" },
      el("a", { class: "rel-merek", href: "/", title: L("Back to the site", "Ke halaman depan") }, el("span", { class: "rel-tanda" }, "AM"), el("span", {}, el("b", {}, "Adam Mucoffa"), el("small", {}, "adammucoffa.com"))),
      el("nav", { "aria-label": L("Halls", "Ruang") }, kunci.map((k) => tombolRuang(k, "rel-item"))),
      el("div", { class: "rel-bawah" }, bahasaTombol(), el("div", { class: "rel-saya" }, avatar(S.saya), el("div", {}, el("b", {}, S.saya.nama), el("span", {}, "Emperor")), el("button", { type: "button", class: "tombol-ikon", onclick: keluar, "aria-label": L("Log out", "Keluar"), title: L("Log out", "Keluar") }, ikon("keluar")))),
    ),
    el("div", { class: "aula" },
      el("header", { class: "aula-atas" }, el("div", { class: "aula-judul" }, u.judul, u.arti), u.live, u.rentang, u.rentangPilih, cari),
      u.isi,
    ),
    el("nav", { class: "bawah", "aria-label": L("Halls", "Ruang") }, ["forum", "sensus", "orakel", "provinsi"].map((k) => tombolRuang(k, "bawah-item")), el("button", { type: "button", class: "bawah-item", "data-lagi": "", onclick: menuLagi }, ikon("lagi"), el("span", { class: "r-nama" }, L("More", "Lainnya")))),
  );
  tulisLive();
  tulisBaru();
}

function menuLagi() {
  dialog(L("More halls", "Ruang lainnya"), (tutup) => [
    el("nav", { class: "lagi", onclick: (e) => e.target.closest("a") && tutup() }, ["penaklukan", "warga", "takhta"].map((k) => tombolRuang(k, "rel-item"))),
    el("div", { class: "lagi-bawah" }, bahasaTombol(), el("a", { class: "btn btn-kecil", href: "/" }, ikon("rumah"), L("Site", "Situs")), el("button", { type: "button", class: "btn btn-kecil", onclick: keluar }, ikon("keluar"), L("Log out", "Keluar"))),
  ], "laci-bawah");
}

/* ---------- pindah ruang dan memuat data ---------- */

const alamatKe = (a) => Object.keys(RUANG).find((k) => RUANG[k].alamat === a) || "forum";

function daruratGalat(r) {
  if (r.status === 401 || r.status === 403) {
    S.saya = null;
    simpanan.tulis("am.masuk", null);
    siapa().then(gerbangTutup);
    return true;
  }
  return false;
}

let nomor = 0;
async function muat(diam = false) {
  const r = RUANG[S.ruang];
  const ini = ++nomor;
  if (!diam) u.isi.setAttribute("aria-busy", "true");
  const h = await lihat({ lihat: r.data, rentang: S.rentang, ...(S.semua ? { semua: "1" } : {}), ...(r.tanya ? r.tanya() : {}) });
  if (ini !== nomor || !S.saya) return;
  u.isi.removeAttribute("aria-busy");
  if (!h.ok) {
    if (daruratGalat(h)) return;
    if (!S.data) u.isi.replaceChildren(el("div", { class: "kosong-ruang" }, el("p", {}, pesanGalat(h.galat)), el("button", { type: "button", class: "btn", onclick: () => pasang() }, L("Try again", "Coba lagi"))));
    else if (!diam) toast(pesanGalat(h.galat), { galat: true });
    return;
  }
  S.data = h.data;
  if (!S.tampilan) bangun();
  S.tampilan.perbarui(h.data);
}

const ctx = {
  S,
  muat,
  laci,
  tutupLaci,
  buka: (ruang, lanjutan) => {
    S.lanjutan = lanjutan || null;
    const tujuan = `#/${RUANG[ruang].alamat}`;
    if (location.hash === tujuan) pasang();
    else location.hash = tujuan;
  },
  satuan: () => (S.rentang === "hari" ? "jam" : S.rentang === "tahun" ? "minggu" : "hari"),
  sayaBerubah(baru) {
    S.saya = baru;
    const lama = S.data;
    kerangka();
    tandai();
    S.tampilan = null;
    S.data = lama;
    bangun();
    S.tampilan.perbarui(lama);
  },
  setSemua(ya) {
    S.semua = ya;
    simpanan.tulis("am.semua", ya ? "1" : null);
    muat();
  },
};

function bangun() {
  u.isi.replaceChildren();
  S.tampilan = RUANG[S.ruang].bangun(u.isi, ctx);
}

function tandai() {
  const r = RUANG[S.ruang];
  u.judul.textContent = r.nama;
  u.arti.textContent = r.arti();
  document.title = `${S.baru ? `(${S.baru}) ` : ""}${r.nama} · Emperor`;
  for (const a of akar.querySelectorAll("[data-ruang]")) a.toggleAttribute("aria-current", a.dataset.ruang === S.ruang);
  const lagi = akar.querySelector("[data-lagi]");
  lagi.toggleAttribute("aria-current", ["penaklukan", "warga", "takhta"].includes(S.ruang));
  const berwaktu = !r.tanpaRentang;
  u.rentang.hidden = !berwaktu;
  u.rentangPilih.hidden = !berwaktu;
}

function pasang() {
  const k = alamatKe(location.hash.replace(/^#\/?/, "").split("/")[0]);
  const pindah = k !== S.ruang;
  S.ruang = k;
  S.tampilan = null;
  S.data = null;
  tutupLaci();
  lepas();
  if (k === "orakel") {
    S.batasBaru = S.terlihat;
    S.terlihat = Date.now();
    simpanan.tulis("am.oracle", String(S.terlihat));
    S.baru = 0;
    tulisBaru();
  }
  tandai();
  u.isi.classList.remove("datang");
  u.isi.replaceChildren(el("div", { class: "memuat", "aria-hidden": "true" }, el("i", {}), el("i", {}), el("i", {}), el("i", {})));
  void u.isi.offsetWidth;
  u.isi.classList.add("datang");
  if (pindah) scrollTo({ top: 0, behavior: "instant" });
  return muat();
}

function gantiRentang(k) {
  S.rentang = k;
  simpanan.tulis("am.rentang", k);
  for (const b of u.rentang.children) b.setAttribute("aria-pressed", String(b.dataset.k === k));
  u.rentangPilih.value = k;
  muat();
}

/* ---------- denyut: siapa yang ada sekarang, dan kabar yang baru masuk ---------- */

function tulisLive() {
  const n = S.live.length;
  u.live.classList.toggle("ada", n > 0);
  u.live.replaceChildren(el("i", {}), el("span", {}, n ? L(`${angka(n)} here now`, `${angka(n)} sedang di sini`) : L("No one right now", "Sedang sepi")));
  u.live.title = S.live.map((l) => `${julukan(l.kode)}, ${tempatTeks(l)}`).join("\n");
}
function tulisBaru() {
  for (const b of akar.querySelectorAll(".r-baru")) {
    b.hidden = !S.baru;
    b.textContent = S.baru > 9 ? "9+" : String(S.baru);
  }
  if (S.ruang) document.title = `${S.baru ? `(${S.baru}) ` : ""}${RUANG[S.ruang].nama} · Emperor`;
}

async function denyut() {
  if (!S.saya || document.hidden) return;
  const r = await lihat({ lihat: "denyut" });
  if (!r.ok) return void daruratGalat(r);
  S.live = r.data.live;
  tulisLive();
  const terbaru = r.data.kabar[0] ? r.data.kabar[0].pada : "";
  if (S.kabarTerakhir !== null) {
    const segar = r.data.kabar.filter((k) => k.pada > S.kabarTerakhir);
    const tanya = segar.filter((k) => k.jenis === "tanya");
    const warga = segar.find((k) => k.jenis === "warga");
    if (tanya.length) {
      if (S.ruang !== "orakel") S.baru += tanya.length;
      tulisBaru();
      toast(`${L("New question", "Pertanyaan baru")}: ${tanya[0].label}`, { lama: 7000, aksi: { teks: L("Read", "Baca"), klik: () => ctx.buka("orakel", { percakapan: tanya[0].tautan }) } });
    } else if (warga) toast(L(`${warga.akun} just became a citizen.`, `${warga.akun} baru saja jadi warga.`), { lama: 7000, aksi: { teks: L("Meet them", "Lihat"), klik: () => ctx.buka("warga") } });
  }
  S.kabarTerakhir = terbaru || S.kabarTerakhir || "";
}

/* ---------- laci rincian: dari kanan di laptop, dari bawah di HP ---------- */

let laciKini = null;
function laci(judul, isi) {
  tutupLaci();
  const d = el("dialog", { class: "laci", "aria-label": judul });
  const badan = el("div", { class: "laci-isi" }, isi);
  d.append(el("header", { class: "laci-atas" }, el("h2", {}, judul), el("button", { type: "button", class: "tombol-ikon", onclick: () => d.close(), "aria-label": L("Close", "Tutup") }, ikon("tutup"))), badan);
  d.addEventListener("click", (e) => e.target === d && d.close());
  d.addEventListener("close", () => {
    d.remove();
    if (laciKini === d) laciKini = null;
  });
  document.body.append(d);
  d.showModal();
  laciKini = d;
  return badan;
}
function tutupLaci() {
  if (laciKini) laciKini.close();
}

/* ---------- kotak perintah ---------- */

function kotakPerintah() {
  if (document.querySelector("dialog.perintah")) return;
  dialog(L("Search and commands", "Cari dan perintah"), (tutup) => {
    const pergi = (k) => () => (tutup(), ctx.buka(k));
    const tetap = [
      ...Object.entries(RUANG).map(([k, r]) => ({ teks: r.nama, ket: r.arti(), ikon: k, jalan: pergi(k) })),
      ...RENTANG.map(([k, n]) => ({ teks: n(), ket: L("Time range", "Rentang waktu"), ikon: "segar", jalan: () => (tutup(), gantiRentang(k)) })),
      { teks: L("Open the site", "Buka situsnya"), ket: "adammucoffa.com", ikon: "luar", jalan: () => window.open("/", "_blank", "noopener") },
      { teks: L("Log out", "Keluar"), ket: "", ikon: "keluar", jalan: keluar },
    ];
    const daftar = el("ul", { class: "perintah-daftar" });
    const masukan = el("input", { class: "isian", type: "search", placeholder: L("A hall, a time range, or words from a chat", "Nama ruang, rentang waktu, atau kata dari obrolan"), "aria-label": L("Search", "Cari"), autocomplete: "off" });
    let hasil = [];
    let pilih = 0;
    const tulis = () => {
      const q = masukan.value.trim().toLowerCase();
      hasil = tetap.filter((t) => !q || `${t.teks} ${t.ket}`.toLowerCase().includes(q));
      if (q) hasil.push({ teks: L(`Search chats for “${masukan.value.trim()}”`, `Cari “${masukan.value.trim()}” di obrolan`), ket: "Oracle", ikon: "orakel", jalan: () => (tutup(), ctx.buka("orakel", { cari: masukan.value.trim() })) }, { teks: L(`Search visitors for “${masukan.value.trim()}”`, `Cari “${masukan.value.trim()}” di pengunjung`), ket: "Census", ikon: "sensus", jalan: () => (tutup(), ctx.buka("sensus", { cari: masukan.value.trim() })) });
      pilih = Math.min(pilih, hasil.length - 1);
      daftar.replaceChildren(...hasil.map((h, i) => el("li", {}, el("button", { type: "button", class: i === pilih ? "pilih" : "", onclick: h.jalan }, ikon(h.ikon), el("span", {}, h.teks), el("small", {}, h.ket)))));
      daftar.children[pilih]?.scrollIntoView({ block: "nearest" });
    };
    masukan.addEventListener("input", () => ((pilih = 0), tulis()));
    masukan.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        pilih = (pilih + (e.key === "ArrowDown" ? 1 : hasil.length - 1)) % hasil.length;
        tulis();
      } else if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        hasil[pilih]?.jalan();
      }
    });
    tulis();
    return [masukan, daftar];
  }, "perintah");
}

/* ---------- mulai ---------- */

async function mulai() {
  const r = await siapa();
  if (!r.ok || !r.data.pengguna || r.data.pengguna.peran !== "emperor") {
    gerbangTutup(r);
    document.addEventListener("am:lang", () => gerbangTutup(r));
    return;
  }
  S.saya = r.data.pengguna;
  simpanan.tulis("am.abaikan", "1");
  bukaGerbang();
  kerangka();
  await pasang();
  denyut();
  setInterval(denyut, DETIK * 1000);
  setInterval(() => !document.hidden && S.tampilan && !RUANG[S.ruang].diam && muat(true), DETIK * 1500);
  addEventListener("hashchange", pasang);
  document.addEventListener("visibilitychange", () => !document.hidden && (denyut(), S.tampilan && !RUANG[S.ruang].diam && muat(true)));
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (S.saya) kotakPerintah();
    }
  });
  document.addEventListener("am:lang", () => {
    if (!S.saya) return;
    document.querySelector("dialog[open]")?.close();
    kerangka();
    tandai();
    S.tampilan = null;
    if (!S.data) return;
    bangun();
    S.tampilan.perbarui(S.data);
  });
}

mulai();
