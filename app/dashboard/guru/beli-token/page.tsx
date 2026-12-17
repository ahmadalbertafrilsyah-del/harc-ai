"use client";

import PanelBeliToken from "@/components/token/PanelBeliToken";

export default function BeliTokenGuruPage() {
  return (
    <div className="w-full">
      <div className="max-w-5xl mx-auto mb-4">
        <h1 className="text-xl md:text-2xl font-bold text-ink">Beli Token AI</h1>
        <p className="text-sm text-text-2">
          Tambah kuota token untuk fitur generator, asesmen, dan asisten AI.
        </p>
      </div>
      <PanelBeliToken role="guru" />
    </div>
  );
}
