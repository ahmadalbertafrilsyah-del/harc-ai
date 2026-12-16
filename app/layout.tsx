import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, IBM_Plex_Mono, Amiri } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import PwaBootstrap from "@/components/PwaBootstrap";
import NotifikasiToast from "@/components/NotifikasiToast";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-ljk-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ljk-mono",
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
});

const amiriArab = Amiri({
  variable: "--font-arab",
  subsets: ["arabic", "latin"],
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
    icon: "/icon.png",
    apple: "/logo.png",
  },
};

/* Warna bilah status ponsel ikut tema, agar terasa seperti aplikasi. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#15171C" },
    { media: "(prefers-color-scheme: dark)", color: "#15171C" },
  ],
};

/* Dijalankan sebelum halaman digambar, sehingga tema tersimpan langsung
   terpasang dan tidak ada kedipan putih di mode gelap. */
const BOOTSTRAP_TEMA = `
(function(){try{
  var k=localStorage.getItem('harc-theme');
  var t=(k==='dark'||k==='light')?k:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  document.documentElement.dataset.theme=t;
  document.documentElement.style.colorScheme=t;
}catch(e){
  document.documentElement.dataset.theme='light';
}})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${ibmPlexMono.variable} ${amiriArab.variable} h-full antialiased scroll-smooth`}
    >
      <body className="flex min-h-full flex-col font-sans">
        <Script id="harc-theme-bootstrap" strategy="beforeInteractive">
          {BOOTSTRAP_TEMA}
        </Script>
        <PwaBootstrap />
        <NotifikasiToast />
        {children}
      </body>
    </html>
  );
}
