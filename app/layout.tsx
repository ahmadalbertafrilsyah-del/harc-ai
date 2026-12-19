import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Amiri, Noto_Naskh_Arabic } from "next/font/google";
import "./globals.css";
import PwaBootstrap from "@/components/PwaBootstrap";
import NotifikasiToast from "@/components/NotifikasiToast";
import PenjagaOffline from "@/components/offline/PenjagaOffline";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans-ui",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const amiriArab = Amiri({
  variable: "--font-arab",
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  display: "swap",
});

// Font Naskhi untuk teks Arab (dipakai setelah LPMQ Isep Misbah bila tersedia).
const naskhiArab = Noto_Naskh_Arabic({
  variable: "--font-naskhi",
  subsets: ["arabic"],
  weight: ["400", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Portal Akademik HARC-AI | Mahatma Academy",
  description:
    "Platform perangkat pembelajaran Kemendikdasmen & Kemenag serta e-learning interaktif untuk meningkatkan prestasi siswa.",
  applicationName: "HARC-AI",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "HARC-AI",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#275F3A",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${amiriArab.variable} ${naskhiArab.variable} h-full antialiased scroll-smooth`}
    >
      <body className="flex min-h-full flex-col font-sans bg-bg text-ink">
        <PwaBootstrap />
        <NotifikasiToast />
        <PenjagaOffline />
        {children}
      </body>
    </html>
  );
}
