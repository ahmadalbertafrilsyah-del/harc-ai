"use client";

import { PageHeader } from "@/components/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileText,
  GraduationCap,
  MessageSquare,
  Users,
} from "lucide-react";
import { getAuth, onAuthStateChanged } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { kirimNotifikasiPwa } from "@/lib/notifikasiPwa";
import {
  ActionTile,
  Badge,
  Button,
  EmptyState,
  ListRow,
  Spinner,
} from "@/components/ui";
import {
  BatangMendatar,
  BilahSegmen,
  GrafikMingguan,
  KartuGrafik,
  KartuStat,
  KosongGrafik,
  type TitikMingguan,
} from "@/components/dasbor/GrafikGuru";

type AntreanItem = { id: string; nama?: string; kelas?: string; tugas?: string };
type Waktu = { toDate?: () => Date } | null | undefined;
type ModulGuru = {
  id: string;
  judul?: string;
  materi?: string;
  topik?: string;
  mapel?: string;
  tipe?: string;
  statusValidasi?: string;
  createdAt?: Waktu;
};
type UjianGuru = {
  id: string;
  judul?: string;
  pengaturan?: { judul?: string; mapel?: string; kelas?: string };
  timestamp?: Waktu;
};
type KelasGuru = { id: string; nama: string; siswa: number };
type JawabanRingkas = { kelas?: string; nilai?: number; status?: string };

const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const JUMLAH_MINGGU = 8;

