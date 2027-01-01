/*
 * Panel akun: profil dan foto, sandi, masuk dua langkah, perangkat, riwayat obrolan, hapus akun.
 * Dipakai di /account dan di ruang Throne milik istana.
 */

import { L, el, svg, ikon, akun, avatar, kolom, formulir, toast, pesanGalat, dialog, yakin, keluar, tanggal, kapan, salin, simpanan } from "./alat.js";

export function panel(judul, keterangan, ...anak) {
  return el("section", { class: "panel" }, el("header", { class: "panel-kepala" }, el("h2", {}, judul), keterangan ? el("p", {}, keterangan) : null), anak);
}

/* ---------- profil ---------- */

/** Potong tengah jadi bujur sangkar 256 px. Hasilnya data URL kecil; berkas aslinya tidak pernah dikirim. */
async function kecilkan(berkas) {
  const gambar = await createImageBitmap(berkas, { imageOrientation: "from-image" });
  const sisi = Math.min(gambar.width, gambar.height);
  const kanvas = el("canvas", { width: 256, height: 256 });
  const c = kanvas.getContext("2d");
  c.imageSmoothingQuality = "high";
  c.fillStyle = "#0f0f0e";
  c.fillRect(0, 0, 256, 256);
  c.drawImage(gambar, (gambar.width - sisi) / 2, (gambar.height - sisi) / 2, sisi, sisi, 0, 0, 256, 256);
  const webp = kanvas.toDataURL("image/webp", 0.86);
  return webp.startsWith("data:image/webp") ? webp : kanvas.toDataURL("image/jpeg", 0.86);
}

export function panelProfil(saya, berubah) {
  let foto; // undefined: tidak diubah, null: dibuang, teks: foto baru
  const wajah = el("div", { class: "profil-wajah" }, avatar(saya, "besar"));
  const buang = el("button", { type: "button", class: "tautan", hidden: !saya.foto, onclick: () => pasang(null) }, L("Remove photo", "Hapus foto"));
  const pasang = (data) => {
    foto = data;
    wajah.replaceChildren(avatar({ ...saya, foto: data || "" }, "besar"));
    buang.hidden = !data;
  };
  const berkas = el("input", { type: "file", accept: "image/png,image/jpeg,image/webp,image/heic,image/avif", class: "sr", id: "foto-berkas", "aria-label": L("Choose a photo", "Pilih foto") });
  berkas.addEventListener("change", async () => {
    if (!berkas.files[0]) return;
    try {
      pasang(await kecilkan(berkas.files[0]));
    } catch {
      toast(pesanGalat("foto"), { galat: true });
    }
    berkas.value = "";
  });
  const isian = [
    kolom({ nama: "nama", label: L("Name", "Nama"), nilai: saya.nama, autocomplete: "name", maxlength: 80, required: true }),
    kolom({ nama: "kota", label: L("City", "Kota"), nilai: saya.kota, autocomplete: "address-level2", maxlength: 60 }),
    kolom({ nama: "bio", label: "Bio", tipe: "textarea", nilai: saya.bio, maxlength: 280, rows: 3, petunjuk: L("Up to 280 characters.", "Maksimal 280 karakter.") }),
  ];
  return panel(
    L("Profile", "Profil"),
    saya.email,
    el("div", { class: "profil" }, wajah, el("div", { class: "profil-aksi" }, berkas, el("label", { class: "btn btn-kecil", for: "foto-berkas" }, ikon("kamera"), L("Choose photo", "Pilih foto")), buang)),
    formulir({
      kolom: isian,
      tombol: L("Save profile", "Simpan profil"),
      kirim: (n) => akun("profil", foto === undefined ? n : { ...n, foto }),
      beres: (d) => {
        foto = undefined;
        toast(L("Profile saved", "Profil tersimpan"));
        berubah(d.pengguna);
      },
    }),
  );
}

/* ---------- sandi ---------- */

export function panelSandi(saya) {
  const kaisar = saya.peran === "emperor";
  const nama = el("input", { type: "text", autocomplete: "username", value: saya.email, class: "sr", tabindex: "-1", "aria-hidden": "true", readonly: true });
  const isian = [
    kolom({ nama: "lama", label: L("Current password", "Sandi sekarang"), tipe: "password", autocomplete: "current-password" }),
    kolom({ nama: "baru", label: L("New password", "Sandi baru"), tipe: "password", autocomplete: "new-password", petunjuk: kaisar ? L("At least 12 characters. Other devices will be logged out.", "Minimal 12 karakter. Perangkat lain akan keluar.") : L("At least 8 characters. Other devices will be logged out.", "Minimal 8 karakter. Perangkat lain akan keluar.") }),
  ];
  const baru = { sandi_pendek: "baru", sandi_pendek_kaisar: "baru", sandi_panjang: "baru", sandi_lemah: "baru" };
  const f = formulir({
    kolom: isian,
    petakan: baru,
    sela: [nama],
    tombol: L("Change password", "Ganti sandi"),
    kirim: (n) => akun("sandi", n),
    beres: () => {
      f.reset();
      toast(L("Password changed", "Sandi sudah diganti"));
    },
  });
  return panel(L("Password", "Sandi"), null, f);
}

