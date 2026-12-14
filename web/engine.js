"use strict";
// No I/O: same function runs in the browser and the Node fixture suite.
const ShieldEngine=(()=>{
  const terms={
    credential:["otp","one time password","one-time password","ओटीपी","ఓటీపీ","ఓటిపి","ఓటీపీని","ఓటీపీ పంప"],
    ask:["send","share","tell","forward","provide","भेज","बताएं","बताइए","साझा","పంప","చెప్ప","షేర్"],
    receive:["receive","receiving","refund","credit your","रिफंड","प्राप्त","पाने","वापस","పొంద","రిఫండ్","స్వీకరించ"],
    pin:["upi pin","upi-pin","यूपीआई पिन","यूपीआइ पिन","యూపీఐ పిన్","యుపిఐ పిన్"],
    job:["job","interview","internship","recruit","नौकरी","इंटरव्यू","इंटर्नशिप","ఉద్యోగ","ఇంటర్వ్యూ","ఇంటర్న్‌షిప్","ఇంటర్న్షిప్"],
    fee:["pay a fee","processing fee","registration fee","deposit first","फीस जमा","रजिस्ट्रेशन फीस","शुल्क जमा","फीस दें","ఫీజు చెల్లి","రిజిస్ట్రేషన్ ఫీజు","డిపాజిట్ చెల్లి"],
    identity:["kyc","केवाईसी","కేవైసీ","కేవైసి"],
    threat:["block","suspend","बंद","ब्लॉक","निलंबित","బ్లాక్","నిలిపి"],
    action:["click","open link","update now","क्लिक","लिंक खोल","अभी अपडेट","క్లిక్","లింక్ తెర","వెంటనే అప్‌డేట్","అప్డేట్"],
  };
  const notice=[
    {id:"otp", patterns:[/do not (?:ever )?(?:share|send|tell)/,/never (?:share|send|tell)/,/don't (?:share|send|tell)/,/मत (?:भेज|बत)/,/(?:साझा|शेयर|शेयरिंग) (?:न करें|मत करें)/,/न (?:भेजें|बताएं)/,/పంపవద్దు|చెప్పవద్దు|షేర్ చేయవద్దు|పంచుకోవద్దు/]},
    {id:"upi",patterns:[/never (?:enter|share)|do(?: not|n't) (?:enter|share)|no (?:upi )?pin (?:is )?(?:needed|required)/,/पिन (?:की )?(?:जरूरत नहीं|ज़रूरत नहीं)|पिन (?:न डालें|मत डालें)/,/పిన్ (?:అవసరం లేదు|నమోదు చేయవద్దు)/]},
    {id:"job",patterns:[/no (?:registration |processing )?fee|never pay|do not pay|don't pay|no need to pay/,/कोई (?:रजिस्ट्रेशन )?(?:फीस|शुल्क) नहीं|फीस (?:मत दें|न दें)/,/ఫీజు (?:లేదు|చెల్లించవద్దు|అవసరం లేదు)/]},
    {id:"kyc",patterns:[/never click|do not click|don't click|क्लिक न करें|క్లిక్ చేయవద్దు/]}
  ];
  const specs=[["otp",["credential","ask"]],["upi",["receive","pin"]],["job",["job","fee"]],["kyc",["identity","threat","action"]]];
  const word=s=>s.normalize("NFKC").toLowerCase().replace(/[\u200b-\u200d\ufeff]/g,"").replace(/[’‘]/g,"'").replace(/\s+/g," ").trim();
  function match(line,term){
    const s=word(term),ix=line.indexOf(s);
    if(!/^[a-z -]+$/.test(s))return ix>=0;
    // English stems are accepted only after a token boundary.
    return new RegExp("\\b"+s+(["recruit","block","suspend"].includes(s)?"":"\\b"),"i").test(line);
  }
  function normalizeDomain(input){
    if(typeof input!=="string"||input.length>253||!/^[a-z0-9.-]+$/i.test(input))return null;
    const host=input.toLowerCase().replace(/\.$/,"");
    if(!host.includes(".")||host.split(".").some(l=>!l||l.length>63||!(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(l))))return null;
    return host;
  }
  function list(data,now=new Date()){
    if(!data||typeof data.source!=="string"||!data.source.trim()||data.source.length>100||!Array.isArray(data.domains)||data.domains.length>10000)throw Error("list");
    if(typeof data.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(data.date))throw Error("list");
    const date=new Date(data.date+"T00:00:00Z");
    if(!Number.isFinite(date.valueOf())||date.toISOString().slice(0,10)!==data.date||date>now)throw Error("list");
    const values=data.domains.map(normalizeDomain);if(values.includes(null))throw Error("list");
    return {source:data.source.trim(),date:data.date,domains:new Set(values)};
  }
  // Compare only simple, unambiguous mailbox headers in the initial block.
  function replyMismatch(lines){
    const fields=[];
    for(const [i,line] of lines.entries()){
      if(!line.trim())break;
      if(/^[ \t]/.test(line)&&fields.length){fields[fields.length-1].value+=" "+line.trim();continue;}
      const pair=/^([A-Za-z0-9-]{1,60}):[ \t]*(.*)$/.exec(line);
      if(!pair)return null;
      fields.push({key:pair[1].toLowerCase(),value:pair[2],line:i+1});
    }
    function mailbox(key){
      const hits=fields.filter(f=>f.key===key);
      if(hits.length!==1)return null;
      const value=hits[0].value.trim();
      const angle=/^[^<>@,]*<([^<>]+)>$/.exec(value);
      const address=/^[^@<>,\s]+@([A-Za-z0-9.-]+)$/.exec(angle?angle[1]:value);
      return address?{domain:normalizeDomain(address[1]),line:hits[0].line}:null;
    }
    const from=mailbox("from"),reply=mailbox("reply-to");
    return from?.domain&&reply?.domain&&from.domain!==reply.domain?reply.line:null;
  }
  function mixedHost(raw){
    const authority=raw.replace(/^https?:\/\//i,"").split(/[\/\\?#]/,1)[0];
    const name=authority.slice(authority.lastIndexOf("@")+1).split(":")[0];
    return name.split(/[.\u3002\uff0e\uff61]/).some(part=>
      /\p{Script=Latin}/u.test(part)&&/[\p{Script=Cyrillic}\p{Script=Greek}]/u.test(part));
  }

  function assess(text,feed=null,now=new Date()){
    if(typeof text!=="string"||text.length>12000||!text.trim())throw Error("text");
    const items=[],lines=text.split(/\r\n?|\n/),found=new Set(),links=[];
    function warn(id,line){
      if(!found.has(id)){items.push({id,line});found.add(id);}
    }
    const stale=feed&&(now-new Date(feed.date+"T00:00:00Z"))>30*864e5;
    const mismatch=replyMismatch(lines);
    if(mismatch)warn("reply",mismatch);
    for(const [index,raw] of lines.entries()){
      const clauses=raw.split(/[!?;।|]|\.(?:\s+|$)|,\s*(?:but|however)\s+|\s+(?:but|लेकिन|కానీ)\s+/i);
      for(const part of clauses){
        const line=word(part);
        for(const [id,groups] of specs){
          if(found.has(id)||!groups.every(g=>terms[g].some(term=>match(line,term))))continue;
          if(notice.find(n=>n.id===id).patterns.some(r=>r.test(line)))continue;
          items.push({id,line:index+1});found.add(id);
        }
      }
      for(const m of raw.matchAll(/https?:\/\/[^\s<>"']{1,2048}/gi)){
        try{
          const candidate=m[0].replace(/[),.;!?]+$/,"");
          const url=new URL(candidate);
          if(url.username||url.password)warn("userinfo",index+1);
          if(mixedHost(candidate))warn("mixed",index+1);
          const host=normalizeDomain(url.hostname);
          if(!host)continue;
          const status=!feed?"unknown":stale?"stale":feed.domains.has(host)?"listed":"unlisted";
          // Keep checking even when the display is full. Prefer listed hosts
          // over unlisted ones while preserving the first occurrence of each.
          if(status==="listed")warn("domain",index+1);
          if(links.some(l=>l.host===host))continue;
          if(links.length===20){
            if(status!=="listed")continue;
            const replace=links.map(l=>l.status).lastIndexOf("unlisted");
            if(replace<0)continue;
            links.splice(replace,1);
          }
          links.push({host,status,line:index+1});
        }catch{/* An invalid candidate has no trustworthy hostname. */}
      }
    }
    return {items,links,level:items.length?"review":"none",feed:feed?{source:feed.source,date:feed.date}:null};
  }
  function summary(report,lang,copy) {
    const c=copy[lang];
    return ["R1 Shield · "+c.result,c[report.level],...report.items.map(r=>c.rules[r.id][0]+" · "+c.line+" "+r.line+"\n"+c.rules[r.id][1]),c.uncertain,c.report+" 1930 · https://cybercrime.gov.in/"].join("\n\n");
  }
  return {assess,list,summary,normalizeDomain};
})();
if(typeof module!=="undefined")module.exports=ShieldEngine;
