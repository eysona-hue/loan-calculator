'use strict';
const {createHash}=require('node:crypto');
const digest=s=>createHash('sha256').update(s).digest('hex');
const terms=/student (?:loans?|debt|aid)|direct loans?|higher education|title iv|repayment|disburse|sequester|interest rates?|PLUS loan|educat[^.]{0,100}(?:loan|aid)|loan (?:fees?|limits?|forgiveness|cancellation|discharge)|OBBBA|income.driven|income.based|\b(?:PSLF|IBR|FFEL)\b/i;
function clean(value){
  return String(value??'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,' ')
    .replace(/&amp;/gi,'&').replace(/&(?:nbsp|#160);/gi,' ').replace(/&#0*39;|&apos;/gi,"'")
    .replace(/&quot;/gi,'"').replace(/\s+/g,' ').trim();
}
function officialLink(href,source){
  const u=new URL(href,source.url);
  if(u.protocol!=='https:'||u.hostname!==new URL(source.url).hostname||u.username||u.password)throw Error('Unexpected document link');
  u.hash='';return u.href;
}
function documents(source,body){
  const out=new Map();
  function add(id,title,href,details='',type=''){
    const text=clean(title),detail=clean(details);
    if(!text||!id||!href)throw Error('Missing document identity');
    if(!terms.test(text+' '+detail))return;
    const url=officialLink(href,source);
    const doc={id,title:text,url,type,hash:digest(JSON.stringify([text,detail,type,url]))};
    if(out.has(id)&&out.get(id).hash!==doc.hash)throw Error('Conflicting document identifiers');
    out.set(id,doc);
  }
  if(source.kind==='register'){
    const rows=JSON.parse(body).results;
    if(!Array.isArray(rows)||!rows.length)throw Error('No federal notices');
    for(const d of rows)add(d.document_number,d.title,d.html_url,[d.abstract,d.effective_on,d.publication_date].join(' '),d.type);
  }else if(source.kind==='rss'){
    const rows=body.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi);
    if(!rows?.length||rows.length!==(body.match(/<item\b/gi)||[]).length||!/<\/rss>/i.test(body))throw Error('Incomplete RSS feed');
    for(const row of rows){
      const tag=k=>clean(row.match(new RegExp('<'+k+'\\b[^>]*>([\\s\\S]*?)</'+k+'>','i'))?.[1]);
      add(tag('guid'),tag('title'),tag('link'));
    }
  }else{
    const anchors=[...body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
    let entries=0;
    for(const [,attrs,text] of anchors){
      const href=attrs.match(/\bhref=["']([^"']+)["']/i)?.[1];
      if(!href||!href.includes('/knowledge-center/')||!clean(text))continue;
      entries++;
      if(terms.test(clean(text)))add(clean(href).split('#')[0],text,clean(href));
    }
    if(!entries)throw Error('No knowledge center links');
  }
  return [...out.values()].sort((a,b)=>a.id.localeCompare(b.id));
}
function changes(source,old,current){
  const before=new Map(old.map(d=>[d.id,d])),after=new Map(current.map(d=>[d.id,d]));
  const result=[];
  for(const doc of current){
    const prior=before.get(doc.id);
    if(prior?.hash===doc.hash)continue;
    const critical=source.id==='laws'||(source.id==='register'&&/^Rule$/i.test(doc.type));
    // Limit automatic dismissal to a narrowly defined administrative headline.
    // Unknown subjects and edits to previously reviewed items always get a review.
    const recording=!prior&&source.id==='fsa-news'&&
      /^(?:\([^)]{1,25}\) )?(?:[A-Za-z]+ )?20\d\d Federal Student Aid Training Conference [–-] Session Recordings Now Available(?: \(Updated [^)]{1,24}\))?$/i.test(doc.title);
    result.push({...doc,action:prior?'updated':'added',level:critical?'critical':recording?'info':'review',
      ...(prior?{previousTitle:prior.title,previousHash:prior.hash}:{})});
  }
  for(const doc of old)if(!after.has(doc.id))result.push({...doc,action:'left feed',level:'info'});
  return result;
}
module.exports={documents,changes,digest};
