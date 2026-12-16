// ULT origin capture via lab mode (round timer expires under SwiftShader
// before a real match can charge synergy). Lab still runs the shipped
// action/impact/burst code; origin state is read from window.__og.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http');
const out=process.env.TEST_OUTPUT||'shots/gate-fix-20261216';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://local').pathname,f=path.resolve('.'+(name==='/'?'/index.html':name));fs.readFile(f,(e,b)=>{res.writeHead(e?404:200,{'Content-Type':f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.css')?'text/css':'application/octet-stream'});res.end(e?'missing':b);});});
(async()=>{
 await new Promise(r=>server.listen(8078,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:1024,height:576}});page.setDefaultTimeout(240000);
  page.on('pageerror',e=>console.log('PAGEERROR',e.message));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join('node_modules/three',new URL(r.request().url()).pathname.split('/three@0.160.0/')[1]))}));
  await page.goto('http://127.0.0.1:8078/?lab',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__og?.state.loaded||window.__og?.state.phase==='error');
  const report={};
  for(let i=0;i<16;i++){
   const st=await page.evaluate(()=>({ready:window.__og.state.ultReady,synergy:window.__og.state.synergy}));
   report.charge=st;if(st.ready)break;
   await page.keyboard.press('i');await page.waitForTimeout(1000);
  }
  console.log('charge',JSON.stringify(report.charge));
  if(report.charge.ready){
   await page.keyboard.press('q');
   await page.waitForTimeout(1600);
   await page.screenshot({path:`${out}/ult-1024.png`});
   report.ultState=await page.evaluate(()=>({ultimateOrigin:window.__og.state.ultimateOrigin||null,fireVisible:window.__og.state.fireVisible,finisherEffects:window.__og.state.finisherEffects||null,burst:window.__og.state.burst||null,ultimateActive:window.__og.state.ultimateActive}));
   await page.waitForTimeout(1800);
   await page.screenshot({path:`${out}/ult-1024-b.png`});
   report.ultStateB=await page.evaluate(()=>({ultimateOrigin:window.__og.state.ultimateOrigin||null,fireVisible:window.__og.state.fireVisible,finisherEffects:window.__og.state.finisherEffects||null}));
  }
  fs.writeFileSync(`${out}/ult-report.json`,JSON.stringify(report,null,2));
  console.log('ULT CAPTURE DONE',JSON.stringify(report));
 }finally{await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
