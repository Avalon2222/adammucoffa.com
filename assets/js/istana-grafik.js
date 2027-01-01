/*
 * Grafik istana, digambar sendiri dengan SVG dan HTML: garis, kolom, batang, barisan tiang Romawi, mosaik jam ramai,
 * dan peta titik. Warna serinya sudah diuji untuk buta warna di atas permukaan #0f0f0e: emas #c98a1e, biru #5b8def,
 * terakota #c2573a. Setiap grafik punya keterangan saat disentuh, dan angkanya juga tersedia sebagai teks.
 */

import { L, el, svg, angka, lokal } from "./alat.js";

/* ---------- keterangan yang mengikuti penunjuk ---------- */

let tip = null;
export function tunjuk(e, ...isi) {
  if (!tip) {
    tip = el("div", { class: "tip", role: "presentation" });
    document.body.append(tip);
  }
  tip.replaceChildren(...isi.flat().filter(Boolean));
  tip.classList.add("ada");
  const k = e.currentTarget && !e.clientX && e.currentTarget.getBoundingClientRect ? e.currentTarget.getBoundingClientRect() : null;
  const x = k ? k.left + k.width / 2 : e.clientX;
  const y = k ? k.top : e.clientY;
  const l = tip.offsetWidth;
  const t = tip.offsetHeight;
  tip.style.setProperty("--x", `${Math.max(8, Math.min(innerWidth - l - 8, x - l / 2))}px`);
  tip.style.setProperty("--y", `${y - t - 14 < 8 ? y + 20 : y - t - 14}px`);
}
export function lepas() {
  if (tip) tip.classList.remove("ada");
}
addEventListener("scroll", lepas, { passive: true, capture: true });

/** Atribut untuk bagian grafik yang bisa disentuh, diarahkan, atau difokus. */
export const bisaTunjuk = (isi) => ({ onpointerenter: (e) => tunjuk(e, isi()), onpointermove: (e) => tunjuk(e, isi()), onpointerleave: lepas, onfocus: (e) => tunjuk(e, isi()), onblur: lepas });
const barisTip = (judul, nilai) => [el("b", {}, nilai), el("span", {}, judul)];

/** Digambar ulang hanya kalau lebarnya berubah. */
function responsif(gambar, kelas) {
  const wadah = el("div", { class: `grafik ${kelas || ""}`.trim() });
  let lebar = 0;
  new ResizeObserver(([e]) => {
    const l = Math.round(e.contentRect.width);
    if (!l || l === lebar) return;
    lebar = l;
    wadah.replaceChildren(gambar(l));
  }).observe(wadah);
  return wadah;
}

/* ---------- sumbu waktu ---------- */

const saat = (t) => new Date(`${t}:00Z`); // titik waktunya sudah jam Jakarta
const pakai = (t, opsi) => new Intl.DateTimeFormat(lokal(), { timeZone: "UTC", ...opsi }).format(saat(t));
export function namaTitik(t, satuan) {
  if (satuan === "jam") return pakai(t, { hour: "2-digit", minute: "2-digit", hour12: false });
  if (satuan === "minggu") return `${L("Week of", "Minggu")} ${pakai(t, { day: "numeric", month: "short" })}`;
  return pakai(t, { weekday: "short", day: "numeric", month: "short" });
}
const pendek = (t, satuan) => (satuan === "jam" ? pakai(t, { hour: "2-digit", minute: "2-digit", hour12: false }) : pakai(t, { day: "numeric", month: "short" }));

function skala(maks) {
  if (maks <= 4) return [0, 1, 2, 3, 4].slice(0, Math.max(2, maks + 1));
  const kasar = maks / 4;
  const pangkat = 10 ** Math.floor(Math.log10(kasar));
  const langkah = [1, 2, 2.5, 5, 10].map((x) => x * pangkat).find((x) => x >= kasar && x % 1 === 0) || 10 * pangkat;
  return Array.from({ length: Math.ceil(maks / langkah) + 1 }, (_, i) => i * langkah);
}

function bingkai(lebar, tinggi, titik, satuan, maks) {
  const garis = skala(maks);
  const kiri = 8 + String(angka(garis.at(-1))).length * 7;
  const m = { kiri, kanan: 10, atas: 12, bawah: 26 };
  const x0 = m.kiri;
  const x1 = lebar - m.kanan;
  const y = (v) => tinggi - m.bawah - (v / garis.at(-1)) * (tinggi - m.atas - m.bawah);
  const sumbu = svg("g", { class: "sumbu" });
  for (const g of garis) sumbu.append(svg("line", { x1: x0, x2: x1, y1: y(g), y2: y(g), class: g ? "" : "dasar" }), svg("text", { x: x0 - 8, y: y(g) + 4, "text-anchor": "end" }, angka(g)));
  const muat = Math.max(2, Math.floor((x1 - x0) / 74));
  const lompat = Math.ceil(titik.length / muat);
  return { m, x0, x1, y, sumbu, label: (i) => (titik.length - 1 - i) % lompat === 0 && (lompat > 1 ? i > lompat * 0.3 : true), pendek: (i) => pendek(titik[i].t, satuan) };
}

