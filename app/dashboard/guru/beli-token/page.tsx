"use client";

import { PageHeader } from "@/components/ui";
import PanelBeliToken from "@/components/token/PanelBeliToken";

export default function BeliTokenGuruPage() {
  return (
    <div className="w-full">
      <PageHeader
        judul={"Beli Token AI"}
        deskripsi={<>Tambah kuota token untuk fitur generator, asesmen, dan asisten AI.</>}
      />
      <PanelBeliToken role="guru" />
    </div>
  );
}
