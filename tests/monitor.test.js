const test=require('node:test'),assert=require('node:assert/strict');
const {scan,sources,readSource}=require('../scripts/check-student-loan-sources');
const {documents,changes}=require('../scripts/source-documents');
const {report,validate}=require('../scripts/verify-sources');
const snapshot=require('../scripts/reviewed-sources.json');
const {priorReview,marker,annotation,repo}=require('../scripts/monitor-history');
const bills=sources.find(s=>s.id==='bills');
const feed=(...entries)=>'<rss><channel>'+entries.map(([id,title])=>`<item><guid>${id}</guid><title>${title}</title><link>https://www.govinfo.gov/app/details/${id}</link><description>Published by the US Government Publishing Office for testing the complete list of congressional documents in this feed. No live data is required for this test.</description></item>`).join('')+'</channel></rss>';
const a=['100','Direct loan repayment'],b=['101','Other business'],c=['102','Student loan forgiveness'];
const check=(prev,body,source=bills)=>scan(prev,async()=>body,[source],new Date('2026-12-29'));
test('reordering, expired feed entries and unrelated headlines do not trigger a review',async()=>{
 const start=await check({},feed(a,b));
 assert.equal((await check(start,feed(b,a))).level,'ok');
 const drop=await check(start,feed(b));
 assert.equal(drop.level,'info');assert(drop.ok);
 assert.match(report(drop),/left feed · 100/);
 const fsa=sources.find(s=>s.id==='fsa-news');
 const rec=documents(fsa,'<a href="/knowledge-center/news">December 2026 Federal Student Aid Training Conference – Session Recordings Now Available</a>');
 assert.equal(changes(fsa,[],rec)[0].level,'info');
});
test('new and revised proposals remain pending after leaving the feed',async()=>{
 const start=await check({},feed(a,b));
 const changed=await check(start,feed(['100','Direct loan repayment limits'],b,c));
 assert.equal(changed.level,'review');assert(!changed.ok);
 assert.match(report(changed),/updated · 100/);assert.match(report(changed),/added · 102/);
 assert.equal((await check(changed,feed(b))).level,'review');
});
test('public law and final rule changes are critical, proposed rules are review only',async()=>{
 const laws=sources.find(s=>s.id==='laws');
 const changed=await check(await check({},feed(b),laws),feed(a,b),laws);
 assert.equal(changed.level,'critical');
 const reg=sources.find(s=>s.id==='register');
 for(const [type,expected] of [['Rule','critical'],['Proposed Rule','review']]){
  const docs=documents(reg,JSON.stringify({results:[{document_number:'2026-00000',type,html_url:'/documents/example',title:'Direct loan eligibility'}]}));
  assert.equal(changes(reg,[],docs)[0].level,expected);
 }
});
test('unreadable feeds are not empty success, transient outages recover, missing rate stays critical',async()=>{
 const start=await check({},feed(a));
 const bad=await check(start,feed(a).slice(0,-6));
 assert.equal(bad.level,'critical');assert.equal((await check(bad,feed(a))).level,'ok');
 const badRate=await check({},'2026 direct loans '.repeat(20),sources.find(s=>s.id==='rates'));
 assert.equal(badRate.level,'critical');assert.deepEqual(badRate.pending,['rates']);
 assert.throws(()=>validate({...snapshot,documents:{}}));validate(snapshot);
});
test('transient fetch errors retry and nontransient errors stop',async t=>{
 let n=0;
 t.mock.method(global,'fetch',async url=>++n===1?new Response('',{status:503}):Object.defineProperty(new Response(feed(a)),'url',{value:url}));
 assert.equal(await readSource(bills),feed(a));assert.equal(n,2);
 global.fetch.mock.mockImplementation(async()=>new Response('',{status:404}));
 await assert.rejects(readSource(bills),/HTTP 404/);assert.equal(global.fetch.mock.callCount(),3);
});
test('read-only history recovers pending review across runner interruptions and honors a review boundary',async()=>{
 const id=snapshot.reviewedThroughRun+11;
 const rows=[id+1,id].map(id=>({id,status:'completed',conclusion:'failure',head_branch:'main',head_repository:{full_name:repo}}));
 const m=marker({revision:snapshot.revision,level:'review',levels:{bills:'review'}},id);
 const read=run=>annotation(run,async path=>path.includes('/jobs')?{jobs:[{id:run,name:'check'}]}:run===id?[{message:m}]:[]);
 const runs=async()=>({workflow_runs:rows});
 const prev=await priorReview(snapshot,'main',id+2,runs,read);
 assert.deepEqual(prev,{origin:id,levels:{bills:'review'}});
 assert.equal(await priorReview({...snapshot,reviewedThroughRun:id},'main',id+2,runs,read),null);
 await assert.rejects(priorReview(snapshot,'main',id+2,runs,async()=>null));
});
test('raw headlines cannot inject workflow directives',async()=>{
 const start=await check({},feed(b));
 const changed=await check(start,feed(['90','Student loan ::warning:: test ##[error]']));
 assert(!/::warning|##\[error/.test(report(changed)));
});
test('only public alert severity escapes GitHub history',async t=>{
 const env={...process.env};
 delete process.env.UPSTASH_REDIS_REST_URL;
 process.env.VERCEL_ENV='production';process.env.VERCEL_GIT_COMMIT_SHA='example';
 t.after(()=>{for(const k of ['UPSTASH_REDIS_REST_URL','VERCEL_ENV','VERCEL_GIT_COMMIT_SHA'])if(env[k]===undefined)delete process.env[k];else process.env[k]=env[k]});
 const run={id:1,head_sha:'example',head_branch:'main',head_repository:{full_name:repo},conclusion:'failure',status:'completed',updated_at:'2026-12-29T20:00:00Z'};
 let level='review';
 t.mock.method(global,'fetch',async url=>Response.json(url.includes('/annotations')?
  [{message:marker({level,revision:snapshot.revision,levels:{bills:'review'}},1)}]:
  url.includes('/jobs')?{jobs:[{name:'check',id:2}]}:{workflow_runs:[run]}));
 const call=()=>require('../api/loan-status')({},{setHeader(){},status(){return this},json(v){return v}});
 for(level of ['review','critical'])assert.deepEqual(await call(),{ok:false,at:run.updated_at,level});
});
