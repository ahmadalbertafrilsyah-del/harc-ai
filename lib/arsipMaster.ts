"use client";

import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export type KategoriArsipMaster = "bahan_ajar" | "asesmen";

export type DataArsipMaster = {
  idSumber: string;
  sumberKoleksi: "modul_ajar" | "bank_soal";
  kategori: KategoriArsipMaster;
  judul: string;
  tipe: string;
  mapel?: string;
  kelas?: string;
  fase?: string;
  guruId: string;
  namaGuru?: string;
  konten?: string;
  kontenHtml?: string;
  soal?: unknown[];
};

/**
 * Menyimpan salinan permanen dokumen hasil generate AI (bahan ajar & soal asesmen)
 * ke koleksi `master_dokumen`. Meskipun guru menghapus dokumen dari dashboard-nya,
 * salinan di `master_dokumen` tetap tersimpan untuk arsip admin.
 */
export async function arsipkanKeMasterDokumen(data: DataArsipMaster): Promise<void> {
  if (!data.idSumber || !data.guruId) return;
  try {
    const docKey = `${data.sumberKoleksi}_${data.idSumber}`;
    await setDoc(
      doc(db, "master_dokumen", docKey),
      {
        idSumber: data.idSumber,
        sumberKoleksi: data.sumberKoleksi,
        kategori: data.kategori,
        judul: data.judul || data.tipe || "Dokumen Tanpa Judul",
        tipe: data.tipe || (data.kategori === "asesmen" ? "Soal Asesmen" : "Modul Ajar"),
        mapel: data.mapel || "",
        kelas: data.kelas || "",
        fase: data.fase || "",
        guruId: data.guruId,
        namaGuru: data.namaGuru || "",
        ...(data.konten !== undefined ? { konten: data.konten } : {}),
        ...(data.kontenHtml !== undefined ? { kontenHtml: data.kontenHtml } : {}),
        ...(data.soal !== undefined ? { soal: data.soal } : {}),
        dihapusGuru: false,
        diperbaruiPada: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn("Gagal mengarsipkan ke master_dokumen:", err);
  }
}

/**
 * Menandai arsip di `master_dokumen` bahwa guru telah menghapus salinan di dashboard-nya,
 * tanpa menghapus isi dokumen di arsip admin.
 */
export async function tandaiDihapusGuru(
  sumberKoleksi: "modul_ajar" | "bank_soal",
  idSumber: string
): Promise<void> {
  if (!idSumber) return;
  try {
    const docKey = `${sumberKoleksi}_${idSumber}`;
    await setDoc(
      doc(db, "master_dokumen", docKey),
      {
        idSumber,
        sumberKoleksi,
        dihapusGuru: true,
        dihapusPada: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn("Gagal menandai arsip dihapusGuru:", err);
  }
}
