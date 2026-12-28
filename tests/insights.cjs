const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-gpu']});
 try{
 const p=await browser.newPage({viewport:{width:360,height:780},permissions:['clipboard-write','clipboard-read']});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000);
 const at=s=>p.locator(s),click=s=>at(s).first().click(),text=s=>at(s).first().innerText();
 const go=async path=>p.goto('http://127.0.0.1:4173/'+path);
 await go('?type=home&extraPayment=200&tab=schedule');
 assert.equal(await at('.annual>.ledger tbody tr').count(),24);
 await at('#yearPick').selectOption('24');await click('[data-jumpyear]');
 assert.equal(await at('#year-24[open] tbody tr').count(),10);
 assert.equal(await text('#year-24 tbody tr:last-child td:last-child'),'$0.00');
 for(const width of [320,360,390,412,1366]){
   await p.setViewportSize({width,height:800});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 assert(await p.evaluate(()=>{
   const r=loanCalc(state.inputs,state.loanType),ys=yearly(r);
   return ['principalPaid','interestPaid','pmiPaid','totalPayment'].every(k=>Math.abs(ys.reduce((s,y)=>s+y[k],0)-r.schedule.reduce((s,x)=>s+x[k],0))<.001);
 }));
 await go('?type=home&tab=compare&rate=7&b_rate=4&years=15&b_years=30');
 await click('#group-budget summary');
 await at('#val-grossIncome').fill('120000');await p.keyboard.press('Tab');
 await click('[data-swap]');assert.equal(await at('#val-rate').inputValue(),'4');
 assert.equal(await at('[data-compare-input=rate]').inputValue(),'7');
 assert.equal(await at('#val-grossIncome').inputValue(),'120,000');
 assert(!await p.evaluate(()=>buildShareUrl().includes('grossIncome')));
 const [popup]=await Promise.all([p.waitForEvent('popup'),click('[data-compare-pdf]')]);assert.equal(await popup.locator('tbody tr').count(),8);await popup.close();
 await click('.tips summary');await click('[data-idea=rate]');
 assert.equal(await at('#val-rate').inputValue(),'3.5');await click('[data-undo]');assert.equal(await at('#val-rate').inputValue(),'4');
 await go('student-loan-calculator');
 for(const width of [360,390,412]){
   await p.setViewportSize({width,height:800});
   for(const lang of ['en','es']){
    if(await at('html').getAttribute('lang')!==lang)await click('#langBtn');
    assert((await at('[data-student-input=loanAmount]').boundingBox()).y<450);
   }
 }
 await at('[data-student-input=extraPayment]').fill('100');await p.keyboard.press('Tab');
 assert.equal(await text('#liveDue'),'$50.00');
 await click('[data-details]');assert((await text('dialog')).includes('$150.00'));
 assert.deepEqual(errors,[]);console.log('Verified partial year, totals, swaps, income, comparison print, scenarios, student amounts and mobile positions');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
