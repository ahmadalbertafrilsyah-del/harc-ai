"use client";

import { PageHeader } from "@/components/ui";
import PanelBeliToken from "@/components/token/PanelBeliToken";

export default function BeliTokenSiswaPage() {
  return (
    <div className="w-full">
      <PageHeader
        judul={"Beli Token AI"}
        deskripsi={<>Tambah kuota token untuk Asisten AI dan fitur belajar lainnya.</>}
      />
      <PanelBeliToken role="siswa" />
    </div>
  );
}
