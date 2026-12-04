import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/contexts/auth-context";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#2563eb",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: "Paguyuban Perumahan Bukit Tentrem",
    template: "%s | Paguyuban Perumahan Bukit Tentrem",
  },
  description: "Sistem Manajemen Paguyuban Perumahan Bukit Tentrem - Kas, Jimpitan & Inventaris",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/logo-patrem.jpg",
    apple: "/logo-patrem.jpg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Paguyuban Bukit Tentrem",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
