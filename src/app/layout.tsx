import type { Metadata } from "next";
import "./globals.css";
import { VisitorTracker } from "@/components/visitor-tracker";

const siteUrl = "https://golden-home-portfolio-live.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Golden Home | تشطيبات وواجهات ولاندسكيب في القاهرة والجيزة",
    template: "%s | Golden Home",
  },
  description: "Golden Home لتنفيذ التشطيبات الداخلية والخارجية والواجهات المعمارية وأعمال اللاندسكيب في القاهرة والجيزة. تواصل معنا لمناقشة مشروعك.",
  applicationName: "Golden Home",
  category: "construction",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ar_EG",
    url: siteUrl,
    siteName: "Golden Home",
    title: "Golden Home | تشطيبات وواجهات ولاندسكيب",
    description: "تصميم وتنفيذ وتشطيب في القاهرة والجيزة. ابدأ مناقشة مشروعك مع Golden Home.",
  },
  twitter: {
    card: "summary",
    title: "Golden Home | تشطيبات وواجهات ولاندسكيب",
    description: "تصميم وتنفيذ وتشطيب في القاهرة والجيزة.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body><VisitorTracker />{children}</body></html>;
}