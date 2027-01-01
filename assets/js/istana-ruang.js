/*
 * Tujuh ruang istana. Tiap ruang punya bangun(induk, ctx), yang membuat kartunya sekali, lalu mengembalikan
 * perbarui(data), yang hanya menggambar ulang kartu yang angkanya berubah. Jadi penyegaran berkala tidak pernah
 * menutup yang sedang dibuka atau menghapus yang sedang diketik.
 */

import { L, el, svg, ikon, lihat, tindak, avatar, toast, yakin, dialog, salin, simpanan, angka, tanggal, jam, kapan, durasi, pesanGalat, lokal } from "./alat.js";
import { garis, kolomWaktu, batang, tiang, mosaik, peta, hampa, namaNegara, namaTitik } from "./istana-grafik.js";
import { panel, panelProfil, panelSandi, panelDuaLangkah, panelPerangkat } from "./panel-akun.js";

/* ---------- nama untuk pengunjung tanpa nama ---------- */

const DEPAN = ["Marcus", "Lucius", "Gaius", "Titus", "Quintus", "Aulus", "Publius", "Gnaeus", "Decimus", "Julia", "Livia", "Claudia", "Aurelia", "Cornelia", "Flavia", "Octavia", "Valeria", "Sabina", "Tullia", "Domitia", "Servius", "Spurius", "Aelia", "Drusilla"];
const BELAKANG = ["Aquila", "Corvus", "Silvanus", "Fabricius", "Viator", "Nauta", "Scriba", "Severus", "Felix", "Magnus", "Priscus", "Rufus", "Celer", "Varro", "Cato", "Crispus", "Lentulus", "Mercator", "Falco", "Leo", "Lupus", "Ursus", "Maritimus", "Peregrinus", "Sagitta", "Vesper", "Aurora", "Borealis", "Castor", "Pollux", "Sapiens", "Audax"];
/** Selalu sama untuk kode yang sama. */
export function julukan(kode) {
  let a = 7;
  for (const h of kode) a = (a * 31 + h.charCodeAt(0)) >>> 0;
  return `${DEPAN[a % DEPAN.length]} ${BELAKANG[Math.floor(a / DEPAN.length) % BELAKANG.length]}`;
}
const namaOrang = (o) => o.akun || julukan(o.kode);
export const tempatTeks = (o) => [o.kota, o.negara && namaNegara(o.negara)].filter(Boolean).join(", ") || L("place unknown", "tempat tidak diketahui");
const gawai = (p) => ({ phone: L("Phone", "HP"), tablet: "Tablet", desktop: L("Computer", "Komputer") })[p] || p;
const sumberTeks = (s) => (s === "Direct" ? L("Typed or saved link", "Langsung") : s);
const bagianTeks = (b) => ({ tiba: L("Arrived", "Tiba"), method: L("Method", "Metode"), work: L("Work", "Karya"), standard: L("Standard", "Standar"), "open-source": "Open source", contact: L("Contact", "Kontak") })[b] || b;
const koin = (o) => avatar({ nama: namaOrang(o) });

/* ---------- kartu ---------- */

function kartu(induk, judul, { kelas = "", ket = "", aksi = null } = {}) {
  const isi = el("div", { class: "kartu-isi" });
  const wadah = el("section", { class: `kartu ${kelas}`.trim() }, judul ? el("header", { class: "kartu-kepala" }, el("div", {}, el("h2", {}, judul), ket ? el("p", {}, ket) : null), aksi) : null, isi);
  induk.append(wadah);
  let sidik = null;
  return {
    wadah,
    isi,
    /** Gambar ulang hanya kalau datanya berubah. */
    set(data, gambar) {
      const s = JSON.stringify(data) ?? "";
      if (s === sidik) return;
      sidik = s;
      isi.replaceChildren(...[gambar(data)].flat().filter(Boolean));
    },
  };
}

const kisi = (induk, kelas) => {
  const k = el("div", { class: `kisi ${kelas || ""}`.trim() });
  induk.append(k);
  return k;
};
const keRuang = (ctx, ruang, teks) => el("button", { type: "button", class: "kartu-tautan", onclick: () => ctx.buka(ruang) }, teks, ikon("panah"));

/** Naik atau turun dibanding rentang sebelumnya, ditulis dengan kata dan tanda, bukan warna saja. */
function beda(ini, lalu, rentang) {
  const acuan = rentang === "hari" ? L("yesterday by now", "kemarin jam ini") : L("last period", "periode lalu");
  if (!lalu) return el("span", { class: "beda" }, ini ? L("nothing to compare yet", "belum ada pembanding") : L("waiting for the first", "menunggu yang pertama"));
  const p = Math.round(((ini - lalu) / lalu) * 100);
  return el("span", { class: `beda ${p > 0 ? "naik" : p < 0 ? "turun" : ""}` }, el("b", {}, p > 0 ? `↑ ${angka(p)}%` : p < 0 ? `↓ ${angka(-p)}%` : "= 0%"), ` ${L("vs", "dari")} ${acuan}`);
}

function keping(nama, nilai, bawah, klik) {
  const isi = [el("span", { class: "k-nama" }, nama), el("strong", {}, nilai), bawah];
  return klik ? el("button", { type: "button", class: "keping", onclick: klik }, isi) : el("div", { class: "keping" }, isi);
}

const tombolTabel = (buat) => el("button", { type: "button", class: "kartu-tautan", onclick: () => dialog(L("The numbers", "Angkanya"), () => el("div", { class: "tabel-gulir" }, buat())) }, L("Table", "Tabel"));
const tabel = (kepala, baris) => el("table", {}, el("thead", {}, el("tr", {}, kepala.map((k) => el("th", {}, k)))), el("tbody", {}, baris.map((b) => el("tr", {}, b.map((x) => el("td", {}, x))))));

/* ---------- kabar ---------- */

const KABAR = {
  datang: { ikon: "sensus", teks: (k) => [el("b", {}, namaOrang(k)), k.label === "Direct" ? L(" came straight to the site", " langsung membuka situsnya") : L(` arrived from ${k.label}`, ` datang dari ${k.label}`)] },
  proyek: { ikon: "penaklukan", teks: (k) => [el("b", {}, namaOrang(k)), L(" opened ", " membuka "), el("b", {}, k.label)] },
  kode: { ikon: "penaklukan", teks: (k) => [el("b", {}, namaOrang(k)), L(" read the code of ", " melihat kode "), el("b", {}, k.label)] },
  kontak: { ikon: "api", teks: (k) => [el("b", {}, namaOrang(k)), L(" clicked your contact: ", " mengklik kontak Anda: "), el("b", {}, k.label)] },
  pr: { ikon: "luar", teks: (k) => [el("b", {}, namaOrang(k)), L(" opened a pull request: ", " membuka pull request: "), k.label] },
  github: { ikon: "luar", teks: (k) => [el("b", {}, namaOrang(k)), L(" went to your GitHub", " pergi ke GitHub Anda")] },
  tanya: { ikon: "orakel", teks: (k) => [el("b", {}, k.kode || k.akun ? namaOrang(k) : L("Someone", "Seseorang")), L(" asked: ", " bertanya: "), `“${k.label}”`] },
  warga: { ikon: "warga", teks: (k) => [el("b", {}, k.akun), L(" became a citizen", " jadi warga")] },
};
function daftarKabar(daftar, ctx) {
  if (!daftar.length) return hampa(L("News will appear here as soon as someone visits.", "Kabar muncul di sini begitu ada yang berkunjung."));
  return el("ul", { class: "kabar" }, daftar.map((k) => {
    const j = KABAR[k.jenis];
    const klik = k.jenis === "tanya" ? () => bukaObrolan(ctx, { id: k.tautan, kode: k.kode, akun: k.akun }) : k.kode ? () => bukaJejak(ctx, k.kode) : () => ctx.buka("warga");
    return el("li", {}, el("button", { type: "button", onclick: klik }, el("i", { "data-jenis": k.jenis }, ikon(j.ikon)), el("span", { class: "kabar-teks" }, j.teks(k)), el("time", { datetime: k.pada }, kapan(k.pada), k.negara ? ` · ${k.kota || namaNegara(k.negara)}` : "")));
  }));
}

