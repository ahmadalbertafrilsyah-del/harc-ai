import { adminAuth, adminDb } from "@/lib/firebaseAdmin";

export type HasilVerifikasiCbt =
  | {
      ok: true;
      uid: string;
      email: string;
      peserta: {
        nama: string;
        email: string;
        aktif: boolean;
        kelasIds: string[];
      };
    }
  | { ok: false; status: number; error: string };

export type HasilVerifikasiAdmin =
  | { ok: true; uid: string; email: string }
  | { ok: false; status: number; error: string };

function ambilBearerToken(req: Request): string | null {
  const header = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token || null;
}

/** Memverifikasi token Firebase dan memastikan pemanggil adalah peserta CBT aktif. */
export async function verifikasiPesertaCbt(req: Request): Promise<HasilVerifikasiCbt> {
  const token = ambilBearerToken(req);
  if (!token) {
    return { ok: false, status: 401, error: "Sesi belum aktif. Silakan masuk terlebih dahulu." };
  }

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch {
    return { ok: false, status: 401, error: "Sesi masuk tidak valid atau sudah berakhir." };
  }

  const snap = await adminDb.collection("cbt_peserta").doc(decoded.uid).get();
  if (!snap.exists) {
    return { ok: false, status: 403, error: "Akun ini bukan peserta CBT terdaftar." };
  }

  const data = snap.data() || {};
  if (data.aktif === false) {
    return { ok: false, status: 403, error: "Akun peserta sedang dinonaktifkan oleh panitia." };
  }

  return {
    ok: true,
    uid: decoded.uid,
    email: String(data.email || decoded.email || "").toLowerCase(),
    peserta: {
      nama: String(data.nama || ""),
      email: String(data.email || decoded.email || "").toLowerCase(),
      aktif: data.aktif !== false,
      kelasIds: Array.isArray(data.kelasIds) ? data.kelasIds.map(String) : [],
    },
  };
}

/** Memverifikasi token Firebase dan memastikan pemanggil adalah admin portal. */
export async function verifikasiAdmin(req: Request): Promise<HasilVerifikasiAdmin> {
  const token = ambilBearerToken(req);
  if (!token) {
    return { ok: false, status: 401, error: "Akses admin ditolak. Silakan login ulang." };
  }

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch {
    return { ok: false, status: 401, error: "Sesi admin tidak valid. Silakan login ulang." };
  }

  if (decoded.role === "admin") {
    return { ok: true, uid: decoded.uid, email: String(decoded.email || "") };
  }

  const userSnap = await adminDb.collection("users").doc(decoded.uid).get();
  if (!userSnap.exists || userSnap.data()?.role !== "admin") {
    return { ok: false, status: 403, error: "Halaman ini khusus administrator." };
  }

  return { ok: true, uid: decoded.uid, email: String(decoded.email || "") };
}
