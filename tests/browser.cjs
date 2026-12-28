// Start npm start after building. Requires Playwright and Chromium in the test environment only.
const {chromium}=require('playwright');
const fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,args:['--disable-gpu']});
 try{
 const base='http://127.0.0.1:4173';
 const p=await browser.newPage({permissions:['clipboard-read','clipboard-write']});
 await p.clock.setFixedTime(new Date('2026-12-28T15:00:00Z'));
 p.setDefaultTimeout(4500);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',d=>d.accept());
 const at=x=>p.locator(x), click=x=>at(x).click(), val=x=>at(x).inputValue().then(s=>s.replaceAll(',','')), text=x=>at(x).innerText();
 async function enter(x,v){
   const loc=at(x);await loc.focus();await loc.press('Control+a');await loc.pressSequentially(v);await loc.press('Tab');
 }
 const f=k=>'[data-input="'+k+'"]',sc=k=>'[data-student-select="'+k+'"]',sf=k=>'[data-student-input="'+k+'"]';
 await p.goto(base+'/?grossIncome=121212&monthlyDebt=1234');
 assert(!p.url().includes('121212'));
 await enter(f('price'),'500000'); assert.equal(await val(f('downPayment')),'90000');
 assert.equal(await text('.payment .amount'),'$3,499');
 await click('#group-extra summary');await enter(f('extraPayment'),'200');assert.match(await text('#answer'),/3,698[.]84/);
 await click('[data-mode=car]');await enter(f('price'),'42000');assert.equal(await val(f('downPayment')),'5000');
 assert.equal(await text('.payment .amount'),'$966');
 if(!await at('#group-extra').evaluate(e=>e.open))await click('#group-extra summary');
 await enter(f('extraPayment'),'50');assert.match(await text('#answer'),/1,016[.]18/);
 await click('[data-mode=home]');await click('#group-budget summary');await enter(f('grossIncome'),'0');assert.equal(await at('.score-wrap').count(),0);
 assert(!(await text('.smart-summary')).includes('Comfort zone'));
 await click('[data-tab=compare]');await click('[data-copy-to-b]');
 assert.deepEqual(await at('.winner-tile strong').allInnerTexts(),Array(4).fill('Same'));
 await enter('[data-compare-input=price]','510000');assert.equal(await val('[data-compare-input=downPayment]'),'90000');
 await enter('[data-compare-input=rate]','5.55');await click('#shareBtn');
 const link=await p.evaluate(()=>navigator.clipboard.readText());
 assert(!/grossIncome|monthlyDebt/.test(link));
 assert(link.includes('b_rate=5.55'));
 await p.goto('about:blank');await p.goto(link);
 assert.equal(await val('[data-compare-input=rate]'),'5.55');assert.equal(await val(f('grossIncome')),'0');
 await click('#resetBtn');await p.reload();assert.equal(new URL(p.url()).hash,'');
 assert.equal(await val(f('price')),'450000');
 await enter(f('price'),'75000');assert.equal(await text('.payment .amount'),'$583');assert(await at('.input-warning').count());
 await click('#resetBtn');await click('[data-tab=schedule]');assert.equal(await at('#tabContent .fullLedger tbody tr').count(),360);
 await p.goto(base+'/?type=home&extraPayment=200&tab=schedule');assert.equal(await at('#tabContent .fullLedger tbody tr').count(),286);
 const [download]=await Promise.all([p.waitForEvent('download'),click('#csvBtn')]);assert(fs.readFileSync(await download.path(),'utf8').includes('360000.00'));
 const [report]=await Promise.all([p.waitForEvent('popup'),click('#pdfBtn')]);assert((await report.locator('body').innerText()).includes('$3,118.29'));await report.close();
 console.log('Home, car, A/B, share, privacy, reset, schedule, CSV and print passed');
 for(const [path,sel] of [['car-loan-calculator',f('price')],['how-to-compare-loan-offers','.winner-tile'],['amortization-calculator','#tabContent table']]){
   await p.goto(base+'/'+path);
   if(path.startsWith('how-'))await click('.inline-cta');
   if(path.startsWith('amortization'))await click('[data-schedule]');
   assert(await at(sel).count());if(path.startsWith('car'))assert.equal(await val(sel),'38000');
 }
 await p.goto(base+'/student-loan-calculator');
 assert.equal(await val(sf('annualRate')),'6.52');
 await enter(sf('loanAmount'),'30000');assert((await text('.student-inputs')).includes('annual limit'));assert((await text('.student-payment')).includes('15 years'));
 await at(sc('cohort')).selectOption('2025');assert.equal(await val(sf('annualRate')),'6.39');
 await at(sc('newer')).selectOption('yes');assert((await text('.student-payment')).includes('15 years'));
 await at(sc('loanType')).selectOption('parent-plus');assert.equal(await val(sf('loanFeePercent')),'4.228');assert.equal(await at(sc('rap')).count(),0);
 await click('#resetBtn');assert.equal(await val(sf('loanAmount')),'3500');assert.equal(await val(sf('annualRate')),'6.52');
 await at(sc('rap')).selectOption('yes');await enter(sf('agi'),'60000');await enter(sf('dependents'),'2');assert.match(await text('.student-inputs'),/\$150\.00/);
 const [sr]=await Promise.all([p.waitForEvent('popup'),click('#studentPdfBtn')]);
 assert((await sr.locator('body').innerText()).includes('Tiered Standard'));await sr.close();
 await at(sc('cohort')).selectOption('manual');assert.equal(await at('#studentPdfBtn').count(),0);
 await click('#resetBtn');
 console.log('Guide navigation, federal presets, mixed loans, RAP, student reset and report passed');
 for(const width of [360,390,412,1366]){
  await p.setViewportSize({width,height:844});
  for(const path of ['/','/student-loan-calculator']){
    await p.goto(base+path);
    for(const lang of ['en','es']){
     if(await p.locator('html').getAttribute('lang')!==lang)await click('#langBtn');
     assert(await at('main').count());
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path+' '+width+' '+lang);
     assert(!/NaN|undefined|Infinity/.test(await text('body')));
    }
  }
 }
 for(const lang of ['en','es']){
  if(await p.locator('html').getAttribute('lang')!==lang)await click('#langBtn');
  for(const m of fs.readFileSync('sitemap.xml','utf8').matchAll(/<loc>(.*?)<\/loc>/g)){
   const path=new URL(m[1]).pathname;
   if((/^\/es(\/|$)/.test(path)?'es':'en')!==lang)continue;
   await p.goto(base+path);
   assert.equal(await p.locator('html').getAttribute('lang'),lang);
   assert(await at('main h1').count(),path);
   assert.equal(await at('link[rel=canonical]').getAttribute('href'),m[1]);
  }
 }
 assert.deepEqual(errors,[]);console.log('26 routes in English and Spanish, 4 viewport widths, canonical URLs, no page exceptions');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
