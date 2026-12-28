'use strict';
const config=require('../studentLoanSourceMonitor.json');
const data=require('../studentLoanRates.json');
const {createHash}=require('node:crypto');
const active=Object.keys(data.years).sort().at(-1);
const rates=data.years[active], fee=data.fees.at(-1);
const sources=[...config.sources,
  {id:'rates',url:rates.source,match:'direct loans?',values:[rates.undergrad,rates.graduate,rates.plus],year:active},
  {id:'fees',url:data.feeSource,match:'loan fee',values:[fee.direct,fee.plus],year:fee.until.slice(0,4)}
];
const keyTerms=/student loans?|direct loans?|higher education|title iv|repayment|disburse|sequester|interest rates?|PLUS loan|educat.*(?:loan|aid)|loan (?:fees?|limits?|forgiveness)|OBBBA/i;
function normalize(html){
  return html.replace(/<(script|style|nav|footer|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|amp|#160);/gi,' ').replace(/\s+/g,' ').trim();
}
function signature(source,html){
  const text=normalize(html);
  if(text.length<150||/access denied|just a moment\.\.\.|captcha required/i.test(text.slice(0,300))) throw Error('Empty or blocked response');
  if(source.match&&!new RegExp(source.match,'i').test(text))throw Error('Expected text missing');
  if(source.year&&!text.includes(source.year))throw Error('Unexpected year');
  for(const rate of source.values||[]){
    const pct=[...text.matchAll(/(\d+(?:\.\d+)?)\s*%/g)].map(m=>+m[1]);
    if(!pct.includes(rate))throw Error('Published percentage missing or changed');
  }
  let relevant=text;
  if(source.kind==='register'){
    const docs=JSON.parse(html).results;
    if(!Array.isArray(docs)||!docs.length)throw Error('No federal notices');
    relevant=docs.map(d=>[d.document_number,d.type,d.title,d.abstract,d.effective_on].join(' ')).filter(v=>keyTerms.test(v)).sort().join('\n');
  }else if(source.kind){
    const raw=source.kind==='rss'?html.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi):html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi);
    if(!raw?.length)throw Error('Feed format changed');
    relevant=raw.map(row=>normalize(row.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')))
      .filter(v=>keyTerms.test(v)).sort().join('\n');
  }
  return createHash('sha256').update(relevant).digest('hex');
}
async function readSource(s){
  const res=await fetch(s.url,{signal:AbortSignal.timeout(12000),headers:{'User-Agent':'CheckMyPayments/26 (+https://www.checkmypayments.com/contact)'}});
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
  const baseline={...(previous.revision===config.revision?previous.baseline:{})};
  const results=await Promise.all(list.map(async s=>{
    try{
      const hash=signature(s,await read(s));
      baseline[s.id]??=hash;
      return {id:s.id,status:baseline[s.id]===hash?'ok':'review',url:s.url,hash};
    }catch(err){return {id:s.id,status:'failed',url:s.url,reason:err.message.slice(0,120)}}
  }));
  if(now.toISOString().slice(0,10)>=(Number(active)+1)+'-07-01'||now.toISOString().slice(0,10)>=fee.until)
    results.push({id:'expired-presets',status:'review',url:data.sourceUrl});
  const outstanding=results.filter(x=>x.status!=='ok');
  const pending=[...new Set([...(previous.revision===config.revision?previous.pending||[]:[]),
    ...outstanding.filter(r=>r.status==='review').map(r=>r.id)])].sort();
  const ok=!outstanding.length&&!pending.length;
  return {revision:config.revision,at:now.toISOString(),ok,baseline,results,pending,lastSuccess:ok?now.toISOString():previous.lastSuccess||null};
}
module.exports={scan,sources,signature};
if(require.main===module)scan().then(r=>{
  console.table(r.results.map(({id,status,reason,hash})=>({id,status,reason,hash})));
  console.log('One-time check. Production comparisons use the stored baseline.');
  if(!r.ok)process.exitCode=1;
});