/* ---------- laci: perjalanan satu pengunjung ---------- */

const LANGKAH = {
  buka: (l) => [L("Opened ", "Membuka "), l.label === "/" ? L("the front page", "halaman depan") : l.label, l.perujuk ? ` ${L("from", "dari")} ${l.perujuk}` : ""],
  bagian: (l) => [L("Read ", "Membaca bagian "), bagianTeks(l.label)],
  proyek: (l) => [L("Opened the demo of ", "Membuka demo "), el("b", {}, l.label)],
  kode: (l) => [L("Read the code of ", "Melihat kode "), el("b", {}, l.label)],
  kontak: (l) => [L("Clicked contact: ", "Mengklik kontak: "), el("b", {}, l.label)],
  obrolan: () => [L("Started a chat with the Concierge", "Mulai mengobrol dengan Concierge")],
  tanya: (l) => [L("Asked: ", "Bertanya: "), `“${l.label}”`],
  bahasa: (l) => [L("Switched to ", "Ganti ke "), l.label === "id" ? L("Indonesian", "bahasa Indonesia") : L("English", "bahasa Inggris")],
  pr: (l) => [L("Opened pull request ", "Membuka pull request "), l.label],
  github: () => [L("Went to GitHub", "Pergi ke GitHub")],
  daftar: () => [L("Went to register", "Menuju pendaftaran")],
};

export async function bukaJejak(ctx, kode) {
  const isi = ctx.laci(julukan(kode), el("p", { class: "redup" }, L("Loading…", "Memuat…")));
  const r = await lihat({ lihat: "jejak", kode });
  if (!r.ok) return isi.replaceChildren(hampa(pesanGalat(r.galat)));
  const o = r.data;
  const fakta = [
    [L("Place", "Tempat"), tempatTeks(o)],
    [L("Came from", "Datang dari"), sumberTeks(o.sumber)],
    o.kampanye && [L("Campaign", "Kampanye"), o.kampanye],
    [L("Device", "Perangkat"), [gawai(o.perangkat), o.peramban, o.sistem, o.lebar && `${o.lebar} px`].filter(Boolean).join(" · ")],
    [L("Language", "Bahasa"), o.bahasa === "id" ? "Indonesia" : "English"],
    [L("Time reading", "Lama membaca"), durasi(o.durasi)],
    [L("Scrolled", "Gulir"), `${o.gulir}%`],
  ].filter(Boolean);
  isi.replaceChildren(...[
    el("div", { class: "jejak-orang" }, koin(o), el("div", {}, el("b", {}, namaOrang(o)), el("span", {}, o.email || L("No account. The name is made up from a one-day code.", "Tanpa akun. Namanya dikarang dari kode yang berlaku sehari.")))),
    el("dl", { class: "fakta" }, fakta.map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))),
    el("h3", {}, L("The journey", "Perjalanannya")),
    el("ol", { class: "jejak" }, o.langkah.map((l) => el("li", { "data-jenis": l.jenis }, el("time", { datetime: l.pada }, jam(l.pada)), el("span", {}, (LANGKAH[l.jenis] || (() => [l.jenis]))(l)), l.percakapan ? el("button", { type: "button", class: "tautan", onclick: () => bukaObrolan(ctx, { id: l.percakapan, kode, akun: o.akun }) }, L("Read the chat", "Baca obrolannya")) : null))),
  ]);
}

/* ---------- laci: satu obrolan dengan Concierge ---------- */

/** Jawaban asisten berupa Markdown sederhana: cukup tebal, daftar, dan tautan. */
function jawaban(teks) {
  const sisip = (t) => t.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https:\/\/[^\s)]+\)|https:\/\/[^\s<>()\]]+[^\s<>()\].,!?;:'"])/g).filter(Boolean).map((b) => {
    if (b.startsWith("**") && b.endsWith("**") && b.length > 4) return el("strong", {}, b.slice(2, -2));
    const m = /^\[([^\]]+)\]\((https:\/\/[^\s)]+)\)$/.exec(b);
    if (m || b.startsWith("https://")) return el("a", { href: m ? m[2] : b, target: "_blank", rel: "noopener" }, m ? m[1] : b.replace("https://", ""));
    return b;
  });
  return teks.split("\n").filter((b) => b.trim()).map((b) => el("p", { class: /^\s*([-*•]|\d+[.)])\s/.test(b) ? "butir" : "" }, sisip(b.replace(/^\s*[-*•]\s+/, ""))));
}

export async function bukaObrolan(ctx, o) {
  const judul = o.kaisar ? L("Your own chat", "Obrolan Anda sendiri") : o.akun || (o.kode ? julukan(o.kode) : L("Visitor", "Pengunjung"));
  const isi = ctx.laci(judul, el("p", { class: "redup" }, L("Loading…", "Memuat…")));
  const r = await lihat({ lihat: "transkrip", id: o.id });
  if (!r.ok || !r.data.length) return isi.replaceChildren(hampa(r.ok ? L("This chat has been deleted.", "Obrolan ini sudah dihapus.") : pesanGalat(r.galat)));
  let segel = Boolean(o.segel);
  const tSegel = el("button", { type: "button", class: "btn btn-kecil segel", "aria-pressed": String(segel) }, ikon("segel"), el("span", {}));
  const tulis = () => {
    tSegel.setAttribute("aria-pressed", String(segel));
    tSegel.lastChild.textContent = segel ? L("Sealed", "Disegel") : L("Seal it", "Segel");
  };
  tSegel.addEventListener("click", async () => {
    segel = !segel;
    tulis();
    const h = await tindak("segel", { id: o.id, ya: segel });
    if (!h.ok) {
      segel = !segel;
      tulis();
      return toast(pesanGalat(h.galat), { galat: true });
    }
    o.segel = segel;
    toast(segel ? L("Sealed. Find it under Sealed in the Oracle.", "Disegel. Cari lewat saringan Disegel di Oracle.") : L("Seal removed", "Segel dilepas"));
    if (ctx.S.ruang === "orakel") ctx.muat(true);
  });
  tulis();
  const hapus = el("button", {
    type: "button",
    class: "btn btn-kecil btn-bahaya",
    onclick: async () => {
      if (!(await yakin(L("Delete this chat?", "Hapus obrolan ini?"), L("It disappears from the server for good.", "Obrolannya hilang dari server untuk selamanya."), L("Delete", "Hapus")))) return;
      const h = await tindak("hapus_percakapan", { id: o.id });
      if (!h.ok) return toast(pesanGalat(h.galat), { galat: true });
      ctx.tutupLaci();
      toast(L("Chat deleted", "Obrolan dihapus"));
      ctx.muat(true);
    },
  }, ikon("hapus"), L("Delete", "Hapus"));
  const teks = () => r.data.map((x) => `Q: ${x.tanya}\nA: ${x.jawab}`).join("\n\n");
  isi.replaceChildren(
    el("div", { class: "laci-aksi" }, tSegel, el("button", { type: "button", class: "btn btn-kecil", onclick: () => salin(teks()) }, ikon("salin"), L("Copy", "Salin")), o.kode && !o.kaisar ? el("button", { type: "button", class: "btn btn-kecil", onclick: () => bukaJejak(ctx, o.kode) }, ikon("sensus"), L("Visitor", "Pengunjung")) : "", hapus),
    el("div", { class: "transkrip" }, r.data.map((x) => [el("div", { class: "t-tanya" }, x.tanya), el("div", { class: "t-jawab" }, jawaban(x.jawab)), el("p", { class: "t-ket" }, [kapan(x.pada), x.mode === "ai" ? "AI" : L("quick answer", "jawaban cepat"), x.ms ? `${(x.ms / 1000).toLocaleString(lokal(), { maximumFractionDigits: 1 })} ${L("s", "dtk")}` : ""].filter(Boolean).join(" · "))])),
  );
}

