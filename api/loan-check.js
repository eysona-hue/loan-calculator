const {scan,sources}=require('../scripts/check-student-loan-sources');
const {load,save,alertOwner}=require('../scripts/monitor-store');
module.exports=async (req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET'||!process.env.CRON_SECRET||req.headers.authorization!=='Bearer '+process.env.CRON_SECRET)return res.status(401).end();
  if(!process.env.LOAN_ALERT_WEBHOOK?.startsWith('https://'))return res.status(503).json({ok:false});
  try{
    const old=await load();
    const result=await scan(old);
    const first=old.revision!==result.revision;
    const failures=result.results.filter(x=>x.status==='failed').map(x=>x.id);
    const affected=[...result.pending,...failures];
    const signature=result.revision+'|'+affected.join(',');
    result.alerted=old.alerted;
    result.alertedAt=old.alertedAt;
    if(first||signature!==old.alerted||(!result.ok&&Date.now()-Date.parse(old.alertedAt||0)>6*86400000)){
      await save({...result,ok:false});
      const links=sources.filter(s=>affected.includes(s.id)).map(s=>s.id+' '+s.url);
      await alertOwner(['Check My Payments · '+result.at,result.ok?'Source check succeeded':'Review required · '+affected.join(', '),...links,'No rates or formulas were changed.'].join('\n'));
      result.alerted=signature;
      result.alertedAt=result.at;
    }
    await save(result);
    return res.status(result.ok?200:503).json({ok:result.ok,at:result.at,affected});
  }catch(e){
    console.error('Loan monitoring unavailable',e.name);
    try{await alertOwner('Check My Payments · daily monitoring could not finish. Check Vercel logs and storage.')}catch{}
    return res.status(503).json({ok:false});
  }
};
