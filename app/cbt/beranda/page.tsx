"use client";

import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import {
  AlertCircle,
  BookOpen,
  Camera,
  Check,
  ClipboardList,
  Info,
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
  Badge,
  Brand,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  ListRow,
  PageHeader,
  Sheet,
  Spinner,
  Tabs,
  type BadgeVariant,
} from "@/components/ui";
import {
  bersihkanKodeKelas,
  formatTanggalSingkat,
  type JawabanCbt,
  type KelasCbt,
  type PengaturanUmumCbt,
  type UjianCbt,
} from "@/lib/cbtTypes";

type StatusUjian =
  | "dibuka"
  | "remidi"
  | "terjadwal"
  | "selesai"
  | "tertutup"
  | "berakhir";

function hitungStatusUjian(
  ujian: UjianCbt,
  jawabanUjian: JawabanCbt[],
  uid: string
): {
  status: StatusUjian;
  labelStatus: string;
  variantBadge: BadgeVariant;
  bisaMulai: boolean;
  meta: string;
  jawabanTerakhir?: JawabanCbt;
} {
  const sorted = [...jawabanUjian].sort((a, b) => {
    const tA =
      (a.dikumpulkanPada as { toMillis?: () => number })?.toMillis?.() || 0;
    const tB =
      (b.dikumpulkanPada as { toMillis?: () => number })?.toMillis?.() || 0;
    return tB - tA;
  });
  const terakhir = sorted[0];

  const p = ujian.pengaturan;
  const dibuka = p?.dibuka !== false;
  const hanyaSekali = p?.hanyaSekali !== false;
  const remidi =
    Array.isArray(ujian.remidiDiizinkan) && ujian.remidiDiizinkan.includes(uid);
  const sekarang = Date.now();
  const mulaiMs = p?.waktuMulai ? new Date(p.waktuMulai).getTime() : 0;
  const selesaiMs = p?.waktuSelesai ? new Date(p.waktuSelesai).getTime() : 0;

  if (terakhir && hanyaSekali && !remidi) {
    const tgl = (terakhir.dikumpulkanPada as { toDate?: () => Date })?.toDate?.();
    const labelTgl = tgl
      ? `Dikumpulkan ${tgl.toLocaleDateString("id-ID", { day: "numeric", month: "short" })}`
      : "Sudah dikumpulkan";
    return {
      status: "selesai",
      labelStatus: "Selesai",
      variantBadge: "netral",
      bisaMulai: false,
      meta: `${ujian.jumlahSoal || 0} soal · ${labelTgl}`,
      jawabanTerakhir: terakhir,
    };
  }

  if (!dibuka) {
    return {
      status: "tertutup",
      labelStatus: "Ditutup",
      variantBadge: "netral",
      bisaMulai: false,
      meta: `${ujian.jumlahSoal || 0} soal · Menunggu panitia membuka ujian`,
      jawabanTerakhir: terakhir,
    };
  }

  if (mulaiMs && sekarang < mulaiMs) {
    return {
      status: "terjadwal",
      labelStatus: "Terjadwal",
      variantBadge: "terjadwal",
      bisaMulai: false,
      meta: `${ujian.jumlahSoal || 0} soal · Mulai ${formatTanggalSingkat(p.waktuMulai)}`,
      jawabanTerakhir: terakhir,
    };
  }

  if (selesaiMs && sekarang > selesaiMs && !remidi) {
    return {
      status: "berakhir",
      labelStatus: "Berakhir",
      variantBadge: "bahaya",
      bisaMulai: false,
      meta: `${ujian.jumlahSoal || 0} soal · Ditutup ${formatTanggalSingkat(p.waktuSelesai)}`,
      jawabanTerakhir: terakhir,
    };
  }

  if (terakhir && remidi) {
    return {
      status: "remidi",
      labelStatus: "Remidi dibuka",
      variantBadge: "emas",
      bisaMulai: true,
      meta: `${ujian.jumlahSoal || 0} soal · ${p?.waktuMenit || 60} menit · Percobaan ke-${sorted.length + 1}`,
      jawabanTerakhir: terakhir,
    };
  }

  return {
    status: "dibuka",
    labelStatus: "Dibuka",
    variantBadge: "siap",
    bisaMulai: true,
    meta: p?.waktuSelesai
      ? `${ujian.jumlahSoal || 0} soal · ${p?.waktuMenit || 60} menit · Ditutup ${formatTanggalSingkat(p.waktuSelesai)}`
      : `${ujian.jumlahSoal || 0} soal · ${p?.waktuMenit || 60} menit`,
    jawabanTerakhir: terakhir,
  };
}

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