/* ================================================== FORUM ================================================== */

/** Acta Diurna: koran harian Roma, ditulis dari angka hari ini. */
function koranHariIni(a) {
  const { ini, lalu } = a;
  const n = ini.orang;
  const kepala = n === 0 ? L("The gates are quiet today.", "Gerbang masih sepi hari ini.") : n === 1 ? L("One traveler came through the gates today.", "Satu orang melewati gerbang hari ini.") : L(`${angka(n)} people came through the gates today.`, `${angka(n)} orang melewati gerbang hari ini.`);
  const k = [];
  const d = n - lalu.orang;
  if (n || lalu.orang) k.push(d > 0 ? L(`That is ${angka(d)} more than yesterday at this hour.`, `Lebih banyak ${angka(d)} dari kemarin jam segini.`) : d < 0 ? L(`Yesterday at this hour there were ${angka(lalu.orang)}.`, `Kemarin jam segini ada ${angka(lalu.orang)}.`) : L("Exactly as many as yesterday at this hour.", "Persis sama dengan kemarin jam segini."));
  if (a.kota && n > 1) k.push(L(`The largest group is in ${a.kota.kota}, ${namaNegara(a.kota.negara)}.`, `Paling banyak dari ${a.kota.kota}, ${namaNegara(a.kota.negara)}.`));
  if (a.sumber && a.sumber.label !== "Direct") k.push(L(`Most followed the road from ${a.sumber.label}.`, `Kebanyakan datang lewat ${a.sumber.label}.`));
  if (a.provinsiBaru.length) k.push(L(`New province in the empire: ${a.provinsiBaru.map(namaNegara).join(", ")}.`, `Provinsi baru di kekaisaran: ${a.provinsiBaru.map(namaNegara).join(", ")}.`));
  if (a.proyek) k.push(L(`${a.proyek.label} drew the biggest crowd, opened ${a.proyek.nilai === 1 ? "once" : `${angka(a.proyek.nilai)} times`}.`, `${a.proyek.label} paling ramai, dibuka ${angka(a.proyek.nilai)} kali.`));
  if (ini.warga) k.push(L(`${angka(ini.warga)} new ${ini.warga === 1 ? "citizen" : "citizens"} registered.`, `${angka(ini.warga)} warga baru mendaftar.`));
  return { kepala, isi: k.join(" ") };
}

/** Koin piala: satu per jenis, tingkatnya naik di tiap ambang. */
const PIALA = [
  ["orang", () => L("Visitors", "Pengunjung"), [10, 100, 1000, 10000], "sensus"],
  ["pesan", () => L("Questions", "Pertanyaan"), [1, 25, 100, 500], "orakel"],
  ["negara", () => L("Provinces", "Provinsi"), [3, 10, 30, 75], "provinsi"],
  ["proyek", () => L("Projects opened", "Proyek dibuka"), [10, 100, 500, 2500], "penaklukan"],
  ["warga", () => L("Citizens", "Warga"), [1, 10, 50, 250], "warga"],
];
function piala(total) {
  return el("ul", { class: "piala" }, PIALA.map(([k, nama, ambang, gambar]) => {
    const n = total[k];
    const t = ambang.filter((a) => n >= a).length;
    const lanjut = ambang[t];
    const maju = lanjut ? n / lanjut : 1;
    const daun = [];
    for (let i = 0; i < 9; i++)
      for (const sisi of [-1, 1]) {
        const s = ((200 - i * 17) * Math.PI) / 180;
        const x = 50 + sisi * Math.cos(s) * -38;
        const y = 50 - Math.sin(s) * 38;
        daun.push(svg("ellipse", { cx: x.toFixed(1), cy: y.toFixed(1), rx: 2.6, ry: 6.2, transform: `rotate(${(sisi * (i * 17 - 14)).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})` }));
      }
    return el("li", { "data-tingkat": t },
      svg("svg", { viewBox: "0 0 100 100", class: "koin", "aria-hidden": "true" }, svg("circle", { class: "koin-alas", cx: 50, cy: 50, r: 48 }), svg("circle", { class: "koin-tepi", cx: 50, cy: 50, r: 45.5 }), svg("g", { class: "koin-daun" }, daun), svg("text", { x: 50, y: 59, "text-anchor": "middle" }, ["·", "I", "II", "III", "IV"][t])),
      el("div", {}, el("b", {}, nama()), el("span", {}, lanjut ? L(`${angka(n)} of ${angka(lanjut)}`, `${angka(n)} dari ${angka(lanjut)}`) : angka(n)), el("span", { class: "b-rel" }, el("i", { class: "b-emas", gaya: { "--w": Math.min(1, maju).toFixed(3) } }))),
      ikon(gambar));
  }));
}

const SERI = { orang: () => L("Visitors", "Pengunjung"), tampilan: () => L("Page views", "Halaman"), pesan: () => L("Questions", "Pertanyaan") };

