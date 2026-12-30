'use strict';
const config=require('../studentLoanSourceMonitor.json');
const data=require('../studentLoanRates.json');
const {documents,changes,digest}=require('./source-documents');
const active=Object.keys(data.years).sort().at(-1);
const rates=data.years[active], fee=data.fees.at(-1);
const sources=[...config.sources,
  {id:'rates',url:rates.source,match:'direct loans?',values:[rates.undergrad,rates.graduate,rates.plus],year:active},
  {id:'fees',url:data.feeSource,match:'loan fee',values:[fee.direct,fee.plus],year:fee.until.slice(0,4)}
];
function normalize(html){
  return html.replace(/<(script|style|nav|footer|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|amp|#160);/gi,' ').replace(/\s+/g,' ').trim();
}
function inspect(source,html){
  const text=normalize(html);
  if(text.length<150||/access denied|just a moment\.\.\.|captcha required/i.test(text.slice(0,300))) throw Error('Empty or blocked response');
  if(source.match&&!new RegExp(source.match,'i').test(text))throw Error('Expected text missing');
  if(source.year&&!text.includes(source.year))throw Error('Unexpected year');
  for(const rate of source.values||[]){
    const pct=[...text.matchAll(/(\d+(?:\.\d+)?)\s*%/g)].map(m=>+m[1]);
    if(!pct.includes(rate))throw Object.assign(Error('Published percentage missing or changed'),{material:true});
  }
  if(!source.kind)return {hash:digest(text)};
  const items=documents(source,html);
  return {items,hash:digest(JSON.stringify(items.map(d=>[d.id,d.hash])))};
}
function signature(source,html){return inspect(source,html).hash}
async function readSource(s){
  for(let attempt=1;;attempt++){
    try{return await download(s)}
    catch(e){
      if(attempt===3||!/^(?:HTTP (?:408|429|5[0-9]{2})|fetch failed|.*timeout|terminated)/i.test(e.message))throw e;
      await new Promise(resolve=>setTimeout(resolve,attempt*1200+Math.random()*500));
    }
  }
}
async function download(s){
  const res=await fetch(s.url,{signal:AbortSignal.timeout(12000),headers:{'User-Agent':'CheckMyPayments/28 (+https://www.checkmypayments.com/contact)'}});
  if(!res.ok)throw Error('HTTP '+res.status);
  const url=new URL(res.url);
  if(url.protocol!=='https:'||!url.hostname.endsWith('.gov'))throw Error('Unexpected redirect');
  let size=0,parts=[];
  for await(const chunk of res.body){
    size+=chunk.length;
    if(size>12000000) throw Error('Document too large');
    parts.push(chunk);
  }
  return Buffer.concat(parts).toString('utf8');
}
async function scan(previous={},read=readSource,list=sources,now=new Date()){
  const prior=previous.revision===config.revision?previous:{};
  const baseline={...prior.baseline},reviewed={...prior.documents};
  const pending=new Map((prior.pending||[]).map(id=>[id,prior.levels?.[id]||'review']));
  const results=await Promise.all(list.map(async s=>{
    const base={id:s.id,url:s.url};
    try{
      const {hash,items}=inspect(s,await read(s));
      baseline[s.id]??=hash;
      if(items){
        reviewed[s.id]??=items;
        const diff=changes(s,reviewed[s.id],items);
        const level=['critical','review','info'].find(l=>diff.some(d=>d.level===l))||'ok';
        return {...base,status:level,hash,changes:diff};
      }
      const changed=baseline[s.id]!==hash;
      return {...base,hash,status:changed?'critical':'ok',...(changed?{reason:'Document differs from reviewed copy',before:baseline[s.id]}:{})};
    }catch(err){
      return {...base,status:err.material?'critical':'failed',reason:err.message.slice(0,120)};
    }
  }));
  const today=now.toISOString().slice(0,10);
  if(today>=(Number(active)+1)+'-07-01'||today>=fee.until)
    results.push({id:'expired-presets',status:'critical',url:data.sourceUrl,reason:'Current rate or fee coverage expired'});
  for(const x of results){
    if(x.status==='critical'||(x.status==='review'&&!pending.has(x.id)))pending.set(x.id,x.status);
  }
  const level=results.some(x=>x.status==='failed')||[...pending.values()].includes('critical')?'critical':
    pending.size?'review':results.some(x=>x.status==='info')?'info':'ok';
  const ok=level==='ok'||level==='info';
  return {revision:config.revision,at:now.toISOString(),ok,level,baseline,documents:reviewed,results,
    levels:Object.fromEntries(pending),pending:[...pending.keys()].sort(),lastSuccess:ok?now.toISOString():prior.lastSuccess||null};
}
module.exports={scan,sources,signature,inspect,readSource};
if(require.main===module)require('./verify-sources').main().catch(e=>{console.error(e.message);process.exitCode=1});
