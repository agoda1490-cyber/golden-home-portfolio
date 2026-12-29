"use client";
const POSTER_TIMEOUT_MS = 1800;
export async function extractVideoPoster(source: File | string): Promise<Blob> {
 const objectUrl=source instanceof File?URL.createObjectURL(source):null;
 const video=document.createElement("video"); video.muted=true; video.playsInline=true; video.preload="metadata";
 const work=new Promise<Blob>((resolve,reject)=>{
  let settled=false;
  const finish=(error?:Error,blob?:Blob)=>{if(settled)return;settled=true;video.pause();video.removeAttribute("src");video.load();if(objectUrl)URL.revokeObjectURL(objectUrl);if(error)reject(error);else if(blob)resolve(blob);else reject(new Error("No frame"));};
  video.onerror=()=>finish(new Error("Unsupported codec or unreadable video"));
  video.onloadeddata=()=>{try{if(!video.videoWidth||!video.videoHeight)throw new Error("No decoded frame");const canvas=document.createElement("canvas");const scale=Math.min(1,1600/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Canvas unavailable");ctx.drawImage(video,0,0,canvas.width,canvas.height);canvas.toBlob(blob=>{if(blob&&(blob.type==="image/webp"||blob.type==="image/jpeg"))finish(undefined,blob);else canvas.toBlob(jpeg=>jpeg?.type==="image/jpeg"?finish(undefined,jpeg):finish(new Error("Encoding failed")),"image/jpeg",0.88);},"image/webp",0.88);}catch(e){finish(e instanceof Error?e:new Error("Poster failed"));}};
  video.src=source instanceof File?objectUrl!:source;video.load();
 });
 let timer=0;try{return await Promise.race([work,new Promise<never>((_,reject)=>{timer=window.setTimeout(()=>reject(new Error("Poster timeout")),POSTER_TIMEOUT_MS);})]);}finally{window.clearTimeout(timer);video.pause();video.removeAttribute("src");video.load();if(objectUrl)URL.revokeObjectURL(objectUrl);}
}
