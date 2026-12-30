import type { Metadata } from "next";
import "./globals.css";
import { VisitorTracker } from "@/components/visitor-tracker";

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
        <a
          className="floating-whatsapp"
          href="https://wa.me/201092121548?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D8%8C%20%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%AE%D8%AF%D9%85%D8%A7%D8%AA%20Golden%20Home."
          target="_blank"
          rel="noopener noreferrer"
          aria-label="تواصل مع Golden Home عبر واتساب"
          title="تواصل معنا عبر واتساب"
        >
          <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
            <path d="M16.02 3.2A12.65 12.65 0 0 0 5.1 22.24L3.35 28.7l6.62-1.73A12.66 12.66 0 1 0 16.02 3.2Zm0 23.1c-1.98 0-3.92-.53-5.62-1.53l-.4-.24-3.94 1.03 1.05-3.84-.26-.42a10.4 10.4 0 1 1 9.17 5Zm5.72-7.79c-.31-.16-1.85-.91-2.14-1.01-.29-.1-.5-.16-.71.16-.21.31-.81 1.01-.99 1.22-.18.21-.36.23-.67.08-.31-.16-1.32-.49-2.51-1.55-.93-.83-1.56-1.86-1.74-2.17-.18-.31-.02-.48.14-.63.14-.14.31-.36.47-.54.16-.18.21-.31.31-.52.1-.21.05-.39-.03-.54-.08-.16-.71-1.71-.97-2.34-.26-.61-.52-.53-.71-.54l-.6-.01c-.21 0-.54.08-.83.39-.29.31-1.09 1.06-1.09 2.59s1.12 3 1.27 3.21c.16.21 2.2 3.36 5.33 4.71.74.32 1.32.51 1.77.65.74.23 1.41.2 1.94.12.59-.09 1.85-.76 2.11-1.5.26-.75.26-1.39.18-1.52-.08-.13-.29-.21-.6-.37Z"/>
          </svg>
          <span>تواصل معنا</span>
        </a>
        {children}
      </body>
    </html>
  );
}
