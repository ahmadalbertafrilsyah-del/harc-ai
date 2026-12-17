import BannerPasangPwa from "@/components/BannerPasangPwa";
import HeaderBeranda from "@/components/beranda/HeaderBeranda";
import BerandaUtama from "@/components/beranda/BerandaUtama";

export default function BerandaHarca() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-bg text-ink">
      <BannerPasangPwa />
      <HeaderBeranda />
      <BerandaUtama />
    </div>
  );
}
