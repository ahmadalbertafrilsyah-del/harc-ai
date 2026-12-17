"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Search, GraduationCap, Mail, UserCheck, UserX } from "lucide-react";
import { useState, useEffect } from "react";
import { db } from "@/lib/firebase"; 
import { collection, onSnapshot, query, where, doc } from "firebase/firestore";
import { getAuth, onAuthStateChanged } from "firebase/auth";


export default function ManajemenSiswaLembaga() {
  const [daftarSiswa, setDaftarSiswa] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [namaInstansi, setNamaInstansi] = useState("");

  useEffect(() => {
    const auth = getAuth();
    let unsubProfil: (() => void) | undefined;
    let unsubSiswa: (() => void) | undefined;
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      unsubProfil?.(); unsubProfil = undefined;
      unsubSiswa?.(); unsubSiswa = undefined;
      if (user) {
        unsubProfil = onSnapshot(doc(db, "users", user.uid), (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            const npsn = data.npsn || data.instansi; // Kunci Relasi (NPSN)
            setNamaInstansi(data.namaLembaga || data.namaInstansi || `NPSN: ${npsn}`); 

            unsubSiswa?.(); unsubSiswa = undefined;
            if (npsn) {
              // Tarik data siswa berbasis NPSN
              const qSiswa = query(
                collection(db, "users"), 
                where("role", "==", "siswa"), 
                where("npsn", "==", npsn) 
              );
              
              unsubSiswa = onSnapshot(qSiswa, (snapshot) => {
                const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setDaftarSiswa(list);
              });
            }
          }
        });
      }
    });

    return () => { unsubscribeAuth(); unsubProfil?.(); unsubSiswa?.(); };
  }, []);

  const filteredSiswa = daftarSiswa.filter(siswa => 
    (siswa.nama || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
    (siswa.email || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-6xl mx-auto space-y-5 md:space-y-6 pb-4">
      
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-4 md:pb-5">
        <div className="min-w-0">
          <h1 className={`text-xl sm:text-2xl md:text-3xl font-bold text-ink`}>Data Siswa Terdaftar</h1>
          <p className="text-text-2 text-xs sm:text-sm mt-1.5">
            Daftar seluruh peserta didik yang terasosiasi dengan <strong>{namaInstansi}</strong>.
          </p>
        </div>
        <div className="flex items-center gap-2 bg-white border border-line-strong px-3 py-2.5 rounded-xl w-full md:w-72 shadow-sm">
          <Search size={16} className="text-text-2 shrink-0" />
          <input 
            type="text" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau email siswa..." 
            className="bg-transparent border-none outline-none text-sm w-full font-medium text-ink" 
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-line overflow-hidden">
        {/* Mobile Card View */}
        <div className="block md:hidden p-3 space-y-3 bg-bg-soft">
          {filteredSiswa.length > 0 ? filteredSiswa.map((siswa) => (
            <div key={siswa.id} className="bg-white p-3.5 rounded-xl border border-line shadow-sm space-y-2.5">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 bg-purple-100 text-purple-700 font-bold rounded-lg flex items-center justify-center shrink-0">
                    {siswa.nama ? siswa.nama.charAt(0).toUpperCase() : "S"}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-ink text-sm truncate">{siswa.nama}</p>
                    <p className="text-[11px] text-text-2 flex items-center gap-1 mt-0.5 truncate"><Mail size={10} className="shrink-0"/> {siswa.email}</p>
                  </div>
                </div>
                {siswa.status === 'Aktif' || !siswa.status ? (
                  <span className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-md border bg-mint text-brand border-primary/30 inline-flex items-center gap-1 shrink-0">
                    <UserCheck size={11}/> Aktif
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-md border bg-rose-50 text-rose-700 border-rose-200 inline-flex items-center gap-1 shrink-0">
                    <UserX size={11}/> Diblokir
                  </span>
                )}
              </div>
              <p className="text-[11px] text-text-2 pt-2 border-t border-line truncate">{namaInstansi}</p>
            </div>
          )) : (
            <div className="py-12 px-4 text-center text-text-2 bg-white rounded-xl border border-line">
              <GraduationCap size={36} className="mx-auto text-text-2 mb-2.5" />
              <p className="font-bold text-sm text-text-2">Tidak ada siswa ditemukan</p>
              <p className="text-xs mt-1">Belum ada siswa yang mendaftar menggunakan NPSN yang sama dengan lembaga Anda.</p>
            </div>
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="bg-bg-soft border-b border-line text-[10px] uppercase tracking-widest text-text-2 font-bold">
                <th className="px-6 py-4 whitespace-nowrap">Profil Siswa</th>
                <th className="px-6 py-4 whitespace-nowrap">Status Akun</th>
                <th className="px-6 py-4 whitespace-nowrap">Asal Instansi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <AnimatePresence>
                {filteredSiswa.length > 0 ? (
                  filteredSiswa.map((siswa) => (
                    <motion.tr 
                      key={siswa.id} 
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      className="hover:bg-bg-soft transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-purple-100 text-purple-700 font-bold rounded-lg flex items-center justify-center shrink-0">
                            {siswa.nama ? siswa.nama.charAt(0).toUpperCase() : "S"}
                          </div>
                          <div>
                            <p className="font-bold text-ink text-sm">{siswa.nama}</p>
                            <p className="text-[11px] text-text-2 flex items-center gap-1 mt-0.5"><Mail size={10}/> {siswa.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {siswa.status === 'Aktif' || !siswa.status ? (
                          <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md border bg-mint text-brand border-primary/30 flex items-center gap-1 w-max">
                            <UserCheck size={12}/> Aktif
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md border bg-rose-50 text-rose-700 border-rose-200 flex items-center gap-1 w-max">
                            <UserX size={12}/> Diblokir
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                         <p className="text-xs font-medium text-text-2">{namaInstansi}</p>
                      </td>
                    </motion.tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="px-6 py-16 text-center text-text-2">
                      <GraduationCap size={40} className="mx-auto text-text-2 mb-3" />
                      <p className="font-bold text-sm text-text-2">Tidak ada siswa ditemukan</p>
                      <p className="text-xs mt-1">Belum ada siswa yang mendaftar menggunakan NPSN yang sama dengan lembaga Anda.</p>
                    </td>
                  </tr>
                )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </div>
    </motion.div>
  );
}