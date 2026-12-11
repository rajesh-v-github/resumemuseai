import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { ToastProvider } from "@/components/ui";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://resumemuseai.vercel.app"),
  title: {
    default: "ResumeMuseAI — Smart CV Crafter. Zero Cost",
    template: "%s · ResumeMuseAI",
  },
  description:
    "Create, enhance and download a professional, ATS-friendly resume in minutes. Upload an existing DOCX/ODT or start from scratch — no sign-up, privacy-first, PDF & DOCX export.",
  keywords: [
    "resume maker",
    "AI resume builder",
    "CV maker",
    "ATS resume",
    "free resume builder",
    "resume PDF DOCX",
  ],
  openGraph: {
    title: "ResumeMuseAI — Smart CV Crafter. Zero Cost",
    description:
      "Upload or build a resume, enhance it with AI, pick a professional template and download PDF/DOCX. No account required.",
    url: "https://resumemuseai.vercel.app",
    siteName: "ResumeMuseAI",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "ResumeMuseAI — Smart CV Crafter. Zero Cost",
    description:
      "Upload or build a resume, enhance it with AI, pick a professional template and download PDF/DOCX. No account required.",
  },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#6d28d9",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-white text-ink">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
