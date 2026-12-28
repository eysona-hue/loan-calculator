'use strict';
const {scan,sources}=require('./check-student-loan-sources');
const snapshot=require('./reviewed-sources.json');
const {revision}=require('../studentLoanSourceMonitor.json');
(async()=>{
  if(snapshot.revision!==revision || sources.some(s=>!snapshot.baseline[s.id])) throw Error('A new reviewed baseline is required');
  const result=await scan(snapshot);
  for(const {id,url,status,reason} of result.results){
    console.log([id,status,reason||'',url].join(' '));
  }
  if(!result.ok){
    console.error('Please review the official source or check connectivity. Published calculator values have not been changed.');
    process.exitCode=1;
  }
})().catch(e=>{console.error(e.message);process.exitCode=1});
