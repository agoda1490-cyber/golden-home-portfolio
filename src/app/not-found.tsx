import Link from "next/link";

export default function NotFound() {
  return <main className="container section"><Link className="back-link" href="/">← العودة إلى الصفحة الرئيسية</Link><h1>الصفحة غير موجودة</h1><p className="muted">الرابط الذي فتحته غير متاح.</p><Link className="button" href="/">العودة للرئيسية</Link></main>;
}