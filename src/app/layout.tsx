import type { Metadata } from "next";
import "./globals.css";
import { VisitorTracker } from "@/components/visitor-tracker";
import { FloatingWhatsApp } from "@/components/floating-whatsapp";

const siteUrl = "https://golden-home-portfolio-live.vercel.app";
const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Golden Home",
  url: siteUrl,
  telephone: "+201092121548",
  areaServed: [
    { "@type": "City", name: "القاهرة" },
    { "@type": "AdministrativeArea", name: "الجيزة" },
  ],
  knowsAbout: ["التشطيبات الداخلية", "التشطيبات الخارجية", "الواجهات المعمارية", "أعمال اللاندسكيب"],
  description: "تنفيذ التشطيبات الداخلية والخارجية والواجهات المعمارية وأعمال اللاندسكيب في القاهرة والجيزة.",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Golden Home | تشطيبات وواجهات ولاندسكيب في القاهرة والجيزة",
    template: "%s | Golden Home",
  },
  description: "Golden Home لتنفيذ التشطيبات الداخلية والخارجية والواجهات المعمارية وأعمال اللاندسكيب في القاهرة والجيزة. تواصل معنا لمناقشة مشروعك.",
  keywords: ["تشطيبات في القاهرة", "تشطيبات في الجيزة", "تشطيب شقق", "تشطيبات داخلية", "واجهات معمارية", "لاندسكيب", "Golden Home"],
  applicationName: "Golden Home",
  creator: "Golden Home",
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
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }} />
        <VisitorTracker />
        <FloatingWhatsApp />
        {children}
      </body>
    </html>
  );
}
