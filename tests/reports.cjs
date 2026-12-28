// Local browser checks. No live reporting or third-party messages.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-gpu']});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']});
 p.setDefaultTimeout(5000);const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.context().addInitScript(()=>{window.print=()=>{}});
 const base='http://127.0.0.1:4173',on=s=>p.locator(s);
 await p.goto(base+'/?grossIncome=323233&monthlyDebt=1587&price=531322');
 await on('#val-price').fill('531328');await p.keyboard.press('Tab');
 await on('[data-compare]').first().click();
 await p.evaluate(()=>{
   Object.defineProperty(navigator,'share',{value:async d=>window.shared=d,configurable:true});
 });
 await on('[data-native]').click();
 assert.match(await p.evaluate(()=>window.shared.url),/b_rate/);
 assert(!/grossIncome|monthlyDebt|323233|1587/.test(await p.evaluate(()=>window.shared.url)));
 await p.evaluate(()=>{Object.defineProperty(navigator,'share',{value:async()=>{throw new DOMException('Canceled','AbortError')}});});
 const events=()=>p.evaluate(()=>dataLayer.filter(x=>x[0]==='event').map(x=>[x[1],x[2]]));
 const before=(await events()).length;await on('[data-native]').click();assert.equal((await events()).length,before);
 await p.evaluate(()=>{delete navigator.share});await on('[data-native]').click();
 assert((await p.evaluate(()=>navigator.clipboard.readText())).includes('b_rate'));
 await on('#langBtn').click();await on('#csvBtn').click();
 const actions=await events();
 for(const name of ['calculator_started','calculation_completed','language_changed','comparison_opened','calculation_shared','csv_downloaded'])assert(actions.some(a=>a[0]===name),name);
 for(const [,payload] of actions){
   assert.deepEqual(Object.keys(payload).sort(),['calculator_type','language','page_location','page_referrer']);
   assert(!/323233|1587|53132|grossIncome|monthlyDebt|#calc|\?/.test(JSON.stringify(payload)));
 }
 console.log('Share, fallback, cancellation, event allowlist and payloads passed');
 await on('#more summary').click();await on('[data-theme-switch]').click();await p.reload();
 assert.equal(await on('html').getAttribute('data-theme'),'light');
 for(const lang of ['en','es']){
  for(const mode of ['home','car','student']){
   await p.goto(base+(mode==='student'?'/student-loan-calculator':'/'));
   if(await on('html').getAttribute('lang')!==lang)await on('#langBtn').click();
   if(mode==='car')await on('[data-mode=car]').click();
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const student=mode==='student',fmt=on(student?'#studentFormat':'#standardFormat');
   for(const value of ['summary','details','full']){
     await fmt.selectOption(value);
     const [pop]=await Promise.all([p.waitForEvent('popup'),on(student?'#studentPdfBtn':'#pdfBtn').click()]);
     const body=await pop.locator('body').innerText();
     assert(!/NaN|undefined|Infinity|grossIncome|monthlyDebt/.test(body));
     if(mode==='car')assert(!/PMI|mortgage|hipoteca/i.test(body),body.slice(0,200));
     if(mode==='student')assert(!/dealer|concesionario/i.test(body));
     assert.equal(await pop.locator('.bars').count(),value==='summary'?0:1);
     const rows=await pop.locator('tbody tr').count();assert(value==='full'?rows>=60:rows<55,[lang,mode,value,rows]);
     const files=value==='summary'?['Letter','A4']:['Letter'];
     for(const format of files){
       const pdf=await pop.pdf({format,printBackground:true});
       const pages=(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;
       assert(pages>0);
       if(value==='summary')assert.equal(pages,1,lang+mode+format);
     }
     await pop.close();
   }
   console.log(lang,mode,'summary on A4 and Letter, details and full report passed');
  }
 }
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
