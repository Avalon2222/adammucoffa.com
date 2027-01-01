/*
 * Statistik milik situs ini sendiri: halaman dibuka, berapa lama dan sejauh mana dibaca, bagian mana yang dilihat,
 * dan tautan mana yang diklik. Tanpa cookie, tanpa pihak ketiga. Tidak jalan untuk browser yang mengirim Do Not
 * Track atau Global Privacy Control, dan untuk pemilik situs. Lihat privacy.html dan api/jejak.js.
 */
(function () {
  "use strict";

  var doc = document;
  var nav = navigator;

  function diabaikan() {
    try {
      return localStorage.getItem("am.abaikan") === "1";
    } catch (e) {
      return false;
    }
  }
  if (nav.webdriver || nav.doNotTrack === "1" || nav.globalPrivacyControl || diabaikan()) return;

  var id = Array.prototype.map
    .call(crypto.getRandomValues(new Uint8Array(12)), function (b) { return ("0" + b.toString(16)).slice(-2); })
    .join("");
  try {
    sessionStorage.setItem("am.kunjungan", id);
  } catch (e) {
    /* tidak apa-apa */
  }

  function kirim(jenis, isi) {
    var badan = Object.assign({ jenis: jenis, id: id }, isi);
    fetch("/api/jejak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(badan), keepalive: true }).catch(function () {});
  }
  function catat(nama, label) {
    kirim("peristiwa", { nama: nama, label: label || "" });
  }

  var q = new URLSearchParams(location.search);
  var buka = { jalur: location.pathname, perujuk: doc.referrer, lebar: window.innerWidth };
  ["utm_source", "utm_medium", "utm_campaign"].forEach(function (k) {
    if (q.get(k)) buka[k] = q.get(k);
  });

  /* ---------- lama dan dalamnya membaca ---------- */
  var tampak = 0; // milidetik halaman ini benar-benar terlihat
  var sejak = doc.hidden ? 0 : Date.now();
  var gulir = 0;
  var hidup = false;
  var terkirim = "";

  function napas() {
    var kini = Date.now();
    if (sejak) {
      tampak += kini - sejak;
      sejak = doc.hidden ? 0 : kini;
    } else if (!doc.hidden) sejak = kini;
    var isi = { durasi: Math.round(tampak / 1000), gulir: gulir, hidup: hidup };
    var sidik = JSON.stringify(isi);
    if (sidik === terkirim) return;
    terkirim = sidik;
    kirim("napas", isi);
  }
  function jadwal() {
    setTimeout(function () {
      if (!doc.hidden) napas();
      jadwal();
    }, tampak < 180000 ? 20000 : 60000);
  }

  /* tanda ada orangnya: penunjuk, jari, papan ketik, atau roda. Guliran saja bisa dilakukan skrip. */
  function adaOrang() {
    if (hidup) return;
    hidup = true;
    setTimeout(napas, 1200);
  }
  ["pointermove", "pointerdown", "touchstart", "keydown", "wheel"].forEach(function (nama) {
    window.addEventListener(nama, adaOrang, { passive: true, once: true });
  });

  function ukurGulir() {
    var maks = doc.documentElement.scrollHeight - window.innerHeight;
    gulir = Math.max(gulir, maks > 0 ? Math.min(100, Math.round((window.scrollY / maks) * 100)) : 100);
  }
  window.addEventListener("scroll", ukurGulir, { passive: true });
  doc.addEventListener("visibilitychange", napas);
  window.addEventListener("pagehide", napas);

  /* ---------- bagian yang sampai dilihat ---------- */
  function amatiBagian() {
    if (!("IntersectionObserver" in window)) return;
    var pengamat = new IntersectionObserver(
      function (entri) {
        entri.forEach(function (e) {
          clearTimeout(e.target._am);
          if (!e.isIntersecting) return;
          // satu detik di tengah layar; yang cuma dilewati waktu lompat lewat menu tidak dihitung
          e.target._am = setTimeout(function () {
            pengamat.unobserve(e.target);
            catat("bagian", e.target.id);
          }, 1000);
        });
      },
      { rootMargin: "-45% 0px -45% 0px" }
    );
    ["method", "work", "standard", "open-source", "contact"].forEach(function (bagian) {
      var el = doc.getElementById(bagian);
      if (el) pengamat.observe(el);
    });
  }

  /* ---------- tautan yang diklik ---------- */
  function klik(e) {
    var a = e.target.closest && e.target.closest("a[href], [data-set-lang]");
    if (!a) return;
    if (a.hasAttribute("data-set-lang")) return catat("bahasa", a.getAttribute("data-set-lang"));
    var proyek = a.closest("article.project");
    if (proyek) return catat(a.hostname === "github.com" ? "kode" : "proyek", proyek.querySelector("h3").textContent);
    if (a.closest(".cards")) return catat("kontak", /subject=CV/.test(a.href) ? "CV" : a.protocol === "mailto:" ? "Email" : "GitHub");
    if (a.closest(".prs")) return catat("pr", a.querySelector(".pr-repo").textContent.trim());
    if (a.protocol === "mailto:") return catat("kontak", "Email");
    if (a.hostname === "github.com") return catat("github", a.closest(".hero") ? "Hero" : a.closest(".foot") ? "Footer" : "Work");
    if (a.pathname === "/register") catat("daftar", "");
  }

  function mulai() {
    buka.bahasa = doc.documentElement.lang;
    kirim("buka", buka);
    ukurGulir();
    gulir = 0;
    jadwal();
    amatiBagian();
    doc.addEventListener("click", klik, true);
    doc.addEventListener("auxclick", klik, true);
    doc.addEventListener("am:obrolan", function () {
      catat("obrolan", "");
    });
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", mulai);
  else mulai();
})();
