/*
 * Patung WebGL: bust kaisar di hero dan kuda di bagian metode.
 *
 * Tiap patung adalah model pindaian (assets/sculpt/*.bin, lihat scripts/bangun_patung.py) yang digambar
 * dua kali: sebagai awan titik ("data") dan sebagai permukaan padat (logam atau marmer). Uniform `buka`
 * menyapu dari bawah ke atas: di bawah garis sapuan patungnya sudah padat, di atasnya masih titik-titik.
 * Tanpa pustaka luar; kalau WebGL tidak tersedia, gambar diam di HTML tetap tampil.
 */
(function () {
  "use strict";

  var doc = document;
  var root = doc.documentElement;
  var TENANG = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var MAGIC = 0x31544150;
  var FOV = (26 * Math.PI) / 180;
  /* sama dengan titik pindah tata letak di style.css */
  var LEBAR_MEJA = 900;

  /* ---------- shader ---------- */

  var VS_PADAT = [
    "attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv;",
    "uniform mat4 uProj; uniform mat3 uRot; uniform vec3 uGeser; uniform float uSkala;",
    "varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vH; varying vec3 vL;",
    "void main(){",
    "  vec3 p = uRot * (aPos * uSkala) + uGeser;",
    "  vW = p; vN = uRot * aNor; vUv = aUv; vH = aPos.y * 0.5 + 0.5; vL = aPos;",
    "  gl_Position = uProj * vec4(p, 1.0);",
    "}"
  ].join("\n");

  var FS_PADAT = [
    "#extension GL_OES_standard_derivatives : enable",
    "precision highp float;",
    "uniform sampler2D uWarna; uniform sampler2D uRelief;",
    "uniform vec3 uKamera; uniform float uBuka; uniform float uLogam; uniform float uRaster; uniform float uSel;",
    "uniform float uPudar; uniform vec3 uBara; uniform float uTurunan;",
    "uniform sampler2D uStudio; uniform float uPutarStudio; uniform float uTimbul;",
    "varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying float vH; varying vec3 vL;",
    "float acak(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }",
    "float riak(vec3 p){",
    "  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);",
    "  return mix(mix(mix(acak(i), acak(i + vec3(1,0,0)), f.x), mix(acak(i + vec3(0,1,0)), acak(i + vec3(1,1,0)), f.x), f.y),",
    "             mix(mix(acak(i + vec3(0,0,1)), acak(i + vec3(1,0,1)), f.x), mix(acak(i + vec3(0,1,1)), acak(i + vec3(1,1,1)), f.x), f.y), f.z);",
    "}",
    /* lampu studio: persegi lembut di arah f, dilihat dari arah pantul r */
    "float lampu(vec3 r, vec3 f, vec3 atas, vec2 sisi, float lembut){",
    "  float d = dot(r, f); if (d <= 0.0) return 0.0;",
    "  vec3 kanan = normalize(cross(atas, f)); vec3 naik = cross(f, kanan);",
    "  vec2 q = abs(vec2(dot(r, kanan), dot(r, naik)) / d);",
    "  vec2 e = smoothstep(sisi, sisi * (1.0 - lembut), q);",
    "  return e.x * e.y;",
    "}",
    /* pantulan: foto studio gelap (equirectangular) ditambah dua lampu garis di belakang untuk garis tepi */
    "vec3 studio(vec3 r){",
    "  float u = atan(r.z, r.x) * 0.15915494 + 0.5 + uPutarStudio;",
    "  float v = acos(clamp(r.y, -1.0, 1.0)) * 0.31830989;",
    "  float e = texture2D(uStudio, vec2(u, v)).r;",
    "  vec3 c = vec3(pow(e, 2.2) * 5.5);",
    "  c += 3.4 * lampu(r, normalize(vec3(-0.76, 0.06, -0.65)), vec3(0,1,0), vec2(0.07, 1.00), 0.60);",
    "  c += 2.4 * lampu(r, normalize(vec3(0.70, 0.18, -0.69)), vec3(0,1,0), vec2(0.10, 0.80), 0.60);",
    "  return c;",
    "}",
    "vec3 peta(vec3 x){ x = max(x, 0.0); return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }",
    "void main(){",
    "  float h = vH + (riak(vL * 7.0) - 0.5) * 0.10;",
    "  if (h > uBuka) discard;",
    "  vec3 N = normalize(vN);",
    "  vec3 V = normalize(uKamera - vW);",
    "  if (dot(N, V) < 0.0) N = -N;",
    "  vec4 rl = texture2D(uRelief, vUv);",
    "  float ao = mix(1.0, rl.b, 0.9);",
    "  if (uTurunan > 0.5) {",
    "    vec3 q0 = dFdx(vW); vec3 q1 = dFdy(vW); vec2 s0 = dFdx(vUv); vec2 s1 = dFdy(vUv);",
    "    vec3 q1p = cross(q1, N); vec3 q0p = cross(N, q0);",
    "    vec3 T = q1p * s0.x + q0p * s1.x; vec3 B = q1p * s0.y + q0p * s1.y;",
    "    float det = max(dot(T, T), dot(B, B));",
    "    float sk = det == 0.0 ? 0.0 : inversesqrt(det);",
    "    vec2 n2 = (rl.rg * 2.0 - 1.0) * uTimbul; n2.y = -n2.y;",
    "    float nz = sqrt(max(1.0 - dot(n2, n2), 0.04));",
    "    N = normalize(T * (n2.x * sk) + B * (n2.y * sk) + N * nz);",
    "  }",
    "  float nv = max(dot(N, V), 0.0);",
    "  float fres = pow(1.0 - nv, 4.0);",
    /* marmer: difus lembut dengan tiga lampu, kilap tipis */
    "  vec3 alb = pow(texture2D(uWarna, vUv).rgb, vec3(2.2));",
    "  alb = mix(alb, vec3(dot(alb, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.0, 0.975, 0.93), 0.7) * 0.8;",
    "  vec3 Lk = normalize(vec3(-0.66, 0.54, 0.40)); vec3 Li = normalize(vec3(0.85, 0.05, 0.35)); vec3 Lr = normalize(vec3(0.55, 0.35, -0.76));",
    "  float dk = max((dot(N, Lk) + 0.05) / 1.05, 0.0);",
    "  float di = max((dot(N, Li) + 0.4) / 1.4, 0.0);",
    "  float dr = max(dot(N, Lr), 0.0);",
    "  float ao2 = ao * ao;",
    "  vec3 batu = alb * (vec3(1.0, 0.965, 0.90) * 2.3 * pow(dk, 1.6) + vec3(0.62, 0.68, 0.80) * 0.05 * di + vec3(1.0, 0.9, 0.72) * 2.2 * dr * dr + vec3(0.012)) * ao2;",
    "  vec3 Hk = normalize(Lk + V);",
    "  batu += vec3(1.0, 0.96, 0.9) * pow(max(dot(N, Hk), 0.0), 60.0) * 0.5 * ao2 * dk;",
    "  batu += vec3(1.0, 0.92, 0.78) * fres * 0.16 * ao2;",
    /* logam: pantulan lampu studio */
    "  vec3 R = reflect(-V, N);",
    "  vec3 besi = studio(R) * mix(vec3(0.80, 0.81, 0.84), vec3(1.0), fres) * (0.22 + 0.78 * ao);",
    "  besi += vec3(0.004);",
    "  vec3 col = mix(batu, besi, uLogam);",
    "  float tepi = smoothstep(uBuka - 0.045, uBuka, h) * step(uBuka, 1.2);",
    "  col += uBara * tepi * tepi * 9.0;",
    "  col = pow(peta(col), vec3(1.0 / 2.2));",
    "  col = mix(col, col * col * (3.0 - 2.0 * col), mix(0.5, 0.55, uLogam));",
    /* raster: titik-titik cetak mengikuti terang gelap */
    "  if (uRaster > 0.001) {",
    "    float L = dot(col, vec3(0.299, 0.587, 0.114));",
    "    vec2 g = gl_FragCoord.xy / uSel; g = vec2(g.x + g.y, g.x - g.y) * 0.7071;",
    "    float d = length(fract(g) - 0.5);",
    "    float jari = sqrt(clamp(L * 1.25, 0.0, 1.0)) * 0.62;",
    "    float titik = smoothstep(jari, jari - 0.14, d);",
    "    col = mix(col, vec3(0.93, 0.90, 0.84) * titik, uRaster);",
    "  }",
    "  gl_FragColor = vec4(col * uPudar, uPudar);",
    "}"
  ].join("\n");

  var VS_TITIK = [
    "attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aAlt0; attribute vec3 aAlt1; attribute vec3 aAcak;",
    "uniform mat4 uProj; uniform mat3 uRot; uniform vec3 uGeser; uniform float uSkala; uniform vec3 uKamera;",
    "uniform float uF1; uniform float uF2; uniform float uBuka; uniform float uWaktu; uniform float uUkuran; uniform float uPudar;",
    "varying float vTerang; varying float vAlfa; varying float vHangat;",
    "float halus(float x){ x = clamp(x, 0.0, 1.0); return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }",
    "void main(){",
    "  float s1 = halus(uF1 * 1.55 - aAcak.x * 0.55);",
    "  float s2 = halus(uF2 * 1.55 - aAcak.y * 0.55);",
    "  vec3 a = mix(aAlt0, aAlt1, s1);",
    "  vec3 p = mix(a, aPos * uSkala, s2);",
    "  float busur = sin(s2 * 3.14159);",
    "  p += busur * 0.22 * vec3(sin(aAcak.x * 41.0 + 1.3), cos(aAcak.y * 37.0), sin(aAcak.x * 23.0 + aAcak.y * 11.0));",
    "  float lepas = (1.0 - s2);",
    "  p += lepas * 0.010 * vec3(sin(uWaktu * 0.9 + aAcak.x * 50.0), cos(uWaktu * 0.8 + aAcak.y * 50.0), sin(uWaktu * 0.7 + aAcak.x * 31.0));",
    "  vec3 w = uRot * p + uGeser;",
    "  vec3 N = uRot * aNor;",
    "  vec3 V = normalize(uKamera - w);",
    "  float hadap = dot(N, V);",
    "  float lit = max((dot(N, normalize(vec3(-0.55, 0.62, 0.56))) + 0.3) / 1.3, 0.0);",
    "  float rim = pow(1.0 - max(hadap, 0.0), 3.0);",
    "  float bentuk = (0.10 + 1.15 * lit * lit + 0.55 * rim) * (0.45 + 0.55 * aAcak.z);",
    "  float kelip = 0.72 + 0.28 * sin(uWaktu * (0.6 + aAcak.y * 1.3) + aAcak.x * 60.0);",
    "  vTerang = mix((0.34 + 0.5 * aAcak.y) * kelip, bentuk, s2);",
    "  float h = aPos.y * 0.5 + 0.5;",
    "  float sisa = smoothstep(uBuka - 0.03, uBuka + 0.03, h);",
    "  float depan = mix(1.0, smoothstep(-0.25, 0.05, hadap), s2);",
    "  vAlfa = sisa * depan * uPudar;",
    "  vHangat = smoothstep(uBuka + 0.10, uBuka, h) * step(0.001, uBuka);",
    "  gl_Position = uProj * vec4(w, 1.0);",
    "  gl_PointSize = uUkuran * (0.62 + 0.75 * aAcak.x) * (1.0 + 0.9 * vHangat) / gl_Position.w;",
    "}"
  ].join("\n");

  var FS_TITIK = [
    "precision mediump float;",
    "uniform vec3 uTinta; uniform vec3 uBara;",
    "varying float vTerang; varying float vAlfa; varying float vHangat;",
    "void main(){",
    "  float d = length(gl_PointCoord - 0.5);",
    "  float a = smoothstep(0.5, 0.18, d) * vAlfa;",
    "  if (a < 0.004) discard;",
    "  vec3 c = mix(uTinta * vTerang, uBara * 2.2, vHangat * 0.85);",
    "  gl_FragColor = vec4(c * a, a);",
    "}"
  ].join("\n");

  /* ---------- pembantu ---------- */

  function susun(gl, vs, fs) {
    function rakit(jenis, teks) {
      var s = gl.createShader(jenis);
      gl.shaderSource(s, teks);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
      return s;
    }
    var p = gl.createProgram();
    gl.attachShader(p, rakit(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, rakit(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "program");
    var u = {};
    var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var info = gl.getActiveUniform(p, i);
      u[info.name] = gl.getUniformLocation(p, info.name);
    }
    return { p: p, u: u };
  }

  function penyangga(gl, target, data) {
    var b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return b;
  }

  function atribut(gl, prog, nama, buf, ukuran, tipe, normal) {
    var lok = gl.getAttribLocation(prog.p, nama);
    if (lok < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(lok);
    gl.vertexAttribPointer(lok, ukuran, tipe, normal, 0, 0);
  }

  function muatGambar(url) {
    return new Promise(function (ok, gagal) {
      var g = new Image();
      g.decoding = "async";
      g.onload = function () {
        ok(g);
      };
      g.onerror = function () {
        gagal(new Error("gambar " + url));
      };
      g.src = url;
    });
  }

  function tekstur(gl, gambar, keliling) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    if (gambar && keliling) {
      /* peta studio: tanpa mipmap supaya sambungan kiri-kanannya tidak terlihat */
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gambar);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    } else if (gambar) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, gambar);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      var an = gl.getExtension("EXT_texture_filter_anisotropic");
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }

  function bacaBin(buf) {
    var kepala = new Uint32Array(buf, 0, 8);
    if (kepala[0] !== MAGIC) throw new Error("berkas patung tidak dikenal");
    var nv = kepala[1];
    var ni = kepala[2];
    var nt = kepala[3];
    var o = 32;
    function ambil(Jenis, jumlah) {
      var arr = new Jenis(buf, o, jumlah);
      o += Math.ceil((jumlah * Jenis.BYTES_PER_ELEMENT) / 4) * 4;
      return arr;
    }
    return {
      pos: ambil(Int16Array, nv * 3),
      nor: ambil(Int8Array, nv * 3),
      uv: ambil(Uint16Array, nv * 2),
      idx: ambil(Uint16Array, ni),
      tPos: ambil(Int16Array, nt * 3),
      tNor: ambil(Int8Array, nt * 3),
      tTeduh: ambil(Uint8Array, nt),
      nTitik: nt
    };
  }

  /* pengacak berbiji supaya susunan titik sama di tiap kunjungan */
  function pengacak(biji) {
    var s = biji >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- susunan titik sebelum jadi patung ---------- */

  /* debu: tiap titik terlempar menjauh dari tempatnya di patung */
  function susunDebu(data, skala, acak) {
    var n = data.nTitik;
    var out = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      var x = (data.tPos[i * 3] / 32767) * skala;
      var y = (data.tPos[i * 3 + 1] / 32767) * skala;
      var z = (data.tPos[i * 3 + 2] / 32767) * skala;
      var sudut = acak() * 6.2832;
      var jauh = 0.5 + acak() * 1.5;
      var naik = (acak() - 0.5) * 1.6;
      out[i * 3] = x * 1.25 + Math.cos(sudut) * jauh;
      out[i * 3 + 1] = y * 1.1 + naik;
      out[i * 3 + 2] = z * 1.25 + Math.sin(sudut) * jauh * 0.8;
    }
    return out;
  }

  /* balok: kisi titik rapi, seperti bongkah batu yang belum disentuh */
  function susunBalok(n, acak, sempit) {
    var out = new Float32Array(n * 3);
    var sisi = sempit ? [1.0, 1.45, 0.85] : [1.5, 1.7, 1.1];
    var per = Math.cbrt(n / (sisi[0] * sisi[1] * sisi[2]));
    var nx = Math.max(2, Math.round(sisi[0] * per));
    var ny = Math.max(2, Math.round(sisi[1] * per));
    var nz = Math.max(2, Math.ceil(n / (nx * ny)));
    for (var i = 0; i < n; i++) {
      var ix = i % nx;
      var iy = Math.floor(i / nx) % ny;
      var iz = Math.floor(i / (nx * ny));
      out[i * 3] = (ix / (nx - 1) - 0.5) * sisi[0] + (acak() - 0.5) * 0.012;
      out[i * 3 + 1] = (iy / (ny - 1) - 0.5) * sisi[1] + (acak() - 0.5) * 0.012;
      out[i * 3 + 2] = (iz / Math.max(1, nz - 1) - 0.5) * sisi[2] + (acak() - 0.5) * 0.012;
    }
    return out;
  }

  /* pilar: diagram batang yang batangnya kolom Romawi, makin ke kanan makin tinggi */
  function susunPilar(n, acak, sempit) {
    var out = new Float32Array(n * 3);
    var tinggi = sempit ? [0.44, 0.62, 0.54, 0.9, 1.2] : [0.42, 0.58, 0.5, 0.78, 0.7, 1.0, 1.22];
    var k = tinggi.length;
    var lebar = sempit ? 1.3 : 2.25;
    var jarak = lebar / (k - 1);
    var r = sempit ? 0.098 : 0.105;
    var dasar = -0.86;
    var total = 0;
    var i;
    for (i = 0; i < k; i++) total += tinggi[i] + 0.16;
    var lantai = Math.floor(n * 0.12);
    var idx = 0;
    for (i = 0; i < lantai; i++, idx++) {
      out[idx * 3] = (acak() - 0.5) * (lebar + (sempit ? 0.4 : 0.55));
      out[idx * 3 + 1] = dasar - 0.05 - (acak() < 0.5 ? 0 : 0.05);
      out[idx * 3 + 2] = (acak() - 0.5) * 0.46;
    }
    var sisa = n - lantai;
    for (var c = 0; c < k; c++) {
      var jatah = c === k - 1 ? n - idx : Math.round((sisa * (tinggi[c] + 0.16)) / total);
      var cx = -lebar / 2 + c * jarak;
      for (i = 0; i < jatah && idx < n; i++, idx++) {
        var u = acak();
        var a = acak() * 6.2832;
        var rr = r;
        var y;
        if (u < 0.1) {
          /* umpak dan kepala kolom: cincin yang sedikit lebih lebar */
          var atas = acak() < 0.5;
          y = atas ? dasar + tinggi[c] + acak() * 0.045 : dasar + acak() * 0.045;
          rr = r * (1.28 + acak() * 0.12);
        } else if (u < 0.16) {
          y = dasar + tinggi[c] + 0.045;
          rr = r * 1.4 * Math.sqrt(acak());
        } else {
          y = dasar + 0.045 + acak() * (tinggi[c] - 0.045);
          /* alur kolom: 12 lekukan tipis */
          rr = r * (1 - 0.07 * Math.abs(Math.sin(a * 6)));
        }
        out[idx * 3] = cx + Math.cos(a) * rr;
        out[idx * 3 + 1] = y;
        out[idx * 3 + 2] = Math.sin(a) * rr;
      }
    }
    return out;
  }

  function perspektif(fov, aspek, dekat, jauh) {
    var f = 1 / Math.tan(fov / 2);
    var m = new Float32Array(16);
    m[0] = f / aspek;
    m[5] = f;
    m[10] = (jauh + dekat) / (dekat - jauh);
    m[11] = -1;
    m[14] = (2 * jauh * dekat) / (dekat - jauh);
    return m;
  }

  function putar(yaw, pitch) {
    var cy = Math.cos(yaw);
    var sy = Math.sin(yaw);
    var cp = Math.cos(pitch);
    var sp = Math.sin(pitch);
    /* Rx(pitch) * Ry(yaw), urutan kolom */
    return new Float32Array([cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
  }

  /* ---------- satu adegan = satu kanvas ---------- */

  function Adegan(kanvas, opsi) {
    this.kanvas = kanvas;
    this.opsi = opsi;
    this.siap = false;
    this.tampak = false;
    this.rusak = false;
    /* keadaan yang digambar; nilai sasaran dikejar pelan supaya geraknya halus */
    this.k = { f1: 0, f2: 0, buka: 0, raster: 0, yaw: opsi.yaw || 0, pitch: opsi.pitch || 0, pudar: 1, x: 0, y: 0 };
    this.s = { yaw: opsi.yaw || 0, pitch: opsi.pitch || 0 };
    this.waktu = 0;
    this.lalu = 0;
    this.kotor = true;
  }

  Adegan.prototype.mulai = function () {
    var gl = this.kanvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL tidak tersedia");
    this.gl = gl;
    this.turunan = !!gl.getExtension("OES_standard_derivatives");
    /* tanpa ekstensi turunan, relief halusnya dilewati: pemanggilan dFdx/dFdy diganti nol dengan tipe yang sama */
    var fs = this.turunan
      ? FS_PADAT
      : FS_PADAT.replace("#extension GL_OES_standard_derivatives : enable", "").replace(/dFd[xy]\((\w+)\)/g, function (semua, nama) {
          return nama === "vUv" ? "vec2(0.0)" : "vec3(0.0)";
        });
    this.padat = susun(gl, VS_PADAT, fs);
    this.titik = susun(gl, VS_TITIK, FS_TITIK);
    var diri = this;
    this.kanvas.addEventListener("webglcontextlost", function (e) {
      e.preventDefault();
      diri.rusak = true;
      diri.kanvas.dispatchEvent(new CustomEvent("patung:gagal", { bubbles: true }));
    });
  };

  Adegan.prototype.muat = function () {
    var diri = this;
    var o = this.opsi;
    var res = o.tajam ? "2k" : "1k";
    var dasar = "/assets/sculpt/" + o.nama;
    return Promise.all([
      fetch(dasar + ".bin").then(function (r) {
        if (!r.ok) throw new Error("bin");
        return r.arrayBuffer();
      }),
      muatGambar(dasar + "-relief-" + res + ".jpg"),
      o.logam >= 1 ? null : muatGambar(dasar + "-warna-" + res + ".webp"),
      o.logam > 0 ? muatGambar("/assets/sculpt/studio.jpg") : null
    ]).then(function (hasil) {
      var gl = diri.gl;
      var d = bacaBin(hasil[0]);
      diri.data = d;
      diri.nIndeks = d.idx.length;
      diri.nTitik = d.nTitik;
      diri.b = {
        pos: penyangga(gl, gl.ARRAY_BUFFER, d.pos),
        nor: penyangga(gl, gl.ARRAY_BUFFER, d.nor),
        uv: penyangga(gl, gl.ARRAY_BUFFER, d.uv),
        idx: penyangga(gl, gl.ELEMENT_ARRAY_BUFFER, d.idx),
        tPos: penyangga(gl, gl.ARRAY_BUFFER, d.tPos),
        tNor: penyangga(gl, gl.ARRAY_BUFFER, d.tNor)
      };
      var acak = pengacak(o.biji || 7);
      var skala = o.skala || 1;
      var n = d.nTitik;
      var ciri = new Float32Array(n * 3);
      for (var i = 0; i < n; i++) {
        ciri[i * 3] = acak();
        ciri[i * 3 + 1] = acak();
        ciri[i * 3 + 2] = d.tTeduh[i] / 255;
      }
      var alt0;
      var alt1;
      if (o.susunan === "pilar") {
        alt0 = susunBalok(n, acak, !!o.sempit);
        alt1 = susunPilar(n, acak, !!o.sempit);
      } else {
        alt0 = alt1 = susunDebu(d, skala, acak);
      }
      diri.b.acak = penyangga(gl, gl.ARRAY_BUFFER, ciri);
      diri.b.alt0 = penyangga(gl, gl.ARRAY_BUFFER, alt0);
      diri.b.alt1 = alt1 === alt0 ? diri.b.alt0 : penyangga(gl, gl.ARRAY_BUFFER, alt1);
      diri.tRelief = tekstur(gl, hasil[1]);
      diri.tWarna = tekstur(gl, hasil[2]);
      diri.tStudio = tekstur(gl, hasil[3], true);
      diri.siap = true;
      diri.ukur();
    });
  };

  Adegan.prototype.ukur = function () {
    var k = this.kanvas;
    var kotak = k.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, this.opsi.dprMaks || 2);
    var l = Math.max(1, Math.round(kotak.width * dpr));
    var t = Math.max(1, Math.round(kotak.height * dpr));
    if (k.width !== l || k.height !== t) {
      k.width = l;
      k.height = t;
    }
    this.lebar = l;
    this.tinggi = t;
    this.dpr = dpr;
    this.cssL = kotak.width;
    this.cssT = kotak.height;
    this.kotor = true;
  };

  Adegan.prototype.gambar = function (dt) {
    if (!this.siap || this.rusak) return;
    var gl = this.gl;
    var o = this.opsi;
    var k = this.k;
    this.waktu += dt;

    var aspek = this.lebar / this.tinggi;
    var tata = typeof o.tata === "function" ? o.tata(this.cssL, this.cssT, k) : o.tata || {};
    var jarak = tata.jarak || 5;
    var proj = perspektif(FOV, aspek, 0.1, 40);
    var setengahT = jarak * Math.tan(FOV / 2);
    var geser = [(tata.x || 0) * setengahT * aspek + k.x, (tata.y || 0) * setengahT + k.y, -jarak];
    var rot = putar(k.yaw, k.pitch);
    var skala = o.skala || 1;

    gl.viewport(0, 0, this.lebar, this.tinggi);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    var b = this.b;
    var p;

    if (k.buka > 0.001 && k.pudar > 0.001) {
      p = this.padat;
      gl.useProgram(p.p);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);
      atribut(gl, p, "aPos", b.pos, 3, gl.SHORT, true);
      atribut(gl, p, "aNor", b.nor, 3, gl.BYTE, true);
      atribut(gl, p, "aUv", b.uv, 2, gl.UNSIGNED_SHORT, true);
      gl.uniformMatrix4fv(p.u.uProj, false, proj);
      gl.uniformMatrix3fv(p.u.uRot, false, rot);
      gl.uniform3f(p.u.uGeser, geser[0], geser[1], geser[2]);
      gl.uniform1f(p.u.uSkala, skala);
      gl.uniform3f(p.u.uKamera, 0, 0, 0);
      gl.uniform1f(p.u.uBuka, k.buka >= 0.999 ? 2 : k.buka * 1.12 - 0.06);
      gl.uniform1f(p.u.uLogam, o.logam || 0);
      gl.uniform1f(p.u.uRaster, k.raster);
      gl.uniform1f(p.u.uSel, Math.max(3, this.tinggi / 150));
      gl.uniform1f(p.u.uPudar, k.pudar);
      gl.uniform1f(p.u.uTurunan, this.turunan ? 1 : 0);
      gl.uniform3f(p.u.uBara, 1.0, 0.62, 0.22);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tWarna);
      gl.uniform1i(p.u.uWarna, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.tRelief);
      gl.uniform1i(p.u.uRelief, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.tStudio);
      gl.uniform1i(p.u.uStudio, 2);
      gl.uniform1f(p.u.uPutarStudio, o.putarStudio || 0);
      gl.uniform1f(p.u.uTimbul, o.timbul === undefined ? 1 : o.timbul);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.idx);
      gl.drawElements(gl.TRIANGLES, this.nIndeks, gl.UNSIGNED_SHORT, 0);
    }

    if (k.buka < 0.999 && k.pudar > 0.001) {
      p = this.titik;
      gl.useProgram(p.p);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      atribut(gl, p, "aPos", b.tPos, 3, gl.SHORT, true);
      atribut(gl, p, "aNor", b.tNor, 3, gl.BYTE, true);
      atribut(gl, p, "aAlt0", b.alt0, 3, gl.FLOAT, false);
      atribut(gl, p, "aAlt1", b.alt1, 3, gl.FLOAT, false);
      atribut(gl, p, "aAcak", b.acak, 3, gl.FLOAT, false);
      gl.uniformMatrix4fv(p.u.uProj, false, proj);
      gl.uniformMatrix3fv(p.u.uRot, false, rot);
      gl.uniform3f(p.u.uGeser, geser[0], geser[1], geser[2]);
      gl.uniform1f(p.u.uSkala, skala);
      gl.uniform3f(p.u.uKamera, 0, 0, 0);
      gl.uniform1f(p.u.uF1, k.f1);
      gl.uniform1f(p.u.uF2, k.f2);
      gl.uniform1f(p.u.uBuka, k.buka <= 0.001 ? 0 : k.buka * 1.12 - 0.06);
      gl.uniform1f(p.u.uWaktu, TENANG ? 0 : this.waktu);
      gl.uniform1f(p.u.uUkuran, this.tinggi * (o.titik || 0.0105) * jarak * 0.5);
      gl.uniform1f(p.u.uPudar, k.pudar);
      gl.uniform3f(p.u.uTinta, 0.93, 0.90, 0.84);
      gl.uniform3f(p.u.uBara, 1.0, 0.62, 0.22);
      gl.drawArrays(gl.POINTS, 0, this.nTitik);
      gl.depthMask(true);
    }
    this.kotor = false;
  };

  /* ---------- pengatur: hero dan metode ---------- */

  function jepit(x, a, b) {
    return x < a ? a : x > b ? b : x;
  }
  function tahap(x, a, b) {
    return jepit((x - a) / (b - a), 0, 1);
  }
  function lembut(x) {
    return x * x * (3 - 2 * x);
  }

  var daftar = [];
  var jalan = false;
  var penunjuk = { x: 0.5, y: 0.5, ada: false };

  function putaran(sekarang) {
    var aktif = false;
    for (var i = 0; i < daftar.length; i++) {
      var d = daftar[i];
      if (!d.adegan.siap || !d.adegan.tampak) continue;
      aktif = true;
      var dt = Math.min(0.05, (sekarang - (d.lalu || sekarang)) / 1000);
      d.lalu = sekarang;
      d.perbarui(dt, sekarang / 1000);
      d.adegan.gambar(dt);
      if (d.sesudah) d.sesudah();
    }
    if (aktif && !doc.hidden) requestAnimationFrame(putaran);
    else {
      jalan = false;
      for (var j = 0; j < daftar.length; j++) daftar[j].lalu = 0;
    }
  }

  function bangunkan() {
    if (jalan) return;
    jalan = true;
    requestAnimationFrame(putaran);
  }

  function amati(wadah, d, margin) {
    if (!("IntersectionObserver" in window)) {
      d.adegan.tampak = true;
      bangunkan();
      return;
    }
    new IntersectionObserver(
      function (entri) {
        d.adegan.tampak = entri[0].isIntersecting;
        if (d.adegan.tampak) bangunkan();
      },
      { rootMargin: margin || "80px" }
    ).observe(wadah);
  }

  function gagal(wadah) {
    wadah.classList.add("tanpa-gl");
  }

  /* pendar: salinan kecil kanvas yang dikaburkan CSS, memberi cahaya di sekitar bagian terang */
  function pasangPendar(wadah, adegan) {
    var k = wadah.querySelector("canvas[data-pendar]");
    if (!k) return null;
    var ctx = k.getContext("2d");
    return function () {
      var l = Math.max(1, Math.round(adegan.lebar / 6));
      var t = Math.max(1, Math.round(adegan.tinggi / 6));
      if (k.width !== l || k.height !== t) {
        k.width = l;
        k.height = t;
      }
      ctx.globalCompositeOperation = "copy";
      ctx.drawImage(adegan.kanvas, 0, 0, l, t);
      /* dikalikan dengan dirinya sendiri dua kali: yang tersisa tinggal kilau paling terang */
      ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(adegan.kanvas, 0, 0, l, t);
      ctx.drawImage(adegan.kanvas, 0, 0, l, t);
    };
  }

  function pasangHero() {
    var wadah = doc.querySelector("[data-patung='kaisar']");
    if (!wadah) return;
    var kanvas = wadah.querySelector("canvas[data-utama]");
    var hero = wadah.closest(".hero") || wadah;
    var lebarLayar = window.innerWidth;
    var adegan = new Adegan(kanvas, {
      nama: "kaisar",
      logam: 1,
      skala: 1,
      biji: 11,
      tajam: lebarLayar >= LEBAR_MEJA,
      dprMaks: lebarLayar < LEBAR_MEJA ? 2 : 1.75,
      yaw: -0.32,
      pitch: 0.02,
      timbul: 1.0,
      putarStudio: 0.0,
      tata: function () {
        /* layar lebar: patung di kanan; layar sempit: di tengah wadahnya sendiri */
        if (window.innerWidth >= LEBAR_MEJA) return { jarak: 4.5, x: 0.44, y: -0.07 };
        return { jarak: 4.75, x: 0, y: -0.03 };
      }
    });
    try {
      adegan.mulai();
    } catch (e) {
      gagal(wadah);
      return;
    }
    var mulaiMs = 0;
    var gulir = 0;
    var d = {
      adegan: adegan,
      perbarui: function (dt, t) {
        var k = adegan.k;
        if (!mulaiMs) mulaiMs = t;
        var umur = TENANG ? 99 : t - mulaiMs;
        /* pembuka: titik berkumpul, lalu logam menyapu naik */
        var kumpul = lembut(tahap(umur, 0.1, 1.9));
        var tempa = lembut(tahap(umur, 1.5, 3.3));
        /* saat hero digulir pergi: logam jadi raster, lalu kembali jadi titik */
        var pergi = tahap(gulir, 0.12, 0.85);
        k.f1 = 1;
        k.f2 = kumpul * (1 - lembut(tahap(pergi, 0.55, 1)) * 0.9);
        k.buka = tempa * (1 - lembut(tahap(pergi, 0.25, 0.8)));
        k.raster = lembut(tahap(pergi, 0.0, 0.3));
        var px = penunjuk.ada ? penunjuk.x - 0.5 : 0;
        var py = penunjuk.ada ? penunjuk.y - 0.5 : 0;
        var ayun = TENANG ? 0 : Math.sin(t * 0.38) * 0.10;
        var sasaranYaw = -0.30 + px * 0.95 + ayun + gulir * 0.5;
        var sasaranPitch = 0.02 + py * 0.30;
        var laju = 1 - Math.exp(-dt * 4.2);
        k.yaw += (sasaranYaw - k.yaw) * laju;
        k.pitch += (sasaranPitch - k.pitch) * laju;
        k.y = gulir * 0.25;
      }
    };
    d.sesudah = pasangPendar(wadah, adegan);
    adegan
      .muat()
      .then(function () {
        wadah.classList.add("siap");
        daftar.push(d);
        amati(hero, d);
      })
      .catch(function () {
        gagal(wadah);
      });

    function hitungGulir() {
      var kotak = hero.getBoundingClientRect();
      gulir = jepit(-kotak.top / Math.max(1, kotak.height), 0, 1);
    }
    window.addEventListener("scroll", hitungGulir, { passive: true });
    window.addEventListener("resize", function () {
      adegan.ukur();
      hitungGulir();
    });
    hitungGulir();
    kanvas.addEventListener("patung:gagal", function () {
      gagal(wadah);
    });
  }

  function pasangMetode() {
    var bagian = doc.querySelector("[data-metode]");
    if (!bagian) return;
    var wadah = bagian.querySelector("[data-patung='kuda']");
    var kanvas = wadah.querySelector("canvas[data-utama]");
    var langkah = Array.prototype.slice.call(bagian.querySelectorAll("[data-langkah]"));
    var penanda = bagian.querySelector("[data-maju]");
    var lebarLayar = window.innerWidth;
    var adegan = new Adegan(kanvas, {
      nama: "kuda",
      logam: 0,
      skala: 1.02,
      biji: 23,
      susunan: "pilar",
      sempit: lebarLayar < LEBAR_MEJA,
      titik: 0.0098,
      tajam: lebarLayar >= LEBAR_MEJA,
      dprMaks: lebarLayar < LEBAR_MEJA ? 2 : 1.75,
      yaw: 0.5,
      pitch: 0.06,
      tata: function (l, t, k) {
        /* kamera mundur untuk balok dan pilar, lalu mendekat ketika kudanya terbentuk */
        var dekat = lembut(k.f2);
        if (window.innerWidth >= LEBAR_MEJA) return { jarak: 6.3 - 1.15 * dekat, x: 0.36, y: -0.02 - 0.05 * dekat };
        return { jarak: 8.4 - 0.95 * dekat, x: 0, y: 0.34 - 0.05 * dekat };
      }
    });
    var maju = 0;
    var halus = 0;
    var aktif = -1;
    /* di titik gulir mana langkah II dan III mengambil alih */
    var BATAS_1 = 0.24;
    var BATAS_2 = 0.64;

    function hitung() {
      var kotak = bagian.getBoundingClientRect();
      var jalur = kotak.height - window.innerHeight;
      maju = jalur > 0 ? jepit(-kotak.top / jalur, 0, 1) : 0;
    }

    function tandai(i) {
      if (i === aktif) return;
      aktif = i;
      langkah.forEach(function (el, n) {
        el.classList.toggle("aktif", n === i);
        el.classList.toggle("lewat", n < i);
      });
      bagian.setAttribute("data-tahap", String(i + 1));
    }

    hitung();
    tandai(0);
    window.addEventListener(
      "scroll",
      function () {
        hitung();
        if (!adegan.siap) tandai(maju < BATAS_1 ? 0 : maju < BATAS_2 ? 1 : 2);
      },
      { passive: true }
    );

    if (TENANG) {
      gagal(bagian);
      return;
    }
    try {
      adegan.mulai();
    } catch (e) {
      gagal(bagian);
      return;
    }

    var d = {
      adegan: adegan,
      perbarui: function (dt, t) {
        halus += (maju - halus) * (1 - Math.exp(-dt * 6));
        var p = halus;
        var k = adegan.k;
        k.f1 = lembut(tahap(p, 0.14, 0.38));
        k.f2 = lembut(tahap(p, 0.46, 0.72));
        k.buka = tahap(p, 0.72, 0.93);
        tandai(p < BATAS_1 ? 0 : p < BATAS_2 ? 1 : 2);
        if (penanda) penanda.style.setProperty("--maju", p.toFixed(4));
        var px = penunjuk.ada ? penunjuk.x - 0.5 : 0;
        var py = penunjuk.ada ? penunjuk.y - 0.5 : 0;
        var sasaranYaw = 0.62 - p * 1.05 + px * 0.5 + Math.sin(t * 0.3) * 0.05 * (1 - k.f2 * 0.5);
        var sasaranPitch = 0.10 - k.f2 * 0.06 + py * 0.16;
        var laju = 1 - Math.exp(-dt * 4.2);
        k.yaw += (sasaranYaw - k.yaw) * laju;
        k.pitch += (sasaranPitch - k.pitch) * laju;
      }
    };
    d.sesudah = pasangPendar(wadah, adegan);

    var sudahMuat = false;
    function muat() {
      if (sudahMuat) return;
      sudahMuat = true;
      adegan
        .muat()
        .then(function () {
          bagian.classList.add("siap");
          halus = maju;
          daftar.push(d);
          amati(bagian, d);
        })
        .catch(function () {
          gagal(bagian);
        });
    }
    /* asetnya baru diunduh ketika bagian ini sudah dekat */
    if ("IntersectionObserver" in window) {
      var pemicu = new IntersectionObserver(
        function (entri) {
          if (entri[0].isIntersecting) {
            pemicu.disconnect();
            muat();
          }
        },
        { rootMargin: "120% 0px" }
      );
      pemicu.observe(bagian);
    } else muat();

    window.addEventListener("resize", function () {
      adegan.ukur();
      hitung();
    });
    kanvas.addEventListener("patung:gagal", function () {
      gagal(bagian);
    });
  }

  function mulai() {
    if (window.matchMedia("(hover: hover)").matches) {
      window.addEventListener(
        "pointermove",
        function (e) {
          penunjuk.x = e.clientX / window.innerWidth;
          penunjuk.y = e.clientY / window.innerHeight;
          penunjuk.ada = true;
        },
        { passive: true }
      );
    }
    window.addEventListener(
      "touchmove",
      function (e) {
        var jari = e.touches[0];
        if (!jari) return;
        penunjuk.x = jari.clientX / window.innerWidth;
        penunjuk.y = 0.5;
        penunjuk.ada = true;
      },
      { passive: true }
    );
    window.addEventListener("touchend", function () {
      if (!window.matchMedia("(hover: hover)").matches) penunjuk.ada = false;
    });
    doc.addEventListener("visibilitychange", function () {
      if (!doc.hidden) bangunkan();
    });
    pasangHero();
    pasangMetode();
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", mulai);
  else mulai();
})();