/* ---------- masuk dua langkah ---------- */

function qr(baris) {
  const n = baris.length;
  let d = "";
  baris.forEach((b, y) => [...b].forEach((x, i) => x === "1" && (d += `M${i} ${y}h1v1h-1z`)));
  return svg("svg", { class: "qr", viewBox: `0 0 ${n} ${n}`, role: "img", "aria-label": L("QR code for your authenticator app", "Kode QR untuk aplikasi autentikator"), "shape-rendering": "crispEdges" }, svg("path", { d }));
}

export function panelDuaLangkah(saya, berubah) {
  const isi = el("div", {});
  const sandi = () => kolom({ nama: "lama", label: L("Current password", "Sandi sekarang"), tipe: "password", autocomplete: "current-password" });

  const awal = () =>
    isi.replaceChildren(
      formulir({
        kolom: [sandi()],
        tombol: saya.duaLangkah ? L("Turn it off", "Matikan") : L("Set it up", "Siapkan"),
        kirim: (n) => akun(saya.duaLangkah ? "dua_lepas" : "dua_siapkan", { sandi: n.lama }),
        beres: (d) => {
          if (d.rahasia) return pasang(d);
          toast(L("Two-step login is off", "Masuk dua langkah dimatikan"));
          berubah({ ...saya, duaLangkah: false });
        },
      }),
    );

  const pasang = (d) =>
    isi.replaceChildren(
      el("ol", { class: "langkah-dua" }, el("li", {}, L("Open an authenticator app, such as Google Authenticator or 1Password.", "Buka aplikasi autentikator, misalnya Google Authenticator atau 1Password.")), el("li", {}, L("Scan this code, or copy the key into the app.", "Pindai kode ini, atau salin kuncinya ke aplikasi.")), el("li", {}, L("Type the six digits it shows.", "Ketik enam angka yang muncul."))),
      el("div", { class: "qr-baris" }, qr(d.qr), el("div", {}, el("code", { class: "rahasia" }, d.rahasia.replace(/(.{4})/g, "$1 ").trim()), el("button", { type: "button", class: "btn btn-kecil", onclick: () => salin(d.rahasia) }, ikon("salin"), L("Copy key", "Salin kunci")))),
      formulir({
        kolom: [kolom({ nama: "kode", label: L("Six-digit code", "Kode enam angka"), inputmode: "numeric", autocomplete: "one-time-code", maxlength: 7 })],
        tombol: L("Turn it on", "Aktifkan"),
        kirim: (n) => akun("dua_pasang", n),
        beres: () => {
          toast(L("Two-step login is on", "Masuk dua langkah aktif"));
          berubah({ ...saya, duaLangkah: true });
        },
      }),
    );

  awal();
  return panel(
    L("Two-step login", "Masuk dua langkah"),
    saya.duaLangkah ? L("On. Every login asks for a code from your phone.", "Aktif. Setiap kali masuk perlu kode dari HP Anda.") : L("Off. Turn it on so a stolen password is not enough to get in.", "Mati. Aktifkan supaya sandi yang bocor saja tidak cukup untuk masuk."),
    isi,
  );
}

/* ---------- perangkat ---------- */

function namaAgen(a) {
  const b = /edg/i.test(a) ? "Edge" : /opr|opera/i.test(a) ? "Opera" : /samsungbrowser/i.test(a) ? "Samsung Internet" : /firefox|fxios/i.test(a) ? "Firefox" : /crios|chrome/i.test(a) ? "Chrome" : /safari/i.test(a) ? "Safari" : "Browser";
  const s = /iphone/i.test(a) ? "iPhone" : /ipad/i.test(a) ? "iPad" : /android/i.test(a) ? "Android" : /windows/i.test(a) ? "Windows" : /mac os/i.test(a) ? "Mac" : /linux/i.test(a) ? "Linux" : "";
  return { teks: s ? L(`${b} on ${s}`, `${b} di ${s}`) : b, hp: /iphone|android|ipad/i.test(a) };
}

