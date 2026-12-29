const assert=require('node:assert/strict'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  const p=await b.newPage({viewport:{width:360,height:780},isMobile:true,hasTouch:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(5000);
  await p.route('https://**',r=>r.abort());
  const base='http://127.0.0.1:4173';
  const at=q=>p.locator(q);
  for(const lang of ['','/es']){
   await p.goto(base+lang+'/about');
   await at('#more summary').tap();await at('[data-directory]').tap();
   assert.equal(await at('#calculators:focus').count(),1);
   const links=await at('.topics a').evaluateAll(els=>els.map(e=>e.pathname));
   assert.equal(links.length,21);assert.equal(new Set(links).size,21);
   assert.equal(await at('.topicTool').count(),9);
   assert(links.every(l=>l.startsWith('/es/')===!!lang));
   await at('.topics a[data-nav="/car-loan-calculator"]').tap();
   assert.equal(new URL(p.url()).pathname,lang+'/car-loan-calculator');
   assert.match(await p.title(),lang?/préstamo de auto/:/Auto Loan Calculator/);
   assert.equal(await at('#val-price').count(),1);
   for(const path of links.filter(l=>!l.endsWith('-calculator'))){
     await p.goto(base+path);
     const dest=new URL(await at('.inline-cta').getAttribute('href'),base);
     assert(links.includes(dest.pathname)&&dest.pathname.endsWith('-calculator'));
     await at('.inline-cta').tap();
     assert.equal(p.url(),dest.href);
     assert.equal(await at('link[rel=canonical]').getAttribute('href'),'https://www.checkmypayments.com'+dest.pathname);
     assert.equal(await at('#val-price').count(),1);
     if(dest.hash.includes('compare'))assert(await at('.loan-ab-compare').count());
     if(dest.hash.includes('schedule'))assert(await at('.annual').count());
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path);
   }
  }
  assert.deepEqual(errors,[]);console.log('Both directories, all 24 guide transitions, contextual tabs and canonicals passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