/** Awal minggu (Senin, 00:00) dari sebuah tanggal. */
function awalMinggu(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
const fmtTgl = (d: Date) => `${d.getDate()} ${BULAN[d.getMonth()]}`;
const keTanggal = (w: Waktu): Date | null => {
  try {
    return w?.toDate ? w.toDate() : null;
  } catch {
    return null;
  }
};

export default function BerandaGuru() {
  const [isLoading, setIsLoading] = useState(true);
  const [uid, setUid] = useState<string | null>(null);
  const [guruNama, setGuruNama] = useState("");
  const [antrean, setAntrean] = useState<AntreanItem[]>([]);
  const [modulSemua, setModulSemua] = useState<ModulGuru[]>([]);
  const [ujianSemua, setUjianSemua] = useState<UjianGuru[]>([]);
  const [kelasGuru, setKelasGuru] = useState<KelasGuru[]>([]);
  const [jawaban, setJawaban] = useState<JawabanRingkas[]>([]);
  const jumlahAntreanAwalRef = useRef<number | null>(null);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(getAuth(), (user) => {
      setUid(user ? user.uid : null);
      if (!user) setIsLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (!uid) return;

    const unsubProfil = onSnapshot(doc(db, "users", uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setGuruNama(String(data.nama || "Pendidik"));
      }
      setIsLoading(false);
    });

    const unsubAntrean = onSnapshot(
      query(collection(db, "antrean_validasi"), orderBy("timestamp", "desc")),
      (snapshot) => {
        const daftar = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as AntreanItem);
        if (
          jumlahAntreanAwalRef.current !== null &&
          daftar.length > jumlahAntreanAwalRef.current
        ) {
          void kirimNotifikasiPwa({
            judul: "Tugas Baru Menunggu Tinjauan",
            isi: `Ada ${daftar.length} berkas pada antrean evaluasi Anda.`,
            url: "/dashboard/guru/beranda",
          });
        }
        jumlahAntreanAwalRef.current = daftar.length;
        setAntrean(daftar);
      },
      () => {}
    );

    const unsubModul = onSnapshot(
      query(collection(db, "modul_ajar"), where("userId", "==", uid)),
      (snapshot) => {
        setModulSemua(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as ModulGuru));
      },
      () => {}
    );

    const unsubUjian = onSnapshot(
      query(collection(db, "bank_soal"), where("guruId", "==", uid)),
      (snapshot) => {
        setUjianSemua(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as UjianGuru));
      },
      () => {}
    );

    let unsubJawaban: (() => void) | undefined;
    const unsubKelas = onSnapshot(
      query(collection(db, "manajemen_kelas"), where("guruId", "==", uid)),
      (snapshot) => {
        const daftar = snapshot.docs.map((d) => {
          const data = d.data();
          const jumlah = Number(data.siswa) || (Array.isArray(data.peserta) ? data.peserta.length : 0);
          return { id: d.id, nama: String(data.nama || "Kelas"), siswa: jumlah } as KelasGuru;
        });
        setKelasGuru(daftar);

        unsubJawaban?.();
        unsubJawaban = undefined;
        const nama = daftar.map((k) => k.nama).slice(0, 30);
        if (nama.length === 0) {
          setJawaban([]);
          return;
        }
        unsubJawaban = onSnapshot(
          query(collection(db, "jawaban_siswa"), where("kelas", "in", nama)),
          (snap) => {
            setJawaban(
              snap.docs.map((d) => {
                const x = d.data();
                return {
                  kelas: x.kelas,
                  nilai: Number(x.nilai),
                  status: x.metadataAnalitik?.statusKemandirian,
                } as JawabanRingkas;
              })
            );
          },
          () => {}
        );
      },
      () => {}
    );

    return () => {
      unsubProfil();
      unsubAntrean();
      unsubModul();
      unsubUjian();
      unsubKelas();
      unsubJawaban?.();
    };
  }, [uid]);

  const handlePeriksaCepat = async (id: string) => {
    const sebelumnya = antrean;
    setAntrean((prev) => prev.filter((item) => item.id !== id));
    try {
      await deleteDoc(doc(db, "antrean_validasi", id));
    } catch (error) {
      console.error("Gagal meninjau tugas:", error);
      setAntrean(sebelumnya);
    }
  };

  const namaDepan = useMemo(() => {
    const bersih = (guruNama || "Guru").trim();
    return bersih.split(/\s+/)[0] || "Guru";
  }, [guruNama]);

  /* ----------------------------- Olah data grafik ----------------------------- */

  const modulMenunggu = useMemo(
    () =>
      modulSemua
        .filter(
          (m) =>
            !m.statusValidasi ||
            m.statusValidasi === "menunggu" ||
            m.statusValidasi === "draf" ||
            m.statusValidasi === "revisi"
        )
        .slice(0, 4),
    [modulSemua]
  );
  const ujianTerjadwal = useMemo(() => ujianSemua.slice(0, 3), [ujianSemua]);

  // Aktivitas: dokumen + paket soal yang dibuat, per minggu (8 minggu terakhir).
  const mingguan = useMemo<TitikMingguan[]>(() => {
    const awalIni = awalMinggu(new Date());
    const kolom: TitikMingguan[] = Array.from({ length: JUMLAH_MINGGU }, (_, i) => {
      const mulai = new Date(awalIni);
      mulai.setDate(mulai.getDate() - (JUMLAH_MINGGU - 1 - i) * 7);
      const akhir = new Date(mulai);
      akhir.setDate(akhir.getDate() + 6);
      return {
        label: i === JUMLAH_MINGGU - 1 ? "Ini" : fmtTgl(mulai),
        jumlah: 0,
        rentang: `${fmtTgl(mulai)} – ${fmtTgl(akhir)}`,
      };
    });
    const catat = (w: Waktu) => {
      const t = keTanggal(w);
      if (!t) return;
      const selisih = Math.round((awalIni.getTime() - awalMinggu(t).getTime()) / (7 * 86_400_000));
      const idx = JUMLAH_MINGGU - 1 - selisih;
      if (idx >= 0 && idx < JUMLAH_MINGGU) kolom[idx].jumlah += 1;
    };
    modulSemua.forEach((m) => catat(m.createdAt));
    ujianSemua.forEach((u) => catat(u.timestamp));
    return kolom;
  }, [modulSemua, ujianSemua]);

  const totalAktivitas = mingguan.reduce((a, b) => a + b.jumlah, 0);

  const totalSiswa = kelasGuru.reduce((a, k) => a + k.siswa, 0);
  const jawabanBernilai = useMemo(() => jawaban.filter((j) => Number.isFinite(j.nilai)), [jawaban]);
  const rataNilai = jawabanBernilai.length
    ? Math.round(jawabanBernilai.reduce((a, j) => a + (j.nilai as number), 0) / jawabanBernilai.length)
    : null;

  // Rata-rata nilai per kelas, diurutkan dari tertinggi.
  const nilaiPerKelas = useMemo(() => {
    const peta = new Map<string, { total: number; n: number }>();
    jawabanBernilai.forEach((j) => {
      const k = String(j.kelas || "");
      if (!k) return;
      const cur = peta.get(k) || { total: 0, n: 0 };
      cur.total += j.nilai as number;
      cur.n += 1;
      peta.set(k, cur);
    });
    return Array.from(peta.entries())
      .map(([nama, v]) => ({
        nama,
        nilai: Math.round(v.total / v.n),
        catatan: `${v.n} pengerjaan`,
      }))
      .sort((a, b) => b.nilai - a.nilai)
      .slice(0, 6);
  }, [jawabanBernilai]);

  // Kemandirian belajar siswa.
  const kemandirian = useMemo(() => {
    let mandiri = 0,
      berkembang = 0,
      pendampingan = 0;
    jawaban.forEach((j) => {
      if (j.status === "Mandiri") mandiri++;
      else if (j.status === "Berkembang") berkembang++;
      else if (j.status === "Perlu Pendampingan") pendampingan++;
    });
    return { mandiri, berkembang, pendampingan, total: mandiri + berkembang + pendampingan };
  }, [jawaban]);

  // Status validasi dokumen.
  const statusDokumen = useMemo(() => {
    let disetujui = 0,
      menunggu = 0,
      ditolak = 0;
    modulSemua.forEach((m) => {
      if (m.statusValidasi === "disetujui") disetujui++;
      else if (m.statusValidasi === "ditolak" || m.statusValidasi === "revisi") ditolak++;
      else menunggu++;
    });
    return { disetujui, menunggu, ditolak };
  }, [modulSemua]);

  const adaTugasMenunggu =
    antrean.length > 0 || modulMenunggu.length > 0 || ujianTerjadwal.length > 0;

  if (isLoading) {
    return (
      <div className="max-w-[1100px] mx-auto py-16 flex justify-center">
        <Spinner label="Memuat beranda Anda..." />
      </div>
    );
  }

  return (
    <div className="max-w-[1100px] mx-auto w-full space-y-6 pb-6">
      <PageHeader judul={`Halo, ${namaDepan}.`} />

      {/* Ringkasan angka */}
      <section aria-label="Ringkasan" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <KartuStat
          label="Kelas aktif"
          nilai={kelasGuru.length}
          keterangan={kelasGuru.length ? `${totalSiswa} siswa terdaftar` : "Belum ada kelas"}
          ikon={<Users size={19} strokeWidth={2.2} />}
        />
        <KartuStat
          label="Bahan ajar"
          nilai={modulSemua.length}
          keterangan={`${statusDokumen.disetujui} sudah disetujui`}
          ikon={<FileText size={19} strokeWidth={2.2} />}
        />
        <KartuStat
          label="Paket soal"
          nilai={ujianSemua.length}
          keterangan="Siap dipakai untuk ujian"
          ikon={<ClipboardList size={19} strokeWidth={2.2} />}
        />
        <KartuStat
          label="Rata-rata nilai"
          nilai={rataNilai ?? "–"}
          satuan={rataNilai !== null ? "/ 100" : undefined}
          keterangan={rataNilai !== null ? `Dari ${jawabanBernilai.length} pengerjaan` : "Belum ada hasil ujian"}
          ikon={<Award size={19} strokeWidth={2.2} />}
          mint
        />
      </section>

      {/* Grafik */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-5">
        <KartuGrafik
          className="lg:col-span-3"
          judul="Aktivitas 8 minggu terakhir"
          keterangan={`${totalAktivitas} bahan ajar dan paket soal dibuat`}
        >
          {totalAktivitas > 0 ? (
            <GrafikMingguan data={mingguan} satuan="dibuat" />
          ) : (
            <KosongGrafik pesan="Belum ada bahan ajar atau soal yang dibuat dalam 8 minggu terakhir. Mulai dari tombol di bawah." />
          )}
        </KartuGrafik>

        <KartuGrafik
          className="lg:col-span-2"
          judul="Kemandirian belajar siswa"
          keterangan={
            kemandirian.total ? `Dari ${kemandirian.total} pengerjaan ujian` : "Berdasarkan pemakaian bantuan AI"
          }
        >
          {kemandirian.total > 0 ? (
            <BilahSegmen
              bagian={[
                { label: "Mandiri", jumlah: kemandirian.mandiri, warna: "var(--primary)", ket: "Minim bantuan AI" },
                { label: "Berkembang", jumlah: kemandirian.berkembang, warna: "var(--gold)", ket: "Mulai mengandalkan diri" },
                { label: "Perlu pendampingan", jumlah: kemandirian.pendampingan, warna: "var(--ui-danger)", ket: "Sering memakai bantuan AI" },
              ]}
            />
          ) : (
            <KosongGrafik pesan="Data kemandirian muncul setelah siswa mengerjakan ujian dari kelas Anda." />
          )}
        </KartuGrafik>

        <KartuGrafik
          className="lg:col-span-3"
          judul="Rata-rata nilai per kelas"
          keterangan="Skala 0–100, dari tertinggi"
          aksi={
            <Button asChild variant="ghost" size="md" className="!min-h-[38px] !px-3 !text-[13.5px]">
              <Link href="/dashboard/guru/analitik">Analisis lengkap</Link>
            </Button>
          }
        >
          {nilaiPerKelas.length > 0 ? (
            <BatangMendatar data={nilaiPerKelas} />
          ) : (
            <KosongGrafik pesan="Belum ada nilai. Bagikan kode kelas ke siswa, lalu buka ujian dari menu Soal & Ujian." />
          )}
        </KartuGrafik>

        <KartuGrafik
          className="lg:col-span-2"
          judul="Status bahan ajar"
          keterangan="Validasi oleh lembaga"
          aksi={
            <Button asChild variant="ghost" size="md" className="!min-h-[38px] !px-3 !text-[13.5px]">
              <Link href="/dashboard/guru/validasi">Buka</Link>
            </Button>
          }
        >
          {modulSemua.length > 0 ? (
            <BilahSegmen
              bagian={[
                { label: "Disetujui", jumlah: statusDokumen.disetujui, warna: "var(--primary)" },
                { label: "Menunggu validasi", jumlah: statusDokumen.menunggu, warna: "var(--gold)" },
                { label: "Perlu revisi", jumlah: statusDokumen.ditolak, warna: "var(--ui-danger)" },
              ]}
            />
          ) : (
            <KosongGrafik pesan="Belum ada bahan ajar. Buat yang pertama dari Generator." />
          )}
        </KartuGrafik>
      </div>

      {/* Mulai cepat */}
      <section aria-label="Aksi utama guru" className="space-y-3 pt-2">
        <h2 className="text-[20px] sm:text-[22px] font-extrabold text-ink">Mulai cepat</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          <ActionTile
            href="/dashboard/guru/generator"
            warna="hijau"
            ikon={<BookOpen size={26} strokeWidth={2.2} />}
            judul="Buat Modul Ajar"
            keterangan="Atau perbaiki file Anda dengan AI"
          />
          <ActionTile
            href="/dashboard/guru/asesmen"
            warna="biru"
            ikon={<GraduationCap size={26} strokeWidth={2.2} />}
            judul="Buat Kisi-kisi & Soal"
            keterangan="Dari tujuan pembelajaran"
          />
          <ActionTile
            href="/dashboard/guru/asesmen"
            warna="oranye"
            ikon={<ClipboardCheck size={26} strokeWidth={2.2} />}
            judul="Buat Ujian CBT"
            keterangan="Dari bank soal Anda"
          />
          <ActionTile
            href="/dashboard/guru/chat"
            warna="ungu"
            ikon={<MessageSquare size={26} strokeWidth={2.2} />}
            judul="Tanya Asisten"
            keterangan="Ide kegiatan, contoh soal"
          />
        </div>
      </section>

      {/* Daftar Perlu Dikerjakan */}
      <section aria-label="Perlu dikerjakan" className="space-y-4 pt-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[20px] sm:text-[22px] font-extrabold text-ink">
            Perlu dikerjakan
          </h2>
          {adaTugasMenunggu && (
            <Badge variant="netral">
              {antrean.length + modulMenunggu.length + ujianTerjadwal.length} item
            </Badge>
          )}
        </div>

        {!adaTugasMenunggu ? (
          <EmptyState
            ikon={<CheckCircle2 size={28} strokeWidth={2.2} />}
            judul="Tidak ada yang menunggu."
            deskripsi="Mulai dari tombol di atas."
          />
        ) : (
          <div className="space-y-3">
            {antrean.slice(0, 5).map((item) => (
              <ListRow
                key={`antrean-${item.id}`}
                judul={item.tugas || "Jawaban siswa menunggu diperiksa"}
                keterangan={`${item.nama || "Siswa"}${item.kelas ? ` · ${item.kelas}` : ""}`}
                lencana={<Badge variant="penting">Penting</Badge>}
                aksi={
                  <div className="flex items-center gap-2">
                    <Button
                      variant="primary"
                      size="md"
                      onClick={() => void handlePeriksaCepat(item.id)}
                    >
                      Periksa
                    </Button>
                  </div>
                }
              />
            ))}

            {modulMenunggu.map((m) => (
              <ListRow
                key={`modul-${m.id}`}
                judul={m.materi || m.topik || m.judul || m.tipe || "Bahan Ajar"}
                keterangan={`${m.tipe || "Modul Ajar"}${m.mapel ? ` · ${m.mapel}` : ""}`}
                lencana={
                  <Badge variant={m.statusValidasi === "revisi" ? "penting" : "terjadwal"}>
                    {m.statusValidasi === "revisi"
                      ? "Perlu revisi"
                      : m.statusValidasi === "menunggu"
                        ? "Menunggu validasi"
                        : "Draf"}
                  </Badge>
                }
                aksi={
                  <Button asChild variant="secondary" size="md">
                    <Link href="/dashboard/guru/validasi">Buka</Link>
                  </Button>
                }
              />
            ))}

            {ujianTerjadwal.map((u) => (
              <ListRow
                key={`ujian-${u.id}`}
                judul={u.pengaturan?.judul || u.judul || "Paket Soal & Ujian"}
                keterangan={`${u.pengaturan?.mapel || "Asesmen"}${
                  u.pengaturan?.kelas ? ` · ${u.pengaturan.kelas}` : ""
                }`}
                lencana={<Badge variant="siap">Siap dipakai</Badge>}
                aksi={
                  <Button asChild variant="secondary" size="md">
                    <Link href="/dashboard/guru/asesmen">Lihat</Link>
                  </Button>
                }
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