const forum = {
  nama: "Forum",
  arti: () => L("Overview", "Ringkasan"),
  alamat: "forum",
  data: "forum",
  bangun(induk, ctx) {
    const { S } = ctx;
    const acta = kartu(induk, null, { kelas: "acta" });
    const angkaKartu = kartu(induk, null, { kelas: "polos" });
    const k1 = kisi(induk, "dua-satu");
    let seri = S.seri || "orang";
    let data = null;
    const pilihan = el("div", { class: "pilihan", role: "group", "aria-label": L("What to draw", "Yang digambar") }, Object.keys(SERI).map((k) => el("button", { type: "button", "aria-pressed": String(k === seri), "data-k": k, onclick: () => { S.seri = seri = k; for (const b of pilihan.children) b.setAttribute("aria-pressed", String(b.dataset.k === k)); gambarGaris(); } }, SERI[k]())));
    const utama = kartu(k1, L("The flow", "Arus kunjungan"), { aksi: el("div", { class: "kartu-aksi" }, pilihan, tombolTabel(() => tabel([L("When", "Waktu"), ...Object.values(SERI).map((f) => f())], [...data.titik].reverse().map((t) => [namaTitik(t.t, ctx.satuan()), angka(t.orang), angka(t.tampilan), angka(t.pesan)])))) });
    const berita = kartu(k1, L("Heralds", "Kabar terbaru"), { ket: L("What just happened on the site", "Yang baru terjadi di situs") });
    const k2 = kisi(induk, "dua-satu");
    const petanya = kartu(k2, L("Reach of the empire", "Jangkauan kekaisaran"), { aksi: keRuang(ctx, "provinsi", "Provinces") });
    const asal = kartu(k2, L("Roads in", "Jalan masuk"), { ket: L("Where visitors came from", "Dari mana pengunjung datang"), aksi: keRuang(ctx, "sensus", "Census") });
    const k3 = kisi(induk, "dua-satu");
    const baris = kartu(k3, L("The march", "Barisan"), { ket: L("How far people read down the front page", "Sejauh mana orang membaca halaman depan") });
    const proyek = kartu(k3, L("Conquests", "Penaklukan"), { ket: L("Projects people opened", "Proyek yang dibuka orang"), aksi: keRuang(ctx, "penaklukan", "Conquests") });
    const pialanya = kartu(induk, L("Triumphs", "Kemenangan"), { ket: L("All time. Each coin turns when you reach the next mark.", "Sepanjang masa. Koinnya naik tingkat di tiap ambang.") });
    const gambarGaris = () => utama.set([data.titik, seri, ctx.satuan()], () => garis(data.titik, { ambil: (t) => t[seri], satuan: ctx.satuan(), sebut: SERI[seri]() }));
    return {
      perbarui(d) {
        data = d;
        acta.set([d.acta, S.saya.nama], () => {
          const k = koranHariIni(d.acta);
          return [
            el("img", { class: "acta-lukisan", src: "/assets/img/triumph-1500.webp", width: 1500, height: 431, alt: "" }),
            el("img", { class: "acta-kaisar", src: "/assets/img/kaisar-poster.webp", width: 900, height: 1000, alt: "" }),
            el("div", { class: "acta-teks" },
              el("p", { class: "acta-tanggal" }, el("b", {}, "Acta Diurna"), el("span", {}, tanggal(new Date().toISOString(), { weekday: "long", day: "numeric", month: "long" }))),
              el("h2", {}, k.kepala),
              k.isi ? el("p", {}, k.isi) : null,
              d.acta.tanya ? el("button", { type: "button", class: "acta-tanya", onclick: () => bukaObrolan(ctx, { id: d.acta.tanya.percakapan }) }, ikon("orakel"), el("span", {}, L("Latest question: ", "Pertanyaan terakhir: "), `“${d.acta.tanya.teks}”`)) : null),
          ];
        });
        angkaKartu.set([d.ini, d.lalu, S.rentang], () => {
          const { ini, lalu } = d;
          const b = (k) => beda(ini[k], lalu[k], S.rentang);
          return el("div", { class: "keping-deret" },
            keping(L("Visitors", "Pengunjung"), angka(ini.orang), b("orang"), () => ctx.buka("sensus")),
            keping(L("Page views", "Tampilan halaman"), angka(ini.tampilan), b("tampilan"), () => ctx.buka("sensus")),
            keping(L("Time reading", "Lama membaca"), durasi(ini.durasi), b("durasi"), () => ctx.buka("sensus")),
            keping(L("Questions to the chatbot", "Pertanyaan ke chatbot"), angka(ini.pesan), b("pesan"), () => ctx.buka("orakel")),
            keping(L("Projects opened", "Proyek dibuka"), angka(ini.proyek), b("proyek"), () => ctx.buka("penaklukan")),
            keping(L("New citizens", "Warga baru"), angka(ini.warga), b("warga"), () => ctx.buka("warga")));
        });
        gambarGaris();
        berita.set([d.kabar, Math.floor(Date.now() / 60000)], () => daftarKabar(d.kabar, ctx));
        petanya.set([d.negara, d.live], () => [peta(d.negara, { live: d.live, pilih: () => ctx.buka("provinsi") }), el("p", { class: "peta-ket" }, d.negara.length ? L(`${angka(d.negara.length)} of the world's 195 countries. ${d.negara.slice(0, 3).map((n) => `${namaNegara(n.label)} ${angka(n.nilai)}`).join(" · ")}`, `${angka(d.negara.length)} dari 195 negara di dunia. ${d.negara.slice(0, 3).map((n) => `${namaNegara(n.label)} ${angka(n.nilai)}`).join(" · ")}`) : L("Waiting for the first province.", "Menunggu provinsi pertama."))]);
        asal.set(d.sumber, () => batang(d.sumber.map((s) => ({ ...s, label: sumberTeks(s.label) })), { sebut: L("visitors", "pengunjung") }));
        baris.set(d.barisan, () => (d.barisan[0].nilai ? tiang(d.barisan.map((b) => ({ ...b, label: bagianTeks(b.label) }))) : hampa()));
        proyek.set(d.proyek, () => batang(d.proyek.map((p) => ({ ...p, klik: () => ctx.buka("penaklukan") })), { sebut: L("opens", "kali dibuka"), kosong: L("No project opened in this period.", "Belum ada proyek yang dibuka di rentang ini.") }));
        pialanya.set(d.total, () => piala(d.total));
      },
    };
  },
};

/* ================================================== CENSUS ================================================= */

function saring(daftar, { cari, jenis }) {
  const q = cari.trim().toLowerCase();
  return daftar.filter((o) => (jenis === "semua" || (jenis === "akun" && o.akun) || (jenis === "tanya" && o.pesan) || (jenis === "proyek" && o.proyek) || (jenis === "live" && o.live)) && (!q || [namaOrang(o), o.kota, o.negara && namaNegara(o.negara), o.sumber, sumberTeks(o.sumber), o.peramban, o.sistem, gawai(o.perangkat)].join(" ").toLowerCase().includes(q)));
}

