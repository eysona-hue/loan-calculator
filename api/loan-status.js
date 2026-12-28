const {load}=require('../scripts/monitor-store');
const {revision}=require('../studentLoanSourceMonitor.json');
const repo='eysona-hue/loan-calculator';
async function workflowStatus(){
  const branch=process.env.VERCEL_ENV==='preview'?'preview-v26':'main';
  const path='/actions/workflows/federal-sources.yml/runs?branch='+branch+'&status=completed&per_page=1';
  const r=await fetch('https://api.github.com/repos/'+repo+path,{
    headers:{Accept:'application/vnd.github+json','User-Agent':'CheckMyPayments-SourceStatus'},
    signal:AbortSignal.timeout(6000),redirect:'error'
  });
  if(!r.ok)return null;
  const run=(await r.json()).workflow_runs?.[0];
  if(!run||run.head_branch!==branch||run.head_repository?.full_name!==repo||run.status!=='completed')return null;
  if(process.env.VERCEL_GIT_COMMIT_SHA && run.head_sha!==process.env.VERCEL_GIT_COMMIT_SHA)return null;
  return {at:run.updated_at,ok:run.conclusion==='success'};
}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','public, max-age=60, s-maxage=300');
  try{
    const state=process.env.UPSTASH_REDIS_REST_URL?await load():null;
    const info=state?.revision===revision && state.at?state:await workflowStatus();
    if(info?.at && Number.isFinite(Date.parse(info.at)))return res.status(200).json({ok:info.ok===true,at:info.at});
  }catch{}
  res.setHeader('Cache-Control','public, max-age=10, s-maxage=30');
  return res.status(200).json(null);
};