/* ---------- garis ---------- */

/** Satu seri dari waktu ke waktu, dengan garis bidik yang bisa digeser dengan penunjuk, jari, atau tombol panah. */
export function garis(titik, { ambil, satuan, sebut, tinggi = 260 }) {
  const maks = Math.max(1, ...titik.map(ambil));
  return responsif((lebar) => {
    const b = bingkai(lebar, tinggi, titik, satuan, maks);
    const x = (i) => b.x0 + 6 + (i / Math.max(1, titik.length - 1)) * (b.x1 - b.x0 - 12);
    const alas = b.y(0);
    const p = titik.map((t, i) => [x(i), b.y(ambil(t))]);
    const jalur = p.map(([a, c], i) => `${i ? "L" : "M"}${a.toFixed(1)} ${c.toFixed(1)}`).join("");
    const puncak = p.length ? titik.reduce((a, t, i) => (ambil(t) > ambil(titik[a]) ? i : a), 0) : 0;
    const bidik = svg("g", { class: "bidik", visibility: "hidden" }, svg("line", { y1: b.m.atas, y2: alas }), svg("circle", { r: 5 }));
    const s = svg("svg", { width: lebar, height: tinggi, class: "g-garis", role: "img", tabindex: "0", "aria-label": `${sebut}: ${titik.map((t) => `${namaTitik(t.t, satuan)} ${ambil(t)}`).join(", ")}` },
      svg("defs", {}, svg("linearGradient", { id: "g-emas", x1: 0, y1: 0, x2: 0, y2: 1 }, svg("stop", { offset: "0", "stop-color": "#c98a1e", "stop-opacity": "0.28" }), svg("stop", { offset: "1", "stop-color": "#c98a1e", "stop-opacity": "0" }))),
      b.sumbu,
      svg("path", { class: "luas", d: `${jalur}L${x(titik.length - 1)} ${alas}L${x(0)} ${alas}Z`, fill: "url(#g-emas)" }),
      svg("path", { class: "seri", d: jalur, pathLength: 1 }),
      maks > 1 || ambil(titik[puncak]) ? svg("g", { class: "puncak" }, svg("circle", { cx: p[puncak][0], cy: p[puncak][1], r: 4 })) : null,
      bidik,
      titik.map((t, i) => b.label(i) && svg("text", { class: "waktu", x: x(i), y: tinggi - 6, "text-anchor": i === titik.length - 1 ? "end" : i ? "middle" : "start" }, b.pendek(i))),
    );
    let kini = -1;
    const arah = (i, e) => {
      kini = Math.max(0, Math.min(titik.length - 1, i));
      bidik.setAttribute("visibility", "visible");
      bidik.firstChild.setAttribute("x1", p[kini][0]);
      bidik.firstChild.setAttribute("x2", p[kini][0]);
      bidik.lastChild.setAttribute("cx", p[kini][0]);
      bidik.lastChild.setAttribute("cy", p[kini][1]);
      const k = s.getBoundingClientRect();
      tunjuk({ clientX: k.left + p[kini][0], clientY: e && e.pointerType === "touch" ? k.top + 10 : k.top + p[kini][1] }, barisTip(namaTitik(titik[kini].t, satuan), `${angka(ambil(titik[kini]))} ${sebut.toLowerCase()}`));
    };
    const dari = (e) => arah(Math.round(((e.clientX - s.getBoundingClientRect().left - x(0)) / Math.max(1, x(titik.length - 1) - x(0))) * (titik.length - 1)), e);
    const pergi = () => (bidik.setAttribute("visibility", "hidden"), lepas());
    s.addEventListener("pointermove", dari);
    s.addEventListener("pointerdown", dari);
    s.addEventListener("pointerleave", pergi);
    s.addEventListener("blur", pergi);
    s.addEventListener("keydown", (e) => {
      const g = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (g) (e.preventDefault(), arah(kini < 0 ? titik.length - 1 : kini + g));
    });
    return s;
  }, "g-tetap");
}

/* ---------- kolom ---------- */