const sensus = {
  nama: "Census",
  arti: () => L("Visitors", "Pengunjung"),
  alamat: "census",
  data: "sensus",
  bangun(induk, ctx) {
    const { S } = ctx;
    const f = (S.fSensus ||= { cari: "", jenis: "semua", banyak: 30 });
    if (S.lanjutan && S.lanjutan.cari) Object.assign(f, { cari: S.lanjutan.cari, jenis: "semua" });
    S.lanjutan = null;
    let data = null;
    const JENIS = [["semua", L("Everyone", "Semua")], ["live", L("Here now", "Sedang di sini")], ["tanya", L("Asked the chatbot", "Bertanya ke chatbot")], ["proyek", L("Opened a project", "Membuka proyek")], ["akun", L("Has an account", "Punya akun")]];
    const masukan = el("input", { class: "isian", type: "search", value: f.cari, placeholder: L("City, country, source, or name", "Kota, negara, asal, atau nama"), "aria-label": L("Search visitors", "Cari pengunjung"), oninput: () => ((f.cari = masukan.value), (f.banyak = 30), gambar()) });
    const pilihan = el("div", { class: "pilihan gulir", role: "group", "aria-label": L("Filter", "Saring") }, JENIS.map(([k, n]) => el("button", { type: "button", "data-k": k, "aria-pressed": String(k === f.jenis), onclick: () => { f.jenis = k; f.banyak = 30; for (const b of pilihan.children) b.setAttribute("aria-pressed", String(b.dataset.k === k)); gambar(); } }, n)));
    induk.append(el("div", { class: "saringan" }, masukan, pilihan));
    const utama = kartu(induk, L("Everyone who came", "Semua yang datang"), { ket: L("One row per person per day. Names are invented until someone registers. Tap a row to follow their steps.", "Satu baris per orang per hari. Namanya karangan sampai orangnya mendaftar. Ketuk barisnya untuk melihat langkahnya."), aksi: el("button", { type: "button", class: "kartu-tautan", onclick: () => unduh(ctx, "kunjungan") }, ikon("unduh"), "CSV") });
    const k = kisi(induk, "dua-satu");
    const ramai = kartu(k, L("Busy hours", "Jam ramai"), { ket: L("Jakarta time", "Waktu Jakarta") });
    const asal = kartu(k, L("Roads in", "Jalan masuk"), { ket: L("Where visitors came from", "Dari mana pengunjung datang") });
    const k2 = kisi(induk, "empat");
    const p1 = kartu(k2, L("Devices", "Perangkat"));
    const p2 = kartu(k2, L("Browsers", "Browser"));
    const p3 = kartu(k2, L("Systems", "Sistem"));
    const p4 = kartu(k2, L("Language", "Bahasa"));
    const diam = kartu(induk, null, { kelas: "catatan" });
    const gambar = () => {
      const semua = data.orang.map((o) => ({ ...o, live: data.live.includes(o.kode) }));
      const cocok = saring(semua, f);
      utama.set([cocok.slice(0, f.banyak), cocok.length, Math.floor(Date.now() / 60000)], () => {
        if (!cocok.length) return hampa(data.orang.length ? L("No one matches this filter.", "Tidak ada yang cocok dengan saringan ini.") : L("No visitors in this period yet. Share the site and watch them arrive.", "Belum ada pengunjung di rentang ini. Bagikan situsnya, lalu lihat mereka datang."));
        return [
          el("div", { class: "orang-kepala", "aria-hidden": "true" }, el("span", {}, L("Who", "Siapa")), el("span", {}, L("From", "Asal")), el("span", {}, L("Device", "Perangkat")), el("span", {}, L("Read for", "Membaca")), el("span", {}, L("Did", "Yang dilakukan")), el("span", {}, L("Last seen", "Terakhir"))),
          el("ul", { class: "orang" }, cocok.slice(0, f.banyak).map((o) => el("li", {}, el("button", { type: "button", onclick: () => bukaJejak(ctx, o.kode) },
            el("span", { class: "o-siapa" }, koin(o), el("span", {}, el("b", {}, namaOrang(o)), el("small", {}, tempatTeks(o)))),
            el("span", { class: "o-asal" }, sumberTeks(o.sumber)),
            el("span", { class: "o-gawai" }, [gawai(o.perangkat), o.peramban].filter(Boolean).join(" · ")),
            el("span", { class: "o-lama" }, durasi(o.durasi)),
            el("span", { class: "o-laku" }, o.akun ? el("i", { class: "cap" }, L("Citizen", "Warga")) : null, o.pesan ? el("i", { class: "cap biru" }, L(`${o.pesan} asked`, `${o.pesan} tanya`)) : null, o.proyek ? el("i", { class: "cap" }, L(`${o.proyek} opened`, `${o.proyek} dibuka`)) : null, !o.hidup ? el("i", { class: "cap abu" }, L("silent", "diam")) : null),
            el("span", { class: "o-kapan" }, o.live ? el("i", { class: "cap hijau" }, L("Here now", "Di sini")) : kapan(o.terakhir)))))),
          cocok.length > f.banyak ? el("button", { type: "button", class: "btn btn-kecil lagi-tombol", onclick: () => ((f.banyak += 50), gambar()) }, L(`Show more (${angka(cocok.length - f.banyak)})`, `Tampilkan lagi (${angka(cocok.length - f.banyak)})`)) : null,
        ];
      });
    };
    return {
      perbarui(d) {
        data = d;
        gambar();
        const org = { sebut: L("visitors", "pengunjung") };
        ramai.set(d.jam, () => mosaik(d.jam));
        asal.set(d.sumber, () => batang(d.sumber.map((s) => ({ ...s, label: sumberTeks(s.label) })), org));
        p1.set(d.perangkat, () => batang(d.perangkat.map((x) => ({ ...x, label: gawai(x.label) })), org));
        p2.set(d.peramban, () => batang(d.peramban, org));
        p3.set(d.sistem, () => batang(d.sistem, org));
        p4.set(d.bahasa, () => batang(d.bahasa.map((x) => ({ ...x, label: x.label === "id" ? "Indonesia" : "English" })), org));
        diam.wadah.hidden = !d.diam && !S.semua;
        diam.set([d.diam, S.semua], () => [el("p", {}, S.semua ? L(`Silent visits are included in every number right now (${angka(d.diam)} in this period). They opened the page but never moved, tapped, or stayed 10 seconds, so most are bots.`, `Kunjungan diam sedang ikut dihitung di semua angka (${angka(d.diam)} di rentang ini). Mereka membuka halaman tapi tidak bergerak, tidak mengetuk, dan tidak sampai 10 detik, jadi kebanyakan bot.`) : L(`${angka(d.diam)} silent visits are left out. They opened the page but never moved, tapped, or stayed 10 seconds, so most are bots.`, `${angka(d.diam)} kunjungan diam tidak dihitung. Mereka membuka halaman tapi tidak bergerak, tidak mengetuk, dan tidak sampai 10 detik, jadi kebanyakan bot.`)), el("button", { type: "button", class: "btn btn-kecil", onclick: () => ctx.setSemua(!S.semua) }, S.semua ? L("Leave them out", "Jangan dihitung") : L("Count them too", "Hitung juga"))]);
      },
    };
  },
};

/* ================================================== ORACLE ================================================= */