export function panelPerangkat() {
  const isi = el("div", {}, el("p", { class: "redup" }, L("Loading…", "Memuat…")));
  const gambar = (r) => {
    if (!r.ok) return isi.replaceChildren(el("p", { class: "redup" }, pesanGalat(r.galat)));
    const lain = r.data.daftar.length > 1;
    isi.replaceChildren(
      el("ul", { class: "perangkat" }, r.data.daftar.map((d) => {
        const a = namaAgen(d.agen);
        return el("li", {}, ikon(a.hp ? "hp" : "gawai"), el("div", {}, el("b", {}, a.teks), el("span", {}, [d.tempat, `${L("since", "sejak")} ${tanggal(d.dibuat)}`].filter(Boolean).join(" · "))), d.ini ? el("span", { class: "cap" }, L("This device", "Perangkat ini")) : el("button", { type: "button", class: "tautan", onclick: async () => gambar(await akun("perangkat_keluar", { id: d.id })) }, L("Log out", "Keluarkan")));
      })),
      lain ? el("button", { type: "button", class: "btn btn-kecil", onclick: async () => (gambar(await akun("perangkat_keluar", { id: "lain" })), toast(L("Other devices logged out", "Perangkat lain sudah keluar"))) }, L("Log out everywhere else", "Keluarkan semua yang lain")) : "",
    );
  };
  akun("perangkat").then(gambar);
  return panel(L("Devices", "Perangkat"), L("Where this account is logged in right now.", "Tempat akun ini sedang masuk."), isi);
}

/* ---------- riwayat obrolan dengan Concierge ---------- */

export function panelObrolan() {
  const isi = el("div", {}, el("p", { class: "redup" }, L("Loading…", "Memuat…")));
  const gambar = (r) => {
    if (!r.ok) return isi.replaceChildren(el("p", { class: "redup" }, pesanGalat(r.galat)));
    const kelompok = new Map();
    for (const o of r.data.daftar) kelompok.set(o.percakapan, [o, ...(kelompok.get(o.percakapan) || [])]);
    if (!kelompok.size) return isi.replaceChildren(el("p", { class: "redup" }, L("Nothing yet. Questions you ask the Concierge while logged in will be kept here.", "Belum ada. Pertanyaan ke Concierge saat Anda masuk akan tersimpan di sini.")), el("a", { class: "btn btn-kecil", href: "/#chat" }, L("Ask something", "Tanya sesuatu")));
    isi.replaceChildren(
      el("div", { class: "riwayat" }, [...kelompok.values()].map((o) => el("details", {}, el("summary", {}, el("b", {}, o[0].tanya), el("span", {}, kapan(o[0].pada))), o.map((x) => [el("p", { class: "r-tanya" }, x.tanya), el("p", { class: "r-jawab" }, x.jawab.replace(/\*\*/g, ""))])))),
      el("button", {
        type: "button",
        class: "btn btn-kecil",
        onclick: async () => {
          if (await yakin(L("Delete all conversations?", "Hapus semua obrolan?"), L("They are removed from the server for good.", "Semuanya dihapus dari server untuk selamanya."), L("Delete", "Hapus"))) gambar(await akun("obrolan_hapus"));
        },
      }, ikon("hapus"), L("Delete all", "Hapus semua")),
    );
  };
  akun("obrolan").then(gambar);
  return panel(L("Your conversations", "Obrolan Anda"), L("With the Concierge, kept for 180 days.", "Dengan Concierge, disimpan 180 hari."), isi);
}

/* ---------- hapus akun ---------- */

export function panelHapus() {
  const tanya = () =>
    dialog(L("Delete this account?", "Hapus akun ini?"), (tutup) => [
      el("p", {}, L("Your profile, photo, and conversations are removed for good.", "Profil, foto, dan obrolan Anda dihapus untuk selamanya.")),
      formulir({
        kolom: [kolom({ nama: "lama", label: L("Your password", "Sandi Anda"), tipe: "password", autocomplete: "current-password" })],
        tombol: L("Delete my account", "Hapus akun saya"),
        kelas: "bahaya",
        kirim: (n) => akun("hapus", { sandi: n.lama }),
        beres: () => {
          simpanan.tulis("am.masuk", null);
          location.assign("/");
        },
      }),
      el("button", { type: "button", class: "btn", onclick: () => tutup() }, L("Cancel", "Batal")),
    ]);
  return panel(L("Leave the empire", "Tinggalkan kekaisaran"), L("Log out here, or delete the account and everything in it.", "Keluar di perangkat ini, atau hapus akun beserta isinya."), el("div", { class: "panel-aksi" }, el("button", { type: "button", class: "btn btn-kecil", onclick: keluar }, ikon("keluar"), L("Log out", "Keluar")), el("button", { type: "button", class: "btn btn-kecil btn-bahaya", onclick: tanya }, ikon("hapus"), L("Delete account", "Hapus akun"))));
}
