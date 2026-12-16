"use client";

import { Suspense, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import {
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  LayoutDashboard,
  Loader2,
  LogOut,
  PencilLine,
  UserCircle,
} from "lucide-react";
import { dbCbt } from "@/lib/firebaseCbt";
import { useCbtAuth } from "@/lib/useCbtAuth";
import { cloudinaryDikonfigurasi, unggahKeCloudinary } from "@/lib/cloudinary";
import CbtGuard from "@/components/cbt/CbtGuard";
import {
  KotakKode,
  LembarKertas,
  TiketUjian,
  WordmarkLjk,
  type JenisStempel,
} from "@/components/ljk";
import {
  bersihkanKodeKelas,
  formatTanggalSingkat,
  type JawabanCbt,
  type KelasCbt,
  type PengaturanUmumCbt,
  type UjianCbt,
} from "@/lib/cbtTypes";

function hitungStatusUjian(
  ujian: UjianCbt,
  jawabanUjian: JawabanCbt[],
  uid: string
): {
  stempel: JenisStempel;
  labelStatus?: string;
  bisaMulai: boolean;
  meta: string;
  keteranganKanan?: string;
  jawabanTerakhir?: JawabanCbt;
} {
  const sorted = [...jawabanUjian].sort((a, b) => {
    const tA = (a.dikumpulkanPada as { toMillis?: () => number })?.toMillis?.() || 0;
    const tB = (b.dikumpulkanPada as { toMillis?: () => number })?.toMillis?.() || 0;
    return tB - tA;
  });
  const terakhir = sorted[0];

  const p = ujian.pengaturan;
  const dibuka = p?.dibuka !== false;
  const hanyaSekali = p?.hanyaSekali !== false;
  const remidi = Array.isArray(ujian.remidiDiizinkan) && ujian.remidiDiizinkan.includes(uid);
  const sekarang = Date.now();
  const mulaiMs = p?.waktuMulai ? new Date(p.waktuMulai).getTime() : 0;
  const selesaiMs = p?.waktuSelesai ? new Date(p.waktuSelesai).getTime() : 0;

  if (terakhir && hanyaSekali && !remidi) {
    const tgl = (terakhir.dikumpulkanPada as { toDate?: () => Date })?.toDate?.();
    const labelTgl = tgl
      ? `Dikumpulkan ${tgl.toLocaleDateString("id-ID", { day: "numeric", month: "short" })}`
      : "Sudah dikumpulkan";
    return {
      stempel: "selesai",
      bisaMulai: false,
      meta: `${ujian.jumlahSoal || 0} soal · ${labelTgl}`,
      keteranganKanan: p?.tampilkanNilai === false ? "TERKUMPUL" : "NILAI",
      jawabanTerakhir: terakhir,
    };
  }

  if (!dibuka) {
    return {
      stempel: "tertutup",
      bisaMulai: false,
      meta: `${ujian.jumlahSoal || 0} soal · Menunggu panitia membuka ujian`,
      keteranganKanan: "Ditutup",
      jawabanTerakhir: terakhir,
    };
  }

  if (mulaiMs && sekarang < mulaiMs) {
    const selisihJam = Math.ceil((mulaiMs - sekarang) / (1000 * 60 * 60));
    const ket =
      selisihJam >= 24
        ? `${Math.ceil(selisihJam / 24)} hari lagi`
        : `${selisihJam} jam lagi`;
    return {
      stempel: "terjadwal",
      bisaMulai: false,
      meta: `${ujian.jumlahSoal || 0} soal · mulai ${formatTanggalSingkat(p.waktuMulai)}`,
      keteranganKanan: ket,
      jawabanTerakhir: terakhir,
    };
  }

  if (selesaiMs && sekarang > selesaiMs && !remidi) {
    return {
      stempel: "berakhir",
      bisaMulai: false,
      meta: `${ujian.jumlahSoal || 0} soal · ditutup ${formatTanggalSingkat(p.waktuSelesai)}`,
      keteranganKanan: "Berakhir",
      jawabanTerakhir: terakhir,
    };
  }

  if (terakhir && remidi) {
    return {
      stempel: "remidi",
      labelStatus: "REMIDI DIBUKA",
      bisaMulai: true,
      meta: `${ujian.jumlahSoal || 0} soal · Percobaan ke-${sorted.length + 1}`,
      jawabanTerakhir: terakhir,
    };
  }

  return {
    stempel: "dibuka",
    bisaMulai: true,
    meta: p?.waktuSelesai
      ? `${ujian.jumlahSoal || 0} soal · ditutup ${formatTanggalSingkat(p.waktuSelesai)}`
      : `${ujian.jumlahSoal || 0} soal · ${ujian.jenis || "Ujian CBT"}`,
    jawabanTerakhir: terakhir,
  };
}

/** Kompres gambar profil menjadi data URL kecil (fallback bila Cloudinary belum dikonfigurasi). */
function perkecilGambarKeDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maks = 280;
        const rasio = Math.min(maks / img.width, maks / img.height, 1);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * rasio);
        canvas.height = Math.round(img.height * rasio);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Gagal memproses gambar."));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => reject(new Error("File bukan gambar yang valid."));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Gagal membaca berkas gambar."));
    reader.readAsDataURL(file);
  });
}

type FilterUjian = "semua" | "dibuka" | "terjadwal" | "selesai";
type TabCbt = "beranda" | "ujian" | "kelas" | "biodata";

function BerandaPesertaInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profil, keluar, getIdToken, refreshProfil } = useCbtAuth();

  const [tabAktif, setTabAktif] = useState<TabCbt>("beranda");
  const [sidebarCiut, setSidebarCiut] = useState(false);

  // State Data Diri (Foto opsional, NISN wajib, Asal Lembaga wajib)
  const [namaInput, setNamaInput] = useState("");
  const [nisnInput, setNisnInput] = useState("");
  const [lembagaInput, setLembagaInput] = useState("");
  const [fotoInput, setFotoInput] = useState("");
  const [sedangUnggahFoto, setSedangUnggahFoto] = useState(false);
  const [sedangSimpanProfil, setSedangSimpanProfil] = useState(false);
  const [pesanProfil, setPesanProfil] = useState<{
    tipe: "ok" | "err";
    teks: string;
  } | null>(null);

  const profilLengkap = Boolean(
    profil?.nisn && profil.nisn.trim().length >= 4 && profil?.asalLembaga?.trim()
  );

  useEffect(() => {
    if (!profil) return;
    setNamaInput(profil.nama || "");
    setNisnInput(profil.nisn || "");
    setLembagaInput(profil.asalLembaga || "");
    setFotoInput(profil.fotoUrl || "");
  }, [profil]);

  const [kode, setKode] = useState(() =>
    bersihkanKodeKelas(searchParams.get("kode") || "", 6)
  );
  const [sedangGabung, setSedangGabung] = useState(false);
  const [pesanGabung, setPesanGabung] = useState<{
    tipe: "ok" | "err";
    teks: string;
  } | null>(null);

  const [filter, setFilter] = useState<FilterUjian>("semua");
  const [infoCbt, setInfoCbt] = useState<PengaturanUmumCbt | null>(null);
  const [kelasList, setKelasList] = useState<KelasCbt[]>([]);
  const [ujianList, setUjianList] = useState<UjianCbt[]>([]);
  const [jawabanList, setJawabanList] = useState<JawabanCbt[]>([]);
  const [memuatData, setMemuatData] = useState(true);

  useEffect(() => {
    fetch("/api/cbt/pengaturan")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setInfoCbt(d);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    const qKelas = query(
      collection(dbCbt, "cbt_kelas"),
      where("peserta", "array-contains", user.uid)
    );
    const unsubKelas = onSnapshot(qKelas, (snap) => {
      const daftar = snap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as KelasCbt
      );
      setKelasList(daftar);
      setMemuatData(false);
    });

    const qJawaban = query(
      collection(dbCbt, "cbt_jawaban"),
      where("uid", "==", user.uid)
    );
    const unsubJawaban = onSnapshot(qJawaban, (snap) => {
      setJawabanList(
        snap.docs.map((d) => ({ id: d.id, ...d.data() }) as JawabanCbt)
      );
    });

    return () => {
      unsubKelas();
      unsubJawaban();
    };
  }, [user]);

  const kelasIdsKey = useMemo(
    () =>
      kelasList
        .map((k) => k.id)
        .sort()
        .join(","),
    [kelasList]
  );

  useEffect(() => {
    const ids = kelasIdsKey ? kelasIdsKey.split(",") : [];
    if (ids.length === 0) {
      setUjianList([]);
      return;
    }

    const potongan = ids.slice(0, 30);
    const qUjian = query(
      collection(dbCbt, "cbt_ujian"),
      where("kelasId", "in", potongan)
    );
    const unsub = onSnapshot(qUjian, (snap) => {
      setUjianList(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as UjianCbt));
    });
    return () => unsub();
  }, [kelasIdsKey]);

  const petaKelas = useMemo(() => {
    const m = new Map<string, KelasCbt>();
    kelasList.forEach((k) => m.set(k.id, k));
    return m;
  }, [kelasList]);

  const handlePilihFoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPesanProfil(null);
    setSedangUnggahFoto(true);
    try {
      if (cloudinaryDikonfigurasi()) {
        const res = await unggahKeCloudinary(file, {
          folder: `cbt-peserta/${user?.uid || "umum"}`,
          resourceType: "image",
        });
        setFotoInput(res.url);
      } else {
        const dataUrl = await perkecilGambarKeDataUrl(file);
        setFotoInput(dataUrl);
      }
    } catch (err) {
      setPesanProfil({
        tipe: "err",
        teks: err instanceof Error ? err.message : "Gagal mengunggah foto.",
      });
    } finally {
      setSedangUnggahFoto(false);
      e.target.value = "";
    }
  };

  const handleSimpanProfil = async (e: FormEvent) => {
    e.preventDefault();
    setPesanProfil(null);
    const nisnBersih = nisnInput.replace(/\D/g, "");
    if (nisnBersih.length < 4) {
      setPesanProfil({ tipe: "err", teks: "NISN wajib diisi berupa angka (minimal 4 digit)." });
      return;
    }
    if (lembagaInput.trim().length < 2) {
      setPesanProfil({ tipe: "err", teks: "Asal lembaga / instansi wajib diisi." });
      return;
    }

    setSedangSimpanProfil(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/cbt/profil", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          nama: namaInput.trim(),
          nisn: nisnBersih,
          asalLembaga: lembagaInput.trim(),
          fotoUrl: fotoInput,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setPesanProfil({ tipe: "err", teks: json?.error || "Gagal menyimpan data diri." });
        return;
      }
      await refreshProfil();
      setPesanProfil({ tipe: "ok", teks: "Data diri berhasil disimpan." });
    } catch {
      setPesanProfil({ tipe: "err", teks: "Gagal terhubung ke server." });
    } finally {
      setSedangSimpanProfil(false);
    }
  };

  const handleGabung = async (kodeInput?: string) => {
    const target = bersihkanKodeKelas(kodeInput ?? kode, 6);
    setPesanGabung(null);
    if (!profilLengkap) {
      setPesanGabung({
        tipe: "err",
        teks: "Lengkapi NISN dan Asal Lembaga/Instansi terlebih dahulu sebelum bergabung ke kelas.",
      });
      return;
    }
    if (target.length !== 6) {
      setPesanGabung({
        tipe: "err",
        teks: "Masukkan lengkap 6 karakter kode kelas dari panitia.",
      });
      return;
    }

    setSedangGabung(true);
    try {
      const token = await getIdToken();
      const res = await fetch("/api/cbt/gabung", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ kode: target, nisn: profil?.nisn }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPesanGabung({
          tipe: "err",
          teks: data?.error || "Gagal bergabung ke kelas.",
        });
        return;
      }
      setKode("");
      setPesanGabung({
        tipe: "ok",
        teks: data.sudahGabung
          ? `Kamu sudah tergabung di kelas ${data.kelas?.nama || target}.`
          : `Berhasil bergabung ke kelas ${data.kelas?.nama || target}.`,
      });
    } catch {
      setPesanGabung({
        tipe: "err",
        teks: "Gagal terhubung ke server. Periksa koneksi internetmu.",
      });
    } finally {
      setSedangGabung(false);
    }
  };

  const handleKeluar = async () => {
    await keluar();
    router.replace("/cbt");
  };

  const ujianTerurut = useMemo(() => {
    if (!user) return [];
    const bobotUrut: Record<JenisStempel, number> = {
      dibuka: 0,
      remidi: 1,
      terjadwal: 2,
      selesai: 3,
      tertutup: 4,
      berakhir: 5,
    };
    return [...ujianList]
      .map((u) => {
        const jwb = jawabanList.filter((j) => j.ujianId === u.id);
        const info = hitungStatusUjian(u, jwb, user.uid);
        return { ujian: u, info };
      })
      .sort((a, b) => bobotUrut[a.info.stempel] - bobotUrut[b.info.stempel]);
  }, [ujianList, jawabanList, user]);

  const hitungan = useMemo(() => {
    const dibuka = ujianTerurut.filter(
      (u) => u.info.stempel === "dibuka" || u.info.stempel === "remidi"
    ).length;
    const terjadwal = ujianTerurut.filter((u) => u.info.stempel === "terjadwal").length;
    const selesai = ujianTerurut.filter((u) => u.info.stempel === "selesai").length;
    return { dibuka, terjadwal, selesai };
  }, [ujianTerurut]);

  const ujianTersaring = useMemo(() => {
    if (filter === "semua") return ujianTerurut;
    if (filter === "dibuka") {
      return ujianTerurut.filter(
        (u) => u.info.stempel === "dibuka" || u.info.stempel === "remidi"
      );
    }
    if (filter === "terjadwal") {
      return ujianTerurut.filter((u) => u.info.stempel === "terjadwal");
    }
    return ujianTerurut.filter((u) => u.info.stempel === "selesai");
  }, [ujianTerurut, filter]);

  const namaDepan = (profil?.nama || "Peserta").trim().split(/\s+/)[0];
  const inisial = (profil?.nama || "P")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  const menuNav: Array<{
    id: TabCbt;
    label: string;
    labelPendek: string;
    icon: typeof LayoutDashboard;
    badge?: number | string;
  }> = [
    { id: "beranda", label: "Beranda", labelPendek: "Beranda", icon: LayoutDashboard },
    {
      id: "ujian",
      label: "Jadwal Ujian",
      labelPendek: "Ujian",
      icon: ClipboardList,
      badge: hitungan.dibuka > 0 ? hitungan.dibuka : undefined,
    },
    {
      id: "kelas",
      label: "Kelas Saya",
      labelPendek: "Kelas",
      icon: BookOpen,
      badge: kelasList.length > 0 ? kelasList.length : undefined,
    },
    {
      id: "biodata",
      label: "Biodata Peserta",
      labelPendek: "Biodata",
      icon: UserCircle,
      badge: !profilLengkap ? "!" : undefined,
    },
  ];

  const renderDaftarTiket = (daftar: typeof ujianTerurut, kosongTeks?: string) => {
    if (memuatData) {
      return (
        <div className="mt-4 space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-28 rounded-[6px] border border-[var(--rule)] bg-[var(--sheet)] animate-pulse"
            />
          ))}
        </div>
      );
    }

    if (daftar.length === 0) {
      return (
        <div className="mt-4 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-5 sm:p-7">
          {ujianTerurut.length === 0 ? (
            <div className="space-y-4">
              <div>
                <p className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
                  BELUM ADA JADWAL UJIAN
                </p>
                <h3 className="mt-1 font-ljk-sans font-bold text-[18px] text-[#15171C]">
                  Cara mulai mengerjakan ujian CBT
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[var(--rule)] pt-4">
                <div>
                  <span className="font-ljk-mono text-[11px] font-semibold text-[var(--ljk-ink)]">01</span>
                  <div className="mt-1 font-bold text-[14px] text-[#15171C]">Lengkapi NISN &amp; Instansi</div>
                  <p className="mt-0.5 text-[13px] text-[var(--muted)] leading-snug">
                    Pastikan NISN sesuai dengan data peserta yang didaftarkan panitia.
                  </p>
                </div>
                <div>
                  <span className="font-ljk-mono text-[11px] font-semibold text-[var(--ljk-ink)]">02</span>
                  <div className="mt-1 font-bold text-[14px] text-[#15171C]">Ketik kode kelas</div>
                  <p className="mt-0.5 text-[13px] text-[var(--muted)] leading-snug">
                    Masukkan 6 karakter kode kelas dari panitia lalu tekan tombol Gabung.
                  </p>
                </div>
                <div>
                  <span className="font-ljk-mono text-[11px] font-semibold text-[var(--ljk-ink)]">03</span>
                  <div className="mt-1 font-bold text-[14px] text-[#15171C]">Kerjakan tepat waktu</div>
                  <p className="mt-0.5 text-[13px] text-[var(--muted)] leading-snug">
                    Tiket ujian akan muncul di sini lengkap dengan durasi dan tombol Mulai.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-center text-[13.5px] text-[var(--muted)] py-3">
              {kosongTeks || `Tidak ada ujian pada tab ${filter} saat ini.`}
            </p>
          )}
        </div>
      );
    }

    return (
      <div className="mt-4 space-y-3">
        {daftar.map(({ ujian, info }) => {
          const namaKelas = petaKelas.get(ujian.kelasId)?.nama;
          const tampilNilai =
            info.stempel === "selesai" &&
            info.jawabanTerakhir &&
            ujian.pengaturan?.tampilkanNilai !== false;

          return (
            <TiketUjian
              key={ujian.id}
              status={info.stempel}
              labelStatus={info.labelStatus}
              judul={ujian.judul}
              meta={namaKelas ? `${namaKelas} · ${info.meta}` : info.meta}
              durasiMenit={
                info.stempel === "selesai"
                  ? undefined
                  : ujian.pengaturan?.waktuMenit || 60
              }
              nilai={
                tampilNilai
                  ? info.jawabanTerakhir?.nilaiAkhir ??
                    info.jawabanTerakhir?.nilai ??
                    0
                  : null
              }
              keteranganKanan={info.keteranganKanan}
              aktif={info.bisaMulai}
              tautanBawah={
                info.jawabanTerakhir ? (
                  <Link
                    href={`/cbt/hasil/${info.jawabanTerakhir.id}`}
                    className="font-semibold text-[var(--link)] hover:underline underline-offset-4"
                  >
                    ·{" "}
                    {ujian.pengaturan?.tampilkanPembahasan
                      ? "Lihat pembahasan"
                      : "Lihat hasil"}
                  </Link>
                ) : undefined
              }
              aksi={
                info.bisaMulai ? (
                  <Link
                    href={`/cbt/ujian/${ujian.id}`}
                    className="ljk-btn-primary inline-flex items-center justify-center px-5 min-h-[40px] text-[13.5px]"
                  >
                    {info.stempel === "remidi" ? "Mulai remidi" : "Mulai"}
                  </Link>
                ) : undefined
              }
            />
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex h-[100dvh] w-full bg-[var(--paper)] overflow-hidden text-[#15171C]">
      {/* SIDEBAR DESKTOP — selaras dengan Dashboard Admin, Guru, Lembaga, Siswa */}
      <aside
        className={`hidden md:flex flex-col bg-[#15171C] text-[var(--paper)] transition-[width] duration-200 z-40 border-r border-white/10 relative shrink-0 ${
          sidebarCiut ? "w-[72px]" : "md:w-[232px] lg:w-[248px]"
        }`}
      >
        <button
          type="button"
          onClick={() => setSidebarCiut(!sidebarCiut)}
          className="absolute -right-3 top-[52px] bg-[#15171C] border border-white/20 text-[#B8BCC6] hover:text-white rounded-full w-6 h-6 flex items-center justify-center z-50 transition-colors"
          aria-label="Ciutkan atau lebarkan sidebar"
        >
          {sidebarCiut ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
        </button>

        <div
          className={`h-16 flex items-center border-b border-white/10 shrink-0 ${
            sidebarCiut ? "justify-center px-2" : "justify-start px-5"
          }`}
        >
          <button
            type="button"
            onClick={() => setTabAktif("beranda")}
            className="overflow-hidden text-left"
          >
            {sidebarCiut ? (
              <span className="font-ljk-sans font-extrabold text-[19px] text-[var(--paper)]">
                h<span className="text-[var(--ljk-ink)]">.</span>
              </span>
            ) : (
              <WordmarkLjk sublabel="CBT" gelap />
            )}
          </button>
        </div>

        <nav className="flex-1 py-2.5 flex flex-col overflow-y-auto overflow-x-hidden no-scrollbar">
          {!sidebarCiut && (
            <div className="font-ljk-mono text-[10px] font-semibold text-[#8A8F99] uppercase tracking-[0.16em] mb-1.5 px-5 truncate">
              PESERTA UJIAN
            </div>
          )}
          {menuNav.map((item) => {
            const isActive = tabAktif === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTabAktif(item.id)}
                title={sidebarCiut ? item.label : ""}
                className={`w-full flex items-center py-2.5 transition-colors text-[13px] border-l-[3px] text-left ${
                  isActive
                    ? "bg-white/[0.08] text-white border-[var(--ljk-ink)] font-bold"
                    : "border-transparent text-[#B8BCC6] hover:bg-white/[0.04] hover:text-white font-medium"
                } ${sidebarCiut ? "justify-center px-2" : "justify-between px-5"}`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <item.icon
                    size={17}
                    strokeWidth={2}
                    className={`shrink-0 ${isActive ? "text-[var(--ljk-line)]" : "text-[#8A8F99]"}`}
                  />
                  {!sidebarCiut && <span className="truncate">{item.label}</span>}
                </span>
                {!sidebarCiut && item.badge !== undefined && (
                  <span
                    className={`font-ljk-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-[4px] shrink-0 ${
                      item.badge === "!"
                        ? "bg-[var(--ljk-ink)] text-white"
                        : "bg-white/10 text-[#E5E7EB]"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={handleKeluar}
            title={sidebarCiut ? "Keluar Akun" : ""}
            className={`flex items-center text-[#B8BCC6] hover:bg-white/[0.06] hover:text-white w-full rounded-[8px] transition-colors text-[13px] font-medium ${
              sidebarCiut ? "justify-center p-2" : "justify-start gap-3 px-4 py-2"
            }`}
          >
            <LogOut size={17} strokeWidth={2} className="shrink-0" />
            {!sidebarCiut && <span className="truncate">Keluar Akun</span>}
          </button>
        </div>
      </aside>

      {/* AREA KONTEN UTAMA */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative bg-[var(--paper)]">
        {/* Header Atas */}
        <header className="min-h-14 md:min-h-16 pt-safe bg-[var(--sheet)] border-b border-[var(--rule)] flex items-center justify-between px-4 md:px-6 shrink-0 z-30 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/cbt/beranda" className="md:hidden shrink-0">
              <WordmarkLjk sublabel="CBT" />
            </Link>
            <span
              className={`hidden md:inline-flex items-center gap-2 px-3 py-1 rounded-[4px] border font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] ${
                profilLengkap
                  ? "border-[var(--link)] bg-[var(--ok-bg)]/45 text-[var(--link)]"
                  : "border-[var(--ragu-line)] bg-[var(--ragu)]/60 text-[#7A4700]"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  profilLengkap ? "bg-[var(--link)]" : "bg-[#B45309]"
                }`}
              />
              {profilLengkap ? "PESERTA TERVERIFIKASI" : "LENGKAPI BIODATA"}
            </span>
          </div>

          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setTabAktif("biodata")}
              className="flex items-center gap-2.5 min-w-0 hover:opacity-85 transition-opacity text-right"
            >
              <div className="hidden sm:block min-w-0 leading-tight">
                <p className="font-bold text-[#15171C] text-[13.5px] truncate max-w-[180px]">
                  {profil?.nama}
                </p>
                <p className="font-ljk-mono text-[10.5px] text-[var(--muted)] truncate max-w-[180px]">
                  {profil?.nisn ? `NISN ${profil.nisn}` : profil?.email}
                </p>
              </div>
              {profil?.fotoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={profil.fotoUrl}
                  alt={profil.nama}
                  className="w-8 h-8 md:w-9 md:h-9 rounded-[6px] object-cover border border-[var(--rule)] shrink-0"
                />
              ) : (
                <div className="w-8 h-8 md:w-9 md:h-9 bg-[#15171C] text-[var(--paper)] rounded-[6px] flex items-center justify-center font-ljk-mono text-[11px] font-semibold shrink-0">
                  {inisial || "P"}
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={handleKeluar}
              aria-label="Keluar Akun"
              className="md:hidden w-8 h-8 rounded-[6px] border border-[var(--rule)] bg-[var(--paper)] text-[#15171C] flex items-center justify-center shrink-0"
            >
              <LogOut size={15} />
            </button>
          </div>
        </header>

        {/* Konten Scrollable tanpa batang scrollbar */}
        <div className="admin-ljk-theme dashboard-scroll flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-3.5 sm:p-5 md:p-6 bg-[var(--paper)]">
          <div className="max-w-5xl mx-auto w-full space-y-6 pb-2">
            {/* Pengumuman Panitia */}
            {infoCbt?.pengumuman && (
              <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] px-4 py-3 flex items-baseline gap-3 text-[13.5px]">
                <span className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)] shrink-0">
                  PENGUMUMAN
                </span>
                <p className="text-[#15171C] leading-snug">{infoCbt.pengumuman}</p>
              </div>
            )}

            {/* Strip Pengingat bila Biodata belum lengkap (tampil di tab selain Biodata) */}
            {!profilLengkap && tabAktif !== "biodata" && (
              <div className="bg-[var(--ragu)]/55 border border-[var(--ragu-line)] rounded-[6px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#7A4700]">
                    WAJIB DILENGKAPI SEBELUM GABUNG KELAS
                  </p>
                  <p className="text-sm font-bold text-[#15171C] mt-0.5">
                    Lengkapi NISN dan Asal Lembaga/Instansi pada menu Biodata Peserta.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTabAktif("biodata")}
                  className="ljk-btn-primary px-4 py-2 text-xs shrink-0 inline-flex items-center justify-center gap-1.5"
                >
                  <span>Lengkapi Biodata</span>
                </button>
              </div>
            )}

            {/* ==================== TAB 1: BERANDA ==================== */}
            {tabAktif === "beranda" && (
              <>
                <section className="flex flex-col lg:flex-row gap-5 items-stretch">
                  {/* Kartu Peserta & Gabung Kelas */}
                  <div className="flex-1 min-w-0">
                    <LembarKertas tandaTepi jumlahTanda={9} className="h-full overflow-hidden">
                      <div className="p-5 sm:p-6 pl-4 sm:pl-5 flex flex-col justify-between h-full">
                        <div>
                          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--rule)] flex-wrap">
                            <span className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.15em] text-[var(--ljk-ink)]">
                              KARTU PESERTA CBT
                            </span>
                            <button
                              type="button"
                              onClick={() => setTabAktif("biodata")}
                              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--link)] hover:underline"
                            >
                              <PencilLine size={13} />
                              <span>{profilLengkap ? "Edit biodata" : "Lengkapi biodata"}</span>
                            </button>
                          </div>

                          <div className="mt-4 flex items-center gap-3.5">
                            {profil?.fotoUrl && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={profil.fotoUrl}
                                alt={profil.nama}
                                className="w-12 h-12 rounded-[6px] object-cover border border-[var(--rule)] shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <h1 className="font-ljk-sans font-extrabold text-[22px] sm:text-[26px] leading-[1.08] tracking-[-0.03em] text-[#15171C] truncate">
                                Halo, {namaDepan}.
                              </h1>
                              <p className="mt-1 text-[13px] text-[var(--muted)] truncate">
                                {profilLengkap
                                  ? `NISN ${profil?.nisn} · ${profil?.asalLembaga}`
                                  : "Lengkapi NISN & Asal Lembaga agar bisa bergabung ke kelas."}
                              </p>
                            </div>
                          </div>

                          <div className="mt-5">
                            <div className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)] mb-2">
                              KODE KELAS (VERIFIKASI OTOMATIS DENGAN NISN)
                            </div>
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                              <KotakKode
                                panjang={6}
                                value={kode}
                                onChange={setKode}
                                disabled={sedangGabung || !profilLengkap}
                              />
                              <button
                                type="button"
                                disabled={sedangGabung || kode.length < 6 || !profilLengkap}
                                onClick={() => handleGabung()}
                                className="ljk-btn-primary px-6 min-h-[46px] sm:min-h-[50px] text-[14px] inline-flex items-center justify-center gap-2 shrink-0"
                              >
                                {sedangGabung ? (
                                  <>
                                    <Loader2 size={15} className="animate-spin" />
                                    <span>Memeriksa NISN...</span>
                                  </>
                                ) : (
                                  <>
                                    <span>Gabung</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>

                        {pesanGabung && (
                          <div
                            role="status"
                            className={`mt-4 px-3.5 py-2.5 rounded-[6px] text-[13px] ${
                              pesanGabung.tipe === "ok"
                                ? "bg-[var(--ok-bg)] text-[var(--ok-fg)]"
                                : "border border-[var(--ljk-danger)]/35 bg-[#FEF2F2] text-[var(--ljk-danger)]"
                            }`}
                          >
                            {pesanGabung.teks}
                          </div>
                        )}
                      </div>
                    </LembarKertas>
                  </div>

                  {/* Panduan & Info Teknis CBT */}
                  <aside className="w-full lg:w-[300px] shrink-0 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-5 flex flex-col justify-between">
                    <div>
                      <div className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)] pb-3 border-b border-[var(--rule)]">
                        PANDUAN SINGKAT CBT
                      </div>

                      <ol className="mt-3.5 space-y-3 text-[12.5px]">
                        <li className="flex items-start gap-2.5">
                          <span className="font-ljk-mono text-[10.5px] font-semibold text-[var(--ljk-ink)] mt-0.5 shrink-0">01</span>
                          <div>
                            <p className="font-bold text-[#15171C] leading-snug">Simpan otomatis</p>
                            <p className="text-[var(--muted)] leading-snug mt-0.5">Jawaban tersimpan tiap beberapa detik &amp; aman saat dimuat ulang.</p>
                          </div>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <span className="font-ljk-mono text-[10.5px] font-semibold text-[var(--ljk-ink)] mt-0.5 shrink-0">02</span>
                          <div>
                            <p className="font-bold text-[#15171C] leading-snug">Tetap di layar ujian</p>
                            <p className="text-[var(--muted)] leading-snug mt-0.5">Hindari berpindah tab atau keluar layar penuh saat ujian berlangsung.</p>
                          </div>
                        </li>
                        <li className="flex items-start gap-2.5">
                          <span className="font-ljk-mono text-[10.5px] font-semibold text-[var(--ljk-ink)] mt-0.5 shrink-0">03</span>
                          <div>
                            <p className="font-bold text-[#15171C] leading-snug">Verifikasi NISN</p>
                            <p className="text-[var(--muted)] leading-snug mt-0.5">Pastikan NISN di biodata sesuai daftar peserta dari panitia.</p>
                          </div>
                        </li>
                      </ol>
                    </div>

                    {infoCbt?.kontakPanitia && (
                      <div className="mt-4 pt-3 border-t border-[var(--rule)] text-[12px] text-[var(--muted)]">
                        Kontak panitia:{" "}
                        <strong className="font-ljk-mono text-[#15171C]">
                          {infoCbt.kontakPanitia}
                        </strong>
                      </div>
                    )}
                  </aside>
                </section>

                {/* Strip Metrik Ringkas */}
                <section
                  aria-label="Statistik singkat peserta"
                  className="grid grid-cols-2 sm:grid-cols-4 bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] divide-y sm:divide-y-0 divide-x divide-[var(--rule)] overflow-hidden"
                >
                  <div className="p-4">
                    <p className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Kelas Diikuti</p>
                    <p className="font-ljk-mono text-2xl font-bold text-[#15171C] tabular-nums mt-1.5">{kelasList.length}</p>
                  </div>
                  <div className="p-4">
                    <p className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Siap Dikerjakan</p>
                    <p className="font-ljk-mono text-2xl font-bold text-[var(--link)] tabular-nums mt-1.5">{hitungan.dibuka}</p>
                  </div>
                  <div className="p-4">
                    <p className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Terjadwal</p>
                    <p className="font-ljk-mono text-2xl font-bold text-[#8A5A0B] tabular-nums mt-1.5">{hitungan.terjadwal}</p>
                  </div>
                  <div className="p-4">
                    <p className="font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">Sudah Selesai</p>
                    <p className="font-ljk-mono text-2xl font-bold text-[var(--ljk-ink)] tabular-nums mt-1.5">{hitungan.selesai}</p>
                  </div>
                </section>

                {/* TABEL RINGKASAN UJIANMU */}
                <section className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[var(--rule)] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-ljk-mono text-[10px] uppercase tracking-[0.14em] text-[var(--ljk-ink)] font-semibold">
                        IKHTISAR PESERTA
                      </p>
                      <h2 className="font-ljk-sans font-extrabold text-[17px] text-[#15171C] mt-0.5">
                        Ringkasan Ujianmu
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTabAktif("ujian")}
                      className="font-ljk-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--link)] hover:underline"
                    >
                      Buka Jadwal Ujian
                    </button>
                  </div>

                  {memuatData ? (
                    <div className="p-5 space-y-2.5">
                      {[1, 2].map((i) => (
                        <div key={i} className="h-10 rounded-[4px] bg-[var(--paper)] animate-pulse" />
                      ))}
                    </div>
                  ) : ujianTerurut.length === 0 ? (
                    <div className="p-6 text-center">
                      <p className="text-sm font-bold text-[#15171C]">Belum ada ujian tercatat</p>
                      <p className="text-xs text-[var(--muted)] mt-1 max-w-md mx-auto">
                        Masukkan kode kelas 6 karakter dari panitia pada Kartu Peserta di atas untuk menampilkan daftar ujianmu di tabel ini.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto no-scrollbar">
                      <table className="w-full text-left border-collapse min-w-[600px]">
                        <thead>
                          <tr className="border-b border-[var(--rule)] bg-[var(--paper)]/70 font-ljk-mono text-[10px] uppercase tracking-[0.12em] text-[var(--muted)]">
                            <th className="py-2.5 pl-5 pr-2 w-12">No.</th>
                            <th className="py-2.5 px-3">Ujian &amp; Kelas</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Durasi</th>
                            <th className="py-2.5 px-3 text-right">Nilai</th>
                            <th className="py-2.5 pl-3 pr-5 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--rule)] text-[13px]">
                          {ujianTerurut.map(({ ujian, info }, idx) => {
                            const namaKelas = petaKelas.get(ujian.kelasId)?.nama || "—";
                            const tampilNilai =
                              info.stempel === "selesai" &&
                              info.jawabanTerakhir &&
                              ujian.pengaturan?.tampilkanNilai !== false;
                            const nilaiAngka = tampilNilai
                              ? info.jawabanTerakhir?.nilaiAkhir ?? info.jawabanTerakhir?.nilai ?? 0
                              : null;

                            const labelBadge =
                              info.stempel === "dibuka"
                                ? { teks: "Dibuka", cls: "border-[var(--link)] text-[var(--link)] bg-[var(--ok-bg)]/50" }
                                : info.stempel === "remidi"
                                ? { teks: "Remidi", cls: "border-[var(--ljk-ink)] text-[var(--ljk-ink)] bg-[#FDF2F4]" }
                                : info.stempel === "terjadwal"
                                ? { teks: "Terjadwal", cls: "border-[var(--ragu-line)] text-[#7A4700] bg-[var(--ragu)]/60" }
                                : info.stempel === "selesai"
                                ? { teks: "Selesai", cls: "border-[var(--rule)] text-[#15171C] bg-[var(--paper)]" }
                                : { teks: info.keteranganKanan || "Ditutup", cls: "border-[var(--rule)] text-[var(--muted)] bg-[var(--paper)]" };

                            return (
                              <tr key={ujian.id} className="hover:bg-[var(--paper)]/50 transition-colors">
                                <td className="py-3 pl-5 pr-2 font-ljk-mono text-xs text-[var(--muted)]">
                                  {String(idx + 1).padStart(2, "0")}
                                </td>
                                <td className="py-3 px-3">
                                  <p className="font-bold text-[#15171C] leading-snug">{ujian.judul}</p>
                                  <p className="font-ljk-mono text-[11px] text-[var(--muted)] mt-0.5">
                                    {namaKelas} · {ujian.jumlahSoal || 0} soal
                                  </p>
                                </td>
                                <td className="py-3 px-3">
                                  <span
                                    className={`inline-block font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.08em] px-2 py-0.5 rounded-[4px] border ${labelBadge.cls}`}
                                  >
                                    {labelBadge.teks}
                                  </span>
                                </td>
                                <td className="py-3 px-3 font-ljk-mono text-xs text-[var(--muted)] whitespace-nowrap">
                                  {ujian.pengaturan?.waktuMenit || 60} mnt
                                </td>
                                <td className="py-3 px-3 text-right font-ljk-mono font-bold text-[#15171C] tabular-nums">
                                  {nilaiAngka !== null ? nilaiAngka : "—"}
                                </td>
                                <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                                  {info.bisaMulai ? (
                                    <Link
                                      href={`/cbt/ujian/${ujian.id}`}
                                      className="ljk-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1"
                                    >
                                      {info.stempel === "remidi" ? "Remidi" : "Mulai"}
                                    </Link>
                                  ) : info.jawabanTerakhir ? (
                                    <Link
                                      href={`/cbt/hasil/${info.jawabanTerakhir.id}`}
                                      className="font-semibold text-xs text-[var(--link)] hover:underline"
                                    >
                                      Hasil
                                    </Link>
                                  ) : (
                                    <span className="font-ljk-mono text-[11px] text-[var(--muted)]">—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}

            {/* ==================== TAB 2: JADWAL UJIAN ==================== */}
            {tabAktif === "ujian" && (
              <section>
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b-[2px] border-[#15171C] pb-3">
                  <div>
                    <p className="font-ljk-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--ljk-ink)] font-semibold">
                      PORTAL UJIAN CBT
                    </p>
                    <h1 className="font-ljk-sans font-extrabold text-[22px] sm:text-[26px] text-[#15171C] mt-0.5">
                      Jadwal &amp; Riwayat Ujian
                    </h1>
                  </div>

                  <div
                    role="tablist"
                    aria-label="Filter status ujian"
                    className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
                  >
                    {(
                      [
                        { id: "semua", label: "Semua", jumlah: ujianTerurut.length },
                        { id: "dibuka", label: "Dibuka", jumlah: hitungan.dibuka },
                        { id: "terjadwal", label: "Terjadwal", jumlah: hitungan.terjadwal },
                        { id: "selesai", label: "Selesai", jumlah: hitungan.selesai },
                      ] as Array<{ id: FilterUjian; label: string; jumlah: number }>
                    ).map((t) => {
                      const aktif = filter === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          role="tab"
                          aria-selected={aktif}
                          onClick={() => setFilter(t.id)}
                          className={`px-3 py-1.5 min-h-[34px] rounded-[6px] text-[12px] font-semibold whitespace-nowrap border transition-colors ${
                            aktif
                              ? "bg-[#15171C] border-[#15171C] text-[var(--paper)]"
                              : "bg-[var(--sheet)] border-[var(--rule)] text-[var(--muted)] hover:text-[#15171C]"
                          }`}
                        >
                          {t.label}{" "}
                          <span className="font-ljk-mono text-[11px] opacity-80 ml-0.5">
                            {t.jumlah}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {renderDaftarTiket(ujianTersaring)}
              </section>
            )}

            {/* ==================== TAB 3: KELAS SAYA ==================== */}
            {tabAktif === "kelas" && (
              <section className="space-y-5">
                <header className="border-b-[2px] border-[#15171C] pb-3 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <p className="font-ljk-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--ljk-ink)] font-semibold">
                      KELAS TERDAFTAR
                    </p>
                    <h1 className="font-ljk-sans font-extrabold text-[22px] sm:text-[26px] text-[#15171C] mt-0.5">
                      Kelas Saya
                    </h1>
                  </div>
                  <span className="font-ljk-mono text-[11px] uppercase tracking-[0.12em] text-[var(--muted)]">
                    {kelasList.length} KELAS DIIKUTI
                  </span>
                </header>

                {/* Gabung kelas baru */}
                <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-5">
                  <div className="font-ljk-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)] mb-2.5">
                    GABUNG KELAS BARU DENGAN KODE 6 KARAKTER
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <KotakKode
                      panjang={6}
                      value={kode}
                      onChange={setKode}
                      disabled={sedangGabung || !profilLengkap}
                    />
                    <button
                      type="button"
                      disabled={sedangGabung || kode.length < 6 || !profilLengkap}
                      onClick={() => handleGabung()}
                      className="ljk-btn-primary px-6 min-h-[46px] text-[14px] inline-flex items-center justify-center gap-2 shrink-0"
                    >
                      {sedangGabung ? (
                        <>
                          <Loader2 size={15} className="animate-spin" />
                          <span>Memeriksa NISN...</span>
                        </>
                      ) : (
                        <>
                          <span>Gabung</span>
                        </>
                      )}
                    </button>
                  </div>
                  {pesanGabung && (
                    <div
                      role="status"
                      className={`mt-3 px-3.5 py-2.5 rounded-[6px] text-[13px] ${
                        pesanGabung.tipe === "ok"
                          ? "bg-[var(--ok-bg)] text-[var(--ok-fg)]"
                          : "border border-[var(--ljk-danger)]/35 bg-[#FEF2F2] text-[var(--ljk-danger)]"
                      }`}
                    >
                      {pesanGabung.teks}
                    </div>
                  )}
                </div>

                {kelasList.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {kelasList.map((k) => {
                      const jmlUjian = ujianList.filter((u) => u.kelasId === k.id).length;
                      return (
                        <Link
                          key={k.id}
                          href={`/cbt/kelas/${k.id}`}
                          className="bg-[var(--sheet)] border border-[var(--rule)] hover:border-[#15171C] rounded-[6px] p-4 flex items-center justify-between gap-3 transition-colors group"
                        >
                          <div className="min-w-0">
                            <div className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
                              {k.kode}
                            </div>
                            <div className="mt-0.5 font-bold text-[15.5px] text-[#15171C] truncate">
                              {k.nama}
                            </div>
                            <div className="mt-0.5 text-[12.5px] text-[var(--muted)]">
                              {jmlUjian} ujian tersedia
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-8 text-center">
                    <p className="text-sm font-bold text-[#15171C]">Belum bergabung ke kelas mana pun</p>
                    <p className="text-xs text-[var(--muted)] mt-1">
                      Masukkan kode kelas 6 karakter dari panitia pada kotak di atas untuk melihat jadwal ujian.
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* ==================== TAB 4: BIODATA PESERTA ==================== */}
            {tabAktif === "biodata" && (
              <section>
                <form
                  onSubmit={handleSimpanProfil}
                  className="bg-[var(--sheet)] border border-[var(--rule)] rounded-[6px] p-5 sm:p-6 space-y-5"
                >
                  <div className="flex items-start justify-between gap-3 border-b-2 border-[#15171C] pb-4">
                    <div>
                      <span className="font-ljk-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--ljk-ink)]">
                        {profilLengkap ? "IDENTITAS PESERTA CBT" : "WAJIB DILENGKAPI SEBELUM GABUNG KELAS"}
                      </span>
                      <h1 className="mt-1 font-ljk-sans font-extrabold text-[22px] sm:text-[26px] text-[#15171C]">
                        Biodata Peserta CBT
                      </h1>
                      <p className="mt-0.5 text-[13.5px] text-[var(--muted)]">
                        NISN akan dicocokkan otomatis dengan database peserta kelas saat kamu memasukkan kode kelas.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-5 items-start">
                    {/* Foto Profil (Opsional) */}
                    <div className="flex sm:flex-col items-center gap-3 shrink-0">
                      <div className="w-20 h-20 rounded-[6px] border border-[var(--rule)] bg-[var(--paper)] flex items-center justify-center overflow-hidden">
                        {fotoInput ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={fotoInput}
                            alt="Foto peserta"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="font-ljk-mono text-[20px] font-semibold text-[var(--muted)]">
                            {inisial || "P"}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col items-start sm:items-center gap-1">
                        <label className="px-3 py-1.5 rounded-[6px] border border-[var(--rule)] hover:border-[#15171C] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer bg-[var(--sheet)]">
                          {sedangUnggahFoto ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Camera size={13} />
                          )}
                          <span>{fotoInput ? "Ganti foto" : "Unggah foto"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handlePilihFoto}
                            className="hidden"
                          />
                        </label>
                        <span className="font-ljk-mono text-[10px] text-[var(--muted)]">
                          OPSIONAL
                        </span>
                      </div>
                    </div>

                    {/* Input Biodata */}
                    <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor="profil-nama"
                          className="block text-[13px] font-semibold text-[#15171C] mb-1.5"
                        >
                          Nama lengkap <span className="text-[var(--ljk-ink)]">*</span>
                        </label>
                        <input
                          id="profil-nama"
                          type="text"
                          required
                          value={namaInput}
                          onChange={(e) => setNamaInput(e.target.value)}
                          placeholder="Nama lengkap sesuai identitas"
                          className="ljk-input"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="profil-nisn"
                          className="block text-[13px] font-semibold text-[#15171C] mb-1.5"
                        >
                          NISN <span className="text-[var(--ljk-ink)]">*</span>
                        </label>
                        <input
                          id="profil-nisn"
                          type="text"
                          inputMode="numeric"
                          required
                          value={nisnInput}
                          onChange={(e) => setNisnInput(e.target.value.replace(/\D/g, "").slice(0, 20))}
                          placeholder="Contoh: 0091234567"
                          className="ljk-input font-ljk-mono"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="profil-lembaga"
                          className="block text-[13px] font-semibold text-[#15171C] mb-1.5"
                        >
                          Asal lembaga / instansi <span className="text-[var(--ljk-ink)]">*</span>
                        </label>
                        <input
                          id="profil-lembaga"
                          type="text"
                          required
                          value={lembagaInput}
                          onChange={(e) => setLembagaInput(e.target.value)}
                          placeholder="Contoh: SMPN 1 Surakarta / MTsN 2"
                          className="ljk-input"
                        />
                      </div>
                    </div>
                  </div>

                  {pesanProfil && (
                    <div
                      role="status"
                      className={`px-3.5 py-2.5 rounded-[6px] text-[13px] ${
                        pesanProfil.tipe === "ok"
                          ? "bg-[var(--ok-bg)] text-[var(--ok-fg)]"
                          : "border border-[var(--ljk-danger)]/35 bg-[#FEF2F2] text-[var(--ljk-danger)]"
                      }`}
                    >
                      {pesanProfil.teks}
                    </div>
                  )}

                  <div className="flex justify-end gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={sedangSimpanProfil || sedangUnggahFoto}
                      className="ljk-btn-primary px-6 min-h-[44px] text-[14px] inline-flex items-center gap-2"
                    >
                      {sedangSimpanProfil ? (
                        <>
                          <Loader2 size={15} className="animate-spin" />
                          <span>Menyimpan...</span>
                        </>
                      ) : (
                        <>
                          <Check size={15} />
                          <span>Simpan data diri</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </section>
            )}
          </div>
        </div>

        {/* BOTTOM NAVIGATION MOBILE — seragam dengan indikator garis LJK */}
        <nav className="md:hidden shrink-0 relative bg-[var(--sheet)] border-t border-[var(--rule)] z-40 flex items-stretch pb-safe">
          {menuNav.map((item) => {
            const isActive = tabAktif === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTabAktif(item.id)}
                className={`relative flex-1 min-w-0 flex flex-col justify-center items-center py-2 px-1 gap-1 border-t-2 transition-colors ${
                  isActive ? "border-[var(--ljk-ink)] text-[#15171C]" : "border-transparent text-[var(--muted)]"
                }`}
              >
                <span className="relative">
                  <item.icon size={18} strokeWidth={isActive ? 2.2 : 1.9} />
                  {item.badge === "!" && (
                    <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-[var(--ljk-ink)]" />
                  )}
                </span>
                <span className={`font-ljk-mono text-[10px] tracking-[0.02em] truncate ${isActive ? "font-bold text-[#15171C]" : "font-medium"}`}>
                  {item.labelPendek}
                </span>
              </button>
            );
          })}
        </nav>
      </main>
    </div>
  );
}

export default function BerandaPesertaPage() {
  return (
    <CbtGuard>
      <Suspense fallback={null}>
        <BerandaPesertaInner />
      </Suspense>
    </CbtGuard>
  );
}