const orakel = {
  nama: "Oracle",
  arti: () => L("Chatbot", "Chatbot"),
  alamat: "oracle",
  data: "orakel",
  tanya: () => ({ ...(orakel.f.cari ? { cari: orakel.f.cari } : {}), ...(orakel.f.segel ? { segel: "1" } : {}) }),
  f: { cari: "", segel: false },
  bangun(induk, ctx) {
    const { S } = ctx;
    const f = orakel.f;
    if (S.lanjutan) {
      const { cari, percakapan } = S.lanjutan;
      S.lanjutan = null;
      if (percakapan) bukaObrolan(ctx, { id: percakapan });
      if (cari) {
        f.cari = cari;
        f.segel = false;
        queueMicrotask(() => ctx.muat());
      }
    }
    const angkaKartu = kartu(induk, null, { kelas: "polos" });
    const k = kisi(induk, "dua-satu");
    const waktu = kartu(k, L("Questions over time", "Pertanyaan dari waktu ke waktu"));
    const topik = kartu(k, L("Asked about", "Yang ditanyakan"), { ket: L("Projects named in a question", "Proyek yang disebut di pertanyaan") });
    let jeda = 0;
    const masukan = el("input", { class: "isian", type: "search", value: f.cari, placeholder: L("Search questions, answers, and names", "Cari pertanyaan, jawaban, dan nama"), "aria-label": L("Search chats", "Cari obrolan"), oninput: () => {
      clearTimeout(jeda);
      jeda = setTimeout(() => ((f.cari = masukan.value.trim()), ctx.muat()), 300);
    } });
    const pilihan = el("div", { class: "pilihan", role: "group", "aria-label": L("Filter", "Saring") }, [[false, L("All", "Semua")], [true, L("Sealed", "Disegel")]].map(([v, n]) => el("button", { type: "button", "aria-pressed": String(v === f.segel), onclick: (e) => { f.segel = v; for (const b of pilihan.children) b.setAttribute("aria-pressed", String(b === e.currentTarget)); ctx.muat(); } }, n)));
    induk.append(el("div", { class: "saringan" }, masukan, pilihan));
    const daftar = kartu(induk, L("Conversations", "Obrolan"), { ket: L("Tap one to read the whole exchange. Seal the ones worth keeping an eye on.", "Ketuk untuk membaca semuanya. Segel yang perlu diingat."), aksi: el("button", { type: "button", class: "kartu-tautan", onclick: () => unduh(ctx, "obrolan") }, ikon("unduh"), "CSV") });
    let banyak = 30;
    const gambarDaftar = (d) =>
      daftar.set([d.daftar, banyak, Math.floor(Date.now() / 60000)], () => {
        if (!d.daftar.length) return hampa(f.cari || f.segel ? L("No chat matches.", "Tidak ada obrolan yang cocok.") : L("No one has asked anything in this period.", "Belum ada yang bertanya di rentang ini."));
        return [
          el("ul", { class: "obrolan" }, d.daftar.slice(0, banyak).map((o) => el("li", {}, el("button", { type: "button", onclick: () => bukaObrolan(ctx, o) },
            o.kaisar ? avatar(S.saya) : o.kode || o.akun ? koin(o) : avatar({ nama: "?" }),
            el("span", { class: "ob-isi" }, el("span", { class: "ob-atas" }, el("b", {}, o.kaisar ? L("You", "Anda") : o.kode || o.akun ? namaOrang(o) : L("Visitor", "Pengunjung")), new Date(o.terakhir) > (S.batasBaru || 0) && !o.kaisar ? el("i", { class: "cap biru" }, L("New", "Baru")) : null, o.segel ? el("i", { class: "cap" }, L("Sealed", "Disegel")) : null, o.kaisar ? el("i", { class: "cap abu" }, L("not counted", "tidak dihitung")) : null), el("span", { class: "ob-tanya" }, o.pertama), el("small", {}, [o.negara && tempatTeks(o), L(`${o.pesan} ${o.pesan === 1 ? "question" : "questions"}`, `${o.pesan} pertanyaan`), o.bahasa === "id" ? "Indonesia" : "English"].filter(Boolean).join(" · "))),
            el("time", { datetime: o.terakhir }, kapan(o.terakhir)))))),
          d.daftar.length > banyak ? el("button", { type: "button", class: "btn btn-kecil lagi-tombol", onclick: () => ((banyak += 50), gambarDaftar(d)) }, L(`Show more (${angka(d.daftar.length - banyak)})`, `Tampilkan lagi (${angka(d.daftar.length - banyak)})`)) : null,
        ];
      });
    return {
      perbarui(d) {
        angkaKartu.set(d.angka, () => {
          const ai = (d.mode.find((m) => m.label === "ai") || { nilai: 0 }).nilai;
          return el("div", { class: "keping-deret empat" },
            keping(L("People who tried it", "Orang yang mencoba"), angka(d.angka.orang)),
            keping(L("Conversations", "Obrolan"), angka(d.angka.percakapan)),
            keping(L("Questions", "Pertanyaan"), angka(d.angka.pesan), d.angka.percakapan ? el("span", { class: "beda" }, L(`${(d.angka.pesan / d.angka.percakapan).toLocaleString(lokal(), { maximumFractionDigits: 1 })} per conversation`, `${(d.angka.pesan / d.angka.percakapan).toLocaleString(lokal(), { maximumFractionDigits: 1 })} per obrolan`)) : null),
            keping(L("Answered by AI", "Dijawab AI"), d.angka.pesan ? `${Math.round((ai / d.angka.pesan) * 100)}%` : "–", d.angka.ms ? el("span", { class: "beda" }, L(`${(d.angka.ms / 1000).toLocaleString(lokal(), { maximumFractionDigits: 1 })}s on average`, `rata-rata ${(d.angka.ms / 1000).toLocaleString(lokal(), { maximumFractionDigits: 1 })} dtk`)) : null));
        });
        waktu.set([d.titik, ctx.satuan()], () => kolomWaktu(d.titik, { ambil: (t) => t.pesan, satuan: ctx.satuan(), sebut: L("Questions", "Pertanyaan") }));
        topik.set(d.topik, () => batang(d.topik, { sebut: L("questions", "pertanyaan"), kosong: L("No project has come up yet.", "Belum ada proyek yang ditanyakan.") }));
        gambarDaftar(d);
      },
    };
  },
};

/* ================================================= PROVINCES =============================================== */

const provinsi = {
  nama: "Provinces",
  arti: () => L("World map", "Peta dunia"),
  alamat: "provinces",
  data: "provinsi",
  bangun(induk, ctx) {
    const besar = kartu(induk, null, { kelas: "peta-besar" });
    const k = kisi(induk, "satu-satu");
    const negara = kartu(k, L("Provinces of the empire", "Provinsi kekaisaran"), { ket: L("Countries your visitors came from, and the day each one joined", "Negara asal pengunjung, dan hari pertama mereka datang") });
    const kota = kartu(k, L("Cities", "Kota"), { ket: L("Estimated from the connection, so a VPN shows its own city", "Perkiraan dari koneksi, jadi VPN muncul dengan kotanya sendiri") });
    return {
      perbarui(d) {
        const total = d.negara.reduce((a, n) => a + n.nilai, 0);
        besar.set([d.negara, d.live], () => [
          el("div", { class: "peta-angka" }, el("strong", {}, angka(d.negara.length)), el("span", {}, L("of the world's 195 countries have marched in", "dari 195 negara di dunia sudah datang")), el("span", { class: "b-rel" }, el("i", { class: "b-emas", gaya: { "--w": Math.min(1, d.negara.length / 195).toFixed(4) } }))),
          peta(d.negara, { live: d.live }),
          el("p", { class: "peta-kunci" }, el("span", { class: "p-1" }, L("Few", "Sedikit")), el("span", { class: "p-4" }, L("Many", "Banyak")), el("span", { class: "p-live" }, L("Here now", "Sedang di sini"))),
        ]);
        negara.set(d.negara, () => (d.negara.length ? el("ol", { class: "provinsi" }, d.negara.map((n) => el("li", {}, el("span", { class: "pr-kode" }, n.label), el("span", {}, el("b", {}, namaNegara(n.label)), el("small", {}, L(`joined ${tanggal(n.pertama)}`, `sejak ${tanggal(n.pertama)}`))), el("span", { class: "pr-nilai" }, angka(n.nilai), el("small", {}, `${Math.round((n.nilai / total) * 100)}%`))))) : hampa()));
        kota.set(d.kota, () => batang(d.kota.slice(0, 12).map((x) => ({ label: x.label, ket: x.negara ? namaNegara(x.negara) : "", nilai: x.nilai })), { sebut: L("visitors", "pengunjung") }));
      },
    };
  },
};

/* ================================================= CONQUESTS =============================================== */

