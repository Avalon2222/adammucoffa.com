/*
 * Dua bahasa (EN/ID), kartu pemilih bahasa di kunjungan pertama, efek muncul saat digulir,
 * dan status PR open source yang dicek langsung ke GitHub. Jendela obrolan ada di chat.js,
 * patung WebGL ada di patung.js.
 *
 * Teks English ada di index.html (itu juga yang dibaca mesin pencari). Teks Indonesia ada di kamus ID
 * di bawah, dengan kunci yang sama seperti atribut data-i18n. Bawaannya English; pilihan pengunjung
 * disimpan di localStorage, dan ?lang=id di URL selalu menang.
 */
(function () {
  "use strict";

  var KUNCI_BAHASA = "am.lang";
  var KUNCI_SUDAH_LIHAT = "am.langSeen";
  var KUNCI_PR = "am.pr";
  var JEDA_KARTU_MS = 900;
  /* jatah GitHub API tanpa login hanya 60 permintaan per jam per IP, jadi hasilnya disimpan dulu */
  var UMUR_STATUS_PR_MS = 6 * 60 * 60 * 1000;

  var doc = document;
  var root = doc.documentElement;

  var ID = {
    skip: "Langsung ke karya",
    nav_method: "Metode",
    nav_work: "Karya",
    nav_oss: "Open source",
    nav_contact: "Kontak",
    nav_login: "Masuk",
    nav_register: "Daftar",
    nav_home: "Ke halaman depan",
    hero_eyebrow: "Data · Peta · Software",
    hero_title: "Kami memahat data Anda <em>menjadi monumen.</em>",
    hero_lead: "Data publik itu batu mentah: berat, jarang dibaca, dan ada di mana-mana. Adam Mucoffa memahatnya menjadi peta, dashboard, dan alat yang benar-benar dibuka lebih dari sekali. Berlatar Ilmu Komputer dan Teknik Komputer.",
    hero_cta: "Lihat karyanya",
    hero_fig: "Seorang kaisar Romawi, ditempa dari 16.000 titik data.",
    hero_hint: "Gerakkan kursor. Ia mengikuti.",
    fact_projects: "proyek rilis, semuanya live",
    fact_patches: "patch diterima di upstream",
    fact_lang: "enak dibaca di dua bahasa",
    mq_1: "Peta",
    mq_2: "Dashboard",
    mq_3: "Pipeline data",
    mq_4: "Geospasial",
    mq_5: "Asisten AI",
    mq_6: "Open source",
    method_label: "Metode",
    method_sub: "Setiap proyek menempuh kampanye yang sama: dari bongkahan angka mentah menjadi sesuatu yang berdiri sendiri.",
    method_hint: "Terus gulir",
    m1_title: "Tambang bongkahannya.",
    m1_desc: "Angka mentah diambil dari mana pun ia tersimpan: portal pemerintah, data satelit, API terbuka. Dibersihkan, diperiksa, lalu disusun menjadi satu bongkahan padat.",
    m2_title: "Temukan sosok di dalamnya.",
    m2_desc: "Analisis mengikis yang tidak perlu sampai polanya berdiri sendiri. Pilar-pilarnya naik, dan angkanya akhirnya berbicara.",
    m3_title: "Dirikan monumennya.",
    m3_desc: "Hasilnya dirilis sebagai peta, dashboard, atau alat. Cepat, terbuka, dan dibuat agar orang kembali membukanya.",
    work_label: "Karya pilihan",
    work_title: "Empat penaklukan yang layak diklik.",
    work_sub: "Dari 22+ proyek. Semuanya live, jadi silakan diutak-atik.",
    p1_kicker: "Geospasial · Pertahanan",
    p1_hook: "Nusantara tidak pernah tidur. Begitu juga sang mata.",
    p1_desc: "Konsol pertahanan sinematik untuk Indonesia di atas globe WebGL: 200 markas militer, kapal dan pesawat militer secara live, 900 satelit yang dilacak langsung di browser, dan War Room yang memainkan skenario fiktif.",
    p2_kicker: "AI · Asisten data",
    p2_hook: "Akhirnya, datanya menjawab balik.",
    p2_desc: "Satu chatbot untuk seluruh portofolio. Tanya dalam bahasa Indonesia atau Inggris; ia menyusun query, menghitung jawabannya, menggambar grafiknya, lalu menunjukkan baris data yang dipakai. Tanpa angka karangan. Kalau datanya tidak bisa menjawab, ia bilang begitu.",
    p3_kicker: "Keamanan siber · Threat intel",
    p3_hook: "Siapa yang sedang mengetuk pintu digital Indonesia?",
    p3_desc: "Peta ancaman bergaya film hacker yang tetap jujur soal apa yang ditampilkannya. Asal serangan melengkung menuju Indonesia di globe WebGL gelap, ditimbang dari data Cloudflare Radar, sementara host lokal yang tertangkap menyebar malware atau membobol login berdenyut di tingkat kota. Pipeline membangun ulang datanya tiap dua jam.",
    p4_kicker: "Iklim · Infrastruktur",
    p4_hook: "Tempat awan menyentuh tanah.",
    p4_desc: "Atlas hidup data center dunia: 3.722 lokasi di 120 negara, lengkap dengan listrik yang dipakai, air yang diminum, dan hal yang bisa menghentikannya. Cuaca dan tujuh belas jaringan listrik masuk secara live, pemandu AI menjawab dari datanya, dan titik mana pun di bumi bisa dinilai untuk lokasi berikutnya.",
    btn_live: "Demo live",
    btn_code: "Kode",
    work_more: "Lihat semua 22+ proyek di GitHub",
    std_label: "Standar",
    std_title: "Empat kebajikan, terpahat di setiap proyek.",
    std_sub: "Para pembangun Romawi punya satu kata untuk masing-masing. Keempatnya masih berlaku untuk software.",
    std_hint: "Geser untuk yang lain",
    v1_title: "Angka yang jujur.",
    v1_desc: "Tanpa angka karangan dan tanpa grafik yang memoles. Kalau datanya tidak bisa menjawab, proyeknya mengatakannya.",
    v2_title: "Dibangun untuk bertahan.",
    v2_desc: "Tes, CI, dan cadangan menjaga tiap proyek tetap berdiri lama setelah hari rilis.",
    v3_title: "Cepat tiba di medan.",
    v3_desc: "22+ proyek sudah live. Pipeline-nya memperbarui diri sesuai jadwal, tanpa ada yang menekan tombol.",
    v4_title: "Berani di tempat yang tepat.",
    v4_desc: "Cukup sinematik untuk membuat orang menoleh, cukup teliti untuk tetap akurat.",
    tr_arti: "Perbuatan, bukan kata-kata.",
    oss_label: "Open source",
    oss_title: "Kode yang kini berdiri di library orang lain.",
    oss_sub: "Kalau alat yang diandalkan bermasalah, perbaikannya masuk di sumbernya. Semua pemakainya ikut kebagian.",
    pr_336: "Dukungan LocateControl: tombol \"temukan saya\" yang mengirim posisi GPS pengguna kembali ke Python.",
    pr_338: "Error lokasi ikut sampai ke Python, jadi aplikasi bisa bereaksi saat GPS ditolak.",
    pr_337: "Penyelamatan CI: runner tes dikunci setelah image Ubuntu baru menjatuhkan rangkaian tes Playwright.",
    pr_11312: "pydeck: array dan skalar NumPy diserialisasi jadi nilai JSON yang benar.",
    pr_11313: "pydeck: accessor berbentuk list yang diawali konstanta kini terbaca dengan benar.",
    pr_5901: "Plotly Express: grafik hierarki bisa dipakai dengan kolom warna kategorikal.",
    contact_label: "Kontak",
    contact_title: "Punya data yang belum dibaca siapa-siapa?",
    contact_sub: "Data center, energi, pasar, peta. Atau sesuatu yang perlu dibangun. Mari kita kerjakan.",
    contact_cap: "Tidak terkesan dengan data yang tidak dibaca.",
    c_email: "Email",
    c_cv: "Curriculum vitae",
    c_cv_value: "Tersedia atas permintaan",
    foot_note: "Dibuat manual. Tanpa pelacak pihak ketiga.",
    foot_privacy: "Privasi",
    foot_source: "Kode sumber",
    foot_top: "Kembali ke atas",
    foot_credit: 'Pindaian patung dari <a href="https://polyhaven.com" target="_blank" rel="noopener">Poly Haven</a> (CC0). Koleksi museum dari <a href="https://www.metmuseum.org/art/collection" target="_blank" rel="noopener">The Metropolitan Museum of Art</a>, Open Access.',
    pick_title: "Pilih bahasa",
    pick_hint: "Bisa diganti kapan saja dari bar atas.",
    close: "Tutup",
    chat_fab_sub: "Tanya soal karya saya",
    chat_label: "Pertanyaan Anda",
    chat_ph: "Tanya soal proyek, atau apa saja",
    chat_send: "Kirim",
    chat_note: 'Jawaban bersumber dari repo publik Adam. Pertanyaan dikirim ke model AI dan disimpan 180 hari, jadi jangan tulis hal pribadi. <a href="/privacy">Privasi</a>'
  };

  var STATUS = {
    merged: { en: "Merged", id: "Diterima" },
    open: { en: "In review", id: "Direview" }
  };

  var META = {
    en: null,
    id: {
      title: "Adam Mucoffa · Kami memahat data Anda menjadi monumen",
      description: "Adam Mucoffa mengubah data publik menjadi peta, dashboard, dan alat. Empat proyek unggulan, kontribusi open source, dan cara menghubunginya."
    }
  };

  /* halaman selain beranda menaruh judul Indonesianya sendiri di <html data-judul-id="..."> */
  if (root.hasAttribute("data-judul-id")) META.id = { title: root.getAttribute("data-judul-id"), description: root.getAttribute("data-desk-id") || "" };

  function simpan(kunci, nilai) {
    try {
      localStorage.setItem(kunci, nilai);
    } catch (e) {
      /* penyimpanan diblokir: pilihan hanya berlaku di halaman ini */
    }
  }

  function baca(kunci) {
    try {
      return localStorage.getItem(kunci);
    } catch (e) {
      return null;
    }
  }

  function bahasaDariUrl() {
    var q = new URLSearchParams(location.search).get("lang");
    return q === "id" || q === "en" ? q : null;
  }

  var dariUrl = bahasaDariUrl();
  var tersimpan = baca(KUNCI_BAHASA);
  var lang = dariUrl || (tersimpan === "id" ? "id" : "en");

  root.classList.add("js");
  if (lang === "id") root.classList.add("lang-pending");

  function terapkan(baru) {
    lang = baru;
    root.lang = lang;

    doc.querySelectorAll("[data-i18n]").forEach(function (el) {
      if (el._en === undefined) el._en = el.innerHTML;
      var teks = lang === "id" ? ID[el.getAttribute("data-i18n")] : el._en;
      if (teks !== undefined) el.innerHTML = teks;
    });

    doc.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      if (el._enAria === undefined) el._enAria = el.getAttribute("aria-label");
      var teks = lang === "id" ? ID[el.getAttribute("data-i18n-aria")] : el._enAria;
      if (teks) el.setAttribute("aria-label", teks);
    });

    doc.querySelectorAll("[data-i18n-ph]").forEach(function (el) {
      if (el._enPh === undefined) el._enPh = el.getAttribute("placeholder");
      var teks = lang === "id" ? ID[el.getAttribute("data-i18n-ph")] : el._enPh;
      if (teks) el.setAttribute("placeholder", teks);
    });

    doc.querySelectorAll("[data-state]").forEach(function (baris) {
      var pil = baris.querySelector("[data-pill]");
      var status = STATUS[baris.getAttribute("data-state")];
      if (pil && status) pil.textContent = status[lang];
    });

    doc.querySelectorAll("[data-set-lang]").forEach(function (tombol) {
      tombol.setAttribute("aria-pressed", String(tombol.getAttribute("data-set-lang") === lang));
    });

    var desk = doc.querySelector('meta[name="description"]');
    if (!META.en) META.en = { title: doc.title, description: desk ? desk.content : "" };
    doc.title = META[lang].title;
    if (desk) desk.content = META[lang].description;

    var url = new URL(location.href);
    if (lang === "id") url.searchParams.set("lang", "id");
    else url.searchParams.delete("lang");
    history.replaceState(null, "", url.pathname + url.search + url.hash);

    root.classList.remove("lang-pending");
    doc.dispatchEvent(new CustomEvent("am:lang", { detail: lang }));
  }

  /* ---------- kartu pemilih bahasa ---------- */
  function pasangKartu() {
    var kartu = doc.getElementById("picker");
    if (!kartu) return function () {};

    function tutup() {
      if (kartu.hidden) return;
      simpan(KUNCI_SUDAH_LIHAT, "1");
      kartu.classList.remove("show");
      root.classList.remove("picker-open");
      setTimeout(function () {
        kartu.hidden = true;
      }, 480);
    }

    var perluTampil = !dariUrl && !tersimpan && !baca(KUNCI_SUDAH_LIHAT);
    if (perluTampil) {
      setTimeout(function () {
        if (baca(KUNCI_BAHASA)) return;
        kartu.hidden = false;
        root.classList.add("picker-open");
        /* dua frame supaya transisi masuknya jalan setelah display berubah */
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            kartu.classList.add("show");
          });
        });
      }, JEDA_KARTU_MS);
    }

    var garis = kartu.querySelector(".picker-time i");
    if (garis) garis.addEventListener("animationend", tutup);
    kartu.querySelector("[data-picker-close]").addEventListener("click", tutup);
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape") tutup();
    });
    return tutup;
  }

  /* ---------- muncul saat digulir ---------- */
  function pasangMuncul() {
    var semua = doc.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      semua.forEach(function (el) {
        el.classList.add("in");
      });
      return;
    }
    var pengamat = new IntersectionObserver(
      function (entri) {
        entri.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            pengamat.unobserve(e.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    semua.forEach(function (el) {
      pengamat.observe(el);
    });
  }

  /* ---------- status PR yang masih terbuka ---------- */
  function hitungDiterima() {
    var jumlah = doc.querySelectorAll('.prs [data-state="merged"]').length;
    doc.querySelectorAll("[data-merged-count]").forEach(function (el) {
      el.textContent = String(jumlah);
    });
  }

  function pakaiStatus(baris, status) {
    if (status === "closed") {
      baris.remove();
    } else if (status === "merged" || status === "open") {
      baris.setAttribute("data-state", status);
      var pil = baris.querySelector("[data-pill]");
      if (pil) pil.textContent = STATUS[status][lang];
    }
    hitungDiterima();
  }

  function cekStatusPr() {
    var simpanan = {};
    try {
      simpanan = JSON.parse(baca(KUNCI_PR) || "{}") || {};
    } catch (e) {
      simpanan = {};
    }
    var sekarang = Date.now();

    doc.querySelectorAll(".prs [data-pr]").forEach(function (baris) {
      var kunci = baris.getAttribute("data-pr");
      var lama = simpanan[kunci];
      if (lama && sekarang - lama.t < UMUR_STATUS_PR_MS) {
        pakaiStatus(baris, lama.s);
        return;
      }
      var bagian = kunci.split("/");
      fetch("https://api.github.com/repos/" + bagian[0] + "/" + bagian[1] + "/pulls/" + bagian[2], {
        headers: { Accept: "application/vnd.github+json" }
      })
        .then(function (r) {
          return r.ok ? r.json() : null;
        })
        .then(function (pr) {
          if (!pr) return;
          var status = pr.merged_at ? "merged" : pr.state === "closed" ? "closed" : "open";
          simpanan[kunci] = { s: status, t: sekarang };
          simpan(KUNCI_PR, JSON.stringify(simpanan));
          pakaiStatus(baris, status);
        })
        .catch(function () {
          /* GitHub tidak terjangkau atau kena batas: status di HTML tetap dipakai */
        });
    });
  }

  /* ---------- logo dan "kembali ke atas" ---------- */
  var gerakHalus = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function pasangKeAtas() {
    /* header-nya sticky, jadi lompat ke #top saja tidak menggeser halaman: gulir manual ke paling atas */
    doc.querySelectorAll('a[href="#top"]').forEach(function (tautan) {
      tautan.addEventListener("click", function (e) {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: gerakHalus ? "smooth" : "auto" });
        history.replaceState(null, "", location.pathname + location.search);
      });
    });
  }

  /* ---------- menu yang menyala sesuai bagian yang sedang dibaca ---------- */
  function pasangMenuAktif() {
    var tautan = Array.prototype.slice.call(doc.querySelectorAll('.nav a[href^="#"]'));
    var bagian = tautan
      .map(function (a) {
        return doc.getElementById(a.getAttribute("href").slice(1));
      })
      .filter(Boolean);
    if (!bagian.length) return;

    var terkunci = null;
    var jedaKunci = 0;
    var antre = false;

    function tandai(id) {
      tautan.forEach(function (a) {
        if (a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
    }

    function hitung() {
      antre = false;
      if (terkunci) return;
      var garis = window.innerHeight * 0.4;
      var mentok = window.innerHeight + window.scrollY >= doc.documentElement.scrollHeight - 2;
      var aktif = "";
      if (mentok && window.scrollY > 0) {
        aktif = bagian[bagian.length - 1].id;
      } else {
        bagian.forEach(function (el) {
          var kotak = el.getBoundingClientRect();
          if (kotak.top <= garis && kotak.bottom > garis) aktif = el.id;
        });
      }
      tandai(aktif);
    }

    function lepasKunciNanti(ms) {
      clearTimeout(jedaKunci);
      jedaKunci = setTimeout(function () {
        terkunci = null;
        hitung();
      }, ms);
    }

    window.addEventListener(
      "scroll",
      function () {
        /* selama gulir halus dari klik menu, garis emas tetap di tujuan, tidak loncat-loncat */
        if (terkunci) lepasKunciNanti(160);
        if (!antre) {
          antre = true;
          requestAnimationFrame(hitung);
        }
      },
      { passive: true }
    );
    window.addEventListener("resize", hitung);

    tautan.forEach(function (a) {
      a.addEventListener("click", function () {
        terkunci = a.getAttribute("href").slice(1);
        tandai(terkunci);
        lepasKunciNanti(1200);
      });
    });

    hitung();
  }

  /* ---------- garis kemajuan di bar atas dan lukisan yang bergeser selagi digulir ---------- */
  function pasangGulir() {
    var garis = doc.querySelector("[data-gulir]");
    var bingkai = doc.querySelector("[data-geser]");
    var lukisan = bingkai && bingkai.querySelector("img");
    var antre = false;

    function hitung() {
      antre = false;
      var tinggi = window.innerHeight;
      var maks = doc.documentElement.scrollHeight - tinggi;
      if (garis) garis.style.setProperty("--gulir", maks > 0 ? Math.min(1, window.scrollY / maks).toFixed(4) : "0");
      if (!lukisan || !gerakHalus) return;
      var kotak = bingkai.getBoundingClientRect();
      if (kotak.bottom < -40 || kotak.top > tinggi + 40) return;
      /* 0 saat pita baru muncul dari bawah, 1 saat ia hilang di atas: arak-arakannya lewat dari kiri ke kanan */
      var maju = Math.min(1, Math.max(0, (tinggi - kotak.top) / (tinggi + kotak.height)));
      var lebih = Math.max(0, lukisan.offsetWidth - kotak.width);
      lukisan.style.setProperty("--geser", (-lebih * maju).toFixed(1) + "px");
    }

    window.addEventListener(
      "scroll",
      function () {
        if (!antre) {
          antre = true;
          requestAnimationFrame(hitung);
        }
      },
      { passive: true }
    );
    window.addEventListener("resize", hitung);
    if (lukisan && !lukisan.complete) lukisan.addEventListener("load", hitung);
    hitung();
  }

  /* ---------- petunjuk "geser" di deretan kartu hilang begitu kartunya digeser ---------- */
  function pasangGeser() {
    var deret = doc.querySelector(".kebajikan");
    var petunjuk = doc.querySelector(".geser-petunjuk");
    if (!deret || !petunjuk) return;
    deret.addEventListener(
      "scroll",
      function () {
        if (deret.scrollLeft > 24) petunjuk.classList.add("hilang");
      },
      { passive: true }
    );
  }

  function mulai() {
    var tutupKartu = pasangKartu();
    terapkan(lang);

    doc.querySelectorAll("[data-set-lang]").forEach(function (tombol) {
      tombol.addEventListener("click", function () {
        var pilihan = tombol.getAttribute("data-set-lang");
        simpan(KUNCI_BAHASA, pilihan);
        terapkan(pilihan);
        tutupKartu();
      });
    });

    pasangMuncul();
    pasangKeAtas();
    pasangMenuAktif();
    pasangGulir();
    pasangGeser();
    hitungDiterima();
    cekStatusPr();
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", mulai);
  else mulai();
})();
