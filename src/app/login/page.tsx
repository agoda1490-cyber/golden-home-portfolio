import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const params = await searchParams;
  const next = params.next && params.next.startsWith("/") && !params.next.startsWith("//") ? params.next : "/";
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) return <main className="container section"><h1>أنت مسجل الدخول بالفعل</h1><Link className="button" href="/admin">لوحة الإدارة</Link></main>;
  return <main className="container section"><Link className="back-link" href="/">← العودة إلى الصفحة الرئيسية</Link><h1>تسجيل الدخول</h1><p className="muted">سجّل الدخول بحساب الإدارة المصرّح به.</p>{params.error ? <p className="error">تعذر تسجيل الدخول. حاول مرة أخرى.</p> : null}
    <form className="form" action="/auth/sign-in" method="post"><input name="email" type="email" placeholder="البريد الإلكتروني" required/><input name="password" type="password" placeholder="كلمة المرور" required/><input type="hidden" name="next" value={next}/><button className="button" type="submit">دخول</button></form>
    <p className="muted">لا يوجد إنشاء حساب عام. أضف حساب الإدارة من لوحة Supabase.</p></main>;
}