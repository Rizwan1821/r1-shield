"use strict";
const rows=require("../fixtures/labelled.json"),engine=require("../web/engine.js");
const scores={};
for(const row of rows){
  const g=scores[row.lang] ||= {tp:0,fp:0,tn:0,fn:0,misses:[]};
  const flagged=engine.assess(row.text).items.length>0;
  const key=row.label==="risk"?(flagged?"tp":"fn"):(flagged?"fp":"tn");
  g[key]++;if(key==="fp"||key==="fn")g.misses.push({kind:key,text:row.text});
}
console.log(JSON.stringify(scores,null,2));