export function kolomWaktu(titik, { ambil, satuan, sebut, tinggi = 200, warna = "biru" }) {
  const maks = Math.max(1, ...titik.map(ambil));
  return responsif((lebar) => {
    const b = bingkai(lebar, tinggi, titik, satuan, maks);
    const jatah = (b.x1 - b.x0) / titik.length;
    const w = Math.max(2, Math.min(24, jatah - 2));
    return svg("svg", { width: lebar, height: tinggi, role: "img", "aria-label": `${sebut}: ${titik.map((t) => `${namaTitik(t.t, satuan)} ${ambil(t)}`).join(", ")}` },
      b.sumbu,
      titik.map((t, i) => {
        const v = ambil(t);
        const x = b.x0 + i * jatah + (jatah - w) / 2;
        const y = b.y(v);
        const h = b.y(0) - y;
        const r = Math.min(4, w / 2, h);
        return [
          v ? svg("path", { class: `kolom-${warna}`, d: `M${x} ${y + h}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y + h}Z` }) : null,
          svg("rect", { class: "sentuh", x: b.x0 + i * jatah, y: b.m.atas, width: jatah, height: tinggi - b.m.atas - b.m.bawah, ...bisaTunjuk(() => barisTip(namaTitik(t.t, satuan), `${angka(v)} ${sebut.toLowerCase()}`)) }),
          b.label(i) ? svg("text", { class: "waktu", x: b.x0 + i * jatah + jatah / 2, y: tinggi - 6, "text-anchor": "middle" }, b.pendek(i)) : null,
        ];
      }),
    );
  }, "g-tetap");
}

/* ---------- batang mendatar ---------- */

/** daftar: [{ label, nilai, nilai2?, ket?, klik? }]. Dengan `seri` ada dua batang per baris dan legenda. */
export function batang(daftar, { seri = null, kosong, sebut = "" } = {}) {
  if (!daftar.length) return hampa(kosong);
  const maks = Math.max(1, ...daftar.flatMap((d) => [d.nilai, d.nilai2 || 0]));
  const total = daftar.reduce((a, d) => a + d.nilai, 0);
  const satu = (v, kelas) => el("i", { class: kelas, gaya: { "--w": (v / maks).toFixed(4) } });
  return el("div", { class: "batang-wadah" },
    seri ? el("p", { class: "legenda" }, el("span", { class: "l-emas" }, seri[0]), el("span", { class: "l-biru" }, seri[1])) : null,
    el("ul", { class: "batang" }, daftar.map((d) => {
      const isi = () => (seri ? [el("b", {}, d.label), el("span", {}, `${seri[0]} ${angka(d.nilai)} · ${seri[1]} ${angka(d.nilai2 || 0)}`)] : barisTip(`${d.label} · ${Math.round((d.nilai / total) * 100)}%`, `${angka(d.nilai)} ${sebut}`.trim()));
      const dalam = [el("span", { class: "b-label" }, d.label, d.ket ? el("em", {}, d.ket) : null), el("span", { class: "b-nilai" }, seri ? `${angka(d.nilai)} / ${angka(d.nilai2 || 0)}` : angka(d.nilai)), el("span", { class: "b-rel" }, satu(d.nilai, "b-emas"), seri ? satu(d.nilai2 || 0, "b-biru") : null)];
      return el("li", bisaTunjuk(isi), d.klik ? el("button", { type: "button", onclick: d.klik }, dalam) : el("div", {}, dalam));
    })));
}

export function hampa(teks) {
  return el("p", { class: "hampa" }, teks || L("Nothing here yet for this period.", "Belum ada apa-apa di rentang ini."));
}

/* ---------- barisan: tiang Romawi, makin sedikit yang bertahan makin pendek tiangnya ---------- */

