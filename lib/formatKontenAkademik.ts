/**
 * Formatter konten akademik ringan untuk:
 * 1. Ekspresi matematika / LaTeX (akar pangkat n, akar kuadrat, pecahan, pangkat, indeks, operator).
 *    Menghasilkan HTML semantik + inline style yang tampil rapi di browser, Cetak PDF, maupun Microsoft Word (.doc).
 * 2. Teks aksara Arab — otomatis dibungkus <span class="teks-arab" dir="rtl" lang="ar">
 *    menggunakan font LPMQ Isep Misbah / Naskhi (fallback Traditional Arabic, lalu Amiri).
 */

const SIMBOL_LATEX: Array<[RegExp, string]> = [
  [/\\times\b/g, "×"],
  [/\\div\b/g, "÷"],
  [/\\cdot\b/g, "·"],
  [/\\pm\b/g, "±"],
  [/\\mp\b/g, "∓"],
  [/\\leq?\b/g, "≤"],
  [/\\geq?\b/g, "≥"],
  [/\\neq?\b/g, "≠"],
  [/\\approx\b/g, "≈"],
  [/\\equiv\b/g, "≡"],
  [/\\sim\b/g, "∼"],
  [/\\propto\b/g, "∝"],
  [/\\infty\b/g, "∞"],
  [/\\pi\b/g, "π"],
  [/\\alpha\b/g, "α"],
  [/\\beta\b/g, "β"],
  [/\\gamma\b/g, "γ"],
  [/\\delta\b/g, "δ"],
  [/\\Delta\b/g, "Δ"],
  [/\\theta\b/g, "θ"],
  [/\\lambda\b/g, "λ"],
  [/\\mu\b/g, "μ"],
  [/\\sigma\b/g, "σ"],
  [/\\Sigma\b/g, "Σ"],
  [/\\Omega\b/g, "Ω"],
  [/\\omega\b/g, "ω"],
  [/\\degree\b/g, "°"],
  [/\^\\circ\b/g, "°"],
  [/\^\{\\circ\}/g, "°"],
  [/\\circ\b/g, "°"],
  [/\\angle\b/g, "∠"],
  [/\\triangle\b/g, "△"],
  [/\\perp\b/g, "⊥"],
  [/\\parallel\b/g, "∥"],
  [/\\in\b/g, "∈"],
  [/\\notin\b/g, "∉"],
  [/\\subset\b/g, "⊂"],
  [/\\subseteq\b/g, "⊆"],
  [/\\cup\b/g, "∪"],
  [/\\cap\b/g, "∩"],
  [/\\emptyset\b/g, "∅"],
  [/\\forall\b/g, "∀"],
  [/\\exists\b/g, "∃"],
  [/\\Rightarrow\b/g, "⇒"],
  [/\\Leftarrow\b/g, "⇐"],
  [/\\Leftrightarrow\b/g, "⇔"],
  [/\\rightarrow\b|\\to\b/g, "→"],
  [/\\leftarrow\b/g, "←"],
  [/\\leftrightarrow\b/g, "↔"],
  [/\\ldots\b|\\cdots\b|\\dots\b/g, "…"],
  [/\\,/g, " "],
  [/\\;/g, " "],
  [/\\quad\b/g, "  "],
  [/\\left(?=[(\[{|])/g, ""],
  [/\\right(?=[)\]}|])/g, ""],
];

/** Ambil argumen `{...}` dengan keseimbangan kurung kurawal mulai dari indeks `mulai`. */
function ambilGrupKurawal(src: string, mulai: number): { isi: string; akhir: number } | null {
  if (src[mulai] !== "{") return null;
  let dalam = 0;
  for (let i = mulai; i < src.length; i++) {
    if (src[i] === "{") dalam++;
    else if (src[i] === "}") {
      dalam--;
      if (dalam === 0) {
        return { isi: src.slice(mulai + 1, i), akhir: i + 1 };
      }
    }
  }
  return null;
}

