"use client";

import dynamic from "next/dynamic";
import { DAFTAR_LAYANAN, type IdLayanan } from "@/lib/konten/beranda";
import Bab from "@/components/beranda/Bab";

const DemoModulAjar = dynamic(
  () => import("@/components/beranda/demo/DemoModulAjar"),
  { ssr: true }
);
const DemoKisiKisi = dynamic(
  () => import("@/components/beranda/demo/DemoKisiKisi"),
  { ssr: true }
);
const DemoDiskusi = dynamic(
  () => import("@/components/beranda/demo/DemoDiskusi"),
  { ssr: true }
);
const DemoLJK = dynamic(() => import("@/components/beranda/demo/DemoLJK"), {
  ssr: true,
});
const DemoDashboard = dynamic(
  () => import("@/components/beranda/demo/DemoDashboard"),
  { ssr: true }
);

function pilihDemo(id: IdLayanan, putaran: number) {
  switch (id) {
    case "perangkat-ajar":
      return <DemoModulAjar putaran={putaran} />;
    case "kisi-kisi":
      return <DemoKisiKisi putaran={putaran} />;
    case "asisten-diskusi":
      return <DemoDiskusi putaran={putaran} />;
    case "cbt":
      return <DemoLJK putaran={putaran} />;
    case "dashboard":
      return <DemoDashboard putaran={putaran} />;
  }
}

export default function DaftarBabBeranda() {
  return (
    <>
      {DAFTAR_LAYANAN.map((layanan, idx) => (
        <Bab
          key={layanan.id}
          layanan={layanan}
          demoDiKiri={idx % 2 === 1}
          renderDemo={(putaran) => pilihDemo(layanan.id, putaran)}
        />
      ))}
    </>
  );
}
