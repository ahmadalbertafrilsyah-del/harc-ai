/**
 * "Pelari Ilmu" — permainan pelari tanpa akhir khas HARC-AI untuk saat offline.
 *
 * Tokoh pelajar bertoga berlari di atas halaman buku tulis, melompati noda tinta
 * dan kertas ber-X merah, menunduk dari pesawat kertas, sambil mengumpulkan huruf
 * untuk mengeja kata-kata bertema pendidikan beserta maknanya.
 *
 * Murni canvas tanpa dependensi agar tetap jalan sepenuhnya offline.
 */

export type StatusPermainan = "siap" | "main" | "kalah";

export type KendaliPermainan = {
  hentikan: () => void;
  lompat: () => void;
  tunduk: (aktif: boolean) => void;
  jeda: (aktif: boolean) => void;
};

type Rintangan = {
  jenis: "tinta" | "kertas" | "kertas2" | "pesawat";
  x: number;
  y: number;
  w: number;
  h: number;
};

type Huruf = { x: number; y: number; huruf: string; diambil: boolean; t: number };
type Simbol = { x: number; y: number; teks: string; ukuran: number; laju: number };
type Partikel = { x: number; y: number; vx: number; vy: number; umur: number; warna: string };

const KATA: Array<{ kata: string; makna: string }> = [
  { kata: "ILMU", makna: "Pengetahuan yang diperoleh dengan belajar." },
  { kata: "IQRA", makna: "\u201cBacalah!\u201d \u2014 perintah pertama untuk membaca." },
  { kata: "ADAB", makna: "Sopan santun; adab sebelum ilmu." },
  { kata: "BUKU", makna: "Jendela dunia." },
  { kata: "GURU", makna: "Digugu lan ditiru: dipercaya dan diteladani." },
  { kata: "SAINS", makna: "Ilmu dari pengamatan dan percobaan." },
  { kata: "SABAR", makna: "Kunci keberhasilan dalam menuntut ilmu." },
  { kata: "AKSARA", makna: "Huruf; tanda untuk menuliskan bahasa." },
  { kata: "LITERASI", makna: "Mampu membaca, menulis, dan memahami informasi." },
  { kata: "NUMERASI", makna: "Mampu memakai angka dan logika sehari-hari." },
];

export const FAKTA: string[] = [
  "Al-Khawarizmi dikenal sebagai bapak aljabar; kata \u201calgoritma\u201d berasal dari namanya.",
  "Jumlah sudut dalam sebuah segitiga selalu 180\u00b0.",
  "Bumi mengelilingi Matahari dalam \u00b1365,25 hari.",
  "Ki Hajar Dewantara: Ing ngarsa sung tuladha, ing madya mangun karsa, tut wuri handayani.",
  "Indonesia memiliki lebih dari 17.000 pulau.",
  "Ibnu Sina menulis Al-Qanun fi ath-Thibb, rujukan kedokteran selama berabad-abad.",
  "Air mendidih pada 100\u00b0C di permukaan laut.",
  "Cahaya Matahari butuh sekitar 8 menit untuk sampai ke Bumi.",
  "Fotosintesis mengubah cahaya, air, dan CO\u2082 menjadi glukosa dan oksigen.",
  "Bilangan prima hanya habis dibagi 1 dan dirinya sendiri, misalnya 2, 3, 5, 7.",
];

const SIMBOL = ["+", "\u00f7", "\u03c0", "\u2211", "\u221a", "%", "=", "\u00d7", "\u0627", "\u0628", "A", "\u2206"];

const TINGGI_DUNIA = 200;
const TANAH = 168;
const GRAVITASI = 2300;
const LOMPAT_V = -720;
const LAJU_AWAL = 290;
const LAJU_MAKS = 720;
const KUNCI_REKOR = "harc-pelari-ilmu-rekor";

function warnaCss(nama: string, cadangan: string): string {
  if (typeof window === "undefined") return cadangan;
  const v = getComputedStyle(document.documentElement).getPropertyValue(nama).trim();
  return v || cadangan;
}

function acak(min: number, max: number) {
  return min + Math.random() * (max - min);
}

