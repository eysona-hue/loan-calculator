const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const options=require('../studentLoanRates.json');
global.FEDERAL_STUDENT_LOAN_CONFIG=options;
const {studentDefaults,studentLoanCalc,studentPreset,tierYears,rapPayment}=require('../federal');
const {scan,signature}=require('../scripts/check-student-loan-sources');
const run=(over={})=>studentLoanCalc({...studentDefaults(new Date("2026-12-28")),...over});
const near=(v,ref)=>assert.ok(Math.abs(v-ref)<.01,v+' != '+ref);
test('tier boundaries',()=>assert.deepEqual([24999.99,25000,49999.99,50000,99999.99,100000].map(tierYears),[10,15,15,20,20,25]));
test('combined Direct balances and mixed years',()=>{
  const older={loanAmount:30000,cohort:'2025'};
  assert.equal(run(older).termYears,10);
  assert.equal(run({...older,newer:'yes'}).termYears,15);
  assert.equal(run({cohort:'2026',loanAmount:10000,otherPrincipal:90000}).termYears,25);
});
test('2026 $30,000 example and custom term',()=>{
  const s={loanAmount:30000,annualRate:6.52,cohort:'2026'};
  near(run(s).basePayment,261.6622);near(run(s).totalInterest,17099.19);
  near(run({...s,repaymentYears:'10'}).basePayment,340.9493);
});
test('rate lookup and missing records',()=>{
  for(const [k,v] of Object.entries({'2023':5.5,'2024':6.53,'2025':6.39,'2026':6.52,'manual':null})){
    assert.equal(studentPreset({...studentDefaults(new Date("2026-12-28")),cohort:k}).rate,v);
  }
  assert.equal(studentPreset({loanType:'parent-plus',cohort:'2026'}).rate,9.07);
});
test('fee truncation, funds and no double counting',()=>{
  const s=run({loanAmount:5500,loanFeePercent:1.057});
  near(s.estimatedFee,58.13);near(s.net,5441.87);
  near(s.totalRepaid,run({loanAmount:5500,loanFeePercent:0}).totalRepaid);
  near(run({loanAmount:10000,loanFeePercent:4.228}).estimatedFee,422.80);
});
test('zero percent, $50 minimum, residual and huge extra',()=>{
  assert.equal(run({annualRate:0,loanAmount:90}).numberOfPayments,2);
  assert.equal(run({annualRate:0,loanAmount:7}).basePayment,7);
  assert.equal(run({annualRate:0,loanAmount:4000,extraPayment:9999}).monthlyTotal,4000);
});
test('accrual kept separate unless requested',()=>{
  const u={loanAmount:15000,interestAccrual:'unsubsidized',annualRate:6,monthsBeforeRepayment:6};
  near(run(u).interestBeforeRepayment,450);near(run(u).repaymentPrincipal,15000);
  near(run({...u,capitalization:'add'}).repaymentPrincipal,15450);
  near(run().interestBeforeRepayment,0);
});
test('payment schedules reconcile across 96 cases',()=>{
 for(const annualRate of [0,3,6.52,9.07])for(const loanAmount of [30,25000,60000,200000])for(const extraPayment of [0,40,5000])for(const capitalization of ['add','separate']){
  const r=run({loanAmount,annualRate,extraPayment,capitalization,interestAccrual:'unsubsidized',monthsBeforeRepayment:42});
  near(r.schedule.at(-1).endingBalance,0);near(r.schedule.reduce((a,x)=>a+x.payment,0),r.totalRepaid);
  near(r.schedule.reduce((a,x)=>a+x.principalPaid,0),r.repaymentPrincipal);
 }
});
test('initial RAP, single filer only',()=>{
  assert.equal(rapPayment(0,0),10);assert.equal(rapPayment(20000,0),200/12);
  assert.equal(rapPayment(60000,2),150);assert.equal(rapPayment(120000,3),850);
});
test('monitor detects change, latches for review, handles outage and revisions',async()=>{
  const list=[{id:'test',match:'loan'}],html='loan '.repeat(100),now=new Date('2026-12-28');
  const start=await scan({},async()=>html,list,now);
  const changed=await scan(start,async()=>html+'modified',list,now);
  assert.ok(start.ok);assert.equal(changed.ok,false);assert.deepEqual(changed.pending,['test']);
  assert.equal((await scan(changed,async()=>html,list,now)).ok,false);
  assert.equal((await scan({...changed,revision:'retired'},async()=>html,list,now)).ok,true);
  const outage=await scan(start,async()=>{throw Error('offline')},list,now);
  assert.equal(outage.results[0].status,'failed');assert.equal(outage.lastSuccess,start.at);
  assert.equal((await scan(start,async()=>html,list,new Date('2027-07-01'))).ok,false);
  assert.throws(()=>signature({values:[6.52]},html+' 16.52%'));
  assert.throws(()=>signature({kind:'rss'},html));
});
test('all sitemap pages are routed, canonical and analytics preserved',()=>{
  const read=f=>fs.readFileSync(f,'utf8');
  assert.equal(require('../vercel.json').cleanUrls,true);
  const links=Array.from(read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g),m=>new URL(m[1]));
  assert.equal(links.length,52);
  for(const a of links){assert.equal(a.hostname,'www.checkmypayments.com');assert.ok(links.some(b=>b.pathname===(a.pathname.startsWith('/es')?(a.pathname.slice(3)||'/'):('/es'+(a.pathname==='/'?'':a.pathname)))))}
  assert.match(read('index.html'),/G-R3GM5FZB6T/);assert.match(read('robots.txt'),/www.checkmypayments.com/);
});
test('cron refuses requests without credentials',async()=>{
  let status;const res={setHeader(){},status(n){status=n;return this},end(){}};
  await require('../api/loan-check')({method:'GET',headers:{}},res);assert.equal(status,401);
});

