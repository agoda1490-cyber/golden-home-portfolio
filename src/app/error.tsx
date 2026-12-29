"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="container section" role="alert"><Link className="back-link" href="/">← العودة إلى الصفحة الرئيسية</Link><h1>حدث خطأ غير متوقع</h1><p className="muted">لم نتمكن من إكمال الطلب. حاول مرة أخرى.</p><button className="button" onClick={() => reset()}>إعادة المحاولة</button></main>;
}