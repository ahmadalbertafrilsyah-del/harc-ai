import BannerPasangPwa from "@/components/ljk/BannerPasangPwa";
import HeaderBeranda from "@/components/beranda/HeaderBeranda";
import Hero from "@/components/beranda/Hero";
import PitaPrinsip from "@/components/beranda/PitaPrinsip";
import ChipBabHP from "@/components/beranda/ChipBabHP";
import DaftarBabBeranda from "@/components/beranda/DaftarBabBeranda";
import SuratLembaga from "@/components/beranda/SuratLembaga";
import FooterBeranda from "@/components/beranda/FooterBeranda";
import NavBawahHP from "@/components/beranda/NavBawahHP";

export default function BerandaHarca() {
  return (
    <div className="ljk-surface min-h-[100dvh] flex flex-col">
      <BannerPasangPwa />
      <HeaderBeranda />

      <main className="flex-1">
        <Hero />
        <PitaPrinsip />
        <ChipBabHP />
        <DaftarBabBeranda />
        <SuratLembaga />
      </main>

      <FooterBeranda />
      <NavBawahHP />
    </div>
  );
}
