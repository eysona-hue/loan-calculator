const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  const p=await b.newPage({viewport:{width:320,height:800}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  let response;
  await p.route('**/api/loan-status',r=>r.fulfill({json:response}));
  for(const [level,en,es] of [['ok','Sources checked','Fuentes consultadas'],['review','under review','en revisión'],['critical','Verification alert','Alerta de verificación'],['stale','Check overdue','Revisión pendiente'],['unconfirmed','not confirmed','sin confirmar']]){
    response={ok:level==='ok',level,at:new Date(Date.now()-(level==='stale'?49*3600000:0)).toISOString()};
    await p.goto('http://127.0.0.1:4173/student-loan-calculator');
    await p.locator('#source-status').filter({hasText:en}).waitFor({timeout:5000});
    await p.click('#langBtn');
    assert((await p.locator('#source-status').innerText()).includes(es));
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  assert.deepEqual(errors,[]);console.log('Five public states in English and Spanish passed at 320px');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