function InputKodeEnamKotak({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const chars = Array.from({ length: 6 }, (_, i) => value[i] || "");

  const updateAt = (idx: number, raw: string) => {
    const clean = bersihkanKodeKelas(raw, 6);
    if (!clean) {
      const next = chars.slice();
      next[idx] = "";
      onChange(next.join(""));
      return;
    }
    const next = chars.slice();
    for (let i = 0; i < clean.length && idx + i < 6; i++) {
      next[idx + i] = clean[i];
    }
    onChange(next.join(""));
    const fokusBerikut = Math.min(5, idx + clean.length);
    refs.current[fokusBerikut]?.focus();
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !chars[idx] && idx > 0) {
      refs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowLeft" && idx > 0) {
      refs.current[idx - 1]?.focus();
    } else if (e.key === "ArrowRight" && idx < 5) {
      refs.current[idx + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = bersihkanKodeKelas(e.clipboardData.getData("text"), 6);
    if (!pasted) return;
    onChange(pasted);
    refs.current[Math.min(5, pasted.length - 1)]?.focus();
  };

  return (
    <div className="grid grid-cols-6 gap-2 max-w-[320px] w-full">
      {chars.map((c, idx) => (
        <input
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          type="text"
          maxLength={6}
          disabled={disabled}
          value={c}
          aria-label={`Karakter kode kelas ke-${idx + 1}`}
          onChange={(e) => updateAt(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          className="h-12 w-full rounded-[14px] border border-line-strong bg-bg-soft/60 text-center uppercase tabular-angka text-[18px] font-bold text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-bg-soft disabled:opacity-60 focus:bg-bg"
        />
      ))}
    </div>
  );
}

type FilterUjian = "semua" | "dibuka" | "terjadwal" | "selesai";
type TabCbt = "beranda" | "ujian" | "kelas" | "biodata";

function BerandaPesertaInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profil, keluar, getIdToken, refreshProfil } = useCbtAuth();

  const [tabAktif, setTabAktif] = useState<TabCbt>("beranda");
  const [akunSheetTerbuka, setAkunSheetTerbuka] = useState(false);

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
      setUjianList(
        snap.docs.map((d) => ({ id: d.id, ...d.data() }) as UjianCbt)
      );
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
      setPesanProfil({
        tipe: "err",
        teks: "NISN wajib diisi berupa angka (minimal 4 digit).",
      });
      return;
    }
    if (lembagaInput.trim().length < 2) {
      setPesanProfil({
        tipe: "err",
        teks: "Asal lembaga / instansi wajib diisi.",
      });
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
        setPesanProfil({
          tipe: "err",
          teks: json?.error || "Gagal menyimpan data diri.",
        });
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
    const bobotUrut: Record<StatusUjian, number> = {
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
      .sort((a, b) => bobotUrut[a.info.status] - bobotUrut[b.info.status]);
  }, [ujianList, jawabanList, user]);

  const hitungan = useMemo(() => {
    const dibuka = ujianTerurut.filter(
      (u) => u.info.status === "dibuka" || u.info.status === "remidi"
    ).length;
    const terjadwal = ujianTerurut.filter(
      (u) => u.info.status === "terjadwal"
    ).length;
    const selesai = ujianTerurut.filter(
      (u) => u.info.status === "selesai"
    ).length;
    return { dibuka, terjadwal, selesai };
  }, [ujianTerurut]);

  const ujianTersaring = useMemo(() => {
    if (filter === "semua") return ujianTerurut;
    if (filter === "dibuka") {
      return ujianTerurut.filter(
        (u) => u.info.status === "dibuka" || u.info.status === "remidi"
      );
    }
    if (filter === "terjadwal") {
      return ujianTerurut.filter((u) => u.info.status === "terjadwal");
    }
    return ujianTerurut.filter((u) => u.info.status === "selesai");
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

  const renderDaftarUjian = (
    daftar: typeof ujianTerurut,
    kosongTeks?: string
  ) => {
    if (memuatData) {
      return (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-20 rounded-xl border border-line bg-bg animate-pulse"
            />
          ))}
        </div>
      );
    }

    if (daftar.length === 0) {
      if (ujianTerurut.length === 0) {
        return (
          <Card padding="lg">
            <div className="space-y-4">
              <div>
                <h3 className="text-[18px] font-bold text-ink">
                  Cara mulai mengerjakan ujian CBT
                </h3>
                <p className="mt-1 text-[14px] text-text-2">
                  Ikuti 3 langkah singkat ini agar jadwal ujianmu muncul.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-line">
                <div>
                  <div className="text-[14px] font-bold text-primary">
                    1. Lengkapi NISN &amp; Instansi
                  </div>
                  <p className="mt-1 text-[14px] text-text-2 leading-snug">
                    Pastikan NISN sesuai dengan data peserta yang didaftarkan panitia.
                  </p>
                </div>
                <div>
                  <div className="text-[14px] font-bold text-primary">
                    2. Ketik kode kelas
                  </div>
                  <p className="mt-1 text-[14px] text-text-2 leading-snug">
                    Masukkan 6 karakter kode kelas dari panitia lalu tekan Gabung.
                  </p>
                </div>
                <div>
                  <div className="text-[14px] font-bold text-primary">
                    3. Kerjakan tepat waktu
                  </div>
                  <p className="mt-1 text-[14px] text-text-2 leading-snug">
                    Daftar ujian akan muncul di sini lengkap dengan tombol Mulai.
                  </p>
                </div>
              </div>
            </div>
          </Card>
        );
      }

      return (
        <EmptyState
          ikon={<ClipboardList size={26} />}
          judul={kosongTeks || "Tidak ada ujian pada filter ini"}
          deskripsi="Coba pilih filter lain atau masukkan kode kelas baru dari panitia."
        />
      );
    }

    return (
      <div className="space-y-2.5">
        {daftar.map(({ ujian, info }) => {
          const namaKelas = petaKelas.get(ujian.kelasId)?.nama;
          const tampilNilai =
            info.status === "selesai" &&
            info.jawabanTerakhir &&
            ujian.pengaturan?.tampilkanNilai !== false;
          const nilaiAngka = tampilNilai
            ? info.jawabanTerakhir?.nilaiAkhir ??
              info.jawabanTerakhir?.nilai ??
              0
            : null;

          const keterangan = [
            namaKelas,
            info.meta,
            nilaiAngka !== null ? `Nilai: ${nilaiAngka}` : null,
          ]
            .filter(Boolean)
            .join(" · ");

          return (
            <ListRow
              key={ujian.id}
              judul={ujian.judul}
              keterangan={keterangan}
              lencana={
                <Badge variant={info.variantBadge}>{info.labelStatus}</Badge>
              }
              aksi={
                <div className="flex items-center gap-2">
                  {info.jawabanTerakhir && (
                    <Button asChild variant="secondary">
                      <Link href={`/cbt/hasil/${info.jawabanTerakhir.id}`}>
                        {ujian.pengaturan?.tampilkanPembahasan
                          ? "Pembahasan"
                          : "Lihat hasil"}
                      </Link>
                    </Button>
                  )}
                  {info.bisaMulai && (
                    <Button asChild>
                      <Link href={`/cbt/ujian/${ujian.id}`}>
                        {info.status === "remidi" ? "Mulai remidi" : "Mulai"}
                      </Link>
                    </Button>
                  )}
                </div>
              }
            />
          );
        })}
      </div>
    );
  };

  return (
    <div className="flex h-[100dvh] w-full bg-bg-soft overflow-hidden text-ink">
      {/* SIDEBAR TABLET (md..lg: 96px rail) & LAPTOP (lg+: 248px) */}
      <aside className="hidden md:flex flex-col bg-bg border-r border-line w-[96px] lg:w-[248px] shrink-0">
        <div className="h-16 px-4 lg:px-5 border-b border-line flex items-center justify-center lg:justify-start shrink-0">
          <button
            type="button"
            onClick={() => setTabAktif("beranda")}
            className="ui-focus rounded-lg text-left"
          >
            <span className="hidden lg:block">
              <Brand sublabel="Ujian CBT" ukuran="sm" />
            </span>
            <span className="lg:hidden font-extrabold text-[20px] text-brand">
              H
            </span>
          </button>
        </div>

        <nav
          aria-label="Menu peserta CBT"
          className="flex-1 py-4 px-2 lg:px-3 space-y-1 overflow-y-auto no-scrollbar"
        >
          {menuNav.map((item) => {
            const aktif = tabAktif === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTabAktif(item.id)}
                className={`ui-focus w-full flex flex-col lg:flex-row items-center justify-center lg:justify-between gap-1 lg:gap-3 px-2 lg:px-3.5 py-2.5 rounded-xl text-[12px] lg:text-[15px] transition-colors ${
                  aktif
                    ? "bg-mint text-brand font-semibold"
                    : "text-text-2 hover:bg-bg-soft hover:text-ink font-medium"
                }`}
              >
                <span className="flex flex-col lg:flex-row items-center gap-1 lg:gap-3 min-w-0">
                  <item.icon
                    size={20}
                    strokeWidth={aktif ? 2.2 : 1.9}
                    className="shrink-0"
                  />
                  <span className="truncate lg:hidden">{item.labelPendek}</span>
                  <span className="truncate hidden lg:inline">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`hidden lg:inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full text-[12px] font-semibold ${
                      item.badge === "!"
                        ? "bg-danger-bg text-danger"
                        : "bg-bg text-brand border border-line"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-2 lg:p-3 border-t border-line shrink-0 space-y-2">
          <button
            type="button"
            onClick={() => setTabAktif("biodata")}
            className="ui-focus hidden lg:flex items-center gap-3 w-full p-2 rounded-xl hover:bg-bg-soft text-left transition-colors"
          >
            {profil?.fotoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={profil.fotoUrl}
                alt={profil.nama}
                className="w-9 h-9 rounded-full object-cover border border-line shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-mint text-brand font-bold text-[14px] flex items-center justify-center shrink-0">
                {inisial || "P"}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-ink truncate">
                {profil?.nama}
              </p>
              <p className="text-[13px] text-text-2 truncate">
                {profil?.nisn ? `NISN ${profil.nisn}` : "Peserta CBT"}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleKeluar}
            className="ui-focus w-full flex flex-col lg:flex-row items-center justify-center lg:justify-start gap-1 lg:gap-2.5 px-2 lg:px-3.5 py-2.5 rounded-xl text-[12px] lg:text-[14px] font-medium text-text-2 hover:bg-danger-bg hover:text-danger transition-colors"
          >
            <LogOut size={18} />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* AREA KONTEN UTAMA */}
      <main className="relative flex-1 flex flex-col min-w-0 min-h-0 h-full overflow-hidden">
        {/* Header Mobile (< md) */}
        <header className="md:hidden pt-safe bg-bg border-b border-line px-4 min-h-[64px] flex items-center justify-between gap-2 shrink-0 z-20">
          <Brand sublabel="Ujian CBT" ukuran="sm" />
          <button
            type="button"
            onClick={() => setAkunSheetTerbuka(true)}
            aria-label="Buka menu akun"
            className="ui-focus flex items-center gap-2 rounded-full p-1 hover:bg-bg-soft shrink-0"
          >
            {profil?.fotoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={profil.fotoUrl}
                alt={profil.nama}
                className="w-9 h-9 rounded-full object-cover border border-line"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-mint text-brand font-bold text-[14px] flex items-center justify-center">
                {inisial || "P"}
              </div>
            )}
          </button>
        </header>

        {/* Konten Scrollable */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pt-5 pb-[calc(84px+env(safe-area-inset-bottom,0px))] sm:px-6 sm:pt-6 md:pb-6 lg:px-8">
          <div className="max-w-4xl mx-auto w-full space-y-6 pb-4">
            {/* Pengumuman Panitia */}
            {infoCbt?.pengumuman && (
              <div className="rounded-xl border border-line bg-mint-2 px-4 py-3 flex items-start gap-2.5 text-[14px]">
                <Info size={18} className="text-brand shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-brand">
                    Pengumuman panitia:{" "}
                  </span>
                  <span className="text-ink">{infoCbt.pengumuman}</span>
                </div>
              </div>
            )}

            {/* Pengingat Biodata Belum Lengkap */}
            {!profilLengkap && tabAktif !== "biodata" && (
              <div className="rounded-xl border border-ragu-line bg-ragu-bg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertCircle
                    size={19}
                    className="text-ragu-ink shrink-0 mt-0.5"
                  />
                  <div>
                    <p className="font-semibold text-[15px] text-ragu-ink">
                      Lengkapi biodata sebelum bergabung ke kelas
                    </p>
                    <p className="text-[14px] text-ragu-ink/90 mt-0.5">
                      Isi NISN dan asal sekolah/lembaga pada menu Biodata Peserta.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={() => setTabAktif("biodata")}
                  className="shrink-0"
                >
                  Lengkapi biodata
                </Button>
              </div>
            )}

            {/* ==================== TAB 1: BERANDA ==================== */}
            {tabAktif === "beranda" && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-ink">
                      Halo, {namaDepan}.
                    </h1>
                    <p className="mt-1 text-[15px] text-text-2">
                      {profilLengkap
                        ? `NISN ${profil?.nisn} · ${profil?.asalLembaga}`
                        : "Lengkapi biodata lalu masukkan kode kelas untuk mulai ujian."}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setTabAktif("biodata")}
                    className="self-start sm:self-auto"
                  >
                    <PencilLine size={16} />
                    <span>
                      {profilLengkap ? "Edit biodata" : "Lengkapi biodata"}
                    </span>
                  </Button>
                </div>

                {/* Kartu Gabung Kelas */}
                <Card padding="lg" className="space-y-4">
                  <div>
                    <h2 className="text-[18px] font-bold text-ink">
                      Gabung kelas ujian
                    </h2>
                    <p className="mt-0.5 text-[14px] text-text-2">
                      Masukkan 6 karakter kode kelas dari panitia. NISN kamu akan
                      dicocokkan otomatis.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <InputKodeEnamKotak
                      value={kode}
                      onChange={setKode}
                      disabled={sedangGabung || !profilLengkap}
                    />
                    <Button
                      type="button"
                      disabled={sedangGabung || kode.length < 6 || !profilLengkap}
                      onClick={() => void handleGabung()}
                      className="sm:min-w-[140px]"
                    >
                      {sedangGabung ? (
                        <>
                          <Loader2 size={17} className="animate-spin" />
                          <span>Memeriksa...</span>
                        </>
                      ) : (
                        <span>Gabung</span>
                      )}
                    </Button>
                  </div>

                  {pesanGabung && (
                    <div
                      role="status"
                      className={`px-3.5 py-2.5 rounded-xl text-[14px] ${
                        pesanGabung.tipe === "ok"
                          ? "bg-mint text-brand"
                          : "bg-danger-bg text-danger"
                      }`}
                    >
                      {pesanGabung.teks}
                    </div>
                  )}

                  {infoCbt?.kontakPanitia && (
                    <p className="text-[14px] text-text-2 pt-2 border-t border-line">
                      Butuh bantuan? Hubungi panitia:{" "}
                      <strong className="text-ink">{infoCbt.kontakPanitia}</strong>
                    </p>
                  )}
                </Card>

                {/* Ringkasan Angka */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <Card padding="sm">
                    <p className="text-[14px] text-text-2">Kelas diikuti</p>
                    <p className="tabular-angka text-[26px] font-bold text-ink mt-1">
                      {kelasList.length}
                    </p>
                  </Card>
                  <Card padding="sm">
                    <p className="text-[14px] text-text-2">Siap dikerjakan</p>
                    <p className="tabular-angka text-[26px] font-bold text-primary mt-1">
                      {hitungan.dibuka}
                    </p>
                  </Card>
                  <Card padding="sm">
                    <p className="text-[14px] text-text-2">Terjadwal</p>
                    <p className="tabular-angka text-[26px] font-bold text-ragu-ink mt-1">
                      {hitungan.terjadwal}
                    </p>
                  </Card>
                  <Card padding="sm">
                    <p className="text-[14px] text-text-2">Sudah selesai</p>
                    <p className="tabular-angka text-[26px] font-bold text-brand mt-1">
                      {hitungan.selesai}
                    </p>
                  </Card>
                </div>

                {/* Daftar Ujianmu */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[18px] font-bold text-ink">
                      Daftar ujianmu
                    </h2>
                    {ujianTerurut.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setTabAktif("ujian")}
                        className="text-[14px] font-semibold text-primary hover:underline"
                      >
                        Lihat semua
                      </button>
                    )}
                  </div>
                  {renderDaftarUjian(ujianTerurut.slice(0, 6))}
                </section>
              </>
            )}

            {/* ==================== TAB 2: JADWAL UJIAN ==================== */}
            {tabAktif === "ujian" && (
              <section className="space-y-5">
                <PageHeader
                  judul="Jadwal & riwayat ujian"
                  deskripsi="Semua ujian dari kelas yang kamu ikuti tampil di sini."
                />

                <Tabs
                  aktif={filter}
                  onChange={(v) => setFilter(v)}
                  items={[
                    { id: "semua", label: "Semua", jumlah: ujianTerurut.length },
                    { id: "dibuka", label: "Dibuka", jumlah: hitungan.dibuka },
                    {
                      id: "terjadwal",
                      label: "Terjadwal",
                      jumlah: hitungan.terjadwal,
                    },
                    { id: "selesai", label: "Selesai", jumlah: hitungan.selesai },
                  ]}
                />

                {renderDaftarUjian(ujianTersaring)}
              </section>
            )}

            {/* ==================== TAB 3: KELAS SAYA ==================== */}
            {tabAktif === "kelas" && (
              <section className="space-y-5">
                <PageHeader
                  judul="Kelas saya"
                  deskripsi={`Kamu tergabung di ${kelasList.length} kelas ujian.`}
                />

                <Card padding="md" className="space-y-3">
                  <p className="text-[15px] font-semibold text-ink">
                    Gabung kelas baru dengan kode 6 karakter
                  </p>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <InputKodeEnamKotak
                      value={kode}
                      onChange={setKode}
                      disabled={sedangGabung || !profilLengkap}
                    />
                    <Button
                      type="button"
                      disabled={sedangGabung || kode.length < 6 || !profilLengkap}
                      onClick={() => void handleGabung()}
                      className="sm:min-w-[140px]"
                    >
                      {sedangGabung ? (
                        <>
                          <Loader2 size={17} className="animate-spin" />
                          <span>Memeriksa...</span>
                        </>
                      ) : (
                        <span>Gabung</span>
                      )}
                    </Button>
                  </div>
                  {pesanGabung && (
                    <div
                      role="status"
                      className={`px-3.5 py-2.5 rounded-xl text-[14px] ${
                        pesanGabung.tipe === "ok"
                          ? "bg-mint text-brand"
                          : "bg-danger-bg text-danger"
                      }`}
                    >
                      {pesanGabung.teks}
                    </div>
                  )}
                </Card>

                {kelasList.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {kelasList.map((k) => {
                      const jmlUjian = ujianList.filter(
                        (u) => u.kelasId === k.id
                      ).length;
                      return (
                        <Link
                          key={k.id}
                          href={`/cbt/kelas/${k.id}`}
                          className="ui-focus block rounded-[20px] border border-line/80 bg-bg hover:border-primary p-5 transition-colors shadow-[0_1px_2px_rgba(16,40,28,0.04),0_10px_28px_-14px_rgba(16,40,28,0.14)]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Badge variant="siap">{k.kode}</Badge>
                            <span className="text-[13px] text-text-2">
                              {jmlUjian} ujian
                            </span>
                          </div>
                          <h3 className="mt-3 text-[17px] font-bold text-ink truncate">
                            {k.nama}
                          </h3>
                          {k.deskripsi && (
                            <p className="mt-1 text-[14px] text-text-2 line-clamp-2">
                              {k.deskripsi}
                            </p>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    ikon={<BookOpen size={26} />}
                    judul="Belum bergabung ke kelas mana pun"
                    deskripsi="Masukkan kode kelas 6 karakter dari panitia di atas untuk melihat jadwal ujian."
                  />
                )}
              </section>
            )}

            {/* ==================== TAB 4: BIODATA PESERTA ==================== */}
            {tabAktif === "biodata" && (
              <section className="space-y-5">
                <PageHeader
                  judul="Biodata peserta CBT"
                  deskripsi="NISN akan dicocokkan otomatis dengan daftar peserta kelas saat kamu memasukkan kode kelas."
                />

                <Card padding="lg">
                  <form onSubmit={handleSimpanProfil} className="space-y-6">
                    <div className="flex flex-col sm:flex-row gap-6 items-start">
                      {/* Foto Profil (Opsional) */}
                      <div className="flex sm:flex-col items-center gap-3 shrink-0">
                        <div className="w-20 h-20 rounded-2xl border border-line bg-bg-soft flex items-center justify-center overflow-hidden">
                          {fotoInput ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={fotoInput}
                              alt="Foto peserta"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[22px] font-bold text-text-2">
                              {inisial || "P"}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col items-start sm:items-center gap-1">
                          <label className="px-3.5 py-2 rounded-[10px] border border-line-strong hover:bg-mint/50 text-[14px] font-medium inline-flex items-center gap-1.5 cursor-pointer bg-bg hover:border-primary/60">
                            {sedangUnggahFoto ? (
                              <Loader2 size={15} className="animate-spin" />
                            ) : (
                              <Camera size={15} />
                            )}
                            <span>{fotoInput ? "Ganti foto" : "Unggah foto"}</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handlePilihFoto}
                              className="hidden"
                            />
                          </label>
                          <span className="text-[13px] text-text-2">Opsional</span>
                        </div>
                      </div>

                      {/* Input Biodata */}
                      <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                          <Label htmlFor="profil-nama" wajib>
                            Nama lengkap
                          </Label>
                          <Input
                            id="profil-nama"
                            type="text"
                            required
                            value={namaInput}
                            onChange={(e) => setNamaInput(e.target.value)}
                            placeholder="Nama lengkap sesuai identitas"
                          />
                        </div>

                        <div>
                          <Label htmlFor="profil-nisn" wajib>
                            NISN
                          </Label>
                          <Input
                            id="profil-nisn"
                            type="text"
                            inputMode="numeric"
                            required
                            value={nisnInput}
                            onChange={(e) =>
                              setNisnInput(
                                e.target.value.replace(/\D/g, "").slice(0, 20)
                              )
                            }
                            placeholder="Contoh: 0091234567"
                          />
                        </div>

                        <div>
                          <Label htmlFor="profil-lembaga" wajib>
                            Asal lembaga / sekolah
                          </Label>
                          <Input
                            id="profil-lembaga"
                            type="text"
                            required
                            value={lembagaInput}
                            onChange={(e) => setLembagaInput(e.target.value)}
                            placeholder="Contoh: SMPN 1 Surakarta"
                          />
                        </div>
                      </div>
                    </div>

                    {pesanProfil && (
                      <div
                        role="status"
                        className={`px-3.5 py-2.5 rounded-xl text-[14px] ${
                          pesanProfil.tipe === "ok"
                            ? "bg-mint text-brand"
                            : "bg-danger-bg text-danger"
                        }`}
                      >
                        {pesanProfil.teks}
                      </div>
                    )}

                    <div className="flex justify-end">
                      <Button
                        type="submit"
                        disabled={sedangSimpanProfil || sedangUnggahFoto}
                      >
                        {sedangSimpanProfil ? (
                          <>
                            <Loader2 size={17} className="animate-spin" />
                            <span>Menyimpan...</span>
                          </>
                        ) : (
                          <>
                            <Check size={17} />
                            <span>Simpan data diri</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </Card>
              </section>
            )}
          </div>
        </div>

        {/* BOTTOM NAVIGATION MOBILE (< md) */}
        <nav
          aria-label="Navigasi bawah CBT"
          className="md:hidden fixed bottom-0 inset-x-0 bg-bg border-t border-line shadow-[0_-2px_10px_rgba(17,24,39,0.06)] grid grid-cols-4 pb-safe z-40"
        >
          {menuNav.map((item) => {
            const aktif = tabAktif === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTabAktif(item.id)}
                className={`relative min-h-[60px] flex flex-col justify-center items-center py-2 px-1 gap-1 transition-colors ${
                  aktif ? "text-primary font-extrabold" : "text-text-2 font-semibold"
                }`}
              >
                {aktif && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-3 h-[2.5px] rounded-b-full bg-primary"
                  />
                )}
                <span className="relative">
                  <item.icon size={21} strokeWidth={aktif ? 2.4 : 2} />
                  {item.badge === "!" && (
                    <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-danger" />
                  )}
                </span>
                <span className="text-[11px] leading-none truncate">{item.labelPendek}</span>
              </button>
            );
          })}
        </nav>
      </main>

      {/* Sheet Akun Mobile */}
      <Sheet
        terbuka={akunSheetTerbuka}
        onTutup={() => setAkunSheetTerbuka(false)}
        judul="Akun peserta CBT"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-bg-soft border border-line">
            <p className="font-semibold text-[15px] text-ink">{profil?.nama}</p>
            <p className="text-[14px] text-text-2 mt-0.5">
              {profil?.nisn ? `NISN ${profil.nisn}` : profil?.email}
            </p>
            {profil?.asalLembaga && (
              <p className="text-[14px] text-text-2">{profil.asalLembaga}</p>
            )}
          </div>

          <div className="space-y-2">
            <Button
              type="button"
              variant="secondary"
              fullWidth
              onClick={() => {
                setAkunSheetTerbuka(false);
                setTabAktif("biodata");
              }}
            >
              <UserCircle size={18} />
              <span>Ubah biodata peserta</span>
            </Button>
            <Button
              type="button"
              variant="danger"
              fullWidth
              onClick={() => {
                setAkunSheetTerbuka(false);
                void handleKeluar();
              }}
            >
              <LogOut size={18} />
              <span>Keluar akun</span>
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

export default function BerandaPesertaPage() {
  return (
    <CbtGuard>
      <Suspense
        fallback={
          <div className="min-h-[100dvh] flex items-center justify-center bg-bg-soft">
            <Spinner label="Memuat beranda CBT..." />
          </div>
        }
      >
        <BerandaPesertaInner />
      </Suspense>
    </CbtGuard>
  );
}