/** Konversi isi ekspresi LaTeX menjadi HTML matematika yang aman untuk browser & Word. */
export function konversiEkspresiLatex(expr: string): string {
  let out = "";
  let i = 0;

  while (i < expr.length) {
    // \sqrt[n]{isi} atau \sqrt{isi}
    if (expr.startsWith("\\sqrt", i)) {
      let j = i + 5;
      while (j < expr.length && expr[j] === " ") j++;
      let indeks = "";
      if (expr[j] === "[") {
        const tutup = expr.indexOf("]", j + 1);
        if (tutup !== -1) {
          indeks = konversiEkspresiLatex(expr.slice(j + 1, tutup).trim());
          j = tutup + 1;
          while (j < expr.length && expr[j] === " ") j++;
        }
      }
      const grup = ambilGrupKurawal(expr, j);
      if (grup) {
        const isi = konversiEkspresiLatex(grup.isi.trim());
        const supHtml = indeks
          ? `<sup class="math-root-idx" style="font-size:0.7em;margin-right:-1px;vertical-align:super">${indeks}</sup>`
          : "";
        out += `<span class="math-root" style="white-space:nowrap;display:inline-flex;align-items:baseline">${supHtml}<span class="math-rad" style="font-size:1.05em;line-height:1">√</span><span class="math-radicand" style="border-top:1px solid currentColor;padding:0 2px;line-height:1.15">${isi}</span></span>`;
        i = grup.akhir;
        continue;
      }
    }

    // \frac{a}{b}, \dfrac{a}{b}, \tfrac{a}{b}
    const matchFrac = expr.slice(i).match(/^\\(?:d|t)?frac\b/);
    if (matchFrac) {
      let j = i + matchFrac[0].length;
      while (j < expr.length && expr[j] === " ") j++;
      const gNum = ambilGrupKurawal(expr, j);
      if (gNum) {
        let k = gNum.akhir;
        while (k < expr.length && expr[k] === " ") k++;
        const gDen = ambilGrupKurawal(expr, k);
        if (gDen) {
          const num = konversiEkspresiLatex(gNum.isi.trim());
          const den = konversiEkspresiLatex(gDen.isi.trim());
          out += `<span class="math-frac" style="display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;font-size:0.88em;line-height:1.1;margin:0 2px"><span style="border-bottom:1px solid currentColor;padding:0 3px">${num}</span><span style="padding:0 3px">${den}</span></span>`;
          i = gDen.akhir;
          continue;
        }
      }
    }

    // \text{...}, \mathrm{...}, \mathbf{...}
    const matchText = expr.slice(i).match(/^\\(?:text|mathrm|mathbf|operatorname)\b/);
    if (matchText) {
      let j = i + matchText[0].length;
      while (j < expr.length && expr[j] === " ") j++;
      const grup = ambilGrupKurawal(expr, j);
      if (grup) {
        out += grup.isi;
        i = grup.akhir;
        continue;
      }
    }

    // Pangkat ^{...} atau ^x
    if (expr[i] === "^") {
      if (expr.startsWith("\\circ", i + 1)) {
        out += "°";
        i += 6;
        continue;
      }
      const grup = ambilGrupKurawal(expr, i + 1);
      if (grup) {
        const isi = konversiEkspresiLatex(grup.isi.trim());
        out += `<sup style="font-size:0.75em;vertical-align:super">${isi}</sup>`;
        i = grup.akhir;
        continue;
      }
      if (i + 1 < expr.length && /[A-Za-z0-9+\-n]/.test(expr[i + 1])) {
        out += `<sup style="font-size:0.75em;vertical-align:super">${expr[i + 1]}</sup>`;
        i += 2;
        continue;
      }
    }

    // Indeks _{...} atau _x
    if (expr[i] === "_") {
      const grup = ambilGrupKurawal(expr, i + 1);
      if (grup) {
        const isi = konversiEkspresiLatex(grup.isi.trim());
        out += `<sub style="font-size:0.75em;vertical-align:sub">${isi}</sub>`;
        i = grup.akhir;
        continue;
      }
      if (i + 1 < expr.length && /[A-Za-z0-9+\-n]/.test(expr[i + 1])) {
        out += `<sub style="font-size:0.75em;vertical-align:sub">${expr[i + 1]}</sub>`;
        i += 2;
        continue;
      }
    }

    out += expr[i];
    i++;
  }

  for (const [re, ganti] of SIMBOL_LATEX) {
    out = out.replace(re, ganti);
  }
  return out;
}

