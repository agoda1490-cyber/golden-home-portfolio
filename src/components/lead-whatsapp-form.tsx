"use client";

import { useState, type FormEvent } from "react";

type Props = { whatsappUrl: string };

export function LeadWhatsAppForm({ whatsappUrl }: Props) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [service, setService] = useState("التشطيبات الداخلية");
  const [area, setArea] = useState("");
  const [details, setDetails] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = [
      "مرحبًا Golden Home، أرغب في الاستفسار عن تنفيذ مشروع.",
      `الاسم: ${name.trim()}`,
      `رقم الهاتف: ${phone.trim()}`,
      `نوع الخدمة: ${service}`,
      area.trim() ? `المنطقة: ${area.trim()}` : "",
      details.trim() ? `تفاصيل المشروع: ${details.trim()}` : "",
    ].filter(Boolean).join("\n");
    const destination = new URL(whatsappUrl);
    destination.searchParams.set("text", message);
    window.open(destination.toString(), "_blank", "noopener,noreferrer");
  }

  return (
    <form className="lead-form" onSubmit={submit}>
      <label>الاسم
        <input value={name} onChange={(event) => setName(event.target.value)} name="name" autoComplete="name" placeholder="اكتب اسمك" required maxLength={80}/>
      </label>
      <label>رقم الهاتف
        <input value={phone} onChange={(event) => setPhone(event.target.value)} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="01xxxxxxxxx" required maxLength={25}/>
      </label>
      <label>الخدمة المطلوبة
        <select value={service} onChange={(event) => setService(event.target.value)} name="service">
          <option>التشطيبات الداخلية</option>
          <option>الواجهات الخارجية</option>
          <option>اللاندسكيب</option>
          <option>أعمال أخرى</option>
        </select>
      </label>
      <label>المنطقة (اختياري)
        <input value={area} onChange={(event) => setArea(event.target.value)} name="area" placeholder="مثال: التجمع الخامس" maxLength={100}/>
      </label>
      <label>نبذة عن المشروع (اختياري)
        <textarea value={details} onChange={(event) => setDetails(event.target.value)} name="details" placeholder="مساحة المشروع أو تفاصيل تساعدنا نفهم طلبك" maxLength={700}/>
      </label>
      <button type="submit">إرسال الطلب عبر واتساب <span className="cta-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span></button>
      <small>لن يتم تخزين بياناتك في الموقع؛ سيتم فتح واتساب برسالة جاهزة يمكنك مراجعتها وإرسالها بنفسك.</small>
    </form>
  );
}
