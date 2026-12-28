const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--disable-gpu']});
try{
 const p=await browser.newPage({viewport:{width:360,height:780},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(4000);
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 const at=s=>p.locator(s),tap=s=>at(s).first().tap(),input=k=>at('[data-input="'+k+'"]');
 async function edit(k,v){let el=input(k);await el.focus();await el.fill(v);await el.press('Tab');return el.inputValue()}
 await p.goto('http://127.0.0.1:4173/');
 for(const w of [320,360,390,412]){
  await p.setViewportSize({width:w,height:780});
  for(let l of ['en','es']){
   if((await at('html').getAttribute('lang'))!==l)await tap('#langBtn');
   assert((await input('price').boundingBox()).y<300);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert(await at('#liveDue').isVisible());
  }
 }
 await tap('#langBtn');
 assert.equal(await edit('price','450000'),'450,000');
 assert.equal(await edit('price','42a000'),'450,000');
 await p.waitForFunction(()=>!document.querySelector('#notice').textContent,null,{timeout:6000});
 assert.equal(await edit('rate','7,125'),'7.125');
 await tap('[data-unit=downPayment]');
 assert.equal(await edit('downPayment','15'),'15');
 await tap('[data-unit=downPayment]');
 assert.equal(await input('downPayment').inputValue(),'67,500');
 const rail=at('[data-range=rate]');await rail.focus();await rail.press('ArrowUp');await rail.press('ArrowUp');
 assert.equal(await input('rate').inputValue(),'7.225');
 assert(await rail.evaluate(e=>document.activeElement===e));
 await tap('[data-mode=car]');
 assert.equal(await edit('years','6'),'6');
 await tap('[data-unit=years]');assert.equal(await input('years').inputValue(),'0.5');
 await tap('[data-unit=years]');await tap('[data-quick=years][value="72"]');
 assert.equal(await input('years').inputValue(),'72');
 await tap('#group-extra summary');await edit('extraPayment','50');
 await tap('[data-details]');assert(await at('dialog[open]').count());
 await tap('dialog [data-compare]');assert(await at('.loan-ab-compare').isVisible());
 await tap('[data-mode=home]');assert.equal(await input('downPayment').inputValue(),'67,500');
 assert.deepEqual(errs,[]); console.log('Touch checks, locale, invalid rollback, sliders, units, draft and dialog passed');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
