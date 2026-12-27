const seed = {
  name: "Golden Home",
  phone: "01092121548",
  wa: "https://wa.me/201092121548",
  areas: "القاهرة والجيزة",
  about: "نحوّل المساحات إلى أماكن عملية وأنيقة بتنفيذ دقيق واهتمام بكل تفصيلة.",
  services: ["التشطيبات الداخلية", "الواجهات الخارجية", "أعمال اللاندسكيب"],
  projects: []
};
const esc = (v = "") => String(v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const css = `*{box-sizing:border-box}body{margin:0;background:#0b1424;color:#f5f6f8;font:16px Arial,Tahoma,sans-serif;direction:rtl}main{max-width:1100px;margin:auto;padding:28px 20px}.gold{color:#c7a66a}.muted{color:#bac3d0;line-height:2}.btn,button{display:inline-block;background:#c7a66a;color:#101827;padding:12px 20px;border:0;text-decoration:none;cursor:pointer;font-weight:bold;border-radius:3px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px}.card{background:#111e32;padding:18px;border:1px solid #ffffff20;border-radius:5px}header{padding:16px 0;border-bottom:1px solid #ffffff20}h1{font-size:clamp(34px,6vw,64px);line-height:1.35;margin:60px 0 12px}h2{margin-top:56px}.hero{padding-bottom:35px}.project img{width:100%;height:190px;object-fit:cover;border-radius:3px}input,textarea{display:block;width:100%;padding:12px;margin:9px 0 16px;background:#101c2e;color:white;border:1px solid #667085;border-radius:3px}label{display:block;color:#bac3d0}footer{margin-top:60px;padding:25px 0;border-top:1px solid #ffffff20;color:#bac3d0}`;
const page = (title, body) => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0b1424"><title>${esc(title)}</title><style>${css}</style></head><body><main>${body}</main></body></html>`;
function home(d) {
  const services = (d.services || []).map(x => `<article class="card"><h3 class="gold">${esc(x)}</h3><p class="muted">تنفيذ باهتمام بالتفاصيل وجودة الخامات.</p></article>`).join("");
  const projects = (d.projects || []).map(p => `<article class="card project">${p.image ? `<img loading="lazy" src="${esc(p.image)}" alt="${esc(p.title)}">` : ""}<h3>${esc(p.title)}</h3><p class="muted">${esc(p.desc)}</p>${p.video ? `<a class="gold" href="${esc(p.video)}" target="_blank" rel="noopener">مشاهدة الفيديو</a>` : ""}</article>`).join("");
  return page(d.name, `<header><b>GOLDEN <span class="gold">HOME</span></b><span class="muted"> | ${esc(d.areas)}</span></header><section class="hero"><h1>نصنع التفاصيل<br><span class="gold">التي تصنع الفرق.</span></h1><p class="muted">${esc(d.about)}</p><a class="btn" href="${esc(d.wa)}" target="_blank" rel="noopener">تواصل معنا عبر واتساب</a></section><h2>خدماتنا</h2><div class="grid">${services}</div><h2>سابقة الأعمال</h2>${projects ? `<div class="grid">${projects}</div>` : '<p class="muted">سيتم إضافة صور ومشروعات Golden Home الفعلية قريبًا.</p>'}<footer>للتواصل: <a class="gold" href="tel:${esc(d.phone)}">${esc(d.phone)}</a> · ${esc(d.areas)}</footer>`);
}
function admin() {
  return page("إدارة الموقع - Golden Home", `<h1>إدارة <span class="gold">Golden Home</span></h1><section id="login"><label>كلمة مرور الإدارة</label><input id="pw" type="password" autocomplete="current-password"><button onclick="login()">دخول</button></section><section id="panel" hidden><h2>بيانات الموقع</h2><label>نبذة عن الشركة</label><textarea id="about" rows="4"></textarea><label>مناطق العمل</label><input id="areas"><h2>إضافة مشروع</h2><label>اسم المشروع</label><input id="title"><label>الوصف</label><textarea id="desc" rows="3"></textarea><label>رابط صورة HTTPS</label><input id="image" type="url" placeholder="https://..."><label>رابط فيديو (اختياري)</label><input id="video" type="url" placeholder="https://youtube.com/..."><button onclick="add()">إضافة المشروع</button><div id="list"></div><button onclick="save()">حفظ التغييرات</button></section><p id="msg" class="muted"></p><script>
let data;
async function api(url,method="GET",body){const r=await fetch(url,{method,headers:{"content-type":"application/json"},body:body?JSON.stringify(body):undefined});const j=await r.json();if(!r.ok)throw Error(j.error||"حدث خطأ");return j}
async function login(){try{await api("/api/login","POST",{password:document.getElementById("pw").value});data=await api("/api/site");document.getElementById("login").hidden=true;document.getElementById("panel").hidden=false;document.getElementById("about").value=data.about||"";document.getElementById("areas").value=data.areas||"";draw();msg.textContent="تم تسجيل الدخول"}catch(e){msg.textContent=e.message}}
function draw(){list.innerHTML=(data.projects||[]).map((p,i)=>"<article class='card'><b>"+safe(p.title)+"</b> <button onclick='del("+i+")'>حذف</button></article>").join("")}
function safe(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function add(){const t=title.value.trim();if(!t){msg.textContent="اكتب اسم المشروع أولاً";return}data.projects.push({title:t,desc:desc.value,image:image.value,video:video.value});title.value=desc.value=image.value=video.value="";draw()}
function del(i){data.projects.splice(i,1);draw()}
async function save(){try{data.about=about.value;data.areas=areas.value;await api("/api/admin/site","PUT",data);msg.textContent="تم حفظ التغييرات بنجاح"}catch(e){msg.textContent=e.message}}
</script>`);
}
const json = (obj, status=200, headers={}) => new Response(JSON.stringify(obj),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
async function signature(secret){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const bytes=new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode("golden-home-admin")));return btoa(String.fromCharCode(...bytes));}
export default { async fetch(request,env) {
  const url=new URL(request.url),path=url.pathname;
  const data=await env.GOLDEN_HOME_DATA.get("site","json")||seed;
  if(path==="/"&&request.method==="GET")return new Response(home(data),{headers:{"content-type":"text/html; charset=utf-8"}});
  if(path==="/admin"&&request.method==="GET")return new Response(admin(),{headers:{"content-type":"text/html; charset=utf-8"}});
  if(path==="/api/site"&&request.method==="GET")return json(data);
  if(path==="/api/login"&&request.method==="POST"){
    if(!env.ADMIN_PASSWORD)return json({error:"إعداد كلمة مرور الإدارة غير مكتمل"},503);
    const body=await request.json().catch(()=>({}));
    if(body.password!==env.ADMIN_PASSWORD)return json({error:"كلمة المرور غير صحيحة"},401);
    return new Response("{}",{headers:{"content-type":"application/json","set-cookie":"gh="+await signature(env.ADMIN_PASSWORD)+"; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=43200"}});
  }
  if(path==="/api/admin/site"&&request.method==="PUT"){
    if(!env.ADMIN_PASSWORD)return json({error:"إعداد كلمة مرور الإدارة غير مكتمل"},503);
    const cookie=request.headers.get("Cookie")||"";
    if(!cookie.includes("gh="+await signature(env.ADMIN_PASSWORD)))return json({error:"غير مصرح"},401);
    const body=await request.json().catch(()=>null);
    if(!body||typeof body!=="object")return json({error:"بيانات غير صالحة"},400);
    const updated={...data,about:String(body.about||"").slice(0,3000),areas:String(body.areas||"").slice(0,200),projects:Array.isArray(body.projects)?body.projects.slice(0,40).map(p=>({title:String(p.title||"").slice(0,120),desc:String(p.desc||"").slice(0,1000),image:String(p.image||"").slice(0,2000),video:String(p.video||"").slice(0,2000)})):[]};
    await env.GOLDEN_HOME_DATA.put("site",JSON.stringify(updated));
    return json({ok:true});
  }
  return json({error:"غير موجود"},404);
}};
