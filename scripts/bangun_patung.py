#!/usr/bin/env python3
"""
Membangun aset patung untuk adegan WebGL di halaman depan.

Sumbernya dua model pindaian berlisensi CC0 dari Poly Haven (https://polyhaven.com):
  - marble_bust_01   -> "kaisar" (bust marmer di hero)
  - horse_statue_01  -> "kuda"   (kuda yang muncul di bagian metode)

Unduh paket glTF 2K masing-masing (berikut peta AO-nya), lalu jalankan:

    python3 scripts/bangun_patung.py /folder/sumber assets/sculpt

Folder sumber berisi  <nama>/<nama>.gltf, <nama>/<nama>.bin, dan <nama>/textures/*.jpg.
Butuh numpy dan Pillow. Hasilnya untuk tiap patung:

    <nama>.bin            mesh terkuantisasi + titik-titik permukaan (lihat tulis_bin)
    <nama>-warna-2k.webp  albedo            (juga versi 1k)
    <nama>-relief-2k.jpg  R,G = normal, B = ambient occlusion  (juga versi 1k)
"""
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image

MAGIC = 0x31544150  # "PAT1"
TIPE = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
LEBAR = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def baca_gltf(folder: Path, nama: str):
    """Mengembalikan (posisi, normal, uv, indeks) dengan semua primitif digabung dan morph target diterapkan."""
    g = json.loads((folder / f"{nama}.gltf").read_text())
    data = (folder / g["buffers"][0]["uri"]).read_bytes()

    def akses(i):
        a = g["accessors"][i]
        bv = g["bufferViews"][a["bufferView"]]
        awal = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        n = a["count"] * LEBAR[a["type"]]
        arr = np.frombuffer(data, dtype=TIPE[a["componentType"]], count=n, offset=awal)
        return arr.reshape(a["count"], LEBAR[a["type"]]).astype(np.float64 if a["componentType"] == 5126 else np.int64)

    mesh = g["meshes"][0]
    bobot = mesh.get("weights", [])
    geser = np.array(g["nodes"][0].get("translation", [0, 0, 0]), dtype=np.float64)
    P, N, UV, F = [], [], [], []
    dasar = 0
    for prim in mesh["primitives"]:
        at = prim["attributes"]
        p, n, uv = akses(at["POSITION"]), akses(at["NORMAL"]), akses(at["TEXCOORD_0"])
        for k, target in enumerate(prim.get("targets", [])):
            w = bobot[k] if k < len(bobot) else 0
            if w:
                p = p + w * akses(target["POSITION"])
                if "NORMAL" in target:
                    n = n + w * akses(target["NORMAL"])
        f = akses(prim["indices"]).reshape(-1, 3) + dasar
        dasar += len(p)
        P.append(p + geser)
        N.append(n)
        UV.append(uv)
        F.append(f)
    P, N, UV, F = np.vstack(P), np.vstack(N), np.vstack(UV), np.vstack(F)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    return P, N, UV, F


def ambil(tekstur: np.ndarray, uv: np.ndarray):
    """Sampel bilinear; uv glTF: (0,0) di kiri atas gambar."""
    t, l = tekstur.shape[:2]
    x = np.clip(uv[:, 0] % 1.0 * l - 0.5, 0, l - 1.001)
    y = np.clip(uv[:, 1] % 1.0 * t - 0.5, 0, t - 1.001)
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    a, b = tekstur[y0, x0], tekstur[y0, x0 + 1]
    c, d = tekstur[y0 + 1, x0], tekstur[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def tabur_titik(P, N, UV, F, jumlah, rng, lipat=6):
    """Titik acak merata di permukaan, lalu dijarangkan (Poisson disk) supaya tidak menggumpal."""
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]
    luas = 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1)
    m = jumlah * lipat
    tri = rng.choice(len(F), size=m, p=luas / luas.sum())
    r1, r2 = np.sqrt(rng.random(m)), rng.random(m)
    w = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], axis=1)
    pos = (P[F[tri]] * w[:, :, None]).sum(axis=1)

    def jarangkan(radius):
        sel = np.floor(pos / radius).astype(np.int64)
        kisi, terima = {}, []
        r2_ = radius * radius
        for i in range(m):
            cx, cy, cz = sel[i]
            ok = True
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    for dz in (-1, 0, 1):
                        for j in kisi.get((cx + dx, cy + dy, cz + dz), ()):
                            d = pos[i] - pos[j]
                            if d[0] * d[0] + d[1] * d[1] + d[2] * d[2] < r2_:
                                ok = False
                                break
                        if not ok:
                            break
                    if not ok:
                        break
                if not ok:
                    break
            if ok:
                kisi.setdefault((cx, cy, cz), []).append(i)
                terima.append(i)
        return terima

    lo, hi = 0.0, np.sqrt(luas.sum() / jumlah) * 1.6
    pilih = None
    for _ in range(9):
        tengah = (lo + hi) / 2
        hasil = jarangkan(tengah)
        if len(hasil) >= jumlah:
            lo, pilih = tengah, hasil
        else:
            hi = tengah
    pilih = np.array(pilih[:jumlah] if pilih else jarangkan(lo)[:jumlah])
    rng.shuffle(pilih)
    return tri[pilih], w[pilih], pos[pilih]