export function tiang(daftar, { tinggi = 250 } = {}) {
  const maks = Math.max(1, daftar[0].nilai);
  return responsif((lebar) => {
    const jatah = lebar / daftar.length;
    const w = Math.min(58, jatah * 0.62);
    const lantai = tinggi - 48;
    const ruang = lantai - 64;
    const s = svg("svg", { width: lebar, height: tinggi, class: "g-tiang", role: "img", "aria-label": daftar.map((d) => `${d.label} ${d.nilai}`).join(", ") },
      svg("defs", {}, svg("linearGradient", { id: "g-pualam", x1: 0, x2: 1, y1: 0, y2: 0 }, svg("stop", { offset: "0", "stop-color": "#7a5410" }), svg("stop", { offset: "0.35", "stop-color": "#e0a53c" }), svg("stop", { offset: "0.6", "stop-color": "#c98a1e" }), svg("stop", { offset: "1", "stop-color": "#5d3f0a" }))),
      svg("path", { class: "lantai", d: `M0 ${lantai + 0.5}H${lebar}M0 ${lantai + 5.5}H${lebar}` }),
    );
    daftar.forEach((d, i) => {
      const cx = jatah * i + jatah / 2;
      const h = Math.max(d.nilai ? 6 : 0, (d.nilai / maks) * ruang);
      const atas = lantai - 8 - h;
      const g = svg("g", { class: "tiang", gaya: { "--i": i }, ...bisaTunjuk(() => barisTip(`${d.label} · ${Math.round((d.nilai / maks) * 100)}% ${L("of arrivals", "dari yang tiba")}`, `${angka(d.nilai)} ${L("people", "orang")}`)) });
      // alas, badan beralur, kepala tiang
      const a = w / 2;
      g.append(svg("rect", { class: "sentuh", x: jatah * i, y: 0, width: jatah, height: lantai }));
      g.append(svg("rect", { x: cx - a, y: lantai - 4, width: w, height: 4, fill: "url(#g-pualam)" }), svg("rect", { x: cx - a * 0.88, y: lantai - 8, width: w * 0.88, height: 3, fill: "url(#g-pualam)" }));
      if (h) {
        const bw = w * 0.72;
        g.append(svg("rect", { x: cx - bw / 2, y: atas, width: bw, height: h, fill: "url(#g-pualam)" }));
        const alur = Math.max(3, Math.floor(bw / 7));
        let dd = "";
        for (let k = 1; k < alur; k++) dd += `M${(cx - bw / 2 + (bw * k) / alur).toFixed(1)} ${atas + 1}V${lantai - 8}`;
        g.append(svg("path", { class: "alur", d: dd }));
      }
      g.append(svg("rect", { x: cx - a * 0.84, y: atas - 4, width: w * 0.84, height: 4, fill: "url(#g-pualam)" }), svg("rect", { x: cx - a, y: atas - 9, width: w, height: 5, rx: 1, fill: "url(#g-pualam)" }));
      g.append(svg("text", { class: "t-nilai", x: cx, y: atas - 18, "text-anchor": "middle" }, angka(d.nilai)));
      const kata = d.label.split(" ");
      const baris = jatah < 82 && kata.length > 1 ? [kata[0], kata.slice(1).join(" ")] : [d.label];
      baris.forEach((t, k) => g.append(svg("text", { class: "t-label", x: cx, y: lantai + 22 + k * 14, "text-anchor": "middle" }, t)));
      s.append(g);
    });
    return s;
  }, "g-tetap");
}

/* ---------- mosaik: jam ramai ---------- */

export function mosaik(kisi) {
  const maks = Math.max(1, ...kisi.flat());
  const hari = (h) => new Intl.DateTimeFormat(lokal(), { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 7 + h)));
  const urut = [1, 2, 3, 4, 5, 6, 0];
  const jam = (j) => `${String(j).padStart(2, "0")}:00`;
  return el("div", { class: "mosaik-wadah" },
    el("div", { class: "mosaik", role: "img", "aria-label": L("Visits by day and hour, Jakarta time", "Kunjungan per hari dan jam, waktu Jakarta") },
      urut.map((h) => [el("span", { class: "m-hari" }, hari(h)), kisi[h].map((n, j) => el("i", { "data-n": n ? Math.ceil((n / maks) * 5) : 0, ...bisaTunjuk(() => barisTip(`${hari(h)} ${jam(j)}–${jam((j + 1) % 24)}`, `${angka(n)} ${L("visits", "kunjungan")}`)) }))]),
      el("span", {}), Array.from({ length: 24 }, (_, j) => el("span", { class: "m-jam" }, j % 6 ? "" : String(j).padStart(2, "0"))),
    ),
    el("p", { class: "m-kunci" }, L("Quiet", "Sepi"), [0, 1, 2, 3, 4, 5].map((n) => el("i", { "data-n": n })), L("Busy", "Ramai")),
  );
}

/* ---------- peta titik ---------- */

let duniaJanji = null;
const dunia = () => (duniaJanji ||= fetch("/assets/data/dunia.json").then((r) => r.json()).catch((e) => ((duniaJanji = null), Promise.reject(e))));

export function namaNegara(kode) {
  try {
    return new Intl.DisplayNames([lokal()], { type: "region" }).of(kode) || kode;
  } catch {
    return kode;
  }
}

