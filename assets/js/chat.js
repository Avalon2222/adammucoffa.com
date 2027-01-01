/*
 * Concierge: tombol di pojok kanan bawah dan jendela obrolannya.
 *
 * Pertanyaan dikirim ke /api/chat (lihat api/chat.js) beserta beberapa giliran terakhir. Jawaban datang
 * sebagai Markdown sederhana dan digambar lewat DOM (tebal, tautan https, daftar), tidak pernah lewat
 * innerHTML. Teks yang menempel di HTML diterjemahkan main.js; teks yang dibuat di sini punya kamus sendiri
 * dan ikut berganti saat main.js mengirim peristiwa "am:lang".
 */
(function () {
  "use strict";

  var MAKS_RIWAYAT = 8;
  var doc = document;
  var root = doc.documentElement;

  var KAMUS = {
    en: {
      sapa: "Good to see you. I'm the **Concierge**. I know every project Adam has shipped, so ask away: a repo, his open source work, or how to reach him.",
      saran: ["Which project should I open first?", "Tell me about Eye of Garuda", "What has he merged upstream?", "How do I reach Adam?"],
      mode_siap: "Knows every public repo",
      mode_ai: "AI mode · online",
      mode_faq: "Quick answers mode",
      mengetik: "Concierge is typing",
      sapa_nama: "Good to see you, {nama}. I'm the **Concierge**. Ask me about any project Adam has shipped, his open source work, or how to reach him.",
      sapa_kaisar: "Ave, Emperor. I know every repo you have shipped, and I can tell you how the site is doing today.",
      saran_kaisar: ["How many visitors did I get today?", "How was the last week?", "Which project should I open first?"],
      galat_laju: "That was a lot of questions in a short time. Give me a few minutes, or email Adam at **adammucoffa@gmail.com**.",
      galat_jaringan: "I couldn't reach the desk just now. Please try again in a moment.",
    },
    id: {
      sapa: "Senang Anda mampir. Saya **Concierge**. Saya tahu semua proyek yang pernah Adam rilis, jadi tanya saja: soal repo, kontribusi open source-nya, atau cara menghubunginya.",
      saran: ["Proyek mana yang sebaiknya dibuka dulu?", "Ceritakan soal Eye of Garuda", "Apa saja kontribusi open source-nya?", "Bagaimana cara menghubungi Adam?"],
      mode_siap: "Tahu semua repo publik",
      mode_ai: "Mode AI · online",
      mode_faq: "Mode jawaban cepat",
      mengetik: "Concierge sedang mengetik",
      sapa_nama: "Senang bertemu lagi, {nama}. Saya **Concierge**. Tanya saja soal proyek Adam, kontribusi open source-nya, atau cara menghubunginya.",
      sapa_kaisar: "Ave, Emperor. Saya hafal semua repo Anda, dan bisa melaporkan keadaan situs hari ini.",
      saran_kaisar: ["Ada berapa pengunjung hari ini?", "Bagaimana seminggu terakhir?", "Proyek mana yang sebaiknya dibuka dulu?"],
      galat_laju: "Pertanyaannya banyak sekali dalam waktu singkat. Beri saya beberapa menit, atau email Adam di **adammucoffa@gmail.com**.",
      galat_jaringan: "Saya belum bisa menghubungi meja depan. Coba lagi sebentar lagi.",
    },
  };

  function bahasa() {
    return root.lang === "id" ? "id" : "en";
  }
  function t(kunci) {
    return KAMUS[bahasa()][kunci];
  }

  /* kode acak untuk obrolan di tab ini, supaya tanya jawabnya terkumpul jadi satu percakapan */
  function kodePercakapan() {
    var kode = null;
    try {
      kode = sessionStorage.getItem("am.percakapan");
    } catch (e) {
      /* penyimpanan diblokir: kode baru tiap halaman */
    }
    if (kode) return kode;
    kode = Array.prototype.map
      .call(crypto.getRandomValues(new Uint8Array(12)), function (b) {
        return ("0" + b.toString(16)).slice(-2);
      })
      .join("");
    try {
      sessionStorage.setItem("am.percakapan", kode);
    } catch (e) {
      /* tidak apa-apa */
    }
    return kode;
  }

  /* ---------- Markdown sederhana ke DOM ---------- */

  // tautan hanya boleh https atau mailto; skema lain (javascript:, data:) dibiarkan jadi teks biasa
  var POLA_SISIP = /\*\*([^*]+?)\*\*|\[([^\]]+)\]\(((?:https:\/\/|mailto:)[^\s)]+)\)|(https:\/\/[^\s<>()\]]*[^\s<>()\].,!?;:'"])|`([^`]+)`|([A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g;

  function tautan(teks, url) {
    var a = doc.createElement("a");
    a.href = url;
    if (url.indexOf("mailto:") !== 0) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    a.textContent = teks;
    return a;
  }

  function sisipkan(induk, teks) {
    var terakhir = 0;
    var cocok;
    // pola sendiri per panggilan, karena teks tebal diurai lagi (email atau tautan di dalam **...**)
    var pola = new RegExp(POLA_SISIP.source, "g");
    while ((cocok = pola.exec(teks))) {
      if (cocok.index > terakhir) induk.appendChild(doc.createTextNode(teks.slice(terakhir, cocok.index)));
      if (cocok[1] !== undefined) {
        var tebal = doc.createElement("strong");
        sisipkan(tebal, cocok[1]);
        induk.appendChild(tebal);
      } else if (cocok[2] !== undefined) {
        induk.appendChild(tautan(cocok[2], cocok[3]));
      } else if (cocok[4] !== undefined) {
        induk.appendChild(tautan(cocok[4].replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, ""), cocok[4]));
      } else if (cocok[5] !== undefined) {
        var kode = doc.createElement("code");
        kode.textContent = cocok[5];
        induk.appendChild(kode);
      } else {
        induk.appendChild(tautan(cocok[6], "mailto:" + cocok[6]));
      }
      terakhir = pola.lastIndex;
    }
    if (terakhir < teks.length) induk.appendChild(doc.createTextNode(teks.slice(terakhir)));
  }

  function gambar(markdown) {
    var wadah = doc.createDocumentFragment();
    var daftar = null;
    var paragraf = null;
    String(markdown)
      .replace(/\r/g, "")
      .split("\n")
      .forEach(function (baris) {
        var butir = baris.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
        var berurut = /^\s*\d+[.)]\s/.test(baris);
        if (butir) {
          var jenis = berurut ? "OL" : "UL";
          if (!daftar || daftar.tagName !== jenis) {
            daftar = doc.createElement(jenis.toLowerCase());
            wadah.appendChild(daftar);
          }
          var li = doc.createElement("li");
          sisipkan(li, butir[1]);
          daftar.appendChild(li);
          paragraf = null;
        } else if (!baris.trim()) {
          daftar = null;
          paragraf = null;
        } else {
          daftar = null;
          if (paragraf) paragraf.appendChild(doc.createElement("br"));
          else {
            paragraf = doc.createElement("p");
            wadah.appendChild(paragraf);
          }
          sisipkan(paragraf, baris.replace(/^#{1,6}\s+/, ""));
        }
      });
    return wadah;
  }

  /* ---------- jendela obrolan ---------- */

  function mulai() {
    var tombol = doc.getElementById("chat-fab");
    var panel = doc.getElementById("chat");
    if (!tombol || !panel) return;

    var log = doc.getElementById("chat-log");
    var saran = doc.getElementById("chat-chips");
    var form = doc.getElementById("chat-form");
    var masukan = doc.getElementById("chat-input");
    var kirimBtn = form.querySelector(".chat-send");
    var labelMode = doc.getElementById("chat-mode");

    var riwayat = []; // {role, content} yang dikirim ke server
    var sibuk = false;
    var mode = "siap";
    var sambutan = null;
    var percakapan = kodePercakapan();

    tombol.hidden = false;

    function gulirBawah() {
      log.scrollTop = log.scrollHeight;
    }

    function gelembung(peran, teks) {
      var el = doc.createElement("div");
      el.className = "msg " + (peran === "user" ? "msg-user" : "msg-bot");
      if (peran === "user") el.textContent = teks;
      else el.appendChild(gambar(teks));
      log.appendChild(el);
      // jawaban yang lebih tinggi dari jendelanya dibaca dari awal, bukan dari ujung bawah
      if (peran !== "user" && el.offsetHeight > log.clientHeight - 24) log.scrollTop = el.offsetTop - 12;
      else gulirBawah();
      return el;
    }

    function tulisMode() {
      labelMode.textContent = t("mode_" + mode);
      labelMode.setAttribute("data-mode", mode);
    }

    function isiSaran() {
      saran.textContent = "";
      if (riwayat.length) {
        saran.hidden = true;
        return;
      }
      saran.hidden = false;
      var saya = window.amPengguna;
      t(saya && saya.peran === "emperor" ? "saran_kaisar" : "saran").forEach(function (teks) {
        var b = doc.createElement("button");
        b.type = "button";
        b.className = "chip";
        b.textContent = teks;
        b.addEventListener("click", function () {
          tanya(teks);
        });
        saran.appendChild(b);
      });
    }

    function sapa() {
      if (sambutan) sambutan.remove();
      var saya = window.amPengguna;
      var teks = !saya ? t("sapa") : saya.peran === "emperor" ? t("sapa_kaisar") : t("sapa_nama").replace("{nama}", saya.nama.split(" ")[0].replace(/[*`[\]]/g, ""));
      sambutan = gelembung("assistant", teks);
      if (log.firstChild !== sambutan) log.insertBefore(sambutan, log.firstChild);
    }

    function aturTinggi() {
      masukan.style.height = "auto";
      masukan.style.height = Math.min(masukan.scrollHeight, 112) + "px";
    }

    function setSibuk(nilai) {
      sibuk = nilai;
      kirimBtn.disabled = nilai;
      panel.classList.toggle("busy", nilai);
    }

    function tanya(teks) {
      teks = String(teks || "").trim();
      if (!teks || sibuk) return;
      if (!riwayat.length) doc.dispatchEvent(new CustomEvent("am:obrolan"));
      riwayat.push({ role: "user", content: teks });
      gelembung("user", teks);
      isiSaran();
      masukan.value = "";
      aturTinggi();
      setSibuk(true);

      var tunggu = doc.createElement("div");
      tunggu.className = "msg msg-bot typing";
      tunggu.setAttribute("role", "status");
      tunggu.setAttribute("aria-label", t("mengetik"));
      for (var i = 0; i < 3; i++) tunggu.appendChild(doc.createElement("i"));
      log.appendChild(tunggu);
      gulirBawah();

      fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang: bahasa(), percakapan: percakapan, messages: riwayat.slice(-MAKS_RIWAYAT) }),
      })
        .then(function (res) {
          if (res.status === 429) return { galat: "galat_laju" };
          if (!res.ok) return { galat: "galat_jaringan" };
          return res.json();
        })
        .catch(function () {
          return { galat: "galat_jaringan" };
        })
        .then(function (data) {
          tunggu.remove();
          if (!data || data.galat || !data.jawaban) {
            // pertanyaan yang gagal tidak ikut riwayat, supaya bisa dicoba lagi dengan bersih
            riwayat.pop();
            gelembung("assistant", t((data && data.galat) || "galat_jaringan")).classList.add("msg-err");
          } else {
            riwayat.push({ role: "assistant", content: data.jawaban });
            gelembung("assistant", data.jawaban);
            mode = data.mode === "ai" ? "ai" : "faq";
            tulisMode();
          }
          setSibuk(false);
          if (window.matchMedia("(hover: hover)").matches) masukan.focus();
        });
    }

    function buka() {
      panel.hidden = false;
      root.classList.add("chat-open");
      tombol.setAttribute("aria-expanded", "true");
      if (!sambutan) {
        sapa();
        isiSaran();
        tulisMode();
      }
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          panel.classList.add("show");
        });
      });
      // di layar sentuh fokus otomatis memunculkan keyboard dan menutupi sapaan
      if (window.matchMedia("(hover: hover)").matches) masukan.focus();
    }

    function tutup() {
      if (panel.hidden) return;
      panel.classList.remove("show");
      root.classList.remove("chat-open");
      tombol.setAttribute("aria-expanded", "false");
      setTimeout(function () {
        if (!panel.classList.contains("show")) panel.hidden = true;
      }, 280);
      tombol.focus();
    }

    tombol.addEventListener("click", function () {
      if (panel.hidden || !panel.classList.contains("show")) buka();
      else tutup();
    });
    panel.querySelector("[data-chat-close]").addEventListener("click", tutup);
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.hidden) tutup();
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      tanya(masukan.value);
    });
    masukan.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        tanya(masukan.value);
      }
    });
    masukan.addEventListener("input", aturTinggi);

    function sapaUlang() {
      if (!sambutan) return;
      tulisMode();
      if (!riwayat.length) {
        sapa();
        isiSaran();
      }
    }
    doc.addEventListener("am:lang", sapaUlang);
    doc.addEventListener("am:masuk", sapaUlang);

    /* tautan dari halaman lain: /#chat langsung membuka jendelanya */
    if (location.hash === "#chat") buka();
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", mulai);
  else mulai();
})();
