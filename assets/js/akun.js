/*
 * Halaman akun: /login, /register, /account, dan /key (tautan sekali pakai). Halaman mana yang sedang dibuka
 * dibaca dari data-halaman di <body>.
 */

import { L, el, ikon, akunTab, akun, siapa, simpanan, kolom, formulir, pesanGalat, avatar, tanggal } from "./alat.js";
import { panelProfil, panelSandi, panelDuaLangkah, panelPerangkat, panelObrolan, panelHapus } from "./panel-akun.js";

const halaman = document.body.dataset.halaman;
const wadah = document.getElementById("isi");

/** Hanya alamat di situs ini sendiri. */
function tujuan(pengguna) {
  const t = new URLSearchParams(location.search).get("next") || "";
  const bawaan = pengguna.peran === "emperor" ? "/emperor" : "/account";
  if (!/^\/[a-z]*$/.test(t)) return bawaan;
  return t === "/emperor" && pengguna.peran !== "emperor" ? "/account" : t;
}

function masukkan(pengguna) {
  simpanan.tulis("am.masuk", "1");
  if (pengguna.peran === "emperor") {
    simpanan.tulis("am.abaikan", "1"); // kunjungan pemilik tidak pernah ikut dihitung
    simpanan.tulis("am.gerbang", "1", sessionStorage); // istana memutar pembukaan gerbangnya sekali
  }
  document.body.classList.add("pergi");
  setTimeout(() => location.replace(tujuan(pengguna)), 260);
}

const kepala = (judul, sub) => el("header", { class: "gerbang-kepala" }, el("h1", {}, judul), sub ? el("p", {}, sub) : null);
const email = (nilai = "") => kolom({ nama: "email", label: "Email", tipe: "email", nilai, autocomplete: "username", inputmode: "email", autocapitalize: "none", spellcheck: "false", required: true });

/** Sudah punya isian saat bahasanya diganti? Jangan hilangkan. */
function jagaIsian(buat) {
  const lama = Object.fromEntries([...wadah.querySelectorAll("input[name]")].map((i) => [i.name, i.type === "checkbox" ? i.checked : i.value]));
  wadah.replaceChildren(...[buat()].flat());
  for (const i of wadah.querySelectorAll("input[name]")) if (lama[i.name] !== undefined) i.type === "checkbox" ? (i.checked = lama[i.name]) : (i.value = lama[i.name]);
}

/* ---------- masuk ---------- */

let tiket = null;

const halamanMasuk = () =>
  tiket
    ? [
        kepala(L("One more step.", "Satu langkah lagi."), L("Open your authenticator app and type the six digits.", "Buka aplikasi autentikator, lalu ketik enam angkanya.")),
        formulir({
          kolom: [kolom({ nama: "kode", label: L("Six-digit code", "Kode enam angka"), inputmode: "numeric", autocomplete: "one-time-code", maxlength: 7 })],
          tombol: L("Enter", "Masuk"),
          kirim: (n) => akunTab("kode", { ...n, tiket }),
          beres: (d) => masukkan(d.pengguna),
        }),
        el("p", { class: "gerbang-lain" }, el("button", { type: "button", class: "tautan", onclick: () => ((tiket = null), gambar()) }, L("Start over", "Ulangi dari awal"))),
      ]
    : [
        kepala(L("Enter the gates.", "Masuk lewat gerbang."), L("Log in to your account.", "Masuk ke akun Anda.")),
        formulir({
          kolom: [email(), kolom({ nama: "sandi", label: L("Password", "Sandi"), tipe: "password", autocomplete: "current-password", required: true })],
          tombol: L("Log in", "Masuk"),
          kirim: (n) => akunTab("masuk", n),
          beres: (d) => (d.tiket ? mintaKode(d.tiket) : masukkan(d.pengguna)),
        }),
        el("p", { class: "gerbang-lain" }, L("No account yet? ", "Belum punya akun? "), el("a", { href: "/register" }, L("Register", "Daftar"))),
        el("p", { class: "gerbang-kecil" }, L("Forgot your password? Email ", "Lupa sandi? Email "), el("a", { href: "mailto:adammucoffa@gmail.com?subject=Password%20reset" }, "adammucoffa@gmail.com"), L(" and you'll get a reset link.", ", nanti Anda dikirimi tautan untuk sandi baru.")),
      ];

function mintaKode(t) {
  tiket = t;
  gambar();
  wadah.querySelector("input").focus();
}

/* ---------- daftar ---------- */

function kotakSetuju() {
  const masukan = el("input", { type: "checkbox", name: "setuju", id: "setuju" });
  const pesan = el("p", { class: "kolom-pesan" });
  const isi = el("div", { class: "kolom kolom-cek" }, el("label", { for: "setuju" }, masukan, el("span", {}, L("I agree to the ", "Saya setuju dengan "), el("a", { href: "/privacy", target: "_blank" }, L("privacy notes", "catatan privasi")), ".")), pesan);
  const k = { wadah: isi, masukan, galat: (t) => ((pesan.textContent = t || ""), isi.classList.toggle("salah", Boolean(t))) };
  masukan.addEventListener("change", () => k.galat(""));
  return k;
}

