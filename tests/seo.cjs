// Run after npm run build with npm start in another shell.
const assert=require('node:assert/strict'),fs=require('node:fs'),{chromium}=require('playwright');
const base='http://127.0.0.1:4173',publicOrigin='https://www.checkmypayments.com';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
 try{
 const xml=await (await fetch(base+'/sitemap.xml')).text();
 const paths=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>{const u=new URL(m[1]);assert.equal(u.origin+u.search+u.hash,publicOrigin);return u.pathname});
 assert.equal(new Set(paths).size,52);
 const robots=await (await fetch(base+'/robots.txt')).text();assert(robots.includes('Allow: /')&&robots.includes(publicOrigin+'/sitemap.xml'));
 const p=await b.newPage({viewport:{width:320,height:760},javaScriptEnabled:false});
 const issues=[],results=[],assets=new Set(),titles=new Set(),descriptions=new Set();
 for(const path of paths){
  const r=await p.goto(base+path,{waitUntil:'domcontentloaded'});
  assert.equal(r.status(),200);assert(!r.headers()['x-robots-tag']);
  const data=await p.evaluate(({paths,path,publicOrigin})=>{
    const all=q=>[...document.querySelectorAll(q)],one=q=>document.querySelector(q);
    const issues=[],check=(ok,reason)=>{if(!ok)issues.push(reason)};
    const es=/^\/es(\/|$)/.test(path),enPath=es?(path.slice(3)||'/'):path,esPath='/es'+(enPath==='/'?'':enPath);
    const url=publicOrigin+path,title=document.title,desc=one('meta[name=description]').content;
    check(title.length>=50&&title.length<=60&&desc.length>=140&&desc.length<=155,'length '+title.length+'/'+desc.length);
    check(!one('meta[name=keywords],meta[name=robots i][content*=noindex i]'),'robots');
    check(document.documentElement.lang===(es?'es':'en'),'lang');
    check(all('h1').length===1&&one('main h1'),'heading');
    let level=0;for(const h of all('h1,h2,h3,h4,h5,h6')){check(Number(h.tagName[1])<=level+1,'heading order');level=Number(h.tagName[1])}
    check(all('link[rel=canonical]').length===1&&one('link[rel=canonical]').href===url,'canonical');
    for(const [l,u] of Object.entries({en:enPath,es:esPath,'x-default':enPath}))check(one('link[hreflang="'+l+'"]')?.href===publicOrigin+u&&paths.includes(u),'alternate '+l);
    check(one('#langBtn').pathname===(es?enPath:esPath),'switch');
    for(const a of all('a')){
      check(a.hasAttribute('href')&&a.textContent.trim()&&!a.hasAttribute('onclick'),'anchor');
      if(a.origin===location.origin){
        check(paths.includes(a.pathname),'dead link '+a.pathname);
        if(a.id!=='langBtn')check(/^\/es(\/|$)/.test(a.pathname)===es,'locale '+a.pathname);
      }else check(['https:','mailto:'].includes(a.protocol),'outbound');
    }
    for(const tag of ['og:title','og:description','og:type','og:url','og:image','twitter:title','twitter:description','twitter:card','twitter:image']){
      const value=one('meta[property="'+tag+'"],meta[name="'+tag+'"]')?.content;
      check(value&&(!tag.endsWith(':title')||value===title)&&(!tag.endsWith(':description')||value===desc)&&(!tag.endsWith(':url')||value===url),tag);
    }
    const g=JSON.parse(one('script[type="application/ld+json"]').textContent)['@graph'],entry=g[0];
    check(entry.url===url&&entry.name===title&&entry.description===desc,'page schema');
    check(enPath==='/'?g.some(x=>x['@type']==='Organization')&&g.some(x=>x['@type']==='WebSite'):entry.breadcrumb?.itemListElement.at(-1).item===url&&one('.breadcrumbs'),'breadcrumbs');
    check((entry.about?.['@type']==='WebApplication')===(enPath==='/'||enPath.endsWith('-calculator')),'tool schema');
    const faq=all('.faq-section details').map(d=>[d.querySelector('summary').textContent,d.querySelector('p').textContent]);
    check(JSON.stringify(faq)===JSON.stringify((entry.mainEntity||[]).map(q=>[q.name,q.acceptedAnswer.text])),'FAQ mismatch');
    check(all('[id]').length===new Set(all('[id]').map(e=>e.id)).size,'duplicate id');
    check(all('input,select,textarea').every(el=>el.labels?.length),'labels');
    check(all('svg').every(el=>el.hasAttribute('width')&&el.hasAttribute('height')&&(el.hasAttribute('aria-hidden')||el.hasAttribute('aria-label'))),'SVG');
    check(!one('img:not([alt]),.report-cover,.fullLedger,[data-ad-slot]:not([hidden])')&&!/Future Google AdSense|undefined|NaN/.test(document.body.innerText),'report or placeholder');
    check(document.documentElement.scrollWidth<=innerWidth+1,'overflow '+document.documentElement.scrollWidth);
    const small=all('button,a,select,input,summary').filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height&&Math.min(r.width,r.height)<24}).map(e=>e.tagName+' '+e.className+' '+Math.round(e.getBoundingClientRect().height));
    return {path,title,desc,h1:one('h1').innerText,faq:faq.length,links:all('a').length,issues,small,assets:[...all('link[rel="icon"],link[rel=manifest],link[rel=stylesheet],script[src],link[rel=apple-touch-icon]').map(e=>e.getAttribute('href')||e.getAttribute('src')),new URL(one('meta[property="og:image"]').content).pathname]};
  },{path,paths,publicOrigin});
  if(titles.has(data.title)||descriptions.has(data.desc))issues.push([path,'duplicates']);
  titles.add(data.title);descriptions.add(data.desc);
  if(data.issues.length||data.small.length)issues.push([path,...new Set([...data.issues,...data.small])]);
  data.assets.forEach(a=>assets.add(a));results.push(data);
 }
 for(const a of assets)assert.equal((await fetch(base+a)).status,200,a);
 for(const path of ['/missing-cmp-check','/es/nada']){
   const r=await p.goto(base+path);assert.equal(r.status(),404);assert.equal(await p.locator('a').count(),2);
 }
 if(process.env.AUDIT_OUTPUT)fs.writeFileSync(process.env.AUDIT_OUTPUT,JSON.stringify(results));
 console.log('Pages',results.length,'FAQ pairs',results.reduce((a,r)=>a+r.faq,0),'anchors',results.reduce((a,r)=>a+r.links,0));
 if(issues.length)console.log(issues.slice(0,8),issues.length);
 const live=await b.newPage({viewport:{width:360,height:820}});
 live.setDefaultTimeout(4000);
 const errors=[];live.on('pageerror',e=>errors.push(e.message));
 for(const [route,target] of [['/calculator?type=car&price=12345','/'],['/?type=home&lang=es&price=25000','/es'],['/#calc=type=car&lang=es&price=12345','/es'],['/es/apr-vs-interest-rate?x=50','/es/apr-vs-interest-rate']]){
   await live.goto(base+route);assert.equal(new URL(live.url()).pathname,target);
   assert.equal(await live.locator('link[rel=canonical]').getAttribute('href'),publicOrigin+target);
 }
 await live.click('.inline-cta');assert.equal(new URL(live.url()).pathname,'/es/mortgage-calculator');
 await live.click('#langBtn');assert.equal(new URL(live.url()).pathname,'/mortgage-calculator');
 await live.goBack();assert.equal(await live.locator('html').getAttribute('lang'),'es');
 await live.click('.wordmark');await live.click('.student-mode-link');assert.equal(new URL(live.url()).pathname,'/es/student-loan-calculator');
 await live.click('#langBtn');assert.equal(await live.locator('link[rel=canonical]').getAttribute('href'),publicOrigin+'/student-loan-calculator');
 for(const [guide,field,value] of [['extra-payment-calculator','extraPayment','200'],['30-year-vs-15-year-mortgage','rate','6.75'],['how-interest-rates-affect-payments','years','30']]){
   await live.goto(base+'/es/'+guide);
   if(guide==='extra-payment-calculator'){
     assert.equal(await live.locator('#val-extraPayment').inputValue(),'200');
     await live.click('[data-tab=compare]');
     assert.equal(await live.locator('[data-compare-input=extraPayment]').inputValue(),'0');
     continue;
   }
   await live.click('.inline-cta');
   assert.equal(await live.locator('[data-compare-input="'+field+'"]').inputValue(),value);
   assert.equal(new URL(live.url()).pathname,'/es/mortgage-calculator');
 }
 assert.deepEqual(errors,[]);assert.equal(issues.length,0);
 console.log('Static audit, redirects, deep links, history, Spanish navigation and 404 passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
