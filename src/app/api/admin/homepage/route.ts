import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const textKeys = ["heroTitle","heroAccent","heroEyebrow","heroNote","introTitle","introAccent","introText","designsTitle","designsAccent","designsIntro","loungeTitle","loungeText","bedroomTitle","bedroomText","kitchenTitle","kitchenText"] as const;
const imageKeys = ["heroImage","loungeImage","bedroomImage","kitchenImage"] as const;
const boolKeys = ["showHero","showIntro","showDesigns"] as const;

export async function POST(request: Request) {
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"انتهت جلسة الدخول."},{status:401});
 const {data:admin}=await supabase.rpc("is_admin");
 if(!admin)return NextResponse.json({error:"غير مصرح."},{status:403});
 let body:unknown;try{body=await request.json();}catch{return NextResponse.json({error:"طلب غير صالح."},{status:400});}
 if(!body||typeof body!=="object"||!("content" in body)||!body.content||typeof body.content!=="object")return NextResponse.json({error:"بيانات غير صالحة."},{status:400});
 const raw=(body as {content:Record<string,unknown>}).content;
 const content:Record<string,string|boolean>={};
 for(const key of textKeys){const value=raw[key];if(typeof value!=="string"||value.length>3000)return NextResponse.json({error:"أحد النصوص غير صالح أو طويل جدًا."},{status:400});content[key]=value;}
 for(const key of imageKeys){const value=raw[key];if(typeof value!=="string"||value.length>300)return NextResponse.json({error:"مسار صورة غير صالح."},{status:400});if(value&&!value.startsWith(user.id+"/"))return NextResponse.json({error:"مسار الصورة لا يخص حسابك."},{status:403});content[key]=value;}
 for(const key of boolKeys){if(typeof raw[key]!=="boolean")return NextResponse.json({error:"إعداد ظهور قسم غير صالح."},{status:400});content[key]=raw[key] as boolean;}
 const {data:previous}=await supabase.from("site_settings").select("page_content").eq("id",1).maybeSingle();
 const {data:updated,error}=await supabase.from("site_settings").update({page_content:content}).eq("id",1).select("id").maybeSingle();
 if(error){console.error("Homepage content save failed",error);return NextResponse.json({error:"تعذر حفظ المحتوى في قاعدة البيانات."},{status:500});}
 if(!updated){console.error("Homepage content save matched no row; check site_settings RLS and id=1.");return NextResponse.json({error:"لم يتم تحديث إعدادات الموقع. تحقق من صلاحيات الجدول ووجود سجل الإعدادات."},{status:500});}
 const previousContent=previous?.page_content && typeof previous.page_content==="object" ? previous.page_content as Record<string,unknown> : {};
 const newPaths=new Set(imageKeys.map(key=>String(content[key]??"")).filter(Boolean));
 const oldPaths=imageKeys.map(key=>previousContent[key]).filter((path):path is string=>typeof path==="string"&&path.startsWith(user.id+"/")&&!newPaths.has(path));
 if(oldPaths.length) await supabase.storage.from("project-media").remove(oldPaths);
 revalidatePath("/");revalidatePath("/admin");
 return NextResponse.json({success:true});
}