/** Tautan bertanda, supaya pengunjung dari satu bio atau poster bisa dikenali asalnya. */
function panelTautan() {
  const TEMPAT = ["Instagram", "TikTok", "LinkedIn", "WhatsApp", "GitHub", "Threads", "Email", "CV", "Business card"];
  const di = el("select", { class: "isian", "aria-label": L("Where you will share it", "Dibagikan di mana") }, TEMPAT.map((t) => el("option", {}, t)));
  const nama = el("input", { class: "isian", maxlength: 60, placeholder: L("e.g. january-post", "contoh: post-januari"), "aria-label": L("Campaign name", "Nama kampanye") });
  const hasil = el("code", { class: "tautan-jadi" });
  const buat = () => {
    const q = new URLSearchParams({ utm_source: di.value.toLowerCase().replace("business card", "card") });
    const n = nama.value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (n) q.set("utm_campaign", n);
    hasil.textContent = `https://adammucoffa.com/?${q}`;
  };
  di.addEventListener("change", buat);
  nama.addEventListener("input", buat);
  buat();
  return el("div", { class: "legiun" }, di, nama, hasil, el("button", { type: "button", class: "btn btn-kecil", onclick: () => salin(hasil.textContent) }, ikon("salin"), L("Copy link", "Salin tautan")));
}

const penaklukan = {
  nama: "Conquests",
  arti: () => L("Clicks", "Klik"),
  alamat: "conquests",
  data: "penaklukan",
  bangun(induk) {
    const baris = kartu(induk, L("The march", "Barisan"), { ket: L("How many people were still standing at each part of the front page", "Berapa orang yang masih bertahan di tiap bagian halaman depan") });
    const k = kisi(induk, "satu-satu");
    const proyek = kartu(k, L("Projects", "Proyek"), { ket: L("Demos opened, and source code read", "Demo yang dibuka, dan kode yang dilihat") });
    const kontak = kartu(k, L("Hands raised", "Yang menghubungi"), { ket: L("Clicks on your email, GitHub, and CV cards", "Klik di kartu email, GitHub, dan CV") });
    const legiun = kartu(induk, L("Send a legion", "Kirim legiun"), { ket: L("Make a link for one post or bio. Visitors who use it show up under its name below.", "Buat tautan untuk satu postingan atau bio. Pengunjungnya muncul dengan nama itu di bawah.") });
    legiun.isi.append(panelTautan());
    const k2 = kisi(induk, "tiga");
    const kampanye = kartu(k2, L("Campaigns", "Kampanye"));
    const perujuk = kartu(k2, L("Sites that link to you", "Situs yang menautkan"));
    const pr = kartu(k2, L("Pull requests opened", "Pull request yang dibuka"));
    return {
      perbarui(d) {
        baris.set(d.barisan, () => (d.barisan[0].nilai ? tiang(d.barisan.map((b) => ({ ...b, label: bagianTeks(b.label) })), { tinggi: 290 }) : hampa()));
        proyek.set([d.proyek, d.kode], () => {
          const nama = [...new Set([...d.proyek, ...d.kode].map((p) => p.label))];
          const cari = (daftar, l) => (daftar.find((p) => p.label === l) || { nilai: 0 }).nilai;
          return batang(nama.map((l) => ({ label: l, nilai: cari(d.proyek, l), nilai2: cari(d.kode, l) })).sort((a, b) => b.nilai + b.nilai2 - a.nilai - a.nilai2), { seri: ["Demo", L("Code", "Kode")], kosong: L("No project opened in this period.", "Belum ada proyek yang dibuka di rentang ini.") });
        });
        kontak.set(d.kontak, () => batang(d.kontak, { sebut: L("clicks", "klik"), kosong: L("No one has clicked your contact cards in this period.", "Belum ada yang mengklik kartu kontak di rentang ini.") }));
        kampanye.set(d.kampanye, () => batang(d.kampanye, { sebut: L("visitors", "pengunjung"), kosong: L("No tagged link used yet.", "Belum ada tautan bertanda yang dipakai.") }));
        perujuk.set(d.perujuk, () => batang(d.perujuk, { sebut: L("visitors", "pengunjung"), kosong: L("No links from other sites in this period.", "Belum ada yang datang dari situs lain di rentang ini.") }));
        pr.set(d.pr, () => batang(d.pr, { sebut: L("clicks", "klik"), kosong: L("None opened in this period.", "Belum ada yang dibuka di rentang ini.") }));
      },
    };
  },
};

/* ================================================== CITIZENS =============================================== */

function bukaWarga(ctx, w) {
  const kaisar = w.peran === "emperor";
  const fakta = [
    ["Email", el("a", { href: `mailto:${w.email}` }, w.email)],
    w.kota && [L("City", "Kota"), w.kota],
    w.bio && ["Bio", w.bio],
    [L("Joined", "Bergabung"), tanggal(w.dibuat)],
    [L("Last login", "Terakhir masuk"), w.terakhirMasuk ? kapan(w.terakhirMasuk) : L("never", "belum pernah")],
    [L("Logged-in devices", "Perangkat yang masuk"), angka(w.sesi)],
    [L("Visits", "Kunjungan"), angka(w.kunjungan)],
    [L("Questions asked", "Pertanyaan"), angka(w.pesan)],
    [L("Two-step login", "Masuk dua langkah"), w.dua ? L("On", "Aktif") : L("Off", "Mati")],
  ].filter(Boolean);
  const aksi = (nama, tanya, beres) => async () => {
    if (tanya && !(await yakin(...tanya))) return;
    const r = await tindak(nama, { id: w.id });
    if (!r.ok) return toast(pesanGalat(r.galat), { galat: true });
    beres(r.data);
    ctx.muat(true);
  };
  ctx.laci(w.nama, [
    el("div", { class: "jejak-orang" }, avatar(w, "besar"), el("div", {}, el("b", {}, w.nama), el("span", {}, kaisar ? "Emperor" : L("Citizen", "Warga")))),
    el("dl", { class: "fakta" }, fakta.map(([k, v]) => el("div", {}, el("dt", {}, k), el("dd", {}, v)))),
    kaisar
      ? el("button", { type: "button", class: "btn btn-kecil", onclick: () => ctx.buka("takhta") }, ikon("takhta"), L("Edit in the Throne room", "Ubah di Throne"))
      : el("div", { class: "laci-aksi" },
          el("button", { type: "button", class: "btn btn-kecil", onclick: aksi("warga_tautan", null, (d) => {
            const url = `https://adammucoffa.com${d.jalur}`;
            dialog(L("Link for a new password", "Tautan sandi baru"), (tutup) => [el("p", {}, L(`Send this to ${w.nama}. It works once, for 24 hours.`, `Kirim ini ke ${w.nama}. Berlaku sekali, selama 24 jam.`)), el("code", { class: "tautan-jadi" }, url), el("div", { class: "dialog-aksi" }, el("button", { type: "button", class: "btn", onclick: () => tutup() }, L("Close", "Tutup")), el("button", { type: "button", class: "btn btn-primary", onclick: () => salin(url) }, L("Copy", "Salin")))]);
          }) }, ikon("kunci"), L("New password link", "Tautan sandi baru")),
          el("button", { type: "button", class: "btn btn-kecil", onclick: aksi("warga_keluarkan", null, () => toast(L("Logged out on every device", "Dikeluarkan dari semua perangkat"))) }, ikon("keluar"), L("Log out everywhere", "Keluarkan")),
          el("button", { type: "button", class: "btn btn-kecil btn-bahaya", onclick: aksi("warga_hapus", [L(`Exile ${w.nama}?`, `Asingkan ${w.nama}?`), L("The account and its conversations are deleted for good.", "Akun dan obrolannya dihapus untuk selamanya."), L("Delete account", "Hapus akun")], () => (ctx.tutupLaci(), toast(L("Account deleted", "Akun dihapus")))) }, ikon("hapus"), L("Delete", "Hapus"))),
  ]);
}

