const {test}=require("node:test"),a=require("node:assert/strict");
const E=require("../web/engine.js"),C=require("../web/strings.js");
const now=new Date("2026-11-28T12:00:00Z"),data={source:"Controlled example",date:"2026-11-15",domains:["listed.example"]};
test("English, Telugu and Hindi match across output languages",()=>{
  for(const text of ["Share your OTP","ఓటీపీ పంపండి","ओटीपी भेजें"]){
    const report=E.assess(text);a.equal(report.items[0].id,"otp");
    for(const lang of Object.keys(C))a.ok(E.summary(report,lang,C).includes(C[lang].rules.otp[0]));
  }
});
test("orthography and safety reminders",()=>{
  for(const msg of ["Do not share your OTP.","Never share your OTP.","ఓటీపీ పంపవద్దు","ओटीपी मत भेजें","No registration fee for this job","पैसे पाने के लिए यूपीआई पिन की जरूरत नहीं"])
    a.deepEqual(E.assess(msg).items,[]);
  a.equal(E.assess("never share OTP but send OTP").items.length,1);
  a.equal(E.assess("Share the ＯＴＰ").items[0].id,"otp");
});
test("two separate sentences do not combine unrelated keywords",()=>a.equal(E.assess("Your interview is tomorrow. The club has a processing fee.").items.length,0));
test("evidence location is a line number and does not retain original message",()=>{
  const report=E.assess("Hello\nsend the OTP 123456");
  a.deepEqual(report.items,[{id:"otp",line:2}]);
  a.ok(!JSON.stringify(report).includes("123456"));
});
test("only exact hosts are listed; paths and embedded credentials are never retained",()=>{
  const feed=E.list(data,now);
  const result=E.assess("https://user:private@listed.example/private?token=private https://sub.listed.example/x",feed,now);
  a.deepEqual(result.links.map(l=>l.status),["listed","unlisted"]);
  a.ok(!JSON.stringify(result).includes("private"));
});
test("stale lists, no list and zero matches never assert safety",()=>{
  a.equal(E.assess("https://listed.example").links[0].status,"unknown");
  a.equal(E.assess("https://listed.example",E.list({...data,date:"2025-01-01"},now),now).links[0].status,"stale");
  a.equal(E.assess("hello").level,"none");
});
test("reject future dates, malformed dates, lists and wildcard domains",()=>{
  for(const v of [{...data,date:"2027-01-01"},{...data,date:"2026-02-30"},{...data,domains:["*.example"]},{...data,domains:["bad..example"]},{...data,source:""}])a.throws(()=>E.list(v,now));
});
test("export omits sensitive text, hosts, and operator-provided source labels",()=>{
  const report=E.assess("send OTP 123456 https://listed.example/?name=SECRET",E.list(data,now),now);
  const out=E.summary(report,"te",C);for(const word of ["123456","listed.example","SECRET",data.source])a.ok(!out.includes(word));
  a.ok(out.includes("1930"));
});
test("character limit and domain list limit",()=>{
  for(const text of ["","  ","x".repeat(12001)])a.throws(()=>E.assess(text));
  a.throws(()=>E.list({...data,domains:Array(10001).fill("one.example")},now));
});
test("copy is complete for every supported language",()=>{
  for(const c of Object.values(C)){
    a.deepEqual(Object.keys(c).sort(),Object.keys(C.en).sort());
    a.deepEqual(Object.keys(c.rules).sort(),Object.keys(C.en.rules).sort());
  }
});
test("header comparison is local, conservative and excludes the body",()=>{
  const input="From: Person <private@sender.example>\r\nReply-To:\r\n user@other.example\r\n\r\nHello";
  const report=E.assess(input);
  a.deepEqual(report.items,[{id:"reply",line:2}]);
  a.ok(!JSON.stringify(report).includes("private"));
  for(const msg of ["From: x@one.example\nReply-To: Y@ONE.EXAMPLE",
    "From: x@one.example\n\nReply-To: y@else.example",
    "From: x@one.example\nReply-To: x@two.example, y@two.example",
    "From: x@one.example\nFrom: y@one.example\nReply-To: x@two.example"]){
    a.deepEqual(E.assess(msg).items,[]);
  }
});
test("link structure warnings omit secrets and preserve reputation uncertainty",()=>{
  const report=E.assess("https://name:private@other.example/path\nhttps://p\u0430y.example/");
  a.deepEqual(report.items,[{id:"userinfo",line:1},{id:"mixed",line:2}]);
  a.equal(report.links[0].status,"unknown");
  a.deepEqual(E.assess("https://δοκιμή.example/ https://one.example/path@foo").items,[]);
  for(const lang of Object.keys(C)){
    const summary=E.summary(report,lang,C);
    a.ok(!summary.includes("private")&&!summary.includes("other.example"));
    a.ok(summary.includes(C[lang].rules.mixed[0]));
  }
});

test("a full link preview must not hide a later exact list match",()=>{
  const preview=Array.from({length:20},(_,i)=>"https://site"+i+".example");
  const text=[...preview,"https://listed.example/private","https://listed.example/again"].join("\n");
  const result=E.assess(text,E.list(data,now),now);
  a.equal(result.links.length,20);
  a.deepEqual(result.items,[{id:"domain",line:21}]);
  a.equal(result.level,"review");
  a.ok(result.links.some(l=>l.host==="listed.example"&&l.status==="listed"&&l.line===21));
  a.ok(!JSON.stringify(result).includes("private"));
  const stale=E.list({...data,date:"2024-01-01"},now);
  for(const feed of [null,stale]){
    const report=E.assess(text,feed,now);
    a.deepEqual(report.items,[]);
    a.equal(report.links.length,20);
  }
});

test("independent review rejects overlap and reports only row numbers",()=>{
  const {evaluate}=require("../scripts/evaluate.js");
  const ordinary={lang:"en",label:"ordinary",text:"Synthetic reminder 42"};
  const risk={lang:"en",label:"risk",text:"Synthetic indirect request 43"};
  const result=evaluate([ordinary,risk],true);
  a.deepEqual(result.en.misses,[{kind:"fn",row:2}]);
  a.ok(!JSON.stringify(result).includes("Synthetic"));
  for(const rows of [[],[ordinary],[ordinary,{...risk,lang:"hi"}],
    [ordinary,{...risk,text:"  SHARE   the OTP "}],[ordinary,{...risk,text:ordinary.text}],
    [ordinary,{...risk,label:"unknown"}],[ordinary,{...risk,source:"extra"}]]){
    a.throws(()=>evaluate(rows,true));
  }
});