/**
 * Mengonversi blok/inline LaTeX ($...$, $$...$$, \(...\), \[...\], serta \sqrt / \frac telanjang)
 * tanpa menyentuh konten di dalam tag HTML/SVG.
 */
function formatMatematikaPadaTeks(teks: string): string {
  let hasil = teks;

  // Display math $$ ... $$
  hasil = hasil.replace(/\$\$([\s\S]+?)\$\$/g, (_m, isi) => {
    return `<span class="math-display" style="display:inline-block;margin:2px 0">${konversiEkspresiLatex(String(isi).trim())}</span>`;
  });

  // Display math \[ ... \]
  hasil = hasil.replace(/\\\[([\s\S]+?)\\\]/g, (_m, isi) => {
    return `<span class="math-display" style="display:inline-block;margin:2px 0">${konversiEkspresiLatex(String(isi).trim())}</span>`;
  });

  // Inline math \( ... \)
  hasil = hasil.replace(/\\\(([\s\S]+?)\\\)/g, (_m, isi) => {
    return konversiEkspresiLatex(String(isi).trim());
  });

  // Inline math $ ... $ (hindari harga seperti $5 dan $10 di kalimat panjang)
  hasil = hasil.replace(/\$([^\n$]+?)\$/g, (penuh, isi) => {
    const bersih = String(isi).trim();
    if (!bersih) return penuh;
    // Jika hanya angka biasa tanpa perintah LaTeX atau operator, biarkan (bisa jadi mata uang)
    if (/^\d+(?:[.,]\d+)?$/.test(bersih)) return penuh;
    return konversiEkspresiLatex(bersih);
  });

  // Perintah \sqrt atau \frac yang terlanjur ditulis AI tanpa tanda $
  if (/\\(?:sqrt|d?t?frac)\b/.test(hasil)) {
    hasil = hasil.replace(
      /\\sqrt(?:\[[^\]]+\])?\{[^{}]+\}|\\(?:d|t)?frac\{[^{}]+\}\{[^{}]+\}/g,
      (m) => konversiEkspresiLatex(m)
    );
  }

  return hasil;
}

/**
 * Membungkus segmen teks aksara Arab dengan <span class="teks-arab" dir="rtl" lang="ar">
 * agar tampil dengan font LPMQ Isep Misbah / Naskhi (fallback Traditional Arabic, Amiri).
 */
