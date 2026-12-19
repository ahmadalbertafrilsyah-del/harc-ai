"use client";

import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { Download, PenLine, Printer, X } from "lucide-react";
import { db } from "@/lib/firebase";
import { soalKeHtml } from "@/lib/soal";
import type { JawabanCbt, SoalAdminCbt, UjianCbt } from "@/lib/cbtTypes";

function normIsian(s: string): string {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function cekButirObjektifBenar(s: SoalAdminCbt, jawabSiswa: unknown): boolean {
  if (s.tipe === "PG" || s.tipe === "Benar/Salah") {
    return Boolean(jawabSiswa) && String(jawabSiswa).trim() === s.kunci.trim();
  }
  if (s.tipe === "Jodohkan") {
    const pas = s.pasangan || [];
    if (pas.length === 0) return false;
    const jMap =
      jawabSiswa && typeof jawabSiswa === "object"
        ? (jawabSiswa as Record<string, string>)
        : {};
    return pas.every((p) => Boolean(jMap[p.kiri]) && jMap[p.kiri] === p.kanan);
  }
  if (s.tipe === "Isian Singkat" && s.kunci.trim() !== "") {
    const alternatif = s.kunci
      .split(/[/;]/)
      .map(normIsian)
      .filter(Boolean);
    return Boolean(jawabSiswa) && alternatif.includes(normIsian(String(jawabSiswa)));
  }
  return false;
}

export default function TabNilaiCbt({ ujianList }: { ujianList: UjianCbt[] }) {
  const [ujianId, setUjianId] = useState<string>(ujianList[0]?.id || "");
  const [jawabanList, setJawabanList] = useState<JawabanCbt[]>([]);
  const [soalList, setSoalList] = useState<SoalAdminCbt[]>([]);

  // Modal koreksi uraian
  const [koreksiTarget, setKoreksiTarget] = useState<JawabanCbt | null>(null);
  const [skorUraianDraft, setSkorUraianDraft] = useState<Record<string, number>>({});
  const [menyimpanKoreksi, setMenyimpanKoreksi] = useState(false);

  useEffect(() => {
    if (!ujianId && ujianList[0]?.id) setUjianId(ujianList[0].id);
  }, [ujianId, ujianList]);

  useEffect(() => {
    if (!ujianId) {
      setJawabanList([]);
      setSoalList([]);
      return;
    }

    const unsub = onSnapshot(
      query(collection(db, "cbt_jawaban"), where("ujianId", "==", ujianId)),
      (snap) => {
        setJawabanList(
          snap.docs.map((d) => ({ id: d.id, ...d.data() }) as JawabanCbt)
        );
      },
      (err) => console.warn("Snapshot cbt_jawaban:", err.code)
    );

    const muatSoal = async () => {
      const uRef = doc(db, "cbt_ujian", ujianId);
      const [sSnap, kSnap] = await Promise.all([
        getDocs(query(collection(uRef, "soal"), orderBy("urutan", "asc"))),
        getDocs(collection(uRef, "kunci")),
      ]);
      const petaK = new Map<string, Record<string, unknown>>();
      kSnap.docs.forEach((d) => petaK.set(d.id, d.data()));
      setSoalList(
        sSnap.docs.map((d, idx) => {
          const s = d.data();
          const k = petaK.get(d.id) || {};
          return {
            id: d.id,
            tipe: s.tipe || "PG",
            pertanyaan: String(s.pertanyaan || ""),
            opsi: Array.isArray(s.opsi) ? s.opsi : [],
            pasangan: Array.isArray(k.pasangan) ? k.pasangan : [],
            kunci: String(k.kunci || ""),
            pembahasan: String(k.pembahasan || ""),
            urutan: Number(s.urutan ?? idx + 1),
            bobot: Number(s.bobot || 1),
          };
        })
      );
    };
    void muatSoal();

    return () => unsub();
  }, [ujianId]);

  const ujianAktif = ujianList.find((u) => u.id === ujianId) || null;

  const soalManualList = useMemo(
    () =>
      soalList.filter(
        (s) => s.tipe === "Uraian" || (s.tipe === "Isian Singkat" && !s.kunci.trim())
      ),
    [soalList]
  );

  const soalObjektifList = useMemo(
    () =>
      soalList.filter(
        (s) =>
          s.tipe === "PG" ||
          s.tipe === "Benar/Salah" ||
          (s.tipe === "Jodohkan" && (s.pasangan?.length || 0) > 0) ||
          (s.tipe === "Isian Singkat" && s.kunci.trim() !== "")
      ),
    [soalList]
  );

  // Hitung ulang Benar / Salah per butir soal agar selalu konsisten dengan jumlah soal asli
  const hitungBenarSalah = (j: JawabanCbt) => {
    if (soalObjektifList.length === 0) {
      return { benar: j.benar, salah: j.salah };
    }
    let benar = 0;
    let salah = 0;
    soalObjektifList.forEach((s) => {
      if (cekButirObjektifBenar(s, j.jawaban?.[s.id])) benar++;
      else salah++;
    });
    return { benar, salah };
  };

  // Analisis butir (% benar per soal untuk seluruh tipe objektif: PG, Benar/Salah, Jodohkan, Isian Singkat)
  const analisisButir = useMemo(() => {
    if (jawabanList.length === 0) return [];
    return soalObjektifList.map((s) => {
      let benar = 0;
      jawabanList.forEach((j) => {
        if (cekButirObjektifBenar(s, j.jawaban?.[s.id])) benar++;
      });
      const persen = Math.round((benar / jawabanList.length) * 100);
      const labelKunci =
        s.tipe === "Jodohkan"
          ? `${s.pasangan?.length || 0} psg`
          : s.tipe === "Isian Singkat"
          ? s.kunci.slice(0, 14) + (s.kunci.length > 14 ? "…" : "")
          : s.kunci;
      return {
        id: s.id,
        urutan: s.urutan,
        tipe: s.tipe,
        labelKunci,
        benar,
        total: jawabanList.length,
        persen,
      };
    });
  }, [soalObjektifList, jawabanList]);

  const bukaKoreksi = (j: JawabanCbt) => {
    setKoreksiTarget(j);
    setSkorUraianDraft({ ...(j.nilaiUraian || {}) });
  };

  const simpanKoreksi = async () => {
    if (!koreksiTarget) return;
    setMenyimpanKoreksi(true);
    try {
      const tambahanSkor = soalManualList.reduce(
        (acc, s) => acc + Math.max(0, Math.min(s.bobot, Number(skorUraianDraft[s.id]) || 0)),
        0
      );
      const tambahanMaks = soalManualList.reduce((acc, s) => acc + (s.bobot || 1), 0);
      const totalSkor = (koreksiTarget.skor || 0) + tambahanSkor;
      const totalMaks = (koreksiTarget.skorMaks || 0) + tambahanMaks;
      const nilaiAkhirBaru = totalMaks > 0 ? Math.round((totalSkor / totalMaks) * 100) : 0;

      await updateDoc(doc(db, "cbt_jawaban", koreksiTarget.id), {
        nilaiUraian: skorUraianDraft,
        nilaiAkhir: nilaiAkhirBaru,
        status: "selesai",
      });
      setKoreksiTarget(null);
    } finally {
      setMenyimpanKoreksi(false);
    }
  };

  const eksporExcel = () => {
    const data = jawabanList.map((j, idx) => ({
      No: idx + 1,
      Nama: j.nama,
      Email: j.email,
      Percobaan: j.percobaanKe || 1,
      Benar: j.benar,
      Salah: j.salah,
      NilaiObjektif: j.nilai,
      NilaiAkhir: j.nilaiAkhir ?? j.nilai,
      Status: j.status,
      DurasiMenit: j.metadata?.waktuSelesaiMnt || 0,
      Pelanggaran: j.metadata?.jumlahPelanggaran || 0,
      AlasanKumpul: j.alasanKumpul,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "RekapNilaiCBT");
    const namaFile = `rekap-nilai-${(ujianAktif?.judul || "cbt")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}.xlsx`;
    XLSX.writeFile(wb, namaFile);
  };

  const unduhLaporanPdf = (j: JawabanCbt) => {
    const bs = hitungBenarSalah(j);
    const judulUjian = ujianAktif?.judul || j.judulUjian || "Ujian CBT";
    const nilaiAkhir = j.nilaiAkhir ?? j.nilai ?? 0;
    const tanggalCetak = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    const butirHtml = soalList
      .map((s, idx) => {
        const nomor = s.urutan || idx + 1;
        const jawabRaw = j.jawaban?.[s.id];

        let statusButir = "";
        let badgeStyle = "background:#f4f4f5;color:#18181b;border:1px solid #d4d4d8";
        let jawabanHtml = "";
        let kunciHtml = "";
        let opsiHtml = "";

        if (s.tipe === "PG") {
          const jStr = String(jawabRaw || "").trim();
          const benar = cekButirObjektifBenar(s, jawabRaw);
          statusButir = benar ? "BENAR" : "SALAH";
          badgeStyle = benar
            ? "background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0"
            : "background:#fef2f2;color:#991b1b;border:1px solid #fecaca";
          jawabanHtml = jStr ? `<strong>${jStr}</strong>` : "<em style='color:#71717a'>(Tidak dijawab)</em>";
          kunciHtml = `<strong>${s.kunci || "—"}</strong>`;
          if (s.opsi && s.opsi.length > 0) {
            opsiHtml = `<div class="opsi-list">${s.opsi
              .map((o) => {
                const isKunci = o.id.trim() === s.kunci.trim();
                const isPilih = o.id.trim() === jStr;
                const cls = isKunci
                  ? "opsi-item opsi-kunci"
                  : isPilih
                  ? "opsi-item opsi-salah"
                  : "opsi-item";
                const tanda =
                  isKunci && isPilih
                    ? `<span class="tag-ok">Dipilih · Benar</span>`
                    : isKunci
                    ? `<span class="tag-ok">Kunci</span>`
                    : isPilih
                    ? `<span class="tag-err">Dipilih</span>`
                    : "";
                return `<div class="${cls}"><span class="opsi-huruf">${o.id}.</span><span class="opsi-teks">${soalKeHtml(o.teks)}</span>${tanda}</div>`;
              })
              .join("")}</div>`;
          }
        } else if (s.tipe === "Benar/Salah") {
          const jStr = String(jawabRaw || "").trim();
          const benar = cekButirObjektifBenar(s, jawabRaw);
          statusButir = benar ? "BENAR" : "SALAH";
          badgeStyle = benar
            ? "background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0"
            : "background:#fef2f2;color:#991b1b;border:1px solid #fecaca";
          jawabanHtml = jStr ? `<strong>${jStr}</strong>` : "<em style='color:#71717a'>(Tidak dijawab)</em>";
          kunciHtml = `<strong>${s.kunci || "—"}</strong>`;
        } else if (s.tipe === "Jodohkan") {
          const pas = s.pasangan || [];
          const jMap =
            jawabRaw && typeof jawabRaw === "object"
              ? (jawabRaw as Record<string, string>)
              : {};
          const benar = cekButirObjektifBenar(s, jawabRaw);
          const cocok = pas.filter((p) => jMap[p.kiri] && jMap[p.kiri] === p.kanan).length;
          statusButir = benar ? "BENAR" : `COCOK ${cocok}/${pas.length}`;
          badgeStyle = benar
            ? "background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0"
            : "background:#fef2f2;color:#991b1b;border:1px solid #fecaca";
          if (pas.length > 0) {
            opsiHtml = `<table class="tbl-jodoh"><thead><tr><th>Pernyataan</th><th>Jawaban Peserta</th><th>Kunci Jawaban</th></tr></thead><tbody>${pas
              .map((p) => {
                const pasBenar = Boolean(jMap[p.kiri]) && jMap[p.kiri] === p.kanan;
                const warna = pasBenar ? "#065f46" : "#991b1b";
                return `<tr><td>${soalKeHtml(p.kiri)}</td><td style="color:${warna}">${jMap[p.kiri] ? soalKeHtml(jMap[p.kiri]) : "<em style='color:#71717a'>(Kosong)</em>"}</td><td><strong>${soalKeHtml(p.kanan)}</strong></td></tr>`;
              })
              .join("")}</tbody></table>`;
          }
        } else if (s.tipe === "Isian Singkat") {
          const jStr = String(jawabRaw || "").trim();
          if (s.kunci.trim()) {
            const benar = cekButirObjektifBenar(s, jawabRaw);
            statusButir = benar ? "BENAR" : "SALAH";
            badgeStyle = benar
              ? "background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0"
              : "background:#fef2f2;color:#991b1b;border:1px solid #fecaca";
          } else {
            const skorManual = j.nilaiUraian?.[s.id];
            statusButir =
              skorManual !== undefined ? `SKOR ${skorManual} / ${s.bobot}` : "DINILAI MANUAL";
            badgeStyle = "background:#fffbeb;color:#92400e;border:1px solid #fde68a";
          }
          jawabanHtml = jStr ? soalKeHtml(jStr) : "<em style='color:#71717a'>(Tidak dijawab)</em>";
          kunciHtml = s.kunci ? soalKeHtml(s.kunci) : "<em style='color:#71717a'>(Koreksi manual)</em>";
        } else {
          // Uraian
          const jStr = String(jawabRaw || "").trim();
          const skorManual = j.nilaiUraian?.[s.id];
          statusButir =
            skorManual !== undefined ? `SKOR ${skorManual} / ${s.bobot}` : "MENUNGGU KOREKSI";
          badgeStyle =
            skorManual !== undefined
              ? "background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0"
              : "background:#fffbeb;color:#92400e;border:1px solid #fde68a";
          jawabanHtml = jStr ? soalKeHtml(jStr) : "<em style='color:#71717a'>(Tidak dijawab)</em>";
          kunciHtml = s.kunci ? soalKeHtml(s.kunci) : "<em style='color:#71717a'>(Rubrik guru)</em>";
        }

        const wacanaHtml = s.wacana
          ? `<div class="wacana-box"><div class="wacana-lbl">WACANA / BACAAN</div>${soalKeHtml(s.wacana)}</div>`
          : "";

        const pembahasanHtml = s.pembahasan
          ? `<div class="pembahasan-box"><strong>Pembahasan:</strong> ${soalKeHtml(s.pembahasan)}</div>`
          : "";

        const ringkasJawabanHtml =
          s.tipe !== "Jodohkan"
            ? `<div class="jawab-grid">
                 <div class="jawab-col"><span class="jawab-lbl">Jawaban Peserta</span><div>${jawabanHtml}</div></div>
                 <div class="jawab-col"><span class="jawab-lbl">Kunci Jawaban</span><div>${kunciHtml}</div></div>
               </div>`
            : "";

        return `
          <article class="soal-card">
            <div class="soal-head">
              <span class="soal-no">Soal No. ${nomor} &middot; ${s.tipe} &middot; Bobot ${s.bobot}</span>
              <span class="soal-badge" style="${badgeStyle}">${statusButir}</span>
            </div>
            <div class="soal-body">
              ${wacanaHtml}
              <div class="soal-tanya">${soalKeHtml(s.pertanyaan)}</div>
              ${opsiHtml}
              ${ringkasJawabanHtml}
              ${pembahasanHtml}
            </div>
          </article>
        `;
      })
      .join("");

    const judulFile = `Laporan_CBT_${j.nama}_${judulUjian}`.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const htmlPdf = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${judulFile}</title>
  <style>
    @page { size: A4 portrait; margin: 1.5cm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      line-height: 1.5;
      color: #18181b;
      margin: 0;
      padding: 0;
    }
    .teks-arab {
      font-family: "LPMQ Isep Misbah", "LPMQ IsepMisbah", "Naskhi", "Noto Naskh Arabic", "Traditional Arabic", "Amiri", "Scheherazade New", serif !important;
      font-size: 15.5pt !important;
      line-height: 2 !important;
      direction: rtl;
      unicode-bidi: isolate;
      display: inline-block;
    }
    .teks-arab-blok {
      display: block;
      direction: rtl;
      text-align: justify;
      text-align-last: right;
    }
    .kop {
      border-bottom: 2px solid #18181b;
      padding-bottom: 10px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
    }
    .kop-sub {
      font-size: 8pt;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #b0485c;
      margin-bottom: 2px;
    }
    .kop h1 {
      font-size: 14pt;
      font-weight: 700;
      margin: 0;
      color: #18181b;
    }
    .kop-tgl {
      font-size: 8.5pt;
      color: #52525b;
      text-align: right;
      white-space: nowrap;
    }
    .meta-grid {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
      border: 1px solid #d4d4d8;
    }
    .meta-grid td {
      border: 1px solid #d4d4d8;
      padding: 6px 9px;
      font-size: 9.5pt;
      vertical-align: middle;
    }
    .meta-lbl {
      background: #f4f4f5;
      font-weight: 700;
      color: #3f3f46;
      width: 18%;
    }
    .nilai-box {
      font-size: 14pt;
      font-weight: 700;
      color: #18181b;
    }
    .sec-title {
      font-size: 9.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #18181b;
      margin: 0 0 10px 0;
      padding-bottom: 4px;
      border-bottom: 1px solid #d4d4d8;
    }
    .soal-card {
      border: 1px solid #d4d4d8;
      border-radius: 6px;
      margin-bottom: 10px;
      overflow: hidden;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .soal-head {
      background: #f4f4f5;
      border-bottom: 1px solid #e4e4e7;
      padding: 6px 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .soal-no {
      font-size: 9pt;
      font-weight: 700;
      color: #18181b;
    }
    .soal-badge {
      font-size: 8pt;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 4px;
      letter-spacing: 0.04em;
    }
    .soal-body {
      padding: 9px 11px;
    }
    .wacana-box {
      border-left: 3px solid #71717a;
      background: #fafafa;
      padding: 6px 9px;
      margin-bottom: 8px;
      font-size: 9.5pt;
    }
    .wacana-lbl {
      font-size: 7.5pt;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #71717a;
      margin-bottom: 3px;
    }
    .soal-tanya {
      margin-bottom: 8px;
      font-size: 10pt;
    }
    .opsi-list {
      margin: 6px 0 8px 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .opsi-item {
      display: flex;
      align-items: baseline;
      gap: 6px;
      padding: 4px 7px;
      border-radius: 4px;
      border: 1px solid #e4e4e7;
      font-size: 9.5pt;
    }
    .opsi-kunci {
      background: #ecfdf5;
      border-color: #a7f3d0;
    }
    .opsi-salah {
      background: #fef2f2;
      border-color: #fecaca;
    }
    .opsi-huruf {
      font-weight: 700;
      min-width: 16px;
    }
    .opsi-teks {
      flex: 1;
    }
    .tag-ok {
      font-size: 7.5pt;
      font-weight: 700;
      color: #065f46;
      white-space: nowrap;
    }
    .tag-err {
      font-size: 7.5pt;
      font-weight: 700;
      color: #991b1b;
      white-space: nowrap;
    }
    .tbl-jodoh {
      width: 100%;
      border-collapse: collapse;
      margin: 6px 0 8px 0;
      font-size: 9pt;
    }
    .tbl-jodoh th, .tbl-jodoh td {
      border: 1px solid #d4d4d8;
      padding: 5px 7px;
      text-align: left;
      vertical-align: top;
    }
    .tbl-jodoh th {
      background: #f4f4f5;
      font-weight: 700;
    }
    .jawab-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-top: 6px;
      padding-top: 6px;
      border-top: 1px dashed #d4d4d8;
      font-size: 9.2pt;
    }
    .jawab-lbl {
      display: block;
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #71717a;
      margin-bottom: 2px;
    }
    .pembahasan-box {
      margin-top: 7px;
      padding: 6px 9px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      font-size: 9.2pt;
      color: #27272a;
    }
    img, svg { max-width: 100%; height: auto; }
  </style>
</head>
<body>
  <header class="kop">
    <div>
      <div class="kop-sub">LAPORAN HASIL &amp; PEMBAHASAN UJIAN CBT</div>
      <h1>${judulUjian}</h1>
    </div>
    <div class="kop-tgl">Dicetak: ${tanggalCetak}</div>
  </header>

  <table class="meta-grid">
    <tr>
      <td class="meta-lbl">Nama Peserta</td>
      <td><strong>${j.nama}</strong></td>
      <td class="meta-lbl">Nilai Akhir</td>
      <td class="nilai-box">${nilaiAkhir}</td>
    </tr>
    <tr>
      <td class="meta-lbl">Email</td>
      <td>${j.email || "—"}</td>
      <td class="meta-lbl">Benar / Salah</td>
      <td>${bs.benar} / ${bs.salah}${soalManualList.length > 0 ? ` (+${soalManualList.length} uraian)` : ""}</td>
    </tr>
    <tr>
      <td class="meta-lbl">Durasi</td>
      <td>${j.metadata?.waktuSelesaiMnt || 1} menit</td>
      <td class="meta-lbl">Status</td>
      <td>${j.status === "menunggu_koreksi" ? "Perlu Koreksi Uraian" : "Selesai"}</td>
    </tr>
  </table>

  <div class="sec-title">Rincian Per Butir Soal (${soalList.length} Soal)</div>
  ${butirHtml}
</body>
</html>`;

    const iframe = document.createElement("iframe");
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(iframe);
    const docIframe = iframe.contentWindow?.document;
    if (!docIframe) {
      document.body.removeChild(iframe);
      return;
    }
    docIframe.open();
    docIframe.write(htmlPdf);
    docIframe.close();

    const judulAsli = document.title;
    document.title = judulFile;
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        document.title = judulAsli;
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1200);
    }, 350);
  };

  const rataRata =
    jawabanList.length > 0
      ? Math.round(
          jawabanList.reduce((acc, j) => acc + (j.nilaiAkhir ?? j.nilai ?? 0), 0) /
            jawabanList.length
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[var(--ui-line)] pb-4">
        <div>
          <p className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
            NILAI &amp; KOREKSI
          </p>
          <h2 className=" font-extrabold text-[22px] text-[#15171C]">
            Rekap nilai, koreksi uraian &amp; ekspor Excel
          </h2>
        </div>

        <div className="flex items-end gap-2.5 flex-wrap">
          <div className="w-full sm:w-[280px]">
            <label className="block tabular-angka text-[10px] uppercase tracking-[0.12em] text-[var(--text-2)] mb-1">
              PILIH UJIAN
            </label>
            <select
              value={ujianId}
              onChange={(e) => setUjianId(e.target.value)}
              className="w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none focus:bg-bg"
            >
              {ujianList.length === 0 && <option value="">Belum ada ujian</option>}
              {ujianList.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.judul}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={jawabanList.length === 0}
            onClick={eksporExcel}
            className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[46px] text-[13px] inline-flex items-center gap-1.5 shrink-0 shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
          >
            <Download size={15} />
            <span>Ekspor Excel</span>
          </button>
        </div>
      </div>

      {/* Ringkasan Statistik Ujian */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-4">
          <div className="tabular-angka text-[10px] uppercase tracking-[0.12em] text-[var(--text-2)]">
            PENGUMPULAN
          </div>
          <div className="mt-1 tabular-angka text-[26px] font-semibold text-[#15171C]">
            {jawabanList.length}
          </div>
        </div>
        <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-4">
          <div className="tabular-angka text-[10px] uppercase tracking-[0.12em] text-[var(--text-2)]">
            RATA-RATA NILAI
          </div>
          <div className="mt-1 tabular-angka text-[26px] font-semibold text-[var(--primary)]">
            {rataRata}
          </div>
        </div>
        <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-4">
          <div className="tabular-angka text-[10px] uppercase tracking-[0.12em] text-[var(--text-2)]">
            PERLU KOREKSI
          </div>
          <div className="mt-1 tabular-angka text-[26px] font-semibold text-[var(--ui-brand)]">
            {jawabanList.filter((j) => j.status === "menunggu_koreksi").length}
          </div>
        </div>
      </div>

      {/* Tabel Rekap Nilai */}
      <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] overflow-x-auto">
        <table className="w-full text-left border-collapse text-[13.5px]">
          <thead>
            <tr className="border-b border-[var(--ui-line)] bg-[var(--bg-soft)]/55 tabular-angka text-[10.5px] uppercase tracking-[0.12em] text-[var(--text-2)]">
              <th className="py-3 px-4">Peserta</th>
              <th className="py-3 px-3">Benar / Salah</th>
              <th className="py-3 px-3">Nilai Akhir</th>
              <th className="py-3 px-3">Pelanggaran</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--ui-line)]">
            {jawabanList.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[var(--text-2)]">
                  Belum ada peserta yang mengumpulkan jawaban pada ujian ini.
                </td>
              </tr>
            ) : (
              jawabanList.map((j) => {
                const bs = hitungBenarSalah(j);
                return (
                <tr key={j.id} className="hover:bg-[var(--bg-soft)]/35">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#15171C]">{j.nama}</div>
                    <div className="tabular-angka text-[11px] text-[var(--text-2)]">
                      {j.email} · {j.metadata?.waktuSelesaiMnt || 1} mnt
                    </div>
                  </td>
                  <td className="py-3 px-3 tabular-angka text-[13px]">
                    <span className="text-[var(--ui-brand)]">{bs.benar}</span> /{" "}
                    <span className="text-[var(--ui-danger)]">{bs.salah}</span>
                    {soalManualList.length > 0 && (
                      <span className="text-[10.5px] text-[var(--text-2)] ml-1.5">
                        (+{soalManualList.length} uraian)
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 tabular-angka text-[18px] font-semibold text-[#15171C]">
                    {j.nilaiAkhir ?? j.nilai}
                  </td>
                  <td className="py-3 px-3 tabular-angka text-[13px] text-[var(--text-2)]">
                    {j.metadata?.jumlahPelanggaran || 0}×
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`tabular-angka text-[10px] font-semibold uppercase px-2 py-0.5 rounded-[4px] border ${
                        j.status === "menunggu_koreksi"
                          ? "border-[var(--ragu-line)] bg-[var(--ragu-bg)]/60 text-[#7A4700]"
                          : "border-[var(--primary)] text-[var(--primary)]"
                      }`}
                    >
                      {j.status === "menunggu_koreksi" ? "PERLU KOREKSI" : "SELESAI"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                      {soalManualList.length > 0 && (
                        <button
                          type="button"
                          onClick={() => bukaKoreksi(j)}
                          className="px-2.5 py-1.5 rounded-[6px] border border-[var(--ui-line)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1"
                        >
                          <PenLine size={12} />
                          <span>Koreksi</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={soalList.length === 0}
                        onClick={() => unduhLaporanPdf(j)}
                        title="Unduh / cetak laporan PDF berisi soal, jawaban peserta, kunci jawaban, dan pembahasan per butir"
                        className="px-2.5 py-1.5 rounded-[6px] border border-[#15171C] bg-[#15171C] text-[var(--bg-soft)] hover:bg-[#2A2D34] text-[12px] font-semibold inline-flex items-center gap-1 disabled:opacity-40"
                      >
                        <Printer size={12} />
                        <span>PDF</span>
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Analisis Butir Sederhana */}
      {analisisButir.length > 0 && (
        <div className="bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] p-5 space-y-3">
          <div className="tabular-angka text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ui-brand)]">
            ANALISIS BUTIR OBJEKTIF (% BENAR PER SOAL)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
            {analisisButir.map((a) => (
              <div
                key={a.id}
                className="p-3 rounded-[6px] border border-[var(--ui-line)] bg-[var(--bg-soft)]/40"
              >
                <div className="flex items-center justify-between gap-1 tabular-angka text-[10.5px]">
                  <span className="text-[var(--ui-brand)] font-semibold shrink-0">No. {a.urutan}</span>
                  <span className="text-[var(--text-2)] truncate" title={`${a.tipe} · ${a.labelKunci}`}>
                    {a.tipe === "PG" || a.tipe === "Benar/Salah" ? `Kunci ${a.labelKunci}` : a.labelKunci}
                  </span>
                </div>
                <div className="tabular-angka text-[9.5px] uppercase tracking-[0.08em] text-[var(--text-2)] mt-0.5 truncate">
                  {a.tipe}
                </div>
                <div className="mt-1 tabular-angka text-[20px] font-semibold text-[#15171C]">
                  {a.persen}%
                </div>
                <div className="mt-1 h-1.5 w-full bg-[var(--ui-line)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#15171C]"
                    style={{ width: `${a.persen}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal Koreksi Uraian */}
      {koreksiTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#15171C]/55 flex items-center justify-center p-4"
          onClick={() => setKoreksiTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[640px] max-h-[85dvh] bg-[var(--ui-bg)] border border-[var(--ui-line)] rounded-[6px] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[var(--ui-line)] flex items-center justify-between">
              <div>
                <div className="tabular-angka text-[10.5px] uppercase tracking-[0.14em] text-[var(--ui-brand)]">
                  KOREKSI URAIAN
                </div>
                <h3 className="font-bold text-[16px] text-[#15171C]">
                  {koreksiTarget.nama} ({koreksiTarget.email})
                </h3>
              </div>
              <button type="button" onClick={() => setKoreksiTarget(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {soalManualList.map((s) => (
                <div
                  key={s.id}
                  className="p-4 rounded-[6px] border border-[var(--ui-line)] bg-[var(--bg-soft)]/40 space-y-2.5"
                >
                  <div className="tabular-angka text-[11px] font-semibold text-[var(--ui-brand)]">
                    SOAL {s.urutan} · {s.tipe.toUpperCase()} · BOBOT MAKS {s.bobot}
                  </div>
                  <div
                    className="text-[14px] text-[#15171C]"
                    dangerouslySetInnerHTML={{ __html: soalKeHtml(s.pertanyaan) }}
                  />
                  <div className="p-3 rounded-[6px] bg-[var(--ui-bg)] border border-[var(--ui-line)] text-[13.5px] whitespace-pre-line">
                    {String(koreksiTarget.jawaban?.[s.id] || "(Tidak dijawab)")}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <label className="text-[13px] font-semibold text-[#15171C]">
                      Skor (0 – {s.bobot}):
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={s.bobot}
                      step={0.5}
                      value={skorUraianDraft[s.id] ?? 0}
                      onChange={(e) =>
                        setSkorUraianDraft((prev) => ({
                          ...prev,
                          [s.id]: Number(e.target.value) || 0,
                        }))
                      }
                      className="w-24 w-full min-h-[44px] rounded-[14px] border border-line-strong bg-bg-soft/60 px-3.5 py-2.5 text-[15px] text-ink placeholder:text-text-2/70 focus:border-primary focus:outline-none min-h-[38px] tabular-angka text-center focus:bg-bg"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--ui-line)] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setKoreksiTarget(null)}
                className="inline-flex items-center justify-center rounded-[14px] border border-line-strong bg-bg hover:bg-mint/50 text-ink font-semibold transition-colors cursor-pointer disabled:opacity-50 px-4 min-h-[40px] text-[13.5px] hover:border-primary/60"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={menyimpanKoreksi}
                onClick={() => void simpanKoreksi()}
                className="inline-flex items-center justify-center rounded-[14px] bg-primary hover:bg-primary-hover text-white font-bold transition-colors cursor-pointer disabled:opacity-50 px-5 min-h-[40px] text-[13.5px] shadow-[0_6px_16px_-8px_rgba(43,122,75,0.7)]"
              >
                {menyimpanKoreksi ? "Menyimpan..." : "Simpan nilai akhir"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