test('unsupported future period requests manual terms and amounts',()=>{
  const s=studentDefaults(new Date('2027-07-01T00:00:00Z'));
  assert.equal(s.cohort,'manual');assert.equal(s.annualRate,'');assert.equal(s.loanFeePercent,'');
  assert.equal(s.repaymentYears,'custom');
});
test('scheduled check uses storage, retries failed delivery and redacts public status',async t=>{
  const env={CRON_SECRET:'test',UPSTASH_REDIS_REST_URL:'https://store.invalid',UPSTASH_REDIS_REST_TOKEN:'test',LOAN_ALERT_WEBHOOK:'https://notify.invalid'};
  const restore=Object.keys(env).map(k=>[k,process.env[k]]);
  Object.assign(process.env,env);
  t.after(()=>{for(const [k,v] of restore)if(v===undefined)delete process.env[k];else process.env[k]=v});
  let db=null, alerts=[],failOnce=true,changed='';
  t.mock.method(console,'error',()=>{});
  t.mock.method(global,'fetch',async(url,opt)=>{
    if(url===env.UPSTASH_REDIS_REST_URL){
      const [cmd,key,val]=JSON.parse(opt.body);
      if(cmd==='SET')db=val;
      return Response.json({result:cmd==='GET'?db:'OK'});
    }
    if(url===env.LOAN_ALERT_WEBHOOK){
      if(failOnce){return new Response('',{status:503})}
      alerts.push(JSON.parse(opt.body).text);return new Response('ok');
    }
    const tx='2026 2027 direct loans loan fee knowledge center repayment assistance plan tiered standard 1.057% 4.228% 6.52% 8.07% 9.07% ';
    const body=url.includes('federalregister.gov')?JSON.stringify({results:[{title:tx.repeat(3),document_number:'1',html_url:'/1'}]}):
      url.includes('/rss/')?'<rss><item><guid>1</guid><link>/item</link><title>'+tx.repeat(4)+'</title></item></rss>':
      '<a href="/knowledge-center/news">student loans '+tx.repeat(4)+'</a>'+(url===options.feeSource?changed:'');
    return Object.defineProperty(new Response(body),'url',{value:url});
  });
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-28T15:00Z')});
  // Give the isolated fake server a matching reviewed fixture, restored after this test.
  const fixture=require('../scripts/reviewed-sources.json');
  const original=structuredClone(fixture);
  t.after(()=>Object.assign(fixture,original));
  const initial=await scan({});
  Object.assign(fixture,{baseline:initial.baseline,documents:initial.documents});
  const call=async name=>{
    let code,data;
    await require('../api/loan-'+name)({method:'GET',headers:{authorization:'Bearer test'}},
      {setHeader(){},status(n){code=n;return this},json(v){data=v}});
    return {code,data};
  };
  assert.equal((await call('check')).code,503);
  failOnce=false;
  assert.equal((await call('status')).data.ok,false);
  assert.equal((await call('check')).code,200);
  await call('check');assert.equal(alerts.length,1);
  assert.deepEqual(Object.keys((await call('status')).data).sort(),['at','ok']);
  changed='new notice';
  assert.deepEqual((await call('check')).data.affected,['fees']);
  assert.equal(alerts.length,2);
  assert.equal((await call('status')).data.ok,false);
  await call('check');assert.equal(alerts.length,2);
  t.mock.timers.tick(7*86400000);
  await call('check');assert.equal(alerts.length,3);
});