const REGEX_ARAB =
  /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:[\s\u060C\u061B\u061F\u0640\u0660-\u0669\u06F0-\u06F9.,:;!?()«»"'\-]*[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+)*)/g;

function bungkusArabPadaTeks(teks: string): string {
  if (!/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(teks)) {
    return teks;
  }
  return teks.replace(
    REGEX_ARAB,
    (segmen) =>
      `<span class="teks-arab" dir="rtl" lang="ar" style="font-family:'LPMQ Isep Misbah','LPMQ IsepMisbah','Naskhi',var(--font-naskhi,'Noto Naskh Arabic'),'Traditional Arabic',var(--font-arab,'Amiri'),'Scheherazade New',serif;font-size:1.35em;line-height:2;direction:rtl;unicode-bidi:isolate">${segmen}</span>`
  );
}

/**
 * Proses lengkap matematika (pengakaran, pecahan, pangkat, simbol) + aksara Arab
 * dengan aman melewati blok <svg>...</svg> dan tag HTML agar tidak merusak markup.
 */
export function formatMatematikaDanArab(konten: string): string {
  if (!konten) return konten;

  // Lindungi blok <svg>...</svg>
  const svgs: string[] = [];
  let aman = konten.replace(/<svg[\s\S]*?<\/svg>/gi, (m) => {
    svgs.push(m);
    return `\u0001SVG${svgs.length - 1}\u0001`;
  });

  // 1. Proses matematika di luar tag HTML
  aman = aman
    .split(/(<[^>]+>)/g)
    .map((bagian) => (bagian.startsWith("<") && bagian.endsWith(">") ? bagian : formatMatematikaPadaTeks(bagian)))
    .join("");

  // 2. Bungkus aksara Arab di luar tag HTML (termasuk tidak membungkus ulang di dalam .teks-arab)
  const potongan = aman.split(/(<[^>]+>)/g);
  let dalamArab = 0;
  aman = potongan
    .map((bagian) => {
      if (bagian.startsWith("<") && bagian.endsWith(">")) {
        if (/^<span\b[^>]*teks-arab/i.test(bagian)) dalamArab++;
        else if (/^<\/span>/i.test(bagian) && dalamArab > 0) dalamArab--;
        return bagian;
      }
      if (dalamArab > 0) return bagian;
      return bungkusArabPadaTeks(bagian);
    })
    .join("");

  // 3. Baris/paragraf yang mayoritas Arab dijadikan blok RTL rata kanan-kiri.
  aman = ratakanBarisArab(aman);

  return aman.replace(/\u0001SVG(\d+)\u0001/g, (_m, idx) => svgs[Number(idx)] || "");
}

const REGEX_HURUF_ARAB = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
const REGEX_HURUF_LATIN = /[A-Za-z\u00C0-\u024F]/g;
/**
 * Pemisah baris: <br> dan tag blok pembuka/penutup. Sengaja tanpa "\n" karena
 * satu span .teks-arab dapat memuat baris baru; memotongnya merusak susunan tag.
 */
const REGEX_PEMISAH_BARIS =
  /(<br\s*\/?>|<\/?(?:p|div|li|td|th|h[1-6]|blockquote|ul|ol|tr|table)\b[^>]*>)/i;

export const GAYA_BLOK_ARAB =
  "display:block;direction:rtl;text-align:justify;text-align-last:right;unicode-bidi:isolate";

/**
 * Membungkus setiap baris yang didominasi aksara Arab (mis. ayat, hadis, soal
 * berbahasa Arab, atau opsi "A. <teks Arab>") dalam blok `dir="rtl"` yang rata
 * kanan-kiri dengan baris terakhir rata kanan. Baris campuran yang mayoritas
 * Latin tidak diubah, sehingga kata Arab di tengah kalimat tetap sebaris.
 */
function ratakanBarisArab(html: string): string {
  if (!/teks-arab/.test(html) || /teks-arab-blok/.test(html)) return html;

  return html
    .split(REGEX_PEMISAH_BARIS)
    .map((bagian, i) => {
      if (i % 2 === 1 || !bagian.trim()) return bagian; // pemisah atau kosong
      const teks = bagian.replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/gi, " ");
      const arab = (teks.match(REGEX_HURUF_ARAB) || []).length;
      if (arab < 3) return bagian;
      const latin = (teks.match(REGEX_HURUF_LATIN) || []).length;
      if (arab / (arab + latin) < 0.6) return bagian;
      return `<span class="teks-arab-blok" dir="rtl" lang="ar" style="${GAYA_BLOK_ARAB}">${bagian}</span>\u0002`;
    })
    .join("")
    // Blok sudah memulai & mengakhiri baris sendiri: <br> sesudahnya hanya menambah baris kosong.
    .replace(/\u0002\s*<br\s*\/?>/gi, "")
    .replace(/\u0002/g, "");
}
