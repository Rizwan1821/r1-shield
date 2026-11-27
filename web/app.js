"use strict";
const id=x=>document.getElementById(x),node=(tag,text,cls)=>Object.assign(document.createElement(tag),{textContent:text,className:cls||""});
const languageNames={eng:"English",tel:"తెలుగు",hin:"हिन्दी"};
const sources={otp:"https://www.rbi.org.in/scripts/FS_PressRelease.aspx?prid=53185",upi:"https://www.rbi.org.in/scripts/FS_PressRelease.aspx?prid=53185",kyc:"https://www.rbi.org.in/scripts/FS_PressRelease.aspx?prid=53185",job:"https://www.ncs.gov.in/"};
const key=location.hash.slice(1);
if(/^[\w-]{40,50}$/.test(key)){sessionStorage.setItem("r1s-auth",key);history.replaceState(null,"","/");}
let report=null,feed=null,generation=0,controller=null,langs=[],lang="en";
const c=()=>ShieldCopy[lang];
const msg=s=>{id("status").textContent=s;};
function resetResult(){report=null;id("assessment").hidden=true;id("assessment").textContent="";}
function updateLanguage(){
  lang=id("lang").value;document.documentElement.lang=lang;
  document.querySelectorAll("[data-word]").forEach(e=>{e.textContent=c()[e.dataset.word];});
  id("msg").placeholder=c().placeholder;
  id("feed-state").textContent=feed?c().loaded+" · "+feed.source+" · "+feed.date:"";
  id("ocr-lang").disabled=!langs.length;id("read").disabled=!langs.length;
  if(!langs.length){id("ocr-lang").textContent="";id("ocr-lang").append(node("option",c().unavailable));}
  if(report)render();msg("");
}
function render(){
  const area=id("assessment");area.hidden=false;area.textContent="";
  area.append(node("h2",c()[report.level]),node("p",c().uncertain));
  for(const item of report.items){
    const div=node("div","","item"),copy=c().rules[item.id];
    div.append(node("div",c().line+" "+item.line,"ref"),node("h3",copy[0]),node("p",copy[1]));
    if(sources[item.id]){const link=node("a",c().source+" · "+(item.id==="job"?"NCS":"RBI"));link.href=sources[item.id];link.target="_blank";link.rel="noopener noreferrer";div.append(link);}
    area.append(div);
  }
  if(report.links.length){area.append(node("h3",c().links));for(const link of report.links)area.append(node("p",link.host+" — "+c()[link.status]));}
  const b=node("button",c().download);b.onclick=()=>{
    const blob=new Blob([ShieldEngine.summary(report,lang,ShieldCopy)],{type:"text/plain;charset=utf-8"});
    const url=URL.createObjectURL(blob),a=node("a","");a.download="r1-shield-summary.txt";a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
  };area.append(b);
}
id("lang").onchange=updateLanguage;
id("check").onclick=()=>{try{report=ShieldEngine.assess(id("msg").value,feed);render();msg("");id("assessment").scrollIntoView({block:"nearest"});}catch{resetResult();msg(c().invalid);}};
id("msg").oninput=()=>{generation++;if(controller)controller.abort();resetResult();};
id("clear").onclick=()=>{
  generation++;if(controller)controller.abort();
  id("msg").value="";id("file").value="";id("feed").value="";feed=null;resetResult();id("feed-state").textContent="";
  id("msg").focus();msg(c().cleared);
};
id("feed").onchange=async()=>{
  const version=++generation;const f=id("feed").files[0];feed=null;id("feed-state").textContent="";resetResult();
  if(!f)return;
  try{if(f.size>524288)throw Error();const text=await f.text();if(version!==generation)return;
    feed=ShieldEngine.list(JSON.parse(text));id("feed-state").textContent=c().loaded+" · "+feed.source+" · "+feed.date;msg("");
  }catch{if(version===generation)msg(c().badList);}
};
async function gray(file){
  if(!file||file.size>3*1024*1024)throw Error("png");
  const header=new DataView(await file.slice(0,24).arrayBuffer());
  if(header.byteLength<24||header.getUint32(0)!==0x89504e47||header.getUint32(4)!==0x0d0a1a0a||header.getUint32(8)!==13||header.getUint32(12)!==0x49484452)throw Error("png");
  const w=header.getUint32(16),h=header.getUint32(20);
  if(!w||!h||w*h>4000000||Math.max(w,h)>6000)throw Error("png");
  const url=URL.createObjectURL(file),im=new Image();
  try{await new Promise((ok,no)=>{im.onload=ok;im.onerror=()=>no(Error("png"));im.src=url;});
    if(im.naturalWidth!==w||im.naturalHeight!==h)throw Error("png");
    const cv=document.createElement("canvas"),scale=Math.min(1,2000/Math.max(w,h));
    cv.width=Math.max(1,Math.round(w*scale));cv.height=Math.max(1,Math.round(h*scale));
    const ctx=cv.getContext("2d");ctx.fillStyle="white";ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(im,0,0,cv.width,cv.height);
    const src=ctx.getImageData(0,0,cv.width,cv.height).data,pixels=new Uint8Array(cv.width*cv.height);
    for(let i=0;i<pixels.length;i++)pixels[i]=(src[i*4]*77+src[i*4+1]*150+src[i*4+2]*29)>>8;
    return {pixels,width:cv.width,height:cv.height};
  }finally{URL.revokeObjectURL(url);}
}
id("read").onclick=async()=>{
  const version=++generation;controller=new AbortController();id("read").disabled=true;msg(c().busy);
  try{const pic=await gray(id("file").files[0]);if(generation!==version)return;
    const res=await fetch("/api/ocr",{method:"POST",signal:controller.signal,headers:{Authorization:"Bearer "+sessionStorage.getItem("r1s-auth"),"Content-Type":"application/octet-stream","X-Width":String(pic.width),"X-Height":String(pic.height),"X-Language":id("ocr-lang").value},body:pic.pixels});
    if(!res.ok)throw Error("ocr");const data=await res.json();if(version!==generation)return;
    resetResult();id("msg").value=data.text;msg(data.text?c().correct:c().empty);id("msg").focus();
  }catch(e){if(generation===version)msg(e.message==="png"?c().badImage:c().ocrError);}
  finally{id("read").disabled=!langs.length;}
};
updateLanguage();
(async()=>{try{const res=await fetch("/api/languages",{headers:{Authorization:"Bearer "+sessionStorage.getItem("r1s-auth")}});
 if(res.ok)langs=await res.json();}catch{}if(langs.length){id("ocr-lang").textContent="";for(const l of langs){const o=node("option",languageNames[l]);o.value=l;id("ocr-lang").append(o);}id("read").disabled=false;id("ocr-lang").disabled=false;}})();