const halamanDaftar = () => [
  kepala(L("Become a citizen.", "Jadi warga."), L("Keep your conversations with the Concierge, on any device.", "Obrolan Anda dengan Concierge tersimpan, di perangkat mana pun.")),
  formulir({
    kolom: [
      kolom({ nama: "nama", label: L("Name", "Nama"), autocomplete: "name", maxlength: 80, required: true }),
      email(),
      kolom({ nama: "sandi", label: L("Password", "Sandi"), tipe: "password", autocomplete: "new-password", petunjuk: L("At least 8 characters.", "Minimal 8 karakter."), required: true }),
      kotakSetuju(),
    ],
    // kolom jebakan untuk bot; manusia tidak pernah melihatnya
    sela: [el("div", { class: "jebakan", "aria-hidden": "true" }, el("label", { for: "situs" }, "Website"), el("input", { id: "situs", type: "text", tabindex: "-1", autocomplete: "off" }))],
    tombol: L("Create account", "Buat akun"),
    kirim: (n) => akunTab("daftar", { ...n, situs: document.getElementById("situs").value }),
    beres: (d) => masukkan(d.pengguna),
  }),
  el("p", { class: "gerbang-lain" }, L("Already have one? ", "Sudah punya akun? "), el("a", { href: "/login" }, L("Log in", "Masuk"))),
];

/* ---------- tautan sekali pakai: tahta atau sandi baru ---------- */

const kunci = /^#(throne|password)=([\w-]{16,100})$/.exec(location.hash);
let pemilik = null;
let galatKunci = kunci ? null : "tautan";

function halamanKunci() {
  if (galatKunci)
    return [
      kepala(L("This key no longer turns.", "Kunci ini sudah tidak berlaku."), pesanGalat(galatKunci)),
      el("a", { class: "btn btn-primary", href: "/login" }, L("Go to login", "Ke halaman masuk")),
    ];
  if (!pemilik) return [kepala(L("Checking the key…", "Memeriksa kunci…"))];
  const tahta = kunci[1] === "throne";
  const isian = [kolom({ nama: "sandi", label: L("New password", "Sandi baru"), tipe: "password", autocomplete: "new-password", petunjuk: tahta ? L("At least 12 characters. Let your browser save it.", "Minimal 12 karakter. Simpan di browser supaya tidak lupa.") : L("At least 8 characters.", "Minimal 8 karakter."), required: true })];
  if (tahta) isian.unshift(kolom({ nama: "nama", label: L("Name", "Nama"), nilai: pemilik.nama, autocomplete: "name", maxlength: 80 }));
  return [
    tahta ? kepala(L("The throne is yours.", "Takhta ini milik Anda."), L("Choose the password that opens the Emperor's dashboard.", "Buat sandi yang membuka dashboard Emperor.")) : kepala(L(`Welcome back, ${pemilik.nama.split(" ")[0]}.`, `Selamat datang lagi, ${pemilik.nama.split(" ")[0]}.`), L("Choose a new password.", "Buat sandi baru.")),
    formulir({
      kolom: isian,
      sela: [el("p", { class: "gerbang-akun" }, ikon("warga"), pemilik.email, el("input", { type: "text", autocomplete: "username", value: pemilik.email, class: "sr", tabindex: "-1", "aria-hidden": "true", readonly: true }))],
      tombol: tahta ? L("Take the throne", "Duduki takhta") : L("Save and log in", "Simpan lalu masuk"),
      kirim: (n) => akunTab("tautan_pakai", { ...n, jenis: tahta ? "tahta" : "sandi", token: kunci[2] }),
      beres: (d) => {
        history.replaceState(null, "", location.pathname);
        if (d.tiket) location.replace("/login");
        else masukkan(d.pengguna);
      },
    }),
  ];
}

async function periksaKunci() {
  if (!kunci) return;
  const r = await akun("tautan_cek", { jenis: kunci[1] === "throne" ? "tahta" : "sandi", token: kunci[2] });
  if (r.ok) pemilik = r.data;
  else galatKunci = r.galat;
  gambar();
}

/* ---------- akun ---------- */

let saya = null;

function halamanAkun() {
  if (!saya) return [];
  const berubah = (baru) => {
    saya = baru;
    document.dispatchEvent(new CustomEvent("am:pengguna", { detail: baru }));
    gambar();
  };
  const kaisar = saya.peran === "emperor";
  return [
    el("header", { class: "akun-kepala" }, avatar(saya, "besar"), el("div", {}, el("p", { class: "eyebrow" }, kaisar ? "Emperor" : L("Citizen", "Warga")), el("h1", {}, saya.nama), el("p", { class: "redup" }, [saya.kota, `${L("since", "sejak")} ${tanggal(saya.dibuat, { month: "long", year: "numeric" })}`].filter(Boolean).join(" · "))), kaisar ? el("a", { class: "btn btn-primary", href: "/emperor" }, ikon("takhta"), L("Open the dashboard", "Buka dashboard")) : null),
    el("div", { class: "akun-kisi" }, el("div", {}, panelProfil(saya, berubah), panelObrolan()), el("div", {}, panelSandi(saya), panelDuaLangkah(saya, berubah), panelPerangkat(), kaisar ? null : panelHapus())),
  ];
}

/* ---------- mulai ---------- */

const HALAMAN = { login: halamanMasuk, register: halamanDaftar, key: halamanKunci, account: halamanAkun };
const gambar = () => jagaIsian(HALAMAN[halaman]);

async function mulai() {
  document.addEventListener("am:lang", gambar);
  if (halaman !== "account") gambar();
  if (halaman === "key") return periksaKunci();
  const r = await siapa();
  if (halaman === "account") {
    if (r.ok && !r.data.pengguna) return location.replace("/login?next=/account");
    if (!r.ok) return wadah.replaceChildren(kepala(L("The gates are stuck.", "Gerbangnya macet."), pesanGalat(r.galat)));
    saya = r.data.pengguna;
    gambar();
  } else if (r.ok && r.data.pengguna) location.replace(tujuan(r.data.pengguna));
  else if (matchMedia("(hover: hover)").matches) wadah.querySelector("input")?.focus({ preventScroll: true });
}

mulai();
