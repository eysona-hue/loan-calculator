'use strict';
// Carry review decisions between isolated Actions runners, without write access.
// Only fixed identifiers are accepted. No document text is parsed as a command.
const repo='eysona-hue/loan-calculator';
const prefix='Federal monitor v1 ';
async function github(path){
 const response=await fetch('https://api.github.com/repos/'+repo+path,{
   headers:{Accept:'application/vnd.github+json','User-Agent':'CheckMyPayments-SourceStatus'},
   signal:AbortSignal.timeout(6000),redirect:'error'
 });
 if(!response.ok)throw Error('GitHub status unavailable (HTTP '+response.status+')');
 return response.json();
}
function marker(result,origin){
 return prefix+JSON.stringify({revision:result.revision,level:result.level,levels:result.levels,origin,incomplete:!!result.incomplete});
}
async function annotation(id,request=github){
 if(!Number.isSafeInteger(id))throw Error('Missing run number');
 const {jobs}=await request('/actions/runs/'+id+'/jobs');
 const job=jobs.find(j=>j.name==='check');
 if(!job||!Number.isSafeInteger(job.id))return null;
 const list=await request('/check-runs/'+job.id+'/annotations?per_page=100');
 const line=list.find(a=>a.message?.startsWith(prefix));
 if(!line)return null;
 const data=JSON.parse(line.message.slice(prefix.length));
 if(!['review','critical'].includes(data.level)||!data.levels||!Number.isSafeInteger(data.origin))throw Error('Invalid monitor record');
 return data;
}
function runs(branch,count){
 return github('/actions/workflows/federal-sources.yml/runs?branch='+encodeURIComponent(branch)+'&status=completed&per_page='+count);
}
async function priorReview(snapshot,branch,id,history=runs,read=annotation){
 const {workflow_runs:rows}=await history(branch,30);
 if(!Array.isArray(rows)||!rows.length)throw Error('Missing check history');
 let pending=null;
 for(const r of rows){
   if(r.head_repository?.full_name!==repo||r.head_branch!==branch||r.status!=='completed'||!Number.isSafeInteger(r.id))throw Error('Unverified check history');
   if(r.id===id)continue;
   if(r.id<=snapshot.reviewedThroughRun||r.conclusion==='success')return pending;
   // A runner interruption must not clear an earlier unresolved review.
   const record=await read(r.id);
   if(!record)continue;
   if(record.revision!==snapshot.revision)throw Error('Review boundary needs confirmation');
   if(!pending)pending={levels:{},origin:record.origin};
   for(const [key,level] of Object.entries(record.levels)){
     if(!(Object.hasOwn(snapshot.baseline,key)||key==='expired-presets')||!['review','critical'].includes(level))throw Error('Unknown review identifier');
     if(pending.levels[key]!=='critical')pending.levels[key]=level;
   }
   if(!record.incomplete)return pending;
 }
 throw Error('Unable to establish previous review state');
}
module.exports={repo,runs,annotation,marker,priorReview};
