import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Amiri } from "next/font/google";
import "./globals.css";
import PwaBootstrap from "@/components/PwaBootstrap";
import NotifikasiToast from "@/components/NotifikasiToast";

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
      className={`${plusJakartaSans.variable} ${amiriArab.variable} h-full antialiased scroll-smooth`}
    >
      <body className="flex min-h-full flex-col font-sans bg-bg text-ink">
        <PwaBootstrap />
        <NotifikasiToast />
        {children}
      </body>
    </html>
  );
}
