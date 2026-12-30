const {load}=require('../scripts/monitor-store');
const {revision}=require('../studentLoanSourceMonitor.json');
const {repo,runs,annotation}=require('../scripts/monitor-history');
async function workflowStatus(){
  const branch=process.env.VERCEL_ENV==='preview'?'phase-four':'main';
  const run=(await runs(branch,1)).workflow_runs?.[0];
  if(!run||run.head_branch!==branch||run.head_repository?.full_name!==repo||run.status!=='completed')return null;
  if(process.env.VERCEL_GIT_COMMIT_SHA && run.head_sha!==process.env.VERCEL_GIT_COMMIT_SHA)return null;
  const state={at:run.updated_at,ok:run.conclusion==='success'};
  if(!state.ok){
    const marker=await annotation(run.id).catch(()=>null);
    state.level=marker?.revision===revision?marker.level:'unconfirmed';
  }
  return state;
}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','public, max-age=60, s-maxage=300');
  try{
    const state=process.env.UPSTASH_REDIS_REST_URL?await load():null;
    const info=state?.revision===revision && state.at?state:await workflowStatus();
    if(info?.at&&Number.isFinite(Date.parse(info.at))){
      const status={ok:info.ok===true,at:info.at};
      if(!status.ok)status.level=['review','critical'].includes(info.level)?info.level:'unconfirmed';
      return res.status(200).json(status);
    }
  }catch{}
  res.setHeader('Cache-Control','public, max-age=10, s-maxage=30');
  return res.status(200).json(null);
};
