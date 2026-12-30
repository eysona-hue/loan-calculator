'use strict';
const fs=require('node:fs');
const {scan,sources}=require('./check-student-loan-sources');
const snapshot=require('./reviewed-sources.json');
const {revision}=require('../studentLoanSourceMonitor.json');
const {digest}=require('./source-documents');
const {repo,priorReview,marker}=require('./monitor-history');
function validate(s){
 if(s.revision!==revision||!Number.isSafeInteger(s.reviewedThroughRun))throw Error('Reviewed revision required');
 for(const src of sources){
   if(!/^[a-f0-9]{64}$/.test(s.baseline[src.id]))throw Error('No baseline for '+src.id);
   if(!src.kind)continue;
   const docs=s.documents?.[src.id];
   if(!Array.isArray(docs)||digest(JSON.stringify(docs.map(d=>[d.id,d.hash])))!==s.baseline[src.id])throw Error('Incomplete document baseline for '+src.id);
 }
}
const text=v=>String(v).replace(/[\r\n\x00-\x1f\x7f]/g,' ').replace(/::/g,': :').replace(/##\[/g,'# #[').slice(0,700);
function report(result,origin){
 const lines=['Federal student loan source check — '+result.level.toUpperCase(),result.at+' · reviewed revision '+result.revision,
 'No published rates, fees or formulas were changed.',''];
 for(const r of result.results){
   lines.push([r.id,r.status.toUpperCase(),r.reason||'',r.url].map(text).join(' '));
   if(r.before)lines.push('  Reviewed '+r.before+' → observed '+r.hash);
   for(const d of r.changes||[]){
     lines.push('  '+d.level.toUpperCase()+' · '+d.action+' · '+text(d.id)+' · '+text(d.title),'  '+text(d.url));
     if(d.previousHash)lines.push('  Previous: '+text(d.previousTitle)+' · '+d.previousHash+' → '+d.hash);
   }
 }
 if(result.pending.length){
   lines.push('','Pending human review: '+result.pending.join(', '));
   if(origin)lines.push('First outstanding report: https://github.com/'+repo+'/actions/runs/'+origin);
   lines.push('Check scope and effective dates before approving a reviewed baseline.');
 }
 if(result.results.some(r=>r.status==='failed'))lines.push('Verification incomplete. Check connectivity or source format. A source failure does not establish a rule change.');
 return lines.join('\n');
}
async function main(){
 validate(snapshot);
 const actions=process.env.GITHUB_ACTIONS==='true';
 const id=Number(process.env.GITHUB_RUN_ID);
 const [prior,result]=await Promise.all([
   actions?priorReview(snapshot,process.env.GITHUB_REF_NAME,id).catch(err=>({unavailable:err.message})):null,
   scan(snapshot)
 ]);
 if(prior?.levels){
   for(const [key,level] of Object.entries(prior.levels)){
     if(result.levels[key]!=='critical')result.levels[key]=level;
   }
   result.pending=Object.keys(result.levels).sort();
   if(result.pending.length){
     result.ok=false;
     if(result.level!=='critical')result.level=Object.values(result.levels).includes('critical')?'critical':'review';
   }
 }
 if(prior?.unavailable){
   result.results.push({id:'history',status:'failed',reason:prior.unavailable,url:''});
   result.ok=false;result.level='critical';
 }
 const origin=Object.keys(prior?.levels||{}).length?prior.origin:id;
 const body=report(result,origin);
 console.log(body);
 if(actions&&process.env.GITHUB_STEP_SUMMARY){
   // An indented code block prevents untrusted headlines from creating active Markdown.
   fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## Federal loan sources · '+result.level+'\n\n'+body.split('\n').map(l=>'    '+l).join('\n')+'\n');
 }
 if(actions&&!result.ok){
   // If history could not be loaded, keep looking back on the next run.
   if(prior?.unavailable){
     console.log('::error::Cannot confirm earlier alerts. See the job summary.');
     if(result.pending.length)console.log('::error::'+marker({...result,incomplete:true},origin));
   }
   else console.log('::error title=Federal source check - '+result.level+'::'+marker(result,origin));
 }
 if(!result.ok)process.exitCode=1;
}
module.exports={validate,main,report};
if(require.main===module)main().catch(e=>{console.error('Source verification stopped: '+text(e.message));process.exitCode=1});
