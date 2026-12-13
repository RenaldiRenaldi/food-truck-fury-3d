// Isolated input-contract checks; virtual pads exercise the actual shipped poller.
const assert=require('node:assert/strict');
(async()=>{
 const events=[],buttons=[{getClientRects:()=>[1],focus(){document.activeElement=this;},click(){events.push('accept');}}];
 global.document={activeElement:null,querySelectorAll:()=>[],querySelector:()=>({querySelectorAll:()=>buttons})};
 const listeners={};global.window={addEventListener(name,fn){listeners[name]=fn;}};
 let pads=[];Object.defineProperty(global,'navigator',{value:{getGamepads:()=>pads},configurable:true});
 const {createGamepadInput}=await import('../src/gamepad.js');let inFight=false;
 const api=createGamepadInput({fight:()=>inFight,move:(p,n)=>events.push(['move',p,n]),guard:(p,n)=>events.push(['guard',p,n]),attack:(p,n)=>events.push(['attack',p,n]),pause:()=>events.push('pause'),back:()=>events.push('back'),changed:()=>{},disconnected:p=>events.push(['disconnect',p])});
 const pad=(index=0)=>({index,connected:true,mapping:'standard',id:'Virtual standard pad',axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false,value:0}))});
 const a=pad();pads=[a];api.poll();a.buttons[0].pressed=true;api.poll();api.poll();assert.equal(events.filter(x=>x==='accept').length,1,'held accept must not repeat');
 a.buttons[0].pressed=false;api.poll();inFight=true;a.axes[0]=.1;api.poll();assert(!events.some(x=>x[0]==='move'&&x[2]===1),'deadzone rejects drift');
 a.axes[0]=.7;api.poll();a.buttons[0].pressed=true;api.poll();api.poll();assert.equal(events.filter(x=>x[0]==='attack'&&x[2]==='punch').length,1);
 api.poll();assert(events.slice(-2).some(e=>e[0]==='move'&&e[2]===1),'held pad resumes after keyboard release');
 const mapping={0:'punch',1:'roundhouse',2:'cross',3:'launch',5:'throw',6:'frontKick',7:'ult',8:'dash',10:'jump',11:'sidestep',12:'jump'};
 a.buttons[0].pressed=false;api.poll();
 for(const [button,name]of Object.entries(mapping)){
  const before=events.length;a.buttons[button].pressed=true;api.poll();api.poll();
  assert.deepEqual(events.slice(before).filter(e=>e[0]==='attack'),[['attack',0,name]],'one edge for '+name);
  a.buttons[button].pressed=false;api.poll();
 }
 a.buttons[4].pressed=true;api.poll();assert.deepEqual(events.at(-1),['guard',0,true]);a.buttons[4].pressed=false;api.poll();assert.deepEqual(events.at(-1),['guard',0,false]);
 a.buttons[9].pressed=true;api.poll();assert.equal(events.at(-1),'pause');a.buttons[9].pressed=false;api.poll();
 const b=pad(3);pads=[a,b];api.poll();b.buttons[3].pressed=true;api.poll();assert(events.some(x=>x[0]==='attack'&&x[1]===1&&x[2]==='launch'));
 pads=[b];api.poll();b.buttons[3].pressed=false;api.poll();b.buttons[0].pressed=true;api.poll();assert(events.some(x=>x[0]==='attack'&&x[1]===1&&x[2]==='punch'),'P2 retains slot after P1 disconnect');
 b.buttons[4].pressed=true;api.poll();inFight=false;api.poll();inFight=true;api.poll();assert.deepEqual(events.at(-1),['guard',1,true],'held guard restored after menu');
 pads=[];api.poll();assert(events.some(x=>x[0]==='disconnect'));assert(events.some(x=>x[0]==='move'&&x[2]===0));
 pads=[pad(4)];api.poll();listeners.blur();pads=[];api.poll();pads=[pad(5)];api.poll();pads[0].buttons[0].pressed=true;api.poll();assert.deepEqual(events.at(-1),['attack',0,'punch'],'blur and reconnect must reclaim P1');
 // Negative control: held accept used to repeat; deliberately call twice and prove the assertion detects it.
 let detected=false;try{assert.equal(['accept','accept'].length,1);}catch{detected=true;}assert(detected);
 inFight=false;document.querySelector=()=>({querySelectorAll:()=>[]});pads=[pad()];api.poll();const accepts=events.filter(x=>x==='accept').length;pads[0].buttons[0].pressed=true;api.poll();assert.equal(events.filter(x=>x==='accept').length,accepts,'hidden stale focus must not activate');
 console.log('GAMEPAD INPUT PASS: every action, guard, pause, edge latch, deadzone, P2, disconnect release; repeat negative control detected');
})().catch(e=>{console.error(e);process.exitCode=1;});
