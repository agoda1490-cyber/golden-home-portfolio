"use client";
import { useState } from "react";
type FrameProps={videoSrc:string;fallbackSrc?:string|null;alt:string;className?:string;priority?:boolean};
type VideoProps={src:string;poster?:string|null;title:string};
export function VideoFrameImage({fallbackSrc,alt,className}:FrameProps){if(!fallbackSrc)return null;return <img src={fallbackSrc} alt={alt} className={className} loading="lazy" decoding="async"/>;}
export function VideoWithFramePoster({src,poster,title}:VideoProps){
 const [attempt,setAttempt]=useState(0);const [failed,setFailed]=useState(false);
 return <div className="project-video-player"><video key={attempt} src={src} poster={poster||undefined} controls playsInline preload="metadata" aria-label={title} onError={()=>setFailed(true)} onLoadedData={()=>setFailed(false)}/>
 {failed&&<div className="project-video-error" role="alert"><span>تعذر تشغيل صيغة الفيديو على هذا المتصفح.</span><button type="button" onClick={()=>{setFailed(false);setAttempt(v=>v+1);}}>إعادة المحاولة</button></div>}</div>;
}
