"use client";

import { useEffect, useState } from "react";

/**
 * Melacak ID bagian (bab) yang sedang aktif di viewport menggunakan IntersectionObserver.
 */
export function useScrollSpy(ids: string[], defaultId = ""): string {
  const [aktif, setAktif] = useState<string>(defaultId);
  const key = ids.join(",");

  useEffect(() => {
    const daftarId = key ? key.split(",") : [];
    if (daftarId.length === 0 || typeof IntersectionObserver === "undefined") return;

    const elemen = daftarId
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elemen.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const terlihat = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (terlihat[0]?.target?.id) {
          setAktif(terlihat[0].target.id);
        }
      },
      {
        rootMargin: "-22% 0px -58% 0px",
        threshold: [0.05, 0.25],
      }
    );

    elemen.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [key]);

  return aktif;
}
