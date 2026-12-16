import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";

/**
 * Mencatat pemakaian token AI ke dokumen agregat `ai_monitoring/token_stats`
 * agar metrik "Token AI Terpakai" di Beranda Admin & Monitoring AI selalu real-time.
 */
export async function catatPemakaianTokenAi(jumlahToken: number): Promise<void> {
  const n = Math.max(0, Math.round(Number(jumlahToken) || 0));
  if (n <= 0) return;

  try {
    await adminDb
      .collection("ai_monitoring")
      .doc("token_stats")
      .set(
        {
          tokenTerpakai: FieldValue.increment(n),
          totalRequest: FieldValue.increment(1),
          terakhirDipakai: FieldValue.serverTimestamp(),
          statusEngine: "Online",
        },
        { merge: true }
      );
  } catch (err) {
    console.warn("Gagal mencatat statistik token AI:", err);
  }
}