export function mulaiPermainan(
  canvas: HTMLCanvasElement,
  opsi: { onStatus?: (s: StatusPermainan) => void } = {}
): KendaliPermainan {
  const ctx = canvas.getContext("2d")!;
  const HIJAU = warnaCss("--primary", "#2B7A4B");
  const EMAS = warnaCss("--gold", "#CFA344");
  const TINTA = "#1E3A5F";
  const MERAH = "#D64545";

  let skala = 1;
  let lebarDunia = 600;

  const ukurUlang = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    skala = (rect.height * dpr) / TINGGI_DUNIA;
    lebarDunia = canvas.width / skala;
  };
  ukurUlang();
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(ukurUlang) : null;
  ro?.observe(canvas);

  let rekor = 0;
  try {
    rekor = Number(localStorage.getItem(KUNCI_REKOR) || 0) || 0;
  } catch {
    /* abaikan */
  }

  // ---------------- keadaan ----------------
  let status: StatusPermainan = "siap";
  let dijeda = false;
  let skor = 0;
  let laju = LAJU_AWAL;
  let waktu = 0;
  let geser = 0;

  const pemain = { x: 54, y: TANAH, vy: 0, diTanah: true, menunduk: false, tahanLompat: false };
  let rintangan: Rintangan[] = [];
  let hurufList: Huruf[] = [];
  let partikel: Partikel[] = [];
  const simbol: Simbol[] = [];
  let jedaRintangan = 1.2;
  let jedaHuruf = 1.6;

  let indeksKata = Math.floor(Math.random() * KATA.length);
  let terkumpul = 0;
  let spanduk: { judul: string; isi: string; sisa: number } | null = null;
  let fakta = FAKTA[Math.floor(Math.random() * FAKTA.length)];
  let getar = 0;
  let waktuKalah = 0;

  for (let i = 0; i < 9; i++) {
    simbol.push({
      x: acak(0, 900),
      y: acak(14, TANAH - 70),
      teks: SIMBOL[i % SIMBOL.length],
      ukuran: acak(12, 22),
      laju: acak(0.08, 0.22),
    });
  }

  const setStatus = (s: StatusPermainan) => {
    status = s;
    opsi.onStatus?.(s);
  };

  const reset = () => {
    skor = 0;
    laju = LAJU_AWAL;
    waktu = 0;
    rintangan = [];
    hurufList = [];
    partikel = [];
    jedaRintangan = 1.1;
    jedaHuruf = 1.4;
    terkumpul = 0;
    spanduk = null;
    Object.assign(pemain, { y: TANAH, vy: 0, diTanah: true, menunduk: false });
  };

  const ledakan = (x: number, y: number, warna: string, n = 10) => {
    for (let i = 0; i < n; i++) {
      const a = acak(0, Math.PI * 2);
      const v = acak(60, 220);
      partikel.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, umur: acak(0.4, 0.8), warna });
    }
  };

  // ---------------- input ----------------
  const lompat = () => {
    if (dijeda) return;
    if (status !== "main") {
      // Jeda singkat setelah kalah agar ketukan beruntun tidak langsung memulai ulang.
      if (status === "kalah" && waktu - waktuKalah < 0.6) return;
      reset();
      setStatus("main");
      return;
    }
    if (pemain.diTanah) {
      pemain.vy = LOMPAT_V;
      pemain.diTanah = false;
      pemain.tahanLompat = true;
      ledakan(pemain.x + 6, TANAH, "rgba(120,120,120,0.5)", 5);
    }
  };
  const lepasLompat = () => {
    pemain.tahanLompat = false;
    if (pemain.vy < -320) pemain.vy = -320;
  };
  const tunduk = (aktif: boolean) => {
    if (status !== "main") return;
    pemain.menunduk = aktif;
    if (aktif && !pemain.diTanah) pemain.vy = Math.max(pemain.vy, 600);
  };

  const sedangMengetik = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement | null;
    return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  };

  const saatTombol = (e: KeyboardEvent) => {
    if (sedangMengetik(e)) return;
    const k = e.code;
    if (k === "Space" || k === "ArrowUp" || k === "KeyW") {
      e.preventDefault();
      if (!e.repeat) lompat();
    } else if (k === "ArrowDown" || k === "KeyS") {
      e.preventDefault();
      tunduk(true);
    }
  };
  const saatLepas = (e: KeyboardEvent) => {
    const k = e.code;
    if (k === "Space" || k === "ArrowUp" || k === "KeyW") lepasLompat();
    else if (k === "ArrowDown" || k === "KeyS") tunduk(false);
  };

  let sentuhAwalY = 0;
  let sentuhTunduk = false;
  const saatSentuhMulai = (e: PointerEvent) => {
    e.preventDefault();
    sentuhAwalY = e.clientY;
    sentuhTunduk = false;
  };
  const saatSentuhGerak = (e: PointerEvent) => {
    if (e.buttons === 0 && e.pointerType === "mouse") return;
    if (!sentuhTunduk && e.clientY - sentuhAwalY > 24) {
      sentuhTunduk = true;
      tunduk(true);
    }
  };
  const saatSentuhSelesai = () => {
    if (sentuhTunduk) tunduk(false);
    else lompat();
    window.setTimeout(lepasLompat, 140);
  };

  window.addEventListener("keydown", saatTombol);
  window.addEventListener("keyup", saatLepas);
  canvas.addEventListener("pointerdown", saatSentuhMulai);
  canvas.addEventListener("pointermove", saatSentuhGerak);
  canvas.addEventListener("pointerup", saatSentuhSelesai);
  canvas.style.touchAction = "none";

  // ---------------- logika ----------------
  const kataAktif = () => KATA[indeksKata % KATA.length];

  const munculkanRintangan = () => {
    const r = Math.random();
    let o: Rintangan;
    if (skor > 220 && r < 0.22) {
      o = { jenis: "pesawat", x: lebarDunia + 20, y: TANAH - 52, w: 34, h: 16 };
    } else if (r < 0.55) {
      o = { jenis: "tinta", x: lebarDunia + 20, y: TANAH - 24, w: 26, h: 24 };
    } else if (skor > 120 && r < 0.75) {
      o = { jenis: "kertas2", x: lebarDunia + 20, y: TANAH - 34, w: 40, h: 34 };
    } else {
      o = { jenis: "kertas", x: lebarDunia + 20, y: TANAH - 34, w: 22, h: 34 };
    }
    rintangan.push(o);
  };

  const munculkanHuruf = () => {
    const k = kataAktif().kata;
    const tinggi = Math.random() < 0.55;
    hurufList.push({
      x: lebarDunia + 20,
      y: tinggi ? TANAH - 96 : TANAH - 24,
      huruf: k[terkumpul],
      diambil: false,
      t: Math.random() * 6,
    });
  };

  const tabrak = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) =>
    ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

  const kotakPemain = () => {
    const h = pemain.menunduk && pemain.diTanah ? 24 : 42;
    const w = pemain.menunduk && pemain.diTanah ? 36 : 24;
    return { x: pemain.x + 4, y: pemain.y - h + 2, w: w - 6, h: h - 4 };
  };

  const kalah = () => {
    setStatus("kalah");
    waktuKalah = waktu;
    getar = 0.3;
    fakta = FAKTA[Math.floor(Math.random() * FAKTA.length)];
    ledakan(pemain.x + 12, pemain.y - 20, MERAH, 16);
    const nilai = Math.floor(skor);
    if (nilai > rekor) {
      rekor = nilai;
      try {
        localStorage.setItem(KUNCI_REKOR, String(rekor));
      } catch {
        /* abaikan */
      }
    }
  };

  const perbarui = (dt: number) => {
    waktu += dt;
    for (const s of simbol) {
      s.x -= laju * s.laju * dt;
      if (s.x < -30) {
        s.x = lebarDunia + acak(10, 120);
        s.y = acak(14, TANAH - 70);
        s.teks = SIMBOL[Math.floor(Math.random() * SIMBOL.length)];
      }
    }
    partikel = partikel.filter((p) => (p.umur -= dt) > 0);
    for (const p of partikel) {
      p.vy += 600 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    if (getar > 0) getar -= dt;
    if (spanduk && (spanduk.sisa -= dt) <= 0) spanduk = null;

    if (status !== "main") return;

    laju = Math.min(LAJU_MAKS, laju + 7 * dt);
    skor += dt * (laju / 30);
    geser += laju * dt;

    // Fisika pemain
    const g = pemain.tahanLompat && pemain.vy < 0 ? GRAVITASI * 0.62 : GRAVITASI;
    pemain.vy += g * dt;
    pemain.y += pemain.vy * dt;
    if (pemain.y >= TANAH) {
      if (!pemain.diTanah) ledakan(pemain.x + 12, TANAH, "rgba(120,120,120,0.45)", 4);
      pemain.y = TANAH;
      pemain.vy = 0;
      pemain.diTanah = true;
    }

    // Kemunculan
    jedaRintangan -= dt;
    if (jedaRintangan <= 0) {
      munculkanRintangan();
      const minimal = 0.62 + 160 / laju;
      jedaRintangan = acak(minimal, minimal + 0.9);
    }
    jedaHuruf -= dt;
    if (jedaHuruf <= 0) {
      const dekat = rintangan.some((o) => o.x > lebarDunia - 90);
      if (!dekat) munculkanHuruf();
      jedaHuruf = acak(1.3, 2.4);
    }

    const pindah = laju * dt;
    rintangan.forEach((o) => (o.x -= o.jenis === "pesawat" ? pindah * 1.15 : pindah));
    rintangan = rintangan.filter((o) => o.x + o.w > -20);
    hurufList.forEach((h) => {
      h.x -= pindah;
      h.t += dt;
    });
    hurufList = hurufList.filter((h) => h.x > -30 && !h.diambil);

    const kp = kotakPemain();
    for (const o of rintangan) {
      const inset = 4;
      if (tabrak(kp.x, kp.y, kp.w, kp.h, o.x + inset, o.y + inset, o.w - inset * 2, o.h - inset)) {
        kalah();
        return;
      }
    }
    for (const h of hurufList) {
      const hy = h.y + Math.sin(h.t * 4) * 4;
      if (tabrak(kp.x, kp.y, kp.w, kp.h, h.x - 11, hy - 11, 22, 22)) {
        h.diambil = true;
        ledakan(h.x, hy, EMAS, 12);
        skor += 10;
        const k = kataAktif();
        if (h.huruf === k.kata[terkumpul]) terkumpul++;
        if (terkumpul >= k.kata.length) {
          skor += 50;
          spanduk = { judul: k.kata, isi: k.makna, sisa: 3.6 };
          ledakan(lebarDunia / 2, 40, HIJAU, 24);
          indeksKata++;
          terkumpul = 0;
          hurufList = [];
        }
      }
    }
  };

  // ---------------- gambar ----------------
  const rrect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  const gambarLatar = () => {
    ctx.fillStyle = "#FBFAF5";
    ctx.fillRect(0, 0, lebarDunia, TINGGI_DUNIA);
    // Garis buku tulis
    ctx.strokeStyle = "rgba(94,140,200,0.16)";
    ctx.lineWidth = 1;
    for (let y = 22; y < TANAH; y += 18) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(lebarDunia, y);
      ctx.stroke();
    }
    // Garis margin merah bergeser pelan
    const mx = 40 - ((geser * 0.1) % (lebarDunia + 80));
    ctx.strokeStyle = "rgba(214,69,69,0.22)";
    ctx.beginPath();
    ctx.moveTo(mx + lebarDunia + 40, 0);
    ctx.lineTo(mx + lebarDunia + 40, TANAH);
    ctx.stroke();
    // Simbol ilmu melayang
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const s of simbol) {
      ctx.fillStyle = "rgba(43,122,75,0.13)";
      ctx.font = `700 ${s.ukuran}px system-ui, sans-serif`;
      ctx.fillText(s.teks, s.x, s.y);
    }
  };

  const gambarTanah = () => {
    ctx.strokeStyle = HIJAU;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, TANAH + 1);
    ctx.lineTo(lebarDunia, TANAH + 1);
    ctx.stroke();
    // Goresan pensil
    ctx.strokeStyle = "rgba(43,122,75,0.35)";
    ctx.lineWidth = 1.2;
    const jarak = 46;
    const off = geser % jarak;
    for (let x = -off; x < lebarDunia; x += jarak) {
      ctx.beginPath();
      ctx.moveTo(x, TANAH + 8);
      ctx.lineTo(x + 10, TANAH + 8);
      ctx.moveTo(x + 22, TANAH + 14);
      ctx.lineTo(x + 26, TANAH + 14);
      ctx.stroke();
    }
    ctx.fillStyle = "#F1EEE4";
    ctx.fillRect(0, TANAH + 18, lebarDunia, TINGGI_DUNIA - TANAH - 18);
  };

  const gambarPemain = () => {
    const tunduk = pemain.menunduk && pemain.diTanah;
    const x = pemain.x;
    const y = pemain.y;
    const fase = status === "main" ? waktu * (laju / 28) : 0;
    ctx.save();

    // Bayangan
    const tinggiLompat = TANAH - y;
    ctx.fillStyle = `rgba(0,0,0,${0.12 - Math.min(0.08, tinggiLompat / 1000)})`;
    ctx.beginPath();
    ctx.ellipse(x + 13, TANAH + 2, 14 - Math.min(6, tinggiLompat / 12), 3, 0, 0, Math.PI * 2);
    ctx.fill();

    if (tunduk) {
      // Badan meluncur rendah
      ctx.fillStyle = HIJAU;
      rrect(x, y - 18, 34, 15, 7);
      ctx.fill();
      ctx.fillStyle = EMAS;
      rrect(x + 2, y - 22, 12, 8, 3);
      ctx.fill();
      ctx.fillStyle = "#F2D2A9";
      ctx.beginPath();
      ctx.arc(x + 32, y - 16, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1F2937";
      ctx.beginPath();
      ctx.arc(x + 35, y - 17, 1.4, 0, Math.PI * 2);
      ctx.fill();
      // Toga
      ctx.fillStyle = "#16402A";
      ctx.beginPath();
      ctx.moveTo(x + 22, y - 24);
      ctx.lineTo(x + 34, y - 28);
      ctx.lineTo(x + 46, y - 24);
      ctx.lineTo(x + 34, y - 20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // Kaki
    const ayun = pemain.diTanah ? Math.sin(fase) * 6 : 3;
    ctx.strokeStyle = "#16402A";
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + 9, y - 12);
    ctx.lineTo(x + 9 + ayun, y - 1);
    ctx.moveTo(x + 16, y - 12);
    ctx.lineTo(x + 16 - ayun, y - 1);
    ctx.stroke();

    // Tas punggung emas
    ctx.fillStyle = EMAS;
    rrect(x - 3, y - 30, 9, 15, 3);
    ctx.fill();

    // Badan
    ctx.fillStyle = HIJAU;
    rrect(x + 3, y - 32, 20, 22, 7);
    ctx.fill();
    // Lengan berayun
    ctx.strokeStyle = HIJAU;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x + 15, y - 26);
    ctx.lineTo(x + 15 - ayun * 0.9, y - 16);
    ctx.stroke();

    // Kepala
    ctx.fillStyle = "#F2D2A9";
    ctx.beginPath();
    ctx.arc(x + 14, y - 39, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1F2937";
    ctx.beginPath();
    ctx.arc(x + 18, y - 40, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#B4573E";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x + 17, y - 37, 2.4, 0.2, Math.PI * 0.8);
    ctx.stroke();

    // Toga
    ctx.fillStyle = "#16402A";
    rrect(x + 7, y - 49, 14, 5, 1.5);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 1, y - 50);
    ctx.lineTo(x + 14, y - 55);
    ctx.lineTo(x + 27, y - 50);
    ctx.lineTo(x + 14, y - 45);
    ctx.closePath();
    ctx.fill();
    // Rumbai emas berayun
    const rumbai = Math.sin(fase * 0.7) * 3 + (pemain.diTanah ? 0 : -3);
    ctx.strokeStyle = EMAS;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 14, y - 50);
    ctx.lineTo(x + 2 + rumbai, y - 47);
    ctx.lineTo(x + 1 + rumbai, y - 40);
    ctx.stroke();
    ctx.fillStyle = EMAS;
    ctx.beginPath();
    ctx.arc(x + 1 + rumbai, y - 39, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  const gambarRintangan = (o: Rintangan) => {
    if (o.jenis === "tinta") {
      ctx.fillStyle = TINTA;
      ctx.beginPath();
      ctx.ellipse(o.x + o.w / 2, o.y + o.h - 5, o.w / 2, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(o.x + 6, o.y + o.h - 6);
      ctx.quadraticCurveTo(o.x + o.w / 2, o.y - 6, o.x + o.w - 6, o.y + o.h - 6);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.arc(o.x + o.w / 2 - 3, o.y + 9, 2.4, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (o.jenis === "pesawat") {
      const goyang = Math.sin(waktu * 8 + o.x * 0.05) * 2;
      const y = o.y + goyang;
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "#94A3B8";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(o.x, y + o.h / 2);
      ctx.lineTo(o.x + o.w, y);
      ctx.lineTo(o.x + o.w - 8, y + o.h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(o.x, y + o.h / 2);
      ctx.lineTo(o.x + o.w - 10, y + o.h / 2 + 2);
      ctx.stroke();
      // Garis angin
      ctx.strokeStyle = "rgba(148,163,184,0.5)";
      ctx.beginPath();
      ctx.moveTo(o.x + o.w + 6, y + 3);
      ctx.lineTo(o.x + o.w + 16, y + 3);
      ctx.moveTo(o.x + o.w + 2, y + 10);
      ctx.lineTo(o.x + o.w + 12, y + 10);
      ctx.stroke();
      return;
    }
    const lembar = o.jenis === "kertas2" ? 2 : 1;
    for (let i = 0; i < lembar; i++) {
      const lx = o.x + i * 19;
      const tinggi = i === 1 ? o.h - 8 : o.h;
      const ly = o.y + (o.h - tinggi);
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "#CBD5E1";
      ctx.lineWidth = 1;
      rrect(lx, ly, 20, tinggi, 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(94,140,200,0.35)";
      for (let gy = ly + 7; gy < ly + tinggi - 3; gy += 5) {
        ctx.beginPath();
        ctx.moveTo(lx + 3, gy);
        ctx.lineTo(lx + 17, gy);
        ctx.stroke();
      }
      ctx.strokeStyle = MERAH;
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      const cx = lx + 10;
      const cy = ly + tinggi / 2;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 5);
      ctx.lineTo(cx + 5, cy + 5);
      ctx.moveTo(cx + 5, cy - 5);
      ctx.lineTo(cx - 5, cy + 5);
      ctx.stroke();
    }
  };

  const gambarHuruf = (h: Huruf) => {
    const y = h.y + Math.sin(h.t * 4) * 4;
    const denyut = 1 + Math.sin(h.t * 6) * 0.06;
    ctx.save();
    ctx.translate(h.x, y);
    ctx.scale(denyut, denyut);
    ctx.fillStyle = "rgba(207,163,68,0.22)";
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = EMAS;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(h.huruf, 0, 1);
    ctx.restore();
  };

  const gambarHud = () => {
    ctx.textBaseline = "top";
    // Skor
    ctx.textAlign = "right";
    ctx.font = "800 12px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillStyle = "#94A3B8";
    const teksRekor = `REKOR ${String(Math.max(rekor, Math.floor(skor))).padStart(5, "0")}`;
    ctx.fillText(teksRekor, lebarDunia - 12, 10);
    ctx.fillStyle = "#111827";
    ctx.font = "800 14px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(String(Math.floor(skor)).padStart(5, "0"), lebarDunia - 12, 25);

    // Kata yang sedang dikumpulkan
    const k = kataAktif().kata;
    ctx.textAlign = "left";
    ctx.font = "700 9px system-ui, sans-serif";
    ctx.fillStyle = "#64748B";
    ctx.fillText("KUMPULKAN HURUF", 12, 9);
    for (let i = 0; i < k.length; i++) {
      const bx = 12 + i * 17;
      const sudah = i < terkumpul;
      ctx.fillStyle = sudah ? HIJAU : "#FFFFFF";
      ctx.strokeStyle = sudah ? HIJAU : "#CBD5E1";
      ctx.lineWidth = 1;
      rrect(bx, 21, 15, 17, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = sudah ? "#FFFFFF" : i === terkumpul ? EMAS : "#CBD5E1";
      ctx.font = "800 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(k[i], bx + 7.5, 24);
      ctx.textAlign = "left";
    }
  };

  const gambarSpanduk = () => {
    if (!spanduk) return;
    const muncul = Math.min(1, (3.6 - spanduk.sisa) * 4, spanduk.sisa * 3);
    ctx.save();
    ctx.globalAlpha = muncul;
    const w = Math.min(lebarDunia - 40, 340);
    const x = (lebarDunia - w) / 2;
    const y = 48 - (1 - muncul) * 10;
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    ctx.strokeStyle = HIJAU;
    ctx.lineWidth = 1.5;
    rrect(x, y, w, 44, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = HIJAU;
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.fillText(`\u2728 ${spanduk.judul} +50`, lebarDunia / 2, y + 7);
    ctx.fillStyle = "#334155";
    ctx.font = "600 10px system-ui, sans-serif";
    ctx.fillText(spanduk.isi, lebarDunia / 2, y + 26, w - 16);
    ctx.restore();
  };

  const gambarLayarTengah = (judul: string, sub: string, catatan?: string) => {
    ctx.save();
    ctx.fillStyle = "rgba(251,250,245,0.72)";
    ctx.fillRect(0, 0, lebarDunia, TANAH);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#111827";
    ctx.font = "900 18px system-ui, sans-serif";
    ctx.fillText(judul, lebarDunia / 2, 70);
    ctx.fillStyle = HIJAU;
    ctx.font = "700 11px system-ui, sans-serif";
    const kedip = 0.55 + Math.sin(waktu * 4) * 0.45;
    ctx.globalAlpha = kedip;
    ctx.fillText(sub, lebarDunia / 2, 94);
    ctx.globalAlpha = 1;
    if (catatan) {
      ctx.fillStyle = "#475569";
      ctx.font = "600 10px system-ui, sans-serif";
      ctx.fillText(catatan, lebarDunia / 2, 120, lebarDunia - 30);
    }
    ctx.restore();
  };

  const gambar = () => {
    ctx.setTransform(skala, 0, 0, skala, 0, 0);
    if (getar > 0) ctx.translate(acak(-3, 3) * getar * 3, acak(-2, 2) * getar * 3);
    gambarLatar();
    gambarTanah();
    hurufList.forEach(gambarHuruf);
    rintangan.forEach(gambarRintangan);
    gambarPemain();
    for (const p of partikel) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.umur * 2));
      ctx.fillStyle = p.warna;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    gambarHud();
    gambarSpanduk();

    if (status === "siap") {
      gambarLayarTengah(
        "Pelari Ilmu",
        "Ketuk layar / tekan Spasi untuk mulai",
        "Lompati tinta & kertas ber-X, geser ke bawah untuk menunduk, kumpulkan huruf!"
      );
    } else if (status === "kalah") {
      gambarLayarTengah(`Skor ${Math.floor(skor)} \u2014 ayo coba lagi!`, "Ketuk / Spasi untuk main lagi", `Tahukah kamu? ${fakta}`);
    } else if (dijeda) {
      gambarLayarTengah("Dijeda", "");
    }
  };

  // ---------------- loop ----------------
  let rafId = 0;
  let terakhir = performance.now();
  const loop = (t: number) => {
    const dt = Math.min(0.033, (t - terakhir) / 1000);
    terakhir = t;
    if (!dijeda) perbarui(dt);
    gambar();
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);
  opsi.onStatus?.(status);

  return {
    hentikan: () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("keydown", saatTombol);
      window.removeEventListener("keyup", saatLepas);
      canvas.removeEventListener("pointerdown", saatSentuhMulai);
      canvas.removeEventListener("pointermove", saatSentuhGerak);
      canvas.removeEventListener("pointerup", saatSentuhSelesai);
    },
    lompat: () => {
      lompat();
      window.setTimeout(lepasLompat, 160);
    },
    tunduk,
    jeda: (aktif: boolean) => {
      dijeda = aktif;
      terakhir = performance.now();
    },
  };
}
