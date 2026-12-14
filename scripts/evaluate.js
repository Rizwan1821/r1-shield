"use strict";
const fs=require("node:fs");
const baseline=require("../fixtures/labelled.json");
const engine=require("../web/engine.js");

function key(text){
  return text.normalize("NFKC").toLowerCase().replace(/\s+/g," ").trim();
}

function evaluate(rows,independent=false){
  if(!Array.isArray(rows)||!rows.length)throw Error("Expected a non-empty array.");
  const seen=new Set(independent?baseline.map(row=>key(row.text)):[]);
  const scores={};
  for(const [index,row] of rows.entries()){
    const number=index+1;
    if(!row||Object.keys(row).sort().join(",")!=="label,lang,text"||
       !["en","te","hi"].includes(row.lang)||!["risk","ordinary"].includes(row.label)||
       typeof row.text!=="string"||!row.text.trim()||row.text.length>12000){
      throw Error("Invalid example at row "+number);
    }
    const normalized=key(row.text);
    if(seen.has(normalized))throw Error("Repeated or overlapping example at row "+number);
    seen.add(normalized);
    const g=scores[row.lang] ||= {tp:0,fp:0,tn:0,fn:0,misses:[]};
    const flagged=engine.assess(row.text).items.length>0;
    const kind=row.label==="risk"?(flagged?"tp":"fn"):(flagged?"fp":"tn");
    g[kind]++;
    if(kind==="fp"||kind==="fn")g.misses.push(independent?{kind,row:number}:{kind,text:row.text});
  }
  for(const [lang,g] of Object.entries(scores)){
    if(!g.tp&&!g.fn||!g.fp&&!g.tn)throw Error("Both labels required for "+lang);
  }
  return scores;
}

if(require.main===module){
  const path=process.argv[2];
  try{
    const rows=path?JSON.parse(fs.readFileSync(path,"utf8")):baseline;
    console.log(JSON.stringify(evaluate(rows,Boolean(path)),null,2));
  }catch(error){
    console.error(error instanceof SyntaxError||error.code?"Cannot read review JSON.":error.message);
    process.exitCode=1;
  }
}
module.exports={evaluate};
