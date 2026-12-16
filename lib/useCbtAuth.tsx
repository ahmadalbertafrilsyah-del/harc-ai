"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { authCbt, dbCbt } from "@/lib/firebaseCbt";
import type { PesertaCbt } from "@/lib/cbtTypes";

type CbtAuthContextValue = {
  loading: boolean;
  user: User | null;
  profil: PesertaCbt | null;
  keluar: () => Promise<void>;
  refreshProfil: () => Promise<void>;
  getIdToken: (forceRefresh?: boolean) => Promise<string | null>;
};

const CbtAuthContext = createContext<CbtAuthContextValue>({
  loading: true,
  user: null,
  profil: null,
  keluar: async () => {},
  refreshProfil: async () => {},
  getIdToken: async () => null,
});

export function CbtAuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [profil, setProfil] = useState<PesertaCbt | null>(null);

  useEffect(() => {
    let unsubProfil: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(authCbt, (nextUser) => {
      unsubProfil?.();
      unsubProfil = undefined;

      setUser(nextUser);
      if (!nextUser) {
        setProfil(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      unsubProfil = onSnapshot(
        doc(dbCbt, "cbt_peserta", nextUser.uid),
        (snap) => {
          if (snap.exists()) {
            const d = snap.data();
            setProfil({
              uid: nextUser.uid,
              nama: String(d.nama || nextUser.displayName || ""),
              email: String(d.email || nextUser.email || "").toLowerCase(),
              nisn: String(d.nisn || ""),
              asalLembaga: String(d.asalLembaga || ""),
              fotoUrl: String(d.fotoUrl || ""),
              peran: "peserta_cbt",
              aktif: d.aktif !== false,
              kelasIds: Array.isArray(d.kelasIds) ? d.kelasIds.map(String) : [],
              dibuatPada: d.dibuatPada,
            });
          } else {
            setProfil(null);
          }
          setLoading(false);
        },
        () => {
          setProfil(null);
          setLoading(false);
        }
      );
    });

    return () => {
      unsubProfil?.();
      unsubAuth();
    };
  }, []);

  const keluar = useCallback(async () => {
    await signOut(authCbt);
    setProfil(null);
    setUser(null);
  }, []);

  const refreshProfil = useCallback(async () => {
    const current = authCbt.currentUser;
    if (!current) return;
    const snap = await getDoc(doc(dbCbt, "cbt_peserta", current.uid));
    if (snap.exists()) {
      const d = snap.data();
      setProfil({
        uid: current.uid,
        nama: String(d.nama || current.displayName || ""),
        email: String(d.email || current.email || "").toLowerCase(),
        nisn: String(d.nisn || ""),
        asalLembaga: String(d.asalLembaga || ""),
        fotoUrl: String(d.fotoUrl || ""),
        peran: "peserta_cbt",
        aktif: d.aktif !== false,
        kelasIds: Array.isArray(d.kelasIds) ? d.kelasIds.map(String) : [],
        dibuatPada: d.dibuatPada,
      });
    }
  }, []);

  const getIdToken = useCallback(async (forceRefresh = false) => {
    const current = authCbt.currentUser;
    if (!current) return null;
    return current.getIdToken(forceRefresh);
  }, []);

  return (
    <CbtAuthContext.Provider
      value={{ loading, user, profil, keluar, refreshProfil, getIdToken }}
    >
      {children}
    </CbtAuthContext.Provider>
  );
}

export function useCbtAuth(): CbtAuthContextValue {
  return useContext(CbtAuthContext);
}