/** Negara yang pernah mengirim pengunjung menyala emas, makin ramai makin terang. Busurnya menuju Indonesia. */
export function peta(daftar, { live = [], pilih = null, busur = true } = {}) {
  const wadah = el("div", { class: "peta" });
  dunia().then((d) => {
    const nilai = new Map(daftar.map((n) => [n.label, n]));
    const maks = Math.max(1, ...daftar.map((n) => n.nilai));
    const hidup = new Set(live.map((l) => l.negara));
    const s = svg("svg", { viewBox: `-6 -6 ${d.l + 12} ${d.t + 12}`, role: "img", "aria-label": `${L("World map of visitors", "Peta pengunjung")}: ${daftar.slice(0, 12).map((n) => `${namaNegara(n.label)} ${n.nilai}`).join(", ")}` });
    const lapis = svg("g", {});
    const garisnya = svg("g", { class: "busur" });
    const titiknya = svg("g", {});
    const rumah = d.negara.ID.p;
    const semuaTitik = [];
    const wilayah = new Map();
    for (const [kode, n] of Object.entries(d.negara)) {
      const v = nilai.get(kode);
      const taruh = (x, y) => kode !== "-" && semuaTitik.push([x, y, kode]);
      if (n.s) taruh(n.p[0], n.p[1]);
      let j = n.s ? `M${n.p[0]} ${n.p[1]}h0` : "";
      for (let i = 0; i < n.d.length; i += 4) {
        const k = parseInt(n.d.slice(i, i + 2), 36);
        const b = parseInt(n.d.slice(i + 2, i + 4), 36);
        const x = k * d.g + (b % 2 ? d.g / 2 : 0);
        const y = b * d.g * 0.87;
        taruh(x, y);
        j += `M${x.toFixed(1)} ${y.toFixed(1)}h0`;
      }
      if (n.s && !v) continue;
      const tingkat = v ? Math.ceil(Math.sqrt(v.nilai / maks) * 4) : 0;
      const jalur = svg("path", { d: j, class: `n${tingkat}` });
      wilayah.set(kode, jalur);
      lapis.append(jalur);
      if (!v) continue;
      if (hidup.has(kode)) titiknya.append(svg("circle", { class: "nyala", cx: n.p[0], cy: n.p[1], r: 5 }));
      if (busur && kode !== "ID" && daftar.indexOf(v) < 14) {
        const [x, y] = n.p;
        const jauh = Math.hypot(rumah[0] - x, rumah[1] - y);
        garisnya.append(svg("path", { d: `M${x} ${y}Q${(x + rumah[0]) / 2} ${Math.max(6, Math.min(y, rumah[1]) - jauh * 0.28)} ${rumah[0]} ${rumah[1]}`, pathLength: 1, gaya: { "--i": daftar.indexOf(v) } }));
      }
    }
    s.append(lapis, garisnya, titiknya);

    // sela antartitik ikut milik negara terdekat, jadi keterangannya tidak berkedip waktu penunjuk bergeser
    let aktif = null;
    const cari = (e) => {
      const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse());
      let dekat = e.pointerType === "touch" ? 400 : 120;
      let kena = null;
      for (const [x, y, kode] of semuaTitik) {
        const r = (x - q.x) ** 2 + (y - q.y) ** 2;
        // negara yang punya pengunjung didahulukan supaya yang kecil tetap gampang kena
        const jarak = nilai.has(kode) ? r * 0.6 : r;
        if (jarak < dekat) [dekat, kena] = [jarak, kode];
      }
      return kena;
    };
    const sorot = (kode) => {
      if (kode === aktif) return;
      if (aktif) wilayah.get(aktif)?.classList.remove("sorot");
      aktif = kode;
      if (kode) wilayah.get(kode)?.classList.add("sorot");
      s.style.cursor = kode && nilai.has(kode) && pilih ? "pointer" : "";
    };
    const gerak = (e) => {
      const kode = cari(e);
      sorot(kode);
      if (!kode) return lepas();
      const v = nilai.get(kode);
      tunjuk(e, barisTip(namaNegara(kode), v ? `${angka(v.nilai)} ${L("visitors", "pengunjung")}` : L("No visitors yet", "Belum ada pengunjung")));
    };
    s.addEventListener("pointermove", gerak);
    s.addEventListener("pointerdown", gerak);
    s.addEventListener("pointerleave", () => (sorot(null), lepas()));
    if (pilih)
      s.addEventListener("click", (e) => {
        const kode = cari(e);
        if (kode && nilai.has(kode)) pilih(kode);
      });
    wadah.replaceChildren(s);
  }).catch(() => wadah.replaceChildren(hampa(L("The map didn't load. Refresh to try again.", "Petanya gagal dimuat. Segarkan halaman untuk mencoba lagi."))));
  return wadah;
}
