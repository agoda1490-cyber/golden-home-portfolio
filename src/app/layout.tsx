import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Golden Home | تشطيبات وواجهات ولاندسكيب",
  description: "Golden Home - تنفيذ التشطيبات الداخلية والخارجية والواجهات وأعمال اللاندسكيب في القاهرة والجيزة."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}