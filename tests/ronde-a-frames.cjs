const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const out=process.env.TEST_OUTPUT||'shots/ronde-a/frames';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const f=path.resolve('.'+new URL(req.url,'http://local').pathname);fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'content-type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':'application/octet-stream','cache-control':'no-store'});res.end(e?'missing':b)});});
(async()=>{await new Promise(r=>server.listen(8019,'127.0.0.1',r));const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});try{const page=await browser.newPage({viewport:{width:640,height:480}});page.setDefaultTimeout(120000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:8019/tests/combat-review.html');await page.waitForFunction(()=>window.review?.ready);const receipts=[];
for(const id of (process.env.REVIEW_FIGHTERS||'taco,ramen').split(','))for(const clip of (process.env.REVIEW_CLIPS||'idle,walk,dash,jump,punch,cross,launch,block,roundhouse,frontKick,throw').split(',')){
 const {duration}=clip==='pairedThrow'?{duration:1.4}:await page.evaluate(a=>window.review.pose(...a),[id,clip,0]);
 const frames=Math.ceil(({pairedThrow:1.4,punch:.3,cross:.34,launch:.85,roundhouse:.9,frontKick:.8,throw:1,jump:1.15,dash:.28,stepLeft:.28,stepRight:.28}[clip]||.72)*30);
 for(let frame=0;frame<=frames;frame++){
  const time=Math.min(duration-.0001,frame/frames*duration);if(clip==='pairedThrow')await page.evaluate(a=>window.review.pair(...a),[id,time]);else await page.evaluate(a=>window.review.pose(...a),[id,clip,time]);
  await page.screenshot({path:`${out}/${id}-${clip}-${String(frame).padStart(3,'0')}.jpg`,type:'jpeg',quality:82});
 }
 receipts.push({id,clip,duration,frames:frames+1});console.log('FILMED',id,clip,duration);
}if(errors.length)throw Error(errors.join('\n'));fs.writeFileSync(out+'/results.json',JSON.stringify({receipts,errors},null,2));}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
