const {load}=require('../scripts/monitor-store');
const {revision}=require('../studentLoanSourceMonitor.json');
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','public,max-age=120');
  try{
    const state=await load();
    if(state.revision===revision && state.at)return res.status(200).json({ok:state.ok===true,at:state.at});
  }catch{}
  return res.status(503).json({ok:false});
};
