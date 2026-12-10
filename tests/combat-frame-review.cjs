// Every authored frame on the exact production rig builder, separate from live input evidence.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const out='shots/sign-fix/frames';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname);fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream','cache-control':'no-store'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8019,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});try{const page=await browser.newPage({viewport:{width:360,height:450}});page.setDefaultTimeout(120000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8019/tests/combat-review.html');await page.waitForFunction(()=>window.review?.ready);const receipts=[];
for(const id of ['taco','ramen'])for(const clip of (process.env.REVIEW_CLIPS||'idle,walk,block,dash,punch,cross,launch,hit').split(',')){
 const {duration}=await page.evaluate(a=>window.review.pose(...a),[id,clip,0]);
 for(let frame=0;frame<=Math.ceil(duration*30);frame++){
  if(process.env.REVIEW_CONTACT&&frame!==Math.round(duration*30*.5))continue;
  const time=Math.min(duration-.0001,frame/30);await page.evaluate(a=>window.review.pose(...a),[id,clip,time]);
  await page.screenshot({path:`${out}/${id}-${clip}-${String(frame).padStart(3,'0')}.png`});
 }
 receipts.push({id,clip,duration,frames:Math.ceil(duration*30)+1});console.log('FILMED',id,clip,duration);
}if(errors.length)throw Error(errors.join('\n'));fs.writeFileSync(out+'/results.json',JSON.stringify({receipts,errors},null,2));}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
