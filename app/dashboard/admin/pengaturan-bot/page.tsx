"use client";

import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { Bot, Save, Loader2, Info, Battery, UploadCloud, FileText, Trash2 } from "lucide-react";

import { unggahKeCloudinary } from "@/lib/cloudinary";
import { MemuatHalaman } from "@/components/Memuat";

export default function PengaturanBotAdmin() {
  const [systemPrompt, setSystemPrompt] = useState("");
  const [dailyTokenLimit, setDailyTokenLimit] = useState(15000);
  const [uploadedDocs, setUploadedDocs] = useState<Array<{name: string, url: string, path: string}>>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [notification, setNotification] = useState({ show: false, msg: "", type: "" });

  useEffect(() => {
    const fetchPengaturan = async () => {
      try {
        const docRef = doc(db, "sistem_pengaturan", "ai_public");
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          setSystemPrompt(data.systemPrompt || "");
          setDailyTokenLimit(data.dailyTokenLimit || 15000);
          setUploadedDocs(data.documents || []);
        } else {
          setSystemPrompt("Anda adalah Customer Service resmi dari HARC-AI...");
        }
      } catch (error) {
        console.error("Gagal mengambil data:", error);
        showNotification("Gagal mengambil pengaturan dari database", "error");
      } finally {
        setIsLoading(false);
      }
    };

    fetchPengaturan();
  }, []);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    
    try {
      const docRef = doc(db, "sistem_pengaturan", "ai_public");
      await setDoc(docRef, { 
        systemPrompt,
        dailyTokenLimit: Number(dailyTokenLimit),
        documents: uploadedDocs
      }, { merge: true });
      showNotification("Pengaturan Bot AI berhasil disimpan!", "success");
    } catch (error) {
      console.error("Gagal menyimpan data:", error);
      showNotification("Gagal menyimpan pengaturan. Pastikan Anda memiliki akses Admin.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Batasi ukuran file (misal maksimal 2MB)
    if (file.size > 2 * 1024 * 1024) {
      showNotification("Ukuran file terlalu besar. Maksimal 2MB.", "error");
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const hasil = await unggahKeCloudinary(file, {
        folder: "ai_knowledge_base",
        resourceType: "auto",
        onProgres: (persen) => setUploadProgress(persen),
      });
      const newDoc = { name: file.name, url: hasil.url, path: hasil.publicId };

      setUploadedDocs((prev) => [...prev, newDoc]);
      showNotification("Dokumen berhasil diunggah. Jangan lupa klik Simpan Pengaturan.", "success");
    } catch (error: any) {
      console.error("Upload error:", error);
      showNotification(error?.message || "Gagal mengunggah dokumen.", "error");
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      // Kosongkan input agar berkas yang sama bisa diunggah ulang bila perlu.
      e.target.value = "";
    }
  };

  const handleDeleteDoc = (docPath: string) => {
    // Penghapusan fisik di Cloudinary butuh API secret di server; di sisi klien
    // cukup melepas rujukan dari daftar, lalu disimpan ke database saat "Simpan".
    setUploadedDocs((prev) => prev.filter((d) => d.path !== docPath));
    showNotification("Dokumen dilepas dari daftar. Klik Simpan untuk memperbarui database.", "success");
  };

  const showNotification = (msg: string, type: string) => {
    setNotification({ show: true, msg, type });
    setTimeout(() => setNotification({ show: false, msg: "", type: "" }), 3000);
  };

  if (isLoading) {
    return <MemuatHalaman label="Memuat Pengaturan Bot..." />;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <div className="p-3 sm:p-3.5 bg-amber-100 text-amber-600 rounded-2xl shadow-sm border border-amber-200 shrink-0">
            <Bot size={28} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-ink tracking-tight">Pengaturan Chatbot Publik</h1>
            <p className="text-xs sm:text-sm text-text-2 font-medium">Atur batasan, kuota harian, dan basis pengetahuan asisten AI.</p>
          </div>
        </div>
        <button
          onClick={() => handleSave()}
          disabled={isSaving || isUploading}
          className="w-full sm:w-auto justify-center bg-[#1e3a8a] hover:bg-primary-hover disabled:bg-text-2 text-white px-6 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg  shrink-0"
        >
          {isSaving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
          {isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </button>
      </div>

      {notification.show && (
        <div className={`p-4 mb-6 rounded-xl text-sm font-bold flex items-center gap-2 border ${notification.type === 'success' ? 'bg-mint text-brand border-primary/30' : 'bg-red-50 text-red-700 border-red-200'}`}>
          <Info size={18} /> {notification.msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* KOLOM KIRI: Pengaturan Teks & Limit */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="bg-white rounded-2xl border border-line shadow-sm p-6">
            <label htmlFor="systemPrompt" className="flex items-center gap-2 text-sm font-bold text-ink mb-3">
              <Bot size={18} className="text-role-blue-ink" />
              Instruksi Sistem (System Prompt)
            </label>
            <div className="flex gap-2 items-start p-3 bg-role-blue-bg text-role-blue-ink rounded-xl text-xs mb-4 border border-line-strong">
              <Info size={16} className="shrink-0 mt-0.5 text-role-blue-ink" />
              <p>Teks panduan rahasia untuk membatasi ruang lingkup bot agar tidak keluar dari topik HARC-AI.</p>
            </div>
            
            <textarea
              id="systemPrompt"
              rows={8}
              className="w-full p-4 rounded-xl border border-line-strong focus:outline-none focus:ring-2 focus:ring-[#1e3a8a] focus:border-transparent text-sm font-mono leading-relaxed text-ink bg-bg-soft"
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="Masukkan instruksi khusus untuk AI..."
              required
            />
          </div>

          <div className="bg-white rounded-2xl border border-line shadow-sm p-6">
            <label htmlFor="tokenLimit" className="flex items-center gap-2 text-sm font-bold text-ink mb-3">
              <Battery size={18} className="text-primary" />
              Batas Maksimal Token Harian
            </label>
            <div className="flex gap-2 items-start p-3 bg-amber-50 text-amber-800 rounded-xl text-xs mb-4 border border-amber-100">
              <Info size={16} className="shrink-0 mt-0.5 text-amber-600" />
              <p>Mencegah biaya tagihan API membengkak akibat <i>spam</i> pertanyaan dari pengunjung publik.</p>
            </div>
            <div className="relative max-w-xs">
              <input
                id="tokenLimit"
                type="number"
                min="0"
                className="w-full pl-4 pr-16 py-3 rounded-xl border border-line-strong focus:outline-none focus:ring-2 focus:ring-[#1e3a8a] text-sm font-bold text-ink bg-bg-soft"
                value={dailyTokenLimit}
                onChange={(e) => setDailyTokenLimit(Number(e.target.value))}
              />
              <span className="absolute right-4 top-1/2 [transform:translateY(-50%)] text-xs font-bold text-text-2">Tokens</span>
            </div>
          </div>
        </div>

        {/* KOLOM KANAN: Upload Referensi Dokumen */}
        <div className="bg-white rounded-2xl border border-line shadow-sm p-6 h-fit">
          <label className="flex items-center gap-2 text-sm font-bold text-ink mb-3">
            <FileText size={18} className="text-indigo-500" />
            Basis Pengetahuan (Referensi AI)
          </label>
          <p className="text-xs text-text-2 mb-4 leading-relaxed">
            Unggah dokumen (TXT/PDF ringkasan) agar AI bisa membaca data valid mengenai HARC-AI tanpa perlu mengetik semuanya di System Prompt.
          </p>

          {/* Area Drop Zone / Upload Button */}
          <div className="relative border-2 border-dashed border-line-strong rounded-xl bg-bg-soft hover:bg-bg-soft transition-colors flex flex-col items-center justify-center p-6 text-center mb-6">
            <input 
              type="file" 
              accept=".txt,.pdf,.docx" 
              onChange={handleFileUpload} 
              disabled={isUploading}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed" 
            />
            {isUploading ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 size={24} className="animate-spin text-role-blue-ink" />
                <span className="text-xs font-bold text-role-blue-ink">Mengunggah... {uploadProgress}%</span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-text-2">
                <UploadCloud size={28} className="text-text-2" />
                <span className="text-xs font-bold">Klik atau Seret file ke sini</span>
                <span className="text-[10px]">Maks 2MB (TXT, PDF)</span>
              </div>
            )}
          </div>

          {/* List File yang Diunggah */}
          <div className="flex flex-col gap-2">
            <h4 className="text-xs font-bold text-ink uppercase tracking-wider mb-1">Dokumen Tersimpan</h4>
            {uploadedDocs.length === 0 ? (
              <p className="text-xs text-text-2 italic text-center py-4 bg-bg-soft rounded-lg border border-line">Belum ada dokumen referensi.</p>
            ) : (
              uploadedDocs.map((doc, idx) => (
                <div key={idx} className="flex items-center justify-between p-3 bg-white border border-line rounded-xl hover:border-line-strong transition-colors group">
                  <div className="flex items-center gap-3 overflow-hidden">
                    <FileText size={16} className="text-role-blue-ink shrink-0" />
                    <a href={doc.url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-ink truncate hover:text-role-blue-ink">
                      {doc.name}
                    </a>
                  </div>
                  <button 
                    onClick={() => handleDeleteDoc(doc.path)}
                    className="p-1.5 text-text-2 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all shrink-0"
                    title="Hapus Dokumen"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}