test('home and car installments reconcile to the cent even at long terms and extreme rates',()=>{
 const src=fs.readFileSync('app.js','utf8');
 const calc=vm.runInNewContext(src.slice(src.indexOf('function loanCalc('),src.indexOf('function currentText('))+';loanCalc');
 for(const years of [1,5,15,30,40,50])for(const rate of [0,.001,4,6.52,25,40,60,80,100])for(const extraPayment of [0,250,1e6])for(const mode of ['home','car']){
  const x=calc({price:400000,downPayment:40000,years,rate,extraPayment,taxes:2400,insurance:1200,hoa:10,pmiAnnualRate:.75},mode);
  const i=rate/1200,n=12*years;
  const independent=i===0?360000/n:360000*i/(1-(1+i)**-n);
  near(x.basePayment,independent);
  assert.equal(x.schedule.at(-1).endingBalance,0);
  near(x.totalPrincipal,360000);
  near(x.schedule[0].totalPayment,x.monthlyTotal);
  near(x.totalPaidIncludingDownPayment,40000+x.schedule.reduce((acc,row)=>acc+row.totalPayment,0));
  for(const row of x.schedule){
   near(row.interestPaid,row.startBalance*i);
   near(row.loanPayment,Math.min(row.startBalance*(1+i),independent+extraPayment));
   near(row.pmiPaid,mode==='home'&&row.startBalance>320000?225:0);
  }
 }
});

test('public source status uses only completed checks of the deployed revision',async t=>{
  const orig={...process.env};
  delete process.env.UPSTASH_REDIS_REST_URL;
  process.env.VERCEL_ENV='production';process.env.VERCEL_GIT_COMMIT_SHA='test-commit';
  t.after(()=>{for(const k of ['UPSTASH_REDIS_REST_URL','VERCEL_ENV','VERCEL_GIT_COMMIT_SHA'])if(orig[k]===undefined)delete process.env[k];else process.env[k]=orig[k]});
  const run={updated_at:'2026-12-28T05:00:00Z',head_sha:'test-commit',status:'completed',head_branch:'main',conclusion:'success',head_repository:{full_name:'eysona-hue/loan-calculator'}};
  t.mock.method(global,'fetch',async()=>Response.json({workflow_runs:[run]}));
  const status=async()=>require('../api/loan-status')({},{setHeader(){},status(){return this},json(v){return v}});
  assert.deepEqual(await status(),{ok:true,at:run.updated_at});
  run.conclusion='failure';assert.equal((await status()).ok,false);
  run.head_sha='old';assert.equal(await status(),null);
});

test('vehicle purchase credits, cash and one-time costs reconcile against independent payments',()=>{
 const src=fs.readFileSync('app.js','utf8');
 const calc=vm.runInNewContext(src.slice(src.indexOf('function loanCalc('),src.indexOf('function currentText('))+';loanCalc');
 const deal={price:30000,downPayment:3000,tradeValue:4000,tradePayoff:5000,salesTax:1650,dealerFees:550,rebate:200,rate:6,years:5};
 for(const n of [36,48,60,72,84]){
   const r=calc({...deal,years:n/12},'car');
   const due=150/(1-Math.pow(1.005,-n));
   near(r.principal,30000);near(r.equity,-1000);near(r.basePayment,due);
   near(r.totalInterest,n*due-30000);near(r.totalPrincipal,30000);
   near(r.totalPaidIncludingDownPayment,n*due+3000);
 }
 const withCosts=calc({...deal,insurance:1200,taxes:240,hoa:10,rate:0},'car');
 near(withCosts.monthlyTotal,630);near(withCosts.totalInterest,0);
 near(calc({...deal,tradeValue:9000},'car').principal,25000);
 near(calc({...deal,downPayment:32000},'car').principal,1000);
 const over=calc({...deal,tradeValue:40000},'car');
 near(over.surplus,6000);near(over.principal,0);near(over.down,0);
 near(calc(deal,'home').principal,27000);
 near(calc({...deal,extraPayment:99999},'car').monthlyTotal,30150);
});
