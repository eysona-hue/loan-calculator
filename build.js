const fs=require('node:fs'),vm=require('node:vm');
process.chdir(__dirname);
const read=file=>fs.readFileSync(file,'utf8');
const write=(file,value)=>fs.writeFileSync('dist/'+file,value);
fs.rmSync('dist',{recursive:true,force:true});
fs.mkdirSync('dist/es',{recursive:true});
fs.cpSync('assets','dist/assets',{recursive:true});
for(const file of ['styles.css','app.js','ui.js','mobile.css','federal.js','robots.txt','favicon.svg','studentLoanRates.json','seo.js','site.webmanifest','404.html','landing.js','start.js'])write(file,read(file));
// Preserve cascade order with one blocking request and keep legacy assets available.
write('site.css',read('styles.css')+'\n'+read('mobile.css'));
write('rates.js','const FEDERAL_STUDENT_LOAN_CONFIG = '+JSON.stringify(require('./studentLoanRates.json'))+';\n');
// Render only the public defaults, with browser startup and network calls disabled.
const location={protocol:'file:',pathname:'/',search:'',hash:''};
const context={location,document:{addEventListener(){},documentElement:{dataset:{}}},window:{location,addEventListener(){}},navigator:{},URL,URLSearchParams,console};
const pages=vm.runInNewContext(['dist/rates.js','federal.js','seo.js','ui.js','app.js','landing.js'].map(read).join('\n')+`
runInternalCalculationAudit();
publicPaths().flatMap(path=>['en','es'].map(lang=>{
  state.lang=lang;state.route=path;
  if(landing())prepareLanding(path);
  else setMode('home',false);
  return {path:localized(path),lang,head:seoHead(path),body:markup(pageBody(path))};
}))`,context);
const template=read('index.html');
for(const {path,lang,head,body} of pages){
  const html=template.replace('lang="en"','lang="'+lang+'"').replace('<!--SEO-->',()=>head).replace('<!--CONTENT-->',()=>body);
  write((path==='/'?'index':path.slice(1))+'.html',html);
}
const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+pages.map(({path})=>'  <url><loc>https://www.checkmypayments.com'+path+'</loc></url>\n').join('')+'</urlset>\n';
write('sitemap.xml',sitemap);
if(!fs.existsSync('sitemap.xml')||read('sitemap.xml')!==sitemap)fs.writeFileSync('sitemap.xml',sitemap);
console.log('Built',pages.length,'localized pages.');
