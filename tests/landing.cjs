// A separate black-box test of the static build, live editor and reports.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 const p=await b.newPage({viewport:{width:360,height:820},permissions:['clipboard-read','clipboard-write']});
 p.setDefaultTimeout(4000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.context().addInitScript(()=>{window.print=()=>{}});
 await p.route('https://**',r=>r.abort());
 const base='http://127.0.0.1:4173';
 const at=q=>p.locator(q),click=q=>at(q).first().click(),val=q=>at('#val-'+q).inputValue();
 const enter=async(k,v)=>{await at('#val-'+k).fill(String(v));await p.keyboard.press('Tab')};
 const go=async route=>p.goto(base+'/'+route+'-calculator',{waitUntil:'load'});
 const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),p.url());
 for(const route of ['personal-loan','monthly-payment','car-loan','mortgage','extra-payment','affordability','pmi','amortization']){
  await go(route);
  assert(await at('#val-price').isVisible(),route);
  if(['car-loan','personal-loan','monthly-payment'].includes(route))assert.equal(await at('circle.donut-seg').count(),1);
  await enter('price',35000);
  await click('#langBtn');
  assert.equal(await val('price'),'35,000');
  assert.equal(new URL(p.url()).pathname,'/es/'+route+'-calculator');
  for(const tab of ['breakdown','schedule','compare','charts']){
    await click('[data-tab='+tab+']');await fits();
    assert(!/NaN|undefined|Infinity/.test(await at('body').innerText()),route);
  }
  await click('#resetBtn');assert.notEqual(await val('price'),'35,000');
 }
 console.log('All eight tools in both languages, tabs, navigation and reset passed');
 await go('car-loan');await click('#group-deal summary');
 for(const [key,n] of Object.entries({price:30000,downPayment:3000,rate:6,tradeValue:4000,tradePayoff:5000,salesTax:1650,dealerFees:550,rebate:200}))await enter(key,n);
 assert.match(await at('.focusResult').innerText(),/30,000.00/);
 assert.match(await at('body').innerText(),/Negative equity/);
 await fits();
 for(const term of [36,48,60,72,84]){
  const row=at('.termGrid tr').filter({hasText:term+' mo'});
  const due=150/(1-Math.pow(1.005,-term));
  await row.locator('button').click();
  assert.equal(await val('years'),String(term));
  assert.equal(await at('#liveDue').textContent(),'$'+due.toFixed(2));
  assert.equal(await row.locator('td').last().textContent(),'$'+(term*due-30000).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}));
 }
 await click('#group-budget summary');await enter('grossIncome',123456);
 await click('[data-tab=compare]');await click('[data-copy-to-b]');
 assert.equal(await at('[data-compare-input=tradePayoff]').inputValue(),'5000');
 await click('#shareBtn');const share=await p.evaluate(()=>navigator.clipboard.readText());
 assert(share.includes('/car-loan-calculator#calc=')&&!share.includes('123456')&&share.includes('b_tradePayoff=5000'),share);
 await p.goto(base+'/');await p.goto(share);
 assert.equal(await val('tradePayoff'),'5,000');assert.equal(await val('grossIncome'),'0');
 assert.equal(await at('link[rel=canonical]').getAttribute('href'),'https://www.checkmypayments.com/car-loan-calculator');
 await click('[data-tab=charts]');
 for(const path of ['car-loan','personal-loan']){
  if(path==='personal-loan'){
   await go(path);assert.equal(await at('#val-downPayment').count(),0);assert.equal(await at('#liveDue').textContent(),'$318.00');
  }
  const [d]=await Promise.all([p.waitForEvent('download'),click('#csvBtn')]);
  const csv=fs.readFileSync(await d.path(),'utf8');
  assert(path==='car-loan'?csv.includes('Trade-in payoff')&&csv.includes('30000.00'):!csv.includes('PMI'));
  for(const format of ['summary','details','full']){
   await at('#standardFormat').selectOption(format);
   const [w]=await Promise.all([p.waitForEvent('popup'),click('#pdfBtn')]);
   const body=await w.locator('body').innerText();
   assert(!/NaN|undefined|Infinity/.test(body));
   if(path==='personal-loan')assert(!/mortgage|PMI|vehicle|down payment/i.test(body),body.slice(0,500));
   if(format==='full')assert((await w.locator('tbody tr').count())>=36);
   if(format==='summary')assert.equal(((await w.pdf({format:'Letter'})).toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1);
   await w.close();
  }
 }
 await go('monthly-payment');assert.equal(await at('#liveDue').textContent(),'$365.06');
 await go('affordability');await enter('grossIncome',120000);await enter('monthlyDebt',500);
 assert.match(await at('.focusResult strong').innerText(),/^34.18%/);
 await go('pmi');assert.match(await at('.focusResult').innerText(),/253.13/);
 await click('[data-quick=downPayment][value="20"]');assert.match(await at('.focusResult strong').innerText(),/0.00/);
 await go('extra-payment');assert(!/^\$0\.00/.test(await at('.focusResult strong').innerText()));
 await enter('extraPayment',0);assert.equal(await at('.focusResult strong').innerText(),'$0.00');
 await go('student-loan');
 const [studentFile]=await Promise.all([p.waitForEvent('download'),click('#studentCsvBtn')]);
 const studentCSV=fs.readFileSync(await studentFile.path(),'utf8');
 assert(studentCSV.includes('Opening principal')&&studentCSV.endsWith('"0.00"'));
 assert(!/grossIncome|AGI|dependents/.test(studentCSV));
 assert.deepEqual(errors,[]);console.log('Payments, adjustment inputs, comparisons, shared terms, expenses, reports and privacy passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