def normal_rinci(P, N, UV, F, tri, w, peta_normal):
    """Normal tiap titik setelah dibelokkan peta normal (ruang tangen -> ruang objek)."""
    f = F[tri]
    n = (N[f] * w[:, :, None]).sum(axis=1)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    uv = (UV[f] * w[:, :, None]).sum(axis=1)
    e1, e2 = P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]
    d1, d2 = UV[f[:, 1]] - UV[f[:, 0]], UV[f[:, 2]] - UV[f[:, 0]]
    det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]
    det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]
    T = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / det
    B = (e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) / det
    T -= n * (T * n).sum(axis=1, keepdims=True)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    B -= n * (B * n).sum(axis=1, keepdims=True)
    B /= np.maximum(np.linalg.norm(B, axis=1, keepdims=True), 1e-9)
    tn = ambil(peta_normal, uv)[:, :3] / 255.0 * 2 - 1
    # peta normal gaya OpenGL (hijau = atas gambar), sedangkan v glTF bertambah ke bawah: balik komponen y
    hasil = T * tn[:, 0:1] - B * tn[:, 1:2] + n * np.maximum(tn[:, 2:3], 0.2)
    hasil /= np.maximum(np.linalg.norm(hasil, axis=1, keepdims=True), 1e-9)
    return hasil, uv


def tulis_bin(jalur: Path, P, N, UV, F, tp, tn, teduh):
    """
    Susunan berkas (little endian), tiap bagian dibulatkan ke kelipatan 4 byte:
      kepala  uint32 x 8 : magic, jumlah verteks, jumlah indeks, jumlah titik, 4 cadangan
      posisi  int16  x 3 per verteks   (dinormalkan: kotak pembatas terpanjang = -1..1, berpusat di tengah)
      normal  int8   x 3 per verteks
      uv      uint16 x 2 per verteks
      indeks  uint16
      titik   int16  x 3 per titik, lalu normal int8 x 3 per titik, lalu teduh uint8 per titik
    """
    def lapis(arr):
        b = arr.tobytes()
        return b + b"\0" * (-len(b) % 4)

    q16 = lambda v: np.clip(np.round(v * 32767), -32767, 32767).astype("<i2")
    q8 = lambda v: np.clip(np.round(v * 127), -127, 127).astype(np.int8)
    assert len(P) < 65536 and UV.min() >= 0 and UV.max() <= 1
    isi = struct.pack("<8I", MAGIC, len(P), F.size, len(tp), 0, 0, 0, 0)
    isi += lapis(q16(P)) + lapis(q8(N)) + lapis(np.round(UV * 65535).astype("<u2")) + lapis(F.astype("<u2"))
    isi += lapis(q16(tp)) + lapis(q8(tn)) + lapis(np.clip(np.round(teduh * 255), 0, 255).astype(np.uint8))
    jalur.write_bytes(isi)


def gelapkan_alas_kayu(warna: np.ndarray):
    """Alas kayu cokelat pada model kuda diubah jadi batu gelap supaya menyatu dengan marmernya."""
    f = warna.astype(np.float32) / 255
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    maks, min_ = f.max(axis=2), f.min(axis=2)
    jenuh = (maks - min_) / np.maximum(maks, 1e-4)
    kayu = np.clip((jenuh - 0.38) / 0.2, 0, 1) * (r > b)
    abu = (0.3 * r + 0.59 * g + 0.11 * b)[..., None]
    batu = np.concatenate([abu * 0.2 + 0.03, abu * 0.18 + 0.026, abu * 0.17 + 0.024], axis=2)
    return np.clip((f * (1 - kayu[..., None]) + batu * kayu[..., None]) * 255, 0, 255).astype(np.uint8)


def bangun(sumber: Path, keluar: Path, nama_sumber: str, nama: str, jumlah_titik: int, alas_kayu=False):
    folder = sumber / nama_sumber
    P, N, UV, F = baca_gltf(folder, nama_sumber)
    tengah = (P.min(axis=0) + P.max(axis=0)) / 2
    skala = (P.max(axis=0) - P.min(axis=0)).max() / 2
    P = (P - tengah) / skala

    def buka(akhiran):
        return np.asarray(Image.open(folder / "textures" / f"{nama_sumber}_{akhiran}_2k.jpg").convert("RGB"))

    warna, normal, ao = buka("diff"), buka("nor_gl"), buka("ao")
    if alas_kayu:
        warna = gelapkan_alas_kayu(warna)

    rng = np.random.default_rng(22)
    tri, w, tp = tabur_titik(P, N, UV, F, jumlah_titik, rng)
    tn, tuv = normal_rinci(P, N, UV, F, tri, w, normal.astype(np.float64))
    terang = ambil(warna.astype(np.float64), tuv) @ np.array([0.2126, 0.7152, 0.0722]) / 255
    oklusi = ambil(ao.astype(np.float64), tuv)[:, 0] / 255
    teduh = np.clip(terang / max(np.percentile(terang, 95), 1e-3), 0, 1) * (0.35 + 0.65 * oklusi)
    tulis_bin(keluar / f"{nama}.bin", P, N, UV, F, tp, tn, teduh)

    relief = np.dstack([normal[..., 0], normal[..., 1], ao[..., 0]])
    for sisi, label in ((2048, "2k"), (1024, "1k")):
        Image.fromarray(warna).resize((sisi, sisi), Image.LANCZOS).save(keluar / f"{nama}-warna-{label}.webp", quality=84, method=6)
        Image.fromarray(relief).resize((sisi, sisi), Image.LANCZOS).save(keluar / f"{nama}-relief-{label}.jpg", quality=88, subsampling=0, optimize=True)
    print(f"{nama}: {len(P)} verteks, {len(F)} segitiga, {len(tp)} titik")


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    sumber, keluar = Path(sys.argv[1]), Path(sys.argv[2])
    keluar.mkdir(parents=True, exist_ok=True)
    bangun(sumber, keluar, "marble_bust_01", "kaisar", 16000)
    bangun(sumber, keluar, "horse_statue_01", "kuda", 20000, alas_kayu=True)


if __name__ == "__main__":
    main()
