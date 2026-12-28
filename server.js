const http=require('http'),fs=require('fs'),path=require('path');
const base=path.join(__dirname,'dist');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.xml':'application/xml','.webmanifest':'application/manifest+json','.json':'application/json'};
http.createServer((req,res)=>{
 const {pathname,search}=new URL(req.url,'http://localhost');
 const alias=require('./vercel.json').redirects.find(item=>item.source===pathname);
 if(alias){res.writeHead(308,{Location:alias.destination+search});res.end();return;}
 if(pathname.startsWith('/api/')){res.writeHead(503);res.end();return;}
 if(pathname!=='/'&&/(\.html|\/)$/.test(pathname)){
  const clean=pathname.replace(/(\/index)?\.html$|\/$/,'')||'/';
  res.writeHead(308,{Location:clean.replace(/^\/+/,'/')+search});res.end();return;
 }
 const name=pathname==='/'?'index.html':pathname.slice(1)+(path.extname(pathname)?'':'.html');
 const file=path.join(base,name);
 const found=file.startsWith(base+path.sep)&&fs.statSync(file,{throwIfNoEntry:false})?.isFile()&&pathname!=='/404';
 const target=found?file:path.join(base,'404.html');
 res.writeHead(found?200:404,{'Content-Type':mime[path.extname(target)]||'text/plain','Referrer-Policy':'strict-origin'});
 fs.createReadStream(target).pipe(res);
}).listen(4173,'127.0.0.1',()=>console.log('Preview http://127.0.0.1:4173'));
