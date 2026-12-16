import { NextResponse } from "next/server";
import { verifikasiAdmin } from "@/lib/cbtServerAuth";

/**
 * Mengambil isi CSV dari tautan Google Sheets yang dipublikasikan (server-side)
 * agar tidak terkena pembatasan CORS di browser.
 */
export async function POST(req: Request) {
  try {
    const auth = await verifikasiAdmin(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json().catch(() => ({}));
    const rawUrl = String(body?.url || "").trim();
    if (!rawUrl) {
      return NextResponse.json({ error: "Tautan CSV belum diisi." }, { status: 400 });
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return NextResponse.json({ error: "Format tautan tidak valid." }, { status: 400 });
    }

    if (parsed.protocol !== "https:") {
      return NextResponse.json(
        { error: "Tautan harus menggunakan protokol HTTPS." },
        { status: 400 }
      );
    }

    const res = await fetch(parsed.toString(), {
      headers: { Accept: "text/csv,text/plain,*/*" },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          error: `Gagal mengunduh CSV (HTTP ${res.status}). Pastikan Google Sheets sudah dipublikasikan ke web dalam format CSV.`,
        },
        { status: 400 }
      );
    }

    const csvText = await res.text();
    if (!csvText.trim()) {
      return NextResponse.json({ error: "File CSV kosong." }, { status: 400 });
    }

    return NextResponse.json({ ok: true, csvText });
  } catch (error) {
    console.error("Error /api/cbt/admin/sync-sheets:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data dari tautan Google Sheets." },
      { status: 500 }
    );
  }
}