const warga = {
  nama: "Citizens",
  arti: () => L("Accounts", "Akun"),
  alamat: "citizens",
  data: "warga",
  tanpaRentang: true,
  bangun(induk, ctx) {
    let data = null;
    let cari = "";
    const masukan = el("input", { class: "isian", type: "search", placeholder: L("Name or email", "Nama atau email"), "aria-label": L("Search accounts", "Cari akun"), oninput: () => ((cari = masukan.value.trim().toLowerCase()), gambar()) });
    induk.append(el("div", { class: "saringan" }, masukan));
    const k = kartu(induk, L("Registered people", "Yang sudah mendaftar"), { ket: L("There is one Emperor, and registering never makes another.", "Emperor hanya satu, dan mendaftar tidak pernah membuat yang kedua.") });
    const gambar = () => {
      const cocok = data.filter((w) => !cari || `${w.nama} ${w.email} ${w.kota}`.toLowerCase().includes(cari));
      k.set([cocok, Math.floor(Date.now() / 60000)], () => (cocok.length ? el("ul", { class: "obrolan warga" }, cocok.map((w) => el("li", {}, el("button", { type: "button", onclick: () => bukaWarga(ctx, w) }, avatar(w), el("span", { class: "ob-isi" }, el("span", { class: "ob-atas" }, el("b", {}, w.nama), w.peran === "emperor" ? el("i", { class: "cap" }, "Emperor") : null, w.dua ? el("i", { class: "cap abu" }, L("two-step", "dua langkah")) : null), el("span", { class: "ob-tanya" }, w.email), el("small", {}, [L(`joined ${tanggal(w.dibuat)}`, `sejak ${tanggal(w.dibuat)}`), w.pesan ? L(`${w.pesan} ${w.pesan === 1 ? "question" : "questions"}`, `${w.pesan} pertanyaan`) : ""].filter(Boolean).join(" · "))), el("time", {}, w.terakhirMasuk ? kapan(w.terakhirMasuk) : ""))))) : hampa(L("No one by that name.", "Tidak ada yang bernama itu."))));
    };
    return { perbarui: (d) => ((data = d), gambar()) };
  },
};

/* =================================================== THRONE ================================================ */

/** Sel yang diawali = + - @ bisa dibaca Excel sebagai rumus, jadi diberi tanda kutip di depan. */
const sel = (v) => {
  let t = v === null || v === undefined ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return `"${t.replace(/"/g, '""')}"`;
};
async function unduh(ctx, jenis) {
  const r = await lihat({ lihat: "ekspor", jenis, rentang: ctx.S.rentang, ...(ctx.S.semua ? { semua: "1" } : {}) });
  if (!r.ok) return toast(pesanGalat(r.galat), { galat: true });
  if (!r.data.length) return toast(L("Nothing to export in this period.", "Tidak ada yang bisa diunduh di rentang ini."));
  const kunci = Object.keys(r.data[0]);
  const teks = `\ufeff${[kunci.join(","), ...r.data.map((b) => kunci.map((k) => sel(b[k])).join(","))].join("\r\n")}`;
  const url = URL.createObjectURL(new Blob([teks], { type: "text/csv;charset=utf-8" }));
  const a = el("a", { href: url, download: `adammucoffa-${jenis === "obrolan" ? "chats" : "visits"}-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast(L(`${angka(r.data.length)} rows downloaded`, `${angka(r.data.length)} baris terunduh`));
}

function sakelar(teks, ket, nyala, ubah) {
  const b = el("button", { type: "button", class: "sakelar", role: "switch", "aria-checked": String(nyala), onclick: () => {
    nyala = !nyala;
    b.setAttribute("aria-checked", String(nyala));
    ubah(nyala);
  } }, el("span", {}, el("b", {}, teks), el("small", {}, ket)), el("i", {}));
  return b;
}

const takhta = {
  nama: "Throne",
  arti: () => L("Settings", "Pengaturan"),
  alamat: "throne",
  data: "takhta",
  tanpaRentang: true,
  diam: true,
  bangun(induk, ctx) {
    const { S } = ctx;
    const k = el("div", { class: "akun-kisi" });
    const kiri = el("div", {});
    const kanan = el("div", {});
    induk.append(k);
    k.append(kiri, kanan);
    kiri.append(panelProfil(S.saya, ctx.sayaBerubah));
    const arsip = el("div", {});
    kiri.append(
      panel(L("Counting", "Penghitungan"), null,
        sakelar(L("Leave my own visits out", "Jangan hitung kunjungan saya"), L("For this browser, even when you are logged out", "Untuk browser ini, juga saat Anda keluar"), simpanan.baca("am.abaikan") === "1", (ya) => simpanan.tulis("am.abaikan", ya ? "1" : null)),
        sakelar(L("Count silent visits", "Hitung kunjungan diam"), L("Pages opened without any movement, mostly bots", "Halaman dibuka tanpa gerakan, kebanyakan bot"), S.semua, (ya) => ((S.semua = ya), simpanan.tulis("am.semua", ya ? "1" : null)))),
      panel(L("The archive", "Arsip"), L("Everything the site has on record.", "Semua yang dicatat situs ini."), arsip),
    );
    kanan.append(panelSandi(S.saya), panelDuaLangkah(S.saya, ctx.sayaBerubah), panelPerangkat());
    return {
      perbarui(d) {
        arsip.replaceChildren(
          el("dl", { class: "fakta" }, [[L("Visits", "Kunjungan"), angka(d.kunjungan)], [L("Steps and clicks", "Langkah dan klik"), angka(d.peristiwa)], [L("Questions", "Pertanyaan"), angka(d.obrolan)], [L("Counting since", "Dihitung sejak"), d.sejak ? tanggal(d.sejak) : "–"], [L("Storage used", "Penyimpanan terpakai"), `${(d.ukuran / 1048576).toLocaleString(lokal(), { maximumFractionDigits: 1 })} MB`], [L("Kept for", "Disimpan selama"), L(`${d.simpan.statistikHari} days, chats ${d.simpan.obrolanHari} days`, `${d.simpan.statistikHari} hari, obrolan ${d.simpan.obrolanHari} hari`)]].map(([a, b]) => el("div", {}, el("dt", {}, a), el("dd", {}, b)))),
          el("div", { class: "panel-aksi" }, el("button", { type: "button", class: "btn btn-kecil", onclick: () => unduh({ S: { rentang: "tahun", semua: S.semua } }, "kunjungan") }, ikon("unduh"), L("Visits, 12 months", "Kunjungan, 12 bulan")), el("button", { type: "button", class: "btn btn-kecil", onclick: () => unduh({ S: { rentang: "tahun" } }, "obrolan") }, ikon("unduh"), L("Chats, 180 days", "Obrolan, 180 hari"))),
        );
      },
    };
  },
};

export const RUANG = { forum, sensus, orakel, provinsi, penaklukan, warga, takhta };
