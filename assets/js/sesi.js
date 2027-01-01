/*
 * Tombol masuk dan daftar di bar atas. Kalau browser ini pernah masuk (am.masuk), tombolnya diganti dengan foto
 * profil dan menu kecil. Server hanya ditanya dalam keadaan itu, jadi pengunjung biasa tidak menambah permintaan.
 */
(function () {
  "use strict";

  var doc = document;
  var root = doc.documentElement;

  function baca(kunci) {
    try {
      return localStorage.getItem(kunci);
    } catch (e) {
      return null;
    }
  }
  function L(en, id) {
    return root.lang === "id" ? id : en;
  }
  function el(tag, kelas, teks) {
    var e = doc.createElement(tag);
    if (kelas) e.className = kelas;
    if (teks) e.textContent = teks;
    return e;
  }

  if (baca("am.masuk") === "1") root.classList.add("pernah-masuk");

  function mulai() {
    var wadah = doc.querySelector("[data-sesi]");
    if (!wadah || !root.classList.contains("pernah-masuk")) return;
    var saya = null;

    function wajah(kelas) {
      var huruf = saya.nama.trim().split(/\s+/).slice(0, 2).map(function (k) { return k[0]; }).join("").toUpperCase();
      var a = el("span", "avatar " + (kelas || ""), huruf);
      a.setAttribute("data-peran", saya.peran);
      a.setAttribute("aria-hidden", "true");
      if (saya.foto) {
        var img = new Image(256, 256);
        img.alt = "";
        img.src = saya.foto;
        a.appendChild(img);
      }
      return a;
    }

    function tutup() {
      var menu = wadah.querySelector(".sesi-menu");
      if (menu && !menu.hidden) {
        menu.hidden = true;
        wadah.querySelector(".sesi-tombol").setAttribute("aria-expanded", "false");
      }
    }

    function gambar() {
      wadah.textContent = "";
      var tombol = el("button", "sesi-tombol");
      tombol.type = "button";
      tombol.setAttribute("aria-haspopup", "true");
      tombol.setAttribute("aria-expanded", "false");
      tombol.setAttribute("aria-label", L("Your account", "Akun Anda"));
      tombol.appendChild(wajah());
      var menu = el("div", "sesi-menu");
      menu.hidden = true;
      var id = el("div", "sesi-id");
      id.appendChild(wajah());
      var teks = el("div");
      teks.appendChild(el("b", "", saya.nama));
      teks.appendChild(el("span", "", saya.peran === "emperor" ? "Emperor" : saya.email));
      id.appendChild(teks);
      menu.appendChild(id);
      if (saya.peran === "emperor") {
        var istana = el("a", "sesi-istana", L("Open the dashboard", "Buka dashboard"));
        istana.href = "/emperor";
        menu.appendChild(istana);
      }
      var akun = el("a", "", L("My account", "Akun saya"));
      akun.href = "/account";
      menu.appendChild(akun);
      var keluar = el("button", "", L("Log out", "Keluar"));
      keluar.type = "button";
      keluar.addEventListener("click", function () {
        fetch("/api/akun", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"aksi":"keluar"}' }).catch(function () {}).then(function () {
          try {
            localStorage.removeItem("am.masuk");
            sessionStorage.removeItem("am.percakapan");
          } catch (e) {
            /* tidak apa-apa */
          }
          location.assign("/");
        });
      });
      menu.appendChild(keluar);
      tombol.addEventListener("click", function () {
        menu.hidden = !menu.hidden;
        tombol.setAttribute("aria-expanded", String(!menu.hidden));
      });
      wadah.appendChild(tombol);
      wadah.appendChild(menu);
    }

    doc.addEventListener("click", function (e) {
      if (!wadah.contains(e.target)) tutup();
    });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape") tutup();
    });

    fetch("/api/akun", { credentials: "same-origin" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (d) {
        root.classList.remove("pernah-masuk");
        if (!d) return; // server sedang tidak terjangkau: tampilkan tombol masuk yang biasa
        if (!d.pengguna) {
          try {
            localStorage.removeItem("am.masuk");
          } catch (e) {
            /* tidak apa-apa */
          }
          return;
        }
        saya = d.pengguna;
        window.amPengguna = saya;
        gambar();
        doc.addEventListener("am:lang", gambar);
        doc.addEventListener("am:pengguna", function (e) {
          saya = e.detail;
          gambar();
        });
        doc.dispatchEvent(new CustomEvent("am:masuk", { detail: saya }));
      });
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", mulai);
  else mulai();
})();
