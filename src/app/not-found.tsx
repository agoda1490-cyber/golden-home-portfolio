import Link from "next/link";

export default function NotFound() {
  return <main className="container section"><h1>الصفحة غير موجودة</h1><p className="muted">الرابط الذي فتحته غير متاح.</p><Link className="button" href="/">العودة للرئيسية</Link></main>;
}