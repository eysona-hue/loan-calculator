const env=process.env;
async function command(...body){
  const url=env.UPSTASH_REDIS_REST_URL,token=env.UPSTASH_REDIS_REST_TOKEN;
  if(!url?.startsWith('https://')||!token)throw Error('Storage not configured');
  const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(4500),body:JSON.stringify(body)});
  if(!r.ok)throw Error('Storage request failed');
  const response=await r.json();
  if(response.error||!Object.hasOwn(response,'result'))throw Error('Storage response failed');
  return response.result;
}
const key='cmp:monitor:'+ (env.VERCEL_ENV||'local');
async function load(){return JSON.parse(await command('GET',key)||'{}')}
async function save(value){await command('SET',key,JSON.stringify(value))}
async function alertOwner(text){
  if(!env.LOAN_ALERT_WEBHOOK?.startsWith('https://'))throw Error('Alert webhook not configured');
  const r=await fetch(env.LOAN_ALERT_WEBHOOK,{method:'POST',redirect:'error',signal:AbortSignal.timeout(4500),headers:{'Content-Type':'application/json'},body:JSON.stringify({text})});
  if(!r.ok)throw Error('Alert delivery failed');
}
module.exports={load,save,alertOwner};
