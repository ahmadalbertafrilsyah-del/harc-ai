/**
 * Pembersih tabel/heading KISI-KISI dari teks wacana soal.
 *
 * Dokumen hasil Generator Asesmen memuat tabel kisi-kisi di sela-sela butir
 * soal. Parser menganggap sela tersebut sebagai wacana/bacaan sehingga kisi-kisi
 * ikut tampil di layar ujian peserta. Kisi-kisi adalah dokumen guru, tidak boleh
 * terlihat oleh siswa.
 *
 * Sengaja tanpa directive "use client" agar bisa dipakai di route handler server.
 */

const KATA_KUNCI_KISI = [
  /indikator/i,
  /kompetensi/i,
  /level\s*kognitif|aspek\s*kognitif/i,
  /bentuk\s*soal/i,
  /tingkat\s*kesukaran/i,
  /materi|topik/i,
  /no\.?\s*kd|\bkd\b|\bcp\b|\btp\b/i,
  /no\.?\s*soal|nomor\s*soal/i,
  /bobot|poin|skor/i,
];

const RE_HEADING_KISI =
  /^\s*(?:#{1,6}\s*|\*{1,2}\s*)?.*kisi[-\s]?kisi.*$/i;

function adalahBarisTabel(baris: string): boolean {
  return baris.trim().startsWith("|");
}

function adalahPemisahTabel(baris: string): boolean {
  return /^\s*\|?[\s|:\-]+\|?\s*$/.test(baris) && baris.includes("-");
}

function adalahHeaderKisi(baris: string): boolean {
  const cocok = KATA_KUNCI_KISI.filter((re) => re.test(baris)).length;
  return cocok >= 3;
}

/** Mengembalikan teks tanpa heading & tabel kisi-kisi. */
export function bersihkanKisiKisi(teks: string): string {
  if (!teks) return "";
  const baris = String(teks).split(/\r?\n/);
  const hasil: string[] = [];

  let i = 0;
  while (i < baris.length) {
    const line = baris[i];
    const t = line.trim();

    // Heading "KISI-KISI ..." beserta tabel/baris tabel yang mengikutinya.
    if (t && !adalahBarisTabel(t) && t.length <= 160 && RE_HEADING_KISI.test(t)) {
      i++;
      while (i < baris.length && (!baris[i].trim() || adalahBarisTabel(baris[i]))) i++;
      // Buang garis --- yang tersisa tepat di atas heading.
      while (hasil.length && /^\s*(?:[-*_]{3,})?\s*$/.test(hasil[hasil.length - 1])) hasil.pop();
      continue;
    }

    // Blok tabel markdown: buang bila header-nya bercirikan kisi-kisi.
    if (adalahBarisTabel(t)) {
      const awal = i;
      while (i < baris.length && adalahBarisTabel(baris[i])) i++;
      const blok = baris.slice(awal, i);
      const header = blok.find((b) => !adalahPemisahTabel(b)) || "";
      if (!adalahHeaderKisi(header)) hasil.push(...blok);
      continue;
    }

    hasil.push(line);
    i++;
  }

  return hasil
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^(?:\s*[-*_]{3,}\s*\n)+/, "")
    .replace(/(?:\n\s*[-*_]{3,}\s*)+$/, "")
    .trim();
}

/** Wacana yang aman ditampilkan ke peserta; string kosong bila isinya hanya kisi-kisi. */
export function wacanaBersih(teks: unknown): string {
  return bersihkanKisiKisi(String(teks ?? ""));
}
